import {
  CursorKind,
  PointerKind,
  type ZrowuiWasmEnvImports,
  type ZrowuiWasmExports,
} from './abi';
import { ZrowuiWebGL2Renderer } from './webgl2';
import { ZrowuiCanvas2DRenderer } from './canvas2d';
import type { WasmBackend, ZrowuiRenderer } from './renderer';
import { modifierBits } from './keycodes';
import { feel } from '../audio/feel';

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
      return e.keyCode || 0;
  }
}

export interface WasmTelemetry {
  wasmBytes: number;
  instances: number;
  batches: number;
  frameMs: number;
  widthPt: number;
  heightPt: number;
  dpr: number;
  backend: WasmBackend;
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

const FONT_STACKS: Record<number, string> = {
  0: "'Schibsted Grotesk', -apple-system, BlinkMacSystemFont, sans-serif",
  1: "'Martian Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
  2: "Georgia, 'Times New Roman', serif",
};

const decoder = new TextDecoder('utf-8');
const encoder = new TextEncoder();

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
  private lastFrameMs = 0;
  private lastTelemetryAt = 0;

  private onTelemetry?: (t: WasmTelemetry) => void;
  private onStatus?: (s: HostStatus) => void;

  constructor(
    canvas: HTMLCanvasElement,
    imeInput: HTMLInputElement,
    opts?: {
      onTelemetry?: (t: WasmTelemetry) => void;
      onStatus?: (s: HostStatus) => void;
    },
  ) {
    this.canvas = canvas;
    this.imeInput = imeInput;
    this.onTelemetry = opts?.onTelemetry;
    this.onStatus = opts?.onStatus;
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
    return `${w} ${sizePx.toFixed(2)}px ${fam}`;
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
        const t0 = performance.now();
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
        this.lastFrameMs = performance.now() - t0;
        this.dpr = dpr || this.dpr;
      },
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
    this.onTelemetry?.({
      wasmBytes: this.wasmBytes,
      instances: this.lastInstances,
      batches: this.lastBatches,
      frameMs: this.lastFrameMs,
      widthPt: this.widthPt,
      heightPt: this.heightPt,
      dpr: this.dpr,
      backend: this.renderer.backend,
    });
  }

  async load(url: string, dark = this.dark): Promise<boolean> {
    this.dark = dark;
    this.stopLoop();
    this.exports = null;
    this.onStatus?.({ state: 'loading', url });

    let resp: Response;
    try {
      resp = await fetch(url, { cache: 'no-cache' });
    } catch (err) {
      this.onStatus?.({
        state: 'error',
        url,
        message: err instanceof Error ? err.message : 'Network error loading WASM module.',
      });
      return false;
    }

    if (!resp.ok) {
      this.onStatus?.({ state: 'missing', url, status: resp.status });
      return false;
    }

    const ct = resp.headers.get('content-type') ?? '';
    const bytes = await resp.arrayBuffer();
    if (bytes.byteLength < 8 || ct.includes('text/html')) {
      this.onStatus?.({ state: 'missing', url });
      return false;
    }
    const magic = new Uint8Array(bytes, 0, 4);
    if (magic[0] !== 0x00 || magic[1] !== 0x61 || magic[2] !== 0x73 || magic[3] !== 0x6d) {
      this.onStatus?.({ state: 'missing', url });
      return false;
    }

    try {
      const env = this.makeEnv();
      const { instance } = await WebAssembly.instantiate(bytes, { env } as unknown as WebAssembly.Imports);
      if (this.disposed) return false;
      this.exports = instance.exports as unknown as ZrowuiWasmExports;
      this.wasmBytes = bytes.byteLength;
      this.exports.__wasm_call_ctors?.();
      this.measureSize();
      this.exports.zrowui_wasm_init(this.widthPt, this.heightPt, this.dpr, this.dark ? 1 : 0);
      this.onStatus?.({ state: 'ready', url, wasmBytes: this.wasmBytes });
      try {
        this.exports.zrowui_wasm_tick(performance.now());
      } catch (err) {
        console.error('[zrowui-wasm] initial tick error:', err);
      }
      this.emitTelemetry();
      this.startLoop();
      return true;
    } catch (err) {
      this.onStatus?.({
        state: 'error',
        url,
        message: err instanceof Error ? err.message : String(err),
      });
      return false;
    }
  }

  sendCommand(cmdId: number, arg0: number): void {
    this.exports?.zrowui_wasm_command?.(cmdId, arg0);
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

  private startLoop(): void {
    if (this.rafId) return;
    const tick = (now: number) => {
      if (this.disposed || !this.exports) return;
      try {
        this.exports.zrowui_wasm_tick(now);
      } catch (err) {
        console.error('[zrowui-wasm] tick error:', err);
        this.stopLoop();
        return;
      }
      if (now - this.lastTelemetryAt > 180) {
        this.lastTelemetryAt = now;
        this.emitTelemetry();
      }
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private stopLoop(): void {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  private pointerCoords(e: PointerEvent | WheelEvent): [number, number] {
    const r = this.canvas.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  }

  private pushText(text: string): void {
    if (!this.exports || !text) return;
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
  }

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.exports) return;
    const [x, y] = this.pointerCoords(e);
    this.exports.zrowui_wasm_pointer(PointerKind.Move, x, y, e.button, modifierBits(e));
  };

  private onPointerDown = (e: PointerEvent): void => {
    this.canvas.focus({ preventScroll: true });
    if (!this.exports) return;
    const [x, y] = this.pointerCoords(e);
    this.canvas.setPointerCapture?.(e.pointerId);
    this.exports.zrowui_wasm_pointer(PointerKind.Down, x, y, e.button, modifierBits(e));
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (!this.exports) return;
    const [x, y] = this.pointerCoords(e);
    this.exports.zrowui_wasm_pointer(PointerKind.Up, x, y, e.button, modifierBits(e));
  };

  private onPointerLeave = (e: PointerEvent): void => {
    if (!this.exports) return;
    const [x, y] = this.pointerCoords(e);
    this.exports.zrowui_wasm_pointer(PointerKind.Leave, x, y, 0, modifierBits(e));
  };

  private onWheel = (e: WheelEvent): void => {
    if (!this.exports) return;
    // Prevent page scroll while interacting inside the WASM canvas.
    e.preventDefault();
    const [x, y] = this.pointerCoords(e);
    this.exports.zrowui_wasm_wheel(x, y, e.deltaX, e.deltaY, modifierBits(e));
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    if (!this.exports) return;
    const code = domKeyCodeForWasm(e);
    if (
      e.key === 'ArrowUp' ||
      e.key === 'ArrowDown' ||
      e.key === 'ArrowLeft' ||
      e.key === 'ArrowRight' ||
      e.key === 'Space' ||
      e.key === ' ' ||
      e.key === 'Tab'
    ) {
      e.preventDefault();
    }
    this.exports.zrowui_wasm_key(1, code, modifierBits(e));
    if (e.key.length === 1 && !e.metaKey && !e.ctrlKey) {
      this.pushText(e.key);
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    if (!this.exports) return;
    this.exports.zrowui_wasm_key(0, domKeyCodeForWasm(e), modifierBits(e));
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
    this.canvas.addEventListener('pointerleave', this.onPointerLeave);
    this.canvas.addEventListener('wheel', this.onWheel, { passive: false });
    this.canvas.addEventListener('keydown', this.onKeyDown);
    this.canvas.addEventListener('keyup', this.onKeyUp);
    this.imeInput.addEventListener('input', this.onImeInput);

    this.ro = new ResizeObserver(() => this.measureSize());
    this.ro.observe(this.canvas);
  }

  dispose(): void {
    this.disposed = true;
    this.stopLoop();
    this.ro?.disconnect();
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('pointerleave', this.onPointerLeave);
    this.canvas.removeEventListener('wheel', this.onWheel);
    this.canvas.removeEventListener('keydown', this.onKeyDown);
    this.canvas.removeEventListener('keyup', this.onKeyUp);
    this.imeInput.removeEventListener('input', this.onImeInput);
    this.renderer.dispose();
    this.exports = null;
  }
}
