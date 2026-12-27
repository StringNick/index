import { feel } from '../audio/feel';
import { bindFeelDelegation, createCodeBlock, createSoundToggle } from '../shared/dom';
import { icons } from '../shared/icons';
import { renderMarkdown } from '../shared/markdown';
import {
  CLI_COMMANDS,
  FEEL_PRIMARY_CUES,
  FEEL_STEP_CUES,
  LLM_ENDPOINTS,
  QUICKSTART_SNIPPETS,
  REMOTE_DEP_MANIFEST,
  REMOTE_DEP_NOTES,
  REMOTE_PKG_CLI,
  REPO_URL,
  SKILL_GROUPS,
  SKILLS_LIST,
  TARGET_ROWS,
} from '../landing/data';
import { loadDocs } from './loader';
import { buildSearchIndex, runSearch, type SearchHit } from './search';
import type { DocCliCommand, DocCue, DocFunc, DocPackage, DocsBundle, DocTarget, DocType } from './types';

function sourceUrl(bundle: DocsBundle, file?: string, line?: number): string | null {
  if (!file) return null;
  const clean = file.replace(/^\/+/, '');
  const base = bundle.repoUrl.replace(/\/$/, '');
  const ref = bundle.commit || 'main';
  return line && line > 0 ? `${base}/blob/${ref}/${clean}#L${line}` : `${base}/blob/${ref}/${clean}`;
}

function makeSourceLink(bundle: DocsBundle, file?: string, line?: number): HTMLElement | null {
  const url = sourceUrl(bundle, file, line);
  if (!url || !file) return null;
  const a = document.createElement('a');
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  a.className = 'symbol-src';
  a.textContent = line && line > 0 ? `${file}:${line}` : file;
  return a;
}

function renderFuncCard(bundle: DocsBundle, fn: DocFunc): HTMLElement {
  const card = document.createElement('div');
  card.className = 'symbol-card';

  const head = document.createElement('div');
  head.className = 'symbol-head';
  const sig = document.createElement('code');
  sig.className = 'symbol-sig';
  sig.textContent = fn.signature || fn.name;
  head.appendChild(sig);
  const src = makeSourceLink(bundle, fn.file, fn.line);
  if (src) head.appendChild(src);
  card.appendChild(head);

  const hasBody =
    Boolean(fn.doc) ||
    Boolean(fn.needs && fn.needs.length) ||
    Boolean(fn.fails && fn.fails.length) ||
    Boolean(fn.exported);

  if (hasBody) {
    const body = document.createElement('div');
    body.className = 'symbol-body';
    if (fn.doc) {
      const p = document.createElement('p');
      p.style.margin = '0';
      p.style.fontSize = '13.5px';
      p.style.color = 'var(--ink-secondary)';
      p.textContent = fn.doc;
      body.appendChild(p);
    }
    if (fn.exported || (fn.needs && fn.needs.length) || (fn.fails && fn.fails.length)) {
      const tags = document.createElement('div');
      tags.className = 'symbol-tags';
      if (fn.exported) {
        const chip = document.createElement('span');
        chip.className = 'docs-chip is-accent';
        chip.textContent = typeof fn.exported === 'string' ? `@export("${fn.exported}")` : '@export';
        tags.appendChild(chip);
      }
      if (fn.needs && fn.needs.length) {
        const chip = document.createElement('span');
        chip.className = 'docs-chip is-ice';
        chip.textContent = `needs { ${fn.needs.join(', ')} }`;
        tags.appendChild(chip);
      }
      if (fn.fails && fn.fails.length) {
        const chip = document.createElement('span');
        chip.className = 'docs-chip';
        chip.textContent = `fails { ${fn.fails.join(', ')} }`;
        tags.appendChild(chip);
      }
      body.appendChild(tags);
    }
    card.appendChild(body);
  }
  return card;
}

function renderOverview(bundle: DocsBundle, article: HTMLElement): void {
  const h1 = document.createElement('h1');
  h1.textContent = 'zrowui-blood documentation';
  article.appendChild(h1);

  const meta = document.createElement('div');
  meta.className = 'docs-meta-row';
  const st = bundle.stats;
  const chips = [
    `Blood ${bundle.toolchain}`,
    `${st?.packageCount ?? bundle.packages.length} packages`,
    `${st?.appCount ?? 11} apps`,
    `${st?.skillCount ?? bundle.guides.length} guides`,
    `${st?.cliCommandCount ?? (bundle.cli.length || CLI_COMMANDS.length)} CLI subcommands`,
  ];
  if (st?.publicFnCount) chips.push(`${st.publicFnCount.toLocaleString()} public fns`);
  if (st?.structCount) chips.push(`${st.structCount.toLocaleString()} structs`);
  if (st?.enumCount) chips.push(`${st.enumCount.toLocaleString()} enums`);
  if (bundle.commit) chips.push(bundle.commit.slice(0, 7));
  for (const c of chips) {
    const s = document.createElement('span');
    s.className = 'docs-chip';
    s.textContent = c;
    meta.appendChild(s);
  }
  article.appendChild(meta);

  if (bundle.overviewMarkdown) {
    article.appendChild(renderMarkdown(bundle.overviewMarkdown));
  } else {
    const lead = document.createElement('p');
    lead.className = 'docs-lead';
    lead.textContent =
      'Reference documentation generated directly from zrowui-blood Blood sources, package READMEs, agent skills, and zrowui-cli definitions.';
    article.appendChild(lead);
  }

  const h2 = document.createElement('h2');
  h2.textContent = 'Quick links';
  article.appendChild(h2);

  const tableWrap = document.createElement('div');
  tableWrap.className = 'docs-table-wrap';
  const table = document.createElement('table');
  table.className = 'docs-table';
  table.innerHTML = '<thead><tr><th>Section</th><th>Jump to</th></tr></thead>';
  const tbody = document.createElement('tbody');
  const links: [string, string, string][] = [
    ['Quickstart & Skills', '#quickstart', `Remote Blood 0.0.23 .Git install, ${SKILLS_LIST.length} built-in agent skills & llms.txt`],
    ['Upgrade Notes (UPGRADE.txt)', '#upgrade', 'Per-version migration guides and raw UPGRADE.txt endpoint'],
    ['Core UI API', '#pkg/zrowui_ui', 'View, Style, AppSession, Reconciler, Theme'],
    ['CLI Reference', '#cli', 'All headless screenshot, audit, replay, codegen & release subcommands'],
    ['Six Native Targets', '#targets', 'macOS, Linux, Windows, iOS, Android, and WASM32 matrix'],
    ['Feel Audio Reference', '#feel', 'Procedural sound synthesis cues and mixer pacing rules'],
    ['Film Reference', '#film', 'Deterministic pkg/film rendering and Tune soundtrack'],
  ];
  for (const [label, href, desc] of links) {
    const tr = document.createElement('tr');
    const td1 = document.createElement('td');
    const a = document.createElement('a');
    a.href = href;
    a.textContent = label;
    td1.appendChild(a);
    const td2 = document.createElement('td');
    td2.style.color = 'var(--ink-secondary)';
    td2.textContent = desc;
    tr.append(td1, td2);
    tbody.appendChild(tr);
  }
  table.appendChild(tbody);
  tableWrap.appendChild(table);
  article.appendChild(tableWrap);
}

