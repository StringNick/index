// Every page has an address of its own: /docs/ is the overview, then /docs/guide/<id>/, /docs/pkg/<package>/, /docs/type/<package>/<type>/,
// /docs/cli/ and so on. After the `#` stands a place on the page: a heading, a function, a method, a command. It is the id of its element.
// The addresses from before, such as /docs/#guide/<id>, are led here by a script in docs/index.html.

export const DOCS = '/docs/';

export interface Route {
  /** The page without the place, such as `guide/zrowui-motion`. */
  page: string;
  parts: string[];
  /** The place on the page, or an empty string. */
  at: string;
}

const DEPTH: Record<string, number> = { guide: 2, pkg: 2, type: 3 };

function decode(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

/** The page at an address of the docs. */
export function parseRoute({ pathname, hash }: { pathname: string; hash: string }): Route {
  const parts = pathname.slice(DOCS.length).replace(/index\.html$/, '').split('/').filter(Boolean).map(decode);
  if (!parts.length) parts.push('overview');
  return { page: parts.join('/'), parts, at: decode(hash.replace(/^#/, '')) };
}

export const pageHref = (page: string): string => (page === 'overview' ? DOCS : `${DOCS}${page}/`);

/** The address of a page by its parts. One part more than the page has is a place on it. */
export function href(...parts: string[]): string {
  const depth = DEPTH[parts[0]] ?? 1;
  const at = parts.slice(depth).join('/');
  return pageHref(parts.slice(0, depth).map(encodeURIComponent).join('/')) + (at && `#${encodeURIComponent(at)}`);
}

export function slug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '');
}
