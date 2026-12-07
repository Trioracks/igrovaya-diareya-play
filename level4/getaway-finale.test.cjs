const test = require('node:test');
const assert = require('node:assert/strict');
const { at, regearPresses, timing, trainSoundAt, rearHeadlightPower } = require('./getaway-finale.js');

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

test('the charge breaks the road and three taps beat the police deadline', () => {
  const plantedAt = timing.match + .24;
  const first = run({ plantedAt });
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
    plantedAt, restartTaps: taps, metroJumpAt: ground + .85,
    position: time => first.turns.findLast(turn => turn.time <= time)?.lane ?? -1,
  });
  assert.ok(descent.read(ground + timing.metroBarrier).metro.barrierCleared);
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
  const landed = descent.read(ground + timing.landing + .02);
  assert.equal(landed.phase, 'shaft');
  assert.equal(landed.finished, false);
  assert.equal(landed.hearts, 3);
  assert.ok(landed.distance + 11 > landed.gap.far);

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
  assert.equal(lateCollision.read(platformAt + timing.platformRide + .02).phase, 'shaft');
});
