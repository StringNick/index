import { Landscape } from '../shaders/landscape';
import { feel } from '../audio/feel';
import { brandMark } from '../shared/brand';
import { bindFeelDelegation, createCodeBlock, createCopyButton, createSoundToggle } from '../shared/dom';
import { takeOver } from '../shared/take-over';
import { mountClip, type Clip } from './clip';
import { AGENT_PROMPT, INSTALL, NEW_APP, NOT_PUBLIC, REPO_IS_PUBLIC, REPO_URL, SKILLS_LIST, TARGET_ROWS } from './data';
import { mountDemoStudio, mountWindow, SHADER_LAB, STUDIO } from './demo-studio';
import { el, link, section } from './dom';
import { mountFilm } from './film-player';
import HELLO from './hello.blood?raw';
import { buildKits, KITS } from './kits';
import { buildSpeed } from './speed';
import { mountWall } from './wall';

function buildNav(): HTMLElement {
  const nav = el(
    'nav',
    'top-links',
    link('#kits', 'UI kits'),
    link('#demo', 'Demos'),
    link('#shaders', 'Shaders'),
    link('#agents', 'For AI'),
    link('#speed', 'Speed'),
    link('#start', 'Install'),
    link('./docs/', 'Docs'),
    link(REPO_URL, 'GitHub'),
  );
  nav.setAttribute('aria-label', 'Main');
  const home = el('a', 'top-name', brandMark(), 'zrowui');
  home.setAttribute('href', '#top');
  return el('header', 'top', home, nav, createSoundToggle('top-sound'));
}

/** `given` is the first screen as the build has written it. */
function buildHero(given: HTMLElement | null): HTMLElement {
  const tryIt = link('#demo', 'Try it here', 'btn-primary');
  const words = el(
    'div',
    'hero-words',
    el('h1', '', 'The UI engine for apps that feel instant'),
    el(
      'p',
      'hero-lead',
      'Build any interface in one language and draw it on the GPU. A whole native app is 6.0 MiB, and it draws nothing while nothing changes.',
    ),
    el('div', 'hero-actions', tryIt, REPO_IS_PUBLIC ? command(INSTALL) : link('#start', 'Install it', 'hero-docs')),
  );
  const hero = given ?? el('div', 'hero', words);
  // The words that the build has written cannot copy anything yet.
  given?.querySelector('.command')?.replaceWith(command(INSTALL));
  // The evening goes by while the page is scrolled, as it does from step to step in the first run of zrow3.
  const scene = new Landscape(hero);
  const evening = () => {
    scene.phase = 2 + Math.min(1, Math.max(0, window.scrollY / hero.offsetHeight) * 1.25);
    scene.refresh();
  };
  window.addEventListener('scroll', evening, { passive: true });
  evening();
  return hero;
}

/** A live window as wide as the page. */
function wide(slide: Parameters<typeof mountWindow>[0]): HTMLElement {
  const win = mountWindow(slide);
  const stage = el('div', 'lab', win.root);
  new IntersectionObserver(([e]) => win.setFront(e.isIntersecting), { threshold: 0.2 }).observe(stage);
  return stage;
}

function buildStudio(): HTMLElement {
  return section(
    'studio',
    'Make it look like yours',
    el('p', 'part-lead', 'Corners, room, colour and motion are values of a style, not a theme to fight. Pick a look, move the sliders, turn the pages. The Blood code goes along.'),
    wide(STUDIO),
  );
}

function buildMotion(): HTMLElement {
  return section(
    'motion',
    'Everything can move',
    el('p', 'part-lead', 'Springs, loops, panels that open, things that travel to another place. A motion that is turned round halfway keeps its speed. Press a tile.'),
    mountWall(),
    el('p', 'fine', 'All seven tiles are one zrowui view, drawn live. The line under each name is the call that makes it move.'),
  );
}

