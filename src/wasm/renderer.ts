export type WasmBackend = 'WebGL2' | 'Canvas2D';

export interface ZrowuiRenderer {
  readonly backend: WasmBackend;
  uploadAtlas(
    atlasId: number,
    x: number,
    y: number,
    w: number,
    h: number,
    bpp: number,
    pixels: Uint8Array,
  ): void;
  uploadImage(imgId: number, w: number, h: number, pixels: Uint8Array): void;
  renderFrame(
    memoryBuffer: ArrayBuffer,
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
  ): void;
  /** A frame with pictures or effects; `effectPtr` points at `effectCount` words, see `frame-effects.ts`. */
  renderEffects(
    memoryBuffer: ArrayBuffer,
    instPtr: number,
    instCount: number,
    batchPtr: number,
    batchCount: number,
    effectPtr: number,
    effectCount: number,
    clear: [number, number, number, number],
    widthPx: number,
    heightPx: number,
  ): void;
  /** Null when the shader is ready to draw, else what the compiler said. */
  compileShader(slot: number, source: string): string | null;
  forgetShader(slot: number): void;
  /** Lets go of the pictures and shaders of the module that was drawn, for another one to come. */
  reset(): void;
  dispose(): void;
}
