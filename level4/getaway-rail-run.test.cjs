const test = require('node:test');
const assert = require('node:assert/strict');
const { at, trainRoof, trackHalf, trainHalfWidth, carLength, carGap } = require('./getaway-rail-run.js');

const read = (age, side, taps = []) => at(age, { z: 1000, entryLane: side, taps });
const tap = state => ({ id: state.cue.id, time: state.cue.beat });

test('the launch lands completely on the left roof from either entry lane', () => {
  for (const side of [-1, 1]) {
    const flight = read(.20, side);
    assert.equal(flight.cue, null);
    assert.equal(flight.support, null);
    const roof = read(.66, side);
    assert.equal(roof.support, 'first');
    assert.equal(roof.y, trainRoof);
    assert.equal(roof.x, -trackHalf);
    assert.equal(roof.failures.length, 0);
    assert.ok(read(.70, side).z > roof.z);
  }
});

test('the neighbouring roofs are separated by a wheel-width seam', () => {
  const gap = 2 * (trackHalf - trainHalfWidth);
  assert.ok(gap > 0 && gap <= 5);
});

test('three timed rollovers use overlapping roofs and keep both wheels at roof height', () => {
  for (const side of [-1, 1]) {
    const taps = [];
    for (const [i, age] of [.93, 2.04, 2.64].entries()) {
      const state = read(age, side, taps);
      assert.equal(state.cue.to, i % 2 ? -1 : 1);
      assert.equal(state.cue.kind, 'train-transfer');
      taps.push(tap(state));
      const press = taps.at(-1);
      for (const elapsed of [.03, .08, .14]) {
        const crossing = read(press.time + elapsed, side, taps);
        assert.equal(crossing.stage, 'transfer');
        assert.equal(crossing.y, trainRoof);
        assert.ok(crossing.support);
        for (const id of [state.support, press.id]) {
          const train = crossing.trains.find(car => car.id === id);
          const offset = (train.z - crossing.z) * train.direction;
          assert.ok(offset >= 0 && offset <= train.cars * (carLength + carGap) - carGap);
        }
      }
      const landing = read(press.time + .17, side, taps);
      assert.equal(landing.support, press.id);
    }
    assert.ok(read(2.56, side, taps).z - read(2.34, side, taps).z < 1);
    assert.ok(read(2.17, side, taps).trains.some(car => car.curve > 0));
    const station = read(4.35, side, taps);
    assert.equal(station.stage, 'braking');
    assert.ok(station.speed < read(3.70, side, taps).speed);
    assert.equal(read(4.74, side, taps).stage, 'dismount');
    const stair = read(5.85, side, taps);
    assert.equal(stair.stage, 'ascent');
    assert.ok(read(6.32, side, taps).y > stair.y);
    const street = read(8.42, side, taps);
    assert.equal(street.stage, 'surface');
    assert.equal(street.finished, true);
    assert.equal(street.cue, null);
  }
});

test('a late tap misses the train and delays the next window until after respawn', () => {
  const cue = read(.93, 1).cue;
  const taps = [{ id: cue.id, time: cue.closes + .01 }];
  const miss = read(1.40, 1, taps);
  assert.equal(miss.failures[0].id, cue.id);
  assert.equal(miss.cue, null);
  assert.equal(read(2.30, 1, taps).cue, null);
  assert.equal(read(3.25, 1, taps).cue.to, -1);
});
