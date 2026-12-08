(() => {
  "use strict";

  const storageKey = "plata-goblina.menu-volume";
  let parentSettings;
  try {
    if (window.top !== window && typeof window.top.GamePause?.nextVolume === "function") parentSettings = window.top.GamePause;
  } catch { /* The embedding page is on a different origin. */ }

  let percent = 70;
  try {
    const saved = window.localStorage.getItem(storageKey);
    if (/^(?:[0-9]0|0|100)$/.test(saved)) percent = Number(saved);
  } catch { /* The setting is still available for the current page. */ }

  function nextVolume() {
    if (parentSettings) return parentSettings.nextVolume();
    percent = percent === 0 ? 100 : percent - 10;
    try { window.localStorage.setItem(storageKey, String(percent)); } catch {}
    return percent / 100;
  }

  function create(stage, onVolume) {
    const controls = document.createElement("div");
    controls.className = "game-pause-controls";
    controls.setAttribute("role", "group");
    controls.setAttribute("aria-label", "Управление игрой");
    controls.hidden = true;
    controls.innerHTML = '<button type="button" class="game-pause-toggle"><span class="game-hud-icon game-pause-icon" aria-hidden="true"></span></button>'
      + '<button type="button" class="game-pause-sound" title="Изменить громкость"><span class="game-hud-icon game-sound-icon" aria-hidden="true"></span>'
      + '<span class="game-pause-level" aria-hidden="true"></span></button>'
      + '<button type="button" class="game-pause-fullscreen"><span class="game-hud-icon game-fullscreen-icon" aria-hidden="true"></span></button>';
    const [pause, sound, fullscreen] = controls.children;
    const volumeLabel = sound.querySelector(".game-pause-level");
    const label = document.createElement("p");
    label.className = "game-paused-label";
    label.textContent = "Пауза";
    label.hidden = true;
    stage.append(controls, label);

    let host = window;
    try {
      if (window.top.document) host = window.top;
    } catch { /* The embedding page is on a different origin. */ }
    const settings = window.GamePause;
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
      const volume = settings.volume;
      const percent = Math.round(volume * 100) + "%";
      volumeLabel.textContent = percent;
      sound.dataset.muted = String(volume === 0);
      sound.setAttribute("aria-label", "Громкость " + percent);
    }

    sound.addEventListener("click", () => {
      const next = settings.nextVolume();
      syncSound();
      onVolume(next);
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
    get volume() { return parentSettings?.volume ?? percent / 100; },
    nextVolume,
  };
})();
