// Sizes of the demo modules as they are downloaded, for the numbers on the page: `bun run measure:wasm` after either module changes.
import { resolve } from 'node:path';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';

const root = resolve(import.meta.dir, '..');
const out = resolve(root, 'src/landing/measured.json');
const MODULES = { zrow3: 'zrow3_workbench.wasm', gallery: 'zrowui_demo.wasm' } as const;

const wasm: Record<string, { raw: number; gzip: number; brotli: number }> = {};
for (const [name, file] of Object.entries(MODULES)) {
  const bytes = new Uint8Array(await Bun.file(resolve(root, 'public/wasm', file)).arrayBuffer());
  wasm[name] = {
    raw: bytes.byteLength,
    gzip: gzipSync(bytes, { level: 9 }).byteLength,
    brotli: brotliCompressSync(bytes, {
      params: { [constants.BROTLI_PARAM_QUALITY]: 9, [constants.BROTLI_PARAM_SIZE_HINT]: bytes.byteLength },
    }).byteLength,
  };
}
const before = (await Bun.file(out).exists()) ? await Bun.file(out).json() : {};
await Bun.write(out, `${JSON.stringify({ ...before, wasm }, null, 2)}\n`);
console.log(wasm);
