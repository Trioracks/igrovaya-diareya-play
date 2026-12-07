const test = require("node:test");
const assert = require("node:assert/strict");
require("./campaign-score.js");
require("./game-core.js");
require("./level.js");

test("a missed tap locks briefly and only continued spam extends the lock", () => {
  const gate = globalThis.CampaignScore.tapGate(.4, .25);
  assert.equal(gate.press(5, false), "miss");
  assert.equal(gate.press(5.35, true), "locked");
  assert.equal(gate.press(5.60, true), "hit");
  assert.equal(gate.press(5.61, true), "hit");
  assert.ok(gate.feedback(5.70).age > .69);
});

test("the first level advances the score by one point per tenth of a second after spawn", () => {
  const { RunnerCore, FirstLevel } = globalThis;
  const run = RunnerCore.createRun(FirstLevel.makeLevel(), { startTime: 0.13, campaignScoring: true });
  run.advance(0.229);
  assert.equal(run.state.score, 0);
  run.advance(0.23);
  assert.equal(run.state.score, 1);
  run.advance(0.33);
  assert.equal(run.state.score, 2);
  run.advance(1.12);
  assert.equal(run.state.score, 9);
  run.advance(1.13);
  assert.equal(run.state.score, 10);
  run.advance(2.13);
  assert.equal(run.state.score, 20);
});

test("coins pay 100 and a series never multiplies campaign scoring", () => {
  const { action } = require("./campaign-score.js");
  assert.equal(action("coin", 60, false), 100);
  assert.equal(action("clear", 50, false), 50);
  assert.equal(action("clear", 50, true), 60);
});

test("chapters carry the score forward and a Continue discards every previous point", () => {
  const { total } = require("./campaign-score.js");
  assert.equal(total([{ attempts: 1, score: 120 }, { attempts: 1, score: 40 }]), 160);
  assert.equal(total([
    { attempts: 1, score: 120 }, { attempts: 2, score: 10 },
    { attempts: 0, score: 0 }, { attempts: 1, score: 40 },
  ]), 50);
});

test("the browser keeps its best named run and refreshes the place of that run", () => {
  const { best } = require("./campaign-score.js");
  const original = { runId: "first", name: "Tester", score: 22455, place: 2 };
  assert.deepEqual(best(original, { runId: "later", name: "Tester", score: 9500, place: 7 }), original);
  assert.deepEqual(best(original, { runId: "first", score: 22455, place: 4 }), { ...original, place: 4 });
  assert.equal(best(original, { runId: "better", name: "Игрок", score: 25000, place: 1 }).runId, "better");
});

test("formats time and progress for a partial run and a campaign clear", () => {
  const { formatDuration, formatFinish, details } = require("./campaign-score.js");
  const partial = { durationMs: 125632, level: 2, progress: 50 };
  assert.deepEqual(details(partial), partial);
  assert.deepEqual(details({ level: 2 }), {});
  assert.equal(formatDuration(partial), "02:05,6");
  assert.equal(formatFinish(partial), "Уровень 2 (50%)");
  assert.equal(formatFinish({ ...partial, level: 4, progress: 100 }), "Полное прохождение");
  assert.equal(formatDuration({}), "—");
  assert.equal(formatFinish({}), "—");
  assert.equal(formatFinish({ ...partial, level: 4, progress: 100, round: 2 }), "Полное прохождение (2)");
  assert.equal(formatFinish({ ...partial, level: 1, round: 2 }), "Уровень 1 (50%) (2)");
  assert.equal(formatFinish({ ...partial, level: 1, round: 2 }, ""), "1 (50%) (2)");
});
