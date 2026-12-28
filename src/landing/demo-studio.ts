import { WasmCommand } from '../wasm/abi';
import { ZrowuiWasmHost, type HostActivity, type HostStatus, type WasmTelemetry } from '../wasm/host';
import { feel } from '../audio/feel';
import { asset } from '../shared/asset';
import { icons } from '../shared/icons';
import { liveMark } from '../shared/live-mark';
import measured from './measured.json';

/** A window with an app in it. */
interface Slide {
  name: string;
  /** What is in the window, for the words of the window itself. */
  app: string;
  url: string;
  /** Bytes a visitor downloads when the server compresses with Brotli. */
  packed: number;
  /** The scene of the gallery module; zrow3 has none. */
  scene?: number;
  note?: string;
  /** The app is not out yet: a mark beside its name, and these words below. */
  soon?: string;
}

const GALLERY = { url: asset('wasm/zrowui_demo.wasm'), packed: measured.wasm.gallery.brotli };

const SLIDES: Slide[] = [
  { name: 'Workbench', app: 'zrow3', url: asset('wasm/zrow3_workbench.wasm'), packed: measured.wasm.zrow3.brotli, soon: 'zrow3 is our own app, still in the works and not released. This is its real interface, with made-up data.' },
  { name: 'Million rows', app: 'Long list', ...GALLERY, scene: 2, note: 'Press 1M, then End, and scroll. The header counts the rows that exist.' },
  {
    name: 'Any look',
    app: 'Five UI kits',
    ...GALLERY,
    scene: 5,
    note: 'Five controls in the look of five popular kits. Touch one to read its Blood code, then change the kit.',
  },
];
export const SHADER_LAB: Slide = { name: 'Shader demos', app: 'Shader demos', ...GALLERY, scene: 4 };
export const STUDIO: Slide = { name: 'Studio', app: 'One view, four pages', ...GALLERY, scene: 6 };
/** The gallery module and its scene of tiles, for `mountWall`. */
export const WALL = { ...GALLERY, scene: 7 };
const LIST = 1;

interface Shortcut {
  label: string;
  code: string;
  mods: { meta: true; shift?: boolean };
}

const SHORTCUTS: Shortcut[] = [
  { label: 'Every command', code: 'KeyK', mods: { meta: true } },
  { label: 'Go to file', code: 'KeyP', mods: { meta: true } },
  { label: 'Search in files', code: 'KeyF', mods: { meta: true, shift: true } },
  { label: 'Split the pane', code: 'Backslash', mods: { meta: true } },
  { label: 'Hide the sidebar', code: 'KeyB', mods: { meta: true } },
];

const isMac = /Mac|iPhone|iPad/.test(navigator.platform);

function keyCaps(s: Shortcut): string {
  const key = s.code === 'Backslash' ? '\\' : s.code.slice(3);
  if (isMac) return `${s.mods.shift ? '⇧' : ''}⌘${key}`;
  return `Ctrl ${s.mods.shift ? 'Shift ' : ''}${key}`;
}

export function formatBytes(bytes: number): string {
  const mib = bytes / (1024 * 1024);
  return mib >= 1 ? `${mib.toFixed(1)} MiB` : `${Math.round(bytes / 1024)} KiB`;
}

const ACTIVITY_TEXT: Record<HostActivity, string> = {
  empty: 'Stopped, memory released',
  drawing: 'Drawing',
  asleep: 'At rest, nothing is drawn',
  held: 'Paused',
};

const MIN_W = 320;
const MIN_H = 240;
const SIZES: { label: string; w: number }[] = [
  { label: 'Phone', w: 390 },
  { label: 'Tablet', w: 820 },
  { label: 'Full width', w: Infinity },
];

function button(cls: string, html: string, onClick: (ev: MouseEvent) => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = cls;
  b.innerHTML = html;
  b.setAttribute('data-cue', 'none');
  b.addEventListener('click', onClick);
  return b;
}

function div(cls: string, ...kids: Node[]): HTMLDivElement {
  const el = document.createElement('div');
  el.className = cls;
  el.append(...kids);
  return el;
}

export interface DemoWindow {
  root: HTMLElement;
  /** Only the window in front of the visitor runs. The others keep their state and rest. */
  setFront(front: boolean): void;
  run(): void;
}

