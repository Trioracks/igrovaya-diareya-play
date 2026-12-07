const test = require('node:test');
const assert = require('node:assert/strict');
const { at, regearPresses, timing, metroFloor, trainSoundAt, rearHeadlightPower } = require('./getaway-finale.js');

test('rear headlights build with proximity and fade after the vehicle moves ahead', () => {
  const approach = [230, 175, 95, 48, 15, 0].map(rearHeadlightPower);
  assert.ok(approach[0] < .01);
  assert.ok(approach.every((power, i) => i === 0 || power > approach[i - 1]));
  assert.equal(approach.at(-1), 1);
  assert.ok(rearHeadlightPower(-12) > rearHeadlightPower(-24));
  assert.equal(rearHeadlightPower(-36), 0);
});

test('train sound follows the whole train and pans toward its track', () => {
  const left = { side: -1, direction: -1, z: 500 };
  const right = { side: 1, direction: 1, z: 700 };
  const approach = trainSoundAt(left, 350);
  const alongside = trainSoundAt(left, 570);
  const after = trainSoundAt(left, 745);
  assert.ok(approach.gain > 0 && alongside.gain > approach.gain && alongside.gain > after.gain);
  assert.ok(approach.pitch > after.pitch);
  assert.ok(alongside.pan < -.75 && trainSoundAt(right, 570).pan > .75);
  assert.equal(trainSoundAt(left, 100).gain, 0);
  assert.equal(trainSoundAt(right, 1100).gain, 0);
});

function run(options = {}) {
  const turns = [{ time: 0, lane: -1 }];
  const position = time => turns.findLast(turn => turn.time <= time)?.lane ?? -1;
  const read = age => at(age, {
    origin: 4100, playerDepth: 11, initialHearts: 3, entryLane: -1,
    position, songStart: 105.5, ...options,
  });
  return { read, turns };
}

test('two oncoming cars come before the rider, then cars and ruts alternate with six throws', () => {
  const { read, turns } = run();
  assert.equal(read(1.40).rival, null);
  assert.ok(read(1.40).cars.some(car => car.ahead > 0));
  assert.ok(read(2.10).rival.ahead > 450);
  assert.ok(read(4.5).rival.ahead < read(2.10).rival.ahead - 110);
  const answered = [];
  for (let t = 0; t < timing.match; t += .02) {
    const state = read(t);
    if (!state.cue) continue;
    answered.push(state.cue);
    turns.push({ time: t, lane: -state.cue.lane });
  }
  const hazards = read(timing.match).hazards;
  assert.equal(hazards.filter(hazard => hazard.kind === 'rival-debris').length, 6);
  assert.equal(hazards.filter(hazard => hazard.kind === 'pothole').length, 4);
  assert.equal(hazards.filter(hazard => hazard.kind === 'oncoming-car').length, 4);
  assert.equal(hazards.filter(hazard => hazard.kind === 'rear-shot').length, 3);
  assert.equal(answered.filter(item => item.kind === 'oncoming-car').length, 4);
  assert.ok(answered.filter(item => item.kind === 'pothole').length >= 3);
  for (const [time, id] of [[3.31, 'getaway-finale-car-4'], [8.16, 'getaway-finale-car-10']]) {
    const state = read(time);
    const oncoming = state.cars.find(car => car.id === id);
    assert.ok(Math.abs(oncoming.ahead - state.rival.ahead) < 3);
    assert.ok(oncoming.lane * state.rival.lane < -.8);
  }
  assert.ok(answered.some(item => item.kind === 'rear-ram'));
  assert.ok(hazards.slice(1).every((item,i) => item.opens > hazards[i].contact + .15));
  assert.equal(read(timing.match).hearts, 3);
  assert.equal(read(timing.match).cue.kind, 'plant-charge');
  const passed = read(11.45);
  assert.equal(passed.place, 2);
  assert.ok(passed.placeSince > timing.fallBack && passed.placeSince < 11.45);
  assert.equal(read(11.65).placeSince, passed.placeSince);
  assert.equal(read(19.0).place, 2);
  const retaken = read(19.45);
  assert.equal(retaken.place, 3);
  assert.ok(retaken.placeSince > timing.ram && retaken.placeSince < 19.45);
});

