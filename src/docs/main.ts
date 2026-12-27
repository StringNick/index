import { feel } from '../audio/feel';
import { el, link } from '../landing/dom';
import { bindFeelDelegation } from '../shared/dom';
import { prose } from './code';
import { pageInfo } from './content';
import { creature } from './creature';
import { loadDocs } from './loader';
import { Nav, neighbours } from './nav';
import { Outline } from './outline';
import { Page } from './page';
import { renderPackage, renderPackages, renderType } from './page-reference';
import { renderOverview, renderQuickstart } from './page-start';
import { renderCli, renderFeel, renderFilm, renderGuide, renderTargets, renderUpgrade } from './page-tools';
import { href, parseRoute, placeId, type Route } from './route';
import { SearchBox } from './search-box';
import { Symbols } from './symbols';
import type { Docs } from './types';

const TOOLS: Record<string, (page: Page) => void> = {
  packages: renderPackages,
  cli: renderCli,
  targets: renderTargets,
  feel: renderFeel,
  film: renderFilm,
  upgrade: renderUpgrade,
};

const article = el('article', 'article');
const main = el('main', 'main', article);
main.id = 'main';
const box = new SearchBox();
const nav = new Nav(() => box.open());
const outline = new Outline();

let docs: Docs | null = null;
let symbols: Symbols | undefined;
let failed = '';
let shown = '';
/** How far each page was read, for the way back. */
const read = new Map<string, number>();
let followed = false;

function missing(route: Route): void {
  const name = route.parts.slice(1).join('.') || route.parts[0];
  const near = box.near(route.parts[route.parts.length - 1]);
  article.append(creature(), el('h1', '', 'This page is not here'), el('p', 'lead', 'Nothing in the documentation is called ', el('code', '', name), '. It may have been renamed.'));
  if (near.length) {
    article.append(el('h2', '', 'Close to that name'));
    for (const e of near) {
      const a = link(e.to, '', 'row-name');
      a.append(el(e.code ? 'code' : 'span', '', e.name));
      article.append(el('div', 'row row-package', a, el('p', '', e.note.replace(/`/g, '') || e.from)));
    }
  }
  article.append(el('p', 'note', link(href('overview'), 'Go to the overview'), ', or press ', el('kbd', '', '/'), ' to search.'));
}

/** The words of a page that needs docs.json, before it is there. */
function waiting(route: Route): void {
  const info = pageInfo(route.page);
  article.append(el('h1', '', info?.name ?? route.parts[route.parts.length - 1]));
  if (info) article.append(prose('lead', info.about));
  article.append(failed ? el('p', 'note', failed) : el('p', 'note waiting', 'Loading the text…'));
}

/** Writes the page. False when there is no such page. */
function write(route: Route): boolean {
  const [kind, name, inner] = route.parts;
  if (kind === 'overview') renderOverview(article);
  else if (kind === 'quickstart') renderQuickstart(article, symbols);
  else if (!docs || !symbols) waiting(route);
  else {
    const page = new Page(article, docs, symbols);
    const guide = kind === 'guide' && docs.guides.find((g) => g.id === name);
    const pkg = (kind === 'pkg' || kind === 'type') && docs.packages.find((p) => p.namespace === name);
    const type = kind === 'type' && pkg && pkg.types.find((t) => t.name === inner);
    if (guide) renderGuide(page, guide);
    else if (kind === 'pkg' && pkg) renderPackage(page, pkg);
    else if (pkg && type) renderType(page, pkg, type);
    else if (TOOLS[kind]) {
      const info = pageInfo(kind)!;
      page.title(info.name, info.about);
      TOOLS[kind](page);
    } else {
      missing(route);
      return false;
    }
    const [before, after] = neighbours(route, docs);
    if (before || after) {
      const step = (e: typeof before, says: string, cls: string) => {
        if (!e) return '';
        const a = link(`#${e.page}`, '', cls);
        a.append(el('span', '', says), el(e.code ? 'code' : 'strong', '', e.name));
        return a;
      };
      const steps = el('nav', 'steps', step(before, 'Previous', 'step'), step(after, 'Next', 'step step-next'));
      steps.setAttribute('aria-label', 'Previous and next page');
      article.append(steps);
    }
  }
  return true;
}

function goTo(at: string): boolean {
  const place = document.getElementById(placeId(at));
  if (!place) return false;
  for (const old of article.querySelectorAll('.is-target')) old.classList.remove('is-target');
  place.classList.add('is-target');
  place.scrollIntoView({ block: 'start' });
  return true;
}

function show(again = false): void {
  const route = parseRoute(window.location.hash);
  const back = !followed && !again;
  followed = false;
  const fresh = route.page !== shown || again;
  if (fresh) {
    const moved = shown !== '';
    shown = route.page;
    article.replaceChildren();
    article.className = `article article-${route.parts[0]}`;
    const there = write(route);
    nav.show(route, docs);
    outline.build(article, there ? route : { ...route, page: 'missing' });
    main.classList.toggle('is-wide', route.page === 'overview');
    document.title = `${article.querySelector('h1')!.textContent}, zrowui docs`;
    if (moved && !again) {
      const h = article.querySelector('h1')!;
      h.tabIndex = -1;
      h.focus({ preventScroll: true });
    }
  }
  if (back && read.has(window.location.hash)) window.scrollTo(0, read.get(window.location.hash)!);
  else if (route.at ? !goTo(route.at) && fresh : fresh && !again) window.scrollTo(0, 0);
}

function boot(): void {
  const root = document.getElementById('docs-app');
  if (!root) return;
  const skip = el('button', 'skip', 'Skip to the text');
  skip.type = 'button';
  skip.addEventListener('click', () => {
    main.tabIndex = -1;
    main.focus();
  });
  root.append(skip, nav.bar, el('div', 'shell', nav.side, main, outline.aside));
  history.scrollRestoration = 'manual';

  let here = window.location.hash;
  window.addEventListener('scroll', () => read.set(here, window.scrollY), { passive: true });
  document.addEventListener('click', (e) => {
    const a = (e.target as Element).closest?.('a');
    if (!a?.getAttribute('href')?.startsWith('#')) return;
    followed = true;
    // The browser says nothing when the address stays the same.
    if (a.hash === window.location.hash) {
      followed = false;
      const { at } = parseRoute(a.hash);
      if (!at || !goTo(at)) window.scrollTo(0, 0);
    }
  });
  window.addEventListener('hashchange', () => {
    const page = shown;
    here = window.location.hash;
    show();
    if (shown !== page) feel.play('page', 0);
  });
  bindFeelDelegation(document.body);
  show();

  loadDocs()
    .then((loaded) => {
      docs = loaded;
      symbols = new Symbols(loaded);
      box.use(loaded);
    })
    .catch((err: unknown) => {
      failed = err instanceof Error ? err.message : String(err);
    })
    .finally(() => {
      // The overview is complete without the reference. Any other page is written again, at the place where it was.
      if (parseRoute(window.location.hash).page === 'overview') nav.show(parseRoute(window.location.hash), docs);
      else show(true);
    });
}

boot();
