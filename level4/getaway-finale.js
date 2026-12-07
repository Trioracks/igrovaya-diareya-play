(() => {
  const clamp = value => Math.max(0, Math.min(1, value));
  const ease = value => value * value * (3 - 2 * value);
  const mix = (from, to, p) => from + (to - from) * p;
  function rearHeadlightPower(distance) {
    const proximity = 1 - clamp(distance / 240);
    return proximity ** 2.7 * ease(clamp((distance + 32) / 32));
  }

  function pursuitHeadlights(motion) {
    const { getaway, departure } = motion;
    const tail = departure.tail;
    const sources = tail?.visible ? tail.patrols.filter(patrol => !patrol.kind) : [];
    if (getaway?.officer) sources.push(getaway.officer);
    const rival = getaway?.finale?.rearLamp;
    if (rival) sources.push(rival);
    const cityPatrol = motion.city.ram;
    if (cityPatrol && !cityPatrol.parked) sources.push({ lane: cityPatrol.lane, distance: -cityPatrol.ahead });
    return sources.flatMap(source => {
      if (source.wreckAge != null || source.halted || source.carHitAge >= 0) return [];
      const fade = source.stunAge >= 0 ? 1 - ease(clamp(source.stunAge / .43)) : 1;
      const power = rearHeadlightPower(source.distance) * fade * (source.lampFade ?? 1);
      return power > .003 ? [{ lane: source.lane, power, distance: source.distance }] : [];
    });
  }
  const crashHide = .88;
  const crashReturn = 1.04;
  const crashProtection = 1.50;

  function crashCourse(position, initialHearts, previousImpact, report) {
    const hits = [];
    let hearts = initialHearts;
    const lastImpact = () => hits.at(-1) ?? previousImpact;
    function positionAt(at) {
      const impact = hits.findLast(hit => hit.contact <= at)
        ?? (previousImpact?.contact <= at ? previousImpact : null);
      if (!impact) return position(at);
      const respawnAt = impact.contact + crashReturn;
      return at < respawnAt || (!hearts && impact === lastImpact()) ? impact.riderLane : position(at, respawnAt);
    }

    function hit(hazard, unavoidable = false, protection = crashProtection) {
      if (!hearts) return;
      const protectedNow = hazard.contact < (lastImpact()?.contact ?? -Infinity) + crashReturn + protection;
      if (protectedNow && !report) return;
      const riderLane = hazard.riderLane ?? positionAt(hazard.contact);
      const cleared = !unavoidable && riderLane * hazard.lane <= .05;
      const damage = cleared || protectedNow ? 0 : 1;
      report?.(hazard, cleared, damage, hazard.zone, hearts-damage);
      if (!damage) return;
      hits.push({ ...hazard, riderLane });
      hearts--;
    }

    function state(age) {
      const impact = lastImpact();
      const bump = impact ? age - impact.contact : Infinity;
      const respawnAt = impact && hearts ? impact.contact + crashReturn : -Infinity;
      return {
        hearts, impact, bump, respawnAt,
        crashing: Boolean(impact && (!hearts || bump < crashHide)),
        hidden: Boolean(hearts && bump >= crashHide && bump < crashReturn),
        invulnerable: Boolean(hearts && bump >= crashReturn && bump < crashReturn + crashProtection),
      };
    }

    function fatal(hazard) {
      if (!hearts) return;
      report?.(hazard, false, hearts, hazard.zone, 0);
      hits.push({ ...hazard, riderLane: positionAt(hazard.contact) });
      hearts = 0;
    }

    return { hits, hit, fatal, positionAt, state };
  }
  const metroSpeed = 173;
  const barrierDistance = 201.24;
  const entranceDistance = 318.24;
  const stairLength = 429.2;
  const platformLength = 844.8;
  const timing = {
    rivalReveal: 2.04, fallBack: 10.94, ramStart: 17.66, ram: 18.78, match: 20.24,
    attach: .60, braking: 1.24, restartDelay: .16, boostWindow: 2.20, runUp: 1.12, flight: 1.24,
    metroBarrier: barrierDistance / metroSpeed, metroEnter: entranceDistance / metroSpeed,
    metroRide: stairLength / metroSpeed, platformRide: platformLength / metroSpeed,
    exitRide: stairLength / metroSpeed, exitRunout: 12.26,
  };
  timing.metroExit = timing.metroEnter + timing.metroRide + timing.platformRide;
  const attachCue = { id: 'getaway-charge', kind: 'plant-charge', opens: timing.match, closes: timing.match + 4.40 };
  const regearPresses = 3;
  const rolling = 388.8;
  const matching = 255;
  const brakeIn = 1.20;
  const brakeStart = timing.match - brakeIn;
  const stairTread = 6;
  const wheelbase = 4;
  const stairDustAge = .32;
  const railContactDelay = .084;
  const trainLength = 59;
  const trainGap = 3;
  const trainCars = 3;
  const surfaceTraffic = [[.57, 119], [1.32, 132], [2.08, 113], [3.76, 118], [5.20, 125], [6.43, 111], [7.85, 128]];
  const streetRivalDelay = 1;
  const dynamiteBeats = [5, 12, 19, 26];
  const airfieldBombBeats = [2, 7, 14, 19];
  const makarevichHearts = 3;
  const lastSlabTime = 1.33;
  const baseGatePassAge = 1.46;
  const bossCommitBeats = [1, 1.25, 1.5];
  const airfieldCommitBeats = [1.5, 1, 1.25];
  const bossCommitTurn = .24;
  const bossCommitHold = .72;
  const airfieldRoundSpacing = .08;
  const airfieldRounds = 10;
  const airfieldCycle = 12;
  const bossCallTiming = { refill: .46, phone: .82, speaks: 1.04, quiet: 2.64, lowers: 2.76, turnForward: 3.04, end: 4.30 };
  const bossCallSyllables = [
    [.02, 3, 1.03], [.18, 4, 1.12],
    [.50, 4, .94], [.65, 2, 1.08], [.85, 3, 1.02], [1.01, 2, .95], [1.16, 4, .90], [1.32, 2, .86],
  ];
  const streetDynamiteFuse = .79;
  const streetDynamiteFall = .40;
  const streetSlabFlight = .50;
  const streetRivalLead = 104;
  const streetRivalCruise = 188;
  const streetRivalBoost = 157;
  const streetRivalEaseOff = 100;
  const streetRivalRise = .62;
  const streetRivalReleaseAt = .90;
  const streetRivalRelease = .88;
  const songBeat = .36596;
  const firstSongBeat = .18349;
  const beatAtOrAfter = time => firstSongBeat + Math.ceil((time - firstSongBeat) / songBeat) * songBeat;
  // Offsets are measured along the route, so changing speed preserves the positions of obstacles.
  const handrails = [[8.88,34.78], [102.12,133.94], [209.42,240.50], [301.92,331.52]];
  const pedestrians = [[92.80,1], [180.56,-1], [284.16,1], [383.32,-1]];
  // Leave time for one more steer after a rebound off the first uphill rail.
  const exitPedestrians = [[93.52,1], ...pedestrians.slice(1)];
  const pillars = [[28.80,97.92], [176.64,241.92], [318.72,385.92], [463.68,532.80], [619.20,685.44], [763.20,817.92]];
  const platformPedestrians = [[152.64,1], [297.60,-1], [442.56,1], [592.32,-1], [741.12,1]];
  const stairFloor = (z, entrance) => -1.32 * Math.max(0, Math.floor((z - entrance) / stairTread));
  function metroFloor(z, metro) {
    const floor = stairFloor(Math.min(z, metro.platform?.z ?? metro.z + stairLength), metro.z);
    const exit = metro.exit;
    return exit ? floor - stairFloor(Math.min(z, exit.topZ), exit.stairsZ) : floor;
  }
  function trainSoundAt({ side, direction, z, cars = trainCars, velocity }, listenerZ) {
    const tail = z - direction * (cars * trainLength + (cars - 1) * trainGap);
    const front = Math.min(z, tail);
    const back = Math.max(z, tail);
    const gap = Math.max(front - listenerZ, listenerZ - back, 0);
    const proximity = clamp(1 - gap / (direction < 0 ? 340 : 245));
    const rolling = velocity === undefined ? 1 : clamp(Math.abs(velocity) / 122);
    const gain = proximity ** 1.65 * (.32 + .68 * rolling);
    const passing = clamp(.5 + direction * ((front + back) * .5 - listenerZ) / 235);
    return {
      gain,
      pan: side * (.48 + proximity * .43),
      pitch: ((direction < 0 ? 1.14 : 1.01) - passing * .23) * (.44 + .56 * rolling),
      tone: 240 + 2860 * gain,
    };
  }
  function barrierStunt(time, contact, pressedAt) {
    const start = Math.max(pressedAt, contact - .40);
    const end = contact + .48;
    if (time < start || time >= end) return null;
    const progress = (time - start) / (end - start);
    return {
      progress, lift: 29 * Math.sin(Math.PI * progress),
      duck: ease(clamp((time - start) / .16)) * ease(clamp((end - time) / .28)),
    };
  }
  const oncomingClosing = rolling + 170;
  const warningLead = .61;
  const chaseGap = 61;
  const rearGap = 94;
  const ramGap = 4;
  const matchGap = 12;
  const dropDuration = .86;
  const events = [
    [1.05, 'oncoming-car', 1], [1.94, 'oncoming-car', -1],
    [2.68, 'pothole', 1], [3.37, 'rival-debris'], [4.07, 'oncoming-car', 1], [4.77, 'rival-debris'],
    [5.47, 'pothole', 1], [6.17, 'rival-debris'], [6.87, 'pothole', -1], [7.57, 'rival-debris'],
    [8.27, 'oncoming-car', -1], [8.97, 'rival-debris'], [9.67, 'pothole', -1], [10.37, 'rival-debris'],
    [13.10, 'rear-shot'], [14.43, 'rear-shot'], [15.78, 'rear-shot'], [timing.ram, 'rear-ram'],
  ];
  const leadGap = time => mix(526, chaseGap, ease(clamp((time - timing.rivalReveal) / 4.18)));
  // Invert smoothstep to announce each pass at the instant the gap crosses zero.
  const crossing = (front, back) => .5 - Math.sin(Math.asin(1 - 2 * front / (front + back)) / 3);
  const passAt = timing.fallBack + dropDuration * crossing(chaseGap, rearGap);
  const brakeWarning = timing.fallBack - .32;
  const brakeContact = timing.fallBack + dropDuration * crossing(chaseGap - 6, rearGap + 6);
  const dropProgress = time => ease(clamp((time - timing.fallBack) / dropDuration));
  const dropGap = time => mix(leadGap(time), -rearGap, dropProgress(time));
  const courseEvents = [...events, [brakeContact, 'rival-brake']].map(([contact, kind, side], index) =>
    ({ contact, kind, side, index })).sort((a, b) => a.contact - b.contact);
  const retakeAt = mix(timing.ram, timing.match, crossing(ramGap, matchGap));

  function rivalLeadLaneAt(entryLane, time) {
    let lane = .72 * entryLane;
    for (const [contact, kind, side] of events) {
      if ((kind !== 'pothole' && kind !== 'oncoming-car') || contact < timing.rivalReveal) continue;
      const velocity = kind === 'oncoming-car' ? oncomingClosing : rolling;
      const pass = contact - leadGap(contact) / velocity;
      lane = mix(lane, -.87 * side * entryLane, ease(clamp((time - pass + .39) / .34)));
    }
    return lane;
  }

  function brakeTrail(time, origin, depth, laneAt) {
    const smoke = [];
    for (let i = 0, emit = brakeWarning + .035; emit < passAt; i++, emit += .035) {
      const age = time - emit;
      if (age < 0 || age > .36) continue;
      smoke.push({
        x: laneAt(emit) * 30 + (i % 2 ? -1 : 1) * (1.3 + age * 10),
        z: origin + chaseTravel(emit) + depth + dropGap(emit) - 3 + age * 45,
        age, frame: i % 4,
      });
    }
    return smoke;
  }

  function racePlace(time, jumpAt = Infinity) {
    if (time >= jumpAt) return { place: 2, placeSince: jumpAt };
    if (time >= retakeAt) return { place: 3, placeSince: retakeAt };
    if (time >= passAt) return { place: 2, placeSince: passAt };
    return { place: 3, placeSince: null };
  }

  function chaseTravel(age) {
    const slowing = Math.min(brakeIn, Math.max(0, age - brakeStart));
    return rolling * Math.min(age, brakeStart) +
      slowing * (rolling - (rolling - matching) * slowing / (2 * brakeIn)) +
      matching * Math.max(0, age - timing.match);
  }

  function restartGauge(age, opened, taps) {
    const pressure = .09;
    let value = 0;
    let previous = opened;
    for (const tap of taps) {
      if (tap > age) break;
      value = clamp(value - (tap - previous) * pressure + 1.20 / regearPresses);
      if (value === 1) return { value, ready: tap };
      previous = tap;
    }
    return { value: clamp(value - (age - previous) * pressure), ready: null };
  }

  function wheelDust(age, observed, enters, start, position, damage) {
    if (observed < enters) return [];
    const puffs = [];
    const first = Math.max(1, Math.ceil((age - enters - stairDustAge) * metroSpeed / stairTread));
    const last = Math.min(Math.floor(stairLength / stairTread), Math.floor(((observed - enters) * metroSpeed + wheelbase) / stairTread));
    const crashAt = damage.impact?.contact ?? Infinity;
    for (let step = first; step <= last; step++) {
      for (const front of [true, false]) {
        const contact = enters + (step * stairTread - (front ? wheelbase : 0)) / metroSpeed;
        const elapsed = age - contact;
        if (contact > observed || elapsed >= stairDustAge
          || (contact >= crashAt && contact < crashAt + crashReturn)) continue;
        const lane = position(contact);
        const slip = lane - position(Math.max(enters, contact - .060));
        puffs.push({ step, front, age: elapsed, z: start + step * stairTread, x: lane * 30, slip });
      }
    }
    return puffs;
  }

  function throttleDistance(seconds, duration) {
    const progress = clamp(seconds / duration);
    return duration * progress ** 3 * (1 - progress / 2) + Math.max(0, seconds - duration);
  }

  function streetRivalMotion(age, launch) {
    const ramp = age - launch;
    const easeOff = ramp - streetRivalReleaseAt;
    return {
      speed: streetRivalCruise + streetRivalBoost * ease(clamp(ramp / streetRivalRise))
        - streetRivalEaseOff * ease(clamp(easeOff / streetRivalRelease)),
      travel: streetRivalCruise * Math.max(0, age) + streetRivalBoost * throttleDistance(ramp, streetRivalRise)
        - streetRivalEaseOff * throttleDistance(easeOff, streetRivalRelease),
    };
  }

  function streetSurge(launchAge) {
    return ease(clamp(launchAge / .34)) * (1 - ease(clamp((launchAge - .76) / .72)));
  }

  function streetChase(age, surfaceAt, launch, recovery, rivalLaneAt, stopAtTravel = Infinity) {
    const elapsed = Math.max(0, age - surfaceAt);
    let travel = 0;
    let speed = metroSpeed;
    let blocked = 0;
    for (let t = 0; t < elapsed;) {
      const dt = Math.min(.05, elapsed - t);
      const time = t + dt * .5;
      const rival = streetRivalMotion(time, launch);
      const gap = streetRivalLead + rival.travel - travel;
      const laneGap = Math.abs(recovery.positionAt(surfaceAt + time) - rivalLaneAt(surfaceAt + time));
      blocked = (1 - clamp(laneGap / .85)) * clamp((142 - gap) / 42);
      const opened = ease(clamp((time - launch) / .45));
      const surge = streetSurge(time - launch);
      const freeSpeed = mix(216, 312, opened) + 32 * surge;
      const blockedSpeed = mix(183, 198, opened) + 57 * surge;
      const target = Math.min(mix(freeSpeed, blockedSpeed, blocked), rival.speed + (gap - 27) * 1.25);
      const next = mix(speed, target, 1 - Math.exp(-dt * 5.2));
      const step = (speed + next) * .5 * dt;
      if (travel + step >= stopAtTravel) {
        const crossing = (stopAtTravel - travel) / step;
        return { contact: surfaceAt + t + dt * crossing };
      }
      travel += step;
      speed = next;
      t += dt;
    }
    return { travel, speed, blocked };
  }

  function streetSlabPose(age, lane, z, landingZ) {
    const progress = clamp(age / streetSlabFlight);
    return {
      progress, x: mix(lane * 30, -lane * 30, progress),
      depth: mix(z, landingZ, progress), height: 244 * progress * (1 - progress),
    };
  }

  function streetDynamite(age, surfaceAt, launch, streetZ, playerDepth, recovery, rivalLaneAt, attacks, maxHits, zone, report, rounds = []) {
    const charges = [];
    const bossHits = [];
    let nextRound = 0;
    function resolveRounds(time) {
      while (nextRound < rounds.length && rounds[nextRound].contact <= Math.min(age, time)) {
        recovery.hit(rounds[nextRound++]);
      }
    }
    const rivalZAt = time => streetZ + playerDepth + streetRivalLead + streetRivalMotion(time - surfaceAt, launch).travel;
    for (const attack of attacks) {
      const { index, contact, release, windup, lockAt } = attack;
      if (age < windup || bossHits.length >= maxHits) break;
      resolveRounds(windup);
      const lane = Math.sign(recovery.positionAt(windup)) || -1;
      const airTime = Math.max(0, age - release);
      const fall = streetDynamiteFall;
      const flight = clamp(airTime / fall);
      const groundAge = Math.max(0, airTime - fall);
      const hop = clamp(groundAge / .11);
      const pulse = groundAge * 8 + groundAge ** 2 * 10;
      resolveRounds(release);
      const fromLane = rivalLaneAt(release);
      const side = lane <= fromLane ? -1 : 1;
      const originX = fromLane * 30 + side * 13;
      // Fix the landing point at release while the bundle is still behind the bike.
      const estimate = streetChase(release, surfaceAt, launch, recovery, rivalLaneAt);
      const intercept = streetZ + playerDepth + estimate.travel + estimate.speed * streetDynamiteFuse + 16;
      const rivalAtLanding = rivalZAt(release + fall);
      const z = Math.min(intercept, rivalAtLanding - 29);
      const blastAge = age - contact;
      const charge = {
        id: 'getaway-street-dynamite-' + index, kind: 'street-dynamite', lane, side, index, zone,
        release, contact, lockAt, opens: release + .17, closes: contact - .08, beat: contact - .28,
        z, flight, blastAge, released: age >= release,
        fuseOn: flight === 1 && blastAge < 0 && pulse % 1 < .50,
        x: mix(originX, lane * 30, flight) + side * 16 * Math.sin(Math.PI * flight),
        depth: rivalZAt(release + fall * flight) - mix(12, rivalAtLanding - z, flight),
        height: 2 + 34 * (1 - flight) + 86 * flight * (1 - flight)
          + 3.2 * (1 - hop) * Math.sin(Math.PI * hop),
        throwPose: age < release ? 'windup' : airTime < .24 ? 'release' : null,
      };
      if (blastAge >= 0) {
        resolveRounds(contact);
        const impactTravel = streetChase(contact, surfaceAt, launch, recovery, rivalLaneAt).travel;
        const riderZ = streetZ + playerDepth + impactTravel;
        if (Math.abs(riderZ - z) < 80) recovery.hit(charge);
        else if (report && recovery.state(contact).hearts) report(charge, true, 0, zone);

        const landingZ = Math.max(z + 182, riderZ + 236, rivalZAt(lockAt + bossCommitTurn + .10));
        const pose = streetSlabPose(blastAge, lane, z, landingZ);
        const landed = pose.progress === 1;
        const front = landingZ - streetZ - playerDepth - 14;
        const slabContact = landed ? streetChase(age, surfaceAt, launch, recovery, rivalLaneAt, front).contact ?? null : null;
        charge.slab = {
          id: charge.id + '-slab', kind: 'street-slab', lane: -lane, z: landingZ, zone,
          contact: slabContact, landed, landingAge: blastAge - streetSlabFlight, warningDistance: landingZ - riderZ - 43, ...pose,
        };
        if (slabContact !== null) {
          resolveRounds(slabContact);
          recovery.hit(charge.slab);
        }

        for (let frame = 0; frame <= 156; frame++) {
          const offset = frame / 120;
          if (offset > blastAge) break;
          const time = contact + offset;
          const slab = streetSlabPose(offset, lane, z, landingZ);
          const dx = rivalLaneAt(time) * 30 - slab.x;
          const dz = rivalZAt(time) - slab.depth;
          if (slab.height > 30 || Math.hypot(dx, dz) > 18) continue;
          bossHits.push({ id: charge.slab.id, kind: charge.slab.kind, contact: time, side: lane });
          if (report && recovery.state(time).hearts) {
            report({ id: 'boss-hit-' + charge.id, contact: time }, true, 0, zone);
          }
          break;
        }
      }
      const slab = charge.slab;
      if (blastAge < 1.15 || (slab && (slab.contact === null || age < slab.contact + .30))) charges.push(charge);
    }
    resolveRounds(bossHits.length >= maxHits ? bossHits.at(-1).contact : age);
    return { charges, bossHits };
  }

  function streetAttack(index, contact, commitBeats = bossCommitBeats, phaseIndex = index) {
    const release = contact - streetDynamiteFuse;
    return {
      index, contact, release, windup: release - .24,
      lockAt: contact + commitBeats[phaseIndex % commitBeats.length] * songBeat,
    };
  }

  function streetBossLane(time, cruisingLane, attacks, position) {
    const attack = attacks.findLast(attack => time >= attack.contact - .29);
    if (!attack || time >= attack.lockAt + bossCommitHold + .30) return cruisingLane;
    const safeLane = Math.sign(position(attack.windup)) || -1;
    if (time < attack.lockAt) return mix(cruisingLane, safeLane, ease(clamp((time - attack.contact + .29) / .29)));

    const aim = position(attack.lockAt) * safeLane < -.35 ? -safeLane : safeLane;
    const lean = ease(clamp((time - attack.lockAt) / bossCommitTurn));
    const release = ease(clamp((time - attack.lockAt - bossCommitHold) / .30));
    return mix(mix(safeLane, aim, lean), cruisingLane, release);
  }

  function airfieldPass(age, pass, pathAt) {
    const { contact, lane, opens } = pass;
    const fly = age - contact;
    const strafe = { ...pass, age: fly };
    const locked = pathAt(Math.min(opens, age));
    const z = locked.z + locked.speed * (contact - Math.min(opens, age));
    const marks = Array.from({ length: airfieldRounds }, (_, index) => ({
      index, age: fly + (airfieldRounds - index - 1) * airfieldRoundSpacing,
      dangerous: index >= airfieldRounds - 2,
      x: lane * 30 + (index % 2 ? -1 : 1) * (5 + index % 3 * 4),
      z: z + 285 - index * 36,
    }));
    const flash = marks.findLast(mark => mark.age >= 0 && mark.age < .047);
    const fighter = fly >= -3.60 && fly < .49 ? {
      age: fly, z: z + 110 - fly * 525, x: lane * 33 - lane * 28 * clamp(-fly / 2.35),
      lift: 116 + 92 * clamp(-fly / 2.35) + 115 * clamp(fly / .52),
      flash,
    } : null;
    return { strafe, fighter, marks };
  }

  function streetGate(age, reveal, won, pathAt, reaches, recovery, report) {
    if (age < reveal) return null;
    const ageAtGate = age - reveal;
    const startZ = pathAt(reveal).z;
    const z = startZ + 590;
    const ramp = z - 108;
    const rampLane = won ? -(Math.sign(recovery.positionAt(reveal)) || -1) : null;
    const takeoff = won ? reaches(ramp) : null;
    const vaulted = takeoff != null && recovery.positionAt(takeoff) * rampLane > .66;
    const barrierContact = vaulted ? null : reaches(z - 8);
    const gateHazard = { id: 'getaway-base-gate', kind: 'street-gate', zone: 'airbase-gate' };
    if (barrierContact != null) recovery.fatal({ ...gateHazard, contact: barrierContact });
    if (vaulted) report?.({ ...gateHazard, contact: takeoff }, true, 0, gateHazard.zone);

    const landing = vaulted ? reaches(z + 104) : null;
    const riderZ = pathAt(age).z;
    const flight = vaulted ? clamp((riderZ - ramp) / (z + 104 - ramp)) : 0;
    const onRamp = takeoff == null && rampLane && recovery.positionAt(age) * rampLane > .66;
    const incline = onRamp ? clamp((riderZ - ramp + 56) / 56) : 0;
    const departureAt = won && (takeoff == null || vaulted) ? Infinity
      : Math.max(reveal + baseGatePassAge + .035, takeoff ?? 0);
    const departureAge = age - departureAt;
    const departure = departureAge >= 0 && departureAge < 1.72 ? {
      age: departureAge,
      x: 50 + 246 * departureAge ** 1.20,
      z: z + 266 + departureAge * 170,
      lift: 7 + 438 * clamp((departureAge - .055) / (won ? .98 : 1.15)) ** 1.24,
    } : null;
    return {
      z, reveal, age: ageAtGate, ramp, rampLane, takeoff,
      rampRemaining: clamp((ramp - riderZ) / (ramp - startZ)),
      air: vaulted ? (18 + 414 * flight) * (1 - flight) : 18 * incline,
      pitch: vaulted && flight < 1 ? -.29 + .54 * flight : -.19 * incline,
      airborne: vaulted && landing == null, vaulted, flight,
      open: ease(clamp((ageAtGate - .58) / .48)) * (1 - ease(clamp((ageAtGate - 1.50) / .27))),
      departure, landing, endingAge: landing == null ? null : age - landing,
      crash: barrierContact == null ? null : { age: age - barrierContact, at: barrierContact },
    };
  }

  function metroCourse(age, landingAt, landingDistance, metro, playerDepth, recovery, metroJumpAt, songStart, report) {
    const { positionAt: position } = recovery;
    const enters = landingAt + timing.metroEnter;
    const barrierAt = landingAt + timing.metroBarrier;
    const barrier = {
      id: 'getaway-metro-barrier', kind: 'metro-jump', contact: barrierAt, zone: 'metro-approach',
      opens: landingAt + .56, closes: barrierAt - .11, beat: barrierAt - .31,
    };
    const cleared = metroJumpAt >= barrier.opens && metroJumpAt <= barrier.closes;
    const makeCrowd = (people, arrivalAt, z, dividers, zone, offset = 0) => {
      const lane = Math.sign(position(Math.min(age, arrivalAt))) || 1;
      return people.map(([distance, side], i) => {
        const contact = arrivalAt + distance / metroSpeed;
        const index = i + offset;
        const previous = dividers.findLast(([, end]) => end < distance);
        const clearAt = (previous?.[1] ?? 0) / metroSpeed - railContactDelay + .014;
        const opens = Math.max(contact - .51, arrivalAt + clearAt);
        return {
          id: 'getaway-metro-person-' + index, kind: 'pedestrian', index, contact, lane: side * lane, zone,
          opens, closes: contact - .10, beat: Math.max(opens + .04, contact - .25), z: z + distance,
        };
      });
    };
    const crowd = makeCrowd(pedestrians, enters, metro.z, handrails, 'metro-descent');
    const hazards = [...crowd];
    if (!cleared) hazards.push(barrier);
    else if (age >= barrierAt) report?.(barrier, true, 0, barrier.zone);
    hazards.sort((a, b) => a.contact - b.contact);
    for (const hazard of hazards) {
      if (hazard.contact <= age) recovery.hit(hazard, hazard.kind !== 'pedestrian');
    }
    const platformAt = enters + timing.metroRide;
    const platformZ = metro.z + stairLength;
    const platformCrowd = makeCrowd(platformPedestrians, platformAt, platformZ, pillars, 'metro-platform', crowd.length);
    for (const person of platformCrowd) {
      if (person.contact <= age) recovery.hit(person);
    }
    const exits = landingAt + timing.metroExit;
    const surfaceAt = exits + timing.exitRide;
    const launch = beatAtOrAfter(songStart + surfaceAt + .98) - songStart - surfaceAt;
    const streetZ = landingDistance + (surfaceAt - landingAt) * metroSpeed;
    const mouth = platformZ + platformLength;
    const exitCrowd = makeCrowd(exitPedestrians, exits, mouth, handrails, 'metro-ascent', crowd.length + platformCrowd.length);
    for (const person of exitCrowd) {
      if (person.contact <= age) recovery.hit(person);
    }
    const attacks = dynamiteBeats.map((beat, index) => streetAttack(index, surfaceAt + launch + beat * songBeat));
    const followingAt = time => {
      const sample = time - streetRivalDelay;
      const entry = ease(clamp((sample - surfaceAt + .22) / .22));
      return entry > 0 ? mix(1.04, position(Math.max(surfaceAt, sample)), entry) : 1.04;
    };
    const rivalLaneAt = time => streetBossLane(time, followingAt(time), attacks, position);
    const primaryLimit = attacks.at(-1).contact + lastSlabTime;
    const primary = streetDynamite(Math.min(age, primaryLimit), surfaceAt, launch,
      streetZ, playerDepth, recovery, rivalLaneAt, attacks, makarevichHearts, 'boss-street', report);
    const stageStart = primary.bossHits.length === makarevichHearts ? primary.bossHits.at(-1).contact : Infinity;
    const jetContact = beatAtOrAfter(songStart + stageStart + bossCallTiming.end) - songStart;
    const secondAttacks = Number.isFinite(stageStart)
      ? airfieldBombBeats.map((beat, index) => streetAttack(attacks.length + index, jetContact + beat * songBeat, airfieldCommitBeats, index)) : [];
    const secondaryLimit = (secondAttacks.at(-1)?.contact ?? Infinity) + lastSlabTime;
    const secondAge = Math.min(age, secondaryLimit);
    const jets = [];
    if (secondAge >= stageStart && Number.isFinite(stageStart)) {
      const firstLane = Math.sign(position(Math.min(jetContact - .85, secondAge))) || -1;
      for (let contact = jetContact; contact <= secondAge + 3.60 && contact < secondaryLimit; contact += airfieldCycle * songBeat) {
        const index = jets.length;
        const lane = index % 2 ? -firstLane : firstLane;
        const id = 'getaway-airfield-strafe' + (index ? '-' + index : '');
        jets.push({ id, index, kind: 'street-strafe', lane, opens: contact - .85,
          closes: contact - .17, beat: contact - .38, burstAt: contact - (airfieldRounds - 1) * airfieldRoundSpacing, contact });
      }
    }
    const dangerRounds = jets.flatMap(jet => [-airfieldRoundSpacing, 0].map((offset, index) => ({
      ...jet, contact: jet.contact + offset, zone: 'boss-airfield', telemetryId: jet.id + '-round-' + (index + 1),
    })));
    const holdLaneAt = stageStart + bossCallTiming.refill;
    const bossLaneAt = time => {
      if (time < holdLaneAt) return rivalLaneAt(time);
      const leadLane = time < jetContact ? rivalLaneAt(holdLaneAt) : followingAt(time);
      const turn = streetBossLane(time, leadLane, secondAttacks, position);
      const jet = jets.find(jet => time >= jet.contact - 1.14 && time <= jet.contact + .42);
      if (!jet) return turn;
      const veer = ease(clamp((time - jet.contact + 1.14) / .46));
      const settle = 1 - ease(clamp((time - jet.contact - .19) / .23));
      return mix(turn, -jet.lane, veer * settle);
    };
    const pathAt = time => {
      const chase = streetChase(time, surfaceAt, launch, recovery, bossLaneAt);
      return { z: streetZ + playerDepth + chase.travel, speed: chase.speed };
    };
    const secondary = streetDynamite(secondAge, surfaceAt, launch,
      streetZ, playerDepth, recovery, bossLaneAt, secondAttacks, makarevichHearts, 'boss-airfield', report, dangerRounds);
    const defeated = secondary.bossHits.length === makarevichHearts;
    const lastBossHit = secondary.bossHits.at(-1) ?? primary.bossHits.at(-1);
    const gateAt = defeated ? lastBossHit.contact + .32
      : Number.isFinite(stageStart) ? secondaryLimit : primaryLimit;
    const reaches = z => streetChase(age, surfaceAt, launch, recovery, bossLaneAt, z - streetZ - playerDepth).contact;
    if (report && recovery.state(age).hearts) {
      const reachedAirfield = Number.isFinite(stageStart);
      if (reachedAirfield || age >= primaryLimit) {
        report({ id: 'boss-phase-one', contact: reachedAirfield ? stageStart : primaryLimit }, reachedAirfield, 0, 'boss-street');
      }
      if (defeated || age >= gateAt) {
        report({ id: 'boss-defeated', contact: defeated ? lastBossHit.contact : gateAt }, defeated, 0,
          reachedAirfield ? 'boss-airfield' : 'boss-street');
      }
    }
    const gate = recovery.state(age).hearts ? streetGate(age, gateAt, defeated, pathAt, reaches, recovery, report) : null;
    const streetCharges = gate ? [] : age < holdLaneAt + .90 ? primary.charges : secondary.charges;
    const damage = recovery.state(age);
    const observed = damage.hearts ? Math.min(age, (gate?.landing ?? Infinity) + 1.85) : damage.impact.contact;
    const bossImpact = lastBossHit ? { ...lastBossHit, age: observed - lastBossHit.contact } : null;
    const callAge = observed - stageStart;
    const stageTwo = callAge >= bossCallTiming.refill;
    const outskirtsAt = attacks.at(-1).release;
    const earlyClear = holdLaneAt < outskirtsAt;
    const fieldAt = earlyClear ? holdLaneAt : outskirtsAt;
    const fieldEdge = observed >= fieldAt ? pathAt(fieldAt).z + (earlyClear ? 375 : 500) : Infinity;
    const passes = stageTwo && !gate ? jets
      .filter(jet => observed >= jet.contact - 3.60 && observed < jet.contact + 1.4 && (!defeated || jet.opens <= lastBossHit.contact))
      .map(jet => airfieldPass(observed, jet, pathAt)) : [];
    const frontPass = passes.find(pass => observed <= pass.strafe.contact + .49) ?? passes.at(-1);
    const airfield = Number.isFinite(fieldEdge) ? { edge: fieldEdge, runway: fieldEdge + 4330, passes, ...frontPass } : null;
    const exitAge = observed - exits;
    const stairsAge = observed - enters;
    const dividersAt = (layout, z, surface) => layout.map(([from,to], index) => ({
      index, from: from / metroSpeed, to: to / metroSpeed, surface, startZ: z + from, endZ: z + to,
    }));
    const rails = dividersAt(handrails, metro.z, 'rail');
    const exit = { stairsZ: mouth, topZ: mouth + stairLength, age: exitAge, rails: dividersAt(handrails, mouth, 'rail') };
    const platformAge = observed - platformAt;
    const columns = dividersAt(pillars, platformZ, 'column');
    const trains = [[-1, 244.80, -1, 384], [1, 549.12, 1, 314]].map(([side, meet, direction, speed]) => ({
      side, direction, z: platformZ + meet + (platformAge - meet / metroSpeed) * direction * speed,
    }));
    const crossingZ = metro.z + (stairsAge + railContactDelay) * metroSpeed;
    const dividers = crossingZ >= mouth ? exit.rails : crossingZ >= platformZ ? columns : rails;
    const blocking = dividers.find(divider => crossingZ >= divider.startZ && crossingZ < divider.endZ);
    const people = [...crowd, ...platformCrowd, ...exitCrowd];
    const phase = observed >= surfaceAt ? 'surface' : exitAge >= 0 ? 'ascent'
      : stairsAge >= 0 ? 'metro' : observed < landingAt + .31 ? 'landing' : 'city';
    // The frontage road has its own oncoming lane outside the riders' two lanes.
    const streetAge = observed - surfaceAt;
    const launchAge = streetAge - launch;
    const chase = streetChase(observed, surfaceAt, launch, recovery, bossLaneAt);
    const streetDistance = chase.travel + Math.min(0, streetAge) * metroSpeed;
    const cars = streetAge < -1 ? [] : surfaceTraffic
      .map(([pass, speed], i) => ({
        ahead: pass * (metroSpeed + speed) - speed * streetAge - streetDistance,
        lane: -2.94, variant: i % 3,
      }))
      .filter(car => car.ahead > -playerDepth && car.ahead < 700);
    const leader = streetRivalMotion(streetAge, launch);
    const openingFocus = ease(clamp((launchAge + .99) / .46)) * (1 - ease(clamp((launchAge + .06) / .64)));
    const callFocus = ease(clamp((callAge - .46) / .46)) * (1 - ease(clamp((callAge - 2.68) / .56)));
    const focus = Math.max(openingFocus, callFocus);
    const reaction = launchAge < -.94 ? null : launchAge < -.55 ? 'turn'
      : launchAge < -.31 ? 'shock' : launchAge < 0 ? 'panic'
      : launchAge < .70 ? 'accelerate' : null;
    const activeThrow = streetCharges.find(charge => charge.throwPose);
    const lineAge = callAge - bossCallTiming.speaks;
    const syllableIndex = bossCallSyllables.findLastIndex(([at]) => lineAge >= at);
    const syllable = bossCallSyllables[syllableIndex];
    const syllableAge = syllable ? lineAge - syllable[0] : Infinity;
    const call = callAge >= bossCallTiming.phone && callAge < bossCallTiming.turnForward ? {
      lifting: callAge < bossCallTiming.phone + .14 || callAge >= bossCallTiming.lowers,
      speaking: callAge >= bossCallTiming.speaks && callAge < bossCallTiming.quiet,
      lineAge,
      mouth: syllableAge < .018 ? 2 : syllableAge < .109 ? syllable[1] : 1,
      pulse: syllableAge < .125 ? { index: syllableIndex, age: syllableAge, pitch: syllable[2] } : null,
    } : null;
    const healthReveal = stageTwo ? ease(clamp((callAge - bossCallTiming.refill) / .24))
      : Math.min(ease(clamp((launchAge + .94) / .31)), 1 - ease(clamp((callAge - .24) / .22)));
    const attempting = streetCharges.find(charge => observed >= charge.contact + .065 && observed < charge.lockAt + .34);
    const signal = attempting && position(Math.min(observed, attempting.lockAt)) * attempting.lane < -.35 ? {
      id: attempting.id, lane: -attempting.lane, locked: observed >= attempting.lockAt,
      age: observed - attempting.lockAt, blink: Math.floor((observed - attempting.contact - .065) / .11) % 2 === 0,
    } : null;
    const riderZ = streetZ + playerDepth + chase.travel;
    const bossLane = bossLaneAt(gate ? gate.reveal : observed);
    const bossRoadZ = time => streetZ + playerDepth + streetRivalLead + streetRivalMotion(time - surfaceAt, launch).travel;
    const bossZ = gate ? mix(bossRoadZ(gate.reveal), gate.z + 13, clamp(gate.age / baseGatePassAge))
      + Math.max(0, gate.age - baseGatePassAge) * 245 : bossRoadZ(observed) + Math.max(0, -streetAge) * 27;
    const makarevich = streetAge < -.62 || !damage.hearts ? null : {
      ahead: bossZ - riderZ,
      lane: bossLane,
      roll: (bossLaneAt(observed + .045) - bossLaneAt(observed - .045)) * .26,
      reaction: stageTwo && callAge < bossCallTiming.turnForward ? 'turn' : reaction,
      focus, launchAge, speed: leader.speed, surge: streetSurge(launchAge),
      health: stageTwo ? makarevichHearts - secondary.bossHits.length : makarevichHearts - primary.bossHits.length, healthReveal, stage: stageTwo ? 2 : 1,
      impact: bossImpact, call, signal, defeated,
      throwing: activeThrow ? { pose: activeThrow.throwPose, side: activeThrow.side, variant: activeThrow.index % 2 } : null,
      blocking: !stageTwo && chase.blocked > .48,
    };
    const riderLane = gate?.vaulted ? gate.rampLane : position(observed);
    const dynamiteCue = streetCharges.find(charge => observed >= charge.opens && observed <= charge.closes && riderLane * charge.lane > .05);
    const slab = streetCharges.find(({ slab, blastAge }) => slab && blastAge >= .17
      && slab.contact === null && slab.z - riderZ > 43 && riderLane * slab.lane > .05)?.slab;
    const slabCue = slab ? { ...slab, remaining: clamp((slab.z - riderZ - 43) / slab.warningDistance) } : null;
    const pass = makarevich?.blocking && phase === 'surface' && focus < .26 ? {
      id: 'getaway-street-pass', kind: 'street-pass', lane: Math.sign(riderLane),
    } : null;
    const strafeCue = passes.map(pass => pass.strafe)
      .find(strafe => observed >= strafe.opens && observed <= strafe.closes && riderLane * strafe.lane > .05);
    const rampCue = gate?.rampLane && gate.takeoff == null && gate.age >= .25 && riderLane * gate.rampLane < .65 ? {
      id: 'getaway-gate-ramp', kind: 'street-ramp', lane: -gate.rampLane, away: gate.rampLane, remaining: gate.rampRemaining,
    } : null;
    const cue = !damage.hearts || damage.crashing || damage.hidden ? null
      : gate ? rampCue
      : phase === 'surface' ? dynamiteCue ?? slabCue ?? strafeCue ?? pass
      : observed >= barrier.opens && observed <= barrier.closes && !cleared ? barrier
      : people.find(person => observed >= person.opens && observed <= person.closes && riderLane * person.lane > .05) ?? null;
    return {
      phase, cue, damage, cars, makarevich, streetCharges, airfield, gate,
      bossHits: [...primary.bossHits, ...secondary.bossHits],
      air: gate?.air ?? 0, roadPitch: gate?.pitch ?? 0,
      distance: landingDistance + (Math.min(observed, surfaceAt) - landingAt) * metroSpeed + chase.travel,
      lane: riderLane,
      stunt: cleared ? barrierStunt(observed, barrierAt, metroJumpAt) : null,
      kmh: Math.round(chase.speed),
      finished: Boolean(damage.hearts && gate?.endingAge >= 1.85),
      metro: {
        ...metro, rails, blocking, crossingZ,
        crowd: people.filter(person => observed < person.contact + .12),
        barrierZ: landingDistance + playerDepth + barrierDistance,
        barrierAge: (observed >= barrierAt ? age : observed) - barrierAt, barrierCleared: cleared,
        barrierHit: recovery.hits.some(hit => hit.id === barrier.id), stairsAge,
        barrierLane: position(Math.min(age, barrierAt)), barrierSpeed: metroSpeed,
        wheelDust: [
          ...wheelDust(age, Math.min(observed, platformAt), enters, metro.z, position, damage),
          ...wheelDust(age, Math.min(observed, surfaceAt), exits, mouth, position, damage),
        ],
        platform: { z: platformZ, end: mouth, age: platformAge, columns, trains },
        exit,
        dim: ease(clamp(((gate?.endingAge ?? 0) - 1.43) / .42)),
      },
    };
  }

  function at(age, { origin, playerDepth, initialHearts, entryLane, position: steering, songStart, plantedAt = Infinity,
    restartTaps = [], metroJumpAt = Infinity, previousImpact, report }) {
    const recovery = crashCourse(steering, initialHearts, previousImpact, report);
    const position = recovery.positionAt;
    const hazards = courseEvents.map(({ contact, kind, side, index }) => {
      const rut = kind === 'pothole';
      const car = kind === 'oncoming-car';
      const ram = kind === 'rear-ram';
      const shot = kind === 'rear-shot';
      const brake = kind === 'rival-brake';
      const lock = brake ? brakeWarning : ram ? timing.ramStart : contact - (shot ? .70 : .63);
      const opens = brake ? lock : contact - (ram ? .89 : shot ? warningLead - .04 : .49);
      const lane = rut || car ? side * entryLane : Math.sign(position(Math.min(age, lock))) || entryLane;
      const key = rut ? 'rut' : car ? 'car' : ram ? 'ram' : shot ? 'shot' : 'throw';
      const hazard = {
        id: brake ? 'getaway-finale-brake' : 'getaway-finale-' + key + '-' + index, kind, index: (index >> 1) % 4, lane, contact, opens,
        closes: contact - .10, beat: contact - .25, variant: (index >> 1) % 3, lock, zone: ram || shot ? 'rival-rear' : 'rival-pursuit',
        z: origin + chaseTravel(contact) + playerDepth,
      };
      if (age >= contact) recovery.hit(hazard);
      return hazard;
    });
    const ruts = hazards.filter(item => item.kind === 'pothole');
    let damage = recovery.state(age);
    const missedCharge = plantedAt >= attachCue.closes && age >= attachCue.closes && damage.hearts > 0;
    const time = damage.hearts > 0 ? Math.min(age, missedCharge ? attachCue.closes : Infinity) : damage.impact.contact;
    const city = ease(clamp((time - 11.6) / 8.5));
    const cars = hazards.filter(item => item.kind === 'oncoming-car' && time <= item.contact &&
      item.contact - time < 1.16).map(item => ({ ...item, ahead: (item.contact - time) * oncomingClosing }));
    const brake = hazards.find(item => item.kind === 'rival-brake');
    const brakeFrom = rivalLeadLaneAt(entryLane, brakeWarning);
    const brakeLaneAt = moment => mix(brakeFrom, .87 * brake.lane, ease(clamp((moment - brakeWarning) / .31)));
    let rivalLane = time < brakeWarning ? rivalLeadLaneAt(entryLane, time) : brakeLaneAt(time);
    const activeThrow = hazards.find(item => item.kind === 'rival-debris' && time >= item.contact - .75 && time < item.contact + .13);
    const tossAge = activeThrow ? time - activeThrow.contact : Infinity;
    const pairing = ease(clamp((time - brakeStart) / brakeIn));
    const action = time - plantedAt;
    const plannedPlant = action < 0 ? Math.max(time, timing.match) : plantedAt;
    const parked = origin + chaseTravel(plannedPlant + timing.attach) + matching * timing.braking * .5;
    const near = parked + 139;
    const far = near + 120;
    const exterior = { z: far + 30 + entranceDistance, bankZ: far + 4, forestEnd: near - 6 };
    const alignLane = position(Math.min(time, plantedAt));
    const contactLane = Math.sign(alignLane) || entryLane;
    const ridingLane = action >= 0
      ? contactLane * (1 - .73 * ease(clamp(action / timing.attach)) * (1 - .28 * ease(clamp((action - timing.attach) / .48))))
      : position(time);
    const rearShot = hazards.find(item => item.kind === 'rear-shot' && time >= item.lock && time < item.contact + .20);
    const warningAt = rearShot ? rearShot.contact - warningLead : Infinity;
    const warningFlash = time >= warningAt && time < warningAt + .26;
    const attacking = Boolean(rearShot && time >= rearShot.contact);
    const gunshot = attacking ? { id: rearShot.id, lane: rearShot.lane, age: time - rearShot.contact, warning: false }
      : warningFlash ? { id: rearShot.id + '-warning', lane: -rearShot.lane, age: time - warningAt, warning: true }
      : null;
    const lastShot = hazards.findLast(item => item.kind === 'rear-shot' && time >= item.contact && time < item.contact + .52);
    const ram = hazards.at(-1);
    const following = position(Math.max(0, time - .28));
    const followLane = lastShot ? mix(lastShot.lane, following, ease(clamp((time - lastShot.contact - .16) / .36))) : following;
    let ahead = dropGap(time);
    const cross = ease(clamp((time - warningAt - .13) / .40));
    const shotLane = rearShot ? mix(-rearShot.lane, rearShot.lane, cross) : followLane;
    rivalLane = mix(rivalLane, shotLane, ease(clamp((time - passAt - .09) / .37)));
    const charging = ease(clamp((time - timing.ramStart) / (timing.ram - timing.ramStart)));
    if (time >= timing.ramStart) {
      ahead = mix(-rearGap, -ramGap, charging);
      rivalLane = ram.lane;
    }
    if (time >= timing.ram) {
      const alongside = ease(clamp((time - timing.ram) / (timing.match - timing.ram)));
      ahead = mix(-ramGap, matchGap, alongside);
      rivalLane = mix(ram.lane, -alignLane * .94, alongside);
    }
    let distance = origin + chaseTravel(time);
    let kmh = Math.round(mix(279, 183, clamp((time - brakeStart) / brakeIn)) *
      (1 - .20 * (1 - clamp(damage.bump / .48))));
    let phase = time >= timing.match ? 'match' : time >= timing.fallBack ? 'rear' : 'pursuit';
    const cue = damage.hearts > 0 && !missedCharge && !damage.crashing && !damage.hidden && action < 0
      ? phase === 'match' ? attachCue : hazards.find(item =>
        time >= item.opens && time <= item.closes && position(time) * item.lane > .05) ?? null
      : null;
    if (!damage.hearts || missedCharge) kmh = 0;
    if (missedCharge) report?.({ ...attachCue, contact: attachCue.closes }, false, 0, 'rival-charge');
    const debris = activeThrow && tossAge >= -.63 && tossAge < .13 ? [{
      ...activeThrow, progress: clamp((tossAge + .63) / .45),
      launchZ: origin + chaseTravel(activeThrow.contact - .63) + playerDepth + leadGap(activeThrow.contact - .63),
      hit: recovery.hits.some(hit => hit.id === activeThrow.id),
    }] : [];
    if (action < 0 || missedCharge) {
      const pose = tossAge < -.63 ? 'windup' : tossAge < -.39 ? 'strike' : tossAge < -.21 ? 'recover' : 'ride';
      const ramming = time >= timing.ramStart && time < timing.ram;
      const targetSide = rearShot?.lane ?? null;
      const rearLamp = time >= passAt ? { lane: rivalLane, distance: -ahead, lampFade: ease(clamp((time - passAt) / .42)) } : null;
      const attackLight = ramming ? { lane: ram.lane, power: rearHeadlightPower(-ahead), distance: -ahead }
        : targetSide && !attacking ? {
          lane: targetSide, power: rearHeadlightPower(-ahead), distance: -ahead,
        } : null;
      const rear = ahead < -3 ? {
        kind: 'rival-bike', flash: 0, distance: -ahead, lane: rivalLane, charging, ramming,
        aim: Boolean(rearShot && !gunshot), gunshot, targetSide, attackLight,
        attackSide: gunshot?.lane ?? (rearShot ? (cross > .5 ? rearShot.lane : -rearShot.lane) : ramming ? ram.lane : null),
        focus: rearShot || ramming ? ease(clamp(rearShot ? (time - rearShot.lock) / .20 : (time - timing.ramStart) / .23)) : 0,
      } : null;
      return {
        phase: missedCharge ? 'caught' : phase, lane: ridingLane, distance, kmh, ...damage, ...racePlace(time),
        hazards, holes: ruts, cars, debris, cue, rear, rearLamp, gunshot, city, exterior,
        caught: missedCharge ? { age: age - attachCue.closes, cause: attachCue.id } : null,
        brakeSmoke: brakeTrail(time, origin, playerDepth, brakeLaneAt),
        rival: rear || time < timing.rivalReveal ? null : {
          lane: rivalLane, ahead, pose, targetLane: activeThrow?.lane, charge: false,
          braking: time < passAt ? ease(clamp((time - brakeWarning) / .12)) : 0,
        },
      };
    }

    const attached = action >= timing.attach;
    const brakeAge = Math.max(0, action - timing.attach);
    const stopAge = Math.min(brakeAge, timing.braking);
    const brakeTravel = matching * stopAge * (1 - stopAge / (2 * timing.braking));
    distance = origin + chaseTravel(plantedAt + Math.min(action, timing.attach)) + brakeTravel;
    kmh = Math.round(183 * (1 - stopAge / timing.braking));
    ahead = mix(12, 1, ease(clamp(action / timing.attach)));
    rivalLane = -contactLane * mix(.94, .36, ease(clamp(action / timing.attach)));
    const chargeZ = near - 7;
    const fuse = Math.max(timing.match + 2.62, plantedAt + 2.04);
    const blastAt = beatAtOrAfter(songStart + fuse) - songStart;
    const blastAge = time - blastAt;
    const restartAt = blastAt + timing.restartDelay;
    const deadline = restartAt + timing.boostWindow;
    const blast = blastAge >= 0 ? { age: blastAge, z: chargeZ, lane: rivalLane } : null;
    const gap = blast ? { near, far, rampLane: rivalLane, rampZ: chargeZ, age: blastAge } : null;
    const landingDistance = far - playerDepth + 30;
    let metro = blast ? {
      z: exterior.z, x: 0, dim: 0, barrierZ: landingDistance + playerDepth + barrierDistance,
    } : null;
    let lane = ridingLane;
    let air = 0;
    let roadPitch = 0;
    let stunt = null;
    let finished = false;
    let surfaceCars = [];
    let makarevich = null;
    let streetCharges = [];
    let airfield = null;
    let gate = null;
    let bossHits = [];
    let restart = null;
    let caught = null;
    let routeCue = null;
    let jumpAt = Infinity;
    phase = attached ? 'braking' : 'closing';
    if (attached) {
      const pullAway = clamp(brakeAge / (blastAt - plantedAt - timing.attach));
      ahead = mix(origin + chaseTravel(plantedAt + timing.attach) + playerDepth + 1, chargeZ,
        1 - (1 - pullAway) ** 2) - distance - playerDepth;
    }
    if (blast) {
      phase = 'blast';
      report?.({ ...attachCue, contact: blastAt }, true, 0, 'rival-charge');
    }
    if (time >= restartAt) {
      const gauge = restartGauge(Math.min(time, deadline), restartAt, restartTaps);
      phase = 'restart';
      restart = { value: gauge.value, remaining: clamp((deadline - time) / timing.boostWindow) };
      if (gauge.ready == null && time >= deadline) {
        phase = 'caught';
        caught = { age: time - deadline, cause: 'breach-restart' };
        report?.({ id: caught.cause, contact: deadline }, false, 0, 'breach-restart');
        restart = null;
      }
      if (gauge.ready != null) {
        report?.({ id: 'breach-restart', contact: gauge.ready }, true, 0, 'breach-restart');
        jumpAt = gauge.ready + timing.runUp;
        const run = time - gauge.ready;
        const ramp = near - playerDepth - 5;
        const runProgress = clamp(run / timing.runUp);
        const flight = clamp((run - timing.runUp) / timing.flight);
        phase = run < timing.runUp ? 'run-up' : run < timing.runUp + timing.flight ? 'jump' : 'landing';
        lane = mix(ridingLane, rivalLane, ease(runProgress));
        distance = mix(parked, ramp, runProgress ** 1.7) + (landingDistance - ramp) * flight;
        kmh = Math.round(metroSpeed * runProgress ** .75);
        const rampLift = 8 * clamp((runProgress - .80) / .20);
        air = (1 - flight) * rampLift + 49 * Math.sin(Math.PI * flight);
        roadPitch = phase === 'run-up' ? -.26 * clamp((runProgress - .77) / .23)
          : phase === 'jump' ? -.26 * (1 - 2 * flight) : 0;
        if (flight === 1) {
          const groundAt = gauge.ready + timing.runUp + timing.flight;
          report?.({ id: 'breach-jump', contact: groundAt }, true, 0, 'breach');
          const course = metroCourse(time, groundAt, landingDistance, metro, playerDepth, recovery, metroJumpAt, songStart, report);
          ({ phase, distance, damage, metro, finished, stunt, cars: surfaceCars, makarevich, streetCharges, airfield, gate, bossHits, air, roadPitch } = course);
          if (phase === 'ascent') roadPitch = -.17 * ease(clamp(course.metro.exit.age / .17))
            * (1 - ease(clamp((course.metro.exit.age - timing.exitRide + .17) / .17)));
          kmh = damage.hearts ? course.kmh : 0;
          lane = time >= groundAt + .45 ? course.lane : mix(rivalLane, course.lane, ease(clamp((time - groundAt) / .45)));
          routeCue = course.cue;
        }
        restart = null;
      }
    }
    const patrol = blast && !['landing', 'city', 'metro', 'ascent', 'surface'].includes(phase) ? {
      flash: 2, lane: -contactLane * .75,
      distance: mix(176, 5, ease(clamp(blastAge / (deadline - blastAt)))) + (distance - parked) * .78,
    } : null;
    return {
      phase, lane, distance, kmh, ...damage, ...racePlace(time, jumpAt), hazards, holes: ruts, debris, cue: routeCue,
      rival: blast ? null : { lane: rivalLane, ahead, pose: 'ride', charge: attached },
      reach: Math.sign(rivalLane) * ease(clamp((action - .09) / .42)) *
        (1 - ease(clamp((action - timing.attach) / .20))),
      blast, blastAt, jumpAt, restartAt, gap, restart, caught, patrol, air, roadPitch, finished, city, exterior, metro, stunt, cars: surfaceCars, makarevich, streetCharges, airfield, gate, bossHits,
      rearLamp: action < .44 ? { lane: rivalLane, distance: -ahead, lampFade: 1 - ease(clamp(action / .44)) } : null,
    };
  }

  const api = { at, regearPresses, timing, attachCue, metroSpeed, stairLength, stairFloor, metroFloor, stairTread, stairDustAge, railContactDelay,
    barrierStunt, crashCourse, crashReturn, trainLength, trainGap, trainCars, trainSoundAt,
    pursuitHeadlights, rearHeadlightPower };
  if (typeof module !== 'undefined') module.exports = api;
  if (typeof window !== 'undefined') window.Level4GetawayFinale = api;
})();
