import { mountGalleryFull } from '../gallery/full';
import { takeOver } from '../shared/take-over';
import { MATERIAL } from './gallery';

mountGalleryFull(takeOver('material-full'), MATERIAL);
