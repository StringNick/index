import {
  CursorKind,
  PointerKind,
  WasmCommand,
  type ZrowuiWasmEnvImports,
  type ZrowuiWasmExports,
} from './abi';
import { ZrowuiWebGL2Renderer } from './webgl2';
import { ZrowuiCanvas2DRenderer } from './canvas2d';
import type { WasmBackend, ZrowuiRenderer } from './renderer';
import { modifierBits } from './keycodes';
import { feel } from '../audio/feel';

// By the place on the keyboard: `keyCode` of these differs between browsers.
const SIGN_KEYS: Record<string, number> = {
  Semicolon: 186, Equal: 187, Comma: 188, Minus: 189, Period: 190,
  Slash: 191, BracketLeft: 219, Backslash: 220, BracketRight: 221,
};

// What a browser does with Command or Control that a visitor would miss more than the demo would.
const BROWSER_KEYS = new Set(['KeyC', 'KeyV', 'KeyX', 'KeyR', 'KeyL', 'KeyT', 'KeyN', 'KeyW', 'KeyQ', 'Minus', 'Equal', 'Digit0', 'Tab']);

function domKeyCodeForWasm(e: KeyboardEvent): number {
  switch (e.code) {
    case 'Backspace': return 8;
    case 'Tab': return 9;
    case 'Enter':
    case 'NumpadEnter': return 13;
    case 'Escape': return 27;
    case 'Space': return 32;
    case 'End': return 35;
    case 'Home': return 36;
    case 'ArrowLeft': return 37;
    case 'ArrowUp': return 38;
    case 'ArrowRight': return 39;
    case 'ArrowDown': return 40;
    case 'Delete': return 46;
    default:
      if (e.code.startsWith('Key') && e.code.length === 4) {
        return e.code.charCodeAt(3);
      }
      if (e.code.startsWith('Digit') && e.code.length === 6) {
        return e.code.charCodeAt(5);
      }
      if (SIGN_KEYS[e.code]) return SIGN_KEYS[e.code];
      return e.keyCode || 0;
  }
}

export interface WasmTelemetry {
  wasmBytes: number;
  instances: number;
  batches: number;
  /** Median time of a whole tick that drew: view, layout, batches and the draw calls. */
  frameMs: number;
  /** Frames drawn within the last second. */
  fps: number;
  activity: HostActivity;
  widthPt: number;
  heightPt: number;
  dpr: number;
  backend: WasmBackend;
}

/** `asleep`: running, with nothing to draw. `held`: paused by the visitor, or out of sight. */
export type HostActivity = 'empty' | 'drawing' | 'asleep' | 'held';

// The answer of `zrowui_wasm_tick`, see app/web_demo_wasm in zrow3.
const TICK_DREW = 1;
const TICK_AGAIN = 2;
const TICK_LATER = 4;

interface CompiledModule {
  module: WebAssembly.Module;
  bytes: number;
}
const compiled = new Map<string, Promise<CompiledModule>>();

class MissingModule extends Error {
  constructor(readonly status?: number) {
    super('No WebAssembly module there.');
  }
}

async function fetchModule(url: string): Promise<CompiledModule> {
  const resp = await fetch(url);
  if (!resp.ok) throw new MissingModule(resp.status);
  const bytes = await resp.arrayBuffer();
  // A development server answers a missing file with its index page.
  if (bytes.byteLength < 8 || new DataView(bytes).getUint32(0) !== 0x0061736d) throw new MissingModule();
  return { module: await WebAssembly.compile(bytes), bytes: bytes.byteLength };
}

/** Compiled once per page: going back to a demo costs a new instance, not a new download. */
function compiledModule(url: string): Promise<CompiledModule> {
  let entry = compiled.get(url);
  if (!entry) {
    entry = fetchModule(url);
    compiled.set(url, entry);
    entry.catch(() => compiled.delete(url));
  }
  return entry;
}

export type HostStatus =
  | { state: 'idle' }
  | { state: 'loading'; url: string }
  | { state: 'ready'; url: string; wasmBytes: number }
  | { state: 'missing'; url: string; status?: number }
  | { state: 'error'; url: string; message: string };

