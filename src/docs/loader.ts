import type {
  DocCliCommand,
  DocConst,
  DocCue,
  DocField,
  DocFunc,
  DocGuide,
  DocPackage,
  DocsBundle,
  DocSimpleEntry,
  DocStats,
  DocTarget,
  DocType,
  DocUpgradeEntry,
  DocVariant,
} from './types';
import { REPO_URL } from '../landing/data';

type RawObj = Record<string, unknown>;

function str(v: unknown, fallback = ''): string {
  return typeof v === 'string' ? v : fallback;
}

function strArr(v: unknown): string[] {
  if (Array.isArray(v)) return v.map((x) => (typeof x === 'string' ? x : String(x)));
  if (typeof v === 'string' && v.trim()) return [v.trim()];
  return [];
}

function num(v: unknown): number | undefined {
  return typeof v === 'number' && Number.isFinite(v) ? v : undefined;
}

function normalizeFunc(raw: unknown): DocFunc {
  const o = (raw && typeof raw === 'object' ? raw : {}) as RawObj;
  const name = str(o.name || o.symbol);
  const sig = str(o.signature || o.sig || name);
  const exp = o.exported ?? o.exportSym ?? o.export;
  return {
    name,
    signature: sig,
    doc: str(o.doc || o.summary || o.description),
    needs: strArr(o.needs),
    fails: strArr(o.fails),
    exported: typeof exp === 'string' ? (exp || undefined) : typeof exp === 'boolean' ? exp : undefined,
    file: str(o.file || o.path || o.source_file) || undefined,
    line: num(o.line || o.source_line),
  };
}

function parseFieldMember(line: string): DocField {
  const clean = line.replace(/^pub\s+/, '').trim();
  const colon = clean.indexOf(':');
  if (colon > 0) {
    return {
      name: clean.slice(0, colon).trim(),
      type: clean.slice(colon + 1).trim(),
    };
  }
  return { name: clean, type: '' };
}

function parseVariantMember(line: string): DocVariant {
  const clean = line.trim();
  const paren = clean.indexOf('(');
  if (paren > 0 && clean.endsWith(')')) {
    return {
      name: clean.slice(0, paren).trim(),
      payload: clean.slice(paren + 1, -1).trim(),
    };
  }
  return { name: clean };
}

function normalizeType(raw: unknown): DocType {
  const o = (raw && typeof raw === 'object' ? raw : {}) as RawObj;
  const kind = str(o.kind, 'struct');
  const members = Array.isArray(o.members) ? o.members.map((m) => String(m)) : [];

  const fields: DocField[] = Array.isArray(o.fields)
    ? o.fields.map((f) => {
        const fo = (f && typeof f === 'object' ? f : {}) as RawObj;
        return {
          name: str(fo.name),
          type: str(fo.type || fo.ty),
          doc: str(fo.doc || fo.description) || undefined,
        };
      })
    : kind === 'struct'
      ? members.map(parseFieldMember)
      : [];

  const variants: DocVariant[] = Array.isArray(o.variants)
    ? o.variants.map((v) => {
        if (typeof v === 'string') return parseVariantMember(v);
        const vo = (v && typeof v === 'object' ? v : {}) as RawObj;
        return {
          name: str(vo.name),
          payload: str(vo.payload || vo.type) || undefined,
          doc: str(vo.doc || vo.description) || undefined,
        };
      })
    : kind === 'enum'
      ? members.map(parseVariantMember)
      : [];

  const methods: DocFunc[] = Array.isArray(o.methods) ? o.methods.map(normalizeFunc) : [];
  return {
    name: str(o.name),
    kind,
    doc: str(o.doc || o.summary || o.description) || undefined,
    signature: str(o.signature || o.sig) || undefined,
    fields,
    variants,
    methods,
    file: str(o.file || o.path || o.source_file) || undefined,
    line: num(o.line || o.source_line),
  };
}

