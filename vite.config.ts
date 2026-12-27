import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, renameSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

const here = import.meta.dirname;
/** Folders of `public` whose files are large and change. Their names carry a hash in the build, so a browser may keep them for good. */
const HASHED = ['wasm', 'media'];

/** Gives `virtual:hashed` the names of the built files, and the files those names. While developing the names stay as they are. */
function hashedNames(): Plugin {
  const names: Record<string, string> = {};
  let out = '';
  return {
    name: 'hashed-names',
    configResolved(config) {
      out = resolve(here, config.build.outDir);
      if (config.command !== 'build') return;
      for (const dir of HASHED) {
        for (const file of readdirSync(resolve(here, 'public', dir))) {
          const hash = createHash('sha256').update(readFileSync(resolve(here, 'public', dir, file))).digest('hex').slice(0, 10);
          names[`${dir}/${file}`] = `${dir}/${file.replace(/(\.\w+)$/, `.${hash}$1`)}`;
        }
      }
    },
    resolveId: (id) => (id === 'virtual:hashed' ? '\0virtual:hashed' : undefined),
    load: (id) => (id === '\0virtual:hashed' ? `export default ${JSON.stringify(names)}` : undefined),
    closeBundle() {
      for (const [plain, hashed] of Object.entries(names)) {
        if (existsSync(resolve(out, plain))) renameSync(resolve(out, plain), resolve(out, hashed));
      }
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [hashedNames()],
  build: {
    target: 'es2022',
    rollupOptions: {
      input: {
        main: resolve(here, 'index.html'),
        docs: resolve(here, 'docs/index.html'),
        changelog: resolve(here, 'changelog/index.html'),
      },
    },
  },
  server: { port: 4173 },
  preview: { port: 4173 },
});
