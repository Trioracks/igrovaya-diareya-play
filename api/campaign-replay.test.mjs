import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { createRequire } from "node:module";
import worker from "./worker.mjs";
import { openDatabase, prepareLocalDatabase } from "./local-db.mjs";

const require = createRequire(import.meta.url);
const chuma = require("../chuma-perfect.js");
const chumaOpening = require("../chuma-level.js");
const level3 = require("./legacy-dungeon/core.js");
const chart = require("./legacy-dungeon/chart.js");

const submission = {
  runId: "07ead397-a91f-4d81-a2d9-95d8aa3bad4a",
  name: "КОБА",
  version: "runner-pilot-1",
  attempts: [{ end: 1037, taps: [300] }],
};

function setup() {
  const sql = new DatabaseSync(":memory:");
  prepareLocalDatabase(sql);
  const env = { DB: openDatabase(sql) };
  const call = (body, query = "") => worker.fetch(new Request("http://localhost/api/scores" + query, body === undefined ? {} : {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }), env);
  return { call, sql, env };
}

test("the added record fields preserve rankings saved before the migration", () => {
  const sql = new DatabaseSync(":memory:");
  sql.exec(readFileSync(new URL("./migrations/0001.sql", import.meta.url), "utf8"));
  sql.prepare("INSERT INTO scores (run_id, version, name, score) VALUES (?, ?, ?, ?)")
    .run(submission.runId, submission.version, submission.name, 50);
  prepareLocalDatabase(sql);
  prepareLocalDatabase(sql);
  const row = sql.prepare("SELECT name, score, duration_ms, finish_level, finish_progress FROM scores").get();
  assert.deepEqual({ ...row }, { name: submission.name, score: 50, duration_ms: null, finish_level: null, finish_progress: null });
});

