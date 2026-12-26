import { CosmicEngine, type CosmicBackend, type CosmicVariant } from '../shaders/cosmic-engine';
import { feel } from '../audio/feel';
import { icons } from '../shared/icons';
import {
  bindFeelDelegation,
  createCodeBlock,
  createCopyButton,
  createSoundToggle,
} from '../shared/dom';
import { highlightCode } from '../shared/highlight';
import {
  BENCH_TABS,
  CLI_COMMANDS,
  CODEGEN_OUTPUTS,
  FEEL_PRIMARY_CUES,
  FEEL_STEP_CUES,
  LANE_CODE_SNIPPET,
  QUICKSTART_SNIPPETS,
  REPO_URL,
  SKILLS_LIST,
  TARGET_ROWS,
  type BenchTabId,
} from './data';
import { mountDemoStudio } from './demo-studio';
import { mountFilmShowcase } from './film-player';

const SHADER_VARIANTS: { id: CosmicVariant; label: string; key: string; cue: string }[] = [
  { id: 'orbital', label: 'Orbital', key: '1', cue: 'step-0' },
  { id: 'nebula', label: 'Nebula', key: '2', cue: 'step-1' },
  { id: 'telemetry', label: 'Telemetry', key: '3', cue: 'step-2' },
];

type DevtoolsTabId = 'cli' | 'audit' | 'codegen' | 'skills' | 'release';

function makeBand(id: string, title: string, lead: string, meta?: string): {
  section: HTMLElement;
  stage: HTMLElement;
} {
  const section = document.createElement('section');
  section.id = id;
  section.className = 'band';

  const rail = document.createElement('div');
  rail.className = 'band-rail';
  const h2 = document.createElement('h2');
  h2.className = 'band-title';
  h2.textContent = title;
  const p = document.createElement('p');
  p.className = 'band-lead';
  p.textContent = lead;
  rail.append(h2, p);
  if (meta) {
    const m = document.createElement('div');
    m.className = 'band-meta';
    m.textContent = meta;
    rail.appendChild(m);
  }

  const stage = document.createElement('div');
  stage.className = 'band-stage';
  section.append(rail, stage);
  return { section, stage };
}

function buildCornerChrome(
  engine: CosmicEngine,
  onSelectVariant: (v: CosmicVariant) => void,
): { brand: HTMLElement; bar: HTMLElement; syncVariant: (v: CosmicVariant) => void } {
  const brand = document.createElement('a');
  brand.href = '#top';
  brand.className = 'corner-brand';
  brand.innerHTML = '<span class="brand-dot" aria-hidden="true"></span><span>zrowui-blood</span>';

  const bar = document.createElement('header');
  bar.className = 'corner-bar';

  const navCluster = document.createElement('nav');
  navCluster.className = 'corner-cluster';
  navCluster.setAttribute('aria-label', 'Primary navigation');

  const docsLink = document.createElement('a');
  docsLink.href = './docs/';
  docsLink.className = 'corner-link';
  docsLink.textContent = 'Docs';

  const demoLink = document.createElement('a');
  demoLink.href = '#demo';
  demoLink.className = 'corner-link';
  demoLink.textContent = 'Demo';

  const ghLink = document.createElement('a');
  ghLink.href = REPO_URL;
  ghLink.className = 'corner-link';
  ghLink.target = '_blank';
  ghLink.rel = 'noopener noreferrer';
  ghLink.innerHTML = `<span>GitHub</span>${icons.external()}`;

  navCluster.append(docsLink, demoLink, ghLink);

  const shaderCluster = document.createElement('div');
  shaderCluster.className = 'corner-cluster';
  shaderCluster.setAttribute('role', 'group');
  shaderCluster.setAttribute('aria-label', 'Cosmic shader variant');

  const vBtns = new Map<CosmicVariant, HTMLButtonElement>();
  for (const sv of SHADER_VARIANTS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'corner-pill-btn';
    b.setAttribute('data-cue', 'none');
    b.setAttribute('aria-pressed', String(engine.getVariant() === sv.id));
    b.innerHTML = `<span>${sv.label}</span><span class="kbd-key">${sv.key}</span>`;
    b.addEventListener('click', (ev) => {
      feel.play(sv.cue, feel.panFromEvent(ev));
      onSelectVariant(sv.id);
    });
    vBtns.set(sv.id, b);
    shaderCluster.appendChild(b);
  }

  const audioCluster = document.createElement('div');
  audioCluster.className = 'corner-cluster';
  audioCluster.appendChild(createSoundToggle('corner-pill-btn'));

  bar.append(navCluster, shaderCluster, audioCluster);

  return {
    brand,
    bar,
    syncVariant(v: CosmicVariant) {
      for (const [id, b] of vBtns) {
        b.setAttribute('aria-pressed', String(id === v));
      }
    },
  };
}

