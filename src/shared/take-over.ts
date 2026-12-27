/**
 * The element that a page is written into. The build has put the same page there as text, which goes away for the live one. The height stays
 * until the page is written, so a visitor who has scrolled already is not thrown back. What `keep` finds stays in its place with the elements
 * around it: the first words of a page are not drawn twice.
 */
export function takeOver(id: string, keep = ''): HTMLElement | null {
  const root = document.getElementById(id);
  if (!root?.firstElementChild) return root;
  root.style.minHeight = `${root.offsetHeight}px`;
  let kept = keep ? root.querySelector(keep) : null;
  if (!kept) root.replaceChildren();
  for (; kept && kept !== root; kept = kept.parentElement) {
    for (const other of [...kept.parentElement!.childNodes]) if (other !== kept) other.remove();
  }
  queueMicrotask(() => root.style.removeProperty('min-height'));
  return root;
}
