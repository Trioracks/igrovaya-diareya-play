import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";

const runId = "07ead397-a91f-4d81-a2d9-95d8aa3bad4a";
const submission = {
  runId, name: "КОБА", version: "runner-pilot-1", attempts: [{ end: 1037, taps: [300] }],
};

async function setup() {
  const { default: worker } = await import("./worker.mjs");
  const { openDatabase, prepareLocalDatabase } = await import("./local-db.mjs");
  const sql = new DatabaseSync(":memory:");
  const env = { DB: openDatabase(sql), ALLOWED_ORIGIN: "http://localhost:8787" };
  prepareLocalDatabase(sql);
  const call = (path, body) => worker.fetch(new Request("http://localhost:8787" + path, body === undefined ? {} : {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }), env);
  return { call, sql };
}

test("recalculates the score, ignores a repeat write and exposes only public fields", async () => {
  const { call } = await setup();
  for (const name of ["КОБА", "ДРУГОЙ"]) {
    assert.equal((await call("/api/scores", { ...submission, name })).status, 201);
  }
  const response = await call("/api/scores");
  assert.deepEqual(await response.json(), { scores: [{ name: "КОБА", score: 50 }] });
});

test("rejects invalid names, forged numbers and excessive replay bounds", async () => {
  const { call, sql } = await setup();
  for (const body of [
    { ...submission, name: "ДЕВЯТЬ123" },
    { ...submission, name: "<script>" },
    { ...submission, score: 900000 },
    { ...submission, attempts: [{ end: 999999, taps: [] }] },
    { ...submission, attempts: [{ end: 400, taps: [300] }] },
    { ...submission, attempts: [{ end: 1200, taps: [900, 600] }] },
  ]) {
    assert.equal((await call("/api/scores", body)).status, 400);
  }
  assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM scores").get().n, 0);
});

test("retries preserve one private event for the same run and sequence", async () => {
  const { call, sql } = await setup();
  const body = { runId, version: submission.version, events: [
    { seq: 1, attempt: 1, at: 6812, kind: "damage", zone: "street", cause: "enemy-1", value: 1 },
  ] };
  for (let retry = 0; retry < 2; retry++) {
    assert.equal((await call("/api/events", body)).status, 201);
  }
  assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM events").get().n, 1);
  assert.equal((await call("/api/events")).status, 404);
});

test("the amount of rendering frames does not change run score or lives", async () => {
  await import("../game-core.js");
  await import("../level.js");
  await import("../ranked-run.js");
  const { create, replay, duration } = globalThis.RankedRun;
  const taps = [300];
  const run = create();
  for (let tick = 0; tick <= duration; tick += 1) {
    run.advance(tick);
    if (taps.includes(tick)) run.tap(tick);
  }
  assert.equal(run.state.score, 50);
  assert.equal(run.state.lives, 0);
  const recomputed = replay([{ end: 1037, taps }]);
  assert.deepEqual(recomputed, { score: 50, end: 1037 });
});

test("D1 quota errors advertise the next retry across origins without changing ordinary errors", async () => {
  const { default: worker } = await import("./worker.mjs");
  const origin = "https://trioracks.github.io";
  const request = () => new Request("https://example.com/api/scores?offset=0", { headers: { Origin: origin } });
  const failure = message => ({ ALLOWED_ORIGIN: origin, DB: { prepare() { throw new Error(message); } } });
  const limited = await worker.fetch(request(), failure("D1_ERROR: Your account has exceeded D1's free tier daily row read limit."));
  assert.equal(limited.status, 503);
  assert.equal(limited.headers.get("access-control-allow-origin"), origin);
  assert.match(limited.headers.get("access-control-expose-headers") ?? "", /retry-after/i);
  const retry = Number(limited.headers.get("retry-after"));
  const untilMidnight = Math.ceil((86_400_000 - (Date.now() % 86_400_000)) / 1000);
  assert.ok(retry >= untilMidnight - 1 && retry <= untilMidnight + 60);
  const generic = await worker.fetch(request(), failure("connection lost"));
  assert.equal(generic.status, 503);
  assert.equal(generic.headers.get("retry-after"), null);
});
