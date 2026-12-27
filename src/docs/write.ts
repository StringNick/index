// Writes any page of the docs. The browser uses it when the visitor goes from page to page, and the build for the files of all pages.
import { el, link } from '../landing/dom';
import { pageInfo } from './content';
import { neighbours } from './nav';
import { Page } from './page';
import { renderPackage, renderPackages, renderType } from './page-reference';
import { renderOverview, renderQuickstart } from './page-start';
import { renderCli, renderFeel, renderFilm, renderGuide, renderTargets, renderUpgrade } from './page-tools';
import { pageHref, type Route } from './route';
import type { Symbols } from './symbols';
import type { Docs, DocGuide, DocPackage, DocType } from './types';

export const TOOLS: Record<string, (page: Page) => void> = {
  packages: renderPackages,
  cli: renderCli,
  targets: renderTargets,
  feel: renderFeel,
  film: renderFilm,
  upgrade: renderUpgrade,
};

/** What of the reference a page is about. */
export function subject(route: Route, docs: Docs): { guide?: DocGuide; pkg?: DocPackage; type?: DocType } {
  const [kind, name, inner] = route.parts;
  const long = route.parts.length;
  if (kind === 'guide' && long === 2) return { guide: docs.guides.find((g) => g.id === name) };
  const pkg = docs.packages.find((p) => p.namespace === name);
  if (kind === 'pkg' && long === 2) return { pkg };
  const type = kind === 'type' && long === 3 ? pkg?.types.find((t) => t.name === inner) : undefined;
  return type ? { pkg, type } : {};
}

export const mainClass = (route: Route): string => `main${route.page === 'overview' ? ' is-wide' : ''}`;

/** Writes the page. `waiting` when it needs docs.json first, `missing` when there is no such page. */
export function write(article: HTMLElement, route: Route, docs: Docs | null, symbols: Symbols | undefined): 'written' | 'waiting' | 'missing' {
  article.className = `article article-${route.parts[0]}`;
  if (route.page === 'overview') renderOverview(article);
  else if (route.page === 'quickstart') renderQuickstart(article, symbols);
  else if (!docs || !symbols) return 'waiting';
  else {
    const page = new Page(article, docs, symbols);
    const { guide, pkg, type } = subject(route, docs);
    if (guide) renderGuide(page, guide);
    else if (pkg && type) renderType(page, pkg, type);
    else if (pkg) renderPackage(page, pkg);
    else if (TOOLS[route.page]) {
      const info = pageInfo(route.page)!;
      page.title(info.name, info.about);
      TOOLS[route.page](page);
    } else return 'missing';
    const [before, after] = neighbours(route, docs);
    if (before || after) {
      const step = (e: typeof before, says: string, cls: string) => {
        if (!e) return '';
        const a = link(pageHref(e.page), '', cls);
        a.append(el('span', '', says), el(e.code ? 'code' : 'strong', '', e.name));
        return a;
      };
      const steps = el('nav', 'steps', step(before, 'Previous', 'step'), step(after, 'Next', 'step step-next'));
      steps.setAttribute('aria-label', 'Previous and next page');
      article.append(steps);
    }
  }
  return 'written';
}