function buildHero(
  backendRef: { set: (b: CosmicBackend) => void; setVariant: (v: CosmicVariant) => void },
): HTMLElement {
  const hero = document.createElement('section');
  hero.id = 'top';
  hero.className = 'hero';

  const body = document.createElement('div');
  body.className = 'hero-body';

  const h1 = document.createElement('h1');
  h1.className = 'hero-title';
  h1.textContent = 'zrowui-blood';

  const sub = document.createElement('p');
  sub.className = 'hero-sub';
  sub.textContent =
    'Pure Blood GPU UI engine. One codebase for macOS, Linux, Windows, iOS, Android, and WebAssembly.';

  const actions = document.createElement('div');
  actions.className = 'hero-actions';

  const ctaDemo = document.createElement('a');
  ctaDemo.href = '#demo';
  ctaDemo.className = 'btn-primary';
  ctaDemo.textContent = 'Launch WASM Demo';

  const ctaDocs = document.createElement('a');
  ctaDocs.href = './docs/';
  ctaDocs.className = 'btn-secondary';
  ctaDocs.textContent = 'Read Auto-Docs';

  const ctaGh = document.createElement('a');
  ctaGh.href = REPO_URL;
  ctaGh.className = 'btn-secondary';
  ctaGh.target = '_blank';
  ctaGh.rel = 'noopener noreferrer';
  ctaGh.innerHTML = `<span>View on GitHub</span>${icons.external()}`;

  actions.append(ctaDemo, ctaDocs, ctaGh);

  // Copyable quickstart switcher
  let qsMode: 'cli' | 'skill' = 'cli';
  const qs = document.createElement('div');
  qs.className = 'quickstart';

  const qsBar = document.createElement('div');
  qsBar.className = 'quickstart-bar';

  const qsGroup = document.createElement('div');
  qsGroup.className = 'seg-group';
  const btnCli = document.createElement('button');
  btnCli.type = 'button';
  btnCli.className = 'seg-btn';
  btnCli.setAttribute('data-cue', 'none');
  btnCli.textContent = 'Blood CLI';

  const btnSkill = document.createElement('button');
  btnSkill.type = 'button';
  btnSkill.className = 'seg-btn';
  btnSkill.setAttribute('data-cue', 'none');
  btnSkill.textContent = 'AI Agent Skill';

  const qsPre = document.createElement('pre');
  const qsCode = document.createElement('code');
  qsPre.appendChild(qsCode);

  const renderQs = () => {
    btnCli.setAttribute('aria-pressed', String(qsMode === 'cli'));
    btnSkill.setAttribute('aria-pressed', String(qsMode === 'skill'));
    highlightCode(qsCode, QUICKSTART_SNIPPETS[qsMode], 'sh');
  };

  btnCli.addEventListener('click', (ev) => {
    qsMode = 'cli';
    feel.play('pick', feel.panFromEvent(ev));
    renderQs();
  });
  btnSkill.addEventListener('click', (ev) => {
    qsMode = 'skill';
    feel.play('pick', feel.panFromEvent(ev));
    renderQs();
  });
  renderQs();

  qsGroup.append(btnCli, btnSkill);
  const copyBtn = createCopyButton(() => QUICKSTART_SNIPPETS[qsMode]);
  qsBar.append(qsGroup, copyBtn);

  const qsBody = document.createElement('div');
  qsBody.className = 'quickstart-cmd';
  qsBody.appendChild(qsPre);
  qs.append(qsBar, qsBody);

  body.append(h1, sub, actions, qs);

  // Subtle bottom bar
  const foot = document.createElement('div');
  foot.className = 'hero-foot';

  const scrollCue = document.createElement('a');
  scrollCue.href = '#demo';
  scrollCue.className = 'scroll-cue';
  scrollCue.innerHTML = `${icons.arrowDown()}<span>Scroll to live WASM</span>`;

  const readout = document.createElement('div');
  readout.className = 'telemetry-readout';

  const backendSpan = document.createElement('span');
  const pip = document.createElement('span');
  pip.className = 'status-pip';
  const bText = document.createElement('span');
  bText.textContent = 'Initializing GPU';
  backendSpan.append(pip, bText);

  const varSpan = document.createElement('span');
  varSpan.textContent = 'Scene: orbital';

  const tcSpan = document.createElement('span');
  tcSpan.textContent = 'Blood 0.0.23 · 51 pkgs · 10,771 fns';

  readout.append(backendSpan, varSpan, tcSpan);
  foot.append(scrollCue, readout);

  backendRef.set = (b: CosmicBackend) => {
    bText.textContent = b === 'Static' ? 'Static backdrop' : `Backdrop: ${b}`;
    pip.className = b === 'WebGPU' ? 'status-pip' : 'status-pip is-fallback';
  };
  backendRef.setVariant = (v: CosmicVariant) => {
    varSpan.textContent = `Scene: ${v}`;
  };

  hero.append(body, foot);
  return hero;
}

