// The orange one of the two who walk along the hill of the landing (`ROBOTS` in src/shaders/landscape-glsl.ts), standing still.
const ROWS = [0x010, 0x010, 0x07c, 0x0fe, 0x0fe, 0x0fe, 0x07c, 0x028, 0x06c];
const EYES = 4;

export function creature(): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 9 9');
  svg.setAttribute('class', 'creature');
  svg.setAttribute('aria-hidden', 'true');
  const draw = (cls: string, cells: [number, number][]) => {
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('class', cls);
    path.setAttribute('d', cells.map(([x, y]) => `M${x} ${y}h1v1h-1z`).join(''));
    svg.appendChild(path);
  };
  const cells = ROWS.flatMap((row, y) => [...Array(9).keys()].filter((x) => (row >> (8 - x)) & 1).map((x): [number, number] => [x, y]));
  draw('creature-top', cells.filter(([, y]) => y < 3));
  draw('creature-body', cells.filter(([, y]) => y >= 3));
  draw('creature-eyes', [[3, EYES], [5, EYES]]);
  return svg;
}
