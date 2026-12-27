import { createBar, docsTabs } from '../docs/bar';
import { markdown } from '../docs/code';
import { href } from '../docs/route';
import { el, link } from '../landing/dom';
import { bindFeelDelegation } from '../shared/dom';
import { takeOver } from '../shared/take-over';
import NEXT from './next.md?raw';
import { loadReleases, type Release } from './releases';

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
  return entry(link(r.url, r.version), under, r.notes.trim() || 'No notes were written for this version.');
}

function boot(): void {
  const root = takeOver('changelog-app');
  if (!root) return;
  const bar = createBar();
  bar.setTabs(docsTabs(undefined, 'changelog'));

  const state = el('p', 'note', 'Looking for releases on GitHub…');
  state.setAttribute('role', 'status');
  const list = el('div', '', entry('Next version', 'Not released yet', NEXT));
  const upgrade = el('p', 'note', 'Every step of an update is in the ', link(href('upgrade'), 'upgrade notes'), '.');
  const main = el('main', 'article changelog', el('h1', '', 'Changelog'), el('p', 'lead', 'What is new, what got faster, and what to check before you update.'), list, state, upgrade);
  root.append(bar.root, main);
  bindFeelDelegation(document.body);

  void loadReleases().then((releases) => {
    if (releases.length) state.remove();
    else state.textContent = 'No release is public yet. Each one will appear here with its notes.';
    list.append(...releases.map(released));
  });
}

boot();
