// Writes src/compare/results.json from the two files of the runner of the comparison:
//   bun run gen:compare <folder with the files> <version of zrowui>
// The counter comes from starts.json, the nine moving scenes from frames.json. zrowui/app/compare_bench/README.md says how to measure.
import { resolve } from 'node:path';

interface Series { median: number; low: number; high: number }
interface Run {
  date: string;
  machine: Record<string, string | number>;
  versions: Record<string, string>;
  runs: number;
  frames: number;
  failed?: string[];
  loads: number[];
  frameworks: Record<string, { size: number; scenes: Record<string, Record<string, Series>> }>;
}

const SCENES = ['list', 'grid', 'document', 'motion', 'text_zoom', 'unicode', 'stream', 'reorder', 'glass'];

const [folder, version] = process.argv.slice(2);
if (!folder || !version) throw new Error('usage: compare-results.ts <folder> <version of zrowui>');
const read = async (name: string): Promise<Run> => Bun.file(resolve(folder, name)).json();
const [starts, frames] = [await read('starts.json'), await read('frames.json')];

if (!Bun.deepEquals(starts.machine, frames.machine)) throw new Error('the files are from different machines');
for (const [id, v] of Object.entries(starts.versions)) if (frames.versions[id] !== v) throw new Error(`the files differ in the version of ${id}`);

const frameworks: Run['frameworks'] = {};
for (const [id, { size, scenes }] of Object.entries(frames.frameworks)) {
  if (starts.frameworks[id].size !== size) throw new Error(`the two files measured different programs of ${id}`);
  const moving = Object.fromEntries(SCENES.map((s) => [s, scenes[s]]));
  for (const [name, s] of Object.entries(moving)) {
    const same = (key: string) => s[key].low === s[key].high && s[key].low === frames.frameworks.zrowui.scenes.list[key].median;
    if (!same('windowWidth') || !same('windowHeight')) throw new Error(`${id} ${name} had a window of another size`);
  }
  frameworks[id] = { size, scenes: { counter: starts.frameworks[id].scenes.counter, ...moving } };
}

const between = ({ loads }: Run): string => `between ${Math.round(Math.min(...loads))} and ${Math.round(Math.max(...loads))}`;
const results = {
  date: frames.date,
  machine: frames.machine,
  versions: { zrowui: version, ...frames.versions },
  runs: frames.runs,
  frames: frames.frames,
  launches: starts.runs,
  /** Runs that hung or changed their window, and were started again. */
  repeated: frames.failed ?? [],
  load: `The engines took turns, so what else the Mac did weighed on all four alike. The load average was ${between(starts)} on ${frames.machine.cpus} cores during the starts and ${between(frames)} during the moving scenes.`,
  frameworks,
};
await Bun.write(resolve(import.meta.dir, '../src/compare/results.json'), `${JSON.stringify(results, null, 1)}\n`);
console.log(results.load, results.repeated);
