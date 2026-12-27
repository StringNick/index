// The bar at the top. It knows nothing of the pages, so a page beside the docs can have it as well, with src/styles/docs-frame.css.
import { el, link } from '../landing/dom';
import { REPO_URL } from '../landing/data';
import { brandMark } from '../shared/brand';
import { createSoundToggle } from '../shared/dom';
import { icons } from '../shared/icons';

export interface BarTab {
  name: string;
  href: string;
  current: boolean;
}

export interface BarOptions {
  /** Where the docs are, seen from this page. Empty inside the docs themselves. */
  docs?: string;
  /** The search button is there when it does something. */
  onSearch?: () => void;
  /** The menu button of a phone is there when it does something. */
  onMenu?: () => void;
}

export const docsTabs = (docs = '', current: 'guides' | 'reference' | 'changelog' | '' = ''): BarTab[] => [
  { name: 'Guides', href: `${docs}#overview`, current: current === 'guides' },
  { name: 'Reference', href: `${docs}#packages`, current: current === 'reference' },
  { name: 'Changelog', href: `${docs}../changelog/`, current: current === 'changelog' },
];

export function iconButton(cls: string, label: string, icon: string): HTMLButtonElement {
  const b = el('button', cls);
  b.type = 'button';
  b.setAttribute('aria-label', label);
  b.innerHTML = icon;
  return b;
}

export function createBar({ docs = '', onSearch, onMenu }: BarOptions): { root: HTMLElement; setTabs: (tabs: BarTab[]) => void } {
  const tabs = el('nav', 'tabs');
  tabs.setAttribute('aria-label', 'Parts of the documentation');
  const setTabs = (list: BarTab[]) =>
    tabs.replaceChildren(
      ...list.map((t) => {
        const a = link(t.href, t.name);
        if (t.current) a.setAttribute('aria-current', 'true');
        return a;
      }),
    );
  setTabs(docsTabs(docs));

  const home = el('a', 'bar-name', brandMark(), 'zrowui');
  home.setAttribute('href', '../');
  const row = el('div', 'bar-in', el('div', 'bar-names', home, link(`${docs}#overview`, 'Docs', 'bar-docs')), tabs);
  if (onSearch) {
    const find = iconButton('find', 'Search', icons.search());
    find.setAttribute('aria-keyshortcuts', '/ Meta+K Control+K');
    find.append(el('span', '', 'Search'), el('kbd', '', '/'));
    find.addEventListener('click', onSearch);
    row.append(find);
  }
  row.append(link(REPO_URL, 'GitHub', 'bar-out'), createSoundToggle('icon-btn sound'));
  if (onMenu) {
    const open = iconButton('icon-btn open-menu', 'Menu', icons.menu());
    open.addEventListener('click', onMenu);
    row.append(open);
  }
  return { root: el('header', 'bar', row), setTabs };
}
