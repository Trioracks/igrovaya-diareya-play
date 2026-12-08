(function (root) {
  "use strict";

  const INTRO_LENGTH = 5.568;
  const INTRO_STALL_MS = 1200;
  const SLIDE_LENGTH = 1;
  const FULL_ROW_HOLD = .33;
  const LOADING_CELLS = 12;
  const SCENE_END = 10.8;
  const SCENE_FADE = SCENE_END - .5;
  const SCENE_MUSIC_VOLUME = .63;
  const sceneFxVolume = { confirm: .23, talk: .085, laugh: .72 };
  const TITLE_END = 2.5;
  const LAUGH_AT = 7.15;
  const LAUGH_RATE = 1.24;
  const LAUGH_AUDIBLE_END = .92;
  const blinkCues = [1.12, 3.74, 6.10, 9.34];
  // Offsets are measured in opening-laugh.wav before applying its playback rate.
  const laughCues = [[.08, -.92, .50], [.41, .80, -.54], [.57, -.94, -.30], [.74, 1.05, .45]];
  const rainDigits = [
    [7, 5, 5, 5, 7], [2, 6, 2, 2, 7], [7, 1, 7, 4, 7], [7, 1, 7, 1, 7], [5, 5, 7, 1, 1],
    [7, 4, 7, 1, 7], [7, 4, 7, 5, 7], [7, 1, 2, 2, 2], [7, 5, 7, 5, 7], [7, 5, 7, 1, 7],
  ];
  const dialogue = [
    "Тебе меня не взять, чувак.",
    "Давай, попробуй меня догнать.",
    "До финала ты всё равно не дойдёшь.",
    "Для тебя всё уже кончилось.",
    "Ха-ха-ха!",
  ];
  const spoken = dialogue.slice(0, -1).join("").length;
  const maxLetters = dialogue.join("").length;
  const clamp = value => Math.max(0, Math.min(1, value));

  function loadingAt(elapsed, duration, assets) {
    const moveAt = duration - SLIDE_LENGTH;
    const loaded = Math.min(assets / 100, clamp(elapsed / (moveAt - FULL_ROW_HOLD)));
    const filled = Math.floor(loaded * LOADING_CELLS);
    const slide = filled === LOADING_CELLS ? clamp((elapsed - moveAt) / SLIDE_LENGTH) : 0;
    return { filled, slide, ready: elapsed >= duration && filled === LOADING_CELLS };
  }

  function dialogueAt(elapsed) {
    const laugh = elapsed >= LAUGH_AT;
    const typed = laugh
      ? spoken + Math.floor(clamp((elapsed - LAUGH_AT) / .42) * (maxLetters - spoken))
      : Math.floor(clamp((elapsed - .32) / 6.48) * spoken);
    return { typed, laugh, fade: clamp((elapsed - SCENE_FADE) / (SCENE_END - SCENE_FADE)) };
  }

  const introShot = {
    speaker: "Макаревич 6", recipient: "Главный злодей", lines: dialogue,
    duration: SCENE_END, voiceUntil: spoken, beat: dialogueAt,
  };

  function villainPoseAt(sceneTime, sampleTime = -Infinity) {
    if (sampleTime >= laughCues[0][0] && sampleTime < LAUGH_AUDIBLE_END) return "laugh";
    return blinkCues.some(cue => sceneTime >= cue && sceneTime < cue + .13) ? "blink" : "idle";
  }

  function laughShakeAt(sampleTime) {
    for (const [cue, x, y] of laughCues) {
      const age = sampleTime - cue;
      if (age < 0 || age >= .13) continue;
      const impulse = age < .046 ? 1 - age * 5 : -.58 * (1 - (age - .046) / .084);
      return [x * impulse, y * impulse];
    }
    return [0, 0];
  }

  function sceneMusicVolume(sceneTime, fade, laughSampleTime = -Infinity) {
    const attack = clamp(laughSampleTime / laughCues[0][0]);
    const release = 1 - clamp((laughSampleTime - LAUGH_AUDIBLE_END) / .24);
    const duck = 1 - .70 * attack * release;
    return SCENE_MUSIC_VOLUME * clamp(sceneTime / .35) * (1 - clamp(fade)) * duck;
  }

  function create({ setPhase, onRun, prepareLevel, onError, reducedMotion }) {
    const get = id => document.getElementById(id);
    const screen = get("screen");
    const opening = get("intro");
    const cover = opening.querySelector(".cover");
    const rain = opening.querySelector(".menu-rain");
    const rainContext = rain.getContext("2d");
    const streams = Array.from({ length: 48 }, (_, index) => {
      const length = 6 + Math.floor(Math.random() * 7);
      const spacing = 7 + Math.floor(Math.random() * 3);
      const gap = 18 + Math.floor(Math.random() * 43);
      const span = rain.height + length * spacing + gap;
      return {
        x: 2 + index * 8 + index % 3,
        length, spacing, gap, span,
        start: Math.random() * span,
        speed: 22 + Math.random() * 38,
        code: Array.from({ length }, () => Math.floor(Math.random() * rainDigits.length)),
      };
    });
    const start = get("start");
    const meter = get("loading");
    const cells = Array.from({ length: LOADING_CELLS }, () => {
      const square = document.createElement("span");
      square.setAttribute("aria-hidden", "true");
      meter.append(square);
      return square;
    });
    const cutscene = get("cutscene");
    const cutsceneContent = cutscene.querySelector(".cutscene-content");
    const openingPortrait = cutscene.querySelector(".villain-portrait");
    const villainFace = cutscene.querySelector(".villain-face");
    const art = cutscene.querySelector(".interlude-art");
    const { showDialogue, setLetters } = root.GameInterlude.createDialogue(cutscene);
    const skip = get("skip-scene");
    const title = get("level-title");

    const gains = new Map();
    const preparingAudio = new Map();
    let masterVolume = 1;

    function applyVolume(media) {
      media.volume = preparingAudio.has(media) ? 0 : gains.get(media) * masterVolume;
      media.muted = masterVolume === 0;
    }

    function setGain(media, gain) {
      gains.set(media, gain);
      applyVolume(media);
    }

    function audio(file, volume, loop = false) {
      const media = root.GameAssets.audio("assets/" + file);
      media.crossOrigin = "anonymous";
      setGain(media, volume);
      media.loop = loop;
      return media;
    }

    const intro = audio("opening-intro.mp3", .84);
    const menu = audio("opening-menu.mp3", 1, true);
    const scene = audio("opening-scene.mp3", SCENE_MUSIC_VOLUME);
    const loadCue = audio("opening-load.wav", .32);
    const impact = audio("crash.wav", .51);
    impact.playbackRate = 2.2;
    impact.preservesPitch = false;
    const confirmCue = audio("opening-select.wav", sceneFxVolume.confirm);
    const talk = audio("opening-talk.wav", sceneFxVolume.talk);
    const laugh = audio("opening-laugh.wav", sceneFxVolume.laugh);
    const interlude = root.GameInterlude.create({
      art, reducedMotion, showDialogue, setLetters,
      setShade: shade => cutscene.style.setProperty("--shade", shade),
      playMusic: () => { setGain(scene, 0); play(scene).catch(() => {}); },
      setMusicVolume: volume => setGain(scene, volume),
      stopMusic: () => stop(scene),
    });
    const sceneLoading = get("scene-loading");
    const levelLoading = get("level-loading");
    const loadAudio = root.GameAssets.loadAudio;
    const loadAll = root.GameAssets.loadAll;
    let sceneReady;

    function prepareBoot(progress) {
      const bootAudio = [intro, menu, loadCue, impact];
      return loadAll([
        ...bootAudio.map(media => () => loadAudio(media, { optionalOffline: true })),
        () => opening.querySelector(".opening-cast").decode(),
        () => document.fonts.load('8px "Press Start 2P"'),
      ], progress);
    }

    function prepareScene() {
      if (sceneReady) return sceneReady;
      for (const media of [scene, confirmCue, talk, laugh]) {
        void loadAudio(media, { optionalOffline: true }).catch(() => {});
      }
      sceneReady = loadAll([
        ...Array.from(villainFace.querySelectorAll("img"), image => () => {
          image.src = image.dataset.src;
          return image.decode();
        }),
      ]).catch(error => { sceneReady = null; throw error; });
      return sceneReady;
    }

    let playingInterlude = false;
    let activeShot = introShot;
    let finishScene;

    let frame = 0;
    let rainTimer = null;
    let autoplayBlocked = false;
    let resumingIntro = false;
    let artProgress = 0;
    let altIntro = null;
    let introSample = 0;
    let introAdvancedAt = 0;
    let waitingForArt = false;
    let litCells = 0;
    let bootActive = false;
    let lastVoice = -1;
    let laughPlayed = false;
    let laughBlocked = false;
    let finishStarted = false;
    let startTime = 0;

    function restoreVolume(media) {
      if (!preparingAudio.has(media)) return;
      const settings = preparingAudio.get(media);
      preparingAudio.delete(media);
      if (gains.has(media)) applyVolume(media);
      else Object.assign(media, settings);
    }

    function stop(media) {
      media.pause();
      media.currentTime = 0;
      restoreVolume(media);
    }

    async function play(media) {
      if (!media.readyState) throw new Error("Audio is not ready");
      restoreVolume(media);
      media.currentTime = 0;
      return media.play();
    }

    function prepareAudio(media) {
      if (!media.paused || preparingAudio.has(media)) return;
      preparingAudio.set(media, { volume: media.volume, muted: media.muted });
      media.volume = 0;
      if (masterVolume === 0) media.muted = true;
      media.play().then(() => {
        if (preparingAudio.has(media)) stop(media);
      }, () => restoreVolume(media));
    }

    function playMenuMusic() {
      if (!menu.paused && !preparingAudio.has(menu)) return;
      restoreVolume(menu);
      menu.play().catch(error => {
        if (error.name === "NotAllowedError") autoplayBlocked = true;
      });
    }

    function setVolume(fraction, preview = false) {
      masterVolume = fraction;
      for (const media of gains.keys()) applyVolume(media);
      if (!preview) return;
      stop(confirmCue);
      if (fraction > 0) {
        setGain(confirmCue, sceneFxVolume.confirm);
        play(confirmCue).catch(() => {});
      }
    }

    function resumeOpeningAudio(event) {
      if (!autoplayBlocked || start.contains(event.target)) return;
      if (screen.dataset.state === "menu") {
        if (menu.paused) playMenuMusic();
        return;
      }
      if (!bootActive || altIntro === null || resumingIntro) return;
      const duration = Number.isFinite(intro.duration) ? intro.duration : INTRO_LENGTH;
      const elapsed = (performance.now() - altIntro) / 1000;
      for (const media of [loadCue, impact, menu]) prepareAudio(media);
      if (duration - elapsed <= .25) return;

      resumingIntro = true;
      intro.currentTime = elapsed;
      intro.play().then(() => {
        if (bootActive) {
          introSample = intro.currentTime;
          introAdvancedAt = performance.now();
          altIntro = null;
        }
      }, () => {}).finally(() => { resumingIntro = false; });
    }

    function paintRain(seconds) {
      if (!rainContext || document.hidden) return;
      rainContext.clearRect(0, 0, rain.width, rain.height);
      for (const stream of streams) {
        const travelled = stream.start + seconds * stream.speed;
        const head = Math.floor(travelled % stream.span) - stream.gap;
        const cycle = Math.floor(travelled / stream.span);
        for (let i = 0; i < stream.length; i++) {
          const y = head - i * stream.spacing;
          if (y < -4 || y >= rain.height) continue;
          rainContext.globalAlpha = .78 * (1 - i / stream.length) ** 1.65;
          rainContext.fillStyle = i === 0 ? "#a3f597" : "#4db762";
          const glyph = rainDigits[(stream.code[i] + cycle) % rainDigits.length];
          for (let row = 0; row < glyph.length; row++) {
            for (let column = 0; column < 3; column++) {
              if (glyph[row] & (4 >> column)) rainContext.fillRect(stream.x + column, y + row, 1, 1);
            }
          }
        }
      }
      rainContext.globalAlpha = 1;
    }

    function enterMenu(withImpact = false) {
      cancelAnimationFrame(frame);
      bootActive = false;
      stop(intro);
      stop(loadCue);
      screen.style.setProperty("--menu-arrival", "1");
      start.disabled = false;
      opening.classList.toggle("menu-impact", withImpact);
      setPhase("menu");
      if (withImpact) play(impact).catch(() => {});
      playMenuMusic();
      paintRain(0);
      if (rainTimer === null && !reducedMotion.matches) {
        const startedAt = performance.now();
        rainTimer = setInterval(() => paintRain((performance.now() - startedAt) / 1000), 50);
      }
    }

    function boot() {
      if (!bootActive) return;
      const duration = Number.isFinite(intro.duration) ? intro.duration : INTRO_LENGTH;
      const now = performance.now();
      if (altIntro === null) {
        const sample = intro.currentTime;
        if (sample !== introSample || waitingForArt) {
          introSample = sample;
          introAdvancedAt = now;
        } else if (now - introAdvancedAt >= INTRO_STALL_MS) {
          altIntro = now - sample * 1000;
          intro.pause();
        }
      }
      let elapsed = altIntro === null ? introSample : (now - altIntro) / 1000;
      const fillDeadline = duration - SLIDE_LENGTH - FULL_ROW_HOLD;
      if (artProgress < 100 && elapsed >= fillDeadline) {
        if (altIntro === null && !intro.paused) {
          intro.pause();
          waitingForArt = true;
        } else if (altIntro !== null) {
          elapsed = fillDeadline;
          altIntro = now - fillDeadline * 1000;
        }
      }
      const show = loadingAt(elapsed, duration, artProgress);
      const slide = reducedMotion.matches ? Number(show.ready) : show.slide;
      if (show.filled > litCells) {
        for (let i = litCells; i < show.filled; i++) cells[i].classList.add("is-lit");
        litCells = show.filled;
        meter.setAttribute("aria-valuenow", Math.round(100 * litCells / LOADING_CELLS));
        cover.classList.add("load-pulse");
        if (altIntro === null) play(loadCue).catch(() => {});
      }
      screen.style.setProperty("--menu-arrival", slide);
      if (show.ready && (altIntro !== null || intro.ended)) enterMenu(true);
      else frame = requestAnimationFrame(boot);
    }

    function startBoot() {
      bootActive = true;
      introSample = 0;
      introAdvancedAt = performance.now();
      altIntro = intro.readyState === 0 ? introAdvancedAt : null;
      // A stalled media start can leave play() pending while the page is already visible.
      frame = requestAnimationFrame(boot);
      if (altIntro !== null) return;
      play(intro).catch(error => {
        if (!bootActive || altIntro !== null) return;
        autoplayBlocked = error.name === "NotAllowedError";
        altIntro = performance.now() - introSample * 1000;
      });
    }

    function setProgress(percent) {
      artProgress = percent;
      if (percent === 100 && waitingForArt) {
        waitingForArt = false;
        introAdvancedAt = performance.now();
        intro.play().catch(() => {
          altIntro = performance.now() - intro.currentTime * 1000;
        });
      }
    }


    function startTitle(level, heading, next, assets, onLoadFailure) {
      const levelName = "Уровень " + level;
      title.querySelector("p").textContent = levelName;
      title.querySelector("h2").textContent = heading;
      title.setAttribute("aria-label", levelName + ". " + heading);
      title.style.setProperty("--shade", "1");
      setPhase("level-title", level);
      const titleStart = performance.now();
      const fadeStart = 2.24;
      let readyAt = assets?.pending ? Infinity : titleStart;
      levelLoading.hidden = readyAt !== Infinity;
      const stopProgress = levelLoading.hidden ? undefined : root.GameLevelLoading.bind(levelLoading, assets);
      assets?.ready.then(() => {
        if (readyAt === Infinity) readyAt = performance.now();
        stopProgress?.();
        levelLoading.hidden = true;
      }, () => {
        cancelAnimationFrame(frame);
        stopProgress?.();
        onLoadFailure?.();
        enterMenu();
        const chapter = level === 1 ? "первого" : "второго";
        onError("Файлы " + chapter + " уровня не открылись. Повторите запуск.");
      });
      function tick(now) {
        const held = Math.min((now - titleStart) / 1000, fadeStart);
        const fadeTime = Math.max(0, now - Math.max(titleStart + fadeStart * 1000, readyAt)) / 1000;
        const time = held + fadeTime;
        const shade = Math.max(1 - clamp(time / .18), clamp((time - fadeStart) / .26));
        title.style.setProperty("--shade", shade);
        if (time < TITLE_END) frame = requestAnimationFrame(tick);
        else next();
      }
      frame = requestAnimationFrame(tick);
    }

    function paintVillain(time, sampleTime = -Infinity) {
      const pose = villainPoseAt(time, laughBlocked ? (time - LAUGH_AT) * LAUGH_RATE : sampleTime);
      if (villainFace.dataset.pose !== pose) villainFace.dataset.pose = pose;

      const [x, y] = reducedMotion.matches ? [0, 0] : laughShakeAt(sampleTime);
      cutsceneContent.style.translate = x || y ? x.toFixed(2) + "cqw " + y.toFixed(2) + "cqw" : "";
    }

    function fadeScene(time, tailStart) {
      const sampleTime = laughPlayed && !laugh.paused && !laugh.seeking ? laugh.currentTime : -Infinity;
      paintVillain(time, sampleTime);
      cutscene.style.setProperty("--shade", Math.max(1 - clamp(time / .25), clamp(tailStart)));
      setGain(scene, sceneMusicVolume(time, tailStart, sampleTime));
      setGain(talk, sceneFxVolume.talk * (1 - clamp(tailStart)));
      setGain(laugh, sceneFxVolume.laugh * (1 - clamp(tailStart)));
    }

    function skipScene() {
      if (screen.dataset.state !== "cutscene" || finishStarted) return;
      finishStarted = true;
      skip.disabled = true;
      if (playingInterlude) {
        interlude.skip();
        return;
      }
      cancelAnimationFrame(frame);
      const fadeAt = performance.now();
      const elapsed = (fadeAt - startTime) / 1000;
      const volume = gains.get(confirmCue);
      const skipTimeout = setTimeout(complete, 400);
      function complete() {
        clearTimeout(skipTimeout);
        cancelAnimationFrame(frame);
        finishScene();
      }
      function tick(now) {
        const fade = clamp((now - fadeAt) / 320);
        fadeScene(elapsed + (now - fadeAt) / 1000, Math.max(activeShot.beat(elapsed).fade, fade));
        setGain(confirmCue, volume * (1 - fade));
        if (fade < 1) frame = requestAnimationFrame(tick);
        else complete();
      }
      frame = requestAnimationFrame(tick);
    }


    function showShot(shot, now) {
      activeShot = shot;
      startTime = now;
      showDialogue(shot.speaker, shot.lines, shot.recipient);
      lastVoice = -1;
      laughPlayed = false;
      laughBlocked = false;
      paintVillain(0);
      cutscene.style.setProperty("--shade", "1");
    }

    function playScenes(shots, label, onComplete) {
      let index = 0;
      finishScene = () => {
        stop(scene);
        stop(laugh);
        stop(talk);
        stop(confirmCue);
        onComplete();
      };
      finishStarted = false;
      skip.disabled = false;
      setGain(scene, 0);
      setGain(confirmCue, sceneFxVolume.confirm);
      talk.playbackRate = 1.12;
      laugh.playbackRate = LAUGH_RATE;
      cutscene.setAttribute("aria-label", label);
      showShot(shots[0], performance.now());
      setPhase("cutscene");
      play(confirmCue).catch(() => {});
      play(scene).catch(() => {});

      function tick(now) {
        if (now - startTime >= activeShot.duration * 1000) {
          const nextShot = shots[++index];
          if (!nextShot) return finishScene();
          showShot(nextShot, now);
        }
        const time = (now - startTime) / 1000;
        const beat = activeShot.beat(time);
        setLetters(beat.typed);
        fadeScene(time, beat.fade);
        const voice = Math.floor(beat.typed / 3);
        if (voice > 0 && voice !== lastVoice && !beat.laugh && beat.typed < activeShot.voiceUntil) {
          lastVoice = voice;
          play(talk).catch(() => {});
        }
        if (beat.laugh && !laughPlayed) {
          laughPlayed = true;
          play(laugh).catch(() => { laughBlocked = true; });
        }
        frame = requestAnimationFrame(tick);
      }
      frame = requestAnimationFrame(tick);
    }

    async function startScene() {
      if (screen.dataset.state !== "menu" || start.disabled) return;
      start.disabled = true;
      sceneLoading.hidden = false;
      get("error").hidden = true;
      try {
        await prepareScene();
      } catch {
        start.disabled = false;
        onError("Вступительная сцена не загрузилась. Повторите запуск.");
        return;
      } finally {
        sceneLoading.hidden = true;
      }
      if (screen.dataset.state !== "menu") {
        start.disabled = false;
        return;
      }
      const assets = prepareLevel();
      clearInterval(rainTimer);
      rainTimer = null;
      opening.classList.remove("menu-impact");
      stop(impact);
      stop(menu);
      if (autoplayBlocked) {
        // Prepare the sounds that play after the New Game click has expired.
        for (const media of [laugh, get("song")]) prepareAudio(media);
      }
      start.disabled = true;
      playScenes([introShot], "Вступительная катсцена", () => startTitle(1, "Годы на бис", onRun, assets));
    }

    function startInterlude(onNextLevel, assets, onLoadFailure) {
      playingInterlude = true;
      finishStarted = false;
      skip.disabled = false;
      cutsceneContent.style.translate = "";
      cutscene.setAttribute("aria-label", "Звонки после первого уровня");
      openingPortrait.hidden = true;
      art.hidden = false;
      setPhase("cutscene");
      interlude.start(() => {
        playingInterlude = false;
        art.hidden = true;
        openingPortrait.hidden = false;
        startTitle(2, "Чума во время пира", onNextLevel, assets, onLoadFailure);
      });
    }

    cover.addEventListener("animationend", event => {
      if (event.animationName === "load-color") cover.classList.remove("load-pulse");
    });
    opening.addEventListener("click", resumeOpeningAudio);
    start.addEventListener("click", startScene);
    skip.addEventListener("click", skipScene);
    document.addEventListener("keydown", event => {
      if (screen.dataset.state === "cutscene" && (event.code === "Escape" || event.code === "Space")) {
        event.preventDefault();
        if (!event.repeat) skipScene();
      }
    });

    return {
      prepareBoot, prepareScene, startBoot, setProgress, enterMenu, startInterlude, prepareInterlude: interlude.prepare, setVolume,
      cancelBoot() {
        cancelAnimationFrame(frame);
        bootActive = false;
        stop(intro);
        stop(loadCue);
      },
    };
  }

  const exported = { create, loadingAt, dialogueAt, villainPoseAt, laughShakeAt, sceneMusicVolume, dialogue, LOADING_CELLS, SCENE_FADE, SCENE_END, TITLE_END };
  if (typeof module !== "undefined" && module.exports) module.exports = exported;
  else root.GameOpening = exported;
})(globalThis);
