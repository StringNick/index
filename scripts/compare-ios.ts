// Writes src/compare/ios.json from the folder of an iPhone run, zrowui next to Expo. SUMMARY.md has the table the runner counted, and frames.json has moving physical footprint:
//   bun scripts/compare-ios.ts <folder> <version of zrowui>
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const [folder, version] = process.argv.slice(2);
if (!folder || !version) throw new Error('usage: compare-ios.ts <folder> <version of zrowui>');
const device = JSON.parse(readFileSync(join(folder, 'device.json'), 'utf8'));
if (device.mode !== 'full' || !device.finished) throw new Error('this run was short or did not end');

const num = (s: string) => Number(s.replaceAll(',', ''));

/** "1,150 ms (1,108 to 1,205, 10 runs)", "0 ms/s (0 to 19, 5 runs)", or "4.32 MB". */
function cell(text: string) {
  const m = /^([\d,.]+)(?: (ms\/s|ms|%|MB))?(?: \(([\d,.]+) to ([\d,.]+), (\d+) runs\))?$/.exec(text.trim());
  if (!m) throw new Error(`cannot read "${text}"`);
  const median = num(m[1]);
  return { median, low: m[3] ? num(m[3]) : median, high: m[4] ? num(m[4]) : median, runs: m[5] ? Number(m[5]) : 1 };
}

function summarize(values: number[]) {
  const s = [...values].sort((a, b) => a - b);
  const median = s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
  return { median: Number(median.toFixed(2)), low: s[0], high: s[s.length - 1], runs: s.length };
}

const rows: Record<string, unknown> = {};
for (const line of readFileSync(join(folder, 'SUMMARY.md'), 'utf8').split('\n')) {
  const [, name, ours, expo] = line.split('|').map((t) => t.trim());
  if (name && ours !== 'zrowui' && !/^-+$/.test(name)) rows[name] = { zrowui: cell(ours), expo: cell(expo) };
}

const frames = JSON.parse(readFileSync(join(folder, 'frames.json'), 'utf8')) as Record<string, { app: string; phys_footprint_mb?: number }[]>;
if (frames.cards?.length) {
  const of = (app: string) => frames.cards.filter((r) => r.app === app && typeof r.phys_footprint_mb === 'number').map((r) => r.phys_footprint_mb as number);
  rows['60 moving cards, at 120 Hz: memory (physical footprint)'] = { zrowui: summarize(of('zrowui')), expo: summarize(of('expo')) };
}

const { apps, date, model, ios, chip, display, with_touch } = device;
const results = {
  date,
  device: { model, ios, chip, display },
  versions: { zrowui: version, commit: apps.zrowui.engine_commit.slice(0, 7), ...apps.expo.versions },
  withTouch: Boolean(with_touch),
  /** Runs that did not count and were done again. */
  repeated: device.dropped.length,
  rows,
};
await Bun.write(resolve(import.meta.dir, '../src/compare/ios.json'), `${JSON.stringify(results, null, 1)}\n`);
console.log(`${Object.keys(rows).length} rows`);
