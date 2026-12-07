const test = require('node:test');
const assert = require('node:assert/strict');
const { createScore } = require('./ride-score.js');
const { createRide, contact } = require('./ride.js');

const empty = {};
const readEmpty = () => empty;

test('elapsed time gives one point per completed tenth after the current checkpoint', () => {
  const score = createScore(76.77);
  assert.equal(score.advance(76.869, empty, readEmpty), 0);
  assert.equal(score.advance(76.87, empty, readEmpty), 1);
  assert.equal(score.advance(76.97, empty, readEmpty), 2);
  assert.equal(score.advance(77.76, empty, readEmpty), 9);
  assert.equal(score.advance(77.77, empty, readEmpty), 10);
  assert.equal(score.advance(77.76, empty, readEmpty), 10);
  assert.equal(score.advance(81.25, empty, readEmpty), 44);
  assert.equal(score.advance(83.25, { busted: {} }, readEmpty), 64);
  assert.equal(score.advance(84.25, { busted: {} }, readEmpty), 64);
});

test('each second checks the actual gauge color once, including when a frame is skipped', () => {
  const score = createScore(0);
  const gauges = [.80, .50, .42, .90];
  const sample = t => ({ woodland: { balance: { value: gauges[t - 1], recovering: t === 4 } } });
  assert.equal(score.advance(4.5, empty, sample), 75);
  assert.equal(score.advance(4.6, empty, sample), 76);
});

test('road taps score the actual dodge only, using the width of the offered window', () => {
  const score = createScore(0);
  const ride = createRide({ awardAction: score.action });
  const advance = time => score.advance(time, ride.at(time, false), ride.at);
  assert.ok(ride.tap(.7));
  assert.ok(ride.tap(1.2));
  assert.equal(advance(1.5), 15);
  assert.ok(ride.tap(contact - .20, undefined, 'car'));
  assert.ok(!ride.tap(contact - .15, undefined, 'car'));
  assert.equal(advance(contact - .01), 30);
  assert.equal(advance(contact + .03), 131);

  const other = createScore(0);
  const narrow = { id: 'narrow', opens: 1.80, closes: 2, contact: 2.15 };
  const wide = { id: 'wide', opens: 2.20, closes: 3.40 };
  other.action(narrow, 1.90, 2.15);
  other.action(wide, 2.40);
  other.action(wide, 2.42);
  assert.equal(other.advance(2.6, empty, readEmpty), 276);
  other.action({ ...narrow, id: 'crash' }, 4, 4.15);
  const hit = { getaway: { impact: { id: 'crash' } } };
  assert.equal(other.advance(4.2, hit, () => hit), 292);
});

test('the blast, jumps and boss hits count once after they happen', () => {
  const score = createScore(0);
  const motion = {
    getaway: {
      age: 24,
      officerImpactAt: 17,
      finale: { age: 8, blastAt: 1, jumpAt: 4, gate: { vaulted: true, takeoff: 7 }, bossHits: [{ id: 'slab', contact: 6 }] },
    },
  };
  assert.equal(score.advance(100, motion, readEmpty), 1500);
  assert.equal(score.advance(100.5, motion, readEmpty), 1505);
});

test('assisted actions and milestones before Continue do not contribute to the new score', () => {
  const score = createScore(100);
  score.action({ id: 'earlier', opens: 98, closes: 99 }, 98.7, 100.1);
  const motion = { getaway: { age: 24, officerImpactAt: 17, finale: { age: 8, blastAt: 5 } } };
  assert.equal(score.advance(101, motion, readEmpty), 10);
});
