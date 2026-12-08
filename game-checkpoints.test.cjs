const test = require('node:test');
const assert = require('node:assert/strict');
require('./game-core.js');
require('./level.js');
require('./ranked-run.js');
const { FirstLevel, RankedRun, RunnerCore } = globalThis;
const chart = FirstLevel.makeLevel(undefined, { legacyCheckpoints: true });

test('the current first level unlocks only the village checkpoint on safe passage', () => {
  const current = FirstLevel.makeLevel();
  const [village, gogol] = chart.checkpoints;
  assert.deepEqual(current.checkpoints, [village]);

  const crossing = RunnerCore.createRun(current, { startTime: village.time - .015 });
  crossing.advance(village.time + .05);
  assert.equal(crossing.state.checkpoint, village.id);
  assert.deepEqual(crossing.takeEvents().filter(event => event.kind === 'checkpoint').map(event => event.checkpoint), [village.id]);

  const afterGogol = RunnerCore.createRun(current, { startTime: gogol.time - .015 });
  afterGogol.advance(gogol.time + .05);
  assert.equal(afterGogol.state.checkpoint, village.id);
  assert.equal(afterGogol.takeEvents().some(event => event.kind === 'checkpoint'), false);
  assert.equal(RankedRun.create(current, gogol.id, true).startTick, 0);
});
const [village, gogol] = ['village', 'gogol'];
const point = id => chart.checkpoints.find(mark => mark.id === id);

test('Continue starts on safe ground, on the song tick, with a fresh attempt', () => {
  for (const id of [village, gogol]) {
    const run = RankedRun.create(chart, id);
    const at = point(id).time;
    assert(run.state.time >= at && run.state.time < at + 1 / 120);
    assert.equal(run.state.checkpoint, id);
    assert.equal(run.state.y, RunnerCore.streetHeight(chart.terrain, run.state.time));
    assert.equal(run.state.surface, 'street');
    assert.equal(run.state.lives, 3);
    assert.equal(run.state.score, 0);
    assert.equal(run.state.outcomes.size, 0);
    assert.deepEqual(run.takeEvents(), []);
    assert.equal(run.tap(run.startTick), 'jump');
  }
  assert.equal(RankedRun.create(chart).state.time, 0);
});

test('a legacy checkpoint is recorded once on safe passage and never at spawn', () => {
  for (const id of [village, gogol]) {
    const at = point(id).time;
    const runner = RunnerCore.createRun(chart, { startTime: at - .015 });
    runner.advance(at + .05);
    assert.equal(runner.state.checkpoint, id);
    assert.deepEqual(runner.takeEvents().filter(e => e.kind === 'checkpoint').map(e => e.checkpoint), [id]);
    runner.advance(at + .15);
    assert.equal(runner.takeEvents().filter(e => e.kind === 'checkpoint').length, 0);
  }
});

test('crossing into the countryside while falling from the bridge cannot unlock Continue', () => {
  const runner = RunnerCore.createRun(chart, { startTime: chart.bridge.gapStart - .015 });
  runner.advance(point(village).time + .025);
  assert.equal(runner.state.checkpoint, undefined);
  assert.equal(runner.takeEvents().some(e => e.kind === 'checkpoint'), false);
});