test("continued scores include the previous clear and an authoritative round", async () => {
  const { call, sql } = setup();
  sql.prepare("INSERT INTO scores (run_id, version, name, score, duration_ms, finish_level, finish_progress) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .run(submission.runId, "runner-campaign-4", submission.name, 24000, 300000, 4, 100);
  const proof = { ...submission, version: "runner-campaign-4", dungeon: 6,
    runId: "257e14c7-a387-480d-ab80-680143572a7e", previousRunId: submission.runId,
    attempts: [{ end: 400, taps: [300], outcome: "exit" }] };
  const partial = { ...proof };
  delete partial.previousRunId;
  const standalone = await (await call(partial, "?preview=1")).json();
  const response = await call(proof);
  assert.equal(response.status, 201);
  const combined = await response.json();
  assert.equal(combined.score, 24000 + standalone.score);
  assert.equal(combined.durationMs, 300000 + standalone.durationMs);
  assert.equal(combined.level, 1);
  assert.equal(combined.round, 2);
  assert.equal((await call(proof)).status, 201);
  const next = { ...proof, runId: "1e560d2e-7eaa-4ca2-90da-6dc64a633f42" };
  assert.equal((await call(next)).status, 400);
  assert.equal((await call({ ...next, previousRunId: proof.runId })).status, 400);
});

test("top-level form submission saves verified scores and returns to the game's recovery page", async () => {
  const { call, env } = setup();
  env.ALLOWED_ORIGIN = "https://game.example";
  env.RECOVERY_PATH = "/igrovaya-diareya-play/record-recovery.html";
  const ticket = "857e14c7-a387-480d-ab80-680143572a7e";
  const submit = origin => worker.fetch(new Request("https://worker.example/records/submit", {
    method: "POST", headers: { Origin: origin },
    body: new URLSearchParams({ ticket, proof: JSON.stringify(submission) }),
  }), env);
  assert.equal((await submit("https://elsewhere.example")).status, 403);
  const response = await submit(env.ALLOWED_ORIGIN);
  assert.equal(response.status, 303);
  const location = new URL(response.headers.get("location"));
  assert.equal(location.origin, env.ALLOWED_ORIGIN);
  assert.equal(location.pathname, env.RECOVERY_PATH);
  const receipt = new URLSearchParams(location.hash.slice(1));
  assert.equal(receipt.get("ticket"), ticket);
  assert.equal(receipt.get("run"), submission.runId);
  assert.equal(receipt.get("score"), "50");
  assert.equal(receipt.get("place"), "1");
  assert.deepEqual((await (await call()).json()).scores, [{ name: submission.name, score: 50 }]);
  const board = await worker.fetch(new Request("https://worker.example/records"), env);
  assert.equal(board.status, 200);
  assert.match(await board.text(), /КОБА/);
});

test("the browser-navigation fallback preserves the time and end position in its receipt", async () => {
  const { env } = setup();
  env.ALLOWED_ORIGIN = "https://game.example";
  const proof = { ...submission, version: "runner-campaign-2", dungeon: 2,
    attempts: [{ end: 400, taps: [300], outcome: "exit" }] };
  const response = await worker.fetch(new Request("https://worker.example/records/submit", {
    method: "POST",
    headers: { Origin: env.ALLOWED_ORIGIN },
    body: new URLSearchParams({ ticket: "857e14c7-a387-480d-ab80-680143572a7e", proof: JSON.stringify(proof) }),
  }), env);
  assert.equal(response.status, 303);
  const receipt = new URLSearchParams(new URL(response.headers.get("location")).hash.slice(1));
  assert.equal(receipt.get("durationMs"), "3333");
  assert.equal(receipt.get("level"), "1");
  assert.ok(Number(receipt.get("progress")) > 0);
});

test("replays a partial first level when the player exits through the pause menu", async () => {
  const { call } = setup();
  const result = await call({ ...submission, attempts: [{ end: 400, taps: [300], outcome: "exit" }] });
  assert.equal(result.status, 201);
  assert.deepEqual((await (await call()).json()).scores, [{ name: submission.name, score: 50 }]);
});

test("the current campaign saves the server-calculated time and action points", async () => {
  const { call } = setup();
  const proof = { ...submission, version: "runner-campaign-2", dungeon: 2,
    attempts: [{ end: 400, taps: [300], outcome: "exit" }], chapter2: [], chapter3: [], chapter4: [] };
  const result = await call({ ...proof, durationMs: 1, level: 4, progress: 100 });
  assert.equal(result.status, 201);
  const { score, durationMs, level, progress } = await result.json();
  assert.equal(score, 83);
  assert.equal(durationMs, 3333);
  assert.equal(level, 1);
  assert.ok(progress > 0 && progress < 100);
  assert.deepEqual((await (await call(undefined, "?offset=0")).json()).scores,
    [{ name: submission.name, score, durationMs, level, progress }]);
  assert.deepEqual(await (await call(undefined, "?run=" + submission.runId)).json(),
    { name: submission.name, place: 1, score, durationMs, level, progress });
  assert.equal((await call({ ...proof, chapter4: [{ end: 4, taps: [], outcome: "exit" }] })).status, 400);
});

test("accepts records from the campaign with the new Continue rules", async () => {
  const { call } = setup();
  const proof = { ...submission, version: "runner-campaign-4", dungeon: 6,
    attempts: [{ end: 400, taps: [300], outcome: "exit" }] };
  const response = await call(proof, "?preview=1");
  assert.equal(response.status, 200);
  assert.equal((await response.json()).score, 83);
});

test("the speedrun time keeps failed attempts even when Continue resets the points", async () => {
  const { call } = setup();
  const attempts = [...submission.attempts, { end: 400, taps: [300], outcome: "exit" }];
  const proof = { ...submission, version: "runner-campaign-2", dungeon: 2, attempts };
  const result = await call(proof, "?preview=1");
  assert.equal(result.status, 200);
  const stats = await result.json();
  assert.equal(stats.score, 83);
  assert.equal(stats.durationMs, 11975);
  assert.equal(stats.level, 1);
  assert.ok(stats.progress > 0 && stats.progress < 100);
});

test("rejects chapter two proof after a failed first level", async () => {
  const { call } = setup();
  const result = await call({ ...submission, chapter2: [{ end: 16, outcome: "exit", actions: [] }] });
  assert.equal(result.status, 400);
});

test("previews and saves the player's place below the first ten, with ties in registration order", async () => {
  const { call, sql } = setup();
  const insert = sql.prepare("INSERT INTO scores (run_id, version, name, score, created_at) VALUES (?, ?, ?, ?, unixepoch())");
  for (let n = 0; n < 10; n++) insert.run("old-" + n, submission.version, "old-" + n, 50);
  const { name, ...proof } = submission;
  const preview = await call(proof, "?preview=1");
  assert.equal(preview.status, 200);
  assert.deepEqual(await preview.json(), { place: 11, score: 50 });
  assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM scores").get().n, 10);
  const result = await call(submission);
  assert.equal(result.status, 201);
  assert.deepEqual(await result.json(), { saved: true, place: 11, score: 50 });
  assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM scores").get().n, 11);
  assert.deepEqual((await (await call()).json()).scores.map(row => row.name),
    Array.from({ length: 10 }, (_, n) => "old-" + n));
  assert.equal((await (await call(undefined, "?offset=0")).json()).more, true);
  assert.deepEqual(await (await call(undefined, "?offset=10")).json(), { scores: [{ name, score: 50 }], more: false });
  assert.deepEqual(await (await call(undefined, "?run=" + submission.runId)).json(), { name, place: 11, score: 50 });
  assert.deepEqual(await (await call(submission)).json(), { saved: true, place: 11, score: 50 });
});

test("the public cutoff changes atomically while previous scores remain stored", async () => {
  const { call, sql } = setup();
  const insert = sql.prepare("INSERT INTO scores (run_id, version, name, score) VALUES (?, ?, ?, ?)");
  for (let n = 0; n < 10; n++) insert.run("old-" + n, submission.version, "old-" + n, n);
  const next = { ...submission, runId: "27ead397-a91f-4d81-a2d9-95d8aa3bad4a", name: "ГУК" };
  const results = await Promise.all([call(submission), call(next), call(submission)]);
  assert.deepEqual(results.map(result => result.status), [201, 201, 201]);
  const { scores } = await (await call()).json();
  assert.equal(scores.length, 10);
  assert.deepEqual(scores.slice(0, 2), [{ name: "КОБА", score: 50 }, { name: "ГУК", score: 50 }]);
  assert.equal(scores.at(-1).score, 2);
  assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM scores").get().n, 12);
});

function playChuma(shouldTap = () => true, checkpoint, finishAt = chuma.phases.at(-1).end, tapRules = false, streetTapRules = false) {
  const opening = chumaOpening.createRun(chumaOpening.duration, { autoEntrance: true });
  opening.advance(chuma.phases[0].start);
  const game = chuma.create(1, opening.state.score, { interactive: true, checkpoint, tapRules, streetTapRules });
  const actions = [];
  for (let time = game.snapshot().time; time < finishAt; time += .01) {
    game.advance(time);
    const state = game.snapshot();
    if (state.failed) break;
    if (state.pending && shouldTap(state) && game.tap(time)) actions.push([1, time]);
    if (state.rotaryPrompt && !state.rotaryHeld && game.setRotaryHeld(true, time)) actions.push([2, time]);
    game.takeEvents();
  }
  game.advance(finishAt);
  const state = game.snapshot();
  return { state, proof: { end: state.time, outcome: state.failed ? "failed" : state.complete ? "complete" : "exit", actions, ...(streetTapRules && { streetTapRules }) } };
}

test("Chuma reports 50 percent at the high-five and counts a checkpoint retry from its start", async () => {
  const { replayChapter2 } = await import("./campaign-replay.mjs");
  const { ChumaKobaCues } = globalThis;
  const midway = playChuma(undefined, undefined, 109.95);
  const partial = replayChapter2([midway.proof], true);
  assert.equal(partial.progress, 50);
  assert.equal(partial.played, 67.02);

  const first = playChuma(state => state.hero === "goblin");
  const continued = playChuma(undefined, first.state.kobaCheckpoint);
  const complete = replayChapter2([first.proof, continued.proof], true);
  const expected = ChumaKobaCues.toMusic(first.state.time) - .24 + 112.83 - 68.90;
  assert.ok(Math.abs(complete.played - expected) < .001);
  assert.equal(complete.progress, 100);
});

test("Chuma checks older street taps using their original windows and new attempts using the tighter windows", async () => {
  const { replayChapter2 } = await import("./campaign-replay.mjs");
  const { CampaignScore, ChumaKobaCues } = globalThis;
  const end = ChumaKobaCues.toStory(80.50);
  const legacy = playChuma(undefined, undefined, end, true);
  const current = playChuma(undefined, undefined, end, true, true);
  for (const { state, proof } of [legacy,current]) {
    assert.equal(state.health, 100);
    const result = replayChapter2([proof], true, true);
    assert.equal(result?.score, state.score + CampaignScore.time(80.50));
  }
  const oldTapsUnderNewRules = replayChapter2([{ ...legacy.proof, streetTapRules: true }], true, true);
  assert.ok(oldTapsUnderNewRules.score < replayChapter2([legacy.proof], true, true).score);
  assert.equal(replayChapter2([{ ...current.proof, streetTapRules: false }], true, true), null);
  const { call } = setup();
  assert.equal((await (await call(undefined, "?rules=1")).json()).streetTapRules, true);
});

test("Chuma verifies the half-length TAP rule without changing recorded attempts", async () => {
  const { replayChapter2 } = await import("./campaign-replay.mjs");
  const { ChumaKobaCues } = globalThis;
  const toStory = ChumaKobaCues.toStory;
  const { proof } = playChuma(undefined, undefined, toStory(76.30), true, true);
  const oldAttempt = { ...proof, end: toStory(77.70), actions: [...proof.actions, [1, toStory(76.30)], [1, toStory(76.94)]] };
  const oldReplay = replayChapter2([oldAttempt], true, true);
  const newAttempt = { ...oldAttempt, shortTapRules: true };
  const missed = replayChapter2([newAttempt], true, true);
  const landed = replayChapter2([{ ...newAttempt, actions: [...newAttempt.actions.slice(0, -1), [1, toStory(77.25)]] }], true, true);
  assert.ok(missed.score < oldReplay.score);
  assert.equal(landed.score, oldReplay.score);
  assert.equal(replayChapter2([{ ...newAttempt, shortTapRules: false }], true, true), null);
  const { call } = setup();
  assert.equal((await (await call(undefined, "?rules=1")).json()).shortTapRules, true);
});

test("the last chapter reserves 100 percent for a confirmed finish", async () => {
  const { replayChapter4 } = await import("./campaign-replay.mjs");
  const ride = globalThis.Level4Ride;
  const taps = [2.82, ...ride.potholes.map(hole => hole.beat), ride.chain.beat, ride.kick.beat, ...ride.traffic.map(car => car.beat)];
  assert.equal(replayChapter4([{ end: 14.39, taps, outcome: "exit" }]).progress, 99);
  assert.equal(replayChapter4([{ end: 14.4, taps, outcome: "complete" }]).progress, 100);
});

test("replays Chuma points and a Koba checkpoint from player inputs", async () => {
  const { replayChapter2 } = await import("./campaign-replay.mjs");
  const first = playChuma(state => state.hero === "goblin");
  assert.equal(first.state.hero, "koba");
  assert.equal(first.state.failed, true);
  const continued = playChuma(undefined, first.state.kobaCheckpoint);
  assert.equal(continued.state.complete, true);
  assert.deepEqual(replayChapter2([first.proof, continued.proof]), {
    score: Math.max(first.state.score, continued.state.score),
    cleared: true,
  });
  assert.equal(replayChapter2([{ ...first.proof, outcome: "complete" }]), null);
});

test("replays dungeon checkpoints with the original health and cumulative score", async () => {
  const { replayChapter3 } = await import("./campaign-replay.mjs");
  const initial = level3.createRun(chart);
  const taps = chart.events.filter(event => ["mine", "guard"].includes(event.section) && event.action !== "run-under")
    .map(event => event.hit - .04);
  for (const tap of taps) initial.tap(tap);
  initial.advance(chart.duration);
  const failure = initial.frame();
  assert.equal(failure.phase, "defeated");
  assert.ok(initial.checkpoint.score > 0);
  const continued = level3.createRun(chart, { checkpoint: initial.checkpoint });
  const end = continued.frame().time + .1;
  continued.advance(end);
  const result = replayChapter3([
    { end: failure.time, outcome: "failed", taps },
    { end, outcome: "exit", taps: [] },
  ]);
  assert.deepEqual(result, { score: Math.max(failure.score, continued.frame().score), cleared: false });
  assert.equal(replayChapter3([{ end, outcome: "exit", taps: [end, 0] }]), null);
});

test('current runner rules reject a spam proof while old Dungeon Rap runs still replay', async () => {
  const { replayChapter3 } = await import('./campaign-replay.mjs');
  const { Level3Chart, Level3Core } = globalThis;
  const intro = Level3Chart.sections.find(section => section.id === 'intro').start;
  const old = Level3Core.createRun(Level3Chart, { tapRules: true, campaignScoring: true });
  const taps = [];
  for (let i=0; i*.11<intro; i++) {
    taps.push(i*.11);
    old.tap(i*.11);
  }
  old.advance(intro);
  const attempt = { end: intro, outcome: 'exit', taps };
  assert.equal(old.frame().section.id, 'intro');
  assert.ok(replayChapter3([attempt], 6, true, true, false));
  assert.equal(replayChapter3([attempt], 7, true, true, false), null);
});

test("replays the previous dungeon chart with its own inputs and timing", async () => {
  const { replayChapter3 } = await import("./campaign-replay.mjs");
  const updatedChart = require("../level3/chart.js");
  const updatedCore = require("../level3/core.js");
  const run = updatedCore.createRun(updatedChart, { mode: "play", legacyScoring: true });
  const taps = updatedChart.events.filter(event => event.section === "mine" && event.action !== "run-under")
    .map(event => (event.inputStart ?? event.start) + .035);
  for (const tap of taps) run.tap(tap);
  const end = run.frame().time + .1;
  run.advance(end);
  const state = run.frame();
  assert.equal(state.phase, "running");
  assert.ok(state.score > 0);
  assert.deepEqual(replayChapter3([{ end, taps, outcome: "exit" }], 2), { score: state.score, cleared: false });
});

test("replays the current dungeon's late boxing defeat with the current engine", async () => {
  const { replayChapter3 } = await import("./campaign-replay.mjs");
  const currentChart = require("../level3/chart.js");
  const currentCore = require("../level3/core.js");
  const run = currentCore.createRun(currentChart, { mode: "play" });
  const taps = [];
  for (let time = 0; time <= currentChart.duration; time += .01) {
    run.advance(time);
    const state = run.frame();
    if (state.phase !== "running" || state.knockout?.winner === "opponent") break;
    if (time < 100 && state.promptId && run.tap(time)) taps.push(time);
    run.takeSignals();
  }
  const { time: end, score, knockout } = run.frame();
  assert.equal(knockout.winner, "opponent");
  assert.ok(end > 107);
  const attempt = [{ end, taps, outcome: "failed" }];
  assert.deepEqual(replayChapter3(attempt, 4), { score, cleared: false });
});

const runnerTaps = [
    304, 576, 824, 909, 983, 1326, 1551, 1720, 1809, 1885, 1959, 2035, 2109, 2376,
    2554, 2706, 2930, 3004, 3154, 3230, 3426, 3756, 4112, 4249, 4401, 4626, 4851, 5151,
    5258, 5331, 5409, 5481, 5556, 5631, 5826, 5946, 6156, 6381, 6531, 6756, 6906, 7109,
    7251, 7401, 7626, 7776, 7926, 8028, 8226, 8451, 8676, 8826, 8976, 9126, 9276, 9426,
    9576, 9876, 9951, 10101, 10210, 10326, 10476, 10671, 10776, 11026, 11227, 11446, 11652,
    12074, 12146, 12230, 12336, 12416, 12682, 12770, 12832, 12919, 13286, 13412, 13597,
    13951, 14054, 14188, 14275, 14364, 14488, 14608, 14692, 14812, 14956, 15046, 15148,
    15232, 15358, 15460, 15574, 15730, 15892, 16018, 16186, 16410, 16618,
];

test("the worker saves a checker jump proof after recovery and rejects a false defeat", async () => {
  const { call } = setup();
  const { replayChapter3 } = await import("./campaign-replay.mjs");
  const { RankedRun, CampaignScore } = globalThis;
  const earlierTaps = [6.18, 7.9, 9.18, 10.93, 11.79, 13.03, 13.89, 15.18, 18.24, 19.93, 21.22, 22.08, 22.93];
  const attempt = { model: "checker-jumps", end: 28, outcome: "exit",
    taps: [...earlierTaps, 24.10, 25.16, 25.60, 25.93, 26.70] };
  assert.equal(replayChapter3([attempt], 7, true, true, false)?.score, 2180);
  assert.equal(replayChapter3([attempt], 6, true, true, false), null);
  const recovered = { ...attempt, end: 28.20, taps: [...earlierTaps, 24.70, 25.90, 26.65] };
  assert.equal(replayChapter3([recovered], 7, true, true, false)?.score, 1780);
  const proof = {
    ...submission, version: CampaignScore.version, dungeon: CampaignScore.dungeonVersion,
    attempts: [{ end: RankedRun.duration, taps: runnerTaps }],
    chapter2: [playChuma(undefined, undefined, undefined, true).proof],
    chapter3: [recovered],
  };
  const failed = { ...recovered, outcome: 'failed' };
  assert.equal((await call({ ...proof, chapter3: [failed] }, "?preview=1")).status, 400);
  const response = await call(proof);
  assert.equal(response.status, 201);
  const saved = await response.json();
  assert.equal(saved.level, 3);
  assert.equal((await (await call(undefined, "?run=" + proof.runId)).json()).score, saved.score);
});

test("a missed final breach ends the new attempt at impact and keeps old replays compatible", async () => {
  const { replayChapter3 } = await import("./campaign-replay.mjs");
  const { Level3Chart: chart } = globalThis;
  const hit = chart.pursuitBurst.hit;
  const taps = [6.18, 7.9, 9.18, 10.93, 11.79, 13.03, 13.89, 15.18, 18.24, 19.93, 21.22, 22.08, 22.93,
    24.10, 25.16, 25.60, 25.93, 26.70];
  for (const cue of chart.events.filter(cue => cue.start >= 27.42 && cue.end < hit && cue.action !== "run-under")) {
    const open = cue.inputStart ?? cue.start;
    const close = cue.inputEnd ?? cue.end;
    taps.push(open + (close - open) * .30);
  }
  const attempt = { model: "checker-jumps", end: hit, outcome: "failed", taps, breachStop: true };
  const replay = attempt => replayChapter3([attempt], 7, true, true, false);
  assert.ok(replay(attempt)?.score > 4000);
  assert.equal(replay({ ...attempt, breachStop: undefined }), null);
  assert.ok(replay({ ...attempt, breachStop: undefined, end: 62.57, outcome: "exit" }));
  assert.equal(replay({ ...attempt, end: 62.57 }), null);
  assert.equal(replay({ ...attempt, taps: [...taps, hit - .20] }), null);
});

test("former first-level checkpoint attempts still replay for the published campaign version", async () => {
  const { call } = setup();
  const { FirstLevel, RankedRun, CampaignScore } = globalThis;
  const chart = FirstLevel.makeLevel(undefined, { legacyBridge: true, legacyCheckpoints: true });
  const taps = runnerTaps.filter(tick => tick < 7350);
  const lost = RankedRun.create(chart, undefined, true);
  for (const tick of taps) lost.tap(tick);
  lost.advance(RankedRun.duration);
  assert.equal(lost.state.lives, 0);
  assert.equal(lost.state.checkpoint, "village");

  const first = { end: Math.round(lost.state.time * 120), taps };
  const village = RankedRun.create(chart, "village", true);
  const fromVillage = { end: village.startTick + 12, outcome: "exit", taps: [], checkpoint: "village" };
  const proof = { ...submission, dungeon: 6, attempts: [first, fromVillage] };
  assert.equal((await call({ ...proof, version: CampaignScore.tapRulesVersion }, "?preview=1")).status, 200);
  const prior = { ...proof, version: CampaignScore.continueRulesVersion };
  const current = { ...proof, version: CampaignScore.version, dungeon: CampaignScore.dungeonVersion };
  assert.equal((await call(prior, "?preview=1")).status, 400);
  assert.equal((await call(current, "?preview=1")).status, 400);

  const fromStart = { end: 12, outcome: "exit", taps: [] };
  for (const record of [prior, current]) {
    assert.equal((await call({ ...record, attempts: [first, fromStart] }, "?preview=1")).status, 200);
  }
  assert.equal((await call({ ...current, dungeon: 6, attempts: [first, fromStart] }, "?preview=1")).status, 400);
});

test("current first-level Continue uses only the checkpoint at the village entrance", async () => {
  const { call } = setup();
  const { FirstLevel, RankedRun, CampaignScore } = globalThis;
  const chart = FirstLevel.makeLevel();
  assert.deepEqual(chart.checkpoints, [{ id: "village", time: chart.bridge.exit + .16 }]);
  const taps = runnerTaps.filter(tick => tick < chart.bridge.start * 120)
    .concat([6146, 6371, 6491, 6596, 6746, 7106]).map(tick => tick - 4)
    .concat([1048, 1166, 2179], runnerTaps.filter(tick => tick >= 7251 && tick < 13000))
    .sort((a, b) => a - b);

  const lost = RankedRun.create(chart, undefined, true);
  for (const tick of taps) lost.tap(tick);
  lost.advance(RankedRun.duration);
  assert.equal(lost.state.lives, 0);
  assert.ok(lost.state.time > 110, "the route passes the former checkpoint at Gogol");
  assert.equal(lost.state.checkpoint, "village");

  const retry = RankedRun.create(chart, lost.state.checkpoint, true);
  assert.equal(retry.startTick, Math.ceil(chart.checkpoints[0].time * 120));
  assert.equal(retry.state.lives, 3);
  assert.equal(retry.state.score, 0);
  retry.advance(retry.startTick + 24);

  const proof = { ...submission, version: CampaignScore.version, dungeon: CampaignScore.dungeonVersion, bridge: "kamikaze",
    attempts: [
      { end: Math.round(lost.state.time * 120), taps },
      { end: retry.startTick + 24, outcome: "exit", taps: [], checkpoint: "village" },
    ] };
  const supported = await (await call(undefined, "?rules=1")).json();
  assert.equal(supported.bridgeContinue, true);
  const response = await call(proof);
  assert.equal(response.status, 201);
  const saved = await response.json();
  assert.equal(saved.score, retry.state.score);
  assert.equal(saved.level, 1);
});

test("current Dungeon Rap proofs replay Continue at the entrance to Guk’s part", async () => {
  const { replayChapter3 } = await import("./campaign-replay.mjs");
  const { Level3Core, Level3Chart } = globalThis;
  const intro = Level3Chart.sections.find(section => section.id === "intro");
  const run = Level3Core.createRun(Level3Chart, { mode: "play", campaignScoring: true, tapRules: true });
  const taps = [];
  for (let time = 0; time <= intro.start + .001; time += .01) {
    run.advance(time);
    if (run.frame().promptId && run.tap(time)) taps.push(time);
    run.takeSignals();
  }
  run.advance(Level3Chart.duration);
  assert.equal(run.phase, "defeated");
  assert.equal(run.checkpoint.section, "intro");
  const attempts = [
    { end: run.frame().time, outcome: "failed", taps },
    { end: intro.start + .25, outcome: "exit", taps: [] },
  ];
  assert.equal(replayChapter3(attempts, 6, true, true, false)?.cleared, false);
  assert.equal(replayChapter3(attempts, 6, true, true, true), null);
});

test("saves a partial third chapter or the verified final, with one continuous gameplay timer", async () => {
  const { call } = setup();
  const lost = playChuma(state => state.hero === "goblin");
  const continued = playChuma(undefined, lost.state.kobaCheckpoint);
  const dungeonTaps = chart.events.filter(event => event.action !== "run-under").map(event => event.hit - .04);
  const body = {
    ...submission,
    attempts: [{ end: globalThis.RankedRun.duration, taps: runnerTaps }],
    chapter2: [lost.proof, continued.proof],
    chapter3: [{ end: chart.duration, outcome: "complete", taps: dungeonTaps }],
  };
  assert.equal((await call({ ...body, chapter2: [lost.proof] })).status, 400);
  assert.equal((await call(body)).status, 201);
  assert.deepEqual((await (await call()).json()).scores, [{ name: submission.name, score: 23855 }]);

  const campaign = {
    ...body, runId: "3e560d2e-7eaa-4ca2-90da-6dc64a633f42",
    version: "runner-campaign-2", dungeon: 2,
    chapter3: [{ end: 2.1, outcome: "exit", taps: [] }], chapter4: [],
  };
  const current = await call(campaign);
  assert.equal(current.status, 201);
  const chumaPointsSinceContinue = continued.state.score - lost.state.kobaCheckpoint.score + 485;
  const partial = await current.json();
  assert.equal(partial.score, chumaPointsSinceContinue + 21);
  assert.equal(partial.level, 3);
  assert.equal(partial.progress, 1);

  const { Level3Core, Level3Chart, Level4Ride: ride } = globalThis;
  const { legacyEfim } = await import("./legacy-dungeon/efim-v3.mjs");
  const legacyChart = { ...Level3Chart, events: [
    ...Level3Chart.events.filter(event => event.section !== "efim"), ...legacyEfim,
  ] };
  const dungeon = Level3Core.createRun(legacyChart, { mode: "play", campaignScoring: true, legacyScoring: true });
  const taps = [];
  for (let time = 0; time < Level3Chart.duration; time += .01) {
    dungeon.advance(time);
    if (dungeon.frame().promptId && dungeon.tap(time)) taps.push(time);
    dungeon.takeSignals();
  }
  dungeon.advance(Level3Chart.duration);
  assert.equal(dungeon.frame().phase, "complete");
  const finale = {
    ...campaign, runId: "c2d14192-e792-471b-a791-29283d3f3429", dungeon: 3,
    chapter3: [{ end: Level3Chart.duration, taps, outcome: "complete" }],
    chapter4: [{
      end: ride.duration, outcome: "complete",
      taps: [2.82, ...ride.potholes.map(hole => hole.beat), ride.chain.beat, ride.kick.beat, ...ride.traffic.map(car => car.beat)],
    }],
  };
  const response = await call(finale);
  assert.equal(response.status, 201);
  const complete = await response.json();
  assert.equal(complete.level, 4);
  assert.equal(complete.progress, 100);
  const intro = Level3Chart.sections.find(section => section.id === "intro");
  const victory = Level3Chart.sections.find(section => section.id === "victory");
  const additionalPlay = Level3Chart.moments.wallBreak + victory.start - intro.end - 2.1 + ride.duration;
  assert.ok(Math.abs(complete.durationMs - partial.durationMs - additionalPlay * 1000) <= 1);
  const wallTap = dungeon.frame().inputs.wall;
  const previousTaps = taps.map(tap => tap === wallTap ? Level3Chart.previousWall.hit - .16 : tap);
  const oldChart = await call({ ...finale, dungeon: 2,
    chapter3: [{ ...finale.chapter3[0], taps: previousTaps }] }, "?preview=1");
  assert.equal(oldChart.status, 200);
  const previous = await oldChart.json();
  assert.equal(previous.score, complete.score);
  assert.ok(Math.abs(previous.durationMs - complete.durationMs - (intro.start - Level3Chart.moments.wallBreak) * 1000) <= 1);

  const latest = Level3Core.createRun(Level3Chart, { mode: "play", campaignScoring: true, legacyFatality: true });
  const latestTaps = [];
  for (let time = 0; time < Level3Chart.duration; time += .01) {
    latest.advance(time);
    if (latest.frame().promptId && latest.frame().promptId !== "efim-4" && latest.tap(time)) latestTaps.push(time);
  }
  latest.advance(Level3Chart.duration);
  assert.equal(latest.frame().phase, "complete");
  assert.equal(latest.frame().results["efim-4"], "miss");
  const updated = await call({ ...finale, dungeon: 4, chapter3: [
    { ...finale.chapter3[0], taps: latestTaps },
  ] }, "?preview=1");
  assert.equal(updated.status, 200);
  const verified = await updated.json();
  assert.equal(verified.progress, 100);
  assert.equal(verified.score, chumaPointsSinceContinue + latest.frame().score + Math.floor(ride.duration * 10));
  const timedChuma = playChuma(undefined, undefined, undefined, true);
  assert.equal(timedChuma.proof.outcome, "complete");
  const timed = await call({ ...finale, version: "runner-campaign-3", dungeon: 4, chapter2: [timedChuma.proof],
    chapter3: [{ ...finale.chapter3[0], taps: latestTaps }] }, "?preview=1");
  assert.equal(timed.status, 200);
  const timedResult = await timed.json();
  assert.equal(timedResult.level, 4);
  assert.equal(timedResult.progress, 100);
  const withFinisherTap = (dungeon, tap) => call({
    ...finale, version: "runner-campaign-3", dungeon, chapter2: [timedChuma.proof],
    chapter3: [{ ...finale.chapter3[0], taps: [...latestTaps, tap] }],
  }, "?preview=1");
  assert.equal((await withFinisherTap(5, 112.50)).status, 200);
  assert.equal((await withFinisherTap(6, 112.50)).status, 400);
  assert.equal((await withFinisherTap(6, 112.66)).status, 200);
  const failed = Level3Core.createRun(Level3Chart, { mode: "play", campaignScoring: true, tapRules: true });
  for (const tap of latestTaps) failed.tap(tap);
  failed.advance(Level3Chart.duelVolley.duelFinisher.hit);
  const loss = failed.frame();
  assert.equal(loss.knockout.kind, "soul-drain");
  const drainedRun = await call({ ...finale, version: "runner-campaign-3", dungeon: 6,
    chapter2: [timedChuma.proof], chapter3: [{ end: loss.time, taps: latestTaps, outcome: "failed" }],
    chapter4: [] }, "?preview=1");
  assert.equal(drainedRun.status, 200);
  assert.equal((await drainedRun.json()).level, 3);
});

test("the full getaway checks its own input format and result", async () => {
  const { replayChapter4 } = await import("./campaign-replay.mjs");
  const exit = { model: "getaway", opening: 0, end: 3.2, outcome: "exit", taps: [[2.87, null, null]] };
  assert.ok(replayChapter4([exit]).score > 0);
  assert.equal(replayChapter4([{ ...exit, outcome: "complete" }]), null);
  assert.equal(replayChapter4([{ ...exit, opening: 50 }]), null);
  assert.equal(replayChapter4([{ ...exit, taps: [2.87] }]), null);
});


test("Dungeon fireball proofs replay the actual landing or fall while old proofs keep their buffered jumps", async () => {
  const { replayChapter3 } = await import("./campaign-replay.mjs");
  const { Level3Core, Level3Chart, CampaignScore } = globalThis;
  const checker = { "step-one": 25.16, "step-two": 25.93, "step-three": 26.70 };
  const jumps = { flame: 30.13, "skull-two": 30.56, "skull-three": 30.99, "skull-four": 31.42, pyro: 31.84 };
  const normalTaps = Level3Chart.events.filter(cue => cue.start < 34.15 && cue.action !== "run-under")
    .map(cue => {
      const open = cue.inputStart ?? cue.start;
      return checker[cue.id] ?? jumps[cue.id] ?? open + ((cue.inputEnd ?? cue.end) - open) * .26;
    });
  const oldChecker = { end: 34.15, taps: normalTaps, model: "checker-jumps", outcome: "exit" };
  const fire = { ...oldChecker, model: "fire-jumps" };
  const dungeon = CampaignScore.dungeonVersion;
  const replay = attempt => replayChapter3([attempt], dungeon, true, true, false);
  assert.equal(replay(fire)?.score, 2740);
  assert.deepEqual(replay(oldChecker), replay(fire));

  const run = Level3Core.createRun(Level3Chart, {
    checkerJumps: true, fireJumps: true, campaignScoring: true, tapRules: true, runnerTapRules: true,
  });
  const earlyTaps = [...normalTaps.filter(time => time < 29), 29.89, 30.73, 30.99, 31.42, 31.84];
  for (const tap of earlyTaps) run.tap(tap);
  run.advance(34.15);
  assert.equal(run.frame().section.id, "water");
  assert.equal(run.frame().hearts, 2);
  assert.equal(run.frame().results.flame, "miss");
  assert.equal(run.frame().results['skull-two'], "skipped");
  const recovered = { ...fire, end: run.frame().time, taps: earlyTaps };
  assert.equal(replay(recovered)?.score, run.frame().score);
  assert.notDeepEqual(replay({ ...recovered, model: "checker-jumps" }), replay(recovered));
  assert.equal(replayChapter3([fire], 6, true, true, false), null);
  assert.equal((await (await setup().call(undefined, "?rules=1")).json()).fireJumps, true);
});
