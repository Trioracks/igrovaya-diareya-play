"use strict";

const cacheName = "igrovaya-diareya-downloads-v1:" + self.registration.scope;
const media = /\.(?:png|webp|jpg|svg|ttf|woff2|wav|mp3|ogg)$/i;
const gameFile = /\.(?:html|css|js|json)$/i;
const maxAge = 600000;

self.addEventListener("install", event => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  const binary = media.test(url.pathname);
  const navigation = request.mode === "navigate";
  if (request.method !== "GET" || !url.href.startsWith(self.registration.scope) || (url.search && !navigation) ||
      request.headers.has("range") || request.cache === "no-store" || (!navigation && request.cache === "reload") ||
      (!binary && !navigation && !gameFile.test(url.pathname))) return;

  const key = new URL(url);
  if (navigation) {
    key.search = "";
    if (key.pathname.endsWith("/")) key.pathname += "index.html";
  }

  // Keep the published pages and scripts fresh. Reuse prepared media on level transitions.
  event.respondWith((async () => {
    const cache = await caches.open(cacheName).catch(() => null);
    const cached = await cache?.match(key.href);
    const fresh = cached && Date.now() - Date.parse(cached.headers.get("date")) < maxAge;
    if (binary && fresh) return cached;
    try {
      const response = await fetch(request);
      if (cache && !url.search && response.status === 200 && request.cache !== "no-cache") {
        event.waitUntil(cache.put(key.href, response.clone()).catch(() => {}));
      }
      return response;
    } catch (error) {
      if (cached) return cached;
      throw error;
    }
  })());
});
