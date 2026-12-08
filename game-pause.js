(() => {
  "use strict";

  let volume = 1;

  function create(stage, onVolume) {
    const controls = document.createElement("div");
    controls.className = "game-pause-controls";
    controls.setAttribute("role", "group");
    controls.setAttribute("aria-label", "Управление игрой");
    controls.hidden = true;
    controls.innerHTML = '<button type="button" class="game-pause-toggle"><span class="game-pause-icon" aria-hidden="true"></span></button>'
      + '<button type="button" class="game-pause-sound" title="Изменить громкость"><span aria-hidden="true"></span></button>'
      + '<button type="button" class="game-pause-fullscreen"><span class="game-fullscreen-icon" aria-hidden="true"></span></button>';
    const [pause, sound, fullscreen] = controls.children;
    const label = document.createElement("p");
    label.className = "game-paused-label";
    label.textContent = "Пауза";
    label.hidden = true;
    stage.append(controls, label);

    let host = window;
    try {
      if (window.top.document) host = window.top;
    } catch { /* The embedding page is on a different origin. */ }
    const settings = host.GamePause ?? window.GamePause;
    const fullDocument = host.document;
    const fullRoot = fullDocument.documentElement;
    const request = fullRoot.requestFullscreen ?? fullRoot.webkitRequestFullscreen;
    const isFullscreen = () => Boolean(fullDocument.fullscreenElement || fullDocument.webkitFullscreenElement);

    function name(button, text) {
      button.setAttribute("aria-label", text);
      button.title = text;
    }

    function syncFullscreen() {
      const active = isFullscreen();
      name(fullscreen, active ? "Выйти из полноэкранного режима" : "На весь экран");
      fullscreen.setAttribute("aria-pressed", String(active));
    }

    fullscreen.addEventListener("click", async () => {
      try {
        if (isFullscreen()) {
          const exit = fullDocument.exitFullscreen ?? fullDocument.webkitExitFullscreen;
          await exit?.call(fullDocument);
        } else if (host.GameViewport?.enterFullscreen) {
          await host.GameViewport.enterFullscreen();
        } else {
          await request?.call(fullRoot);
          if (matchMedia("(pointer: coarse)").matches) await screen.orientation?.lock?.("landscape");
        }
      } catch {
        // Keep the game paused in the current viewport if fullscreen is unavailable.
      }
      syncFullscreen();
    });

    function listenFullscreen(enable) {
      const method = enable ? "addEventListener" : "removeEventListener";
      fullDocument[method]("fullscreenchange", syncFullscreen);
      fullDocument[method]("webkitfullscreenchange", syncFullscreen);
    }

    window.addEventListener("pageshow", () => { listenFullscreen(true); syncFullscreen(); });
    window.addEventListener("pagehide", () => listenFullscreen(false));
    listenFullscreen(true);
    fullscreen.disabled = !request;
    syncFullscreen();

    function syncSound() {
      const percent = Math.round(settings.volume * 100) + "%";
      sound.firstElementChild.textContent = percent;
      sound.setAttribute("aria-label", "Громкость " + percent);
    }

    sound.addEventListener("click", () => {
      settings.volume = settings.volume ? settings.volume - .25 : 1;
      syncSound();
      onVolume(settings.volume);
    });

    function show(enabled, paused, visible = enabled) {
      controls.hidden = !visible;
      pause.disabled = !enabled;
      name(pause, paused ? "Продолжить" : "Пауза");
      pause.setAttribute("aria-pressed", String(paused));
      stage.classList.toggle("game-paused", paused);
      label.hidden = !paused;
      syncSound();
    }

    return { pause, show, isFullscreen, get volume() { return settings.volume; } };
  }

  window.GamePause = {
    create,
    get volume() { return volume; },
    set volume(value) { volume = value; },
  };
})();
