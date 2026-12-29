// The run on a phone, zrowui next to Expo, written by scripts/compare-android.ts.
import raw from './android.json';
import type { Metric, Series, Side } from './data';

export const android = raw as unknown as {
  date: string;
  device: { model: string; android: string; chip: string; display: string };
  versions: Record<string, string>;
  repeated: number;
  rows: Record<string, Record<string, Series & { runs: number }>>;
};

export const PHONE_SIDES: Side[] = [
  { id: 'zrowui', name: 'zrowui' },
  { id: 'expo', name: 'Expo' },
];

const used = new Set<string>();
function row(label: string, name: string, unit: string, digits: number, about = ''): Metric {
  const values = android.rows[label];
  if (!values) throw new Error(`android.json has no row "${label}"`);
  used.add(label);
  return { name, about, unit, digits, better: 'less', of: (id) => values[id] };
}

const HZ = 'at 120 Hz: ';
const LIST = `10,000 rows, thrown, ${HZ}`;
const CARDS = `60 moving cards, ${HZ}`;
const FINGER = `60 moving cards, a finger resting on the glass, ${HZ}`;
const CHAT = `streamed answer, ${HZ}`;

export const PHONE = {
  start: [
    row('Ordinary start, from the start command: the page can be recognised', 'Start, the page can be recognised', 'ms', 0, 'The first picture in which the page is there, also while the phone still slides the window in.'),
    row('Ordinary start, from the start command: the page is complete and rests', 'Start, the page is complete and rests', 'ms', 0, 'All words are in their place at full brightness. The phone slides the window for about 570 ms, and both apps are ready before it ends.'),
    row('Start with cleared data, from the start command: the page can be recognised', 'First start, the page can be recognised', 'ms', 0, 'All data of the app is cleared before, so what it keeps between two starts is gone.'),
    row('Start with cleared data, from the start command: the page is complete and rests', 'First start, the page is complete and rests', 'ms', 0, 'Expo is ahead here. We do not know the reason.'),
  ],
  cpu: [
    row(`${LIST}CPU time per second`, 'List, processor time a second', 'ms', 0, '10,000 rows of different height, thrown six times.'),
    row(`${CHAT}CPU time per second`, 'Chat, processor time a second', 'ms', 0, 'An answer that grows by 30 words a second under 30 messages.'),
    row(`${CARDS}CPU time per second`, 'Cards, processor time a second', 'ms', 0, '60 cards that move, turn, grow and fade all the time.'),
    row(`${FINGER}CPU time per second`, 'Cards with a finger on the screen, processor time a second', 'ms', 0, 'The same cards while a finger rests on the glass.'),
  ],
  frames: [
    row(`${LIST}late frames`, 'List, late frames', '%', 2),
    row(`${LIST}longest gap between two frames`, 'List, longest gap between two frames', 'ms', 1),
    row('10,000 rows, thrown: film pictures with a place not drawn yet', 'List, pictures with an empty place', '', 0),
    row(`${CHAT}gaps of more than 50 ms`, 'Chat, gaps of more than 50 ms', '', 0),
    row(`${CARDS}late frames`, 'Cards, late frames', '%', 2),
    row(`${CARDS}longest gap between two frames`, 'Cards, longest gap between two frames', 'ms', 1),
    row(`${FINGER}late frames`, 'Cards with a finger on the screen, late frames', '%', 2),
    row(`${FINGER}longest gap between two frames`, 'Cards with a finger on the screen, longest gap', 'ms', 1),
  ],
  memory: [
    row('Memory 6 s after the start (PSS)', 'Memory 6 seconds after the start', 'MB', 1),
    row('Memory after the list (PSS)', 'Memory after the list', 'MB', 1),
    row('Size of the APK', 'Size of the APK', 'MB', 1, 'Both are release builds for arm64.'),
  ],
};
const missing = Object.keys(android.rows).filter((r) => !used.has(r));
if (missing.length) throw new Error(`the page does not show: ${missing.join('; ')}`);
