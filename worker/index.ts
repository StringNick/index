// Cloudflare answers a request for a part of a static file with all of it, and Safari plays no video that way.
// Only the clips come through here (`run_worker_first` in wrangler.jsonc), everything else is served without code.

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
}

/** `bytes=a-b`, `bytes=a-` or `bytes=-n` as the first and the last byte. Null when it asks for nothing in the file. */
export function readRange(text: string, size: number): [number, number] | null | undefined {
  const m = /^bytes=(\d*)-(\d*)$/.exec(text.trim());
  // Several parts at once, or another unit: the whole file is a fair answer.
  if (!m || (!m[1] && !m[2])) return undefined;
  const first = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
  const last = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  if (m[1] && m[2] && Number(m[2]) < first) return undefined;
  return first < size && first <= last ? [first, last] : null;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const whole = await env.ASSETS.fetch(request);
    if (whole.status !== 200) return whole;
    const headers = new Headers(whole.headers);
    headers.set('Accept-Ranges', 'bytes');
    const asked = request.headers.get('Range');
    if (request.method !== 'GET' || !asked || request.headers.has('If-Range')) return new Response(whole.body, { headers });

    const bytes = await whole.arrayBuffer();
    const range = readRange(asked, bytes.byteLength);
    if (range === undefined) return new Response(bytes, { headers });
    if (range === null) {
      return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${bytes.byteLength}` } });
    }
    const [first, last] = range;
    headers.set('Content-Range', `bytes ${first}-${last}/${bytes.byteLength}`);
    headers.set('Content-Length', String(last - first + 1));
    return new Response(new Uint8Array(bytes, first, last - first + 1), { status: 206, headers });
  },
};
