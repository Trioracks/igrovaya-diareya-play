(function () {
  "use strict";

  const mobile = matchMedia("(pointer: coarse) and (hover: none)");

  async function enterFullscreen() {
    const root = document.documentElement;
    try {
      if (!document.fullscreenElement && !document.webkitFullscreenElement) {
        const request = root.requestFullscreen ?? root.webkitRequestFullscreen;
        await request?.call(root);
      }
      if (mobile.matches) await screen.orientation?.lock?.("landscape");
    } catch {
      // The landscape layout also works in a regular browser tab.
    }
  }

  window.GameViewport = { mobile, enterFullscreen };
})();
