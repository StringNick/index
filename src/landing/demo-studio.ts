import { WasmCommand } from '../wasm/abi';
import { ZrowuiWasmHost, type HostStatus, type WasmTelemetry } from '../wasm/host';
import { feel } from '../audio/feel';
import { icons } from '../shared/icons';

type AppId = 'demo' | 'workbench';
type ChromeId = 'macos' | 'linux' | 'browser';

const APP_META: Record<AppId, { label: string; url: string; title: string; buildHint: string }> = {
  demo: {
    label: 'zrowui-blood',
    url: './wasm/zrowui_demo.wasm',
    title: 'zrowui-blood — Pure Blood Gallery',
    buildHint: 'Place compiled zrowui_demo.wasm at public/wasm/zrowui_demo.wasm',
  },
  workbench: {
    label: 'zrow3 Workbench',
    url: './wasm/zrow3_workbench.wasm',
    title: 'zrow3 — Mock Desktop Workbench',
    buildHint: 'Place compiled zrow3_workbench.wasm at public/wasm/zrow3_workbench.wasm',
  },
};

const DEMO_SCENES = [
  { id: 0, label: 'Controls & Springs' },
  { id: 1, label: 'Flex Layout' },
  { id: 2, label: 'Virtual List 10K' },
  { id: 3, label: 'Input & Vectors' },
];

