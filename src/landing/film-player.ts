import { icons } from '../shared/icons';
import { feel } from '../audio/feel';
import { asset } from '../shared/asset';
import { posterWhenNear } from '../shared/poster';

/** The film loads when it is pressed, and rests when it is out of sight. */
export function mountFilm(container: HTMLElement): void {
  const video = document.createElement('video');
  video.playsInline = true;
  video.loop = true;
  video.preload = 'none';
  posterWhenNear(video, asset('media/poster.jpg'));
  video.width = 1920;
  video.height = 1080;
  video.setAttribute('aria-label', 'Film of zrowui, made with zrowui');
  for (const [src, type] of [
    [asset('media/promo.webm'), 'video/webm'],
    [asset('media/promo.mp4'), 'video/mp4'],
  ]) {
    const s = document.createElement('source');
    s.src = src;
    s.type = type;
    video.append(s);
  }

  const play = document.createElement('button');
  play.type = 'button';
  play.className = 'film-play';
  play.setAttribute('data-cue', 'none');
  const sync = () => {
    play.innerHTML = video.paused ? `${icons.play()}<span>Play with sound</span>` : `${icons.pause()}<span>Pause</span>`;
    container.classList.toggle('is-playing', !video.paused);
  };
  const toggle = (ev: Event) => {
    feel.play('pick', feel.panFromEvent(ev as MouseEvent));
    if (video.paused) void video.play().catch(sync);
    else video.pause();
  };
  play.addEventListener('click', toggle);
  video.addEventListener('click', toggle);
  video.addEventListener('play', sync);
  video.addEventListener('pause', sync);
  new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) video.pause();
  }).observe(container);
  sync();
  container.append(video, play);
}
