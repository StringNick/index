import { feel } from '../audio/feel';
import { loadGuides, newReleases } from '../changelog/releases';
import { el, link } from '../landing/dom';
import { bindFeelDelegation } from '../shared/dom';
import { SITE } from '../site/pages';
import { aboutPage } from './about';
import { prose } from './code';
import { pageInfo } from './content';
import { creature } from './creature';
import { frame } from './frame';
import { loadDocs } from './loader';
import { Nav } from './nav';
import { Outline } from './outline';
import { DOCS, href, parseRoute, type Route } from './route';
import { SearchBox } from './search-box';
import { Symbols } from './symbols';
import type { Docs } from './types';
import { mainClass, write } from './write';

// The build has written the page into its file. This script leaves that text alone and makes the parts around it work. It writes a page itself
// when the visitor goes on to another one, when something in the text is pressed that needs more than HTML, and in a file without text.
const root = document.getElementById('docs-app')!;
const given = <T extends HTMLElement>(cls: string): T | undefined => root.querySelector<T>(`.shell > .${cls}`) ?? undefined;
const article = given('main')?.querySelector<HTMLElement>('.article') ?? el('article', 'article');
const main = given('main') ?? el('main', 'main', article);
const box = new SearchBox(() => void load());
const nav = new Nav(() => box.open(), given('side'));
const outline = new Outline(given('outline'));

let docs: Docs | null = null;
let symbols: Symbols | undefined;
let failed = '';
let shown = '';
/** The text is of the build, and nobody listens to its buttons. */
let still = article.childElementCount > 0;
/** How far each page was read, for the way back. */
const read = new Map<string, number>();
const here = (): string => window.location.pathname + window.location.hash;

let loading: Promise<void> | null = null;
/** The reference is large, and only the search, a change of page and some buttons need it. */
function load(): Promise<void> {
  loading ??= loadDocs()
    .then((loaded) => {
      docs = loaded;
      symbols = new Symbols(loaded);
      box.use(loaded);
      nav.use(loaded);
    })
    .catch((err: unknown) => {
      failed = err instanceof Error ? err.message : String(err);
    });
  return loading;
}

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

function writePage(route: Route): void {
  still = false;
  shown = route.page;
  article.replaceChildren();
  const how = write(article, route, docs, symbols);
  if (how === 'missing') missing(route);
  if (how === 'waiting') waiting(route);
  nav.show(route, docs);
  outline.build(article, how === 'missing' ? { ...route, page: 'missing' } : route);
  main.className = mainClass(route);
  if (how === 'waiting') return;
  const { title, description, path } = aboutPage(route, docs);
  document.title = title;
  document.querySelector('meta[name="description"]')?.setAttribute('content', description);
  document.querySelector('link[rel="canonical"]')?.setAttribute('href', SITE + path);
}

/** Puts the guides of releases that came out after the build into the upgrade notes. */
async function catchUp(): Promise<void> {
  const list = await newReleases();
  if (!list.length) return;
  const [guides] = await Promise.all([loadGuides(list), load()]);
  if (!docs || !guides.length) return;
  docs.upgrades.unshift(...guides);
  if (shown === 'upgrade') writePage(parseRoute(window.location));
}

function goTo(at: string): boolean {
  const place = document.getElementById(at);
  if (!place || !article.contains(place)) return false;
  for (const old of article.querySelectorAll('.is-target')) old.classList.remove('is-target');
  place.classList.add('is-target');
  place.scrollIntoView({ block: 'start' });
  return true;
}

/** Shows what the address says. On the way back the page stands where it was left. */
function show(back: boolean): void {
  const route = parseRoute(window.location);
  if (route.page !== shown) {
    writePage(route);
    const h = article.querySelector('h1')!;
    h.tabIndex = -1;
    h.focus({ preventScroll: true });
    feel.play('page', 0);
  }
  const left = back ? read.get(here()) : undefined;
  if (left !== undefined) window.scrollTo(0, left);
  else if (!route.at || !goTo(route.at)) window.scrollTo(0, 0);
}

/** Writes the page again, now with everything that listens, and gives back what the visitor had open. */
async function wake(): Promise<void> {
  if (!still) return;
  await load();
  if (!still || (!docs && !['overview', 'quickstart'].includes(shown))) return;
  const open = [...article.querySelectorAll('details')].map((d) => d.open);
  const pictures = [...article.querySelectorAll('img')];
  writePage(parseRoute(window.location));
  article.querySelectorAll('details').forEach((d, i) => (d.open = open[i] ?? false));
  // The same picture, already drawn.
  article.querySelectorAll('img').forEach((img, i) => pictures[i] && img.replaceWith(pictures[i]));
}

/** Buttons and fields of the text from the build are pressed again when the page listens. */
function wakeOnUse(): void {
  article.addEventListener('click', (e) => {
    const b = still && (e.target as Element).closest('button');
    if (!b) return;
    const n = [...article.querySelectorAll('button')].indexOf(b);
    void wake().then(() => still || article.querySelectorAll('button')[n]?.click());
  });
  article.addEventListener('focusin', (e) => {
    const old = e.target;
    if (!still || !(old instanceof HTMLInputElement)) return;
    void wake().then(() => {
      const field = article.querySelector('input');
      if (still || !field) return;
      field.value = old.value;
      field.focus({ preventScroll: true });
      if (old.value) field.dispatchEvent(new Event('input'));
    });
  });
}

function follow(e: MouseEvent): void {
  if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = (e.target as Element).closest?.('a');
  if (!a || a.target || a.origin !== window.location.origin || !a.pathname.startsWith(DOCS)) return;
  // Without the reference the browser opens the file of the other page.
  if (a.pathname !== window.location.pathname && !docs) return;
  e.preventDefault();
  history.scrollRestoration = 'manual';
  if (a.href !== window.location.href) history.pushState(null, '', a.href);
  show(false);
}

function boot(): void {
  const route = parseRoute(window.location);
  if (still) root.querySelector('.bar')!.replaceWith(nav.bar);
  else root.append(...frame(nav.bar, nav.side, main, outline.aside));
  root.querySelector('.skip')!.addEventListener('click', () => {
    main.tabIndex = -1;
    main.focus();
  });
  if (still) {
    shown = route.page;
    nav.adopt(route);
    outline.adopt(article);
    wakeOnUse();
    if (route.at) document.getElementById(route.at)?.classList.add('is-target');
    // Who begins to read may search or go on.
    const signs = ['pointermove', 'pointerdown', 'keydown', 'wheel'];
    const begin = () => {
      for (const s of signs) window.removeEventListener(s, begin);
      void load();
    };
    for (const s of signs) window.addEventListener(s, begin, { passive: true });
  } else {
    writePage(route);
    void load().then(() => {
      if (route.page !== 'overview') writePage(parseRoute(window.location));
      else nav.show(route, docs);
      if (route.at) goTo(route.at);
    });
  }

  window.addEventListener('scroll', () => read.set(here(), window.scrollY), { passive: true });
  document.addEventListener('click', follow);
  window.addEventListener('popstate', () => {
    if (parseRoute(window.location).page === shown) show(true);
    else void load().then(() => show(true));
  });
  bindFeelDelegation(document.body);
  void catchUp();
}

boot();
