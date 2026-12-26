import { CosmicEngine } from '../shaders/cosmic-engine';
import { bindFeelDelegation, createCodeBlock, createCopyButton, createSoundToggle } from '../shared/dom';
import { BENCH_TABS, QUICKSTART_SNIPPETS, REPO_URL, TARGET_ROWS, VIEW_SNIPPET } from './data';
import { formatBytes, LIST_SCENE, mountDemoStudio, type DemoStudio } from './demo-studio';
import { mountFilm } from './film-player';
import measured from './measured.json';

type Child = Node | string;

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls: string,
  ...kids: Child[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  node.append(...kids);
  return node;
}

function link(href: string, text: string, cls = ''): HTMLAnchorElement {
  const a = el('a', cls, text);
  a.href = href;
  return a;
}

function section(id: string, title: string, ...kids: Child[]): HTMLElement {
  const h = el('h2', '', title);
  h.id = `${id}-title`;
  const s = el('section', `part part-${id}`, h, ...kids);
  s.id = id;
  s.setAttribute('aria-labelledby', h.id);
  return s;
}

function buildNav(): HTMLElement {
  const nav = el(
    'nav',
    'top-links',
    link('#demo', 'Demo'),
    link('#speed', 'Speed'),
    link('./docs/', 'Docs'),
    link(REPO_URL, 'GitHub'),
  );
  nav.setAttribute('aria-label', 'Main');
  const home = link('#top', 'zrowui', 'top-name');
  return el('header', 'top', home, nav, createSoundToggle('top-sound'));
}

function buildHero(): HTMLElement {
  const tryIt = link('#demo', 'Try it here', 'btn-primary');
  const docs = link('./docs/#quickstart', 'Read the quickstart', 'hero-docs');
  return el(
    'div',
    'hero',
    el('h1', '', 'The UI engine for apps that feel instant'),
    el(
      'p',
      'hero-lead',
      'Build any interface in one language and draw it on the GPU. A whole native app is 4.7 MiB, and it draws nothing while nothing changes.',
    ),
    el('div', 'hero-actions', tryIt, docs),
  );
}

function buildList(studio: DemoStudio): HTMLElement {
  const open = el('button', 'btn-secondary', 'Scroll the long list');
  open.type = 'button';
  open.addEventListener('click', () => studio.showScene(LIST_SCENE));

  // The whole list as one column, and the window on it. True to its rule, not to its scale: the lit part would be too thin to see.
  const strip = el('div', 'strip');
  strip.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 64; i++) strip.appendChild(el('i', i >= 27 && i < 37 ? 'is-built' : ''));

  return section(
    'lists',
    'A million rows. The tree holds a few dozen.',
    el(
      'div',
      'split',
      el(
        'div',
        'prose',
        el(
          'p',
          '',
          'A list builds the rows in sight and a few around them. The rest are a number. That holds for chat, logs, tables and code, with rows of any height.',
        ),
        el(
          'p',
          '',
          'zrow3 above has a log of 200,000 lines open beside the session. The long list goes up to a million. Both count the rows they have built while you scroll.',
        ),
        open,
        el(
          'p',
          'fine',
          'Measured in this page on an Apple M1 Pro. A frame of the long list takes 0.5 ms of processor time while it scrolls, with 1,000 rows and with 1,000,000.',
        ),
      ),
      strip,
    ),
  );
}

interface Pair {
  what: string;
  ours: number;
  theirs: number;
  unit: string;
}

// Mode 2 against Mode 0 of BENCHMARKS_ZIG_VS_BLOOD.md, section D. The frame is the slower end of the range that is recorded there.
const AGAINST: Pair[] = [
  { what: 'First frame', ours: 35.73, theirs: 73.16, unit: 'ms' },
  { what: 'Every frame after', ours: 0.393, theirs: 0.646, unit: 'ms' },
  { what: 'Peak memory', ours: 30.4, theirs: 67.3, unit: 'MiB' },
];

function buildSpeed(): HTMLElement {
  const table = el('table', 'pairs');
  table.innerHTML =
    '<caption class="sr-only">The same counter app, lower is better</caption><thead><tr><th scope="col">The same counter app</th><th scope="col">zrowui</th><th scope="col">Zig engine with Bun</th></tr></thead>';
  const body = el('tbody', '');
  for (const p of AGAINST) {
    const cell = (v: number, cls: string) => {
      const bar = el('i', `bar ${cls}`);
      bar.style.width = `${(v / p.theirs) * 100}%`;
      return el('td', '', el('span', '', `${v} ${p.unit}`), bar);
    };
    const head = el('th', '', p.what);
    head.scope = 'row';
    body.append(el('tr', '', head, cell(p.ours, 'bar-ours'), cell(p.theirs, 'bar-theirs')));
  }
  table.append(body);

  const more = el('details', 'more', el('summary', '', 'All measurements'));
  for (const tab of BENCH_TABS) {
    const t = el('table', 'bench');
    t.append(el('caption', '', tab.label));
    const hr = el('tr', '');
    for (const h of tab.headers) {
      const th = el('th', h.num ? 'num' : '', h.text);
      th.scope = 'col';
      hr.append(th);
    }
    const tb = el('tbody', '');
    for (const r of tab.rows) {
      tb.append(el('tr', '', ...r.cells.map((c, i) => el('td', tab.headers[i]?.num ? 'num' : '', c))));
    }
    t.append(el('thead', '', hr), tb);
    const wrap = el('div', 'bench-wrap', t);
    wrap.tabIndex = 0;
    wrap.setAttribute('role', 'region');
    wrap.setAttribute('aria-label', tab.label);
    more.append(wrap, el('p', 'fine', tab.note));
  }

  return section(
    'speed',
    'Half the wait, half the memory',
    el(
      'p',
      'part-lead',
      'The engine began in Zig, driven from JavaScript. This is the same app before and after it moved to pure Blood.',
    ),
    table,
    el(
      'p',
      'fine',
      'Apple M1 Pro, macOS 27.0, Metal, 480 by 320 points. 20 warm-up frames, then the median of 50; the Zig row has 50 and 200. Blood 0.0.19 against Zig 0.17.1 with Bun 1.5.0.',
    ),
    more,
  );
}

