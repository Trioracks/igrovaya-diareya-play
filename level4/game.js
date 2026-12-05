(() => {
  const duration = 14.4;
  const stage = document.querySelector('.stage');
  const canvas = document.querySelector('#scene');
  const ctx = canvas.getContext('2d');
  const snow = document.querySelector('#snow').getContext('2d');
  const track = document.querySelector('#track');
  const campaign = window.frameElement?.campaign;
  const campaignFlow = campaign?.flow;
  if (campaignFlow) document.documentElement.dataset.campaign = 'true';
  const crashHit = document.querySelector('#crash-hit');
  const crashMetal = document.querySelector('#crash-metal');
  const crashRoad = document.querySelector('#crash-road');
  const crashLand = document.querySelector('#crash-land');
  const chainHit = document.querySelector('#chain-hit');
  const chainSwing = document.querySelector('#chain-swing');
  const rivalKick = document.querySelector('#rival-kick');
  const rivalWall = document.querySelector('#rival-wall-hit');
  const rivalSplash = document.querySelector('#rival-splash');
  const effects = [crashHit, crashMetal, crashRoad, crashLand, chainHit, chainSwing, rivalKick, rivalWall, rivalSplash];
  const startPanel = document.querySelector('#start-panel');
  const startButton = document.querySelector('#start');
  const replayButton = document.querySelector('#replay');
  const exitButton = document.querySelector('#exit');
  const retryButton = document.querySelector('#continue');
  const lossPanel = document.querySelector('#loss-panel');
  const continuesLeft = document.querySelector('#continues-left');
  const soundButton = document.querySelector('#sound');
  const rhythmButton = document.querySelector('#rhythm');
  const rhythmArrow = document.querySelector('#rhythm-arrow');
  const speed = document.querySelector('#speed');
  const raceTime = document.querySelector('#race-time');
  const hearts = document.querySelector('#hearts');
  const mirrorLeft = document.querySelector('#mirror-left').getContext('2d');
  const mirrorRight = document.querySelector('#mirror-right').getContext('2d');
  const revScale = document.querySelector('#rev-scale');
  const error = document.querySelector('#error');
  const clock = window.RunnerCore.createSongClock();
  const engine = window.Level4Engine.create();
  const { contact, potholes, chain, kick, traffic, createRide } = window.Level4Ride;
  const directions = new Set();
  let state = 'loading';
  let steering = 0;
  let lastFrame = 0;
  let idleHandle = 0;
  let shownTime = 0;
  let engineReady = false;
  let engineActive = false;
  let heardImpact = null;
  let heardLanding = false;
  let heardSwing = false;
  let heardKick = false;
  let heardFinish = false;
  let heardRivalImpact = false;
  let heardRivalLanding = false;
  let ride = createRide();

  crashHit.volume = .64;
  crashHit.playbackRate = 2.2;
  crashHit.preservesPitch = false;
  crashMetal.volume = .68;
  crashMetal.playbackRate = 1.17;
  crashRoad.volume = .82;
  crashLand.volume = .86;
  crashLand.playbackRate = .92;
  chainHit.volume = .78;
  chainSwing.volume = .60;
  chainSwing.playbackRate = 1.24;
  rivalKick.volume = .75;
  rivalWall.volume = .72;
  rivalSplash.volume = .81;

  function setState(next) {
    state = next;
    stage.dataset.state = next;
    startPanel.hidden = next !== 'ready' && next !== 'loading';
    replayButton.hidden = next !== 'complete';
    exitButton.hidden = !campaignFlow || next === 'ending';
    lossPanel.hidden = next !== 'defeat';
  }

  function hushEngine() {
    engine.silence();
    track.volume = 1;
    engineActive = false;
  }

  function mixEngine(motion) {
    let carGain = 0;
    if (engineReady && motion.engine.gain && state === 'running' && !document.hidden &&
        !track.muted && !track.paused && !track.seeking && track.readyState >= 2) {
      engine.update(motion.engine);
      carGain = motion.engine.gain;
      engineActive = true;
    } else if (engineActive) {
      hushEngine();
    }
    const crash = motion.crash;
    const duck = crash && state === 'running' ? Math.max(0, .28 - crash.age * .95, .18 - Math.abs(crash.age - crash.landAge) * 1.5) : 0;
    const volume = 1 - Math.max(.18 * carGain, duck);
    if (track.volume !== volume) track.volume = volume;
  }

  function actionAudio(motion) {
    if (state !== 'running') return;
    const audible = !track.muted && !document.hidden;
    function play(effect) {
      effect.currentTime = 0;
      effect.play().catch(() => {});
    }
    if (!heardSwing && motion.rival?.pose === 'strike') {
      heardSwing = true;
      if (audible) play(chainSwing);
    }
    if (motion.kick?.result) {
      if (!heardKick) {
        heardKick = true;
        if (audible && motion.kick.age < .20) play(rivalKick);
      }
      const hitsWall = motion.kick.result === 'wall';
      const finishAt = hitsWall ? window.Level4RivalFinish.wallAt : window.Level4RivalFinish.riverAt;
      if (!heardFinish && motion.kick.age >= finishAt) {
        heardFinish = true;
        if (audible && motion.kick.age < finishAt + .20) play(hitsWall ? rivalWall : rivalSplash);
      }
    }
    const rivalCrash = motion.rivalCrash;
    if (rivalCrash && !rivalCrash.sharedCar) {
      if (!heardRivalImpact) {
        heardRivalImpact = true;
        if (audible && rivalCrash.age < .20) {
          play(crashHit);
          play(crashMetal);
        }
      }
      if (!heardRivalLanding && rivalCrash.age >= rivalCrash.landAge) {
        heardRivalLanding = true;
        if (audible && rivalCrash.age < rivalCrash.landAge + .20) play(crashLand);
      }
    }
    const crash = motion.crash;
    if (!crash) return;
    if (heardImpact !== crash.id) {
      heardImpact = crash.id;
      heardLanding = false;
      if (audible && crash.age < .20) {
        play(crash.kind === 'car' ? crashHit : crash.kind === 'chain' ? chainHit : crashRoad);
        play(crashMetal);
      }
    }
    if (!heardLanding && crash.age >= crash.landAge) {
      heardLanding = true;
      if (audible && crash.age < crash.landAge + .20) play(crashLand);
    }
  }

  function draw(time, weatherTime = time) {
    shownTime = time;
    const motion = ride.at(time);
    window.Level4Street.draw(ctx, time, steering, motion);
    window.Level4Street.mirror(mirrorLeft, time, motion, -1);
    window.Level4Street.mirror(mirrorRight, time, motion, 1);
    rhythmButton.hidden = !motion.prompt || (state !== 'running' && state !== 'preview');
    if (!rhythmButton.hidden) {
      const arrow = motion.promptLane < 0 ? '←' : '→';
      if (rhythmArrow.textContent !== arrow) {
        rhythmArrow.textContent = arrow;
        rhythmButton.dataset.lane = motion.promptLane < 0 ? 'left' : 'right';
      }
      const direction = motion.promptLane < 0 ? 'влево' : 'вправо';
      const action = motion.cue.kind === 'kick' ? 'удара ' : 'ухода ';
      const label = 'Тап для ' + action + direction;
      if (rhythmButton.getAttribute('aria-label') !== label) rhythmButton.setAttribute('aria-label', label);
      rhythmButton.dataset.beat = String(Math.abs(time - motion.cue.beat) < .05);
    }
    const kmh = motion.kmh;
    window.Level4Snow.draw(snow, weatherTime, motion.distance, kmh, motion.cameraLane);
    mixEngine(motion);
    actionAudio(motion);
    const reading = String(kmh).padStart(3, '0');
    if (speed.value !== reading) speed.value = reading;
    const timer = `00:${String(Math.floor(time)).padStart(2, '0')}`;
    if (raceTime.value !== timer) raceTime.value = timer;
    const health = `Здоровье ${motion.hearts} из 3`;
    if (hearts.getAttribute('aria-label') !== health) {
      hearts.setAttribute('aria-label', health);
      for (const [index, heart] of Array.from(hearts.children).entries()) {
        heart.classList.toggle('empty', index >= motion.hearts);
      }
    }
    const revs = kmh >= 96 ? Math.round(6 + (kmh - 96) / 6) : kmh === 0 ? 0 : Math.round(2 + 7 * (kmh % 32) / 32);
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

  function frame(wall) {
    if (state !== 'running') return;
    const elapsed = Math.min(.05, (wall - lastFrame) / 1000);
    lastFrame = wall;
    const target = Number(directions.has('ArrowRight')) - Number(directions.has('ArrowLeft'));
    steering += (target - steering) * (1 - Math.exp(-elapsed * 8));
    if (track.currentTime >= duration || track.ended) {
      track.pause();
      const motion = draw(duration, wall / 1000);
      if (campaignFlow) {
        if (motion.cannotRide) {
          loseRide();
        } else {
          setState('ending');
          campaign.telemetry?.('campaign_clear');
          campaignFlow.end('Game Clear');
        }
        return;
      }
      setState('complete');
      return;
    }
    const moving = !track.paused && !track.seeking && track.readyState >= 2;
    const time = clock.read(track.currentTime, wall / 1000, track.playbackRate, moving);
    const motion = draw(Math.min(time, duration), wall / 1000);
    if (campaignFlow && motion.cannotRide && motion.crash?.age >= motion.crash.landAge + .22) {
      loseRide();
      return;
    }
    requestAnimationFrame(frame);
  }

  function loseRide() {
    track.pause();
    campaign.telemetry?.('stage4_death');
    if (campaignFlow.remaining() === 0) {
      setState('ending');
      campaignFlow.end('Game Over');
      return;
    }
    continuesLeft.value = String(campaignFlow.remaining()).padStart(2, '0');
    setState('defeat');
    retryButton.focus();
  }

  async function start() {
    if (state !== 'ready' && state !== 'complete' && state !== 'defeat') return;
    const retry = state === 'defeat';
    cancelAnimationFrame(idleHandle);
    setState('starting');
    error.hidden = true;
    steering = 0;
    shownTime = 0;
    ride = createRide();
    heardImpact = null;
    heardLanding = false;
    heardSwing = false;
    heardKick = false;
    heardFinish = false;
    heardRivalImpact = false;
    heardRivalLanding = false;
    try {
      for (const effect of effects) {
        effect.pause();
        effect.currentTime = 0;
      }
      engine.resume().then(ready => { engineReady = ready; }, () => { engineReady = false; });
      track.currentTime = 0;
      await track.play();
      if (state !== 'starting') return;
      if (retry) campaignFlow.consume();
      if (campaignFlow) campaign.telemetry?.(retry ? 'stage4_continue' : 'stage4_start');
      lastFrame = performance.now();
      clock.reset(track.currentTime, lastFrame / 1000);
      setState('running');
      requestAnimationFrame(frame);
    } catch {
      if (state !== 'starting') return;
      setState(retry ? 'defeat' : 'ready');
      draw(0);
      idleHandle = requestAnimationFrame(idleSnow);
      error.hidden = false;
      (retry ? retryButton : startButton).focus();
    }
  }

  startButton.addEventListener('click', start);
  replayButton.addEventListener('click', start);
  retryButton.addEventListener('click', () => {
    if (state === 'defeat') void start();
  });
  exitButton.addEventListener('click', () => {
    track.pause();
    setState('ending');
    campaign.telemetry?.('stage4_exit');
    campaignFlow.end('Итог забега');
  });
  function tap() {
    if (state === 'running' && ride.tap(shownTime)) rhythmButton.hidden = true;
  }
  function primaryTap(event) {
    if (state !== 'running' || !event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    tap();
  }
  rhythmButton.addEventListener('pointerdown', primaryTap);
  rhythmButton.addEventListener('click', event => { if (event.detail === 0) tap(); });
  canvas.addEventListener('pointerdown', primaryTap);
  canvas.addEventListener('click', () => { if (state === 'ready') start(); });
  soundButton.addEventListener('click', () => {
    track.muted = !track.muted;
    for (const effect of effects) effect.muted = track.muted;
    if (track.muted) hushEngine();
    soundButton.setAttribute('aria-pressed', String(track.muted));
    soundButton.setAttribute('aria-label', track.muted ? 'Включить звук' : 'Выключить звук');
  });
  track.addEventListener('pause', hushEngine);
  document.addEventListener('visibilitychange', () => { if (document.hidden) hushEngine(); });

  window.addEventListener('keydown', event => {
    const focus = document.activeElement;
    if (state === 'running' && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      event.preventDefault();
      directions.add(event.key);
    }
    if (event.code === 'Space' && !event.repeat && !focus?.matches('button')) {
      event.preventDefault();
      if (state === 'ready') start();
      else tap();
    }
  });
  window.addEventListener('keyup', event => directions.delete(event.key));
  window.addEventListener('blur', () => directions.clear());

  const review = new URLSearchParams(location.search);
  const still = campaignFlow ? null : review.get('frame');
  const time = still === null ? 0 : Number(still);
  setState('loading');
  window.Level4Art.ready.then(() => {
    window.Level4Street.prepare();
    setState(time > 0 ? 'preview' : 'ready');
    const taps = new Set((review.get('taps') ?? '').split(','));
    if (!campaignFlow) {
      if (review.get('tap') === '1' || taps.has('car')) ride.tap(contact - .24);
      for (const hole of potholes) if (taps.has(hole.id)) ride.tap(hole.beat);
      if (taps.has(chain.id)) ride.tap(chain.beat);
      if (taps.has(kick.id)) ride.tap(kick.beat);
      for (const car of traffic) if (taps.has(car.id)) ride.tap(car.beat);
    }
    draw(Number.isFinite(time) ? Math.min(duration, Math.max(time, 0)) : 0);
    startButton.disabled = false;
    document.querySelector('#chapter').hidden = !campaignFlow;
    if (still === null) idleHandle = requestAnimationFrame(idleSnow);
  }).catch(loadError => {
    error.textContent = loadError.message;
    error.hidden = false;
  });
})();
