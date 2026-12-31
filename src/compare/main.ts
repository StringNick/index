import { createBar } from '../docs/bar';
import { el, link } from '../landing/dom';
import { REPO_IS_PUBLIC, REPO_URL } from '../landing/data';
import { bindFeelDelegation } from '../shared/dom';
import { takeOver } from '../shared/take-over';
import { android, PHONE, PHONE_SIDES } from './android';
import { best, ENGINES, MAC, results, show, type Metric, type Side } from './data';
import { IOS, ios } from './ios';
import { LINUX, linux } from './linux';
import { resultTable } from './table';

/** One bar for each engine, from zero. */
function bars(m: Metric, { title = m.name, about = m.about, sides = ENGINES as Side[] } = {}): HTMLElement {
  const most = Math.max(...sides.map((e) => m.of(e.id).median));
  const list = el('dl', 'bars');
  for (const e of sides) {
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

const FRAMES: [title: string, about: string][] = [
  ['The list scrolls', 'zrowui keeps the rows that stay in sight and builds only the ones that come in.'],
  ['The grid changes', 'Every cell changes, so no part of the last frame can be used again.'],
  ['The document is resized', 'All the text is measured again in every frame.'],
  ['The cards move', 'Only the transform and the opacity change, so zrowui draws the same cards at another place.'],
  ['The text changes its size', 'Each size is laid out once. zrowui keeps the shapes of the sizes it has seen, which costs it memory.'],
  ['The list in many scripts', 'NSH and zrowui are close here.'],
  ['An answer is written', 'Only the new part of the text is shaped. The other messages stay as they were.'],
  ['The cards change their order', 'Every card gets another place. The cards are the same, so their text is used again.'],
  ['Panels blur what is behind', 'NSH leaves the blur to macOS, and the window server does the work. zrowui, Rune and MyGo blur in their own process.'],
];
/** What is different on Linux. */
const LINUX_FRAMES: Record<number, string> = {
  3: `NSH needs so long for one frame here that we gave it 40 frames instead of ${linux.frames}.`,
  5: 'The list again. Its new rows need fonts for many scripts.',
  8: 'NSH shows these panels without a blur on Linux, so its work is not the same.',
};

const HOW_MAC = [
  `All four engines were measured in one go, with zrowui ${results.versions.zrowui} (commit 4c2c164, before the KeptAnalysis.trade fix and iOS-memory merge).`,
  'The moving scenes of zrowui are written with `ViewBuilder`, its way for a view that is new in every frame. The two lists use its virtual list, the counter a normal view.',
  'Rune, NSH and MyGo run the apps that the author of MyGo wrote for their own comparison, for the counter, the list, the grid and the document. We changed only what the newest versions of the three needed to build. We wrote the zrowui app after the same description, with the same words, sizes and colours.',
  'The runner comes from there as well. It starts one app at a time, takes turns between the engines, and reads the time, the memory and the instructions of the whole process from macOS. We added the count of instructions. It also waits before a run until the Mac has little else to do.',
  ...(results.repeated.length ? [`${results.repeated.length} runs hung or changed the size of their window, and were started again.`] : []),
  'The other six scenes are ours. We wrote them for all four engines, each with the means its engine has for values that change in every frame.',
  'Every number is the median of the runs, with the lowest and the highest beside it.',
  'The apps are built as their projects advise, for speed: Rust with full link time optimisation, Go as `mygo build` does it, Blood with `--release`.',
];

const crashed = new Set(linux.repeated.map((r) => r.split(' ')[0]));
if (crashed.size !== 1 || !crashed.has('mygo')) throw new Error('the text says that only runs of MyGo were repeated');

const HOW_LINUX = [
  `All four engines were measured in one go, in five rounds, with zrowui ${linux.versions.zrowui} (commit 1dfbc77). The engines take turns within a round.`,
  'The apps and the ten scenes are those of the Mac, built on this computer for x86_64. NSH draws with GTK 4 here.',
  'The windows are 800 by 600 points on a screen of 1920 by 1080 at 120 Hz that Sway keeps in memory. The graphics card draws it, but no monitor hangs on it.',
  'While a part of a round ran, the processor was held at full speed, and a script wrote down what else worked on the computer. It would have thrown a part away in which other programs used more than 0.3 of a core. That never happened.',
  'A start counts from the launch until the picture was on the screen. For the first start each app gets empty folders for its caches.',
  'The memory is the PSS: what is shared with other programs counts by its share. It depends on what else runs, so compare it only within this table.',
  `${linux.repeated.length} ${linux.repeated.length === 1 ? 'run' : 'runs'} of MyGo ended before it had begun, and was started again. The other three never did that.`,
];

const LIMITS_LINUX = [
  'Frames a second: the screen, with 120 Hz. A number near 120 says that the engine keeps up, and small differences there say nothing.',
  'Processor at rest: a thread of the NVIDIA driver, which wakes about 99 times a second in zrowui and in Rune. NSH does nothing at rest.',
  'Later start of zrowui: the first start of every round took 14 to 17 ms, the other four about 6.',
];

const UNEQUAL_LINUX = [
  'The first picture of zrowui comes from the processor, so the window can be seen before the graphics card is ready. The start says when you see the window, not when the card has taken over.',
  'The work of the graphics card and of the compositor is in no number.',
  'Each engine sets text with its own fallback and rounding, so the pictures differ a little.',
];

const PHONE_SCENES: [string, string][] = [
  ['Start', 'A page with 40 conversations. The start counts from the start command, not from a finger on an icon.'],
  ['List', '10,000 rows of different height, thrown six times.'],
  ['Chat', '30 messages and an answer that grows by 30 words a second.'],
  ['Cards', '60 cards that move, turn, grow and fade all the time, once without a finger and once with one that rests on the glass.'],
];

const HOW_PHONE = [
  `The same app twice, with the same made-up data and sizes: once with zrowui ${android.versions.zrowui} (commit ${android.versions.commit}), once with Expo ${android.versions.expo}, React Native ${android.versions['react-native']}, FlashList ${android.versions['@shopify/flash-list']} and Reanimated ${android.versions['react-native-reanimated']}. We wrote both.`,
  'Neither app has code for the measurement. One script reads both from outside, and the runs of the two take turns.',
  'The times of a start come from a film that the phone makes of its own screen. The times of the frames come from the record that Android keeps of every picture it shows.',
  'Expo fades its splash screen out over the page for 0.4 seconds. We switched that off with its official setting, because without the fade its page can be read earlier.',
  'Processor time is that of the whole process with all its threads. Memory is the PSS, as Android counts it.',
  `${android.repeated === 0 ? 'No run' : `${android.repeated} runs`} had to be done again.`,
];

const LIMITS_PHONE = [
  'The complete page: the phone. It slides the new window in for about 570 ms, and both apps are ready before that ends. The two ranges of the ordinary start lie over each other, so we see no difference there.',
  'Frames: the screen, with 120 Hz or 8.3 ms for a picture. In the median neither app misses it with the cards.',
  'The work of the graphics chip and the use of the battery were not measured, and neither was a cheap phone.',
  'Android was measured on zrowui 0.3.0; it was not re-run for 0.4.1.',
];

const IOS_SCENES: [string, string][] = [
  ['Start', 'A page with 40 conversations. Measured both from the launch command and from the first screen change so the fixed iOS launch animation does not hide the app work.'],
  ['Chat', '30 messages and an answer that grows by 30 words a second.'],
  ['Cards', '60 cards that move, turn, grow and fade at 120 Hz ProMotion.'],
];

const HOW_IOS = [
  `The same app twice, with the same made-up data and sizes: once with zrowui ${ios.versions.zrowui} (commit ${ios.versions.commit}), once with Expo ${ios.versions.expo}, React Native ${ios.versions['react-native']}, FlashList ${ios.versions['@shopify/flash-list']} and Reanimated ${ios.versions['react-native-reanimated']}. Both are release arm64 builds. We wrote both.`,
  'Starts are read from a screen recording of the phone. Frame timing, CPU time per second and physical memory footprint come from Instruments (`xctrace`) running outside both apps, taking turns.',
  `${ios.repeated === 0 ? 'No run' : `${ios.repeated} run`} had to be done again (zrowui cards run 1 disconnected from xctrace).`,
];

const LIMITS_IOS = [
  'Touch scenes (10,000-row list throw, blank frames, cards with a finger on the glass, memory after list) were not run because "Enable UI Automation" was off on the device.',
  'In ordinary start run 4 of 10, Expo had a recording outlier at 2 ms (seen and complete). The median of 10 runs is unaffected.',
  'For streamed chat, the report counts intervals strictly greater than 50.000 ms. All 12 of zrowui\'s counted gaps sit at 50.0 ms (0 gaps above 52 ms), while Expo has 21–31 gaps above 52 ms (up to 58.3 ms).',
  'Moving memory on 60 cards is 92.8 MB in zrowui vs 45.2 MB in Expo. Most of zrowui\'s footprint is a fixed GPU cost (~42 MB for three 1290×2796 Metal drawables and ~38 MB for Metal driver buffers); at rest 6 s after start zrowui is 27.9 MB vs Expo\'s 29.0 MB.',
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
  ['Expo', 'You write React and want one app for iPhone and Android with many ready modules.'],
  ['zrowui', 'You want one view tree for six platforms, a small program, and tools with which an agent checks its own work.'],
];

function list(items: string[]): HTMLElement {
  return el('ul', '', ...items.map((t) => el('li', '', ...t.split('`').map((part, i) => (i % 2 ? el('code', '', part) : part)))));
}

function pairs(cls: string, items: [string | Node, string][]): HTMLElement {
  return el('dl', cls, ...items.map(([a, b]) => el('div', '', el('dt', '', a), el('dd', '', b))));
}

const day = (date: string) => new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

/** What stands under every table: the machine, the versions, the day, the runs and how to read a cell. */
function legend(run: string, more = false): HTMLElement {
  return el(
    'p',
    'note',
    `${run} The large number is the median, the small ones are the lowest and the highest run. `,
    more ? 'More frames a second are better, less is better in all other rows.' : 'Less is better in every row.',
    ' The bright number is the best of its row.',
  );
}

const table = (caption: string, metrics: Metric[], sides: Side[] = ENGINES): HTMLElement => resultTable(caption, metrics, { sides, ranges: true });

/** Every measure in which another engine has a better median, with the best of the others. */
function ahead(groups: [name: string, metrics: Metric[]][]): string[] {
  return groups.flatMap(([name, metrics]) => {
    const lost = metrics.filter((m) => !best(m).has('zrowui'));
    if (!lost.length) return [];
    const each = lost.map((m) => {
      const names = ENGINES.filter((e) => best(m).has(e.id)).map((e) => e.name);
      const scene = metrics.length > 1 ? `${m.name.split(',')[0]} ` : '';
      const [theirs, ours] = [ENGINES.find((e) => best(m).has(e.id))!.id, 'zrowui'].map((id) => show(m, m.of(id).median));
      return `${scene}${names.join(' and ')} ${theirs}, zrowui ${ours}`;
    });
    return [`${name}: ${each.join('. ')}.`];
  });
}

function macPart(): HTMLElement[] {
  const run = `${results.machine.cpu}, ${results.machine.os}, ${day(results.date)}. zrowui ${results.versions.zrowui}, Rune 2a85f95, NSH ${results.versions.nsh}, MyGo ${results.versions.mygo}. ${results.launches} starts of the counter, ${results.runs} runs of each moving scene.`;
  return [
    table('Medians of all four engines on the Mac. The best number of a row is marked.', [MAC.start, MAC.restMemory, MAC.restCpu, ...MAC.frameCpu, MAC.file]),
    legend(run),
    el('h2', '', 'The scenes'),
    pairs('next-steps', SCENES),
    el('h2', '', 'Start and rest'),
    el('div', 'measures', bars(MAC.start), bars(MAC.restMemory), bars(MAC.restCpu), bars(MAC.file)),
    el('h2', '', 'A frame that changes'),
    el('p', '', 'Processor time of the whole process for one frame. A display of 120 Hz leaves 8.33 ms for it.'),
    el('div', 'measures measures-three', ...MAC.frameCpu.map((m, i) => bars(m, { title: FRAMES[i][0], about: FRAMES[i][1] }))),
    el('h2', '', 'All the rest'),
    el('p', '', 'Instructions hardly depend on what else the Mac is doing, so they are the steadiest number here.'),
    table('Further medians of all four engines on the Mac.', [...MAC.frameWork, ...MAC.peak, ...MAC.rate, ...MAC.slowest]),
    legend(run, true),
    el('h2', '', 'How it was measured'),
    el('p', '', `${results.machine.cpu}, ${results.machine.os}, ${day(results.date)}. ${results.launches} starts of the counter, ${results.runs} runs of each moving scene, with ${results.frames} frames in each. ${results.load}`),
    list(HOW_MAC),
    el('h2', '', 'What is not equal'),
    list(UNEQUAL),
    el('h2', '', 'The engines'),
    engines(results.versions.zrowui, 'Views of the system, AppKit here'),
  ];
}

function linuxPart(): HTMLElement[] {
  const run = `Ryzen 7 5700X, GeForce RTX 3070 Ti with driver 595.104.02, Pop!_OS with Linux 7.2.15, ${day(linux.date)}. zrowui ${linux.versions.zrowui}, Rune 2a85f95, NSH ${linux.versions.nsh}, MyGo ${linux.versions.mygo}. ${linux.launches} later starts, 5 first starts, 5 runs of the rest, ${linux.runs} runs of each moving scene.`;
  return [
    table('Medians of all four engines on Linux. The best number of a row is marked.', [LINUX.start, LINUX.first, LINUX.restMemory, LINUX.restCpu, ...LINUX.frameCpu, LINUX.file]),
    legend(run),
    el('h2', '', 'Where another engine is ahead of zrowui'),
    list(
      ahead([
        ['Later start', [LINUX.start]],
        ['First start', [LINUX.first]],
        ['Memory at rest, in MB', [LINUX.restMemory]],
        ['Processor at rest, in ms a second', [LINUX.restCpu]],
        ['Processor time a frame, in ms', LINUX.frameCpu],
        ['Instructions a frame, in millions', LINUX.frameWork],
        ['Memory at the peak, in MB', LINUX.peak],
        ['One frame in a hundred takes longer than, in ms', LINUX.slowest],
        ['The longest frame, in ms', LINUX.longest],
      ]),
    ),
    el('h2', '', 'The scenes'),
    pairs('next-steps', SCENES),
    el('h2', '', 'Start and rest'),
    el('div', 'measures', ...[LINUX.start, LINUX.first, LINUX.restMemory, LINUX.restCpu, LINUX.file].map((m) => bars(m))),
    el('h2', '', 'A frame that changes'),
    el('p', '', 'Processor time of the whole process for one frame. A display of 120 Hz leaves 8.33 ms for it.'),
    el('div', 'measures measures-three', ...LINUX.frameCpu.map((m, i) => bars(m, { title: FRAMES[i][0], about: LINUX_FRAMES[i] ?? FRAMES[i][1] }))),
    el('h2', '', 'All the rest'),
    el('p', '', 'The instructions contain those of the system for the app. They vary least from run to run. The screen shows 120 frames a second, so every engine that reaches them is marked as best.'),
    table('Further medians of all four engines on Linux.', [...LINUX.frameWork, ...LINUX.peak, ...LINUX.rate, ...LINUX.slowest, ...LINUX.longest]),
    legend(run, true),
    el('h2', '', 'What limits the numbers'),
    list(LIMITS_LINUX),
    el('h2', '', 'How it was measured'),
    list(HOW_LINUX),
    el('h2', '', 'What is not equal'),
    list(UNEQUAL_LINUX),
    el('h2', '', 'The engines'),
    engines(linux.versions.zrowui, 'Views of the system, GTK 4 here'),
  ];
}

function phonePart(): HTMLElement[] {
  const { device, versions } = android;
  const run = `Xiaomi ${device.model}, ${device.chip}, Android ${device.android}, ${device.display.replace('x', ' by ')} pixels at 120 Hz, ${day(android.date)}. zrowui ${versions.zrowui}, Expo ${versions.expo}. 10 ordinary starts, 5 first starts, 5 runs of all others.`;
  const phone = (m: Metric) => bars(m, { sides: PHONE_SIDES });
  return [
    table('Medians of zrowui and Expo on a phone. The best number of a row is marked.', [...PHONE.start, ...PHONE.frames, ...PHONE.cpu, ...PHONE.memory], PHONE_SIDES),
    legend(run),
    el('h2', '', 'The pages'),
    pairs('next-steps', PHONE_SCENES),
    el('h2', '', 'Start'),
    el('p', '', 'A start has two times, and one alone says too little. The first is when you can recognise the page. The second is when it is complete and rests.'),
    el('div', 'measures', ...PHONE.start.map(phone)),
    el('h2', '', 'Work and memory'),
    el('p', '', 'Processor time is counted for each second of the run. A second has 1,000 ms on each core of the phone.'),
    el('div', 'measures', ...PHONE.cpu.map(phone), ...PHONE.memory.map(phone)),
    el('h2', '', 'What limits the numbers'),
    list(LIMITS_PHONE),
    el('h2', '', 'How it was measured'),
    list(HOW_PHONE),
  ];
}

function iosPart(): HTMLElement[] {
  const { device, versions } = ios;
  const run = `Apple ${device.model}, ${device.chip}, iOS ${device.ios}, ${device.display.replace('x', ' by ')} pixels (@3x) at 60/120 Hz, ${day(ios.date)}. zrowui ${versions.zrowui}, Expo ${versions.expo}. 10 ordinary starts, 5 cleared-cache starts, 5 runs of all others.`;
  const phone = (m: Metric) => bars(m, { sides: PHONE_SIDES });
  return [
    table('Medians of zrowui and Expo on an iPhone. The best number of a row is marked.', [...IOS.start, ...IOS.frames, ...IOS.cpu, ...IOS.memory], PHONE_SIDES),
    legend(run),
    el('h2', '', 'The pages'),
    pairs('next-steps', IOS_SCENES),
    el('h2', '', 'Start'),
    el('p', '', 'We show both the time from the launch command and the time after the first pixel changes, because iOS takes a fixed launch step before handing the screen to the app.'),
    el('div', 'measures', ...IOS.start.map(phone)),
    el('h2', '', 'Work and memory'),
    el('p', '', 'Processor time is counted for each second of the run. Memory is physical footprint from Instruments.'),
    el('div', 'measures', ...IOS.cpu.map(phone), ...IOS.memory.map(phone)),
    el('h2', '', 'What limits the numbers'),
    list(LIMITS_IOS),
    el('h2', '', 'How it was measured'),
    list(HOW_IOS),
  ];
}

const MACHINES: { id: string; name: string; more: string; part: () => HTMLElement[] }[] = [
  { id: 'mac', name: 'Mac', more: ', M1 Pro', part: macPart },
  { id: 'linux', name: 'Linux', more: ', RTX 3070 Ti', part: linuxPart },
  { id: 'ios', name: 'iPhone', more: ', next to Expo', part: iosPart },
  { id: 'android', name: 'Android', more: ', next to Expo', part: phonePart },
];

/** One machine at a time. Its name stands in the address, so a link can lead to it. */
function machines(): HTMLElement[] {
  const nav = el('nav', 'machines');
  nav.setAttribute('aria-label', 'Machine');
  const parts = MACHINES.map(({ id, name, more, part }) => {
    const box = el('section', 'machine', el('h2', 'only-read', name + more), ...part());
    box.id = id;
    return box;
  });
  const tabs = MACHINES.map(({ id, name, more }) => {
    const a = link(`#${id}`, name);
    a.append(el('span', '', more));
    return a;
  });
  const open = (id: string) =>
    MACHINES.forEach((m, i) => {
      parts[i].hidden = m.id !== id;
      if (m.id === id) tabs[i].setAttribute('aria-current', 'true');
      else tabs[i].removeAttribute('aria-current');
    });
  const asked = () => MACHINES.find((m) => `#${m.id}` === location.hash)?.id ?? MACHINES[0].id;
  tabs.forEach((a, i) =>
    a.addEventListener('click', (ev) => {
      if (ev.metaKey || ev.ctrlKey || ev.shiftKey) return;
      // The page stays where it is. A jump to the part would push the names of the machines out of sight.
      ev.preventDefault();
      if (MACHINES[i].id !== asked()) history.pushState(null, '', `#${MACHINES[i].id}`);
      open(MACHINES[i].id);
    }),
  );
  window.addEventListener('popstate', () => open(asked()));
  open(asked());
  nav.append(...tabs);
  return [nav, ...parts];
}

function boot(): void {
  const root = takeOver('compare-app');
  if (!root) return;
  const main = el(
    'main',
    'article compare',
    el('h1', '', 'zrowui next to Rune, NSH, MyGo and Expo'),
    el('p', 'lead', 'The same scenes in every engine. We made one of them, so we show every number, also the ones where another engine is better.'),
    el('p', '', 'There were four runs on four machines. Compare numbers only within one of them: the chips, the screens and the versions differ.'),
    ...machines(),
    el('h2', '', 'Which one to take'),
    pairs('next-steps', CHOOSE),
    sources(),
  );
  const bar = createBar();
  root.append(bar.root, main);
  bindFeelDelegation(document.body);
}

/** `version` is that of zrowui, `nsh` how NSH draws on this machine. The versions of the others are the same on both computers. */
function engines(version: string, nsh: string): HTMLElement {
  const head = el('tr', '', ...['Engine', 'Version', 'You write', 'It draws'].map((t) => el('th', '', t)));
  const rows = ENGINES.map((e) => el('tr', '', el('td', '', e.url ? link(e.url, e.name) : e.name), el('td', '', e.id === 'zrowui' ? version : e.version), el('td', '', e.language), el('td', '', e.id === 'nsh' ? nsh : e.draws)));
  return el('div', 'table-wrap', el('table', '', el('thead', '', head), el('tbody', '', ...rows)));
}

function sources(): HTMLElement {
  const p = el('p', 'note');
  p.append(
    'The apps of the other engines on the Mac and on Linux, and the runner, are in the ',
    link('https://github.com/egoist/mygo/tree/v1.0.0-beta.17/benchmarks', 'benchmarks folder of MyGo'),
    ...(REPO_IS_PUBLIC
      ? ['. Ours is ', link(`${REPO_URL}/tree/main/app/compare_bench`, 'app/compare_bench'), ', with the steps to repeat the run on a Mac. The two apps for the phone are not public yet. If a number looks wrong to you, ', link(`${REPO_URL}/issues`, 'tell us'), '.']
      : ['. Ours, with the steps to repeat the run, comes out with the repository of zrowui.']),
  );
  return p;
}

boot();
