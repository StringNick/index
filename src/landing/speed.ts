import { feel } from '../audio/feel';
import { BENCH_TABS } from './data';
import { formatBytes, type DemoStudio } from './demo-studio';
import { el, link, section } from './dom';
import measured from './measured.json';

// Mode 2 against Mode 0 of zrowui-blood/docs/BENCHMARKS_ZIG_VS_BLOOD.md, section D: the same counter app.
const FIRST = { ours: 35.73, theirs: 73.16 };
const MEMORY = { ours: 30.4, theirs: 67.3 };
const SLOWER = 40;

function card(cls: string, title: string, ...kids: (Node | string)[]): HTMLElement {
  return el('article', `card ${cls}`, el('h3', '', title), ...kids);
}

/** Two windows open next to each other, forty times slower than they do. */
function race(): HTMLElement {
  const lanes = [
    { name: 'zrowui', ms: FIRST.ours, cls: 'lane-ours' },
    { name: 'Zig engine with Bun', ms: FIRST.theirs, cls: 'lane-theirs' },
  ].map((l) => {
    const time = el('span', 'lane-ms', `${l.ms} ms`);
    const bar = el('i', 'lane-bar');
    bar.style.width = `${(l.ms / FIRST.theirs) * 100}%`;
    const win = el('div', 'lane-win', el('b', '', '0'), el('span', '', el('i', ''), el('i', '')));
    win.setAttribute('aria-hidden', 'true');
    return { ...l, time, bar, win, root: el('div', `lane ${l.cls}`, win, el('div', 'lane-line', el('div', 'lane-head', el('span', '', l.name), time), bar)) };
  });
  const again = el('button', 'quiet-btn', 'Run it again');
  again.type = 'button';
  again.setAttribute('data-cue', 'none');
  const box = card(
    'card-race',
    'First frame in half the time',
    el('div', 'lanes', ...lanes.map((l) => l.root)),
    el('p', 'card-foot', el('span', '', `From start to the first picture, shown ${SLOWER} times slower.`), again),
  );

  let raf = 0;
  const run = () => {
    cancelAnimationFrame(raf);
    const from = performance.now();
    const step = (now: number) => {
      const ms = (now - from) / SLOWER;
      let left = false;
      for (const l of lanes) {
        const at = Math.min(ms, l.ms);
        l.time.textContent = `${at < l.ms ? at.toFixed(0) : l.ms} ms`;
        l.bar.style.transform = `scaleX(${at / l.ms})`;
        l.win.classList.toggle('is-open', at >= l.ms);
        left ||= at < l.ms;
      }
      if (left) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  };
  for (const l of lanes) l.win.classList.add('is-open');
  again.addEventListener('click', (ev) => {
    feel.play('pick', feel.panFromEvent(ev));
    run();
  });
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        run();
      },
      { threshold: 0.6 },
    );
    io.observe(box);
  }
  return box;
}

/** One square is one MiB. */
function memory(): HTMLElement {
  const heap = (name: string, mib: number, cls: string) => {
    const dots = el('div', `dots ${cls}`);
    dots.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < Math.round(mib); i++) dots.append(el('i', ''));
    return el('div', 'heap', dots, el('p', '', el('b', '', `${mib} MiB`), ` ${name}`));
  };
  return card(
    'card-memory',
    'Less than half the memory',
    el('div', 'heaps', heap('zrowui', MEMORY.ours, 'dots-ours'), heap('Zig with Bun', MEMORY.theirs, 'dots-theirs')),
    el('p', 'card-foot', 'A square is one MiB, at the peak.'),
  );
}

function rows(studio: DemoStudio): HTMLElement {
  const open = el('button', 'quiet-btn', 'Scroll the million');
  open.type = 'button';
  open.addEventListener('click', () => studio.showList());
  // The whole list, and the window on it. True to its rule, not to its scale: the lit part would be too thin to see.
  const strip = el('div', 'strip');
  strip.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 44; i++) strip.append(el('i', i >= 17 && i < 25 ? 'is-built' : ''));
  return card(
    'card-rows',
    'A million rows cost what a thousand do',
    el('p', '', '0.5 ms of processor time a frame while the list scrolls, with 1,000 rows and with 1,000,000. Only the rows in sight and a few around them exist.'),
    strip,
    el('p', 'card-foot', open),
  );
}

function weight(): HTMLElement {
  const row = (size: string, what: string) => el('div', '', el('dt', '', size), el('dd', '', what));
  return card(
    'card-weight',
    'Small enough to send in a message',
    el(
      'dl',
      'weights',
      row('5.4 MiB', 'A native Mac app, whole, built for size. No browser, no JavaScript, no runtime beside it.'),
      row(formatBytes(measured.wasm.zrow3.brotli), 'zrow3 in this page, with its transcript, editor and panes.'),
      row(formatBytes(measured.wasm.gallery.brotli), 'Every other live demo here, in one module.'),
    ),
  );
}

function everything(): HTMLElement {
  const more = el('details', 'more', el('summary', '', 'All the tables, with the test we did not win'));
  for (const tab of BENCH_TABS) {
    const t = el('table', 'bench', el('caption', '', tab.label));
    const hr = el('tr', '');
    for (const h of tab.headers) {
      const th = el('th', h.num ? 'num' : '', h.text);
      th.scope = 'col';
      hr.append(th);
    }
    const tb = el('tbody', '');
    for (const r of tab.rows) tb.append(el('tr', '', ...r.cells.map((c, i) => el('td', tab.headers[i]?.num ? 'num' : '', c))));
    t.append(el('thead', '', hr), tb);
    const wrap = el('div', 'bench-wrap', t);
    wrap.tabIndex = 0;
    wrap.setAttribute('role', 'region');
    wrap.setAttribute('aria-label', tab.label);
    more.append(wrap, el('p', 'fine', tab.note));
  }
  return more;
}

export function buildSpeed(studio: DemoStudio): HTMLElement {
  return section(
    'speed',
    'Half the wait, half the memory',
    el('p', 'part-lead', 'The engine began in Zig, driven from JavaScript. This is the same counter app before and after it moved to pure Blood.'),
    el('div', 'cards cards-speed', race(), memory(), rows(studio), weight()),
    el(
      'p',
      'fine',
      'Apple M1 Pro, macOS 27.0, Metal, 480 by 320 points, 20 frames to warm up and the median of 50. Blood 0.0.19 against Zig 0.17.1 with Bun 1.5.0, 23 December 2026. The list was measured in Chromium, three runs. The size of the native app is app/hello_demo built with Blood 0.0.23, --opt z --lto full; built for speed it is 7.2 MiB. Web sizes are with Brotli. ',
      link('https://github.com/zrowdev/zrowui-blood/blob/main/docs/BENCHMARKS_ZIG_VS_BLOOD.md', 'How it was measured'),
    ),
    everything(),
  );
}
