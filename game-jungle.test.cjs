"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const core = require("./game-core.js");

globalThis.RunnerCore = core;
require("./level.js");

const chart = { ...globalThis.FirstLevel.makeLevel(), objects: [], gaps: [], platforms: [] };
const runnerId = "jungle-soldier-runner";
const regulars = chart.jungleCombat.soldiers.filter(soldier => soldier.id !== runnerId);

function verifyRegularBursts(run, events) {
  assert.equal(regulars.length, 6);
  for (const soldier of regulars) {
    assert.equal(run.state.outcomes.get(soldier.id)?.kind, "shot", soldier.id);
    assert(events.some(event =>
      event.kind === "jungle-burst" &&
      Math.abs(event.time - soldier.spawn - (soldier.windup ?? chart.jungleCombat.windup)) < 1e-6
    ), soldier.id);
  }
}

test("a jump over the charging soldier grants the regular burst after the crossing", () => {
  const run = core.createRun(chart);
  assert.equal(run.tap(34.245), "jump");
  run.advance(34.533);
  assert.equal(run.state.outcomes.has(runnerId), false);
  assert.equal(run.takeEvents().filter(event => event.kind === "jungle-burst").length, 6);

  run.advance(34.69);
  const outcome = run.state.outcomes.get(runnerId);
  assert.equal(outcome?.kind, "shot");
  assert(outcome.x < core.HERO_X);
  assert.equal(run.state.lives, 3);
  assert.equal(run.state.hits, 7);
  const sounds = run.takeEvents().filter(event => event.kind === "jungle-burst");
  assert.equal(sounds.length, 1);
  assert(Math.abs(sounds[0].time - 34.54) < 1e-6);
  run.advance(34.95);
  assert.equal(run.takeEvents().length, 0);
});

for (const [label, earlyTap] of [["standing", null], ["jumping too early", 33.88]]) {
  test(label + " costs one life and never triggers the extra burst", () => {
    const run = core.createRun(chart);
    if (earlyTap !== null) assert.equal(run.tap(earlyTap), "jump");

    run.advance(34.64);
    const events = run.takeEvents();
    verifyRegularBursts(run, events);
    assert.equal(events.filter(event => event.kind === "jungle-burst").length, 6);
    assert.equal(run.state.outcomes.get(runnerId)?.kind, "bump");
    assert.equal(run.state.lives, 2);
    assert.equal(run.state.hits, 6);
    assert.equal(run.tap(34.65), null);
  });
}

test("the recovery guard prevents damage but cannot earn the extra burst", () => {
  const run = core.createRun(chart);
  run.state.damageUntil = 34.9;
  run.advance(34.72);

  const events = run.takeEvents();
  verifyRegularBursts(run, events);
  assert.equal(events.filter(event => event.kind === "jungle-burst").length, 6);
  assert.equal(run.state.outcomes.has(runnerId), false);
  assert.equal(run.state.lives, 3);
});
