import type { Gallery } from '../gallery/window';
import measured from '../landing/measured.json';

/** Fluid Functionalism is set in Inter. Its code blocks use the code font of the page. */
export const FLUID: Gallery = {
  title: 'Fluid Functionalism gallery',
  module: 'zrowui_fluidkit.wasm',
  font: 'Inter Gallery',
  alsoDraws: ['Martian Mono'],
  size: measured.wasm.fluid.brotli,
};
