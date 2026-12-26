import { WasmCommand } from '../wasm/abi';
import { ZrowuiWasmHost, type HostActivity, type HostStatus, type WasmTelemetry } from '../wasm/host';
import { feel } from '../audio/feel';
import { icons } from '../shared/icons';
import measured from './measured.json';

type AppId = 'zrow3' | 'gallery';

interface DemoApp {
  label: string;
  url: string;
  /** Bytes a visitor downloads when the server compresses with Brotli. */
  packed: number;
  note: string;
}

const APPS: Record<AppId, DemoApp> = {
  zrow3: {
    label: 'zrow3',
    url: './wasm/zrow3_workbench.wasm',
    packed: measured.wasm.zrow3.brotli,
    note: 'zrow3 is a desktop workbench for coding agents. This window runs its interface packages with sample sessions held in memory.',
  },
  gallery: {
    label: 'Components',
    url: './wasm/zrowui_demo.wasm',
    packed: measured.wasm.gallery.brotli,
    note: 'Controls, layout, a long list and text input, written with the engine alone.',
  },
};

const SCENE_COUNT = 4;
export const LIST_SCENE = 2;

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
const MIN_H = 380;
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

export interface DemoStudio {
  /** Brings a scene of the gallery to the window and scrolls to it. */
  showScene(scene: number): void;
}

/**
 * The window with a live app in it. One module at a time: the one that is left is freed, and nothing runs while the window is out of
 * sight, paused or stopped.
 */
