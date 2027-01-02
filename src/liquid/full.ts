import { mountGalleryFull } from '../gallery/full';
import { takeOver } from '../shared/take-over';
import { LIQUID } from './gallery';

mountGalleryFull(takeOver('liquid-full'), LIQUID);
