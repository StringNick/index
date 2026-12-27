// The packages, a package and a type.
import { createCopyButton } from '../shared/dom';
import { el, link } from '../landing/dom';
import { codeBlock, layOut, linkedCode, markdown, prose, sourceLink, splitTop } from './code';
import { FIRST_FUNCTIONS, FIRST_TYPES } from './content';
import type { Page } from './page';
import { href, placeId } from './route';
import type { DocConst, DocFunc, DocPackage, DocType } from './types';

/** An entry that can be found by the filter of the page and by a link. */
interface Row {
  node: HTMLElement;
  words: string;
}

const count = (n: number, one: string): string => `${n.toLocaleString('en')} ${one}${n === 1 ? '' : 's'}`;

/** The summary without the note of the generator on constants that it left out. */
export function about(p: DocPackage): { text: string; constants: number } {
  const cut = p.summary.match(/\s*\(Showing top \d+ of (\d+) public constants\.\)\s*$/);
  return { text: cut ? p.summary.slice(0, cut.index) : p.summary, constants: cut ? Number(cut[1]) : p.constants.length };
}

/** Members in one piece each. The generator cuts a variant with several fields at every comma. */
function members(t: DocType): string[] {
  return t.kind === 'enum' ? splitTop(t.members.join(', ')) : t.members;
}

function anchor(at: string, page: string, label: string): HTMLAnchorElement {
  const a = el('a', 'anchor', '#');
  a.href = `#${page}/${encodeURIComponent(at)}`;
  a.setAttribute('aria-label', `Link to ${label}`);
  return a;
}

function list(label: string, names: string[], page: Page): HTMLElement {
  const items = (from: string[]) => from.flatMap((n, i) => [i ? ', ' : '', page.symbols.span(n) ?? el('code', '', n)]);
  const p = el('p', 'terms', `${label} `, ...items(names.slice(0, 3)));
  if (names.length <= 3) return p;
  const rest = el('span', '', ', ', ...items(names.slice(3)));
  rest.hidden = true;
  const more = el('button', 'plain', `and ${names.length - 3} more`);
  more.type = 'button';
  more.addEventListener('click', () => {
    rest.hidden = false;
    more.remove();
  });
  p.append(rest, ' ', more);
  return p;
}

function funcRow(f: DocFunc, ns: string, route: string, at: string, page: Page): Row {
  const node = el('div', 'entry');
  node.id = placeId(at);
  const sig = el('pre', 'sig', linkedCode(layOut(f.signature), ns, page.symbols, f.name));
  node.append(anchor(at, route, f.name), sig, sourceLink(page.docs, f));
  if (f.doc) node.append(prose('entry-doc', f.doc, page.symbols));
  if (f.needs.length) node.append(list('Needs', f.needs, page));
  if (f.fails.length) node.append(list('Fails with', f.fails, page));
  if (f.exportSym) node.append(el('p', 'terms', 'Exported to C as ', el('code', '', f.exportSym)));
  return { node, words: `${f.name} ${f.doc}`.toLowerCase() };
}

/** Names on a page are its anchors. The second function of the same name gets a number. */
function funcRows(funcs: DocFunc[], ns: string, route: string, page: Page): Row[] {
  const seen = new Map<string, number>();
  return funcs.map((f) => {
    const n = (seen.get(f.name) ?? 0) + 1;
    seen.set(f.name, n);
    return funcRow(f, ns, route, n > 1 ? `${f.name}-${n}` : f.name, page);
  });
}

function typeRow(t: DocType, ns: string, page: Page, line = t.doc): Row {
  const a = link(href('type', ns, t.name), '', 'row-name');
  a.append(el('code', '', t.name));
  const says = line ? prose('', line, page.symbols) : el('p', '');
  if (!line) {
    // Without a word in the source, the members say best what it is.
    const names = members(t).map((m) => m.replace(/^pub /, '').match(/^(?:fn )?\w+/)?.[0].replace(/^fn /, '') ?? '');
    says.append(el('code', 'quiet', names.slice(0, 8).join(', ') + (names.length > 8 ? ', …' : '')));
  }
  const node = el('div', 'row', a, el('span', 'row-kind', t.kind), says);
  return { node, words: `${t.name} ${t.doc} ${t.kind}`.toLowerCase() };
}

