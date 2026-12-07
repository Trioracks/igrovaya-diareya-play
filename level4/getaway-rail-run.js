(() => {
  const rampDepth = 42;
  const rampRise = 12;
  const trainHalfWidth = 17;
  const trackHalf = trainHalfWidth + .75;
  const trainRoof = 23.6;
  const carLength = 59;
  const carGap = 3;
  const launchDuration = .62;
  const transferDuration = .16;
  const brakeDuration = .82;
  const dismountDuration = .42;
  const returnSpeed = 173;
  const stairLength = 429.2;
  const step = 6;
  const exitX = 64;
  const legs = [
    { delay: .29, window: .24, side: 1, speed: 128, cars: 2, lead: 14, bikeSpeed: 112 },
    { delay: .84, window: .23, side: -1, speed: 141, cars: 3, lead: -8, bikeSpeed: 3 },
    { delay: .12, window: .20, side: 1, speed: 122, cars: 2, lead: -3, bikeSpeed: 122 },
  ];
  const unit = n => Math.max(0, Math.min(1, n));
  const ease = n => n * n * (3 - 2 * n);
  const mix = (a, b, p) => a + (b - a) * p;

  function rampHeight(z, end) {
    return Math.floor(unit((z - end + rampDepth) / rampDepth) * 7) * rampRise / 7;
  }

  function returnHeight(z, start) {
    return 1.32 * Math.floor(Math.max(0, Math.min(stairLength, z - start)) / step);
  }

  const trainOffset = (car, z) => car.curve === undefined ? 0 : 41 * ease(unit((z - car.curve) / 104));

  function markerAt(car, time) {
    const braking = Math.max(0, time - (car.brakeAt ?? Infinity));
    const decel = Math.min(brakeDuration, braking);
    return car.marker + car.speed * (time - car.at - braking + decel * (1 - decel / (2 * brakeDuration)));
  }

  const speedAt = (car, time) => car.speed * (1 - unit((time - (car.brakeAt ?? Infinity)) / brakeDuration));

  function roofPose(boarding, time) {
    const { car, at, z: startZ, bikeSpeed } = boarding;
    const z = car.brakeAt === undefined ? startZ + (time - at) * bikeSpeed
      : startZ + markerAt(car, time) - markerAt(car, at);
    return {
      x: car.side * trackHalf + trainOffset(car, z), y: trainRoof, z, pitch: 0, support: car.id,
      speed: Math.abs(speedAt(car, time)),
      stage: time >= car.brakeAt ? 'braking' : 'roof',
    };
  }

  function stationExit(car) {
    const stop = markerAt(car, car.brakeAt + brakeDuration);
    const stairsZ = stop + 39;
    return { stationZ: stop - 83, stairsZ, topZ: stairsZ + stairLength, x: exitX };
  }

  function rideOut(boarding, exit, age) {
    const dismountAt = boarding.car.brakeAt + brakeDuration - .15;
    if (age < dismountAt) return roofPose(boarding, age);
    const lip = roofPose(boarding, dismountAt);
    const dock = lip.z + 24;
    const dockAt = dismountAt + dismountDuration;
    const ascentAt = dockAt + (exit.stairsZ - dock) / returnSpeed;
    const streetAt = ascentAt + stairLength / returnSpeed;
    if (age < dockAt) {
      const p = unit((age - dismountAt) / dismountDuration);
      return {
        x: mix(lip.x, exit.x, ease(p)), z: mix(lip.z, dock, p),
        y: trainRoof * (1 - p * p) + 3.2 * Math.sin(Math.PI * p), pitch: -.21 * p,
        support: null, stage: 'dismount', speed: mix(lip.speed, returnSpeed, p), airborne: true,
      };
    }
    const finish = unit((age - streetAt) / .64);
    const z = dock + (Math.min(age, streetAt + .64) - dockAt) * returnSpeed;
    const stage = age >= streetAt ? 'surface' : age >= ascentAt ? 'ascent' : 'station';
    return {
      x: exit.x * (1 - ease(finish)), z, y: returnHeight(z, exit.stairsZ),
      pitch: stage === 'ascent' ? -.14 : 0, support: null, stage, speed: returnSpeed,
      dim: ease(unit((finish - .50) / .50)), finished: finish === 1,
    };
  }

  function at(age, { z, entryLane = -1, taps = [], respawn = 1.04 }) {
    const first = { id: 'first', side: -1, at: launchDuration, marker: z + 96, speed: -107, cars: 2 };
    const trains = [first];
    const failures = [];
    const result = (pose, cue = null, exit = null) => ({
      dim: 0, finished: false, ...pose, cue, exit, failures,
      trains: trains.map(car => ({ ...car, direction: Math.sign(car.speed), z: markerAt(car, age), velocity: speedAt(car, age) })),
    });
    if (age < launchDuration) {
      const p = unit(age / launchDuration);
      return result({
        x: mix(entryLane * 30, -trackHalf, ease(p)), z: z + 92 * p + 20 * p * p,
        y: mix(rampRise, trainRoof, p) + 24 * Math.sin(Math.PI * p),
        pitch: .21 * Math.cos(Math.PI * p), support: null, stage: 'launch', speed: returnSpeed, airborne: true,
      });
    }

    let boarding = { car: first, at: launchDuration, z: z + 112, bikeSpeed: 20 };
    let exit;
    for (const [index, leg] of legs.entries()) {
      const { car, at: boardedAt, z: boardedZ, bikeSpeed } = boarding;
      const last = index === legs.length - 1;
      const roofLength = car.cars * (carLength + carGap) - carGap;
      const remaining = markerAt(car, boardedAt) + roofLength - boardedZ;
      const delay = last ? Math.max(leg.delay, (remaining - 60) / (bikeSpeed - car.speed)) : leg.delay;
      const opens = boardedAt + delay;
      const closes = opens + leg.window;
      const beat = opens + .10;
      const id = 'getaway-train-' + index;
      const from = car.side;
      const to = leg.side;
      const meet = roofPose(boarding, opens).z;
      if (index === 1) {
        car.curve = roofPose(boarding, closes + transferDuration).z + 11;
        car.end = car.curve + 108;
      }
      const target = { id, side: to, at: opens, marker: meet + leg.lead, speed: leg.speed * to, cars: leg.cars };
      if (last) {
        target.brakeAt = opens + 1.32;
        exit = stationExit(target);
      }
      trains.push(target);
      const press = taps.find(tap => tap.id === id && tap.time >= opens && tap.time <= closes && tap.time <= age)?.time;
      if (press !== undefined) {
        const contact = press + transferDuration;
        if (age < contact) {
          const p = unit((age - press) / transferDuration);
          const pose = roofPose(boarding, age);
          return result({
            ...pose, x: mix(pose.x, trackHalf * to, ease(p)), pitch: .12 * to * Math.sin(Math.PI * p),
            support: p < .5 ? car.id : target.id, stage: 'transfer',
          }, null, exit);
        }
        boarding = { car: target, at: contact, z: roofPose(boarding, contact).z, bikeSpeed: leg.bikeSpeed };
        continue;
      }
      const missAt = closes + .14;
      if (age < missAt) {
        const cue = age >= opens && age <= closes ? { id, kind: 'train-transfer', opens, closes, beat, from, to } : null;
        return result(roofPose(boarding, age), cue, exit);
      }
      failures.push({ id, time: missAt, from });
      const missed = roofPose(boarding, missAt);
      const ready = missAt + respawn;
      if (age < ready) {
        const fall = unit((age - missAt) / .45);
        return result({ ...missed, y: mix(trainRoof, -9, fall * fall), pitch: .46 * fall,
          support: null, stage: 'fall', airborne: true }, null, exit);
      }
      const replacement = { ...target, id: id + '-recovery', at: ready, marker: missed.z + to * 30 };
      if (last) {
        replacement.brakeAt = ready + 1.28;
        exit = stationExit(replacement);
      }
      trains[trains.length - 1] = replacement;
      boarding = { car: replacement, at: ready, z: missed.z, bikeSpeed: leg.bikeSpeed };
    }
    return result(rideOut(boarding, exit, age), null, exit);
  }

  const api = { at, rampDepth, rampRise, rampHeight, returnHeight, stairLength, trackHalf, trainHalfWidth,
    trainRoof, trainOffset, carLength, carGap };
  if (typeof module !== 'undefined') module.exports = api;
  else window.Level4GetawayRailRun = api;
})();
