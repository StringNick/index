// XSS-safe markdown renderer built strictly with DOM APIs (zero raw innerHTML).
// Handles headings, paragraphs, fenced code blocks, GFM tables, nested lists,
// blockquotes, horizontal rules, inline code, strong/em, and safe links.

export interface MarkdownHooks {
  /** A fenced block of code. */
  block: (code: string, lang: string) => HTMLElement;
  /** A span of code that should be more than code, such as a link. Null leaves it as it is. */
  span?: (code: string) => Node | null;
}

function isSafeHref(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('//')) return false;
  if (trimmed.startsWith('#') || trimmed.startsWith('/') || trimmed.startsWith('./') || trimmed.startsWith('../')) {
    return true;
  }
  try {
    const parsed = new URL(trimmed, 'https://example.invalid');
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' || parsed.protocol === 'mailto:';
  } catch {
    return false;
  }
}

export function appendInline(parent: Node, text: string, span?: MarkdownHooks['span']): void {
  let i = 0;
  const n = text.length;
  let plain = '';
  const flush = () => {
    if (plain) {
      parent.appendChild(document.createTextNode(plain));
      plain = '';
    }
  };

  while (i < n) {
    // Inline code
    if (text[i] === '`') {
      const end = text.indexOf('`', i + 1);
      if (end !== -1) {
        flush();
        const words = text.slice(i + 1, end);
        let node = span?.(words);
        if (!node) {
          node = document.createElement('code');
          node.textContent = words;
        }
        parent.appendChild(node);
        i = end + 1;
        continue;
      }
    }

    // Links [label](url)
    if (text[i] === '[') {
      const close = text.indexOf(']', i + 1);
      if (close !== -1 && text[close + 1] === '(') {
        const parenEnd = text.indexOf(')', close + 2);
        if (parenEnd !== -1) {
          const label = text.slice(i + 1, close);
          const href = text.slice(close + 2, parenEnd);
          flush();
          if (isSafeHref(href)) {
            const a = document.createElement('a');
            a.href = href;
            if (/^(https?:)?\/\//i.test(href.trim())) {
              a.target = '_blank';
              a.rel = 'noopener noreferrer';
            }
            appendInline(a, label);
            parent.appendChild(a);
          } else {
            parent.appendChild(document.createTextNode(label));
          }
          i = parenEnd + 1;
          continue;
        }
      }
    }

    // Bold **text**
    if (text[i] === '*' && text[i + 1] === '*') {
      const end = text.indexOf('**', i + 2);
      if (end !== -1) {
        flush();
        const strong = document.createElement('strong');
        appendInline(strong, text.slice(i + 2, end), span);
        parent.appendChild(strong);
        i = end + 2;
        continue;
      }
    }

    // Italic *text*
    if (text[i] === '*' && text[i + 1] !== ' ' && text[i + 1] !== undefined) {
      const end = text.indexOf('*', i + 1);
      if (end !== -1 && text[end - 1] !== ' ') {
        flush();
        const em = document.createElement('em');
        appendInline(em, text.slice(i + 1, end), span);
        parent.appendChild(em);
        i = end + 1;
        continue;
      }
    }

    plain += text[i];
    i += 1;
  }
  flush();
}

/** Cells of a row. A pipe written as `\\|` belongs to the text, also inside code. */
function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/(?<!\\)\|$/, '');
  return trimmed.split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
}

function isTableSeparator(line: string | undefined): boolean {
  if (!line) return false;
  const trimmed = line.trim();
  return /^\|?[\s:-]+\|[\s|:-]+\|?$/.test(trimmed) && trimmed.includes('-');
}

