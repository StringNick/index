import { createBar } from '../docs/bar';
import { el, link } from '../landing/dom';
import { REPO_IS_PUBLIC, REPO_URL } from '../landing/data';
import { bindFeelDelegation } from '../shared/dom';
import { takeOver } from '../shared/take-over';
import { ENGINES, FILE, FRAME_CPU, FRAME_WORK, PEAK, RATE, REST_CPU, REST_MEMORY, results, show, SLOWEST, START, type Metric } from './data';
import { resultTable } from './table';

/** One bar for each engine, from zero. */
function bars(m: Metric, title = m.name, about = m.about): HTMLElement {
  const most = Math.max(...ENGINES.map((e) => m.of(e.id).median));
  const list = el('dl', 'bars');
  for (const e of ENGINES) {
    const s = m.of(e.id);
    const bar = el('i', '');
    bar.style.width = `${Math.max(0.4, (s.median / most) * 100)}%`;
    const value = el('dd', '', el('span', 'bar', bar), el('b', '', `${show(m, s.median)} ${m.unit}`));
    if (s.low !== s.high) value.append(el('span', 'bar-range', `${show(m, s.low)} to ${show(m, s.high)}`));
    list.append(el('div', e.id === 'zrowui' ? 'is-ours' : '', el('dt', '', e.name), value));
  }
  return el('section', 'measure', el('h3', '', title), about ? el('p', 'note', about) : '', list);
}

const SCENES: [string, string][] = [
  ['Counter', 'A number and three buttons in a small window, then nothing. It shows what a start and a rest cost.'],
  ['List', '100,000 rows of three texts, moving 8 points in every frame, as a log does.'],
  ['Grid', '600 cells. Each gets a new number and a new colour in every frame, as on a trading screen.'],
  ['Document', '40 paragraphs in a column whose width changes in every frame, so every line breaks anew.'],
  ['Cards', '150 cards with two texts and a shadow. In every frame each one moves, grows or shrinks, and fades.'],
  ['Text size', '12 paragraphs in many scripts. Their size goes up and down between 11 and 27 points in steps of a half.'],
  ['Scripts', 'The list again, with rows in Cyrillic, Chinese, Japanese, Korean and Arabic, and with emoji.'],
  ['Chat', '24 messages. The first one gets another word in every frame, as an answer that is being written.'],
  ['Order', '120 cards in rows. In every frame the first one goes to the end.'],
  ['Glass', '40 coloured tiles that move under six panels, which show them blurred.'],
];

const FRAME_ABOUT = [
  'zrowui keeps the rows that stay in sight and builds only the ones that come in.',
  'Every cell changes, so no part of the last frame can be used again.',
  'All the text is measured again in every frame.',
  'Only the transform and the opacity change, so zrowui draws the same cards at another place.',
  'Each size is laid out once. zrowui keeps the shapes of the sizes it has seen, which costs it memory.',
  'NSH and zrowui are close here.',
  'Only the new part of the text is shaped. The other messages stay as they were.',
  'Every card gets another place. The cards are the same, so their text is used again.',
  'NSH leaves the blur to macOS, and the window server does the work. zrowui, Rune and MyGo blur in their own process.',
];

const HOW = [
  `All four engines were measured in one go, with zrowui ${results.versions.zrowui}.`,
  'The moving scenes of zrowui are written with `ViewBuilder`, its way for a view that is new in every frame. The two lists use its virtual list, the counter a normal view.',
  'Rune, NSH and MyGo run the apps that the author of MyGo wrote for their own comparison, for the counter, the list, the grid and the document. We changed only what the newest versions of the three needed to build. We wrote the zrowui app after the same description, with the same words, sizes and colours.',
  'The runner comes from there as well. It starts one app at a time, takes turns between the engines, and reads the time, the memory and the instructions of the whole process from macOS. We added the count of instructions. It also waits before a run until the Mac has little else to do.',
  ...(results.repeated.length ? [`${results.repeated.length} runs hung or changed the size of their window, and were started again.`] : []),
  'The other six scenes are ours. We wrote them for all four engines, each with the means its engine has for values that change in every frame.',
  'Every number is the median of the runs, with the lowest and the highest beside it.',
  'The apps are built as their projects advise, for speed: Rust with full link time optimisation, Go as `mygo build` does it, Blood with `--release`.',
];