function constRow(c: DocConst, page: Page): Row {
  const [, type = '', value = ''] = c.signature.match(/^pub const \w+\s*:\s*([^=]+?)\s*=\s*(.+)$/) ?? [];
  const node = el('div', 'const', el('code', 'const-name', c.name), el('code', '', value || c.signature), el('code', 'quiet', type), sourceLink(page.docs, c));
  node.id = placeId(c.name);
  if (c.doc) node.append(prose('entry-doc', c.doc, page.symbols));
  return { node, words: `${c.name} ${c.doc}`.toLowerCase() };
}

interface Section {
  title: string;
  rows: Row[];
  cls?: string;
  note?: string;
}

/** Sections of entries under one field that filters them all. */
function sections(all: Section[], what: string, page: Page): void {
  const shown = all.filter((s) => s.rows.length);
  const total = shown.reduce((n, s) => n + s.rows.length, 0);
  const parts = shown.map((s) => {
    const h = el('h2', '', s.title);
    const part = el('section', 'entries', h, ...(s.note ? [el('p', 'note', s.note)] : []), el('div', s.cls ?? '', ...s.rows.map((r) => r.node)));
    return { part, rows: s.rows };
  });
  if (total > 12) {
    const field = el('input', '');
    field.type = 'search';
    field.placeholder = `Filter ${what}`;
    field.setAttribute('aria-label', `Filter ${what}`);
    field.spellcheck = false;
    const said = el('p', 'filter-count');
    said.setAttribute('role', 'status');
    const none = el('p', 'note', 'Nothing here has that name. Search (press /) looks through every package.');
    none.hidden = true;
    field.addEventListener('input', () => {
      const asked = field.value.toLowerCase().split(/\s+/).filter(Boolean);
      let left = 0;
      for (const { part, rows } of parts) {
        let here = 0;
        for (const r of rows) {
          const fits = asked.every((w) => r.words.includes(w));
          r.node.hidden = !fits;
          if (fits) here++;
        }
        part.hidden = here === 0;
        left += here;
      }
      said.textContent = asked.length ? `${left.toLocaleString('en')} of ${total.toLocaleString('en')}` : '';
      none.hidden = left > 0;
    });
    page.article.append(el('div', 'filter', field, said), none);
  }
  page.article.append(...parts.map((p) => p.part));
}

export function renderPackages(page: Page): void {
  const groups = new Map<string, DocPackage[]>();
  for (const p of page.docs.packages) groups.set(p.category, [...(groups.get(p.category) ?? []), p]);
  page.article.append(prose('', 'Most apps are written with `zrowui_ui` alone. The packages below it are public too, and every name in them has a page here.', page.symbols));
  for (const [name, packages] of orderGroups(groups)) {
    page.article.append(el('h2', '', name));
    for (const p of packages) {
      const a = link(href('pkg', p.namespace), '', 'row-name');
      a.append(el('code', '', p.namespace));
      const says = prose('', about(p).text, page.symbols);
      page.article.append(el('div', 'row row-package', a, says));
    }
  }
}

/** Layers as an app meets them, and the package of apps before all others. */
export function orderGroups(groups: Map<string, DocPackage[]>): [string, DocPackage[]][] {
  const first = (p: DocPackage) => (p.namespace === 'zrowui_ui' ? 0 : 1);
  return [...groups]
    .map(([name, ps]): [string, DocPackage[]] => [name, [...ps].sort((a, b) => first(a) - first(b))])
    .sort((a, b) => first(a[1][0]) - first(b[1][0]));
}

