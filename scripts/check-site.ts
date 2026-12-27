// Reads the built site as a crawler does, without scripts, and fails when a page lacks its tags or a link leads nowhere.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { SITE } from '../src/site/pages';

const dist = resolve(import.meta.dirname, '../dist');
const wrong: string[] = [];

interface Read {
  path: string;
  ids: Set<string>;
  links: string[];
  noindex: boolean;
}

const files = readdirSync(dist, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.html'));
const pages = new Map<string, Read>();
const titles = new Map<string, string>();
const told = new Map<string, string>();

function once(map: Map<string, string>, what: string, text: string, path: string): void {
  const other = map.get(text);
  if (other) wrong.push(`${path} and ${other} have the same ${what}: ${text}`);
  map.set(text, path);
}

for (const file of files) {
  const lost = file.endsWith('404.html');
  const path = `/${file.replace(/index\.html$/, '')}`;
  const say = (text: string) => wrong.push(`${path} ${text}`);
  const page: Read = { path, ids: new Set(), links: [], noindex: false };
  const text = { title: '', h1: '', data: '' };
  const meta = new Map<string, string>();
  const canonical: string[] = [];
  let titlesHere = 0;
  let h1 = 0;
  new HTMLRewriter()
    .on('head > title', { element: () => void titlesHere++, text: (t) => void (text.title += t.text) })
    .on('h1', { element: () => void h1++, text: (t) => void (text.h1 += t.text) })
    .on('head > meta', { element: (e) => void meta.set(e.getAttribute('name') ?? e.getAttribute('property') ?? '', e.getAttribute('content') ?? '') })
    .on('head > link[rel="canonical"]', { element: (e) => void canonical.push(e.getAttribute('href') ?? '') })
    .on('script[type="application/ld+json"]', { text: (t) => void (text.data += t.text) })
    .on('[id]', {
      element(e) {
        const id = e.getAttribute('id')!;
        if (page.ids.has(id)) say(`has two elements with the id ${id}`);
        page.ids.add(id);
      },
    })
    .on('a[href], link[href]', { element: (e) => void page.links.push(e.getAttribute('href')!) })
    .on('img', { element: (e) => void ((e.hasAttribute('alt') && e.hasAttribute('width') && e.hasAttribute('height')) || say(`has a picture without alt, width or height: ${e.getAttribute('src')}`)) })
    .transform(readFileSync(join(dist, file), 'utf8'));

  page.noindex = meta.get('robots') === 'noindex';
  if (titlesHere !== 1 || !text.title.trim()) say(`has ${titlesHere} titles`);
  if (!lost && (h1 !== 1 || !text.h1.trim())) say(`has ${h1} h1`);
  if (!lost) {
    pages.set(path, page);
    once(titles, 'title', text.title, path);
    const description = meta.get('description')?.trim();
    if (description) once(told, 'description', description, path);
    else say('has no description');
    if (canonical.length !== 1 || canonical[0] !== SITE + path) say(`has the canonical address ${canonical.join(', ') || 'missing'}`);
    const image = meta.get('og:image');
    if (!image?.startsWith(SITE) || !existsSync(join(dist, image.slice(SITE.length)))) say(`has no picture for a link preview: ${image}`);
    if (text.data) JSON.parse(text.data);
  } else pages.set(path, page);
}

/** What is wrong with a link, or an empty string. */
function follow(href: string, from: string): string {
  const url = new URL(href, SITE + from);
  if (url.origin !== SITE) return '';
  const path = decodeURIComponent(url.pathname);
  const at = decodeURIComponent(url.hash.slice(1));
  const page = pages.get(path);
  if (!page) return !path.endsWith('/') && existsSync(join(dist, path)) && !pages.has(`${path}/`) ? '' : 'there is no such page or file';
  if (!at || page.ids.has(at)) return '';
  return path === '/docs/' ? 'nothing on the page has that id. Pages of the docs have addresses such as /docs/guide/zrowui-motion/#timing' : 'nothing on the page has that id';
}

for (const page of pages.values()) {
  for (const href of new Set(page.links)) {
    const why = follow(href, page.path);
    if (why) wrong.push(`${page.path} links to ${href}: ${why}`);
  }
}
for (const [, href] of readFileSync(join(dist, 'llms.txt'), 'utf8').matchAll(/\]\(([^)\s]+)\)/g)) {
  const why = follow(href, '/');
  if (why) wrong.push(`llms.txt links to ${href}: ${why}`);
}
const map = new Set([...readFileSync(join(dist, 'sitemap.xml'), 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].slice(SITE.length)));
for (const path of map) if (!pages.has(path) || pages.get(path)!.noindex) wrong.push(`sitemap.xml has ${path}, which is not a page for a search`);
for (const p of pages.values()) if (!p.noindex && !p.path.endsWith('404.html') && !map.has(p.path)) wrong.push(`${p.path} is not in sitemap.xml`);

if (wrong.length) {
  console.error(wrong.slice(0, 40).join('\n'));
  if (wrong.length > 40) console.error(`and ${wrong.length - 40} more`);
  console.error(`\n${wrong.length} things are wrong with the built site.`);
  process.exit(1);
}
console.log(`${pages.size} pages read: every one has its tags, and every link inside the site leads somewhere.`);
