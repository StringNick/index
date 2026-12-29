// Writes src/compare/android.json from the folder of a run on a phone, zrowui next to Expo. SUMMARY.md there has the table that the runner counted:
//   bun scripts/compare-android.ts <folder> <version of zrowui>
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const [folder, version] = process.argv.slice(2);
if (!folder || !version) throw new Error('usage: compare-android.ts <folder> <version of zrowui>');
const device = JSON.parse(readFileSync(join(folder, 'device.json'), 'utf8'));
if (device.mode !== 'full' || !device.finished) throw new Error('this run was short or did not end');

/** "167 ms (152 to 180, 10 runs)", or "7.1 MB". */
function cell(text: string) {
  const m = /^([\d.]+)(?: (ms|%|MB))?(?: \(([\d.]+) to ([\d.]+), (\d+) runs\))?$/.exec(text.trim());
  if (!m) throw new Error(`cannot read "${text}"`);
  const median = Number(m[1]);
  return { median, low: m[3] ? Number(m[3]) : median, high: m[4] ? Number(m[4]) : median, runs: m[5] ? Number(m[5]) : 1 };
}

const rows: Record<string, unknown> = {};
for (const line of readFileSync(join(folder, 'SUMMARY.md'), 'utf8').split('\n')) {
  const [, name, ours, expo] = line.split('|').map((t) => t.trim());
  if (name && ours !== 'zrowui' && !/^-+$/.test(name)) rows[name] = { zrowui: cell(ours), expo: cell(expo) };
}
const { apps, date, model, android, chip, display } = device;
const results = {
  date,
  device: { model, android, chip, display },
  versions: { zrowui: version, commit: apps.zrowui.engine_commit.slice(0, 7), ...apps.expo.versions },
  /** Runs that did not count and were done again. */
  repeated: device.dropped.length,
  rows,
};
await Bun.write(resolve(import.meta.dir, '../src/compare/android.json'), `${JSON.stringify(results, null, 1)}\n`);
console.log(`${Object.keys(rows).length} rows`);
