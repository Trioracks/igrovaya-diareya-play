import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import "../campaign-score.js";

async function setup(fetch, localStorage = {}, search = "", clock = Date) {
  const source = await readFile(new URL("../leaderboard.js", import.meta.url), "utf8");
  Object.defineProperties(localStorage, {
    getItem: { value: name => localStorage[name] ?? null },
    setItem: { value: (name, value) => { localStorage[name] = value; } },
    removeItem: { value: name => { delete localStorage[name]; } },
  });
  const elements = new Map();
  const rows = [];
  function element(selector) {
    if (!elements.has(selector)) {
      elements.set(selector, {
        hidden: true, listeners: {}, dataset: {},
        focus() {}, replaceChildren() { rows.length = 0; },
        addEventListener(name, callback) { this.listeners[name] = callback; },
        insertRow() {
          const cells = [];
          cells.dataset = {};
          rows.push(cells);
          return { dataset: cells.dataset, insertCell() { const cell = {}; cells.push(cell); return cell; } };
        },
      });
    }
    return elements.get(selector);
  }
  const window = {
    RankedRun: { version: "runner-pilot-1" }, LeaderboardApiOrigin: "",
    FirstLevel: { duration: 140, stageAt: () => "city" },
    CampaignScore: globalThis.CampaignScore,
    addEventListener() {},
  };
  let uuid = 0;
  const scheduled = [];
  runInNewContext(source, {
    window, localStorage, document: { querySelector: element, addEventListener() {} },
    navigator: { onLine: true }, crypto: { randomUUID: () => String(++uuid) },
    AbortController, URLSearchParams, location: {search}, fetch, Date: clock,
    setTimeout(callback, delay) { return scheduled.push({ callback, delay }); }, clearTimeout() {},
  });
  const settle = () => new Promise(resolve => setImmediate(resolve));
  await settle();
  window.GameLeaderboard.openBoard("Рекорды", () => {});
  await settle();
  return { element, rows, settle, scheduled, leaderboard: window.GameLeaderboard };
}

test("test cohort, fatal obstacle and game score remain in the offline queue under the same run ID", async () => {
  const storage = {};
  const { leaderboard } = await setup(async path => Response.json(path === "/api/events" ? { saved:true }
    : { scores:[], more:false }), storage, "?test=qa-tester");
  leaderboard.closeBoard();
  leaderboard.start();
  leaderboard.finishAttempt({ time:58, score:2000 }, "clear");
  leaderboard.chapterEvent("stage2_start", { time:0,zone:"prologue" });
  leaderboard.chapterEvent("stage2_continue", { time:35,zone:"L04" });
  leaderboard.chapterEvent("stage2_zone", { time:84.6,zone:"S04" });
  leaderboard.chapterEvent("stage2_zone", { time:84.7,zone:"S04" });
  leaderboard.chapterEvent("stage2_damage", { time:85.20,zone:"S04",cause:"sewerDodge",value:25 });
  leaderboard.chapterEvent("stage2_death", { time:85.55,zone:"S05" });
  leaderboard.chapterAttempt(2, { end:85.20, outcome:"failed", actions:[] }, 1200);
  leaderboard.offer("Game Over", () => {});
  const batch = JSON.parse(storage["igrovaya.leaderboard.health-event.2"]);
  assert.equal(batch.events.filter(event => event.kind === "stage2_zone").length, 1);
  assert.equal(batch.events.find(event => event.kind === "test_run").cause, "qa-tester");
  assert.deepEqual(batch.events.at(-2), {seq:8,attempt:2,round:1,at:85200,kind:"stage2_death",zone:"S04",cause:"sewerDodge",value:null});
  assert.equal(batch.events.at(-1).value, 3200);
  assert.equal(batch.events.at(-1).kind, "stage2_result");
  assert.ok(!Object.keys(storage).some(key => key.includes(".score.")));
});

