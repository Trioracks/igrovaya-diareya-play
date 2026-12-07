const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');

test('a patrol explosion lights the whole mirror opposite the wreck', () => {
  const window = {
    Level4Art: { images: {} }, Level4Ride: require('./ride.js'), Level4GetawayFinale: require('./getaway-finale.js'),
  };
  const document = { createElement: () => ({ getContext: () => ({ fillRect() {} }) }) };
  for (const script of ['./patrol.js', './departure.js']) {
    runInNewContext(readFileSync(require.resolve(script), 'utf8'), { window, document }, { filename: script });
  }
  const fills = [];
  const ctx = { canvas: { width: 72, height: 20 }, fillRect: (...bounds) => fills.push(bounds) };
  const tail = { visible: true, patrols: [{ lane: 1, wreckAge: .12, blastAge: .12 }] };

  window.Level4Departure.mirror(ctx, 90, { departure: { tail }, getaway: { tail } }, -1);

  assert.deepEqual(fills, [[0, 0, 72, 20]]);
});
