const test = require('node:test');
const assert = require('node:assert/strict');
require('./game-core.js');
require('./level.js');
require('./game-finale.js');
require('./game-gorilla.js');

const scene = FirstLevel.ending;
const { SPEED, GROUND } = RunnerCore;
const { createCrowd } = GorillaFinale;

function boundsAt(time, lane) {
  const camera = RunnerFinale.cameraXAt(time, scene);
  const depth = -36 + (lane - (GROUND - 34)) * 50 / 48;
  return [scene.fracture.start, scene.fracture.end].map(mark => {
    const x = camera + (mark - time) * SPEED;
    return x + (x - 508) * depth * .0033;
  });
}

test('the crowd runs until the fracture opens and then falls at either exposed edge', () => {
  const runner = createCrowd(scene, boundsAt);
  assert.equal(runner(135.40, 0).drop, undefined);
  const fromLeft = runner(138.32, 0);
  const fromRight = createCrowd(scene, () => [320, 374])(136.59, 2);
  assert(fromLeft.drop > 0 && fromLeft.y > fromLeft.lane);
  assert(fromRight.drop > 0 && fromRight.y > fromRight.lane);
  for (let time = scene.fracture.openAt; time < scene.finish; time += 1 / 240) {
    for (let id = 0; id < 9; id++) {
      const pose = runner(time, id);
      if (!pose) continue;
      const [left, right] = boundsAt(time, pose.lane);
      if (pose.drop === undefined) {
        assert(pose.x <= left || pose.x >= right, JSON.stringify({ time, id, pose, left, right }));
      } else {
        assert(pose.x >= left && pose.x <= right, JSON.stringify({ time, id, pose, left, right }));
      }
    }
  }
});

test('a late fall continues below the spinning sign and never runs out the far side', () => {
  const runner = createCrowd(scene, boundsAt);
  const entry = runner(scene.finish - .22, 3);
  const spin = runner(scene.finish + .04, 3);
  assert(entry.drop > 0);
  assert(spin.drop > entry.drop && spin.y > entry.y);
  assert.equal(runner(scene.finish + .85, 3), null);
  const chart = FirstLevel.makeLevel();
  const run = RunnerCore.createRun(chart, { startTime: 136.25 });
  run.tap(136.68);
  run.tap(138.49);
  run.advance(141.55);
  assert.equal(run.state.outcomes.get('last-fracture').kind, 'clear');
  assert(Math.abs(run.state.finishContactAt - 139.40) < 1 / 120);
});
