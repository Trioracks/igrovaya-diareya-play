(() => {
  const titleDuration = 2500;

  function create(stage, onVolume) {
    const title = stage.querySelector('#stage-title');
    const pause = stage.querySelector('#pause');
    const pausedLabel = stage.querySelector('#paused-label');
    const sound = stage.querySelector('#sound');
    const fullscreen = stage.querySelector('#fullscreen');
    let host = window;
    try {
      if (window.top.document) host = window.top;
    } catch {
      // A third-party embed can fullscreen its own document if permitted.
    }
    const fullDocument = host.document;
    const fullRoot = fullDocument.documentElement;
    const isFullscreen = () => Boolean(fullDocument.fullscreenElement || fullDocument.webkitFullscreenElement);

    function syncFullscreen() {
      const active = isFullscreen();
      const label = active ? 'Выйти из полноэкранного режима' : 'На весь экран';
      fullscreen.setAttribute('aria-label', label);
      fullscreen.setAttribute('aria-pressed', String(active));
      fullscreen.title = label;
    }

    fullscreen.addEventListener('click', async () => {
      try {
        if (isFullscreen()) {
          const exit = fullDocument.exitFullscreen || fullDocument.webkitExitFullscreen;
          await exit?.call(fullDocument);
        } else if (host.GameViewport?.enterFullscreen) {
          await host.GameViewport.enterFullscreen();
        } else {
          const request = fullRoot.requestFullscreen || fullRoot.webkitRequestFullscreen;
          await request?.call(fullRoot);
          if (matchMedia('(pointer: coarse)').matches) await screen.orientation?.lock?.('landscape');
        }
      } catch {
        syncFullscreen();
      }
    });
    function listenFullscreen(enable) {
      const method = enable ? 'addEventListener' : 'removeEventListener';
      fullDocument[method]('fullscreenchange', syncFullscreen);
      fullDocument[method]('webkitfullscreenchange', syncFullscreen);
    }
    window.addEventListener('pageshow', () => { listenFullscreen(true); syncFullscreen(); });
    window.addEventListener('pagehide', () => listenFullscreen(false));
    listenFullscreen(true);
    syncFullscreen();
    fullscreen.disabled = !fullRoot.requestFullscreen && !fullRoot.webkitRequestFullscreen;

    let volume = 1;
    sound.addEventListener('click', () => {
      volume = volume ? volume - .25 : 1;
      const label = 'Громкость ' + Math.round(volume * 100) + '%';
      sound.firstElementChild.textContent = Math.round(volume * 100) + '%';
      sound.setAttribute('aria-label', label);
      onVolume(volume);
    });

    function showTitle(visible) {
      title.hidden = !visible;
    }

    function showPause(enabled, paused) {
      pause.disabled = !enabled;
      const label = paused ? 'Продолжить' : 'Пауза';
      pause.setAttribute('aria-pressed', String(paused));
      pause.setAttribute('aria-label', label);
      pause.title = label;
      pausedLabel.hidden = !paused;
    }

    return { pause, showTitle, showPause, isFullscreen };
  }

  window.Level4Stage = { create, titleDuration };
})();
