import { COMMAND_GROUPS, pageInfo } from './content';
import { href } from './route';
import type { Docs } from './types';

/** Where a name in the text leads: `zrowui_ui.Style`, `Style`, `AppConfig.default_with(..)`, `pkg/lane`, `zrowui-cli shot`. */
export class Symbols {
  private readonly to = new Map<string, string>();
  private readonly types = new Map<string, Set<string>>();

  constructor(docs: Docs) {
    const owners = new Map<string, string[]>();
    for (const p of docs.packages) {
      const here = new Set<string>();
      this.types.set(p.namespace, here);
      this.to.set(p.namespace, href('pkg', p.namespace));
      this.to.set(p.path, href('pkg', p.namespace));
      for (const t of p.types) {
        here.add(t.name);
        owners.set(t.name, [...(owners.get(t.name) ?? []), p.namespace]);
        this.to.set(`${p.namespace}.${t.name}`, href('type', p.namespace, t.name));
        for (const m of t.methods) this.to.set(`${p.namespace}.${t.name}.${m.name}`, href('type', p.namespace, t.name, m.name));
      }
      for (const f of p.functions) this.to.set(`${p.namespace}.${f.name}`, href('pkg', p.namespace, f.name));
    }
    // A name without its package leads somewhere only when one package has it.
    for (const [name, [ns, ...more]] of owners) {
      if (more.length) continue;
      this.to.set(name, href('type', ns, name));
      for (const m of docs.packages.find((p) => p.namespace === ns)!.types.find((t) => t.name === name)!.methods) {
        this.to.set(`${name}.${m.name}`, href('type', ns, name, m.name));
      }
    }
    for (const c of COMMAND_GROUPS.flatMap((g) => g.commands)) this.to.set(`zrowui-cli ${c}`, href('cli', c));
  }

  /** The type `name` as code inside the package `ns` means it. */
  typeHref(name: string, ns: string, qualifier?: string): string | undefined {
    const owner = qualifier ?? ns;
    return this.types.get(owner)?.has(name) ? href('type', owner, name) : undefined;
  }

  /** A link for a span of code, or null. */
  span = (code: string): Node | null => {
    const info = pageInfo(`guide/${code}`);
    const name = code.match(/^([A-Za-z_][\w./-]*(?: [a-z-]+)?)(?:<[^>]*>)?(?:\(.*)?$/)?.[1];
    const target = info ? href('guide', code) : name && this.to.get(name);
    if (!target) return null;
    const a = document.createElement('a');
    a.href = target;
    if (info) a.textContent = info.name;
    else a.appendChild(document.createElement('code')).textContent = code;
    return a;
  };
}
