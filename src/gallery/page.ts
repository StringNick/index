import { createBar } from '../docs/bar';
import { bindFeelDelegation } from '../shared/dom';
import { el, link } from '../landing/dom';
import { addKit, type Kit } from '../landing/kits';
import { mountGallery, type Gallery } from './window';

/** The page around a gallery: its name, a line about it, the window, and `facts` below. `root` is what `takeOver` gave. */
export function mountGalleryPage(root: HTMLElement | null, g: Gallery, kit: Kit, lead: string, facts: HTMLElement[]): void {
  if (!root) return;
  const stage = el('div', 'gallery-window');
  const take = kit.add
    ? el('section', 'gallery-take', el('h2', '', 'Take it into your app'), el('p', '', 'Run this in the app folder of a project, then blood pkg lock.'), addKit(kit))
    : el(
        'section',
        'gallery-take',
        el('h2', '', 'Take it into your app'),
        el(
          'p',
          '',
          'There is no release tag yet, so ',
          el('code', '', 'blood pkg add ...@latest'),
          ' does not apply. Copy the pinned dependencies and workspace grants from the install guide, then run ',
          el('code', '', 'blood pkg lock'),
          ' with Blood 0.0.29.',
        ),
        el('p', 'gallery-links', link(kit.installUrl ?? kit.repository, 'Read INSTALL.md on GitHub', 'gallery-open')),
      );
  const main = el(
    'main',
    'article gallery-page',
    el('h1', '', g.title),
    el('div', 'gallery-top', el('p', 'lead', lead), el('p', 'gallery-links', link(kit.repository, 'Source on GitHub', 'gallery-open'), link('./full/', 'Open full screen', 'gallery-open'))),
    stage,
    take,
    el('section', 'gallery-facts', ...facts),
  );
  root.append(createBar().root, main);
  mountGallery(stage, g, false);
  bindFeelDelegation(document.body);
}
