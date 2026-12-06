const test = require('node:test');
const assert = require('node:assert/strict');
const { contact, potholes, chain, kick, traffic, createRide, speed, travel, duration, terminalOutcome } = require('./ride.js');

test('the ride outcome is replayable at the time of exit, defeat or completion', () => {
  const failed = createRide();
  assert.equal(terminalOutcome(9, failed.at(9)), null);
  assert.equal(terminalOutcome(10, failed.at(10)), 'failed');
  assert.equal(terminalOutcome(11, failed.at(11)), 'failed');
  assert.equal(terminalOutcome(duration, failed.at(duration)), 'failed');

  const clear = createRide();
  for (const time of [contact - .20, ...potholes.map(hole => hole.beat), chain.beat, kick.beat, ...traffic.map(car => car.beat)]) {
    assert.equal(clear.tap(time), true);
  }
  assert.equal(terminalOutcome(duration - .01, clear.at(duration - .01)), null);
  assert.equal(terminalOutcome(duration, clear.at(duration)), 'complete');
});

test('Filya starts in the right lane and the street reaches triple the old pace', () => {
  const ride = createRide();
  assert.equal(ride.at(0).lane, 1);
  assert.equal(speed(0), 0);
  assert.equal(speed(5), 120);
  assert.ok(Math.abs((travel(6) - travel(5)) - 171) < 1);
});

test('a tap makes a grounded dash out of the oncoming car’s lane', () => {
  const ride = createRide();
  assert.equal(ride.at(contact - .22).prompt, true);
  assert.equal(ride.tap(contact - .20), true);
  assert.equal(ride.tap(contact - .16), false);
  const dash = ride.at(contact - .12);
  assert.ok(dash.lane < 1 && dash.lane > -1);
  assert.ok(dash.dash > .8);
  const crossing = ride.at(contact);
  assert.equal(crossing.lane, -1);
  assert.equal(crossing.carLane, 1);
  assert.equal(crossing.carAhead, 0);
  assert.equal(crossing.hearts, 3);
  assert.equal(crossing.crash, null);
  assert.equal(ride.at(contact + .45).lane, -1);
  assert.equal(ride.at(contact + .45).dash, 0);
  for (const time of [4, 6, 8, 10]) assert.equal(ride.at(time).lane, -1);
});

test('a crash costs one heart, throws Filya forward and returns him to the right while music time continues', () => {
  const ride = createRide();
  const approach = ride.at(contact - .6);
  assert.ok(approach.carAhead > 0);
  assert.equal(approach.lane, approach.carLane);
  assert.equal(approach.hearts, 3);
  assert.equal(ride.tap(contact + .05), false);
  assert.equal(ride.at(contact + .05).prompt, false);
  const impact = ride.at(contact);
  assert.equal(impact.hearts, 2);
  assert.equal(impact.crash.phase, 'airborne');
  const airborne = ride.at(contact + .25);
  assert.equal(airborne.crash.phase, 'airborne');
  assert.ok(airborne.crash.riderLift > 35);
  assert.ok(airborne.crash.riderZ > airborne.crash.carZ);
  assert.ok(airborne.distance > impact.distance);
  const sliding = ride.at(contact + .78);
  assert.equal(sliding.crash.phase, 'slide');
  assert.ok(sliding.crash.riderZ > sliding.crash.landingZ);
  assert.equal(sliding.crash.riderLift, 0);
  assert.equal(ride.at(contact + 1.18).crash.phase, 'hidden');
  const respawn = ride.at(contact + 1.39);
  assert.equal(respawn.crash.phase, 'respawn');
  assert.equal(respawn.lane, 1);
  assert.equal(ride.at(contact + 1.64).hearts, 2);
});

test('the car begins in the distance and its engine swells, passes, then recedes', () => {
  const ride = createRide();
  assert.ok(ride.at(0).carAhead > 700);
  assert.ok(ride.at(2.65).engine.gain > ride.at(1.7).engine.gain);
  ride.tap(2.82);
  assert.ok(ride.at(contact).engine.pan > .5);
  assert.ok(ride.at(contact - .07).engine.pitch > ride.at(contact + .07).engine.pitch);
  assert.equal(ride.at(5).engine.gain, 0);
});

test('three potholes alternate lanes and accept a tap on their musical beats', () => {
  const ride = createRide();
  assert.equal(ride.tap(2.82), true);
  for (const [index, hazard] of potholes.entries()) {
    assert.equal(hazard.lane, index === 1 ? 1 : -1);
    assert.equal(ride.at(hazard.beat).lane, hazard.lane);
    assert.equal(ride.at(hazard.beat).promptLane, -hazard.lane);
    assert.equal(ride.tap(hazard.beat), true);
    assert.equal(ride.at(hazard.contact).lane, -hazard.lane);
  }
  assert.equal(ride.at(8).hearts, 3);
  assert.equal(ride.at(8).lane, 1);
});