function normalizePackage(raw: unknown): DocPackage {
  const o = (raw && typeof raw === 'object' ? raw : {}) as RawObj;
  const types: DocType[] = Array.isArray(o.types) ? o.types.map(normalizeType) : [];
  const allFns: DocFunc[] = Array.isArray(o.functions)
    ? o.functions.map(normalizeFunc)
    : Array.isArray(o.fns)
      ? o.fns.map(normalizeFunc)
      : [];
  const exportsList: DocFunc[] = Array.isArray(o.exports)
    ? o.exports.map(normalizeFunc)
    : allFns.filter((f) => Boolean(f.exported));
  const exportKeys = new Set(exportsList.map((f) => `${f.name}:${f.file ?? ''}:${f.line ?? 0}`));
  const functions = allFns.filter((f) => !exportKeys.has(`${f.name}:${f.file ?? ''}:${f.line ?? 0}`));
  const consts: DocConst[] = Array.isArray(o.consts || o.constants)
    ? ((o.consts || o.constants) as unknown[]).map((c) => {
        const co = (c && typeof c === 'object' ? c : {}) as RawObj;
        let ty = str(co.type || co.ty);
        let val = str(co.value);
        const sig = str(co.signature);
        if ((!ty || !val) && sig) {
          const m = sig.match(/^\s*(?:pub\s+)?const\s+[A-Za-z0-9_]+\s*:\s*([^=]+?)\s*=\s*(.+)$/);
          if (m) {
            if (!ty) ty = m[1].trim();
            if (!val) val = m[2].trim();
          } else if (!val) {
            val = sig;
          }
        }
        return {
          name: str(co.name),
          type: ty || undefined,
          value: val || undefined,
          doc: str(co.doc || co.description) || undefined,
          file: str(co.file || co.path) || undefined,
          line: num(co.line),
        };
      })
    : [];

  return {
    name: str(o.namespace || o.name || o.id),
    path: str(o.path || o.dir) || undefined,
    category: str(o.category) || undefined,
    description: str(o.summary || o.description) || undefined,
    readme: str(o.readmeMarkdown || o.readme || o.markdown || o.body) || undefined,
    fileCount: num(o.fileCount),
    types,
    functions,
    consts,
    exports: exportsList,
  };
}

