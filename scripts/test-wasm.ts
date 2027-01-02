import { resolve } from 'node:path';

const IMPORTS = [
  'env.gl_compile_shader',
  'env.gl_forget_shader',
  'env.gl_render_effects',
  'env.gl_render_frame',
  'env.gl_upload_atlas',
  'env.gl_upload_image',
  'env.host_clock_ms',
  'env.host_log',
  'env.host_play_cue',
  'env.host_set_cursor',
  'env.text_measure',
  'env.text_raster_glyph',
];

const EXPECTED_EXPORTS = [
  '__blood_last_trap_ptr',
  '__wasm_call_ctors',
  'blood_alloc',
  'blood_free',
  'memory',
  'zrowui_wasm_command',
  'zrowui_wasm_init',
  'zrowui_wasm_key',
  'zrowui_wasm_pointer',
  'zrowui_wasm_resize',
  'zrowui_wasm_text',
  'zrowui_wasm_tick',
  'zrowui_wasm_wheel',
];

interface WasmExports {
  memory: WebAssembly.Memory;
  __wasm_call_ctors?: () => void;
  blood_alloc: (size: number, align: number) => number;
  blood_free: (ptr: number, size: number) => void;
  zrowui_wasm_init: (w: number, h: number, dpr: number, dark: number) => number;
  zrowui_wasm_resize: (w: number, h: number, dpr: number) => void;
  zrowui_wasm_tick: (nowMs: number) => number;
  zrowui_wasm_pointer: (kind: number, x: number, y: number, button: number, mods: number) => void;
  zrowui_wasm_wheel: (x: number, y: number, dx: number, dy: number, mods: number) => number;
  zrowui_wasm_key: (down: number, keyCode: number, mods: number) => void;
  zrowui_wasm_text: (ptr: number, len: number) => void;
  zrowui_wasm_command: (cmdId: number, arg0: number) => void;
}

interface FrameSnapshot {
  instCount: number;
  batchCount: number;
  clear: [number, number, number, number];
  minX: number;
  minY: number;
  rootRect: { x: number; y: number; w: number; h: number } | null;
}