const CURSOR_CSS: Record<number, string> = {
  [CursorKind.Default]: 'default',
  [CursorKind.Pointer]: 'pointer',
  [CursorKind.Text]: 'text',
  [CursorKind.Grab]: 'grab',
  [CursorKind.Grabbing]: 'grabbing',
  [CursorKind.ColResize]: 'col-resize',
  [CursorKind.RowResize]: 'row-resize',
  [CursorKind.NotAllowed]: 'not-allowed',
};

const UI_FONT = 0;
const FONT_STACKS: Record<number, string> = {
  [UI_FONT]: "'Schibsted Grotesk', -apple-system, BlinkMacSystemFont, sans-serif",
  1: "'Martian Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
  2: "Georgia, 'Times New Roman', serif",
};

const decoder = new TextDecoder('utf-8');
const encoder = new TextEncoder();

/** A pause as long as this between two turns of the wheel starts a new movement. */
const WHEEL_PAUSE_MS = 150;

/** The movement of the wheel that goes on now: whose it is, and when it last turned. */
const wheel: { owner: unknown; at: number; now: Event | null } = { owner: null, at: -Infinity, now: null };

/** Who has the movement that this event is a part of. Null when it starts here and nobody has taken it yet. */
function wheelOwner(e: WheelEvent): unknown {
  if (wheel.now !== e) {
    if (e.timeStamp - wheel.at > WHEEL_PAUSE_MS) wheel.owner = null;
    else wheel.owner ??= window;
    wheel.at = e.timeStamp;
    wheel.now = e;
  }
  return wheel.owner;
}

window.addEventListener('wheel', wheelOwner, { capture: true, passive: true });

export class ZrowuiWasmHost {
  private canvas: HTMLCanvasElement;
  private imeInput: HTMLInputElement;
  private renderer: ZrowuiRenderer;
  private exports: ZrowuiWasmExports | null = null;
  private measureCanvas: HTMLCanvasElement;
  private measureCtx: CanvasRenderingContext2D;
  private rafId = 0;
  private ro: ResizeObserver | null = null;
  private disposed = false;

  private widthPt = 800;
  private heightPt = 460;
  private dpr = 1;
  private dark = true;
  private wasmBytes = 0;
  private lastInstances = 0;
  private lastBatches = 0;
  private drew = false;
  private frameTimes: number[] = [];
  private frameStamps: number[] = [];
  private statsTimer = 0;
  private napTimer = 0;
  private loadId = 0;
  private holds = new Set<string>();
  private activity: HostActivity = 'empty';
  private leaves = false;
  private pageScrolls = false;
  private uiFont?: string;
  private controlIsCommand = false;
  private touch: { id: number; x: number; y: number; moved: boolean } | null = null;

  private onTelemetry?: (t: WasmTelemetry) => void;
  private onStatus?: (s: HostStatus) => void;

  constructor(
    canvas: HTMLCanvasElement,
    imeInput: HTMLInputElement,
    opts?: {
      onTelemetry?: (t: WasmTelemetry) => void;
      onStatus?: (s: HostStatus) => void;
      /** Nothing in the demo scrolls: the wheel and a finger always move the page. */
      pageScrolls?: boolean;
      /** The family of the module's interface text. It goes before the font of the page, and has to be loaded before the module starts. */
      uiFont?: string;
    },
  ) {
    this.canvas = canvas;
    this.imeInput = imeInput;
    this.onTelemetry = opts?.onTelemetry;
    this.onStatus = opts?.onStatus;
    this.pageScrolls = opts?.pageScrolls ?? false;
    this.uiFont = opts?.uiFont;
    try {
      this.renderer = new ZrowuiWebGL2Renderer(canvas);
    } catch {
      this.renderer = new ZrowuiCanvas2DRenderer(canvas);
    }

    this.measureCanvas = document.createElement('canvas');
    this.measureCanvas.width = 256;
    this.measureCanvas.height = 128;
    const ctx = this.measureCanvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Canvas2D is unavailable for glyph rasterization.');
    this.measureCtx = ctx;

    this.bindInput();
  }

  private readUtf8(ptr: number, len: number): string {
    if (!this.exports || len <= 0) return '';
    const buf = this.exports.memory.buffer;
    if (ptr < 0 || ptr + len > buf.byteLength) return '';
    return decoder.decode(new Uint8Array(buf, ptr, len));
  }

