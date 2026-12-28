import { feel } from '../audio/feel';
import { WasmCommand } from '../wasm/abi';
import { liveMark } from '../shared/live-mark';
import { ZrowuiWasmHost } from '../wasm/host';
import { formatBytes, WALL } from './demo-studio';

/** The scene of tiles without a window around it: the canvas is the block of the page. */
export function mountWall(): HTMLElement {
  const box = document.createElement('div');
  box.className = 'wall';
  const canvas = document.createElement('canvas');
  canvas.className = 'wall-canvas';
  canvas.setAttribute('aria-label', 'Seven tiles that move, drawn live by one zrowui view. Escape, then Tab leaves it.');
  const ime = document.createElement('input');
  ime.className = 'app-ime';
  ime.tabIndex = -1;
  ime.setAttribute('aria-hidden', 'true');
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'clip-btn';
  btn.setAttribute('data-cue', 'none');
  const mark = liveMark(formatBytes(WALL.packed));
  box.append(mark.root, canvas, ime, btn);

  let host: ZrowuiWasmHost | null = null;
  let started = false;
  let runs = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sync = () => {
    btn.textContent = runs ? 'Pause' : 'Play';
    btn.setAttribute('aria-label', runs ? 'Pause the tiles' : 'Play the tiles');
  };
  const fail = () => {
    btn.hidden = true;
    canvas.hidden = true;
    const p = document.createElement('p');
    p.className = 'wall-off';
    p.textContent = 'The live tiles need WebGL 2 or a 2D canvas, and the module of the demo.';
    box.append(p);
  };
  try {
    host = new ZrowuiWasmHost(canvas, ime, {
      pageScrolls: true,
      onTelemetry: (t) => mark.set(t.activity),
      onStatus: (s) => {
        if (s.state === 'missing' || s.state === 'error') fail();
      },
    });
  } catch {
    fail();
    return box;
  }
  const start = async () => {
    started = true;
    if (await host?.load(WALL.url, true)) host?.sendCommand(WasmCommand.SetScene, WALL.scene);
  };
  host.hold('away');
  btn.addEventListener('click', (ev) => {
    feel.play('pick', feel.panFromEvent(ev));
    runs = !runs;
    if (runs) {
      host?.release('visitor');
      if (!started) void start();
    } else host?.hold('visitor');
    sync();
  });
  document.addEventListener('visibilitychange', () => (document.hidden ? host?.hold('hidden') : host?.release('hidden')));
  new IntersectionObserver(
    ([e]) => {
      if (!e.isIntersecting) return host?.hold('away');
      host?.release('away');
      if (runs && !started) void start();
    },
    { rootMargin: '120px' },
  ).observe(box);
  sync();
  return box;
}
