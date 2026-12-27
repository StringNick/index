// The shape of public/docs/docs.json, as tools/gen_web_docs.py of zrowui-blood writes it.

export interface Source {
  file: string;
  line: number;
}

export interface DocFunc extends Source {
  name: string;
  signature: string;
  doc: string;
  needs: string[];
  fails: string[];
  exportSym: string | null;
}

export interface DocType extends Source {
  name: string;
  kind: 'struct' | 'enum' | 'trait';
  signature: string;
  doc: string;
  members: string[];
  methods: DocFunc[];
}

export interface DocConst extends Source {
  name: string;
  signature: string;
  doc: string;
}

export interface DocPackage {
  id: string;
  path: string;
  namespace: string;
  category: string;
  summary: string;
  readmeMarkdown: string;
  types: DocType[];
  functions: DocFunc[];
  constants: DocConst[];
}

export interface DocGuide {
  id: string;
  title: string;
  description: string;
  sourceFile: string;
  /** The skill, written for agents. */
  markdown: string;
  /** The guide, written for people. Empty when only agents have one. */
  text: string;
}

export interface DocCommand extends Source {
  name: string;
  usage: string;
  summary: string;
}

export interface DocCue {
  name: string;
  kind: string;
  sound: string;
  rate: number;
  db: number;
  tap: string;
}

export interface DocEntry extends Source {
  name: string;
  summary: string;
}

export interface Docs {
  toolchain: string;
  repoCommit: string;
  repoUrl: string;
  guides: DocGuide[];
  packages: DocPackage[];
  cli: DocCommand[];
  cues: DocCue[];
  shaders: DocEntry[];
  auditChecks: DocEntry[];
  upgrades: { version: string; file: string; content: string }[];
}