function renderGuide(bundle: DocsBundle, id: string, article: HTMLElement): void {
  const g = bundle.guides.find((x) => x.id === id);
  if (!g) {
    renderMissingRoute(`Guide "${id}"`, 'Select a guide from the sidebar or use search (/).', article);
    return;
  }
  const h1 = document.createElement('h1');
  h1.textContent = g.title;
  article.appendChild(h1);

  const meta = document.createElement('div');
  meta.className = 'docs-meta-row';
  const chip = document.createElement('span');
  chip.className = 'docs-chip is-ice';
  chip.textContent = g.id;
  meta.appendChild(chip);
  const src = makeSourceLink(bundle, g.file);
  if (src) meta.appendChild(src);
  article.appendChild(meta);

  if (g.description) {
    const lead = document.createElement('p');
    lead.className = 'docs-lead';
    lead.textContent = g.description;
    article.appendChild(lead);
  }

  article.appendChild(renderMarkdown(g.body));
}

function renderPackage(bundle: DocsBundle, pkg: DocPackage, article: HTMLElement): void {
  const h1 = document.createElement('h1');
  h1.textContent = pkg.name;
  article.appendChild(h1);

  const meta = document.createElement('div');
  meta.className = 'docs-meta-row';
  if (pkg.path) {
    const chip = document.createElement('span');
    chip.className = 'docs-chip';
    chip.textContent = pkg.path;
    meta.appendChild(chip);
  }
  const stats = document.createElement('span');
  stats.className = 'docs-chip';
  stats.textContent = `${pkg.types.length} types · ${pkg.functions.length} fns · ${pkg.consts.length} consts`;
  meta.appendChild(stats);
  article.appendChild(meta);

  if (pkg.description) {
    const p = document.createElement('p');
    p.className = 'docs-lead';
    p.textContent = pkg.description;
    article.appendChild(p);
  }

  if (pkg.readme) {
    article.appendChild(renderMarkdown(pkg.readme));
  }

  if (pkg.types.length > 0) {
    const h2 = document.createElement('h2');
    h2.textContent = 'Types';
    article.appendChild(h2);
    const wrap = document.createElement('div');
    wrap.className = 'docs-table-wrap';
    const table = document.createElement('table');
    table.className = 'docs-table';
    table.innerHTML = '<thead><tr><th>Type</th><th>Kind</th><th>Summary</th></tr></thead>';
    const tbody = document.createElement('tbody');
    for (const t of pkg.types) {
      const tr = document.createElement('tr');
      const td1 = document.createElement('td');
      const a = document.createElement('a');
      a.href = `#type/${pkg.name}/${t.name}`;
      a.className = 'mono';
      a.style.fontSize = '12.5px';
      a.textContent = t.name;
      td1.appendChild(a);
      const td2 = document.createElement('td');
      td2.className = 'mono';
      td2.style.fontSize = '12px';
      td2.style.color = 'var(--ink-muted)';
      td2.textContent = t.kind;
      const td3 = document.createElement('td');
      td3.style.color = 'var(--ink-secondary)';
      td3.textContent = t.doc ?? '';
      tr.append(td1, td2, td3);
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    wrap.appendChild(table);
    article.appendChild(wrap);
  }

  if (pkg.exports.length > 0) {
    const h2 = document.createElement('h2');
    h2.textContent = 'C ABI Exports';
    article.appendChild(h2);
    const list = document.createElement('div');
    list.className = 'symbol-list';
    for (const fn of pkg.exports) list.appendChild(renderFuncCard(bundle, fn));
    article.appendChild(list);
  }

  if (pkg.functions.length > 0) {
    const h2 = document.createElement('h2');
    h2.textContent = 'Functions';
    article.appendChild(h2);
    const list = document.createElement('div');
    list.className = 'symbol-list';
    for (const fn of pkg.functions) list.appendChild(renderFuncCard(bundle, fn));
    article.appendChild(list);
  }

  if (pkg.consts.length > 0) {
    const h2 = document.createElement('h2');
    h2.textContent = 'Constants';
    article.appendChild(h2);
    const wrap = document.createElement('div');
    wrap.className = 'docs-table-wrap';
    const table = document.createElement('table');
    table.className = 'docs-table';
    table.innerHTML = '<thead><tr><th>Name</th><th>Type</th><th>Value</th></tr></thead>';
    const tbody = document.createElement('tbody');
    for (const c of pkg.consts) {
      const tr = document.createElement('tr');
      const td1 = document.createElement('td');
      td1.className = 'mono';
      td1.style.fontSize = '12.5px';
      td1.textContent = c.name;
      const td2 = document.createElement('td');
      td2.className = 'mono';
      td2.style.fontSize = '12px';
      td2.style.color = 'var(--ink-muted)';
      td2.textContent = c.type ?? '';
      const td3 = document.createElement('td');
      td3.className = 'mono';
      td3.style.fontSize = '12px';
      td3.style.color = 'var(--ink-secondary)';
      td3.textContent = c.value ?? '';
      tr.append(td1, td2, td3);
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    wrap.appendChild(table);
    article.appendChild(wrap);
  }
}

function renderType(bundle: DocsBundle, pkg: DocPackage, t: DocType, article: HTMLElement): void {
  const crumb = document.createElement('p');
  crumb.style.margin = '0 0 10px';
  crumb.style.fontFamily = 'var(--font-mono)';
  crumb.style.fontSize = '12px';
  crumb.innerHTML = '';
  const back = document.createElement('a');
  back.href = `#pkg/${pkg.name}`;
  back.textContent = pkg.name;
  crumb.append(back, document.createTextNode(` / ${t.name}`));
  article.appendChild(crumb);

  const h1 = document.createElement('h1');
  h1.textContent = t.name;
  article.appendChild(h1);

  const meta = document.createElement('div');
  meta.className = 'docs-meta-row';
  const kind = document.createElement('span');
  kind.className = 'docs-chip is-ice';
  kind.textContent = t.kind;
  meta.appendChild(kind);
  const src = makeSourceLink(bundle, t.file, t.line);
  if (src) meta.appendChild(src);
  article.appendChild(meta);

  if (t.doc) {
    const p = document.createElement('p');
    p.className = 'docs-lead';
    p.textContent = t.doc;
    article.appendChild(p);
  }

  if (t.fields && t.fields.length > 0) {
    const h2 = document.createElement('h2');
    h2.textContent = 'Fields';
    article.appendChild(h2);
    const wrap = document.createElement('div');
    wrap.className = 'docs-table-wrap';
    const table = document.createElement('table');
    table.className = 'docs-table';
    table.innerHTML = '<thead><tr><th>Field</th><th>Type</th><th>Description</th></tr></thead>';
    const tbody = document.createElement('tbody');
    for (const f of t.fields) {
      const tr = document.createElement('tr');
      const td1 = document.createElement('td');
      td1.className = 'mono';
      td1.style.fontSize = '12.5px';
      td1.textContent = f.name;
      const td2 = document.createElement('td');
      td2.className = 'mono';
      td2.style.fontSize = '12px';
      td2.style.color = 'var(--ice)';
      td2.textContent = f.type;
      const td3 = document.createElement('td');
      td3.style.color = 'var(--ink-secondary)';
      td3.textContent = f.doc ?? '';
      tr.append(td1, td2, td3);
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    wrap.appendChild(table);
    article.appendChild(wrap);
  }

  if (t.variants && t.variants.length > 0) {
    const h2 = document.createElement('h2');
    h2.textContent = 'Variants';
    article.appendChild(h2);
    const wrap = document.createElement('div');
    wrap.className = 'docs-table-wrap';
    const table = document.createElement('table');
    table.className = 'docs-table';
    table.innerHTML = '<thead><tr><th>Variant</th><th>Payload</th><th>Description</th></tr></thead>';
    const tbody = document.createElement('tbody');
    for (const v of t.variants) {
      const tr = document.createElement('tr');
      const td1 = document.createElement('td');
      td1.className = 'mono';
      td1.style.fontSize = '12.5px';
      td1.textContent = v.name;
      const td2 = document.createElement('td');
      td2.className = 'mono';
      td2.style.fontSize = '12px';
      td2.style.color = 'var(--ink-muted)';
      td2.textContent = v.payload ?? '—';
      const td3 = document.createElement('td');
      td3.style.color = 'var(--ink-secondary)';
      td3.textContent = v.doc ?? '';
      tr.append(td1, td2, td3);
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    wrap.appendChild(table);
    article.appendChild(wrap);
  }

  if (t.methods && t.methods.length > 0) {
    const h2 = document.createElement('h2');
    h2.textContent = 'Methods';
    article.appendChild(h2);
    const list = document.createElement('div');
    list.className = 'symbol-list';
    for (const m of t.methods) list.appendChild(renderFuncCard(bundle, m));
    article.appendChild(list);
  }
}

function renderCli(bundle: DocsBundle, article: HTMLElement): void {
  const h1 = document.createElement('h1');
  h1.textContent = 'zrowui-cli reference';
  article.appendChild(h1);

  const lead = document.createElement('p');
  lead.className = 'docs-lead';
  lead.textContent = 'Standalone native Blood CLI for headless screenshots, audits, pixel diffs, replays, codegen, mobile runners, and signed releases.';
  article.appendChild(lead);

  const items: DocCliCommand[] = bundle.cli.length > 0
    ? bundle.cli
    : CLI_COMMANDS.map((c) => ({ name: c.cmd, description: c.desc, usage: c.example }));

  const list = document.createElement('div');
  list.className = 'symbol-list';
  for (const c of items) {
    const card = document.createElement('div');
    card.className = 'symbol-card';
    const head = document.createElement('div');
    head.className = 'symbol-head';
    const sig = document.createElement('code');
    sig.className = 'symbol-sig';
    sig.textContent = `zrowui-cli ${c.name}`;
    head.appendChild(sig);
    const src = makeSourceLink(bundle, c.file, c.line);
    if (src) head.appendChild(src);
    card.appendChild(head);
    const body = document.createElement('div');
    body.className = 'symbol-body';
    if (c.description) {
      const p = document.createElement('p');
      p.style.margin = '0 0 8px';
      p.textContent = c.description;
      body.appendChild(p);
    }
    if (c.usage) {
      body.appendChild(createCodeBlock('Example', c.usage, 'sh'));
    }
    card.appendChild(body);
    list.appendChild(card);
  }
  article.appendChild(list);
  if (bundle.auditChecks.length > 0) {
    const h2 = document.createElement('h2');
    h2.textContent = 'Headless audit checks';
    article.appendChild(h2);
    const wrap = document.createElement('div');
    wrap.className = 'docs-table-wrap';
    const table = document.createElement('table');
    table.className = 'docs-table';
    table.innerHTML = '<thead><tr><th>Check</th><th>Summary</th><th>Source</th></tr></thead>';
    const tbody = document.createElement('tbody');
    for (const ac of bundle.auditChecks) {
      const tr = document.createElement('tr');
      const td1 = document.createElement('td');
      td1.className = 'mono';
      td1.style.fontSize = '12.5px';
      td1.textContent = ac.name;
      const td2 = document.createElement('td');
      td2.style.color = 'var(--ink-secondary)';
      td2.textContent = ac.summary ?? '';
      const td3 = document.createElement('td');
      const src = makeSourceLink(bundle, ac.file, ac.line);
      if (src) td3.appendChild(src);
      tr.append(td1, td2, td3);
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    wrap.appendChild(table);
    article.appendChild(wrap);
  }
}

function renderTargets(bundle: DocsBundle, article: HTMLElement): void {
  const h1 = document.createElement('h1');
  h1.textContent = 'Target matrix';
  article.appendChild(h1);

  const rows: DocTarget[] = bundle.targets.length > 0
    ? bundle.targets
    : TARGET_ROWS.map((r) => ({
        name: r.platform,
        windowing: r.windowAndGpu,
        packages: [r.packages],
        status: r.status,
        notes: r.notes,
      }));

  const wrap = document.createElement('div');
  wrap.className = 'docs-table-wrap';
  const table = document.createElement('table');
  table.className = 'docs-table';
  table.innerHTML = '<thead><tr><th>Target</th><th>Window / GPU</th><th>Packages</th><th>Status</th><th>Notes</th></tr></thead>';
  const tbody = document.createElement('tbody');
  for (const r of rows) {
    const tr = document.createElement('tr');
    const td1 = document.createElement('td');
    td1.innerHTML = '';
    const st = document.createElement('strong');
    st.textContent = r.name;
    td1.appendChild(st);
    const td2 = document.createElement('td');
    td2.textContent = [r.windowing, r.gpu].filter(Boolean).join(' / ');
    const td3 = document.createElement('td');
    td3.className = 'mono';
    td3.style.fontSize = '12px';
    td3.textContent = (r.packages ?? []).join(', ');
    const td4 = document.createElement('td');
    td4.textContent = r.status ?? '';
    const td5 = document.createElement('td');
    td5.style.color = 'var(--ink-secondary)';
    td5.textContent = r.notes ?? '';
    tr.append(td1, td2, td3, td4, td5);
    tbody.appendChild(tr);
  }
  table.appendChild(tbody);
  wrap.appendChild(table);
  article.appendChild(wrap);
}

function renderFeel(bundle: DocsBundle, article: HTMLElement): void {
  const h1 = document.createElement('h1');
  h1.textContent = 'Feel audio reference';
  article.appendChild(h1);

  const lead = document.createElement('p');
  lead.className = 'docs-lead';
  lead.textContent = 'Procedural sound synthesis cues ported from pkg/feel and zrow3/packages/ui_settings/cues.blood. Click any cue to audition it.';
  article.appendChild(lead);

  const cues: DocCue[] = bundle.feelCues.length > 0
    ? bundle.feelCues
    : [
        ...FEEL_PRIMARY_CUES.map((c) => ({ name: c.cue, kind: 'control', description: c.label })),
        ...FEEL_STEP_CUES.map((c) => ({ name: c, kind: 'onboarding', description: 'D-major pentatonic step' })),
      ];

  const wrap = document.createElement('div');
  wrap.className = 'docs-table-wrap';
  const table = document.createElement('table');
  table.className = 'docs-table';
  table.innerHTML = '<thead><tr><th>Cue</th><th>Kind</th><th>Sound</th><th>Rate / dB</th><th>Haptic</th><th>Try</th></tr></thead>';
  const tbody = document.createElement('tbody');
  for (const c of cues) {
    const tr = document.createElement('tr');
    const td1 = document.createElement('td');
    td1.className = 'mono';
    td1.style.fontSize = '12.5px';
    td1.textContent = c.name;
    const td2 = document.createElement('td');
    td2.style.color = 'var(--ink-muted)';
    td2.textContent = c.kind ?? '';
    const td3 = document.createElement('td');
    td3.style.color = 'var(--ink-secondary)';
    td3.textContent = c.sound ?? c.description ?? '';
    const td4 = document.createElement('td');
    td4.className = 'mono';
    td4.style.fontSize = '11.5px';
    td4.style.color = 'var(--ink-muted)';
    td4.textContent = c.db !== undefined ? `${(c.rate ?? 1).toFixed(2)}× · ${c.db} dB` : '';
    const td5 = document.createElement('td');
    td5.style.color = 'var(--ink-muted)';
    td5.textContent = c.tap ?? '';
    const td6 = document.createElement('td');
    const play = document.createElement('button');
    play.type = 'button';
    play.className = 'copy-btn';
    play.setAttribute('data-cue', 'none');
    play.textContent = 'Play';
    play.addEventListener('click', (ev) => feel.play(c.name, feel.panFromEvent(ev), true));
    td6.appendChild(play);
    tr.append(td1, td2, td3, td4, td5, td6);
    tbody.appendChild(tr);
  }
  table.appendChild(tbody);
  wrap.appendChild(table);
  article.appendChild(wrap);
}

function renderFilm(bundle: DocsBundle, article: HTMLElement): void {
  const h1 = document.createElement('h1');
  h1.textContent = 'Film reference';
  article.appendChild(h1);

  if (bundle.filmMarkdown) {
    article.appendChild(renderMarkdown(bundle.filmMarkdown));
    return;
  }
  const p = document.createElement('p');
  p.className = 'docs-lead';
  p.textContent = 'Programmatic UI captures and release videos rendered frame-by-frame in pure Blood with pkg/film and Tune.';
  article.appendChild(p);
  if (bundle.shaders.length > 0) {
    const h2 = document.createElement('h2');
    h2.textContent = 'Built-in film shaders';
    article.appendChild(h2);
    const wrap = document.createElement('div');
    wrap.className = 'docs-table-wrap';
    const table = document.createElement('table');
    table.className = 'docs-table';
    table.innerHTML = '<thead><tr><th>Shader</th><th>Kind</th><th>Summary</th><th>Source</th></tr></thead>';
    const tbody = document.createElement('tbody');
    for (const sh of bundle.shaders) {
      const tr = document.createElement('tr');
      const td1 = document.createElement('td');
      td1.className = 'mono';
      td1.style.fontSize = '12.5px';
      td1.textContent = sh.name;
      const td2 = document.createElement('td');
      td2.style.color = 'var(--ink-muted)';
      td2.textContent = sh.kind ?? '';
      const td3 = document.createElement('td');
      td3.style.color = 'var(--ink-secondary)';
      td3.textContent = sh.summary ?? '';
      const td4 = document.createElement('td');
      const src = makeSourceLink(bundle, sh.file, sh.line);
      if (src) td4.appendChild(src);
      tr.append(td1, td2, td3, td4);
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    wrap.appendChild(table);
    article.appendChild(wrap);
  }
  const g = bundle.guides.find((x) => x.id === 'zrowui-film');
  if (g) article.appendChild(renderMarkdown(g.body));
}

function renderMissingRoute(title: string, desc: string, article: HTMLElement): void {
  const box = document.createElement('div');
  box.className = 'docs-notice';
  const h2 = document.createElement('h2');
  h2.textContent = `${title} not found`;
  const p = document.createElement('p');
  p.textContent = desc;
  const a = document.createElement('a');
  a.href = '#overview';
  a.textContent = 'Return to overview';
  box.append(h2, p, a);
  article.appendChild(box);
}

function renderQuickstart(article: HTMLElement): void {
  const h1 = document.createElement('h1');
  h1.textContent = 'Quickstart & Skills';
  article.appendChild(h1);

  const lead = document.createElement('p');
  lead.className = 'docs-lead';
  lead.textContent =
    `Pin zrowui-blood as a remote Blood 0.0.23 Git dependency, install the ${SKILLS_LIST.length} built-in agent skills, and pull verified LLM context files directly from this site.`;
  article.appendChild(lead);

  const h2Remote = document.createElement('h2');
  h2Remote.textContent = 'Remote Blood 0.0.23 library install';
  article.appendChild(h2Remote);

  article.appendChild(createCodeBlock('Install via Blood CLI', REMOTE_PKG_CLI, 'sh'));
  article.appendChild(createCodeBlock('package.blood manifest entry', REMOTE_DEP_MANIFEST, 'blood'));

  const notes = document.createElement('ul');
  for (const note of REMOTE_DEP_NOTES) {
    const li = document.createElement('li');
    li.textContent = note;
    notes.appendChild(li);
  }
  article.appendChild(notes);

  const h2Skills = document.createElement('h2');
  h2Skills.textContent = `Built-in Agent Skills (${SKILLS_LIST.length})`;
  article.appendChild(h2Skills);

  const skillLead = document.createElement('p');
  skillLead.className = 'docs-prose';
  skillLead.textContent =
    `One command installs all ${SKILLS_LIST.length} packaged skills into .agents/skills/ (symlinked to .claude/skills/) plus llms.txt. Library releases use zrowui-lib-release to publish per-version UPGRADE.txt and upgrades/vX.Y.Z.txt migration guides.`;
  article.appendChild(skillLead);
  article.appendChild(
    createCodeBlock('Install skills & generate llms.txt', QUICKSTART_SNIPPETS.skills, 'sh'),
  );

  const skillWrap = document.createElement('div');
  skillWrap.className = 'docs-table-wrap';
  const skillTable = document.createElement('table');
  skillTable.className = 'docs-table';
  skillTable.innerHTML = '<thead><tr><th>Group</th><th>Skills</th></tr></thead>';
  const skillBody = document.createElement('tbody');
  for (const g of SKILL_GROUPS) {
    const tr = document.createElement('tr');
    const td1 = document.createElement('td');
    td1.style.fontWeight = '600';
    td1.style.whiteSpace = 'nowrap';
    td1.textContent = `${g.label} (${g.skills.length})`;
    const td2 = document.createElement('td');
    td2.style.display = 'flex';
    td2.style.flexWrap = 'wrap';
    td2.style.gap = '6px';
    for (const sk of g.skills) {
      const a = document.createElement('a');
      a.href = `#guide/${sk}`;
      a.className = 'docs-chip mono';
      a.style.fontSize = '11.5px';
      a.textContent = sk;
      td2.appendChild(a);
    }
    tr.append(td1, td2);
    skillBody.appendChild(tr);
  }
  skillTable.appendChild(skillBody);
  skillWrap.appendChild(skillTable);
  article.appendChild(skillWrap);

  const h2Llm = document.createElement('h2');
  h2Llm.textContent = 'Direct web endpoints';
  article.appendChild(h2Llm);

  const epWrap = document.createElement('div');
  epWrap.className = 'docs-table-wrap';
  const epTable = document.createElement('table');
  epTable.className = 'docs-table';
  epTable.innerHTML = '<thead><tr><th>File</th><th>Description</th></tr></thead>';
  const epBody = document.createElement('tbody');
  for (const ep of LLM_ENDPOINTS) {
    const tr = document.createElement('tr');
    const td1 = document.createElement('td');
    const a = document.createElement('a');
    a.href = ep.hrefDocs;
    a.className = 'mono';
    a.style.fontSize = '12.5px';
    a.textContent = ep.hrefDocs;
    td1.appendChild(a);
    const td2 = document.createElement('td');
    td2.style.color = 'var(--ink-secondary)';
    td2.textContent = ep.desc;
    tr.append(td1, td2);
    epBody.appendChild(tr);
  }
  epTable.appendChild(epBody);
  epWrap.appendChild(epTable);
  article.appendChild(epWrap);
}

function renderUpgrade(bundle: DocsBundle, article: HTMLElement): void {
  const h1 = document.createElement('h1');
  h1.textContent = 'Upgrade Notes';
  article.appendChild(h1);

  const lead = document.createElement('p');
  lead.className = 'docs-lead';
  lead.textContent =
    'Per-version migration guides and upgrade instructions published via zrowui-lib-release alongside UPGRADE.txt.';
  article.appendChild(lead);

  const meta = document.createElement('div');
  meta.className = 'docs-meta-row';
  const rawLink = document.createElement('a');
  rawLink.href = '../UPGRADE.txt';
  rawLink.className = 'docs-chip is-ice';
  rawLink.textContent = 'Open raw ../UPGRADE.txt';
  meta.appendChild(rawLink);
  const qsLink = document.createElement('a');
  qsLink.href = '#quickstart';
  qsLink.className = 'docs-chip';
  qsLink.textContent = 'Quickstart & Skills';
  meta.appendChild(qsLink);
  article.appendChild(meta);

  const hasGuide = Boolean(bundle.upgradeGuide && bundle.upgradeGuide.trim());
  const upgrades = bundle.upgrades ?? [];

  if (!hasGuide && upgrades.length === 0) {
    const box = document.createElement('div');
    box.className = 'docs-notice';
    const h2 = document.createElement('h2');
    h2.textContent = 'No embedded upgrade notes in this docs.json';
    const p = document.createElement('p');
    p.textContent =
      'Regenerate docs with bun run gen:docs to embed UPGRADE.txt and per-version upgrades/*.txt files, or open ../UPGRADE.txt directly.';
    box.append(h2, p, rawLink.cloneNode(true));
    article.appendChild(box);
    return;
  }

  if (hasGuide && bundle.upgradeGuide) {
    const h2 = document.createElement('h2');
    h2.textContent = 'UPGRADE.txt';
    article.appendChild(h2);
    article.appendChild(createCodeBlock('UPGRADE.txt', bundle.upgradeGuide, 'text'));
  }

  if (upgrades.length > 0) {
    const h2 = document.createElement('h2');
    h2.textContent = 'Version migration guides';
    article.appendChild(h2);
    for (const u of upgrades) {
      const h3 = document.createElement('h3');
      h3.textContent = u.version ? `${u.version} (${u.file})` : u.file;
      article.appendChild(h3);
      article.appendChild(createCodeBlock(u.file || u.version, u.content, 'text'));
    }
  }
}

function renderUnavailable(article: HTMLElement): void {
  const box = document.createElement('div');
  box.className = 'docs-notice';
  const h2 = document.createElement('h2');
  h2.textContent = 'docs.json not generated yet';
  const p = document.createElement('p');
  p.textContent =
    'This reader loads structured API reference and guides from public/docs/docs.json. Run the generator below and reload — zero code changes required.';
  box.append(
    h2,
    p,
    createCodeBlock('Generate documentation bundle', 'bun run gen:docs', 'sh'),
  );
  article.appendChild(box);

  const h3 = document.createElement('h2');
  h3.textContent = 'Fallback quick index';
  article.appendChild(h3);
  const wrap = document.createElement('div');
  wrap.className = 'docs-table-wrap';
  const table = document.createElement('table');
  table.className = 'docs-table';
  table.innerHTML = `<thead><tr><th>Packaged Agent Skills (${SKILLS_LIST.length})</th><th>CLI Subcommands (${CLI_COMMANDS.length})</th></tr></thead>`;
  const tbody = document.createElement('tbody');
  const rows = Math.max(SKILLS_LIST.length, CLI_COMMANDS.length);
  for (let i = 0; i < rows; i++) {
    const tr = document.createElement('tr');
    const td1 = document.createElement('td');
    td1.className = 'mono';
    td1.style.fontSize = '12px';
    td1.textContent = SKILLS_LIST[i] ?? '';
    const td2 = document.createElement('td');
    td2.className = 'mono';
    td2.style.fontSize = '12px';
    td2.style.color = 'var(--ice)';
    td2.textContent = CLI_COMMANDS[i] ? `zrowui-cli ${CLI_COMMANDS[i].cmd}` : '';
    tr.append(td1, td2);
    tbody.appendChild(tr);
  }
  table.appendChild(tbody);
  wrap.appendChild(table);
  article.appendChild(wrap);
}

function makeNavGroup(title: string, count: number | null, open = false): {
  details: HTMLDetailsElement;
  list: HTMLElement;
} {
  const details = document.createElement('details');
  details.className = 'nav-group';
  details.open = open;
  const summary = document.createElement('summary');
  const t = document.createElement('span');
  t.textContent = title;
  summary.appendChild(t);
  if (count !== null) {
    const c = document.createElement('span');
    c.className = 'nav-count';
    c.textContent = String(count);
    summary.appendChild(c);
  }
  const list = document.createElement('div');
  list.className = 'nav-list';
  details.append(summary, list);
  return { details, list };
}

function makeNavLink(label: string, href: string, mono = false): HTMLAnchorElement {
  const a = document.createElement('a');
  a.href = href;
  a.className = mono ? 'nav-link is-mono' : 'nav-link';
  a.textContent = label;
  a.setAttribute('data-route', href);
  return a;
}

async function boot(): Promise<void> {
  const root = document.getElementById('docs-app');
  if (!root) return;

  // Top bar
  const topbar = document.createElement('header');
  topbar.className = 'docs-topbar';

  const brandRow = document.createElement('div');
  brandRow.className = 'docs-brand-row';
  const menuBtn = document.createElement('button');
  menuBtn.type = 'button';
  menuBtn.className = 'docs-menu-toggle';
  menuBtn.setAttribute('aria-label', 'Toggle navigation sidebar');
  menuBtn.innerHTML = icons.menu();
  const home = document.createElement('a');
  home.href = '../';
  home.className = 'docs-home';
  home.innerHTML = '<span class="brand-dot" aria-hidden="true"></span><span>zrowui-blood</span>';
  const sep = document.createElement('span');
  sep.className = 'docs-sep';
  sep.textContent = '/';
  const sec = document.createElement('span');
  sec.className = 'docs-section-name';
  sec.textContent = 'Docs';
  brandRow.append(menuBtn, home, sep, sec);

  const searchWrap = document.createElement('div');
  searchWrap.className = 'docs-search-wrap';
  const searchIcon = document.createElement('span');
  searchIcon.className = 'docs-search-icon';
  searchIcon.innerHTML = icons.search();
  const searchInput = document.createElement('input');
  searchInput.type = 'search';
  searchInput.className = 'docs-search-input';
  searchInput.placeholder = 'Search guides, types, fns, CLI...';
  searchInput.setAttribute('aria-label', 'Search documentation');
  const kbd = document.createElement('span');
  kbd.className = 'docs-search-kbd';
  kbd.textContent = '/';
  const results = document.createElement('div');
  results.className = 'docs-search-results';
  results.setAttribute('role', 'listbox');
  results.hidden = true;
  searchWrap.append(searchIcon, searchInput, kbd, results);

  const topActions = document.createElement('div');
  topActions.className = 'docs-top-actions';
  const gh = document.createElement('a');
  gh.href = REPO_URL;
  gh.className = 'docs-top-link';
  gh.target = '_blank';
  gh.rel = 'noopener noreferrer';
  gh.innerHTML = `GitHub ${icons.external()}`;
  topActions.append(createSoundToggle('corner-pill-btn'), gh);

  topbar.append(brandRow, searchWrap, topActions);

  // Shell
  const shell = document.createElement('div');
  shell.className = 'docs-shell';

  const sidebar = document.createElement('nav');
  sidebar.className = 'docs-sidebar';
  sidebar.setAttribute('aria-label', 'Documentation sections');

  const main = document.createElement('main');
  main.className = 'docs-main';
  const article = document.createElement('article');
  article.className = 'docs-article';
  main.appendChild(article);

  shell.append(sidebar, main);
  root.append(topbar, shell);

  menuBtn.addEventListener('click', () => {
    sidebar.classList.toggle('is-open');
  });

  bindFeelDelegation(document.body);

  const res = await loadDocs();
  if (res.status !== 'ok') {
    const ov = makeNavGroup('Overview', null, true);
    ov.list.appendChild(makeNavLink('Status', '#overview'));
    sidebar.appendChild(ov.details);
    if (res.status === 'error') {
      const box = document.createElement('div');
      box.className = 'docs-notice';
      const h2 = document.createElement('h2');
      h2.textContent = 'Failed to load documentation bundle';
      const p = document.createElement('p');
      p.textContent = res.message;
      box.append(h2, p);
      article.appendChild(box);
    } else {
      renderUnavailable(article);
    }
    return;
  }

  const bundle = res.bundle;
  let searchIndex: SearchHit[] | null = null;
  const ensureSearchIndex = (): SearchHit[] => {
    if (!searchIndex) searchIndex = buildSearchIndex(bundle);
    return searchIndex;
  };

  // Build sidebar groups
  const gOverview = makeNavGroup('Overview', null, true);
  gOverview.list.append(
    makeNavLink('Overview', '#overview'),
    makeNavLink('Quickstart & Skills', '#quickstart'),
    makeNavLink('Upgrade Notes (UPGRADE.txt)', '#upgrade'),
  );
  sidebar.appendChild(gOverview.details);

  if (bundle.guides.length > 0) {
    const gGuides = makeNavGroup('Guides', bundle.guides.length, true);
    for (const g of bundle.guides) {
      gGuides.list.appendChild(makeNavLink(g.title, `#guide/${g.id}`));
    }
    sidebar.appendChild(gGuides.details);
  }

  const corePkg = bundle.packages.find((p) => p.name === 'zrowui_ui');
  if (corePkg) {
    const gCore = makeNavGroup('Core UI API', corePkg.types.length, true);
    gCore.list.appendChild(makeNavLink('zrowui_ui', '#pkg/zrowui_ui', true));
    for (const t of corePkg.types) {
      gCore.list.appendChild(makeNavLink(t.name, `#type/zrowui_ui/${t.name}`, true));
    }
    sidebar.appendChild(gCore.details);
  }

  if (bundle.packages.length > 0) {
    const gPkgs = makeNavGroup('Packages', bundle.packages.length, false);
    const byCat = new Map<string, DocPackage[]>();
    for (const p of bundle.packages) {
      const cat = p.category || 'Other';
      const arr = byCat.get(cat) ?? [];
      arr.push(p);
      byCat.set(cat, arr);
    }
    for (const [cat, pkgs] of byCat) {
      const sub = makeNavGroup(cat, pkgs.length, false);
      sub.details.style.marginLeft = '8px';
      for (const p of pkgs) {
        sub.list.appendChild(makeNavLink(p.name, `#pkg/${p.name}`, true));
      }
      gPkgs.list.appendChild(sub.details);
    }
    sidebar.appendChild(gPkgs.details);
  }

  const gRef = makeNavGroup('Reference', null, true);
  gRef.list.append(
    makeNavLink(`CLI (${bundle.cli.length || CLI_COMMANDS.length})`, '#cli'),
    makeNavLink(`Targets (${bundle.targets.length || TARGET_ROWS.length})`, '#targets'),
    makeNavLink('Feel Reference', '#feel'),
    makeNavLink('Film Reference', '#film'),
  );
  sidebar.appendChild(gRef.details);

  function renderRoute(): void {
    const hash = window.location.hash || '#overview';
    article.textContent = '';

    // Highlight active sidebar link
    for (const el of sidebar.querySelectorAll('.nav-link')) {
      el.classList.toggle('is-active', el.getAttribute('data-route') === hash);
    }

    const safeDecode = (s: string): string => {
      try {
        return decodeURIComponent(s);
      } catch {
        return s;
      }
    };

    if (hash === '#overview' || hash === '#') {
      renderOverview(bundle, article);
    } else if (hash === '#quickstart') {
      renderQuickstart(article);
    } else if (hash === '#upgrade') {
      renderUpgrade(bundle, article);
    } else if (hash.startsWith('#guide/')) {
      renderGuide(bundle, safeDecode(hash.slice('#guide/'.length)), article);
    } else if (hash.startsWith('#pkg/')) {
      const name = safeDecode(hash.slice('#pkg/'.length));
      const pkg = bundle.packages.find((p) => p.name === name);
      if (pkg) renderPackage(bundle, pkg, article);
      else renderMissingRoute(`Package "${name}"`, 'Choose a package from the sidebar.', article);
    } else if (hash.startsWith('#type/')) {
      const rest = hash.slice('#type/'.length);
      const slash = rest.indexOf('/');
      const pkgName = slash >= 0 ? safeDecode(rest.slice(0, slash)) : safeDecode(rest);
      const typeName = slash >= 0 ? safeDecode(rest.slice(slash + 1)) : '';
      const pkg = bundle.packages.find((p) => p.name === pkgName);
      const t = pkg?.types.find((x) => x.name === typeName);
      if (pkg && t) renderType(bundle, pkg, t, article);
      else renderMissingRoute(`Type "${pkgName}.${typeName}"`, 'Choose a type from the package index or search.', article);
    } else if (hash === '#cli') {
      renderCli(bundle, article);
    } else if (hash === '#targets') {
      renderTargets(bundle, article);
    } else if (hash === '#feel') {
      renderFeel(bundle, article);
    } else if (hash === '#film') {
      renderFilm(bundle, article);
    } else {
      renderOverview(bundle, article);
    }

    sidebar.classList.remove('is-open');
    window.scrollTo({ top: 0 });
  }

  window.addEventListener('hashchange', () => {
    feel.play('page', 0);
    renderRoute();
  });

  // Search UX
  let currentHits: SearchHit[] = [];
  let selectedIdx = 0;

  const closeSearch = () => {
    results.hidden = true;
    results.textContent = '';
  };

  const paintResults = () => {
    results.textContent = '';
    if (!searchInput.value.trim()) {
      results.hidden = true;
      return;
    }
    results.hidden = false;
    if (currentHits.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'docs-search-empty';
      empty.textContent = 'No matching guides, packages, or symbols.';
      results.appendChild(empty);
      return;
    }
    currentHits.forEach((hit, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'docs-search-item';
      btn.setAttribute('role', 'option');
      btn.setAttribute('aria-selected', String(idx === selectedIdx));
      const left = document.createElement('span');
      left.style.minWidth = '0';
      const title = document.createElement('div');
      title.className = 'mono';
      title.style.fontSize = '12.5px';
      title.textContent = hit.title;
      left.appendChild(title);
      if (hit.subtitle) {
        const sub = document.createElement('div');
        sub.style.fontSize = '11.5px';
        sub.style.color = 'var(--ink-muted)';
        sub.style.overflow = 'hidden';
        sub.style.textOverflow = 'ellipsis';
        sub.style.whiteSpace = 'nowrap';
        sub.textContent = hit.subtitle;
        left.appendChild(sub);
      }
      const kind = document.createElement('span');
      kind.className = 'docs-search-kind';
      kind.textContent = hit.kind;
      btn.append(left, kind);
      btn.addEventListener('click', () => {
        window.location.hash = hit.route;
        closeSearch();
        searchInput.value = '';
      });
      results.appendChild(btn);
    });
  };

  searchInput.addEventListener('focus', () => {
    ensureSearchIndex();
  });

  searchInput.addEventListener('input', () => {
    currentHits = runSearch(ensureSearchIndex(), searchInput.value);
    selectedIdx = 0;
    paintResults();
  });

  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeSearch();
      searchInput.blur();
      return;
    }
    if (e.key === 'ArrowDown' && currentHits.length > 0) {
      e.preventDefault();
      selectedIdx = (selectedIdx + 1) % currentHits.length;
      paintResults();
    } else if (e.key === 'ArrowUp' && currentHits.length > 0) {
      e.preventDefault();
      selectedIdx = (selectedIdx - 1 + currentHits.length) % currentHits.length;
      paintResults();
    } else if (e.key === 'Enter' && currentHits[selectedIdx]) {
      e.preventDefault();
      window.location.hash = currentHits[selectedIdx].route;
      closeSearch();
      searchInput.value = '';
      searchInput.blur();
    }
  });

  document.addEventListener('click', (e) => {
    if (!searchWrap.contains(e.target as Node)) closeSearch();
  });

  window.addEventListener('keydown', (e) => {
    const t = e.target as HTMLElement | null;
    const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      searchInput.focus();
      feel.play('find', 0);
    } else if (!typing && e.key === '/') {
      e.preventDefault();
      searchInput.focus();
      feel.play('find', 0);
    }
  });

  renderRoute();

  // Warm the search index lazily during idle time without blocking initial sidebar or article paint.
  const winIdle = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
  };
  if (typeof winIdle.requestIdleCallback === 'function') {
    winIdle.requestIdleCallback(() => ensureSearchIndex(), { timeout: 2500 });
  } else {
    window.setTimeout(() => ensureSearchIndex(), 1200);
  }
}

void boot().catch((err) => {
  const root = document.getElementById('docs-app');
  if (!root) return;
  const msg = err instanceof Error ? err.message : String(err);
  const main = root.querySelector('.docs-article') ?? root;
  main.textContent = '';
  const box = document.createElement('div');
  box.className = 'docs-notice';
  box.style.margin = '40px auto';
  const h2 = document.createElement('h2');
  h2.textContent = 'Documentation reader error';
  const p = document.createElement('p');
  p.textContent = msg;
  box.append(h2, p);
  main.appendChild(box);
});
