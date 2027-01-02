// Sizes of the demo modules as they are downloaded, for the numbers on the page: `bun run measure:wasm` after a module changes.
// Cloudflare compresses while it sends, which is weaker than Brotli at its best. Once the modules are out, `bun run measure:wasm
// https://ui.zrow.dev` counts the bytes that really travel.
import { resolve } from 'node:path';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';
import { hashedName } from './hashed-name';

const root = resolve(import.meta.dir, '..');
const out = resolve(root, 'src/landing/measured.json');
const MODULES = { zrow3: 'zrow3_workbench.wasm', gallery: 'zrowui_demo.wasm', material: 'zrowui_material.wasm', fluid: 'zrowui_fluidkit.wasm', liquid: 'zrowui_liquid.wasm' } as const;

const site = process.argv[2];

/** Bytes that travel for a file of the build, whose name carries a hash of its content. */
async function sent(file: string, bytes: Uint8Array): Promise<number> {
  const url = new URL(`/${hashedName(`wasm/${file}`, bytes)}`, site);
  const answer = await fetch(url, { headers: { 'Accept-Encoding': 'br' }, decompress: false });
  if (!answer.ok || answer.headers.get('content-encoding') !== 'br') throw new Error(`${url} answered ${answer.status} without Brotli`);
  return (await answer.arrayBuffer()).byteLength;
}

const wasm: Record<string, { raw: number; gzip: number; brotli: number }> = {};
for (const [name, file] of Object.entries(MODULES)) {
  const bytes = new Uint8Array(await Bun.file(resolve(root, 'public/wasm', file)).arrayBuffer());
  wasm[name] = {
    raw: bytes.byteLength,
    gzip: gzipSync(bytes, { level: 9 }).byteLength,
    brotli: site
      ? await sent(file, bytes)
      : brotliCompressSync(bytes, { params: { [constants.BROTLI_PARAM_QUALITY]: 3 } }).byteLength,
  };
}
const before = (await Bun.file(out).exists()) ? await Bun.file(out).json() : {};
await Bun.write(out, `${JSON.stringify({ ...before, wasm }, null, 2)}\n`);
console.log(wasm);
