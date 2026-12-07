
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

const loader = await readFile(new URL("../game-assets.js", import.meta.url), "utf8");
const baseURI = "https://game.example/play/";

function createAssets(navigator, whenLoaded) {
  const sources = [];
  const downloads = [];
  class Audio extends EventTarget {
    dataset = {};
    getAttribute() { return null; }

    set src(url) {
      sources.push(url);
      queueMicrotask(() => this.dispatchEvent(new Event(whenLoaded)));
    }
  }

  const context = {
    Audio, Blob, URL, AbortController, setTimeout: (callback, delay) => setTimeout(callback, Math.min(delay, 500)), clearTimeout, navigator,
    document: { baseURI },
    location: new URL(baseURI),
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
    const loaded = assets.loadAudio(sound);
    void loaded.catch(() => {});
    assert.deepEqual(sources, [baseURI + "assets/opening-intro.mp3"]);
    assert.deepEqual(downloads, []);
    assert.equal(await loaded, sound);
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