function buildTargetsBand(): HTMLElement {
  const { section, stage } = makeBand(
    'targets',
    'Six native targets',
    'One pure-Blood UI tree compiles across desktop, mobile, and browser hosts without shipping JavaScript in native binaries.',
    '51 pkg/* members\n11 app/* targets\n10,771 public fns\nABI_HASH 0x9dd9a725',
  );

  const wrap = document.createElement('div');
  wrap.className = 'table-wrap';
  const table = document.createElement('table');
  table.className = 'data-table';
  table.innerHTML = `<thead><tr><th>Target</th><th>Window & GPU</th><th>Workspace packages</th><th>Status</th><th>Verified scope</th></tr></thead>`;
  const tbody = document.createElement('tbody');
  for (const r of TARGET_ROWS) {
    const tr = document.createElement('tr');
    const td1 = document.createElement('td');
    td1.innerHTML = `<strong>${r.platform}</strong>`;
    const td2 = document.createElement('td');
    td2.textContent = r.windowAndGpu;
    const td3 = document.createElement('td');
    td3.className = 'pkg-name';
    td3.textContent = r.packages;
    const td4 = document.createElement('td');
    const tag = document.createElement('span');
    tag.className = `status-tag ${r.tone === 'ok' ? 'is-ok' : 'is-ice'}`;
    tag.textContent = r.status;
    td4.appendChild(tag);
    const td5 = document.createElement('td');
    td5.className = 'note-cell';
    td5.textContent = r.notes;
    tr.append(td1, td2, td3, td4, td5);
    tbody.appendChild(tr);
  }
  table.appendChild(tbody);
  wrap.appendChild(table);
  stage.appendChild(wrap);
  return section;
}