test('a pothole in the other lane has no action prompt', () => {
  const ride = createRide();
  const [left, right] = potholes;
  assert.equal(ride.at(left.beat).lane, 1);
  assert.equal(ride.at(left.beat).prompt, false);
  assert.equal(ride.at(left.contact).hearts, 2);
  assert.equal(ride.at(right.beat).promptLane, -1);
});

test('each missed pothole loses one heart and respawns in the collision lane', () => {
  const ride = createRide();
  assert.equal(ride.tap(2.82), true);
  const [first, second, third] = potholes;
  const hit = ride.at(first.contact);
  assert.equal(hit.crash.kind, 'pothole');
  assert.equal(hit.crash.lane, -1);
  assert.equal(hit.hearts, 2);
  assert.equal(ride.tap(second.beat), false);
  const placed = ride.at(first.contact + hit.crash.returnAge + .03);
  assert.equal(placed.crash.phase, 'respawn');
  assert.equal(placed.lane, -1);
  assert.equal(ride.at(third.beat).promptLane, 1);
  assert.equal(ride.at(third.contact).hearts, 1);
  assert.equal(ride.at(8.3).lane, -1);
  assert.equal(ride.at(8.3).hearts, 1);
});

test('a fall in the right pothole returns Filya to the right and leaves the last left pothole clear', () => {
  const ride = createRide();
  const [first, second, third] = potholes;
  assert.equal(ride.tap(2.82), true);
  assert.equal(ride.tap(first.beat), true);
  const approach = ride.at(second.beat);
  const hit = ride.at(second.contact);
  assert.equal(approach.holes[1].z, hit.holes[1].z);
  assert.equal(hit.crash.lane, 1);
  assert.equal(ride.tap(third.beat), false);
  assert.equal(ride.at(8).lane, 1);
  assert.equal(ride.at(8).hearts, 2);
});

test('all potholes are already laid out on the distant road before the car arrives', () => {
  const ride = createRide();
  const opening = ride.at(0);
  assert.equal(opening.holes.length, 3);
  assert.ok(opening.holes[0].z - opening.distance > 500);
  assert.deepEqual(opening.holes.map(hole => hole.z), ride.at(2).holes.map(hole => hole.z));
  const before = ride.at(contact - .002).holes[0].z;
  const after = ride.at(contact + .002).holes[0].z;
  assert.ok(Math.abs(before - after) < .1);
  const firstContact = ride.at(potholes[0].contact);
  assert.equal(firstContact.holes[0].z - firstContact.distance, 11);
  assert.equal(firstContact.prompt, false);
});

test('the rival comes alongside on the opposite lane and a tap leans away without switching lanes', () => {
  for (const avoidAllHoles of [true, false]) {
    const ride = createRide();
    assert.ok(ride.tap(2.82));
    if (avoidAllHoles) for (const hole of potholes) assert.ok(ride.tap(hole.beat));
    const lane = avoidAllHoles ? 1 : -1;
    const aligned = ride.at(chain.align);
    assert.equal(aligned.lane, lane);
    assert.equal(aligned.rival.lane, -lane);
    assert.ok(aligned.rival.ahead <= 5);
    const before = ride.at(chain.beat);
    assert.equal(before.promptLane, lane);
    assert.ok(ride.tap(chain.beat));
    const swing = ride.at(chain.contact);
    assert.equal(swing.lane, lane);
    assert.equal(swing.hearts, before.hearts);
    assert.ok(Math.abs(swing.lean) > .62);
    assert.equal(Math.sign(swing.lean), lane);
    assert.equal(ride.at(10).lane, lane);
  }
});

test('a missed chain swing causes one crash and the last life prevents respawn', () => {
  const surviving = createRide();
  surviving.tap(2.82);
  for (const hole of potholes) surviving.tap(hole.beat);
  const chainHit = surviving.at(chain.contact);
  assert.equal(chainHit.crash.kind, 'chain');
  assert.equal(chainHit.hearts, 2);
  assert.equal(surviving.at(10).lane, 1);

  const finalLife = createRide();
  finalLife.tap(2.82);
  assert.equal(finalLife.at(chain.contact).hearts, 0);
  assert.equal(finalLife.at(10).cannotRide, true);
});

test('the rival stays beside Filya after both chain outcomes and can be kicked into the matching side', () => {
  for (const [result, dodgeChain] of [['wall', false], ['river', true]]) {
    const ride = createRide();
    ride.tap(2.82);
    if (result === 'wall') for (const hole of potholes) ride.tap(hole.beat);
    if (dodgeChain) assert.ok(ride.tap(chain.beat));
    const approach = ride.at(kick.beat);
    assert.ok(approach.rival.ahead < 8);
    assert.equal(approach.promptLane, -approach.lane);
    assert.equal(ride.tap(kick.beat), true);
    const impact = ride.at(kick.contact + .01);
    assert.equal(impact.kick.result, result);
    assert.equal(impact.lane, approach.lane);
    assert.equal(impact.hearts, approach.hearts);
    assert.equal(impact.rival, null);
  }
});

