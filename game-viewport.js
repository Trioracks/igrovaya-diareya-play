(function () {
  "use strict";

  const mobile = matchMedia("(pointer: coarse) and (hover: none)");
  const root = document.documentElement;
  const request = root.requestFullscreen ?? root.webkitRequestFullscreen;
  const restore = document.querySelector("#restore-fullscreen");
  const gameScreen = document.querySelector("#screen");
  const isFullscreen = () => Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  const transitionWindow = 1500;
  let active = isFullscreen();
  let lastExit = -Infinity;
  let wasFullscreenOnHide = false;
  let returningUntil = -Infinity;
  let followedMenuLink = false;

  function syncFullscreen() {
    const now = performance.now();
    const current = isFullscreen();
    if (active && !current) lastExit = now;
    active = current;
    root.toggleAttribute("data-game-fullscreen", active);
    if (!restore || document.hidden) return;
    if (active || (gameScreen && gameScreen.dataset.state !== "menu")) {
      restore.hidden = true;
    } else if (followedMenuLink || now <= returningUntil) {
      const enabled = document.fullscreenEnabled ?? document.webkitFullscreenEnabled;
      restore.hidden = !mobile.matches || !request || enabled === false;
      followedMenuLink = false;
      returningUntil = -Infinity;
    }
  }

  function rememberFullscreen() {
    wasFullscreenOnHide ||= active || isFullscreen() || performance.now() - lastExit <= transitionWindow || followedMenuLink;
  }

  function resumeFullscreenCheck() {
    if (document.hidden) return;
    if (wasFullscreenOnHide || followedMenuLink) returningUntil = performance.now() + transitionWindow;
    wasFullscreenOnHide = followedMenuLink = false;
    syncFullscreen();
  }

  async function enterFullscreen() {
    try {
      if (!document.fullscreenElement && !document.webkitFullscreenElement) {
        await request?.call(root);
      }
      if (mobile.matches) await screen.orientation?.lock?.("landscape");
    } catch {
      // The landscape layout also works in a regular browser tab.
    }
  }

  document.addEventListener("fullscreenchange", syncFullscreen);
  document.addEventListener("webkitfullscreenchange", syncFullscreen);
  if (restore) {
    for (const link of document.querySelectorAll('.opening-menu-options a[target="_blank"]')) {
      link.addEventListener("click", () => { followedMenuLink = true; });
    }
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) rememberFullscreen();
      else resumeFullscreenCheck();
    });
    window.addEventListener("pagehide", rememberFullscreen);
    window.addEventListener("focus", resumeFullscreenCheck);
    window.addEventListener("pageshow", resumeFullscreenCheck);
    document.querySelector("#restore-fullscreen-yes")?.addEventListener("click", enterFullscreen);
    document.querySelector("#restore-fullscreen-no")?.addEventListener("click", () => {
      restore.hidden = true;
      wasFullscreenOnHide = followedMenuLink = false;
      lastExit = returningUntil = -Infinity;
    });
  }
  syncFullscreen();

  window.GameViewport = { mobile, enterFullscreen };
})();
