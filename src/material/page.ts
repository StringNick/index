import { createBar } from '../docs/bar';
import { bindFeelDelegation } from '../shared/dom';
import { takeOver } from '../shared/take-over';
import { el, link } from '../landing/dom';
import { mountGallery } from './window';

function boot(): void {
  const root = takeOver('material-app');
  if (!root) return;
  const stage = el('div', 'material-window');
  const main = el(
    'main',
    'article material-page',
    el('h1', '', 'Material 3 gallery'),
    el(
      'div',
      'material-top',
      el('p', 'lead', 'What a whole design system looks like in zrowui. The components of Material 3 are written in Blood, and the gallery of the native app runs here as WebAssembly.'),
      link('./full/', 'Open full screen', 'material-open'),
    ),
    stage,
    el(
      'section',
      'material-facts',
      el('p', '', 'There are 38 demos in six groups. Ctrl+K finds one. The buttons at the top change the theme, the contrast, the direction of the text and its size.'),
      el(
        'p',
        '',
        'The components follow Material Components for Android, which has the Apache License 2.0. The ',
        link('./LICENSES.txt', 'notices of the licences'),
        ' are here. Google did not make or approve this port.',
      ),
    ),
  );
  root.append(createBar().root, main);
  mountGallery(stage, false);
  bindFeelDelegation(document.body);
}

boot();
