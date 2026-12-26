export interface DocField {
  name: string;
  type: string;
  doc?: string;
}

export interface DocVariant {
  name: string;
  payload?: string;
  doc?: string;
}

export interface DocFunc {
  name: string;
  signature: string;
  doc?: string;
  needs?: string[];
  fails?: string[];
  exported?: string | boolean;
  file?: string;
  line?: number;
}

export interface DocType {
  name: string;
  kind: 'struct' | 'enum' | 'trait' | 'type' | string;
  doc?: string;
  signature?: string;
  fields?: DocField[];
  variants?: DocVariant[];
  methods?: DocFunc[];
  file?: string;
  line?: number;
}

export interface DocConst {
  name: string;
  type?: string;
  value?: string;
  doc?: string;
  file?: string;
  line?: number;
}

export interface DocGuide {
  id: string;
  title: string;
  description?: string;
  body: string;
  file?: string;
}

export interface DocCliCommand {
  name: string;
  usage?: string;
  description?: string;
  flags?: string[];
  file?: string;
  line?: number;
}

export interface DocTarget {
  name: string;
  gpu?: string;
  windowing?: string;
  packages?: string[];
  status?: string;
  notes?: string;
}

export interface DocCue {
  name: string;
  sound?: string;
  kind?: string;
  rate?: number;
  db?: number;
  paced?: boolean;
  tap?: string;
  description?: string;
}

export interface DocSimpleEntry {
  name: string;
  kind?: string;
  summary?: string;
  file?: string;
  line?: number;
}

export interface DocStats {
  packageCount?: number;
  appCount?: number;
  skillCount?: number;
  cliCommandCount?: number;
  publicFnCount?: number;
  documentedFnCount?: number;
  structCount?: number;
  enumCount?: number;
}

export interface DocPackage {
  name: string;
  path?: string;
  category?: string;
  description?: string;
  readme?: string;
  fileCount?: number;
  types: DocType[];
  functions: DocFunc[];
  consts: DocConst[];
  exports: DocFunc[];
}

export interface DocUpgradeEntry {
  version: string;
  file: string;
  content: string;
}

export interface DocsBundle {
  version: string;
  toolchain: string;
  repoUrl: string;
  generatedAt?: string;
  commit?: string;
  stats?: DocStats;
  overviewMarkdown?: string;
  upgradeGuide?: string;
  upgrades?: DocUpgradeEntry[];
  guides: DocGuide[];
  packages: DocPackage[];
  cli: DocCliCommand[];
  targets: DocTarget[];
  feelCues: DocCue[];
  shaders: DocSimpleEntry[];
  auditChecks: DocSimpleEntry[];
  filmMarkdown?: string;
}
