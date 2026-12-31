// The run on an iPhone, zrowui next to Expo, written by scripts/compare-ios.ts.
import raw from './ios.json';
import { PHONE_SIDES } from './android';
import type { Metric, Series } from './data';

export const ios = raw as unknown as {
  date: string;
  device: { model: string; ios: string; chip: string; display: string };
  versions: Record<string, string>;
  withTouch: boolean;
  repeated: number;
  rows: Record<string, Record<string, Series & { runs: number }>>;
};

const used = new Set<string>();
function row(label: string, name: string, unit: string, digits: number, about = ''): Metric {
  const values = ios.rows[label];
  if (!values) throw new Error(`ios.json has no row "${label}"`);
  used.add(label);
  return { name, about, unit, digits, better: 'less', of: (id) => values[id] };
}

export const IOS = {
  start: [
    row('Ordinary start, from the start command: the page can be recognised', 'Start, the page can be recognised', 'ms', 0, 'From the launch command until the page is visible. Expo run 4 had an outlier at 2 ms.'),
    row('Ordinary start, after first screen change: the page can be recognised', 'Start, after first screen change', 'ms', 0, 'Removes the fixed iOS launch animation delay before the first pixel changes.'),
    row('Ordinary start, from the start command: the page is complete and rests', 'Start, the page is complete and rests', 'ms', 0, 'All words are in their place at full brightness and the screen settles.'),
    row('Start with cleared caches, from the start command: the page can be recognised', 'First start (cleared caches), page recognised', 'ms', 0, 'Prebuilt Metal shaders are embedded in zrowui 0.4.1 so no runtime shader compile stalls startup.'),
    row('Start with cleared caches, after first screen change: the page can be recognised', 'First start (cleared caches), after first change', 'ms', 0, 'Effectively tied after iOS hands the screen to the app.'),
    row('Start with cleared caches, from the start command: the page is complete and rests', 'First start (cleared caches), page rests', 'ms', 0, 'Expo finishes settling slightly earlier here.'),
  ],
  cpu: [
    row('streamed answer: CPU time per second', 'Chat, processor time a second', 'ms', 1, 'An answer growing by 30 words a second under 30 messages. 3.3× less CPU than Expo.'),
    row('60 moving cards, at 120 Hz: CPU time per second', 'Cards, processor time a second', 'ms', 1, '60 cards that move, turn, grow and fade at 120 Hz. 2.4× less CPU than Expo.'),
    row('Idle CPU 6 s after the start', 'Processor at rest, 6 s after start', 'ms/s', 1, 'zrowui sleeps when nothing moves; Expo keeps waking at ~21 ms/s.'),
  ],
  frames: [
    row('streamed answer: gaps of more than 50 ms', 'Chat, gaps of more than 50 ms', '', 0, 'Strict >50.000 ms threshold: all zrowui gaps are 50.0 ms (0 above 52 ms); Expo has 21–31 above 52 ms (up to 58.3 ms).'),
    row('60 moving cards, at 120 Hz: late frames', 'Cards, late frames at 120 Hz', '%', 2),
    row('60 moving cards, at 120 Hz: longest gap between two frames', 'Cards, longest gap between two frames', 'ms', 1),
  ],
  memory: [
    row('Memory 6 s after the start (physical footprint)', 'Memory at rest, 6 s after start', 'MB', 1, 'zrowui starts with 2 Metal drawables and promotes to 3 only above 60 Hz.'),
    row('60 moving cards, at 120 Hz: memory (physical footprint)', 'Memory while 60 cards move', 'MB', 1, 'Expo uses less here. Most of zrowui\'s 92.8 MB is a fixed cost: 3 full-screen Metal drawables (~42 MB) and Metal driver buffers (~38 MB).'),
    row('Size of the IPA', 'Size of the IPA', 'MB', 2, 'Compressed arm64 release archive. 2.4× smaller than Expo.'),
    row('Size of the uncompressed .app bundle', 'Size of the uncompressed .app', 'MB', 2, 'Installed size on device. 3.5× smaller than Expo.'),
  ],
};

const missing = Object.keys(ios.rows).filter((r) => !used.has(r));
if (missing.length) throw new Error(`the page does not show: ${missing.join('; ')}`);

export { PHONE_SIDES };
