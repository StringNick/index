import { expect, test } from 'bun:test';
import worker from './index';

const FILE = '0123456789';
const ask = (range?: string, status = 200) =>
  worker.fetch(new Request('https://site/media/a.mp4', { headers: range ? { Range: range } : {} }), {
    ASSETS: { fetch: async () => new Response(FILE, { status, headers: { 'Cache-Control': 'public' } }) },
  });

test('a part of a clip comes alone and says where it stands', async () => {
  for (const [range, body, at] of [
    ['bytes=0-1', '01', '0-1'],
    ['bytes=7-', '789', '7-9'],
    ['bytes=-3', '789', '7-9'],
    ['bytes=8-99', '89', '8-9'],
  ] as const) {
    const r = await ask(range);
    expect([r.status, await r.text(), r.headers.get('Content-Range'), r.headers.get('Cache-Control')]).toEqual([206, body, `bytes ${at}/10`, 'public']);
  }
});

test('a request without a part, or with one we do not read, gets the whole clip', async () => {
  for (const range of [undefined, 'bytes=0-1,4-5', 'lines=1-2', 'bytes=5-2', 'bytes=-']) {
    const r = await ask(range);
    expect([r.status, await r.text(), r.headers.get('Accept-Ranges')]).toEqual([200, FILE, 'bytes']);
  }
});

test('a part beyond the end is refused, a missing file stays missing', async () => {
  const r = await ask('bytes=10-');
  expect([r.status, r.headers.get('Content-Range')]).toEqual([416, 'bytes */10']);
  expect((await ask('bytes=0-1', 404)).status).toBe(404);
});
