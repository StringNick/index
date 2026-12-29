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

/** How many components the kit has. The page gives no number while it is null. */
export const COMPONENTS: number | null = 59;

/** The address of the kit's own repository. The page has no link to it while it is empty. */
export const KIT_REPOSITORY: string = '';
