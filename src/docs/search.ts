import { FIRST_FUNCTIONS, FIRST_TYPES, GUIDE_GROUPS, TOOL_PAGES } from './content';
import { about } from './page-reference';
import { guideInfo } from './page-tools';
import { href, pageHref, slug } from './route';
import type { Docs } from './types';

export type HitGroup = 'Guides' | 'Types' | 'Functions' | 'Commands' | 'Packages' | 'Constants';

export interface Entry {
  name: string;
  group: HitGroup;
  /** What stands beside the name: the page of a heading, the package of a type. */
  from: string;
  note: string;
  to: string;
  code: boolean;
  /** How much sooner it comes than an equal match of another kind. */
  weight: number;
  low: string;
  words: string;
  fromLow: string;
  text: string;
}

/** `AppSession` and `app_session` are both "app session". */
const inWords = (name: string): string => name.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_\-.]+/g, ' ').toLowerCase();

const MOST: Record<HitGroup, number> = { Guides: 6, Types: 5, Functions: 6, Commands: 3, Packages: 4, Constants: 3 };

export function buildIndex(docs: Docs): Entry[] {
  const out: Entry[] = [];
  const add = (group: HitGroup, name: string, from: string, note: string, to: string, weight: number, text = '') =>
    out.push({ name, group, from, note, to, weight, code: group !== 'Guides', low: name.toLowerCase(), words: inWords(name), fromLow: inWords(from), text: (text || note).toLowerCase() });

  const plain = [...GUIDE_GROUPS.flatMap((g) => g.pages), ...TOOL_PAGES].filter((p) => !p.page.startsWith('guide/'));
  for (const p of plain) add('Guides', p.name, '', p.about, pageHref(p.page), 26);
  for (const g of docs.guides) {
    const { name, about: line } = guideInfo(g);
    const to = href('guide', g.id);
    const body = g.markdown.replace(/^\s*# .*\n/, '');
    add('Guides', name, '', line, to, 26, `${g.id} ${g.description} ${body}`);
    const seen = new Set<string>();
    for (const [, title] of body.replace(/^```[\s\S]*?^```/gm, '').matchAll(/^#{2,3} (.*)$/gm)) {
      const words = title.replace(/`/g, '');
      const at = slug(words);
      if (seen.has(at)) continue;
      seen.add(at);
      add('Guides', words, name, '', href('guide', g.id, at), 8);
    }
  }
  for (const c of docs.cli) add('Commands', `zrowui-cli ${c.name}`, '', c.summary, href('cli', c.name), 20);
  for (const c of docs.cues) add('Guides', c.name, 'Sound cues', '', href('feel'), -60);
  for (const p of docs.packages) {
    const ns = p.namespace;
    const main = ns === 'zrowui_ui';
    add('Packages', ns, '', about(p).text, href('pkg', ns), 18);
    const first = new Set([...Object.keys(FIRST_TYPES[ns] ?? {}), ...(FIRST_FUNCTIONS[ns] ?? [])]);
    for (const t of p.types) {
      add('Types', t.name, ns, t.doc, href('type', ns, t.name), (main ? 16 : 6) + (first.has(t.name) ? 8 : 0));
      for (const m of t.methods) add('Functions', `${t.name}.${m.name}`, ns, m.doc, href('type', ns, t.name, m.name), (main ? 6 : -2) + (first.has(t.name) ? 6 : 0));
    }
    for (const f of p.functions) add('Functions', f.name, ns, f.doc, href('pkg', ns, f.name), (main ? 12 : 1) + (first.has(f.name) ? 8 : 0));
    for (const c of p.constants) add('Constants', c.name, ns, c.doc, href('pkg', ns, c.name), -10);
  }
  return out;
}

/** How well one word fits an entry, 0 for not at all. */
function fit(e: Entry, w: string): number {
  if (e.low === w || e.words === w) return 100;
  if (e.low.startsWith(w)) return 74;
  const at = e.words.indexOf(w);
  if (at > 0 && e.words[at - 1] === ' ') return e.words.length === at + w.length || e.words[at + w.length] === ' ' ? 70 : 58;
  if (at >= 0 || e.low.includes(w)) return 34;
  if (e.fromLow.includes(w)) return 26;
  return w.length > 2 && e.text.includes(w) ? 12 : 0;
}

/** The best entries, by group. The group with the best one comes first. */
export function search(index: Entry[], query: string): [HitGroup, Entry[]][] {
  const whole = query.trim().toLowerCase();
  const words = whole.split(/[\s./:]+/).filter(Boolean);
  if (!words.length) return [];
  const joined = words.join(' ');
  const found: { e: Entry; score: number }[] = [];
  for (const e of index) {
    let sum = 0;
    let all = true;
    for (const w of words) {
      const s = fit(e, w);
      if (!s) {
        all = false;
        break;
      }
      sum += s;
    }
    if (!all) continue;
    let score = sum / words.length + e.weight - Math.min(12, e.words.length / 6);
    if (e.low === whole || e.words === joined || e.words === inWords(whole)) score += 60;
    found.push({ e, score });
  }
  found.sort((a, b) => b.score - a.score || a.e.name.length - b.e.name.length || a.e.name.localeCompare(b.e.name));
  const groups = new Map<HitGroup, { e: Entry; score: number }[]>();
  for (const hit of found) {
    const list = groups.get(hit.e.group) ?? [];
    // Something that only mentions the word does not stand beside something that has it for a name.
    if (list.length < MOST[hit.e.group] && hit.score > (list[0]?.score ?? 0) * 0.45) groups.set(hit.e.group, [...list, hit]);
  }
  return [...groups].map(([name, hits]) => [name, hits.map((h) => h.e)]);
}

const pairs = (s: string): string[] => [...s.slice(1)].map((c, i) => s[i] + c);

/** Entries whose name or address is spelled almost like `name`. */
export function alike(index: Entry[], name: string): Entry[] {
  const asked = new Set(pairs(name.toLowerCase()));
  if (!asked.size) return [];
  const like = (s: string) => {
    const has = pairs(s);
    return (2 * has.filter((p) => asked.has(p)).length) / (has.length + asked.size);
  };
  return index
    .filter((e) => e.group !== 'Constants')
    .map((e) => ({ e, score: Math.max(like(e.low), like(e.to.split(/[/#]/).filter(Boolean).pop()!.toLowerCase())) + e.weight / 400 }))
    .filter((h) => h.score > 0.5)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map((h) => h.e);
}
