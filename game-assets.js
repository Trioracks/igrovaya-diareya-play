(function (root) {
  "use strict";

  const downloads = new Map();
  const invalidMedia = new Set();
  const audioLoads = new WeakMap();
  const scripts = new Map();
  const WAIT_FOR_DATA = 45000;
  // iOS media can load metadata while deferring audio data until the first tap.
  // Native URLs also let WebKit request ranges without playing a fetched blob.
  const iosMedia = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

  function once(cache, key, task) {
    if (!cache.has(key)) {
      cache.set(key, task().catch(error => {
        cache.delete(key);
        throw error;
      }));
    }
    return cache.get(key);
  }

  function download(url) {
    return once(downloads, url, async () => {
      const controller = new AbortController();
      let timeout;
      function waitForData() {
        clearTimeout(timeout);
        timeout = setTimeout(() => controller.abort(), WAIT_FOR_DATA);
      }

      waitForData();
      try {
        const response = await fetch(url, {
          cache: invalidMedia.has(url) ? "reload" : "default",
          signal: controller.signal,
        });
        if (!response.ok || !response.body) throw new Error("Unable to load " + url);
        const reader = response.body.getReader();
        const chunks = [];
        for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
          chunks.push(chunk.value);
          waitForData();
        }
        const blob = new Blob(chunks, { type: response.headers.get("content-type") || "" });
        invalidMedia.delete(url);
        return URL.createObjectURL(blob);
      } finally {
        clearTimeout(timeout);
      }
    });
  }

  function audio(source) {
    const media = new Audio();
    media.dataset.src = source;
    return media;
  }

  function loadAudio(media) {
    return once(audioLoads, media, async () => {
      const source = new URL(media.dataset.src || media.getAttribute("src"), document.baseURI).href;
      const pending = iosMedia || location.protocol === "file:" ? null : download(source);
      const url = pending ? await pending : source;
      const readyEvent = iosMedia ? "loadedmetadata" : "loadeddata";
      await new Promise((resolve, reject) => {
        function finish(event) {
          clearTimeout(timeout);
          media.removeEventListener(readyEvent, finish);
          media.removeEventListener("error", finish);
          if (event?.type === readyEvent) {
            resolve();
          } else {
            if (pending && downloads.get(source) === pending) {
              downloads.delete(source);
              invalidMedia.add(source);
            }
            reject(new Error("Unable to prepare audio " + source));
          }
        }
        const timeout = setTimeout(finish, WAIT_FOR_DATA);
        media.addEventListener(readyEvent, finish);
        media.addEventListener("error", finish);
        media.preload = "auto";
        media.src = url;
      });
      return media;
    });
  }

  function loadScript(source) {
    return once(scripts, source, () => new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = source;
      script.onload = resolve;
      script.onerror = () => {
        script.remove();
        reject(new Error("Unable to load " + source));
      };
      document.head.append(script);
    }));
  }

  async function loadAll(tasks, onProgress) {
    let count = 0;
    const results = await Promise.allSettled(tasks.map(async task => {
      const value = await task();
      onProgress?.(Math.round(++count / tasks.length * 100));
      return value;
    }));
    const failed = results.find(result => result.status === "rejected");
    if (failed) throw failed.reason;
  }

  root.GameAssets = { audio, loadAudio, loadScript, loadAll };
})(globalThis);
