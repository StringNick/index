// The numbers of results.json, as the runner of the comparison has written them, and the words around them. The landing shows a few rows.
import raw from './results.json';

export type EngineId = 'zrowui' | 'rune' | 'nsh' | 'mygo';

interface Series {
  median: number;
  low: number;
  high: number;
}

interface Results {
  date: string;
  versions: { zrowui: string };
  machine: { os: string; cpu: string; cpus: number; display: string };
  load: string;
  /** How often the counter was started: a start is one moment, so it needs more of them. */
  launches: number;
  runs: number;
  frames: number;
  /** The scenes that were added later, with the zrowui they were measured with. */
  later: { version: string; runs: number };
  frameworks: Record<EngineId, { size: number; scenes: Record<string, Record<string, Series>> }>;
}

export const results = raw as unknown as Results;

export interface Engine {
  id: EngineId;
  name: string;
  url?: string;
  version: string;
  language: string;
  draws: string;
}

export const ENGINES: Engine[] = [
  { id: 'zrowui', name: 'zrowui', version: `${results.versions.zrowui} and ${results.later.version}`, language: 'Blood', draws: 'Its own, on the GPU' },
  { id: 'rune', name: 'Rune', url: 'https://github.com/anomalyco/rune', version: 'a0965e8, 27 Dec 2026', language: 'Rust', draws: 'Its own, on the GPU' },
  { id: 'nsh', name: 'NSH', url: 'https://github.com/longbridge/nsh', version: '0.11.1', language: 'Rust, or TSX', draws: 'Views of the system, AppKit here' },
  { id: 'mygo', name: 'MyGo', url: 'https://github.com/egoist/mygo', version: '1.0.0-beta.17', language: 'Go', draws: 'Its own, on the GPU, or a web view' },
];

export interface Metric {
  name: string;
  /** What it says to somebody who has never measured an interface. */
  about: string;
  unit: string;
  digits: number;
  better: 'less' | 'more';
  of(id: EngineId): Series;
}

const MB = 1e6;
const series = (scene: string, key: string, by = 1) => (id: EngineId): Series => {
  const s = results.frameworks[id].scenes[scene][key];
  return { median: s.median / by, low: s.low / by, high: s.high / by };
};

const SCENE_NAMES = { list: 'List', grid: 'Grid', document: 'Document', motion: 'Cards', text_zoom: 'Text size', unicode: 'Scripts' } as const;
const less = 'less' as const;
const perScene = (key: string, name: string, about: string, unit: string, digits: number, by = 1, better: Metric['better'] = less): Metric[] =>
  (Object.keys(SCENE_NAMES) as (keyof typeof SCENE_NAMES)[]).map((s) => ({ name: `${SCENE_NAMES[s]}, ${name}`, about, unit, digits, better, of: series(s, key, by) }));

export const START: Metric = { name: 'Start', about: 'From the launch until the window with its first picture is on the screen.', unit: 'ms', digits: 0, better: less, of: series('counter', 'startupMs') };
export const REST_MEMORY: Metric = { name: 'Memory at rest', about: 'A counter with three buttons, left alone.', unit: 'MB', digits: 1, better: less, of: series('counter', 'idleMemory', MB) };
export const REST_CPU: Metric = { name: 'Processor at rest', about: 'Work in each second in which nothing happens.', unit: 'ms', digits: 2, better: less, of: series('counter', 'idleCpuMsPerSec') };
export const FILE: Metric = {
  name: 'Size of the program',
  about: 'The file of the first four scenes, built for release and stripped.',
  unit: 'MB',
  digits: 1,
  better: less,
  of: (id) => {
    const v = results.frameworks[id].size / MB;
    return { median: v, low: v, high: v };
  },
};
export const FRAME_CPU = perScene('cpuMsPerFrame', 'processor time a frame', '', 'ms', 2);
export const FRAME_WORK = perScene('instrPerFrame', 'instructions a frame', '', 'M', 1, 1e6);
export const PEAK = perScene('peakMemory', 'memory at the peak', '', 'MB', 0, MB);
export const RATE = perScene('fps', 'frames a second', '', '', 0, 1, 'more');
export const SLOWEST = perScene('p99Ms', 'one frame in a hundred takes longer than', '', 'ms', 1);

export const show = (m: Metric, v: number): string => v.toFixed(m.digits);

/** The engines with the best number, as it is shown: two that read the same are both best. */
export function best(m: Metric): Set<EngineId> {
  const shown = ENGINES.map((e) => Number(show(m, m.of(e.id).median)));
  const top = m.better === 'less' ? Math.min(...shown) : Math.max(...shown);
  return new Set(ENGINES.filter((_, i) => shown[i] === top).map((e) => e.id));
}