const ITEM = /^(\s*)([-*]|\d+\.)\s+(.*)$/;
const FENCE = /^\s*```([\w-]*)\s*$/;

/** The list that starts at `at` with the indent of its first item, and the line after it. */
function renderList(lines: string[], at: number, hooks: MarkdownHooks): [HTMLElement, number] {
  const first = lines[at].match(ITEM)!;
  const indent = first[1].length;
  const list = document.createElement(/\d/.test(first[2]) ? 'ol' : 'ul');
  let item: HTMLElement | null = null;
  let words = '';
  const flush = () => {
    if (item && words) appendInline(item, words, hooks.span);
    words = '';
  };
  let i = at;
  while (i < lines.length) {
    const m = lines[i].match(ITEM);
    if (m && m[1].length > indent && item) {
      flush();
      const [nested, next] = renderList(lines, i, hooks);
      item.appendChild(nested);
      i = next;
    } else if (m && m[1].length === indent) {
      flush();
      item = document.createElement('li');
      list.appendChild(item);
      words = m[3];
      i++;
    } else if (!m && /^\s+\S/.test(lines[i]) && !FENCE.test(lines[i])) {
      words += ` ${lines[i].trim()}`;
      i++;
    } else {
      break;
    }
  }
  flush();
  return [list, i];
}

function renderTable(headers: string[], rows: string[][], hooks: MarkdownHooks): HTMLElement {
  const wrap = document.createElement('div');
  wrap.className = 'table-wrap';
  const table = wrap.appendChild(document.createElement('table'));
  if (headers.some(Boolean)) {
    const tr = table.createTHead().insertRow();
    for (const cell of headers) {
      const th = document.createElement('th');
      th.scope = 'col';
      appendInline(th, cell, hooks.span);
      tr.appendChild(th);
    }
  }
  const body = table.createTBody();
  for (const r of rows) {
    const tr = body.insertRow();
    for (let c = 0; c < headers.length; c++) appendInline(tr.insertCell(), r[c] ?? '', hooks.span);
  }
  return wrap;
}

export function renderMarkdown(md: string, hooks: MarkdownHooks): DocumentFragment {
  const frag = document.createDocumentFragment();
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }

    const fence = line.match(FENCE);
    if (fence) {
      const buf: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) buf.push(lines[i++]);
      i++;
      frag.appendChild(hooks.block(buf.join('\n'), fence[1] || 'text'));
      continue;
    }

    const heading = line.match(/^(#{1,4})\s+(.*)$/);
    if (heading) {
      const h = document.createElement(`h${heading[1].length}`);
      appendInline(h, heading[2].trim());
      frag.appendChild(h);
      i++;
      continue;
    }

    if (/^(-{3,}|\*{3,})$/.test(line.trim())) {
      frag.appendChild(document.createElement('hr'));
      i++;
      continue;
    }

    if (line.startsWith('>')) {
      const quote: string[] = [];
      while (i < lines.length && lines[i].startsWith('>')) quote.push(lines[i++].replace(/^>\s?/, ''));
      const p = document.createElement('p');
      appendInline(p, quote.join(' ').trim(), hooks.span);
      frag.appendChild(document.createElement('blockquote')).appendChild(p);
      continue;
    }

    if (line.includes('|') && isTableSeparator(lines[i + 1])) {
      const headers = splitTableRow(line);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && lines[i].includes('|') && lines[i].trim()) rows.push(splitTableRow(lines[i++]));
      frag.appendChild(renderTable(headers, rows, hooks));
      continue;
    }

    if (ITEM.test(line)) {
      const [list, next] = renderList(lines, i, hooks);
      frag.appendChild(list);
      i = next;
      continue;
    }

    const words: string[] = [line.trim()];
    i++;
    while (i < lines.length && lines[i].trim() && !/^(#{1,4}\s|>)/.test(lines[i]) && !FENCE.test(lines[i]) && !ITEM.test(lines[i])) {
      if (lines[i].includes('|') && isTableSeparator(lines[i + 1])) break;
      words.push(lines[i++].trim());
    }
    const p = document.createElement('p');
    appendInline(p, words.join(' '), hooks.span);
    frag.appendChild(p);
  }

  return frag;
}
