import { createBar } from '../docs/bar';
import { bindFeelDelegation } from '../shared/dom';
import { el, link } from '../landing/dom';
import { mountGallery, type Gallery } from './window';

/** The page around a gallery: its name, a line about it, the window, and `facts` below. `root` is what `takeOver` gave. */
export function mountGalleryPage(root: HTMLElement | null, g: Gallery, lead: string, facts: HTMLElement[]): void {
  if (!root) return;
  const stage = el('div', 'gallery-window');
  const main = el(
    'main',
    'article gallery-page',
    el('h1', '', g.title),
    el('div', 'gallery-top', el('p', 'lead', lead), link('./full/', 'Open full screen', 'gallery-open')),
    stage,
    el('section', 'gallery-facts', ...facts),
  );
  root.append(createBar().root, main);
  mountGallery(stage, g, false);
  bindFeelDelegation(document.body);
}