test("a saved clear unlocks the next round until it is lost or abandoned", async () => {
  const storage = {};
  const { leaderboard, element } = await setup(async path => {
    if (path === "/api/scores") throw new Error("offline");
    return Response.json(path === "/api/events" ? { saved: true } : { scores: [] });
  }, storage);
  leaderboard.closeBoard();
  leaderboard.start();
  leaderboard.finishAttempt({ time: 58, score: 2000 }, "clear");
  leaderboard.chapterAttempt(4, { end: 96, outcome: "complete", taps: [] }, 1500);
  leaderboard.offer("Game Clear", () => {});
  assert.equal(leaderboard.continuation(), null);
  element("#score-name").value = "Гоблин";
  element("#score-form").listeners.submit({ preventDefault() {} });
  assert.equal(leaderboard.modalOpen, false);
  assert.equal(leaderboard.continuation().score, 3500);

  leaderboard.start(true);
  assert.equal(leaderboard.currentScore(1, 120), 3620);
  leaderboard.resetScores();
  assert.equal(leaderboard.currentScore(1, 0), 3500);
  leaderboard.finishAttempt({ time: 15, score: 250 }, "death");
  leaderboard.offer("Game Over", () => {});
  assert.equal(leaderboard.continuation(), null);
  assert.equal(element("#submit-score-value").textContent, "3750");
  element("#score-name").value = "Гоблин";
  element("#score-form").listeners.submit({ preventDefault() {} });
  const result = JSON.parse(storage["igrovaya.leaderboard.score.3"]);
  assert.equal(result.previousRunId, "2");
  assert.equal(result.round, 2);
  assert.equal(leaderboard.modalOpen, false);
  leaderboard.start();
  assert.equal(leaderboard.currentScore(1, 0), 0);
});

test("respawning across a gap does not turn its missed tap into a second successful event", async () => {
  const storage = {};
  const { leaderboard } = await setup(async path => Response.json(path === "/api/events" ? { saved:true }
    : { scores:[], more:false }), storage);
  leaderboard.closeBoard();
  leaderboard.start();
  const object = {id:"worksite-gap"};
  leaderboard.trace({time:7.55},[{kind:"fall",lifeLost:true,time:7.55,object}]);
  leaderboard.trace({time:9.16},[{kind:"tap-clear",time:9.16,object}]);
  const {events} = JSON.parse(storage["igrovaya.leaderboard.health-event.2"]);
  assert.deepEqual(events.filter(event=>event.kind==="stage1_tap").map(({cause,value})=>[cause,value]),
    [["worksite-gap",0]]);
});

test("a continued first-level attempt reports the actual checkpoint start", async () => {
  const storage = {};
  const { leaderboard } = await setup(async () => Response.json({ scores: [], more: false }), storage);
  leaderboard.closeBoard();
  leaderboard.start();
  leaderboard.startAttempt("village", 59.775);
  const { events } = JSON.parse(storage["igrovaya.leaderboard.health-event.2"]);
  const starts = events.filter(event => event.kind === "start");
  assert.deepEqual(starts.map(event => [event.attempt, event.at]), [[1, 0], [2, 59775]]);
});

test("saving a score starts immediately while a game event request is stalled", async () => {
  let eventRequests = 0;
  const submissions = [];
  const stalled = new Promise(() => {});
  const { element, settle, leaderboard } = await setup(async (path, options) => {
    if (path === "/api/events") {
      eventRequests++;
      return stalled;
    }
    if (path === "/api/scores?rules=1") return Response.json({ versions: [globalThis.CampaignScore.version] });
    if (path === "/api/scores" && options.method === "POST") {
      submissions.push(JSON.parse(options.body));
      return Response.json({ saved: true, score: 20, place: 2 });
    }
    return Response.json({ scores: [], more: false });
  });
  assert.equal(eventRequests, 1);
  leaderboard.start();
  leaderboard.finishAttempt({ time: 2, score: 20 }, "exit", "exit");
  leaderboard.offer("Рекорды", () => {});
  element("#score-name").value = "ГУК";
  element("#score-form").listeners.submit({ preventDefault() {} });
  await settle();
  assert.equal(submissions.length, 1);
  assert.equal(submissions[0].name, "ГУК");
  assert.equal(element("#leaderboard-message").textContent, "Результат сохранён");
  assert.equal(element("#player-place").textContent, "2");
});

