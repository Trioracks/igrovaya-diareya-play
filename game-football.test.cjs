const test = require('node:test');
const assert = require('node:assert/strict');
require('./game-core.js');
require('./level.js');
const { cue, matchFrame, tackleFrame } = require('./game-football.js');

const chart = FirstLevel.makeLevel();
const slides = chart.objects.filter(object => object.look === 'football');
const strike = 97.275;
const outcomes = new Map([['football-slide', { kind: 'clear', time: strike }]]);
const at = (time, results = outcomes) => matchFrame({ time, y: RunnerCore.GROUND, outcomes: results });

test('the third tackle gains speed and leaves a mark without moving the jump cue', () => {
  assert.deepEqual(cue.tackles, [92.05, 93.72, 95.55, 97.26]);
  const actor = 120;
  for (const [index, player] of slides.entries()) {
    const before = tackleFrame(player, actor, player.time - .3);
    const during = tackleFrame(player, actor, player.time - .1);
    const contact = tackleFrame(player, actor, player.time);
    assert.equal(contact.x, actor);
    assert.equal(during.charged, index === 2);
    assert.equal(tackleFrame(player, actor, player.time + .2).charged, false);
    if (index === 2) {
      assert(before.x - during.x > RunnerCore.objectDistance(player, player.time - .3) -
        RunnerCore.objectDistance(player, player.time - .1));
      assert(during.x - contact.x > RunnerCore.objectDistance(player, player.time - .1));
    }
  }
});

test('the crowd reacts on the original goal frame, with the original whistle and cut', () => {
  assert.equal(cue.start, 91.14);
  assert.equal(cue.referee, 98.45);
  assert.equal(cue.whistle, 99.26);
  assert.equal(cue.end, 100.08);
  assert.equal(at(strike).strike, strike);
  assert.equal(at(strike).keeperHitAt, strike + .235);
  assert.equal(at(strike).netTearAt, strike + .35);
  assert.equal(at(strike + .349).cheer, false);
  assert.equal(at(strike + .351).cheer, true);
});

test('the keeper settles behind the net through several stages of decay on both routes', () => {
  for (const [result, duration] of [[outcomes, 2.18], [new Map(), 1.645]]) {
    const impact = at(cue.tackle, result).keeperHitAt;
    assert.equal(at(impact - .005, result).remains, 'none');
    assert.equal(at(impact + .1, result).remains, 'burning');
    const stage = fraction => at(impact + fraction * duration, result).remains;
    assert.equal(stage(.22), 'charred');
    assert.equal(stage(.38), 'scorched');
    assert.equal(stage(.53), 'exposed');
    assert.equal(stage(.68), 'bones');
    assert.equal(stage(.81), 'cracking');
    assert.equal(stage(.90), 'fragments');
    assert.equal(stage(.97), 'dust');
    const ash = at(impact + duration + .01, result);
    assert.equal(ash.remains, 'ash');
    assert.equal(ash.keeperFeet, 171);
    const depth = 161 - RunnerCore.GROUND;
    const projectedGoal = 192 + (ash.goalX + 16 - 192) * (1 + depth * .0023) - depth * .71;
    assert.equal(ash.keeperX, projectedGoal + 2);
    assert.equal(at(cue.end - .015, result).remains, 'ash');
  }
});