test('skipping the kick keeps the rival alongside and costs no life', () => {
  const ride = createRide();
  ride.tap(2.82);
  for (const hole of potholes) ride.tap(hole.beat);
  ride.tap(chain.beat);
  assert.equal(ride.tap(kick.closes + .01), false);
  const afterward = ride.at(12);
  assert.equal(afterward.hearts, 3);
  assert.equal(afterward.rival.lane, -1);
  assert.equal(afterward.kick, null);
});

test('an unseated rival is replaced by the two normal threats, a spared rival takes the first car', () => {
  for (const lane of [1, -1]) {
    const ride = createRide();
    ride.tap(2.82);
    if (lane === 1) for (const hole of potholes) ride.tap(hole.beat);
    ride.tap(chain.beat);
    const approach = ride.at(traffic[0].beat);
    assert.deepEqual(approach.lateCars.map(car => car.lane), [-lane, lane]);
    assert.equal(approach.rival.lane, -lane);
    assert.equal(approach.prompt, false);
    const struck = ride.at(traffic[0].contact + .21);
    assert.equal(struck.rival, null);
    assert.equal(struck.rivalCrash.lane, -lane);
    assert.equal(struck.rivalCrash.phase, 'airborne');
    assert.equal(struck.hearts, approach.hearts);
    assert.equal(struck.lateCars[0].crashed, true);
    assert.ok(ride.tap(traffic[1].beat));
    const onward = ride.at(14.40);
    assert.equal(onward.lane, -lane);
    assert.equal(onward.rival, null);
    assert.equal(onward.hearts, approach.hearts);
  }
});

test('moving into the rival’s lane can cause a shared impact without charging the rival’s loss to Filya', () => {
  const ride = createRide();
  ride.tap(2.82);
  for (const hole of potholes) ride.tap(hole.beat);
  ride.tap(chain.beat);
  assert.ok(ride.tap(11.62));
  const hit = ride.at(traffic[0].contact);
  assert.equal(hit.crash.lane, -1);
  assert.equal(hit.rivalCrash.lane, -1);
  assert.equal(hit.hearts, 2);
  assert.equal(ride.at(14.3).rival, null);
});

test('ordinary taps change lanes without a cue and can move away from a hazard early', () => {
  const ride = createRide();
  assert.equal(ride.tap(.7), true);
  assert.equal(ride.at(.7).prompt, false);
  assert.ok(ride.at(.84).lane > -1 && ride.at(.84).lane < 1);
  assert.equal(ride.tap(.87), false);
  assert.equal(ride.at(1.02).lane, -1);
  assert.equal(ride.tap(1.19), true);
  assert.equal(ride.at(1.55).lane, 1);
  assert.equal(ride.tap(2.1), true);
  assert.equal(ride.at(contact - .14).prompt, false);
  assert.equal(ride.at(contact).lane, -1);
  assert.equal(ride.at(contact).hearts, 3);
});

test('a tap during the kick cue strikes instead of changing lanes', () => {
  const ride = createRide();
  ride.tap(2.82);
  for (const hole of potholes) ride.tap(hole.beat);
  ride.tap(chain.beat);
  assert.ok(ride.tap(9.55));
  assert.ok(ride.at(9.69).rival.ahead > 20);
  assert.equal(ride.at(10).lane, -1);
  assert.ok(ride.tap(kick.beat));
  assert.equal(ride.at(kick.contact).kick.result, 'river');
  assert.equal(ride.at(kick.contact).lane, -1);
});

test('two oncoming cars take the current lane and its opposite on successive kicks', () => {
  for (const lane of [1, -1]) {
    const ride = createRide();
    ride.tap(2.82);
    if (lane === 1) for (const hole of potholes) ride.tap(hole.beat);
    ride.tap(chain.beat);
    ride.tap(kick.beat);
    const first = ride.at(traffic[0].beat);
    assert.deepEqual(first.lateCars.map(car => car.lane), [lane, -lane]);
    assert.ok(first.lateCars[1].ahead > first.lateCars[0].ahead);
    assert.equal(first.promptLane, -lane);
    assert.equal(ride.tap(traffic[0].beat), true);
    assert.equal(ride.at(traffic[1].beat).promptLane, lane);
    assert.equal(ride.tap(traffic[1].beat), true);
    assert.equal(ride.at(14).lane, lane);
    assert.equal(ride.at(14).hearts, first.hearts);
  }
});

test('a late collision plays the original crash on the correct left or right lane', () => {
  const ride = createRide();
  ride.tap(2.82);
  ride.tap(chain.beat);
  ride.tap(kick.beat);
  const hit = ride.at(traffic[0].contact);
  assert.equal(hit.crash.lane, -1);
  assert.ok(hit.crash.carLane < 0);
  assert.equal(ride.at(traffic[1].beat).prompt, false);
  assert.equal(ride.at(14).cannotRide, true);
});
