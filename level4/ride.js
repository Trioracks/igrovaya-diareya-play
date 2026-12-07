
(() => {
  const getawayFinale = typeof window !== 'undefined' ? window.Level4GetawayFinale : require('./getaway-finale.js');
  const contact = 3.07;
  const buildUp = .66;
  const playerDepth = 11;
  const clamp = value => Math.max(0, Math.min(1, value));
  const ease = value => value * value * (3 - 2 * value);
  const speed = time => Math.round(120 * (1 - Math.exp(-time / buildUp)));
  const travel = time => 171 * (time - buildUp * (1 - Math.exp(-time / buildUp)));
  const car = { id: 'car', kind: 'car', lane: 1, contact, opens: 2.62, closes: 2.93, recover: 1.3 };
  const potholes = [3.98, 4.71, 5.45].map((beat, index) => ({
    id: 'pothole-' + (index + 1), kind: 'pothole', variant: index, lane: index === 1 ? 1 : -1,
    beat, contact: beat + .17, opens: beat - .20, closes: beat + .06, recover: 1.04,
  }));
  const chain = { id: 'chain', kind: 'chain', align: 8.21, beat: 8.57, contact: 8.74, opens: 8.38, closes: 8.64, recover: 1.04 };
  const kick = { id: 'kick', kind: 'kick', beat: 10.77, contact: 10.88, opens: 10.57, closes: 10.83 };
  function carPair(prefix, beats) {
    return beats.map((beat, index) => ({
      id: prefix + '-' + (index + 1), kind: 'car', beat, contact: beat + .16,
      opens: beat - .15, closes: beat + .06, recover: car.recover,
    }));
  }

  const traffic = carPair('traffic', [12.23, 12.60]);
  const venueExit = 20.62;
  const venue = {
    reveal: 13.10, at: 14.44, lineup: 19.48, launch: 19.64, vocal: 19.73, impact: 20.00, exit: venueExit, end: 86.20, scale: .70,
    obstacles: [
      ['table', 'table', 16.27], ['punk', 'punk', 16.64], ['table-2', 'table', 17.01],
      ['punk-2', 'punk', 17.38], ['table-3', 'table', 17.75],
    ].map(([id, kind, beat]) => ({
      id, kind, beat, contact: beat + .16, opens: beat - .19, closes: beat + .06, recover: 1.04,
    })),
    clubPair: {
      id: 'club-jump', kind: 'club-jump', reveal: 17.14, beat: 18.47, contact: 18.64,
      opens: 18.29, closes: 18.54, land: 19.13, recover: .94,
    },
    exitHoles: [21.76, 22.50, 23.59].map((beat, variant) => ({
      id: 'exit-pothole-' + (variant + 1), kind: 'pothole', variant, beat, contact: beat + .17,
      opens: beat - .20, closes: beat + .06, recover: 1.04,
    })),
  };
  function jumpBarrier(id, beat, reveal) {
    return {
      id, kind: 'barrier', reveal, beat, contact: beat + .23,
      opens: beat - .30, closes: beat + .19, land: beat + .67, recover: 1.04,
    };
  }

  const barrier = jumpBarrier('barrier', 25.05, 23.54);
  const southForkBeats = [30.91, 32.38];
  const southForkReveal = 30.31;
  const south = {
    pastGate: 5,
    carsReveal: 25.33,
    cars: carPair('south-car', [26.53, 27.25]),
    chain: {
      id: 'south-chain', kind: 'chain', align: 28.37, beat: 28.73, contact: 28.90,
      opens: 28.54, closes: 28.80, recover: 1.04,
    },
    kick: { id: 'south-kick', kind: 'kick', beat: 30.19, contact: 30.30, opens: 29.99, closes: 30.25 },
    traffic: carPair('south-traffic', southForkBeats),
    trafficReveal: southForkReveal,
    gates: [31.30, 32.76].map((beat, index) => jumpBarrier('south-barrier-' + (index + 1), beat, 29.40)),
    spawn: 26.32, catchUpAt: 27.19, sidestepAt: 27.02, side: .4,
    spills: [
      { id: 'spill-right', sides: [1], reveal: 31.65, pour: 33.11, splash: 33.58, beat: 33.85 },
      { id: 'spill-left', sides: [-1], reveal: 33.26, pour: 34.21, splash: 34.69, beat: 34.94 },
      { id: 'spill-both', sides: [-1, 1], reveal: 34.35, pour: 35.31, splash: 35.78, beat: 36.03 },
    ].map(event => {
      const both = event.sides.length === 2;
      return {
        ...event, kind: both ? 'spill-jump' : 'spill', contact: event.beat + .18, opens: event.beat - .19,
        closes: event.beat + .07, land: event.beat + .45, recover: both ? 1.04 : .85,
      };
    }),
    boost: { reveal: 35.40, at: 36.54, length: 31, gain: .30, acceleration: .34 },
    overtakes: [37.14, 37.87, 38.61].map((beat, index) => ({
      id: 'winter-bike-' + (index + 1), kind: 'overtake', beat, lane: index === 1 ? 1 : -1,
      reveal: [35.63, 36.31, 37.05][index], contact: beat + .17, opens: beat - .16, closes: beat + .06,
      recover: potholes[0].recover, pace: 105 + index * 6, variant: index,
    })),
    winterAt: 36.82,
  };
  const forest = {
    entry: 39.45, turnAt: 40.07, straightAt: 46.29, laneIn: .39,
    brake: .28, brakeIn: .72, release: .92,
    rival: { reveal: 39.43, brake: 41.73, fall: 42.27, contact: 43.36, land: 44.16 },
  };
  const driftRules = { lossPerSecond: .78, dangerLoss: 1.12, tapGain: .20, red: .20, unstable: .52, recover: potholes[0].recover };
  const patrolAttack = (id, kind, reveal, beat) => ({
    id, kind, reveal, beat, aim: beat - .39, opens: beat - .23, closes: beat + .10, contact: beat + .18, recover: 1.23,
  });
  const city = {
    rampAt: 46.81, centeredAt: 47.29, launch: 47.39, land: 48.49, crest: 15,
    patrols: carPair('city-patrol', [50.69, 52.52]).map(hazard => ({
      ...hazard, patrol: true, reveal: hazard.beat - 1.55, aim: hazard.beat - .34,
      opens: hazard.beat - .31, closes: hazard.beat + .115,
    })),
    spikes: { riderReveal: 52.75, carReveal: 53.26, aim: 54.10, drop: 54.34, fall: 55.08,
      takeoff: 55.45, cross: 55.67, land: 56.16 },
    ram: patrolAttack('city-ram', 'patrol-ram', 56.42, 57.28),
    brakes: [patrolAttack('city-brake-1', 'patrol-brake', 58.08, 59.10),
      patrolAttack('city-brake-2', 'patrol-brake', 59.88, 60.94)],
    pass: { aim: 62.09, at: 62.63, clear: 62.93, stop: 63.18 },
    exit: { rampAt: 63.18, centeredAt: 63.68, launch: 63.86, land: 64.61, crest: 42 },
  };
  const departure = {
    bridgeWarn: 62.78, signals: [62.78, 63.14, 63.50, 63.86], reveal: 64.52, pursuitAt: 66.54,
    throws: [67.52, 69.00].map((beat, index) => ({
      id: 'woods-throw-' + (index + 1), kind: 'rider-debris', beat, toss: beat - .64,
      aim: beat - .36, opens: beat - .23, closes: beat + .10, contact: beat + .18, recover: 1.04,
    })),
    turnAt: 70.10, straightAt: 75.59, brake: .22, brakeIn: .62, release: .56,
    ambushReveal: 73.47, finalThrow: 75.28, wipe: 76.69, touchDown: 77.44,
    run: 78.02, chase: 78.13, approach: 80.87, clearing: 81.57,
    rescue: { cue: 81.78, jump: .34, land: 1.08, mirrorEnd: 1.32, megaphone: .16, stop: .68, mount: .88, seated: 1.33, end: 1.65 },
  };
  function roadZone(time) {
    if (time < potholes[0].opens) return 'winter-street';
    if (time < chain.align) return 'winter-potholes';
    if (time < traffic[0].opens) return 'winter-duel';
    if (time < venue.at) return 'winter-traffic';
    if (time < venue.exit) return 'club';
    if (time < south.carsReveal) return 'club-exit';
    if (time < south.spills[0].pour) return 'south-duel';
    if (time < south.winterAt) return 'south-spills';
    if (time < forest.turnAt) return 'winter-overtakes';
    if (time < forest.straightAt) return 'forest-drift';
    if (time < city.land) return 'city-entry-jump';
    if (time < city.exit.rampAt) return 'city-patrol';
    if (time < departure.reveal) return 'bridge-jump';
    if (time < departure.turnAt) return 'bridge-pursuit';
    if (time < departure.wipe) return 'departure-drift';
    if (time < departure.clearing) return 'foot-escape';
    return 'rescue-ignition';
  }

  const breathTiming = { first: 3.45, interval: 3.6, lifetime: .72 };
  const obstacles = [car, ...potholes];
  const winterDuel = { chain, kick, traffic, trafficReveal: 11.18, spawn: 3.68, catchUpAt: 5.61, sidestepAt: 5.88, side: -.4 };
  const laneChangeTime = .29;
  const pickupAt = departure.rescue.cue + departure.rescue.mirrorEnd;
  const ignitionAt = pickupAt + departure.rescue.seated;
  const ignitionDeadline = ignitionAt + 1.20;
  const getawayPace = 1.8;
  const getawayFinaleAt = 35.80 / getawayPace;
  const getawayFatalCrashDuration = 1.45;
  const getawayLaneChange = laneChangeTime / getawayPace;
  const railContactDelay = getawayFinale.railContactDelay;
  const railReturn = .14;
  const railChangeTime = railContactDelay + railReturn;
  const bikeAcceleration = 1.27;
  const bikeTravel = time => 216 * time - 193 * bikeAcceleration * (1 - Math.exp(-time / bikeAcceleration));
  const getawayRuts = [
    [2.12, 1], [3.28, -1], [4.52, 1], [5.76, -1], [6.90, 1],
    [10.02, -1], [11.02, -1], [12.10, 1], [13.20, -1],
  ];
  const patrolPassDelay = .54;
  const motorcyclePatrol = {
    reveal: 8.20, alongside: 15.05, aim: 16.10, strike: 17.90, fallBack: 19.05,
    lineUp: 22.05, ram: 24.32, returnAlongside: 26.50, secondAim: 27.10, secondStrike: 29.18,
  };
  const shockCue = {
    id: 'getaway-shock', kind: 'police-shock', opens: (motorcyclePatrol.aim + .55) / getawayPace,
    closes: (motorcyclePatrol.strike - .10) / getawayPace, beat: (motorcyclePatrol.strike - .38) / getawayPace,
    contact: motorcyclePatrol.strike / getawayPace,
  };

  const ramCue = {
    id: 'getaway-ram', kind: 'rear-ram', opens: (motorcyclePatrol.lineUp + .58) / getawayPace,
    closes: (motorcyclePatrol.ram - .09) / getawayPace, beat: (motorcyclePatrol.ram - .30) / getawayPace,
    contact: motorcyclePatrol.ram / getawayPace,
  };
  const snatchCue = {
    id: 'getaway-snatch', kind: 'police-snatch', opens: (motorcyclePatrol.secondAim + .76) / getawayPace,
    closes: (motorcyclePatrol.secondStrike - .11) / getawayPace, beat: (motorcyclePatrol.secondStrike - .39) / getawayPace,
    contact: motorcyclePatrol.secondStrike / getawayPace,
  };
  const assistanceCues = [
    { id: 'getaway-call-car-1', kind: 'call-car', opens: snatchCue.contact + 1.16 },
    { id: 'getaway-call-car-2', kind: 'call-car' },
  ];
  const assistanceTravel = .94;
  const assistanceWindow = 5.20;
  const woodsBarrier = {
    id: 'getaway-woods-barrier', kind: 'bike-barrier', opens: 17.50, beat: 17.83, closes: 18.06, contact: 18.18,
  };

  function bikeDrive(age, origin, initialHearts, changes, startLane, pickupTail, {
    duckAt = -Infinity, snatchAt = -Infinity, plantedAt = Infinity, restartTaps = [], callTimes = [],
    metroJumpAt = Infinity, woodsJumpAt = Infinity, launchTime = ignitionDeadline, observe,
  } = {}) {
    const forestRuts = getawayRuts.map(([at, relativeLane], index) => ({
      id: 'getaway-rut-' + (index + 1), kind: 'pothole', lane: relativeLane * startLane,
      variant: index % 3, z: origin + bikeTravel(at) + playerDepth,
      contact: at / getawayPace, opens: (at - .54) / getawayPace,
      closes: (at - .17) / getawayPace, beat: (at - .31) / getawayPace,
    }));
    function steering(at, since = -Infinity) {
      const last = changes.findLast(turn => turn.time >= since && turn.time <= at);
      if (!last) return since === -Infinity ? startLane : -1;
      const elapsed = at - last.time;
      if (!last.rail) return last.from + (last.to - last.from) * ease(clamp(elapsed / getawayLaneChange));
      const side = Math.sign(last.from);
      const touching = side * (last.rail.surface === 'column' ? .48 : .28);
      if (elapsed < railContactDelay) {
        return last.from + (touching - last.from) * ease(clamp(elapsed / railContactDelay));
      }
      const bounce = 1 - (1 - clamp((elapsed - railContactDelay) / railReturn)) ** 2.4;
      return touching + (last.to - touching) * bounce;
    }

    function controls(lane, damage, offset = 0) {
      if (damage.crashing || damage.hidden) {
        return { changing: false, destination: Math.sign(lane) || startLane, railRebound: null };
      }
      const last = changes.findLast(turn => turn.time >= damage.respawnAt + offset && turn.time <= age);
      const elapsed = last ? age - last.time : Infinity;
      const railRebound = last?.rail && elapsed < railChangeTime ? {
        ...last.rail, side: Math.sign(last.from), contactAge: elapsed - railContactDelay,
      } : null;
      return {
        changing: elapsed < (last?.rail ? railChangeTime : getawayLaneChange),
        destination: last?.to ?? (damage.respawnAt === -Infinity ? startLane : -1),
        railRebound,
      };
    }

    const report = observe && ((hazard, cleared, damage, zone, healthAfter) =>
      observe(hazard, cleared, damage, hazard.kind === 'pothole' ? 'getaway-forest' : 'police-bike', healthAfter));
    const recovery = getawayFinale.crashCourse(steering, initialHearts, undefined, report);
    function maneuver(hazard, cleared) {
      if (age < hazard.contact || !recovery.state(hazard.contact).hearts) return;
      if (cleared) report?.(hazard, true, 0);
      else recovery.hit(hazard, true);
    }
    const { hits, positionAt: position } = recovery;
    const ducked = duckAt >= shockCue.opens && duckAt <= shockCue.closes;
    const snatched = snatchAt >= snatchCue.opens && snatchAt <= snatchCue.closes;
    const vaulted = woodsJumpAt >= woodsBarrier.opens && woodsJumpAt <= woodsBarrier.closes;
    for (const rut of forestRuts) if (age >= rut.contact) recovery.hit(rut);
    maneuver(shockCue, ducked);
    const ramLane = Math.sign(position(Math.min(age, motorcyclePatrol.lineUp / getawayPace))) || startLane;
    const ram = { ...ramCue, lane: ramLane };
    if (age >= ram.contact) maneuver(ram, position(ram.contact) * ramLane < -.05);
    maneuver(snatchCue, snatched);
    if (snatched) maneuver(woodsBarrier, vaulted);
    const damage = recovery.state(age);
    const { hearts, impact, bump } = damage;
    const firstPass = (callTimes[0] ?? Infinity) + assistanceTravel;
    const secondPass = (callTimes[1] ?? Infinity) + assistanceTravel;
    const nextCall = Number.isFinite(firstPass) ? (Number.isFinite(secondPass) ? null : assistanceCues[1]) : assistanceCues[0];
    const opens = nextCall === assistanceCues[1] ? firstPass + .40 : assistanceCues[0].opens;
    const callCue = !snatched && nextCall ? { ...nextCall, opens, closes: opens + assistanceWindow } : null;
    const caught = hearts && callCue && age >= callCue.closes ? { age: age - callCue.closes, cause: callCue.id } : null;
    if (observe && !snatched) {
      for (const [index, callAt] of callTimes.entries()) {
        if (callAt <= age) observe({ ...assistanceCues[index], contact: callAt }, true, 0, 'police-backup');
      }
      if (caught) observe({ ...callCue, contact: callCue.closes }, false, 0, 'police-backup');
    }
    const time = hearts > 0 ? Math.min(age, caught ? callCue.closes : Infinity) : impact?.contact ?? 0;
    const lane = position(time);
    const input = controls(lane, damage);
    const warnings = [];
    if (!ducked) warnings.push(shockCue);
    if (lane * ramLane > -.05) warnings.push(ram);
    if (!snatched) warnings.push(snatchCue);
    if (snatched && !vaulted) warnings.push(woodsBarrier);
    let cue = hearts > 0 ? warnings.find(item => age >= item.opens && age <= item.closes)
      ?? (!input.changing ? forestRuts.find(rut => age >= rut.opens && age <= rut.closes && lane * rut.lane > .05) : null)
      ?? null : null;
    const elapsed = time * getawayPace;
    const distance = origin + bikeTravel(elapsed);
    const speed = Math.round(155 * getawayPace) * (1 - Math.exp(-elapsed / bikeAcceleration));
    const pursuit = ease(clamp(elapsed / 1.45));
    const lostGround = hits.reduce((sum, rut) => sum + 16 * ease(clamp((elapsed - rut.contact * getawayPace) / .55)), 0);
    const openingGap = 51 * (1 - Math.exp(-elapsed / .78));
    const patrols = pickupTail.patrols.flatMap((patrol, index) => {
      const crashIndex = index ? 7 : 2;
      const crash = forestRuts[crashIndex];
      const crashAt = getawayRuts[crashIndex][0] + patrolPassDelay;
      const wreckAge = time - crashAt / getawayPace;
      if (wreckAge >= 3.10) return [];
      const follow = position(Math.max(0, time - (.42 + index * .24) / getawayPace));
      const swing = elapsed * (1.85 - index * .30) + index * 1.15;
      const gain = Math.max(0, elapsed - 1.25) * (8.2 - index * 1.65) + pursuit * 8 * (1 - Math.cos(swing));
      const targetLane = follow * (index ? -.74 : .83) + .18 * Math.sin(swing);
      let carLane = patrol.lane + (targetLane - patrol.lane) * pursuit;
      if (index && elapsed > 4.52) {
        for (const [rutIndex, [at]] of getawayRuts.entries()) {
          if (at + patrolPassDelay < 4.52) continue;
          const steer = ease(clamp((elapsed - at - patrolPassDelay + .80) / .64));
          const laneAtRut = forestRuts[rutIndex].lane * (rutIndex === crashIndex ? 1 : -.88);
          carLane += (laneAtRut - carLane) * steer;
        }
      }
      const falling = ease(clamp((wreckAge + .44) / .44));
      const normalGap = Math.max(Math.min(patrol.distance, 18 + index * 7), patrol.distance + openingGap - gain - lostGround);
      const wreckGap = Math.max(9, distance - crash.z + playerDepth);
      return [{
        ...patrol,
        lane: carLane + (crash.lane - carLane) * falling,
        distance: normalGap + (wreckGap - normalGap) * falling,
        blastAge: wreckAge, wreckAge: wreckAge >= 0 ? wreckAge : null,
      }];
    });
    const interception = clamp((elapsed - motorcyclePatrol.reveal) / (motorcyclePatrol.alongside - motorcyclePatrol.reveal));
    let officer = null;
    let officerImpactAt = Infinity;
    if (elapsed >= motorcyclePatrol.reveal) {
      const { aim, strike, fallBack, lineUp, ram: ramAt, returnAlongside, secondAim, secondStrike } = motorcyclePatrol;
      const falling = ease(clamp((elapsed - fallBack) / 1.65));
      const charging = ease(clamp((elapsed - lineUp) / (ramAt - lineUp)));
      const ramFocus = ease(clamp((elapsed - lineUp + 1.18) / .84)) *
        ease(clamp((ramAt + 1.02 - elapsed) / .71));
      const pullingOut = ease(clamp((elapsed - ramAt) / (returnAlongside - ramAt)));
      const follow = position(Math.max(0, time - .28 / getawayPace));
      const strikeAge = (elapsed - (elapsed < fallBack ? strike : secondStrike)) / getawayPace;
      const evadeStart = Math.max(duckAt, shockCue.contact - .39);
      const lowAt = Math.max(evadeStart + .033, shockCue.contact - .17);
      const evadeFrame = ducked && time >= evadeStart && time < shockCue.contact + .43
        ? time < lowAt ? 0 : time < shockCue.contact + .21 ? 1 : 2
        : undefined;
      const snatchAge = snatched ? time - snatchAt : -Infinity;
      const counterAt = Math.max(secondStrike + .22, (snatchAt + .66) * getawayPace);
      if (snatched) officerImpactAt = counterAt / getawayPace;
      const stunAge = time - officerImpactAt;
      const brakeAt = counterAt + .37 * getawayPace;
      const brakeAge = snatched ? elapsed - brakeAt : -Infinity;
      const brakeDuration = 1.05 * getawayPace;
      const braking = clamp(brakeAge / brakeDuration) * brakeDuration;
      const brakeTravel = 216 * braking * (1 - braking / (2 * brakeDuration));
      const stunGap = brakeAge > 0 ? Math.max(0, bikeTravel(elapsed) - bikeTravel(brakeAt) - brakeTravel) : 0;
      let copLane = .74 * (1 - interception) - lane * interception;
      let gap = 238 * (1 - ease(interception));
      if (elapsed >= fallBack && elapsed < ramAt) {
        copLane = -lane + ((elapsed < lineUp ? follow : ramLane) + lane) * falling;
        gap = falling * (91 - 88 * charging);
      } else if (elapsed >= ramAt) {
        copLane = ramLane + (-lane - ramLane) * pullingOut;
        gap = 3 * (1 - pullingOut) + Math.sin(Math.PI * pullingOut) * 29;
      }
      if (stunAge >= 0) {
        copLane = -(Math.sign(position(counterAt / getawayPace)) || startLane);
        gap = stunGap;
      }
      officer = {
        kind: 'motorcycle', flash: 1, distance: gap, lane: copLane,
        halted: brakeAge >= brakeDuration, haltedAge: (brakeAge - brakeDuration) / getawayPace,
        ramming: elapsed >= lineUp && elapsed < ramAt, ramFocus, ramSide: ramLane, charging,
        attackLight: elapsed >= lineUp && elapsed < ramAt
          ? { lane: ramLane, power: getawayFinale.rearHeadlightPower(gap), distance: gap } : null,
        windup: (elapsed >= aim && elapsed < strike)
          || (elapsed >= secondAim && strikeAge < 0 && snatchAge < 0),
        jab: strikeAge >= -.09 && strikeAge < .53 && snatchAge < 0,
        strikeAge, ducked, evadeFrame, evadeSide: evadeFrame === undefined ? 0 : Math.sign(position(duckAt)) || startLane,
        snatchAge, stunAge, countered: stunAge >= 0,
      };
      if (gap > (officer.countered ? 4 : 8) || officer.ramming) patrols.push(officer);
    }
    let finaleAt = getawayFinaleAt;
    let supportCars = [];
    if (!snatched && hearts > 0 && age >= snatchCue.contact) {
      officerImpactAt = secondPass;
      const hitAge = time - secondPass;
      finaleAt = Math.max(finaleAt, secondPass + 1.45);
      if (callCue && time >= callCue.opens) cue = callCue;
      const right = 1.34 + .20 * lane;
      const slide = ease(clamp((age - snatchCue.contact) / .64));
      const dodgeCar = ease(clamp((age - firstPass + .23) / .22)) * ease(clamp((firstPass + .43 - age) / .44));
      const thrown = ease(clamp(hitAge / .78));
      officer = hitAge >= .95 ? null : {
        ...officer, lane: officer.lane + (right - officer.lane) * slide + .75 * dodgeCar + 1.45 * thrown,
        distance: officer.distance * (1 - slide) + 7 * thrown, carHitAge: hitAge,
      };
      supportCars = [firstPass, secondPass].flatMap((pass, variant) => {
        if (age < pass - assistanceTravel || age > pass + .04) return [];
        return [{ lane: 1.50, ahead: (pass - age) * 520, variant }];
      });
    }
    if (observe && time >= officerImpactAt) {
      observe({ id: 'getaway-officer-impact', contact: officerImpactAt }, true, 0, 'police-bike');
    }
    const drive = {
      age, origin, distance, lane, startLane, ...damage, ...input,
      caught, cue: caught || damage.crashing || damage.hidden ? null : cue,
      merge: ease(clamp(elapsed / 1.10)), officer, officerImpactAt, denseZ: origin + bikeTravel(7.5),
      kmh: hearts > 0 && !caught ? Math.round(speed * (1 - .25 * (1 - clamp(bump / .48)))) : 0,
      holes: forestRuts, supportCars,
      attackLight: hearts ? officer?.attackLight ?? null : null,
      barrier: snatched ? {
        z: origin + bikeTravel(woodsBarrier.contact * getawayPace) + playerDepth,
        age: (time >= woodsBarrier.contact ? age : time) - woodsBarrier.contact, cleared: vaulted,
        lane: position(Math.min(age, woodsBarrier.contact)), speed: 216 * getawayPace,
        hit: hits.some(hit => hit.id === woodsBarrier.id),
      } : null,
      stunt: vaulted ? getawayFinale.barrierStunt(time, woodsBarrier.contact, woodsJumpAt) : null,
      tail: patrolTail(patrols, patrols.length > 0),
    };
    if (observe) {
      for (const [index, turn] of changes.entries()) {
        const contact = turn.time + railContactDelay;
        if (!turn.rail || contact > time) continue;
        const surface = turn.rail.surface;
        observe({ id: 'metro-' + surface + '-' + index, contact }, false, 0, turn.rail.zone);
      }
    }
    if (age < finaleAt || hearts === 0) return drive;
    const finale = getawayFinale.at(age - finaleAt, {
      origin: origin + bikeTravel(finaleAt * getawayPace), playerDepth, initialHearts: hearts,
      entryLane: Math.sign(position(finaleAt)) || startLane,
      position: (local, since) => since === undefined ? position(finaleAt + local) : steering(finaleAt + local, finaleAt + since),
      songStart: launchTime + finaleAt,
      previousImpact: impact && { ...impact, contact: impact.contact - finaleAt },
      plantedAt: plantedAt - finaleAt, restartTaps: restartTaps.map(tap => tap - finaleAt),
      metroJumpAt: metroJumpAt - finaleAt,
      report: observe && ((hazard, cleared, damage, zone, healthAfter) =>
        observe({ ...hazard, contact: finaleAt + hazard.contact }, cleared, damage, zone, healthAfter)),
    });
    const tail = finale.patrol ? patrolTail([finale.patrol], true)
      : finale.rear ? { ...patrolTail([finale.rear], true), gain: 0 } : patrolTail([], false);
    const finaleInput = controls(finale.lane, finale, finaleAt);
    return {
      ...drive, ...finaleInput, lane: finale.lane, distance: finale.distance, kmh: finale.kmh, hearts: finale.hearts,
      impact: finale.impact, bump: finale.bump, holes: finale.holes, crashing: finale.crashing,
      hidden: finale.hidden, invulnerable: finale.invulnerable, respawnAt: finale.respawnAt + finaleAt,
      cue: finaleInput.changing ? null : finale.cue,
      officer: null, tail, attackLight: finale.hearts ? finale.rear?.attackLight ?? null : null,
      stunt: finale.stunt, finale: { ...finale, age: age - finaleAt },
    };
  }

  function stageRun(time) {
    const age = time - venue.impact;
    const singerAge = time - venue.vocal;
    const jump = clamp((time - venue.launch) / (venue.impact - venue.launch));
    const landing = ease(clamp((age - .08) / (venue.exit - venue.impact - .08)));
    const ramp = 16 * ease(clamp((time - venue.launch + .20) / .20));
    return {
      age,
      singerAge,
      singerHit: singerAge >= 0,
      broken: age >= 0,
      portal: age >= 0 ? ease(clamp(age / (venue.exit - venue.impact))) : 0,
      lift: (ramp + 6 * jump + 21 * Math.sin(Math.PI * jump)) * (1 - landing),
      roll: -.16 * Math.sin(Math.PI * jump) + .11 * Math.sin(Math.PI * landing),
    };
  }

  function jumpAt(hazard, time, press) {
    if (press === undefined || time < press || time >= hazard.land) return null;
    const progress = time <= hazard.contact
      ? .5 * clamp((time - press) / (hazard.contact - press))
      : .5 + .5 * clamp((time - hazard.contact) / (hazard.land - hazard.contact));
    const arc = Math.sin(Math.PI * progress);
    const flip = hazard.kind === 'barrier';
    const mounted = hazard.kind === 'spill-jump';
    const height = mounted ? 24 : flip ? 34 : 37;
    return { progress, lift: height * arc, advance: (mounted ? 4 : flip ? 7 : 4) * arc, flip, mounted };
  }

  const slideAt = (dodge, time) => dodge ? clamp((time - dodge.press) / dodge.duration) : 1;
  const laneAt = (dodge, time) => dodge.from + ((dodge.to ?? -dodge.from) - dodge.from) * ease(slideAt(dodge, time));

  function crashDistance(age) {
    if (age <= 0) return 0;
    return 66 * (1 - Math.exp(-age / .44)) * (1 - ease(clamp((age - .94) / 1.52)));
  }

  function distanceAt(time, collisions) {
    return travel(time) - collisions.reduce((offset, { hazard }) =>
      offset + (hazard.kind === 'overtake' || hazard.kind === 'drift' ? 0 : crashDistance(time - hazard.contact)), 0);
  }

  function boostCrossing(collisions) {
    const at = south.boost.at;
    const target = travel(at);
    if (distanceAt(at, collisions) >= target) return at;
    let left = at;
    let right = at + 2;
    for (let step = 0; step < 14; step++) {
      const halfway = (left + right) / 2;
      if (distanceAt(halfway, collisions) < target) left = halfway;
      else right = halfway;
    }
    return right;
  }

  function boostTravel(age) {
    const charge = south.boost.acceleration;
    const rising = Math.min(age, charge);
    return 171 * south.boost.gain * (.5 * rising * rising / charge + age - rising);
  }

  function brakeTravel(time, turn = forest) {
    const braking = Math.max(0, Math.min(time - turn.turnAt, turn.straightAt - turn.turnAt));
    const ramp = Math.min(braking, turn.brakeIn);
    const release = Math.max(0, Math.min(time - turn.straightAt, turn.release));
    return 171 * turn.brake * (braking - ramp + ramp ** 2 / (2 * turn.brakeIn) +
      release - release ** 2 / (2 * turn.release));
  }

  function woodlandDepth(time) {
    return travel(time) + boostTravel(Math.max(0, time - south.boost.at)) - brakeTravel(time);
  }

  function reboundAt(age) {
    if (age < 0 || age >= .80) return null;
    const lobes = [[0, .30, 27], [.30, .58, 14], [.58, .80, 6]];
    const [from, to, height] = lobes.find(([, end]) => age < end);
    const u = (age - from) / (to - from);
    return { lift: height * 4 * u * (1 - u), pitch: .12 * Math.cos(Math.PI * u) };
  }

  function cityJumpAt(time, ramp = city, kind = 'arrival') {
    if (time < ramp.rampAt || time >= ramp.land + .24) return null;
    if (time < ramp.launch) {
      const climb = clamp((time - ramp.rampAt) / (ramp.launch - ramp.rampAt));
      const raised = kind === 'exit' ? bridgeOpen(time) : 1;
      return { kind, lift: ramp.crest * climb * raised, pitch: -.18 * ease(climb) * raised, airborne: false };
    }
    if (time < ramp.land) {
      const flight = (time - ramp.launch) / (ramp.land - ramp.launch);
      return { kind, lift: ramp.crest * (1 - flight) + 35 * 4 * flight * (1 - flight),
        pitch: -.18 + .37 * flight, airborne: true };
    }
    const weight = 1 - (time - ramp.land) / .24;
    return { kind, lift: 0, pitch: .19 * weight, suspension: 3 * Math.sin(Math.PI * weight), airborne: false };
  }

  function bridgeOpen(time) {
    return ease(clamp((time - departure.bridgeWarn) / (city.exit.launch - departure.bridgeWarn)));
  }

  function woodsAhead(time) {
    const together = ease(clamp((time - departure.reveal) / 2.45));
    const throwTimes = departure.throws.map(item => item.toss);
    const burst = Math.max(...throwTimes.map(toss =>
      ease(clamp((time - toss + .54) / .54)) * (1 - ease(clamp((time - toss) / .62)))));
    const pullsAway = ease(clamp((time - departure.ambushReveal) / 1.74));
    return 73 + 279 * (1 - together) + 13 * Math.sin((time - departure.reveal) * 2.3) + 136 * burst + 290 * pullsAway;
  }

  function escapeAt(time, taps) {
    const { chase, clearing } = departure;
    if (time < chase) return null;
    const limit = Math.min(time, clearing);
    const presses = taps.filter(press => press <= limit);
    const pressure = driftRules.lossPerSecond;
    let value = .83;
    let cursor = chase;
    for (const [index, press] of [...presses, limit].entries()) {
      const redAt = cursor + (value - .40) / pressure;
      if (redAt <= press && redAt < clearing) {
        return { value: .40, caught: true, catchAt: redAt, falls: [], active: false, safe: false };
      }
      value = clamp(value - (press - cursor) * pressure + (index < presses.length ? driftRules.tapGain : 0));
      cursor = press;
    }
    return { value, caught: false, falls: [], active: time < clearing, safe: time >= clearing, arrivedAt: clearing };
  }

  function startMeter(time, taps) {
    let value = 0;
    let cursor = ignitionAt;
    const until = Math.min(time, ignitionDeadline);
    for (const press of taps) {
      if (press > until) break;
      value = Math.max(0, value - .15 * (press - cursor)) + .24;
      if (value >= 1) return { meter: 1, launchTime: press };
      cursor = press;
    }
    return { meter: Math.max(0, value - .15 * (until - cursor)), launchTime: null };
  }

  function rescueAt(time, escape, side, taps) {
    const timings = departure.rescue;
    if (!escape || escape.caught || time < timings.cue) return null;
    const age = time - pickupAt;
    const { meter, launchTime } = time >= ignitionAt ? startMeter(time, taps) : { meter: 0, launchTime: null };
    const ready = launchTime !== null;
    const phase = age < 0 ? 'mirror' : age < timings.stop ? 'approach' : age < timings.mount ? 'stop'
      : age < timings.seated ? 'mount' : !ready && time < ignitionDeadline ? 'launch' : 'seated';
    return { age, phase, side, meter, ready, launchTime,
      failed: time >= ignitionDeadline && !ready, at: pickupAt, mirrorAge: time - timings.cue };
  }

  function patrolTail(patrols, visible, fade = 1) {
    const distance = Math.min(...patrols.filter(patrol => patrol.wreckAge == null).map(patrol => patrol.distance));
    const gain = Number.isFinite(distance) ? (.11 + (1 - clamp(distance / 260)) * .54) * fade : 0;
    return { distance, patrols, visible, gain, rate: .82 + (1 - clamp(distance / 280)) * .24 };
  }

  function tailAt(time, escape) {
    if (time < departure.pursuitAt) return null;
    const age = time - departure.pursuitAt;
    const visible = time >= departure.wipe;
    const distance = escape?.caught ? 16 : escape?.safe ? Math.max(24, 14 + escape.value * 117 - (time - escape.arrivedAt) * 13)
      : escape ? 14 + escape.value * 117 : visible
      ? 182 - 29 * (time - departure.wipe) : Math.max(123, 242 - age * 12.5);
    const closing = escape?.safe ? ease(clamp((time - departure.rescue.cue) / (departure.rescue.mirrorEnd + .22))) : 0;
    const wing = distance + 28 + 5 * Math.sin(age * 1.2);
    const patrols = [
      { distance: distance + (16 - distance) * closing, lane: -.77, flash: 0 },
      { distance: wing + (33 - wing) * closing, lane: .86, flash: 1 },
    ];
    return patrolTail(patrols, visible, ease(clamp(age / .48)));
  }

  function patrolAttackPose(time, attack, from, hit, press) {
    const age = time - attack.contact;
    const sideRam = attack.kind === 'patrol-ram';
    const align = ease(clamp((time - attack.reveal) / (attack.aim - attack.reveal)));
    const closing = ease(clamp((time - attack.aim) / (attack.contact - attack.aim)));
    const setupLane = sideRam ? attack.away : attack.lane;
    const beside = from + (setupLane - from) * align;
    const side = Math.sign(attack.away - attack.lane);
    // At contact the cars' positions must agree with the maneuver that was resolved.
    const edge = attack.lane + side * 1.03;
    const peel = ease(clamp((age - .13) / .37));
    const contactLane = sideRam ? edge + (hit ? (attack.lane - edge) * ease(clamp(age / .09)) : 0) : attack.lane;
    const followThrough = sideRam ? (setupLane - contactLane) * peel : 0;
    const lane = beside + (contactLane - beside) * closing + followThrough;
    const burst = press === undefined ? 0
      : 38 * ease(clamp((time - press) / .09)) * (1 - ease(clamp((age - .20) / .41)));
    const near = sideRam ? 6 : 18;
    const front = near + ((sideRam ? 23 : 64) - near) * (1 - closing);
    const pullAhead = ease(clamp((age - .12) / .49));
    const bump = !sideRam && hit ? 12 * Math.sin(Math.PI * clamp(age / .24)) : 0;
    const ahead = (age < 0 ? front : near + (64 - near) * pullAhead - bump) - burst;
    const braking = !sideRam ? clamp((time - attack.aim + .07) / .18) * (1 - clamp(age / .38)) : 0;
    return { id: attack.id, lane, ahead, age, hit, braking, roll: sideRam ? -.17 * Math.sin(Math.PI * closing) : 0,
      phase: .04 };
  }

  function balanceAt(time, taps, readyAt, hearts, turn = forest) {
    const { turnAt, straightAt, rival } = turn;
    const { lossPerSecond, dangerLoss, tapGain, red, unstable, recover } = driftRules;
    const steadySeconds = amount => Math.max(0, amount - unstable) / lossPerSecond;
    const falls = [];
    let value = 1;
    let cursor = Math.max(turnAt, readyAt);
    // Keep loss of balance from interrupting the jump over the rival.
    const lastFallBeforeJump = rival ? rival.contact - recover - .06 : Infinity;
    for (const press of [...taps.filter(press => press >= turnAt && press < straightAt), Infinity]) {
      const sample = Math.min(press, time, straightAt);
      while (falls.length < hearts) {
        const redAt = cursor + steadySeconds(value) + (Math.min(value, unstable) - red) / dangerLoss;
        const fall = redAt >= lastFallBeforeJump ? Math.max(redAt, rival.land) : redAt;
        if (fall > sample || fall >= straightAt) break;
        falls.push(fall);
        readyAt = cursor = fall + recover;
        value = 1;
      }
      if (sample >= cursor) {
        const elapsed = sample - cursor;
        const steady = Math.min(elapsed, steadySeconds(value));
        value = Math.max(red, value - steady * lossPerSecond - (elapsed - steady) * dangerLoss);
        cursor = sample;
        if (sample === press) value = clamp(value + tapGain);
      }
      if (sample !== press || sample >= straightAt) break;
    }
    const recovering = time < readyAt;
    return {
      falls,
      meter: time < straightAt && falls.length < hearts
        ? { value: recovering ? 0 : Math.max(red + .01, value), unstable: value <= unstable, recovering }
        : null,
    };
  }

  function crashAt(time, collision, fatal = false) {
    const { hazard, z: impactZ } = collision;
    const age = time - hazard.contact;
    const returnAge = hazard.recover;
    if (!fatal && age >= returnAge + .42) return null;
    const isCar = hazard.kind === 'car';
    const sideRam = hazard.kind === 'patrol-ram';
    const slips = hazard.kind === 'spill';
    const overtake = hazard.kind === 'overtake';
    const landAge = isCar ? .56 : slips ? .42 : .48;
    const hideAge = isCar ? 1.10 : slips ? .73 : .88;
    const flightDistance = overtake ? 136 : isCar ? 88 : 74;
    const slideDistance = overtake ? 82 : 42;
    const slideDamping = overtake ? .36 : .22;
    const landingZ = impactZ + flightDistance;
    const flight = clamp(age / landAge);
    const skid = Math.max(0, age - landAge);
    const phase = age < landAge ? 'airborne' : age < hideAge ? 'slide' : fatal ? 'rest' : age < returnAge ? 'hidden' : 'respawn';
    return {
      id: hazard.id, kind: hazard.kind, lane: hazard.lane, fatal, patrol: hazard.patrol, shove: hazard.shove,
      age, phase, landAge, hideAge, returnAge, landingZ, impactZ,
      carLane: hazard.lane * (1 + .26 * (1 - Math.exp(-age / .23))),
      carZ: impactZ + 29 * (1 - Math.exp(-age / .16)),
      bikeLane: sideRam ? hazard.lane + hazard.shove * .7 * (1 - Math.exp(-age / .21))
        : hazard.lane * (1 - .63 * (1 - Math.exp(-age / .18))),
      bikeZ: impactZ + (isCar ? 53 : 42) * (1 - Math.exp(-age / .30)),
      riderLane: sideRam ? hazard.lane + hazard.shove * (1.45 * ease(flight) + .43 * (1 - Math.exp(-skid / .25)))
        : hazard.lane * (1 - .57 * ease(flight) - .13 * (1 - Math.exp(-skid / .25))),
      riderZ: impactZ + flightDistance * flight + slideDistance * (1 - Math.exp(-skid / slideDamping)),
      riderLift: 16 * (1 - flight) + (isCar ? 52 : 39) * 4 * flight * (1 - flight),
    };
  }

  function defeatAt(crash, distance) {
    const { age, landAge, landingZ, riderLane } = crash;
    const drop = ease(clamp((age - landAge + .19) / .70));
    const cameraZ = distance + (landingZ + 22 - distance) * drop;
    return {
      drop, cameraZ, cameraLane: riderLane, landAge,
      bloodAge: Math.max(0, age - landAge - .16),
      finished: age >= landAge + 1.14,
    };
  }

  function getawayDefeat(getaway) {
    const age = getaway.bump;
    const drop = ease(clamp((age - .12) / 1.10));
    const gate = getaway.impact.kind === 'street-gate';
    const cameraZ = getaway.distance + (gate ? -25 * ease(clamp(age / .58)) : 6 * drop);
    return {
      getaway: true, drop, cameraZ, cameraLane: getaway.lane,
      landAge: .70, bloodAge: Math.max(0, age - (gate ? .68 : .48)), finished: age >= 1.86,
    };
  }

  function rivalAt(time, lane, hit, closingIn, laneChangeGap, encounter) {
    const { chain, spawn, catchUpAt, sidestepAt, side } = encounter;
    const sideChange = ease(clamp((time - sidestepAt) / 1.32));
    const catchUp = ease(clamp((time - catchUpAt) / (chain.align - catchUpAt)));
    const cruise = 320 - (time - spawn) * 32;
    const age = Math.max(0, time - chain.contact);
    const recoil = hit ? 34 * Math.sin(Math.PI * clamp(age / 1.30)) : 5 * Math.sin(Math.PI * clamp(age / .85));
    const ahead = cruise * (1 - catchUp) + (4 + laneChangeGap) * catchUp + recoil;
    let pose = 'ride';
    let reach = 0;
    if (time >= chain.align + .04 && time < chain.beat - .025) {
      pose = 'windup';
      reach = .26 + .14 * ease(clamp((time - chain.align) / .32));
    } else if (time >= chain.beat - .025 && age < .09) {
      pose = 'strike';
      reach = .42 + .58 * ease(clamp((time - chain.beat + .025) / (chain.contact - chain.beat + .025)));
    } else if (age >= .09 && age < .30) {
      pose = 'recover';
      reach = .65 * (1 - ease(clamp((age - .09) / .21)));
    }
    return {
      encounterId: chain.id, foreground: time >= chain.align - .55 && time < chain.contact + .40,
      lane: side * (1 - sideChange) - lane * sideChange * (1 - (encounter === south ? .55 : .43) * closingIn),
      ahead, targetLane: lane, pose, reach,
    };
  }

  function engineAt(ahead, age, lane, carLane, crashed) {
    const near = clamp(1 - Math.abs(ahead) / 650);
    const passed = ahead < 0;
    const direction = carLane < 0 ? -1 : 1;
    return {
      gain: near ** 2.4 * (crashed ? clamp(1 - age / .17) : passed ? clamp(1 + ahead / 390) : 1),
      pitch: passed ? 51 + 12 * near : 74 + 26 * near,
      pan: direction * (.04 + .36 * clamp(Math.abs(carLane - lane) / 2) * near + (passed ? .38 * near : .22 * near)),
    };
  }

  function createRide({ awardAction } = {}) {
    const presses = new Map();
    const laneChanges = [];
    const driftTaps = [];
    const escapeTaps = [];
    const getawayChanges = [];
    const ignitionTaps = [];
    const restartTaps = [];
    let jumpTarget;
    let lastInput = -Infinity;

    function tap(time, selectedLane, expectedCueId) {
      if (time <= lastInput) return false;
      if (time >= departure.chase && time < departure.clearing && time - (escapeTaps.at(-1) ?? -Infinity) < .105) return false;
      const state = at(time);
      if (state.busted || (expectedCueId !== undefined && state.cue?.id !== expectedCueId)) return false;
      const cue = state.cue;
      let scored = false;
      if (state.getaway) {
        const driving = state.getaway;
        const finale = driving.finale;
        if (!driving.hearts || driving.crashing || driving.hidden || finale?.finished
          || finale?.gate?.airborne || finale?.gate?.endingAge != null) return false;
        if (finale?.restart) {
          if (selectedLane !== undefined || time - (restartTaps.at(-1) ?? -Infinity) < .080) return false;
          restartTaps.push(time);
        } else if (([shockCue.id, snatchCue.id, getawayFinale.attachCue.id].includes(state.cue?.id)
          || ['call-car', 'bike-barrier', 'metro-jump'].includes(state.cue?.kind))
          && selectedLane === undefined) {
          presses.set(cue.id, time);
          scored = true;
        } else {
          if (finale && !['pursuit', 'rear', 'match', 'landing', 'city', 'metro', 'ascent', 'surface'].includes(finale.phase)) return false;
          if (driving.changing) return false;
          const target = selectedLane === -1 || selectedLane === 1 ? selectedLane : -driving.destination;
          if (target === driving.destination) return false;
          const metro = ['metro', 'ascent'].includes(finale?.phase) ? finale.metro : null;
          const rail = metro?.blocking && {
            id: 'rail-' + getawayChanges.length, z: metro.crossingZ, surface: metro.blocking.surface,
          };
          const zone = driving.finale?.phase === 'ascent' ? 'metro-ascent'
            : driving.finale?.metro?.platform?.age >= 0 ? 'metro-platform' : 'metro-descent';
          getawayChanges.push({ time: driving.age, from: driving.lane, to: rail ? driving.destination : target,
            rail: rail && { ...rail, zone } });
          scored = Boolean(cue?.lane && target * cue.lane < 0 && !rail && cue.kind !== 'street-ramp');
        }
      } else if (state.departure.rescue?.phase === 'launch') {
        if (state.departure.rescue.meter === 1 || time - (ignitionTaps.at(-1) ?? -Infinity) < .065) return false;
        ignitionTaps.push(time);
      } else if (state.departure.escape?.active) {
        escapeTaps.push(time);
      } else if (state.woodland.balance && !state.woodland.balance.recovering) {
        driftTaps.push(time);
      } else if (cue) {
        presses.set(cue.id, time);
        scored = true;
        if (state.cue.id === venue.clubPair.id) {
          jumpTarget = selectedLane === -1 || selectedLane === 1 ? selectedLane : state.lane;
        }
      } else if (state.canChangeLane) {
        const to = state.city.centered ? (selectedLane === -1 ? -1 : 1) : -state.lane;
        laneChanges.push({ from: state.lane, to, press: time, duration: laneChangeTime });
      } else return false;
      if (scored && awardAction) {
        const cueTime = state.getaway?.finale?.age ?? state.getaway?.age ?? time;
        const resolvesAt = Number.isFinite(cue.contact) ? time + Math.max(0, cue.contact - cueTime) + .001 : time;
        awardAction(cue, time, resolvesAt);
      }
      lastInput = time;
      return true;
    }

    function at(time, withBreath = true, observe) {
      const report = observe && ((hazard, cleared, damage = 0, zone, healthAfter) =>
        observe(hazard, cleared, damage, zone ?? roadZone(hazard.contact), healthAfter));
      let lane = 1;
      let dodge = null;
      let cue = null;
      let nextChange = 0;
      const collisions = [];
      const holes = [];
      let place = 10;
      let placeSince = 0;
      const ramPress = presses.get(city.ram.id);

      function recordPass(at) {
        if (time < at || (collisions[2]?.hazard.contact ?? Infinity) <= at) return;
        place -= 1;
        placeSince = at;
      }

      function advanceLane(until) {
        const limit = Math.min(until, time);
        while (nextChange < laneChanges.length && laneChanges[nextChange].press <= limit) {
          dodge = laneChanges[nextChange++];
          lane = dodge.to ?? -dodge.from;
        }
      }

      function recoveryTime() {
        const previous = collisions.at(-1);
        return previous ? previous.hazard.contact + previous.hazard.recover : 0;
      }

      function roadHazard(hazard, z) {
        const press = presses.get(hazard.id);
        const accelerating = hazard.kind === 'patrol-ram' && press !== undefined && time >= press;
        const clearedHeadOn = hazard.patrol && press !== undefined && time >= press;
        if (press !== undefined && time >= press && !accelerating) {
          advanceLane(press);
        lane = hazard.away ?? -hazard.lane;
        dodge = { from: hazard.lane, to: lane, press, duration: Math.min(.18, hazard.contact - .025 - press), hazard };
        }
        advanceLane(hazard.contact);
        if (collisions.length >= 3) return false;
        const readyAt = recoveryTime();
        if (time >= hazard.contact) {
          const occupied = dodge ? Math.sign(laneAt(dodge, hazard.contact)) || lane : lane;
          const reactUntil = hazard.kind === 'spill' ? hazard.closes : hazard.contact;
          const onPath = !accelerating && !clearedHeadOn && occupied === hazard.lane;
          report?.(hazard, !onPath);
          if (onPath && reactUntil >= readyAt) {
            collisions.push({ hazard, z });
            lane = hazard.lane;
            dodge = null;
            return true;
          }
        } else if (press === undefined && lane === hazard.lane && slideAt(dodge, time) >= 1 &&
            time >= Math.max(readyAt, hazard.opens) && time <= hazard.closes) {
          cue = hazard;
        }
        return false;
      }

      function resolveObstacle(hazard) {
        const impactZ = distanceAt(hazard.contact, collisions) + playerDepth;
        if (hazard.kind === 'pothole') {
          const approachOffset = collisions.reduce((offset, { hazard: previous }) => {
            const remaining = 1 - ease(clamp((time - previous.contact) / .46));
            return offset + crashDistance(hazard.contact - previous.contact) * remaining;
          }, 0);
          holes.push({ id: hazard.id, lane: hazard.lane, z: impactZ + approachOffset, variant: hazard.variant });
        }
        roadHazard(hazard, impactZ);
      }

      const incoming = [];

      function oncoming(pair, firstLane, hitsRival = false) {
        let rivalCrash = null;
        for (const [index, base] of pair.entries()) {
          const hazard = { ...base, lane: index === 0 ? firstLane : -firstLane };
          const z = distanceAt(hazard.contact, collisions) + playerDepth;
          const offset = collisions.reduce((sum, { hazard: previous }) => {
            const remaining = 1 - ease(clamp((time - previous.contact) / .23));
            return sum + crashDistance(hazard.contact - previous.contact) * remaining;
          }, 0);
          const crashed = roadHazard(hazard, z);
          const rivalWasHit = index === 0 && hitsRival && time >= hazard.contact;
          if (rivalWasHit) {
            const scene = crashAt(time, { hazard, z: z + 4 });
            if (scene) rivalCrash = { ...scene, sharedCar: crashed };
          }
          incoming.push({ hazard, z: z + offset, crashed: crashed || rivalWasHit, variant: index });
        }
        return rivalCrash;
      }

      function duelAt(encounter) {
        const { chain, kick, traffic, trafficReveal, spawn } = encounter;
        if (time < spawn || collisions.length >= 3) return null;
        const isSouth = encounter === south;
        advanceLane(chain.contact);
        const chainLane = lane;
        const attackPress = presses.get(chain.id);
        const readyAt = recoveryTime();
        const chainHit = attackPress === undefined && time >= chain.contact && chain.contact >= readyAt;
        if (time >= chain.contact) report?.(chain, attackPress !== undefined);
        if (chainHit) {
          const z = distanceAt(chain.contact, collisions) + playerDepth;
          collisions.push({ hazard: { ...chain, lane }, z });
          dodge = null;
        } else if (attackPress === undefined && time >= Math.max(readyAt, chain.opens) && time <= chain.closes) {
          cue = { ...chain, lane };
        }
        const duck = attackPress === undefined ? 0 : chainLane * ease(clamp((time - attackPress) / .12)) *
          (1 - ease(clamp((time - chain.contact - .045) / .26)));

        advanceLane(kick.contact);
        const kickLane = lane;
        const kickPress = presses.get(kick.id);
        const standing = collisions.length < 3 && time >= recoveryTime();
        if (kickPress === undefined && standing && time >= kick.opens && time <= kick.closes) cue = { ...kick, lane };
        const kickAge = time - kick.contact;
        const opponentSide = -kickLane;
        const kicked = kickPress !== undefined && kickAge >= 0;
        if (kickAge >= 0) report?.(kick, kicked);
        const closingIn = ease(clamp((time - kick.opens + .35) / .35)) * (1 - ease(clamp((kickAge - .16) / .48)));
        const strike = kickPress !== undefined && time >= kickPress && kickAge < 2.2 ? {
          id: kick.id, side: opponentSide, age: kickAge,
          pose: kickAge < -.045 ? 'prep' : kickAge < (isSouth ? .108 : .085) ? 'extend' : kickAge < .20 ? 'prep' : null,
          result: kicked ? (!isSouth && opponentSide > 0 ? 'river' : 'wall') : null,
          z: distanceAt(kick.contact, collisions) + playerDepth + 4,
        } : null;

        advanceLane(trafficReveal);
        const trafficLane = lane;
        recordPass(kicked ? kick.contact + .16 : traffic[0].contact + .10);
        const rivalCrash = time >= trafficReveal && (!isSouth || !kicked)
          ? oncoming(traffic, kicked ? trafficLane : -trafficLane, !kicked)
          : null;
        const hitRival = !kicked && time >= traffic[0].contact;
        return {
          encounter, chainLane, kickLane, trafficLane, chainHit, duck, closingIn, strike, rivalCrash, kicked, hitRival,
          chainSequence: time >= chain.align && time < chain.contact + .305,
          kickSequence: time >= kick.opens - .35 && time < kick.contact + .20,
          playerClosing: standing ? closingIn : 0,
        };
      }

      for (const hazard of obstacles) resolveObstacle(hazard);
      let duel = duelAt(winterDuel);
      const venueZ = distanceAt(venue.at, collisions);
      const reachesVenue = collisions.length < 3;
      advanceLane(venue.at + .14);
      const venueLane = lane;
      const pubProps = reachesVenue ? venue.obstacles.map((base, index) => {
        const hazard = { ...base, lane: index % 2 ? -venueLane : venueLane };
        const z = distanceAt(hazard.contact, collisions) + playerDepth;
        const correction = collisions.reduce((sum, { hazard: previous }) => {
          const remaining = 1 - ease(clamp((time - previous.contact) / .40));
          return sum + crashDistance(hazard.contact - previous.contact) * remaining;
        }, 0);
        const hit = roadHazard(hazard, z);
        return { id: hazard.id, kind: hazard.kind, lane: hazard.lane, z: z + correction, age: time - hazard.contact, hit };
      }) : [];
      const pair = venue.clubPair;
      let clubPair = null;
      if (reachesVenue && collisions.length < 3 && time >= pair.reveal) {
        const z = distanceAt(pair.contact, collisions) + playerDepth;
        const press = presses.get(pair.id);
        const jumped = press !== undefined && time >= press;
        const stunt = jumpAt(pair, time, press);
        if (jumped) {
          advanceLane(press);
          if (stunt) {
            const cross = ease(clamp((time - press) / (pair.contact - press)));
            stunt.lane = lane + (jumpTarget - lane) * cross;
          }
          lane = jumpTarget;
          dodge = null;
        }
        advanceLane(pair.contact);
        const readyAt = recoveryTime();
        const impact = time >= pair.contact && pair.contact >= readyAt;
        if (time >= pair.contact) report?.(pair, jumped);
        const hitLane = impact ? (dodge ? Math.sign(laneAt(dodge, pair.contact)) || lane : lane) : null;
        if (impact && !jumped) {
          collisions.push({ hazard: { ...pair, kind: 'punk', lane: hitLane }, z });
          lane = hitLane;
          dodge = null;
        } else if (!jumped && time >= Math.max(readyAt, pair.opens) &&
          time <= pair.closes && slideAt(dodge, time) >= 1) {
          cue = pair;
        }
        clubPair = { z, hitLane, age: time - pair.contact, jumpHit: impact && jumped, stunt };
      }
      advanceLane(venue.lineup);
      const exitLane = lane;
      if (reachesVenue && collisions.length < 3 && time >= venue.impact) {
        for (const [index, base] of venue.exitHoles.entries()) {
          resolveObstacle({ ...base, lane: index % 2 ? -exitLane : exitLane });
        }
      }
      const barriers = [];
      const gateHints = [];
      let barrierLocked = false;
      function resolveSpan(gate) {
        if (collisions.length >= 3 || time < gate.reveal) return null;
        const isBarrier = gate.kind === 'barrier';
        if (isBarrier && time >= gate.opens - laneChangeTime && time < gate.land) barrierLocked = true;
        advanceLane(gate.contact);
        const z = distanceAt(gate.contact, collisions) + playerDepth;
        const press = presses.get(gate.id);
        const readyAt = recoveryTime();
        const reactionDeadline = isBarrier ? gate.closes : gate.contact;
        const missed = time >= gate.contact && press === undefined && readyAt <= reactionDeadline;
        if (time >= gate.contact) report?.(gate, press !== undefined);
        if (missed) {
          lane = dodge ? Math.sign(laneAt(dodge, gate.contact)) || lane : lane;
          collisions.push({ hazard: { ...gate, lane }, z });
          dodge = null;
        } else if (press === undefined && time >= Math.max(readyAt, gate.opens) &&
          time <= gate.closes && slideAt(dodge, time) >= 1) {
          cue = { ...gate, lane };
        }
        const scene = { id: gate.id, reveal: gate.reveal, z, hit: missed, stunt: jumpAt(gate, time, press) };
        return scene;
      }

      const gate = resolveSpan(barrier);
      if (gate) barriers.push(gate);
      const southZ = distanceAt(barrier.contact, collisions) + playerDepth + south.pastGate;
      if (collisions.length < 3 && time >= south.carsReveal) {
        advanceLane(south.carsReveal);
        oncoming(south.cars, lane);
        if (time >= south.spawn) duel = duelAt(south);
        for (const obstacle of south.gates) {
          if (time < obstacle.reveal || collisions.length >= 3) break;
          if (duel?.encounter === south && duel.kicked) {
            const scene = resolveSpan(obstacle);
            if (scene) {
              const closure = ease(clamp((time - south.kick.contact - .06) / .50));
              barriers.push({ ...scene, closure });
            }
          } else {
            const z = distanceAt(obstacle.contact, collisions) + playerDepth;
            gateHints.push({ id: obstacle.id, reveal: obstacle.reveal, z, closure: 0 });
          }
        }
      }
      const spills = [];
      let spillStunt = null;
      for (const hazard of south.spills) {
        if (time < hazard.reveal || collisions.length >= 3) break;
        const both = hazard.kind === 'spill-jump';
        const z = distanceAt(hazard.contact, collisions) + playerDepth;
        advanceLane(hazard.pour);
        const occupied = dodge ? Math.sign(laneAt(dodge, Math.min(time, hazard.pour))) || lane : lane;
        if (both) {
          const scene = resolveSpan(hazard);
          spillStunt = scene?.stunt ?? null;
          spills.push({ ...hazard, z, lane: 0, hit: scene?.hit });
        } else {
          const aimed = { ...hazard, lane: occupied };
          spills.push({ ...aimed, z, hit: roadHazard(aimed, z) });
        }
      }
      const boostVisible = time >= south.boost.reveal;
      const boostAt = boostVisible && collisions.length < 3 ? boostCrossing(collisions) : Infinity;
      const boostAge = Math.max(0, time - boostAt);
      const boost = boostVisible ? {
        z: travel(south.boost.at) + playerDepth, length: south.boost.length, lanes: [-1, 1],
        active: time >= boostAt, age: boostAge, charge: clamp(boostAge / south.boost.acceleration),
      } : null;
      const motorDistance = at => distanceAt(at, collisions) + boostTravel(Math.max(0, at - boostAt)) - brakeTravel(at) - brakeTravel(at, departure) +
        (ramPress === undefined ? 0 : 14 * ease(clamp((at - ramPress) / .26)));
      let pursuitStop = Infinity;
      const raceDistance = at => {
        if (at <= departure.wipe) return motorDistance(at);
        const brakeTime = .30;
        const brakeAt = pickupAt + departure.rescue.stop - brakeTime;
        const runUntil = Math.min(at, pursuitStop);
        const age = runUntil - departure.wipe;
        const braking = clamp((runUntil - brakeAt) / brakeTime);
        const running = Math.max(0, Math.min(runUntil, brakeAt) - departure.run) + brakeTime * (braking - .5 * braking ** 2);
        return motorDistance(departure.wipe) + 99 * (1 - Math.exp(-age / .44)) + 37 * running;
      };
      const overtakes = [];
      for (const hazard of south.overtakes) {
        if (time < hazard.reveal || collisions.length >= 3) break;
        const z = raceDistance(hazard.contact) + playerDepth;
        const age = time - hazard.contact;
        const correction = collisions.reduce((sum, { hazard: previous }) => {
          if (previous.kind === 'overtake') return sum;
          const settling = 1 - ease(clamp((time - previous.contact) / .40));
          return sum + crashDistance(hazard.contact - previous.contact) * settling;
        }, 0);
        recordPass(hazard.contact + .12);
        const hit = roadHazard(hazard, z);
        overtakes.push({
          id: hazard.id, lane: hazard.lane, z: z + hazard.pace * age + correction, hit, age, variant: hazard.variant,
        });
      }

      let forestRider = null;
      let bounce = null;
      const driftEntry = forest.turnAt - forest.laneIn;
      const driftLocked = time >= driftEntry && time < forest.straightAt;
      let enteringLane = null;
      if (time >= driftEntry) {
        advanceLane(driftEntry);
        const from = dodge ? laneAt(dodge, driftEntry) : lane;
        if (time < forest.turnAt) enteringLane = from + (1 - from) * ease((time - driftEntry) / forest.laneIn);
        lane = 1;
        dodge = null;
      }

      function recordDrift(id, turn, falls) {
        if (falls.length || time >= turn.straightAt) {
          report?.({ id, contact: falls[0] ?? turn.straightAt }, !falls.length, 0, id);
        }
      }

      let balance = null;
      if (time >= forest.turnAt && collisions.length < 3) {
        const drift = balanceAt(time, driftTaps, recoveryTime(), 3 - collisions.length);
        recordDrift('forest-drift', forest, drift.falls);
        balance = drift.meter;
        for (const [index, contact] of drift.falls.entries()) {
          collisions.push({ hazard: { id: 'drift-' + collisions.length, telemetryId: 'forest-drift-fall-' + (index + 1), kind: 'drift', lane: 1, contact,
            recover: driftRules.recover }, z: raceDistance(contact) + playerDepth });
        }
      }
      const fallen = forest.rival;
      const fatalAt = collisions[2]?.hazard.contact ?? Infinity;
      if (time >= fallen.reveal && fatalAt > fallen.reveal) {
        const z = raceDistance(fallen.contact) + playerDepth;
        const age = time - fallen.fall;
        const hit = time >= fallen.contact && fatalAt > fallen.contact;
        const brakeTime = Math.min(0, Math.max(time, fallen.brake) - fallen.fall);
        const approach = age * 118 - brakeTime * 42 - 39 * brakeTime ** 2;
        const slide = 1 - (1 - clamp(age / .59)) ** 2;
        const onRoad = z - 64 + (age < 0 ? approach : slide * 64);
        const braking = clamp((time - fallen.brake) / (fallen.fall - fallen.brake));
        forestRider = { lane: 1, z: onRoad, landingZ: z, hit, age, braking, hitAge: time - fallen.contact };
        if (hit) {
          bounce = reboundAt(time - fallen.contact);
          recordPass(fallen.contact + .10);
        }
      }
      let rampLane = null;
      if (time >= city.rampAt) {
        advanceLane(city.rampAt);
        const from = dodge ? laneAt(dodge, city.rampAt) : lane;
        if (time < city.centeredAt) rampLane = from * (1 - ease(clamp((time - city.rampAt) / (city.centeredAt - city.rampAt))));
        lane = 0;
        dodge = null;
      }

      const patrols = [];
      let patrolNotice = null;
      for (const [index, patrol] of city.patrols.entries()) {
        if (time < patrol.reveal || collisions.length >= 3) break;
        advanceLane(patrol.aim);
        const hazard = { ...patrol, lane, away: -lane || 1 };
        const lateral = dodge ? laneAt(dodge, Math.min(time, patrol.aim)) : lane;
        const z = raceDistance(patrol.contact) + playerDepth;
        const hit = roadHazard(hazard, z);
        if (time >= patrol.aim - .12 && time < patrol.contact && time < (presses.get(hazard.id) ?? Infinity)) patrolNotice = 'front';
        patrols.push({ id: hazard.id, lane: lateral, target: hazard.lane, z, age: time - hazard.contact,
          hit, phase: index * .094 });
      }
      const { spikes, exit } = city;
      let strip = null;
      let cityRider = null;
      let spikeStunt = null;
      let ram = null;
      let carLane = -1;
      if (time >= spikes.riderReveal && collisions.length < 3) {
        advanceLane(spikes.aim);
        const approachLane = lane;
        const carSide = -approachLane || -1;
        const stripZ = raceDistance(spikes.cross) + playerDepth;
        const riderZ = raceDistance(spikes.takeoff) + playerDepth;
        const age = time - spikes.fall;
        const riderDepth = age < 0 ? stripZ + age * 106 : stripZ + (riderZ - stripZ) * ease(clamp(age / .34));
        cityRider = { lane: approachLane, bikeSide: approachLane || 1, fallZ: stripZ, z: riderDepth, landingZ: riderZ,
          age, emphasis: true, braking: clamp((time - spikes.fall + .22) / .22),
          hit: time >= spikes.takeoff, hitAge: time - spikes.takeoff };
        if (time >= spikes.drop) {
          const progress = clamp((time - spikes.drop) / .32);
          strip = { z: stripZ, side: carSide, frame: Math.min(2, Math.floor(progress * 3)), progress, emphasis: true };
          if (time >= spikes.drop + .14 && time < spikes.takeoff) patrolNotice = time < spikes.fall ? 'spikes' : 'fallen';
        }
        if (time >= spikes.carReveal) {
          const releaseZ = stripZ + 27;
          const aheadAtDrop = releaseZ - raceDistance(spikes.drop) - playerDepth;
          const approaching = ease(clamp((time - spikes.carReveal) / (spikes.drop - spikes.carReveal)));
          const release = clamp((time - spikes.drop) / (spikes.land - spikes.drop));
          const holdZ = raceDistance(spikes.land) + playerDepth + 22;
          const ahead = time < spikes.drop ? 371 + (aheadAtDrop - 371) * approaching
            : Math.max(22, releaseZ + (holdZ - releaseZ) * release - raceDistance(time) - playerDepth);
          const crossover = ease(clamp((time - spikes.fall) / (spikes.land - spikes.fall)));
          carLane = carSide + (-1 - carSide) * crossover;
          ram = { id: 'city-patrol-ahead', lane: carLane, ahead, phase: .04, braking: 0 };
        }
        if (time >= spikes.takeoff && time < spikes.land) {
          const jump = clamp((time - spikes.takeoff) / (spikes.land - spikes.takeoff));
          spikeStunt = { kind: 'spikes', lift: 31 * 4 * jump * (1 - jump), pitch: -.21 + .36 * jump, airborne: true };
          rampLane = approachLane + (1 - approachLane) * ease(jump);
        }
        if (time >= spikes.land) {
          lane = 1;
          dodge = null;
        }
        recordPass(spikes.takeoff + .10);
      }

      const surgeAge = time - (ramPress ?? Infinity);
      const surge = surgeAge >= 0 ? Math.sin(Math.PI * clamp(surgeAge / .53)) : 0;
      const attacks = [city.ram, ...city.brakes];
      for (const attack of attacks) {
        if (time < attack.reveal || collisions.length >= 3) break;
        advanceLane(attack.aim);
        const hazard = { ...attack, lane, away: -lane || 1, shove: lane || -1 };
        const hit = roadHazard(hazard, raceDistance(attack.contact) + playerDepth);
        const sideRam = attack === city.ram;
        const press = presses.get(hazard.id);
        ram = patrolAttackPose(time, hazard, carLane, hit, sideRam ? press : undefined);
        carLane = sideRam ? hazard.away : hazard.lane;
        if (time >= attack.aim - .14 && time < attack.contact && time < (press ?? Infinity)) {
          patrolNotice = sideRam ? 'ram' : 'brake';
        }
      }
      if (ram && time >= city.pass.aim && collisions.length < 3) {
        advanceLane(city.pass.aim);
        const pass = city.pass;
        const advance = ease(clamp((time - pass.aim) / (pass.at - pass.aim)));
        const yielding = ease(clamp((time - pass.aim) / .26));
        const fallBack = clamp((time - pass.at) / (pass.clear - pass.at));
        const roadside = -lane || 1;
        const slowing = clamp((time - pass.clear) / (pass.stop - pass.clear));
        const stopZ = raceDistance(exit.rampAt) - 9;
        const clearZ = raceDistance(pass.clear) - 42;
        const carZ = clearZ + (stopZ - clearZ) * (1 - (1 - slowing) ** 2);
        const roadEdge = roadside * (1.05 + .92 * ease(clamp((time - pass.at) / .56)));
        ram = { ...ram, lane: carLane + (roadEdge - carLane) * yielding,
          ahead: time < pass.clear ? 64 * (1 - advance) - 42 * fallBack : carZ - raceDistance(time),
          parked: time >= pass.stop,
          braking: clamp((time - pass.clear + .08) / .12) * (1 - clamp((time - pass.stop) / .24)) };
        if (time >= pass.at && time < pass.clear + .48) patrolNotice = 'passed';
      }
      if (time >= exit.rampAt) {
        advanceLane(exit.rampAt);
        const from = dodge ? laneAt(dodge, exit.rampAt) : lane;
        if (time < exit.centeredAt) rampLane = from * (1 - ease(clamp((time - exit.rampAt) / (exit.centeredAt - exit.rampAt))));
        lane = 0;
        dodge = null;
      }
      const debris = [];
      let escape = null;
      let foot = null;
      let finalRival = null;
      let ambush = null;
      let rescue = null;
      let exitStrips = [];
      let woodsLane = lane;
      if (time >= departure.reveal && collisions.length < 3) {
        for (const [index, item] of departure.throws.entries()) {
          if (time < item.toss || collisions.length >= 3) break;
          advanceLane(item.aim);
          const hazard = { ...item, lane, away: -lane || 1 };
          const z = raceDistance(item.contact) + playerDepth;
          const hit = roadHazard(hazard, z);
          const launchZ = raceDistance(item.toss) + playerDepth + woodsAhead(item.toss);
          debris.push({ ...hazard, z, launchZ, hit, index, progress: clamp((time - item.toss) / .40) });
        }
        advanceLane(departure.turnAt);
        woodsLane = lane;
        if (time >= departure.turnAt && collisions.length < 3) {
          const drift = balanceAt(time, driftTaps, recoveryTime(), 3 - collisions.length, departure);
          recordDrift('departure-drift', departure, drift.falls);
          balance = drift.meter;
          for (const [index, contact] of drift.falls.entries()) {
            collisions.push({ hazard: { id: 'drift-' + collisions.length, telemetryId: 'departure-drift-fall-' + (index + 1), kind: 'drift', lane, contact,
              recover: driftRules.recover }, z: raceDistance(contact) + playerDepth });
          }
        }
        if (time < departure.wipe + .55) {
          const throwing = departure.throws.map(item => item.toss)
            .find(toss => time >= toss - .20 && time < toss + .29);
          finalRival = { lane: -(woodsLane || 1), ahead: woodsAhead(time),
            pose: throwing === undefined ? 'ride' : time < throwing ? 'windup' : 'strike' };
        }
        if (time >= departure.ambushReveal && collisions.length < 3) {
          const z = raceDistance(departure.wipe) + playerDepth - 12;
          const leave = ease(clamp((time - departure.wipe - .12) / .95));
          ambush = { z: z + 128 * leave, x: -72 + 44 * leave, behind: time > departure.wipe + .38,
            deploying: time >= departure.finalThrow && time <= departure.finalThrow + .51 };
        }
        if (time >= departure.finalThrow && collisions.length < 3) {
          const drop = clamp((time - departure.finalThrow) / .45);
          const trapZ = raceDistance(departure.wipe) + playerDepth;
          exitStrips = [-1, 1].map(side => ({ side, frame: Math.min(2, Math.floor(drop * 3)), progress: drop,
            z: trapZ + (side < 0 ? 5 : 0) - 12 * (1 - drop), x: -58 + (56 * side + 58) * ease(drop), width: 52 }));
          if (ambush?.deploying) patrolNotice = 'ambush';
          if (time >= departure.wipe) {
            const phase = time < departure.touchDown ? 'flight' : time < departure.run ? 'rise' : 'run';
            const cycle = Math.max(0, time - departure.run) * 11;
            const approach = ease(clamp((time - departure.approach) / (departure.clearing - departure.approach)));
            foot = { phase, age: time - departure.wipe, side: woodsLane || 1, pace: time >= departure.run ? 1 : 0,
              stride: Math.floor(cycle) % 4, lift: phase === 'run' ? 1.3 * (1 - Math.cos(Math.PI * cycle)) : 0, approach };
            escape = escapeAt(time, escapeTaps);
            if (escape?.caught) pursuitStop = escape.catchAt;
            if (escape?.caught || escape?.safe) {
              report?.({ id: 'foot-escape', contact: escape.catchAt ?? escape.arrivedAt }, escape.safe, 0, 'foot-escape');
            }
            rescue = rescueAt(time, escape, foot.side, ignitionTaps);
            if (rescue?.ready || rescue?.failed) {
              report?.({ id: 'rescue-ignition', contact: rescue.launchTime ?? ignitionDeadline }, rescue.ready, 0, 'rescue-ignition');
            }
            if (rescue?.age >= departure.rescue.stop - .30) {
              const stride = 1 - clamp((rescue.age - departure.rescue.stop + .30) / .30);
              foot = { ...foot, pace: stride, lift: foot.lift * stride };
            }
          }
        }
      }
      advanceLane(time);
      const barrierStunt = barriers.find(obstacle => obstacle.stunt)?.stunt ?? null;

      const lastHit = collisions.at(-1);
      const singerZ = distanceAt(venue.vocal, collisions) + playerDepth;
      const launchZ = distanceAt(venue.launch, collisions) + playerDepth;
      const stageZ = distanceAt(venue.impact, collisions) + playerDepth;
      const cannotRide = collisions.length >= 3;
      const crash = lastHit ? crashAt(time, lastHit, cannotRide) : null;
      if (crash?.id.startsWith('city-') && crash.age < .62) patrolNotice = 'hit';
      const slide = slideAt(dodge, time);
      const progressLane = rampLane ?? enteringLane ?? (clubPair?.stunt ? clubPair.stunt.lane : dodge && slide < 1 ? laneAt(dodge, time) : lane);
      const cityCentered = time >= city.rampAt && lane === 0;
      const cityLock = (time >= city.rampAt && time < city.land + .24) ||
        (time >= spikes.aim && time < spikes.land) || (time >= exit.rampAt && time < exit.land + .24);
      const cityStunt = !cannotRide ? cityJumpAt(time) ?? spikeStunt ?? cityJumpAt(time, exit, 'exit') : null;
      const inVenue = reachesVenue && time >= venue.at && time < venue.exit;
      const finale = inVenue && time >= venue.lineup && collisions.length < 3 ? stageRun(time) : null;
      const exiting = reachesVenue && collisions.length < 3 && time >= venue.exit && time < venue.exit + .20;
      const lineUp = finale ? 1 - ease(clamp((time - venue.lineup) / (venue.launch - venue.lineup))) : 1;
      const exitSteer = exiting ? ease(clamp((time - venue.exit) / .20)) : 1;
      const alignment = lineUp * exitSteer;
      const movingLane = alignment === 0 ? 0 : progressLane * alignment;
      const patrolLock = (time >= city.pass.aim && time < city.pass.clear) ||
        city.patrols.some(hazard => time >= hazard.aim && time < hazard.contact + .18) ||
        attacks.some(hazard => time >= hazard.aim && time < hazard.contact);
      const departureLock = (time >= departure.turnAt && time < departure.straightAt) ||
        time >= departure.finalThrow || departure.throws.some(hazard => time >= hazard.aim && time < hazard.contact);
      const canChangeLane = collisions.length < 3 && time >= recoveryTime() && slide >= 1 &&
        (!dodge?.hazard || time >= dodge.hazard.contact) && !duel?.chainSequence && !duel?.kickSequence &&
        !finale && !exiting && !barrierLocked && !driftLocked && !cityLock && !patrolLock && !departureLock && !spillStunt && !bounce && !clubPair?.stunt;
      let rival = null;
      if (duel && !duel.kicked && !duel.hitRival && collisions.length < 3) {
        const trafficApproaching = time >= duel.encounter.trafficReveal;
        const target = trafficApproaching ? duel.trafficLane
          : duel.chainSequence ? duel.chainLane : duel.kickSequence ? duel.kickLane : movingLane;
        const gap = !trafficApproaching && dodge && !dodge.hazard
          ? 37 * Math.sin(Math.PI * clamp((time - dodge.press) / .45)) : 0;
        rival = rivalAt(time, target, duel.chainHit, duel.closingIn, gap, duel.encounter);
      }
      const distance = raceDistance(time);
      const defeat = cannotRide ? defeatAt(crash, distance) : null;
      const addedSpeed = south.boost.gain * (boost?.charge ?? 0);
      const pace = Math.max(0, Math.min(1 + south.boost.gain, (raceDistance(time + .02) - distance) / 3.42));
      const roadSpeed = lastHit || time >= forest.turnAt ? Math.round(120 * pace) : Math.round(speed(time) * (1 + addedSpeed));
      const roomPace = 1 - (1 - venue.scale) * ease(clamp((time - venue.at) / .36));
      const kmh = foot ? Math.round((escape?.caught ? 0 : 12 + (escape?.value ?? .80) * 11) * foot.pace)
        : Math.round(roadSpeed * (inVenue ? roomPace : 1) * (1 - (defeat?.drop ?? 0)));
      const winterZ = travel(south.winterAt);
      const cameraZ = defeat?.cameraZ ?? distance;
      const forestZ = woodlandDepth(forest.entry);
      const turnZ = woodlandDepth(forest.turnAt);
      const straightZ = woodlandDepth(forest.straightAt);
      const turn = time < departure.turnAt ? forest : departure;
      const drift = ease(clamp(Math.min((time - turn.turnAt) / .86, (turn.straightAt + .65 - time) / .65)));
      const lean = drift ? -.83 * drift : 0;
      const smoke = [];
      if (time >= turn.turnAt && time <= turn.straightAt + 1.12 && !cannotRide) {
        const lastPuff = Math.floor(time / .048);
        for (let i = lastPuff - 8; i <= lastPuff; i++) {
          const born = i * .048;
          if (born < turn.turnAt || born > turn.straightAt + .65) continue;
          if (lastHit && born >= lastHit.hazard.contact && born < recoveryTime()) continue;
          if (forestRider?.hit && reboundAt(born - fallen.contact)?.lift > 2) continue;
          const pressure = ease(clamp(Math.min((born - turn.turnAt) / .86, (turn.straightAt + .65 - born) / .65)));
          if (pressure < .05) continue;
          const centering = ease(clamp((born - city.rampAt) / (city.centeredAt - city.rampAt)));
          const sourceLane = turn === departure ? woodsLane
            : (born < forest.straightAt ? 1 : dodge ? laneAt(dodge, born) : lane) * (1 - centering);
          smoke.push({ z: raceDistance(born) + playerDepth - 3, x: sourceLane * 30, age: time - born, pressure });
        }
      }
      const woodland = { z: forestZ, turnZ, straightZ, inside: cameraZ >= forestZ, lean, rider: forestRider, bounce, smoke,
        balance, driftLocked: driftLocked || (time >= departure.turnAt && time < departure.straightAt),
        secondTurnZ: raceDistance(departure.turnAt), secondStraightZ: raceDistance(departure.straightAt) };
      const downtown = { rampZ: raceDistance(city.rampAt) + playerDepth,
        edgeZ: raceDistance(city.launch) + playerDepth, bankZ: raceDistance(city.land) + playerDepth,
        centered: cityCentered, lock: cityLock, stunt: cityStunt, ram, notice: patrolNotice, rider: cityRider, spikes: strip, surge,
        headOnClear: dodge?.hazard?.patrol
          ? Math.sign(dodge.to - dodge.from) * slide * (1 - ease(clamp((time - dodge.hazard.contact - .10) / .19))) : 0,
        exit: { rampZ: raceDistance(exit.rampAt) + playerDepth, edgeZ: raceDistance(exit.launch) + playerDepth,
          bankZ: raceDistance(exit.land) + playerDepth, crest: exit.crest },
        patrols: patrols.map(vehicle => ({ ...vehicle, ahead: vehicle.z - distance - playerDepth - vehicle.age * 142 })) };
      const district = cameraZ >= southZ && cameraZ < winterZ ? 'south' : 'winter';
      let breath = null;
      if (withBreath && district === 'winter' && !inVenue && time >= breathTiming.first &&
        (time < venue.at - .50 || time >= venue.exit)) {
        const backInWinter = cameraZ >= winterZ;
        const start = backInWinter ? south.winterAt + .90 : breathTiming.first;
        const cycle = Math.floor((time - start) / breathTiming.interval);
        let release = start + cycle * breathTiming.interval;
        if (backInWinter && lastHit) {
          const { contact, recover } = lastHit.hazard;
          if (contact <= release && release < contact + recover + .42) release = contact + recover + .46;
        }
        const age = time - release;
        if (cycle >= 0 && age >= 0 && age < breathTiming.lifetime) {
          const source = at(release, false);
          if (source.district === 'winter' && !source.venue.inside && !source.crash && !source.barrierStunt && source.kmh > 18 &&
            (release < venue.at - .50 || release >= venue.exit)) {
            const drift = 171 * source.kmh / 120 * age * (1 - .25 * age);
            breath = { age, lane: source.lane, z: source.distance + playerDepth + drift };
          }
        }
      }
      const carAge = time - contact;
      const carCrashed = collisions[0]?.hazard.kind === 'car';
      const carAhead = travel(contact) - travel(time) - carAge * 142;
      const lateCars = incoming.map(({ hazard, z, crashed, variant }) => ({
        id: hazard.id, lane: hazard.lane, age: time - hazard.contact, crashed, variant,
        ahead: z - distance - playerDepth - (time - hazard.contact) * 142,
      }));
      let engine = engineAt(carAhead, carAge, movingLane, car.lane, carCrashed);
      for (const vehicle of lateCars) {
        const sound = engineAt(vehicle.ahead, vehicle.age, movingLane, vehicle.lane, vehicle.crashed);
        if (sound.gain > engine.gain) engine = sound;
      }
      const cameraLane = crash && crash.phase !== 'respawn'
        ? crash.lane + (crash.riderLane - crash.lane) * (1 - ease(clamp((crash.age - crash.hideAge) / (crash.returnAge - crash.hideAge))))
        : movingLane;
      const clearingZ = motorDistance(departure.wipe) + 99 + 37 * (departure.clearing - departure.run);
      const hearts = 3 - collisions.length;
      const launchTime = rescue?.launchTime;
      const getaway = rescue?.ready ? bikeDrive(time - launchTime,
        raceDistance(launchTime), hearts, getawayChanges, rescue.side, tailAt(launchTime, escape),
        { launchTime, duckAt: (presses.get(shockCue.id) ?? -Infinity) - launchTime,
          snatchAt: (presses.get(snatchCue.id) ?? -Infinity) - launchTime,
          plantedAt: (presses.get(getawayFinale.attachCue.id) ?? Infinity) - launchTime,
          restartTaps: restartTaps.map(tap => tap - launchTime),
          callTimes: assistanceCues.map(cue => (presses.get(cue.id) ?? Infinity) - launchTime),
          metroJumpAt: (presses.get('getaway-metro-barrier') ?? Infinity) - launchTime,
          woodsJumpAt: (presses.get(woodsBarrier.id) ?? Infinity) - launchTime,
          observe: report && ((hazard, clear, damage, zone, healthAfter) =>
            report({ ...hazard, contact: launchTime + hazard.contact }, clear, damage, zone, healthAfter)),
        }) : null;
      if (report) {
        for (const [index, { hazard }] of collisions.entries()) report(hazard, false, 1, undefined, 2-index);
        for (const [id, landing, section] of [
          ['forest-rival-jump', forest.rival.land, 'forest-drift'], ['city-entry-jump', city.land, 'city-entry-jump'],
          ['city-spike-jump', spikes.land, 'city-patrol'], ['bridge-jump', exit.land, 'bridge-jump'],
        ]) {
          if (landing <= time && landing < (collisions[2]?.hazard.contact ?? Infinity)) {
            report({ id, contact: landing }, true, 0, section);
          }
        }
      }
      const finalePlace = getaway?.finale;
      if (finalePlace && finalePlace.placeSince !== null) {
        place = finalePlace.place;
        placeSince = time - finalePlace.age + finalePlace.placeSince;
      }
      const getawayCaught = getaway?.finale?.caught ?? getaway?.caught;
      const busted = escape?.caught ? { age: time - escape.catchAt, side: foot.side, foot: true, cause: 'foot-escape' }
        : rescue?.failed ? { age: time - ignitionDeadline, side: rescue.side, foot: false, cause: 'rescue-ignition' }
        : getawayCaught
          ? { ...getawayCaught, side: Math.sign(getaway.lane) || rescue.side, foot: false, finaleCaught: true }
          : null;
      const roadMerge = getaway?.merge ?? 0;
      if (getaway) cue = getaway.cue;
      return {
        lane: getaway?.lane ?? movingLane, cameraLane: cameraLane + ((getaway?.lane ?? cameraLane) - cameraLane) * roadMerge,
        distance: getaway?.distance ?? distance, kmh: getaway?.kmh ?? kmh,
        place, placeSince, boost, overtakes, woodland, city: downtown, getaway, busted,
        departure: { bridge: { ...downtown.exit, open: bridgeOpen(time) }, debris, rival: finalRival, ambush, rescue,
          strips: exitStrips, foot, escape, tail: getaway?.tail ?? (cannotRide ? null : tailAt(time, escape)),
          clearingZ, clearingSide: woodsLane || 1 },
        district, southZ, winterZ, breath, crash, defeat: getaway?.hearts === 0 && getaway.impact ? getawayDefeat(getaway) : defeat,
        holes, barrier: gate, barriers, gateHints, barrierLocked, barrierStunt, spills, spillStunt,
        lean: (duel?.duck ?? 0) * .74, evade: duel?.duck ?? 0, rival,
        rivalCrash: duel?.rivalCrash ?? null,
        closingIn: duel?.playerClosing ?? 0, kick: duel?.strike ?? null, cannotRide,
        carLane: car.lane, carCrashed, carAhead, lateCars,
        engine: getaway ? { gain: 0, rate: 1 } : engine,
        venue: {
          inside: inVenue, visible: reachesVenue && time >= venue.reveal && time < venue.at,
          z: venueZ, stageZ, singerZ, launchZ, props: pubProps, pair: inVenue ? clubPair : null, finale,
        },
        hearts: getaway?.hearts ?? hearts,
        dash: (dodge?.hazard ? 4 : 1.7) * slide * (1 - slide),
        dashDirection: dodge ? Math.sign((dodge.to ?? -dodge.from) - dodge.from) : 0,
        trail: dodge?.hazard && time < dodge.press + dodge.duration + .115
          ? [.11, .073, .037].map(delay => laneAt(dodge, time - delay)) : [],
        canChangeLane,
        cue,
        prompt: cue !== null,
        promptLane: !cue || cue.kind === 'barrier' || cue.kind === 'club-jump' || cue.kind === 'spill-jump'
          ? 0 : cue.kind === 'chain' ? cue.lane : cue.away ?? -cue.lane,
      };
    }

    return { at, tap };
  }

  const exported = { contact, potholes, chain, kick, traffic, venue, barrier, south, forest, city, departure,
    playerDepth, createRide, speed, travel, bikeDrive, getawayFinaleAt,
    getawayFatalCrashDuration, ignitionAt, ignitionDeadline, roadZone };
  if (typeof module !== 'undefined') module.exports = exported;
  else window.Level4Ride = exported;
})();
