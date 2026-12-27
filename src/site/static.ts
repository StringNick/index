// The text of the docs pages for the build. It is written by the same code as in the browser, see scripts/prerender.ts.
import { aboutPage } from '../docs/about';
import { frame } from '../docs/frame';
import { Nav } from '../docs/nav';
import { GUIDE_GROUPS, TOOL_PAGES } from '../docs/content';
import { Outline } from '../docs/outline';
import { pageHref, parseRoute } from '../docs/route';
import { Symbols } from '../docs/symbols';
import type { Docs } from '../docs/types';
import { mainClass, subject, write } from '../docs/write';
import { el } from '../landing/dom';
import type { HeadOptions } from './head';
import type { PageMeta } from './pages';

export interface Written {
  meta: PageMeta;
  options: HeadOptions;
  /** What stands in `#docs-app`. */
  html: string;
}

/** The address of a guide as Markdown, the one that llms.txt names. */
const markdownOf = (file: string): string => `/${file}`;

export function* docsPages(docs: Docs): Generator<Written> {
  const symbols = new Symbols(docs);
  const nav = new Nav(() => {});
  const pages = new Set([
    ...GUIDE_GROUPS.flatMap((g) => g.pages.map((p) => p.page)),
    ...docs.guides.map((g) => `guide/${g.id}`),
    ...TOOL_PAGES.map((p) => p.page),
    ...docs.packages.flatMap((p) => [`pkg/${p.namespace}`, ...p.types.map((t) => `type/${p.namespace}/${t.name}`)]),
  ]);
  for (const page of pages) {
    const route = parseRoute({ pathname: pageHref(page), hash: '' });
    const article = el('article', 'article');
    const outline = new Outline();
    if (write(article, route, docs, symbols) !== 'written') throw new Error(`${page} is in the menu of the docs, but not in docs.json`);
    nav.show(route, docs);
    outline.build(article, route);
    const root = el('div', '', ...frame(nav.bar, nav.side, el('main', mainClass(route), article), outline.aside));
    const { guide, pkg, type } = subject(route, docs);
    yield {
      meta: aboutPage(route, docs),
      options: {
        kind: guide || page === 'quickstart' ? 'TechArticle' : pkg ? 'APIReference' : undefined,
        // A type with neither a word nor a method is a line of code. It has a page for the links to it, not for a search.
        noindex: Boolean(type && !type.doc && !type.methods.length),
        markdown: guide && markdownOf(guide.sourceFile),
      },
      html: root.innerHTML,
    };
  }
}
