// Writes src/compare/linux.json from the folder of a Linux run, which has one file for every round and part:
//   bun scripts/compare-linux.ts <folder> <version of zrowui>
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

type Samples = Record<string, Record<string, Record<string, number[]>>>;
interface Part {
  date: string;
  machine: Record<string, string | number>;
  versions: Record<string, string>;
  failed: string[] | null;
  samples: Samples;
  frameworks: Record<string, { size: number }>;
}

const [folder, version] = process.argv.slice(2);
if (!folder || !version) throw new Error('usage: compare-linux.ts <folder> <version of zrowui>');
const names = readdirSync(folder).filter((f) => /^(starts|first|idle|frames-[a-z])-\d+\.json$/.test(f)).sort();
const parts = names.map((f) => ({ kind: f.replace(/-\d+\.json$/, ''), ...(JSON.parse(readFileSync(join(folder, f), 'utf8')) as Part) }));
const last = parts.reduce((a, b) => (a.date > b.date ? a : b));
const engine = (id: string) => (id === 'zrowui_final' ? 'zrowui' : id);
const sorted = (o: Record<string, unknown>) => JSON.stringify(Object.entries(o).sort());

const seen: Record<string, number[]> = {};
const sizes: Record<string, number> = {};
for (const p of parts) {
  if (sorted(p.machine) !== sorted(last.machine)) throw new Error('the files are from different machines');
  for (const [id, { size }] of Object.entries(p.frameworks)) if ((sizes[engine(id)] ??= size) !== size) throw new Error(`the files measured different programs of ${id}`);
  for (const [id, scenes] of Object.entries(p.samples)) {
    for (const [scene, values] of Object.entries(scenes)) {
      for (const [key, v] of Object.entries(values)) {
        // The first start, the later ones and the rest are three measurements of the same scene.
        const name = p.kind === 'first' ? `first${key[0].toUpperCase()}${key.slice(1)}` : key;
        const rest = key.startsWith('idle');
        if (scene === 'counter' && rest !== (p.kind === 'idle')) continue;
        (seen[`${engine(id)}/${scene}/${name}`] ??= []).push(...v);
      }
    }
  }
}

const KEYS = ['startupMs', 'firstStartupMs', 'idleCpuMsPerSec', 'idleMemory', 'cpuMsPerFrame', 'instrPerFrame', 'peakMemory', 'fps', 'p99Ms', 'maxMs'];
const frameworks: Record<string, { size: number; scenes: Record<string, Record<string, unknown>> }> = {};
const wide = new Set<number>();
for (const [path, v] of Object.entries(seen)) {
  const [id, scene, key] = path.split('/');
  if (key === 'windowWidth' || key === 'windowHeight') v.forEach((x) => wide.add(x));
  if (!KEYS.includes(key)) continue;
  const s = [...v].sort((a, b) => a - b);
  const median = s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
  ((frameworks[id] ??= { size: sizes[id], scenes: {} }).scenes[scene] ??= {})[key] = { median, low: s[0], high: s[s.length - 1], runs: s.length };
}
if (wide.size !== 2) throw new Error(`the windows had different sizes: ${[...wide].join(', ')}`);

const count = (scene: string, key: string) => (frameworks.zrowui.scenes[scene][key] as { runs: number }).runs;
const results = {
  date: last.date,
  machine: last.machine,
  versions: { ...last.versions, zrowui: version },
  runs: count('list', 'fps'),
  frames: 400,
  launches: count('counter', 'startupMs'),
  /** Runs in which the app ended before it began, and which were started again. */
  repeated: parts.flatMap((p) => p.failed ?? []),
  frameworks,
};
await Bun.write(resolve(import.meta.dir, '../src/compare/linux.json'), `${JSON.stringify(results, null, 1)}\n`);
console.log(results.date, results.launches, results.runs, `${results.repeated.length} repeated`);