/** Core properties of application shaders, rendered below the live shader lab. */
const SHADER_FACTS: [string, string, string][] = [
  ['One source file', 'Write one effect(vec2 p) body in GLSL for every desktop, mobile and browser target.', 'shaders/<name>.glsl'],
  ['Typed parameters', 'Declare @param entries to generate a typed Blood struct and .to_words() instead of manual bit-packing.', '<Name>Params.to_words()'],
  ['Skip the backdrop', 'LiveEffect.of_shader detects zr_backdrop reads statically and skips the backdrop pass when the shader does not sample behind it.', 'LiveEffect.of_shader(...)'],
  ['Per-target output', 'Emits SPIR-V for Linux and Android (with optional spirv-opt), .metallib for macOS and iOS on a Mac with xcrun metal, HLSL for Windows (cached on disk as .dxbc plus ID3D12PipelineLibrary PSOs), and keeps the GLSL body for the browser. Apple apps build on a Mac, so re-running zrowui shaders there prebuilds .metallib. Without a prebuilt library, Metal compiles MSL at runtime and caches the pipeline in MTLBinaryArchive (skipped on iOS Simulator). The command below checks freshness in CI.', 'zrowui shaders app/my_app --check'],
];

function buildShaders(): HTMLElement {
  const facts = el('dl', 'tools shader-facts');
  for (const [what, why, call] of SHADER_FACTS) {
    facts.append(el('div', '', el('dt', '', what), el('dd', '', why), el('dd', 'tools-call', el('code', '', call))));
  }
  return section(
    'shaders',
    'One shader, six targets',
    el(
      'p',
      'part-lead',
      'Write one GLSL effect inside your view and drive it with a generated typed Blood struct. The engine gives it a size, a clock, the pointer, and what lies under it. Move a slider or edit the code to try it live.',
    ),
    el('div', 'shader-actions', command('zrowui shaders app/my_app'), link('./docs/guide/zrowui-shaders/', 'Read the shaders guide')),
    wide(SHADER_LAB),
    el(
      'p',
      'fine',
      'A Blood app draws all five shaders live in this page. Even with prebuilt bytecode, the GPU driver still compiles it to machine code on first draw and caches the result on disk.',
    ),
    facts,
  );
}

/** What an agent asks, and the command or call that answers. All of them run without a window. */
const AGENT_TOOLS: [string, string, string][] = [
  ['See it', 'zrowui shot', 'A picture of the interface, with its tree as JSON beside it.'],
  ['Watch it move', 'zrowui record', 'A sheet of frames on a fixed clock.'],
  ['Use it', 'sess.click_test_id("save")', 'Presses, keys, drags and text, inside the test.'],
  ['Judge it', 'zrowui audit', 'Contrast, missing labels, cut text, targets that overlap.'],
  ['Repeat a bug', 'zrowui replay', 'A recorded session gives the same bytes on every run.'],
  ['Learn it', 'llms.txt', `${SKILLS_LIST.length} skills for a model that has never seen the framework.`],
];

function command(cmd: string): HTMLElement {
  return el('div', 'command', el('code', '', cmd), createCopyButton(cmd));
}

function buildAgents(): HTMLElement {
  const list = el('dl', 'tools');
  for (const [what, call, why] of AGENT_TOOLS) list.append(el('div', '', el('dt', '', what), el('dd', '', why), el('dd', 'tools-call', el('code', '', call))));
  return section(
    'agents',
    'Your agent checks its own work',
    el(
      'p',
      'part-lead',
      'A coding agent is only as good as what it can check. Here it sees what it drew, presses it and reads what is wrong, with no window open and no screen recorded.',
    ),
    el('div', 'agent-start', command('zrowui install-skills'), link('./llms.txt', 'Read llms.txt')),
    mountClip({
      name: 'agent',
      width: 1240,
      height: 700,
      tall: [720, 972],
      says: 'An agent adds a sound page to a player. The test finds a pale button and a switch without a name, the agent fixes both, and the next run gives no errors and a strip of frames.',
    }),
    el('p', 'fine', 'A staged story. The two findings are what the audit says about such a page.'),
    list,
  );
}

/** Names of a few cues, as a hand would meet them. The same ones play in a native app. */
const CUES: [string, string][] = [
  ['press', 'Press'],
  ['switch-on', 'Switch on'],
  ['switch-off', 'Switch off'],
  ['unfold', 'Unfold'],
  ['drop', 'Put down'],
  ['send', 'Send'],
  ['copied', 'Copied'],
  ['finished', 'Finished'],
  ['failure', 'Failed'],
];

