// The numbers of the Mac, as the runner of the comparison has written them into results.json, and what every table is made of. The landing
// shows a few rows. linux.ts and android.ts have the other two machines, so that the landing does not load them.
import raw from './results.json';

export type EngineId = 'zrowui' | 'rune' | 'nsh' | 'mygo';

export interface Series {
  median: number;
  low: number;
  high: number;
}

export interface Results {
  date: string;
  versions: Record<'zrowui' | 'nsh' | 'mygo', string>;
  machine: { os: string; cpu: string; cpus: number; display: string };
  load: string;
  /** How often the counter was started: a start is one moment, so it needs more of them. */
  launches: number;
  runs: number;
  frames: number;
  /** Runs that hung or changed their window, and were started again. */
  repeated: string[];
  frameworks: Record<EngineId, { size: number; scenes: Record<string, Record<string, Series>> }>;
}

/** A column of a table. */
export interface Side {
  id: string;
  name: string;
}

export const results = raw as unknown as Results;

export interface Engine extends Side {
  id: EngineId;
  url?: string;
  version: string;
  language: string;
  draws: string;
}

export const ENGINES: Engine[] = [
  { id: 'zrowui', name: 'zrowui', version: results.versions.zrowui, language: 'Blood', draws: 'Its own, on the GPU' },
  { id: 'rune', name: 'Rune', url: 'https://github.com/anomalyco/rune', version: '2a85f95, 31 Dec 2026', language: 'Rust', draws: 'Its own, on the GPU' },
  { id: 'nsh', name: 'NSH', url: 'https://github.com/longbridge/nsh', version: results.versions.nsh, language: 'Rust, or TSX', draws: 'Views of the system' },
  { id: 'mygo', name: 'MyGo', url: 'https://github.com/egoist/mygo', version: results.versions.mygo, language: 'Go', draws: 'Its own, on the GPU, or a web view' },
];

export interface Metric {
  name: string;
  /** What it says to somebody who has never measured an interface. */
  about: string;
  unit: string;
  digits: number;
  better: 'less' | 'more';
  /** More than this is not better: the screen shows no more. */
  enough?: number;
  of(id: string): Series;
}

const MB = 1e6;
const less = 'less' as const;
const SCENE_NAMES = { list: 'List', grid: 'Grid', document: 'Document', motion: 'Cards', text_zoom: 'Text size', unicode: 'Scripts', stream: 'Chat', reorder: 'Order', glass: 'Glass' } as const;

/** Every measure that a run on a computer has. */
export function measures(r: Results) {
  const series = (scene: string, key: string, by = 1) => (id: string): Series => {
    const s = r.frameworks[id as EngineId].scenes[scene][key];
    return { median: s.median / by, low: s.low / by, high: s.high / by };
  };
  const perScene = (key: string, name: string, unit: string, digits: number, by = 1, better: Metric['better'] = less): Metric[] =>
    (Object.keys(SCENE_NAMES) as (keyof typeof SCENE_NAMES)[]).map((s) => ({ name: `${SCENE_NAMES[s]}, ${name}`, about: '', unit, digits, better, of: series(s, key, by) }));
  const start: Metric = { name: 'Start', about: 'From the launch until the window with its first picture is on the screen.', unit: 'ms', digits: 0, better: less, of: series('counter', 'startupMs') };
  const restMemory: Metric = { name: 'Memory at rest', about: 'A counter with three buttons, left alone.', unit: 'MB', digits: 1, better: less, of: series('counter', 'idleMemory', MB) };
  const restCpu: Metric = { name: 'Processor at rest', about: 'Work in each second in which nothing happens.', unit: 'ms', digits: 2, better: less, of: series('counter', 'idleCpuMsPerSec') };
  const file: Metric = {
    name: 'Size of the program',
    about: 'One file with all ten scenes, built for release and stripped.',
    unit: 'MB',
    digits: 1,
    better: less,
    of: (id) => {
      const v = r.frameworks[id as EngineId].size / MB;
      return { median: v, low: v, high: v };
    },
  };
  return {
    series,
    start,
    restMemory,
    restCpu,
    file,
    frameCpu: perScene('cpuMsPerFrame', 'processor time a frame', 'ms', 2),
    frameWork: perScene('instrPerFrame', 'instructions a frame', 'M', 1, 1e6),
    peak: perScene('peakMemory', 'memory at the peak', 'MB', 0, MB),
    rate: perScene('fps', 'frames a second', '', 0, 1, 'more'),
    slowest: perScene('p99Ms', 'one frame in a hundred takes longer than', 'ms', 1),
    longest: perScene('maxMs', 'the longest frame', 'ms', 1),
  };
}

export const MAC = measures(results);

export const show = (m: Metric, v: number): string => v.toFixed(m.digits);

/** The columns with the best number, as it is shown: two that read the same are both best. */
export function best(m: Metric, sides: Side[] = ENGINES): Set<string> {
  const shown = sides.map((e) => Math.min(m.enough ?? Infinity, Number(show(m, m.of(e.id).median))));
  const top = m.better === 'less' ? Math.min(...shown) : Math.max(...shown);
  return new Set(sides.filter((_, i) => shown[i] === top).map((e) => e.id));
}
