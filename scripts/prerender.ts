// The last step of the build. Puts the text of every page into its HTML, for who reads it without scripts: search engines, link previews and
// language models. The text is written by the code of the pages themselves, in a DOM that has no screen.
import { Window } from 'happy-dom';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { build, type Plugin } from 'vite';
import type { Docs } from '../src/docs/types';
import { escapeHtml, headTags, replaceHead, type HeadOptions } from '../src/site/head';
import { fileOf, PAGES, SHARE, SITE } from '../src/site/pages';
import type { Written } from '../src/site/static';
import { hashedNames } from './vite-plugins';

const root = resolve(import.meta.dirname, '..');
const dist = join(root, 'dist');

function put(file: string, text: string): void {
  mkdirSync(dirname(join(dist, file)), { recursive: true });
  writeFileSync(join(dist, file), text);
}

/** The live demos draw on a canvas, and there is none here. Their windows stay empty until a browser comes. */
const noDemos: Plugin = {
  name: 'no-demos',
  enforce: 'pre',
  resolveId: (id) => (id.endsWith('/wasm/host') ? '\0no-host' : undefined),
  load: (id) => (id === '\0no-host' ? 'export class ZrowuiWasmHost { constructor() { return new Proxy(this, { get: () => () => undefined }); } }' : undefined),
};

/** The script of a page and the element it writes into. */
function parts(path: string): { script: string; id: string } {
  const html = readFileSync(join(root, fileOf(path)), 'utf8');
  const script = /<script type="module" src="([^"]+)"/.exec(html)?.[1];
  const id = /<div id="([^"]+)"><\/div>/.exec(html)?.[1];
  if (!script || !id) throw new Error(`${fileOf(path)} has no module script or no empty <div id="…"></div> for it`);
  return { script: resolve(root, script.startsWith('/') ? `.${script}` : join(dirname(fileOf(path)), script)), id };
}

const apps = PAGES.filter((p) => p.path !== '/docs/').map((p) => ({ ...p, ...parts(p.path) }));
for (const p of apps) {
  // Without it the page would stand there twice.
  if (!readFileSync(p.script, 'utf8').includes(`takeOver('${p.id}'`)) throw new Error(`${p.script} has to take its root with takeOver('${p.id}'), from src/shared/take-over.ts`);
}

const window = new Window({ url: SITE, width: 1440, height: 900 });
const scope = globalThis as Record<string, unknown>;
for (const name of ['document', 'navigator', 'location', 'history', 'sessionStorage', 'localStorage', 'Node', 'Element', 'HTMLElement', 'HTMLInputElement', 'IntersectionObserver', 'ResizeObserver', 'requestAnimationFrame', 'cancelAnimationFrame']) {
  Object.defineProperty(globalThis, name, { value: (window as unknown as Record<string, unknown>)[name], configurable: true, writable: true });
}
scope.window = window;
// Nothing is asked of the network. A page shows what it shows before the answer.
scope.fetch = () => new Promise(() => {});

const out = mkdtempSync(join(tmpdir(), 'zrowui-static-'));
let count = 0;
try {
  await build({
    root,
    configFile: false,
    logLevel: 'warn',
    plugins: [hashedNames(), noDemos],
    build: {
      ssr: true,
      outDir: out,
      emptyOutDir: true,
      copyPublicDir: false,
      rollupOptions: { input: { docs: join(root, 'src/site/static.ts'), ...Object.fromEntries(apps.map((p, i) => [`app${i}`, p.script])) }, output: { entryFileNames: '[name].mjs', chunkFileNames: '[name].mjs' } },
    },
  });

  for (const [i, p] of apps.entries()) {
    window.document.body.innerHTML = `<div id="${p.id}"></div>`;
    await import(join(out, `app${i}.mjs`));
    const text = window.document.getElementById(p.id)!.innerHTML;
    const html = readFileSync(join(dist, fileOf(p.path)), 'utf8');
    put(fileOf(p.path), html.replace(`<div id="${p.id}"></div>`, () => `<div id="${p.id}">${text}</div>`));
    count++;
  }

  const docs = JSON.parse(readFileSync(join(root, 'public/docs/docs.json'), 'utf8')) as Docs;
  const template = readFileSync(join(dist, 'docs/index.html'), 'utf8');
  // Only the overview had the old addresses.
  const other = template.replace(/\s*<script data-old-links>[\s\S]*?<\/script>/, '');
  const fill = (html: string, text: string) => html.replace('<div id="docs-app"></div>', () => `<div id="docs-app">${text}</div>`);
  const found = PAGES.filter((p) => !p.noindex).map((p) => p.path);

  window.document.body.innerHTML = '';
  const { docsPages } = (await import(join(out, 'docs.mjs'))) as { docsPages: (docs: Docs) => Generator<Written> };
  for (const { meta, options, html } of docsPages(docs)) {
    put(fileOf(meta.path), meta.path === '/docs/' ? fill(template, html) : fill(replaceHead(other, headTags(meta, options)), html));
    if (!options.noindex && meta.path !== '/docs/') found.push(meta.path);
    count++;
  }

  // Cloudflare answers an unknown address under /docs/ with the nearest 404.html. The script looks for pages with a name like it.
  const lost: HeadOptions = { noindex: true };
  const nothing = '<noscript><main class="article"><h1>This page is not here</h1><p>It may have been renamed. <a href="/docs/">Go to the overview</a></p></main></noscript>';
  put('docs/404.html', fill(replaceHead(other, headTags({ path: '/docs/', title: 'Not here, zrowui docs', description: 'This page is not in the documentation.', ...SHARE.docs }, lost)), '').replace('<div id="docs-app">', `${nothing}<div id="docs-app">`));

  // llms.txt names these files. They are in the repository of the engine, and their text is in docs.json.
  for (const g of docs.guides) if (!existsSync(join(dist, g.sourceFile))) put(g.sourceFile, g.markdown);
  for (const u of docs.upgrades) if (!existsSync(join(dist, u.file))) put(u.file, u.content);
  // Its other links are to files that only the repository has.
  const llms = readFileSync(join(dist, 'llms.txt'), 'utf8');
  put('llms.txt', llms.replace(/\]\((?!https?:)([^)\s#]+)\)/g, (all, file: string) => (existsSync(join(dist, file)) ? all : `](${docs.repoUrl}/blob/main/${file})`)));

  put('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${found.map((path) => `<url><loc>${escapeHtml(SITE + path)}</loc></url>`).join('\n')}\n</urlset>\n`);
  put('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
  console.log(`${count} pages with their text, ${found.length} of them in sitemap.xml`);
} finally {
  rmSync(out, { recursive: true, force: true });
}
// Timers of the pages would keep the process.
process.exit(0);
