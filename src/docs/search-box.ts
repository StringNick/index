import { feel } from '../audio/feel';
import { el } from '../landing/dom';
import { icons } from '../shared/icons';
import { pageInfo } from './content';
import { pageHref } from './route';
import { alike, buildIndex, search, type Entry } from './search';
import type { Docs } from './types';

/** Shown before anything is typed. */
const FIRST = ['quickstart', 'guide/zrowui-blood', 'guide/zrowui-style', 'packages', 'cli'];

/** Search over everything. It opens with / or Cmd+K, and the arrow keys walk through what it finds. */
export class SearchBox {
  private readonly box = el('dialog', 'search');
  private readonly field = el('input', '');
  private readonly results = el('div', 'search-results');
  private readonly said = el('p', 'sr-only');
  private index: Entry[] | null = null;
  private docs: Docs | null = null;
  private options: HTMLAnchorElement[] = [];
  private at = 0;

  /** `onOpen` is asked for the reference, which the search needs. */
  constructor(private readonly onOpen: () => void) {
    this.box.setAttribute('aria-label', 'Search the documentation');
    const { field, results } = this;
    field.type = 'text';
    field.placeholder = 'Search guides, types, functions and commands';
    field.autocomplete = 'off';
    field.spellcheck = false;
    for (const [k, v] of Object.entries({ role: 'combobox', 'aria-label': 'Search', 'aria-expanded': 'true', 'aria-controls': 'search-results', 'aria-autocomplete': 'list', enterkeyhint: 'go' })) field.setAttribute(k, v);
    results.id = 'search-results';
    results.setAttribute('role', 'listbox');
    results.setAttribute('aria-label', 'Results');
    this.said.setAttribute('role', 'status');
    const icon = el('span', '');
    icon.innerHTML = icons.search();
    const close = el('button', 'plain', 'Close');
    close.type = 'button';
    close.addEventListener('click', () => this.box.close());
    this.box.append(el('div', 'search-head', icon, field, close), results, this.said);
    document.body.append(this.box);

    field.addEventListener('input', () => this.find());
    field.addEventListener('keydown', (e) => this.key(e));
    this.box.addEventListener('click', (e) => {
      if (e.target === this.box || (e.target as Element).closest('a')) this.box.close();
    });
    window.addEventListener('keydown', (e) => {
      const t = e.target as HTMLElement;
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable;
      if (((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') || (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey)) {
        e.preventDefault();
        this.open();
      }
    });
  }

  use(docs: Docs): void {
    this.docs = docs;
    const idle = window.requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 600));
    idle(() => {
      this.index ??= buildIndex(docs);
    });
    if (this.box.open) this.find();
  }

  open(): void {
    if (this.box.open) return;
    for (const d of document.querySelectorAll('dialog')) d.close();
    this.onOpen();
    this.box.showModal();
    this.field.select();
    this.find();
    feel.play('find', 0);
  }

  private find(): void {
    const q = this.field.value.trim();
    if (q && !this.docs) {
      this.results.replaceChildren(el('p', 'search-none', 'Loading the reference…'));
      return;
    }
    if (q && this.docs) this.index ??= buildIndex(this.docs);
    const first = FIRST.map((page) => ({ ...pageInfo(page)!, to: pageHref(page) }));
    const groups: [string, Pick<Entry, 'name' | 'from' | 'note' | 'to' | 'code'>[]][] = q
      ? search(this.index!, q)
      : [['Good places to start', first.map((p) => ({ name: p.name, from: '', note: p.about, to: p.to, code: false }))]];
    this.options = [];
    this.results.replaceChildren(
      ...groups.map(([name, entries], g) => {
        const head = el('h2', '', name);
        head.id = `search-group-${g}`;
        const group = el('div', 'search-group', head);
        group.setAttribute('role', 'group');
        group.setAttribute('aria-labelledby', head.id);
        for (const e of entries) group.append(this.option(e, q));
        return group;
      }),
    );
    if (!this.options.length) this.results.append(el('p', 'search-none', `Nothing is called “${q}”. Try a shorter word, or a part of the name.`));
    this.said.textContent = q ? `${this.options.length} results` : '';
    this.results.scrollTop = 0;
    this.choose(0);
  }

  private option(e: Pick<Entry, 'name' | 'from' | 'note' | 'to' | 'code'>, q: string): HTMLElement {
    const name = el(e.code ? 'code' : 'span', 'hit-name');
    // The first word that was typed, wherever it stands in the name.
    const w = q.split(/[\s./:]+/).filter(Boolean).find((x) => e.name.toLowerCase().includes(x.toLowerCase()));
    const from = w ? e.name.toLowerCase().indexOf(w.toLowerCase()) : -1;
    if (w && from >= 0) name.append(e.name.slice(0, from), el('mark', '', e.name.slice(from, from + w.length)), e.name.slice(from + w.length));
    else name.append(e.name);
    const a = el('a', 'hit', name);
    if (e.from) a.append(el('span', 'hit-from', e.from));
    if (e.note) a.append(el('span', 'hit-note', e.note.replace(/`/g, '')));
    a.href = e.to;
    a.id = `hit-${this.options.length}`;
    a.tabIndex = -1;
    a.setAttribute('role', 'option');
    const n = this.options.length;
    a.addEventListener('pointermove', () => this.at !== n && this.choose(n));
    this.options.push(a);
    return a;
  }

  private choose(n: number): void {
    this.options[this.at]?.setAttribute('aria-selected', 'false');
    this.at = n;
    const now = this.options[n];
    if (!now) {
      this.field.removeAttribute('aria-activedescendant');
      return;
    }
    now.setAttribute('aria-selected', 'true');
    this.field.setAttribute('aria-activedescendant', now.id);
  }

  private key(e: KeyboardEvent): void {
    const n = this.options.length;
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && n) {
      e.preventDefault();
      this.choose((this.at + (e.key === 'ArrowDown' ? 1 : n - 1)) % n);
      const now = this.options[this.at];
      (this.at === 0 ? this.results.firstElementChild! : now).scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      this.options[this.at]?.click();
    }
  }

  /** Pages near a name that leads nowhere. */
  near(name: string): Entry[] {
    if (!this.docs) return [];
    this.index ??= buildIndex(this.docs);
    return alike(this.index, name);
  }
}
