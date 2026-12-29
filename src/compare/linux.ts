// The run on Linux, written by scripts/compare-linux.ts.
import { measures, type Metric, type Results } from './data';
import raw from './linux.json';

export const linux = raw as unknown as Results;

const all = measures(linux);
export const LINUX = {
  ...all,
  rate: all.rate.map((m) => ({ ...m, enough: 120 })),
  start: { ...all.start, digits: 1, name: 'Later start', about: 'The caches of the driver and of the app are filled. The first picture of zrowui is drawn by the processor. The graphics card takes over after it, and that is not in this number.' },
  first: {
    ...all.start,
    digits: 1,
    name: 'First start',
    about: 'The caches are empty, as after an install. One of the five starts of MyGo found a filled cache, because a start before it had failed: that is its 426.9.',
    of: all.series('counter', 'firstStartupMs'),
  } as Metric,
};
