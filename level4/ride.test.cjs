const test = require('node:test');
const assert = require('node:assert/strict');
const { contact, potholes, chain, kick, traffic, venue, barrier, south, forest, city, departure, playerDepth,
  createRide, speed, travel, bikeDrive, ignitionAt, ignitionDeadline, getawayFinaleAt } = require('./ride.js');
const { timing: finaleTiming } = require('./getaway-finale.js');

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

test('a fatal crash lands, holds the camera at the crash site, and runs its blood curtain before ending', () => {
  const ride = createRide();
  ride.tap(2.82);
  const hit = ride.at(chain.contact + .01);
  assert.equal(hit.hearts, 0);
  assert.equal(hit.defeat.drop, 0);
  assert.equal(hit.defeat.bloodAge, 0);
  assert.equal(ride.tap(chain.contact + .15), false);

  const landed = ride.at(chain.contact + hit.crash.landAge);
  assert.ok(landed.defeat.drop > 0 && landed.defeat.drop < 1);
  assert.equal(landed.defeat.bloodAge, 0);
  const curtain = ride.at(chain.contact + 1.10);
  assert.equal(curtain.crash.phase, 'rest');
  assert.ok(curtain.defeat.bloodAge > .2);
  assert.equal(curtain.defeat.finished, false);
  assert.equal(curtain.defeat.cameraZ, ride.at(chain.contact + 1.22).defeat.cameraZ);

  const ended = ride.at(chain.contact + 1.9);
  assert.equal(ended.defeat.finished, true);
  assert.equal(ended.crash.phase, 'rest');
  assert.equal(ended.kmh, 0);
});