  private fontCss(fontId: number, sizePx: number, weight: number): string {
    const w = weight > 0 ? Math.max(100, Math.min(900, Math.round(weight))) : 400;
    const fam = FONT_STACKS[fontId] ?? FONT_STACKS[0];
    const own = this.uiFont && fontId === UI_FONT ? `'${this.uiFont}', ` : '';
    return `${w} ${sizePx.toFixed(2)}px ${own}${fam}`;
  }

  private makeEnv(): ZrowuiWasmEnvImports {
    return {
      gl_upload_atlas: (atlasId, x, y, w, h, bpp, ptr, len) => {
        if (!this.exports || len <= 0) return;
        const buf = this.exports.memory.buffer;
        if (ptr + len > buf.byteLength) return;
        this.renderer.uploadAtlas(atlasId, x, y, w, h, bpp, new Uint8Array(buf, ptr, len));
      },
      gl_upload_image: (imgId, w, h, ptr, len) => {
        if (!this.exports || len <= 0) return;
        const buf = this.exports.memory.buffer;
        if (ptr + len > buf.byteLength) return;
        this.renderer.uploadImage(imgId, w, h, new Uint8Array(buf, ptr, len));
      },
      gl_render_frame: (
        instPtr,
        instCount,
        batchPtr,
        batchCount,
        clearR,
        clearG,
        clearB,
        clearA,
        widthPx,
        heightPx,
        dpr,
      ) => {
        if (!this.exports) return;
        this.renderer.renderFrame(
          this.exports.memory.buffer,
          instPtr,
          instCount,
          batchPtr,
          batchCount,
          clearR,
          clearG,
          clearB,
          clearA,
          widthPx,
          heightPx,
        );
        this.lastInstances = instCount;
        this.lastBatches = batchCount;
        this.drew = true;
        this.dpr = dpr || this.dpr;
      },
      gl_render_effects: (instPtr, instCount, batchPtr, batchCount, effectPtr, effectCount, r, g, b, a, widthPx, heightPx, dpr) => {
        if (!this.exports) return;
        this.renderer.renderEffects(
          this.exports.memory.buffer, instPtr, instCount, batchPtr, batchCount, effectPtr, effectCount, [r, g, b, a], widthPx, heightPx,
        );
        this.lastInstances = instCount;
        this.lastBatches = batchCount;
        this.drew = true;
        this.dpr = dpr || this.dpr;
      },
      gl_compile_shader: (slot, ptr, len, logPtr, logCap) => {
        const said = this.renderer.compileShader(slot, this.readUtf8(ptr, len));
        if (said === null) return -1;
        if (!this.exports || logCap <= 0 || logPtr + logCap > this.exports.memory.buffer.byteLength) return 0;
        return new TextEncoder().encodeInto(said, new Uint8Array(this.exports.memory.buffer, logPtr, logCap)).written;
      },
      gl_forget_shader: (slot) => this.renderer.forgetShader(slot),
      text_measure: (fontId, sizePx, weight, ptr, len, outPtr) => {
        if (!this.exports || outPtr <= 0) return;
        const text = this.readUtf8(ptr, len);
        const ctx = this.measureCtx;
        ctx.font = this.fontCss(fontId, sizePx, weight);
        const m = ctx.measureText(text);
        const ascent = m.fontBoundingBoxAscent ?? sizePx * 0.8;
        const descent = m.fontBoundingBoxDescent ?? sizePx * 0.2;
        const buf = this.exports.memory.buffer;
        if (outPtr + 12 <= buf.byteLength) {
          const out = new Float32Array(buf, outPtr, 3);
          out[0] = m.width;
          out[1] = ascent;
          out[2] = descent;
        }
      },
      text_raster_glyph: (fontId, sizePx, weight, ptr, len, outMetricsPtr, outBufPtr, outBufCap) => {
        if (!this.exports || outMetricsPtr <= 0) return -1;
        const text = this.readUtf8(ptr, len);
        const ctx = this.measureCtx;
        ctx.font = this.fontCss(fontId, sizePx, weight);
        const m = ctx.measureText(text);
        const ascent = Math.ceil(m.actualBoundingBoxAscent ?? m.fontBoundingBoxAscent ?? sizePx * 0.8);
        const descent = Math.ceil(m.actualBoundingBoxDescent ?? m.fontBoundingBoxDescent ?? sizePx * 0.2);
        const left = Math.floor(m.actualBoundingBoxLeft ?? 0);
        const right = Math.ceil(m.actualBoundingBoxRight ?? m.width);
        const w = Math.max(1, Math.min(256, left + right + 2));
        const h = Math.max(1, Math.min(256, ascent + descent + 2));
        const need = w * h;

        if (this.measureCanvas.width < w) this.measureCanvas.width = w;
        if (this.measureCanvas.height < h) this.measureCanvas.height = h;
        ctx.clearRect(0, 0, w, h);
        ctx.font = this.fontCss(fontId, sizePx, weight);
        ctx.fillStyle = '#ffffff';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(text, left + 1, ascent + 1);

        const buf = this.exports.memory.buffer;
        if (outMetricsPtr + 20 <= buf.byteLength) {
          const metrics = new Float32Array(buf, outMetricsPtr, 5);
          metrics[0] = w;
          metrics[1] = h;
          metrics[2] = -left - 1;
          metrics[3] = ascent + 1;
          metrics[4] = m.width;
        }

        if (outBufPtr <= 0 || outBufCap < need || outBufPtr + need > buf.byteLength) {
          return need;
        }
        const img = ctx.getImageData(0, 0, w, h).data;
        const dst = new Uint8Array(buf, outBufPtr, need);
        for (let i = 0; i < need; i++) {
          dst[i] = img[i * 4 + 3];
        }
        return need;
      },
      host_set_cursor: (cursorId) => {
        this.canvas.style.cursor = CURSOR_CSS[cursorId] ?? 'default';
      },
      host_play_cue: (ptr, len, pan) => {
        const cue = this.readUtf8(ptr, len);
        if (cue) feel.play(cue, pan);
      },
      host_clock_ms: () => performance.now(),
      host_log: (ptr, len) => {
        const msg = this.readUtf8(ptr, len);
        if (msg) console.info('[zrowui-wasm]', msg);
      },
    };
  }

