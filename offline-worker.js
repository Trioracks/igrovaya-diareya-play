importScripts("./offline-files.js");

const { version, paths } = self.OFFLINE_BUNDLE;
const prefix = "igrovaya-offline:" + self.registration.scope + ":";
const cacheName = prefix + version;
const files = new Set(paths.map(path => new URL(path, self.registration.scope).href));

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    for (let offset = 0; offset < paths.length; offset += 12) {
      await cache.addAll(paths.slice(offset, offset + 12).map(path => new Request(path, { cache: "reload" })));
    }
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(prefix) && name !== cacheName) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

async function mediaRange(response, range) {
  const parsed = /^bytes=(\d*)-(\d*)$/.exec(range);
  const bytes = await response.arrayBuffer();
  const length = bytes.byteLength;
  const start = parsed?.[1] ? Number(parsed[1]) : Math.max(0, length - Number(parsed?.[2]));
  const end = parsed?.[1] && parsed[2] ? Math.min(Number(parsed[2]), length - 1) : length - 1;
  if (!parsed || (!parsed[1] && !parsed[2]) || start > end || start >= length) {
    return new Response(null, { status: 416, headers: { "Content-Range": "bytes */" + length } });
  }
  return new Response(bytes.slice(start, end + 1), { status: 206, headers: {
    "Accept-Ranges": "bytes",
    "Content-Range": "bytes " + start + "-" + end + "/" + length,
    "Content-Length": String(end - start + 1),
    "Content-Type": response.headers.get("Content-Type") || "application/octet-stream",
  } });
}

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  const imageRetry = request.destination === "image" && url.searchParams.has("chuma-image-retry");
  url.search = "";
  if (!files.has(url.href)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const cached = await cache.match(url);
    if (imageRetry) {
      try {
        const fresh = await fetch(request, { cache: "reload" });
        if (fresh.ok) {
          await cache.put(url, fresh.clone()).catch(() => {});
          return fresh;
        }
        if (!cached) return fresh;
      } catch (error) {
        if (!cached) throw error;
      }
    }
    if (!cached) return fetch(request);
    const range = request.headers.get("Range");
    return range ? mediaRange(cached, range) : cached;
  })());
});
