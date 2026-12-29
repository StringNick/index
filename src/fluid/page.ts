import { mountGalleryPage } from '../gallery/page';
import { el, link } from '../landing/dom';
import { takeOver } from '../shared/take-over';
import { COMPONENTS, FLUID, KIT_REPOSITORY } from './gallery';

mountGalleryPage(
  takeOver('fluid-app'),
  FLUID,
  'Highlights glide from row to row, and labels grow heavier under the pointer. The components of Fluid Functionalism are written in Blood, and the gallery of the native app runs here as WebAssembly.',
  [
    el(
      'p',
      '',
      COMPONENTS === null ? '' : `There are ${COMPONENTS} components. `,
      'The search field at the top left finds a component; on a narrow screen the menu button opens it. The buttons at the top right change the density, the corners and the theme.',
    ),
    el(
      'p',
      '',
      'This is an independent port of ',
      link('https://www.fluidfunctionalism.com', 'Fluid Functionalism'),
      ' by Micka Touillaud, which has the MIT License. The author did not make or approve this port. The ',
      link('./LICENSES.txt', 'notices of the licences'),
      ' are here.',
      ...(KIT_REPOSITORY ? [' The ', link(KIT_REPOSITORY, 'source of the port'), ' is on GitHub.'] : []),
    ),
  ],
);
