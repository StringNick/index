import { afterEach, expect, test } from 'bun:test';
import { loadGuides, loadReleases, newReleases, RELEASES } from '../src/changelog/releases';

const real = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = real;
});
const raw = (tag_name: string, published_at: string | null) => ({ tag_name, html_url: '', published_at, prerelease: false, body: 'x' });

test('only what came out after the build is new', async () => {
  const last = RELEASES[0];
  globalThis.fetch = (async () => Response.json([raw(last.version, last.at), raw('v9.0.0', '2099-01-01T00:00:00Z'), raw('v9.1.0', null)])) as unknown as typeof fetch;
  expect((await newReleases()).map((r) => r.version)).toEqual(['v9.0.0']);
});

test('GitHub that does not answer leaves the site as it was built', async () => {
  globalThis.fetch = (async () => new Response('', { status: 403 })) as unknown as typeof fetch;
  expect(await newReleases()).toEqual([]);
  globalThis.fetch = (async () => { throw new Error('offline'); }) as unknown as typeof fetch;
  expect(await newReleases()).toEqual([]);
});

test('a guide comes from the tag of its release, and a missing one is left out', async () => {
  const asked: string[] = [];
  globalThis.fetch = (async (url: string) => {
    asked.push(url);
    return url.includes('v9.0.0') ? new Response('guide') : new Response('', { status: 404 });
  }) as unknown as typeof fetch;
  const list = ['v9.1.0', 'v9.0.0'].map((version) => ({ version, url: '', at: '', early: false, notes: '' }));
  expect(await loadGuides(list)).toEqual([{ version: 'v9.0.0', file: 'upgrades/v9.0.0.txt', content: 'guide' }]);
  expect(asked[1]).toBe('https://raw.githubusercontent.com/StringNick/zrowui/v9.0.0/upgrades/v9.0.0.txt');
});

test('an answer from before the build hides no release that the build knows', async () => {
  const [last, ...before] = RELEASES;
  const old = before.map((r) => ({ ...r, notes: 'as GitHub has it now' }));
  // From GitHub, or from what the tab has kept.
  globalThis.fetch = (async () => Response.json(before.map((r) => raw(r.version, r.at)))) as unknown as typeof fetch;
  expect((await loadReleases()).map((r) => r.version)).toEqual(RELEASES.map((r) => r.version));
  const store = globalThis.sessionStorage;
  Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: { getItem: () => JSON.stringify({ at: Date.now(), list: old }), setItem() {} } });
  const list = await loadReleases();
  Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: store });
  expect(list[0].version).toBe(last.version);
  expect(list[1].notes).toBe('as GitHub has it now');
});
