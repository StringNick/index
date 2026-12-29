import { feel } from '../audio/feel';
import { asset } from '../shared/asset';
import { posterWhenNear } from '../shared/poster';

export interface Clip {
  /** `public/media/<name>.webm`, `.mp4` and `.jpg`. */
  name: string;
  width: number;
  height: number;
  /** The size of `<name>-tall`, the same story for a phone. */
  tall?: [number, number];
  /** What happens in it, for who does not see it. */
  says: string;
}

const REPLAY =
  '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13.2 8a5.2 5.2 0 1 1-1.6-3.8"/><path d="M13.4 1.9v2.9h-2.9"/></svg>';

/**
 * A silent clip made by `zrowui-promo/film/promo_film`. It loads near the screen, plays once in sight and stays on its last frame. With reduced
 * motion the last frame is all there is, until the button is pressed.
 */
export function mountClip(c: Clip): HTMLElement {
  const tall = window.matchMedia('(max-width: 760px)').matches ? c.tall : undefined;
  const file = `media/${c.name}${tall ? '-tall' : ''}`;
  const box = document.createElement('div');
  box.className = `clip clip-${c.name}`;
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'none';
  video.width = tall?.[0] ?? c.width;
  video.height = tall?.[1] ?? c.height;
  video.setAttribute('aria-label', c.says);
  for (const type of ['webm', 'mp4']) {
    const s = document.createElement('source');
    s.src = asset(`${file}.${type}`);
    s.type = `video/${type}`;
    video.append(s);
  }

  posterWhenNear(video, asset(`${file}.jpg`));

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'clip-btn';
  btn.setAttribute('data-cue', 'none');
  let paused = false;
  const sync = () => {
    const runs = !video.paused && !video.ended;
    btn.innerHTML = runs ? 'Pause' : paused ? 'Go on' : `${REPLAY}<span>Replay</span>`;
    btn.setAttribute('aria-label', `${runs ? 'Pause' : paused ? 'Go on with' : 'Replay'} the clip`);
  };
  const play = () => void video.play().catch(sync);
  btn.addEventListener('click', (ev) => {
    feel.play('pick', feel.panFromEvent(ev));
    paused = !video.paused && !video.ended;
    if (paused) video.pause();
    else {
      if (video.ended) video.currentTime = 0;
      play();
    }
    sync();
  });
  for (const e of ['play', 'pause', 'ended']) video.addEventListener(e, sync);

  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  let seen = false;
  new IntersectionObserver(
    ([e]) => {
      if (!e.isIntersecting) {
        if (!video.paused) video.pause();
        return;
      }
      if (paused || video.ended || (still.matches && !seen)) return;
      seen = true;
      play();
    },
    { threshold: 0.45 },
  ).observe(box);
  sync();
  box.append(video, btn);
  return box;
}