test("the records screen can retry a pending score while the public table still loads", async () => {
  const key = "igrovaya.leaderboard.score.b407e5dc-4ad0-46bb-aa03-985bd5b14d29";
  const record = { runId: key.split(".").at(-1), name: "КОБА" };
  const localStorage = { [key]: JSON.stringify(record) };
  let submissions = 0;
  let acceptRetry;
  const retryResponse = new Promise(resolve => { acceptRetry = resolve; });
  const fetch = async (path, options) => {
    if (path === "/api/scores" && options.method === "POST") {
      assert.deepEqual(JSON.parse(options.body), record);
      submissions++;
      return submissions === 1 ? Response.json({}, { status: 503 }) : retryResponse;
    }
    if (path === "/api/events") return Response.json({ saved: true });
    return Response.json({ scores: [{ name: "ГУК", score: 100 }], more: false });
  };
  const { element, settle } = await setup(fetch, localStorage);
  assert.equal(submissions, 1);
  assert.ok(localStorage[key]);
  const retry = element("#retry-leaderboard");
  assert.equal(retry.hidden, false);
  assert.equal(retry.textContent, "Повторить отправку");
  assert.match(element("#leaderboard-message").textContent, /на устройстве/);
  retry.listeners.click();
  retry.listeners.click();
  await settle();
  assert.equal(submissions, 2);
  assert.equal(retry.disabled, true);
  assert.match(element("#leaderboard-message").textContent, /отправляем/i);
  assert.ok(localStorage[key]);
  acceptRetry(Response.json({ saved: true, score: 50, place: 2, durationMs: 125632, level: 2, progress: 50 }));
  await settle();
  assert.equal(submissions, 2);
  assert.equal(localStorage[key], undefined);
  assert.equal(retry.hidden, true);
  assert.equal(element("#leaderboard-message").textContent, "Результат сохранён");
  assert.deepEqual(JSON.parse(localStorage["igrovaya.leaderboard.personal"]), {
    ...record, score: 50, place: 2, durationMs: 125632, level: 2, progress: 50,
  });
  assert.equal(element("#submit-score-details").textContent, "Время 02:05,6 · Уровень 2 (50%)");
});

test("a connection failure keeps the record and exposes the separate recovery page", async () => {
  const id = "b407e5dc-4ad0-46bb-aa03-985bd5b14d29";
  const key = "igrovaya.leaderboard.score." + id;
  const storage = { [key]: JSON.stringify({ runId:id, name:"ГУК" }) };
  const { element } = await setup(async (path,options) => {
    if (path === "/api/scores" && options.method === "POST") throw new TypeError("Network unavailable");
    return Response.json({ scores:[], more:false });
  },storage);
  assert.ok(storage[key]);
  assert.equal(element("#recover-score").hidden,false);
});

test("the game shows the same-origin table while the live request cannot connect", async () => {
  const scores = Array.from({ length: 11 }, (_, rank) => ({ name: rank ? "Игрок" + rank : "Tester", score: 22455 - rank }));
  Object.assign(scores[0], { durationMs: 345600, level: 4, progress: 100 });
  const { element, rows } = await setup(async path => {
    if (path === "./leaderboard-snapshot.json") return Response.json({ scores, updatedAt: new Date().toISOString() });
    throw new TypeError("Live leaderboard is unreachable");
  });
  assert.equal(rows[0][1].textContent, "Tester");
  assert.equal(rows[0][2].textContent, 22455);
  assert.equal(rows[0][3].textContent, "05:45,6");
  assert.equal(rows[0][4].textContent, "Полное прохождение");
  assert.equal(rows[1][3].textContent, "—");
  assert.equal(rows[1][4].textContent, "—");
  assert.equal(rows.length, 10);
  assert.match(element("#leaderboard-message").textContent, /копия таблицы/i);
  element("#more-leaderboard").listeners.click();
  assert.equal(rows.length, 11);
});


test("new getaway records stay queued until the leaderboard can verify them", async () => {
  const runId = "fe29ac4b-b534-4e98-b9e0-c3bbca29719e";
  const key = "igrovaya.leaderboard.score." + runId;
  const record = { runId, name: "КОБА", bridge: "kamikaze" };
  const storage = { [key]: JSON.stringify(record) };
  let updated = false;
  let submissions = 0;
  const { element, settle } = await setup(async (path, options) => {
    if (path === "/api/scores?rules=1") return Response.json(updated ? { getaway: true } : { scores: [] });
    if (path === "/api/scores" && options.method === "POST") {
      submissions++;
      assert.deepEqual(JSON.parse(options.body), record);
      return Response.json({ saved: true, score: 100, place: 2 });
    }
    return Response.json({ scores: [], more: false });
  }, storage);
  assert.equal(submissions, 0);
  assert.ok(storage[key]);
  assert.match(element("#leaderboard-message").textContent, /сервер рекордов ещё обновляется/i);
  updated = true;
  element("#retry-leaderboard").listeners.click();
  await settle();
  assert.equal(submissions, 1);
  assert.equal(storage[key], undefined);
});


