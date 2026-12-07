
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

const loader = await readFile(new URL("../game-assets.js", import.meta.url), "utf8");
const baseURI = "https://game.example/play/";

function createAssets(navigator, whenLoaded, offline = {}) {
  const sources = [];
  const downloads = [];
  class Audio extends EventTarget {
    dataset = {};
    getAttribute() { return this.source; }
    removeAttribute() { this.source = null; }

    set src(url) {
      this.source = url;
      sources.push(url);
      const event = typeof whenLoaded === "function" ? whenLoaded(url) : whenLoaded;
      if (event) queueMicrotask(() => this.dispatchEvent(new Event(event)));
    }
  }

  const context = {
    Audio, Blob, URL, AbortController, setTimeout: (callback, delay) => setTimeout(callback, Math.min(delay, 500)), clearTimeout, navigator,
    document: { baseURI },
    location: new URL(baseURI),
    ...offline,
    async fetch(url) {
      downloads.push(url);
      return new Response(new Uint8Array([0]), { headers: { "content-type": "audio/mpeg" } });
    },
  };
  runInNewContext(loader, context);
  return { assets: context.GameAssets, sources, downloads };
}

for (const [device, navigator] of [
  ["iPhone", { userAgent: "Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 CriOS/142", platform: "iPhone", maxTouchPoints: 5 }],
  ["iPad with desktop UA", { userAgent: "Mozilla/5.0 (Macintosh) AppleWebKit/605.1.15", platform: "MacIntel", maxTouchPoints: 5 }],
]) {
  test(device + " loads audio from its HTTP URL without waiting for loadeddata", async () => {
    const { assets, sources, downloads } = createAssets(navigator, "loadedmetadata");
    const sound = assets.audio("assets/opening-intro.mp3");
    assert.equal(await assets.loadAudio(sound), sound);
    assert.deepEqual(sources, [baseURI + "assets/opening-intro.mp3"]);
    assert.deepEqual(downloads, []);
    assert.equal(await assets.loadAudio(sound), sound);
    assert.equal(sources.length, 1);
  });
}

test("desktop retains the buffered audio path and shares the download", async () => {
  const { assets, sources, downloads } = createAssets({
    userAgent: "Mozilla/5.0 (Windows NT 10.0) Chrome/142", platform: "Win32", maxTouchPoints: 0,
  }, "loadeddata");
  const source = "assets/opening-intro.mp3";
  const first = assets.audio(source);
  const second = assets.audio(source);
  assert.deepEqual(await Promise.all([assets.loadAudio(first), assets.loadAudio(second)]), [first, second]);
  assert.deepEqual(downloads, [baseURI + source]);
  assert.match(sources[0], /^blob:/);
  assert.equal(sources[0], sources[1]);
  URL.revokeObjectURL(sources[0]);
});

const iPhone = {
  userAgent: "Mozilla/5.0 (iPhone) AppleWebKit/605.1.15",
  platform: "iPhone",
  maxTouchPoints: 5,
  serviceWorker: { controller: { scriptURL: baseURI + "offline-worker.js" } },
};
const intro = "assets/opening-intro.mp3";

function installedCache() {
  const match = [];
  return {
    match,
    globals: {
      OFFLINE_BUNDLE: { version: "installed" },
      caches: { async match(url, options) {
        match.push([url, options.cacheName]);
        return new Response(new Uint8Array([0]), { headers: { "content-type": "audio/mp3" } });
      } },
    },
  };
}

test("iPhone falls back to the installed audio bytes if native loading fails", async () => {
  const cache = installedCache();
  const { assets, sources, downloads } = createAssets(iPhone,
    url => url.startsWith("blob:") ? "loadedmetadata" : "error", cache.globals);
  const sound = assets.audio(intro);
  assert.equal(await assets.loadAudio(sound), sound);
  assert.equal(sources[0], baseURI + intro);
  assert.match(sources[1], /^blob:/);
  assert.deepEqual(cache.match, [[baseURI + intro, "igrovaya-offline:" + baseURI + ":installed"]]);
  assert.deepEqual(downloads, []);
  assert.equal((await fetch(sources[1])).headers.get("content-type"), "audio/mpeg");
  URL.revokeObjectURL(sources[1]);
});

test("cached opening audio is optional if no media source works", async () => {
  const cache = installedCache();
  const { assets } = createAssets(iPhone, "error", cache.globals);
  const sound = assets.audio(intro);
  assert.equal(await assets.loadAudio(sound, { optionalOffline: true }), sound);
  await assert.rejects(assets.loadAudio(assets.audio("assets/track.mp3")), /Unable to prepare audio/);
});

test("an unavailable sound without an installed copy still reports an error", async () => {
  const { assets } = createAssets(iPhone, "error");
  await assert.rejects(assets.loadAudio(assets.audio(intro), { optionalOffline: true }), /Unable to prepare audio/);
});

test("a failed offline attempt can retry an audio element with a plain src attribute", async () => {
  const cache = installedCache();
  let connected = false;
  const { assets, sources } = createAssets(iPhone,
    url => connected && url === baseURI + intro ? "loadedmetadata" : "error", cache.globals);
  const sound = assets.audio(intro);
  delete sound.dataset.src;
  sound.source = intro;
  await assert.rejects(assets.loadAudio(sound), /Unable to prepare audio/);
  assert.match(sources[1], /^blob:/);
  connected = true;
  assert.equal(await assets.loadAudio(sound), sound);
  assert.equal(sources[2], baseURI + intro);
});
