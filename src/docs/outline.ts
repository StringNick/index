import { el } from '../landing/dom';
import { slug, type Route } from './route';

interface Place {
  node: HTMLElement;
  link: HTMLAnchorElement;
}

/** Below the bar and the filter, a place counts as reached. */
const LINE = 170;

function closeOnLink(folded: HTMLDetailsElement): void {
  folded.addEventListener('click', (e) => {
    if ((e.target as Element).closest('a')) folded.open = false;
  });
}

/** "On this page": the headings of the article, with the one that is being read marked. */
export class Outline {
  private places: Place[] = [];
  private current: Place | null = null;
  private asked = false;

  /** `aside` is the list that the build has written, if there is one. */
  constructor(readonly aside = el('aside', 'outline')) {
    this.aside.setAttribute('aria-label', 'On this page');
    window.addEventListener('scroll', () => this.ask(), { passive: true });
    window.addEventListener('resize', () => this.ask(), { passive: true });
  }

  /** Gives every heading an id and a link to itself, and lists them. On a type page the methods are listed. */
  build(article: HTMLElement, route: Route): void {
    const used = new Set<string>();
    for (const h of article.querySelectorAll<HTMLElement>('h2, h3')) {
      if (!h.id) {
        const base = slug(h.textContent!) || 'part';
        let at = base;
        for (let n = 2; used.has(at); n++) at = `${base}-${n}`;
        used.add(at);
        h.id = at;
      }
      const a = el('a', 'anchor', '#');
      a.href = `#${encodeURIComponent(h.id)}`;
      a.setAttribute('aria-label', `Link to ${h.textContent}`);
      h.dataset.name = h.textContent!;
      h.prepend(a);
    }

    const isType = route.parts[0] === 'type';
    const found = [...article.querySelectorAll<HTMLElement>(isType ? 'h2, .entry' : 'h2, h3')];
    const list = el('ul', '');
    this.places = found.map((node) => {
      const a = el('a', '');
      a.href = `#${encodeURIComponent(node.id)}`;
      if (node.dataset.name) a.textContent = node.dataset.name;
      else a.append(el('code', '', node.id));
      list.append(el('li', node.tagName === 'H2' ? '' : 'deep', a));
      return { node, link: a };
    });
    this.current = null;
    const enough = this.places.length > 1;
    this.aside.replaceChildren(...(enough ? [el('h2', '', 'On this page'), list] : []));
    this.aside.scrollTop = 0;

    // Where there is no room at the side, the same list waits below the title.
    if (enough) {
      const folded = el('details', 'outline-folded', el('summary', '', 'On this page'), list.cloneNode(true));
      closeOnLink(folded);
      const first = article.querySelector('.facts') ?? article.querySelector('.lead') ?? article.querySelector('h1');
      if (route.page !== 'overview') first?.after(folded);
    }
    this.ask();
  }

  /** Follows the reading in a page that the build has written. */
  adopt(article: HTMLElement): void {
    this.places = [...this.aside.querySelectorAll('a')].flatMap((a) => {
      const node = document.getElementById(decodeURIComponent(a.hash.slice(1)));
      return node ? [{ node, link: a }] : [];
    });
    const folded = article.querySelector<HTMLDetailsElement>('.outline-folded');
    if (folded) closeOnLink(folded);
    this.ask();
  }

  private ask(): void {
    if (this.asked) return;
    this.asked = true;
    requestAnimationFrame(() => {
      this.asked = false;
      this.mark();
    });
  }

  private mark(): void {
    // Hidden by the filter, or no room at the side.
    if (!this.places.length || !this.aside.offsetParent) return;
    const shown = this.places.filter((p) => p.node.offsetParent);
    let lo = 0;
    let hi = shown.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (shown[mid].node.getBoundingClientRect().top <= LINE) lo = mid + 1;
      else hi = mid;
    }
    const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2 && window.scrollY > 0;
    const now = atEnd ? shown[shown.length - 1] : (shown[lo - 1] ?? null);
    if (now === this.current) return;
    this.current?.link.removeAttribute('aria-current');
    this.current = now ?? null;
    if (!now) return;
    now.link.setAttribute('aria-current', 'location');
    const box = this.aside.getBoundingClientRect();
    const at = now.link.getBoundingClientRect();
    if (at.top < box.top + 40 || at.bottom > box.bottom - 40) this.aside.scrollTop += at.top - box.top - box.height / 2;
  }
}
