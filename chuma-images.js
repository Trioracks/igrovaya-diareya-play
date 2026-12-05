(function () {
  "use strict";

  const pending = new Map();

  function request(url) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      const finish = loaded => {
        image.onload = null;
        image.onerror = null;
        if (loaded && image.naturalWidth > 0) resolve(image);
        else reject(new Error(`Could not load Chuma image ${url}`));
      };
      image.onload = () => finish(true);
      image.onerror = () => finish(false);
      image.src = url;
    });
  }

  function load(path) {
    if (!pending.has(path)) {
      const ready = request(path).catch(() => {
        // Use a fresh browser request while allowing the offline worker to find the image.
        const retry = new URL(path, document.baseURI);
        retry.searchParams.set("chuma-image-retry", Date.now());
        return request(retry.href);
      }).finally(() => pending.delete(path));
      pending.set(path, ready);
    }
    return pending.get(path);
  }

  globalThis.ChumaImages = { load };
})();
