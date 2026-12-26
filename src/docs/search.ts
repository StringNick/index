import type { DocsBundle } from './types';

export interface SearchHit {
  title: string;
  subtitle: string;
  kind: string;
  route: string;
  haystack: string;
}

export function buildSearchIndex(bundle: DocsBundle): SearchHit[] {
  const hits: SearchHit[] = [
    {
      title: 'Quickstart & Skills',
      subtitle: 'Remote Blood 0.0.23 .Git install, 22 agent skills, llms.txt & llms-full.txt',
      kind: 'Overview',
      route: '#quickstart',
      haystack: 'quickstart install remote pkg blood pkg add git package.blood grant skills 22 llms.txt llms-full.txt',
    },
    {
      title: 'Upgrade Notes (UPGRADE.txt)',
      subtitle: 'Per-version migration guides and breaking changes',
      kind: 'Overview',
      route: '#upgrade',
      haystack: 'upgrade migration notes upgrade.txt upgrades v0.1.0 zrowui-lib-release',
    },
  ];

  for (const u of bundle.upgrades ?? []) {
    hits.push({
      title: `Upgrade ${u.version}`,
      subtitle: u.file,
      kind: 'Upgrade',
      route: '#upgrade',
      haystack: `upgrade ${u.version} ${u.file}`.toLowerCase(),
    });
  }

  for (const g of bundle.guides) {
    hits.push({
      title: g.title,
      subtitle: g.description ?? g.id,
      kind: 'Guide',
      route: `#guide/${g.id}`,
      haystack: `${g.id} ${g.title} ${g.description ?? ''}`.toLowerCase(),
    });
  }

  for (const p of bundle.packages) {
    hits.push({
      title: p.name,
      subtitle: p.description ?? p.path ?? '',
      kind: 'Package',
      route: `#pkg/${p.name}`,
      haystack: `${p.name} ${p.description ?? ''} ${p.path ?? ''}`.toLowerCase(),
    });
    for (const t of p.types) {
      hits.push({
        title: `${p.name}.${t.name}`,
        subtitle: t.doc ?? t.kind,
        kind: t.kind,
        route: `#type/${p.name}/${t.name}`,
        haystack: `${p.name} ${t.name} ${t.kind} ${t.doc ?? ''}`.toLowerCase(),
      });
      for (const m of t.methods ?? []) {
        hits.push({
          title: `${t.name}.${m.name}`,
          subtitle: m.signature,
          kind: 'Method',
          route: `#type/${p.name}/${t.name}`,
          haystack: `${p.name} ${t.name} ${m.name} ${m.signature} ${m.doc ?? ''}`.toLowerCase(),
        });
      }
    }
    for (const f of p.functions) {
      hits.push({
        title: `${p.name}.${f.name}`,
        subtitle: f.signature,
        kind: 'fn',
        route: `#pkg/${p.name}`,
        haystack: `${p.name} ${f.name} ${f.signature} ${f.doc ?? ''}`.toLowerCase(),
      });
    }
  }

  for (const c of bundle.cli) {
    hits.push({
      title: `zrowui-cli ${c.name}`,
      subtitle: c.description ?? c.usage ?? '',
      kind: 'CLI',
      route: '#cli',
      haystack: `cli ${c.name} ${c.description ?? ''} ${c.usage ?? ''}`.toLowerCase(),
    });
  }

  for (const t of bundle.targets) {
    hits.push({
      title: t.name,
      subtitle: [t.windowing, t.gpu].filter(Boolean).join(' + '),
      kind: 'Target',
      route: '#targets',
      haystack: `${t.name} ${t.gpu ?? ''} ${t.windowing ?? ''} ${(t.packages ?? []).join(' ')}`.toLowerCase(),
    });
  }

  for (const c of bundle.feelCues) {
    hits.push({
      title: c.name,
      subtitle: c.description ?? c.sound ?? 'feel cue',
      kind: 'Cue',
      route: '#feel',
      haystack: `feel cue ${c.name} ${c.sound ?? ''} ${c.description ?? ''}`.toLowerCase(),
    });
  }

  return hits;
}

export function runSearch(index: SearchHit[], query: string, limit = 18): SearchHit[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const scored: { hit: SearchHit; score: number }[] = [];
  for (const hit of index) {
    const titleLow = hit.title.toLowerCase();
    let score = 0;
    if (titleLow === q) score = 100;
    else if (titleLow.startsWith(q)) score = 70;
    else if (titleLow.includes(q)) score = 45;
    else if (hit.haystack.includes(q)) score = 20;
    if (score > 0) scored.push({ hit, score });
  }
  scored.sort((a, b) => b.score - a.score || a.hit.title.localeCompare(b.hit.title));
  return scored.slice(0, limit).map((s) => s.hit);
}
