// Every page is a hash: #overview, #guide/<id>, #pkg/<package>, #type/<package>/<type>, #cli and so on.
// One part more names a place on the page: a heading, a function, a method, a command.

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

export function parseRoute(hash: string): Route {
  const all = hash.replace(/^#/, '').split('/').map(decode);
  if (!all[0]) all[0] = 'overview';
  const depth = DEPTH[all[0]] ?? 1;
  const parts = all.slice(0, depth);
  return { page: parts.join('/'), parts, at: all.slice(depth).join('/') };
}

export function href(...parts: string[]): string {
  return `#${parts.map((p) => encodeURIComponent(p).replace(/%3A/g, ':')).join('/')}`;
}

export const placeId = (at: string): string => `at-${at}`;

export function slug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '');
}
