const test = require('node:test');
const assert = require('node:assert/strict');
const { createTelemetry } = require('./ride-telemetry.js');
const { createRide, contact } = require('./ride.js');
const { at: finaleAt, timing } = require('./getaway-finale.js');

function record(opening = 0) {
  const events = [];
  const tracker = createTelemetry((kind, details) => events.push({ kind, ...details }));
  tracker.begin(opening, false);
  return { events, tracker };
}

test('the first encounter records a safe dodge or one actual lost heart without duplicate frames', () => {
  for (const dodged of [true, false]) {
    const { events, tracker } = record();
    const ride = createRide();
    if (dodged) assert.ok(ride.tap(contact - .20));
    for (const time of [contact - .4, contact + .04, contact + .13]) {
      const motion = ride.at(time, false, tracker.encounter);
      tracker.frame(time, motion);
    }
    const car = events.filter(event => event.cause === 'car');
    assert.deepEqual(car.map(({ kind, value, time }) => ({ kind, value, time })), [
      { kind: 'stage4_tap', value: Number(dodged), time: contact },
      ...(!dodged ? [{ kind: 'stage4_damage', value: 1, time: contact }] : []),
    ]);
    assert.ok(car.every(e => e.zone === 'winter-street'));
  }
});

test('missing a hazard with protection is a miss with zero damage, and a later fatal hit retains its size', () => {
  const { events, tracker } = record(10);
  tracker.encounter({ id: 'old', contact: 9, kind: 'pothole' }, false, 1, 'winter-street');
  tracker.encounter({ id: 'shield', contact: 11, kind: 'pothole' }, false, 0, 'metro-descent');
  tracker.encounter({ id: 'getaway-base-gate', contact: 12, kind: 'street-gate' }, false, 3, 'airbase-gate');
  tracker.frame(12.1, {});
  tracker.finish('game_over', 12.1, 345);
  assert.ok(!events.some(event => event.cause === 'old'));
  assert.ok(events.some(event => event.cause === 'shield' && event.kind === 'stage4_tap' && event.value === 0));
  assert.ok(!events.some(event => event.cause === 'shield' && event.kind === 'stage4_damage'));
  assert.ok(events.some(event => event.cause === 'getaway-base-gate' && event.kind === 'stage4_damage' && event.value === 3));
  assert.ok(events.some(event => event.kind === 'stage4_result' && event.value === 345));
});

test('restart and rival misses have distinct keys and a checkpoint resets the deduplication', () => {
  const { events, tracker } = record();
  const report = tracker.encounter;
  for (const key of ['rescue-ignition', 'breach-restart', 'getaway-finale-shot-14', 'getaway-finale-ram-17']) {
    report({ id: key, contact: 12, kind: 'rear-shot' }, false, 0, 'rival-rear');
  }
  tracker.frame(12, {});
  tracker.begin(10, true);
  report({ id: 'rescue-ignition', contact: 12 }, true, 0, 'rescue-ignition');
  tracker.frame(12, {});
  const attempts = events.filter(e => e.kind === 'stage4_tap' && e.cause === 'rescue-ignition');
  assert.deepEqual(attempts.map(e => e.value), [0, 1]);
  assert.ok(events.some(e => e.kind === 'stage4_continue'));
});

test('rival debris, bullets and the rear ram are indexed at their real contact times', () => {
  const turns = [{ time: 0, lane: -1 }];
  const options = {
    origin: 4100, playerDepth: 11, initialHearts: 3, entryLane: -1, songStart: 105.5,
    position: time => turns.findLast(turn => turn.time <= time).lane,
  };
  for (let time = 0; time < timing.match; time += .02) {
    const { cue } = finaleAt(time, options);
    if (cue) turns.push({ time, lane: -cue.lane });
  }
  const encounters = [];
  finaleAt(timing.match, {
    ...options,
    report: (hazard, clear, damage, zone) => encounters.push({ hazard, clear, damage, zone }),
  });
  for (const kind of ['rival-debris', 'rear-shot', 'rear-ram']) {
    const attacks = encounters.filter(entry => entry.hazard.kind === kind);
    assert.ok(attacks.length, kind);
    assert.ok(attacks.every(entry => entry.clear && entry.damage === 0 && entry.zone.startsWith('rival-')));
  }
});