test('the rider signals his fallback, hits only his own lane, then settles into the mirrors', () => {
  const { read, turns } = run();
  for (let time = 0; time < timing.fallBack - .32; time += .02) {
    const { cue } = read(time);
    if (cue) turns.push({ time, lane: -cue.lane });
  }
  const brake = read(timing.fallBack).hazards.find(hazard => hazard.kind === 'rival-brake');
  turns.push({ time: brake.opens - .01, lane: brake.lane });
  const warning = read(timing.fallBack + .06);
  assert.equal(warning.cue.id, brake.id);
  assert.ok(warning.rival.braking > .8);
  assert.ok(warning.brakeSmoke.length >= 2);
  assert.equal(read(brake.contact - .01).hearts, 3);
  const hit = read(brake.contact + .01);
  assert.equal(hit.impact.id, brake.id);
  assert.equal(hit.hearts, 2);
  assert.equal(read(brake.contact + .90).hearts, 2);
  turns.push({ time: brake.contact - .20, lane: -brake.lane });
  assert.equal(read(brake.contact + .01).hearts, 3);
  const passed = read(timing.fallBack + .72);
  assert.equal(passed.rival, null);
  assert.equal(passed.rear.kind, 'rival-bike');
});

test('the first shot runs down the free lane and the second hits the old lane unless the player changes sides', () => {
  const { read, turns } = run();
  for (let t = 0; t < 12.5; t += .02) {
    const cue = read(t).cue;
    if (cue) turns.push({time:t,lane:-cue.lane});
  }
  const warning = read(12.51);
  assert.equal(warning.gunshot.warning, true);
  assert.equal(warning.gunshot.lane, -warning.lane);
  const shot = read(12.75);
  assert.equal(shot.cue.kind,'rear-shot');
  assert.equal(shot.rear.attackSide,-shot.cue.lane);
  assert.equal(shot.rear.targetSide,shot.lane);
  assert.equal(shot.rear.attackLight.lane, shot.cue.lane);
  assert.equal(shot.rival,null);
  assert.equal(read(13.13).hearts,2);
  turns.push({time:12.81,lane:-shot.cue.lane});
  assert.equal(read(13.13).hearts,3);
  assert.equal(read(13.13).gunshot.lane,shot.cue.lane);
  assert.equal(read(13.13).gunshot.warning,false);
  assert.equal(read(13.13).rear.attackLight, null);
  const next = read(13.83);
  assert.equal(next.gunshot.lane, -warning.gunshot.lane);
});

test('the rival keeps a headlight through the rear ram and into the side-by-side pass', () => {
  const { read, turns } = run();
  for (let t = 0; t < timing.ram; t += .02) {
    const cue = read(t).cue;
    if (cue && t > cue.opens + .06) turns.push({ time: t, lane: -cue.lane });
  }
  const early = read(timing.ramStart + .02);
  const near = read(timing.ram - .02);
  const alongside = read(timing.ram + .15);
  assert.ok(early.rearLamp.distance > near.rearLamp.distance);
  assert.ok(early.rear.attackLight.power < near.rear.attackLight.power);
  assert.ok(rearHeadlightPower(alongside.rearLamp.distance) > .85);
});

test('passing the charge cue leads to an arrest instead of an endless chase', () => {
  const { read, turns } = run();
  for (let time = 0; time < timing.match; time += .02) {
    const { cue } = read(time);
    if (cue) turns.push({ time, lane: -cue.lane });
  }
  const ready = read(timing.match + .2);
  assert.equal(ready.cue.kind, 'plant-charge');
  const missed = read(timing.match + 7);
  assert.equal(missed.phase, 'caught');
  assert.equal(missed.cue, null);
  assert.ok(missed.caught.age > 0);
  assert.equal(missed.kmh, 0);
});


