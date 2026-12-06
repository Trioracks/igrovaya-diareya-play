
(root => {
  const duration = 14.4;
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
  const traffic = [12.23, 12.60].map((beat, index) => ({
    id: 'traffic-' + (index + 1), kind: 'car', beat, contact: beat + .16, opens: beat - .15, closes: beat + .06, recover: car.recover,
  }));
  const obstacles = [car, ...potholes];
  const trafficReveal = 11.18;
  const laneChangeTime = .29;

  const slideAt = (dodge, time) => dodge ? clamp((time - dodge.press) / dodge.duration) : 1;
  const laneAt = (dodge, time) => dodge.from * (1 - 2 * ease(slideAt(dodge, time)));

  function crashDistance(age) {
    if (age <= 0) return 0;
    return 66 * (1 - Math.exp(-age / .44)) * (1 - ease(clamp((age - .94) / 1.52)));
  }

  function distanceAt(time, collisions) {
    return travel(time) - collisions.reduce((offset, { hazard }) => offset + crashDistance(time - hazard.contact), 0);
  }

  function crashAt(time, collision) {
    const { hazard, z: impactZ } = collision;
    const age = time - hazard.contact;
    const returnAge = hazard.recover;
    if (age >= returnAge + .42) return null;
    const isCar = hazard.kind === 'car';
    const landAge = isCar ? .56 : .48;
    const hideAge = isCar ? 1.10 : .88;
    const flightDistance = isCar ? 88 : 74;
    const landingZ = impactZ + flightDistance;
    const flight = clamp(age / landAge);
    const skid = Math.max(0, age - landAge);
    const phase = age < landAge ? 'airborne' : age < hideAge ? 'slide' : age < returnAge ? 'hidden' : 'respawn';
    return {
      id: hazard.id, kind: hazard.kind, lane: hazard.lane,
      age, phase, landAge, hideAge, returnAge, landingZ, impactZ,
      carLane: hazard.lane * (1 + .26 * (1 - Math.exp(-age / .23))),
      carZ: impactZ + 29 * (1 - Math.exp(-age / .16)),
      bikeLane: hazard.lane * (1 - .63 * (1 - Math.exp(-age / .18))),
      bikeZ: impactZ + (isCar ? 53 : 42) * (1 - Math.exp(-age / .30)),
      riderLane: hazard.lane * (1 - .57 * ease(flight) - .13 * (1 - Math.exp(-skid / .25))),
      riderZ: impactZ + flightDistance * flight + 42 * (1 - Math.exp(-skid / .22)),
      riderLift: 16 * (1 - flight) + (isCar ? 52 : 39) * 4 * flight * (1 - flight),
    };
  }

  function rivalAt(time, lane, hit, closingIn, laneChangeGap) {
    if (time < 3.68) return null;
    const sideChange = ease(clamp((time - 5.88) / 1.32));
    const catchUp = ease(clamp((time - 5.61) / (chain.align - 5.61)));
    const cruise = 320 - (time - 3.68) * 32;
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
    return { lane: -.4 * (1 - sideChange) - lane * sideChange * (1 - .43 * closingIn), ahead, targetLane: lane, pose, reach };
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

  function createRide() {
    const presses = new Map();
    const laneChanges = [];
    let lastInput = -Infinity;

    function tap(time) {
      if (time <= lastInput) return false;
      const state = at(time);
      if (state.cue) presses.set(state.cue.id, time);
      else if (state.canChangeLane) laneChanges.push({ from: state.lane, press: time, duration: laneChangeTime });
      else return false;
      lastInput = time;
      return true;
    }

    function at(time) {
      let lane = 1;
      let dodge = null;
      let cue = null;
      let nextChange = 0;
      const collisions = [];
      const holes = [];

      function advanceLane(until) {
        const limit = Math.min(until, time);
        while (nextChange < laneChanges.length && laneChanges[nextChange].press <= limit) {
          dodge = laneChanges[nextChange++];
          lane = -dodge.from;
        }
      }

      function recoveryTime() {
        const previous = collisions.at(-1);
        return previous ? previous.hazard.contact + previous.hazard.recover : 0;
      }

      function roadHazard(hazard, z) {
        const press = presses.get(hazard.id);
        if (press !== undefined && time >= press) {
          advanceLane(press);
          lane = -hazard.lane;
          dodge = { from: hazard.lane, press, duration: Math.min(.18, hazard.contact - .025 - press), hazard };
        }
        advanceLane(hazard.contact);
        if (collisions.length >= 3) return false;
        const readyAt = recoveryTime();
        if (time >= hazard.contact) {
          const occupied = dodge ? Math.sign(laneAt(dodge, hazard.contact)) || lane : lane;
          if (occupied === hazard.lane && hazard.contact >= readyAt) {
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

      for (const hazard of obstacles) {
        const impactZ = distanceAt(hazard.contact, collisions) + playerDepth;
        if (hazard.kind === 'pothole') {
          const approachOffset = collisions.reduce((offset, { hazard: previous }) => {
            const remaining = 1 - ease(clamp((time - previous.contact) / .46));
            return offset + crashDistance(hazard.contact - previous.contact) * remaining;
          }, 0);
          holes.push({ lane: hazard.lane, z: impactZ + approachOffset, variant: hazard.variant });
        }
        roadHazard(hazard, impactZ);
      }

      advanceLane(chain.contact);
      const laneAtChain = lane;
      const attackPress = presses.get(chain.id);
      const readyAt = recoveryTime();
      const chainHit = collisions.length < 3 && attackPress === undefined && time >= chain.contact && chain.contact >= readyAt;
      if (chainHit) {
        const z = distanceAt(chain.contact, collisions) + playerDepth;
        collisions.push({ hazard: { ...chain, lane }, z });
        dodge = null;
      } else if (collisions.length < 3 && attackPress === undefined && time >= Math.max(readyAt, chain.opens) && time <= chain.closes) {
        cue = { ...chain, lane };
      }
      const duck = attackPress === undefined ? 0 : ease(clamp((time - attackPress) / .12)) *
        (1 - ease(clamp((time - chain.contact - .045) / .26)));

      advanceLane(kick.contact);
      const laneAtKick = lane;
      const kickPress = presses.get(kick.id);
      const standing = collisions.length < 3 && time >= recoveryTime();
      if (kickPress === undefined && standing && time >= kick.opens && time <= kick.closes) cue = { ...kick, lane };
      const kickAge = time - kick.contact;
      const opponentSide = -lane;
      const closingIn = ease(clamp((time - kick.opens + .35) / .35)) * (1 - ease(clamp((kickAge - .16) / .48)));
      const strike = kickPress !== undefined && time >= kickPress && kickAge < 2.2 ? {
        side: opponentSide,
        age: kickAge,
        pose: kickAge < -.045 ? 'prep' : kickAge < .085 ? 'extend' : kickAge < .20 ? 'prep' : null,
        result: kickAge >= 0 ? (opponentSide > 0 ? 'river' : 'wall') : null,
        z: distanceAt(kick.contact, collisions) + playerDepth + 4,
      } : null;

      advanceLane(trafficReveal);
      const trafficLane = lane;
      const kickedRival = kickPress !== undefined && kickAge >= 0;
      const hitRival = !kickedRival && time >= traffic[0].contact;
      let rivalCrash = null;
      const incoming = traffic.map((base, index) => {
        const firstLane = kickedRival ? trafficLane : -trafficLane;
        const hazard = { ...base, lane: index === 0 ? firstLane : -firstLane };
        const z = distanceAt(hazard.contact, collisions) + playerDepth;
        const offset = collisions.reduce((sum, { hazard: previous }) => {
          const remaining = 1 - ease(clamp((time - previous.contact) / .23));
          return sum + crashDistance(hazard.contact - previous.contact) * remaining;
        }, 0);
        const crashed = roadHazard(hazard, z);
        const rivalWasHit = index === 0 && hitRival;
        if (rivalWasHit) {
          const scene = crashAt(time, { hazard, z: z + 4 });
          if (scene) rivalCrash = { ...scene, sharedCar: crashed };
        }
        return { hazard, z: z + offset, crashed: crashed || rivalWasHit, variant: index };
      });
      advanceLane(time);

      const lastHit = collisions.at(-1);
      const crash = lastHit ? crashAt(time, lastHit) : null;
      const slide = slideAt(dodge, time);
      const movingLane = dodge && slide < 1 ? laneAt(dodge, time) : lane;
      const duel = time >= chain.align && time < chain.contact + .305;
      const kickSequence = time >= kick.opens - .35 && time < kick.contact + .20;
      const canChangeLane = collisions.length < 3 && time >= recoveryTime() && slide >= 1 &&
        (!dodge?.hazard || time >= dodge.hazard.contact) && !duel && !kickSequence;
      const rivalLane = time >= trafficReveal ? trafficLane : duel ? laneAtChain : kickSequence ? laneAtKick : movingLane;
      const laneChangeGap = dodge && !dodge.hazard ? 37 * Math.sin(Math.PI * clamp((time - dodge.press) / .45)) : 0;
      const distance = distanceAt(time, collisions);
      const kmh = lastHit ? Math.round(120 * clamp((distanceAt(time + .02, collisions) - distance) / 3.42)) : speed(time);
      const carAge = time - contact;
      const carCrashed = collisions[0]?.hazard.kind === 'car';
      const carAhead = travel(contact) - travel(time) - carAge * 142;
      const lateCars = time < trafficReveal ? [] : incoming.map(({ hazard, z, crashed, variant }) => ({
        lane: hazard.lane, age: time - hazard.contact, crashed, variant,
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
      return {
        lane: movingLane, cameraLane, distance, kmh, crash, holes,
        hits: collisions.map(({ hazard }) => hazard),
        lean: laneAtChain * duck * .74, evade: laneAtChain * duck,
        rival: kickedRival || hitRival ? null : rivalAt(time, rivalLane, chainHit, closingIn, time < trafficReveal ? laneChangeGap : 0),
        rivalCrash,
        closingIn: closingIn * (standing ? 1 : 0), kick: strike, cannotRide: collisions.length >= 3,
        carLane: car.lane, carCrashed, carAhead, lateCars, engine,
        hearts: 3 - collisions.length,
        dash: (dodge?.hazard ? 4 : 1.7) * slide * (1 - slide),
        dashDirection: dodge ? -dodge.from : 0,
        trail: dodge?.hazard && time < dodge.press + dodge.duration + .115
          ? [.11, .073, .037].map(delay => laneAt(dodge, time - delay)) : [],
        canChangeLane,
        cue,
        prompt: cue !== null,
        promptLane: cue ? (cue.kind === 'chain' ? cue.lane : -cue.lane) : 0,
      };
    }

    return { at, tap };
  }

  function terminalOutcome(time, motion) {
    const crash = motion.crash;
    if (motion.cannotRide && (time >= duration || !crash || crash.age >= crash.landAge + .22)) return 'failed';
    return time >= duration ? 'complete' : null;
  }

  const exported = { contact, potholes, chain, kick, traffic, playerDepth, createRide, speed, travel, duration, terminalOutcome };
  if (typeof module !== 'undefined') module.exports = exported;
  root.Level4Ride = exported;
})(globalThis);
