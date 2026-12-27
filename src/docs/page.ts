import { el } from '../landing/dom';
import { prose } from './code';
import type { Symbols } from './symbols';
import type { Docs } from './types';

/** The page that is being written. */
export class Page {
  constructor(
    readonly article: HTMLElement,
    readonly docs: Docs,
    readonly symbols: Symbols,
  ) {}

  title(name: string, lead = ''): void {
    this.article.append(el('h1', '', name));
    if (lead) this.article.append(prose('lead', lead, this.symbols));
  }
}
