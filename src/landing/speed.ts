import { FILE, FRAME_CPU, REST_CPU, REST_MEMORY, results, START } from '../compare/data';
import { resultTable } from '../compare/table';
import { formatBytes, type DemoStudio } from './demo-studio';
import { el, link, section } from './dom';
import measured from './measured.json';

function card(cls: string, title: string, ...kids: (Node | string)[]): HTMLElement {
  return el('article', `card ${cls}`, el('h3', '', title), ...kids);
}

function versus(): HTMLElement {
  return el(
    'article',
    'card card-versus',
    resultTable('The same scenes in four engines. The best number of a row is marked.', [START, REST_CPU, REST_MEMORY, ...FRAME_CPU, FILE]),
    el(
      'p',
      'card-foot',
      el('span', '', 'Less is better everywhere. The bright number is the best of its row.'),
      link('./compare/', 'All numbers, and how they were measured'),
    ),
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
      row('6.0 MiB', 'A native Mac app, whole, built for size. No browser, no JavaScript, no runtime beside it.'),
      row(formatBytes(measured.wasm.zrow3.brotli), 'zrow3 in this page, with its transcript, editor and panes.'),
      row(formatBytes(measured.wasm.gallery.brotli), 'Every other live demo here, in one module.'),
    ),
  );
}

export function buildSpeed(studio: DemoStudio): HTMLElement {
  return section(
    'speed',
    'Next to three other engines',
    el('p', 'part-lead', 'The same scenes in zrowui, Rune, NSH and MyGo, as native Mac apps on one machine. You also see the rows where another one is ahead of us.'),
    el('div', 'cards cards-speed', versus(), rows(studio), weight()),
    el(
      'p',
      'fine',
      `The table is from an ${results.machine.cpu} with ${results.machine.os}, medians of ${results.launches} starts and ${results.runs} runs of zrowui ${results.versions.zrowui} and the others. Cards, text size and scripts were added later, with zrowui ${results.later.version} and ${results.later.runs} runs. Other programs kept the Mac busy. The million rows were measured in Chromium, three runs. The size of the native app is app/hello_demo built for size; built for speed it is 7.4 MiB. Web sizes are with Brotli.`,
    ),
  );
}
