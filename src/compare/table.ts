import { el } from '../landing/dom';
import { best, ENGINES, show, type Metric, type Side } from './data';

/** A row for every measure and a column for every engine. The best number of a row is marked, whoever it belongs to. */
export function resultTable(caption: string, metrics: Metric[], { sides = ENGINES as Side[], ranges = false } = {}): HTMLElement {
  const head = el('tr', '', el('td', ''));
  for (const e of sides) {
    const th = el('th', e.id === 'zrowui' ? 'is-ours' : '', e.name);
    th.scope = 'col';
    head.append(th);
  }
  const body = el('tbody', '');
  for (const m of metrics) {
    const top = best(m, sides);
    const name = el('th', '', m.name, m.unit ? el('span', 'versus-unit', `, ${m.unit}`) : '');
    name.scope = 'row';
    const row = el('tr', '', name);
    for (const e of sides) {
      const s = m.of(e.id);
      const cell = el('td', '', show(m, s.median));
      cell.dataset.engine = e.name;
      if (top.has(e.id)) {
        cell.className = 'is-best';
        cell.append(el('span', 'only-read', ', best'));
      }
      if (ranges && s.low !== s.high) cell.append(el('span', 'versus-range', `${show(m, s.low)} to ${show(m, s.high)}`));
      row.append(cell);
    }
    body.append(row);
  }
  const table = el('table', 'versus', el('caption', 'only-read', caption), el('thead', '', head), body);
  table.style.setProperty('--sides', String(sides.length));
  return table;
}