test("a Worker that supports the getaway can still be too old for the current campaign format", async () => {
  const runId = "fe29ac4b-b534-4e98-b9e0-c3bbca29719f";
  const key = "igrovaya.leaderboard.score." + runId;
  const version = globalThis.CampaignScore.version;
  const record = { runId, name: "КОБА", version, bridge: "kamikaze" };
  const storage = { [key]: JSON.stringify(record) };
  let updated = false;
  let submissions = 0;
  const { element, settle } = await setup(async (path, options) => {
    if (path === "/api/scores?rules=1") {
      return Response.json(updated ? { getaway: true, versions: [version] } : { getaway: true });
    }
    if (path === "/api/scores" && options.method === "POST") {
      submissions++;
      assert.deepEqual(JSON.parse(options.body), record);
      return Response.json({ saved: true, score: 100, place: 2 });
    }
    return Response.json({ scores: [], more: false });
  }, storage);
  assert.equal(submissions, 0);
  assert.ok(storage[key]);
  assert.ok(Object.keys(storage).some(key => key.includes(".event.")));
  updated = true;
  element("#retry-leaderboard").listeners.click();
  await settle();
  assert.equal(submissions, 1);
  assert.equal(storage[key], undefined);
});

test("second-round records wait for support even when ordinary records work", async () => {
  const runId = "fe29ac4b-b534-4e98-b9e0-c3bbca29719f";
  const key = "igrovaya.leaderboard.score." + runId;
  const version = globalThis.CampaignScore.version;
  const record = { runId, name: "КОБА", version, previousRunId: "fe29ac4b-b534-4e98-b9e0-c3bbca29719e" };
  const storage = { [key]: JSON.stringify(record) };
  let rounds = false;
  let submissions = 0;
  const { element, settle } = await setup(async (path, options) => {
    if (path === "/api/scores?rules=1") return Response.json({ getaway: true, versions: [version], rounds });
    if (path === "/api/scores" && options.method === "POST") {
      submissions++;
      assert.deepEqual(JSON.parse(options.body), record);
      return Response.json({ saved: true, score: 100, place: 2, round: 2 });
    }
    return Response.json({ scores: [], more: false });
  }, storage);
  assert.equal(submissions, 0);
  assert.ok(storage[key]);
  rounds = true;
  element("#retry-leaderboard").listeners.click();
  await settle();
  assert.equal(submissions, 1);
  assert.equal(storage[key], undefined);
});

test("checker jump records wait for the worker capability while existing dungeon records can sync", async () => {
  const version = globalThis.CampaignScore.version;
  const runId = "fe29ac4b-b534-4e98-b9e0-c3bbca2971ab";
  const oldId = "fe29ac4b-b534-4e98-b9e0-c3bbca2971ac";
  const key = "igrovaya.leaderboard.score." + runId;
  const oldKey = "igrovaya.leaderboard.score." + oldId;
  const record = { runId, name: "КОБА", version, chapter3: [{ model: "checker-jumps" }] };
  const old = { ...record, runId: oldId, chapter3: [{ outcome: "exit" }] };
  const storage = { [oldKey]: JSON.stringify(old), [key]: JSON.stringify(record) };
  let checkerJumps = false;
  const sent = [];
  const { element, settle } = await setup(async (path, options) => {
    if (path === "/api/scores?rules=1") return Response.json({ versions: [version], checkerJumps });
    if (path === "/api/scores" && options.method === "POST") {
      sent.push(JSON.parse(options.body));
      return Response.json({ saved: true, score: 100, place: 2 });
    }
    return Response.json({ scores: [], more: false });
  }, storage);
  assert.deepEqual(sent, [old]);
  assert.ok(storage[key]);
  checkerJumps = true;
  element("#retry-leaderboard").listeners.click();
  await settle();
  assert.deepEqual(sent, [old, record]);
  assert.equal(storage[key], undefined);
});

