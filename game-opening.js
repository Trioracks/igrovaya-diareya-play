(function (root) {
  "use strict";

  const INTRO_LENGTH = 5.568;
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
    const villainFace = cutscene.querySelector(".villain-face");
    const skip = get("skip-scene");
    const title = get("level-title");
    const levelLoading = get("level-loading");
    const sceneLoading = get("scene-loading");
    const { audio: makeAudio, loadAudio, loadAll } = root.GameAssets;

    function audio(file, volume, loop = false) {
      const media = makeAudio("assets/" + file);
      media.volume = volume;
      media.loop = loop;
      return media;
    }

    const intro = audio("opening-intro.mp3", .84);
    const menu = audio("opening-menu.mp3", .72, true);
    const scene = audio("opening-scene.mp3", SCENE_MUSIC_VOLUME);
    const loadCue = audio("opening-load.wav", .32);
    const impact = audio("crash.wav", .51);
    impact.playbackRate = 2.2;
    impact.preservesPitch = false;
    const confirmCue = audio("opening-select.wav", sceneFxVolume.confirm);
    const talk = audio("opening-talk.wav", sceneFxVolume.talk);
    const laugh = audio("opening-laugh.wav", sceneFxVolume.laugh);
    const text = dialogue.map(line => {
      const row = document.createElement("p");
      const written = document.createTextNode("");
      const pending = document.createElement("span");
      pending.textContent = line;
      row.append(written, pending);
      get("villain-text").append(row);
      return { line, written, pending };
    });
    get("villain-speech").setAttribute("aria-label", dialogue.join(" "));

    let frame = 0;
    let rainTimer = null;
    let autoplayBlocked = false;
    let resumingIntro = false;
    const preparingAudio = new Map();
    let altIntro = null;
    let litCells = 0;
    let bootActive = false;
    let preparingScene = false;
    let sceneReady = false;
    let sceneLoad;
    let shownLetters = -1;
    let lastVoice = -1;
    let laughPlayed = false;
    let laughBlocked = false;
    let finishStarted = false;
    let startTime = 0;

    function restoreAudio(media) {
      if (!preparingAudio.has(media)) return;
      media.muted = preparingAudio.get(media);
      preparingAudio.delete(media);
    }

    function stop(media) {
      media.pause();
      media.currentTime = 0;
      restoreAudio(media);
    }

    function play(media) {
      restoreAudio(media);
      media.currentTime = 0;
      return media.play();
    }

    function prepareAudio(media) {
      if (!media.paused || preparingAudio.has(media)) return;
      preparingAudio.set(media, media.muted);
      media.muted = true;
      media.play().then(() => {
        if (preparingAudio.has(media)) stop(media);
      }, () => restoreAudio(media));
    }

    function playMenuMusic() {
      play(menu).catch(error => {
        if (error.name === "NotAllowedError") autoplayBlocked = true;
      });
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
        if (bootActive) altIntro = null;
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
      const elapsed = altIntro === null ? intro.currentTime : (performance.now() - altIntro) / 1000;
      const show = loadingAt(elapsed, duration, 100);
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
      for (const media of [loadCue, impact, menu]) prepareAudio(media);
      play(intro).catch(error => {
        autoplayBlocked = error.name === "NotAllowedError";
        altIntro = performance.now();
      }).then(() => {
        if (bootActive) frame = requestAnimationFrame(boot);
      });
    }

    function prepareBoot(onProgress) {
      const coverImage = new Image();
      coverImage.src = "assets/cover.png";
      const cast = opening.querySelector(".opening-cast");
      if (cast.complete && !cast.naturalWidth) cast.src = cast.getAttribute("src");
      return loadAll([
        ...[intro, menu, loadCue, impact].map(media => () => loadAudio(media)),
        () => coverImage.decode(),
        () => cast.decode(),
        () => document.fonts.load('14px "Press Start 2P"', "Запустить").catch(() => []),
      ], onProgress);
    }

    function setLetters(count) {
      if (shownLetters === count) return;
      shownLetters = count;
      for (const { line, written, pending } of text) {
        const visible = Math.max(0, count);
        written.data = line.slice(0, visible);
        pending.textContent = line.slice(visible);
        count -= line.length;
      }
    }

    function startTitle() {
      stop(scene);
      stop(laugh);
      stop(talk);
      stop(confirmCue);
      title.style.setProperty("--shade", "1");
      levelLoading.hidden = false;
      setPhase("level-title");
      startTime = performance.now();
      let readyAt = Infinity;
      prepareLevel().then(() => {
        readyAt = Math.max(startTime + (TITLE_END - .26) * 1000, performance.now());
        levelLoading.hidden = true;
      }, () => {
        enterMenu();
        onError("Не удалось загрузить уровень. Нажмите «Новая игра» ещё раз.");
      });
      function tick(now) {
        const time = (now - startTime) / 1000;
        const fade = clamp((now - readyAt) / 260);
        title.style.setProperty("--shade", Math.max(1 - clamp(time / .18), fade));
        if (fade < 1) frame = requestAnimationFrame(tick);
        else onRun();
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
      scene.volume = sceneMusicVolume(time, tailStart, sampleTime);
      talk.volume = sceneFxVolume.talk * (1 - clamp(tailStart));
      laugh.volume = sceneFxVolume.laugh * (1 - clamp(tailStart));
    }

    function skipScene() {
      if (screen.dataset.state !== "cutscene" || finishStarted) return;
      finishStarted = true;
      skip.disabled = true;
      cancelAnimationFrame(frame);
      const fadeAt = performance.now();
      const elapsed = (fadeAt - startTime) / 1000;
      const volume = confirmCue.volume;
      function tick(now) {
        const fade = clamp((now - fadeAt) / 320);
        fadeScene(elapsed + (now - fadeAt) / 1000, Math.max(dialogueAt(elapsed).fade, fade));
        confirmCue.volume = volume * (1 - fade);
        if (fade < 1) frame = requestAnimationFrame(tick);
        else startTitle();
      }
      frame = requestAnimationFrame(tick);
    }

    function prepareScene() {
      sceneLoad ??= loadAll([
        ...[scene, confirmCue, talk, laugh].map(media => () => loadAudio(media)),
        ...Array.from(villainFace.querySelectorAll("img"), image => () => {
          image.src = image.dataset.src;
          return image.decode();
        }),
      ]).then(() => { sceneReady = true; }).catch(error => {
        sceneLoad = null;
        throw error;
      });
      return sceneLoad;
    }

    async function startScene() {
      if (screen.dataset.state !== "menu" || preparingScene) return;
      preparingScene = true;
      start.disabled = true;
      sceneLoading.hidden = false;
      get("error").hidden = true;
      try {
        if (!sceneReady) await prepareScene();
        scene.volume = 0;
        confirmCue.volume = sceneFxVolume.confirm;
        const playing = play(scene);
        for (const media of [talk, laugh]) prepareAudio(media);
        play(confirmCue).catch(() => {});
        await playing;
      } catch (error) {
        stop(confirmCue);
        start.disabled = false;
        onError(error.name === "NotAllowedError" ? "Нажмите «Новая игра» ещё раз, чтобы включить звук."
          : "Не удалось загрузить вступление. Нажмите «Новая игра» ещё раз.");
        return;
      } finally {
        preparingScene = false;
        sceneLoading.hidden = true;
      }
      clearInterval(rainTimer);
      rainTimer = null;
      opening.classList.remove("menu-impact");
      stop(impact);
      stop(menu);
      lastVoice = -1;
      laughPlayed = false;
      laughBlocked = false;
      paintVillain(0);
      finishStarted = false;
      skip.disabled = false;
      cutscene.style.setProperty("--shade", "1");
      talk.playbackRate = 1.12;
      laugh.playbackRate = LAUGH_RATE;
      setLetters(0);
      setPhase("cutscene");
      startTime = performance.now();

      function tick(now) {
        const time = (now - startTime) / 1000;
        const beat = dialogueAt(time);
        setLetters(beat.typed);
        fadeScene(time, beat.fade);
        const voice = Math.floor(beat.typed / 3);
        if (voice > 0 && voice !== lastVoice && !beat.laugh && beat.typed < spoken) {
          lastVoice = voice;
          play(talk).catch(() => {});
        }
        if (beat.laugh && !laughPlayed) {
          laughPlayed = true;
          play(laugh).catch(() => { laughBlocked = true; });
        }
        if (time < SCENE_END) frame = requestAnimationFrame(tick);
        else startTitle();
      }
      frame = requestAnimationFrame(tick);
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
      startBoot, prepareBoot, prepareScene, enterMenu,
    };
  }

  const exported = { create, loadingAt, dialogueAt, villainPoseAt, laughShakeAt, sceneMusicVolume, dialogue, LOADING_CELLS, SCENE_FADE, SCENE_END, TITLE_END };
  if (typeof module !== "undefined" && module.exports) module.exports = exported;
  else root.GameOpening = exported;
})(globalThis);