  getBackend(): WasmBackend {
    return this.renderer.backend;
  }

  private emitTelemetry(): void {
    const now = performance.now();
    this.frameStamps = this.frameStamps.filter((t) => now - t < 1000);
    const sorted = [...this.frameTimes].sort((a, b) => a - b);
    this.onTelemetry?.({
      wasmBytes: this.wasmBytes,
      instances: this.lastInstances,
      batches: this.lastBatches,
      // The first frames load glyphs and say nothing about the rest.
      frameMs: sorted.length >= 5 ? sorted[sorted.length >> 1] : 0,
      fps: this.frameStamps.length,
      activity: this.activity,
      widthPt: this.widthPt,
      heightPt: this.heightPt,
      dpr: this.dpr,
      backend: this.renderer.backend,
    });
    // The readout goes to zero after the last frame, and then rests as well.
    window.clearTimeout(this.statsTimer);
    if (this.frameStamps.length > 0) {
      this.statsTimer = window.setTimeout(() => this.emitTelemetry(), 250);
    } else {
      this.statsTimer = 0;
    }
  }

  /** `macKeys`: the module knows the keys of a Mac only, so Control is given to it as Command on other systems. */
  async load(url: string, dark = this.dark, macKeys = false): Promise<boolean> {
    this.unload();
    this.controlIsCommand = macKeys && !/Mac|iPhone|iPad/.test(navigator.platform);
    this.dark = dark;
    const id = this.loadId;
    const stale = () => this.disposed || id !== this.loadId;
    this.onStatus?.({ state: 'loading', url });
    try {
      const { module, bytes } = await compiledModule(url);
      if (stale()) return false;
      const instance = await WebAssembly.instantiate(module, { env: this.makeEnv() } as unknown as WebAssembly.Imports);
      if (stale()) return false;
      this.exports = instance.exports as unknown as ZrowuiWasmExports;
      this.wasmBytes = bytes;
      this.exports.__wasm_call_ctors?.();
      this.measureSize();
      const code = this.exports.zrowui_wasm_init(this.widthPt, this.heightPt, this.dpr, this.dark ? 1 : 0);
      if (code !== 0) throw new Error(`The module did not start (code ${code}).`);
      this.onStatus?.({ state: 'ready', url, wasmBytes: bytes });
      this.tellKeys();
      // The first frame is there even when the demo is held.
      this.step(performance.now());
      return true;
    } catch (err) {
      if (stale()) return false;
      this.exports = null;
      if (err instanceof MissingModule) {
        this.onStatus?.({ state: 'missing', url, status: err.status });
      } else {
        this.onStatus?.({ state: 'error', url, message: err instanceof Error ? err.message : String(err) });
      }
      return false;
    }
  }

