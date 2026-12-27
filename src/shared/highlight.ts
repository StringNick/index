// Minimal XSS-safe token highlighter building DOM nodes directly (zero raw HTML).

const LANG_KW: Record<string, Set<string>> = {
  blood: new Set([
    'namespace', 'pub', 'priv', 'fn', 'let', 'mut', 'move', 'const', 'struct', 'enum', 'trait',
    'impl', 'for', 'in', 'if', 'else', 'match', 'while', 'loop', 'return', 'break', 'continue',
    'needs', 'fails', 'fail', 'catch', 'try', 'provide', 'scope', 'fork', 'defer', 'is', 'as',
    'type', 'true', 'false', 'and', 'or', 'extern', 'assert',
  ]),
  ts: new Set([
    'import', 'export', 'from', 'const', 'let', 'var', 'function', 'return', 'if', 'else', 'for',
    'of', 'in', 'while', 'switch', 'case', 'default', 'new', 'class', 'interface', 'type', 'enum',
    'async', 'await', 'try', 'catch', 'finally', 'throw', 'true', 'false', 'null', 'undefined',
    'extends', 'implements', 'private', 'public', 'readonly', 'void',
  ]),
  sh: new Set([
    'export', 'cd', 'mkdir', 'cp', 'rm', 'if', 'then', 'fi', 'for', 'do', 'done', 'echo', 'cat',
    'true', 'false',
  ]),
  c: new Set([
    'const', 'struct', 'enum', 'typedef', 'return', 'if', 'else', 'for', 'while', 'switch',
    'case', 'default', 'void', 'static', 'inline', 'extern', 'sizeof', 'true', 'false',
    'include', 'define', 'uint32_t', 'int32_t', 'uint8_t', 'float', 'double',
  ]),
  json: new Set(['true', 'false', 'null']),
  toml: new Set(['true', 'false']),
};

/** Languages with `#` for a comment. */
const HASH = new Set(['sh', 'toml']);

const LANG_ALIAS: Record<string, string> = {
  blood: 'blood',
  bl: 'blood',
  ts: 'ts',
  typescript: 'ts',
  js: 'ts',
  javascript: 'ts',
  sh: 'sh',
  shell: 'sh',
  bash: 'sh',
  zsh: 'sh',
  c: 'c',
  h: 'c',
  wgsl: 'c',
  glsl: 'c',
  metal: 'c',
  json: 'json',
  toml: 'toml',
};

function appendTok(parent: HTMLElement, cls: string | null, text: string): void {
  if (!text) return;
  if (!cls) {
    parent.appendChild(document.createTextNode(text));
    return;
  }
  const s = document.createElement('span');
  s.className = cls;
  s.textContent = text;
  parent.appendChild(s);
}

export function highlightCode(target: HTMLElement, code: string, rawLang = 'blood'): void {
  target.textContent = '';
  const lang = LANG_ALIAS[rawLang.toLowerCase()] ?? '';
  const kw = LANG_KW[lang];
  if (!kw) {
    target.textContent = code;
    return;
  }

  let i = 0;
  const n = code.length;
  let plain = '';
  const flush = () => {
    if (plain) {
      target.appendChild(document.createTextNode(plain));
      plain = '';
    }
  };

  while (i < n) {
    const ch = code[i];
    const next = code[i + 1] ?? '';

    // Line comments
    if ((!HASH.has(lang) && ch === '/' && next === '/') || (HASH.has(lang) && ch === '#')) {
      flush();
      const end = code.indexOf('\n', i);
      const stop = end === -1 ? n : end;
      appendTok(target, 'tok-com', code.slice(i, stop));
      i = stop;
      continue;
    }

    // Strings
    if (ch === '"' || ch === "'" || (lang === 'ts' && ch === '`')) {
      flush();
      const q = ch;
      let j = i + 1;
      while (j < n) {
        if (code[j] === '\\') {
          j += 2;
          continue;
        }
        if (code[j] === q) {
          j += 1;
          break;
        }
        j += 1;
      }
      appendTok(target, 'tok-str', code.slice(i, j));
      i = j;
      continue;
    }

    // Attributes / flags
    if (lang === 'blood' && ch === '@' && /[a-zA-Z_]/.test(next)) {
      flush();
      let j = i + 1;
      while (j < n && /[a-zA-Z0-9_]/.test(code[j])) j++;
      appendTok(target, 'tok-attr', code.slice(i, j));
      i = j;
      continue;
    }

    if (lang === 'sh' && ch === '-' && /[a-zA-Z-]/.test(next) && (i === 0 || /\s/.test(code[i - 1]))) {
      flush();
      let j = i + 1;
      while (j < n && /[a-zA-Z0-9_-]/.test(code[j])) j++;
      appendTok(target, 'tok-attr', code.slice(i, j));
      i = j;
      continue;
    }

    // Numbers
    if (/[0-9]/.test(ch) && (i === 0 || !/[a-zA-Z_]/.test(code[i - 1]))) {
      flush();
      let j = i + 1;
      while (j < n && /[0-9a-fA-FxXuU._]/.test(code[j])) j++;
      appendTok(target, 'tok-num', code.slice(i, j));
      i = j;
      continue;
    }

    // Identifiers
    if (/[a-zA-Z_]/.test(ch)) {
      let j = i + 1;
      while (j < n && /[a-zA-Z0-9_]/.test(code[j])) j++;
      const word = code.slice(i, j);
      if (kw.has(word)) {
        flush();
        appendTok(target, 'tok-kw', word);
      } else if (/^[A-Z][a-zA-Z0-9_]*$/.test(word)) {
        flush();
        appendTok(target, 'tok-ty', word);
      } else if (code[j] === '(') {
        flush();
        appendTok(target, 'tok-fn', word);
      } else {
        plain += word;
      }
      i = j;
      continue;
    }

    plain += ch;
    i += 1;
  }
  flush();
}
