(() => {
  "use strict";

  const tileSize = 96;
  const hudTop = 188;
  const weaponWidth = 288, weaponHeight = 168;
  const pistolScale = .90;
  const holster = {x:253,y:195};
  const handWidth = 210, handHeight = 176;
  const handPivotX = 105, handPivotY = 65;
  const sleevePad = 104;
  const sleeveTail = 208;
  const handPoses = { waveStart:0, waveOpen:1, wavePass:2, cardReach:3, cardGrip:4, pistolReach:5 };
  const shotFrames = [1, 2, 3, 4, 4, 5, 6];
  const wavePoses = [
    { at: 0,   x:  0, y:   0, turn:  0 },
    { at: .17, x: -8, y: -11, turn: -.15 },
    { at: .35, x:-19, y: -16, turn: -.33 },
    { at: .58, x: 10, y: -12, turn:  .36 },
    { at: .69, x: 13, y:  -8, turn:  .42 },
    { at: .83, x:  6, y:  -4, turn:  .17 },
    { at: 1,   x:  0, y:   0, turn:  0 },
  ];
  const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
  const snap = Math.round;
  const lerp = (a, b, t) => a + (b - a) * t;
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

  function extendSleeve(source, x, y, width, height) {
    const tile=canvas(width,height);
    const sample=tile.getContext("2d",{willReadFrequently:true});
    sample.drawImage(source,x,y,width,height,0,0,width,height);
    const pixels=sample.getImageData(0,0,width,height).data;
    const span = row => {
      let left=0, right=width-1;
      while (left<right && pixels[(row*width+left)*4+3]<128) left++;
      while (right>left && pixels[(row*width+right)*4+3]<128) right--;
      return {left,width:right-left+1,center:(left+right)/2};
    };
    let seam=height-1;
    while (seam>10 && span(seam).width<9) seam--;
    const base=span(seam);
    const cloth=Math.min(14,seam);
    const tilt=clamp((base.center-span(seam-cloth).center)/cloth,-.47,.47);
    const extended=canvas(width+sleevePad*2,height+sleeveTail);
    const paint=extended.getContext("2d");
    paint.imageSmoothingEnabled=false;
    paint.drawImage(tile,0,0,width,seam+1,sleevePad,0,width,seam+1);
    const folds=Array.from({length:cloth+1},(_,i) => {
      const row=seam-i;
      const edge=span(row);
      const fabric=[];
      for (let x=edge.left;x<edge.left+edge.width;x++) {
        const index=(row*width+x)*4;
        const [red,green,blue,alpha]=pixels.subarray(index,index+4);
        if (alpha>=128 && red>green*1.14 && red>=blue*.95) fabric.push(index);
      }
      if (fabric.length<6) return null;
      const strip=canvas(base.width,1);
      const brush=strip.getContext("2d");
      const image=brush.createImageData(base.width,1);
      for (let x=0;x<base.width;x++) {
        const source=fabric[Math.min(fabric.length-1,Math.floor(x*fabric.length/base.width))];
        image.data.set(pixels.subarray(source,source+4),x*4);
      }
      brush.putImageData(image,0,0);
      return strip;
    });
    for (let step=1;step<=sleeveTail;step++) {
      const fold=step%(cloth*2);
      const offset=Math.min(fold,cloth*2-fold);
      const left=Math.round(sleevePad+base.left+tilt*step);
      if (folds[offset]) {
        paint.drawImage(folds[offset],left,seam+step);
      } else {
        const row=seam-offset;
        const fabric=span(row);
        paint.drawImage(tile,fabric.left,row,fabric.width,1,left,seam+step,base.width,1);
      }
    }
    return extended;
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

  function greenHands(image) {
    const ctx = image.getContext("2d");
    const pixels = ctx.getImageData(0, 0, image.width, image.height);
    const { data } = pixels;
    for (let i = 0; i < data.length; i += 4) {
      const [red, green, blue, alpha] = data.subarray(i, i + 4);
      if (alpha === 0 || green < red * .77 || green < blue * 1.18) continue;
      data[i] = red * .68;
      data[i + 1] = green * 1.22;
      data[i + 2] = blue * .68;
    }
    ctx.putImageData(pixels, 0, 0);
  }

  function makeDeskPistol(weapons) {
    const body = canvas(79,86);
    const source = body.getContext("2d", { willReadFrequently:true });
    source.drawImage(weapons,136,42,79,86,0,0,79,86);
    const pixels = source.getImageData(0,0,79,86);
    for (let i=79*59*4; i<pixels.data.length; i+=4) {
      const [r,g,b] = pixels.data.subarray(i,i+3);
      if (g > r*1.04 && g > b*1.12 || r > g*1.18 && r > b*1.13) pixels.data[i+3] = 0;
    }
    source.putImageData(pixels,0,0);
    const laid = canvas(116,76);
    const ctx = laid.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.translate(58,38);
    ctx.rotate(-.94);
    ctx.drawImage(body,-39,-43);
    return laid;
  }

  function exposureFlash(ctx, x, y, radius, strength, spill) {
    if (strength <= 0) return;
    ctx.fillStyle = "rgba(255,215,158," + strength*spill + ")";
    ctx.fillRect(0,0,384,hudTop);
    const bloom = ctx.createRadialGradient(x,y,0,x,y,radius);
    bloom.addColorStop(0,"rgba(255,244,215," + strength + ")");
    bloom.addColorStop(.31,"rgba(255,213,147," + strength*.70 + ")");
    bloom.addColorStop(1,"rgba(255,188,119,0)");
    ctx.fillStyle = bloom;
    ctx.fillRect(0,0,384,hudTop);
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

  function makeBillboard(portrait) {
    const screen = canvas(110, 53);
    const ctx = screen.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = "#392630";
    ctx.fillRect(0, 0, 110, 53);
    ctx.fillStyle = "#af555a";
    ctx.fillRect(2, 1, 106, 2);
    ctx.fillStyle = "#713642";
    ctx.fillRect(2, 49, 106, 2);
    ctx.fillStyle = "#1b1922";
    ctx.fillRect(5, 4, 99, 44);
    if (portrait) {
      ctx.drawImage(portrait, 7, 4, 94, 44);
      ctx.fillStyle = "#d4243129";
      ctx.fillRect(7, 4, 94, 44);
      ctx.fillStyle = "#240f1c47";
      for (let y = 6; y < 48; y += 4) ctx.fillRect(7, y, 94, 1);
      ctx.fillStyle = "#ff716b";
      ctx.fillRect(103, 44, 2, 2);
    } else {
      ctx.fillStyle = "#49363e";
      const cracks = [[21, 8, 24, 1], [41, 12, 12, 1], [47, 15, 23, 1], [66, 19, 16, 1],
        [51, 22, 18, 1], [64, 25, 16, 1], [75, 29, 13, 1], [83, 33, 18, 1], [76, 35, 10, 1], [70, 38, 9, 1]];
      for (const crack of cracks) ctx.fillRect(...crack);
      ctx.fillStyle = "#9c5145";
      ctx.fillRect(57, 21, 8, 3);
    }
    return screen;
  }

  function makeDrone(frame) {
    const image = canvas(37, 13);
    const ctx = image.getContext("2d");
    for (const [color, x, y, w, h] of [[
      "#363944", 6, 5, 25, 2], ["#78838d", 5, 4, 11, 1], ["#78838d", 22, 4, 11, 1],
      ["#c7cecb", 1, 1 + frame, 13, 1], ["#c7cecb", 23, 1 + frame, 13, 1],
      ["#262a33", 9, 5, 21, 6], ["#697780", 10, 6, 19, 4], ["#aeb4ac", 12, 5, 15, 2],
      ["#272c36", 16, 10, 9, 2], ["#ffd16a", 26, 7, 3, 2], ["#e97354", 10, 7, 2, 2]]) {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    }
    return image;
  }

  function cutBlast(sheet) {
    return Array.from({ length: 10 }, (_, index) => {
      const frame = canvas(128, 80);
      frame.getContext("2d").drawImage(sheet, index * 128, 0, 128, 80, 0, 0, 128, 80);
      return frame;
    });
  }

  function makeSmoke() {
    const image = canvas(21, 17);
    const ctx = image.getContext("2d");
    for (const [color, x, y, w, h] of [[
      "#312a32bb", 4, 4, 15, 11], ["#383239b9", 1, 7, 20, 7], ["#514649ac", 6, 2, 10, 8],
      ["#68555798", 10, 1, 6, 4], ["#46404a90", 0, 10, 21, 3], ["#312f3a70", 5, 14, 12, 3]]) {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    }
    return image;
  }

  function create(view, level) {
    const timer = level.prologue;
    const foyer = globalThis.ChumaFoyer.create(timer);
    const arrivalPanel = buildArrivalPanel();
    const drones = [makeDrone(0), makeDrone(1)];
    const smoke = makeSmoke();
    let poses, panel, weapons, fists, handsOnScreen, liftHands, pistolGrip, screens, blast, perfectFoyer, wreckBoxes;
    const heavy=globalThis.ChumaChapterWeapons.create();
    const koba=globalThis.ChumaKobaViewmodels.create();
    const ready = Promise.all([
      asset("chuma-opening-tiles.png", 256, 256),
      asset("chuma-opening-poses.png", 576, 192),
      asset("chuma-opening-weapons.png", weaponWidth * 4, weaponHeight * 4),
      asset("opening-villain.png", 192, 96),
      asset("opening-villain-blink.png", 192, 96),
      asset("jungle-explosion.png", 1280, 80),
      asset("chuma-foyer-concierge.png", 492, 432),
      asset("chuma-foyer-demon.png", 492, 432),
      asset("chuma-opening-hands.png", handWidth*3, handHeight*2),
      asset("chuma-lift-hands.png", 1774, 887),
      asset("chuma-stair-boar.png", 1536, 1024),
      asset("chuma-stair-boar-motion.png", 2172, 724),
      asset("chuma-access-card.png", 1774, 887),
      heavy.ready,
      koba.ready,
    ]).then(([tiles, sheet, atlas, villain, blink, explosion, conciergeSprites, demonSprites, hands, liftSheet,boar,boarMotion,cards]) => {
      poses = cutPoses(sheet);
      panel = buildPanel(tiles);
      weapons = atlas;
      handsOnScreen=Array.from({length:6},(_,i)=>extendSleeve(hands,i%3*handWidth,Math.floor(i/3)*handHeight,
        handWidth,handHeight));
      const liftFrames=canvas(224,112);
      liftFrames.getContext("2d").imageSmoothingEnabled=false;
      liftFrames.getContext("2d").drawImage(liftSheet,0,0,224,112);
      liftHands=[0,112].map(x=>extendSleeve(liftFrames,x,0,112,112));
      pistolGrip=extendSleeve(atlas,0,0,weaponWidth,weaponHeight);
      fists = canvas(weaponWidth, weaponHeight);
      fists.getContext("2d").drawImage(atlas, weaponWidth * 3, weaponHeight * 3,
        weaponWidth, weaponHeight, 0, 0, weaponWidth, weaponHeight);
      greenHands(fists);
      greenHands(poses[1][0]);
      greenHands(poses[1][1]);
      foyer.prepare(poses[0]);
      perfectFoyer = globalThis.ChumaPerfectFoyer.create(conciergeSprites, demonSprites, makeDeskPistol(weapons),cards);
      perfectFoyer.sprites.boar=globalThis.ChumaPerfectActors.createBoar(boar,boarMotion,
        globalThis.ChumaChapterWeapons.pickup("shotgun"));
      screens = [makeBillboard(villain), makeBillboard(blink), makeBillboard()];
      blast = cutBlast(explosion);
      view.setOpeningTiles(tiles);
    });

    function billboardTilt(age) {
      const drop = clamp((age - .035) / (timer.billboardDownAt - timer.billboardHitAt - .035), 0, 1);
      return 1.48 * drop ** 2;
    }

    function streetGeometry(time, billboard, boxes) {
      const age = time - timer.billboardHitAt;
      const tiltX = billboardTilt(age);
      const { x, y, z, width, height, base } = billboard;
      const pivot = { tiltX, pivotY: base, pivotZ: z };
      for (const offset of [-1.73, 1.61]) {
        boxes.push({ x: x + offset, y: base, z: z - .106, w: .136, h: y - base, d: .14,
          material: "metal", shade: .76, ...pivot });
      }
      boxes.push({ x: x - width / 2 - .045, y: y - .045, z: z - .105,
        w: width + .09, h: height + .09, d: .192, material: "metal", shade: .71, ...pivot });
      if (age >= 0 && age < .70) {
        for (let i = 0; i < 13; i++) {
          const direction = i * 2.393;
          const speed = 1.08 + i % 4 * .37;
          const size = .05 + i % 4 * .027;
          boxes.push({ x: x + .24 + Math.cos(direction) * age * speed,
            y: y + height * .53 + Math.sin(direction) * .17 + age * (1.72 + i % 3 * .58) - 5.3 * age ** 2,
            z: z + .13 + age * (1.1 + i % 4 * .45), w: size * 1.44, h: size * .72, d: size,
            yaw: direction + age * 10, material: i < 4 ? "lamp" : i % 2 ? "wood" : "metal", shade: .88 });
        }
      }
      if (age >= timer.billboardDownAt - timer.billboardHitAt) {
        for (let i = 0; i < 7; i++) {
          boxes.push({ x: x - 2.15 + i * .63, y: .018, z: z + 4.15 + (i % 3) * .34,
            w: .19 + i % 2 * .18, h: .055 + i % 3 * .018, d: .16 + i % 3 * .21,
            yaw: i * .73, material: i % 2 ? "wood" : "metal", shade: .68 });
        }
      }
    }

    function streetBlast(age, duration, drawn, x, y, z, width) {
      if (age < 0 || age >= duration) return;
      const index = Math.min(9, 1 + Math.floor(age / duration * 10));
      drawn.push({ image: blast[index], x, y, z, width, height: width * .625, shade: 1.20 });
    }

    function streetSmoke(age, drawn, x, y, z) {
      if (age < .14 || age >= 1.42) return;
      for (let i = 0; i < 6; i++) {
        const drift = age - i * .055;
        if (drift < .08) continue;
        const size = .54 + drift * .82 + i % 3 * .19;
        drawn.push({ image: smoke, x: x + Math.sin(i * 3.1 + 1) * (.35 + drift * .59),
          y: y + drift * 1.32 + i % 3 * .22, z: z + drift * .63 + i * .05,
          width: size, height: size * .78, shade: .77 + i % 3 * .065 });
      }
    }

    function streetSubjects(time, billboard, drawn, reducedMotion) {
      const age = time - timer.billboardHitAt;
      const tiltX = billboardTilt(age);
      const { x, y, z, width, height, base } = billboard;
      const sine = Math.sin(tiltX), cosine = Math.cos(tiltX);
      const blinking = !reducedMotion && time >= 2.89 && time < 3.03;
      const image = screens[age >= .06 ? 2 : Number(blinking)];
      drawn.push({ image, x, y: base + (y - base) * cosine - .101 * sine, z: z + (y - base) * sine + .101 * cosine,
        width, height, sideX: -1, sideZ: 0, tiltX, shade: age >= .06 ? .78 : 1.12 });
      const drone = level.droneFlight(time, billboard);
      if (drone) {
        drawn.push({ ...drone, image: drones[reducedMotion ? 0 : Math.floor(time * 48) % 2],
          width: 1.57, height: .55, shade: 1.12 });
      }
      streetBlast(age, .50, drawn, x + .24, y + height * .51 - 1.15, z + .53, 4.64);
      streetSmoke(age, drawn, x + .25, y + .81, z + .35);
      const taxiAge = time - timer.taxiCrashAt;
      const wreckX = level.taxiOffset(timer.taxiCrashAt);
      streetBlast(taxiAge, timer.taxiBlastUntil - timer.taxiCrashAt, drawn, wreckX + .16, .15, -6.44, 5.9);
      streetSmoke(taxiAge, drawn, wreckX + .26, 1.01, -6.62);
    }

    function taxiDoorPose(time, taxi, slide) {
      const open = sweep((time - timer.taxiDoorAt) / .41);
      const close = sweep((time - timer.taxiDoorCloseAt) / (timer.taxiDepartAt - timer.taxiDoorCloseAt));
      return { hingeX: taxi.hinge.x + slide, hingeZ: taxi.hinge.z, yaw: 1.62 * open * (1 - close) };
    }

    function doorPoint([x, y, z], { hingeX, hingeZ, yaw }) {
      const cosine = Math.cos(yaw), sine = Math.sin(yaw);
      return [hingeX + x * cosine - z * sine, y, hingeZ + x * sine + z * cosine];
    }

    function taxiGeometry(time, taxi, boxes) {
      const slide = level.taxiOffset(time);
      const damage = sweep((time - timer.taxiCrashAt) / .16);
      const flatten = y => y <= .30 ? y : .30 + (y - .30) * (1 - damage * .82);
      const shell = (part, offsetX, offsetZ) => {
        const y = flatten(part.y);
        const burnt = damage > .45 && (part.material === "taxi" || part.material === "lamp" || part.material === "screen");
        return { ...part, x: part.x + offsetX, z: part.z + offsetZ, y, h: flatten(part.y + part.h) - y,
          material: burnt ? "dark" : part.material, shade: part.shade * (1 - damage * .27) };
      };
      for (const part of taxi.body) boxes.push(shell(part, slide, 0));
      const door = taxiDoorPose(time, taxi, slide);
      for (const part of taxi.door) boxes.push({ ...shell(part, door.hingeX, door.hingeZ), ...door });
      if (time < timer.taxiCrashAt) {
        for (const pane of taxi.glass) {
          boxes.push({ glazing: true, material: "glass", points: pane.map(([x, y, z]) => [x + slide, y, z]) });
        }
        for (const pane of taxi.doorGlass) {
          boxes.push({ glazing: true, material: "glass", points: pane.map(point => doorPoint(point, door)) });
        }
      }
      const age = time - timer.taxiCrashAt;
      if (age >= 0 && age < .60) {
        for (let i = 0; i < 11; i++) {
          const phase = i * 2.36;
          const size = .075 + i % 4 * .04;
          boxes.push({ x: slide + Math.cos(phase) * (.56 + age * (2.1 + i % 3 * .39)),
            y: Math.max(.034, .88 + age * (1.45 + i % 3 * 1.1) - 5.4 * age ** 2),
            z: -6.72 + Math.sin(phase) * (.37 + age * 2.4), w: size * 1.21, h: size * .63, d: size,
            yaw: phase + age * 7, material: i < 3 ? "lamp" : "metal", shade: .90 });
        }
      }
    }
    function persistentWreck(map) {
      if (!wreckBoxes) {
        const settledAt = timer.approachAt + .4;
        wreckBoxes = [];
        taxiGeometry(settledAt,map.taxi,wreckBoxes);
        streetGeometry(settledAt,map.billboard,wreckBoxes);
      }
      return wreckBoxes;
    }

    function entranceGeometry(intro, map) {
      const { time } = intro;
      const boxes = [];
      if (time < timer.approachAt + .4) {
        taxiGeometry(time, map.taxi, boxes);
        streetGeometry(time, map.billboard, boxes);
      } else {
        boxes.push(...persistentWreck(map));
      }
      foyer.geometry(intro, map, boxes);
      return boxes;
    }

    function entranceSubjects(state, map, art, reducedMotion) {
      if (!poses) return [];
      const drawn = [];
      streetSubjects(state.intro.time, map.billboard, drawn, reducedMotion);
      foyer.subjects(drawn, state, map, art, reducedMotion);
      return drawn;
    }
    function drawDismissiveWave(ctx, time, x, y, reducedMotion) {
      const progress = (time - timer.waveAt) / (timer.waveUntil - timer.waveAt);
      const next = wavePoses.findIndex(pose => pose.at > progress);
      const before = wavePoses[next - 1], after = wavePoses[next];
      const blend = sweep((progress - before.at) / (after.at - before.at));
      const interpolate = field => before[field] + (after[field] - before[field]) * blend;
      const leftDrop = 58 * sweep(progress/.25) * sweep((1-progress)/.23);
      ctx.drawImage(fists,0,89,124,79,x,y+89+snap(leftDrop),124,79);

      const lift = sweep(progress/.28)*(1-sweep((progress-.69)/.31));
      const wristX = x+228+interpolate("x");
      const wristY = y+132+interpolate("y")-23*lift;
      if (progress < .065 || progress > .94) {
        ctx.drawImage(fists,172,60,116,108,snap(wristX-56),snap(wristY-72),116,108);
        return;
      }
      const pose = progress < .24 || progress > .80 ? handPoses.waveStart
        : progress < .55 ? handPoses.waveOpen : handPoses.wavePass;
      drawHand(ctx,pose,wristX,wristY,interpolate("turn")*(reducedMotion ? .44 : .63));
    }

    function drawTaxiReach(ctx, time, camera, taxi) {
      const door = taxiDoorPose(time, taxi, level.taxiOffset(time));
      const { x, y, z } = taxi.latch;
      const grip = view.project(...doorPoint([x, y, z], door), camera);
      if (!grip) return;
      const extend = Math.min(sweep((time - (timer.taxiDoorAt - .30)) / .22),
        sweep((timer.taxiDoorAt + .39 - time) / .15));
      const aimX = clamp(grip.x, 106, 359), aimY = clamp(grip.y, 74, 175);
      const tipX = 262 + (aimX - 262) * extend;
      const tipY = 194 + (aimY - 194) * extend;
      ctx.drawImage(poses[1][0], snap(tipX - 84), snap(tipY - 17), 96, 101);
    }

    function drawLiftPull(ctx, grip, progress) {
      const extend = Math.sin(progress * Math.PI) ** .68;
      const seamX = clamp(grip.x, 130, 254), seamY = clamp(grip.y, 71, 133);
      const hand = poses[1][1];
      for (const side of [-1, 1]) {
        const x = 192 + side * 111 + (seamX + side * 18 - 192 - side * 111) * extend;
        const y = 200 + (seamY - 200) * extend;
        ctx.save();
        ctx.translate(snap(x), snap(y));
        ctx.scale(side, 1);
        ctx.drawImage(hand, -22, -9, 107, 114);
        ctx.restore();
      }
    }

    function drawItemReach(ctx, item, grip, progress, x, y) {
      const lift = item === "pistol";
      const extend = Math.min(sweep(progress / .40), sweep((.87 - progress) / .34));
      if (progress < .38) ctx.drawImage(fists, x, y + snap(54 * sweep(progress / .38)));
      if (progress < .82) {
        const tipX = 267 + (clamp(grip?.x ?? 204, 67, 315) - 267) * extend;
        const tipY = 192 + (clamp(grip?.y ?? 122, 70, 165) - 192) * extend;
        const hand = poses[1][1];
        ctx.drawImage(hand, snap(tipX - 20), snap(tipY - 13), 90, 99);
        if (progress >= .40) foyer.drawPickup(ctx, item, tipX + 4, tipY, .52 + .42 * (1 - extend));
      }
      if (lift && progress >= .66) {
        const rise = sweep((progress - .66) / .34);
        ctx.drawImage(weapons, 0, 0, weaponWidth, weaponHeight,
          x + 24, y + 16 + snap(67 * (1 - rise)), weaponWidth, weaponHeight);
      }
    }

    function drawWeapon(ctx, state, aim, camera, reducedMotion, map) {
      if (!weapons) return;
      const { action, progress } = state;
      let frame = 0;
      if (action === "shoot") frame = shotFrames[Math.floor(progress * 15)] ?? 0;
      else if (action === "reload") frame = 7 + Math.min(4, Math.floor(progress * 5));
      else if (action === "kick") frame = progress < 2 / 15 ? 12 : progress < 8 / 15 ? 13 : 14;
      else if (state.weapon === "hands" || state.intro && !state.intro.armed || state.active && state.cue.weapon === "kick") frame = 15;

      const pace = reducedMotion ? 0 : (camera.motion ?? 0);
      const bob = snap(Math.abs(Math.cos(state.time * 18)) * 4 * pace);
      const sway = snap(Math.sin(state.time * 11) * 5 * pace);
      const aimed = aim && frame <= 11;
      const x = (frame <= 11 ? 97 : 48) + sway + (aimed ? snap(clamp((aim.x - 192) * .65, -46, 52)) : 0);
      const y = (frame <= 11 ? 82 : 56) + bob + (aimed ? snap(clamp((aim.y - 100) * .13, -7, 6)) : 0);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.beginPath();
      ctx.rect(0, 0, 384, hudTop);
      ctx.clip();
      const introTime = state.intro?.time ?? -Infinity;
      const taxiBlast = introTime >= timer.taxiCrashAt;
      const flash = introTime - (taxiBlast ? timer.taxiCrashAt : timer.billboardHitAt);
      const flashLength = taxiBlast ? .24 : .19;
      if (flash >= 0 && flash < flashLength) {
        const strength = (1-flash/flashLength)**1.62 * (reducedMotion ? .15 : taxiBlast ? .70 : .56);
        exposureFlash(ctx,191,90,taxiBlast ? 295 : 237,strength,.29);
      }
      const doorReach = introTime > timer.taxiDoorAt - .30 && introTime < timer.taxiDoorAt + .39;
      const intro = state.intro;
      const buttonReach = intro?.pressed && aim && intro.time - intro.pressTime < .31;
      const seam = map.foyer.liftSeam;
      const liftGrip = intro?.liftStatus === "trying" && view.project(seam.x, seam.y, seam.z, camera);
      if (introTime >= timer.waveAt && introTime < timer.waveUntil) {
        drawDismissiveWave(ctx, introTime, x, y, reducedMotion);
      } else if (doorReach) {
        drawTaxiReach(ctx, introTime, camera, map.taxi);
      } else if (liftGrip) {
        drawLiftPull(ctx, liftGrip, intro.liftTryAge / timer.liftPull);
      } else if (buttonReach) {
        const limb = poses[1][1];
        const pointX = clamp(snap(aim.x - 12), 23, 281);
        const pointY = clamp(snap(aim.y + 2), 66, 144);
        ctx.drawImage(limb, pointX, pointY, 100, 105);
      } else if (action === "punch") {
        const impact = Math.sin(progress * Math.PI);
        ctx.drawImage(poses[1][1], snap(116 + 22 * impact), snap(144 - 51 * impact), 116, 117);
      } else if (intro && action === "pickup" && state.item) {
        const item = state.item === "pistol" ? map.foyer.pistol : map.foyer.key;
        const grip = view.project(item.x, item.y + item.height * .5, item.z, camera);
        drawItemReach(ctx, state.item, grip, progress, 48 + sway, 56 + bob);
      } else if (frame === 15) {
        if (introTime >= 2.04 || !state.intro) ctx.drawImage(fists, x, y);
      } else {
        const scale=frame<=11 ? pistolScale : 1;
        ctx.drawImage(weapons, frame % 4 * weaponWidth, Math.floor(frame / 4) * weaponHeight,
          weaponWidth, weaponHeight, x, y,snap(weaponWidth*scale),snap(weaponHeight*scale));
      }
      ctx.restore();
    }

    function drawHand(ctx, frame, x, y, angle, card = false, side = 1) {
      ctx.save();
      ctx.translate(snap(x),snap(y));
      ctx.rotate(angle);
      ctx.scale(side,1);
      if (card) ctx.drawImage(perfectFoyer.sprites.card,-23,-24,44,28);
      ctx.drawImage(handsOnScreen[frame],-handPivotX-sleevePad,-handPivotY);
      ctx.restore();
    }

    function drawPistolGrip(ctx, x, y, angle = 0) {
      ctx.save();
      ctx.translate(snap(x),snap(y));
      ctx.rotate(angle);
      ctx.scale(pistolScale,pistolScale);
      ctx.drawImage(pistolGrip,-170-sleevePad,-119);
      ctx.restore();
    }

    function drawPistolPickup(ctx, age, targetX, targetY, { contact, duration }) {
      const gripX = targetX+22, gripY = targetY+17;
      if (age < contact) {
        const crouch = sweep(age/.14);
        const reach = sweep((age-.055)/(contact-.055));
        if (age < .15) ctx.drawImage(fists,48,56+snap(66*crouch));
        drawHand(ctx,handPoses.pistolReach,lerp(274,gripX,reach),lerp(214,gripY,reach),lerp(.24,-.05,reach));
        return;
      }
      const lift = sweep((age-contact)/.25);
      const settle = sweep((age-contact-.25)/(duration-contact-.25));
      const x = lerp(lerp(gripX,259,lift),holster.x,settle);
      const y = lerp(lerp(gripY,170,lift),holster.y,settle);
      const angle = lerp(lerp(-.78,.09,lift),0,settle);
      drawPistolGrip(ctx,x,y,angle);
    }

    function drawInteraction(ctx, action, age, aim, timing) {
      const { contact, duration } = timing;
      const targetX = clamp(aim?.x ?? 192, 68, 308);
      const targetY = clamp(aim?.y ?? 102, 47, 139);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.beginPath();
      ctx.rect(0,0,384,hudTop);
      ctx.clip();
      if (action === "pistol") {
        drawPistolPickup(ctx,age,targetX,targetY,timing);
      } else {
        const use = action === "card-use";
        const withdrawAt = use ? contact+.13 : contact+.04;
        const withdrawn = sweep((age-withdrawAt)/(duration-withdrawAt-.075));
        const lower = sweep(age/.14) * (1-sweep((age-duration+.23)/.23));
        drawPistolGrip(ctx,holster.x,holster.y+101*lower);
        const reach = sweep(age/(use ? .20 : contact));
        const scan = use ? sweep((age-.20)/(contact-.20)) : 1;
        const x = lerp(lerp(103,lerp(targetX-46,targetX-(use ? 16 : 0),scan),reach),110,withdrawn);
        const y = lerp(lerp(218,lerp(targetY+48,targetY+(use ? 14 : 6),scan),reach),227,withdrawn);
        const angle = lerp(lerp(-.35,.04,scan),-.40,withdrawn);
        const holdingCard = use || age >= contact;
        drawHand(ctx,holdingCard ? handPoses.cardGrip : handPoses.cardReach,x,y,angle,holdingCard);
      }
      ctx.restore();
    }

    function drawLiftHand(ctx,x,y,side,angle,index,scale=.94) {
      const pivotX=index===0 ? 56 : 41;
      const pivotY=index===0 ? 58 : 14;
      ctx.save();
      ctx.translate(snap(x),snap(y));
      ctx.scale(side,1);
      ctx.rotate(angle);
      ctx.scale(scale,scale);
      ctx.drawImage(liftHands[index],-pivotX-sleevePad,-pivotY);
      ctx.restore();
    }

    function drawButtonPress(ctx,age,aim) {
      const reach=sweep(age/.30), retract=sweep((age-.41)/.25);
      const x=lerp(lerp(267,aim?.x ?? 200,reach),278,retract);
      const y=lerp(lerp(209,aim?.y ?? 108,reach),228,retract);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0,0,384,hudTop);
      ctx.clip();
      drawPistolGrip(ctx,holster.x,holster.y+101*reach*(1-retract));
      drawLiftHand(ctx,x,y,1,.26*(1-reach)+.07,1);
      ctx.restore();
    }

    function drawPerfectWeapon(ctx, s, aim, camera, reducedMotion, map, blood, art) {
      if (s.hero==="koba" && ["hands","crowbar","rifle"].includes(s.weapon)) {
        koba.draw(ctx,s,aim,reducedMotion ? {...camera,motion:0} : camera);
        return;
      }
      const age = s.actionAge;
      const action = s.action;
      const shotDuration = .26;
      const activeShot = s.shotAge < shotDuration;
      const activeReload = s.reloading;
      if (s.shotAge < .108) {
        const strength = (1-s.shotAge/.108)**1.46 * (reducedMotion ? .15 : .58);
        exposureFlash(ctx,clamp((aim?.x ?? 204)+18,140,278),clamp((aim?.y ?? 100)+9,62,151),166,strength,.14);
      }
      const activeKick = action === "kick" && age < .48;
      const interaction = globalThis.ChumaPerfect.interactionTiming[action];
      const press = action === "panel" && age < .66;
      const climb = action==="climb" && age<.44 && aim;
      const newWeapon = s.equipAge<.42 && !activeShot;
      const catching = action==="catch" && !s.chapter?.rpgCaught;
      const gearPickup=s.id==="F06B" && !s.chapter.shotgunPicked || s.id==="A601G" && !s.chapter.minigunPicked;
      const reach = action==="pickup" && (gearPickup ? age<.58 : age<.60 && !newWeapon) || catching;
      const highFive = action==="high-five" && age<1.12;
      const vault = action==="jump" && age<.59;
      const railReload = action==="reload" && age<.78;
      if (press) {
        drawButtonPress(ctx,age,aim);
      } else if (interaction && age < interaction.duration) {
        drawInteraction(ctx, action, age, aim, interaction);
      } else if (reach || highFive) {
        const reachIn=catching ? sweep((s.progress-.38)/.25) : sweep(age/(highFive ? .32 : .26));
        const release=catching || gearPickup ? 0 : sweep((age-(highFive ? .60 : .32))/(highFive ? .52 : .28));
        const extend=reachIn*(1-release);
        const heavyPickup=gearPickup;
        const x=lerp(heavyPickup || catching ? 158 : 268,clamp(aim?.x ?? 198,90,298),extend);
        const y=lerp(214,clamp(aim?.y ?? 126,99,156),extend);
        ctx.save();
        ctx.beginPath();ctx.rect(0,0,384,hudTop);ctx.clip();
        if (catching && heavy.reachRocket(ctx,s,camera,reachIn)) {
          ctx.restore();
          return;
        }
        if (highFive) {
          const rebound=.11*Math.sin(Math.PI*sweep((age-.55)/.27));
          drawLiftHand(ctx,x+1*extend,y-9*extend,1,.28+.16*(1-extend)+rebound,0,.81);
        } else {
          const grip=catching ? extend>.86 : gearPickup && age>.16;
          if (heavyPickup || catching) ctx.filter="brightness(.75) saturate(.81)";
          const swing=s.id==="A601G" ? .47*sweep((s.progress-.335)/.105) : 0;
          const angle=catching ? lerp(.28,.76,extend) : heavyPickup ? lerp(.28,.65,extend)+swing : -.17*(1-extend);
          drawHand(ctx,grip ? handPoses.cardGrip : handPoses.pistolReach,x,y,angle,false,heavyPickup || catching || grip ? -1 : 1);
        }
        ctx.restore();
      } else if (!activeKick && !vault && !climb && (s.weapon!=="pistol" || s.hero==="koba")) {
        const rise=newWeapon ? 87*(1-sweep(s.equipAge/.42)) : 0;
        ctx.save();
        ctx.beginPath();ctx.rect(0,0,384,hudTop);ctx.clip();
        if (!heavy.draw(ctx,s,aim,camera)) {
          ctx.translate(22,rise);
          art.paintHands(ctx,{hero:s.hero,weapon:s.weapon,time:s.time,motion:reducedMotion ? 0 : (camera.motion ?? 0),
            action:activeShot ? "shoot" : null,progress:activeShot ? s.shotAge/shotDuration : 1,
            flash:clamp(1-s.shotAge/.105,0,1),aim:activeShot ? aim : null});
        }
        ctx.restore();
      } else if (activeShot || activeReload || !climb) {
        const pose = activeShot ? "shoot" : activeReload || railReload ? "reload" : activeKick || vault ? "kick" : null;
        const span = activeShot ? shotDuration : railReload ? .78 : vault ? .59 : .48;
        const progress = activeReload ? s.reloadProgress : (activeShot ? s.shotAge : age) / span;
        drawWeapon(ctx, { time:s.time, weapon:s.armed ? "pistol" : "hands", action:pose,
          progress:clamp(progress, 0, .999), cue:{ weapon:null }, intro:{ time:21, armed:s.armed } },
          activeShot ? aim : null, camera, reducedMotion, map);
      } else {
        const extend=sweep(age/.17)*(1-sweep((age-.29)/.15));
        const x=lerp(258,clamp(aim.x,73,305),extend);
        const y=lerp(214,clamp(aim.y,75,168),extend);
        ctx.save();
        ctx.beginPath();ctx.rect(0,0,384,hudTop);ctx.clip();
        const gripping=age>.13 && age<.31;
        drawHand(ctx,gripping ? handPoses.cardGrip : handPoses.pistolReach,x,y,-.49*extend,false,gripping ? -1 : 1);
        ctx.restore();
      }
      if (blood > 0) {
        ctx.save();
        ctx.globalAlpha = Math.min(.89, blood);
        const drops = perfectFoyer.sprites.drops;
        for (let i=0; i<17; i++) {
          const x = (19 + i * 87) % 401 - 14, y = (6 + i * 53) % 165;
          ctx.drawImage(drops[i % drops.length], x,y, 15 + i % 5 * 5,21 + i % 5 * 8);
        }
        ctx.restore();
      }
    }

    function drawPerfectHud(ctx, s, aim, portrait) {
      const health = { goblin:s.health };
      const pickupNoticeAge=s.pickupAge;
      const pickupLabel={pistol:"ПОДОБРАН ПИСТОЛЕТ",card:"ПОДОБРАНА КАРТА",shotgun:"ПОДОБРАН ДРОБОВИК",
        rotary:"ПОДОБРАН АВТОМАТ",rocket:"ПОДОБРАН ГРАНАТОМЁТ",crowbar:"ПОДОБРАНА МОНТИРОВКА",rifle:"ПОДОБРАНА ВИНТОВКА"}[s.pickupItem];
      const impact = s.shotAge < .20;
      if (pickupNoticeAge>=0 && pickupNoticeAge<.32) {
        const flash=.36*(1-pickupNoticeAge/.32)**1.5;
        ctx.fillStyle = "rgba(255,215,73," + flash + ")";
        ctx.fillRect(0,0,384,hudTop);
      }
      drawHud(ctx, { time:s.time, intro:{ time:s.time, armed:s.armed }, health, rounds:s.rounds,
        combo:s.shotHits, active:s.pending, impact, damage:clamp(1-s.damageAge/.48,0,1) }, aim, portrait);
      if (s.hero==="koba") {
        ctx.save();
        ctx.fillStyle="#f1d59d";
        ctx.font="bold 8px monospace";
        ctx.textAlign="center";
        ctx.fillText("КОБА",192,hudTop-4);
        ctx.restore();
        if (s.weapon==="hands" || s.weapon==="crowbar") {
          const icon=koba.icon(s.weapon);
          ctx.fillStyle="#262223";
          ctx.fillRect(335,193,40,18);
          if (icon) ctx.drawImage(icon,s.weapon==="hands" ? 347 : 341,193,s.weapon==="hands" ? 16 : 29,18);
        }
      }
      if (s.card) ctx.drawImage(perfectFoyer.sprites.card,305,196,23,14);
      const picked=pickupLabel && pickupNoticeAge>=0 && pickupNoticeAge<1.10;
      const empty=s.armed && s.weapon!=="rocket" && s.rounds===0 && s.action==="shoot" && !s.chapter?.helicopterDead;
      if (picked || empty || s.reloading) {
        const message = s.reloading ? "ПЕРЕЗАРЯДКА" : s.reloadReady ? "ТАП ДЛЯ ПЕРЕЗАРЯДКИ"
          : empty ? "ПАТРОНЫ ЗАКОНЧИЛИСЬ" : pickupLabel;
        ctx.save();
        ctx.font = "bold 11px monospace";
        ctx.textBaseline = "top";
        const wide = snap(ctx.measureText(message).width) + 18;
        const y=picked && !empty && !s.reloading ? s.pickupItem==="rocket" ? 33 : 9 : hudTop-20;
        ctx.fillStyle = "rgba(26,23,16,.91)";
        ctx.fillRect(192-wide/2,y,wide,16);
        ctx.fillStyle = empty && !s.reloading ? "#eb8c69" : "#f4d369";
        ctx.textAlign = "center";
        ctx.fillText(message,192,y+3);
        ctx.restore();
      }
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
        const [pinX, pinY] = state.intro.time < timer.taxiDoorCloseAt ? [13, 206]
          : state.intro.time < timer.forcedDoorAt ? [23, 201] : state.intro.time < timer.climbAt ? [36, 197] : [46, 195];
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
        if (state.intro.hasKey) foyer.drawKey(ctx, 303, 197);
        if (state.intro.armed) {
          ctx.fillStyle = "#f3d37e";
          ctx.fillText(String(state.rounds).padStart(2, "0"), 344, 195);
        } else if (poses) {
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
      const actionLabel = state.action === "kick" || state.active && state.cue.weapon === "kick" ? "УДАР"
        : state.weapon === "hands" ? "КУЛАКИ" : "ПИСТОЛЕТ";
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

    return { ready, entranceGeometry, entranceSubjects, persistentWreck, drawWeapon, drawHud, drawPerfectWeapon, drawPerfectHud,
      perfectFoyer: (s, map) => perfectFoyer.scene(s, map), storySprites: () => perfectFoyer.sprites };
  }

  globalThis.ChumaOpening = { create };
})();