export function mountWindow(slide: Slide): DemoWindow {
  const zrow3 = slide.scene === undefined;
  let dark = true;
  /** The visitor wants it to run; false after Stop. On a phone it waits for a press. */
  let wanted = !window.matchMedia('(max-width: 720px)').matches;
  let started = false;

  const win = div('app-window');
  const stopLight = button('light light-stop', '', () => stop());
  const pauseLight = button('light light-pause', '', () => togglePause());
  const wideLight = button('light light-wide', '', () => setWidth(win.offsetWidth >= maxWidth() - 1 ? 820 : Infinity));
  stopLight.setAttribute('aria-label', 'Stop the demo and free its memory');
  pauseLight.setAttribute('aria-label', 'Pause the demo');
  wideLight.setAttribute('aria-label', 'Switch between full width and a smaller window');
  for (const l of [stopLight, pauseLight, wideLight]) l.title = l.getAttribute('aria-label') ?? '';

  const title = document.createElement('p');
  title.className = 'app-title';
  title.textContent = slide.app;
  if (slide.soon) title.insertAdjacentHTML('beforeend', '<span class="app-soon">Not released yet</span>');
  const themeBtn = button('quiet-btn', '', (ev) => {
    dark = !dark;
    feel.play(dark ? 'switch-off' : 'switch-on', feel.panFromEvent(ev));
    host?.sendCommand(WasmCommand.SetTheme, dark ? 0 : 1);
    sync();
  });
  const head = div('app-head', div('lights', stopLight, pauseLight, wideLight), title, themeBtn);

  const canvas = document.createElement('canvas');
  canvas.className = 'app-canvas';
  canvas.setAttribute('aria-label', `${slide.app}, a live app drawn by zrowui. Escape, then Tab leaves it.`);
  const ime = document.createElement('input');
  ime.type = 'text';
  ime.className = 'app-ime';
  ime.autocomplete = 'off';
  ime.tabIndex = -1;
  ime.setAttribute('aria-hidden', 'true');

  const veilText = document.createElement('p');
  const veilBtn = button('btn-primary', '', () => run());
  const veil = div('app-veil', veilText, veilBtn);
  const stage = div('app-stage', canvas, ime, veil);

  const grips = (['left', 'right', 'bottom', 'corner'] as const).map((side) => {
    const g = div(`grip grip-${side}`);
    if (side === 'right' || side === 'bottom') {
      g.tabIndex = 0;
      g.setAttribute('role', 'separator');
      g.setAttribute('aria-orientation', side === 'right' ? 'vertical' : 'horizontal');
      g.setAttribute('aria-valuenow', '100');
      g.setAttribute('aria-label', side === 'right' ? 'Width of the window, arrow keys change it' : 'Height of the window, arrow keys change it');
      g.addEventListener('keydown', (e) => {
        const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 40 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -40 : 0;
        if (!step) return;
        e.preventDefault();
        if (side === 'right') setWidth(win.offsetWidth + step);
        else setHeight(win.offsetHeight + step);
      });
    }
    g.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      g.setPointerCapture(e.pointerId);
      const from = { x: e.clientX, y: e.clientY, w: win.offsetWidth, h: win.offsetHeight };
      win.classList.add('is-sizing');
      const move = (m: PointerEvent) => {
        // The window is centred: both sides move, so the side under the hand moves half as far.
        const dx = (m.clientX - from.x) * 2;
        if (side !== 'bottom') setWidth(from.w + (side === 'left' ? -dx : dx));
        if (side === 'bottom' || side === 'corner') setHeight(from.h + m.clientY - from.y);
      };
      const end = () => {
        win.classList.remove('is-sizing');
        g.removeEventListener('pointermove', move);
        g.removeEventListener('pointerup', end);
        g.removeEventListener('pointercancel', end);
      };
      g.addEventListener('pointermove', move);
      g.addEventListener('pointerup', end);
      g.addEventListener('pointercancel', end);
    });
    return g;
  });
  const mark = liveMark(formatBytes(slide.packed));
  win.append(mark.root, head, stage, ...grips);
  const room = div('app-room', win);

  // What it costs right now, and what can be done with it.
  const readout = document.createElement('p');
  readout.className = 'app-readout';
  const pauseBtn = button('quiet-btn', '', () => togglePause());
  const stopBtn = button('quiet-btn', '', () => (wanted ? stop() : run()));
  const sizes = div('app-sizes');
  const sizeBtns = SIZES.map((s) => {
    const b = button('quiet-btn', s.label, (ev) => {
      feel.play('pick', feel.panFromEvent(ev));
      setWidth(s.w);
    });
    sizes.appendChild(b);
    return b;
  });
  const foot = div('app-foot', readout, div('app-controls', sizes, pauseBtn, stopBtn));

  const actions = div('app-actions');
  if (zrow3) {
    for (const s of SHORTCUTS) {
      actions.append(
        button('try-btn', `${s.label} <kbd>${keyCaps(s)}</kbd>`, (ev) => {
          feel.play('pick', feel.panFromEvent(ev));
          if (!wanted || !started) run();
          else if (host?.isHeldBy('visitor')) togglePause();
          canvas.focus({ preventScroll: true });
          host?.pressKey(s.code, s.mods);
        }),
      );
    }
  } else if (slide.note) {
    const p = document.createElement('p');
    p.textContent = slide.note;
    actions.append(p);
  }
  const root = div('slide', room, foot, ...(actions.childNodes.length ? [actions] : []));
  if (slide.soon) {
    const p = document.createElement('p');
    p.className = 'app-about';
    p.textContent = slide.soon;
    root.append(p);
  }

  function maxWidth(): number {
    return room.clientWidth;
  }
  function setWidth(w: number): void {
    const next = Math.max(Math.min(MIN_W, maxWidth()), Math.min(maxWidth(), w));
    win.style.width = next >= maxWidth() - 1 ? '100%' : `${Math.round(next)}px`;
    syncSizes();
  }
  function setHeight(h: number): void {
    const next = Math.max(MIN_H, h);
    win.style.height = next >= room.clientHeight - 1 ? '100%' : `${Math.round(next)}px`;
    grips[2].setAttribute('aria-valuenow', String(Math.round((100 * next) / room.clientHeight)));
  }
  function syncSizes(): void {
    const w = win.offsetWidth;
    // In percent of the room there is.
    grips[1].setAttribute('aria-valuenow', String(Math.round((100 * w) / Math.max(1, maxWidth()))));
    SIZES.forEach((s, i) => sizeBtns[i].setAttribute('aria-pressed', String(Math.abs(Math.min(s.w, maxWidth()) - w) < 2)));
  }

  let last: WasmTelemetry | null = null;
  function syncReadout(): void {
    const activity = last?.activity ?? 'empty';
    root.dataset.activity = activity;
    mark.set(activity);
    if (last && activity !== 'held' && last.fps > 0) {
      const each = last.frameMs > 0 ? `, ${last.frameMs.toFixed(1)} ms each` : '';
      readout.textContent = `${last.fps} ${last.fps === 1 ? 'frame' : 'frames'} in the last second${each}`;
    } else {
      readout.textContent = ACTIVITY_TEXT[activity];
    }
  }

  function sync(): void {
    themeBtn.innerHTML = dark ? icons.moon() : icons.sun();
    themeBtn.setAttribute('aria-label', dark ? 'Light theme' : 'Dark theme');
    themeBtn.title = themeBtn.getAttribute('aria-label') ?? '';
    pauseBtn.textContent = host?.isHeldBy('visitor') ? 'Resume' : 'Pause';
    pauseBtn.disabled = !wanted;
    pauseLight.disabled = !wanted;
    stopBtn.textContent = wanted ? 'Stop' : 'Start';
    syncSizes();
    syncReadout();
  }

  function onStatus(s: HostStatus): void {
    veil.hidden = s.state === 'ready';
    veilBtn.hidden = s.state === 'loading';
    if (s.state === 'loading') {
      veilText.textContent = `Loading ${slide.app}, ${formatBytes(slide.packed)}`;
    } else if (s.state === 'missing') {
      veilText.textContent = `The module of ${slide.app} is not on this server.`;
      veilBtn.textContent = 'Try again';
    } else if (s.state === 'error') {
      veilText.textContent = `The demo stopped: ${s.message}`;
      veilBtn.textContent = 'Start again';
    }
  }

  let host: ZrowuiWasmHost | null = null;
  try {
    host = new ZrowuiWasmHost(canvas, ime, {
      onStatus,
      onTelemetry: (t) => {
        last = t;
        syncReadout();
      },
    });
  } catch {
    onStatus({ state: 'error', url: '', message: 'this browser gives no WebGL2 and no 2D canvas.' });
    veilBtn.hidden = true;
  }

  function showStart(): void {
    veil.hidden = false;
    veilBtn.hidden = false;
    veilText.textContent = `Stopped. ${formatBytes(slide.packed)} to load, once.`;
    veilBtn.textContent = 'Start the demo';
  }

  async function start(): Promise<void> {
    if (!host) return;
    started = true;
    const ok = await host.load(slide.url, dark, zrow3);
    if (ok && slide.scene !== undefined) host.sendCommand(WasmCommand.SetScene, slide.scene);
    sync();
  }
  function run(): void {
    wanted = true;
    host?.release('visitor');
    void start();
    sync();
  }
  function stop(): void {
    wanted = false;
    started = false;
    host?.release('visitor');
    host?.unload();
    showStart();
    sync();
  }
  function togglePause(): void {
    if (!host || !wanted) return;
    if (host.isHeldBy('visitor')) host.release('visitor');
    else host.hold('visitor');
    sync();
  }

  host?.hold('away');
  const onVisibility = () => (document.hidden ? host?.hold('hidden') : host?.release('hidden'));
  document.addEventListener('visibilitychange', onVisibility);
  onVisibility();
  new ResizeObserver(syncSizes).observe(room);
  if (wanted) {
    // Its turn has not come: an empty window, without a word about loading.
    veilBtn.hidden = true;
  } else {
    showStart();
  }
  sync();

  let settle = 0;
  return {
    root,
    run,
    setFront(front) {
      window.clearTimeout(settle);
      if (!front) {
        if (root.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
        host?.hold('away');
        return;
      }
      host?.release('away');
      // Who only passes by on the way down downloads nothing.
      if (wanted && !started) settle = window.setTimeout(() => void start(), 180);
    },
  };
}

