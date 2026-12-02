(() => {
  "use strict";

  const tileSize = 96;
  const hudTop = 188;
  const weaponWidth = 288, weaponHeight = 168;
  const shotFrames = [1, 2, 3, 4, 4, 5, 6];
  const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
  const snap = Math.round;
  const sweep = value => {
    const t = clamp(value, 0, 1);
    return t * t * (3 - 2 * t);
  };

  function canvas(w, h) {
    const sheet = document.createElement("canvas");
    sheet.width = w;
    sheet.height = h;
    return sheet;
  }

  async function asset(path, width, height) {
    const image = new Image();
    image.src = `assets/${path}`;
    await image.decode();
    if (image.width !== width || image.height !== height) throw new Error(`Unexpected size for ${path}`);
    return image;
  }

  function cutPoses(sheet) {
    const source = canvas(sheet.width, sheet.height);
    const ctx = source.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(sheet, 0, 0);
    return Array.from({ length: 2 }, (_, row) => Array.from({ length: 6 }, (_, index) => {
      const baseX = index * tileSize, baseY = row * tileSize;
      const { data } = ctx.getImageData(baseX, baseY, tileSize, tileSize);
      let left = tileSize, top = tileSize, right = 0;
      for (let y = 0; y < 94; y++) {
        for (let x = 0; x < tileSize; x++) {
          if (!data[(y * tileSize + x) * 4 + 3]) continue;
          left = Math.min(left, x);
          right = Math.max(right, x);
          top = Math.min(top, y);
        }
      }
      if (right <= left) throw new Error(`Opening pose ${row}/${index} is empty`);
      if (row === 0) top = 0;
      const pose = canvas(right + 1 - left, 94 - top);
      pose.getContext("2d").drawImage(source, baseX + left, baseY + top, pose.width, pose.height, 0, 0, pose.width, pose.height);
      return pose;
    }));
  }

  function buildPanel(tiles) {
    const panel = canvas(384, 28);
    const ctx = panel.getContext("2d");
    for (let x = 0; x < panel.width; x += 64) ctx.drawImage(tiles, 128, 83, 64, 28, x, 0, 64, 28);
    ctx.fillStyle = "#14161587";
    ctx.fillRect(0, 0, panel.width, panel.height);
    ctx.fillStyle = "#16100c";
    ctx.fillRect(0, 0, 384, 2);
    ctx.fillStyle = "#98917b";
    ctx.fillRect(0, 2, 384, 1);
    ctx.fillStyle = "#594e3c";
    ctx.fillRect(0, 3, 384, 1);
    for (const x of [112, 181, 249, 335]) {
      ctx.fillStyle = "#181619";
      ctx.fillRect(x, 5, 2, 22);
      ctx.fillStyle = "#6e675d";
      ctx.fillRect(x + 2, 5, 1, 20);
    }
    ctx.fillStyle = "#363632";
    for (const x of [4, 378]) {
      ctx.fillRect(x, 8, 3, 3);
      ctx.fillRect(x, 21, 3, 3);
    }
    return panel;
  }

  function buildArrivalPanel() {
    const panel = canvas(384, 28);
    const ctx = panel.getContext("2d");
    ctx.fillStyle = "#403f40";
    ctx.fillRect(0, 0, 384, 28);
    ctx.fillStyle = "#a29e94";
    ctx.fillRect(3, 1, 378, 1);
    ctx.fillStyle = "#706b66";
    ctx.fillRect(1, 2, 382, 24);
    ctx.fillStyle = "#252628";
    for (const [left, width] of [[6, 55], [171, 40], [334, 44]]) ctx.fillRect(left, 4, width, 21);
    ctx.fillStyle = "#545052";
    for (const [left, width] of [[65, 103], [213, 118]]) ctx.fillRect(left, 4, width, 21);
    ctx.fillStyle = "#99928a";
    ctx.fillRect(174, 0, 34, 1);
    ctx.fillRect(172, 2, 2, 25);
    ctx.fillRect(208, 2, 2, 25);
    ctx.fillStyle = "#353335";
    ctx.fillRect(173, 26, 36, 1);
    return panel;
  }

  function makeBloodSprite(size, color, shadow) {
    const image = canvas(size, size);
    const ctx = image.getContext("2d");
    ctx.fillStyle = shadow;
    ctx.fillRect(1, 4, size - 2, size - 6);
    ctx.fillRect(3, 2, size - 5, size - 4);
    ctx.fillRect(5, 1, size - 7, 2);
    ctx.fillRect(size - 4, size - 4, 3, 2);
    ctx.fillStyle = color;
    ctx.fillRect(2, 3, size - 5, size - 6);
    ctx.fillRect(3, 2, size - 6, 2);
    return image;
  }

  function create(view, level) {
    const timer = level.prologue;
    const blood = [makeBloodSprite(9, "#c4292c", "#67101d"), makeBloodSprite(12, "#862333", "#42101e"),
      makeBloodSprite(8, "#ee5341", "#9b1d2b")];
    const arrivalPanel = buildArrivalPanel();
    let poses, panel, weapons, turned;
    const ready = Promise.all([
      asset("chuma-opening-tiles.png", 256, 256),
      asset("chuma-opening-poses.png", 576, 192),
      asset("chuma-opening-weapons.png", weaponWidth * 4, weaponHeight * 4),
      asset("chuma-granny-back.png", 57, 94),
    ]).then(([tiles, sheet, atlas, back]) => {
      poses = cutPoses(sheet);
      panel = buildPanel(tiles);
      weapons = atlas;
      turned = back;
      view.setOpeningTiles(tiles);
    });

    function entranceGeometry(intro, map) {
      const { time, pressed, pressTime } = intro;
      const boxes = [];
      if (time < 5.4) {
        const slide = level.taxiOffset(time);
        for (const part of map.taxi.body) boxes.push({ ...part, x: part.x + slide });
        const hinge = map.taxi.hinge;
        const yaw = 1.62 * sweep((time - timer.taxiDoorAt) / .41);
        for (const part of map.taxi.door) boxes.push({ ...part, x: part.x + hinge.x + slide, z: part.z + hinge.z,
          hingeX: hinge.x + slide, hingeZ: hinge.z, yaw });
      }
      const openAt = pressed ? pressTime + .06 : timer.forcedDoorAt;
      const elapsed = time - openAt;
      if (pressed || elapsed < .48) {
        const open = sweep(elapsed / (pressed ? .42 : .22));
        boxes.push({ ...map.entranceDoor, yaw: open * 1.52, x: map.entranceDoor.x - (pressed ? 0 : open * .16) });
      }
      if (!pressed && elapsed >= 0 && elapsed < 1.16) {
        for (let i = 0; i < 10; i++) {
          const x = -.7 + i * .112 + (i % 3 - 1) * elapsed * .38;
          const y = Math.max(.32, .55 + i * .087 + elapsed * (1.3 + i % 3) - elapsed ** 2 * 6);
          boxes.push({ x, y, z: -.96 + elapsed * (1.2 + i % 4 * .42), w: .055 + i % 3 * .027, h: .055, d: .063,
            yaw: elapsed * (3 + i % 4), material: i % 2 ? "wood" : "metal", shade: .78 });
        }
      }
      return boxes;
    }

    function entranceSubjects(state, map, art, reducedMotion) {
      if (!poses) return [];
      const { time, pressed } = state.intro;
      const drawn = [];
      if (time < 5.58) drawn.push({ ...map.targets[1], image: art.sprite(pressed ? "doorSwitchActive" : "doorSwitch"),
        primary: time >= timer.tapOpen - .31 && time <= timer.tapClose + .16 });
      if (time < 5.23 || time > 8.44) return drawn;
      const target = map.targets[2];
      if (pressed && time >= timer.burstAt) {
        const flight = time - timer.burstAt;
        for (let i = 0; i < 68; i++) {
          const lift = .36 + (i % 7) * .119;
          const velocity = 1.55 + (i % 5) * .54;
          const x = target.x + Math.sin(i * 6.21 + 1.4) * (.17 + flight * (1 + i % 4 * .39));
          const y = Math.max(.335, target.y + lift + velocity * flight - 3.8 * flight * flight);
          const z = target.z + flight * (1.30 + i % 6 * .16) + Math.cos(i * 3.1) * .23;
          const size = i < 15 ? .073 + (i % 5) * .028 : .019 + (i % 5) * .015;
          drawn.push({ image: blood[i % blood.length], x, y, z, width: size, height: size * (y < .34 ? .39 : i < 15 ? 1 : 1.42) });
        }
        if (flight > .19) return drawn;
      }
      let image, x = target.x, y = target.y, z = target.z, height = target.height;
      if (pressed) {
        const kicked = Math.max(0, time - timer.burstAt);
        image = kicked ? poses[0][4] : turned;
        y += kicked * 1.8;
        z += kicked * 4.1;
      } else {
        const approach = sweep((time - 5.75) / .75);
        z -= approach * .31;
        if (time >= timer.strikeAt + .18) x -= sweep((time - timer.strikeAt - .18) / .62) * .98;
        const swing = time >= timer.strikeAt - .10 && time < timer.strikeAt + .22;
        const frame = swing ? 3 : time >= timer.strikeAt + .22 ? 4 : time > 6.34 ? 2 : time > 5.8 ? 1 : 0;
        image = poses[0][frame];
        if (swing) height *= 1.23;
        if (!reducedMotion && frame === 1) y += Math.abs(Math.sin(time * 29)) * .055;
      }
      drawn.push({ image, x, y, z, width: target.height * image.width / image.height * 1.02, height,
        shade: .97, primary: time >= 5.52 && time < 7.07 });
      return drawn;
    }

    function drawWeapon(ctx, state, aim, motion, reducedMotion) {
      if (!weapons) return;
      const { action, progress } = state;
      let frame = 0;
      if (action === "shoot") frame = shotFrames[Math.floor(progress * 15)] ?? 0;
      else if (action === "reload") frame = 7 + Math.min(4, Math.floor(progress * 5));
      else if (action === "kick") frame = progress < 2 / 15 ? 12 : progress < 8 / 15 ? 13 : 14;
      else if (state.intro || state.active && state.cue.weapon === "kick") frame = 15;

      const pace = reducedMotion ? 0 : motion;
      const bob = snap(Math.abs(Math.cos(state.time * 18)) * 4 * pace);
      const sway = snap(Math.sin(state.time * 11) * 5 * pace);
      const aimed = aim && frame <= 11;
      const x = 48 + sway + (aimed ? snap(clamp((aim.x - 192) * .65, -46, 52)) : 0);
      const y = 56 + bob + (aimed ? snap(clamp((aim.y - 100) * .13, -7, 6)) : 0);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.beginPath();
      ctx.rect(0, 0, 384, hudTop);
      ctx.clip();
      const doorReach = state.intro && state.intro.time > timer.taxiDoorAt - .13 && state.intro.time < timer.taxiDoorAt + .47;
      const buttonReach = state.intro?.pressed && state.intro.time - state.intro.pressTime < .31 && aim;
      if (doorReach || buttonReach) {
        const limb = poses[1][buttonReach ? 1 : 0];
        const reached = buttonReach ? state.intro.time - state.intro.pressTime : state.intro.time - timer.taxiDoorAt + .13;
        const height = snap(100 - Math.sin(Math.PI * reached / (buttonReach ? .31 : .60)) * 27);
        const pointX = buttonReach ? clamp(snap(aim.x - 12), 23, 281) : 99;
        const pointY = buttonReach ? clamp(snap(aim.y + 2), 66, 144) : height + 26;
        ctx.drawImage(limb, pointX, pointY, 100, 105);
      } else {
        ctx.drawImage(weapons, frame % 4 * weaponWidth, Math.floor(frame / 4) * weaponHeight,
          weaponWidth, weaponHeight, x, y, weaponWidth, weaponHeight);
      }
      ctx.restore();
    }

    function drawHud(ctx, state, aim, portrait) {
      if (!panel) return;
      if (state.damage > 0) {
        ctx.fillStyle = `rgba(152,36,22,${state.damage * .25})`;
        ctx.fillRect(0, 0, 384, hudTop);
      }
      const dim = state.impact ? "#f6e5ab" : state.active ? "#f5b859" : "#afab87";
      const x = snap(clamp(aim?.x ?? 192, 19, 364)), y = snap(clamp(aim?.y ?? 94, 17, hudTop - 34));
      const gap = state.active ? 4 : 3;
      if (!state.intro || aim) {
        ctx.fillStyle = "#252017";
        ctx.fillRect(x - 1, y - 1, 3, 3);
        ctx.fillStyle = dim;
        ctx.fillRect(x - gap - 4, y, 4, 1);
        ctx.fillRect(x + gap + 1, y, 4, 1);
        ctx.fillRect(x, y - gap - 4, 1, 4);
        ctx.fillRect(x, y + gap + 1, 1, 4);
      }
      if (state.intro) {
        ctx.drawImage(arrivalPanel, 0, hudTop);
        const face = portrait;
        if (face) ctx.drawImage(face, 179, 188, 26, 28);
        ctx.fillStyle = "#9a9794";
        for (const [x, y, w, h] of [[11, 202, 10, 9], [20, 200, 15, 5], [34, 195, 7, 9], [40, 193, 13, 16]]) {
          ctx.fillRect(x, y, w, h);
        }
        ctx.fillStyle = "#b1262d";
        const [pinX, pinY] = state.intro.time < 2.2 ? [13, 206] : state.intro.time < 5.3 ? [23, 201]
          : state.intro.time < 8.12 ? [36, 197] : [46, 195];
        ctx.fillRect(pinX, pinY, 4, 4);
        ctx.fillStyle = "#f3d37e";
        ctx.textBaseline = "top";
        ctx.font = "bold 14px monospace";
        ctx.fillText(`HP ${state.health.goblin}`, 72, 196);
        ctx.fillText(`COMBO ${String(state.combo).padStart(2, "0")}`, 224, 196);
        for (let i = 0; i < 4; i++) {
          ctx.fillStyle = i < state.health.goblin - 1 ? "#edc764" : "#393434";
          ctx.fillRect(116 + i * 11, 199, 7, 7);
        }
        if (poses) {
          const fist = poses[1][1];
          ctx.drawImage(fist, 0, 0, snap(fist.width * .61), snap(fist.height * .61), 346, 194, 21, 17);
        }
        return;
      }
      ctx.drawImage(panel, 0, hudTop);
      if (portrait) ctx.drawImage(portrait, 12, 193, 21, 21);
      ctx.textBaseline = "top";
      ctx.font = "bold 9px monospace";
      ctx.fillStyle = "#cbb892";
      ctx.fillText("ГОБЛИН", 40, 197);
      ctx.fillText("ЗДОРОВЬЕ", 119, 194);
      ctx.fillText("ПАТРОНЫ", 192, 194);
      ctx.fillText("СЕРИЯ", 263, 194);
      const actionLabel = state.action === "kick" || state.active && state.cue.weapon === "kick" ? "УДАР" : "ПИСТОЛЕТ";
      ctx.fillText(actionLabel, 340, 201);
      ctx.font = "bold 14px monospace";
      ctx.fillStyle = "#e2cb97";
      ctx.fillText(`${state.health.goblin * 20}`, 121, 202);
      ctx.fillStyle = state.rounds < 3 ? "#e79357" : "#f3d37e";
      ctx.fillText(String(state.rounds).padStart(2, "0"), 193, 202);
      ctx.fillStyle = state.combo ? "#e2cb97" : "#9b8c76";
      ctx.fillText(String(state.combo).padStart(2, "0"), 264, 202);
      ctx.font = "bold 9px monospace";
      if (state.action === "reload") {
        ctx.fillStyle = "#e9cc90";
        ctx.fillText("ПЕРЕЗАРЯДКА", 164, 170);
      }
    }

    return { ready, entranceGeometry, entranceSubjects, drawWeapon, drawHud };
  }

  globalThis.ChumaOpening = { create };
})();