  /** Lets the instance and its memory go. */
  unload(): void {
    this.loadId++;
    this.stopLoop();
    this.exports = null;
    this.renderer.reset();
    this.frameTimes = [];
    this.frameStamps = [];
    this.lastInstances = 0;
    this.lastBatches = 0;
    this.activity = 'empty';
    this.emitTelemetry();
  }

  /** While anyone holds it, nothing runs: no frame, no timer, no input. */
  hold(reason: string): void {
    this.holds.add(reason);
    this.stopLoop();
    if (this.exports) this.setActivity('held');
  }

  release(reason: string): void {
    if (this.holds.delete(reason)) this.wake();
  }

  isHeldBy(reason: string): boolean {
    return this.holds.has(reason);
  }

  /** As if the visitor had pressed the keys. */
  pressKey(code: string, mods: { meta?: boolean; shift?: boolean; alt?: boolean } = {}): void {
    if (!this.live()) return;
    const e = new KeyboardEvent('keydown', {
      code, metaKey: mods.meta ?? false, shiftKey: mods.shift ?? false, altKey: mods.alt ?? false,
    });
    this.live()?.zrowui_wasm_key(1, domKeyCodeForWasm(e), modifierBits(e));
    this.wake();
  }

  sendCommand(cmdId: number, arg0: number): void {
    this.exports?.zrowui_wasm_command?.(cmdId, arg0);
    if (this.holds.size > 0) this.step(performance.now());
    else this.wake();
  }

  private measureSize(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.widthPt = Math.max(100, Math.round(rect.width || 800));
    this.heightPt = Math.max(100, Math.round(rect.height || 460));
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    const pw = Math.round(this.widthPt * this.dpr);
    const ph = Math.round(this.heightPt * this.dpr);
    if (this.canvas.width !== pw || this.canvas.height !== ph) {
      this.canvas.width = pw;
      this.canvas.height = ph;
    }
    this.exports?.zrowui_wasm_resize(this.widthPt, this.heightPt, this.dpr);
  }

  private onResize = (): void => {
    this.measureSize();
    // A canvas of a new size is blank until something is drawn: at once, or the window flickers under the hand.
    if (this.exports) this.step(performance.now());
  };

  private setActivity(a: HostActivity): void {
    if (a === this.activity) return;
    this.activity = a;
    this.emitTelemetry();
  }

  /** One turn of the module. It draws only when it has something new, and says when it wants to be asked again. */
  private step(now: number): void {
    if (this.disposed || !this.exports) return;
    this.stopLoop();
    this.drew = false;
    const t0 = performance.now();
    let answer = 0;
    try {
      answer = this.exports.zrowui_wasm_tick(now);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.unload();
      this.onStatus?.({ state: 'error', url: '', message });
      return;
    }
    if (this.drew && (answer & TICK_DREW) !== 0) {
      this.frameTimes.push(performance.now() - t0);
      if (this.frameTimes.length > 90) this.frameTimes.shift();
      this.frameStamps.push(now);
      if (!this.statsTimer) this.emitTelemetry();
    }
    if (this.holds.size > 0) {
      this.setActivity('held');
    } else if ((answer & TICK_AGAIN) !== 0) {
      this.setActivity('drawing');
      this.wake();
    } else {
      this.setActivity('asleep');
      if ((answer & TICK_LATER) !== 0) {
        this.napTimer = window.setTimeout(() => this.wake(), Math.max(16, answer >> 8));
      }
    }
  }

  private wake(): void {
    if (this.rafId || !this.live()) return;
    this.rafId = requestAnimationFrame((now) => {
      this.rafId = 0;
      this.step(now);
    });
  }

