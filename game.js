(function () {
  "use strict";

  const ids = [
    "screen", "world", "song", "launch", "start", "loading", "error", "intro",
    "boot-menu", "cutscene", "level-title", "game-options", "game-help", "hud",
    "score", "lives", "tap-hint", "life-award", "life-award-label", "flight-heart",
    "pause", "paused", "resume", "restart", "pause-exit",
    "victory-banner", "game-over", "game-over-menu", "game-over-record", "continue-count", "run-continue", "run-exit",
    "finished", "total", "dodges", "hits", "best", "replay", "mute", "chuma-campaign",
  ];
  const ui = Object.fromEntries(ids.map(id => [id, document.getElementById(id)]));
  let song = ui.song;
  const runnerTrack = song.getAttribute("src");
  let songEvents;
  let tapeStop = window.GameTapeStop.create(song);
  const { makeLevel, droneCrash, emergencyTraffic, lightning, bridge, jungleCombat, storyCues, storyTransitions, bridgeRunnerScream } = window.FirstLevel;
  const { createRun, createSongClock, RESPAWN_GUARD } = window.RunnerCore;
  const { audio, loadAudio, loadAll } = window.GameAssets;
  const leaderboard = window.GameLeaderboard;
  const clock = createSongClock();
  let waitingForAudio = false;
  const sounds = {};
  const sirens = new Map();
  const sirenGain = { ambulance: .36, firetruck: .29, police: .40 };
  async function prepareEffects() {
    for (const name of ["vampire-flyby", "gorilla-roar", "foundry-pop", "foundry-blast", "foundry-stomp", "football-whistle", "football-cheer", "select", "jump", "hit", "life-lost", "coin", "life", "crash", "thunder", "jungle-burst", "bridge-crack", "bridge-debris", "village-splat", "village-wax",
      "village-laser", "village-flame", "village-hoop-drop", "hoop-bonus", "road-break",
      "police-blast", "rocket-fire", "rocket-hit", "boss-slam", "finish-spin", "stage-victory"]) {
      sounds[name] ??= audio("assets/" + name + ".wav");
    }
    sounds["bridge-scream"] ??= audio("assets/chuma-sfx-kamikaze-scream.wav");
    sounds["bridge-blast"] ??= audio("assets/chuma-sfx-blast.wav");
    for (const [kind, volume] of Object.entries(sirenGain)) {
      if (sirens.has(kind)) continue;
      const media = audio("assets/siren-" + kind + ".wav");
      media.volume = volume;
      sirens.set(kind, media);
    }
    await loadAll([...Object.values(sounds), ...sirens.values()].map(media => () => loadAudio(media, { optionalOffline: true })));
  }

  let activeSiren;
  const foundryAudio = window.FoundryAudio.create();
  const activeActionSounds = new Set();

  function stopSceneSounds() {
    foundryAudio.stop();
    sounds["bridge-scream"]?.pause();
    sounds["bridge-blast"]?.pause();
    for (const voice of activeActionSounds) voice.pause();
    activeActionSounds.clear();
  }

  let view, levelLoad, bridgeAudio;
  const levelPlay = document.querySelector("#level-play");
  function prepareLevel() {
    if (levelLoad) return levelLoad;
    const load = levelLoad = window.GameLevelLoading.create();
    load.run([
      () => window.RunnerView.loadArt(),
      prepareEffects,
      () => foundryAudio.prepare(),
      () => loadAudio(song),
    ], ([art]) => {
      view = window.RunnerView.createView(ui.world, art);
      render();
      window.dispatchEvent(new Event("gameplay-ready"));
    }).catch(() => { if (levelLoad === load) levelLoad = null; });
    return load;
  }

  let chart = makeLevel();
  let run = createRun(chart);
  let phase = "ready";
  let busy = false;
  let effectsOn = true;
  let frameId = 0;
  let lifeAward = null;
  const maxContinues = 3;
  let continues = maxContinues;
  let campaignAudio, chumaPreparation;
  const continueButton = ui["run-continue"];
  const exitButton = ui["run-exit"];
  const defeatMenu = window.GameContinue.create(ui["game-over"]);
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  const eventSounds = {
    jump: "jump", coin: "coin", clear: "coin", "extra-life": "life",
    punch: "hit", bump: "life-lost", fall: "life-lost",
    "village-splat": "village-splat", "village-wax": "village-wax",
  };

  function effect(name, playbackRate = 1, gain = 1) {
    if (!effectsOn) return;
    const ready = sounds[name];
    const source = ready.paused ? ready : ready.cloneNode();
    // Start the thunder at its sharp attack. The rest of the sample supplies the rumble.
    source.currentTime = name === "thunder" ? .10 : 0;
    source.volume = gain * ({ crash: .19, hit: .22, "life-lost": .76, life: .29, thunder: .31, "jungle-burst": .31,
      "bridge-crack": .22, "bridge-debris": .48, "vampire-flyby": .43, "village-splat": .40, "village-wax": .44,
      "village-laser": .49, "village-flame": .23, "village-hoop-drop": .24, "hoop-bonus": .40,
      "road-break": .55, "police-blast": .74, "rocket-fire": .45, "rocket-hit": .37,
      "boss-slam": .56, "finish-spin": .42, "stage-victory": .62, "football-cheer": .49 }[name] ?? .27);
    source.playbackRate = playbackRate;
    source.preservesPitch = false;
    if (phase === "running") {
      activeActionSounds.add(source);
      source.onended = () => activeActionSounds.delete(source);
    }
    source.play().catch(() => activeActionSounds.delete(source));
  }

  function displayPhase(next, level = 1) {
    if (next !== "running") stopSceneSounds();
    phase = next;
    ui.screen.dataset.state = next;
    ui.intro.hidden = next !== "loading" && next !== "menu";
    ui["boot-menu"].inert = next !== "menu";
    ui.cutscene.hidden = next !== "cutscene";
    ui["level-title"].hidden = next !== "level-title";
    ui["game-options"].hidden = next !== "running";
    ui["game-help"].hidden = next !== "paused";
    ui.paused.hidden = next !== "paused";
    ui.finished.hidden = next !== "finished";
    ui["game-over"].hidden = next !== "loss-transition" && next !== "game-over";
    ui["game-over-menu"].hidden = next !== "game-over";
    if (next !== "running" && next !== "paused") ui["victory-banner"].hidden = true;
    ui.hud.hidden = !["running", "paused", "level-title"].includes(next);
    if (next === "level-title") {
      if (level === 1) {
        run = createRun(chart);
        lifeAward = null;
      }
      const titleScore = leaderboard.currentScore(level, level === 1 ? run.state.score : 0);
      setText(ui.score, scoreText(titleScore));
      renderLives(run.state);
      ui.score.parentElement.hidden = false;
    }
    ui.pause.disabled = next !== "running";
    syncSiren(run.state.time);
  }

  function showError(text) {
    ui.error.textContent = text;
    ui.error.hidden = false;
  }

  function scoreText(value) {
    return String(value).padStart(4, "0");
  }

  async function showLoss() {
    displayPhase("loss-transition");
    effect("life-lost");
    try {
      await tapeStop.play();
    } catch {
      tapeStop.cancel();
    } finally {
      if (phase === "loss-transition") {
        song.pause();
        displayPhase("game-over");
        defeatMenu.show(leaderboard.currentScore(1, run.state.score), continues);
      }
    }
  }

  function finish() {
    if (phase !== "running") return;
    cancelAnimationFrame(frameId);
    if (run.state.lives === 0 || run.state.phase === "lost") {
      discardChuma();
      leaderboard.finishAttempt(run.state, "death");
      if (continues === 0) leaderboard.record("game_over", run.state.time);
      void showLoss();
      return;
    }
    song.pause();
    const cleared = run.state.phase === "finished" && Number.isFinite(run.state.finishContactAt);
    leaderboard.finishAttempt(run.state, cleared ? "clear" : "game_over");
    if (cleared) {
      startChuma();
    } else {
      discardChuma();
      void showLoss();
    }
  }

  function prepareChuma() {
    if (chumaPreparation) return chumaPreparation;
    const frame = ui["chuma-campaign"];
    let startChapter, releaseMedia;
    frame.campaignStart = new Promise(resolve => { startChapter = resolve; });
    frame.campaignMedia = new Promise(resolve => { releaseMedia = resolve; });
    const load = frame.campaignLoad = window.GameLevelLoading.create();
    frame.campaignAudio = campaignAudio;
    frame.campaignTelemetry = (kind, data) => leaderboard.chapterEvent(kind, data);
    frame.campaignFlow = {
      continueFromGuk: window.CampaignScore.continueFromGuk,
      dungeonVersion: window.CampaignScore.dungeonVersion,
      fireJumps: true,
      remaining: () => continues,
      consume() {
        if (!continues) return false;
        continues--;
        leaderboard.resetScores();
        return true;
      },
      score: (level, points) => leaderboard.currentScore(level, points),
      attempt: (level, proof, score) => leaderboard.chapterAttempt(level, proof, score),
      end(heading) {
        if (phase !== "chuma") return;
        if (heading === "Game Over") leaderboard.record("game_over", 0);
        if (heading === "Итог забега") leaderboard.record("quit", 0);
        endRun(heading);
      },
    };
    function frameLoaded() {
      if (frame.contentDocument?.URL === "about:blank") return;
      frame.removeEventListener("load", frameLoaded);
      if (!load.started) load.fail(new Error("The Chuma frame did not start loading"));
    }
    frame.addEventListener("load", frameLoaded);
    frame.src = "chuma.html?v=finish-preload";
    chumaPreparation = { load, startChapter, releaseMedia, frameLoaded };
    return chumaPreparation;
  }

  function startChuma() {
    songEvents.abort();
    if (chumaPreparation && !chumaPreparation.load.pending) discardChuma();
    const frame = ui["chuma-campaign"];
    const { load, startChapter, releaseMedia } = prepareChuma();
    releaseMedia();
    opening.startInterlude(() => {
      displayPhase("chuma");
      ui.screen.hidden = true;
      frame.hidden = false;
      startChapter();
    }, load, restoreRunnerTrack);
  }

  function returnToMenu(focus = ui.start) {
    updateStartLabel();
    opening.enterMenu();
    focus.focus({ preventScroll: true });
  }

  function discardChuma() {
    if (!chumaPreparation) return;
    const frame = ui["chuma-campaign"];
    frame.removeEventListener("load", chumaPreparation.frameLoaded);
    chumaPreparation = null;
    frame.hidden = true;
    frame.removeAttribute("src");
    delete frame.campaignLoad;
    delete frame.campaignMedia;
    delete frame.campaignStart;
  }

  function restoreRunnerTrack() {
    discardChuma();
    const next = song.cloneNode(false);
    next.src = runnerTrack;
    song.replaceWith(next);
    song = ui.song = next;
    tapeStop = window.GameTapeStop.create(song);
    listenToRunnerTrack();
    ui.screen.hidden = false;
  }

  function endRun(heading) {
    if (leaderboard.modalOpen) return;
    tapeStop.cancel();
    song.pause();
    if (phase === "chuma") restoreRunnerTrack();
    else discardChuma();
    displayPhase("records");
    leaderboard.offer(heading, returnToMenu);
  }

  function acceptEvents() {
    const events = run.takeEvents();
    leaderboard.trace(run.state, events);
    for (const event of events) {
      if (event.kind === "jungle-burst" && run.state.time - event.time < .14) effect("jungle-burst", 1.85);
      if (event.kind === "extra-life" && run.state.time - event.time <= 1.08) lifeAward = event;
      const age = run.state.time - event.time;
      if (event.kind === "clear" && event.object?.id === "football-slide") continue;
      if (age < .16) {
        if (event.kind === "clear" && event.object?.kind === "fireHoop") {
          effect("hoop-bonus");
          continue;
        }
        if (event.kind === "village-burn") effect("village-flame", .91);
        if (event.kind === "rocket-fire") effect("rocket-fire");
        if (event.kind === "finish-contact") effect("finish-spin");
      }
      const sound = eventSounds[event.kind];
      if (sound && age <= .65 && !(sound === "life-lost" && run.state.lives === 0)) effect(sound);
      if (event.kind === "finish-contact") prepareChuma();
    }
  }

  function setText(node, next) {
    if (node.textContent !== next) node.textContent = next;
  }

  function damageFeedback(state) {
    if (state.time - state.damageAt < 0 || !Number.isFinite(state.damageAt)) return 0;
    if (state.recoverAt !== Infinity) return 1;
    const remaining = state.damageUntil - state.time;
    return Math.max(0, Math.min(1, remaining / RESPAWN_GUARD));
  }

  function renderLives(state) {
    const meter = ui.lives;
    while (meter.childElementCount > state.lives) meter.lastElementChild.remove();
    while (meter.childElementCount < state.lives) {
      const icon = document.createElement("span");
      icon.className = "life-heart";
      icon.setAttribute("aria-hidden", "true");
      meter.append(icon);
    }
    const label = "Жизни: " + state.lives;
    if (meter.getAttribute("aria-label") !== label) meter.setAttribute("aria-label", label);

    const age = lifeAward ? state.time - lifeAward.time : Infinity;
    const visible = (phase === "running" || phase === "paused") && state.lives > 0 && age >= 0 && age < 1.08;
    const pending = visible && !reducedMotion.matches ? lifeAward.gained : 0;
    for (const [index, heart] of Array.from(meter.children).entries())
      heart.classList.toggle("in-flight", index >= state.lives - pending);
    ui["life-award"].hidden = !visible;
    if (!visible) return;

    const heart = ui["flight-heart"];
    heart.hidden = reducedMotion.matches;
    ui["life-award-label"].style.opacity = String(age < .62 ? 1 : Math.max(0, (1.08 - age) / .46));
    if (heart.hidden) return;
    const t = Math.max(0, (age - .35) / .73);
    const blend = t * t * (3 - 2 * t);
    const { clientWidth: width, clientHeight: height } = ui.screen;
    const to = meter.lastElementChild;
    const targetX = ui.hud.offsetLeft + to.offsetLeft + to.offsetWidth / 2;
    const targetY = ui.hud.offsetTop + to.offsetTop + to.offsetHeight / 2;
    const x = width * .50 * (1 - blend) + targetX * blend;
    const y = height * .55 * (1 - blend) + targetY * blend - height * .12 * Math.sin(t * Math.PI);
    heart.style.left = x.toFixed(1) + "px";
    heart.style.top = y.toFixed(1) + "px";
  }

  function render() {
    const state = run.state;
    view.paint(state, chart, phase !== "running" && phase !== "paused");
    const showVictory = (phase === "running" || phase === "paused") && Number.isFinite(state.finishContactAt) &&
      window.RunnerFinale.finishFrame(state, chart.ending, reducedMotion.matches).showCompletion;
    ui["victory-banner"].hidden = !showVictory;
    setText(ui.score, scoreText(leaderboard.currentScore(1, state.score)));
    renderLives(state);
    const hintAge = state.time - .24;
    ui["tap-hint"].hidden = phase !== "running" || hintAge < 0 || hintAge >= 1.875 ||
      (!reducedMotion.matches && hintAge % .625 >= .33);
    const grayscale = Math.round(damageFeedback(state) * 32) / 32;
    const filter = grayscale > 0 ? "grayscale(" + grayscale + ")" : "";
    if (ui.world.style.filter !== filter) ui.world.style.filter = filter;
  }

  function syncSiren(time) {
    const current = phase === "running" && effectsOn
      ? [...emergencyTraffic, chart.ending.police].find(({start, duration}) => time >= start && time < start + duration)
      : undefined;
    if (activeSiren !== current) {
      if (activeSiren) sirens.get(activeSiren.kind).pause();
      activeSiren = current;
      if (current) {
        const sound = sirens.get(current.kind);
        sound.currentTime = time - current.start;
        sound.play().catch(() => {});
      }
    }

    let musicVolume = 1;
    if (current) {
      const sound = sirens.get(current.kind);
      if (!sound.paused && sound.readyState >= 2) {
        const elapsed = time - current.start;
        const tail = current.duration - elapsed;
        const envelope = Math.min(1, elapsed / .09, tail / .16);
        musicVolume = 1 - .17 * envelope;
      }
    }
    if (phase === "running" && effectsOn) musicVolume *= 1 - .38 * damageFeedback(run.state);
    if (song.volume !== musicVolume) song.volume = musicVolume;
  }

  function resumeBridgeAudio() {
    const Context = window.AudioContext ?? window.webkitAudioContext;
    if (!bridgeAudio && Context?.prototype.createStereoPanner) {
      const context = new Context();
      const panner = context.createStereoPanner();
      const gain = context.createGain();
      panner.connect(context.destination);
      gain.connect(panner);
      for (const name of ["bridge-scream", "bridge-blast"]) {
        context.createMediaElementSource(sounds[name]).connect(gain);
      }
      bridgeAudio = { context, panner, gain };
    }
    bridgeAudio?.context.resume().catch(() => {});
  }

  function playBridgeSounds(previous, time) {
    const runner = chart.bridgeSprinter;
    if (!runner || !effectsOn || waitingForAudio || time < runner.igniteAt || previous > runner.burnoutAt) return;
    const scream = sounds["bridge-scream"];
    const cue = bridgeRunnerScream(runner, time);
    if (!cue) scream.pause();
    const blast = previous < runner.burnoutAt && time >= runner.burnoutAt && time - runner.burnoutAt < .13;
    if (!cue && !blast) return;

    const voice = cue ? scream : sounds["bridge-blast"];
    const level = cue?.gain ?? .52;
    const pan = cue?.pan ?? .86;
    if (bridgeAudio) {
      const { context, panner, gain } = bridgeAudio;
      const now = context.currentTime;
      if (voice.paused) {
        panner.pan.cancelScheduledValues(now);
        gain.gain.cancelScheduledValues(now);
        panner.pan.setValueAtTime(pan, now);
        gain.gain.setValueAtTime(level, now);
      } else {
        panner.pan.setTargetAtTime(pan, now, .008);
        gain.gain.setTargetAtTime(level, now, .008);
      }
    } else {
      voice.volume = level;
    }
    if (!voice.paused) return;
    voice.playbackRate = song.playbackRate;
    voice.currentTime = cue?.age ?? 0;
    voice.play().catch(() => {});
  }

  function playSoundCues(previous) {
    const time = run.state.time;
    foundryAudio.advance(previous, time, chart, effectsOn && !waitingForAudio);
    playBridgeSounds(previous, time);
    const actionGrace = .25 * Math.max(1, song.playbackRate);
    for (const [cues, grace] of [[chart.ending.sounds, .16], [chart.actionSounds, actionGrace]]) {
      for (const cue of cues) {
        if (previous < cue.time && time >= cue.time && time - cue.time < grace) effect(cue.sound, cue.rate, cue.gain);
      }
    }
    const victory = run.state.finishContactAt + 1.82;
    if (previous < victory && time >= victory && time - victory < .22) effect("stage-victory");
    const { whistle, tackle, referee } = chart.football;
    if (time >= tackle && previous < referee) {
      const { strike, keeperHitAt, netTearAt } = window.FootballScene.matchFrame(run.state);
      for (const [at, sound, rate, gain] of [[strike, "hit", .90, 1.5],
        [keeperHitAt, "rocket-hit", 1.21, .85], [netTearAt, "bridge-crack", 1.31, .75],
        [netTearAt, "football-cheer", 1, 1]]) {
        if (previous < at && time >= at && time - at < .12) effect(sound, rate, gain);
      }
    }
    if (previous < whistle && time >= whistle && time - whistle < .35) effect("football-whistle");
    if (previous < chart.southExit.impact && time >= chart.southExit.impact && time - chart.southExit.impact < .16) effect("hit", .88);
    if (previous < chart.collapse.start && time >= chart.collapse.start && time - chart.collapse.start < .20) effect("bridge-debris", .86);
    if (previous < chart.football.start && time >= chart.football.start && time - chart.football.start < .16) effect("foundry-stomp", 1.24);
    if (previous < droneCrash.impact && time >= droneCrash.impact && time - droneCrash.impact < .18) {
      effect("crash");
    }
    if (previous < chart.blastAt && time >= chart.blastAt && time - chart.blastAt < .16) {
      effect("foundry-pop", 1.12, .85);
      effect("foundry-blast", 1.06, 2.45);
    }
    const strike = lightning.findLast(([mark]) => previous < mark && time >= mark && time - mark < .16);
    const bridgeStrike = strike && bridge.strikes.includes(strike[0]);
    if (strike) effect("thunder", bridgeStrike ? 1.18 : 1, bridgeStrike ? .78 : 1);
    if (bridgeStrike) effect("bridge-crack", 1, 1.30);
    else if (bridge.crackleBeats.some(mark => previous < mark && time >= mark && time - mark < .12)) {
      effect("bridge-crack", 1, .82);
    }
    if (jungleCombat.bombs.slice(0, -1).some(bomb => previous < bomb.impact && time >= bomb.impact && time - bomb.impact < .14)) effect("crash", .85);
    const lunge = storyCues.vampire.start;
    if (previous < lunge && time >= lunge && time - lunge < .16) effect("vampire-flyby");
    const impact = storyTransitions.find(cue => cue.sound && previous < cue.impact && time >= cue.impact && time - cue.impact < .14);
    if (impact) effect(impact.sound);
    for (const span of window.ChorusScenes.bridgeCollapseCues(previous, time)) {
      if (span.fall === bridge.strike) effect("bridge-debris", .78, .95);
      else effect("bridge-debris", [.92, 1.09, .82, 1][span.index % 4], .58);
    }
    syncSiren(time);
  }

  function songTime() {
    const sample = song.currentTime;
    const wall = performance.now() / 1000;
    const motionTime = clock.read(sample, wall, song.playbackRate,
      !song.paused && !song.seeking && !waitingForAudio);
    return window.FirstLevel.syncAccentTime(sample, motionTime, chart.duration);
  }

  function sync() {
    const previous = run.state.time;
    run.advance(leaderboard.toTick(songTime()));
    playSoundCues(previous);
    acceptEvents();
    render();
    if (run.state.phase !== "running" || run.state.lives === 0) finish();
  }

  function tick() {
    if (phase !== "running") return;
    sync();
    if (phase === "running") frameId = requestAnimationFrame(tick);
  }

  function beginFrames() {
    if (document.hidden) {
      song.pause();
      displayPhase("paused");
      render();
      return;
    }
    clock.reset(song.currentTime, performance.now() / 1000);
    displayPhase("running");
    render();
    frameId = requestAnimationFrame(tick);
  }

  async function startRun() {
    if (busy || !view) return;
    busy = true;
    discardChuma();
    tapeStop.cancel();
    stopSceneSounds();
    if (phase !== "level-title") effect("select");
    cancelAnimationFrame(frameId);
    try {
      song.pause();
      ui.error.hidden = true;
      chart = makeLevel();
      run = window.RankedRun.create(chart, undefined, true);
      song.currentTime = run.state.time;
      lifeAward = null;
      levelPlay.hidden = true;
      resumeBridgeAudio();
      await song.play();
      beginFrames();
    } catch (error) {
      if (phase === "level-title" && error.name === "NotAllowedError") {
        ui["level-title"].style.setProperty("--shade", "0");
        levelPlay.hidden = false;
        levelPlay.focus({ preventScroll: true });
        return;
      }
      opening.enterMenu();
      showError("Не удалось запустить музыку. Нажмите «Новая игра» ещё раз.");
      ui.start.focus({ preventScroll: true });
    } finally {
      busy = false;
    }
  }

  function updateStartLabel() {
    ui.start.lastChild.textContent = leaderboard.continuation() ? "Продолжить" : "Новая игра";
  }

  function startNewRun() {
    if (busy || !view) return;
    continues = maxContinues;
    leaderboard.start(Boolean(leaderboard.continuation()));
    return startRun();
  }

  function pause() {
    if (phase !== "running") return;
    cancelAnimationFrame(frameId);
    sync();
    if (phase !== "running") return;
    song.pause();
    displayPhase("paused");
    ui.resume.focus({ preventScroll: true });
  }

  async function resume() {
    if (phase !== "paused" || busy) return;
    busy = true;
    try {
      resumeBridgeAudio();
      await song.play();
      beginFrames();
    } catch {
      displayPhase("cover");
      showError("Музыка остановилась. Попробуйте начать забег заново.");
    } finally {
      busy = false;
    }
  }

  function act() {
    if (phase !== "running") return;
    const previous = run.state.time;
    const tick = Math.max(leaderboard.toTick(songTime()), Math.round(run.state.time * 120));
    if (!leaderboard.tap(tick)) return;
    run.tap(tick);
    playSoundCues(previous);
    acceptEvents();
    render();
    if (run.state.phase !== "running" || run.state.lives === 0) finish();
  }

  const opening = window.GameOpening.create({
    setPhase: displayPhase, onRun: startNewRun, prepareLevel, onError: showError, reducedMotion,
  });
  levelPlay.addEventListener("click", () => void startRun());
  const volumeButton = document.querySelector("#opening-volume");
  const volumeValue = document.querySelector("#opening-volume-value");
  const recordsButton = document.querySelector("#open-leaderboard");
  let menuVolume = 70;
  try {
    const stored = localStorage.getItem("plata-goblina.menu-volume");
    if (/^(?:[0-9]0|0|100)$/.test(stored)) menuVolume = Number(stored);
  } catch { /* The menu volume still works for this page. */ }
  volumeValue.textContent = menuVolume + "%";
  opening.setMenuVolume(menuVolume / 100);
  volumeButton.addEventListener("click", () => {
    menuVolume = (menuVolume + 10) % 110;
    opening.setMenuVolume(menuVolume / 100, true);
    volumeValue.textContent = menuVolume + "%";
    try { localStorage.setItem("plata-goblina.menu-volume", String(menuVolume)); } catch {}
  });
  recordsButton.addEventListener("click", () => {
    if (phase !== "menu") return;
    displayPhase("records");
    leaderboard.openBoard("Рекорды", () => returnToMenu(recordsButton));
  });
  updateStartLabel();
  window.addEventListener("campaign-continuation", updateStartLabel);
  ui.start.addEventListener("click", () => {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (AudioContext) {
      try {
        campaignAudio ??= new AudioContext();
        campaignAudio.resume().catch(() => {});
      } catch { /* The next level can play its track through native audio. */ }
    }
    opening.prepareInterlude(campaignAudio);
  });
  ui.restart.addEventListener("click", () => {
    if (phase !== "paused" || busy) return;
    leaderboard.record("restart", run.state.time);
    leaderboard.startAttempt();
    startRun();
  });
  ui.replay.addEventListener("click", startNewRun);
  continueButton.addEventListener("click", () => {
    if (phase !== "game-over" || busy || continues === 0) return;
    continues--;
    leaderboard.record("continue", run.state.time);
    leaderboard.startAttempt();
    startRun();
  });
  exitButton.addEventListener("click", () => {
    if (phase !== "game-over" || busy) return;
    if (continues > 0) leaderboard.record("quit", run.state.time);
    endRun(continues === 0 ? "Game Over" : "Итог забега");
  });
  ui["pause-exit"].addEventListener("click", () => {
    if (phase !== "paused" || busy) return;
    leaderboard.finishAttempt(run.state, "quit", "exit");
    endRun("Итог забега");
  });
  ui.pause.addEventListener("click", pause);
  ui.resume.addEventListener("click", resume);
  ui.mute.addEventListener("click", () => {
    effectsOn = !effectsOn;
    if (!effectsOn) stopSceneSounds();
    ui.mute.setAttribute("aria-pressed", String(effectsOn));
    syncSiren(run.state.time);
  });
  ui.world.addEventListener("pointerdown", event => {
    if (phase !== "running" || event.button !== 0 || !event.isPrimary) return;
    event.preventDefault();
    act();
  });
  document.addEventListener("keydown", event => {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    if (leaderboard.modalOpen) {
      if (event.code === "Escape") {
        event.preventDefault();
        leaderboard.closeBoard();
      }
      return;
    }
    if (phase === "game-over") return;
    if (event.code === "Escape" && (phase === "running" || phase === "paused")) {
      event.preventDefault();
      if (phase === "paused") resume();
      else pause();
    }
    if (phase === "running" && event.code === "Space" && !event.target.closest("button, a, summary")) {
      event.preventDefault();
      act();
    }
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pause();
  });
  function listenToRunnerTrack() {
    songEvents = new AbortController();
    const options = { signal: songEvents.signal };
    song.addEventListener("waiting", () => { waitingForAudio = true; stopSceneSounds(); }, options);
    song.addEventListener("playing", () => {
      waitingForAudio = false;
      if (effectsOn && (phase === "running" || phase === "paused")) foundryAudio.resume(song.currentTime, chart);
      clock.reset(song.currentTime, performance.now() / 1000);
    }, options);
    song.addEventListener("ended", () => {
      if (phase !== "running") return;
      cancelAnimationFrame(frameId);
      run.advance(window.RankedRun.duration);
      acceptEvents();
      render();
      finish();
    }, options);
    song.addEventListener("error", () => {
      if (phase !== "running" && phase !== "paused") return;
      cancelAnimationFrame(frameId);
      discardChuma();
      opening.enterMenu();
      showError("Файл песни не открылся.");
    }, options);
  }
  listenToRunnerTrack();

  const launchProgress = document.querySelector("#launch-progress");
  let bootReady = false;
  function setLaunchProgress(percent) {
    launchProgress.value = percent;
    ui.launch.style.setProperty("--launch-fill", percent + "%");
  }
  async function prepareBoot() {
    ui.launch.disabled = true;
    ui.launch.textContent = "Запустить";
    ui.error.hidden = true;
    setLaunchProgress(0);
    try {
      await opening.prepareBoot(setLaunchProgress);
      opening.setProgress(100);
      bootReady = true;
      void opening.prepareScene().then(() => prepareLevel().ready).catch(() => {
        window.dispatchEvent(new Event("gameplay-ready"));
      });
    } catch {
      ui.launch.textContent = "Повторить";
      showError("Интро не загрузилось. Проверьте соединение и попробуйте ещё раз.");
    } finally {
      ui.launch.disabled = false;
    }
  }
  ui.launch.addEventListener("click", () => {
    if (!bootReady) {
      void prepareBoot();
      return;
    }
    ui.launch.hidden = true;
    launchProgress.hidden = true;
    ui.loading.hidden = false;
    displayPhase("loading");
    opening.startBoot();
    window.GameViewport.enterFullscreen();
  });
  void prepareBoot();
})();
