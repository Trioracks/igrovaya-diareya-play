const test = require('node:test');
const assert = require('node:assert/strict');

globalThis.RunnerCore = require('./game-core.js');
require('./level.js');

const { createRun, objectDistance, objectHeight, streetHeight, HERO_X } = RunnerCore;
const chart = FirstLevel.makeLevel();
const runners = chart.objects.filter(object => object.look === 'bridge' && object.kind === 'gopnik');
const first = runners.find(runner => runner.time === 51.465);
const second = runners.find(runner => runner.time === 53.34);
const returning = runners.find(runner => runner.id === second.id + '-return');
const last = runners.at(-1);

function startBridge() {
  const run = createRun(chart);
  run.state.time = chart.bridge.start;
  run.state.y = streetHeight(chart.terrain, run.state.time);
  return run;
}

test('the burning runner slows down and turns to ash on screen after crossing the player', () => {
  assert.ok(returning);
  const at = returning.igniteAt;
  assert.ok(at > second.time);
  assert.ok(Math.abs(objectDistance(returning, at) - objectDistance(second, at)) < .001);
  assert.ok(objectDistance(returning, at) < 0);
  assert.ok(Math.abs(objectDistance(returning, returning.time)) < .001);
  const sprintSpeed = objectDistance(returning, returning.time + .25) / .25;
  assert.ok(sprintSpeed >= 280 && sprintSpeed <= 340);
  assert.ok(returning.burnoutAt >= returning.time + .35);
  const burnoutX = HERO_X + 110 + objectDistance(returning, returning.burnoutAt);
  assert.ok(burnoutX > 290 && burnoutX < 350);
  const next = runners.find(runner => runner.time > returning.time);
  assert.ok(returning.burnoutAt < next.time);
});

test('the original scream travels from left to right until the skeleton is revealed', () => {
  const cueAt = time => FirstLevel.bridgeRunnerScream(returning, time);
  assert.ok(returning.time < returning.skeletonAt);
  assert.ok(returning.skeletonAt < returning.burnoutAt);
  assert.equal(cueAt(returning.igniteAt - .01), null);
  const start = cueAt(returning.igniteAt + .06);
  const middle = cueAt((returning.igniteAt + returning.skeletonAt) / 2);
  const end = cueAt(returning.skeletonAt - .03);
  assert.ok(start.pan < -.6 && start.gain > 0);
  assert.ok(Math.abs(middle.pan) < .01);
  assert.ok(end.pan > .7 && end.gain > 0 && end.gain < middle.gain);
  assert.equal(cueAt(returning.skeletonAt), null);
  assert.equal(cueAt(returning.burnoutAt), null);
});

test('the second runner needs one jump in each direction and leaves time for the next jump', () => {
  assert.ok(returning);
  for (const jumpAgain of [false, true]) {
    const run = startBridge();
    for (const runner of [first, second]) assert.equal(run.tap(runner.time - .25), 'jump');
    if (jumpAgain) assert.equal(run.tap(returning.time - .25), 'jump');
    run.advance(returning.time + .1);
    assert.equal(run.state.outcomes.get(second.id)?.kind, 'clear');
    assert.equal(run.state.outcomes.get(returning.id)?.kind, jumpAgain ? 'clear' : 'bump');
    assert.equal(run.state.lives, jumpAgain ? 3 : 2);
    if (!jumpAgain) continue;
    const next = runners.find(runner => runner.time > returning.time);
    assert.equal(run.tap(next.time - .25), 'jump');
    run.advance(next.time + .1);
    assert.equal(run.state.outcomes.get(next.id)?.kind, 'clear');
  }
});

test('the last bridge runner clears a grounded player and catches a normal jump', () => {
  assert.ok(last.leap);
  assert.ok(objectHeight(last, last.time, chart.terrain) < last.y - 36);
  for (const jump of [false, true]) {
    const run = startBridge();
    for (const runner of runners.slice(0, -1)) assert.equal(run.tap(runner.time - .25), 'jump');
    if (jump) assert.equal(run.tap(last.time - .25), 'jump');
    run.advance(last.time + .12);
    assert.equal(run.state.outcomes.get(last.id)?.kind, jump ? 'bump' : 'clear');
    assert.equal(run.state.lives, jump ? 2 : 3);
    if (jump) continue;
    assert.equal(run.tap(chart.bridge.gapStart - .09), 'jump');
    run.advance(chart.bridge.exit + .15);
    assert.equal(run.state.lives, 3);
  }
});
