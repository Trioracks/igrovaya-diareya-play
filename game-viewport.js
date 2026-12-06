(function () {
  "use strict";

  const mobile = matchMedia("(pointer: coarse) and (hover: none)");
  const root = document.documentElement;
  const request = root.requestFullscreen ?? root.webkitRequestFullscreen;
  const restore = document.querySelector("#restore-fullscreen");
  let followedMenuLink = false;

  function syncFullscreen() {
    const active = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    root.toggleAttribute("data-game-fullscreen", active);
    if (!restore || document.hidden) return;
    if (active) {
      restore.hidden = true;
    } else if (followedMenuLink) {
      const enabled = document.fullscreenEnabled ?? document.webkitFullscreenEnabled;
      restore.hidden = !mobile.matches || !request || enabled === false;
      followedMenuLink = false;
    }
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
    document.addEventListener("visibilitychange", syncFullscreen);
    window.addEventListener("focus", syncFullscreen);
    window.addEventListener("pageshow", syncFullscreen);
    restore.addEventListener("click", enterFullscreen);
  }
  syncFullscreen();

  window.GameViewport = { mobile, enterFullscreen };
})();
