import type { Gallery } from '../gallery/window';
import measured from '../landing/measured.json';

/** Material 3 is set in Roboto. */
export const MATERIAL: Gallery = {
  title: 'Material 3 gallery',
  module: 'zrowui_material.wasm',
  font: 'Roboto Gallery',
  size: measured.wasm.material.brotli,
};
