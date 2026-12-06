import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

test("offline installation resumes downloads after losing the connection", async () => {
  const source = await readFile(new URL("../offline-worker.js", import.meta.url), "utf8");
  const scope = "https://game.example/";
  const paths = ["./index.html", "./level3/index.html", "./level4/opening.mp3"];
  const stored = new Set();
  const downloads = [];
  const messages = [];
  const handlers = {};
  let connected = false;
  let ready = false;
  const self = {
    OFFLINE_BUNDLE: { version: "test", paths },
    registration: { scope },
    addEventListener(name, callback) { handlers[name] = callback; },
    clients: { matchAll: async () => [{ postMessage: message => messages.push(message) }] },
    skipWaiting: async () => { ready = true; },
  };
  const cache = {
    keys: async () => [...stored].map(url => new Request(url)),
    async add(request) {
      downloads.push(request.url);
      if (!connected && request.url.endsWith(".mp3")) throw new TypeError("disconnected");
      stored.add(request.url);
    },
    async addAll(requests) {
      if (!connected) throw new TypeError("disconnected");
      for (const request of requests) await cache.add(request);
    },
  };
  runInNewContext(source, {
    self, URL, Request, importScripts() {},
    caches: { open: async () => cache },
  });
  function install() {
    return new Promise((resolve, reject) => handlers.install({ waitUntil: promise => promise.then(resolve, reject) }));
  }
  await assert.rejects(install());
  assert.equal(ready, false);
  assert.equal(stored.size, 2);
  connected = true;
  await install();
  assert.equal(ready, true);
  assert.equal(stored.size, 3);
  assert.equal(downloads.filter(url => url.endsWith("index.html")).length, 2);
  assert.ok(messages.some(message => message.loaded === 2 && message.total === 3));
  self.registration.active = {};
  ready = false;
  await install();
  assert.equal(ready, false, "an update waits while the old service worker controls open games");
});
