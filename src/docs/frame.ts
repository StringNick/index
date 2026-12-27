import { el } from '../landing/dom';

/** What stands in `#docs-app`: a button for the keyboard, the bar, and the three columns. */
export function frame(bar: HTMLElement, side: HTMLElement, main: HTMLElement, aside: HTMLElement): [HTMLButtonElement, HTMLElement, HTMLElement] {
  const skip = el('button', 'skip', 'Skip to the text');
  skip.type = 'button';
  return [skip, bar, el('div', 'shell', side, main, aside)];
}
