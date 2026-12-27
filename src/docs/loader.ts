import type { Docs } from './types';

const LISTS = ['guides', 'packages', 'cli', 'cues', 'shaders', 'auditChecks', 'upgrades'] as const;

export async function loadDocs(): Promise<Docs> {
  const base = window.location.pathname.endsWith('/docs') ? './docs/' : './';
  const resp = await fetch(`${base}docs.json`, { cache: 'no-cache' });
  // A dev server answers a missing file with the page itself.
  if (!resp.ok || (resp.headers.get('content-type') ?? '').includes('text/html')) {
    throw new Error('public/docs/docs.json is missing. Write it with `bun run gen:docs`.');
  }
  const docs = (await resp.json()) as Docs;
  const gone = LISTS.filter((key) => !Array.isArray(docs[key]));
  if (gone.length) throw new Error(`public/docs/docs.json has no ${gone.join(', ')}. Write it again with \`bun run gen:docs\`.`);
  return docs;
}
