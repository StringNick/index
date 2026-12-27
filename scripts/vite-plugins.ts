import { existsSync, readdirSync, readFileSync, renameSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';
import { headTags } from '../src/site/head';
import { fileOf, PAGES } from '../src/site/pages';
import { hashedName } from './hashed-name';

const root = resolve(import.meta.dirname, '..');
/** Folders of `public` whose files are large and change. Their names carry a hash in the build, so a browser may keep them for good. */
const HASHED = ['wasm', 'media'];

/** Gives `virtual:hashed` the names of the built files, and the files those names. While developing the names stay as they are. */
export function hashedNames(): Plugin {
  const names: Record<string, string> = {};
  let out = '';
  return {
    name: 'hashed-names',
    configResolved(config) {
      out = resolve(root, config.build.outDir);
      if (config.command !== 'build') return;
      for (const dir of HASHED) {
        for (const file of readdirSync(resolve(root, 'public', dir))) {
          names[`${dir}/${file}`] = hashedName(`${dir}/${file}`, readFileSync(resolve(root, 'public', dir, file)));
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

/** Writes the head of the pages in src/site/pages.ts. A title, a description or an icon in the file itself gives way to those. */
export function pageHeads(): Plugin {
  return {
    name: 'page-heads',
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        const page = PAGES.find((p) => ctx.path === `/${fileOf(p.path)}`);
        if (!page) return html;
        const fonts = readFileSync(resolve(root, 'src/styles/fonts.css'), 'utf8').replace(/\/\*.*?\*\/\s*/g, '').replace(/\s*\n\s*/g, ' ').trim();
        return html
          .replace(/\s*<title>[^<]*<\/title>|\s*<meta\s+name="(description|theme-color)"[^>]*>|\s*<link rel="(icon|apple-touch-icon|manifest)"[^>]*>/g, '')
          .replace(/(\n\s*)(?=<(script|link|style)\b)|(?=<\/head>)/, (gap) => `\n    ${headTags(page)}\n    <style>${fonts}</style>${gap}`);
      },
    },
    // Every page of the docs has a file of its own in the build. While developing one file answers for all of them.
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        if (/^\/docs\/[^.?@]*([?]|$)/.test(req.url ?? '')) req.url = '/docs/index.html';
        next();
      });
    },
  };
}
