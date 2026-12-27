import { el, link } from '../landing/dom';
import { REPO_URL } from '../landing/data';
import { createBar, docsTabs, iconButton, type BarTab } from './bar';
import { FIRST_TYPES, GUIDE_GROUPS, TOOL_PAGES } from './content';
import { guideInfo } from './page-tools';
import { orderGroups } from './page-reference';
import { href, pageHref, type Route } from './route';
import type { DocPackage, Docs } from './types';

type Side = 'guides' | 'reference';

const SIDES: [Side, string][] = [
  ['guides', 'Guides'],
  ['reference', 'Reference'],
];

const sideOf = (route: Route): Side => (['pkg', 'type'].includes(route.parts[0]) || TOOL_PAGES.some((t) => t.page === route.page) ? 'reference' : 'guides');

interface Entry {
  page: string;
  name: string;
  code?: boolean;
}

interface Group {
  name: string;
  entries: Entry[];
}

/** All pages of one side, in the order of reading. */
function groups(side: Side, docs: Docs | null): Group[] {
  if (side === 'guides') {
    const known = new Set(GUIDE_GROUPS.flatMap((g) => g.pages.map((p) => p.page)));
    const others = (docs?.guides ?? []).filter((g) => !known.has(`guide/${g.id}`)).map((g) => ({ page: `guide/${g.id}`, name: guideInfo(g).name }));
    return [...GUIDE_GROUPS.map((g) => ({ name: g.name, entries: g.pages })), ...(others.length ? [{ name: 'More', entries: others }] : [])];
  }
  const layers = new Map<string, DocPackage[]>();
  for (const p of docs?.packages ?? []) layers.set(p.category, [...(layers.get(p.category) ?? []), p]);
  return [
    { name: 'Look up', entries: TOOL_PAGES },
    ...orderGroups(layers).map(([name, ps]) => ({ name, entries: ps.map((p) => ({ page: `pkg/${p.namespace}`, name: p.namespace, code: true })) })),
  ];
}

/** The pages before and after this one. */
export function neighbours(route: Route, docs: Docs): [Entry | undefined, Entry | undefined] {
  const all = groups(sideOf(route), docs).flatMap((g) => g.entries);
  const at = all.findIndex((e) => e.page === route.page);
  return at < 0 ? [undefined, undefined] : [all[at - 1], all[at + 1]];
}

function menu(side: Side, route: Route, docs: Docs | null): HTMLElement[] {
  const page = route.parts[0] === 'type' ? `pkg/${route.parts[1]}` : route.page;
  return groups(side, docs).map((g) => {
    const list = el('ul', '');
    for (const e of g.entries) {
      const a = link(pageHref(e.page), '', '');
      a.append(e.code ? el('code', '', e.name) : e.name);
      if (e.page === page) a.setAttribute('aria-current', route.parts[0] === 'type' ? 'true' : 'page');
      const li = el('li', '', a);
      // Inside a package its first types are one step away.
      const first = e.page === page && Object.keys(FIRST_TYPES[route.parts[1]] ?? {});
      const open = first && first.length > 0;
      if (open) {
        const types = el('ul', '');
        for (const t of new Set(route.parts[0] === 'type' ? [...first, route.parts[2]] : first)) {
          const to = link(href('type', route.parts[1], t), '');
          to.append(el('code', '', t));
          if (route.parts[2] === t) to.setAttribute('aria-current', 'page');
          types.append(el('li', '', to));
        }
        li.append(types);
      }
      list.append(li);
    }
    return el('section', 'nav-group', el('h2', '', g.name), list);
  });
}

const CROSS = '<svg class="icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9"/></svg>';

/** The bar at the top, the menu at the side, and the same menu as a sheet on a phone. */
export class Nav {
  readonly bar: HTMLElement;
  private readonly setTabs: (tabs: BarTab[]) => void;
  private readonly sheet = el('dialog', 'sheet');
  private readonly sheetTabs = el('div', 'sheet-tabs');
  private readonly sheetMenu = el('nav', 'sheet-menu');
  private route: Route | null = null;
  private docs: Docs | null = null;

  /** `side` is the menu that the build has written, if there is one. */
  constructor(
    onSearch: () => void,
    readonly side = el('nav', 'side'),
  ) {
    this.side.setAttribute('aria-label', 'Pages');
    this.sheetMenu.setAttribute('aria-label', 'Pages');
    this.sheet.setAttribute('aria-label', 'Menu');
    const { root, setTabs } = createBar({
      onSearch,
      onMenu: () => {
        if (this.route) this.fillSheet(sideOf(this.route));
        this.sheet.showModal();
        this.sheet.querySelector('.sheet-menu [aria-current]')?.scrollIntoView({ block: 'center' });
      },
    });
    this.bar = root;
    this.setTabs = setTabs;

    const close = iconButton('icon-btn', 'Close the menu', CROSS);
    close.addEventListener('click', () => this.sheet.close());
    this.sheet.append(el('div', 'sheet-head', this.sheetTabs, close), this.sheetMenu, el('p', 'sheet-foot', link('/', 'Front page'), link(REPO_URL, 'GitHub')));
    this.sheet.addEventListener('click', (e) => {
      if ((e.target as Element).closest('a')) this.sheet.close();
    });
    document.body.append(this.sheet);
  }

  private fillSheet(side: Side): void {
    if (!this.route) return;
    this.sheetTabs.replaceChildren(
      ...SIDES.map(([id, name]) => {
        const b = el('button', '', name);
        b.type = 'button';
        b.setAttribute('aria-pressed', String(id === side));
        b.addEventListener('click', () => {
          this.fillSheet(id);
          this.sheetTabs.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus();
        });
        return b;
      }),
    );
    this.sheetMenu.replaceChildren(...menu(side, this.route, this.docs));
    this.sheetMenu.scrollTop = 0;
  }

  /** The build has written the menu of this page. It stays as it is. */
  adopt(route: Route): void {
    this.route = route;
    this.setTabs(docsTabs(undefined, sideOf(route)));
    this.reveal();
  }

  /** The reference is there: from now on the menu of a phone is complete. */
  use(docs: Docs): void {
    this.docs = docs;
    if (this.sheet.open && this.route) this.fillSheet(sideOf(this.route));
  }

  show(route: Route, docs: Docs | null): void {
    const before = this.route && sideOf(this.route);
    const side = sideOf(route);
    this.route = route;
    this.docs = docs;
    this.setTabs(docsTabs(undefined, side));
    const at = side === before ? this.side.scrollTop : 0;
    this.side.replaceChildren(...menu(side, route, docs));
    this.side.scrollTop = at;
    this.reveal();
  }

  /** Scrolls the menu to the page that is open. */
  private reveal(): void {
    const here = this.side.querySelector<HTMLElement>('[aria-current="page"]') ?? this.side.querySelector<HTMLElement>('[aria-current]');
    if (!here) return;
    const top = here.getBoundingClientRect().top - this.side.getBoundingClientRect().top;
    if (top < 0 || top > this.side.clientHeight - 60) this.side.scrollTop += top - this.side.clientHeight / 3;
  }
}
