import { el } from '../landing/dom';
import { best, ENGINES, show, type Metric } from './data';

/** A row for every measure and a column for every engine. The best number of a row is marked, whoever it belongs to. */
export function resultTable(caption: string, metrics: Metric[]): HTMLElement {
  const head = el('tr', '', el('td', ''));
  for (const e of ENGINES) {
    const th = el('th', e.id === 'zrowui' ? 'is-ours' : '', e.name);
    th.scope = 'col';
    head.append(th);
  }
  const body = el('tbody', '');
  for (const m of metrics) {
    const top = best(m);
    const name = el('th', '', m.name, m.unit ? el('span', 'versus-unit', `, ${m.unit}`) : '');
    name.scope = 'row';
    const row = el('tr', '', name);
    for (const e of ENGINES) {
      const cell = el('td', '', show(m, m.of(e.id).median));
      cell.dataset.engine = e.name;
      if (top.has(e.id)) {
        cell.className = 'is-best';
        cell.append(el('span', 'only-read', ', best'));
      }
      row.append(cell);
    }
    body.append(row);
  }
  return el('table', 'versus', el('caption', 'only-read', caption), el('thead', '', head), body);
}
