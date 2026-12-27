// The zrowui Sliders mark (three tactile ceramic faders: coral, ice blue, mint).
const NS = 'http://www.w3.org/2000/svg';

function rect(x: number, y: number, w: number, h: number, rx: number, fill: string): SVGRectElement {
  const r = document.createElementNS(NS, 'rect');
  r.setAttribute('x', String(x));
  r.setAttribute('y', String(y));
  r.setAttribute('width', String(w));
  r.setAttribute('height', String(h));
  r.setAttribute('rx', String(rx));
  r.setAttribute('fill', fill);
  return r;
}

export function brandMark(cls = 'brand-mark'): SVGSVGElement {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 64 64');
  svg.setAttribute('width', '18');
  svg.setAttribute('height', '18');
  svg.setAttribute('class', cls);
  svg.setAttribute('aria-hidden', 'true');
  svg.append(
    // Left slider: coral
    rect(11, 6, 8, 52, 4, '#3a425b'),
    rect(11, 28, 8, 30, 4, '#fc8048'),
    rect(6, 23, 18, 8, 3, '#fafcff'),
    // Middle slider: ice blue
    rect(28, 6, 8, 52, 4, '#3a425b'),
    rect(28, 16, 8, 42, 4, '#4eb2ff'),
    rect(23, 11, 18, 8, 3, '#fafcff'),
    // Right slider: mint
    rect(45, 6, 8, 52, 4, '#3a425b'),
    rect(45, 39, 8, 19, 4, '#58e2b0'),
    rect(40, 34, 18, 8, 3, '#fafcff'),
  );
  return svg;
}
