import { createBar } from '../docs/bar';
import { bindFeelDelegation } from '../shared/dom';
import { el, link } from '../landing/dom';
import { addKit, type Kit } from '../landing/kits';
import { mountGallery, type Gallery } from './window';

/** The page around a gallery: its name, a line about it, the window, and `facts` below. `root` is what `takeOver` gave. */
export function mountGalleryPage(root: HTMLElement | null, g: Gallery, kit: Kit, lead: string, facts: HTMLElement[]): void {
  if (!root) return;
  const stage = el('div', 'gallery-window');
  const main = el(
    'main',
    'article gallery-page',
    el('h1', '', g.title),
    el('div', 'gallery-top', el('p', 'lead', lead), el('p', 'gallery-links', link(kit.repository, 'Source on GitHub', 'gallery-open'), link('./full/', 'Open full screen', 'gallery-open'))),
    stage,
    el('section', 'gallery-take', el('h2', '', 'Take it into your app'), el('p', '', 'Run this in the app folder of a project, then blood pkg lock.'), addKit(kit)),
    el('section', 'gallery-facts', ...facts),
  );
  root.append(createBar().root, main);
  mountGallery(stage, g, false);
  bindFeelDelegation(document.body);
}
