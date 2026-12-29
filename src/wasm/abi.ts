// Canonical zrowui WASM32 Host ABI (v1).
// Shared single source of truth across:
// - zrowui WASM runtime (app/web_demo -> public/wasm/zrowui_demo.wasm)
// - zrow3 mock workbench (wasm-demo branch -> public/wasm/zrow3_workbench.wasm)
// - zrowui-web WebGL2 instanced renderer & Canvas2D glyph host (src/wasm/host.ts)

export const ZROWUI_WASM_ABI_VERSION = 1;

// Strides matching pkg/vulkan_gen (Instance = 64 B) and pkg/gpu_core (Batch = 36 B).
export const INSTANCE_STRIDE_BYTES = 64;
export const BATCH_STRIDE_BYTES = 36;

export const enum PointerKind {
  Move = 0,
  Down = 1,
  Up = 2,
  Leave = 3,
}

export const enum CursorKind {
  Default = 0,
  Pointer = 1,
  Text = 2,
  Grab = 3,
  Grabbing = 4,
  ColResize = 5,
  RowResize = 6,
  NotAllowed = 7,
}

export const enum WasmCommand {
  SetScene = 1,
  SetTheme = 2, // 0 = dark, 1 = light
  TriggerAction = 3,
  Reset = 4,
  /** 1 when the canvas has the keyboard, 0 when it loses it. A module that does not know it ignores it. */
  TakeKeys = 5,
  /** What became of a copy: 1 when the text is on the clipboard, else 0. */
  Copied = 6,
}

export interface ZrowuiWasmExports {
  memory: WebAssembly.Memory;
  __wasm_call_ctors?: () => void;
  blood_alloc: (size: number, align: number) => number;
  blood_free: (ptr: number, size: number) => void;
  zrowui_wasm_init: (widthPt: number, heightPt: number, dpr: number, dark: number) => number;
  zrowui_wasm_resize: (widthPt: number, heightPt: number, dpr: number) => void;
  zrowui_wasm_tick: (nowMs: number) => number;
  zrowui_wasm_pointer: (kind: number, x: number, y: number, button: number, mods: number) => void;
  /** 1 when something in the module scrolled, 0 when the wheel is for the page. */
  zrowui_wasm_wheel: (x: number, y: number, dx: number, dy: number, mods: number) => number;
  zrowui_wasm_key: (down: number, keyCode: number, mods: number) => void;
  zrowui_wasm_text: (ptr: number, len: number) => void;
  zrowui_wasm_command?: (cmdId: number, arg0: number) => void;
  /** Bytes of text that the module wants on the clipboard, 0 for nothing. Only modules that copy have these two. */
  zrowui_wasm_copy_size?: () => number;
  /** Writes that text to `ptr` and forgets it. The answer is its length. */
  zrowui_wasm_copy?: (ptr: number, len: number) => number;
}

export interface ZrowuiWasmEnvImports {
  gl_upload_atlas: (
    atlasId: number,
    x: number,
    y: number,
    w: number,
    h: number,
    bpp: number,
    ptr: number,
    len: number,
  ) => void;
  gl_upload_image: (imgId: number, w: number, h: number, ptr: number, len: number) => void;
  gl_render_frame: (
    instPtr: number,
    instCount: number,
    batchPtr: number,
    batchCount: number,
    clearR: number,
    clearG: number,
    clearB: number,
    clearA: number,
    widthPx: number,
    heightPx: number,
    dpr: number,
  ) => void;
  /** Asked for by modules with app shaders or pictures. `effectCount` counts words. */
  gl_render_effects: (
    instPtr: number,
    instCount: number,
    batchPtr: number,
    batchCount: number,
    effectPtr: number,
    effectCount: number,
    clearR: number,
    clearG: number,
    clearB: number,
    clearA: number,
    widthPx: number,
    heightPx: number,
    dpr: number,
  ) => void;
  /** -1 when the shader is ready, else the bytes of the compiler's message written at `logPtr`. */
  gl_compile_shader: (slot: number, ptr: number, len: number, logPtr: number, logCap: number) => number;
  gl_forget_shader: (slot: number) => void;
  text_measure: (
    fontId: number,
    sizePx: number,
    weight: number,
    ptr: number,
    len: number,
    outPtr: number,
  ) => void;
  text_raster_glyph: (
    fontId: number,
    sizePx: number,
    weight: number,
    ptr: number,
    len: number,
    outMetricsPtr: number,
    outBufPtr: number,
    outBufCap: number,
  ) => number;
  host_set_cursor: (cursorId: number) => void;
  host_play_cue: (ptr: number, len: number, pan: number) => void;
  host_clock_ms: () => number;
  host_log: (ptr: number, len: number) => void;
}