test('a nonfatal crash keeps the riding camera and still respawns', () => {
  const ride = createRide();
  const hit = ride.at(contact + .12);
  assert.equal(hit.hearts, 2);
  assert.equal(hit.defeat, null);
  const respawn = ride.at(contact + 1.32);
  assert.equal(respawn.defeat, null);
  assert.equal(respawn.crash.phase, 'respawn');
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

function reachBezdna() {
  const ride = createRide();
  ride.tap(2.82);
  for (const hole of potholes) ride.tap(hole.beat);
  ride.tap(chain.beat);
  ride.tap(kick.beat);
  for (const car of traffic) ride.tap(car.beat);
  return ride;
}

function clearBezdna(ride) {
  for (const prop of venue.obstacles) assert.ok(ride.tap(prop.beat));
  assert.ok(ride.tap(venue.clubPair.beat));
}

test('five consecutive kicks alternate tables and punks on the way to the stage', () => {
  const ride = reachBezdna();
  const road = ride.at(venue.at - 1);
  assert.equal(road.venue.inside, false);
  assert.ok(road.venue.z > road.distance + 100);
  assert.equal(ride.at(venue.at).venue.inside, true);
  assert.deepEqual(venue.obstacles.map(hazard => hazard.kind), ['table', 'punk', 'table', 'punk', 'table']);
  assert.equal(new Set(venue.obstacles.map(hazard => hazard.id)).size, 5);
  for (const [index, hazard] of venue.obstacles.entries()) {
    const side = index % 2 ? -1 : 1;
    assert.equal(ride.at(hazard.beat).cue?.id, hazard.id);
    assert.equal(ride.at(hazard.beat).promptLane, -side);
    assert.ok(ride.tap(hazard.beat));
  }
  const finish = ride.at(venue.clubPair.opens - .03);
  assert.equal(finish.hearts, 3);
  assert.equal(finish.lane, -1);
  assert.equal(finish.venue.props.some(prop => prop.hit), false);
});

test('three widely spaced holes alternate after Filya has landed and straightened out', () => {
  const ride = reachBezdna();
  clearBezdna(ride);
  const look = ride.at(venue.exit - .13);
  const holes = look.holes.filter(hole => hole.z > look.distance + playerDepth);
  assert.equal(holes.length, 3);
  assert.deepEqual(holes.map(hole => hole.lane), [-1, 1, -1]);
  assert.ok(holes[0].z - look.distance > 180);
  assert.ok(holes[1].z - holes[0].z >= 120);
  assert.ok(holes[2].z - holes[1].z >= 120);
  assert.equal(look.lane, 0);

  for (const [index, hazard] of venue.exitHoles.entries()) {
    const before = ride.at(hazard.beat);
    assert.equal(before.cue?.id, hazard.id);
    assert.equal(before.promptLane, index % 2 ? -1 : 1);
    assert.ok(ride.tap(hazard.beat));
    assert.equal(ride.at(hazard.contact).lane, before.promptLane);
  }
  assert.equal(ride.at(venue.exitHoles.at(-1).contact + .2).hearts, 3);
});

test('the first road cue waits until the rider has settled back into the lane', () => {
  const ride = reachBezdna();
  clearBezdna(ride);
  const hole = venue.exitHoles[0];
  assert.equal(ride.at(venue.exit - .09).cue, null);
  assert.equal(ride.tap(venue.exit - .09), false);
  assert.equal(ride.at(venue.exit - .035).lane, 0);
  assert.equal(ride.at(venue.exit + .31).cue, null);
  assert.equal(ride.at(hole.opens + .01).cue?.id, hole.id);
  assert.ok(ride.tap(hole.beat));
  assert.equal(ride.at(hole.contact).lane, 1);
  assert.equal(ride.at(hole.contact).hearts, 3);
});

function reachBarrier() {
  const ride = reachBezdna();
  clearBezdna(ride);
  for (const obstacle of venue.exitHoles) assert.ok(ride.tap(obstacle.beat));
  return ride;
}

test('the barrier is visible from a distance and a timed tap jumps over it without changing lanes', () => {
  const ride = reachBarrier();
  assert.equal(ride.at(barrier.reveal - .01).barrier, null);
  const approach = ride.at(barrier.reveal);
  assert.ok(approach.barrier.z - approach.distance > 245);
  assert.equal(approach.cue, null);
  const lane = ride.at(barrier.beat).lane;
  assert.equal(ride.at(barrier.beat).cue?.id, barrier.id);
  assert.equal(ride.at(barrier.beat).promptLane, 0);
  assert.ok(ride.tap(barrier.beat));

  const over = ride.at(barrier.contact);
  assert.ok(over.barrier.stunt.lift > 30);
  assert.equal(over.barrier.stunt.progress, .5);
  assert.equal(over.lane, lane);
  assert.equal(over.crash, null);
  assert.equal(over.canChangeLane, false);
  assert.equal(ride.tap(barrier.contact + .05), false);

  const after = ride.at(barrier.land + .12);
  assert.equal(after.barrier.stunt, null);
  assert.equal(after.lane, lane);
  assert.ok(after.distance > over.distance);
  assert.equal(after.hearts, 3);
  assert.equal(after.canChangeLane, true);
});

test('an early or late tap near each active barrier cannot become a lane change', () => {
  function prepareGate(index) {
    if (index === 0) return reachBarrier();
    const ride = reachSouth();
    for (const car of south.cars) assert.ok(ride.tap(car.beat));
    assert.ok(ride.tap(south.chain.beat));
    assert.ok(ride.tap(south.kick.beat));
    if (index === 2) assert.ok(ride.tap(south.gates[0].beat));
    return ride;
  }

  for (const [index, gate] of [barrier, ...south.gates].entries()) {
    const ride = prepareGate(index);
    const lane = ride.at(gate.beat - .43).lane;
    assert.equal(ride.at(gate.beat - .43).barrierLocked, true);
    assert.equal(ride.tap(gate.beat - .43), false);
    assert.equal(ride.at(gate.beat - .27).cue?.id, gate.id);
    assert.equal(ride.at(gate.beat + .15).cue?.id, gate.id);
    assert.ok(ride.tap(gate.beat + .15, -lane, gate.id));
    assert.equal(ride.at(gate.contact).barrierStunt?.flip, true);
    assert.equal(ride.at(gate.contact).lane, lane);
    assert.equal(ride.tap(gate.contact + .025), false);
    assert.equal(ride.at(gate.land + .01).lane, lane);

    const missed = prepareGate(index);
    assert.equal(missed.tap(gate.contact - .018), false);
    assert.equal(missed.at(gate.contact + .01).crash?.id, gate.id);
  }
});

test('a stale action button cannot fall back to an ordinary lane tap', () => {
  const ride = reachBarrier();
  const lane = ride.at(barrier.beat - .76).lane;
  assert.equal(ride.at(barrier.beat - .75).canChangeLane, true);
  assert.equal(ride.tap(barrier.beat - .75, undefined, barrier.id), false);
  assert.equal(ride.at(barrier.beat - .42).lane, lane);
});

test('missing the barrier cue costs one heart on either lane', () => {
  for (const switchLane of [false, true]) {
    const ride = reachBarrier();
    if (switchLane) assert.ok(ride.tap(barrier.beat - .61));
    const lane = ride.at(barrier.beat).lane;
    const hit = ride.at(barrier.contact + .02);
    assert.equal(hit.crash.id, barrier.id);
    assert.equal(hit.crash.lane, lane);
    assert.equal(hit.hearts, 2);
    assert.equal(ride.at(barrier.contact + barrier.recover + .10).lane, lane);
  }
});

test('the earlier barrier leads directly from the winter street into the south', () => {
  const ride = reachBarrier();
  assert.ok(barrier.reveal < 24 && barrier.beat < 25.43);
  assert.equal(ride.at(barrier.beat).district, 'winter');
  assert.ok(ride.tap(barrier.beat));
  const crossing = ride.at(barrier.contact);
  assert.equal(crossing.district, 'winter');
  assert.ok(crossing.barrier.stunt.flip);
  const south = ride.at(barrier.land + .12);
  assert.equal(south.district, 'south');
  assert.ok(south.distance > crossing.distance);
  assert.equal(south.lane, crossing.lane);
  assert.ok(ride.at(venue.end).distance > south.distance + 400);
});

function reachSouth() {
  const ride = reachBarrier();
  assert.ok(ride.tap(barrier.beat));
  return ride;
}

test('the warm street starts directly behind the barrier and is visible from snow', () => {
  const ride = reachBarrier();
  const far = ride.at(barrier.reveal + .24);
  assert.equal(far.district, 'winter');
  assert.ok(far.southZ > far.barrier.z && far.southZ - far.barrier.z < 10);
  assert.ok(far.southZ - far.distance > 220);
  ride.tap(barrier.beat);
  const crossing = ride.at(barrier.contact + .12);
  assert.equal(crossing.district, 'south');
  assert.ok(crossing.barrier.stunt);
});

test('the southern cues stay within four kicks and the next threat is already in sight', () => {
  for (const route of [south.gates, south.traffic]) {
    const beats = [barrier.beat, ...south.cars.map(car => car.beat), south.chain.beat, south.kick.beat,
      ...route.map(event => event.beat), ...south.spills.map(event => event.beat)];
    for (let i = 1; i < beats.length; i++) {
      assert.ok(beats[i] - beats[i - 1] <= 1.50, beats[i - 1] + ' → ' + beats[i]);
    }
  }

  const ride = reachSouth();
  assert.ok(ride.at(barrier.land).lateCars.some(car => car.id === south.cars[0].id && car.ahead > 180));
  assert.ok(ride.tap(south.cars[0].beat));
  const second = ride.at(south.cars[1].beat);
  assert.ok(second.rival?.ahead > 180);
  assert.ok(ride.tap(south.cars[1].beat));
  assert.ok(ride.tap(south.chain.beat));
  assert.ok(ride.tap(south.kick.beat));
  assert.ok(ride.tap(south.gates[0].beat));
  assert.ok(ride.at(south.gates[1].beat).spills.some(spill => spill.id === south.spills[0].id));
  const spillBeats = south.spills.map(spill => spill.beat);
  const spillGaps = spillBeats.slice(1).map((beat, i) => beat - spillBeats[i]);
  assert.ok(spillGaps.every(gap => gap <= 1.13), spillGaps.join(', '));
  assert.ok(south.winterAt - barrier.contact < 11.6);
});

test('both southern cars approach visibly and require two alternating dodges before the duel', () => {
  const ride = reachSouth();
  const [first, second] = south.cars;
  const before = ride.at(first.beat - 1);
  assert.ok(before.lateCars.find(car => car.id === first.id)?.ahead > 275);
  assert.notEqual(before.cue?.id, first.id);
  for (const [index, hazard] of south.cars.entries()) {
    const ready = ride.at(hazard.beat);
    assert.equal(ready.cue?.id, hazard.id);
    assert.equal(ready.promptLane, index === 0 ? -before.lane : before.lane);
    assert.ok(ride.tap(hazard.beat));
  }
  const after = ride.at(second.contact + .2);
  assert.equal(after.lane, before.lane);
  assert.equal(after.hearts, 3);
  assert.ok(after.rival.ahead > 150);
});

test('the second rider aligns on either side and a successful kick cancels the later cars', () => {
  for (const side of [-1, 1]) {
    const ride = reachSouth();
    for (const car of south.cars) assert.ok(ride.tap(car.beat));
    if (ride.at(south.chain.align - .6).lane !== side) ride.tap(south.chain.align - .6);
    const swing = ride.at(south.chain.beat);
    assert.equal(swing.cue?.id, south.chain.id);
    assert.equal(swing.rival.encounterId, south.chain.id);
    assert.equal(swing.rival.pose, 'strike');
    assert.equal(Math.sign(swing.rival.lane), -side);
    assert.ok(ride.tap(south.chain.beat));
    assert.ok(Math.abs(ride.at(south.chain.contact).evade) > .5);
    assert.equal(ride.at(south.kick.beat).cue?.id, south.kick.id);
    assert.ok(ride.tap(south.kick.beat));
    const hit = ride.at(south.kick.contact + .12);
    assert.equal(hit.kick.id, south.kick.id);
    assert.equal(hit.kick.side, -side);
    assert.equal(hit.kick.result, 'wall');
    assert.equal(hit.rival, null);
    assert.equal(ride.at(south.traffic[0].beat).lateCars.some(car => car.id === south.traffic[0].id), false);
    assert.equal(ride.at(south.traffic[0].beat - .05).hearts, 3);
  }
});

test('both roadside gates are visible before the kick and take time to close', () => {
  const ride = reachSouth();
  for (const car of south.cars) assert.ok(ride.tap(car.beat));
  assert.ok(ride.tap(south.chain.beat));
  const [first, second] = south.gates;
  const before = ride.at(south.kick.beat - .38);
  assert.deepEqual(before.gateHints.map(gate => gate.id), [first.id, second.id]);
  assert.ok(before.gateHints.every(gate => gate.closure === 0 && gate.z - before.distance > 275));
  assert.equal(ride.at(first.beat).gateHints[0].closure, 0);
  assert.ok(ride.tap(south.kick.beat));
  const closing = ride.at(south.kick.contact + .20);
  assert.ok(closing.barriers.find(gate => gate.id === first.id).closure > 0);
  assert.ok(closing.barriers.find(gate => gate.id === first.id).closure < 1);
  assert.equal(ride.at(first.opens).barriers.find(gate => gate.id === first.id).closure, 1);
  assert.ok(first.beat - south.kick.contact >= .95);
});

test('missing the second gate cannot force a spill collision during its recovery', () => {
  const ride = reachSouth();
  for (const car of south.cars) assert.ok(ride.tap(car.beat));
  assert.ok(ride.tap(south.chain.beat));
  assert.ok(ride.tap(south.kick.beat));
  assert.ok(ride.tap(south.gates[0].beat));
  const firstSpill = south.spills[0];
  const crossing = ride.at(firstSpill.contact + .03);
  assert.equal(crossing.crash.id, south.gates[1].id);
  assert.equal(crossing.hearts, 2);
  assert.equal(ride.at(south.spills[1].beat).cue?.id, south.spills[1].id);
});

test('a successful southern kick opens two spaced barrier jumps instead of the extra cars', () => {
  const ride = reachSouth();
  for (const car of south.cars) assert.ok(ride.tap(car.beat));
  assert.ok(ride.tap(south.chain.beat));
  assert.ok(ride.tap(south.kick.beat));
  const [first, second] = south.gates;
  const approach = ride.at(south.trafficReveal + .03);
  const gates = approach.barriers.filter(gate => gate.id !== barrier.id);
  assert.equal(gates.length, 2);
  assert.ok(gates.every(gate => gate.z > approach.distance + 140));
  assert.ok(second.opens > first.land + .2);
  for (const gate of south.gates) {
    assert.equal(ride.at(gate.beat).cue?.id, gate.id);
    assert.ok(ride.tap(gate.beat));
    assert.ok(ride.at(gate.contact).barrierStunt?.flip);
  }
  assert.equal(ride.at(second.land + .03).barrierStunt, null);
  assert.equal(ride.at(second.land + .05).hearts, 3);
});

test('a fatal barrier crash keeps its curtain active before stopping the race', () => {
  const ride = createRide();
  assert.ok(ride.tap(2.82));
  for (const hole of potholes) assert.ok(ride.tap(hole.beat));
  assert.ok(ride.tap(kick.beat));
  for (const car of traffic) assert.ok(ride.tap(car.beat));
  clearBezdna(ride);
  for (const hole of venue.exitHoles) assert.ok(ride.tap(hole.beat));
  assert.ok(ride.tap(barrier.beat));
  for (const car of south.cars) assert.ok(ride.tap(car.beat));
  assert.ok(ride.tap(south.kick.beat));
  assert.ok(ride.tap(south.gates[0].beat));
  const impact = south.gates[1].contact;
  const ending = ride.at(impact + 1.30);
  assert.equal(ending.hearts, 0);
  assert.equal(ending.crash.id, south.gates[1].id);
  assert.equal(ending.defeat.finished, false);
  assert.equal(ride.at(impact + 1.75).defeat.finished, true);
});

test('after crashing at the first new barrier, Filya can still jump the second', () => {
  const ride = reachSouth();
  for (const car of south.cars) assert.ok(ride.tap(car.beat));
  assert.ok(ride.tap(south.chain.beat));
  assert.ok(ride.tap(south.kick.beat));
  const [first, second] = south.gates;
  assert.equal(ride.at(first.contact + .01).crash.id, first.id);
  assert.equal(ride.at(second.beat).cue?.id, second.id);
  assert.ok(ride.tap(second.beat));
  assert.equal(ride.at(second.contact + .3).hearts, 2);
});

test('a missed southern attack costs a heart and the surviving rival is hit by the first of two later cars', () => {
  const ride = reachSouth();
  for (const car of south.cars) assert.ok(ride.tap(car.beat));
  const hit = ride.at(south.chain.contact + .02);
  assert.equal(hit.crash.id, south.chain.id);
  assert.equal(hit.hearts, 2);
  assert.ok(ride.at(south.kick.beat).rival);
  const [first, second] = south.traffic;
  const approach = ride.at(Math.max(first.beat - .75, south.trafficReveal + .02));
  assert.ok(approach.barriers.every(gate => gate.id === barrier.id));
  const firstCar = approach.lateCars.find(car => car.id === first.id);
  assert.ok(firstCar.ahead > 190);
  assert.notEqual(firstCar.lane, approach.lane);
  const rivalHit = ride.at(first.contact + .1);
  assert.equal(rivalHit.rivalCrash.id, first.id);
  assert.equal(rivalHit.rival, null);
  assert.equal(rivalHit.hearts, 2);
  assert.equal(ride.at(second.beat).cue?.id, second.id);
  assert.ok(ride.tap(second.beat));
  assert.equal(ride.at(second.contact + .3).hearts, 2);
});

function reachSpills(kickRival = true) {
  const ride = reachSouth();
  for (const car of south.cars) assert.ok(ride.tap(car.beat));
  assert.ok(ride.tap(south.chain.beat));
  if (kickRival) {
    assert.ok(ride.tap(south.kick.beat));
    for (const barrier of south.gates) assert.ok(ride.tap(barrier.beat));
  } else {
    assert.ok(ride.tap(south.traffic[1].beat));
  }
  return ride;
}

test('spills follow either southern route and two staggered single throws are readable and dodgeable', () => {
  for (const kickRival of [true, false]) {
    const ride = reachSpills(kickRival);
    const [right, left] = south.spills;
    for (const [hazard, side] of [[right, 1], [left, -1]]) {
      const windup = ride.at(hazard.reveal + .05);
      const event = windup.spills.find(spill => spill.id === hazard.id);
      assert.deepEqual(event.sides, [side]);
      assert.ok(event.z - windup.distance > 185);
      assert.notEqual(windup.cue?.id, hazard.id);
      const cue = ride.at(hazard.beat);
      assert.equal(cue.cue?.id, hazard.id);
      assert.equal(cue.promptLane, -cue.lane);
      assert.ok(ride.tap(hazard.beat));
      assert.equal(ride.at(hazard.contact).lane, cue.promptLane);
    }
    assert.equal(ride.at(left.contact).hearts, 3);
  }
});

test('moving out early leaves the single spill on the lane it originally targeted', () => {
  const ride = reachSpills();
  const first = south.spills[0];
  const aim = ride.at(first.pour + .04);
  const event = aim.spills.find(spill => spill.id === first.id);
  assert.equal(aim.lane, event.lane);
  assert.ok(ride.tap(Math.max(first.pour + .08, south.gates[1].land + .025)));
  assert.equal(ride.at(first.beat).cue, null);
  assert.equal(ride.at(first.contact).hearts, 3);
});

test('the simultaneous spills are cleared by one mounted jump and the winter weather returns after landing', () => {
  const ride = reachSpills();
  for (const hazard of south.spills.slice(0, -1)) assert.ok(ride.tap(hazard.beat));
  const pair = south.spills.at(-1);
  const cue = ride.at(pair.beat);
  const event = cue.spills.find(spill => spill.id === pair.id);
  assert.deepEqual(event.sides, [-1, 1]);
  assert.equal(cue.promptLane, 0);
  assert.equal(cue.cue?.kind, 'spill-jump');
  assert.ok(ride.tap(pair.beat));
  const peak = ride.at(pair.contact);
  assert.ok(peak.spillStunt.mounted && peak.spillStunt.lift > 20);
  assert.equal(peak.lane, cue.lane);
  assert.equal(peak.hearts, 3);
  assert.equal(ride.at(pair.land + .01).spillStunt, null);
  assert.equal(ride.at(pair.land + .01).district, 'south');
  assert.equal(ride.at(south.winterAt + .65).district, 'winter');
  assert.ok(ride.at(south.winterAt + 1.05).breath);
  assert.equal(ride.at(pair.land + .47).hearts, 3);
});

test('an occupied slick costs one heart and does not change the respawn lane', () => {
  const ride = reachSpills();
  const first = south.spills[0];
  const lane = ride.at(first.beat).lane;
  const hit = ride.at(first.contact + .01);
  assert.equal(hit.crash.id, first.id);
  assert.equal(hit.crash.kind, 'spill');
  assert.equal(hit.hearts, 2);
  const respawn = ride.at(first.contact + first.recover + .04);
  assert.equal(respawn.crash.phase, 'respawn');
  assert.equal(respawn.lane, lane);
  const next = south.spills[1];
  assert.equal(ride.at(next.beat).cue?.id, next.id);
  assert.ok(ride.tap(next.beat));
});

test('a missed double spill counts as one crash on the occupied lane', () => {
  const ride = reachSpills();
  for (const hazard of south.spills.slice(0, -1)) assert.ok(ride.tap(hazard.beat));
  const pair = south.spills.at(-1);
  const lane = ride.at(pair.beat).lane;
  const impact = ride.at(pair.contact + .01);
  assert.equal(impact.hearts, 2);
  assert.equal(impact.crash.id, pair.id);
  assert.equal(impact.crash.lane, lane);
  const respawn = ride.at(pair.contact + pair.recover + .04);
  assert.equal(respawn.lane, lane);
  assert.equal(respawn.hearts, 2);
});

function reachBoost(kickRival = true) {
  const ride = reachSpills(kickRival);
  for (const hazard of south.spills) assert.ok(ride.tap(hazard.beat));
  return ride;
}

test('race place starts at ten and each earlier rival raises it once on either branch', () => {
  for (const kickRival of [true, false]) {
    const ride = reachBoost(kickRival);
    assert.equal(ride.at(0).place, 10);
    assert.equal(ride.at(kick.contact - .06).place, 10);
    assert.equal(ride.at(kick.contact + .38).place, 9);
    assert.equal(ride.at(south.kick.contact - .06).place, 9);
    const defeatedAt = kickRival ? south.kick.contact : south.traffic[0].contact;
    assert.equal(ride.at(defeatedAt + .38).place, 8);
    assert.equal(ride.at(south.boost.at).place, 8);
  }
  const fallback = createRide();
  assert.ok(fallback.tap(2.82));
  for (const hole of potholes) assert.ok(fallback.tap(hole.beat));
  assert.ok(fallback.tap(chain.beat));
  assert.equal(fallback.at(traffic[0].contact - .01).place, 10);
  assert.equal(fallback.at(traffic[0].contact + .2).place, 9);
});

test('both boost lanes accelerate road travel and the speedometer by thirty percent', () => {
  const lanes = [];
  for (const kickRival of [true, false]) {
    const ride = reachBoost(kickRival);
    const activation = ride.at(south.boost.at + .05);
    lanes.push(activation.lane);
    assert.ok(activation.boost.active);
    const pad = ride.at(south.boost.at - .45);
    assert.deepEqual(pad.boost.lanes, [-1, 1]);
    assert.ok(pad.boost.z > pad.distance + playerDepth);
    assert.equal(pad.boost.active, false);
    assert.equal(pad.kmh, 120);
    const full = ride.at(south.boost.at + .50);
    assert.ok(full.boost.active);
    assert.equal(full.kmh, 156);
    const later = ride.at(south.boost.at + .78);
    assert.ok(Math.abs((later.distance - full.distance) / .28 - 171 * 1.30) < .15);
  }
  assert.deepEqual(lanes.sort((a, b) => a - b), [-1, 1]);
});

test('the boost pulls the next three dodges onto every other kick', () => {
  const ride = reachBoost();
  const [first, second, third] = south.overtakes;
  assert.ok(first.beat - south.boost.at < .67);
  assert.ok(second.beat - first.beat > .68 && second.beat - first.beat < .80);
  assert.ok(third.beat - second.beat > .68 && third.beat - second.beat < .80);
  assert.ok(ride.at(south.boost.at + .04).boost.charge < .20);
  assert.ok(ride.at(south.boost.at + .18).boost.charge > .45);
  assert.equal(ride.at(south.boost.at + .42).boost.charge, 1);
});

test('three winter riders occupy left, right, and left and award the next three places', () => {
  const ride = reachBoost();
  const first = south.overtakes[0];
  if (ride.at(first.beat - .40).lane !== -1) assert.ok(ride.tap(first.beat - .40));
  assert.deepEqual(south.overtakes.map(hazard => hazard.lane), [-1, 1, -1]);
  const early = ride.at(south.boost.at + .05);
  assert.ok(early.overtakes.find(bike => bike.id === first.id).z > early.distance + 72);
  for (const [index, hazard] of south.overtakes.entries()) {
    const cue = ride.at(hazard.beat);
    assert.equal(cue.cue?.id, hazard.id);
    assert.equal(cue.promptLane, -hazard.lane);
    assert.ok(ride.tap(hazard.beat));
    const passed = ride.at(hazard.contact + .16);
    assert.equal(passed.hearts, 3);
    assert.equal(passed.place, 7 - index);
    assert.ok(passed.placeSince >= hazard.contact);
  }
});

test('a winter motorcycle crash costs a heart but preserves boosted speed and awards the overtake', () => {
  const ride = reachBoost();
  const first = south.overtakes[0];
  if (ride.at(first.beat - .40).lane !== -1) assert.ok(ride.tap(first.beat - .40));
  const impact = ride.at(first.contact + .17);
  assert.equal(impact.crash.id, first.id);
  assert.equal(impact.crash.kind, 'overtake');
  assert.equal(impact.crash.lane, -1);
  assert.equal(impact.hearts, 2);
  assert.equal(impact.place, 7);
  assert.equal(impact.kmh, 156);
  assert.ok(impact.crash.riderZ > impact.distance + playerDepth);
  const landing = ride.at(first.contact + impact.crash.landAge);
  assert.ok(landing.crash.riderZ - landing.distance > 35);
  const resumed = ride.at(first.contact + first.recover + .05);
  assert.equal(resumed.lane, -1);
  assert.equal(resumed.crash.phase, 'respawn');
  assert.ok(resumed.boost.active);
  assert.ok(ride.tap(south.overtakes.at(-1).beat));
  assert.ok(ride.at(first.contact + first.recover + .56).breath);
});

function reachForest() {
  const ride = reachBoost();
  for (const bike of south.overtakes) {
    if (ride.at(bike.beat).cue?.id === bike.id) assert.ok(ride.tap(bike.beat));
  }
  return ride;
}

test('the forest starts past the apartments and the long left turn slows the bike before the straight', () => {
  const ride = reachForest();
  assert.equal(ride.at(forest.entry - .25).woodland.inside, false);
  assert.equal(ride.at(forest.entry + .25).woodland.inside, true);
  for (let time = forest.turnAt + .15; time < forest.straightAt; time += .21) assert.ok(ride.tap(time));
  const turned = ride.at(forest.turnAt + 1.12);
  assert.ok(turned.woodland.lean < -.6);
  assert.ok(turned.kmh >= 115 && turned.kmh <= 126);
  assert.equal(turned.place, 5);
  const straight = ride.at(forest.straightAt + 1.08);
  assert.equal(straight.kmh, 156);
  assert.equal(straight.woodland.lean, 0);
});

test('the forest drift locks the right lane and the rider gives one launch, two rebounds, and one place', () => {
  const ride = reachForest();
  const start = ride.at(forest.turnAt);
  assert.equal(start.woodland.balance.value, 1);
  assert.equal(start.lane, 1);
  assert.equal(start.canChangeLane, false);
  for (let time = forest.turnAt + .21; time < forest.straightAt; time += .21) assert.ok(ride.tap(time, -1));
  const approach = ride.at(forest.rival.fall - .27);
  assert.ok(approach.woodland.rider.z > approach.distance + 125);
  assert.ok(approach.woodland.rider.age < 0);
  const fall = ride.at(forest.rival.fall + .27);
  assert.ok(fall.woodland.rider.age > 0);
  assert.ok(fall.woodland.rider.z > fall.distance + 95);
  const at = forest.rival.contact;
  const samples = [.13, .30, .43, .58, .69, .81].map(age => ride.at(at + age).woodland.bounce?.lift ?? 0);
  assert.ok(samples[0] > 22 && samples[1] < 2 && samples[2] > 10 && samples[3] < 2 && samples[4] > 4 && samples[5] < 2);
  assert.equal(ride.at(at + .2).place, 4);
  assert.equal(ride.at(at + .2).hearts, 3);
  const turned = ride.at(at + 1.5);
  assert.equal(turned.lane, 1);
  assert.equal(turned.holes.some(hole => hole.id.startsWith('forest-')), false);
  assert.equal(turned.hearts, 3);
  const exit = forest.straightAt + .1;
  assert.equal(ride.at(exit).woodland.balance, null);
  assert.ok(ride.tap(exit));
  assert.equal(ride.at(exit + .35).lane, -1);
});

test('letting the drift meter turn red gives the usual crash and resumes on the right before the jump', () => {
  const ride = reachForest();
  assert.equal(ride.at(40.81).woodland.balance.unstable, true);
  const green = (ride.at(40.43).woodland.balance.value - ride.at(40.53).woodland.balance.value) / .10;
  const warning = (ride.at(40.73).woodland.balance.value - ride.at(40.83).woodland.balance.value) / .10;
  assert.ok(green > .75 && warning > green * 1.35);
  const fallen = ride.at(41.04);
  assert.equal(fallen.crash.phase, 'airborne');
  assert.equal(fallen.crash.lane, 1);
  assert.equal(fallen.hearts, 2);
  assert.equal(fallen.woodland.balance.recovering, true);
  const resumed = ride.at(42.07);
  assert.equal(resumed.crash.phase, 'respawn');
  assert.equal(resumed.lane, 1);
  for (let time = 42.07; time < 43.50; time += .21) assert.ok(ride.tap(time));
  const before = ride.at(43.62).woodland.balance.value;
  assert.ok(ride.tap(43.62));
  assert.ok(ride.at(43.63).woodland.balance.value > before);
  const pass = ride.at(43.64);
  assert.ok(pass.woodland.bounce);
  assert.equal(pass.place, 4);
  assert.equal(pass.hearts, 2);
});

test('low balance can be rescued during the automatic jump, or cause a second crash after landing', () => {
  const saved = reachForest();
  const missed = reachForest();
  for (const ride of [saved, missed]) {
    for (let time = 40.25; time < 42; time += .21) assert.ok(ride.tap(time));
    assert.ok(ride.at(43.55).woodland.bounce);
    assert.equal(ride.at(43.55).hearts, 3);
  }
  for (let time = 43.60; time < 44.25; time += .13) assert.ok(saved.tap(time));
  for (let time = 44.33; time < forest.straightAt; time += .21) assert.ok(saved.tap(time));
  assert.equal(saved.at(46.40).hearts, 3);
  assert.equal(missed.at(44.22).hearts, 2);
  assert.equal(missed.at(44.22).place, 4);
});

test('the forest ramp automatically clears the full gap and lands in the center of the city', () => {
  const ride = reachForest();
  for (let time = forest.turnAt + .21; time < forest.straightAt; time += .21) assert.ok(ride.tap(time));
  const preview = ride.at(forest.turnAt + 2.5);
  assert.ok(preview.city.edgeZ > preview.distance + 800);
  const ramp = ride.at(city.launch - .18);
  assert.ok(ramp.city.stunt.lift > 0);
  assert.equal(ride.tap(city.launch - .16), false);
  const launch = ride.at(city.launch);
  assert.equal(launch.lane, 0);
  assert.equal(launch.distance + playerDepth, launch.city.edgeZ);
  const mid = ride.at((city.launch + city.land) / 2);
  assert.ok(mid.city.stunt.airborne && mid.city.stunt.lift > 30);
  assert.ok(mid.distance + playerDepth > mid.city.edgeZ && mid.distance + playerDepth < mid.city.bankZ);
  const land = ride.at(city.land);
  assert.equal(land.distance + playerDepth, land.city.bankZ);
  assert.equal(land.city.stunt.airborne, false);
  assert.equal(land.city.stunt.lift, 0);
  assert.equal(land.hearts, 3);
  assert.ok(venue.end - city.land >= 4);
  assert.equal(ride.at(city.land + 1).lane, 0);
  assert.ok(ride.tap(city.land + 1.1));
  assert.equal(ride.at(city.land + 1.5).lane, 1);
  assert.ok(ride.tap(city.land + 1.6));
  assert.equal(ride.at(city.land + 2).lane, -1);
});

function reachCity() {
  const ride = reachForest();
  for (let time = forest.turnAt + .21; time < forest.straightAt; time += .21) ride.tap(time);
  return ride;
}

test('both city patrols target the current lane and retarget after the first dodge', () => {
  const [first, second] = city.patrols;
  for (const startLane of [-1, 0, 1]) {
    const ride = reachCity();
    if (startLane) assert.ok(ride.tap(city.land + .53, startLane));
    const firstView = ride.at(first.reveal + .19);
    assert.ok(firstView.city.patrols.find(car => car.id === first.id).ahead > 330);
    assert.equal(firstView.lane, startLane);
    const opening = ride.at(first.beat);
    assert.equal(opening.cue.id, first.id);
    assert.equal(opening.cue.lane, startLane);
    assert.ok(ride.tap(first.beat));
    const nextLane = opening.promptLane;
    const secondView = ride.at(second.beat);
    assert.equal(secondView.lane, nextLane);
    assert.equal(secondView.cue.id, second.id);
    assert.equal(secondView.cue.lane, nextLane);
    assert.ok(ride.tap(second.beat));
    assert.equal(ride.at(second.contact + .08).hearts, 3);
    assert.equal(ride.at(second.contact + .08).lane, -nextLane);
  }
});

test('a head-on patrol hit costs one heart and the second patrol still selects the respawn lane', () => {
  const ride = reachCity();
  const [first, second] = city.patrols;
  const hit = ride.at(first.contact + .04);
  assert.equal(hit.crash.id, first.id);
  assert.equal(hit.hearts, 2);
  assert.equal(hit.crash.lane, 0);
  assert.equal(ride.at(second.beat).cue.lane, 0);
  assert.ok(ride.tap(second.beat));
  assert.equal(ride.at(second.contact + .08).hearts, 2);
});

test('a late head-on dodge holds the new lane while the patrol passes, including repeated taps', () => {
  const ride = reachCity();
  for (const [index, patrol] of city.patrols.entries()) {
    assert.ok(ride.tap(patrol.closes - .009, undefined, patrol.id));
    const side = index === 0 ? 1 : -1;
    for (const delay of [.02, .07, .13]) {
      assert.equal(ride.tap(patrol.contact + delay), false);
      const state = ride.at(patrol.contact + delay);
      assert.equal(state.lane, side);
      assert.equal(state.hearts, 3);
      assert.ok(state.city.headOnClear * side > 0);
    }
  }
});

test('the patrol drops spikes after the bike appears, and the fallen rider launches us over them to the right', () => {
  const { spikes, ram } = city;
  const ride = reachCity();
  for (const patrol of city.patrols) assert.ok(ride.tap(patrol.beat));
  const glimpse = ride.at(spikes.riderReveal + .07);
  assert.ok(glimpse.city.rider.z > glimpse.distance + 220);
  assert.equal(glimpse.city.ram, null);
  assert.ok(ride.at(spikes.carReveal + .1).city.ram.ahead > 250);
  assert.equal(ride.at(spikes.drop + .03).city.spikes.frame, 0);
  const fall = ride.at(spikes.fall + .12);
  assert.equal(fall.city.spikes.frame, 2);
  assert.ok(fall.city.rider.age > 0);
  assert.ok(fall.city.rider.z < fall.city.spikes.z);
  const over = ride.at(spikes.cross);
  assert.ok(over.city.rider.hit && over.city.stunt.airborne && over.city.stunt.lift > 20);
  const side = ride.at(ram.reveal + .1);
  assert.equal(side.lane, 1);
  assert.ok(side.city.ram.lane < 0);
  assert.equal(side.hearts, 3);
  assert.equal(side.place, glimpse.place - 1);
});

test('the side shove uses a burst of speed, and the car reacquires the lane for both brake checks', () => {
  const { ram, brakes, exit } = city;
  for (const escaped of [false, true]) {
    const ride = reachCity();
    for (const patrol of city.patrols) assert.ok(ride.tap(patrol.beat));
    const near = ride.at(ram.beat - .11);
    assert.ok(Math.abs(near.city.ram.lane - near.lane) > .3);
    assert.equal(near.cue.id, ram.id);
    if (escaped) assert.ok(ride.tap(ram.beat));
    const impact = ride.at(ram.contact + .12);
    assert.equal(impact.hearts, escaped ? 3 : 2);
    if (escaped) {
      assert.equal(impact.lane, near.lane);
      assert.ok(impact.city.surge > 0);
    }
    else {
      assert.equal(impact.crash.kind, 'patrol-ram');
      assert.ok(Math.abs(impact.crash.riderLane) > Math.abs(impact.crash.lane));
      assert.equal(ride.at(ram.contact + ram.recover + .18).lane, near.lane);
    }
    let lane = near.lane;
    for (const brake of brakes) {
      const state = ride.at(brake.beat);
      assert.equal(state.cue.id, brake.id);
      assert.equal(state.cue.lane, lane);
      assert.equal(state.city.ram.lane, lane);
      assert.ok(state.city.ram.braking > .5);
      assert.ok(ride.tap(brake.beat));
      lane = -lane;
      assert.equal(ride.at(brake.contact + .09).lane, lane);
    }
    assert.ok(ride.at(exit.launch + .25).city.stunt.airborne);
    assert.equal(ride.at(exit.land + .15).lane, 0);
  }
});

test('missing either brake check loses a heart and the car keeps going through the encounter', () => {
  const ride = reachCity();
  for (const event of [...city.patrols, city.ram]) assert.ok(ride.tap(event.beat));
  const [first, second] = city.brakes;
  for (const [index, brake] of [first, second].entries()) {
    const hit = ride.at(brake.contact + .04);
    assert.equal(hit.crash.id, brake.id);
    assert.equal(hit.hearts, 2 - index);
    assert.ok(hit.city.ram);
  }
  assert.ok(ride.at(city.exit.launch + .2).city.stunt.airborne);
});

test('patrol contact happens on the damage frame and both edges of the ram input window give visible clearance', () => {
  const { ram } = city;
  for (const press of [null, ram.opens + .01, ram.closes - .01]) {
    const ride = reachCity();
    for (const patrol of city.patrols) assert.ok(ride.tap(patrol.beat));
    if (press !== null) assert.ok(ride.tap(press));
    for (let t = ram.beat - .11; t < ram.contact + .38; t += .015) {
      const state = ride.at(t);
      if (state.crash) break;
      const { lane, ahead } = state.city.ram;
      assert.ok(Math.abs(lane - state.lane) >= .99 || Math.abs(ahead) >= 17, `patrol crosses bike at ${t.toFixed(3)}`);
    }
    const hit = ride.at(ram.contact + .01);
    assert.equal(hit.hearts, press === null ? 2 : 3);
    assert.equal(hit.city.notice, press === null ? 'hit' : null);
    assert.equal(ride.at(ram.contact + .65).hearts, hit.hearts);
  }
});

test('the patrol stays ahead of the bike until the brake-check impact and is passed before the bridge', () => {
  const ride = reachCity();
  for (const event of [...city.patrols, city.ram, ...city.brakes.slice(0, 1)]) assert.ok(ride.tap(event.beat));
  const last = city.brakes.at(-1);
  const warning = ride.at(last.contact - .06);
  assert.equal(warning.city.notice, 'brake');
  assert.ok(warning.city.ram.ahead >= 17);
  assert.equal(warning.hearts, 3);
  assert.equal(ride.at(last.contact + .02).hearts, 2);
  const approach = ride.at(city.pass.at - .24);
  const passed = ride.at(city.pass.at + .23);
  assert.ok(approach.city.ram.ahead > 0);
  assert.ok(passed.city.ram.ahead < -20);
  assert.equal(passed.city.notice, 'passed');
  assert.equal(passed.hearts, 2);
  assert.equal(passed.place, approach.place);
});

function reachBridge() {
  const ride = reachCity();
  for (const event of [...city.patrols, city.ram, ...city.brakes]) assert.ok(ride.tap(event.beat));
  return ride;
}

test('the bridge opens before takeoff and the new rival stays ahead through two dodge cues and a left turn', () => {
  const ride = reachBridge();
  assert.equal(ride.at(departure.bridgeWarn - .12).departure.bridge.open, 0);
  const opening = ride.at(city.exit.rampAt + .15).departure.bridge.open;
  assert.ok(opening > 0 && opening < 1);
  assert.equal(ride.at(city.exit.launch + .15).departure.bridge.open, 1);
  assert.ok(ride.at(city.exit.launch + .15).city.stunt.airborne);
  for (const hazard of departure.throws) {
    const cue = ride.at(hazard.beat);
    assert.equal(cue.cue.id, hazard.id);
    assert.ok(cue.departure.rival.ahead > 20);
    assert.ok(ride.tap(hazard.beat));
    assert.equal(ride.at(hazard.contact + .12).hearts, 3);
  }
  const at = departure.turnAt + 1.2;
  for (let time = departure.turnAt + .18; time < at; time += .21) assert.ok(ride.tap(time));
  assert.ok(ride.at(at).woodland.lean < -.6);
  assert.equal(ride.at(at).canChangeLane, false);
  assert.ok(ride.at(at).departure.rival.ahead > 20);
});

test('the route reports both drifts, real falls, the foot chase and the first ignition', () => {
  for (const outcome of ['caught-on-foot', 'stalled', 'escaped']) {
    const ride = reachBridge();
    for (const hazard of departure.throws) assert.ok(ride.tap(hazard.beat));
    for (let time = departure.turnAt + .18; time < departure.straightAt; time += .21) {
      if (outcome !== 'caught-on-foot' || time > departure.turnAt + 2.1) ride.tap(time);
    }
    if (outcome !== 'caught-on-foot') {
      for (let time = departure.chase + .13; time < departure.clearing; time += .24) assert.ok(ride.tap(time));
    }
    if (outcome === 'escaped') {
      for (let count = 0; count < 5; count++) assert.ok(ride.tap(ignitionAt + .05 + count * .10));
    }
    const encounters = [];
    const motion = ride.at(ignitionDeadline + .01, false, (hazard, cleared, damage, zone) =>
      encounters.push({ id: hazard.telemetryId ?? hazard.id, cleared, damage, zone }));
    const byId = id => encounters.find(event => event.id === id);
    assert.deepEqual(byId('forest-drift'), { id: 'forest-drift', zone: 'forest-drift', cleared: true, damage: 0 });
    assert.equal(byId('departure-drift').cleared, outcome !== 'caught-on-foot');
    assert.equal(byId('foot-escape').cleared, outcome !== 'caught-on-foot');
    assert.equal(byId('rescue-ignition')?.cleared, outcome === 'caught-on-foot' ? undefined : outcome === 'escaped');
    assert.equal(encounters.reduce((sum, event) => sum + event.damage, 0), 3 - motion.hearts);
    assert.equal(motion.busted?.cause, { 'caught-on-foot': 'foot-escape', stalled: 'rescue-ignition' }[outcome]);
  }
});

test('two strips send the rider into the trees, then taps build distance from the patrol on foot', () => {
  const reachedForest = () => {
    const ride = reachBridge();
    for (const h of departure.throws) assert.ok(ride.tap(h.beat));
    for (let time = departure.turnAt + .19; time < departure.straightAt; time += .21) assert.ok(ride.tap(time));
    return ride;
  };
  const ride = reachedForest();
  const idle = reachedForest();
  const strips = ride.at(departure.wipe - .12);
  assert.deepEqual(strips.departure.strips.map(strip => strip.side), [-1, 1]);
  assert.ok(!strips.departure.foot);
  assert.equal(ride.at(departure.wipe + .40).departure.foot.phase, 'flight');
  assert.equal(ride.at(departure.run - .15).departure.foot.phase, 'rise');
  const running = ride.at(departure.chase + .04);
  assert.equal(running.hearts, 3);
  assert.equal(running.departure.foot.phase, 'run');
  for (let time = departure.chase + .14; time < departure.clearing; time += .21) assert.ok(ride.tap(time));
  assert.equal(ride.at(venue.end).departure.escape.caught, false);
  assert.ok(ride.at(venue.end).departure.escape.safe);
  const arrest = idle.at(departure.chase + .88);
  assert.ok(arrest.busted.foot);
  assert.equal(arrest.hearts, 3);
  assert.equal(arrest.departure.escape.value, .40);
  assert.equal(arrest.distance, idle.at(departure.chase + 1.4).distance);
  assert.ok(idle.at(departure.clearing - .015).departure.escape.caught);
});

test('the first patrol stops at the bridge and a second pursuit returns before the end of the left drift', () => {
  const ride = reachBridge();
  const before = ride.at(city.pass.stop + .10);
  const after = ride.at(city.exit.launch - .05);
  assert.ok(before.city.ram.parked && after.city.ram.parked);
  assert.equal(before.distance + before.city.ram.ahead, after.distance + after.city.ram.ahead);
  assert.equal(ride.at(city.exit.land + .53).departure.tail, null);
  assert.ok(ride.at(departure.pursuitAt + .39).departure.tail.distance > 170);
  for (const hazard of departure.throws) assert.ok(ride.tap(hazard.beat));
  for (let time = departure.turnAt + .18; time < departure.finalThrow; time += .21) assert.ok(ride.tap(time));
  const toss = ride.at(departure.finalThrow + .04);
  assert.ok(toss.departure.tail.distance < 160);
  assert.equal(toss.departure.tail.visible, false);
  assert.ok(toss.departure.ambush.x < -65 && toss.departure.ambush.deploying);
  assert.equal(toss.departure.rival.pose, 'ride');
  assert.ok(toss.woodland.lean < -.6);
  assert.equal(toss.departure.strips.length, 2);
  assert.ok(toss.departure.strips.every(strip => strip.x < -51));
  assert.ok(toss.departure.clearingZ > toss.distance);
  assert.equal(ride.at(departure.wipe + .15).departure.tail.visible, true);
});

test('footsteps keep their phase, then the Goblin overtakes the patrol and takes Filya as passenger', () => {
  const ready = () => {
    const ride = reachBridge();
    for (const hazard of departure.throws) assert.ok(ride.tap(hazard.beat));
    for (let t = departure.turnAt + .18; t < departure.straightAt; t += .21) assert.ok(ride.tap(t));
    return ride;
  };
  const steady = ready();
  const rapid = ready();
  for (let t = departure.chase + .13; t < departure.clearing; t += .24) assert.ok(steady.tap(t));
  for (let t = departure.chase + .01; t < departure.clearing; t += .031) rapid.tap(t);
  for (let t = departure.chase + .4; t < departure.clearing - .75; t += .023) {
    const a = steady.at(t).departure.foot;
    const b = rapid.at(t).departure.foot;
    assert.ok(Number.isInteger(a.stride));
    assert.equal(a.stride, b.stride);
    assert.equal(a.lift, b.lift);
  }
  assert.ok(steady.at(departure.clearing - .14).departure.foot.approach > .75);
  const timing = departure.rescue;
  const pickup = timing.cue + timing.mirrorEnd;
  assert.equal(steady.at(timing.cue - .02).departure.rescue, null);
  const mirror = steady.at(timing.cue + .05);
  assert.equal(mirror.departure.rescue.phase, 'mirror');
  assert.ok(mirror.departure.tail.visible);
  assert.equal(mirror.place, 3);
  assert.equal(mirror.hearts, 3);
  assert.ok(!steady.tap(timing.cue + .06));
  assert.equal(steady.at(pickup + .29).departure.rescue.phase, 'approach');
  assert.equal(steady.at(pickup + timing.stop + .06).departure.rescue.phase, 'stop');
  assert.equal(steady.at(pickup + timing.mount + .13).departure.rescue.phase, 'mount');
  assert.equal(steady.at(ignitionAt + .06).departure.rescue.phase, 'launch');
  const weakStart = ready();
  for (let t = departure.chase + .13; t < departure.clearing; t += .24) weakStart.tap(t);
  weakStart.tap(ignitionAt + .15);
  const stalled = weakStart.at(ignitionDeadline + .35);
  assert.equal(stalled.hearts, 3);
  assert.equal(stalled.busted.foot, false);
  assert.equal(stalled.getaway, null);
  const ignitionPresses = [.05, .15, .25, .35, .45].map(delay => ignitionAt + delay);
  for (const t of ignitionPresses) {
    assert.ok(steady.tap(t));
    assert.ok(rapid.tap(t));
  }
  const launch = ignitionPresses.at(-1);
  const before = steady.at(launch - .001);
  const after = steady.at(launch + .001);
  assert.equal(before.getaway, null);
  assert.ok(after.getaway);
  assert.ok(Math.abs(after.distance - before.distance) < .1);
  assert.ok(Math.abs(after.cameraLane - before.cameraLane) < .01);
  assert.ok(after.departure.tail.patrols.every((patrol, i) =>
    Math.abs(patrol.distance - before.departure.tail.patrols[i].distance) < .2));
  assert.ok(steady.at(launch + .08).distance > after.distance);
  const pace = 1.8;
  const atRide = elapsed => launch + elapsed / pace;
  const next = steady.at(atRide(1.3));
  assert.ok(next.departure.rescue.ready);
  assert.equal(next.place, 3);
  assert.equal(next.hearts, 3);
  assert.equal(ready().at(venue.end).departure.rescue, null);
  assert.ok(steady.at(atRide(1.4)).kmh > 180);
  assert.equal(steady.at(atRide(1.5)).cue, null);
  const dodge = steady.at(atRide(1.65));
  assert.equal(dodge.cue.id, 'getaway-rut-1');
  assert.ok(steady.tap(atRide(1.65), -dodge.getaway.startLane, dodge.cue.id));
  const clear = steady.at(atRide(2.65));
  const hit = rapid.at(atRide(2.65));
  const rapidLaunch = rapid.at(launch + .001);
  assert.equal(clear.hearts, 3);
  assert.equal(hit.hearts, 2);
  assert.ok(Math.abs(hit.getaway.bump - (2.65 - 2.12) / pace) < .001);
  assert.ok(hit.departure.tail.distance - rapidLaunch.departure.tail.distance <
    clear.departure.tail.distance - after.departure.tail.distance - 10);
  assert.ok(Math.abs(clear.departure.tail.patrols[0].lane - hit.departure.tail.patrols[0].lane) > 1);
  const followup = dodge.getaway.holes.slice(5);
  assert.equal(followup.length, 4);
  assert.equal(followup[0].lane, followup[1].lane);
  for (let t = atRide(2.66); t < atRide(18.5); t += .018) {
    const state = steady.at(t);
    if (state.cue?.kind === 'pothole') steady.tap(t, -state.getaway.destination, state.cue.id);
    if (state.cue?.kind === 'police-shock') steady.tap(t, undefined, state.cue.id);
  }
  const wrecksAt = elapsed => steady.at(atRide(elapsed)).departure.tail.patrols.filter(patrol => patrol.wreckAge != null);
  assert.equal(wrecksAt(5.20)[0].flash, 0);
  const lingeringWreck = wrecksAt(8.96)[0];
  assert.equal(lingeringWreck.flash, 0);
  assert.ok(Math.abs(lingeringWreck.wreckAge - (8.96 - 5.06) / pace) < .001);
  assert.equal(wrecksAt(12.81)[0].flash, 1);
  assert.ok(steady.at(atRide(8.7)).departure.tail.patrols.some(patrol => patrol.kind === 'motorcycle'));
  const final = steady.at(atRide(18.32));
  assert.equal(steady.at(launch + 9.62).getaway.officer.evadeFrame, 0);
  assert.equal(steady.at(launch + 9.96).getaway.officer.evadeFrame, 1);
  assert.equal(steady.at(launch + 10.25).getaway.officer.evadeFrame, 2);
  assert.equal(final.getaway.officer.lane, -final.getaway.lane);
  assert.ok(final.getaway.officer.ducked);
  assert.equal(final.hearts, 3);
  assert.equal(final.kmh, 279);

  const approach = steady.at(atRide(22.40));
  assert.equal(approach.cue, null);
  assert.equal(approach.getaway.officer.ramFocus, 1);
  const warning = steady.at(atRide(22.70));
  assert.equal(warning.cue.kind, 'rear-ram');
  assert.ok(warning.cue.closes - warning.cue.opens > .75);
  assert.equal(warning.promptLane, -warning.getaway.destination);
  assert.ok(warning.departure.tail.patrols.some(patrol => patrol.ramming && patrol.lane === warning.getaway.destination));
  assert.equal(warning.getaway.officer.ramSide, -warning.promptLane);
  assert.equal(warning.getaway.attackLight.lane, -warning.promptLane);
  assert.ok(steady.at(atRide(24.05)).getaway.officer.distance < warning.getaway.officer.distance * .40);
  const ramTime = launch + warning.cue.beat;
  assert.ok(steady.tap(ramTime, warning.promptLane, warning.cue.id));
  assert.equal(steady.at(ramTime + .16).getaway.attackLight.lane, -warning.promptLane);
  assert.equal(steady.at(atRide(24.50)).hearts, 3);
  assert.equal(steady.at(atRide(24.50)).getaway.officer.ramFocus, 1);
  assert.equal(steady.at(atRide(25.50)).getaway.officer.ramFocus, 0);
  const retake = steady.at(atRide(28.24));
  assert.equal(retake.cue.kind, 'police-snatch');
  assert.ok(retake.cue.closes - retake.cue.opens > .60);
  const withoutCounter = steady.at(atRide(32.80));
  assert.equal(withoutCounter.hearts, 2);
  assert.equal(withoutCounter.getaway.officer.halted, false);
  assert.ok(steady.tap(atRide(28.24), undefined, retake.cue.id));
  assert.ok(steady.at(atRide(28.64)).getaway.officer.snatchAge > 0);
  const counter = steady.at(atRide(30.42));
  assert.ok(counter.getaway.officer.countered && !counter.getaway.officer.halted);
  const gate = steady.at(launch + 17.8).cue;
  assert.equal(gate.kind, 'bike-barrier');
  assert.equal(steady.at(launch + gate.contact + .01).hearts, 2);
  assert.ok(steady.at(launch + gate.contact + .01).getaway.barrier.age > 0);
  assert.ok(steady.tap(launch + gate.beat, undefined, gate.id));
  const vault = steady.at(launch + gate.contact).getaway.stunt;
  assert.ok(vault.duck > .95 && vault.lift > 25);
  const forestDebris = steady.at(launch + gate.contact + .22).getaway.barrier;
  assert.ok(forestDebris.age > .21 && forestDebris.cleared && !forestDebris.hit);
  const stopped = steady.at(atRide(33.80));
  assert.equal(stopped.hearts, 3);
  assert.ok(stopped.getaway.officer.halted);
  assert.ok(stopped.getaway.tail.patrols.some(patrol => patrol.halted));
  assert.ok(Math.abs(stopped.distance - stopped.getaway.officer.distance -
    (counter.distance - counter.getaway.officer.distance)) > 10);
  const further = steady.at(atRide(34.30));
  assert.ok(Math.abs(further.distance - further.getaway.officer.distance -
    (stopped.distance - stopped.getaway.officer.distance)) < .001);

  for (let t = atRide(2.66); t < atRide(18.5); t += .018) {
    const state = rapid.at(t);
    if (state.cue?.kind === 'pothole' || state.cue?.kind === 'police-shock') {
      rapid.tap(t, undefined, state.cue.id);
    }
  }
  assert.equal(rapid.at(atRide(24.2)).hearts, 2);
  const ramHit = rapid.at(atRide(24.5));
  assert.equal(ramHit.hearts, 1);
  assert.equal(ramHit.getaway.impact.kind, 'rear-ram');
  assert.equal(ramHit.busted, null);
  const missedSnatch = rapid.at(atRide(30.40));
  assert.equal(missedSnatch.hearts, 0);
  assert.equal(missedSnatch.getaway.impact.kind, 'police-snatch');
  assert.equal(missedSnatch.getaway.officer.halted, false);
  assert.equal(missedSnatch.busted, null);
  assert.ok(missedSnatch.defeat.getaway);
  assert.ok(missedSnatch.defeat.bloodAge > 0);
  assert.ok(rapid.at(atRide(33.40)).defeat.finished);
  assert.equal(rapid.at(atRide(33.40)).distance, missedSnatch.distance);

  const start = launch + getawayFinaleAt;
  assert.ok(Math.abs(steady.at(start + .001).distance - steady.at(start - .001).distance) < 1);
  let t = start + .02;
  let action;
  for (; t < start + finaleTiming.match + 1; t += .02) {
    const { cue } = steady.at(t);
    if (!cue) continue;
    if (cue.kind === 'plant-charge') {
      action = t;
      assert.ok(steady.tap(t, undefined, cue.id));
      break;
    }
    assert.ok(steady.tap(t, -cue.lane, cue.id));
  }
  assert.ok(action);
  const armed = steady.at(action + .7);
  assert.equal(armed.hearts, 3);
  assert.ok(armed.getaway.finale.rival.charge);
  const restart = start + armed.getaway.finale.restartAt;
  assert.equal(steady.at(restart + .01).place, 3);
  assert.equal(steady.at(restart + .02).kmh, 0);
  const caughtAgain = steady.at(restart + finaleTiming.boostWindow + .18);
  assert.ok(caughtAgain.busted.finaleCaught);
  assert.equal(caughtAgain.hearts, 3);
  for (const delay of [.12, .24]) assert.ok(steady.tap(restart + delay));
  assert.equal(steady.at(restart + .34).getaway.finale.phase, 'restart');
  assert.ok(steady.tap(restart + .36));
  assert.equal(steady.at(restart + .37).getaway.finale.phase, 'run-up');
  assert.equal(steady.at(restart + 2.30).getaway.finale.phase, 'jump');
  const ground = restart + .36 + finaleTiming.runUp + finaleTiming.flight;
  const entranceGate = steady.at(ground + .86).cue;
  assert.equal(entranceGate.kind, 'metro-jump');
  const entranceImpact = ground + finaleTiming.metroBarrier;
  const missedGate = steady.at(entranceImpact + .01);
  assert.equal(missedGate.hearts, 2);
  assert.ok(missedGate.getaway.finale.metro.barrierHit);
  assert.ok(steady.tap(ground + .86, undefined, entranceGate.id));
  const entranceVault = steady.at(entranceImpact).getaway.stunt;
  assert.ok(entranceVault.duck > .95 && entranceVault.lift > 25);
  const entranceDebris = steady.at(entranceImpact + .22).getaway.finale.metro;
  assert.ok(entranceDebris.barrierAge > .21 && entranceDebris.barrierCleared && !entranceDebris.barrierHit);
  const descent = ground + finaleTiming.metroEnter;
  const beforeRail = steady.at(descent + .075);
  assert.equal(beforeRail.getaway.finale.phase, 'metro');
  assert.ok(beforeRail.getaway.finale.metro.blocking);
  const homeLane = beforeRail.getaway.destination;
  assert.ok(steady.tap(descent + .075));
  const approaching = steady.at(descent + .12).getaway;
  assert.ok(approaching.railRebound.contactAge < 0 && approaching.changing);
  assert.ok(homeLane * approaching.lane > .29 && homeLane * approaching.lane < .94);
  const firstBump = steady.at(descent + .17).getaway;
  assert.ok(firstBump.railRebound.contactAge >= 0);
  assert.ok(homeLane * firstBump.lane > 0 && homeLane * firstBump.lane < .48);
  assert.equal(firstBump.hearts, 3);
  assert.equal(firstBump.impact, undefined);
  assert.equal(firstBump.destination, homeLane);
  assert.equal(steady.tap(descent + .18), false);
  assert.equal(steady.at(descent + .31).getaway.lane, homeLane);
  assert.ok(steady.tap(descent + .31));
  assert.equal(steady.at(descent + .40).getaway.railRebound, null);
  assert.equal(steady.at(descent + .48).getaway.lane, -homeLane);

  assert.ok(steady.tap(descent + .57, homeLane));
  const otherBump = steady.at(descent + .67).getaway;
  assert.notEqual(otherBump.railRebound.id, firstBump.railRebound.id);
  assert.equal(otherBump.railRebound.side, -homeLane);
  assert.ok(otherBump.railRebound.contactAge >= 0);
  assert.ok(homeLane * otherBump.lane < 0 && homeLane * otherBump.lane > -.50);
  assert.equal(otherBump.hearts, 3);
  assert.equal(steady.at(descent + .81).getaway.lane, -homeLane);
  const platformAt = descent + finaleTiming.metroRide;
  for (let at = descent + .81; at < platformAt + .20; at += .02) {
    const { cue } = steady.at(at);
    if (cue?.kind === 'pedestrian') assert.ok(steady.tap(at, -cue.lane, cue.id));
  }
  const platformLane = steady.at(platformAt + .26).getaway.destination;
  assert.ok(steady.tap(platformAt + .26));
  const pillar = steady.at(platformAt + .36).getaway;
  assert.equal(pillar.railRebound.surface, 'column');
  assert.ok(platformLane * pillar.lane < .7 && platformLane * pillar.lane > .3);
  assert.equal(pillar.hearts, 3);
  assert.equal(steady.at(platformAt + .49).getaway.lane, platformLane);
  for (let at = platformAt + .50; at < platformAt + finaleTiming.platformRide; at += .02) {
    const { cue } = steady.at(at);
    if (cue?.kind === 'pedestrian') assert.ok(steady.tap(at, -cue.lane, cue.id));
  }
  const stairsAt = platformAt + finaleTiming.platformRide;
  const climbing = steady.at(stairsAt + .075).getaway;
  const exitLane = climbing.destination;
  assert.equal(climbing.finale.phase, 'ascent');
  assert.equal(climbing.lane, exitLane);
  assert.equal(climbing.finale.metro.blocking?.surface, 'rail');
  assert.ok(steady.tap(stairsAt + .075, -exitLane));
  const uphillBump = steady.at(stairsAt + .17).getaway;
  assert.equal(uphillBump.railRebound.surface, 'rail');
  assert.equal(uphillBump.destination, exitLane);
  assert.equal(uphillBump.hearts, 3);

  const firstUphillDodge = steady.at(stairsAt + .40).cue;
  assert.equal(firstUphillDodge?.kind, 'pedestrian');
  assert.ok(steady.tap(stairsAt + .40, undefined, firstUphillDodge.id));
  const crossedGap = steady.at(stairsAt + .59).getaway;
  assert.equal(crossedGap.railRebound, null);
  assert.equal(crossedGap.lane, -exitLane);
  assert.equal(crossedGap.hearts, 3);

  const missedUphillDodge = steady.at(stairsAt + 1.06);
  assert.equal(missedUphillDodge.hearts, 2);
  assert.equal(missedUphillDodge.getaway.impact?.id, 'getaway-metro-person-10');
  let uphillDodges = 1;
  for (let at = stairsAt + .60; at < stairsAt + finaleTiming.exitRide; at += .02) {
    const { cue } = steady.at(at);
    if (cue?.kind !== 'pedestrian') continue;
    assert.ok(steady.tap(at, -cue.lane, cue.id));
    uphillDodges++;
  }
  assert.equal(uphillDodges, 4);
  const streetAt = stairsAt + finaleTiming.exitRide;
  const street = steady.at(streetAt + .05).getaway;
  assert.equal(street.finale.phase, 'surface');
  assert.ok(steady.tap(streetAt + .08, -street.destination));
  assert.equal(steady.at(streetAt + .31).getaway.destination, -street.destination);
  let escapedBlasts = 0;
  let escapedSlabs = 0;
  for (let time = streetAt + .40; time < streetAt + finaleTiming.exitRunout; time += .04) {
    const state = steady.at(time);
    assert.equal(state.hearts, 3);
    assert.ok(state.getaway.finale.cars.every(car => car.lane < -2));
    if (state.cue?.kind === 'street-dynamite' || state.cue?.kind === 'street-slab') {
      assert.ok(steady.tap(time, undefined, state.cue.id));
      if (state.cue.kind === 'street-dynamite') escapedBlasts++;
      else escapedSlabs++;
    }
  }
  assert.equal(escapedBlasts, 4);
  assert.equal(escapedSlabs, 4);
  const finish = steady.at(stairsAt + finaleTiming.exitRide + finaleTiming.exitRunout + .01);
  assert.ok(finish.getaway.finale.gate);
  assert.equal(finish.hearts, 3);
  const gateCrash = steady.at(stairsAt + finaleTiming.exitRide + finaleTiming.exitRunout + 3.1);
  assert.equal(gateCrash.hearts, 0);
  assert.equal(gateCrash.getaway.impact.kind, 'street-gate');
  const impactTime = stairsAt + finaleTiming.exitRide + finaleTiming.exitRunout + 3.1 - gateCrash.getaway.bump;
  const falling = steady.at(impactTime + .61);
  assert.equal(falling.hearts, 0);
  assert.equal(falling.defeat.bloodAge, 0);
  assert.ok(falling.defeat.cameraZ < falling.distance && !falling.defeat.finished);
  const dripping = steady.at(impactTime + .93);
  assert.ok(dripping.defeat.bloodAge > .2 && !dripping.defeat.finished);
  assert.equal(steady.at(impactTime + 1.90).defeat.finished, true);
});

test('a two-up crash resets the lane and protects the riders for 1.5 seconds after respawn', () => {
  const drive = (age, changes = []) => bikeDrive(age, 0, 3, changes, 1, { patrols: [] });
  const hit = drive(1.20);
  assert.equal(hit.impact.id, 'getaway-rut-1');
  assert.equal(hit.hearts, 2);
  assert.equal(hit.lane, 1);
  assert.equal(hit.crashing, true);
  assert.equal(drive(2.15).hidden, true);
  const respawn = drive(2.23);
  assert.equal(respawn.lane, -1);
  assert.equal(respawn.destination, -1);
  assert.equal(respawn.invulnerable, true);
  const change = { time: 2.30, from: -1, to: 1 };
  assert.equal(drive(2.53, [change]).lane, 1);
  assert.equal(drive(2.53, [change]).hearts, 2);
  assert.equal(drive(2.53, [change]).impact.id, hit.impact.id);
  assert.equal(drive(3.71).hearts, 2);
  assert.equal(drive(3.73).invulnerable, false);
  const exposed = drive(3.85, [change]);
  assert.equal(exposed.hearts, 1);
  assert.equal(exposed.impact.id, 'getaway-rut-5');
});

test('either unanswered call after a missed counter ends the getaway', () => {
  const turns = [];
  const answered = new Set();
  const read = (time, callTimes = []) => bikeDrive(time, 4100, 3, turns, 1, { patrols: [] }, { duckAt: 9.65, callTimes });
  for (let time = 0; time < 16; time += .02) {
    const { cue, lane } = read(time);
    if (!cue || answered.has(cue.id) || !['pothole', 'rear-ram'].includes(cue.kind)) continue;
    answered.add(cue.id);
    turns.push({ time, from: lane, to: -cue.lane });
  }
  for (const [calls, time, cueId] of [[[], 21, 'getaway-call-car-1'], [[21.02], 22.45, 'getaway-call-car-2']]) {
    assert.equal(read(time, calls).cue.id, cueId);
    const missed = read(time + 7, calls);
    assert.ok(missed.caught?.age > 0);
    assert.equal(missed.cue, null);
    assert.equal(missed.kmh, 0);
    assert.equal(read(time + 8, calls).distance, missed.distance);
  }
});


test('a missed counter leaves the officer on the right until the second called car hits', () => {
  const turns = [];
  const calls = [];
  const answered = new Set();
  const read = time => bikeDrive(time, 4100, 3, turns, 1, { patrols: [] }, { duckAt: 9.65, callTimes: calls });
  for (let time = 0; time < 16; time += .02) {
    const state = read(time);
    if (state.cue && !answered.has(state.cue.id) && ['pothole', 'rear-ram'].includes(state.cue.kind)) {
      answered.add(state.cue.id);
      turns.push({ time, from: state.lane, to: -state.cue.lane });
    }
  }
  const chase = read(21);
  assert.equal(chase.hearts, 2);
  assert.equal(chase.finale, undefined);
  assert.ok(chase.officer.lane > 1);
  assert.equal(chase.cue.id, 'getaway-call-car-1');
  calls.push(21.02);
  const first = read(22.02);
  assert.ok(first.officer.lane > chase.officer.lane);
  assert.equal(first.officer.carHitAge, -Infinity);
  assert.equal(read(22.45).cue.id, 'getaway-call-car-2');
  calls.push(22.48);
  assert.ok(read(23.55).officer.carHitAge >= 0);
  assert.equal(read(24.52).officer, null);
  assert.ok(read(25.1).finale);
  assert.equal(read(25.1).hearts, 2);
});


test('winter breath drifts away in 3.6-second pulses and stops in the club and the south', () => {
  const ride = reachBarrier();
  assert.equal(ride.at(3.30).breath, null);
  const first = ride.at(3.56).breath;
  const tail = ride.at(3.94).breath;
  assert.ok(first.age > 0 && tail.age > first.age && tail.z > first.z);
  assert.equal(ride.at(4.23).breath, null);
  const second = ride.at(7.16).breath;
  assert.ok(Math.abs(second.age - first.age) < .001);
  assert.equal(ride.at(17.95).breath, null);
  assert.ok(ride.at(21.57).breath);
  assert.ok(ride.tap(barrier.beat));
  assert.equal(ride.at(28.76).district, 'south');
  assert.equal(ride.at(28.76).breath, null);
});

test('hitting the last exit hole costs one heart and returns Filya in the same lane', () => {
  const ride = reachBezdna();
  clearBezdna(ride);
  for (const hole of venue.exitHoles.slice(0, -1)) ride.tap(hole.beat);
  const hole = venue.exitHoles.at(-1);
  const hit = ride.at(hole.contact + .01);
  assert.equal(hit.crash.id, hole.id);
  assert.equal(hit.crash.lane, -1);
  assert.equal(hit.hearts, 2);
  const landed = ride.at(hole.contact + hole.recover + .12);
  assert.equal(landed.crash.phase, 'respawn');
  assert.equal(landed.lane, -1);
  assert.equal(landed.hearts, 2);
});

test('one jump hits the singer before the drum kit, then opens the exit to the playable road', () => {
  const ride = reachBezdna();
  clearBezdna(ride);
  assert.ok(ride.at(venue.at + .6).kmh >= 80);

  const launch = ride.at(venue.launch);
  assert.equal(launch.venue.inside, true);
  assert.equal(launch.lane, 0);
  assert.equal(launch.canChangeLane, false);
  assert.equal(launch.venue.finale.singerHit, false);

  const singer = ride.at(venue.vocal + .025);
  assert.equal(singer.venue.finale.singerHit, true);
  assert.equal(singer.venue.finale.broken, false);
  assert.equal(singer.venue.finale.portal, 0);
  assert.ok(singer.venue.finale.lift > 16);
  assert.ok(singer.venue.stageZ > singer.venue.singerZ + 30);
  assert.ok(ride.at(venue.impact - .01).venue.finale.lift > 16);

  const hit = ride.at(venue.impact + .1);
  assert.equal(hit.venue.finale.singerHit, true);
  assert.equal(hit.venue.finale.broken, true);
  assert.ok(hit.venue.finale.portal > 0);
  assert.equal(hit.hearts, 3);

  assert.ok(ride.tap(venue.exitHoles[0].beat));
  const road = ride.at(venue.exitHoles[0].contact + .03);
  assert.equal(road.venue.inside, false);
  assert.equal(road.venue.visible, false);
  assert.ok(road.kmh > 100);
  assert.ok(road.distance > hit.distance);
  assert.equal(road.canChangeLane, true);
});

test('choosing either lane jumps the rider clear while the bike hits only the chosen opponent', () => {
  for (const lane of [-1, 1]) {
    const ride = reachBezdna();
    for (const prop of venue.obstacles) assert.ok(ride.tap(prop.beat));
    const pair = venue.clubPair;
    const approach = ride.at(pair.beat);
    assert.equal(approach.lane, -1);
    assert.equal(approach.cue?.id, pair.id);
    assert.equal(approach.promptLane, 0);
    assert.ok(approach.venue.pair.z > approach.distance + playerDepth);
    assert.ok(ride.tap(pair.beat, lane));
    assert.equal(ride.tap(pair.beat + .05), false);
    if (lane === 1) {
      const crossing = ride.at(pair.beat + .07);
      assert.ok(crossing.lane > -1 && crossing.lane < 1);
    }

    const impact = ride.at(pair.contact);
    assert.equal(impact.venue.pair.hitLane, lane);
    assert.equal(impact.venue.pair.jumpHit, true);
    assert.equal(impact.venue.pair.stunt.flip, false);
    assert.ok(impact.venue.pair.stunt.lift > 24);
    assert.equal(impact.crash, null);
    assert.equal(impact.hearts, 3);

    const landing = ride.at(pair.land + .02);
    assert.equal(landing.venue.pair.stunt, null);
    assert.equal(landing.lane, lane);
    assert.equal(landing.hearts, 3);
    assert.ok(landing.distance > impact.distance);
    const street = ride.at(venue.exit + .25);
    assert.equal(street.lane, lane);
    assert.equal(street.holes.find(hole => hole.id === 'exit-pothole-1')?.lane, lane);
  }
});

test('missing the club jump hits one punk, costs one heart and respawns before the stage', () => {
  const ride = reachBezdna();
  for (const prop of venue.obstacles) assert.ok(ride.tap(prop.beat));
  const pair = venue.clubPair;
  const hit = ride.at(pair.contact + .01);
  assert.equal(hit.crash.id, pair.id);
  assert.equal(hit.crash.kind, 'punk');
  assert.equal(hit.venue.pair.hitLane, -1);
  assert.equal(hit.venue.pair.jumpHit, false);
  assert.equal(hit.hearts, 2);
  assert.equal(ride.at(pair.contact + pair.recover + .04).crash.phase, 'respawn');
  assert.equal(ride.at(venue.exit + .25).hearts, 2);
});

test('the last table fall does not take a second heart at the two standing opponents', () => {
  const ride = reachBezdna();
  for (const prop of venue.obstacles.slice(0, -1)) assert.ok(ride.tap(prop.beat));
  const pair = venue.clubPair;
  const pass = ride.at(pair.contact + .01);
  assert.equal(pass.hearts, 2);
  assert.equal(pass.crash.id, 'table-3');
  assert.equal(pass.venue.pair.hitLane, null);
  assert.equal(ride.at(pair.beat).cue, null);
});

test('a table breaks or a punk leaves a paint mark after a crash, once per obstacle', () => {
  for (const kind of ['table', 'punk']) {
    const ride = reachBezdna();
    const [table, punk] = venue.obstacles;
    if (kind === 'punk') ride.tap(table.beat);
    const hazard = kind === 'table' ? table : punk;
    const hit = ride.at(hazard.contact + .20);
    assert.equal(hit.crash.kind, kind);
    assert.equal(hit.hearts, 2);
    assert.equal(hit.venue.props.find(prop => prop.id === hazard.id).hit, true);
    assert.equal(ride.at(hazard.contact + .95).lane, kind === 'punk' ? -1 : 1);
  }
});