test("a failed breach waits for its worker capability while existing records still sync", async () => {
  const version = globalThis.CampaignScore.version;
  const runId = "fe29ac4b-b534-4e98-b9e0-c3bbca2971ad";
  const oldId = "fe29ac4b-b534-4e98-b9e0-c3bbca2971ae";
  const key = "igrovaya.leaderboard.score." + runId;
  const oldKey = "igrovaya.leaderboard.score." + oldId;
  const record = { runId, name: "КОБА", version, chapter3: [{ model: "checker-jumps", breachStop: true }] };
  const old = { ...record, runId: oldId, chapter3: [{ model: "checker-jumps", outcome: "exit" }] };
  const storage = { [oldKey]: JSON.stringify(old), [key]: JSON.stringify(record) };
  let breachStop = false;
  const sent = [];
  const { element, settle } = await setup(async (path, options) => {
    if (path === "/api/scores?rules=1") return Response.json({ versions: [version], checkerJumps: true, breachStop });
    if (path === "/api/scores" && options.method === "POST") {
      sent.push(JSON.parse(options.body));
      return Response.json({ saved: true, score: 100, place: 2 });
    }
    return Response.json({ scores: [], more: false });
  }, storage);
  assert.deepEqual(sent, [old]);
  assert.ok(storage[key]);
  breachStop = true;
  element("#retry-leaderboard").listeners.click();
  await settle();
  assert.deepEqual(sent, [old, record]);
  assert.equal(storage[key], undefined);
});

test("a record using the tighter Chuma taps waits until its replay is supported", async () => {
  const runId = "fe29ac4b-b534-4e98-b9e0-c3bbca2971ab";
  const version = globalThis.CampaignScore.version;
  const key = "igrovaya.leaderboard.score." + runId;
  const score = { runId, name: "KOBA", version, chapter2: [{ streetTapRules: true }] };
  const storage = { [key]: JSON.stringify(score) };
  let streetTapRules = false;
  const sent = [];
  const { element, settle } = await setup(async (path, options) => {
    if (path === "/api/scores?rules=1") return Response.json({ versions: [version], streetTapRules });
    if (path === "/api/scores" && options.method === "POST") {
      sent.push(JSON.parse(options.body));
      return Response.json({ saved: true, score: 100, place: 2 });
    }
    return Response.json({ scores: [], more: false });
  }, storage);
  assert.deepEqual(sent, []);
  assert.ok(storage[key]);
  streetTapRules = true;
  element("#retry-leaderboard").listeners.click();
  await settle();
  assert.deepEqual(sent, [score]);
  assert.equal(storage[key], undefined);
});

test("records rejected during the format rollout return to the queue once", async () => {
  const runId = "fe29ac4b-b534-4e98-b9e0-c3bbca2971aa";
  const reject = "igrovaya.leaderboard.rejected." + runId;
  const queue = "igrovaya.leaderboard.score." + runId;
  const version = globalThis.CampaignScore.version;
  const record = { runId, name: "КОБА", version, bridge: "kamikaze" };
  const storage = { [reject]: JSON.stringify(record) };
  let allow = false;
  let submissions = 0;
  const { element, settle } = await setup(async (path, options) => {
    if (path === "/api/scores?rules=1") return Response.json({ getaway: true, versions: [version] });
    if (path === "/api/scores" && options.method === "POST") {
      submissions++;
      assert.deepEqual(JSON.parse(options.body), record);
      return allow ? Response.json({ saved: true, score: 225, place: 2 }) : Response.json({}, { status: 503 });
    }
    return Response.json({ scores: [], more: false });
  }, storage);
  assert.equal(submissions, 1);
  assert.ok(storage[queue]);
  assert.ok(storage[reject]);
  allow = true;
  element("#retry-leaderboard").listeners.click();
  await settle();
  assert.equal(submissions, 2);
  assert.equal(storage[queue], undefined);
  assert.equal(storage[reject], undefined);
});


test("physical fireball records wait until the worker supports their replay model", async () => {
  const runId = "fe29ac4b-b534-4e98-b9e0-c3bbca29719d";
  const key = "igrovaya.leaderboard.fire-score." + runId;
  const version = globalThis.CampaignScore.version;
  const record = { runId, name: "КОБА", version, chapter3: [{ model: "fire-jumps" }] };
  const storage = { [key]: JSON.stringify(record) };
  let fireJumps = false;
  let submissions = 0;
  const { scheduled, settle } = await setup(async (path, options) => {
    if (path === "/api/scores?rules=1") return Response.json({ versions: [version], checkerJumps: true, fireJumps });
    if (path === "/api/scores" && options.method === "POST") {
      submissions++;
      assert.deepEqual(JSON.parse(options.body), record);
      return Response.json({ saved: true, score: 100, place: 2 });
    }
    return Response.json({ scores: [], more: false });
  }, storage);
  assert.equal(submissions, 0);
  assert.ok(storage[key]);
  fireJumps = true;
  const retry = scheduled.find(timer => timer.delay === 60_000);
  assert.ok(retry);
  retry.callback();
  await settle();
  assert.equal(submissions, 1);
  assert.equal(storage[key], undefined);
});

