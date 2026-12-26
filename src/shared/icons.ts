// Crisp geometric inline SVG icons (16x16 viewBox, 1.5px stroke, zero emoji).

function svg(body: string, cls = 'icon'): string {
  return `<svg class="${cls}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

export const icons = {
  copy: () => svg('<rect x="5.5" y="5.5" width="8" height="8" rx="1.5"/><path d="M10.5 5.5V3.5A1.5 1.5 0 0 0 9 2H3.5A1.5 1.5 0 0 0 2 3.5V9a1.5 1.5 0 0 0 1.5 1.5h2"/>'),
  check: () => svg('<path d="M3 8.5 6.5 12 13 4.5"/>'),
  play: () => svg('<path d="M4.5 3.25 12.5 8l-8 4.75z" fill="currentColor" stroke="none"/>'),
  pause: () => svg('<rect x="4" y="3" width="3" height="10" rx="0.6" fill="currentColor" stroke="none"/><rect x="9" y="3" width="3" height="10" rx="0.6" fill="currentColor" stroke="none"/>'),
  replay: () => svg('<path d="M3.2 8a4.8 4.8 0 1 0 1.4-3.4L3 6.2"/><path d="M3 2.8v3.4h3.4"/>'),
  volumeOn: () => svg('<path d="M3 6h2.6L9 3v10L5.6 10H3z"/><path d="M11.5 5.5a3.5 3.5 0 0 1 0 5"/><path d="M13.2 3.8a6 6 0 0 1 0 8.4"/>'),
  volumeMin: () => svg('<path d="M3 6h2.6L9 3v10L5.6 10H3z"/><path d="M11.6 5.8a3.2 3.2 0 0 1 0 4.4"/>'),
  volumeOff: () => svg('<path d="M3 6h2.6L9 3v10L5.6 10H3z"/><path d="M11.5 6.2 14.5 9.8M14.5 6.2 11.5 9.8"/>'),
  arrowDown: () => svg('<path d="M8 2.8v10.4M4.2 9.4 8 13.2l3.8-3.8"/>'),
  arrowRight: () => svg('<path d="M3 8h10M9.2 4.2 13 8l-3.8 3.8"/>'),
  external: () => svg('<path d="M6.5 3.5h6v6M12.5 3.5l-7 7"/><path d="M11.5 9.5v3a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1h3"/>'),
  search: () => svg('<circle cx="7" cy="7" r="4.2"/><path d="M10.2 10.2 13.5 13.5"/>'),
  menu: () => svg('<path d="M2.5 4h11M2.5 8h11M2.5 12h11"/>'),
  sun: () => svg('<circle cx="8" cy="8" r="2.8"/><path d="M8 1.8v1.4M8 12.8v1.4M1.8 8h1.4M12.8 8h1.4M3.6 3.6l1 1M11.4 11.4l1 1M12.4 3.6l-1 1M4.6 11.4l-1 1"/>'),
  moon: () => svg('<path d="M12.5 9.6A5 5 0 0 1 6.4 3.5a5.2 5.2 0 1 0 6.1 6.1z"/>'),
};
