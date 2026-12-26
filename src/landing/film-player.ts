import { icons } from '../shared/icons';
import { createCodeBlock } from '../shared/dom';
import { feel } from '../audio/feel';
import { FILM_CODE_SNIPPET } from './data';

function fmtTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function mountFilmShowcase(container: HTMLElement): void {
  const grid = document.createElement('div');
  grid.className = 'film-grid';

  const frame = document.createElement('div');
  frame.className = 'film-frame';

  const video = document.createElement('video');
  video.className = 'film-video';
  video.playsInline = true;
  video.loop = true;
  video.muted = true;
  video.preload = 'metadata';
  video.poster = './media/poster.png';

  const srcWebm = document.createElement('source');
  srcWebm.src = './media/promo.webm';
  srcWebm.type = 'video/webm';

  const srcMp4 = document.createElement('source');
  srcMp4.src = './media/promo.mp4';
  srcMp4.type = 'video/mp4';

  video.append(srcWebm, srcMp4);

  const fallback = document.createElement('div');
  fallback.className = 'film-fallback';
  fallback.hidden = true;
  const fbTitle = document.createElement('strong');
  fbTitle.style.color = 'var(--ink)';
  fbTitle.textContent = 'pkg/film clip not rendered yet';
  const fbDesc = document.createElement('span');
  fbDesc.textContent = 'Place promo.mp4, promo.webm, and poster.png under public/media/ to enable playback.';
  fallback.append(fbTitle, fbDesc);

  let failedSources = 0;
  const onSourceError = () => {
    failedSources += 1;
    if (failedSources >= 2) {
      fallback.hidden = false;
    }
  };
  srcWebm.addEventListener('error', onSourceError);
  srcMp4.addEventListener('error', onSourceError);
  video.addEventListener('loadeddata', () => {
    fallback.hidden = true;
  });

  const controls = document.createElement('div');
  controls.className = 'film-controls';

  const btns = document.createElement('div');
  btns.className = 'film-btns';

  const playBtn = document.createElement('button');
  playBtn.type = 'button';
  playBtn.className = 'film-btn';
  playBtn.setAttribute('data-cue', 'none');

  const muteBtn = document.createElement('button');
  muteBtn.type = 'button';
  muteBtn.className = 'film-btn';
  muteBtn.setAttribute('data-cue', 'none');

  const replayBtn = document.createElement('button');
  replayBtn.type = 'button';
  replayBtn.className = 'film-btn';
  replayBtn.setAttribute('data-cue', 'none');
  replayBtn.innerHTML = `${icons.replay()}<span>Replay</span>`;

  const timeEl = document.createElement('span');
  timeEl.className = 'film-time tabular';
  timeEl.textContent = '0:00 / 0:00';

  const syncPlay = () => {
    playBtn.innerHTML = video.paused ? `${icons.play()}<span>Play</span>` : `${icons.pause()}<span>Pause</span>`;
    playBtn.setAttribute('aria-label', video.paused ? 'Play video' : 'Pause video');
  };
  const syncMute = () => {
    muteBtn.innerHTML = video.muted ? `${icons.volumeOff()}<span>Muted</span>` : `${icons.volumeOn()}<span>Audio</span>`;
    muteBtn.setAttribute('aria-label', video.muted ? 'Unmute video' : 'Mute video');
  };

  playBtn.addEventListener('click', (ev) => {
    feel.play('pick', feel.panFromEvent(ev));
    if (video.paused) {
      video.play().catch(() => {
        fallback.hidden = false;
      });
    } else {
      video.pause();
    }
    syncPlay();
  });

  muteBtn.addEventListener('click', (ev) => {
    video.muted = !video.muted;
    feel.play(video.muted ? 'switch-off' : 'switch-on', feel.panFromEvent(ev));
    syncMute();
  });

  replayBtn.addEventListener('click', (ev) => {
    feel.play('pick', feel.panFromEvent(ev));
    video.currentTime = 0;
    video.play().catch(() => {});
    syncPlay();
  });

  video.addEventListener('play', syncPlay);
  video.addEventListener('pause', syncPlay);
  video.addEventListener('timeupdate', () => {
    timeEl.textContent = `${fmtTime(video.currentTime)} / ${fmtTime(video.duration)}`;
  });
  video.addEventListener('loadedmetadata', () => {
    timeEl.textContent = `0:00 / ${fmtTime(video.duration)}`;
  });

  syncPlay();
  syncMute();

  btns.append(playBtn, muteBtn, replayBtn);
  controls.append(btns, timeEl);
  frame.append(video, fallback, controls);

  const code = createCodeBlock('film_scene.blood — pkg/film + Tune', FILM_CODE_SNIPPET, 'blood');

  grid.append(frame, code);
  container.appendChild(grid);
}
