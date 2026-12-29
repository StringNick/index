import { ZrowuiWasmHost, type HostStatus } from '../wasm/host';
import { liveMark } from '../shared/live-mark';
import { asset } from '../shared/asset';
import { el } from '../landing/dom';

/** What one gallery is: the window, the page and the full screen are the same for all of them. */
export interface Gallery {
  /** Its name, as on the page. */
  title: string;
  /** Its module in `public/wasm`. */
  module: string;
  /** The family it draws its text with. The other demos of this site keep the font of the page. */
  font: string;
  /** Other families of the page that it draws with, such as the one of code. */
  alsoDraws?: string[];
  /** What a visitor downloads, in bytes. */
  size: number;
}

/** The engine measures text once and keeps the result, so the fonts have to be there before the first frame. Without them the gallery still starts. */
async function fontsReady(g: Gallery): Promise<void> {
  // Each family is one file with all of its weights.
  await Promise.allSettled([g.font, ...(g.alsoDraws ?? [])].map((family) => document.fonts.load(`16px '${family}'`)));
}

function megabytes(bytes: number): string {
  return `${(bytes / 1_000_000).toFixed(1)} MB`;
}

/**
 * The gallery in a window of the page, or in all of the page when `full` is set. The module is downloaded when the window comes near
 * the screen, unless the visitor asked for less motion: then a poster waits for the button. Out of sight, or in a hidden tab, nothing runs.
 * Nothing is made before the window is near, so a page that is written without a screen has only the poster in it.
 */
export function mountGallery(root: HTMLElement, g: Gallery, full: boolean): void {
  const size = megabytes(g.size);
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

  const canvas = el('canvas', 'gallery-canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', `${g.title}, a live window of zrowui. Click or touch it, then use the keys.`);
  const ime = el('input', 'gallery-ime');
  ime.setAttribute('aria-hidden', 'true');
  ime.tabIndex = -1;
  const note = el('p', 'gallery-note', reduced ? `The gallery moves a lot. It starts when you press the button. ${size} to load, once.` : `${size} to load, once.`);
  const start = el('button', 'gallery-start', 'Start the gallery');
  start.type = 'button';
  const poster = el('div', 'gallery-poster', el('p', 'gallery-poster-title', g.title), note, start);
  const stage = el('div', full ? 'gallery-stage full' : 'gallery-stage', canvas, ime, poster);
  if (full) {
    const back = el('a', 'gallery-back', 'zrowui');
    back.href = '../../';
    back.setAttribute('aria-label', 'Back to the zrowui page');
    stage.append(back);
  }
  // The full screen is all gallery.
  const mark = full ? null : liveMark(size);
  root.replaceChildren(stage);
  if (mark) root.append(mark.root);

  let host: ZrowuiWasmHost | null = null;
  let started = false;
  let failed = false;

  const onStatus = (s: HostStatus): void => {
    poster.hidden = s.state === 'ready';
    start.hidden = s.state === 'loading' || s.state === 'ready';
    // The full screen page is nothing but the gallery, so the keys are for it from the start.
    if (full && s.state === 'ready') canvas.focus({ preventScroll: true });
    if (s.state === 'loading') {
      note.textContent = `Loading the gallery, ${size}.`;
    } else if (s.state === 'missing') {
      note.textContent = 'The gallery is not on this server.';
      start.textContent = 'Try again';
      started = false;
    } else if (s.state === 'error') {
      note.textContent = `The gallery stopped: ${s.message}`;
      start.textContent = 'Start again';
      started = false;
    }
  };

  // The host and the module are made on the first need: in sight, or by the button.
  const make = (): ZrowuiWasmHost | null => {
    if (host || failed) return host;
    try {
      host = new ZrowuiWasmHost(canvas, ime, { onStatus, onTelemetry: (t) => mark?.set(t.activity), uiFont: g.font });
      host.hold('away');
    } catch {
      failed = true;
      note.textContent = 'This browser gives no WebGL2 and no 2D canvas, so the gallery cannot run here.';
      start.hidden = true;
    }
    return host;
  };
  const load = (): void => {
    const h = make();
    if (!h || started) return;
    started = true;
    h.release('away');
    void fontsReady(g).then(() => h.load(asset(`wasm/${g.module}`), true));
  };
  start.addEventListener('click', load);

  // Nothing runs before the window is in sight.
  if (typeof IntersectionObserver === 'undefined') return;
  const io = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) {
        host?.hold('away');
        return;
      }
      if (!make()) return;
      host!.release('away');
      if (!reduced) load();
    },
    { rootMargin: '300px' },
  );
  io.observe(stage);
  document.addEventListener('visibilitychange', () => {
    if (!host) return;
    if (document.hidden) host.hold('hidden');
    else host.release('hidden');
  });
}
