const width = 1920;
const height = 1080;
const url = new URL(location.href);
const television = url.pathname === '/tv';
const scene = television && window !== window.top && url.searchParams.has('canvas');
const app = document.querySelector('#app');

if (television && !scene) {
  document.documentElement.classList.add('tv-display');
  const frame = document.createElement('iframe');
  frame.title = 'Écran public de Déclic Party';
  url.searchParams.set('canvas', '1');
  frame.src = url.href;
  app.append(frame);

  if (!url.searchParams.has('monitor') && document.documentElement.requestFullscreen) {
    const button = document.createElement('button');
    button.className = 'btn tv-display-fullscreen';
    button.type = 'button';
    button.addEventListener('click', async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch {
        button.textContent = 'Plein écran indisponible';
      }
    });
    const labelFullscreen = () => {
      button.textContent = document.fullscreenElement ? 'Quitter le plein écran' : '⛶ Plein écran';
    };
    document.addEventListener('fullscreenchange', labelFullscreen);
    labelFullscreen();
    app.append(button);
  }

  const fitFrame = () => {
    const scale = Math.min(app.clientWidth / width, app.clientHeight / height);
    frame.style.setProperty('--tv-scale', String(scale));
  };
  if (typeof ResizeObserver === 'function') new ResizeObserver(fitFrame).observe(app);
  else window.addEventListener('resize', fitFrame);
  fitFrame();
} else {
  if (scene) {
    document.documentElement.classList.add('tv-canvas');
    // Fit unusually tall content inside the native canvas without changing its layout.
    if (typeof ResizeObserver === 'function') new ResizeObserver(() => {
      const scale = Math.min(1, height / (app.offsetHeight || height));
      app.style.setProperty('--scene-fit', scale < 1 ? 'scale(' + scale + ')' : 'none');
    }).observe(app);
  }
  await import('./app.js');
}
