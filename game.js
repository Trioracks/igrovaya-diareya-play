(function () {
  "use strict";

  const ids = [
    "screen", "world", "song", "launch", "start", "loading", "error", "intro",
    "boot-menu", "cutscene", "level-title", "level-play", "game-options", "game-help", "hud",
    "score", "lives", "tap-hint", "life-award", "life-award-label", "flight-heart",
    "pause", "paused", "resume", "restart",
    "victory-banner", "game-over", "game-over-menu", "game-over-record", "continue-count", "run-continue", "run-exit",
    "finished", "result-title", "total", "dodges", "hits", "best", "replay", "mute",
  ];
  const ui = Object.fromEntries(ids.map(id => [id, document.getElementById(id)]));
  if (!window.GameAssets || !window.RunnerCore || !window.GameTapeStop || !window.GameOpening) {
    showError("Не удалось загрузить игру. Обновите страницу.");
    return;
  }
  const song = ui.song;
  const tapeStop = window.GameTapeStop.create(song);
  const { audio, loadAudio, loadScript, loadAll } = window.GameAssets;
  const { createRun, createSongClock, RESPAWN_GUARD } = window.RunnerCore;
  const clock = createSongClock();
  let waitingForAudio = false;
  const sounds = {};
  const sirens = new Map();
  const sirenGain = { ambulance: .36, firetruck: .29, police: .40 };
  let firstLevel, view, chart, run, foundryAudio, levelLoad;

  async function prepareEffects() {
    for (const name of ["vampire-flyby", "gorilla-roar", "foundry-pop", "foundry-blast", "foundry-stomp", "football-whistle", "select", "jump", "hit", "life-lost", "coin", "life", "crash", "thunder", "jungle-burst", "bridge-crack", "bridge-debris", "village-splat", "village-wax",
      "village-laser", "village-flame", "village-hoop-drop", "hoop-bonus", "road-break",
      "police-blast", "rocket-fire", "rocket-hit", "boss-slam", "finish-spin", "stage-victory"]) {
      sounds[name] ??= audio("assets/" + name + ".wav");
    }
    for (const [kind, volume] of Object.entries(sirenGain)) {
      if (sirens.has(kind)) continue;
      const media = audio("assets/siren-" + kind + ".wav");
      media.volume = volume;
      sirens.set(kind, media);
    }
    await loadAll([...Object.values(sounds), ...sirens.values()].map(media => () => loadAudio(media)));
  }

  async function prepareView() {
    if (view) return;
    await loadScript("level.js");
    firstLevel = window.FirstLevel;
    await Promise.all(["scenes", "chorus-scenes", "village-ride", "backgammon", "city-shops", "castle-actors",
      "gogol", "protest", "gorilla", "finale", "jungle", "tier-station", "football",
      "factory", "pumpkin-city", "foundry-audio"].map(name => loadScript("game-" + name + ".js")));
    await loadScript("game-view.js");
    foundryAudio ??= window.FoundryAudio.create();
    const [art] = await Promise.all([window.RunnerView.loadArt(), foundryAudio.prepare()]);
    view = window.RunnerView.createView(ui.world, art);
  }

  function prepareLevel() {
    levelLoad ??= loadAll([
      prepareView,
      prepareEffects,
      () => loadAudio(song),
      () => {
        if (tapeStop.reverse.canPlayType('audio/ogg; codecs="opus"')) return loadAudio(tapeStop.reverse);
      },
    ]).catch(error => {
      levelLoad = null;
      throw error;
    });
    return levelLoad;
  }

  let activeSiren;
  const activeActionSounds = new Set();

  function stopSceneSounds() {
    foundryAudio?.stop();
    for (const voice of activeActionSounds) voice.pause();
    activeActionSounds.clear();
  }

  let phase = "ready";
  let busy = false;
  let effectsOn = true;
  let frameId = 0;
  let lifeAward = null;
  const maxContinues = 3;
  const recordKey = "plata-goblina.years-encore.high-score";
  let continues = maxContinues;
  let highScore = 0;
  const continueButton = ui["run-continue"];
  const exitButton = ui["run-exit"];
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
      "boss-slam": .56, "finish-spin": .42, "stage-victory": .62 }[name] ?? .27);
    source.playbackRate = playbackRate;
    source.preservesPitch = false;
    if (phase === "running") {
      activeActionSounds.add(source);
      source.onended = () => activeActionSounds.delete(source);
    }
    source.play().catch(() => activeActionSounds.delete(source));
  }

  function displayPhase(next) {
    if (next !== "running") stopSceneSounds();
    phase = next;
    ui.screen.dataset.state = next;
    ui.intro.hidden = next !== "loading" && next !== "menu";
    ui["boot-menu"].inert = next !== "menu";
    ui.cutscene.hidden = next !== "cutscene";
    ui["level-title"].hidden = next !== "level-title";
    ui["level-play"].hidden = true;
    ui["game-options"].hidden = next !== "running";
    ui["game-help"].hidden = next !== "paused";
    ui.paused.hidden = next !== "paused";
    ui.finished.hidden = next !== "finished";
    ui["game-over"].hidden = next !== "loss-transition" && next !== "game-over";
    ui["game-over-menu"].hidden = next !== "game-over";
    if (next !== "running" && next !== "paused") ui["victory-banner"].hidden = true;
    ui.hud.hidden = !["running", "paused"].includes(next);
    ui.pause.disabled = next !== "running";
    syncSiren(run?.state.time ?? 0);
  }

  function showError(text) {
    ui.error.textContent = text;
    ui.error.hidden = false;
  }

  function scoreText(value) {
    return String(value).padStart(4, "0");
  }

  function rememberScore(score) {
    highScore = Math.max(highScore, score);
    try {
      const saved = Number(window.localStorage.getItem(recordKey));
      if (Number.isSafeInteger(saved) && saved > highScore) highScore = saved;
      else if (saved !== highScore) window.localStorage.setItem(recordKey, String(highScore));
    } catch { /* The in-memory record still works when browser storage is blocked. */ }
  }

  function markLossOption(button) {
    continueButton.dataset.selected = String(button === continueButton);
    exitButton.dataset.selected = String(button === exitButton);
  }

  async function showLoss() {
    displayPhase("loss-transition");
    try {
      await tapeStop.play();
    } catch {
      tapeStop.cancel();
    } finally {
      if (phase === "loss-transition") {
        song.pause();
        setText(ui["game-over-record"], scoreText(highScore));
        setText(ui["continue-count"], String(continues).padStart(2, "0"));
        continueButton.disabled = continues === 0;
        const selected = continueButton.disabled ? exitButton : continueButton;
        markLossOption(selected);
        displayPhase("game-over");
        selected.focus({ preventScroll: true });
      }
    }
  }

  function finish() {
    if (phase !== "running") return;
    cancelAnimationFrame(frameId);
    const { score, dodges, hits, best } = run.state;
    rememberScore(score);
    if (run.state.lives === 0 || run.state.phase === "lost") {
      void showLoss();
      return;
    }
    song.pause();
    const cleared = run.state.phase === "finished" && Number.isFinite(run.state.finishContactAt);
    ui.finished.dataset.cleared = String(cleared);
    ui["result-title"].textContent = cleared ? "Уровень пройден!" : "Итог забега";
    ui.total.textContent = scoreText(score);
    ui.dodges.textContent = String(dodges);
    ui.hits.textContent = String(hits);
    ui.best.textContent = String(best);
    displayPhase("finished");
    ui.replay.focus({ preventScroll: true });
  }

  function acceptEvents() {
    for (const event of run.takeEvents()) {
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
      if (sound && age <= .65) effect(sound);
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
    const bounds = ui.screen.getBoundingClientRect();
    const to = meter.lastElementChild.getBoundingClientRect();
    const x = bounds.width * .50 * (1 - blend) + (to.left + to.width / 2 - bounds.left) * blend;
    const y = bounds.height * .55 * (1 - blend) + (to.top + to.height / 2 - bounds.top) * blend -
      bounds.height * .12 * Math.sin(t * Math.PI);
    heart.style.left = x.toFixed(1) + "px";
    heart.style.top = y.toFixed(1) + "px";
  }

  function render() {
    const state = run.state;
    view.paint(state, chart, phase !== "running" && phase !== "paused");
    const showVictory = (phase === "running" || phase === "paused") && Number.isFinite(state.finishContactAt) &&
      window.RunnerFinale.finishFrame(state, chart.ending, reducedMotion.matches).showCompletion;
    ui["victory-banner"].hidden = !showVictory;
    setText(ui.score, scoreText(state.score));
    ui.score.parentElement.hidden = Number.isFinite(state.finishContactAt);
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
      ? [...firstLevel.emergencyTraffic, chart.ending.police].find(({start, duration}) => time >= start && time < start + duration)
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

  function playSoundCues(previous) {
    const { droneCrash, lightning, bridge, jungleCombat, storyCues, storyTransitions } = firstLevel;
    const time = run.state.time;
    foundryAudio.advance(previous, time, chart, effectsOn && !waitingForAudio);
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
        [keeperHitAt, "rocket-hit", 1.21, .85], [netTearAt, "bridge-crack", 1.31, .75]]) {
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
    run.advance(songTime());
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
    tapeStop.cancel();
    stopSceneSounds();
    if (phase !== "level-title") effect("select");
    cancelAnimationFrame(frameId);
    try {
      song.pause();
      song.currentTime = 0;
      ui.error.hidden = true;
      const duration = Number.isFinite(song.duration) && song.duration > 0 ? song.duration : undefined;
      chart = firstLevel.makeLevel(duration);
      run = createRun(chart);
      lifeAward = null;
      await song.play();
      beginFrames();
    } catch (error) {
      if (phase === "level-title" && error.name === "NotAllowedError") {
        ui["level-title"].style.setProperty("--shade", "0");
        ui["level-play"].hidden = false;
        ui["level-play"].focus({ preventScroll: true });
        return;
      }
      opening.enterMenu();
      showError("Не удалось запустить музыку. Нажмите «Новая игра» ещё раз.");
      ui.start.focus({ preventScroll: true });
    } finally {
      busy = false;
    }
  }

  function startNewRun() {
    continues = maxContinues;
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
    run.tap(songTime());
    playSoundCues(previous);
    acceptEvents();
    render();
    if (run.state.phase !== "running" || run.state.lives === 0) finish();
  }

  const opening = window.GameOpening.create({
    setPhase: displayPhase, onRun: startNewRun, prepareLevel, onError: showError, reducedMotion,
  });
  ui["level-play"].addEventListener("click", startNewRun);
  ui.restart.addEventListener("click", startRun);
  ui.replay.addEventListener("click", startNewRun);
  continueButton.addEventListener("focus", () => markLossOption(continueButton));
  exitButton.addEventListener("focus", () => markLossOption(exitButton));
  continueButton.addEventListener("click", () => {
    if (phase !== "game-over" || busy || continues === 0) return;
    continues--;
    startRun();
  });
  exitButton.addEventListener("click", () => {
    if (phase !== "game-over" || busy) return;
    tapeStop.cancel();
    opening.enterMenu();
    ui.start.focus({ preventScroll: true });
  });
  ui.pause.addEventListener("click", pause);
  ui.resume.addEventListener("click", resume);
  ui.mute.addEventListener("click", () => {
    effectsOn = !effectsOn;
    if (!effectsOn) stopSceneSounds();
    ui.mute.setAttribute("aria-pressed", String(effectsOn));
    syncSiren(run?.state.time ?? 0);
  });
  ui.world.addEventListener("pointerdown", event => {
    if (phase !== "running" || event.button !== 0 || !event.isPrimary) return;
    event.preventDefault();
    act();
  });
  document.addEventListener("keydown", event => {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    if (phase === "game-over") {
      if (event.code === "ArrowDown" || event.code === "ArrowUp") {
        event.preventDefault();
        const selectExit = event.code === "ArrowDown" || continueButton.disabled;
        (selectExit ? exitButton : continueButton).focus({ preventScroll: true });
      } else if (event.code === "Enter" || event.code === "Space" || event.code === "Escape") {
        event.preventDefault();
        const selectExit = event.code === "Escape" || exitButton.dataset.selected === "true";
        (selectExit ? exitButton : continueButton).click();
      }
      return;
    }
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
  song.addEventListener("waiting", () => { waitingForAudio = true; stopSceneSounds(); });
  song.addEventListener("playing", () => {
    waitingForAudio = false;
    if (effectsOn && (phase === "running" || phase === "paused")) foundryAudio.resume(song.currentTime, chart);
    clock.reset(song.currentTime, performance.now() / 1000);
  });
  song.addEventListener("ended", () => {
    if (phase !== "running") return;
    cancelAnimationFrame(frameId);
    run.advance(chart.duration);
    acceptEvents();
    render();
    finish();
  });
  song.addEventListener("error", () => {
    cancelAnimationFrame(frameId);
    if (phase === "running" || phase === "paused") opening.enterMenu();
    if (phase === "menu") showError("Файл песни не открылся.");
  });

  const progress = document.getElementById("launch-progress");
  let bootReady = false;

  function setLaunchProgress(percent) {
    progress.value = percent;
    progress.setAttribute("aria-valuenow", percent);
    ui.launch.style.setProperty("--launch-fill", percent + "%");
  }

  async function prepareBoot() {
    ui.launch.disabled = true;
    ui.launch.textContent = "Запустить";
    ui.error.hidden = true;
    setLaunchProgress(0);
    try {
      await opening.prepareBoot(setLaunchProgress);
      bootReady = true;
      // Preparation advances independently of playback. The UI joins the same promises.
      opening.prepareScene().catch(() => {})
        .then(() => prepareLevel()).catch(() => {})
        .then(() => window.GameAssets.warmCampaign("2"));
    } catch {
      ui.launch.textContent = "Повторить";
      showError("Интро не загрузилось. Проверьте соединение и попробуйте ещё раз.");
    } finally {
      ui.launch.disabled = false;
    }
  }

  ui.launch.addEventListener("click", () => {
    if (!bootReady) {
      prepareBoot();
      return;
    }
    ui.launch.hidden = true;
    progress.hidden = true;
    ui.loading.hidden = false;
    displayPhase("loading");
    opening.startBoot();
    document.documentElement.requestFullscreen?.().catch(() => {});
  });
  prepareBoot();
})();