test("health telemetry waits for the migrated Worker and retries automatically", async () => {
  const runId = "15dbb279-d134-4e98-b9e0-c3bbca29719d";
  const key = "igrovaya.leaderboard.health-event." + runId;
  const version = globalThis.CampaignScore.version;
  const events = [{ seq:1, attempt:2, round:3, at:30320, kind:"stage3_fall", zone:"fire",
    cause:"flame", value:1, healthAfter:0, detail:"short" }];
  const batch = { runId, version, healthTelemetry:true, events };
  const storage = { [key]: JSON.stringify(batch) };
  let healthTelemetry = false;
  const deliveries = [];
  const { scheduled, settle } = await setup(async (path, options) => {
    if (path === "/api/scores?rules=1") return Response.json({ versions:[version], healthTelemetry });
    if (path === "/api/events" && options.method === "POST") {
      const queued = JSON.parse(options.body);
      if (queued.runId === runId) deliveries.push(queued);
      return Response.json({ saved:true });
    }
    return Response.json({ scores:[], more:false });
  }, storage);
  assert.deepEqual(deliveries, []);
  assert.ok(storage[key]);
  healthTelemetry = true;
  const retry = scheduled.find(timer => timer.delay === 60_000);
  assert.ok(retry);
  retry.callback();
  await settle();
  assert.deepEqual(deliveries, [batch]);
  assert.equal(storage[key], undefined);
});

test("records with a village Continue wait for the worker to support it", async () => {
  const storage = {};
  let bridgeContinue = false;
  const submissions = [];
  const { element, settle, leaderboard } = await setup(async (path, options) => {
    if (path === "/api/scores?rules=1") {
      return Response.json({ bridgeContinue, versions: [globalThis.CampaignScore.version] });
    }
    if (path === "/api/scores" && options.method === "POST") {
      submissions.push(JSON.parse(options.body));
      return Response.json({ saved: true, score: 20, place: 2 });
    }
    return Response.json({ scores: [], saved: true, more: false });
  }, storage);

  leaderboard.closeBoard();
  leaderboard.start();
  leaderboard.finishAttempt({ time: 70, score: 100 }, "death");
  leaderboard.startAttempt("village");
  leaderboard.finishAttempt({ time: 60, score: 20 }, "exit", "exit");
  leaderboard.offer("Итог забега", () => {});
  element("#score-name").value = "Гоблин";
  element("#score-form").listeners.submit({ preventDefault() {} });
  await settle();

  assert.equal(submissions.length, 0);
  const key = "igrovaya.leaderboard.bridge-score.2";
  assert.ok(storage[key]);
  assert.equal(storage["igrovaya.leaderboard.score.2"], undefined);

  bridgeContinue = true;
  element("#retry-leaderboard").listeners.click();
  await settle();
  assert.equal(submissions.length, 1);
  assert.equal(submissions[0].attempts[1].checkpoint, "village");
  assert.equal(storage[key], undefined);
});

