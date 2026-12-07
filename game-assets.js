(function (root) {
  "use strict";

  const downloads = new Map();
  const invalidMedia = new Set();
  const audioLoads = new WeakMap();
  const scripts = new Map();
  const WAIT_FOR_DATA = 45000;
  const appRoot = new URL(".", document.currentScript.src);
  const cacheName = "igrovaya-diareya-downloads-v1:" + appRoot.href;
  const worker = navigator.serviceWorker?.register(new URL("game-cache.js", appRoot)).catch(() => null);
  const downloadSlots = 4;
  const campaignStages = ["intro", "scene", "1", "2", "3", "4"];
  let campaignDownload;

  async function fetchDownloadText(url) {
    for (const delay of [0, 800]) {
      if (delay) await new Promise(resolve => setTimeout(resolve, delay));
      try {
        const response = await fetch(url, { priority: "low", signal: AbortSignal.timeout?.(WAIT_FOR_DATA) });
        if (response.ok) return await response.text();
      } catch {
        // Retry small index files before moving on.
      }
    }
    throw new Error("Unable to load " + url);
  }

  async function warmCampaign(nextStage) {
    if (location.protocol === "file:") return;
    if (campaignDownload) return campaignDownload;
    const start = campaignStages.indexOf(nextStage);
    const order = [...campaignStages.slice(start), ...campaignStages.slice(0, start)];
    function retryAfterReconnect() {
      campaignDownload = null;
      window.addEventListener("online", () => warmCampaign(nextStage), { once: true });
    }
    campaignDownload = (async () => {
      const levels = JSON.parse(await fetchDownloadText(new URL("game-downloads.json", appRoot)));
      const registration = await worker;
      const cache = registration && await window.caches?.open(cacheName).catch(() => null);
      const downloaded = new Set();
      let incomplete = false;

      for (const stage of order) {
        const paths = [...levels[stage]];
        const entry = paths.find(path => path.endsWith(".html"));
        if (entry) {
          try {
            const pageUrl = new URL(entry, appRoot);
            const markup = document.createElement("template");
            markup.innerHTML = await fetchDownloadText(pageUrl);
            for (const asset of markup.content.querySelectorAll("script[src], link[rel=stylesheet], link[rel=preload], audio")) {
              const source = asset.dataset.src || asset.getAttribute("src") || asset.getAttribute("href");
              if (!source) continue;
              const url = new URL(source, pageUrl);
              if (url.href.startsWith(appRoot.href)) paths.push(url.href.slice(appRoot.href.length));
            }
          } catch {
            // The download list still covers assets when the level page is temporarily unavailable.
          }
        }
        let remaining = [...new Set(paths)].filter(path => !downloaded.has(path));
        let next = 0;
        async function takeDownloads() {
          while (next < remaining.length) {
            const path = remaining[next++];
            const url = new URL(path, appRoot);
            try {
              const cached = await cache?.match(url);
              const fresh = cached && Date.now() - Date.parse(cached.headers.get("date")) < 600000;
              if (!fresh) {
                const resource = await fetch(url, {
                  priority: "low",
                  cache: cache ? "no-cache" : "default",
                  signal: AbortSignal.timeout?.(600000),
                });
                if (!resource.ok) continue;
                if (cache) await cache.put(url, resource);
                else await resource.arrayBuffer();
              }
              downloaded.add(path);
            } catch {
              // The destination page can retry a file that failed in the background.
            }
          }
        }
        for (const delay of [0, 800]) {
          if (!remaining.length) break;
          if (delay) await new Promise(resolve => setTimeout(resolve, delay));
          next = 0;
          await Promise.all(Array.from({ length: Math.min(downloadSlots, remaining.length) }, takeDownloads));
          remaining = remaining.filter(path => !downloaded.has(path));
        }
        incomplete ||= remaining.length > 0;
      }
      if (incomplete) retryAfterReconnect();
    })().catch(error => {
      console.warn(error);
      retryAfterReconnect();
    });
    return campaignDownload;
  }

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
      const pending = location.protocol === "file:" ? null : download(source);
      const url = pending ? await pending : source;
      await new Promise((resolve, reject) => {
        function finish(event) {
          clearTimeout(timeout);
          media.removeEventListener("loadeddata", finish);
          media.removeEventListener("error", finish);
          if (event?.type === "loadeddata") {
            resolve();
          } else {
            if (pending && downloads.get(source) === pending) {
              downloads.delete(source);
              invalidMedia.add(source);
              window.caches?.open(cacheName).then(cache => cache.delete(source)).catch(() => {});
            }
            reject(new Error("Unable to prepare audio " + source));
          }
        }
        const timeout = setTimeout(finish, WAIT_FOR_DATA);
        media.addEventListener("loadeddata", finish);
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

  root.GameAssets = { audio, loadAudio, loadScript, loadAll, warmCampaign };
})(globalThis);
