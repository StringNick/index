import { el } from '../landing/dom';
import { takeOver } from '../shared/take-over';
import { mountGallery } from './window';

const root = takeOver('material-full');
if (root) {
  const title = el('h1', 'sr-only', 'Material 3 gallery, full screen');
  const box = el('div', 'material-full-box');
  root.classList.add('material-full');
  root.replaceChildren(title, box);
  mountGallery(box, true);
}
