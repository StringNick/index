import type { HostActivity } from '../wasm/host';
import { creature } from '../docs/creature';
import '../styles/live-mark.css';

/** W A S M, five cells wide and seven high. */
const LETTERS = [
  [0x11, 0x11, 0x11, 0x15, 0x15, 0x1b, 0x11],
  [0x0e, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  [0x0f, 0x10, 0x10, 0x0e, 0x01, 0x01, 0x1e],
  [0x11, 0x1b, 0x15, 0x15, 0x11, 0x11, 0x11],
];

/** The word in the cells of the evening sky, one colour for every row. */
function pixelWord(): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 23 7');
  svg.setAttribute('class', 'live-word');
  svg.setAttribute('aria-hidden', 'true');
  for (let y = 0; y < 7; y++) {
    const path = document.createElementNS(ns, 'path');
    const cells = LETTERS.flatMap((rows, n) => [0, 1, 2, 3, 4].filter((x) => (rows[y] >> (4 - x)) & 1).map((x) => n * 6 + x));
    path.setAttribute('d', cells.map((x) => `M${x + 0.06} ${y + 0.06}h.88v.88h-.88z`).join(''));
    path.setAttribute('class', `row-${y}`);
    svg.append(path);
  }
  return svg;
}

export interface LiveMark {
  root: HTMLElement;
  /** What the module does now: the creature is awake while it draws. */
  set(activity: HostActivity): void;
}

/** Stands on the upper edge of a live window and says that it is no video. `size` is what a visitor downloads. */
export function liveMark(size: string): LiveMark {
  const root = document.createElement('div');
  root.className = 'live-mark';
  const button = document.createElement('button');
  button.type = 'button';
  button.setAttribute('aria-expanded', 'false');
  button.setAttribute('aria-label', 'Live WebAssembly, zrowui by Blood');
  button.setAttribute('data-cue', 'none');
  const words = document.createElement('span');
  words.className = 'live-words';
  words.innerHTML = '<b>Live</b><span>zrowui by Blood</span>';
  button.append(words, creature(), pixelWord());
  const card = document.createElement('p');
  card.className = 'live-card';
  card.hidden = true;
  card.textContent = `This is not a video. The interface is written in Blood with zrowui, compiled to WebAssembly and drawn by your own graphics card. ${size} to load, once.`;
  const show = (on: boolean) => {
    card.hidden = !on;
    button.setAttribute('aria-expanded', String(on));
  };
  button.addEventListener('click', () => show(card.hidden));
  root.addEventListener('focusout', (e) => !root.contains(e.relatedTarget as Node) && show(false));
  root.addEventListener('keydown', (e) => e.key === 'Escape' && show(false));
  root.append(button, card);
  return { root, set: (activity) => (root.dataset.activity = activity) };
}