/** What the framework refuses by itself. */
const CAREFUL: [string, string][] = [
  ['Passwords', 'A password field shows its text to no screen reader and to no other app.'],
  ['Updates', 'A build with a false signature is refused, and so is one older than yours.'],
  ['Web pages inside', 'A page opens only at the addresses you allowed, whatever tricks its link has.'],
];

function job(cls: string, title: string, text: string, media: HTMLElement): HTMLElement {
  return el('article', `card ${cls}`, el('h3', '', title), el('p', '', text), media);
}

function buildJobs(): HTMLElement {
  const clip = (c: Clip) => mountClip(c);
  const pads = el('div', 'pads');
  for (const [cue, label] of CUES) {
    const b = el('button', 'try-btn', label);
    b.type = 'button';
    b.setAttribute('data-cue', 'none');
    b.addEventListener('click', (ev) => feel.play(cue, feel.panFromEvent(ev)));
    pads.append(b);
  }
  return section(
    'jobs',
    'And the rest of the job',
    el(
      'div',
      'cards cards-jobs',
      el(
        'article',
        'card card-update',
        el('h3', '', 'An update is a difference'),
        el('p', '', 'Package, sign and ship desktop or mobile releases with an external tool such as ', link('https://ship.zrow.dev', 'Zroship'), '. Two distances changed here, and 24 KB travel instead of 3.8 MB. The app takes it only when the signature is real and the build is newer. ', link('./docs/guide/zrowui-release/', 'Shipping guide'), '.'),
        clip({ name: 'update', width: 1120, height: 560, says: 'A counter app is drawn as 155 squares. One of them changed. It flies into the window, which opens again as version 1.5.1.' }),
      ),
      job(
        'card-measure',
        'Know what a frame costs',
        'Give the bench a component and data of several sizes. It splits the frame into its parts.',
        clip({ name: 'measure', width: 720, height: 560, says: 'A bench of a list of 10,000 rows. The 95th percentile of a whole frame is 0.86 of 8.33 milliseconds.' }),
      ),
      job(
        'card-phone',
        'The same view in a pocket',
        'The player from the studio above, in a window 390 points wide. Layout asks for the room there is.',
        clip({ name: 'phone', width: 720, height: 760, says: 'A music player on a phone. A finger changes the track and pauses it.' }),
      ),
      job(
        'card-fuzz',
        'Nine presses, two of them guilty',
        'The fuzzer finds the buttons by itself and presses them in any order. When something breaks, it drops every step that was not needed.',
        clip({ name: 'fuzz', width: 1140, height: 560, tall: [720, 820], says: 'A fuzzer presses buttons of a basket nine times until one loses its label. Seven of the steps fall away: coupon, then remove, is enough.' }),
      ),
      el(
        'article',
        'card card-feel',
        el('div', '', el('h3', '', 'It can be heard'), el('p', '', 'Buttons, switches and panels come with quiet sounds, made from notes in Blood. On a trackpad they can be felt. Every cue can be changed or turned off.')),
        pads,
      ),
    ),
    el('dl', 'tools careful', ...CAREFUL.map(([what, why]) => el('div', '', el('dt', '', what), el('dd', '', why)))),
    el('p', 'fine', 'The clips are made with zrowui too. The sizes, the bench and the fuzzer output are of real runs on an Apple M1 Pro, shortened to fit.'),
  );
}

function buildCode(): HTMLElement {
  const lines = HELLO.trim().split('\n').length;
  return section(
    'code',
    `${lines} lines, and that is the whole app`,
    el(
      'p',
      'part-lead',
      'One function for the state, one for the view. No markup, no style sheet, no build script. A message the app does not handle is an error of the compiler.',
    ),
    mountClip({
      name: 'code',
      width: 1320,
      height: 820,
      tall: [720, 1040],
      says: 'The file of a counter app beside its window. The size and the colour of the number change in the code, then in the window, and the count stays at three.',
    }),
    el('p', 'fine', 'Hot reload swaps the view in under 100 ms and keeps the state. It needs the view built as a library and a state that can be written as JSON.'),
    el('details', 'more', el('summary', '', 'Read the file'), createCodeBlock('main.blood', HELLO.trim(), 'blood')),
  );
}

