// Writes src/compare/results.json from the files of the runner of the comparison:
//   bun run gen:compare <folder with the files> <version of zrowui> <version of zrowui in the later scenes>
// The counter comes from starts.json, the first three moving scenes from frames.json. The scenes that came later are in new_scenes_base.json,
// where the other engines are taken from, and new_scenes_after.json, which has zrowui. zrowui/app/compare_bench/README.md says how to measure.
import { resolve } from 'node:path';

interface Series { median: number; low: number; high: number }
interface Run {
  date: string;
  machine: Record<string, string | number>;
  versions: Record<string, string>;
  runs: number;
  frames: number;
  loads: number[];
  frameworks: Record<string, { size: number; scenes: Record<string, Record<string, Series>> }>;
}

const [folder, version, laterVersion] = process.argv.slice(2);
if (!folder || !version || !laterVersion) throw new Error('usage: compare-results.ts <folder> <version of zrowui> <its version in the later scenes>');
const read = async (name: string): Promise<Run> => Bun.file(resolve(folder, name)).json();
const [starts, frames, others, ours] = [await read('starts.json'), await read('frames.json'), await read('new_scenes_base.json'), await read('new_scenes_after.json')];

for (const run of [starts, others, ours]) {
  if (!Bun.deepEquals(run.machine, frames.machine)) throw new Error('the files are from different machines');
  for (const [id, v] of Object.entries(run.versions)) if (frames.versions[id] !== v) throw new Error(`the files differ in the version of ${id}`);
}
if (others.runs !== ours.runs || others.frames !== frames.frames || ours.frames !== frames.frames) throw new Error('the later scenes were run another number of times');

const frameworks: Run['frameworks'] = {};
for (const [id, { size, scenes }] of Object.entries(frames.frameworks)) {
  if (starts.frameworks[id].size !== size) throw new Error(`the two files measured different programs of ${id}`);
  const later = (id === 'zrowui' ? ours : others).frameworks[id].scenes;
  const moving = Object.fromEntries([
    ...(['document', 'grid', 'list'] as const).map((s) => [s, scenes[s]] as const),
    ...(['motion', 'text_zoom', 'unicode'] as const).map((s) => [s, later[s]] as const),
  ]);
  for (const [name, s] of Object.entries(moving)) {
    const same = (key: string) => s[key].low === s[key].high && s[key].low === frames.frameworks.zrowui.scenes.list[key].median;
    if (!same('windowWidth') || !same('windowHeight')) throw new Error(`${id} ${name} had a window of another size`);
  }
  frameworks[id] = { size, scenes: { counter: starts.frameworks[id].scenes.counter, ...moving } };
}

const between = (...runs: Run[]): string => {
  const loads = runs.flatMap((r) => r.loads);
  return `between ${Math.round(Math.min(...loads))} and ${Math.round(Math.max(...loads))}`;
};
const results = {
  date: frames.date,
  machine: frames.machine,
  versions: { zrowui: version, ...frames.versions },
  runs: frames.runs,
  /** The scenes `motion`, `text_zoom` and `unicode`. */
  later: { version: laterVersion, runs: ours.runs },
  frames: frames.frames,
  launches: starts.runs,
  load: `Other programs kept the Mac busy. The load average was ${between(starts)} on ${frames.machine.cpus} cores during the starts and ${between(frames)} during the list, the grid and the document. For the three later scenes it was ${between(others)} with the other engines and ${between(ours)} with zrowui.`,
  frameworks,
};
await Bun.write(resolve(import.meta.dir, '../src/compare/results.json'), `${JSON.stringify(results, null, 1)}\n`);
console.log(results.load);
