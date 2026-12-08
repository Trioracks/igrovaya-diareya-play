(function (root) {
  "use strict";

  const { GROUND, DECK, SPEED, streetHeight, objectDistance } = root.RunnerCore;
  const duration = 144.3865;
  const emergencyTraffic = [
    { kind: "ambulance", start: 24.14, duration: 1.55 },
    { kind: "firetruck", start: 25.88, duration: 1.66 },
    { kind: "police", start: 27.73, duration: 1.60 },
  ];
  const courtyard = { blockWidth: 128, speed: SPEED * .73 };
  const droneCrash = {
    start: 22.2, impact: 23.30, end: 28.1,
    block: 20, facadeInset: 9, strikeInset: 5, y: 85,
  };
  const impactX = droneCrash.block * courtyard.blockWidth + droneCrash.facadeInset + droneCrash.strikeInset
    - droneCrash.impact * courtyard.speed;
  const debris = [
    [24.58, .62, 12],
    [25.20, .81, 60],
    [26.45, 1.06, 124],
    [27.08, 1.52, 188],
  ].map(([time, flightTime, arc], index) => ({
    id: "debris-" + index, kind: "debris", time, y: GROUND, variant: index,
    flight: {
      start: droneCrash.impact, land: droneCrash.impact + flightTime, x: impactX, y: droneCrash.y, arc,
    },
  }));
  const ignitionStrike = 50.59;
  const bridge = { start: 50.16, ignitionStrike, ignite: ignitionStrike + .10, firstBeat: ignitionStrike, beat: .625, strike: 59.01 };
  bridge.gapStart = bridge.strike + .30;
  bridge.exit = bridge.gapStart + .30;
  // Each trailing bay stays solid until the player has cleared it.
  const bayCount = 1 + Math.floor((bridge.strike - bridge.firstBeat) / bridge.beat);
  const bayEdge = i => bridge.start + (bridge.gapStart - bridge.start) * i / bayCount;
  const bridgeSpans = Array.from({ length: bayCount }, (_, index) => {
    const fall = bridge.firstBeat + (index + 2) * bridge.beat;
    const start = bayEdge(index);
    const end = bayEdge(index + 1);
    return {
      start, end, warn: index === 0 ? bridge.ignite : fall - bridge.beat * 1.3, fall, index,
      ignition: index === 0 ? (start + end) / 2 : start,
    };
  });
  bridgeSpans.push({ start: bridge.gapStart, end: bridge.exit, warn: bridge.strike - bridge.beat,
    fall: bridge.strike, index: bayCount });

  const runnerContacts = new WeakMap();
  function bridgeRunnerContact(runner) {
    if (runnerContacts.has(runner)) return runnerContacts.get(runner);
    // Compare the runner's foot and the fire front in deck coordinates.
    const speed = objectDistance(runner, runner.time - 1) / SPEED - 1;
    let contact = null;
    for (const span of bridgeSpans) {
      const footAtWarn = runner.time + speed * (runner.time - span.warn) - 3 / SPEED;
      const ignition = span.ignition ?? span.start;
      const fireSpeed = (span.end - ignition) / (span.fall - span.warn);
      const time = span.warn + (footAtWarn - ignition) / (speed + fireSpeed);
      if (time >= span.warn && time < span.fall && (!contact || time < contact.time)) contact = { time, span };
    }
    runnerContacts.set(runner, contact);
    return contact;
  }
  function bridgeRunnerScream(runner, time) {
    const age = time - runner.igniteAt;
    const remaining = runner.skeletonAt - time;
    if (age < 0 || remaining <= 0) return null;
    const progress = age / (runner.skeletonAt - runner.igniteAt);
    return {
      age,
      pan: .96 * (2 * progress - 1),
      gain: .64 * Math.min(1, age / .032, remaining / .065),
    };
  }

  bridge.strikes = [ignitionStrike, 51.53, 54.97, bridge.strike];
  bridge.crackleBeats = Array.from({ length: Math.ceil((bridge.strike - bridge.firstBeat) / bridge.beat) },
    (_, index) => bridge.firstBeat + index * bridge.beat)
    .filter(time => bridge.strikes.every(mark => Math.abs(time - mark) > .075));
  const specterBeats = [45.84, 46.465, 47.09];
  const blastAt = 80.96; // Attack of «-тар-» in «петарду» on the release mix.
  const pigRide = {
    start: 70.59, end: blastAt, mount: .60,
    throws: [72.465, 73.715, 74.965, null, 76.215, 77.465, 78.715, 79.965, null, null]
      .map((target, i) => ({ index: i, launch: 71.28 + i, hit: 71.74 + i, target })),
  };
  const monumentCue = { arrival: 69.18, change: 71.56, turn: 72.56 };
  const villageAttack = {
    turn: monumentCue.turn,
    fires: [
      [72.79, 73.715], [73.23, 74.965, true], [74.31, 76.215],
      [75.56, 77.465, true], [76.81, 78.715],
    ].map(([igniteAt, time, hoop], index) => ({
      id: "village-fire-" + index, kind: hoop ? "fireHoop" : "groundFire", look: "village",
      time, igniteAt, width: hoop ? 34 : 24, height: 15,
      ...(hoop ? { dropAt: time - 1.49, landAt: time - .88 } : {}),
    })),
  };
  villageAttack.strikes = villageAttack.fires.map(fire => ({ at: fire.igniteAt, target: fire.time }));
  const southStart = 81.40; // Next vocal entrance, «Армяне».
  const southExit = { impact: 88.18, cut: 88.30, end: 88.48 };
  const runnerLeap = { lead: .30, duration: .60, height: 46 };
  const southLeap = { ...runnerLeap, previewLead: 1.04 };
  const collapse = { start: 90.16, landing: 91.14 };
  const tackles = [92.05, 93.72, 95.55, 97.26];
  const football = { start: collapse.landing, tackles, tackle: tackles.at(-1), leap: runnerLeap,
    referee: 98.45, whistle: 99.26, end: 100.08 };
  const foundry = {
    start: football.end, assembly: 102.40, city: 104.66, giant: 107.36, end: 110,
    eyes: 103.84, robotLand: 104.08, approach: 104.14,
    encounters: [
      { kind: "worker", variant: "foreman", time: 100.78,
        approach: { start: football.end, distance: 301, settle: .28 } },
      { kind: "machinePart", variant: "gear", time: 101.38,
        approach: { start: football.end, distance: 325, settle: .48 } },
      { kind: "worker", variant: "riveter", time: 102.08 },
      { kind: "machinePart", variant: "coupling", time: 102.96, speed: 220, drop: 102.40, land: 102.65 },
      { kind: "machinePart", variant: "gauntlet", time: 103.63, drop: 102.64, land: 102.92 },
    ].map(object => ({ id: "factory-" + object.variant, look: "factory", speed: 35, y: 175, ...object })),
    parts: [
      ["legL", 102.68, 102.98, 103.38], ["legR", 102.76, 103.05, 103.43],
      ["torso", 102.86, 103.20, 103.52], ["armL", 102.99, 103.30, 103.58],
      ["armR", 103.08, 103.39, 103.64], ["coupler", 103.18, 103.48, 103.70],
      ["head", 103.33, 103.64, 103.79],
    ].map(([id, drop, land, join]) => ({ id, drop, land, join })),
    bombs: [
      [104.68, 104.97, 105.40, 105.85, 106.30, false],
      [105.94, 106.19, 106.64, 107.10, 107.52, false],
      [107.36, 108.36, 109.55, 109.60, 110.00, true],
    ].map(([appear, throwAt, land, time, end, giant], index) => ({
      id: "pumpkin-" + index, kind: "pumpkin", look: "burningCity", speed: 0, y: 180,
      appear, throwAt, land, time, blastDuration: end - time, end, giant,
    })),
  };
  foundry.roadBombs = [
    [105.12, 105.75, 106.12, 106.48, 106.71],
    [105.66, 106.49, 107.26, 107.72, 107.99],
  ].map(([throwAt, land, time, start, end], index) => {
    const gap = { id: "pumpkin-gap-" + index, kind: "pumpkinCut", start, end, openAt: time };
    return {
      id: "pumpkin-road-" + index, kind: "pumpkin", look: "burningCity", y: 180,
      appear: throwAt - .11, throwAt, land, time, end: time + .62, blastDuration: .62, gap,
    };
  });
  const ending = {
    start: foundry.end, gogol: 112.76, portal: 114.96, protest: 115.30, papers: 118.20,
    chaos: 120.48, rewind: 124.30, collapse: 127.74, close: 130.50, escape: 134.30,
    finish: 139.40, end: duration,
    courthouse: { rise: 119.62, windup: 120.07, impact: 120.48, clear: 122.32 },
    police: { kind: "police", start: 120.48, duration: .58, arrival: 120.27, throwAt: 120.59, impact: 121.06, cut: 121.21, end: 121.56, pickup: 121.81 },
    rockets: Array.from({ length: 7 }, (_, i) => ({ launch: 122.02 + i * 2, impact: i === 6 ? 135.18 : 122.76 + i * 2 })),
    sounds: [
      [114.99, "foundry-pop", .88], [118.36, "crash", .80], [119.84, "thunder", .79],
      [120.48, "boss-slam", .91], [121.77, "boss-slam", 1.1], [122.39, "bridge-debris", .70], [126.71, "boss-slam", .95], [127.98, "crash", .92],
      [130.65, "gorilla-roar", 1], [131.15, "crash", .78], [132.21, "boss-slam", .9],
    ].map(([time, sound, rate]) => ({ time, sound, rate })),
    fracture: { id: "last-fracture", kind: "fracture", start: 138.55, end: 138.92, openAt: 135.56 },
    encounters: [
      ["study", "books", 110.88], ["study", "manuscripts", 111.93], ["study", "ink", 113.47],
      ["protest", "signBearer", 116.42, "gopnik", 115.30],
      ["protest", "megaphone", 117.28, "gopnik", 116.12],
      ["protest", "leafletRunner", 118.40, "gopnik", 117.22],
      ["protest", "fence", 119.12], ["protest", "leafletCrate", 119.86],
      ["chaos", "tire", 120.90], ["chaos", "thug", 121.90, "gopnik"],
      ["chaos", "masonry", 122.60], ["chaos", "bentBarrier", 123.60], ["chaos", "brick", 124.80],
      ["chaos", "thug", 125.55, "gopnik"], ["chaos", "roadSign", 126.40], ["chaos", "wave", 127.10],
      ["chaos", "thug", 128.15, "gopnik"], ["chaos", "lowBarrier", 129.00], ["chaos", "ember", 129.95],
      ["chaos", "thrownCar", 131.25], ["chaos", "wave", 132.60], ["chaos", "thug", 133.65, "gopnik"],
      ["chaos", "rubbish", 135.05], ["chaos", "fallenSign", 136.91],
    ].map(([look, variant, time, kind = "barrier", appear]) => ({
      id: look + "-" + variant + "-" + time, look, variant, time, kind, appear,
      punchable: variant === "megaphone" || variant === "thug", y: GROUND,
      ...(variant === "megaphone" ? { punchRange: 52 } : {}),
      ...(look === "protest" && kind === "gopnik"
        ? { speed: 70, approach: { start: appear, distance: 351, settle: .30 } }
        : { speed: 0 }),
    })),
  };
  const actionSounds = [
    ...villageAttack.strikes.map(strike => [strike.at, "village-laser", .91]),
    ...villageAttack.fires.filter(fire => fire.kind === "fireHoop")
      .flatMap(fire => [[fire.dropAt, "village-hoop-drop", .94], [fire.landAt, "village-flame", 1.16]]),
    ...foundry.roadBombs.flatMap(bomb => [[bomb.throwAt, "village-hoop-drop", 1.24, .65], [bomb.time, "road-break", .84]]),
    [ending.police.impact, "police-blast", 1],
    [ending.police.pickup, "hoop-bonus", 1.34, .70],
    ...ending.rockets.map(shot => {
      const final = shot === ending.rockets.at(-1);
      return [shot.impact, "rocket-hit", final ? .72 : 1.15, final ? 1.48 : .82];
    }),
    [ending.fracture.openAt, "road-break", .72],
  ].map(([time, sound, rate, gain]) => ({ time, sound, rate, gain }));
  const storyCues = {
    bomb: { kind: "bomb", start: 34.53, impact: 35.06, cut: 35.16, end: 35.38, sound: "crash" },
    titan: { kind: "titan", start: 38.84, impact: 39.25, cut: 39.34, end: 39.56, sound: "thunder" },
    crows: { kind: "crows", start: 41.17, impact: 41.91, cut: 42.00, end: 42.20 },
    vampire: { kind: "vampire", start: 46.96, impact: 47.70, cut: 47.80, end: 48.01, sound: "hit" },
  };
  const storyTransitions = Object.values(storyCues);
  const transitionAt = time => storyTransitions.find(cue => time >= cue.start && time < cue.end);
  const castleStairs = { start: 42.27, end: 43.52, bottom: 166, top: 106, steps: 12 };
  const outskirtsStart = bridge.exit + .16;
  const villageCheckpoint = { id: "village", time: outskirtsStart };
  const previousCheckpoints = [
    villageCheckpoint,
    { id: "gogol", time: ending.start },
  ];
  const cuts = [
    [29.06, "cemetery", 285],
    [30.16, "city", 163],
    [32.04, "jungle", 260],
    [storyCues.bomb.cut, "olympus"],
    [storyCues.titan.cut, "city"],
    [storyCues.crows.cut, "castle"],
    [storyCues.vampire.cut, "city"],
    [bridge.start, "bridge"],
    [outskirtsStart, "outskirts"],
    [monumentCue.arrival, "village"],
    [southStart, "south"],
    [southExit.cut, "city"], [collapse.start, "collapse"],
    [football.start, "football"], [foundry.start, "factory"], [foundry.assembly, "assembly"],
    [foundry.city, "burningCity"], [foundry.giant, "giantPumpkin"], [ending.start, "study"],
    [ending.protest, "protest"], [ending.chaos, "chaos"], [ending.finish, "finish"],
  ];
  function stageAt(time) {
    return cuts.findLast(([start]) => start <= time)?.[1] ?? "city";
  }

  function roadEncounterVisible(object, stage) {
    const look = object.look ?? "city";
    return look === stage || (object.kind === "gopnik" &&
      ((look === "village" && stage === "outskirts") || (look === "outskirts" && stage === "village")));
  }

  function encounterDistance(object, time, actorX) {
    const distance = objectDistance(object, time);
    if (object.entryAt === undefined) return distance;
    const mergeAt = object.time - .40;
    if (time >= mergeAt) return distance;
    const entryOffset = Math.max(0, 410 - actorX - objectDistance(object, object.entryAt));
    const remaining = Math.min(1, (mergeAt - time) / (mergeAt - object.entryAt));
    return distance + entryOffset * remaining ** 2;
  }

  function encounterEntry(time, look) {
    // Outskirts and village are one continuous stretch of road.
    const stretch = look === "village" ? "outskirts" : look;
    return cuts.findLast(([start, stage]) => start < time - .40 && stage === stretch)?.[0] ?? 0;
  }

  const terrain = [
    [0, GROUND], [.78, GROUND], [1.70, 148], [3.20, 148], [4.40, 185],
    [5.55, 185], [6.65, 154], [8.12, 154], [9.45, 178], [11.85, 178],
    [12.85, 168], [15.38, 168], [16.37, 181], [17.34, 181], [18.20, 157],
    [19.25, 157], [20.20, GROUND], [27.90, GROUND], [28.43, 187],
    [31.45, 187], [32.60, 163], [35.7, 163], [36.71, 180],
    [39.65, 180], [40.7, 158], [castleStairs.start, castleStairs.bottom],
    [castleStairs.end, castleStairs.top], [46.98, castleStairs.top], [47.80, 138],
    [48.5, GROUND], [49.8, 163], [59.25, 163], [60.0, 181],
    [64.6, 186], [66.2, GROUND], [73, GROUND], [74.8, 153],
    [78.8, 153], [79.7, 179], [88.3, 179], [89.8, 159],
    [collapse.start, 159], [collapse.landing, 175], [foundry.city - .01, 175], [foundry.city, 180], [ending.start - .01, 180], [ending.start, GROUND],
  ];
  const gaps = [
    { id: "worksite-gap", start: 7.01, end: 9.16, kind: "worksite" },
    { id: "detour-gap", start: 14.51, end: 18.55, kind: "detour" },
    { id: "castle-gap-1", start: 43.88, end: 44.14, kind: "castle" },
    { id: "castle-gap-2", start: 45.14, end: 45.39, kind: "castle" },
    { id: "bridge-gap", start: bridge.gapStart, end: bridge.exit, kind: "bridge" },
    ...foundry.roadBombs.map(bomb => bomb.gap),
    ending.fracture,
  ];
  const detourPlatforms = [
    [7.12, 7.64, 131, "scaffold"], [7.80, 8.26, 124, "scaffold"], [8.42, 8.88, 133, "scaffold"],
    [14.63, 15.14, 149, "car"], [15.25, 15.77, 126, "truck"],
    [15.88, 16.39, 100, "roof"], [16.50, 17.02, 105, "roof"], [17.13, 17.64, 116, "roof"],
    [17.75, 18.27, 140, "terrace"],
  ].map(([start, end, y, kind]) => ({ start, end, y, kind }));
  const jungleCombat = {
    start: 32.04, end: storyCues.bomb.cut, windup: .24, roundsPerBurst: 3, interval: .056,
    helicopterStart: 34.0, helicopterSpeed: 300,
    bombs: [
      { start: 34.53, impact: 34.82, x: 174 },
      { start: 34.66, impact: 34.94, x: 138 },
      { start: 34.78, impact: 35.06, x: 102 },
    ],
    soldiers: [
      [32.10, "right", 279, 163],
      [32.58, "left", 24, 167],
      [33.05, "below", 120, 209],
      [33.52, "tree", 157, 109],
      [33.935, "right", 230, 163, .125, .036, .108],
      [34.205, "tree", 188, 106, .145, .038, .132],
    ].map(([spawn, entry, x, y, windup, interval, enterDuration], index) => ({
      id: "jungle-soldier-" + entry + "-" + (index + 1), kind: "soldier", legs: 1,
      spawn, entry, x, y, windup, interval, enterDuration,
    })).concat({
      id: "jungle-soldier-runner", kind: "soldier", entry: "runner",
      spawn: 33.63, time: 34.50, speed: 340, shotAt: 34.54, interval: .036,
    }),
  };
  const olympusClouds = [
    { start: 35.68, end: 36.12, y: 134, kind: "cloud", coins: [35.79, 35.99] },
    { start: 37.43, end: 37.97, y: 145, kind: "cloud", coins: [37.56, 37.79] },
  ];
  // Stressed «бис / -вис», measured in the repeated vocal. Deck strikes have their own entries below.
  const refrainHits = [[1.53, 288], [4.02, 144], [8.99, 318],
    [121.53, 144], [124.02, 318], [129.01, 288], [131.53, 144], [134.02, 318], [139.01, 288]];
  const lightning = [
    [2.06, 305], [5.86, 125], [9.17, 300, true], [13.08, 204],
    [17.50, 91], [20.72, 303], [22.00, 154], [27.60, 314],
    ...cuts.filter(([, , x]) => x !== undefined).map(([start, , x]) => [start, x, true]),
    ...bridge.strikes.map(mark => [mark, 0, true]),
    [ending.chaos, 288, true], [ending.close, 318, true],
    ...refrainHits.map(([start, x]) => [start, x, true]),
    [monumentCue.change, 0, true],

  ].sort(([a], [b]) => a - b);
  function lightningAt(time) {
    return lightning.findLast(([mark]) => mark <= time && time < mark + .36);
  }

  const accentMarks = [
    ...lightning.map(([mark]) => mark), bridge.ignite, ...bridge.crackleBeats,
    blastAt, southStart, southExit.impact, southExit.cut, collapse.start, football.start, football.referee, football.whistle,
    ...cuts.map(([mark]) => mark).filter(mark => mark >= foundry.start),
    foundry.eyes, foundry.robotLand,
    ...foundry.encounters.map(object => object.land).filter(Number.isFinite),
    ...foundry.parts.map(part => part.land),
    ...foundry.bombs.map(bomb => bomb.time),
    ending.gogol, ending.portal, ending.papers, ending.rewind, ending.collapse, ending.close, ending.escape, ending.police.cut,
    ...ending.sounds.map(cue => cue.time),
    ...actionSounds.map(cue => cue.time).filter(mark => mark >= foundry.start),
    ...ending.rockets.map(shot => shot.launch),
  ];
  function syncAccentTime(sample, interpolated, songEnd = duration) {
    const earlier = Math.min(sample, interpolated), later = Math.max(sample, interpolated);
    // The media clock controls cuts and musical cues. Interpolate the motion between them.
    const crosses = mark => earlier < mark && mark <= later;
    return crosses(songEnd) || accentMarks.some(crosses) ? sample : interpolated;
  }

  const street = [
    // Single hazards introduce the jump before the two platform runs.
    [2.7, "barrier"], [4.965, "gopnik"], [9.965, "gopnik"], [11.215, "gopnik"], [13.09, "gopnik"],
    [19.965, "gopnik"], [21.45, "barrier"], [22.715, "gopnik"], [28.715, "gopnik"], [31.465, "gopnik"],
    [36.84, "gopnik"], [38.715, "gopnik"], [40.59, "gopnik"],
    [43.09, "gopnik", 19], [44.59, "gopnik", 19],
    [48.715, "gopnik"], [49.715, "gopnik"],

    // The burning runner doubles back. The next runner arrives one beat later to leave room for both jumps.
    [51.465, "gopnik"], [53.34, "gopnik", undefined, "bridge-flare"], [55.215, "gopnik"],
    [56.465, "gopnik"], [57.715, "gopnik", undefined, "bridge-feint"],
    [60.59, "gopnik"], [61.84, "gopnik"], [63.715, "gopnik"], [64.965, "barrier"],
    [66.215, "gopnik"], [67.06, "barrier"], [68.715, "gopnik"],
    [pigRide.start, "gopnik", 8, "pig-keeper"], [72.465, "gopnik", 8, "grandmother"],
    [73.715, "gopnik", 34, "elder"], [74.965, "gopnik", 22, "grandmother"],
    [76.215, "gopnik", 46, "elder"], [77.465, "gopnik", 54, "grandmother"],
    [78.715, "gopnik", 52, "elder"], [79.965, "gopnik", 8, "grandmother"],

    // After the firecracker landing, pairs on consecutive beats break up the two-beat rhythm.
    [82.465, "gopnik", 30], [83.09, "gopnik", 30, "jumper"], [84.34, "gopnik", 34],
    [85.25, "gopnik", 30, "jumper"],
    [86.215, "gopnik", 30], [87.465, "gopnik", 34],
    [89.09, "gopnik"], [89.965, "gopnik"],
  ];

  function makeLevel(length = duration, { legacyBridge = false, legacyCheckpoints = false } = {}) {
    const roadObjects = street.map(([mark, kind, speed, appearance]) => {
      const look = stageAt(mark);
      const time = legacyBridge && mark === 55.215 ? 54.59 : mark;
      const variant = legacyBridge && look === "bridge" ? undefined : appearance;
      const waxAt = look === "village" ? pigRide.throws.find(throwCue => throwCue.target === time)?.hit : undefined;
      return {
        id: kind + "-street-" + time, time, kind, look, speed, variant,
        ...(look === "south" && variant === "jumper" ? { leap: southLeap } : {}),
        ...(variant === "bridge-feint" ? { leap: { lead: .255, duration: .51, height: 46 } } : {}),
        waxAt: waxAt < villageAttack.strikes[0].at ? waxAt : undefined,
        y: streetHeight(terrain, time), followsStreet: kind === "gopnik",
        entryAt: kind === "gopnik" ? encounterEntry(time, look) : undefined,
      };
    });
    const burningRunner = roadObjects.find(object => object.variant === "bridge-flare");
    const ignition = burningRunner && bridgeRunnerContact(burningRunner);
    let bridgeSprinter;
    if (ignition) {
      const fleeSpeed = 310;
      const igniteAt = ignition.time;
      const time = igniteAt - objectDistance(burningRunner, igniteAt) / fleeSpeed;
      bridgeSprinter = {
        ...burningRunner, id: burningRunner.id + "-return", time, igniteAt, skeletonAt: time + .155, burnoutAt: time + .46,
        variant: "bridge-sprint", direction: 1, speed: fleeSpeed + SPEED, entryAt: undefined,
      };
      roadObjects.push(bridgeSprinter);
    }
    const pickups = [
      { id: "nick-coin", kind: "coin", time: 19.58, y: streetHeight(terrain, 19.58) },
      ...olympusClouds.flatMap(cloud => cloud.coins.map(time => ({
        id: "cloud-coin-" + time, kind: "coin", time, y: cloud.y, look: "olympus", surface: "deck",
      }))),
    ];
    const encounters = [
      ...specterBeats.map((time, variant) => ({
        id: "castle-skull-" + (variant + 1), kind: "fireSkull", look: "castle", variant,
        time, speed: 70, y: streetHeight(terrain, time), followsStreet: true,
        entryAt: encounterEntry(time, "castle"),
      })),
      ...football.tackles.map((time, index) => ({
        id: time === football.tackle ? "football-slide" : "football-slide-" + (index + 1),
        kind: "gopnik", look: "football", time, y: GROUND,
        ...(time === football.tackle ? { leap: football.leap } : {}),
      })),
    ];
    const hazards = villageAttack.fires.map(fire => ({ ...fire, y: streetHeight(terrain, fire.time) }));
    const objects = roadObjects.concat(debris, pickups, encounters, hazards, foundry.encounters,
      foundry.bombs.filter(bomb => !bomb.giant), ending.encounters);
    return {
      duration: length, terrain, objects: objects.sort((a,b) => a.time - b.time),
      bridge, bridgeSprinter, collapse, southStart, southExit, football, foundry, ending, gaps, blastAt, pigRide, villageAttack, jungleCombat,
      actionSounds, checkpoints: legacyCheckpoints ? previousCheckpoints : [villageCheckpoint],
      jumpBeat: .625, platforms: [...detourPlatforms, ...olympusClouds],
    };
  }

  root.FirstLevel = {
    roadEncounterVisible, encounterDistance, bridgeSpans, bridgeRunnerContact, bridgeRunnerScream,
    makeLevel, duration, lightning, lightningAt, syncAccentTime, emergencyTraffic, stageAt, monumentCue, jungleCombat, specterBeats, bridge, blastAt, villageAttack, storyCues, storyTransitions, transitionAt, castleStairs,
    collapse, southExit, football, foundry, ending, southStart, courtyard, droneCrash: { ...droneCrash, x: impactX },
    reversals: [52.20, 54.72, 57.20, ending.rewind],
    freezes: [],
  };
})(globalThis);

