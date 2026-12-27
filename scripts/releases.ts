// Writes the releases of the engine from GitHub into src/releases.json: the changelog and the version in every example come from there.
// Uses `gh`, so it also sees them while the repository is private. Run it after a release.
import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { REPO_URL } from '../src/landing/data';
import { releasesOf } from '../src/changelog/releases';

const repo = new URL(REPO_URL).pathname.slice(1);
const asked = Bun.spawnSync(['gh', 'api', `repos/${repo}/releases?per_page=100`]);
if (asked.exitCode !== 0) throw new Error(`gh: ${asked.stderr.toString().trim()}`);
const list = releasesOf(JSON.parse(asked.stdout.toString()));
if (!list.length) throw new Error(`${repo} has no release`);
writeFileSync(join(resolve(import.meta.dirname, '..'), 'src/releases.json'), `${JSON.stringify(list, null, 1)}\n`);
console.log(`src/releases.json: ${list.map((r) => r.version).join(', ')}`);
