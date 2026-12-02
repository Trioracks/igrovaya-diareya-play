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
  const tapLabel = document.querySelector("#tap-label");
  const coarsePointer = matchMedia("(pointer: coarse)");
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
  let view, art, opening, street, streetAudio, shotEffects, run, perfect, animation, trigger;
  let reloadFrame = null;
  const pendingShots = [];
  const repeatShotInterval = 145;
  let lastShotFrame = -Infinity, lastFreeShot = 0;
  let waiting = false, starting = false, inputHold = false, windowShattered = false;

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
    street = window.ChumaStreet.create(level);
    streetAudio = window.ChumaStreetAudio.create();
    shotEffects = window.ChumaShotEffects.create(map,view);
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
    { file: "chuma-pistol-retro.wav", gain: .63 },
    { file: "chuma-pistol-reload-retro.wav", gain: .62 },
    { file: "chuma-opening-taxi.wav", gain: .40 },
    { file: "chuma-opening-latch.wav", gain: .49 },
    { file: "chuma-opening-burst.wav", gain: .55 },
    { file: "road-break.wav", gain: .49 },
    { file: "police-blast.wav", gain: .63 },
    { file: "life-lost.wav", gain: .52 },
    { file: "chuma-lift-locked.wav", gain: .79 },
    { file: "opening-select.wav", gain: .59 },
    { file: "chuma-demon-death.wav", gain: .72 },
    { file: "chuma-pistol-empty.wav", gain: .62 },
  ].map(cue => {
    const sound = new Audio("assets/" + cue.file);
    sound.preload = "auto";
    sound.volume = cue.gain;
    return sound;
  });
  const sounds = { kick: 0, pickup: 1, reload: 1, damage: 2, door: 3, rocket: 4, rotary: 5, shoot: 6,
    taxi: 9, "taxi-door": 10, burst: 11, "billboard-impact": 12, "taxi-blast": 13, intercom: 1,
    "entrance-break": 3, "entrance-lift": 10, "granny-wall": 11, punch: 0, "foyer-hurt": 14,
    "elevator-pull": 10, "elevator-locked": 15, "elevator-unlock": 10,
    "lift-check":15, pistol:16, "card-pickup":1, "card-use":1, panel:1, pry:3,
    "demon-death":17, "dry-fire":18 };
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
    const source = perfect ?? run;
    const time = perfect?.snapshot().time ?? run.state.time;
    for (const event of source.takeEvents()) {
      if (perfect && event.type === "shoot") {
        pendingShots.push(event);
        lastShotFrame = performance.now();
        lastFreeShot = event.hit ? 0 : event.serial;
      }
      const key = event.type === "shoot" && ["rocket", "rotary"].includes(event.weapon) ? event.weapon : event.type;
      const openingSound = perfect || event.time < level.openingDuration;
      const index = openingSound && key === "shoot" ? 7 : openingSound && key === "reload" ? 8 : sounds[key];
      const channel = trackCues[index];
      if (!channel || time - event.time > .20) continue;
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

  const liftPhases = new Set(["cardReader","enterLift","selectEight","ride","roofFight","crash","pry","exitLift"]);
  const foyerPhases = new Set(["foyerKick","redLift","pistol","reform","demonFight","cardPickup"]);

  function streetLayer(time,kickAge,camera,subjects) {
    const scenery = street.layout(time,kickAge);
    street.subjects(scenery,subjects,reducedMotion.matches);
    const broken = kickAge >= window.ChumaStreet.windowBreakAge;
    const atWindow = broken && camera.x > 1.55 && camera.x < 5.20 && camera.z < 2.95;
    const indoors = clamp((camera.z+1.50)/.78) * (atWindow ? .36 : .94);
    streetAudio.update(camera,{ ...scenery, drone:level.droneFlight(time,map.billboard) },indoors);
    if (broken && !windowShattered) {
      windowShattered = true;
      const [[left,bottom,z],[right],[,top]] = map.foyer.window;
      streetAudio.shatter(camera,{x:left+(right-left)*.79,y:bottom+(top-bottom)*.53,z});
    }
  }

  function paintPerfect() {
    const s = perfect.snapshot();
    if (inputHold) s.shotAge = Math.max(s.shotAge, (performance.now()-lastShotFrame)/1000);
    const scene = foyerPhases.has(s.id) ? opening.perfectFoyer(s, map)
      : liftPhases.has(s.id) ? window.ChumaPerfectLift.scene(s, map, art)
      : window.ChumaPerfectUpper.scene(s, map, art);
    const { camera, boxes, subjects } = scene;
    if (reducedMotion.matches) camera.roll = 0;
    else if (s.demonAttackAge < .48) {
      const flinch = (1 - s.demonAttackAge / .48) ** 2;
      camera.yaw += .13 * flinch;
      camera.pitch -= .095 * flinch;
      camera.roll = (camera.roll ?? 0) + .047 * flinch;
    }
    const filter = s.damageAge < .78 ? "grayscale(" + (1-clamp(s.damageAge/.78)) + ")" : "";
    for (const canvas of [world,overlay]) if (canvas.style.filter !== filter) canvas.style.filter = filter;
    if (foyerPhases.has(s.id) || s.id === "cardReader") {
      const songScale = run.timeline[4].start / level.prologue.landAt;
      streetLayer(s.time/songScale,s.foyerKickAge,camera,subjects);
      boxes.push(...opening.persistentWreck(map));
    } else {
      streetAudio.update(camera,null);
    }
    const marker = scene.aim;
    const aim = marker ? view.project(marker.x, marker.y + (marker.height ?? 0)*.58, marker.z, camera) : null;
    const kick = !aim && lastFreeShot ? clamp(1 - s.shotAge / .13) : 0;
    const crosshair = aim || s.armed ? {
      x:Math.round(Math.max(19,Math.min(width-20,aim?.x ?? width/2 + kick * ((lastFreeShot*11)%13 - 6)))),
      y:Math.round(Math.max(17,Math.min(154,aim?.y ?? 94 - kick * (3+lastFreeShot%5)))),
    } : null;
    for (const shot of pendingShots) shotEffects.shot(camera,crosshair,boxes,shot);
    pendingShots.length = 0;
    shotEffects.subjects(camera,s.time,subjects);
    view.draw(camera,subjects,boxes,true);
    ctx.clearRect(0,0,width,height);
    const showing = stage.dataset.state === "running" && s.pending;
    tapHint.hidden = !showing;
    if (showing) {
      const control = s.action === "shoot" ? "TAP" : coarsePointer.matches ? "Тап" : "Tab";
      const holdHint = s.id === "demonFight";
      const reloadHint = s.action === "shoot" && s.reloadReady;
      const label = reloadHint ? "Перезарядить · " + (coarsePointer.matches ? "Тап" : "Tab")
        : holdHint ? "TAP · можно удерживать"
        : s.label ? s.label + " · " + control : s.required > 1 ? control + " " + s.hits + "/" + s.required : control;
      if (tapLabel.textContent !== label) tapLabel.textContent = label;
      const longHint = s.label || holdHint || reloadHint;
      tapHint.dataset.action = longHint ? s.id : "";
      tapHint.dataset.status = "";
      const middle = longHint ? .34 : .18;
      const x = Math.max(middle, Math.min(1-middle,(aim?.x ?? width/2)/width));
      const y = Math.max(.18,Math.min(.70,((aim?.y ?? height*.53)-25)/height));
      tapHint.style.left = Math.round(x*1000)/10 + "%";
      tapHint.style.top = Math.round(y*1000)/10 + "%";
    }
    opening.drawPerfectWeapon(ctx,s,s.shotAge < .34 ? crosshair : aim,camera,reducedMotion.matches,map,scene.screenBlood ?? 0);
    shotEffects.drawShells(ctx,s.time);
    opening.drawPerfectHud(ctx,s,crosshair,art.portrait("goblin"));
    if (scene.label) {
      ctx.font = "bold 9px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      const span = ctx.measureText(scene.label).width + 16;
      ctx.fillStyle = "#191817";
      ctx.fillRect((width-span)/2,7,span,16);
      ctx.fillStyle = "#f3ca87";
      ctx.fillText(scene.label,width/2,11);
      ctx.textAlign = "start";
    }
  }

  function paint() {
    if (perfect) {
      stage.dataset.opening = "true";
      paintPerfect();
      return;
    }
    const state = run.snapshot();
    const openingVisible = state.time < level.openingDuration || openingPreview && state.time === level.openingDuration;
    if (openingVisible !== (stage.dataset.opening === "true")) stage.dataset.opening = String(openingVisible);
    const camera = level.cameraAt(map, run.timeline, state.time, reducedMotion.matches, run.state.opened, state.intro?.pressed);
    const injuryAge = state.intro?.injuryAge ?? Infinity;
    if (!reducedMotion.matches && injuryAge < .51) {
      const turn = clamp(injuryAge / .05) * (1 - clamp((injuryAge - .05) / .46));
      camera.yaw += .265 * turn;
      camera.pitch -= .085 * turn;
    }
    const filter = state.grayscale > 0 ? "grayscale(" + Math.round(state.grayscale * 32) / 32 + ")" : "";
    for (const canvas of [world, overlay]) if (canvas.style.filter !== filter) canvas.style.filter = filter;
    const introTime = state.intro?.time ?? -Infinity;
    const timer = level.prologue;
    const taxiBlast = introTime >= timer.taxiCrashAt;
    const crashAge = introTime - (taxiBlast ? timer.taxiCrashAt : timer.billboardHitAt);
    if (!reducedMotion.matches && crashAge >= 0 && crashAge < .30) {
      const strength = (1-crashAge/.30)**1.62 * (taxiBlast ? 1 : .79);
      camera.yaw += Math.sin(.56+crashAge*62) * .071 * strength;
      camera.pitch += Math.cos(crashAge*74) * .044 * strength;
      camera.roll = (camera.roll ?? 0) + Math.sin(.43+crashAge*54) * .051 * strength;
    }
    const subjects = visibleSubjects(state, camera);
    streetLayer(introTime,-Infinity,camera,subjects);
    view.draw(camera, subjects, movingBoxes(state.time, state.intro), openingVisible);
    ctx.clearRect(0, 0, width, height);
    const target = subjects.find(subject => subject.primary);
    const focus = target ?? (state.intro ? null : map.targets[state.cue.index]);
    const aim = focus ? view.project(focus.x, focus.y + focus.height * .53, focus.z, camera) : null;
    const prompt = state.intro?.prompt;
    const liftStatus = state.intro?.liftStatus;
    const hintAction = { lift: "Открыть лифт", key: "Взять ключ", pistol: "Взять пистолет" }[prompt];
    const seam = map.foyer.liftSeam;
    const hintAnchor = prompt === "neighbor" && target
      ? view.project(target.x, target.y + target.height * .92, target.z, camera)
      : prompt === "lift" || liftStatus ? view.project(seam.x, seam.y + .28, seam.z, camera) : aim;
    const showHint = stage.dataset.state === "running" && ((prompt && hintAnchor) || liftStatus);
    if (tapHint.hidden !== !showHint) tapHint.hidden = !showHint;
    if (showHint) {
      const control = coarsePointer.matches ? "Тап" : "Tab";
      const label = liftStatus === "closed" ? "Закрыто" : liftStatus === "open" ? "Открыто"
        : liftStatus === "trying" ? "Тянем…" : hintAction ? hintAction + " · " + control : control;
      if (tapLabel.textContent !== label) tapLabel.textContent = label;
      tapHint.dataset.status = liftStatus ?? "";
      tapHint.dataset.action = hintAction ? prompt : "";
      if (hintAnchor) {
        const margin = hintAction ? .32 : .18;
        const x = Math.max(margin, Math.min(1 - margin, hintAnchor.x / width));
        const y = Math.max(.13, Math.min(.75, (hintAnchor.y - (hintAction ? 28 : 20)) / height));
        tapHint.style.left = Math.round(1000 * x) / 10 + "%";
        tapHint.style.top = Math.round(1000 * y) / 10 + "%";
      }
    }
    if (openingVisible) {
      const apartmentAge = state.time - run.timeline[4].start;
      const liftFade = state.intro ? clamp(1 - (timer.landAt - introTime) / .12) : clamp(1 - apartmentAge / .08);
      if (liftFade > 0) {
        ctx.fillStyle = "rgba(8,9,10," + liftFade + ")";
        ctx.fillRect(0, 0, width, height);
      }
      opening.drawWeapon(ctx, state, aim, camera, reducedMotion.matches, map);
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
    if (perfect) return interpolated;
    const sampleCue = level.cueAt(run.timeline, sample);
    const predictedCue = level.cueAt(run.timeline, interpolated);
    if (sampleCue !== predictedCue || run.promptAt(sample) !== run.promptAt(interpolated)) return sample;
    const boundary = sampleCue.close;
    if (boundary !== null && (sample < boundary) !== (interpolated < boundary)) return sample;
    return interpolated < run.timeline.at(-1).end ? interpolated : sample;
  }

  function routeTime() {
    return perfect?.snapshot().time ?? run.state.time;
  }

  function waitingForAction() {
    return perfect ? perfect.snapshot().held : run.waitingForKey();
  }

  function finish() {
    stopTrigger();
    stopReloadClock();
    cancelAnimationFrame(animation);
    if (openingPreview || perfect) track.pause();
    streetAudio.pause();
    if (!perfect) run.advance(openingPreview ? level.openingDuration : run.timeline.at(-1).end);
    soundEvents();
    paint();
    document.querySelector("#result").textContent = openingPreview ? "Первые 20 секунд"
      : perfect ? "Восьмой этаж" : run.state.result === "victory" ? "Пир окончен" : "Герои отступили";
    document.querySelector("#score").textContent = "Очки: " + (perfect?.snapshot().score ?? run.state.score);
    setStatus("result");
    replay.focus({ preventScroll: true });
  }

  function tick() {
    const time = openingPreview ? Math.min(songTime(),level.openingDuration) : songTime();
    if (!perfect) {
      run.advance(time);
      const scale = run.timeline[4].start / level.prologue.landAt;
      if (run.state.entrancePressedAt !== null && time >= window.ChumaPerfect.phases[0].start * scale) {
        soundEvents();
        perfect = window.ChumaPerfect.create(scale, run.state.score);
      }
    }
    if (perfect) perfect.advance(time);
    if (waitingForAction()) {
      inputHold = true;
      track.pause();
      streetAudio.pause();
      // Keep the decoded position. The story is already clamped at the input gate.
    }
    const story = perfect?.snapshot();
    if (story?.complete || openingPreview && routeTime() >= level.openingDuration) {
      finish();
      return;
    }
    soundEvents();
    paint();
    if (!inputHold && !track.ended && stage.dataset.state === "running") animation = requestAnimationFrame(tick);
  }

  async function begin() {
    if (starting) return;
    starting = true;
    const restart = stage.dataset.state !== "paused";
    try {
      error.hidden = true;
      if (!restart && inputHold) {
        setStatus("running");
        startReloadClock();
        paint();
        return;
      }
      if (restart) {
        inputHold = false;
        stopTrigger();
        stopReloadClock();
        shotEffects.reset();
        pendingShots.length = 0;
        lastShotFrame = -Infinity;
        lastFreeShot = 0;
        perfect = null;
        windowShattered = false;
        track.currentTime = 0;
      }
      streetAudio.resume();
      const playing = track.play();
      if (restart) document.documentElement.requestFullscreen?.().catch(() => {});
      await playing;
      if (restart) run = level.createRun(Number.isFinite(track.duration) ? track.duration : level.duration);
      clock.reset(track.currentTime, performance.now() / 1000);
      setStatus("running");
      startReloadClock();
      animation = requestAnimationFrame(tick);
    } catch (reason) {
      console.error(reason);
      streetAudio.pause();
      setStatus("ready");
      displayError("Не удалось запустить трек. Попробуй нажать «Запустить» ещё раз.");
    } finally {
      starting = false;
    }
  }

  function pause() {
    if (stage.dataset.state !== "running") return;
    stopTrigger();
    stopReloadClock();
    cancelAnimationFrame(animation);
    track.pause();
    streetAudio.pause();
    for (const channel of trackCues) channel.pause();
    setStatus("paused");
    resumeButton.focus({ preventScroll: true });
  }

  function act(repeat = false, reloadRequested = false) {
    if (stage.dataset.state !== "running") return false;
    const time = inputHold ? routeTime()
      : perfect || track.currentTime < run.timeline[4].start ? track.currentTime : songTime();
    const before = perfect?.snapshot();
    const source = perfect ?? run;
    let applied;
    if (reloadRequested) {
      applied = source.reload(time);
    } else if (repeat) {
      applied = perfect?.fire(time);
    } else {
      applied = source.tap(time);
      if (!applied && perfect) {
        const s = perfect.snapshot();
        if (!s.pending) applied = s.reloadReady ? perfect.reload(time) : perfect.fire(time);
      }
    }
    if (!applied) return false;
    const after = perfect?.snapshot();
    const fired = after && (after.rounds < before.rounds || after.emptyClicks > before.emptyClicks);
    soundEvents();
    if (after?.reloading) {
      stopTrigger();
      startReloadClock();
    }
    paint();
    if (inputHold && !waitingForAction()) {
      inputHold = false;
      clock.reset(track.currentTime, performance.now() / 1000);
      streetAudio.resume();
      track.play().then(() => {
        if (stage.dataset.state === "running") animation = requestAnimationFrame(tick);
      }).catch(() => {
        stopTrigger();
        stopReloadClock();
        streetAudio.pause();
        setStatus("paused");
        resumeButton.focus({ preventScroll: true });
      });
    }
    return Boolean(fired);
  }

  function stopReloadClock() {
    if (reloadFrame !== null) cancelAnimationFrame(reloadFrame);
    reloadFrame = null;
  }

  function startReloadClock() {
    if (reloadFrame !== null || !perfect?.snapshot().reloading) return;
    let previous = performance.now();
    function reloadTick(now) {
      if (stage.dataset.state !== "running" || !perfect) {
        reloadFrame = null;
        return;
      }
      perfect.advanceReload((now-previous)/1000);
      previous = now;
      if (inputHold) paint();
      reloadFrame = perfect.snapshot().reloading ? requestAnimationFrame(reloadTick) : null;
    }
    reloadFrame = requestAnimationFrame(reloadTick);
  }

  function stopTrigger() {
    if (!trigger) return;
    cancelAnimationFrame(trigger.frame);
    trigger = null;
  }

  function repeatTrigger(now) {
    if (!trigger) return;
    const held = trigger;
    const s = perfect?.snapshot();
    if (stage.dataset.state !== "running" || !s?.armed || s.reloading) {
      stopTrigger();
      return;
    }
    if (now >= held.next) {
      held.next = now + (s.rounds ? repeatShotInterval : 260);
      act(true);
    } else if (inputHold) {
      paint();
    }
    if (trigger === held) held.frame = requestAnimationFrame(repeatTrigger);
  }

  function actionDown(control) {
    if (trigger || !act()) return;
    trigger = { control, next:performance.now()+repeatShotInterval, frame:requestAnimationFrame(repeatTrigger) };
  }

  paint();
  launch.addEventListener("click", begin);
  pauseButton.addEventListener("click", pause);
  resumeButton.addEventListener("click", begin);
  replay.addEventListener("click", begin);
  overlay.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0) return;
    if (stage.dataset.state === "running") event.preventDefault();
    actionDown(event.pointerId);
  });
  function canTapStoryOrReload() {
    const s = perfect.snapshot();
    return s.pending || s.armed && s.rounds === 0 && !s.reloading;
  }

  document.addEventListener("keydown", event => {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.code === "Escape" && stage.dataset.state === "running") {
      event.preventDefault();
      pause();
    } else if (event.code === "Tab" && !event.shiftKey && stage.dataset.state === "running" &&
        (perfect ? canTapStoryOrReload() : run.promptAt(inputHold ? routeTime() : track.currentTime))) {
      event.preventDefault();
      actionDown(event.code);
    } else if (event.code === "Space" && stage.dataset.state === "running" && !event.target.closest?.("button, a")) {
      event.preventDefault();
      if (perfect || run.promptAt(track.currentTime) !== "intercom") actionDown(event.code);
    } else if (event.code === "KeyR" && stage.dataset.state === "running") {
      event.preventDefault();
      act(false,true);
    }
  });
  for (const type of ["pointerup","pointercancel"]) {
    document.addEventListener(type, event => {
      if (trigger?.control === event.pointerId) stopTrigger();
    });
  }
  document.addEventListener("keyup", event => {
    if (trigger?.control === event.code) stopTrigger();
  });
  window.addEventListener("blur",stopTrigger);
  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
  track.addEventListener("waiting", () => { waiting = true; });
  track.addEventListener("playing", () => { waiting = false; });
  track.addEventListener("ended", finish);
  Promise.all([art.ready, opening.ready, street.ready]).then(() => {
    paint();
    launch.disabled = false;
  }).catch(reason => {
    console.error(reason);
    displayError("Не удалось загрузить графику вступления. Обнови страницу.");
  });
})();