test('the charge breaks the road and three taps beat the police deadline', () => {
  const plantedAt = timing.match + .24;
  const observations = new Map();
  const report = (hazard, cleared, damage, zone) => observations.set(hazard.id, { cleared, damage, zone });
  const first = run({ plantedAt, report });
  for (let t = 0; t < timing.match; t += .02) {
    const { cue } = first.read(t);
    if (cue) first.turns.push({ time:t, lane:-cue.lane });
  }
  const near = first.read(plantedAt + .65);
  assert.ok(near.rival.ahead < 5 && near.rival.charge);
  const { blastAt, restartAt } = near;
  const burst = first.read(blastAt + .05);
  const approach = first.read(timing.match - .10);
  assert.ok(approach.exterior.z > approach.distance);
  assert.equal(approach.gap == null, true);
  const beforePlant = first.read(plantedAt - .005);
  assert.ok(Math.abs(beforePlant.exterior.z - near.exterior.z) < 2);
  assert.deepEqual(first.read(blastAt - .05).exterior, burst.exterior);
  assert.equal(burst.exterior.z, burst.metro.z);
  assert.equal(burst.exterior.bankZ, burst.gap.far + 4);
  assert.equal(burst.place, 3);
  assert.ok(burst.gap.far > burst.gap.near + 90);
  assert.equal(burst.kmh, 0);
  assert.ok(near.city > .95);
  assert.ok(burst.metro.z > burst.gap.far);
  assert.equal(first.read(restartAt + .30).phase, 'restart');
  assert.ok(first.read(restartAt + .30).patrol);
  const caught = first.read(restartAt + 3);
  assert.equal(caught.phase,'caught');
  assert.ok(caught.caught.age > 0);
  assert.equal(caught.hearts,3);
  assert.equal(caught.caught.cause, 'breach-restart');
  assert.deepEqual(observations.get('getaway-charge'), { cleared: true, damage: 0, zone: 'rival-charge' });
  assert.deepEqual(observations.get('breach-restart'), { cleared: false, damage: 0, zone: 'breach-restart' });
  assert.equal(regearPresses, 3);
  assert.ok(restartAt - blastAt < .20);
  const taps = Array.from({ length:regearPresses }, (_,i) => restartAt + .12 + i * .12);
  const restarted = run({ plantedAt, restartTaps: taps, position: t => first.turns.findLast(turn => turn.time <= t)?.lane ?? -1 });
  assert.equal(restarted.read(taps.at(-2) + .01).phase, 'restart');
  assert.equal(restarted.read(taps.at(-1) + .02).phase, 'run-up');
  assert.equal(restarted.read(taps.at(-1) + .02).place, 3);
  const inFlight = restarted.read(taps.at(-1) + timing.runUp + timing.flight * .52);
  assert.equal(inFlight.phase, 'jump');
  assert.equal(inFlight.place, 2);
  assert.equal(inFlight.placeSince, taps.at(-1) + timing.runUp);
  assert.ok(inFlight.air > 30 && inFlight.distance + 11 > inFlight.gap.near && inFlight.distance + 11 < inFlight.gap.far);
  const ground = taps.at(-1) + timing.runUp + timing.flight;
  assert.equal(restarted.read(ground + .85).cue.kind, 'metro-jump');
  const descent = run({
    plantedAt, restartTaps: taps, metroJumpAt: ground + .85, report,
    position: time => first.turns.findLast(turn => turn.time <= time)?.lane ?? -1,
  });
  assert.ok(descent.read(ground + timing.metroBarrier).metro.barrierCleared);
  assert.deepEqual(observations.get('breach-restart'), { cleared: true, damage: 0, zone: 'breach-restart' });
  assert.deepEqual(observations.get('breach-jump'), { cleared: true, damage: 0, zone: 'breach' });
  assert.deepEqual(observations.get('getaway-metro-barrier'), { cleared: true, damage: 0, zone: 'metro-approach' });
  const enters = ground + timing.metroEnter;
  for (const [from, to] of [[enters - .10, enters + .10],
    [enters + timing.metroRide - .10, enters + timing.metroRide + .10]]) {
    const before = descent.read(from);
    const after = descent.read(to);
    assert.equal(before.kmh, inFlight.kmh);
    assert.equal(after.kmh, inFlight.kmh);
    assert.ok(Math.abs((after.distance - before.distance) / (to - from) - inFlight.kmh) < .001);
  }
  assert.equal(descent.read(enters + .06).phase, 'metro');
  const firstPedestrian = descent.read(enters + .16).cue;
  assert.equal(firstPedestrian.id, 'getaway-metro-person-0');
  assert.equal(descent.read(firstPedestrian.opens + .25).cue?.id, firstPedestrian.id);
  assert.ok(descent.read(enters + .06).metro.blocking);
  assert.deepEqual(descent.read(enters + .01).metro.wheelDust, []);
  const firstDrop = descent.read(enters + .085).metro.wheelDust.filter(puff => puff.step === 1);
  assert.deepEqual(firstDrop.map(puff => puff.front), [true, false]);
  assert.equal(firstDrop[0].z, firstDrop[1].z);
  assert.ok(firstDrop[0].age > firstDrop[1].age);
  const approachLane = time => first.turns.findLast(turn => turn.time <= time)?.lane ?? -1;
  const initialLane = approachLane(enters);
  const drifting = run({
    plantedAt, restartTaps: taps, metroJumpAt: ground + .85,
    position: time => time < enters ? approachLane(time)
      : initialLane * (1 - 2 * Math.max(0, Math.min(1, (time - enters - .16) / .20))),
  });
  const trail = drifting.read(enters + .40).metro.wheelDust;
  assert.ok(trail.some(puff => Math.abs(puff.slip) > .3));
  assert.ok(initialLane * trail.at(-1).x < initialLane * trail[0].x);
  assert.deepEqual(drifting.read(enters + .40).metro.wheelDust, trail);
  let dodges = 0;
  for (let t = enters; t < enters + timing.metroRide + timing.platformRide; t += .02) {
    const { cue } = descent.read(t);
    if (cue?.kind !== 'pedestrian') continue;
    assert.ok(!descent.read(t).metro.blocking);
    first.turns.push({ time: t, lane: -cue.lane });
    dodges++;
  }
  assert.equal(dodges, 9);
  const platformAt = enters + timing.metroRide;
  assert.equal(descent.read(platformAt - .02).finished, false);
  const station = descent.read(platformAt + .35);
  assert.equal(station.metro.blocking.surface, 'column');
  assert.equal(station.metro.wheelDust.length, 0);
  assert.ok(station.metro.platform.columns.length >= 5);
  assert.ok(station.metro.platform.trains.some(train => train.side === -1));
  assert.ok(station.metro.platform.trains.some(train => train.side === 1));
  const laterTrains = descent.read(platformAt + .90).metro.platform.trains;
  assert.ok(laterTrains[0].z < station.metro.platform.trains[0].z);
  assert.ok(laterTrains[1].z > station.metro.platform.trains[1].z);
  const missedPlatformDodge = run({
    plantedAt, restartTaps: taps, metroJumpAt: ground + .85,
    position: time => first.turns.findLast(turn => turn.time <= time && turn.time < platformAt)?.lane ?? -1,
  });
  const platformCrash = missedPlatformDodge.read(platformAt + .95);
  assert.equal(platformCrash.hearts, 2);
  assert.equal(platformCrash.impact?.id, 'getaway-metro-person-4');
  const stairsAt = ground + timing.metroExit;
  const before = descent.read(stairsAt - .02);
  const ascent = descent.read(stairsAt + .02);
  assert.equal(before.phase, 'metro');
  assert.equal(ascent.phase, 'ascent');
  assert.equal(ascent.cue, null);
  assert.equal(ascent.finished, false);
  assert.equal(ascent.hearts, 3);
  assert.equal(ascent.metro.exit.stairsZ, before.metro.platform.end);
  assert.ok(Math.abs((ascent.distance - before.distance) / .04 - inFlight.kmh) < .001);
  assert.equal(ascent.lane, before.lane);
  assert.deepEqual(ascent.metro.exit.rails.map(rail => [rail.from, rail.to]),
    descent.read(enters).metro.rails.map(rail => [rail.from, rail.to]));
  const uphill = descent.read(stairsAt + 1.15);
  assert.equal(uphill.phase, 'ascent');
  assert.ok(metroFloor(uphill.distance + 11, uphill.metro) > metroFloor(ascent.distance + 11, ascent.metro));
  for (let t = stairsAt; t < stairsAt + timing.exitRide; t += .02) {
    const { cue } = descent.read(t);
    if (cue?.kind !== 'pedestrian') continue;
    assert.ok(!descent.read(t).metro.blocking);
    first.turns.push({ time: t, lane: -cue.lane });
    dodges++;
  }
  assert.equal(dodges, 13);
  const top = descent.read(stairsAt + timing.exitRide + .01);
  assert.equal(top.phase, 'surface');
  assert.equal(metroFloor(top.metro.exit.topZ, top.metro), 0);
  assert.equal(top.finished, false);
  assert.equal(uphill.makarevich, null);
  const glimpse = descent.read(stairsAt + timing.exitRide - .35);
  assert.ok(glimpse.makarevich.ahead > 80);
  const lookBack = descent.read(stairsAt + timing.exitRide + .55);
  assert.ok(lookBack.makarevich.ahead > 45 && lookBack.makarevich.ahead < 150);
  assert.ok(lookBack.distance + lookBack.makarevich.ahead > glimpse.distance + glimpse.makarevich.ahead);
  const streetAt = stairsAt + timing.exitRide;
  const gasAt = streetAt + .01 - top.makarevich.launchAge;
  const turning = descent.read(gasAt - .72).makarevich;
  const frightened = descent.read(gasAt - .22).makarevich;
  const launch = descent.read(gasAt + .55).makarevich;
  assert.equal(turning.reaction, 'turn');
  assert.equal(glimpse.makarevich.healthReveal, 0);
  assert.ok(turning.healthReveal > 0);
  assert.equal(turning.health, 3);
  assert.equal(frightened.reaction, 'panic');
  assert.ok(frightened.focus > .9);
  assert.equal(launch.reaction, 'accelerate');
  assert.ok(launch.speed > frightened.speed + 100);
  assert.ok(launch.focus < .1);
  const metroPosition = time => first.turns.findLast(turn => turn.time <= time)?.lane ?? -1;
  for (const initial of [-1, 1]) {
    const drawing = run({
      plantedAt, restartTaps: taps, metroJumpAt: ground + .85,
      position: time => {
        if (time < streetAt) return metroPosition(time);
        const t = time - streetAt;
        const forward = Math.max(0, Math.min(1, (t - 1.16) / .16));
        const back = Math.max(0, Math.min(1, (t - 1.48) / .16));
        return initial * (1 - 2 * forward + 2 * back);
      },
    });
    for (const age of [1.12, 1.20, 1.28, 1.40, 1.52, 1.63, 1.68]) {
      const current = drawing.read(streetAt + age);
      const later = drawing.read(streetAt + age + 1);
      assert.ok(Math.abs(current.lane - later.makarevich.lane) < .001, 'the boss copies the lane a second later');
    }
  }
  const follow = run({
    plantedAt, restartTaps: taps, metroJumpAt: ground + .85,
    position: time => time >= streetAt ? 1 : first.turns.findLast(turn => turn.time <= time)?.lane ?? -1,
  });
  const cleanLane = run({
    plantedAt, restartTaps: taps, metroJumpAt: ground + .85,
    position: time => time >= streetAt ? -1 : first.turns.findLast(turn => turn.time <= time)?.lane ?? -1,
  });
  assert.ok(cleanLane.read(streetAt + .75).kmh > follow.read(streetAt + .75).kmh + 22);
  assert.ok(cleanLane.read(streetAt + .75).makarevich.ahead < follow.read(streetAt + .75).makarevich.ahead);
  for (const route of [follow, cleanLane]) {
    assert.ok(route.read(gasAt + .55).kmh > route.read(gasAt - .06).kmh + 30);
  }
  const windsUp = descent.read(gasAt + .93);
  assert.equal(windsUp.makarevich.throwing.pose, 'windup');
  const firstCharge = windsUp.streetCharges[0];
  const flying = descent.read(firstCharge.release + .17).streetCharges[0];
  assert.ok(flying.height > 8 && flying.flight < 1);
  const letGo = descent.read(firstCharge.release + .001);
  const midToss = descent.read(firstCharge.release + .17);
  const trailing = (state, charge) => state.distance + 11 + state.makarevich.ahead - charge.depth;
  assert.ok(trailing(letGo, letGo.streetCharges[0]) > 0);
  assert.ok(trailing(midToss, flying) > trailing(letGo, letGo.streetCharges[0]), 'the first charge falls behind the thrower');
  const lit = descent.read(firstCharge.contact - .36).streetCharges[0];
  const betweenFlashes = descent.read(firstCharge.contact - .30).streetCharges[0];
  const relit = descent.read(firstCharge.contact - .25).streetCharges[0];
  assert.equal(lit.flight, 1);
  assert.equal(lit.z, flying.z);
  assert.equal(lit.fuseOn, true);
  assert.equal(betweenFlashes.fuseOn, false);
  assert.equal(relit.fuseOn, true);
  const caughtByBlast = descent.read(firstCharge.contact + .01);
  assert.equal(caughtByBlast.hearts, 2);
  assert.equal(caughtByBlast.impact.id, firstCharge.id);
  const warning = descent.read(firstCharge.contact - .25).cue;
  assert.equal(warning.id, firstCharge.id);
  first.turns.push({ time: firstCharge.contact - .25, lane: -warning.lane });
  assert.equal(descent.read(firstCharge.contact + .01).hearts, 3);
  assert.ok(descent.read(firstCharge.contact + .01).streetCharges[0].blastAge > 0);
  assert.ok(descent.read(firstCharge.release + .31).streetCharges[0].z === flying.z);
  const midFlight = descent.read(firstCharge.contact + .23).streetCharges[0].slab;
  const landed = descent.read(firstCharge.contact + .61).streetCharges[0].slab;
  assert.equal(midFlight.lane, -firstCharge.lane);
  assert.ok(midFlight.height > 15 && !midFlight.landed);
  assert.ok(landed.landed && landed.height === 0 && landed.z > firstCharge.z);
  assert.equal(landed.x, landed.lane * 30);
  assert.equal(descent.read(firstCharge.contact + .72).streetCharges[0].slab.z, landed.z);
  const missedSlab = descent.read(firstCharge.contact + 1.46);
  assert.equal(missedSlab.hearts, 2);
  assert.equal(missedSlab.impact.id, landed.id);
  const slabWarning = descent.read(firstCharge.contact + .34).cue;
  assert.equal(slabWarning.id, landed.id);
  first.turns.push({ time: firstCharge.contact + .24, lane: -slabWarning.lane });
  assert.equal(descent.read(firstCharge.contact + 1.46).hearts, 3);

  const trafficLanes = new Set();
  let escapedBlasts = 1;
  let escapedSlabs = 1;
  for (let t = firstCharge.contact + .55; t < streetAt + timing.exitRunout; t += .06) {
    const state = descent.read(t);
    if (state.cue?.kind === 'street-dynamite' || state.cue?.kind === 'street-slab') {
      first.turns.push({ time: t, lane: -state.cue.lane });
      if (state.cue.kind === 'street-dynamite') escapedBlasts++;
      else escapedSlabs++;
    }
    for (const car of state.cars) trafficLanes.add(car.lane);
    assert.equal(state.hearts, 3);
  }
  assert.equal(escapedBlasts, 4);
  assert.equal(escapedSlabs, 4);
  for (const [route, lane] of [[cleanLane, -1], [follow, 1]]) {
    const charge = route.read(firstCharge.contact + .10).streetCharges[0];
    assert.equal(charge.lane, lane);
    assert.equal(charge.slab.lane, -lane);
  }
  const seenHits = new Set();
  for (const route of [descent, cleanLane, follow]) {
    const ids = new Set();
    let health = 3;
    for (let t = streetAt + 1; t < streetAt + timing.exitRunout; t += .05) {
      const boss = route.read(t).makarevich;
      if (!boss) break;
      if (boss.impact && !ids.has(boss.impact.id)) {
        seenHits.add(boss.impact.kind);
        if (boss.impact.kind === 'street-slab') {
          const collision = route.read(boss.impact.contact);
          const slab = collision.streetCharges.find(charge => charge.slab?.id === boss.impact.id).slab;
          const dx = collision.makarevich.lane * 30 - slab.x;
          const dz = collision.distance + 11 + collision.makarevich.ahead - slab.depth;
          assert.ok(Math.hypot(dx, dz) <= 18 && slab.height <= 30, 'the bike still overlaps the slab at impact');
        }
        ids.add(boss.impact.id);
        assert.equal(boss.health, --health, 'each collision takes one segment once');
      }
      assert.equal(boss.health, health);
    }
    if (route !== descent) assert.ok(health > 0, 'holding a lane lets the boss avoid at least one attack');
  }
  const fourthThrow = descent.read(firstCharge.release + 21 * .36596 + .24);
  assert.equal(fourthThrow.gate, null);
  assert.ok(fourthThrow.airfield.edge > fourthThrow.distance + 400);
  assert.equal(fourthThrow.airfield.passes.length, 0);
  const firstGate = descent.read(streetAt + timing.exitRunout + 1.32);
  assert.equal(firstGate.airfield.edge, fourthThrow.airfield.edge);
  assert.equal(firstGate.airfield.runway, fourthThrow.airfield.runway);
  assert.equal(firstGate.makarevich.health, 3);
  assert.equal(firstGate.gate.rampLane, null);
  assert.equal(firstGate.airfield.passes.length, 0);
  const openGate = descent.read(firstGate.gate.reveal + 1.18).gate;
  assert.ok(openGate.open > .8);
  assert.equal(openGate.departure, null);
  const leavingRunway = descent.read(firstGate.gate.reveal + 1.65).gate.departure;
  const climbing = descent.read(firstGate.gate.reveal + 2.22).gate.departure;
  assert.ok(leavingRunway && climbing);
  assert.ok(climbing.lift > leavingRunway.lift && climbing.z > leavingRunway.z);
  const firstCrash = descent.read(streetAt + timing.exitRunout + 3.2);
  assert.equal(firstCrash.hearts, 0);
  assert.equal(firstCrash.impact.kind, 'street-gate');
  assert.ok(firstCrash.gate.crash);
  assert.equal(seenHits.size, 0);
  for (const lane of [-1, 1]) {
    const switches = [];
    const bait = run({
      plantedAt, restartTaps: taps, metroJumpAt: ground + .85,
      position: time => time < streetAt ? metroPosition(time) : switches.findLast(turn => turn.time <= time)?.lane ?? lane,
    });
    let cursor = firstCharge.release;
    for (let index = 0; index < 3; index++) {
      let charge;
      while (!charge && cursor < streetAt + timing.exitRunout) {
        charge = bait.read(cursor).streetCharges.find(item => item.index === index);
        cursor += .04;
      }
      assert.ok(charge?.lockAt > charge.contact);
      switches.push({ time: charge.opens + .025, lane: -charge.lane });
      const flashing = bait.read(charge.lockAt - .04).makarevich.signal;
      assert.equal(flashing.lane, -charge.lane);
      assert.equal(flashing.locked, false);
      const committed = bait.read(charge.lockAt + .015).makarevich.signal;
      assert.equal(committed.locked, true);
      switches.push({ time: charge.lockAt + .07, lane: charge.lane });
      const after = bait.read(charge.lockAt + .68);
      assert.equal(after.hearts, 3);
      assert.equal(after.makarevich.health, 2 - index);
      assert.equal(after.makarevich.impact.id, charge.id + '-slab');
      cursor = charge.lockAt + .75;
    }
    const lastHit = bait.read(cursor).makarevich.impact.contact;
    const empty = bait.read(lastHit + .16);
    assert.equal(empty.makarevich.health, 0);
    assert.ok(empty.makarevich.ahead > 20);
    const turningBack = bait.read(lastHit + .61).makarevich;
    assert.equal(turningBack.health, 3);
    assert.equal(turningBack.stage, 2);
    assert.equal(turningBack.reaction, 'turn');
    const onThePhone = bait.read(lastHit + 1.34);
    assert.ok(!onThePhone.finished && onThePhone.makarevich.focus > .9);
    assert.equal(onThePhone.makarevich.health, 3);
    assert.ok(onThePhone.makarevich.call?.speaking);
    const lineStart = lastHit + 1.04;
    const speech = offset => bait.read(lineStart + offset).makarevich.call;
    assert.equal(speech(.06).mouth, 3);
    assert.equal(speech(.06).pulse.index, 0);
    assert.equal(speech(.22).mouth, 4);
    assert.equal(speech(.22).pulse.index, 1);
    assert.equal(speech(.39).mouth, 1);
    assert.equal(speech(.39).pulse, null);
    assert.equal(speech(.71).mouth, 2);
    assert.equal(speech(.71).pulse.index, 3);
    assert.ok(onThePhone.makarevich.ahead > 20 && Math.abs(onThePhone.makarevich.lane) <= 1.04);
    const afterCall = bait.read(lastHit + 3.35);
    assert.equal(afterCall.makarevich.health, 3);
    assert.equal(afterCall.makarevich.call, null);
    assert.ok(!afterCall.finished && afterCall.makarevich.focus < .01);
    const attack = bait.read(lastHit + 3.50);
    assert.ok(!attack.finished && attack.airfield.fighter);
    const strafe = attack.airfield.strafe;
    const warning = bait.read(strafe.contact - .30);
    assert.equal(warning.cue.id, strafe.id);
    assert.equal(warning.makarevich.lane, -strafe.lane);
    for (const before of [.67, .42, .16, .085]) assert.equal(bait.read(strafe.contact - before).hearts, 3);
    assert.equal(bait.read(strafe.contact - .074).impact.contact, strafe.contact - .08);
    assert.equal(bait.read(strafe.contact + .025).hearts, 2);
    const steerAt = (time, lane) => {
      switches.push({ time, lane });
      switches.sort((a, b) => a.time - b.time);
    };
    steerAt(strafe.contact - .27, -strafe.lane);
    steerAt(strafe.contact - .045, strafe.lane);
    assert.equal(bait.read(strafe.contact - .078).hearts, 3);
    const lastRound = bait.read(strafe.contact + .025);
    assert.equal(lastRound.hearts, 2);
    assert.equal(lastRound.impact.contact, strafe.contact);
    switches.pop();
    const secondPass = bait.read(strafe.contact + 4).airfield.passes.find(pass => pass.strafe.index === 1);
    assert.equal(secondPass.strafe.lane, -strafe.lane);
    assert.ok(bait.read(strafe.contact + 8.5).airfield.passes.every(pass => pass.strafe.index < 2));
    assert.equal(bait.read(strafe.contact + .025).hearts, 3);

    let next = strafe.contact + .45;
    let previousContact = strafe.contact;
    for (let index = 4; index <= 7; index++) {
      let bomb;
      while (!bomb && next < strafe.contact + 13.00) {
        bomb = bait.read(next).streetCharges.find(item => item.index === index);
        next += .035;
      }
      assert.ok(bomb, 'the second phase throws again after an unproductive attack');
      assert.ok(bomb.contact - previousContact <= 2.563);
      previousContact = bomb.contact;
      if (index === 6) steerAt(secondPass.strafe.contact - .25, -secondPass.strafe.lane);
      steerAt(bomb.opens + .025, -bomb.lane);
      const back = index === 4 ? bomb.contact + .19 : bomb.lockAt + .07;
      steerAt(back, bomb.lane);
      const hit = bait.read(bomb.lockAt + .67);
      assert.equal(hit.hearts, 3);
      assert.equal(hit.makarevich.health, index === 4 ? 3 : 7 - index);
      next = bomb.lockAt + .75;
    }
    const approachGate = bait.read(next + .80);
    const gate = approachGate.gate;
    assert.ok(gate && approachGate.makarevich.defeated);
    assert.equal(gate.rampLane, -approachGate.lane);
    assert.equal(approachGate.cue.kind, 'street-ramp');
    const missedRamp = bait.read(gate.reveal + 3.0).gate;
    assert.ok(missedRamp.crash);
    assert.ok(bait.read(missedRamp.takeoff + .30).gate.departure, 'missing the ramp launches the escape plane');
    steerAt(next + .87, gate.rampLane);
    const through = Array.from({ length: 34 }, (_, index) => bait.read(next + 1.1 + index * .11));
    assert.ok(through.some(state => state.air > 52));
    assert.ok(through.some(state => state.gate?.endingAge > .1 && !state.finished));
    assert.ok(through.some(state => state.gate?.vaulted && state.gate.flight >= .12));
    assert.ok(through.at(-1).finished);
    assert.equal(through.at(-1).hearts, 3);
    assert.ok(through.every(state => state.gate?.departure === null));
    assert.ok(through.every(state => state.streetCharges.every(charge => charge.index <= 7)));

    if (lane === -1) {
      const survival = switches.filter(turn => turn.time < strafe.contact - .22);
      const timeout = run({
        plantedAt, restartTaps: taps, metroJumpAt: ground + .85,
        position: time => time < streetAt ? metroPosition(time) : survival.findLast(turn => turn.time <= time)?.lane ?? lane,
      });
      const bombs = new Set();
      let losingGate;
      for (let t = strafe.contact - .20; t < strafe.contact + 15; t += .04) {
        const state = timeout.read(t);
        for (const charge of state.streetCharges) bombs.add(charge.index);
        if (state.gate) { losingGate = state.gate; break; }
        if (['street-dynamite', 'street-slab', 'street-strafe'].includes(state.cue?.kind)) {
          survival.push({ time: t, lane: -state.cue.lane });
        }
      }
      assert.deepEqual([...bombs], [4, 5, 6, 7]);
      assert.ok(losingGate && losingGate.rampLane === null);
      assert.ok(timeout.read(losingGate.reveal + 2.22).gate.departure);
      const loss = timeout.read(losingGate.reveal + 3.5);
      assert.equal(loss.hearts, 0);
      assert.equal(loss.impact.kind, 'street-gate');
    }
  }
  assert.deepEqual([...trafficLanes], [-2.94]);
  const carWorldZ = age => {
    const state = cleanLane.read(streetAt + age);
    return state.distance + state.cars.find(car => car.variant === 1).ahead;
  };
  assert.ok(carWorldZ(.77) < carWorldZ(.60));
  const laterStreet = descent.read(stairsAt + timing.exitRide + .28);
  assert.ok(top.cars.length >= 2);
  assert.ok(top.cars.every(car => car.lane < -1));
  assert.ok(laterStreet.distance + laterStreet.cars[0].ahead < top.distance + top.cars[0].ahead);
  const afterFirstCar = descent.read(stairsAt + timing.exitRide + .86);
  assert.equal(afterFirstCar.cars[0].variant, 1);
  assert.equal(afterFirstCar.hearts, top.hearts);
  const city = descent.read(stairsAt + timing.exitRide + 1.6);
  assert.equal(city.phase, 'surface');
  assert.equal(city.finished, false);
  assert.equal(city.metro.dim, 0);
  assert.ok(city.distance > top.distance + 220);
  assert.ok(descent.read(streetAt + timing.exitRunout + .15).gate);
  assert.equal(descent.read(streetAt + timing.exitRunout + .15).finished, false);

  const fourthCrossing = enters + 383.32 / inFlight.kmh;
  const lateTurns = first.turns.filter(turn => turn.time < fourthCrossing - .39);
  const lateCollision = run({
    plantedAt, restartTaps: taps, metroJumpAt: ground + .85,
    position: (time, since = -Infinity) => lateTurns.findLast(turn =>
      turn.time >= since && turn.time <= time)?.lane ?? -1,
  });
  const recovery = lateCollision.read(fourthCrossing + 1.12);
  assert.equal(recovery.impact?.id, 'getaway-metro-person-3');
  assert.equal(recovery.hearts, 2);
  assert.equal(recovery.invulnerable, true);
  assert.equal(recovery.finished, false);
  assert.equal(recovery.metro.dim, 0);
  const midCrash = lateCollision.read(recovery.impact.contact + .20);
  assert.ok(midCrash.metro.wheelDust.every(puff => puff.age > .20));
  assert.equal(lateCollision.read(fourthCrossing + 1.50).finished, false);
  for (let t = platformAt; t < platformAt + timing.platformRide; t += .02) {
    const { cue } = lateCollision.read(t);
    if (cue?.kind === 'pedestrian') lateTurns.push({ time: t, lane: -cue.lane });
  }
  assert.equal(lateCollision.read(platformAt + timing.platformRide + .02).phase, 'ascent');
});