export function mountDemoStudio(container: HTMLElement): DemoStudio {
  const params = new URLSearchParams(window.location.search);
  let app: AppId = params.has('scene') || params.get('demo') === 'gallery' ? 'gallery' : 'zrow3';
  let scene = Math.min(SCENE_COUNT - 1, Math.max(0, Number.parseInt(params.get('scene') ?? '0', 10) || 0));
  let dark = true;
  /** The visitor wants it to run; false after Stop. */
  let wanted = !window.matchMedia('(max-width: 720px)').matches;
  let started = false;

  // The window.
  const win = div('app-window');
  const lights = div('lights');
  const stopLight = button('light light-stop', '', () => stop());
  const pauseLight = button('light light-pause', '', () => togglePause());
  const wideLight = button('light light-wide', '', () => setWidth(win.offsetWidth >= maxWidth() - 1 ? 820 : Infinity));
  stopLight.setAttribute('aria-label', 'Stop the demo and free its memory');
  pauseLight.setAttribute('aria-label', 'Pause the demo');
  wideLight.setAttribute('aria-label', 'Switch between full width and a smaller window');
  for (const l of [stopLight, pauseLight, wideLight]) l.title = l.getAttribute('aria-label') ?? '';
  lights.append(stopLight, pauseLight, wideLight);

  const tabs = div('app-tabs');
  tabs.setAttribute('role', 'group');
  tabs.setAttribute('aria-label', 'App in the window');
  const tabOf = new Map<AppId, HTMLButtonElement>();
  for (const id of Object.keys(APPS) as AppId[]) {
    const b = button('app-tab', APPS[id].label, (ev) => {
      feel.play('pick', feel.panFromEvent(ev));
      open(id);
    });
    tabOf.set(id, b);
    tabs.appendChild(b);
  }

  const themeBtn = button('quiet-btn', '', (ev) => {
    dark = !dark;
    feel.play(dark ? 'switch-off' : 'switch-on', feel.panFromEvent(ev));
    host?.sendCommand(WasmCommand.SetTheme, dark ? 0 : 1);
    sync();
  });
  const head = div('app-head', lights, tabs, themeBtn);

  const canvas = document.createElement('canvas');
  canvas.className = 'app-canvas';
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
      g.setAttribute('aria-label', side === 'right' ? 'Width of the window, arrow keys change it' : 'Height of the window, arrow keys change it');
      g.addEventListener('keydown', (e) => {
        const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 40 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -40 : 0;
        if (!step) return;
        e.preventDefault();
        if (side === 'right') setWidth(win.offsetWidth + step);
        else setHeight(stage.offsetHeight + step);
      });
    }
    g.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      g.setPointerCapture(e.pointerId);
      const from = { x: e.clientX, y: e.clientY, w: win.offsetWidth, h: stage.offsetHeight };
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
  win.append(head, stage, ...grips);

  // What can be done with it, and what it costs right now.
  const actions = div('app-actions');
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
  const note = document.createElement('p');
  note.className = 'app-note';
  container.append(win, foot, actions, note);

  function maxWidth(): number {
    return container.clientWidth;
  }
  function setWidth(w: number): void {
    const next = Math.max(Math.min(MIN_W, maxWidth()), Math.min(maxWidth(), w));
    win.style.width = next >= maxWidth() - 1 ? '100%' : `${Math.round(next)}px`;
    syncSizes();
  }
  function setHeight(h: number): void {
    stage.style.height = `${Math.round(Math.max(MIN_H, Math.min(window.innerHeight * 1.2, h)))}px`;
  }
  function syncSizes(): void {
    const w = win.offsetWidth;
    SIZES.forEach((s, i) => sizeBtns[i].setAttribute('aria-pressed', String(Math.abs(Math.min(s.w, maxWidth()) - w) < 2)));
  }

  let last: WasmTelemetry | null = null;
  function syncReadout(): void {
    const activity = last?.activity ?? 'empty';
    win.dataset.activity = activity;
    if (last && activity !== 'held' && last.fps > 0) {
      const each = last.frameMs > 0 ? `, ${last.frameMs.toFixed(1)} ms each` : '';
      readout.textContent = `${last.fps} ${last.fps === 1 ? 'frame' : 'frames'} in the last second${each}`;
    } else {
      readout.textContent = ACTIVITY_TEXT[activity];
    }
  }

  function sync(): void {
    for (const [id, b] of tabOf) b.setAttribute('aria-pressed', String(id === app));
    canvas.setAttribute('aria-label', `${APPS[app].label}, a live app drawn by zrowui. Escape, then Tab leaves it.`);
    themeBtn.innerHTML = dark ? icons.moon() : icons.sun();
    themeBtn.setAttribute('aria-label', dark ? 'Light theme' : 'Dark theme');
    themeBtn.title = themeBtn.getAttribute('aria-label') ?? '';
    const paused = host?.isHeldBy('visitor') ?? false;
    pauseBtn.textContent = paused ? 'Resume' : 'Pause';
    pauseBtn.disabled = !wanted;
    pauseLight.disabled = !wanted;
    stopBtn.textContent = wanted ? 'Stop' : 'Start';
    note.textContent = APPS[app].note;

    actions.textContent = '';
    // The scenes have their own tabs inside the window.
    actions.hidden = app === 'gallery';
    if (app === 'zrow3') {
      for (const s of SHORTCUTS) {
        const b = button('try-btn', `${s.label} <kbd>${keyCaps(s)}</kbd>`, (ev) => {
          feel.play('pick', feel.panFromEvent(ev));
          ensureRunning();
          canvas.focus({ preventScroll: true });
          host?.pressKey(s.code, s.mods);
        });
        actions.appendChild(b);
      }
    }
    syncSizes();
    syncReadout();
  }

  function onStatus(s: HostStatus): void {
    veil.hidden = s.state === 'ready';
    veilBtn.hidden = s.state === 'loading';
    if (s.state === 'loading') {
      veilText.textContent = `Loading ${APPS[app].label}, ${formatBytes(APPS[app].packed)}`;
    } else if (s.state === 'missing') {
      veilText.textContent = `The module of ${APPS[app].label} is not on this server.`;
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
    veilText.textContent = `${APPS[app].label} is stopped. It is ${formatBytes(APPS[app].packed)} to load, once.`;
    veilBtn.textContent = `Start ${APPS[app].label}`;
  }

  async function start(): Promise<void> {
    if (!host) return;
    started = true;
    const ok = await host.load(APPS[app].url, dark, app === 'zrow3');
    if (ok && app === 'gallery') host.sendCommand(WasmCommand.SetScene, scene);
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
  function ensureRunning(): void {
    if (!wanted || !started) run();
    else if (host?.isHeldBy('visitor')) togglePause();
  }
  function open(id: AppId): void {
    if (id === app) return;
    app = id;
    run();
  }

  // Loads when the window is near, runs only while it is seen.
  host?.hold('away');
  new IntersectionObserver(
    ([entry]) => {
      if (entry.isIntersecting) {
        if (wanted && !started) void start();
        host?.release('away');
      } else {
        host?.hold('away');
      }
    },
    { rootMargin: '80px' },
  ).observe(win);
  const onVisibility = () => (document.hidden ? host?.hold('hidden') : host?.release('hidden'));
  document.addEventListener('visibilitychange', onVisibility);
  onVisibility();
  new ResizeObserver(syncSizes).observe(container);

  if (!wanted) showStart();
  else veil.hidden = true;
  sync();

  return {
    showScene(next: number): void {
      scene = next;
      container.scrollIntoView({ block: 'start' });
      if (app === 'gallery' && started) {
        ensureRunning();
        host?.sendCommand(WasmCommand.SetScene, next);
        sync();
      } else {
        app = 'gallery';
        run();
      }
    },
  };
}