function buildWeight(): HTMLElement {
  const row = (name: string, size: string, what: string) => el('div', '', el('dt', '', name), el('dd', 'weight-size', size), el('dd', 'weight-what', what));
  return section(
    'weight',
    'Small enough to send in a message',
    el(
      'dl',
      'weights',
      row('A native Mac app', '4.7 MiB', 'The whole program. It needs no browser, no JavaScript and no runtime beside it.'),
      row('zrow3 in this page', formatBytes(measured.wasm.zrow3.brotli), 'The workbench above, with its transcript, editor colours and panes. Size with Brotli.'),
      row('The component scenes', formatBytes(measured.wasm.gallery.brotli), 'The engine with layout, text, springs and lists. Size with Brotli.'),
    ),
  );
}

function buildAnything(): HTMLElement {
  const film = el('div', 'film');
  mountFilm(film);
  return section(
    'anything',
    'If you can picture it, you can draw it',
    el(
      'p',
      'part-lead',
      'Code editors, terminals, chats, phone apps, menu bar windows. This film is a zrowui interface too: Blood code placed every title, cut and note of its sound.',
    ),
    film,
  );
}

function buildCode(): HTMLElement {
  return section(
    'code',
    'One function for the state, one for the view',
    el(
      'div',
      'split split-code',
      el(
        'div',
        'prose',
        el('p', '', 'A view is a value. Write what the window looks like for a state, and the engine finds what changed.'),
        el('p', '', 'Messages are an enum, so the compiler knows every way the app can change. Slow work goes to a worker, and the window stays free.'),
      ),
      createCodeBlock('counter.blood', VIEW_SNIPPET, 'blood'),
    ),
  );
}

function buildPlatforms(): HTMLElement {
  const list = el('dl', 'platforms');
  for (const t of TARGET_ROWS) {
    list.append(el('div', '', el('dt', '', t.platform === 'WASM32' ? 'Web' : t.platform), el('dd', '', t.windowAndGpu), el('dd', 'fine', t.platform === 'WASM32' ? 'Running in this page' : t.status)));
  }
  return section('platforms', 'Six platforms, one tree', list);
}

function buildStart(): HTMLElement {
  const cmd = QUICKSTART_SNIPPETS.remote;
  const pre = el('pre', '', el('code', '', cmd));
  pre.tabIndex = 0;
  return section(
    'start',
    'Add it to a Blood package',
    el('div', 'install', pre, createCopyButton(cmd)),
    el(
      'p',
      'start-links',
      link('./docs/#quickstart', 'Quickstart'),
      link('./docs/', 'API reference'),
      link('./llms.txt', 'llms.txt for coding agents'),
      link(REPO_URL, 'Source on GitHub'),
    ),
  );
}

function boot(): void {
  const app = document.getElementById('app');
  const canvas = document.getElementById('cosmic-canvas') as HTMLCanvasElement | null;
  if (!app || !canvas) return;

  const engine = new CosmicEngine(canvas);

  const demo = el('section', 'demo');
  demo.id = 'demo';
  demo.setAttribute('aria-label', 'Live demo');
  const hero = buildHero();
  app.append(buildNav(), el('main', '', hero, demo));
  const studio = mountDemoStudio(demo);
  app.querySelector('main')?.append(
    buildList(studio),
    buildSpeed(),
    buildWeight(),
    buildAnything(),
    buildCode(),
    buildPlatforms(),
    buildStart(),
  );

  app.append(el('footer', 'foot', 'zrowui is written in Blood 0.0.23.'));

  bindFeelDelegation(document.body);

  // The light belongs to the first screen. It dims on the way down, and past the first screen it stops.
  let queued = false;
  const dim = () => {
    queued = false;
    const past = Math.min(1, window.scrollY / (window.innerHeight * 0.9));
    engine.setIntensity(past >= 1 ? 0 : 1 - past * 0.75);
    document.body.style.setProperty('--past', past.toFixed(3));
  };
  window.addEventListener(
    'scroll',
    () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(dim);
    },
    { passive: true },
  );
  void engine.start().then(dim);
}

boot();