interface CheckRow {
  target: string;
  check: string;
  detail: string;
  pass: boolean;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8');
const results: CheckRow[] = [];

function record(target: string, check: string, pass: boolean, detail: string): void {
  results.push({ target, check, pass, detail });
}

function luminance(c: [number, number, number, number]): number {
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

function sameList(actual: string[], expected: string[]): boolean {
  if (actual.length !== expected.length) return false;
  for (let i = 0; i < actual.length; i++) {
    if (actual[i] !== expected[i]) return false;
  }
  return true;
}

const COPY_EXPORTS = ['zrowui_wasm_copy', 'zrowui_wasm_copy_size'];

async function createHarness(fileName: string) {
  const fullPath = resolve(import.meta.dir, '..', 'public', 'wasm', fileName);
  const bytes = await Bun.file(fullPath).arrayBuffer();
  const mod = new WebAssembly.Module(bytes);

  const imports = WebAssembly.Module.imports(mod)
    .map((imp) => `${imp.module}.${imp.name}`)
    .sort();
  const exportsList = WebAssembly.Module.exports(mod)
    .map((exp) => exp.name)
    .sort();

  record(
    fileName,
    `ABI imports (${IMPORTS.length} env.*)`,
    sameList(imports, IMPORTS),
    `${imports.length} imports${sameList(imports, IMPORTS) ? '' : ` (got: ${imports.join(', ')})`}`,
  );
  // A module that puts text on the clipboard has two more, never only one of them.
  const wanted = exportsList.some((e) => COPY_EXPORTS.includes(e)) ? [...EXPECTED_EXPORTS, ...COPY_EXPORTS].sort() : EXPECTED_EXPORTS;
  record(
    fileName,
    `ABI exports (${wanted.length})`,
    sameList(exportsList, wanted),
    `${exportsList.length} exports${sameList(exportsList, wanted) ? '' : ` (got: ${exportsList.join(', ')})`}`,
  );

  let exports!: WasmExports;
  let nowMs = 1000;
  let lastFrame: FrameSnapshot | null = null;
  let drawn = 0;
  const cues: string[] = [];
  const logs: string[] = [];
  // What the page's compiler was given, and what it answers: '' for a shader that is fine.
  const shaders: string[] = [];
  let shaderAnswer = '';
  let effectWords: number[] = [];
  // An effect frame stands this many pixels further right and down, and says so in its second word.
  let pad = 0;

  const env: WebAssembly.ModuleImports = {
    gl_upload_atlas: () => {},
    gl_upload_image: () => {},
    gl_compile_shader: (_slot: number, ptr: number, len: number, logPtr: number, logCap: number) => {
      shaders.push(decoder.decode(new Uint8Array(exports.memory.buffer, ptr, len)));
      if (!shaderAnswer) return -1;
      return encoder.encodeInto(shaderAnswer, new Uint8Array(exports.memory.buffer, logPtr, logCap)).written;
    },
    gl_forget_shader: () => {},
    gl_render_effects: (
      instPtr: number,
      instCount: number,
      batchPtr: number,
      batchCount: number,
      wordPtr: number,
      wordCount: number,
      ...rest: number[]
    ) => {
      effectWords = [...new Uint32Array(exports.memory.buffer, wordPtr, wordCount)];
      pad = effectWords[1];
      (env.gl_render_frame as (...args: number[]) => void)(instPtr, instCount, batchPtr, batchCount, ...rest);
      pad = 0;
    },
    gl_render_frame: (
      instPtr: number,
      instCount: number,
      _batchPtr: number,
      batchCount: number,
      clearR: number,
      clearG: number,
      clearB: number,
      clearA: number,
    ) => {
      drawn += 1;
      let minX = Number.POSITIVE_INFINITY;
      let minY = Number.POSITIVE_INFINITY;
      let rootRect: FrameSnapshot['rootRect'] = null;
      if (instCount > 0) {
        const f32 = new Float32Array(exports.memory.buffer, instPtr, instCount * 16);
        for (let i = 0; i < instCount; i++) {
          const base = i * 16;
          const kind = f32[base + 12];
          const x = f32[base] - pad;
          const y = f32[base + 1] - pad;
          const w = f32[base + 2];
          const h = f32[base + 3];
          if (kind < 3.5 && w > 0 && h > 0) {
            if (!rootRect) rootRect = { x, y, w, h };
            if (x < minX) minX = x;
            if (y < minY) minY = y;
          }
        }
      }
      lastFrame = {
        instCount,
        batchCount,
        clear: [clearR, clearG, clearB, clearA],
        minX,
        minY,
        rootRect,
      };
    },
    text_measure: (_fontId: number, sizePx: number, _weight: number, ptr: number, len: number, outPtr: number) => {
      const text = len > 0 ? decoder.decode(new Uint8Array(exports.memory.buffer, ptr, len)) : '';
      const out = new Float32Array(exports.memory.buffer, outPtr, 3);
      out[0] = text.length * sizePx * 0.56;
      out[1] = sizePx * 0.8;
      out[2] = sizePx * 0.2;
    },
    text_raster_glyph: (
      _fontId: number,
      sizePx: number,
      _weight: number,
      _ptr: number,
      _len: number,
      outMetricsPtr: number,
      outBufPtr: number,
      outBufCap: number,
    ) => {
      const w = Math.max(1, Math.min(64, Math.ceil(sizePx * 0.6)));
      const h = Math.max(1, Math.min(64, Math.ceil(sizePx)));
      const need = w * h;
      const metrics = new Float32Array(exports.memory.buffer, outMetricsPtr, 5);
      metrics[0] = w;
      metrics[1] = h;
      metrics[2] = 0;
      metrics[3] = h * 0.8;
      metrics[4] = w;
      if (outBufPtr > 0 && outBufCap >= need) {
        new Uint8Array(exports.memory.buffer, outBufPtr, need).fill(180);
      }
      return need;
    },
    host_set_cursor: () => {},
    host_play_cue: (ptr: number, len: number) => {
      if (len > 0) cues.push(decoder.decode(new Uint8Array(exports.memory.buffer, ptr, len)));
    },
    host_clock_ms: () => nowMs,
    host_log: (ptr: number, len: number) => {
      if (len > 0) logs.push(decoder.decode(new Uint8Array(exports.memory.buffer, ptr, len)));
    },
  };

  const instance = await WebAssembly.instantiate(mod, { env });
  exports = instance.exports as unknown as WasmExports;
  exports.__wasm_call_ctors?.();

  const tick = (dtMs = 16): number => {
    nowMs += dtMs;
    return exports.zrowui_wasm_tick(nowMs);
  };

  const pushText = (text: string): void => {
    const encoded = encoder.encode(text);
    const ptr = exports.blood_alloc(encoded.byteLength, 16);
    if (ptr === 0) throw new Error(`${fileName}: blood_alloc returned 0`);
    new Uint8Array(exports.memory.buffer, ptr, encoded.byteLength).set(encoded);
    try {
      exports.zrowui_wasm_text(ptr, encoded.byteLength);
    } finally {
      exports.blood_free(ptr, encoded.byteLength);
    }
  };

  const click = (x: number, y: number): void => {
    exports.zrowui_wasm_pointer(0, x, y, 0, 0);
    exports.zrowui_wasm_pointer(1, x, y, 0, 0);
    exports.zrowui_wasm_pointer(2, x, y, 0, 0);
  };

  const frame = (): FrameSnapshot => {
    if (!lastFrame) throw new Error(`${fileName}: gl_render_frame was never invoked`);
    return lastFrame;
  };

  return {
    exports,
    sizeBytes: bytes.byteLength,
    tick,
    pushText,
    click,
    frame,
    drawn: () => drawn,
    shaders,
    answerShaders: (text: string) => {
      shaderAnswer = text;
    },
    effectWords: () => effectWords,
    cues,
    logs,
  };
}

async function testDemoWasm(): Promise<void> {
  const name = 'zrowui_demo.wasm';
  const h = await createHarness(name);
  const rc = h.exports.zrowui_wasm_init(960, 560, 1, 1);
  h.tick();
  const f0 = h.frame();
  record(
    name,
    'init OK & non-zero frame',
    rc === 0 && f0.instCount > 0 && f0.batchCount > 0,
    `rc=${rc}, inst=${f0.instCount}, batch=${f0.batchCount}`,
  );

  const sceneCounts: string[] = [];
  let scenesOk = true;
  for (let scene = 0; scene < 8; scene++) {
    h.exports.zrowui_wasm_command(1, scene);
    h.tick();
    const f = h.frame();
    sceneCounts.push(`s${scene}:${f.instCount}/${f.batchCount}`);
    if (f.instCount <= 0 || f.batchCount <= 0) scenesOk = false;
  }
  record(name, '8 scenes render (SetScene 0..7)', scenesOk, sceneCounts.join(', '));

  // Theme flip
  h.exports.zrowui_wasm_command(1, 0);
  h.exports.zrowui_wasm_command(2, 1);
  h.tick();
  const lightLum = luminance(h.frame().clear);
  h.exports.zrowui_wasm_command(2, 0);
  h.tick();
  const darkLum = luminance(h.frame().clear);
  record(
    name,
    'SetTheme flips dark/light clear color',
    lightLum > 0.7 && darkLum < 0.2,
    `lightLum=${lightLum.toFixed(3)}, darkLum=${darkLum.toFixed(3)}`,
  );

  // Pointer click emits feel cues
  h.cues.length = 0;
  for (let y = 120; y <= 340; y += 35) {
    for (let x = 100; x <= 560; x += 65) {
      h.click(x, y);
      h.tick();
    }
  }
  const uniqueCues = [...new Set(h.cues)];
  record(
    name,
    'pointer click emits feel cues',
    uniqueCues.length > 0,
    uniqueCues.length > 0 ? uniqueCues.slice(0, 6).join(', ') : 'none emitted',
  );

  // Wheel scroll on Scene 2 changes instances
  h.exports.zrowui_wasm_command(1, 2);
  h.tick();
  const s2Before = h.frame().instCount;
  const upAtTop = h.exports.zrowui_wasm_wheel(480, 300, 0, -480, 0);
  const down = h.exports.zrowui_wasm_wheel(480, 300, 0, 480, 0);
  record(name, 'The list takes the wheel while it can move, else the page', upAtTop === 0 && down === 1, `up at the top=${upAtTop}, down=${down}`);
  h.tick();
  const s2After = h.frame().instCount;
  record(
    name,
    'Scene 2 wheel updates instances',
    s2After !== s2Before,
    `${s2Before} -> ${s2After}`,
  );

  // Text insert on Scene 3 updates instances
  h.exports.zrowui_wasm_command(1, 3);
  h.tick();
  // Focus the editable text field.
  h.click(250, 173);
  h.tick();
  const s3Before = h.frame().instCount;
  h.pushText('Hello Blood!');
  h.tick();
  const s3After = h.frame().instCount;
  record(
    name,
    'Scene 3 text insert updates instances',
    s3After !== s3Before,
    `${s3Before} -> ${s3After}`,
  );

  // The shader lab gives the page one text for each shader it shows, and draws with an effect frame.
  h.exports.zrowui_wasm_command(1, 4);
  for (let i = 0; i < 4; i++) h.tick();
  const words = h.effectWords();
  record(
    name,
    'Scene 4 hands its shader to the page and draws it',
    h.shaders.some((t) => t.startsWith('#version 300 es')) && words[0] === 1 && words[3] === 1 && words[4] > 0,
    `${h.shaders.length} shaders, ${words[3]} shades, ${words[4]} steps`,
  );

  // An edit that does not compile leaves the last good picture: the frame still has its shade.
  const given = h.shaders.length;
  // The first slider at the end of its way: the number is in the code, and nothing was compiled for it.
  h.click(900, 100);
  for (let i = 0; i < 4; i++) h.tick();
  record(name, 'a slider changes the picture without a compilation', h.shaders.length === given && h.effectWords()[3] === 1, `${h.shaders.length - given} more shaders compiled`);

  h.answerShaders("ERROR: 0:1: 'oops' : syntax error");
  h.click(800, 420);
  h.pushText('oops ');
  for (let i = 0; i < 6; i++) h.tick();
  record(
    name,
    'a broken edit reaches the compiler and keeps the picture',
    h.shaders.length > given && h.shaders.slice(given).some((t) => t.includes('oops ')) && h.effectWords()[3] === 1,
    `${h.shaders.length - given} more shaders compiled`,
  );
}

async function testWorkbenchWasm(): Promise<void> {
  const name = 'zrow3_workbench.wasm';
  const h = await createHarness(name);
  const rc = h.exports.zrowui_wasm_init(1040, 640, 1, 1);
  h.tick();
  const f0 = h.frame();
  record(
    name,
    'init OK & non-zero frame',
    rc === 0 && f0.instCount > 0 && f0.batchCount > 0,
    `rc=${rc}, inst=${f0.instCount}, batch=${f0.batchCount}`,
  );

  const originOk =
    f0.rootRect !== null && f0.minX < 40 && f0.minY < 40 && f0.rootRect.x < 40 && f0.rootRect.y < 40;
  record(
    name,
    'root background starts at the corner of the window',
    originOk,
    `minX=${f0.minX}, minY=${f0.minY}, root=(${f0.rootRect?.x ?? '?'},${f0.rootRect?.y ?? '?'})`,
  );

  // Sidebar click switches session
  const beforeSidebar = f0.instCount;
  h.click(110, 160);
  h.tick();
  const afterSidebar = h.frame().instCount;
  record(
    name,
    'sidebar click switches session',
    afterSidebar !== beforeSidebar,
    `${beforeSidebar} -> ${afterSidebar}`,
  );

  // + New session via command(3, 0)
  h.exports.zrowui_wasm_command(3, 0);
  h.tick();
  const afterNewSession = h.frame().instCount;
  record(
    name,
    'command(3, 0) opens new session',
    afterNewSession !== afterSidebar,
    `${afterSidebar} -> ${afterNewSession}`,
  );

  // Text insert + Enter starts a reply: frames now (bit 1) or at a time (bit 2) until it is whole, then neither.
  h.pushText('Explain HitGrid');
  h.tick();
  const afterText = h.frame().instCount;
  h.exports.zrowui_wasm_key(1, 13, 0);
  h.exports.zrowui_wasm_key(0, 13, 0);
  // Without the keyboard no caret blinks: what is left is the reply.
  h.exports.zrowui_wasm_command(5, 0);
  h.exports.zrowui_wasm_pointer(3, 0, 0, 0, 0);

  let sawTrue = false;
  let sawFalse = false;
  let settledTick = -1;
  const distinctInsts = new Set<number>();
  for (let i = 0; i < 160; i++) {
    const bits = h.tick(50);
    const wantsNext = (bits & 6) !== 0;
    distinctInsts.add(h.frame().instCount);
    if (wantsNext) {
      sawTrue = true;
    } else if (sawTrue) {
      sawFalse = true;
      settledTick = i;
      break;
    }
  }
  const textOk = afterText !== afterNewSession;
  const streamOk = sawTrue && sawFalse && distinctInsts.size >= 5;
  record(
    name,
    'composer text insert updates frame',
    textOk,
    `${afterNewSession} -> ${afterText}`,
  );
  record(
    name,
    'Enter triggers multi-frame streaming',
    streamOk,
    `wantsNext true->false=${sawTrue}->${sawFalse}, frames=${distinctInsts.size}, settledAt=${settledTick}`,
  );

  for (let i = 0; i < 40; i++) h.tick(100);
  const drawnBefore = h.drawn();
  let answers = 0;
  for (let i = 0; i < 600; i++) answers |= h.tick(16);
  record(
    name,
    'at rest: no frame and no timer for 10 s',
    h.drawn() === drawnBefore && answers === 0,
    `${h.drawn() - drawnBefore} frames, answer ${answers}`,
  );

  // Command+K, and Control+K for those without a Mac
  h.exports.zrowui_wasm_command(5, 1);
  h.tick();
  for (const [label, mod] of [['Command+K', 8], ['Control+K', 2]] as const) {
    const closed = h.frame().instCount;
    h.exports.zrowui_wasm_key(1, 75, mod);
    for (let i = 0; i < 30; i++) h.tick();
    const open = h.frame().instCount;
    h.exports.zrowui_wasm_key(1, 27, 0);
    for (let i = 0; i < 30; i++) h.tick();
    record(name, `${label} opens the palette, Escape closes it`, open > closed + 40 && h.frame().instCount < open, `${closed} -> ${open} -> ${h.frame().instCount}`);
  }

  // The log of 200,000 lines, in a window wide enough for it to be there from the start
  h.exports.zrowui_wasm_resize(1280, 760, 1);
  h.exports.zrowui_wasm_command(4, 0);
  for (let i = 0; i < 30; i++) h.tick();
  const top = h.frame().instCount;
  let most = 0;
  for (let i = 0; i < 400; i++) {
    h.exports.zrowui_wasm_wheel(1100, 400, 0, 12_000, 0);
    h.tick();
    most = Math.max(most, h.frame().instCount);
  }
  h.exports.zrowui_wasm_wheel(1100, 400, 0, 1e9, 0);
  h.tick();
  const past = h.exports.zrowui_wasm_wheel(1100, 400, 0, 120, 0);
  const back = h.exports.zrowui_wasm_wheel(1100, 400, 0, -120, 0);
  record(name, 'At its end the file gives the wheel to the page', past === 0 && back === 1, `further=${past}, back=${back}`);
  record(name, '200,000 lines: the frame stays the same size to the end', most > 0 && most < top * 1.6, `top=${top}, most=${most}`);
}

async function testMaterialWasm(): Promise<void> {
  const name = 'zrowui_material.wasm';
  const h = await createHarness(name);
  const rc = h.exports.zrowui_wasm_init(960, 640, 1, 1);
  h.tick();
  const f0 = h.frame();
  record(
    name,
    'init OK & non-zero frame',
    rc === 0 && f0.instCount > 0 && f0.batchCount > 0,
    `rc=${rc}, inst=${f0.instCount}, batch=${f0.batchCount}`,
  );

  // Theme flip: command 2, 0 is dark.
  h.exports.zrowui_wasm_command(2, 0);
  h.tick();
  const darkLum = luminance(h.frame().clear);
  h.exports.zrowui_wasm_command(2, 1);
  h.tick();
  const lightLum = luminance(h.frame().clear);
  record(
    name,
    'SetTheme flips dark/light clear color',
    lightLum > 0.7 && darkLum < 0.2,
    `lightLum=${lightLum.toFixed(3)}, darkLum=${darkLum.toFixed(3)}`,
  );

  // Pointer over the window draws and emits cues.
  h.cues.length = 0;
  for (let y = 120; y <= 560; y += 40) {
    for (let x = 120; x <= 860; x += 80) {
      h.click(x, y);
      h.tick();
    }
  }
  record(name, 'pointer clicks draw and emit feel cues', h.cues.length > 0 && h.frame().instCount > 0, `cues=${h.cues.length}`);

  // Wheel: the module scrolls its lists, and gives the wheel to the page at the end.
  h.exports.zrowui_wasm_wheel(480, 320, 0, 1e9, 0);
  h.tick();
  const past = h.exports.zrowui_wasm_wheel(480, 320, 0, 120, 0);
  record(name, 'at its end the file gives the wheel to the page', past === 0, `further=${past}`);
}

async function testFluidWasm(): Promise<void> {
  const name = 'zrowui_fluidkit.wasm';
  const h = await createHarness(name);
  const settle = (): void => {
    for (let i = 0; i < 90; i++) h.tick();
  };
  const rc = h.exports.zrowui_wasm_init(960, 640, 1, 1);
  h.tick();
  const f0 = h.frame();
  record(name, 'init OK & non-zero frame', rc === 0 && f0.instCount > 0 && f0.batchCount > 0, `rc=${rc}, inst=${f0.instCount}, batch=${f0.batchCount}`);
  const root = f0.rootRect;
  record(
    name,
    'the ground covers the window from its corner',
    root !== null && root.x === 0 && root.y === 0 && root.w === 960 && root.h === 640,
    `root=(${root?.x}, ${root?.y}, ${root?.w}, ${root?.h})`,
  );

  // Theme flip: command 2, 0 is dark.
  h.exports.zrowui_wasm_command(2, 1);
  h.tick();
  const lightLum = luminance(h.frame().clear);
  h.exports.zrowui_wasm_command(2, 0);
  h.tick();
  const darkLum = luminance(h.frame().clear);
  record(name, 'SetTheme flips dark/light clear color', lightLum > 0.7 && darkLum < 0.2, `lightLum=${lightLum.toFixed(3)}, darkLum=${darkLum.toFixed(3)}`);

  // Narrow, the list of components gives way to a button.
  settle();
  const wide = h.frame();
  h.exports.zrowui_wasm_resize(390, 640, 1);
  settle();
  const narrow = h.frame();
  record(
    name,
    'resize lays the gallery out again',
    narrow.rootRect?.w === 390 && narrow.instCount < wide.instCount,
    `root ${wide.rootRect?.w} -> ${narrow.rootRect?.w}, inst ${wide.instCount} -> ${narrow.instCount}`,
  );
  h.exports.zrowui_wasm_resize(960, 640, 1);
  settle();
  record(name, 'and back again', h.frame().rootRect?.w === 960 && h.frame().instCount === wide.instCount, `inst=${h.frame().instCount}`);

  // The list of components scrolls, and gives the wheel to the page at both ends.
  const up = h.exports.zrowui_wasm_wheel(120, 400, 0, -120, 0);
  const down = h.exports.zrowui_wasm_wheel(120, 400, 0, 120, 0);
  h.exports.zrowui_wasm_wheel(120, 400, 0, 1e9, 0);
  settle();
  const past = h.exports.zrowui_wasm_wheel(120, 400, 0, 120, 0);
  record(name, 'the list takes the wheel while it can move, else the page', up === 0 && down === 1 && past === 0, `up at the top=${up}, down=${down}, further=${past}`);

  // A tooltip comes after a pause in which nothing moves, so the module has to ask for a tick at a time (bit 2) or the page never wakes it.
  h.exports.zrowui_wasm_pointer(0, 780, 23, 0, 0);
  let later = h.tick();
  for (let i = 0; i < 60 && (later & 2) !== 0; i++) later = h.tick();
  const without = h.frame().instCount;
  if ((later & 4) !== 0) h.tick(later >> 8);
  settle();
  record(name, 'a tooltip asks for its time and comes', (later & 4) !== 0 && h.frame().instCount > without, `wait=${later >> 8} ms, ${without} -> ${h.frame().instCount}`);
  h.exports.zrowui_wasm_pointer(3, 0, 0, 0, 0);

  // What is typed in the search field filters the list: a word that no component has leaves next to nothing of it.
  h.click(123, 70);
  settle();
  const all = h.frame().instCount;
  h.pushText('zzqx');
  settle();
  const none = h.frame().instCount;
  for (let i = 0; i < 4; i++) {
    h.exports.zrowui_wasm_key(1, 8, 0);
    h.exports.zrowui_wasm_key(0, 8, 0);
    h.tick();
  }
  settle();
  const again = h.frame().instCount;
  record(name, 'the search field filters the list, Backspace brings it back', none < all - 40 && again > none + 40, `${all} -> ${none} -> ${again}`);

  // Every part of the window can be pressed.
  h.cues.length = 0;
  for (let y = 120; y <= 600; y += 40) {
    for (let x = 60; x <= 900; x += 70) {
      h.click(x, y);
      h.tick();
    }
  }
  record(name, 'pointer clicks draw and emit feel cues', h.cues.length > 0 && h.frame().instCount > 0, `cues=${h.cues.length}`);

  // At rest: a new start, so that no demo is running, without the pointer and the keyboard. A tick always draws here, so what counts is
  // that the module asks for no other one, now (bit 1) or later (bit 2).
  h.exports.zrowui_wasm_init(960, 640, 1, 1);
  h.exports.zrowui_wasm_command(5, 0);
  h.exports.zrowui_wasm_pointer(3, 0, 0, 0, 0);
  for (let i = 0; i < 40; i++) h.tick(100);
  let asked = 0;
  for (let i = 0; i < 600; i++) if ((h.tick() & 6) !== 0) asked += 1;
  record(name, 'at rest: asks for no frame and no timer for 10 s', asked === 0, `asked ${asked} times`);
  h.exports.zrowui_wasm_pointer(0, 120, 340, 0, 0);
  const woke = (h.tick() & 2) !== 0;
  let steps = 0;
  while (steps < 200 && (h.tick() & 6) !== 0) steps += 1;
  record(name, 'the pointer wakes it, and it rests again', woke && steps > 3 && steps < 200, `woke=${woke}, ${steps} frames`);
}

async function testLiquidWasm(): Promise<void> {
  const name = 'zrowui_liquid.wasm';
  const h = await createHarness(name);
  const settle = (): void => {
    for (let i = 0; i < 90; i++) h.tick();
  };
  const rc = h.exports.zrowui_wasm_init(960, 640, 1, 1);
  h.tick();
  const f0 = h.frame();
  record(name, 'init OK & non-zero frame', rc === 0 && f0.instCount > 0 && f0.batchCount > 0, `rc=${rc}, inst=${f0.instCount}, batch=${f0.batchCount}`);
  const root = f0.rootRect;
  record(
    name,
    'the ground covers the window from its corner',
    root !== null && root.x === 0 && root.y === 0 && root.w === 960 && root.h === 640,
    `root=(${root?.x}, ${root?.y}, ${root?.w}, ${root?.h})`,
  );

  // Theme flip: command 2, 0 is dark.
  h.exports.zrowui_wasm_command(2, 1);
  h.tick();
  const lightLum = luminance(h.frame().clear);
  h.exports.zrowui_wasm_command(2, 0);
  h.tick();
  const darkLum = luminance(h.frame().clear);
  record(name, 'SetTheme flips dark/light clear color', lightLum > 0.7 && darkLum < 0.2, `lightLum=${lightLum.toFixed(3)}, darkLum=${darkLum.toFixed(3)}`);

  // Narrow, the sidebar gives way to the phone tab bar.
  settle();
  const wide = h.frame();
  h.exports.zrowui_wasm_resize(390, 640, 1);
  settle();
  const narrow = h.frame();
  record(
    name,
    'resize lays the gallery out again',
    narrow.rootRect?.w === 390 && narrow.instCount > 0 && narrow.instCount !== wide.instCount,
    `root ${wide.rootRect?.w} -> ${narrow.rootRect?.w}, inst ${wide.instCount} -> ${narrow.instCount}`,
  );
  h.exports.zrowui_wasm_resize(960, 640, 1);
  settle();
  record(name, 'and back again', h.frame().rootRect?.w === 960 && h.frame().instCount > 0, `inst=${h.frame().instCount}`);

  // Wheel scrolling over the main content and giving the wheel to the page at the top and bottom ends.
  const up = h.exports.zrowui_wasm_wheel(600, 320, 0, -120, 0);
  const down = h.exports.zrowui_wasm_wheel(600, 320, 0, 120, 0);
  for (let i = 0; i < 60; i++) {
    h.exports.zrowui_wasm_wheel(600, 320, 0, 1200, 0);
    h.tick();
  }
  settle();
  const past = h.exports.zrowui_wasm_wheel(600, 320, 0, 120, 0);
  record(name, 'the content takes the wheel while it can move, else the page', up === 0 && down === 1 && past === 0, `up at the top=${up}, down=${down}, further=${past}`);

  // Pointer presses draw cleanly across the window.
  for (let y = 120; y <= 560; y += 60) {
    for (let x = 80; x <= 880; x += 100) {
      h.click(x, y);
      h.tick();
    }
  }
  record(name, 'pointer clicks draw cleanly', h.frame().instCount > 0, `inst=${h.frame().instCount}`);

  // At rest: fresh start with no pointer, asks for no frame and no timer for 10 s.
  h.exports.zrowui_wasm_init(960, 640, 1, 1);
  h.exports.zrowui_wasm_pointer(3, 0, 0, 0, 0);
  for (let i = 0; i < 40; i++) h.tick(100);
  let asked = 0;
  for (let i = 0; i < 600; i++) if ((h.tick() & 6) !== 0) asked += 1;
  record(name, 'at rest: asks for no frame and no timer for 10 s', asked === 0, `asked ${asked} times`);
}

async function main(): Promise<void> {
  await testDemoWasm();
  await testWorkbenchWasm();
  await testMaterialWasm();
  await testFluidWasm();
  await testLiquidWasm();

  const targetW = Math.max('Binary'.length, ...results.map((r) => r.target.length));
  const checkW = Math.max('Check'.length, ...results.map((r) => r.check.length));
  const statusW = 6;

  console.log(
    `${'Binary'.padEnd(targetW)}  ${'Status'.padEnd(statusW)}  ${'Check'.padEnd(checkW)}  Detail`,
  );
  console.log(
    `${'-'.repeat(targetW)}  ${'-'.repeat(statusW)}  ${'-'.repeat(checkW)}  ------`,
  );
  for (const r of results) {
    console.log(
      `${r.target.padEnd(targetW)}  ${(r.pass ? 'PASS' : 'FAIL').padEnd(statusW)}  ${r.check.padEnd(checkW)}  ${r.detail}`,
    );
  }

  const failed = results.filter((r) => !r.pass);
  console.log('');
  console.log(`${results.length - failed.length}/${results.length} checks passed.`);
  if (failed.length > 0) {
    process.exit(1);
  }
}

await main();