  private live(): ZrowuiWasmExports | null {
    return this.holds.size > 0 || this.disposed ? null : this.exports;
  }

  private stopLoop(): void {
    cancelAnimationFrame(this.rafId);
    window.clearTimeout(this.napTimer);
    this.rafId = 0;
    this.napTimer = 0;
  }

  private pointerCoords(e: PointerEvent | WheelEvent): [number, number] {
    const r = this.canvas.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  }

  private pushText(text: string): void {
    if (!this.live() || !this.exports || !text) return;
    const bytes = encoder.encode(text);
    const ptr = this.exports.blood_alloc(bytes.byteLength, 16);
    if (ptr === 0) return;
    // Re-read memory.buffer after blood_alloc in case memory grew.
    const dst = new Uint8Array(this.exports.memory.buffer, ptr, bytes.byteLength);
    dst.set(bytes);
    try {
      this.exports.zrowui_wasm_text(ptr, bytes.byteLength);
    } finally {
      this.exports.blood_free(ptr, bytes.byteLength);
    }
    this.wake();
  }

  /** A browser lets a page write to the clipboard only while a press or a key is handled, so this is asked right after them. */
  private passCopy(): void {
    const wasm = this.exports;
    const size = wasm?.zrowui_wasm_copy_size?.() ?? 0;
    if (!wasm?.zrowui_wasm_copy || size <= 0) return;
    const ptr = wasm.blood_alloc(size, 16);
    if (ptr === 0) return;
    let text = '';
    try {
      const n = wasm.zrowui_wasm_copy(ptr, size);
      text = decoder.decode(new Uint8Array(wasm.memory.buffer, ptr, n));
    } finally {
      wasm.blood_free(ptr, size);
    }
    const tell = (ok: boolean): void => {
      // Another module may be there by now.
      if (this.exports !== wasm) return;
      wasm.zrowui_wasm_command?.(WasmCommand.Copied, ok ? 1 : 0);
      this.wake();
    };
    if (!text || !navigator.clipboard) return tell(false);
    navigator.clipboard.writeText(text).then(() => tell(true), () => tell(false));
  }

  private point(kind: PointerKind, e: PointerEvent, button = e.button): void {
    const wasm = this.live();
    if (!wasm) return;
    const [x, y] = this.pointerCoords(e);
    wasm.zrowui_wasm_pointer(kind, x, y, button, modifierBits(e));
    if (kind === PointerKind.Up) this.passCopy();
    this.wake();
  }