function normalizeGuide(raw: unknown): DocGuide {
  const o = (raw && typeof raw === 'object' ? raw : {}) as RawObj;
  const id = str(o.id || o.slug || o.name);
  const rawTitle = str(o.title || id).replace(/`([^`]+)`/g, '$1');
  return {
    id,
    title: rawTitle,
    description: str(o.description || o.summary) || undefined,
    body: str(o.markdown || o.body || o.content),
    file: str(o.sourceFile || o.file || o.path) || undefined,
  };
}

function normalizeCli(raw: unknown): DocCliCommand {
  const o = (raw && typeof raw === 'object' ? raw : {}) as RawObj;
  return {
    name: str(o.name || o.cmd || o.command),
    usage: str(o.usage || o.example) || undefined,
    description: str(o.summary || o.description || o.desc) || undefined,
    flags: strArr(o.flags),
    file: str(o.file || o.path) || undefined,
    line: num(o.line),
  };
}

function normalizeTarget(raw: unknown): DocTarget {
  const o = (raw && typeof raw === 'object' ? raw : {}) as RawObj;
  return {
    name: str(o.name || o.platform || o.target),
    gpu: str(o.gpu) || undefined,
    windowing: str(o.stack || o.windowing || o.window) || undefined,
    packages: strArr(o.packages),
    status: str(o.status) || undefined,
    notes: str(o.notes || o.description) || undefined,
  };
}

function normalizeCue(raw: unknown): DocCue {
  if (typeof raw === 'string') return { name: raw };
  const o = (raw && typeof raw === 'object' ? raw : {}) as RawObj;
  return {
    name: str(o.name || o.cue),
    sound: str(o.sound) || undefined,
    kind: str(o.kind || o.category) || undefined,
    rate: num(o.rate),
    db: num(o.db),
    paced: typeof o.paced === 'boolean' ? o.paced : undefined,
    tap: str(o.tap) || undefined,
    description: str(o.description || o.doc) || undefined,
  };
}

function normalizeUpgrade(raw: unknown): DocUpgradeEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as RawObj;
  const version = str(o.version);
  const file = str(o.file);
  const content = str(o.content);
  if (!version && !file && !content) return null;
  return { version, file, content };
}

function normalizeSimple(raw: unknown): DocSimpleEntry {
  const o = (raw && typeof raw === 'object' ? raw : {}) as RawObj;
  return {
    name: str(o.name),
    kind: str(o.kind) || undefined,
    summary: str(o.summary || o.description) || undefined,
    file: str(o.file || o.path) || undefined,
    line: num(o.line),
  };
}

export type LoadDocsResult =
  | { status: 'ok'; bundle: DocsBundle }
  | { status: 'missing'; url: string }
  | { status: 'error'; message: string };

export async function loadDocs(): Promise<LoadDocsResult> {
  const candidates = window.location.pathname.endsWith('/docs')
    ? ['./docs/docs.json', './docs.json']
    : ['./docs.json', '../docs/docs.json'];

  let lastError: string | null = null;
  for (const url of candidates) {
    try {
      const resp = await fetch(url, { cache: 'no-cache' });
      if (!resp.ok) continue;
      const ct = resp.headers.get('content-type') ?? '';
      if (ct.includes('text/html')) continue;
      const raw = (await resp.json()) as RawObj;
      if (!raw || typeof raw !== 'object') {
        lastError = `Invalid docs JSON payload from ${url}`;
        continue;
      }

      const rawTargets = Array.isArray(raw.platforms)
        ? raw.platforms
        : Array.isArray(raw.targets)
          ? raw.targets
          : [];
      const rawCues = Array.isArray(raw.cues)
        ? raw.cues
        : Array.isArray(raw.feelCues)
          ? raw.feelCues
          : [];

      const rawUpgrades = Array.isArray(raw.upgrades)
        ? raw.upgrades
            .map(normalizeUpgrade)
            .filter((entry): entry is DocUpgradeEntry => entry !== null)
        : undefined;

      const bundle: DocsBundle = {
        version: String(raw.schemaVersion ?? raw.version ?? '1'),
        toolchain: str(raw.toolchain || raw.blood_version, '0.0.23'),
        repoUrl: str(raw.repoUrl || raw.repo_url, REPO_URL),
        generatedAt: str(raw.generatedAt || raw.generated_at) || undefined,
        commit: str(raw.repoCommit || raw.commit || raw.git_sha) || undefined,
        stats: raw.stats && typeof raw.stats === 'object' ? (raw.stats as DocStats) : undefined,
        overviewMarkdown: str(raw.overviewMarkdown || raw.overview || raw.readme) || undefined,
        upgradeGuide: str(raw.upgradeGuide || raw.upgrade_guide) || undefined,
        upgrades: rawUpgrades,
        guides: Array.isArray(raw.guides) ? raw.guides.map(normalizeGuide) : [],
        packages: Array.isArray(raw.packages) ? raw.packages.map(normalizePackage) : [],
        cli: Array.isArray(raw.cli)
          ? raw.cli.map(normalizeCli)
          : Array.isArray(raw.commands)
            ? raw.commands.map(normalizeCli)
            : [],
        targets: rawTargets.map(normalizeTarget),
        feelCues: rawCues.map(normalizeCue),
        shaders: Array.isArray(raw.shaders) ? raw.shaders.map(normalizeSimple) : [],
        auditChecks: Array.isArray(raw.auditChecks) ? raw.auditChecks.map(normalizeSimple) : [],
        filmMarkdown: typeof raw.film === 'string' ? raw.film : str(raw.filmMarkdown) || undefined,
      };
      return { status: 'ok', bundle };
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
  }
  if (lastError) {
    return { status: 'error', message: lastError };
  }
  return { status: 'missing', url: candidates[0] };
}
