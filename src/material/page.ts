import { bindFeelDelegation } from '../shared/dom';
import { takeOver } from '../shared/take-over';
import { el, link } from '../landing/dom';
import { mountGallery } from './window';

function boot(): void {
  const app = takeOver('material-app');
  if (!app) return;
  const windowBox = el('div', 'material-window');
  const main = el(
    'main',
    'material-page',
    el('p', 'material-back', link('../', 'zrowui')),
    el('h1', '', 'Material 3 gallery'),
    el(
      'p',
      'lead',
      'The Material 3 components of Material Components for Android, ported to zrowui. This is the gallery of the native app, built as WebAssembly and run in this page.',
    ),
    el('p', 'material-open', link('./full/', 'Open full screen')),
    windowBox,
    el(
      'section',
      'material-facts',
      el('h2', '', 'About this gallery'),
      el('p', '', 'It has 38 demos in six groups, and an overview with a search over them. The demos were run headless and checked, not by eye on every device.'),
      el(
        'p',
        '',
        'Material Components for Android is licensed under the Apache License 2.0. Roboto is licensed under the SIL Open Font License 1.1. Both notices are in ',
        link('./LICENSES.txt', 'LICENSES.txt'),
        '.',
      ),
      el('p', '', 'This is not made or endorsed by Google.'),
    ),
  );
  app.append(main);
  mountGallery(windowBox, false);
  bindFeelDelegation(document.body);
}

boot();
