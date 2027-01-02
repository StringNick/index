import { mountGalleryPage } from '../gallery/page';
import { el, link } from '../landing/dom';
import { takeOver } from '../shared/take-over';
import { KITS } from '../landing/kits';
import { LIQUID } from './gallery';

mountGalleryPage(
  takeOver('liquid-app'),
  LIQUID,
  KITS.liquid,
  'Glass that refracts what sits behind it in the window, buttons that melt together in one pass, and knobs that turn into lenses while held. Written in Blood for phone, tablet and desktop; the gallery of the native app runs here as WebAssembly.',
  [
    el(
      'p',
      '',
      'There are 33 pages in six groups: controls, content, navigation, overlays, foundations and two sample apps. ',
      'On a wide window the sidebar lists every page; on a narrower one the scaffold switches to tabs and a bottom tab bar. ',
      'The buttons at the top right open search and the appearance popover for light, dark, glass mode, contrast and text size.',
    ),
    el(
      'p',
      '',
      'Tested headless on macOS and, as the web build, in Chromium; Windows, Linux, iOS, Android and other browsers are untested. ',
      'The kit is licensed under Apache 2.0. ',
      '“Liquid Glass” is Apple’s name for its material. This kit is independent, is not a product of Apple, and contains none of Apple’s fonts, symbols or pictures. The ',
      link('./LICENSES.txt', 'notices of the licences'),
      ' are here.',
    ),
  ],
);