  private onPointerMove = (e: PointerEvent): void => {
    if (this.touch?.id === e.pointerId) {
      // A finger scrolls, as a wheel does; a mouse carries things.
      const dx = this.touch.x - e.clientX;
      const dy = this.touch.y - e.clientY;
      if (!this.touch.moved && Math.hypot(dx, dy) < 8) return;
      this.touch = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: true };
      const [x, y] = this.pointerCoords(e);
      this.live()?.zrowui_wasm_wheel(x, y, dx, dy, 0);
      this.wake();
      return;
    }
    this.point(PointerKind.Move, e);
  };

  private onPointerDown = (e: PointerEvent): void => {
    this.canvas.focus({ preventScroll: true });
    this.leaves = false;
    if (!this.live()) return;
    this.canvas.setPointerCapture?.(e.pointerId);
    if (e.pointerType === 'touch') {
      this.touch = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
      return;
    }
    // The module keeps the time of its last turn, and it may have slept since: a double click is told by it.
    if (!this.rafId) this.step(performance.now());
    this.point(PointerKind.Down, e);
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (this.touch?.id === e.pointerId) {
      const { moved } = this.touch;
      this.touch = null;
      if (moved || e.type === 'pointercancel') return;
      if (!this.rafId) this.step(performance.now());
      this.point(PointerKind.Move, e, 0);
      this.point(PointerKind.Down, e, 0);
      this.point(PointerKind.Up, e, 0);
      this.point(PointerKind.Leave, e, 0);
      return;
    }
    this.point(PointerKind.Up, e, Math.max(0, e.button));
  };

  private onPointerLeave = (e: PointerEvent): void => {
    if (e.pointerType !== 'touch') this.point(PointerKind.Leave, e, 0);
  };

  private tellKeys = (): void => {
    this.exports?.zrowui_wasm_command?.(WasmCommand.TakeKeys, document.activeElement === this.canvas ? 1 : 0);
    this.wake();
  };

  private onContextMenu = (e: Event): void => {
    if (this.live()) e.preventDefault();
  };

  private onWheel = (e: WheelEvent): void => {
    const wasm = this.live();
    // One movement of the hand belongs to one scroller, as everywhere in a browser: a page on its way does not stop at the demo, and a list
    // at its end does not pull the page along. The next movement goes to whoever can move then.
    const owner = wheelOwner(e);
    if (!wasm || this.pageScrolls || (owner !== null && owner !== this)) return;
    const unit = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? 20 : 1;
    const [x, y] = this.pointerCoords(e);
    const taken = wasm.zrowui_wasm_wheel(x, y, e.deltaX * unit, e.deltaY * unit, modifierBits(e)) !== 0;
    if (taken) wheel.owner = this;
    if (wheel.owner === this) e.preventDefault();
    this.wake();
  };

  private keyBits(e: KeyboardEvent): number {
    const bits = modifierBits(e);
    return this.controlIsCommand && e.ctrlKey && !e.altKey ? (bits & ~2) | 8 : bits;
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    const wasm = this.live();
    if (!wasm) return;
    const held = e.metaKey || e.ctrlKey;
    if (held && BROWSER_KEYS.has(e.code) && !(e.shiftKey && e.code === 'KeyC')) return;
    // Escape, then Tab goes on to the page: a canvas must not be a trap for the keyboard.
    if (e.code === 'Tab' && this.leaves) return;
    this.leaves = e.code === 'Escape';
    e.preventDefault();
    wasm.zrowui_wasm_key(1, domKeyCodeForWasm(e), this.keyBits(e));
    if (e.key.length === 1 && !held) this.pushText(e.key);
    this.passCopy();
    this.wake();
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.live()?.zrowui_wasm_key(0, domKeyCodeForWasm(e), this.keyBits(e));
    this.wake();
  };

  private onPaste = (e: ClipboardEvent): void => {
    if (document.activeElement !== this.canvas) return;
    this.pushText(e.clipboardData?.getData('text/plain') ?? '');
  };

  private onImeInput = (): void => {
    const val = this.imeInput.value;
    if (val) {
      this.imeInput.value = '';
      this.pushText(val);
    }
  };

  private bindInput(): void {
    this.canvas.tabIndex = 0;
    this.canvas.addEventListener('pointermove', this.onPointerMove);
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    this.canvas.addEventListener('pointerup', this.onPointerUp);
    this.canvas.addEventListener('pointercancel', this.onPointerUp);
    this.canvas.addEventListener('contextmenu', this.onContextMenu);
    document.addEventListener('paste', this.onPaste);
    this.canvas.addEventListener('focus', this.tellKeys);
    this.canvas.addEventListener('blur', this.tellKeys);
    this.canvas.addEventListener('pointerleave', this.onPointerLeave);
    this.canvas.addEventListener('wheel', this.onWheel, { passive: false });
    this.canvas.addEventListener('keydown', this.onKeyDown);
    this.canvas.addEventListener('keyup', this.onKeyUp);
    this.imeInput.addEventListener('input', this.onImeInput);

    this.ro = new ResizeObserver(this.onResize);
    this.ro.observe(this.canvas);
  }

  dispose(): void {
    this.disposed = true;
    this.stopLoop();
    window.clearTimeout(this.statsTimer);
    this.ro?.disconnect();
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('pointercancel', this.onPointerUp);
    this.canvas.removeEventListener('contextmenu', this.onContextMenu);
    document.removeEventListener('paste', this.onPaste);
    this.canvas.removeEventListener('focus', this.tellKeys);
    this.canvas.removeEventListener('blur', this.tellKeys);
    this.canvas.removeEventListener('pointerleave', this.onPointerLeave);
    this.canvas.removeEventListener('wheel', this.onWheel);
    this.canvas.removeEventListener('keydown', this.onKeyDown);
    this.canvas.removeEventListener('keyup', this.onKeyUp);
    this.imeInput.removeEventListener('input', this.onImeInput);
    this.renderer.dispose();
    this.exports = null;
  }
}
