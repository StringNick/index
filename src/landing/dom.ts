type Child = Node | string;

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, ...kids: Child[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  node.append(...kids);
  return node;
}

export function link(href: string, text: string, cls = ''): HTMLAnchorElement {
  const a = el('a', cls, text);
  a.href = href;
  return a;
}

export function section(id: string, title: string, ...kids: Child[]): HTMLElement {
  const h = el('h2', '', title);
  h.id = `${id}-title`;
  const s = el('section', `part part-${id}`, h, ...kids);
  s.id = id;
  s.setAttribute('aria-labelledby', h.id);
  return s;
}
