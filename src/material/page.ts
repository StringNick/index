import { mountGalleryPage } from '../gallery/page';
import { el, link } from '../landing/dom';
import { takeOver } from '../shared/take-over';
import { KITS } from '../landing/kits';
import { MATERIAL } from './gallery';

mountGalleryPage(
  takeOver('material-app'),
  MATERIAL,
  KITS.material,
  'What a whole design system looks like in zrowui. The components of Material 3 are written in Blood, and the gallery of the native app runs here as WebAssembly.',
  [
    el('p', '', 'There are 38 components in six groups. Ctrl+K finds one. The two buttons at the top right change the theme, the contrast, the text size, its direction and the motion.'),
    el(
      'p',
      '',
      'The components follow Material Components for Android, which has the Apache License 2.0. The ',
      link('./LICENSES.txt', 'notices of the licences'),
      ' are here. Google did not make or approve this port.',
    ),
  ],
);