test("a D1 quota pause retains the queues and defers automatic score and event retries", async () => {
  const scoreKey = "igrovaya.leaderboard.score.pending";
  const score = { runId: "pending", name: "КОБА" };
  const storage = { [scoreKey]: JSON.stringify(score) };
  let submissions = 0;
  let eventRequests = 0;
  let publicReads = 0;
  const { element, leaderboard, scheduled, settle } = await setup(async (path, options) => {
    if (path === "/api/scores?rules=1") return Response.json({ versions: [globalThis.CampaignScore.version], healthTelemetry: true });
    if (path === "/api/scores" && options.method === "POST") {
      submissions++;
      if (submissions === 1) return Response.json({ error: "Storage unavailable" }, {
        status: 503, headers: { "Retry-After": "7200" },
      });
      return Response.json({ saved: true, score: 50, place: 2 });
    }
    if (path === "/api/events") {
      eventRequests++;
      return Response.json({ saved: true });
    }
    if (path === "/api/scores?offset=0") publicReads++;
    return Response.json({ scores: [], more: false });
  }, storage);
  assert.equal(submissions, 1);
  assert.equal(publicReads, 0, "opening the board uses the snapshot during a known quota pause");
  assert.match(element("#leaderboard-message").textContent, /Сервер рекордов временно недоступен/);
  assert.match(element("#leaderboard-message").textContent, /Результат сохранён на устройстве/);
  assert.ok(storage[scoreKey]);
  const retry = scheduled.find(timer => timer.delay > 7_190_000);
  assert.ok(retry, "automatic retries use the server pause");
  retry.callback();
  await settle();
  assert.equal(submissions, 1, "an early wake-up cannot hit the API again");
  const priorEventRequests = eventRequests;
  const scheduledBeforeStart = scheduled.length;
  leaderboard.start();
  leaderboard.record("quit", 0);
  const eventTimer = scheduled.slice(scheduledBeforeStart).find(timer => timer.delay > 7_190_000);
  assert.ok(eventTimer);
  eventTimer.callback();
  await settle();
  assert.equal(eventRequests, priorEventRequests);
  assert.ok(Object.keys(storage).some(key => key.includes(".health-event.")));
  element("#retry-leaderboard").listeners.click();
  await settle();
  assert.equal(submissions, 2);
  assert.ok(publicReads > 0, "the manual retry still checks the live table");
  assert.equal(storage[scoreKey], undefined);
  assert.equal(eventRequests, priorEventRequests + 1);
  assert.ok(!Object.keys(storage).some(key => key.includes(".health-event.")));
});

test("a cached leaderboard never highlights someone else's result at the player's new rank", async () => {
  const storage = { "igrovaya.leaderboard.personal": JSON.stringify({
    runId: "pending", name: "ГУК", score: 20, place: 2,
  }) };
  let board = [{ name: "КОБА", score: 30 }, { name: "ДРУГОЙ", score: 10 }];
  const { element, rows, settle } = await setup(async path => {
    if (path === "/api/scores?run=pending") return Response.json({ name: "ГУК", score: 20, place: 2 });
    return Response.json({ scores: board, more: false });
  }, storage);
  assert.equal(rows[1][1].textContent, "ДРУГОЙ");
  assert.equal(rows[1].dataset.player, undefined);
  board = [{ name: "КОБА", score: 30 }, { name: "ГУК", score: 20 }];
  element("#retry-leaderboard").listeners.click();
  await settle();
  assert.equal(rows[1].dataset.player, "");
});

test("the board explains a 503 with the server's retry time and labels the snapshot", async () => {
  const clock = class extends Date { static now() { return Date.parse("2026-12-08T22:00:00Z"); } };
  const scores = [{ name: "ГУК", score: 100 }];
  let recovered = false;
  const personal = { runId: "saved", name: "ГУК", score: 100, place: 1 };
  const storage = { "igrovaya.leaderboard.personal": JSON.stringify(personal) };
  const { element, rows, settle, leaderboard } = await setup(async path => {
    if (path === "./leaderboard-snapshot.json") return Response.json({ scores, updatedAt: "2026-12-08T12:00:00Z" });
    if (!recovered && ["/api/scores?offset=0", "/api/scores?run=saved"].includes(path)) {
      return Response.json({}, { status: 503, headers: { "Retry-After": "7205" } });
    }
    if (path === "/api/scores?run=saved") return Response.json(personal);
    return Response.json({ scores, more: false });
  }, storage, "", clock);
  assert.equal(rows[0][1].textContent, "ГУК");
  const status = element("#leaderboard-message");
  assert.match(status.textContent, /Сервер рекордов временно недоступен/);
  assert.match(status.textContent, /после 03:00 МСК/);
  assert.match(status.textContent, /последняя сохранённая таблица/);
  recovered = true;
  element("#retry-leaderboard").listeners.click();
  await settle();
  assert.equal(status.textContent, "");
  leaderboard.closeBoard();
  leaderboard.openBoard("Рекорды", () => {});
  await settle();
  assert.equal(status.textContent, "");
  assert.equal(storage["igrovaya.leaderboard.storage-retry-at"], undefined);
});

test("an ordinary 503 reports the outage without inventing a retry time", async () => {
  const { element } = await setup(async path => path === "/api/scores?offset=0"
    ? Response.json({}, { status: 503 }) : Response.json({ saved: true }));
  const status = element("#leaderboard-message").textContent;
  assert.match(status, /Сервер рекордов временно недоступен/);
  assert.doesNotMatch(status, /после|МСК/);
});
