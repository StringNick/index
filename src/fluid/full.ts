import { mountGalleryFull } from '../gallery/full';
import { takeOver } from '../shared/take-over';
import { FLUID } from './gallery';

mountGalleryFull(takeOver('fluid-full'), FLUID);