function buildBenchBand(): HTMLElement {
  const { section, stage } = makeBand(
    'bench',
    'Measured speed',
    'Head-to-head parity suites against Zig 0.17.1 ReleaseSafe on identical fixtures, trees, ANSI corpora, and Metal frames.',
    'Apple M1 Pro (10 cores)\nBlood 0.0.19 --opt 3 --lto thin\nZig 0.17.1 ReleaseSafe',
  );

  let activeId: BenchTabId = 'layout';

  const tabStrip = document.createElement('div');
  tabStrip.className = 'tab-strip';
  tabStrip.setAttribute('role', 'tablist');
  tabStrip.setAttribute('aria-label', 'Benchmark suites');

  const panel = document.createElement('div');
  panel.setAttribute('role', 'tabpanel');

  const tabBtns = new Map<BenchTabId, HTMLButtonElement>();
  const renderPanel = () => {
    const def = BENCH_TABS.find((t) => t.id === activeId) ?? BENCH_TABS[0];
    for (const [id, b] of tabBtns) {
      b.setAttribute('aria-selected', String(id === activeId));
    }
    panel.textContent = '';

    const wrap = document.createElement('div');
    wrap.className = 'table-wrap';
    const table = document.createElement('table');
    table.className = 'data-table';
    const thead = document.createElement('thead');
    const htr = document.createElement('tr');
    for (const h of def.headers) {
      const th = document.createElement('th');
      if (h.num) th.className = 'num';
      th.textContent = h.text;
      htr.appendChild(th);
    }
    thead.appendChild(htr);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    for (const row of def.rows) {
      const tr = document.createElement('tr');
      row.cells.forEach((val, idx) => {
        const td = document.createElement('td');
        if (def.headers[idx]?.num) td.className = 'num';
        if (row.winCol === idx) td.classList.add('win');
        td.textContent = val;
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    wrap.appendChild(table);

    const foot = document.createElement('p');
    foot.className = 'bench-footnote';
    foot.style.marginTop = '12px';
    foot.textContent = `${def.note} Source: docs/BENCHMARKS_ZIG_VS_BLOOD.md.`;
    panel.append(wrap, foot);
  };

  for (const def of BENCH_TABS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tab-btn';
    b.setAttribute('role', 'tab');
    b.setAttribute('data-cue', 'none');
    b.textContent = def.label;
    b.addEventListener('click', (ev) => {
      activeId = def.id;
      feel.play('pick', feel.panFromEvent(ev));
      renderPanel();
    });
    tabBtns.set(def.id, b);
    tabStrip.appendChild(b);
  }
  renderPanel();
  stage.append(tabStrip, panel);
  return section;
}

function buildFeelAndLaneBand(): HTMLElement {
  const { section, stage } = makeBand(
    'feel',
    'Sound, motion & lanes',
    'Procedural WebAudio synthesis ported directly from pkg/feel and zrow3, paired with compile-time I/O-safe worker lanes.',
    '26 synth sounds\n38 named cues\nCalm / Quick pacing',
  );

  const split = document.createElement('div');
  split.className = 'feel-split';

  const board = document.createElement('div');
  board.className = 'soundboard';

  const head = document.createElement('div');
  head.className = 'soundboard-head';
  const lbl = document.createElement('span');
  lbl.className = 'soundboard-label';
  lbl.textContent = 'Interactive cue soundboard';
  head.append(lbl, createSoundToggle('copy-btn'));

  const grid = document.createElement('div');
  grid.className = 'cue-grid';

  const status = document.createElement('p');
  status.className = 'soundboard-status';
  status.textContent = 'Click any cue to audition it live via WebAudio (stereo-panned by cursor X).';

  const playAndFlash = (btn: HTMLButtonElement, cue: string, ev: MouseEvent) => {
    const pan = feel.panFromEvent(ev);
    const played = feel.play(cue, pan, true);
    status.textContent = played
      ? `Played "${cue}" · pan ${pan >= 0 ? '+' : ''}${pan.toFixed(2)} · mode ${feel.getMode()}`
      : `Audio unavailable in this browser context.`;
    btn.classList.add('is-playing');
    window.setTimeout(() => btn.classList.remove('is-playing'), 220);
  };

  for (const item of FEEL_PRIMARY_CUES) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'cue-btn';
    b.setAttribute('data-cue', 'none');
    b.textContent = item.label;
    b.addEventListener('click', (ev) => playAndFlash(b, item.cue, ev));
    grid.appendChild(b);
  }

  const stepRow = document.createElement('div');
  stepRow.className = 'cue-note-row';
  for (const sc of FEEL_STEP_CUES) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'cue-btn is-step';
    b.setAttribute('data-cue', 'none');
    b.textContent = sc;
    b.addEventListener('click', (ev) => playAndFlash(b, sc, ev));
    stepRow.appendChild(b);
  }

  board.append(head, grid, stepRow, status);

  const laneCode = createCodeBlock('app/jobs_demo — pkg/lane', LANE_CODE_SNIPPET, 'blood');

  split.append(board, laneCode);
  stage.appendChild(split);
  return section;
}

function buildDevtoolsBand(): HTMLElement {
  const { section, stage } = makeBand(
    'devtools',
    'AI-first devtools',
    'Standalone native Blood CLI with zero OS windows, zero Screen Recording prompts, and zero JS runtime.',
    '18 CLI subcommands\n21 agent skills\n8 SSOT codegen files',
  );

  let activeTab: DevtoolsTabId = 'cli';
  const tabs: { id: DevtoolsTabId; label: string }[] = [
    { id: 'cli', label: 'Headless CLI (18)' },
    { id: 'audit', label: 'Audit & Replay' },
    { id: 'codegen', label: 'Blood SSOT Codegen' },
    { id: 'skills', label: '21 Agent Skills' },
    { id: 'release', label: 'Signed Delta Releases' },
  ];

  const strip = document.createElement('div');
  strip.className = 'tab-strip';
  strip.setAttribute('role', 'tablist');
  strip.setAttribute('aria-label', 'Developer tools');

  const panel = document.createElement('div');
  panel.setAttribute('role', 'tabpanel');

  const btns = new Map<DevtoolsTabId, HTMLButtonElement>();
  const render = () => {
    for (const [id, b] of btns) {
      b.setAttribute('aria-selected', String(id === activeTab));
    }
    panel.textContent = '';

    if (activeTab === 'cli') {
      const list = document.createElement('div');
      list.className = 'cli-list';
      for (const c of CLI_COMMANDS) {
        const row = document.createElement('div');
        row.className = 'cli-row';
        const cmd = document.createElement('span');
        cmd.className = 'cli-cmd';
        cmd.textContent = c.cmd;
        const desc = document.createElement('span');
        desc.className = 'cli-desc';
        desc.textContent = c.desc;
        row.append(cmd, desc, createCopyButton(c.example, 'Copy'));
        list.appendChild(row);
      }
      panel.appendChild(list);
    } else if (activeTab === 'audit') {
      const p = document.createElement('p');
      p.className = 'devtools-summary';
      p.textContent =
        'Capture deterministic screenshots, WCAG 2.1 contrast and focus-trap audits, magenta pixel diff heatmaps, and SHA-256 bit-identical .zrepro time-travel replays without opening an OS window.';
      panel.append(
        p,
        createCodeBlock(
          'Headless verification workflow',
          `zrowui-cli shot --scene counter --out frame.png --json dom.json --gpu auto
zrowui-cli audit --scene audit_bad_demo --json audit.json
zrowui-cli diff --a base.png --b curr.png --heatmap diff.png --tolerance 0
zrowui-cli replay --repro bug.zrepro --frame 8 --out frame8.png --gpu auto`,
          'sh',
        ),
      );
    } else if (activeTab === 'codegen') {
      const p = document.createElement('p');
      p.className = 'devtools-summary';
      p.textContent =
        'Blood defines the ABI and GPU structs once. codegen emits all 8 TypeScript, C11, GLSL, Metal, and WGSL bindings directly from pkg/abi and pkg/vulkan_gen.';
      const wrap = document.createElement('div');
      wrap.className = 'table-wrap';
      wrap.style.marginTop = '14px';
      const table = document.createElement('table');
      table.className = 'data-table';
      table.innerHTML = '<thead><tr><th>Generated file</th><th>Contents</th></tr></thead>';
      const tbody = document.createElement('tbody');
      for (const item of CODEGEN_OUTPUTS) {
        const tr = document.createElement('tr');
        const td1 = document.createElement('td');
        td1.className = 'pkg-name';
        td1.textContent = item.file;
        const td2 = document.createElement('td');
        td2.className = 'note-cell';
        td2.textContent = item.contents;
        tr.append(td1, td2);
        tbody.appendChild(tr);
      }
      table.appendChild(tbody);
      wrap.appendChild(table);
      panel.append(
        p,
        createCodeBlock('Single source of truth & plugin SDK', `zrowui-cli codegen --out-dir ./generated\nzrowui-cli ext-init --name zrow-editor --out-dir ./zrow-editor\nzrowui-cli ext-codegen --manifest ./zrow-editor --out-dir ./zrow-editor/gen --target all`, 'sh'),
        wrap,
      );
    } else if (activeTab === 'skills') {
      const p = document.createElement('p');
      p.className = 'devtools-summary';
      p.textContent =
        'Install all 21 packaged guides into .agents/skills (linked into .claude/skills) alongside a verified llms.txt index.';
      const grid = document.createElement('div');
      grid.className = 'skill-list';
      grid.style.marginTop = '14px';
      for (const sk of SKILLS_LIST) {
        const a = document.createElement('a');
        a.href = `./docs/#guide/${sk}`;
        a.className = 'skill-item';
        a.innerHTML = `<span>${sk}</span>${icons.arrowRight()}`;
        grid.appendChild(a);
      }
      panel.append(p, createCodeBlock('Install skills & llms.txt', `zrowui-cli install-skills --dir . --llms\nzrowui-cli llms --full --out llms-full.txt`, 'sh'), grid);
    } else {
      const p = document.createElement('p');
      p.className = 'devtools-summary';
      p.textContent =
        'Package signed macOS DMG/app bundles, Windows/iOS/Android releases, and pure-Blood RFC 8878 Zstd --patch-from binary deltas (10 MiB binary -> 1,290 B delta, 8,128× ratio measured on Wave 7).';
      panel.append(
        p,
        createCodeBlock(
          'Signed local install & canary delta release',
          `zrowui-cli assets --config zrowui.json --platform all --out ./assets
zrowui-cli install-local --config zrowui.json --ad-hoc --open
zrowui-cli dmg --config zrowui.json --app ./dist/App.app --out ./dist/App.dmg
zrowui-cli release --config zrowui.json --channel canary --out ./releases`,
          'sh',
        ),
      );
    }
  };

  for (const t of tabs) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tab-btn';
    b.setAttribute('role', 'tab');
    b.setAttribute('data-cue', 'none');
    b.textContent = t.label;
    b.addEventListener('click', (ev) => {
      activeTab = t.id;
      feel.play('pick', feel.panFromEvent(ev));
      render();
    });
    btns.set(t.id, b);
    strip.appendChild(b);
  }
  render();
  stage.append(strip, panel);
  return section;
}

