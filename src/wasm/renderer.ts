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
  dispose(): void;
}