function buildFilm(): HTMLElement {
  const film = el('div', 'film');
  mountFilm(film);
  return section(
    'film',
    'This film is an interface as well',
    el('p', 'part-lead', 'Blood code placed every title and cut, moved the pointer and wrote the tune. Change a line and render your release video again.'),
    film,
  );
}

function buildPlatforms(): HTMLElement {
  const list = el('dl', 'platforms');
  for (const t of TARGET_ROWS) {
    list.append(el('div', '', el('dt', '', t.platform === 'WASM32' ? 'Web' : t.platform), el('dd', '', t.windowAndGpu), el('dd', 'fine', t.platform === 'WASM32' ? 'Running in this page' : t.status)));
  }
  return section('platforms', 'Six platforms, one tree', list);
}

/** Text to copy, whole, in a box of its own. */
function paste(text: string): HTMLElement {
  const pre = el('pre', '', el('code', '', text));
  pre.tabIndex = 0;
  return el('div', 'install', pre, createCopyButton(text));
}

function buildStart(): HTMLElement {
  const way = (title: string, about: string, ...kids: HTMLElement[]) => el('div', 'way', el('h3', '', title), el('p', '', about), ...kids);
  return section(
    'start',
    'Start with one paste',
    el('p', 'part-lead', 'One command brings the tool. The tool makes a small app that runs, with a test and the skills for your agent.'),
    el(
      'div',
      'ways',
      way('With your agent', 'Paste this into Claude Code, Codex, Cursor or another one, and say what you want at the end.', paste(AGENT_PROMPT)),
      way(
        'By hand',
        'It puts zrowui into ~/.zrowui/bin and into your PATH, and brings Blood if you have none.',
        paste(INSTALL),
        el('p', '', 'Then make an app and open its window. The first build takes a few minutes.'),
        paste(NEW_APP),
        el('p', '', 'You already have a project? This gives your agent the skills.'),
        paste('zrowui install-skills --dir . --llms'),
      ),
    ),
    el('p', 'fine', 'For Apple silicon and Linux x86_64 or arm64. ', link('/docs/quickstart/', 'Linux dependencies and source build'), REPO_IS_PUBLIC ? '' : ` ${NOT_PUBLIC}`),
    el(
      'p',
      'start-links',
      link('./docs/quickstart/', 'Quickstart'),
      link('./docs/', 'API reference'),
      link('./compare/', 'Comparison'),
      link('./docs/guide/zrowui-release/', 'Shipping guide'),
      link('https://ship.zrow.dev', 'Zroship'),
      link('./changelog/', 'Changelog'),
      link('./llms.txt', 'llms.txt for coding agents'),
      link(REPO_URL, 'Source on GitHub'),
    ),
  );
}

function boot(): void {
  const app = takeOver('app', '.hero');
  if (!app) return;

  const demo = el('section', 'demo');
  demo.id = 'demo';
  demo.setAttribute('aria-label', 'Live demos');
  const given = app.querySelector<HTMLElement>('.hero');
  const hero = buildHero(given);
  const main = given?.parentElement ?? el('main', '', hero);
  main.append(demo);
  app.prepend(buildNav());
  if (!given) app.append(main);
  const studio = mountDemoStudio(demo);
  main.append(
    buildKits(),
    buildStudio(),
    buildMotion(),
    buildAgents(),
    buildShaders(),
    buildCode(),
    buildJobs(),
    buildSpeed(studio),
    buildFilm(),
    buildPlatforms(),
    buildStart(),
  );
  app.append(el(
      'footer',
      'foot',
      el('p', '', 'zrowui is written in Blood 0.0.29.'),
      el('p', '', 'Material 3: ', link('./material/', 'gallery'), ', ', link(KITS.material.repository, 'source'), '. Fluid Functionalism: ', link('./fluid/', 'gallery'), ', ', link(KITS.fluid.repository, 'source'), '. Releases: ', link('./docs/guide/zrowui-release/', 'guide'), ', ', link('https://ship.zrow.dev', 'ship.zrow.dev'), '.'),
    ));

  bindFeelDelegation(document.body);
}

boot();
