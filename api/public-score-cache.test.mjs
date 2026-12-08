import assert from "node:assert/strict";
import { test } from "node:test";
import worker from "./worker.mjs";

const gameOrigin = "https://game.example";
const scoreRows = Array.from({ length: 130 }, (_, index) => ({ name: `Player${index}`, score: 200 - index }));

function setup(t, namespace, { read, edgeAvailable = true } = {}) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "caches");
  const cache = new Map();
  const cacheWrites = [];
  Object.defineProperty(globalThis, "caches", {
    configurable: true,
    value: { default: {
      async match(request) {
        if (!edgeAvailable) throw new Error("Unavailable edge cache");
        return cache.get(request.url)?.clone();
      },
      async put(request, response) {
        if (!edgeAvailable) throw new Error("Unavailable edge cache");
        cacheWrites.push({ request, response });
        cache.set(request.url, response.clone());
      },
    } },
  });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, "caches", previous);
    else delete globalThis.caches;
  });
  const queries = [];
  const origin = `https://${namespace}.example`;
  const env = { DB: {
    prepare() {
      return { bind(limit, offset) {
        return { async all() {
          queries.push([limit, offset]);
          await read?.();
          return { results: scoreRows.slice(offset, offset + limit) };
        } };
      } };
    },
  }, ALLOWED_ORIGIN: gameOrigin };
  const request = (path, requestOrigin = undefined) => worker.fetch(new Request(origin + path, {
    headers: requestOrigin ? { Origin: requestOrigin } : undefined,
  }), env);
  return { request, queries, cacheWrites, cache };
}

test("legacy JSON, paginated JSON and HTML share one bounded first-page lookup", async t => {
  const { request, queries, cacheWrites } = setup(t, "same-page");
  const legacy = await request("/api/scores");
  assert.deepEqual(await legacy.json(), { scores: scoreRows.slice(0, 10) });
  assert.equal(legacy.headers.get("access-control-allow-origin"), null);
  const page = await request("/api/scores?offset=00&ignored=yes", gameOrigin);
  assert.deepEqual(await page.json(), { scores: scoreRows.slice(0, 10), more: true });
  assert.equal(page.headers.get("access-control-allow-origin"), gameOrigin);
  assert.equal(page.headers.get("cache-control"), "no-store");
  assert.match(page.headers.get("vary"), /Origin/);
  const html = await request("/records?offset=0");
  assert.match(await html.text(), /Player0/);
  assert.equal((await request("/api/scores?offset=0", "https://different.example")).status, 403);
  assert.deepEqual(queries, [[11, 0]]);
  assert.equal(cacheWrites.length, 1);
  assert.equal(cacheWrites[0].response.headers.get("cache-control"), "public, max-age=30");
});

test("concurrent cold requests share one query and deep offsets remain available", async t => {
  const { request, queries } = setup(t, "parallel-pages", { read: () => new Promise(resolve => setImmediate(resolve)) });
  const responses = await Promise.all(Array.from({ length: 15 }, () => request("/api/scores?offset=10")));
  for (const response of responses) assert.deepEqual(await response.json(), { scores: scoreRows.slice(10, 20), more: true });
  assert.deepEqual(queries, [[11, 10]]);
  const deep = await request("/api/scores?offset=123");
  assert.deepEqual(await deep.json(), { scores: scoreRows.slice(123), more: false });
  assert.deepEqual(queries, [[11, 10], [11, 123]]);
});

test("expired cache never hides a database failure and failed reads are retried", async t => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.UTC(2026, 11, 8) });
  t.mock.method(console, "error", () => {});
  let unavailable = false;
  const { request, queries, cacheWrites } = setup(t, "expires", { read() {
    if (unavailable) throw new Error("Unavailable");
  } });
  assert.equal((await request("/api/scores?offset=0")).status, 200);
  t.mock.timers.tick(30_001);
  unavailable = true;
  assert.equal((await request("/api/scores?offset=0")).status, 503);
  unavailable = false;
  assert.equal((await request("/api/scores?offset=0")).status, 200);
  assert.deepEqual(queries, [[11, 0], [11, 0], [11, 0]]);
  assert.equal(cacheWrites.length, 2);
});

test("a fresh edge entry can serve a page without an isolate cache entry", async t => {
  const { request, queries, cache, cacheWrites } = setup(t, "edge-only");
  await request("/api/scores?offset=0");
  const firstKey = cacheWrites[0].request.url;
  const secondRows = scoreRows.slice(10, 21);
  cache.set(firstKey.replace(/\/0$/, "/10"), Response.json({
    rows: secondRows, expiresAt: Date.now() + 30_000,
  }));
  const second = await request("/api/scores?offset=10");
  assert.deepEqual(await second.json(), { scores: secondRows.slice(0, 10), more: true });
  assert.deepEqual(queries, [[11, 0]]);
});

test("an edge cache failure leaves the bounded isolate cache available", async t => {
  const { request, queries } = setup(t, "edge-unavailable", { edgeAvailable: false });
  for (let index = 0; index < 3; index++) {
    const response = await request("/api/scores?offset=0");
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { scores: scoreRows.slice(0, 10), more: true });
  }
  assert.deepEqual(queries, [[11, 0]]);
});