function formatBytes(bytes: number): string {
  if (bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MiB`;
}

export function mountDemoStudio(container: HTMLElement): () => void {
  let activeApp: AppId = 'demo';
  let activeScene = 0;
  try {
    const params = new URLSearchParams(window.location.search);
    const demoParam = params.get('demo');
    if (demoParam === 'zrow3' || demoParam === 'workbench') activeApp = 'workbench';
    const q = params.get('scene');
    if (q !== null) {
      const parsed = Number.parseInt(q, 10);
      if (parsed >= 0 && parsed < DEMO_SCENES.length) activeScene = parsed;
    }
  } catch {
    // ignore URL parse errors
  }
  let activeChrome: ChromeId = 'macos';
  let darkTheme = true;

  const toolbar = document.createElement('div');
  toolbar.className = 'wasm-toolbar';

  const appGroup = document.createElement('div');
  appGroup.className = 'seg-group';
  appGroup.setAttribute('role', 'group');
  appGroup.setAttribute('aria-label', 'WASM application');

  const appBtns = new Map<AppId, HTMLButtonElement>();
  for (const id of ['demo', 'workbench'] as AppId[]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'seg-btn';
    b.textContent = APP_META[id].label;
    b.setAttribute('data-cue', 'none');
    b.setAttribute('aria-pressed', String(id === activeApp));
    b.addEventListener('click', (ev) => {
      if (id === activeApp) return;
      activeApp = id;
      feel.play('pick', feel.panFromEvent(ev));
      updateControls();
      void loadActive();
    });
    appBtns.set(id, b);
    appGroup.appendChild(b);
  }

  const rightControls = document.createElement('div');
  rightControls.className = 'wasm-toolbar-group';

  const chromeGroup = document.createElement('div');
  chromeGroup.className = 'seg-group';
  chromeGroup.setAttribute('role', 'group');
  chromeGroup.setAttribute('aria-label', 'Window frame');
  const chromeBtns = new Map<ChromeId, HTMLButtonElement>();
  for (const [id, label] of [
    ['macos', 'macOS'],
    ['linux', 'Linux'],
    ['browser', 'Browser'],
  ] as [ChromeId, string][]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'seg-btn';
    b.textContent = label;
    b.setAttribute('data-cue', 'none');
    b.setAttribute('aria-pressed', String(id === activeChrome));
    b.addEventListener('click', (ev) => {
      activeChrome = id;
      feel.play('pick', feel.panFromEvent(ev));
      renderChrome();
    });
    chromeBtns.set(id, b);
    chromeGroup.appendChild(b);
  }

  const themeBtn = document.createElement('button');
  themeBtn.type = 'button';
  themeBtn.className = 'seg-btn';
  themeBtn.style.border = '1px solid var(--rule)';
  themeBtn.style.background = 'var(--bg-inset)';
  themeBtn.setAttribute('data-cue', 'none');
  const renderThemeBtn = () => {
    themeBtn.innerHTML = darkTheme ? `${icons.moon()}<span>Dark</span>` : `${icons.sun()}<span>Light</span>`;
    themeBtn.setAttribute('aria-label', `Switch WASM demo theme. Currently ${darkTheme ? 'dark' : 'light'}.`);
  };
  themeBtn.addEventListener('click', (ev) => {
    darkTheme = !darkTheme;
    feel.play(darkTheme ? 'switch-off' : 'switch-on', feel.panFromEvent(ev));
    renderThemeBtn();
    host?.sendCommand(WasmCommand.SetTheme, darkTheme ? 0 : 1);
  });
  renderThemeBtn();

  rightControls.appendChild(chromeGroup);
  rightControls.appendChild(themeBtn);
  toolbar.appendChild(appGroup);
  toolbar.appendChild(rightControls);

  // Scene bar (for zrowui_demo.wasm)
  const sceneBar = document.createElement('div');
  sceneBar.className = 'scene-bar';
  const sceneGroup = document.createElement('div');
  sceneGroup.className = 'seg-group';
  sceneGroup.setAttribute('role', 'tablist');
  sceneGroup.setAttribute('aria-label', 'Demo scenes');
  const sceneBtns: HTMLButtonElement[] = [];
  for (const sc of DEMO_SCENES) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'seg-btn';
    b.setAttribute('role', 'tab');
    b.setAttribute('data-cue', 'none');
    b.textContent = sc.label;
    b.setAttribute('aria-selected', String(sc.id === activeScene));
    b.addEventListener('click', (ev) => {
      activeScene = sc.id;
      feel.play('pick', feel.panFromEvent(ev));
      for (let i = 0; i < sceneBtns.length; i++) {
        sceneBtns[i].setAttribute('aria-selected', String(i === activeScene));
      }
      host?.sendCommand(WasmCommand.SetScene, sc.id);
    });
    sceneBtns.push(b);
    sceneGroup.appendChild(b);
  }
  const inputHint = document.createElement('span');
  inputHint.className = 'mono';
  inputHint.style.fontSize = '11px';
  inputHint.style.color = 'var(--ink-muted)';
  inputHint.textContent = 'Pointer, wheel, and keyboard routed directly into WASM';
  sceneBar.appendChild(sceneGroup);
  sceneBar.appendChild(inputHint);

  // OS Frame + Canvas
  const win = document.createElement('div');
  win.className = 'wasm-window';
  win.setAttribute('data-chrome', activeChrome);

  const titlebar = document.createElement('div');
  titlebar.className = 'wasm-titlebar';

  const stage = document.createElement('div');
  stage.className = 'wasm-stage';

  const canvas = document.createElement('canvas');
  canvas.className = 'wasm-canvas';
  canvas.setAttribute('aria-label', 'Live zrowui-blood WebAssembly GPU canvas');

  const imeInput = document.createElement('input');
  imeInput.type = 'text';
  imeInput.className = 'wasm-ime-input';
  imeInput.autocomplete = 'off';
  imeInput.setAttribute('aria-hidden', 'true');

  const overlay = document.createElement('div');
  overlay.className = 'wasm-overlay';
  const ovTitle = document.createElement('p');
  ovTitle.className = 'wasm-overlay-title';
  const ovDesc = document.createElement('p');
  ovDesc.className = 'wasm-overlay-desc';
  const ovCmd = document.createElement('code');
  ovCmd.className = 'wasm-overlay-cmd';
  const ovRetry = document.createElement('button');
  ovRetry.type = 'button';
  ovRetry.className = 'btn-secondary';
  ovRetry.textContent = 'Retry load';
  ovRetry.addEventListener('click', () => {
    void loadActive();
  });
  overlay.appendChild(ovTitle);
  overlay.appendChild(ovDesc);
  overlay.appendChild(ovCmd);
  overlay.appendChild(ovRetry);

  stage.appendChild(canvas);
  stage.appendChild(imeInput);
  stage.appendChild(overlay);

  // Telemetry bar
  const telemetryBar = document.createElement('div');
  telemetryBar.className = 'wasm-telemetry';
  const tItems = document.createElement('div');
  tItems.className = 'wasm-telemetry-items';
  const tBackend = document.createElement('span');
  const tSize = document.createElement('span');
  const tInst = document.createElement('span');
  const tBatch = document.createElement('span');
  const tFrame = document.createElement('span');
  tItems.append(tSize, tInst, tBatch, tFrame);
  telemetryBar.append(tItems, tBackend);

  function setTelemetry(t: WasmTelemetry | null): void {
    const activeBackend = host?.getBackend() ?? 'WebGL2';
    if (!t) {
      tSize.innerHTML = 'WASM <strong>—</strong>';
      tInst.innerHTML = 'Instances <strong>0</strong>';
      tBatch.innerHTML = 'Batches <strong>0</strong>';
      tFrame.innerHTML = 'Frame <strong>—</strong>';
      tBackend.textContent = `${activeBackend} Host`;
      return;
    }
    tSize.innerHTML = `WASM <strong>${formatBytes(t.wasmBytes)}</strong>`;
    tInst.innerHTML = `Instances <strong>${t.instances.toLocaleString()}</strong>`;
    tBatch.innerHTML = `Batches <strong>${t.batches}</strong>`;
    tFrame.innerHTML = `Frame <strong>${t.frameMs.toFixed(2)} ms</strong>`;
    tBackend.textContent = `${t.backend} · ${t.widthPt}×${t.heightPt} @${t.dpr.toFixed(1)}x`;
  }

  function renderChrome(): void {
    win.setAttribute('data-chrome', activeChrome);
    for (const [id, b] of chromeBtns) {
      b.setAttribute('aria-pressed', String(id === activeChrome));
    }
    const meta = APP_META[activeApp];
    titlebar.textContent = '';
    if (activeChrome === 'macos') {
      const lights = document.createElement('div');
      lights.className = 'chrome-lights';
      lights.innerHTML = '<span class="chrome-light close"></span><span class="chrome-light min"></span><span class="chrome-light max"></span>';
      const title = document.createElement('span');
      title.textContent = meta.title;
      const spacer = document.createElement('span');
      spacer.style.width = '44px';
      titlebar.append(lights, title, spacer);
    } else if (activeChrome === 'linux') {
      const title = document.createElement('span');
      title.textContent = `${meta.title} — Wayland / ${host?.getBackend() ?? 'WebGL2'}`;
      const btns = document.createElement('span');
      btns.className = 'chrome-linux-btns';
      btns.textContent = '—  □  ×';
      titlebar.append(title, btns);
    } else {
      const url = document.createElement('span');
      url.className = 'chrome-url';
      url.textContent = `https://zrowui.dev/demo/${activeApp}.wasm`;
      const badge = document.createElement('span');
      badge.className = 'mono';
      badge.style.fontSize = '11px';
      badge.textContent = 'ABI v1';
      titlebar.append(url, badge);
    }
  }

  function updateControls(): void {
    for (const [id, b] of appBtns) {
      b.setAttribute('aria-pressed', String(id === activeApp));
    }
    sceneBar.hidden = activeApp !== 'demo';
    renderChrome();
  }

  function handleStatus(s: HostStatus): void {
    if (s.state === 'ready') {
      overlay.hidden = true;
      tSize.innerHTML = `WASM <strong>${formatBytes(s.wasmBytes)}</strong>`;
      return;
    }
    overlay.hidden = false;
    if (s.state === 'loading') {
      ovTitle.textContent = `Loading ${APP_META[activeApp].label} module...`;
      ovDesc.textContent = `Instantiating WebAssembly binary and binding the 64-byte Instance / 36-byte Batch ${host?.getBackend() ?? 'WebGL2'} host.`;
      ovCmd.hidden = true;
      ovRetry.hidden = true;
    } else if (s.state === 'missing') {
      ovTitle.textContent = `${APP_META[activeApp].label} artifact not built yet`;
      ovDesc.textContent =
        `The ${host?.getBackend() ?? 'WebGL2'} WASM32 runtime host is mounted and ready. Once the module artifact exists at the path below, this canvas boots immediately with zero page changes.`;
      ovCmd.hidden = false;
      ovCmd.textContent = APP_META[activeApp].buildHint;
      ovRetry.hidden = false;
      setTelemetry(null);
    } else if (s.state === 'error') {
      ovTitle.textContent = 'Unable to initialize WASM host';
      ovDesc.textContent = s.message;
      ovCmd.hidden = false;
      ovCmd.textContent = s.url;
      ovRetry.hidden = false;
      setTelemetry(null);
    }
  }

  win.append(titlebar, stage, telemetryBar);
  container.append(toolbar, sceneBar, win);

  let host: ZrowuiWasmHost | null = null;
  try {
    host = new ZrowuiWasmHost(canvas, imeInput, {
      onTelemetry: (t) => setTelemetry(t),
      onStatus: handleStatus,
    });
  } catch (err) {
    handleStatus({
      state: 'error',
      url: APP_META[activeApp].url,
      message: err instanceof Error ? err.message : 'Neither WebGL2 nor Canvas2D context could be created.',
    });
  }
  updateControls();
  setTelemetry(null);

  async function loadActive(): Promise<void> {
    if (!host) return;
    await host.load(APP_META[activeApp].url, darkTheme);
    if (activeApp === 'demo') {
      host.sendCommand(WasmCommand.SetScene, activeScene);
    }
  }

  void loadActive();

  return () => {
    host?.dispose();
  };
}
