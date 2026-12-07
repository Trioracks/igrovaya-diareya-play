(() => {
  const stage = document.querySelector('.stage');
  const canvas = document.querySelector('#scene');
  const ctx = canvas.getContext('2d');
  const snow = document.querySelector('#snow').getContext('2d');
  const defeat = document.querySelector('#defeat').getContext('2d');
  const hud = document.querySelector('.hud');
  const localTrack = document.querySelector('#track');
  const campaign = window.frameElement?.campaign;
  const track = campaign?.track ?? localTrack;
  const trackSource = new URL(localTrack.dataset.src, location.href).href;
  if (!campaign?.track) {
    track.preload = 'auto';
    track.src = trackSource;
  }
  const crashHit = document.querySelector('#crash-hit');
  const crashMetal = document.querySelector('#crash-metal');
  const railClank = document.querySelector('#metro-rail-clank');
  const crashRoad = document.querySelector('#crash-road');
  const crashLand = document.querySelector('#crash-land');
  const chainHit = document.querySelector('#chain-hit');
  const chainSwing = document.querySelector('#chain-swing');
  const rivalKick = document.querySelector('#rival-kick');
  const rivalWall = document.querySelector('#rival-wall-hit');
  const rivalBikeBlast = document.querySelector('#rival-bike-blast');
  const makarevichHurt = document.querySelector('#makarevich-hurt');
  const makarevichLock = document.querySelector('#makarevich-lock');
  const makarevichCall = document.querySelector('#makarevich-call');
  const fighterPass = document.querySelector('#fighter-pass');
  const fighterGuns = document.querySelector('#fighter-guns');
  const airbaseDeparture = document.querySelector('#airbase-departure');
  const echoSlam = document.querySelector('#getaway-echo-slam');
  const rivalShot = {
    left: document.querySelector('#getaway-rival-shot-left'),
    right: document.querySelector('#getaway-rival-shot-right'),
  };
  const policeZap = document.querySelector('#getaway-police-zap');
  const policeVoice = document.querySelector('#getaway-police-voice');
  const boostSound = document.querySelector('#boost-sound');
  const patrolSiren = document.querySelector('#patrol-siren');
  const patrolMegaphone = document.querySelector('#patrol-megaphone');
  const bridgeWarning = document.querySelector('#bridge-warning');
  const steamerHorn = document.querySelector('#steamer-horn');
  const forestSplat = document.querySelector('#forest-splat');
  const rivalSplash = document.querySelector('#rival-splash');
  const spillSplash = document.querySelector('#spill-splash');
  const heardSpills = new Set();
  const clubGlass = document.querySelector('#club-glass');
  const clubPaint = document.querySelector('#club-paint');
  const clubRift = document.querySelector('#club-rift');
  const clubMicImpact = document.querySelector('#club-mic-impact');
  const clubDrumCrash = document.querySelector('#club-drum-crash');
  const comicVoice = document.querySelector('#comic-voice');
  const comicScore = document.querySelector('#comic-score');
  const comicMotor = document.querySelector('#comic-motor');
  const comicSteps = document.querySelector('#comic-steps');
  const effects = [crashHit, crashMetal, railClank, crashRoad, crashLand, chainHit, chainSwing, rivalKick, rivalWall, rivalBikeBlast,
    echoSlam, rivalShot.left, rivalShot.right, policeZap, policeVoice, boostSound, patrolMegaphone, bridgeWarning, steamerHorn,
    makarevichHurt, makarevichLock, makarevichCall, fighterPass, fighterGuns, airbaseDeparture,
    forestSplat, rivalSplash, spillSplash, clubGlass, clubPaint, clubRift, clubMicImpact, clubDrumCrash, comicVoice, comicScore, comicMotor, comicSteps];
  const activation = document.querySelector('#audio-activation');
  const replayButton = document.querySelector('#replay');
  const rhythmButton = document.querySelector('#rhythm');
  const driftControl = document.querySelector('#drift-control');
  const driftTap = document.querySelector('#drift-tap');
  const driftMeter = document.querySelector('#drift-meter');
  const clubChoice = document.querySelector('#club-choice');
  const speed = document.querySelector('#speed');
  const place = document.querySelector('#race-place');
  const placeNumber = document.querySelector('#place-number');
  const scoreValue = document.querySelector('#campaign-score-value');
  const rampFade = document.querySelector('#ramp-fade');
  const { createScore, meter } = window.Level4RideScore;
  const campaignFlow = campaign?.mode === 'watch' ? null : campaign?.flow;
  const { prepareOpening: replayOpening } = window.Level4RideResult;
  const telemetry = campaign?.telemetry && campaign.mode !== 'watch'
    ? window.Level4RideTelemetry.createTelemetry((kind, details) => campaign.telemetry(kind, details)) : null;
  const { roadZone } = window.Level4Ride;
  const engineStatus = document.querySelector('.engine-status');
  const raceTime = document.querySelector('#race-time');
  const hearts = document.querySelector('#hearts');
  const bossHealth = document.querySelector('#boss-health');
  const bossHealthTrack = document.querySelector('#boss-health-track');
  const bossResult = document.querySelector('#boss-result');
  const bossSubtitle = document.querySelector('#boss-subtitle');
  const mirrorLeft = document.querySelector('#mirror-left').getContext('2d');
  const mirrorRight = document.querySelector('#mirror-right').getContext('2d');
  const mirrorTransition = document.createElement('canvas').getContext('2d');
  mirrorTransition.canvas.width = mirrorLeft.canvas.width;
  mirrorTransition.canvas.height = mirrorLeft.canvas.height;
  const revScale = document.querySelector('#rev-scale');
  const error = document.querySelector('#error');
  const caughtLabel = document.querySelector('#caught');
  const arrestTitle = document.querySelector('#arrest-title');
  const arrestScreen = document.querySelector('#arrest-screen');
  const arrestOptions = document.querySelector('#arrest-options');
  const continueButton = document.querySelector('#continue');
  const continueStatus = document.querySelector('#continue-status');
  const exitLink = document.querySelector('#exit');
  const clock = window.RunnerCore.createSongClock();
  const engine = window.Level4Engine.create();
  const riderEngine = window.Level4Engine.createRider(
    document.querySelector('#engine-rumble'), document.querySelector('#engine-load'), document.querySelector('#tire-grind'));
  const { contact, potholes, chain, kick, traffic, venue, barrier, south, forest, city, departure, createRide,
    ignitionAt, ignitionDeadline, playerDepth } = window.Level4Ride;
  const { trainSoundAt } = window.Level4GetawayFinale;
  const comicMenu = document.querySelector('#comic-menu');
  const comicSkip = document.querySelector('#comic-skip');
  const comicCtx = document.querySelector('#comic-scene').getContext('2d');
  const comic = window.Level4GetawayComic.create(comicCtx, stage, document.querySelector('#comic-caption'), {
    leap: boostSound, blast: rivalBikeBlast, hit: crashHit, metal: crashMetal, fall: crashLand,
    motor: comicMotor, footsteps: comicSteps, swing: chainSwing,
    plane: airbaseDeparture, shout: makarevichHurt, guitar: clubMicImpact, voice: comicVoice,
  });
  const review = new URLSearchParams(location.search);
  const startsAsGoblin = review.get('from') === 'goblin';
  const openingAt = startsAsGoblin ? ignitionAt : review.get('from') === 'fall' ? departure.wipe + .08 : 0;
  let continues = 2;
  let continueOpening = openingAt;
  let score = createScore(0);
  let localPoints = 0;
  let attemptOpening = 0;
  let attemptTaps = [];
  let attemptClosed = true;
  const directions = new Set();
  let state = 'loading';
  let steering = 0;
  let lastFrame = 0;
  let idleHandle = 0;
  let frameHandle = 0;
  let volume = 1;
  let pausedAt = 0;
  let pausedState = null;
  let pausedSounds = [];
  let resumeTrack = false;
  let shownTime = 0;
  let fatalClock = null;
  let outroClock = null;
  let comicAt = 0;
  let comicTime = 0;
  let scoreStarted = false;
  let engineReady = false;
  let engineActive = false;
  let sirenActive = false;
  let heardImpact = null;
  let heardLanding = false;
  let heardSwing = null;
  let heardKick = null;
  let heardFinish = null;
  let heardBoost = false;
  let forestLandings = 0;
  let heardForestHit = false;
  const heardCity = new Set();
  let heardRivalImpact = null;
  let heardRivalLanding = null;
  let heardRift = false;
  let heardMicImpact = false;
  let heardStageCrash = false;
  let heardClubJump = false;
  let ride = createRide();

  crashHit.volume = .64;
  crashHit.playbackRate = 2.2;
  crashHit.preservesPitch = false;
  crashMetal.volume = .68;
  crashMetal.playbackRate = 1.17;
  railClank.volume = .81;
  crashRoad.volume = .82;
  crashLand.volume = .86;
  crashLand.playbackRate = .92;
  patrolSiren.volume = 0;
  patrolSiren.preservesPitch = false;
  patrolMegaphone.volume = .64;
  bridgeWarning.volume = .65;
  steamerHorn.volume = .77;
  chainHit.volume = .78;
  chainSwing.volume = .60;
  chainSwing.playbackRate = 1.24;
  rivalKick.volume = .75;
  rivalWall.volume = .72;
  rivalBikeBlast.volume = .83;
  rivalBikeBlast.playbackRate = .92;
  makarevichHurt.volume = .84;
  makarevichLock.volume = .52;
  makarevichLock.playbackRate = .83;
  makarevichLock.preservesPitch = false;
  makarevichCall.volume = .26;
  makarevichCall.preservesPitch = false;
  fighterPass.volume = .65;
  fighterGuns.volume = .75;
  airbaseDeparture.volume = .67;
  rivalShot.left.volume = .86;
  rivalShot.right.volume = .86;
  policeZap.volume = 1;
  policeVoice.volume = .54;
  boostSound.volume = .64;
  boostSound.playbackRate = 1.12;
  forestSplat.volume = .81;
  rivalSplash.volume = .81;
  spillSplash.volume = .54;
  spillSplash.playbackRate = 1.37;
  clubGlass.volume = .78;
  clubPaint.volume = .82;
  clubRift.volume = .56;
  clubMicImpact.volume = .90;
  clubDrumCrash.volume = .94;
  comicVoice.volume = .31;
  comicVoice.preservesPitch = false;
  const effectVolumes = effects.map(effect => effect.volume);
  let rampDim = 0;
  const stageUi = window.Level4Stage.create(stage, nextVolume => {
    track.volume = volume ? track.volume / volume * nextVolume : nextVolume;
    volume = nextVolume;
    track.muted = volume === 0;
    for (const effect of effects) effect.muted = track.muted;
    updateEffectVolumes();
    if (track.muted) hushEngine();
  });

  function remainingContinues() {
    return campaignFlow?.remaining?.() ?? continues;
  }

  function setState(next) {
    state = next;
    stage.dataset.state = next;
    const titleVisible = next === 'title' || (next === 'loading' && !openingAt && !review.has('frame'));
    stageUi.showTitle(titleVisible);
    if (titleVisible) {
      scoreValue.textContent = String(campaignFlow?.score?.(4, 0) ?? 0).padStart(4, '0');
      scoreValue.parentElement.hidden = false;
    }
    stageUi.showPause(['running', 'comic', 'paused'].includes(next), next === 'paused' || next === 'resuming');
    activation.hidden = true;
    replayButton.hidden = next !== 'complete' && next !== 'defeated';
    comicMenu.hidden = next !== 'complete' || stage.dataset.gateView !== 'comic';
    const arrestMenu = next === 'continue' || next === 'gameover';
    arrestOptions.hidden = !arrestMenu;
    continueButton.hidden = next !== 'continue';
    if (arrestMenu) {
      const remaining = remainingContinues();
      continueStatus.textContent = remaining > 0 ? 'Продолжения ' + remaining : 'Game Over';
      (remaining > 0 ? continueButton : exitLink).focus();
    }
  }

  function hushEngine() {
    engine.silence();
    engine.updateTrains([], false);
    riderEngine.silence();
    patrolSiren.pause();
    patrolSiren.volume = 0;
    sirenActive = false;
    track.volume = volume;
    engineActive = false;
  }

  function setRampFade(amount) {
    if (rampDim === amount) return;
    rampDim = amount;
    rampFade.hidden = amount === 0;
    rampFade.style.opacity = amount;
    updateEffectVolumes();
  }

  function updateEffectVolumes() {
    effects.forEach((effect, index) => {
      effect.volume = effectVolumes[index] * (1 - rampDim) * volume;
    });
  }

  function mixEngine(motion, gain = 1) {
    const mediaRunning = !track.paused && !track.seeking && track.readyState >= 2;
    const audible = state === 'running' && !document.hidden && !track.muted &&
      (mediaRunning || outroClock) && !motion.defeat;
    const carGain = audible ? motion.engine.gain * gain : 0;
    if (engineReady && carGain) {
      engine.update({ ...motion.engine, gain: carGain * volume });
      engineActive = true;
    } else if (engineActive) {
      engine.silence();
      engineActive = false;
    }
    const boosted = audible && motion.boost?.active && !motion.departure.foot;
    const pickup = motion.departure.rescue;
    const finale = motion.getaway?.finale;
    const platform = finale?.metro?.platform;
    const exitAge = finale?.metro?.exit?.age ?? -Infinity;
    const trainFade = Math.max(0, Math.min(1, 1 - exitAge / .46));
    const trains = audible && platform?.age >= 0 && trainFade > 0
      ? platform.trains.map(train => {
        const sound = trainSoundAt(train, motion.distance + playerDepth);
        return { ...sound, gain: sound.gain * trainFade * gain };
      }) : [];
    engine.updateTrains(volume === 1 ? trains : trains.map(train => ({ ...train, gain: train.gain * volume })), audible);
    const trainLevel = Math.max(0, ...trains.map(train => train?.gain ?? 0));
    const stunAge = motion.getaway?.officer?.stunAge ?? -Infinity;
    const zapEmphasis = stunAge >= 0 ? Math.max(0, 1 - stunAge / 1.16) ** .68 : 0;
    const rescueBike = audible && (pickup || motion.getaway);
    const throttle = finale?.restart ? .18 + .73 * finale.restart.value
      : finale?.phase === 'surface' ? Math.min(1, .30 + Math.max(0, motion.getaway.kmh - 170) / 180 + .26 * (finale.makarevich?.surge ?? 0))
      : motion.getaway ? Math.min(1, .23 + motion.getaway.kmh / 200) : pickup
      ? .73 - .56 * Math.max(0, Math.min(1, pickup.age / departure.rescue.stop))
      : Math.max(0, Math.min(1, (motion.kmh - 115) / 41));
    const fadeAge = (motion.boost?.age ?? 0) - south.boost.acceleration - .18;
    const fade = Math.max(0, Math.min(1, fadeAge / 2.2));
    const presence = pickup && !motion.getaway ? .15 + .63 * Math.max(0, Math.min(1, (pickup.age + 1.3) / 1.4))
      : 1 - .58 * fade * fade * (3 - 2 * fade);
    const drift = Math.max(Math.abs(motion.woodland.lean), .74 * (motion.city.ram?.braking ?? 0));
    const turnAt = shownTime >= departure.turnAt ? departure.turnAt : forest.turnAt;
    const braking = pickup && !motion.getaway ? pickup.phase === 'approach' ? .55 : 0
      : Math.max(0, Math.min(1, 1 - (shownTime - turnAt - .11) / 1.05));
    riderEngine.update({
      active: boosted || Boolean(rescueBike), throttle, drift, braking, volume, presence: gain * presence * (1 - .72 * zapEmphasis) * (1 - .24 * trainLevel),
      airborne: Boolean(motion.city.stunt?.airborne) ||
        (finale?.air ?? 0) > 2 || (motion.woodland.bounce?.lift ?? 0) > 1 ||
        Boolean(pickup && pickup.mirrorAge >= departure.rescue.jump && pickup.mirrorAge < departure.rescue.land),
      injured: Boolean(motion.crash),
    });
    const siren = audible ? motion.departure.tail ?? window.Level4Patrol.sirenAt(motion.city) : { gain: 0, rate: 1 };
    const sirenGain = siren.gain * gain * volume;
    if (sirenGain > .015 && !sirenActive) {
      sirenActive = true;
      patrolSiren.currentTime = .16;
      patrolSiren.play().catch(() => {});
    }
    if (sirenActive) {
      patrolSiren.volume += (sirenGain - patrolSiren.volume) * .24;
      patrolSiren.playbackRate += (siren.rate - patrolSiren.playbackRate) * .20;
      if (sirenGain === 0 && patrolSiren.volume < .005) {
        patrolSiren.pause();
        patrolSiren.volume = 0;
        sirenActive = false;
      }
    }
    const crash = motion.crash;
    const duck = crash && state === 'running' ? Math.max(0, .28 - crash.age * .95, .18 - Math.abs(crash.age - crash.landAge) * 1.5) : 0;
    const stageAge = shownTime - venue.impact;
    const stageAudible = heardStageCrash && state === 'running' && stageAge >= 0;
    const blastDuck = stageAudible ? Math.max(0, .63 - stageAge * 1.12) : 0;
    const crowdDuck = stageAudible ? .47 * Math.min(1, Math.max(0, (stageAge - .16) / .22), Math.max(0, (1.98 - stageAge) / .55)) : 0;
    const singerAge = shownTime - venue.vocal;
    const micDuck = heardMicImpact && state === 'running' && singerAge >= 0 ? Math.max(0, .47 - singerAge * .95) : 0;
    const engineDuck = boosted ? (.08 + .08 * throttle) * presence : 0;
    const hornDuck = !steamerHorn.paused ? .23 * Math.max(0, 1 - steamerHorn.currentTime / 1.16) : 0;
    const megaphoneDuck = patrolMegaphone.paused ? 0 : .18;
    const airDuck = fighterGuns.paused ? 0 : .22;
    const gateHitAge = finale?.gate?.crash?.age ?? Infinity;
    const gateDuck = .66 * Math.max(0, 1 - gateHitAge / .68);
    const phone = finale?.makarevich?.call;
    const callDuck = audible && phone?.speaking
      ? .38 * Math.min(1, phone.lineAge / .05, Math.max(0, (1.60 - phone.lineAge) / .16)) : 0;
    const hurtDuck = makarevichHurt.paused ? 0 : .32 * Math.max(0, 1 - makarevichHurt.currentTime / .48);
    const slamDuck = finale?.blast ? .52 * Math.max(0, 1 - finale.blast.age / 1.28) : 0;
    const shotDuck = finale?.gunshot ? .38 * Math.max(0, 1 - finale.gunshot.age / .20) : 0;
    const trackVolume = (1 - Math.max(.18 * carGain, duck, micDuck, blastDuck, crowdDuck, engineDuck, hornDuck, megaphoneDuck,
      slamDuck, shotDuck, hurtDuck, callDuck, airDuck, gateDuck, .79 * zapEmphasis, .16 * siren.gain, .26 * trainLevel)) *
      (1 - (motion.defeat?.drop ?? 0)) * gain * volume;
    if (track.volume !== trackVolume) track.volume = trackVolume;
  }

  function isJump(cue) {
    return ['barrier', 'spill-jump', 'bike-barrier', 'metro-jump'].includes(cue?.kind);
  }

  function actionAudio(motion) {
    if (state !== 'running') return;
    const audible = !track.muted && !document.hidden;
    function play(effect) {
      effect.currentTime = 0;
      effect.play().catch(() => {});
    }
    if (!heardBoost && motion.boost?.active) {
      heardBoost = true;
      if (audible && motion.boost.age < .20) play(boostSound);
    }
    function citySound(id, time, effect) {
      if (shownTime < time || shownTime >= time + .18 || heardCity.has(id)) return;
      heardCity.add(id);
      if (audible) play(effect);
    }
    if (motion.city.stunt?.kind === 'arrival') {
      citySound('city-takeoff', city.launch, boostSound);
      citySound('city-land', city.land, crashLand);
    }
    if (motion.city.spikes) citySound('spikes-release', city.spikes.drop, crashMetal);
    if (motion.city.rider) {
      citySound('rival-hits-spikes', city.spikes.fall, crashRoad);
      if (motion.city.rider.hit) citySound('spikes-jump', city.spikes.takeoff, forestSplat);
      if (!motion.defeat) citySound('spikes-land', city.spikes.land, crashLand);
    }
    if (motion.city.surge > .10) citySound('shove-dodge', Math.min(city.ram.beat, shownTime), boostSound);
    if (motion.city.stunt?.kind === 'exit') {
      citySound('exit-takeoff', city.exit.launch, boostSound);
      citySound('steamer-horn', city.exit.launch + .18, steamerHorn);
      citySound('exit-land', city.exit.land, crashLand);
    }
    for (const [index, time] of departure.signals.entries()) citySound('bridge-' + index, time, bridgeWarning);
    for (const item of motion.departure.debris) citySound(item.id, item.toss, chainSwing);
    if (motion.departure.strips.length) {
      citySound('double-strip', departure.finalThrow, crashMetal);
      citySound('woodland-fall', departure.wipe, crashHit);
      citySound('woodland-landing', departure.touchDown, crashLand);
    }
    const rescue = motion.departure.rescue;
    if (rescue) {
      citySound('goblin-bike-landing', departure.rescue.cue + departure.rescue.land, crashLand);
      citySound('patrol-loudhailer', rescue.at + departure.rescue.megaphone, patrolMegaphone);
      citySound('filya-boards-bike', rescue.at + departure.rescue.seated, crashLand);
    }
    if (motion.getaway) {
      for (const patrol of motion.getaway.tail.patrols) {
        const id = 'getaway-patrol-crash-' + patrol.flash;
        if (patrol.wreckAge == null || patrol.wreckAge >= .27 || heardCity.has(id)) continue;
        heardCity.add(id);
        if (audible) play(rivalBikeBlast);
      }
      const { bump, impact } = motion.getaway;
      if (impact && bump < .24 && !heardCity.has(impact.id)) {
        heardCity.add(impact.id);
        if (audible) play(impact.kind === 'pedestrian' ? crashHit : impact.kind === 'pothole' ? crashRoad : crashMetal);
      }
      if (impact?.kind === 'pedestrian' && bump >= .42 && bump < .62 && !heardCity.has(impact.id + '-land')) {
        heardCity.add(impact.id + '-land');
        if (audible) play(crashLand);
      }
      const { railRebound } = motion.getaway;
      if (railRebound?.contactAge >= 0 && !heardCity.has(railRebound.id)) {
        heardCity.add(railRebound.id);
        if (audible) play(railRebound.surface === 'column' ? crashLand : railClank);
      }
      const { officer } = motion.getaway;
      if (officer?.carHitAge >= 0 && officer.carHitAge < .24 && !heardCity.has('getaway-assistance-hit')) {
        heardCity.add('getaway-assistance-hit');
        if (audible) play(crashMetal);
      }
      if (officer?.countered && officer.stunAge < .30 && !heardCity.has('getaway-counter')) {
        heardCity.add('getaway-counter');
        if (audible) {
          play(policeZap);
          play(policeVoice);
        }
      }
      const { finale } = motion.getaway;
      const barriers = [
        ['getaway-woods-barrier', motion.getaway.barrier?.age, motion.getaway.barrier?.hit],
        ['getaway-metro-barrier', finale?.metro?.barrierAge, finale?.metro?.barrierHit],
      ];
      for (const [id, age, hit] of barriers) {
        if (!hit && age >= 0 && age < .19) citySound(id, shownTime - age, crashMetal);
      }
      const gate = finale?.gate;
      if (gate) {
        if (gate.crash) citySound('getaway-gate-skid', shownTime - gate.crash.age + .14, crashRoad);
        if (gate.departure) citySound('getaway-airbase-departure', shownTime - gate.departure.age, airbaseDeparture);
        const revealAt = shownTime - gate.age;
        citySound('getaway-gate-open', revealAt + .58, railClank);
        citySound('getaway-gate-close', revealAt + 1.65, crashMetal);
        if (gate.airborne) citySound('getaway-gate-launch', shownTime - (finale.age - gate.takeoff), boostSound);
      }
      const exitAge = finale?.metro?.exit?.age ?? -1;
      if (exitAge >= 0 && exitAge < .19) citySound('getaway-metro-exit', shownTime - exitAge, railClank);
      for (const { strafe } of finale?.airfield?.passes ?? []) {
        const fireAt = shownTime - strafe.age;
        citySound(strafe.id + '-pass', fireAt - 1.23, fighterPass);
        citySound(strafe.id + '-guns', fireAt + strafe.burstAt - strafe.contact, fighterGuns);
      }
      const bossSignal = finale?.makarevich?.signal;
      if (bossSignal?.locked) citySound(bossSignal.id + '-lock', shownTime - bossSignal.age, makarevichLock);
      const pulse = finale?.makarevich?.call?.pulse;
      if (pulse) {
        if (makarevichCall.playbackRate !== pulse.pitch) makarevichCall.playbackRate = pulse.pitch;
        citySound('makarevich-call-' + pulse.index, shownTime - pulse.age, makarevichCall);
      }
      const bossHit = finale?.makarevich?.impact;
      if (bossHit) citySound(bossHit.id + '-boss-hurt', shownTime - bossHit.age, makarevichHurt);
      const launchAge = finale?.makarevich?.launchAge ?? -1;
      if (launchAge >= 0 && launchAge < .18) citySound('getaway-street-gas', shownTime - launchAge, boostSound);
      for (const charge of finale?.streetCharges ?? []) {
        if (charge.blastAge >= 0 && charge.blastAge < .18) {
          citySound(charge.id + '-blast', shownTime - charge.blastAge, rivalBikeBlast);
        }
        const landingAge = charge.slab?.landingAge ?? -1;
        if (landingAge >= 0 && landingAge < .18) {
          citySound(charge.slab.id + '-land', shownTime - landingAge, crashLand);
        }
      }
      const shot = finale?.gunshot;
      if (shot && !heardCity.has(shot.id)) {
        heardCity.add(shot.id);
        if (audible) play(shot.lane < 0 ? rivalShot.left : rivalShot.right);
      }
      if (finale?.rival?.charge && !heardCity.has('getaway-charge')) {
        heardCity.add('getaway-charge');
        if (audible) play(chainHit);
      }
      if (finale?.blast && finale.blast.age < .6 && !heardCity.has('getaway-slam')) {
        heardCity.add('getaway-slam');
        if (audible) play(echoSlam);
      }
      if (finale?.phase === 'landing' && !heardCity.has('getaway-land')) {
        heardCity.add('getaway-land');
        if (audible) play(crashLand);
      }
    }
    const fallen = motion.woodland.rider;
    if (fallen?.hit) {
      if (!heardForestHit) {
        heardForestHit = true;
        if (audible && fallen.hitAge < .18) play(forestSplat);
      }
      const landings = fallen.hitAge >= .58 ? 2 : fallen.hitAge >= .30 ? 1 : 0;
      if (landings > forestLandings) {
        forestLandings = landings;
        if (audible && fallen.hitAge < (landings === 1 ? .45 : .73)) play(crashLand);
      }
    }
    if (!heardRift && motion.venue.inside) {
      heardRift = true;
      if (audible && shownTime < venue.at + .19) play(clubRift);
    }
    if (!heardClubJump && motion.venue.pair?.jumpHit) {
      heardClubJump = true;
      if (audible && motion.venue.pair.age < .20) {
        play(chainHit);
        play(clubPaint);
      }
    }
    if (!heardMicImpact && motion.venue.finale?.singerHit) {
      heardMicImpact = true;
      if (audible && motion.venue.finale.singerAge < .17) play(clubMicImpact);
    }
    if (!heardStageCrash && motion.venue.finale?.broken) {
      heardStageCrash = true;
      if (audible && motion.venue.finale.age < .22) play(clubDrumCrash);
    }
    if (motion.rival?.pose === 'strike' && heardSwing !== motion.rival.encounterId) {
      heardSwing = motion.rival.encounterId;
      if (audible) play(chainSwing);
    }
    if (motion.kick?.result) {
      if (heardKick !== motion.kick.id) {
        heardKick = motion.kick.id;
        if (audible && motion.kick.age < .20) play(rivalKick);
      }
      const hitsWall = motion.kick.result === 'wall';
      const finishAt = motion.kick.id === south.kick.id ? window.Level4RivalFinish.southWallAt
        : hitsWall ? window.Level4RivalFinish.wallAt : window.Level4RivalFinish.riverAt;
      if (heardFinish !== motion.kick.id && motion.kick.age >= finishAt) {
        heardFinish = motion.kick.id;
        if (audible && motion.kick.age < finishAt + .20) {
          play(hitsWall ? rivalWall : rivalSplash);
          if (motion.kick.id === south.kick.id) play(rivalBikeBlast);
        }
      }
    }
    const rivalCrash = motion.rivalCrash;
    if (rivalCrash && !rivalCrash.sharedCar) {
      if (heardRivalImpact !== rivalCrash.id) {
        heardRivalImpact = rivalCrash.id;
        if (audible && rivalCrash.age < .20) {
          play(crashHit);
          play(crashMetal);
        }
      }
      if (heardRivalLanding !== rivalCrash.id && rivalCrash.age >= rivalCrash.landAge) {
        heardRivalLanding = rivalCrash.id;
        if (audible && rivalCrash.age < rivalCrash.landAge + .20) play(crashLand);
      }
    }
    for (const spill of motion.spills) {
      if (shownTime < spill.splash || heardSpills.has(spill.id)) continue;
      heardSpills.add(spill.id);
      if (audible && shownTime < spill.splash + .16) play(spillSplash);
    }
    const crash = motion.crash;
    if (!crash) return;
    if (heardImpact !== crash.id) {
      heardImpact = crash.id;
      heardLanding = false;
      if (audible && crash.age < .20) {
        if (crash.kind === 'table') {
          play(crashRoad);
          play(clubGlass);
        } else if (crash.kind === 'punk') {
          play(chainHit);
          play(clubPaint);
        } else {
          play(crash.kind === 'car' || crash.kind === 'patrol-ram' || crash.kind === 'patrol-brake'
            ? crashHit : crash.kind === 'chain' ? chainHit : crashRoad);
          play(crashMetal);
        }
      }
    }
    if (!heardLanding && crash.age >= crash.landAge) {
      heardLanding = true;
      if (audible && crash.age < crash.landAge + .20) play(crashLand);
    }
  }

  function drawMirror(ctx, time, motion, side, scene) {
    const age = time - (motion.venue.inside ? venue.at : venue.exit);
    if (age < 0 || age >= .23 || motion.cannotRide) {
      scene.mirror(ctx, time, motion, side);
      return;
    }
    const behind = motion.venue.inside ? window.Level4Street : window.Level4Club;
    behind.mirror(ctx, time, motion, side);
    scene.mirror(mirrorTransition, time, motion, side);
    ctx.save();
    ctx.globalAlpha = age / .23;
    ctx.drawImage(mirrorTransition.canvas, 0, 0);
    ctx.restore();
  }

  function draw(time, weatherTime = time) {
    shownTime = time;
    const motion = ride.at(time, true, state === 'running' ? telemetry?.encounter : undefined);
    const rescuePhase = motion.getaway ? '' : motion.departure.rescue?.phase ?? '';
    if (stage.dataset.rescue !== rescuePhase) stage.dataset.rescue = rescuePhase;
    const chapter = motion.busted ? 'busted' : motion.getaway ? 'bike' : rescuePhase && rescuePhase !== 'mirror' ? 'pickup'
      : motion.departure.foot ? 'fall' : 'ride';
    if (stage.dataset.chapter !== chapter) stage.dataset.chapter = chapter;
    if (motion.barrierLocked || motion.woodland.driftLocked || motion.city.lock || motion.departure.foot || motion.city.headOnClear) {
      directions.clear();
      steering = 0;
    }
    const scene = motion.venue.inside ? window.Level4Club : window.Level4Street;
    scene.draw(ctx, time, steering, motion);
    drawMirror(mirrorLeft, time, motion, -1, scene);
    drawMirror(mirrorRight, time, motion, 1, scene);
    const blast = window.Level4Patrol.blastAt(motion);
    if (blast || hud.style.getPropertyValue('--mirror-focus')) {
      if (blast?.focus > 0) hud.style.setProperty('--mirror-focus', blast.focus.toFixed(3));
      else hud.style.removeProperty('--mirror-focus');
    }
    const cop = motion.getaway?.officer;
    const finale = motion.getaway?.finale;
    const rival = finale?.rear;
    const attackSide = motion.getaway?.attackLight?.lane;
    const patrol = finale?.patrol && finale.restart ? finale.patrol : null;
    const focus = Math.max(cop?.ramFocus ?? 0, rival?.focus ?? 0, patrol ? .78 : 0);
    if (!motion.busted && focus > 0) hud.style.setProperty('--ram-focus', focus.toFixed(3));
    else if (hud.style.getPropertyValue('--ram-focus')) hud.style.removeProperty('--ram-focus');
    for (const [mirror, side] of [[mirrorLeft, -1], [mirrorRight, 1]]) {
      const shell = mirror.canvas.parentElement;
      const style = shell.style;
      const warning = !motion.busted && (attackSide === side || rival?.gunshot?.lane === side || patrol?.lane * side > 0);
      shell.toggleAttribute('data-warning', warning);
      if (cop?.halted && cop.lane * side > 0 && cop.haltedAge < 1.65) {
        const push = Math.min(1, cop.haltedAge / .22, (1.65 - cop.haltedAge) / .52);
        style.setProperty('--bike-focus', (.82 * push).toFixed(3));
      } else if (style.getPropertyValue('--bike-focus')) style.removeProperty('--bike-focus');
    }
    const showCue = motion.prompt && (state === 'running' || state === 'preview');
    const escape = motion.departure.escape;
    const escapeVisible = !motion.getaway && (escape?.active || (escape?.tripAge != null && !escape.caught));
    const { restart } = finale ?? {};
    const balance = meter(motion) ?? (escapeVisible ? { value: escape.value, recovering: true } : null);
    const ignition = balance?.mode === 'launch';
    arrestScreen.hidden = Boolean(finale?.gate?.crash) || (!motion.defeat?.finished && (!motion.busted || motion.busted.age < .42));
    if (!arrestScreen.hidden) {
      const title = motion.busted ? 'ПАТРУЛЬ ДОГНАЛ' : 'СЛОМЛЕНО';
      if (arrestTitle.textContent !== title) arrestTitle.textContent = title;
    }
    caughtLabel.hidden = Boolean(motion.busted || motion.defeat) || (!escape?.caught && (!motion.getaway || motion.hearts > 0));
    if (!caughtLabel.hidden) {
      const notice = motion.getaway?.finale ? 'Сошли с трассы' : 'Патруль догнал';
      if (caughtLabel.textContent !== notice) caughtLabel.textContent = notice;
    }
    driftControl.hidden = !balance || Boolean(motion.busted) || (state !== 'running' && state !== 'preview');
    driftControl.toggleAttribute('data-timed', ignition);
    if (ignition) {
      const remaining = restart?.remaining ?? (ignitionDeadline - time) / (ignitionDeadline - ignitionAt);
      driftControl.style.setProperty('--cue-remaining', Math.max(0, Math.min(1, remaining)).toFixed(3));
    }
    if (!driftControl.hidden) {
      const percent = String(Math.round(balance.value * 100));
      if (driftMeter.getAttribute('aria-valuenow') !== percent) {
        driftMeter.setAttribute('aria-valuenow', percent);
        driftMeter.style.setProperty('--empty', (100 - Number(percent)) + '%');
      }
      const zone = ignition ? 'launch' : balance.recovering ? 'crash' : balance.unstable ? 'low' : 'steady';
      const label = ignition ? 'Нажимай для разгона' : escapeVisible ? 'Нажимай для бега от патруля' : 'Нажимай для удержания дрифта';
      if (driftTap.getAttribute('aria-label') !== label) {
        driftTap.setAttribute('aria-label', label);
        driftMeter.setAttribute('aria-label', ignition ? 'Разгон мотоцикла' : escapeVisible ? 'Отрыв от патруля' : 'Равновесие');
      }
      if (driftControl.dataset.zone !== zone) {
        driftControl.dataset.zone = zone;
        driftTap.setAttribute('aria-disabled', String(balance.recovering));
      }
    }
    const choosing = showCue && motion.cue.id === venue.clubPair.id;
    clubChoice.hidden = !choosing;
    rhythmButton.hidden = !showCue || choosing;
    if (showCue) {
      const { opens, closes, beat, remaining } = motion.cue;
      const cueTime = motion.getaway?.finale?.age ?? motion.getaway?.age ?? time;
      const progress = remaining ?? (Number.isFinite(closes) && closes > opens ? (closes - cueTime) / (closes - opens) : 1);
      const prompt = choosing ? clubChoice : rhythmButton;
      prompt.style.setProperty('--cue-remaining', Math.max(0, Math.min(1, progress)).toFixed(3));
      prompt.dataset.beat = String(Math.abs(cueTime - beat) < .05);
    }
    if (!rhythmButton.hidden) {
      rhythmButton.dataset.cue = motion.cue.id;
      const jump = isJump(motion.cue);
      const burst = motion.cue.kind === 'patrol-ram';
      const shock = motion.cue.kind === 'police-shock';
      const ram = motion.cue.kind === 'rear-ram';
      const snatch = motion.cue.kind === 'police-snatch';
      const charge = motion.cue.kind === 'plant-charge';
      const call = motion.cue.kind === 'call-car';
      const thrown = motion.cue.kind === 'rival-debris';
      const shot = motion.cue.kind === 'rear-shot';
      const car = motion.cue.kind === 'oncoming-car';
      const brake = motion.cue.kind === 'rival-brake';
      const directionLane = motion.promptLane < 0 ? 'left' : 'right';
      const lane = jump ? 'jump' : burst || shock || snatch || charge || call ? 'boost' : directionLane;
      if (rhythmButton.dataset.lane !== lane) rhythmButton.dataset.lane = lane;
      const direction = motion.promptLane < 0 ? 'влево' : 'вправо';
      const action = motion.cue.kind === 'kick' ? 'удара ' : 'ухода ';
      const label = jump ? (motion.cue.kind === 'spill-jump' ? 'Прыжок через разлив' : 'Сальто через шлагбаум')
        : burst ? 'Рывок вперёд от бокового тарана' : shock ? 'Пригнуться от шокера'
        : snatch ? 'Тап или Tab, чтобы перехватить шокер'
        : charge ? 'Тап или Tab, чтобы сблизиться с соперником'
        : call ? 'Тап или Tab, чтобы вызвать встречную машину'
        : shot ? 'Выстрел соперника. Уклониться ' + direction
        : car ? 'Встречная машина. Уклониться ' + direction
        : motion.cue.kind === 'street-ramp' ? 'Трамплин. Перестроиться ' + direction
        : motion.cue.kind === 'street-pass' ? 'Макаревич перекрыл полосу. Обойти ' + direction
        : motion.cue.kind === 'street-strafe' ? 'Истребитель. Уйти с простреливаемой полосы ' + direction
        : motion.cue.kind === 'street-dynamite' ? 'Взрыв на полосе. Уклониться ' + direction
        : motion.cue.kind === 'street-slab' ? 'Плита перегородила полосу. Уклониться ' + direction
        : brake ? 'Соперник тормозит. Уклониться ' + direction
        : thrown ? 'Бросок соперника. Уклониться ' + direction
        : ram ? `Таран ${motion.promptLane < 0 ? 'справа' : 'слева'}. Уклониться ${direction}`
        : 'Тап для ' + action + direction;
      if (rhythmButton.getAttribute('aria-label') !== label) rhythmButton.setAttribute('aria-label', label);
    }
    const kmh = motion.kmh;
    const winterWeather = motion.distance >= motion.winterZ ? Math.min(1, (motion.distance - motion.winterZ) / 44)
      : time >= venue.exit ? Math.min(1, (time - venue.exit) / .24, Math.max(0, (motion.southZ - motion.distance) / 46)) : 1;
    const stairsAge = finale?.metro?.stairsAge ?? -1;
    const exit = finale?.metro?.exit;
    const surface = exit ? Math.max(0, Math.min(1, (motion.distance + playerDepth - exit.topZ + 3) / 58)) : 0;
    const tunnelCover = Math.max(0, Math.min(1, (stairsAge + .06) / .46)) * (1 - surface);
    const snowAlpha = (1 - tunnelCover) * (1 - (motion.defeat?.drop ?? 0)) * (motion.venue.inside || motion.district === 'south' ? 0 : motion.venue.visible
      ? 1 - window.Level4Club.entranceProgress(time) : winterWeather);
    if (snowAlpha === 0) snow.clearRect(0, 0, snow.canvas.width, snow.canvas.height);
    else window.Level4Snow.draw(snow, weatherTime, motion.distance, kmh, motion.cameraLane);
    const snowOpacity = String(snowAlpha);
    if (snow.canvas.style.opacity !== snowOpacity) snow.canvas.style.opacity = snowOpacity;
    const gate = finale?.gate;
    setRampFade(window.Level4GetawayComic.rampFade(gate));
    mixEngine(motion, 1 - rampDim);
    actionAudio(motion);
    stage.dataset.gateView = gate?.crash ? 'crash' : '';
    hud.style.opacity = String(gate?.crash ? 1 : 1 - (motion.busted
      ? Math.min(1, Math.max(0, motion.busted.age - .26) / .64) : motion.defeat?.drop ?? 0));
    defeat.canvas.hidden = !motion.defeat;
    if (!defeat.canvas.hidden) {
      defeat.clearRect(0, 0, canvas.width, canvas.height);
      const landAt = motion.defeat.landAge;
      window.ChumaDefeat.paintBlood(defeat, landAt * .55 + motion.defeat.bloodAge, landAt);
    }
    place.hidden = state !== 'running' && state !== 'complete' && state !== 'preview';
    const placeLabel = motion.place + '-е';
    if (placeNumber.textContent !== placeLabel) placeNumber.textContent = placeLabel;
    scoreValue.parentElement.hidden = place.hidden && state !== 'title';
    const localScore = state === 'running' ? score.advance(time, motion, ride.at)
      : state === 'preview' ? Math.floor(Math.max(0, time)) : 0;
    if (state === 'running') localPoints = localScore;
    const points = String(campaignFlow?.score?.(4, localScore) ?? localScore).padStart(4, '0');
    if (scoreValue.textContent !== points) scoreValue.textContent = points;
    if (telemetry && state === 'running') {
      telemetry.frame(time, motion, roadZone(motion.defeat && motion.crash ? time - motion.crash.age : time));
    }
    const boss = finale?.makarevich;
    bossHealth.hidden = !boss?.healthReveal || state !== 'running';
    if (!bossHealth.hidden) {
      bossHealth.style.setProperty('--boss-reveal', boss.healthReveal.toFixed(3));
      bossHealth.dataset.phase = String(boss.stage);
      const signal = boss.signal;
      bossHealth.dataset.signal = signal?.lane < 0 ? 'left' : signal ? 'right' : '';
      bossHealth.dataset.lamp = signal?.locked ? 'locked' : signal?.blink ? 'blink' : '';
      bossHealth.dataset.hit = String(boss.impact?.age >= 0 && boss.impact.age < .18);
      if (Number(bossHealthTrack.getAttribute('aria-valuenow')) !== boss.health) {
        bossHealthTrack.setAttribute('aria-valuenow', String(boss.health));
        for (const [index, segment] of Array.from(bossHealthTrack.children).entries()) {
          segment.classList.toggle('empty', index >= boss.health);
        }
      }
    }
    bossSubtitle.hidden = !boss?.call?.speaking || state !== 'running';
    bossResult.hidden = !finale?.finished && !(gate?.crash && motion.defeat?.finished);
    if (!bossResult.hidden) {
      bossResult.textContent = gate?.crash ? 'Макаревич ушёл' : 'Ворота пройдены';
    }
    const boosted = String(Boolean(motion.boost?.active));
    if (engineStatus.dataset.boost !== boosted) engineStatus.dataset.boost = boosted;
    const reading = String(kmh).padStart(3, '0');
    if (speed.value !== reading) speed.value = reading;
    const seconds = Math.floor(time);
    const timer = String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
    if (raceTime.value !== timer) raceTime.value = timer;
    const health = `Здоровье ${motion.hearts} из 3`;
    if (hearts.getAttribute('aria-label') !== health) {
      hearts.setAttribute('aria-label', health);
      for (const [index, heart] of Array.from(hearts.children).entries()) {
        heart.classList.toggle('empty', index >= motion.hearts);
      }
    }
    const revs = kmh >= 96 ? Math.min(10, Math.round(6 + (kmh - 96) / 6)) : kmh === 0 ? 0 : Math.round(2 + 7 * (kmh % 32) / 32);
    if (Number(revScale.getAttribute('aria-valuenow')) !== revs) {
      revScale.setAttribute('aria-valuenow', String(revs));
      for (const [index, bar] of Array.from(revScale.children).entries()) {
        bar.classList.toggle('lit', index < revs);
      }
    }
    return motion;
  }

  function idleSnow(wall) {
    if (state !== 'ready') return;
    window.Level4Snow.draw(snow, wall / 1000, 0, 0, 1);
    idleHandle = requestAnimationFrame(idleSnow);
  }

  function recordAttempt(outcome, end) {
    if (!campaignFlow || attemptClosed) return;
    attemptClosed = true;
    campaignFlow.attempt?.(4, { model: 'getaway', opening: attemptOpening, end, outcome, taps: attemptTaps }, localPoints);
  }

  function finishComic() {
    if (state !== 'comic') return;
    cancelAnimationFrame(frameHandle);
    comicScore.pause();
    comic.draw(Infinity, false);
    setState('complete');
    if (campaign?.mode !== 'watch') campaignFlow?.end?.('Game Clear');
  }

  function frame(wall) {
    if (state === 'comic') {
      const elapsed = (wall - comicAt) / 1000;
      if (!scoreStarted) {
        scoreStarted = true;
        comicScore.currentTime = 0;
        comicScore.volume = 0;
        comicScore.play().catch(() => {});
      }
      const mediaTime = comicScore.currentTime;
      const followsScore = !comicScore.paused && !comicScore.seeking && comicScore.readyState >= 2
        && Math.abs(mediaTime - elapsed) < .30;
      comicTime = Math.max(comicTime, followsScore ? mediaTime : elapsed);
      const shot = comic.draw(comicTime, !track.muted && !document.hidden);
      const fadeIn = Math.min(1, comicTime / .08);
      const fadeOut = shot.id === 'fade' ? 1 - shot.progress : shot.id === 'end' ? 0 : 1;
      const pause = shot.id === 'waiting' || shot.id === 'wait-reply';
      const mix = shot.line ? .27 : pause ? .31 : shot.canSkip ? .59 : .72;
      const target = fadeIn * fadeOut * mix * volume;
      comicScore.volume += (target - comicScore.volume) * .28;
      if (shot.finished) {
        finishComic();
        return;
      }
      frameHandle = requestAnimationFrame(frame);
      return;
    }
    if (state !== 'running') return;
    const elapsed = Math.min(.05, (wall - lastFrame) / 1000);
    lastFrame = wall;
    const target = Number(directions.has('ArrowRight')) - Number(directions.has('ArrowLeft'));
    steering += (target - steering) * (1 - Math.exp(-elapsed * 8));
    const moving = !track.paused && !track.seeking && track.readyState >= 2;
    if (track.ended && !outroClock && ride.at(track.currentTime).getaway) {
      outroClock = { time: Math.max(shownTime, track.currentTime), wall };
    }
    const runClock = fatalClock ?? outroClock;
    const time = runClock ? runClock.time + (wall - runClock.wall) / 1000
      : clock.read(track.currentTime, wall / 1000, track.playbackRate, moving);
    const motion = draw(time, wall / 1000);
    const gate = motion.getaway?.finale?.gate;
    const gateCrash = gate?.crash;
    if (!motion.defeat && window.Level4GetawayComic.shouldStart(gate)) {
      recordAttempt('complete', time);
      telemetry?.finish('completed', time, Number(scoreValue.textContent));
      track.pause();
      hushEngine();
      for (const effect of effects) effect.pause();
      setRampFade(0);
      directions.clear();
      comicAt = wall;
      comicTime = 0;
      scoreStarted = false;
      comic.begin();
      stage.dataset.gateView = 'comic';
      setState('comic');
      frame(wall);
      return;
    }
    if (motion.defeat) {
      fatalClock ??= { time, wall };
      if (motion.defeat.finished) {
        const impact = motion.getaway?.impact ?? motion.crash;
        telemetry?.failed(time - (motion.getaway?.bump ?? motion.crash?.age ?? 0),
          impact?.telemetryId ?? impact?.id ?? 'crash', Number(scoreValue.textContent), Boolean(gateCrash) || remainingContinues() === 0);
        track.pause();
        hushEngine();
        recordAttempt('failed', time);
        if (campaignFlow && (gateCrash || remainingContinues() === 0)) {
          setState('defeated');
          campaignFlow.end('Game Over');
          return;
        }
        if (gateCrash) {
          setState('defeated');
        } else {
          continueOpening = motion.getaway && !startsAsGoblin ? departure.wipe + .08 : openingAt;
          setState(remainingContinues() > 0 ? 'continue' : 'gameover');
        }
        return;
      }
    } else if (motion.busted) {
      if (motion.busted.age >= 2.12) {
        telemetry?.failed(time - motion.busted.age, motion.busted.cause, Number(scoreValue.textContent), remainingContinues() === 0);
        recordAttempt('failed', time);
        continueOpening = departure.wipe + .08;
        track.pause();
        if (campaignFlow && remainingContinues() === 0) {
          setState('gameover');
          campaignFlow.end('Game Over');
          return;
        }
        setState(remainingContinues() > 0 ? 'continue' : 'gameover');
        return;
      }
    } else if (motion.getaway?.finale?.finished || (track.ended && !outroClock)) {
      if (campaignFlow) {
        recordAttempt('failed', time);
        telemetry?.finish('game_over', time, Number(scoreValue.textContent));
        setState('gameover');
        campaignFlow.end('Game Over');
        return;
      }
      telemetry?.finish('completed', time, Number(scoreValue.textContent));
      hushEngine();
      setState('complete');
      return;
    }
    frameHandle = requestAnimationFrame(frame);
  }

  function prepareOpening(run, position = openingAt) {
    replayOpening(run, position);
  }

  async function start({ continueRun = false, showTitle = true } = {}) {
    if (continueRun ? state !== 'continue' || remainingContinues() <= 0 : !['ready','complete','defeated'].includes(state)) return;
    const opening = continueRun ? continueOpening : openingAt;
    score = createScore(opening);
    localPoints = 0;
    attemptOpening = opening;
    attemptTaps = [];
    attemptClosed = false;
    cancelAnimationFrame(idleHandle);
    shownTime = opening;
    setState('starting');
    comic.reset();
    setRampFade(0);
    error.hidden = true;
    steering = 0;
    fatalClock = null;
    outroClock = null;
    ride = createRide({ awardAction: score.action });
    prepareOpening(ride, opening);
    const openingMotion = draw(opening);
    heardImpact = null;
    heardLanding = false;
    heardSwing = null;
    heardKick = null;
    heardFinish = null;
    heardBoost = false;
    forestLandings = 0;
    heardForestHit = false;
    heardCity.clear();
    if (openingMotion.getaway?.finale?.rival?.charge) heardCity.add('getaway-charge');
    heardRivalImpact = null;
    heardRivalLanding = null;
    heardRift = false;
    heardMicImpact = false;
    heardStageCrash = false;
    heardClubJump = false;
    heardSpills.clear();
    try {
      for (const effect of effects) {
        effect.pause();
        effect.currentTime = 0;
      }
      engine.resume().then(ready => { engineReady = ready; }, () => { engineReady = false; });
      track.pause();
      if (track.src !== trackSource) {
        track.preload = 'auto';
        track.src = trackSource;
        if (campaign?.trackSource) {
          campaign.trackSource.disconnect();
          campaign.trackSource.connect(campaign.context.destination);
        }
      }
      track.playbackRate = 1;
      track.muted = volume === 0;
      track.currentTime = opening;
      if (showTitle && opening === 0) {
        setState('title');
        await new Promise(resolve => setTimeout(resolve, window.Level4Stage.titleDuration));
        if (state !== 'title') return;
        setState('starting');
      }
      await track.play();
      if (!track.muted) riderEngine.start();
      if (continueRun) {
        if (campaignFlow?.consume) {
          if (!campaignFlow.consume()) {
            track.pause();
            setState('gameover');
            return;
          }
        } else {
          continues--;
        }
      }
      lastFrame = performance.now();
      clock.reset(track.currentTime, lastFrame / 1000);
      telemetry?.begin(opening, continueRun, roadZone(opening));
      setState('running');
      if (document.hidden) pauseRide();
      else frameHandle = requestAnimationFrame(frame);
    } catch (playError) {
      setState('ready');
      draw(openingAt);
      riderEngine.silence();
      idleHandle = requestAnimationFrame(idleSnow);
      if (playError.name === 'NotAllowedError') {
        activation.hidden = false;
      } else {
        error.hidden = false;
      }
    }
  }

  function pauseRide() {
    if (state !== 'running' && state !== 'comic') return;
    cancelAnimationFrame(frameHandle);
    pausedState = state;
    pausedAt = performance.now();
    resumeTrack = !track.paused;
    pausedSounds = effects.filter(effect => !effect.paused);
    setState('paused');
    track.pause();
    for (const effect of pausedSounds) effect.pause();
    hushEngine();
    directions.clear();
  }

  async function resumeRide() {
    if (state !== 'paused') return;
    setState('resuming');
    try {
      if (resumeTrack) await track.play();
    } catch {
      setState('paused');
      return;
    }
    for (const effect of pausedSounds) effect.play().catch(() => {});
    const now = performance.now();
    const pausedFor = now - pausedAt;
    if (fatalClock) fatalClock.wall += pausedFor;
    if (outroClock) outroClock.wall += pausedFor;
    if (pausedState === 'comic') comicAt += pausedFor;
    lastFrame = now;
    clock.reset(track.currentTime, now / 1000);
    setState(pausedState);
    frameHandle = requestAnimationFrame(frame);
  }

  function togglePause() {
    if (state === 'paused') void resumeRide();
    else pauseRide();
  }

  function reportExit() {
    if (state === 'running' || state === 'paused' && pausedState === 'running') recordAttempt('exit', shownTime);
    telemetry?.finish('exit', shownTime, Number(scoreValue.textContent));
  }

  exitLink.addEventListener('click', event => {
    reportExit();
    if (campaignFlow) {
      event.preventDefault();
      campaignFlow.end('Итог забега');
    }
  });
  window.addEventListener('pagehide', event => {
    pauseRide();
    if (!event.persisted) {
      track.removeEventListener('pause', hushEngine);
      reportExit();
    }
  });
  activation.addEventListener('click', () => void start({ showTitle: false }));
  stageUi.pause.addEventListener('click', togglePause);
  replayButton.addEventListener('click', start);
  comicSkip.addEventListener('click', () => {
    if (!comicSkip.hidden) finishComic();
  });
  continueButton.addEventListener('click', () => start({ continueRun: true }));
  function tap(lane, expectedCueId) {
    if (state === 'running' && ride.tap(shownTime, lane, expectedCueId)) {
      if (campaignFlow) attemptTaps.push([shownTime, lane ?? null, expectedCueId ?? null]);
      rhythmButton.hidden = true;
      clubChoice.hidden = true;
    }
  }
  function primaryTap(event, lane, expectedCueId) {
    if (state !== 'running' || !event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    tap(lane, expectedCueId);
  }
  rhythmButton.addEventListener('pointerdown', event => primaryTap(event, undefined, rhythmButton.dataset.cue));
  rhythmButton.addEventListener('click', event => {
    if (event.detail === 0) tap(undefined, rhythmButton.dataset.cue);
  });
  driftControl.addEventListener('pointerdown', event => {
    if (!driftControl.hidden) primaryTap(event);
  });
  driftTap.addEventListener('click', event => {
    if (event.detail === 0 && !driftControl.hidden) tap();
  });
  for (const button of clubChoice.querySelectorAll('button')) {
    const lane = Number(button.dataset.target);
    button.addEventListener('pointerdown', event => primaryTap(event, lane, venue.clubPair.id));
    button.addEventListener('click', event => { if (event.detail === 0) tap(lane, venue.clubPair.id); });
  }
  canvas.addEventListener('pointerdown', primaryTap);
  track.addEventListener('pause', hushEngine);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pauseRide(); });

  window.addEventListener('keydown', event => {
    const focus = document.activeElement;
    if (event.code === 'Escape' && !event.repeat && !stageUi.isFullscreen()) {
      togglePause();
      return;
    }
    if (state === 'running' && (event.code === 'Tab' || event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      const { cue, barrierLocked, woodland, city: crossing, getaway, departure: ending } = ride.at(shownTime);
      if (getaway && event.code !== 'Tab') {
        event.preventDefault();
        if (!event.repeat) tap(event.key === 'ArrowLeft' ? -1 : 1);
        return;
      }
      if (event.code === 'Tab') {
        if (ending.rescue?.phase === 'launch' || ending.escape?.active || getaway?.finale?.restart) {
          event.preventDefault();
          if (!event.repeat) tap();
          return;
        }
        const bikeCue = getaway && cue;
        const openSteering = ['metro', 'ascent', 'surface'].includes(getaway?.finale?.phase);
        if (!barrierLocked && !isJump(cue) && !woodland.driftLocked && !bikeCue && !openSteering) return;
        event.preventDefault();
        if (!event.repeat && (isJump(cue) || bikeCue)) tap(undefined, cue.id);
        else if (!event.repeat && (woodland.balance || openSteering)) tap();
        return;
      }
      event.preventDefault();
      if (barrierLocked || woodland.driftLocked || crossing.lock) return;
      if (cue?.id === venue.clubPair.id) {
        if (!event.repeat) tap(event.key === 'ArrowLeft' ? -1 : 1, cue.id);
      } else {
        directions.add(event.key);
      }
    }
    if (event.code === 'Space' && !event.repeat && !focus?.matches('button')) {
      event.preventDefault();
      if (!activation.hidden) void start({ showTitle: false });
      else tap();
    }
  });
  window.addEventListener('keyup', event => directions.delete(event.key));
  window.addEventListener('blur', () => directions.clear());

  const still = review.get('frame');
  const time = still === null ? openingAt : Number(still);
  setState('loading');
  const loading = document.querySelector('#level-loading');
  function prepareSound(sound) {
    return window.GameAssets.loadAudio(sound).catch(error => console.warn(error));
  }

  const openingSounds = new Set([crashHit, crashMetal, crashRoad, crashLand]);
  const media = still === null ? Array.from(openingSounds, prepareSound) : [];
  if (still === null) {
    for (const sound of document.querySelectorAll('audio[data-src]')) {
      if (sound !== localTrack && !openingSounds.has(sound)) void prepareSound(sound);
    }
  }
  Promise.all([window.Level4Art.ready, ...media]).then(async () => {
    window.Level4Street.prepare();
    window.Level4Club.prepare();
    if (openingAt) prepareOpening(ride);
    setState(still !== null ? 'preview' : 'ready');
    const taps = new Set((review.get('taps') ?? '').split(','));
    if (review.get('tap') === '1' || taps.has('car')) ride.tap(contact - .24);
    for (const hole of potholes) if (taps.has(hole.id)) ride.tap(hole.beat);
    if (taps.has(chain.id)) ride.tap(chain.beat);
    if (taps.has(kick.id)) ride.tap(kick.beat);
    for (const car of traffic) if (taps.has(car.id)) ride.tap(car.beat);
    for (const prop of venue.obstacles) if (taps.has(prop.id)) ride.tap(prop.beat);
    if (taps.has(venue.clubPair.id)) {
      const target = review.get('target');
      ride.tap(venue.clubPair.beat, target === 'right' ? 1 : target === 'left' ? -1 : undefined);
    }
    for (const hole of venue.exitHoles) if (taps.has(hole.id)) ride.tap(hole.beat);
    if (taps.has(barrier.id)) ride.tap(barrier.beat);
    for (const hazard of [...south.cars, south.chain, south.kick]) {
      if (taps.has(hazard.id)) ride.tap(hazard.beat);
    }
    const southRoute = taps.has(south.kick.id) ? south.gates : south.traffic;
    for (const hazard of [...southRoute, ...south.spills, ...south.overtakes]) {
      if (taps.has(hazard.id)) ride.tap(hazard.beat);
    }
    if (still !== null && review.get('drift') === 'hold') {
      for (let press = forest.turnAt + .21; press < Math.min(forest.straightAt, time); press += .21) ride.tap(press);
    }
    for (const event of [...city.patrols, city.ram, ...city.brakes]) if (taps.has(event.id) && event.beat <= time) ride.tap(event.beat);
    for (const event of departure.throws) if (taps.has(event.id) && event.beat <= time) ride.tap(event.beat);
    if (still !== null && review.get('drift') === 'hold') {
      for (let press = departure.turnAt + .21; press < Math.min(departure.straightAt, time); press += .21) ride.tap(press);
    }
    if (still !== null && review.get('escape') === 'hold') {
      for (let press = departure.chase + .20; press < Math.min(departure.clearing, time); press += .22) ride.tap(press);
      if (review.get('launch') !== 'miss') {
        for (let press = ignitionAt + .03; press < Math.min(ignitionDeadline, time); press += .105) {
          if (ride.at(press, false).departure.rescue?.ready) break;
          ride.tap(press);
        }
      }
    }
    draw(Number.isFinite(time) ? Math.max(time, 0) : 0);
    loading.hidden = true;
    if (still === null) {
      if (campaign?.start) await campaign.start;
      await start();
    }
  }).catch(loadError => {
    console.error(loadError);
    error.textContent = 'Не удалось загрузить уровень. Обновите страницу.';
    error.hidden = false;
  }).finally(() => { loading.hidden = true; });
})();