const UNEQUAL = [
  'NSH shows views of macOS. A part of its drawing happens in the window server, another process, and is not in its numbers.',
  'The work of the graphics card is in no number.',
  'Each engine sets text with its own fallback and rounding, so the pictures differ a little.',
];

const CHOOSE: [string, string][] = [
  ['Rune', 'You write Rust and want one language down to the shaders.'],
  ['NSH', 'You want the real controls of each system, or you know React and want to stay with TSX.'],
  ['MyGo', 'You write Go, or want web pages and native views in one window.'],
  ['zrowui', 'You want one view tree for six platforms, a small program, and tools with which an agent checks its own work.'],
];

function list(items: string[]): HTMLElement {
  return el('ul', '', ...items.map((t) => el('li', '', ...t.split('`').map((part, i) => (i % 2 ? el('code', '', part) : part)))));
}

function pairs(cls: string, items: [string | Node, string][]): HTMLElement {
  return el('dl', cls, ...items.map(([a, b]) => el('div', '', el('dt', '', a), el('dd', '', b))));
}

function boot(): void {
  const root = takeOver('compare-app');
  if (!root) return;
  const day = new Date(results.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  const main = el(
    'main',
    'article compare',
    el('h1', '', 'zrowui next to Rune, NSH and MyGo'),
    el('p', 'lead', 'Four engines for native apps, the same ten scenes, one Mac. We made one of the four, so we show every number, also the ones where another engine is better.'),
    resultTable('Medians of all four engines. The best number of a row is marked.', [START, REST_MEMORY, REST_CPU, ...FRAME_CPU, FILE]),
    el('p', 'note', 'Less is better in every row. The bright number is the best of its row.'),
    el('h2', '', 'The scenes'),
    pairs('next-steps', SCENES),
    el('h2', '', 'Start and rest'),
    el('div', 'measures', bars(START), bars(REST_MEMORY), bars(REST_CPU), bars(FILE)),
    el('h2', '', 'A frame that changes'),
    el('p', '', 'Processor time of the whole process for one frame. A display of 120 Hz leaves 8.33 ms for it.'),
    el('div', 'measures measures-three', ...FRAME_CPU.map((m, i) => bars(m, ['The list scrolls', 'The grid changes', 'The document is resized', 'The cards move', 'The text changes its size', 'The list in many scripts', 'An answer is written', 'The cards change their order', 'Panels blur what is behind'][i], FRAME_ABOUT[i]))),
    el('h2', '', 'All the rest'),
    el('p', '', 'Instructions hardly depend on what else the Mac is doing, so they are the steadiest number here. More frames a second are better, less is better in the other rows.'),
    resultTable('Further medians of all four engines.', [...FRAME_WORK, ...PEAK, ...RATE, ...SLOWEST]),
    el('h2', '', 'How it was measured'),
    el('p', '', `${results.machine.cpu}, ${results.machine.os}, ${day}. ${results.launches} starts of the counter, ${results.runs} runs of each moving scene, with ${results.frames} frames in each. ${results.load}`),
    list(HOW),
    el('h2', '', 'What is not equal'),
    list(UNEQUAL),
    el('h2', '', 'The engines'),
    engines(),
    el('h2', '', 'Which one to take'),
    pairs('next-steps', CHOOSE),
    sources(),
  );
  const bar = createBar();
  root.append(bar.root, main);
  bindFeelDelegation(document.body);
}

function engines(): HTMLElement {
  const head = el('tr', '', ...['Engine', 'Version', 'You write', 'It draws'].map((t) => el('th', '', t)));
  const rows = ENGINES.map((e) => el('tr', '', el('td', '', e.url ? link(e.url, e.name) : e.name), el('td', '', e.version), el('td', '', e.language), el('td', '', e.draws)));
  return el('div', 'table-wrap', el('table', '', el('thead', '', head), el('tbody', '', ...rows)));
}

function sources(): HTMLElement {
  const p = el('p', 'note');
  p.append(
    'The other apps and the runner are in the ',
    link('https://github.com/egoist/mygo/tree/v1.0.0-beta.17/benchmarks', 'benchmarks folder of MyGo'),
    ...(REPO_IS_PUBLIC
      ? ['. Ours is ', link(`${REPO_URL}/tree/main/app/compare_bench`, 'app/compare_bench'), ', with the steps to repeat the run. If a number looks wrong to you, ', link(`${REPO_URL}/issues`, 'tell us'), '.']
      : ['. Ours, with the steps to repeat the run, comes out with the repository of zrowui.']),
  );
  return p;
}

boot();
