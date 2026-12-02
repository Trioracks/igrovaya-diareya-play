(function () {
  "use strict";

  const stage = document.querySelector(".stage");
  const world = document.querySelector("#world");
  const overlay = document.querySelector("#overlay");
  const ctx = overlay.getContext("2d");
  const track = document.querySelector("#track");
  const launch = document.querySelector("#launch");
  const pauseButton = document.querySelector("#pause");
  const resumeButton = document.querySelector("#resume");
  const replay = document.querySelector("#replay");
  const tapHint = document.querySelector("#tap-hint");
  const launchPanel = document.querySelector("#launch-panel");
  const pausePanel = document.querySelector("#pause-panel");
  const resultPanel = document.querySelector("#result-panel");
  const error = document.querySelector("#error");
  const map = window.ChumaMap;
  const level = window.ChumaLevel;
  const clock = window.RunnerCore.createSongClock();
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const openingPreview = new URLSearchParams(location.search).has("opening");
  const { width, height } = overlay;
  let view, art, opening, run, animation, waiting = false, starting = false;

  function displayError(message) {
    error.textContent = message;
    error.hidden = false;
  }

  function setStatus(status) {
    stage.dataset.state = status;
    launchPanel.hidden = status !== "ready";
    pausePanel.hidden = status !== "paused";
    resultPanel.hidden = status !== "result";
    pauseButton.hidden = status !== "running";
    if (status !== "running") tapHint.hidden = true;
  }

  try {
    view = window.ChumaView.create(world, map);
    art = window.ChumaArt.create();
    opening = window.ChumaOpening.create(view, level);
    run = level.createRun();
  } catch (reason) {
    console.error(reason);
    launch.disabled = true;
    displayError("Не удалось открыть карту. Для этого уровня нужен WebGL.");
    return;
  }

  const doors = map.targets.flatMap((target, index) => target?.door ? [{ index, box: target.door }] : []);
  const trackCues = [
    { file: "hit.wav", gain: .23 },
    { file: "select.wav", gain: .19 },
    { file: "hurt.wav", gain: .26 },
    { file: "bridge-crack.wav", gain: .2 },
    { file: "rocket-fire.wav", gain: .25 },
    { file: "jungle-burst.wav", gain: .24 },
    { file: "foundry-pop.wav", gain: .19 },
    { file: "chuma-opening-shot.wav", gain: .35 },
    { file: "chuma-opening-reload.wav", gain: .33 },
    { file: "chuma-opening-taxi.wav", gain: .40 },
    { file: "chuma-opening-latch.wav", gain: .49 },
    { file: "chuma-opening-burst.wav", gain: .55 },
  ].map(cue => {
    const sound = new Audio("assets/" + cue.file);
    sound.preload = "auto";
    sound.volume = cue.gain;
    return sound;
  });
  const sounds = { kick: 0, pickup: 1, reload: 1, damage: 2, door: 3, rocket: 4, rotary: 5, shoot: 6,
    taxi: 9, "taxi-door": 10, burst: 11, intercom: 1 };
  const minX = Math.min(...map.regions.map(region => region.x));
  const minZ = Math.min(...map.regions.map(region => region.z));
  const maxX = Math.max(...map.regions.map(region => region.x + region.w));
  const maxZ = Math.max(...map.regions.map(region => region.z + region.d));
  const mapScale = Math.min(57 / (maxX - minX), 28 / (maxZ - minZ));
  const mapX = x => Math.round(40 - (maxX - minX) * mapScale / 2 + (x - minX) * mapScale);
  const mapZ = z => Math.round(24 - (maxZ - minZ) * mapScale / 2 + (maxZ - z) * mapScale);
  const clamp = value => Math.max(0, Math.min(1, value));
  const roofFlare = document.createElement("canvas");
  roofFlare.width = roofFlare.height = 26;
  const flare = roofFlare.getContext("2d");
  flare.fillStyle = "#ba6038";
  flare.fillRect(7, 0, 12, 26);
  flare.fillRect(2, 5, 23, 16);
  flare.fillRect(0, 10, 26, 8);
  flare.fillStyle = "#e7a24c";
  flare.fillRect(8, 3, 10, 20);
  flare.fillRect(4, 8, 18, 12);
  flare.fillStyle = "#ffca70";
  flare.fillRect(9, 6, 8, 15);
  flare.fillRect(6, 10, 14, 8);

  function soundEvents() {
    for (const event of run.takeEvents()) {
      const key = event.type === "shoot" && ["rocket", "rotary"].includes(event.weapon) ? event.weapon : event.type;
      const openingSound = event.time < level.openingDuration;
      const index = openingSound && key === "shoot" ? 7 : openingSound && key === "reload" ? 8 : sounds[key];
      const channel = trackCues[index];
      if (!channel || run.state.time - event.time > .20) continue;
      channel.currentTime = 0;
      channel.play().catch(() => {});
    }
  }

  function paintMap(camera) {
    ctx.fillStyle = "#292929";
    ctx.fillRect(7, 6, 67, 37);
    ctx.strokeStyle = "#a29e94";
    ctx.strokeRect(7.5, 6.5, 66, 36);
    for (const region of map.regions) {
      ctx.fillStyle = region.label === camera.zone ? "#8f8d84" : "#5c5b57";
      const left = mapX(region.x), top = mapZ(region.z + region.d);
      const wide = Math.max(1, mapX(region.x + region.w) - left);
      const tall = Math.max(1, mapZ(region.z) - top);
      ctx.fillRect(left, top, wide, tall);
      ctx.strokeStyle = "#c8c3b5";
      ctx.strokeRect(left + .5, top + .5, wide - 1, tall - 1);
    }
    const x = mapX(camera.x), y = mapZ(camera.z);
    ctx.fillStyle = "#da4138";
    ctx.fillRect(x - 2, y - 2, 4, 4);
  }

  function movingBoxes(time, intro) {
    const boxes = intro ? opening.entranceGeometry(intro, map) : [];
    for (const { index, box } of doors) {
      const opened = run.state.opened[index] ?? Infinity;
      const phase = clamp((time - opened) / .34);
      if (phase < 1) boxes.push({ ...box, y: box.y + box.h * phase });
    }
    if (map.projectionCover && time < run.timeline[33].start) boxes.push(map.projectionCover);
    return boxes;
  }

  function billboard(cue, target, time, camera, size = 1, shift = 0, sprite = cue.sprite) {
    const waypoint = map.waypoints[cue.kind === "boss" ? 35 : cue.index];
    const facing = target.facing ?? Math.atan2(waypoint.x - target.x, waypoint.z - target.z);
    const bearing = Math.atan2(camera.x - target.x, camera.z - target.z) - facing;
    const pose = art.actor(sprite === "bossActive" ? "boss" : sprite, Math.atan2(Math.sin(bearing), Math.cos(bearing)));
    const image = pose?.image ?? art.sprite(sprite);
    if (!image) return null;
    const prop = ["door", "heal", "pickup", "bonus"].includes(cue.kind) || ["can", "plate", "bottle", "beetle"].includes(cue.sprite);
    const tall = target.height ?? (cue.kind === "boss" ? 4.1 : prop ? .45 : 1.65);
    const aspect = pose?.aspect ?? 1;
    const wide = target.width ?? tall * image.width / image.height / aspect;
    const bounce = prop && cue.kind !== "door" && !reducedMotion.matches ? Math.sin(time * 6 + cue.index) * .028 : 0;
    const shade = pose ? target.shade ?? (cue.index === 32 ? .89 : .96) : 1;
    return {
      image, x: target.x + shift, z: target.z, y: target.y + bounce,
      width: wide * size * aspect, height: tall * size,
      flip: pose?.flip, shade,
    };
  }

  // Objects from the next beat are already in the space when the camera turns towards them.
  function beatSubjects(state, target, camera, outcome) {
    const { cue, time } = state;
    const extra = [];
    const waypoint = map.waypoints[cue.index];
    const dx = target.x - waypoint.x, dz = target.z - waypoint.z;
    const distance = Math.max(.1, Math.hypot(dx, dz));
    const fx = dx / distance, fz = dz / distance;
    const add = (sprite, side, toward, lift, tall, facing) => {
      const point = {
        x: target.x + fz * side + fx * toward,
        z: target.z - fx * side + fz * toward,
        y: target.y + lift, height: tall, facing,
      };
      const object = billboard({ ...cue, sprite, kind: "attack" }, point, time, camera);
      if (object) extra.push(object);
    };
    if (target.companion) {
      const companion = billboard({ ...cue, sprite: "koba", kind: "reaction" }, target.companion, time, camera);
      if (companion) extra.push(companion);
    }
    if (cue.index === 12) add("plague", -1.20, .48, 0, 1.60);
    if (cue.index === 14) add("plague", -.46, .18, -1.18, 1.6);
    if (cue.index === 32) {
      add("audience", -1.02, .76, 0, 1.60, 2.98);
      add("audience", 1.01, .82, 0, 1.62, -3.09);
    }
    if (cue.index === 22) {
      const age = Math.max(0, time - cue.start);
      const size = 2.55 + .26 * Math.sin(age * 5);
      extra.push({ image: roofFlare, x: 10.1, y: 15.92, z: 36.3, width: size, height: size });
      extra.push({ image: roofFlare, x: -3.5, y: 12.18, z: 38.1, width: size * .74, height: size * .74 });
    }

    const projectile = cue.index === 6 || cue.index === 21 ? "brick"
      : cue.index === 36 ? "orb" : cue.index === 37 ? "plate" : null;
    if (!projectile || outcome?.hit) return extra;
    const elapsed = clamp((time - cue.start - .14) / Math.max(.55, (cue.close ?? cue.end) - cue.start));
    if (elapsed < 1) {
      const travel = -elapsed * Math.min(distance - .4, 3.2);
      const lift = (cue.kind === "boss" ? 1.52 : .87) + .38 * Math.sin(elapsed * Math.PI);
      add(projectile, cue.index === 37 ? -.46 : .50, travel, lift, .40);
      if (cue.index === 21 || cue.index === 37) {
        add(projectile, -.78, travel * .82, lift * .86, .34);
        if (cue.index === 37) add(projectile, .78, travel * .67, lift * 1.05, .34);
      }
    }
    return extra;
  }

  function visibleSubjects(state, camera) {
    const { cue, time } = state;
    if (state.intro) return opening.entranceSubjects(state, map, art, reducedMotion.matches);
    const subjects = [];
    const target = map.targets[cue.index];
    if (target) {
      const outcome = run.state.outcomes[cue.index];
      const shrunk = (cue.kind === "attack" && outcome?.hit && outcome.weapon === "shrinker") || state.stomp;
      const retiring = cue.kind === "attack" && outcome && !shrunk;
      const propTaken = outcome?.hit && ["pickup", "heal", "bonus"].includes(cue.kind);
      const fade = retiring ? clamp((time - cue.close) / .64) : 0;
      if (!propTaken && fade < 1) {
        const size = shrunk ? .23 : cue.kind === "boss" && run.state.bossHp === 0 ? .79 : 1 - fade * .28;
        const sprite = cue.kind === "door" && Object.hasOwn(run.state.opened, cue.index) ? "doorSwitchActive"
          : cue.kind === "boss" && run.state.bossHp === 0 ? "bossFallen"
          : cue.kind === "boss" && cue.index > 35 ? "bossActive" : cue.sprite;
        const subject = billboard(cue, target, time, camera, size, fade * .63, sprite);
        if (subject) subjects.push({ ...subject, primary: true });
      }
      subjects.push(...beatSubjects(state, target, camera, outcome));
    }
    const next = run.timeline[cue.index + 1], ahead = map.targets[cue.index + 1];
    if (ahead && next && next.sprite !== cue.sprite && next.kind !== "boss" && time > cue.end - .58) {
      const subject = billboard(next, ahead, time, camera);
      if (subject) subjects.push(subject);
    }
    return subjects;
  }

  function paintTarget(subject, state, camera) {
    if (!subject || !state.active) return;
    const { x, y, z, height: tall, width: wide } = subject;
    const center = view.project(x, y + tall * .53, z, camera);
    const top = view.project(x, y + tall, z, camera);
    if (!center || !top || center.x < 22 || center.x > width - 22 || center.y < 21 || center.y > height - 19) return;
    const breathing = Math.round(2 * Math.sin(Math.PI * (state.time - state.cue.open) / (state.cue.close - state.cue.open)));
    const largePickup = state.cue.kind === "pickup";
    const halfY = (largePickup ? Math.round(Math.min(19, Math.max(8, center.y - top.y))) : 10) + breathing;
    const halfX = (largePickup ? Math.round(Math.min(40, Math.max(11, halfY * wide / tall))) : 12) + breathing;
    const px = Math.round(center.x), py = Math.round(center.y);
    ctx.fillStyle = "#f4d257";
    for (const signX of [-1, 1]) for (const signY of [-1, 1]) {
      const a = px + signX * halfX, b = py + signY * halfY;
      ctx.fillRect(a + (signX > 0 ? -4 : 0), b, 5, 2);
      ctx.fillRect(a, b + (signY > 0 ? -4 : 0), 2, 5);
    }
  }

  function paintProjectile(state, aim, bore) {
    if (state.action !== "shoot" || !aim || !bore || state.progress > .66 || !["rocket", "shrinker"].includes(state.weapon)) return;
    const flight = clamp(state.progress * 1.55);
    const x = Math.round(bore.x + (aim.x - bore.x) * flight);
    const y = Math.round(bore.y + (aim.y - bore.y) * flight);
    const size = Math.ceil(5 - flight * 3);
    ctx.save();
    ctx.globalCompositeOperation = "destination-over";
    ctx.fillStyle = state.weapon === "rocket" ? "#d19e59" : "#86bc49";
    ctx.fillRect(x - size, y - size, size * 2, size * 2);
    ctx.fillStyle = state.weapon === "rocket" ? "#ffe1a0" : "#d4ed80";
    ctx.fillRect(x - 2, y - 2, 4, 4);
    ctx.restore();
  }

  function paint() {
    const state = run.snapshot();
    const openingVisible = state.time < level.openingDuration || openingPreview && state.time === level.openingDuration;
    if (openingVisible !== (stage.dataset.opening === "true")) stage.dataset.opening = String(openingVisible);
    const camera = level.cameraAt(map, run.timeline, state.time, reducedMotion.matches, run.state.opened);
    if (state.intro && state.damage > 0 && !reducedMotion.matches) {
      camera.pitch -= state.damage * .095;
      camera.yaw += state.damage * .085;
    }
    const subjects = visibleSubjects(state, camera);
    view.draw(camera, subjects, movingBoxes(state.time, state.intro), openingVisible);
    ctx.clearRect(0, 0, width, height);
    const target = subjects.find(subject => subject.primary);
    const focus = target ?? (state.intro ? null : map.targets[state.cue.index]);
    const aim = focus ? view.project(focus.x, focus.y + focus.height * .53, focus.z, camera) : null;
    const hintAge = (state.intro?.time ?? 0) - level.prologue.tapOpen;
    const showHint = stage.dataset.state === "running" && state.cue.kind === "entrance" && state.active && aim
      && (reducedMotion.matches || hintAge % .625 < .33);
    const hideHint = !showHint;
    if (tapHint.hidden !== hideHint) tapHint.hidden = hideHint;
    if (showHint) {
      tapHint.style.left = `${Math.round(1000 * clamp(aim.x / width)) / 10}%`;
      tapHint.style.top = `${Math.round(1000 * clamp((aim.y - 20) / height)) / 10}%`;
    }
    if (openingVisible) {
      opening.drawWeapon(ctx, state, aim, camera.motion, reducedMotion.matches);
      opening.drawHud(ctx, state, aim, art.portrait(state.hero));
      return;
    }
    const weaponShade = camera.zone === "Кинотеатр" ? .88 : camera.zone === "Вентиляция" ? .94 : 1;
    const bore = art.paintHands(ctx, { ...state, motion: camera.motion, weaponShade, aim });
    paintProjectile(state, aim, bore);
    paintTarget(target, state, camera);
    art.paintHud(ctx, state);
    if (state.cue.index === 12) {
      const hit = run.state.outcomes[12]?.hit;
      ctx.fillStyle = "#242124";
      ctx.fillRect(128, 16, 128, 15);
      ctx.strokeStyle = "#747273";
      ctx.strokeRect(128.5, 16.5, 127, 14);
      ctx.fillStyle = "#d43126";
      for (let i = 0; i < (hit ? 1 : 7); i++) ctx.fillRect(132 + i * 17, 20, 15, 8);
    }
    paintMap(camera);
  }

  function songTime() {
    const sample = track.currentTime;
    const interpolated = clock.read(sample, performance.now() / 1000, track.playbackRate, !track.paused && !track.seeking && !waiting);
    const sampleCue = level.cueAt(run.timeline, sample);
    const predictedCue = level.cueAt(run.timeline, interpolated);
    if (sampleCue !== predictedCue) return sample;
    const boundary = sampleCue.close;
    if (boundary !== null && (sample < boundary) !== (interpolated < boundary)) return sample;
    return interpolated < run.timeline.at(-1).end ? interpolated : sample;
  }

  function finish() {
    cancelAnimationFrame(animation);
    if (openingPreview) track.pause();
    run.advance(openingPreview ? level.openingDuration : run.timeline.at(-1).end);
    soundEvents();
    paint();
    document.querySelector("#result").textContent = openingPreview ? "Первые 20 секунд"
      : run.state.result === "victory" ? "Пир окончен" : "Герои отступили";
    document.querySelector("#score").textContent = "Очки: " + run.state.score;
    setStatus("result");
    replay.focus({ preventScroll: true });
  }

  function tick() {
    const time = songTime();
    if (openingPreview && time >= level.openingDuration) {
      finish();
      return;
    }
    run.advance(time);
    soundEvents();
    paint();
    if (!track.ended && stage.dataset.state === "running") animation = requestAnimationFrame(tick);
  }

  async function begin() {
    if (starting) return;
    starting = true;
    const restart = stage.dataset.state !== "paused";
    try {
      error.hidden = true;
      if (restart) track.currentTime = 0;
      const playing = track.play();
      if (restart) document.documentElement.requestFullscreen?.().catch(() => {});
      await playing;
      if (restart) run = level.createRun(Number.isFinite(track.duration) ? track.duration : level.duration);
      clock.reset(track.currentTime, performance.now() / 1000);
      setStatus("running");
      animation = requestAnimationFrame(tick);
    } catch (reason) {
      console.error(reason);
      setStatus("ready");
      displayError("Не удалось запустить трек. Попробуй нажать «Запустить» ещё раз.");
    } finally {
      starting = false;
    }
  }

  function pause() {
    if (stage.dataset.state !== "running") return;
    cancelAnimationFrame(animation);
    track.pause();
    for (const channel of trackCues) channel.pause();
    setStatus("paused");
    resumeButton.focus({ preventScroll: true });
  }

  function act() {
    if (stage.dataset.state !== "running") return;
    run.tap(songTime());
    soundEvents();
  }

  paint();
  launch.addEventListener("click", begin);
  pauseButton.addEventListener("click", pause);
  resumeButton.addEventListener("click", begin);
  replay.addEventListener("click", begin);
  overlay.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0) return;
    if (stage.dataset.state === "running") event.preventDefault();
    act();
  });
  document.addEventListener("keydown", event => {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.code === "Escape" && stage.dataset.state === "running") {
      event.preventDefault();
      pause();
    } else if (event.code === "Space" && stage.dataset.state === "running" && !event.target.closest("button, a")) {
      event.preventDefault();
      act();
    } else if (event.code === "KeyR" && stage.dataset.state === "running") {
      event.preventDefault();
      if (run.reload(songTime())) soundEvents();
    }
  });
  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
  track.addEventListener("waiting", () => { waiting = true; });
  track.addEventListener("playing", () => { waiting = false; });
  track.addEventListener("ended", finish);
  Promise.all([art.ready, opening.ready]).then(() => {
    paint();
    launch.disabled = false;
  }).catch(reason => {
    console.error(reason);
    displayError("Не удалось загрузить графику вступления. Обнови страницу.");
  });
})();