export function renderPackage(page: Page, p: DocPackage): void {
  const { article, docs, symbols } = page;
  const { text, constants } = about(p);
  const route = `pkg/${p.namespace}`;
  page.title(p.namespace, text);
  const folder = el('a', 'source', p.path);
  folder.href = `${docs.repoUrl}/tree/${docs.repoCommit}/${p.path}`;
  folder.target = '_blank';
  folder.rel = 'noopener noreferrer';
  const parts = [p.types.length && count(p.types.length, 'type'), p.functions.length && count(p.functions.length, 'function'), constants && count(constants, 'constant')];
  article.append(el('p', 'facts', el('span', '', parts.filter(Boolean).join(', ')), folder));

  const lines = FIRST_TYPES[p.namespace];
  const firstTypes = lines && Object.keys(lines).flatMap((n) => p.types.find((t) => t.name === n) ?? []);
  const big = firstTypes ?? [...p.types].sort((a, b) => b.methods.length - a.methods.length).slice(0, 6).filter((t) => t.methods.length > 4);
  if (big.length > 2 && p.types.length > 12) {
    article.append(el('h2', '', firstTypes ? 'Start with these' : 'Types with the most methods'));
    for (const t of big) {
      const { node } = typeRow(t, p.namespace, page, lines?.[t.name]);
      node.querySelector('.row-kind')!.textContent = t.methods.length ? count(t.methods.length, 'method') : t.kind;
      article.append(node);
    }
    const calls = FIRST_FUNCTIONS[p.namespace];
    if (calls) {
      const names = calls.flatMap((n, i) => [i ? ', ' : '', symbols.span(`${p.namespace}.${n}`) ?? n]);
      for (const n of names) if (n instanceof HTMLElement) n.firstElementChild!.textContent = n.textContent!.split('.').pop()!;
      article.append(el('p', 'after-rows', 'And the functions ', ...names, '.'));
    }
  }
  if (p.readmeMarkdown.trim()) article.append(markdown(p.readmeMarkdown.replace(/^\s*# .*\n/, ''), symbols));

  const free = p.functions.filter((f) => !f.exportSym);
  sections(
    [
      { title: 'Types', rows: p.types.map((t) => typeRow(t, p.namespace, page)) },
      { title: 'Functions', rows: funcRows(free, p.namespace, route, page) },
      { title: 'Functions for C', rows: funcRows(p.functions.filter((f) => f.exportSym), p.namespace, route, page) },
      {
        title: 'Constants',
        cls: 'consts',
        rows: p.constants.map((c) => constRow(c, page)),
        note: constants > p.constants.length ? `${p.constants.length} of ${constants.toLocaleString('en')} are listed. The rest are in the source.` : undefined,
      },
    ],
    p.namespace,
    page,
  );
}

function declaration(t: DocType, ns: string, page: Page): HTMLElement {
  const all = members(t);
  const open = all.every((m) => m.startsWith('pub '));
  const lines = all.map((m) => (open ? m.slice(4) : m));
  const head = t.signature.replace(/^pub /, '').replace(/\s*\{.*$/, '');
  const text = (n: number) => (lines.length ? `${head} {\n${lines.slice(0, n).map((l) => `    ${l}${t.kind === 'trait' ? '' : ','}\n`).join('')}${n < lines.length ? '' : '}'}` : head);
  const fold = lines.length > 18;
  const box = el('div', 'code code-type');
  const show = (n: number) => {
    const block = codeBlock(text(n), 'blood');
    block.querySelector('code')!.replaceWith(linkedCode(text(n), ns, page.symbols));
    // A folded declaration is still copied whole.
    block.querySelector('.copy-btn')!.replaceWith(createCopyButton(text(lines.length)));
    box.replaceChildren(...block.childNodes);
  };
  show(fold ? 12 : lines.length);
  if (fold) {
    const what = t.kind === 'enum' ? 'variants' : t.kind === 'trait' ? 'items' : 'fields';
    const more = el('button', 'code-more', `Show all ${lines.length} ${what}`);
    more.type = 'button';
    more.addEventListener('click', () => {
      show(lines.length);
      box.querySelector('pre')!.focus({ preventScroll: true });
    });
    box.append(more);
  }
  return box;
}

export function renderType(page: Page, p: DocPackage, t: DocType): void {
  const { article, docs, symbols } = page;
  const up = link(href('pkg', p.namespace), '', 'up');
  up.append(el('code', '', p.namespace));
  article.append(up);
  page.title(t.name, t.doc || FIRST_TYPES[p.namespace]?.[t.name]);
  const src = sourceLink(docs, t);
  src.textContent = `${t.file}:${t.line}`;
  article.append(el('p', 'facts', el('span', '', t.kind[0].toUpperCase() + t.kind.slice(1) + (t.methods.length ? `, ${count(t.methods.length, 'method')}` : '')), src));
  article.append(declaration(t, p.namespace, page));

  sections([{ title: 'Methods', rows: funcRows(t.methods, p.namespace, `type/${p.namespace}/${t.name}`, page) }], `the methods of ${t.name}`, page);

  const near = p.types.filter((o) => o.file === t.file && o !== t);
  if (near.length) {
    article.append(el('h2', '', 'In the same file'));
    article.append(el('p', '', ...near.flatMap((o, i) => [i ? ', ' : '', symbols.span(`${p.namespace}.${o.name}`)!]), '.'));
    for (const c of article.lastElementChild!.querySelectorAll('code')) c.textContent = c.textContent!.split('.').pop()!;
  }
}
