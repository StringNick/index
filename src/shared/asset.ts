import names from 'virtual:hashed';

/** The address of a file in `public/wasm` or `public/media`, from the root of the site. In the build the name has a hash in it. */
export function asset(path: string): string {
  const name = import.meta.env.DEV ? path : names[path];
  if (!name) throw new Error(`public/${path} is missing`);
  return `/${name}`;
}