export interface DemoStudio {
  /** Scrolls to the long list. */
  showList(): void;
}

/**
 * The slider of live apps. The section is taller than the screen and its content stays in place, so scrolling the page turns the slides.
 * The names above are links to their places.
 */
export function mountDemoStudio(section: HTMLElement): DemoStudio {
  const windows = SLIDES.map(mountWindow);
  const track = div('track', ...windows.map((w) => w.root));
  const names = SLIDES.map((s, i) =>
    button('slide-name', `<span>${s.name}</span><i></i>`, (ev) => {
      feel.play('pick', feel.panFromEvent(ev));
      goTo(i);
    }),
  );
  const nav = div('slide-names', ...names);
  nav.setAttribute('role', 'group');
  nav.setAttribute('aria-label', 'Live demos');
  section.append(div('pin', nav, div('track-view', track)));
  section.style.setProperty('--slides', String(SLIDES.length));

  /** How far one slide lasts, in pixels of scrolling. */
  const span = () => (section.offsetHeight - window.innerHeight) / SLIDES.length;
  const top = () => section.getBoundingClientRect().top + window.scrollY;
  function goTo(i: number, behavior: ScrollBehavior = 'auto'): void {
    // A little into the slide, so that a touch of the wheel does not turn it back.
    window.scrollTo({ top: Math.round(top() + span() * (i === 0 ? 0 : i + 0.25)), behavior });
  }

  let at = -1;
  let near = false;
  function place(): void {
    const s = Math.max(0, (window.scrollY - top()) / Math.max(1, span()));
    const next = Math.min(SLIDES.length - 1, Math.floor(s));
    names[next].style.setProperty('--gone', Math.min(1, s - next).toFixed(3));
    if (next === at) return;
    at = next;
    track.style.transform = `translateX(${-100 * at}%)`;
    names.forEach((n, i) => (i === at ? n.setAttribute('aria-current', 'true') : n.removeAttribute('aria-current')));
    windows.forEach((w, i) => {
      w.root.inert = i !== at;
      w.setFront(near && i === at);
    });
  }
  let queued = false;
  const later = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      place();
    });
  };
  window.addEventListener('scroll', later, { passive: true });
  window.addEventListener('resize', later);
  place();
  new IntersectionObserver(([e]) => {
    near = e.isIntersecting;
    windows[at].setFront(near);
  }).observe(section);

  if (new URLSearchParams(window.location.search).get('demo') === 'list') requestAnimationFrame(() => goTo(LIST, 'instant'));
  return { showList: () => goTo(LIST) };
}
