(function (root) {
  "use strict";

  const HERO_X = 72;
  const GROUND = 175;
  const DECK = 134;
  const SPEED = 140;
  const STEP = 1 / 120;
  const GRAVITY = 640;
  const FALL_LIMIT = 235;
  const CONTACT_TAIL = .195;
  const STARTING_LIVES = 3;
  const POINTS_PER_LIFE = 2000;
  const RESPAWN_GUARD = 2;
  const CLEAR_REWARD = { barrier: 40, gate: 45, debris: 50, gopnik: 25, double: 40, worker: 25, machinePart: 40, pumpkin: 50, fireSkull: 40, groundFire: 50, fireHoop: 200 };
  const TOLERANCE = 1e-7;
  const OBSTACLE = { gopnik: 22, double: 24, debris: 17, barrier: 16, gate: 24, worker: 22, machinePart: 17, pumpkin: 20, fireSkull: 25, groundFire: 17, soldier: 27 };
  const CONTACT_RADIUS = { debris: 12, barrier: 11, gate: 10, gopnik: 7, double: 7, worker: 7, machinePart: 9, pumpkin: 10, fireSkull: 14, groundFire: 12, soldier: 10 };
  const ONCOMING_SPEED = { gopnik: 42 };

  // Some media backends publish currentTime in ~40 ms steps. Advance between
  // samples, gently correct drift on fresh samples, and bound silent stalls.
  function createSongClock() {
    const maxLead = .12;
    let position = 0;
    let lastSample = 0;
    let lastWall = 0;

    function reset(sample, wall) {
      position = lastSample = sample;
      lastWall = wall;
      return position;
    }

    function read(sample, wall, rate, playing) {
      const elapsed = Math.max(0, wall - lastWall) * rate;
      const fresh = sample !== lastSample;
      if (!playing || sample < lastSample || sample - position > .25 || (fresh && elapsed > .25)) {
        return reset(sample, wall);
      }
      const predicted = position + elapsed;
      const correction = fresh ? Math.max(-elapsed * .15, Math.min(elapsed * .15, (sample - predicted) * .12)) : 0;
      position = Math.max(position, Math.min(sample + maxLead, predicted + correction));
      lastWall = wall;
      lastSample = sample;
      return position;
    }

    return { read, reset };
  }

  function objectDistance(object, time) {
    const travelSpeed = object.speed ?? ONCOMING_SPEED[object.kind] ?? 0;
    const speed = SPEED - (object.direction ?? -1) * travelSpeed;
    if (object.waxAt !== undefined) {
      // The villager walks to the spot where the splash will leave them fixed.
      return (object.time - time) * SPEED + Math.max(0, object.waxAt - time) * (speed - SPEED);
    }
    const distance = (object.time - time) * speed;
    const entry = object.approach;
    if (!entry || time >= object.time - entry.settle) return distance;
    const duration = object.time - entry.settle - entry.start;
    const remaining = Math.min(1, (object.time - entry.settle - time) / duration);
    const extension = Math.max(0, entry.distance - (object.time - entry.start) * speed);
    return distance + extension * remaining * remaining * (3 - 2 * remaining);
  }

  function streetHeight(terrain, time) {
    if (!terrain?.length) return GROUND;
    const [start, first] = terrain[0];
    if (time <= start) return first;
    for (let i = 1; i < terrain.length; i++) {
      const [end, next] = terrain[i];
      if (time > end) continue;
      const [from, previous] = terrain[i - 1];
      return previous + (next - previous) * (time - from) / (end - from);
    }
    return terrain[terrain.length - 1][1];
  }

  function bridgeRunoutPose(bridge, time) {
    const age = Math.max(0, time - bridge.strike);
    const freeFall = Math.max(0, time - bridge.gapStart);
    return {
      angle: -Math.min(1.05, 1.8 * age),
      drop: 105 * age ** 2 + 720 * freeFall ** 2,
      slide: 180 * freeFall,
    };
  }

  function objectHeight(object, time, terrain) {
    const floor = object.followsStreet ? streetHeight(terrain, time + objectDistance(object, time) / SPEED) : object.y;
    if (object.kind === "fireSkull") return floor - 5 + 2 * Math.sin((time - object.time) * 8 + object.variant);
    if (object.leap) {
      const { lead, duration, height, previewLead } = object.leap;
      const approach = object.time - time;
      const start = previewLead !== undefined && approach > lead ? previewLead : lead;
      const progress = (start - approach) / duration;
      if (progress > 0 && progress < 1) return floor - 4 * height * progress * (1 - progress);
    }
    return floor;
  }

  function fireHoopGeometry(floor) {
    const center = floor - 62;
    return { center, top: center - 37, bottom: center + 37, innerTop: center - 31, innerBottom: center + 31 };
  }

  function debrisPosition(object, time) {
    const { start, land, x, y, arc = 20 } = object.flight;
    if (time < start) return null;
    const distance = objectDistance(object, time);
    if (time >= land) return { distance, y: object.y };
    const progress = (time - start) / (land - start);
    const launchOffset = x - HERO_X - objectDistance(object, start);
    return {
      distance: distance + launchOffset * (1 - progress),
      y: y + (object.y - y) * progress ** 2 - arc * progress * (1 - progress),
    };
  }

  function junglePosition(soldier, time, terrain) {
    const age = Math.max(0, time - soldier.spawn);
    if (soldier.entry === "runner") {
      const x = HERO_X + (soldier.time - time) * soldier.speed;
      const y = streetHeight(terrain, time + (x - HERO_X) / SPEED);
      return { x, y, stride: Math.sin(age * 20 * Math.PI) };
    }
    const landing = soldier.enterDuration ?? .22;
    const towardHero = soldier.x < HERO_X ? 1 : -1;
    if (age < landing) {
      const t = age / landing;
      const hop = Math.sin(Math.PI * t);
      let x = soldier.x, y = soldier.y;
      switch (soldier.entry) {
        case "left":
        case "right": {
          const edge = soldier.entry === "left" ? -20 : 404;
          x += (edge - x) * (1 - t) ** 2;
          y -= 22 * hop;
          break;
        }
        case "below":
          x += 15 * (1 - t);
          y += 47 * (1 - t) ** 2 - 7 * hop;
          break;
        case "tree":
          x += 23 * (1 - t);
          y -= 57 * (1 - t * t);
          break;
      }
      return { x, y, hop, entering: true };
    }
    const cycle = (age - landing) / .32;
    const travel = Math.min(1, (cycle % 1) / .76);
    const hop = Math.sin(Math.PI * travel);
    return { x: soldier.x + towardHero * 18 * (Math.floor(cycle) + travel),
      y: soldier.y - 15 * hop, hop, entering: false };
  }

  function createRun(chart, { startTime = 0, campaignScoring = false } = {}) {
    const checkpoints = chart.checkpoints ?? [];
    let nextCheckpoint = checkpoints.findIndex(mark => mark.time > startTime);
    if (nextCheckpoint === -1) nextCheckpoint = checkpoints.length;
    const state = {
      phase: "running", time: startTime, y: streetHeight(chart.terrain, startTime), vy: 0, surface: "street",
      checkpoint: checkpoints[nextCheckpoint - 1]?.id,
      score: 0, streak: 0, best: 0, photos: 0, hits: 0, dodges: 0, misses: 0,
      lives: STARTING_LIVES, damageAt: -Infinity, damageUntil: -Infinity, recoverAt: Infinity, respawnedAt: -Infinity,
      recoverY: GROUND, spinAt: -Infinity, jumpAt: -Infinity, punchAt: -Infinity, stumbleUntil: -Infinity, outcomes: new Map(),
    };
    const events = [];
    state.pigRideAt = -Infinity;
    state.pigBlastY = 0;
    state.mudThrows = new Map();
    state.rocketOrigins = new Map();
    state.finishContactAt = Infinity;
    state.hoopBonus = null;
    const villageWalkers = chart.villageAttack ? chart.objects.filter(object =>
      object.look === "village" && object.kind === "gopnik" && object.variant !== "pig-keeper") : [];
    const jungleRunner = chart.jungleCombat?.soldiers.find(soldier => soldier.entry === "runner");
    let jungleRunnerCleared = false;
    let nextShot = 0;
    state.shot = { active: false, time: -Infinity, facing: 1 };
    // A beat-sized hop keeps the original apex and lands before the next drum hit.
    const flightTime = chart.jumpBeat ? chart.jumpBeat * .82 : 500 / GRAVITY;
    const jumpHeight = 250 ** 2 / (2 * GRAVITY);
    const hopGravity = 8 * jumpHeight / flightTime ** 2;
    let jumpGravity = GRAVITY;
    let standingOn = null;
    let respawnOn = null;
    let fallGap = null;
    let lastLifeCutAt = Infinity;
    let dropStartY = null;
    const gapAt = time => chart.gaps?.find(gap => time >= (gap.openAt ?? gap.start) && time >= gap.start && time < gap.end);
    const scoredGaps = chart.gaps?.filter(gap => gap.kind === "pumpkinCut" || gap.kind === "fracture") ?? [];
    const ordinaryGaps = chart.gaps?.filter(gap => gap.id && !scoredGaps.includes(gap)) ?? [];

    function footing(time) {
      const { bridge } = chart;
      const ground = streetHeight(chart.terrain, time);
      if (!bridge || time < bridge.strike || time >= bridge.gapStart) return ground;
      const { angle, drop } = bridgeRunoutPose(bridge, time);
      return ground + drop - (bridge.gapStart - time) * SPEED * Math.tan(angle);
    }

    const platformHeight = platform => platform.y ?? DECK;

    function scheduleRecovery(delay) {
      state.lives--;
      if (state.lives === 0 && state.time >= chart.ending?.start) lastLifeCutAt = chart.duration;
      // A runner who survives the last street collision falls with the street.
      const collapseAt = chart.collapse?.start;
      const earliest = state.lives > 0 && state.time < collapseAt
        ? Math.min(state.time + delay, collapseAt) : state.time + delay;
      const gap = state.lives > 0 ? gapAt(earliest) : null;
      state.recoverAt = earliest;
      respawnOn = null;
      if (gap) {
        // Leave the player time to see the next jump after the landing.
        state.recoverAt = gap.end;
        for (const platform of chart.platforms) {
          const landing = Math.max(earliest, platform.start + .04);
          if (landing >= state.recoverAt || platform.end - landing < .34) continue;
          state.recoverAt = landing;
          respawnOn = platform;
        }
      }
      state.recoverY = respawnOn ? platformHeight(respawnOn) : footing(state.recoverAt);
      state.damageUntil = state.lives > 0 ? state.recoverAt + RESPAWN_GUARD : state.recoverAt;
    }

    let lifeProgress = 0;
    function award(kind, base, object, precise = false) {
      state.streak++;
      state.best = Math.max(state.best, state.streak);
      const multiplier = state.streak >= 6 ? 3 : state.streak >= 3 ? 2 : 1;
      const lifePoints = object.kind === "fireHoop" ? base : base * multiplier + (precise ? 10 : 0);
      const points = campaignScoring ? globalThis.CampaignScore.action(kind, base, precise) : lifePoints;
      const previousMilestone = Math.floor(lifeProgress / POINTS_PER_LIFE);
      lifeProgress += lifePoints;
      state.score += points;
      if (kind === "collect") state.photos++;
      if (kind === "shot" || kind === "punch") state.hits++;
      if (kind === "clear") state.dodges++;
      const outcome = { kind, time: state.time };
      if (object.look === "football") outcome.y = state.y;
      state.outcomes.set(object.id, outcome);
      if (object.kind === "fireHoop") state.hoopBonus = { points, time: state.time };
      events.push({ kind, points, precise, object, time: state.time });
      grantExtraLives(previousMilestone);
    }

    function grantExtraLives(previousMilestone) {
      const gained = Math.floor(lifeProgress / POINTS_PER_LIFE) - previousMilestone;
      if (gained > 0) {
        state.lives += gained;
        events.push({ kind: "extra-life", gained, time: state.time });
      }
    }

    function touchingHeight(object, y = object.y) {
      return state.y > y - OBSTACLE[object.kind] + 3 && state.y - 20 < y;
    }

    function bump(object) {
      if (state.recoverAt !== Infinity || state.time < state.damageUntil) return;
      state.streak = 0;
      state.misses++;
      state.outcomes.set(object.id, { kind: "bump", time: state.time });
      state.damageAt = state.time;
      state.stumbleUntil = state.time + .64;
      scheduleRecovery(.64);
      if (state.lives === 0) {
        if (object.id === "football-slide" && chart.football) lastLifeCutAt = chart.football.end;
        if (chart.foundry && state.time >= chart.foundry.start && state.time < chart.foundry.end) lastLifeCutAt = chart.foundry.end;
      }
      events.push({ kind: "bump", lifeLost: true, object, time: state.time, healthAfter: state.lives });
    }

    function updateObstacle(object, distance, y) {
      const radius = CONTACT_RADIUS[object.kind];
      const passed = distance * (object.direction ?? -1) > radius;
      if (Math.abs(distance) <= radius && touchingHeight(object, y)) {
        bump(object);
      } else if (object.leap && passed) {
        award("clear", CLEAR_REWARD[object.kind], object);
      } else if (passed && state.time >= object.time &&
        state.jumpAt >= object.time - .78 && state.jumpAt <= object.time &&
        state.y <= y - OBSTACLE[object.kind] + 3 && state.recoverAt === Infinity) {
        const precise = Math.abs(state.jumpAt - (object.time - .26)) <= .105;
        award("clear", CLEAR_REWARD[object.kind], object, precise);
      }
    }

    function updateObjects() {
      for (const object of chart.objects) {
        const offset = object.time - state.time;
        if (offset < -CONTACT_TAIL || state.outcomes.has(object.id)) continue;
        if (object.kind === "debris") {
          const position = debrisPosition(object, state.time);
          if (position) updateObstacle(object, position.distance, position.y);
          continue;
        }
        if (offset > .34 || (object.kind === "pumpkin" && offset > TOLERANCE) ||
            state.time < (object.landAt ?? object.igniteAt ?? -Infinity)) continue;
        const distance = objectDistance(object, state.time);
        const sameHeight = Math.abs(state.y - object.y) < 15;
        if (object.kind === "fireHoop") {
          if (distance > 0 || distance < -2) continue;
          const { innerTop, innerBottom } = fireHoopGeometry(object.y);
          const mounted = Number.isFinite(state.pigRideAt) && state.time >= state.pigRideAt + chart.pigRide.mount;
          if (state.y <= innerBottom && state.y - (mounted ? 39 : 20) >= innerTop) {
            award("clear", CLEAR_REWARD.fireHoop, object);
          } else {
            bump(object);
          }
          continue;
        }
        if (object.kind === "photo") {
          if (Math.abs(distance) <= 9 && sameHeight) {
            award("collect", object.y === DECK ? 20 : 10, object);
          }
          continue;
        }
        if (object.kind === "coin") {
          if (Math.abs(distance) <= 10 && sameHeight && (!object.surface || state.surface === object.surface))
            award("coin", 60, object);
          continue;
        }

        const y = objectHeight(object, state.time, chart.terrain);
        if (CLEAR_REWARD[object.kind]) {
          updateObstacle(object, distance, y);
        }
      }
    }

    function updateJungleRunner(previous) {
      if (!jungleRunner || jungleRunnerCleared || state.recoverAt !== Infinity || state.outcomes.has(jungleRunner.id)) return;
      const halfWindow = CONTACT_RADIUS.soldier / jungleRunner.speed;
      const exit = jungleRunner.time + halfWindow;
      if (state.time < jungleRunner.time - halfWindow || previous >= exit) return;

      const { y } = junglePosition(jungleRunner, state.time, chart.terrain);
      if (state.time < exit && touchingHeight(jungleRunner, y)) {
        bump(jungleRunner);
        return;
      }
      if (state.time >= exit && !state.surface && state.y <= y - OBSTACLE.soldier + 3 &&
          state.jumpAt >= jungleRunner.time - flightTime && state.jumpAt < jungleRunner.time) {
        jungleRunnerCleared = true;
      }
    }

    function updateJungle(previous) {
      const combat = chart.jungleCombat;
      if (!combat) return;
      const shot = state.shot;
      shot.active = state.time >= combat.start && state.time < combat.end && state.recoverAt === Infinity;
      if (shot.active) updateJungleRunner(previous);
      const bombing = state.time >= (combat.bombs?.[0]?.start ?? combat.helicopterStart);
      if (state.time < combat.start || state.time >= combat.end || (bombing && !jungleRunnerCleared)) {
        shot.facing = 1;
        shot.aimX = null;
        return;
      }

      // Consume each round on the song clock even when the player is down.
      while (nextShot < combat.soldiers.length * combat.roundsPerBurst) {
        const soldier = combat.soldiers[Math.floor(nextShot / combat.roundsPerBurst)];
        const round = nextShot % combat.roundsPerBurst;
        const firstRound = soldier.shotAt ?? (soldier.spawn + (soldier.windup ?? combat.windup));
        const time = firstRound + round * (soldier.interval ?? combat.interval);
        if (time > state.time + TOLERANCE) break;
        nextShot++;
        if (state.recoverAt !== Infinity || state.outcomes.has(soldier.id) ||
            (soldier === jungleRunner && !jungleRunnerCleared)) continue;
        const { x, y } = junglePosition(soldier, time, chart.terrain);
        if (shot.targetId !== soldier.id) events.push({ kind: "jungle-burst", time });
        Object.assign(shot, { targetId: soldier.id, time, x, y: y - 16 });
        if (round === combat.roundsPerBurst - 1) {
          award("shot", 5, soldier);
          Object.assign(state.outcomes.get(soldier.id), { time, x, y });
        }
      }

      const next = combat.soldiers[Math.floor(nextShot / combat.roundsPerBurst)];
      if (next && next.spawn <= state.time && !state.outcomes.has(next.id) &&
          (next !== jungleRunner || jungleRunnerCleared)) {
        const position = junglePosition(next, state.time, chart.terrain);
        shot.aimX = position.x;
        shot.aimY = position.y - 16;
        if (next !== jungleRunner && state.recoverAt === Infinity &&
            Math.abs(position.x - HERO_X) < 9 && Math.abs(position.y - state.y) < 22) bump(next);
      } else if (state.time - shot.time < .10) {
        shot.aimX = shot.x;
        shot.aimY = shot.y;
      } else {
        shot.aimX = null;
      }
      shot.facing = shot.aimX != null && shot.aimX < HERO_X ? -1 : 1;
    }

    function updateVillageFire(previous) {
      const attack = chart.villageAttack;
      const first = attack?.strikes[0]?.at;
      if (first === undefined || state.time < first || state.time >= chart.blastAt) return;
      const sweep = previous < first;
      for (const walker of villageWalkers) {
        if (state.outcomes.has(walker.id) || walker.time + .06 < state.time) continue;
        const distance = objectDistance(walker, state.time);
        const mark = state.time + distance / SPEED;
        const reachedFire = attack.fires.some(fire => state.time >= fire.igniteAt &&
          Math.abs(fire.time - mark) * SPEED < fire.width / 2);
        if (!reachedFire && !(sweep && distance > 12 && distance < 296)) continue;
        const outcome = { kind: "burn", time: state.time, mark };
        state.outcomes.set(walker.id, outcome);
        events.push({ kind: "village-burn", object: walker, time: state.time });
      }
    }

    function updateFinale(previous) {
      const ending = chart.ending;
      if (!ending || state.lives === 0) return;
      for (const shot of ending.rockets ?? []) {
        if (previous < shot.launch && state.time >= shot.launch) {
          state.rocketOrigins.set(shot.launch, state.recoverAt === Infinity ? state.y : footing(shot.launch));
          events.push({ kind: "rocket-fire", time: shot.launch });
        }
      }
      const floor = footing(state.time);
      if (state.finishContactAt === Infinity && state.time >= ending.finish && state.recoverAt === Infinity &&
          state.y >= floor - 66 && state.y <= floor + 4) {
        state.finishContactAt = state.time;
        events.push({ kind: "finish-contact", time: state.time });
      }
    }

    function updatePigRide(previous) {
      const ride = chart.pigRide;
      if (!ride || state.time < ride.start || previous >= ride.end || state.lives === 0) return;
      if (previous < ride.start) state.pigRideAt = ride.start;
      for (const toss of ride.throws) {
        if (previous < toss.launch && state.time >= toss.launch) {
          state.mudThrows.set(toss.index, state.y - 27);
        }
        if (previous < toss.hit && state.time >= toss.hit) {
          const target = villageWalkers.find(walker => walker.time === toss.target);
          const wax = target ? target.waxAt === toss.hit && state.outcomes.get(target.id)?.kind !== "burn" : toss.target != null && !chart.villageAttack;
          events.push({ kind: wax ? "village-wax" : "village-splat", time: toss.hit });
        }
      }
    }

    function updateMotion(dt) {
      const ending = chart.ending;
      if (ending && state.time >= ending.start && state.lives === 0) {
        // Let the song and the closing scene finish after the final life is spent.
        Object.assign(state, { surface: "street", y: streetHeight(chart.terrain, state.time), vy: 0 });
        return;
      }
      const drop = chart.collapse;
      if (drop && state.time >= drop.start && state.time < drop.landing) {
        if (dropStartY === null) dropStartY = state.y;
        const p = (state.time - drop.start) / (drop.landing - drop.start);
        const landing = streetHeight(chart.terrain, drop.landing);
        const y = dropStartY + (landing - dropStartY) * p * p - 9 * Math.sin(Math.PI * p) ** 2;
        state.vy = (y - state.y) / dt;
        state.y = y;
        state.surface = null;
        return;
      }
      if (dropStartY !== null) {
        dropStartY = null;
        standingOn = null;
        Object.assign(state, { y: streetHeight(chart.terrain, state.time), vy: 0, surface: "street" });
      }
      const gap = gapAt(state.time);
      if (gap) fallGap = gap;
      else if (state.surface) fallGap = null;
      if (state.surface === "deck" && state.time > standingOn.end) state.surface = null;
      if (state.surface === "street") {
        if (gap) state.surface = null;
        else state.y = footing(state.time);
      }
      if (state.surface) return;

      const before = state.y;
      state.vy += jumpGravity * dt;
      state.y += state.vy * dt;
      if (state.vy >= 0) {
        let landing = null;
        for (const platform of chart.platforms) {
          if (platform.start > state.time || platform.end < state.time) continue;
          const top = platformHeight(platform);
          if (before <= top && state.y >= top && (!landing || top < platformHeight(landing))) landing = platform;
        }
        if (landing) {
          standingOn = landing;
          Object.assign(state, { y: platformHeight(landing), vy: 0, surface: "deck" });
        } else if (!gap) {
          const ground = footing(state.time);
          const previousGround = footing(state.time - dt);
          if (before <= previousGround + TOLERANCE && state.y >= ground) {
            Object.assign(state, { y: ground, vy: 0, surface: "street" });
          }
        }
      }

      for (const gap of scoredGaps) {
        if (state.time - dt < gap.end && state.time >= gap.end &&
            state.jumpAt >= gap.start - flightTime && state.jumpAt < gap.start &&
            state.y <= streetHeight(chart.terrain, state.time) && !state.outcomes.has(gap.id)) {
          award("clear", CLEAR_REWARD.barrier, gap, Math.abs(state.jumpAt - gap.start + .07) < .07);
        }
      }
      if (state.y > FALL_LIMIT) {
        Object.assign(state, { streak: 0, damageAt: state.time });
        state.misses++;
        scheduleRecovery(.56);
        events.push({ kind: "fall", lifeLost: true, object: fallGap, time: state.time, healthAfter: state.lives });
        fallGap = null;
      }
    }

    function advance(target) {
      if (!Number.isFinite(target) || target <= state.time || state.phase !== "running") return;
      const end = Math.min(target, chart.duration);
      while (state.time < end) {
        const dt = Math.min(STEP, end - state.time);
        const previous = state.time;
        state.time = Math.min(end, state.time + dt);
        if (state.time >= lastLifeCutAt) { state.phase = "lost"; return; }
        if (campaignScoring && state.lives > 0) {
          const points = globalThis.CampaignScore.time(state.time - startTime) - globalThis.CampaignScore.time(previous - startTime);
          state.score += points;
        }
        if (state.time >= state.recoverAt) {
          if (state.lives === 0 && lastLifeCutAt === Infinity) {
            state.phase = "lost";
            return;
          }
          standingOn = respawnOn;
          Object.assign(state, {
            recoverAt: Infinity, respawnedAt: state.time,
            damageUntil: state.lives > 0 ? state.time + RESPAWN_GUARD : state.time,
            y: state.recoverY, vy: 0, surface: standingOn ? "deck" : "street",
          });
        }
        updateVillageFire(previous);
        if (state.recoverAt === Infinity) {
          if (previous < chart.blastAt && state.time >= chart.blastAt) {
            if (Number.isFinite(state.pigRideAt)) state.pigBlastY = state.y;
            state.spinAt = chart.blastAt;
            state.surface = null;
            jumpGravity = GRAVITY;
            state.vy = Math.min(state.vy, -228);
            events.push({ kind: "blast", time: chart.blastAt });
          }
          const table = chart.southExit;
          if (table && previous < table.impact && state.time >= table.impact) {
            state.y = streetHeight(chart.terrain, table.impact);
            state.vy = -82;
            jumpGravity = GRAVITY;
            state.surface = null;
          }
          updateMotion(dt);
          if (state.recoverAt === Infinity && state.lives > 0) {
            if (state.y <= footing(state.time) + TOLERANCE) for (const gap of ordinaryGaps) {
              if (previous < gap.end && state.time >= gap.end) events.push({ kind:"tap-clear", object:gap, time:state.time });
            }
            updateObjects();
          }
        }
        updateJungle(previous);
        updatePigRide(previous);
        updateFinale(previous);
        const mark = checkpoints[nextCheckpoint];
        if (mark && state.time >= mark.time && state.lives > 0 && state.recoverAt === Infinity &&
            state.y <= footing(state.time) + TOLERANCE) {
          state.checkpoint = mark.id;
          nextCheckpoint++;
          events.push({ kind: "checkpoint", time: state.time, checkpoint: mark.id });
        }
      }
      if (state.time >= chart.duration) state.phase = state.lives > 0 ? "finished" : "lost";
    }

    function tap(time) {
      advance(time);
      if (state.phase !== "running" || state.recoverAt !== Infinity || state.lives === 0) return null;

      if (chart.collapse && state.time >= chart.collapse.start && state.time < chart.collapse.landing) return null;
      if (chart.football && state.time >= chart.football.tackle + .12 && state.time < chart.football.end) return null;
      const ending = chart.ending;
      if (ending && state.time >= ending.portal && state.time < ending.protest) return null;
      const factory = chart.foundry;
      let enemies;
      if (factory && state.time >= factory.start && state.time < factory.city) enemies = factory.encounters;
      if (ending && state.time >= ending.protest && state.time < ending.finish) enemies = ending.encounters;
      if (enemies) {
        const target = enemies.find(object => {
          if (object.kind !== "worker" && !object.punchable) return false;
          if (state.outcomes.has(object.id) || !touchingHeight(object)) return false;
          const distance = objectDistance(object, state.time);
          return distance > 0 && distance <= (object.punchRange ?? 38);
        });
        if (target) {
          state.punchAt = state.time;
          award("punch", CLEAR_REWARD[target.kind], target, objectDistance(target, state.time) <= 25);
          return "punch";
        }
      }
      if (!state.surface) return null;
      state.surface = null;
      jumpGravity = hopGravity;
      state.vy = -hopGravity * flightTime / 2;
      state.jumpAt = state.time;
      events.push({ kind: "jump", time: state.time });
      return "jump";
    }

    return { state, advance, tap, takeEvents: () => events.splice(0) };
  }

  const exported = { createSongClock, createRun, junglePosition, objectDistance, objectHeight, streetHeight,
    debrisPosition, fireHoopGeometry, bridgeRunoutPose, HERO_X, GROUND, DECK, SPEED, RESPAWN_GUARD };
  if (typeof module === "object") module.exports = exported;
  root.RunnerCore = exported;
})(globalThis);