function buildFooter(): HTMLElement {
  const f = document.createElement('footer');
  f.className = 'site-footer';
  f.innerHTML = `
    <span>zrowui-blood — Pure Blood GPU UI Engine · Self-hosted Schibsted Grotesk &amp; Martian Mono</span>
    <nav class="footer-links" aria-label="Footer links">
      <a href="./docs/">Docs</a>
      <a href="${REPO_URL}" target="_blank" rel="noopener noreferrer">GitHub</a>
      <a href="https://blood-lang.org" target="_blank" rel="noopener noreferrer">blood-lang.org</a>
      <a href="#demo">Live WASM</a>
    </nav>
  `;
  return f;
}

function boot(): void {
  const app = document.getElementById('app');
  const cosmicCanvas = document.getElementById('cosmic-canvas') as HTMLCanvasElement | null;
  if (!app || !cosmicCanvas) return;

  const heroBackendRef = {
    set: (_b: CosmicBackend) => {},
    setVariant: (_v: CosmicVariant) => {},
  };

  let syncCornerVariant: (v: CosmicVariant) => void = () => {};
  const engine = new CosmicEngine(cosmicCanvas, {
    onBackend: (b) => heroBackendRef.set(b),
    onVariant: (v) => {
      syncCornerVariant(v);
      heroBackendRef.setVariant(v);
    },
  });

  const selectVariant = (v: CosmicVariant) => {
    engine.setVariant(v);
  };

  const corner = buildCornerChrome(engine, selectVariant);
  syncCornerVariant = corner.syncVariant;

  const hero = buildHero(heroBackendRef);
  heroBackendRef.setVariant(engine.getVariant());

  const bands = document.createElement('main');
  bands.className = 'bands';

  const demoBand = makeBand(
    'demo',
    'Live WebAssembly',
    'Real zrowui-blood frames drawn from the canonical 64-byte Instance and 36-byte Batch ABI via WebGL2 or Canvas2D fallback.',
    'ABI v1 · WebGL2 / Canvas2D\nR8 glyph mask atlas\nRGBA8 color atlas',
  );
  mountDemoStudio(demoBand.stage);

  const filmBand = makeBand(
    'film',
    'Programmatic film',
    'Deterministic UI demos and release clips rendered frame-by-frame in pure Blood via pkg/film and Tune audio.',
    'Zero screen recording\nSame input, same frames\nMP4 / WebM / GIF / WAV',
  );
  mountFilmShowcase(filmBand.stage);

  bands.append(
    demoBand.section,
    filmBand.section,
    buildTargetsBand(),
    buildBenchBand(),
    buildFeelAndLaneBand(),
    buildDevtoolsBand(),
  );

  app.append(corner.brand, corner.bar, hero, bands, buildFooter());

  bindFeelDelegation(document.body);

  // Keyboard shortcuts 1 / 2 / 3 to switch cosmic shaders (when not focused in canvas/input)
  window.addEventListener('keydown', (e) => {
    const target = e.target as HTMLElement | null;
    if (
      !target ||
      target.tagName === 'INPUT' ||
      target.tagName === 'TEXTAREA' ||
      target.tagName === 'CANVAS' ||
      target.isContentEditable ||
      e.metaKey ||
      e.ctrlKey ||
      e.altKey
    ) {
      return;
    }
    const found = SHADER_VARIANTS.find((v) => v.key === e.key);
    if (found) {
      feel.play(found.cue, 0);
      selectVariant(found.id);
    }
  });

  void engine.start();
}

boot();
