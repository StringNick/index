// The title and the description of a page of the docs, for search engines, link previews and the tab of the browser.
import { PAGES, SHARE, type PageMeta } from '../site/pages';
import { FIRST_TYPES, pageInfo } from './content';
import { about } from './page-reference';
import { guideInfo } from './page-tools';
import { pageHref, type Route } from './route';
import type { Docs } from './types';
import { subject } from './write';

const DOCS_PAGE = PAGES.find((p) => p.path === '/docs/')!;

/** What a page is called in a search, where nobody knows yet that it is a page of zrowui. */
const SEARCH: Record<string, string> = {
  quickstart: 'Quickstart, a first native app in Blood with zrowui',
  'guide/zrowui': 'App and views, how a native Blood app is built, zrowui',
  'guide/zrowui-style': 'Style and layout, flexbox for native apps in Blood, zrowui',
  'guide/zrowui-input': 'Input, scrolling, drag and drop, and menus, zrowui docs',
  'guide/zrowui-motion': 'Motion, springs and shared elements in native UI, zrowui',
  'guide/zrowui-lists': 'Long lists, a virtual list of a million rows, zrowui docs',
  'guide/zrowui-feel': 'Sound and haptics in a native app, zrowui docs',
  'guide/zrowui-tray': 'Tray icon, menu bar window and app badges, zrowui docs',
  'guide/zrowui-lane': 'Slow work off the main thread, zrowui docs',
  'guide/zrowui-measure': 'Measuring, UI benchmarks frame by frame, zrowui docs',
  'guide/zrowui-diagnose': 'Diagnosing a UI that jerks or freezes, zrowui docs',
  'guide/zrowui-ui-testing': 'Headless UI testing and screenshots, zrowui docs',
  'guide/zrowui-ai-devtools': 'Developer tools for coding agents, zrowui docs',
  'guide/zrowui-phone': 'Phone apps, iOS and Android from one Blood app, zrowui',
  'guide/zrowui-abilities': 'Permissions, camera, microphone and location, zrowui docs',
  'guide/zrowui-glance': 'Widgets, live activities, the Dynamic Island, zrowui docs',
  'guide/zrowui-sensors': 'Motion sensors, compass and steps of a phone, zrowui docs',
  'guide/zrowui-bluetooth': 'Bluetooth Low Energy from a Blood app, zrowui docs',
  'guide/zrowui-nfc': 'NFC tags, read and write from a Blood app, zrowui docs',
  'guide/zrowui-calendar': 'Calendar events of a phone from Blood, zrowui docs',
  'guide/zrowui-contacts': 'Contacts of a phone from Blood, zrowui docs',
  'guide/zrowui-release': 'Ship desktop and mobile apps with external tools like Zroship, zrowui docs',
};

/** Text without marks, cut after a sentence or a word where a search result has no more room. */
function plain(text: string, room = 158): string {
  const whole = text.replace(/`/g, '').replace(/\s+/g, ' ').trim();
  if (whole.length <= room) return whole;
  const cut = whole.slice(0, room);
  const sentence = cut.lastIndexOf('. ');
  return sentence > 70 ? cut.slice(0, sentence + 1) : `${cut.slice(0, cut.lastIndexOf(' ')).replace(/[\s,;:(]+$/, '')}…`;
}

const count = (n: number, one: string): string => `${n} ${one}${n === 1 ? '' : 's'}`;

export function aboutPage(route: Route, docs: Docs | null): PageMeta {
  if (route.page === 'overview') return DOCS_PAGE;
  const path = pageHref(route.page);
  const page = (name: string, description: string, more: Partial<PageMeta> = {}): PageMeta => ({
    path,
    title: SEARCH[route.page] ?? `${name}, zrowui docs`,
    // A short line leaves room to say what zrowui is.
    description: plain(route.page in SEARCH && description.length < 100 ? `${description} A guide of zrowui, the native UI library for Blood.` : description),
    ...SHARE.docs,
    crumbs: [['Docs', '/docs/'], [name, path]],
    ...more,
  });
  const info = pageInfo(route.page);
  if (info) return page(info.name, info.about, route.parts[0] === 'guide' || ['quickstart', 'upgrade'].includes(route.page) ? {} : SHARE.reference);

  const { guide, pkg, type } = docs ? subject(route, docs) : {};
  if (guide) {
    const { name, about: line } = guideInfo(guide);
    return page(name, line);
  }
  const all: [string, string][] = [['Docs', '/docs/'], ['All packages', pageHref('packages')]];
  if (pkg && !type) {
    return page(`${pkg.namespace} package`, about(pkg).text, { ...SHARE.reference, crumbs: [...all, [pkg.namespace, path]] });
  }
  if (pkg && type) {
    const doc = type.doc || FIRST_TYPES[pkg.namespace]?.[type.name] || '';
    const what = type.kind === 'enum' ? 'variant' : type.kind === 'trait' ? 'item' : 'field';
    const has = type.methods.length ? count(type.methods.length, 'method') : count(type.members.length, what);
    const facts = `${type.name}: ${type.kind} with ${has} in the Blood package ${pkg.namespace}.`;
    return page(`${pkg.namespace}.${type.name}`, doc ? `${plain(doc, 155 - facts.length)} ${facts}` : facts, {
      ...SHARE.reference,
      crumbs: [...all, [pkg.namespace, pageHref(`pkg/${pkg.namespace}`)], [type.name, path]],
    });
  }
  return page('Not here', 'This page is not here. It may have been renamed.');
}
