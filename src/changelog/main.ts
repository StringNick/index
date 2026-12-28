import { createBar, docsTabs } from '../docs/bar';
import { markdown } from '../docs/code';
import { href } from '../docs/route';
import { REPO_IS_PUBLIC } from '../landing/data';
import { el, link } from '../landing/dom';
import { bindFeelDelegation } from '../shared/dom';
import { takeOver } from '../shared/take-over';
import NEXT from './next.md?raw';
import { loadReleases, RELEASES, type Release } from './releases';

function entry(name: Node | string, under: Node | string, notes: string): HTMLElement {
  const title = el('h2', '', name);
  const box = el('section', 'release', el('div', 'release-name', title, el('p', 'note', under)), el('div', 'release-notes', markdown(notes)));
  title.id = `v-${title.textContent!.trim().toLowerCase().replace(/[^a-z0-9.]+/g, '-')}`;
  box.setAttribute('aria-labelledby', title.id);
  return box;
}

function released(r: Release): HTMLElement {
  const time = el('time', '', new Date(r.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }));
  time.dateTime = r.at;
  const under = el('span', '', time, r.early ? ', early version' : '');
  return entry(REPO_IS_PUBLIC ? link(r.url, r.version) : r.version, under, r.notes.trim() || 'No notes were written for this version.');
}

function boot(): void {
  const root = takeOver('changelog-app');
  if (!root) return;
  const bar = createBar();
  bar.setTabs(docsTabs(undefined, 'changelog'));

  const next = NEXT.trim() ? [entry('Next version', 'Not released yet', NEXT)] : [];
  const list = el('div', '', ...next, ...RELEASES.map(released));
  const upgrade = el('p', 'note', 'Every step of an update is in the ', link(href('upgrade'), 'upgrade notes'), '.');
  const main = el('main', 'article changelog', el('h1', '', 'Changelog'), el('p', 'lead', 'What is new, what got faster, and what to check before you update.'), list, upgrade);
  root.append(bar.root, main);
  bindFeelDelegation(document.body);

  let shown = JSON.stringify(RELEASES);
  const refresh = async () => {
    const releases = await loadReleases();
    const now = JSON.stringify(releases);
    if (now === shown) return;
    shown = now;
    list.replaceChildren(...next, ...releases.map(released));
  };
  void refresh();
  // A tab may stay open for days.
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && void refresh());
}

boot();
