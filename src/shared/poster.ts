/** Gives a video its still picture when it comes near the screen. A browser loads a poster at once, wherever the video is. */
export function posterWhenNear(video: HTMLVideoElement, url: string): void {
  const io = new IntersectionObserver(
    ([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      video.poster = url;
    },
    { rootMargin: '900px' },
  );
  io.observe(video);
}
