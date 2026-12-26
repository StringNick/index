import { feel, MODE_LABELS, type FeelMode } from '../audio/feel';
import { icons } from './icons';
import { highlightCode } from './highlight';

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

export function createCopyButton(getText: string | (() => string), label = 'Copy'): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'copy-btn';
  btn.setAttribute('data-cue', 'none');
  const setLabel = (copied: boolean) => {
    btn.setAttribute('data-copied', copied ? 'true' : 'false');
    btn.innerHTML = copied ? `${icons.check()}<span>Copied</span>` : `${icons.copy()}<span>${label}</span>`;
  };
  setLabel(false);

  let timer = 0;
  btn.addEventListener('click', async (ev) => {
    const text = typeof getText === 'function' ? getText() : getText;
    const ok = await copyText(text);
    if (ok) {
      feel.play('copied', feel.panFromEvent(ev));
      setLabel(true);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setLabel(false), 1600);
    } else {
      feel.play('dead', feel.panFromEvent(ev));
    }
  });
  return btn;
}

export function createCodeBlock(title: string, code: string, lang = 'blood'): HTMLElement {
  const wrap = document.createElement('div');
  wrap.className = 'code-block';
  const head = document.createElement('div');
  head.className = 'code-block-head';
  const span = document.createElement('span');
  span.textContent = title;
  head.appendChild(span);
  head.appendChild(createCopyButton(code));
  const pre = document.createElement('pre');
  const codeEl = document.createElement('code');
  highlightCode(codeEl, code, lang);
  pre.appendChild(codeEl);
  wrap.appendChild(head);
  wrap.appendChild(pre);
  return wrap;
}

function modeIcon(mode: FeelMode): string {
  if (mode === 'more') return icons.volumeOn();
  if (mode === 'minimal') return icons.volumeMin();
  return icons.volumeOff();
}

export function createSoundToggle(cls = 'corner-pill-btn'): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = cls;
  btn.setAttribute('data-cue', 'none');
  const render = (mode: FeelMode) => {
    btn.setAttribute('aria-label', `Sound feedback: ${MODE_LABELS[mode]}. Click to cycle.`);
    btn.setAttribute('title', `Sound: ${MODE_LABELS[mode]} (More / Min / Off)`);
    btn.innerHTML = `${modeIcon(mode)}<span>${MODE_LABELS[mode]}</span>`;
  };
  render(feel.getMode());
  feel.subscribe(render);
  btn.addEventListener('click', () => {
    feel.cycleMode();
  });
  return btn;
}

/** Delegated tactile sound wiring matching zrowui_feel cue discipline. */
export function bindFeelDelegation(root: HTMLElement): () => void {
  const onPointerOver = (ev: PointerEvent) => {
    if (feel.getMode() !== 'more') return;
    const t = (ev.target as HTMLElement | null)?.closest('button, a, [role="tab"]');
    if (!t || t.getAttribute('data-cue') === 'none') return;
    const rel = ev.relatedTarget as Node | null;
    if (rel && t.contains(rel)) return;
    feel.play('hover-any', feel.panFromEvent(ev));
  };

  const onPointerDown = (ev: PointerEvent) => {
    const t = (ev.target as HTMLElement | null)?.closest('button, a');
    if (!t || t.getAttribute('data-cue') === 'none') return;
    if (t.classList.contains('btn-primary') || t.classList.contains('btn-secondary')) {
      feel.play('press', feel.panFromEvent(ev));
    }
  };

  const onPointerUp = (ev: PointerEvent) => {
    const t = (ev.target as HTMLElement | null)?.closest('button, a');
    if (!t || t.getAttribute('data-cue') === 'none') return;
    if (t.classList.contains('btn-primary') || t.classList.contains('btn-secondary')) {
      feel.play('release', feel.panFromEvent(ev));
    }
  };

  root.addEventListener('pointerover', onPointerOver, { passive: true });
  root.addEventListener('pointerdown', onPointerDown, { passive: true });
  root.addEventListener('pointerup', onPointerUp, { passive: true });
  return () => {
    root.removeEventListener('pointerover', onPointerOver);
    root.removeEventListener('pointerdown', onPointerDown);
    root.removeEventListener('pointerup', onPointerUp);
  };
}
