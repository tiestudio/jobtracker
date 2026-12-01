// Click-to-load YouTube embed: no request goes to YouTube (and no YouTube
// cookies are set) until the visitor presses play. Uses the privacy-enhanced
// youtube-nocookie.com domain.
document.querySelectorAll('.video[data-video-id]').forEach((box) => {
  const button = box.querySelector('.video-play');
  if (!button) return;
  button.addEventListener('click', () => {
    const id = box.getAttribute('data-video-id');
    if (!id || id === 'YOUTUBE_VIDEO_ID') {
      button.textContent = 'The demo video is coming soon.';
      return;
    }
    const iframe = document.createElement('iframe');
    iframe.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0`;
    iframe.title = 'Job Tracker demo video';
    iframe.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    iframe.referrerPolicy = 'strict-origin-when-cross-origin';
    box.replaceChildren(iframe);
  });
});

// Keeps the copyright year current.
document.querySelectorAll('[data-year]').forEach((el) => {
  el.textContent = String(new Date().getFullYear());
});
