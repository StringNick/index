import { el } from '../landing/dom';
import { createCopyButton } from '../shared/dom';
import { highlightCode } from '../shared/highlight';
import { appendInline, renderMarkdown, type MarkdownHooks } from '../shared/markdown';
import type { Symbols } from './symbols';
import type { Docs, Source } from './types';

/** A block of code with its copy button. `name` is the file it belongs to. */
export function codeBlock(code: string, lang = 'text', name = ''): HTMLElement {
  const body = el('code', '');
  highlightCode(body, code, lang);
  const pre = el('pre', '', body);
  pre.tabIndex = 0;
  const box = el('div', 'code', pre, createCopyButton(code));
  if (name) box.prepend(el('p', 'code-name', name));
  return box;
}

/** A long command over several lines, as a shell takes it. */
export function shell(command: string): HTMLElement {
  const lines = command.split('\n').map((l) => (l.length > 84 ? l.replace(/ (?=--\w)/g, ' \\\n    ') : l));
  return codeBlock(lines.join('\n'), 'sh');
}

export function markdown(md: string, symbols?: Symbols): DocumentFragment {
  const hooks: MarkdownHooks = { block: (code, lang) => codeBlock(code, lang), span: symbols?.span };
  return renderMarkdown(md, hooks);
}

export function prose(cls: string, text: string, symbols?: Symbols): HTMLParagraphElement {
  const p = el('p', cls);
  appendInline(p, text, symbols?.span);
  return p;
}

export function sourceLink(docs: Docs, src: Source | { file: string }): HTMLAnchorElement {
  const line = 'line' in src && src.line > 0 ? src.line : 0;
  const a = el('a', 'source', src.file.split('/').pop()! + (line ? `:${line}` : ''));
  a.href = `${docs.repoUrl}/blob/${docs.repoCommit}/${src.file}${line ? `#L${line}` : ''}`;
  a.title = src.file;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
}

/** Parts of `text` between commas that stand in no bracket. `->` and `=>` close nothing. */
export function splitTop(text: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let from = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if ('([{<'.includes(c)) depth++;
    else if (')]}'.includes(c) || (c === '>' && !'-='.includes(text[i - 1]))) depth--;
    else if (c === ',' && depth === 0) {
      out.push(text.slice(from, i).trim());
      from = i + 1;
    }
  }
  const last = text.slice(from).trim();
  return last ? [...out, last] : out;
}

/** The parameters of a function: from the first bracket outside of `<>` to the one that closes it. */
function params(sig: string): [number, number] | null {
  let angle = 0;
  let open = -1;
  let depth = 0;
  for (let i = 0; i < sig.length; i++) {
    const c = sig[i];
    if (open < 0) {
      if (c === '<') angle++;
      else if (c === '>' && sig[i - 1] !== '-') angle--;
      else if (c === '(' && angle === 0) [open, depth] = [i, 1];
    } else if (c === '(') depth++;
    else if (c === ')' && --depth === 0) return [open, i];
  }
  return null;
}

/** A signature as a person would write it: one line if it fits, else a line for each parameter. */
export function layOut(signature: string, room = 74): string {
  const sig = signature.replace(/^pub /, '').replace(/ (needs|fails) \{[^}]*\}/g, '');
  const at = sig.length > room ? params(sig) : null;
  if (!at) return sig;
  const list = splitTop(sig.slice(at[0] + 1, at[1]));
  return `${sig.slice(0, at[0] + 1)}\n${list.map((p) => `    ${p},\n`).join('')}${sig.slice(at[1])}`;
}

/** Blood code in which the types lead to their pages. `name` is the function that it declares. */
export function linkedCode(code: string, ns: string, symbols: Symbols, name = ''): HTMLElement {
  const body = el('code', '');
  highlightCode(body, code, 'blood');
  // A name with type parameters after it is not a call to the highlighter.
  for (const node of name ? body.childNodes : []) {
    const at = node.nodeType === Node.TEXT_NODE ? node.textContent!.indexOf(`${name}<`) : -1;
    if (at < 0) continue;
    const rest = (node as Text).splitText(at);
    rest.splitText(name.length);
    rest.replaceWith(el('span', 'tok-fn', name));
    break;
  }
  for (const span of body.querySelectorAll<HTMLElement>('.tok-ty')) {
    const before = span.previousSibling;
    const qualifier = before?.nodeType === Node.TEXT_NODE ? before.textContent!.match(/(\w+)\.$/)?.[1] : undefined;
    const to = symbols.typeHref(span.textContent!, ns, qualifier);
    if (!to) continue;
    const a = el('a', span.className, span.textContent!);
    a.href = to;
    span.replaceWith(a);
  }
  return body;
}
