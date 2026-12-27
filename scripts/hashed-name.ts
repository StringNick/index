import { createHash } from 'node:crypto';

/** The name a file of `public` has in the build: `wasm/x.wasm` becomes `wasm/x.<hash of its bytes>.wasm`. */
export function hashedName(file: string, bytes: Uint8Array): string {
  const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 10);
  return file.replace(/(\.\w+)$/, `.${hash}$1`);
}
