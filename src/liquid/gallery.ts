import type { Gallery } from '../gallery/window';
import measured from '../landing/measured.json';

/** Liquid Glass is set in Inter. Its code blocks use the code font of the page. */
export const LIQUID: Gallery = {
  title: 'Liquid Glass gallery',
  module: 'zrowui_liquid.wasm',
  font: 'Inter Gallery',
  alsoDraws: ['Martian Mono'],
  size: measured.wasm.liquid.brotli,
};
