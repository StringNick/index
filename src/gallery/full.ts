import { el } from '../landing/dom';
import { mountGallery, type Gallery } from './window';

/** A gallery in all of the window. `root` is what `takeOver` gave. */
export function mountGalleryFull(root: HTMLElement | null, g: Gallery): void {
  if (!root) return;
  const title = el('h1', 'sr-only', `${g.title}, full screen`);
  const box = el('div', 'gallery-full-box');
  root.classList.add('gallery-full');
  root.replaceChildren(title, box);
  mountGallery(box, g, true);
}
