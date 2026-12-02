(function () {
  "use strict";

  const clamp = value => Math.max(0, Math.min(1, value));
  const sweep = value => {
    const t = clamp(value);
    return t * t * (3 - 2 * t);
  };
  const lerp = (a, b, t) => a + (b - a) * t;

  function picture(width, height, paint) {
    const image = document.createElement("canvas");
    image.width = width;
    image.height = height;
    const ctx = image.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    paint(ctx);
    return image;
  }

  function spot(size, color, shadow) {
    return picture(size, size, ctx => {
      ctx.fillStyle = shadow;
      ctx.fillRect(1, 4, size - 2, size - 6);
      ctx.fillRect(3, 2, size - 5, size - 4);
      ctx.fillRect(5, 1, size - 7, 2);
      ctx.fillStyle = color;
      ctx.fillRect(2, 3, size - 5, size - 6);
      ctx.fillRect(3, 2, size - 6, 2);
    });
  }

  function wallStain() {
    return picture(63, 54, ctx => {
      const blocks = [[25,21,24,16],[22,25,29,8],[30,15,16,24],[28,19,21,14],[18,26,12,4],
        [42,12,4,10],[34,29,6,16],[48,18,8,3],[37,11,3,6],[24,18,5,4],[12,24,3,3],
        [18,13,3,2],[49,8,3,3],[57,22,3,2],[53,32,2,2],[46,38,3,6],[31,45,2,5],
        [35,7,2,3],[23,35,3,6],[44,33,3,10],[15,31,2,3],[27,38,2,5]];
      ctx.fillStyle = "#5e1825";
      for (const block of blocks) ctx.fillRect(...block);
      ctx.fillStyle = "#862733";
      for (const [x,y,w,h] of [[26,23,21,6],[34,18,11,13],[25,29,19,5],[40,14,4,7],[32,33,4,8],[15,25,4,2]]) {
        ctx.fillRect(x,y,w,h);
      }
    });
  }

  function pickupIcon(kind) {
    return picture(38, 17, ctx => {
      if (kind === "key") {
        ctx.fillStyle = "#463429";
        ctx.fillRect(2,3,14,11); ctx.fillRect(14,7,21,5);
        ctx.fillStyle = "#dabb67";
        ctx.fillRect(4,4,10,9); ctx.fillRect(13,8,21,3);
        ctx.fillRect(29,10,3,4); ctx.fillRect(24,10,3,3);
        ctx.fillStyle = "#372f29"; ctx.fillRect(7,6,4,4);
        ctx.fillStyle = "#f4db8e"; ctx.fillRect(5,4,7,1);
        return;
      }
      ctx.fillStyle = "#1a1b22";
      ctx.fillRect(3,2,32,7); ctx.fillRect(8,7,10,7); ctx.fillRect(18,6,5,5);
      ctx.fillStyle = "#4b525f";
      ctx.fillRect(4,3,29,4); ctx.fillRect(10,8,6,5);
      ctx.fillStyle = "#899198"; ctx.fillRect(5,3,25,1);
      ctx.fillStyle = "#687582"; ctx.fillRect(30,2,3,2); ctx.fillRect(19,8,2,2);
    });
  }

  function create(timer) {
    const keyArt = pickupIcon("key"), pistolArt = pickupIcon("pistol");
    const stain = wallStain();
    const droplets = [spot(10, "#ad333e", "#6e1d29"), spot(12, "#83242d", "#591725")];
    const neighborDown = new WeakMap();
    let poses, seated, remains, scraps;

    function prepare(grannyPoses) {
      poses = grannyPoses;
      seated = picture(76, 80, ctx => {
        const pose = poses[5];
        ctx.drawImage(pose, 0, 0, pose.width, 74, 2, 1, 72, 66);
        ctx.fillStyle = "#482f33";
        ctx.fillRect(23, 57, 34, 11); ctx.fillRect(22, 65, 12, 10); ctx.fillRect(44, 64, 13, 9);
        ctx.fillStyle = "#2a2029";
        ctx.fillRect(21, 73, 15, 5); ctx.fillRect(43, 72, 15, 5);
      });
      const body = poses[4];
      remains = picture(72, 39, ctx => {
        ctx.fillStyle = "#681428";
        ctx.fillRect(6, 21, 60, 10); ctx.fillRect(14, 14, 36, 20); ctx.fillRect(26, 10, 15, 27);
        ctx.drawImage(body, body.width * .26, 21, body.width * .45, 27, 19, 4, 33, 24);
        ctx.fillStyle = "#a62d35";
        ctx.fillRect(18, 19, 16, 5); ctx.fillRect(22, 24, 31, 7);
        ctx.fillRect(30, 13, 12, 4); ctx.fillRect(51, 26, 12, 3);
      });
      scraps = [0, 1, 2, 3].map(i => picture(16, 15, ctx => {
        ctx.drawImage(body, body.width * (.14 + i * .12), 21 + i * 11, body.width * .22, 14, 1, 0, 14, 13);
        ctx.fillStyle = i % 2 ? "#982733" : "#6f1c2a";
        ctx.fillRect(2, 7, 9 + i, 5); ctx.fillRect(5, 11, 6, 3);
      }));
    }

    function layDown(sprite) {
      return picture(94, 49, ctx => {
        ctx.translate(89, 2);
        ctx.rotate(Math.PI / 2);
        ctx.drawImage(sprite, 0, 0, 43, 84);
      });
    }

    function entryDoor(intro, entranceDoor, boxes) {
      const time = intro.time;
      if (intro.pressed) {
        const raise = sweep((time - intro.pressTime - .03) / .31);
        if (raise < 1) boxes.push({ ...entranceDoor, y: entranceDoor.y + entranceDoor.h * raise });
        return;
      }
      const age = time - timer.forcedDoorAt;
      if (age < 0) {
        boxes.push(entranceDoor);
        return;
      }
      const travel = sweep(age / .48);
      const lift = Math.max(0, age * 2.12 - 4.65 * age ** 2);
      const x = entranceDoor.x - travel * .57, z = entranceDoor.z + travel * 2.10;
      const y = entranceDoor.y + lift + .017;
      boxes.push({ ...entranceDoor, x, y, z, hingeX: x + entranceDoor.w / 2, hingeZ: z,
        tiltX: 1.52 * sweep(age / .44), pivotY: y, pivotZ: z, yaw: -.38 * travel });
      if (age > .51) return;
      for (let i = 0; i < 10; i++) {
        const drift = age * (1.3 + i % 4 * .37);
        boxes.push({ x: -.69 + i * .112 + (i % 3 - 1) * drift * .52,
          y: Math.max(.331, .54 + i * .11 + age * (.9 + i % 3) - age ** 2 * 5.2),
          z: -1.02 + drift, w: .047 + i % 3 * .029, h: .052, d: .063,
          yaw: age * (3 + i % 4), material: i % 2 ? "wood" : "metal", shade: .78 });
      }
    }

    function geometry(intro, map, boxes) {
      const { time, pressed } = intro;
      const { foyer } = map;
      entryDoor(intro, map.entranceDoor, boxes);
      boxes.push({ glazing: true, material: "glass", points: foyer.window });
      const open = sweep((time - timer.elevatorOpenAt) / .36);
      const tug = intro.liftStatus === "trying" ? Math.sin(Math.PI * intro.liftTryAge / timer.liftPull) : 0;
      const stairOpen = pressed ? 0 : sweep((time - timer.ambushAt + .17) / .20);
      globalThis.ChumaPerfectLift.drawFoyerFacade(map, boxes, {
        opening: .617 * open + .038 * tug, stairOpen, signal: open > 0 ? 'green' : undefined,
      });
      if (!pressed && time >= timer.corpseAt) {
        const spread = .66 + .34 * sweep((time - timer.corpseAt) / 1.4);
        const { start, end, base, top, count } = foyer.stair;
        const treads = [[start, base + (top - base) / count, .73, .17],
          [start + (end - start) / count, foyer.corpse.y, .62, .18],
          [start - .17, base, .76, .13], [start - .34, base, .61, .14],
          [start - .48, base, .37, .13], [start + 2 * (end - start) / count, base + 3*(top-base)/count, .56, .13]];
        treads.forEach(([z,y,w,d], i) => {
          const left = foyer.corpse.x - w * spread / 2 + (i % 3 - 1) * .065;
          boxes.push({ x: left, y: y+.012, z, w: w * spread, h: .007, d, material: "burgundy", shade: 1.37 });
          for (let l=0; l<4; l++) {
            const offset = (l + .15) * w * spread / 4.5;
            boxes.push({ x: left + offset, y: y+.021, z: z - .028 + (l % 2) * .036, w: w * (.12 + (l % 3) * .10),
              h: .007, d: d * (.59 + (l % 3) * .14), material: "burgundy", shade: 1.57 + (l % 2) * .30 });
          }
        });
      }
    }

    function burstAtStairs(drawn, age, corpse) {
      for (let i=0; i<31; i++) {
        const life = .31 + (i % 8) * .052;
        if (age >= life) continue;
        const angle = i * 2.4;
        const x = Math.sin(angle) * age * (1.1 + (i % 4) * .82);
        const z = 1.95 + age * (2.7 + (i % 6) * .50);
        const y = Math.max(.39, 1.32 + age * (1.1 + (i % 5) * .62) - 6.3 * age ** 2);
        const size = i < 7 ? .16 + (i % 3) * .055 : .043 + (i % 4) * .023;
        drawn.push({ x, y, z, image: i < 7 ? scraps[i % 4] : droplets[i % 2], width: size, height: size,
          tiltX: age * (2 + (i % 4)) });
      }
      if (age >= .38) {
        for (const [x,z,y,i] of [[-.24,-.17,-.19,0],[.28,-.15,-.19,1],[-.16,.11,0,3],[.22,-.28,-.38,2]]) {
          drawn.push({ x:corpse.x+x, y:corpse.y+y, z:corpse.z+z, image:scraps[i],
            width:.15+i*.016, height:.10, sideX:1, sideZ:0 });
        }
      }
    }

    function splatter(drawn, age, origin) {
      if (age < 0 || age > .72) return;
      for (let i=0; i<36; i++) {
        const angle = i * 2.4;
        const speed = 1.15 + i % 6 * .68;
        const size = .024 + i % 5 * .023;
        const x = origin.x - (.06 + age * speed);
        const y = Math.max(.34, origin.y + Math.sin(angle) * (.16 + age * speed) - age ** 2 * 4.5);
        const z = origin.z + Math.cos(angle) * (.18 + age * speed * .74);
        drawn.push({ x,y,z,image:droplets[i % 2],width:size,height:size * .86 });
      }
    }

    function granny(drawn, intro, map, reducedMotion) {
      const { time, pressed } = intro;
      const { foyer } = map;
      if (pressed) {
        if (time < timer.grannyKickAt) {
          drawn.push({ ...foyer.seat, image: seated, shade: .94 });
          return;
        }
        if (time < timer.grannyWallAt) {
          const flight = clamp((time - timer.grannyKickAt) / (timer.grannyWallAt - timer.grannyKickAt));
          const eased = 1 - (1 - flight) ** 2;
          drawn.push({ image: poses[4], x: lerp(foyer.seat.x, foyer.wallImpact.x - .10, eased),
            z: lerp(foyer.seat.z, foyer.wallImpact.z, flight), y: .49 + .45 * Math.sin(flight * Math.PI),
            height: 1.35, width: .87, tiltX: flight * .48, shade: .91 });
          return;
        }
        drawn.push({ image: stain, x: foyer.wallImpact.x, y: .54, z: foyer.wallImpact.z,
          sideX: 0, sideZ: -1, width: 1.32, height: 1.25, shade: .92 });
        splatter(drawn, time - timer.grannyWallAt, foyer.wallImpact);
        return;
      }
      if (time < timer.ambushAt) return;
      const impact = timer.counterAt + .15;
      if (time >= impact) {
        burstAtStairs(drawn, time - impact, foyer.corpse);
        if (time >= timer.corpseAt) {
          drawn.push({ ...foyer.corpse, image: remains, width: .57, height: .24, sideX: 1, sideZ: 0, shade: .95 });
        }
        return;
      }
      const run = sweep((time - timer.ambushAt) / (timer.strikeAt - timer.ambushAt - .11));
      const swinging = time >= timer.strikeAt - .13 && time <= timer.strikeAt + .18;
      const image = poses[swinging ? 3 : run < .98 ? 1 + Math.floor(time * 16) % 2 : 2];
      const y = lerp(.82, .32, run) + (reducedMotion || swinging || run > .98 ? 0 : .065 * Math.abs(Math.sin(time * 29)));
      const height = swinging ? 1.73 : 1.68;
      drawn.push({ x:lerp(foyer.corpse.x, .06, sweep((run-.40)/.52)), y, z:lerp(3.66, 1.82, run),
        width:height*image.width/image.height,
        height, image, shade: .98 });
    }

    function subjects(drawn, state, map, art, reducedMotion) {
      const intro = state.intro;
      const { time, prompt, liftStatus, neighborHitAt, hasKey, armed } = intro;
      const { foyer } = map;
      granny(drawn, intro, map, reducedMotion);
      if (time < timer.forcedDoorAt + .31) {
        const reaching = intro.pressed && time - intro.pressTime < .33;
        drawn.push({ ...map.targets[1], image: art.sprite(intro.pressed ? "doorSwitchActive" : "doorSwitch"),
          sideX: 1, sideZ: 0, primary: prompt === "intercom" || reaching });
      }
      if (time >= timer.climbAt) {
        drawn.push({ ...foyer.lift, image: art.sprite(liftStatus === "open" ? "doorSwitchActive" : "doorSwitch"),
          sideX: 1, sideZ: 0, primary: prompt === "lift" || liftStatus !== null });
      }
      const taking = state.action === "pickup" && state.progress < .40;
      if (!hasKey || taking && state.item === "elevator-key") {
        drawn.push({ ...foyer.key, image: keyArt, primary: prompt === "key" });
      }
      if (!armed || taking && state.item === "pistol") {
        drawn.push({ ...foyer.pistol, image: pistolArt, primary: prompt === "pistol" });
      }
      if (time < timer.neighborAt) return;
      const image = art.sprite("neighbor");
      if (neighborHitAt !== null) {
        const fall = sweep((time - neighborHitAt) / .35);
        if (fall >= 1 && !neighborDown.has(image)) neighborDown.set(image, layDown(image));
        drawn.push({ image: fall >= 1 ? neighborDown.get(image) : image,
          x: .27 - fall * .74, y: .32, z: 2.97 + fall * .28,
          width: .77 + fall * .35, height: 1.62 - fall * 1.12, tiltX: fall >= 1 ? 0 : fall * .73, shade: .9 });
        return;
      }
      const approach = sweep((time - timer.neighborAt) / .49);
      const flee = sweep((time - timer.neighborUntil) / .39);
      if (flee >= 1) return;
      drawn.push({ x: lerp(-1.02, .24, approach) - flee * 1.24,
        y: .32 + .028 * Math.abs(Math.sin(time * 27)), z: lerp(3.37, 2.97, approach) + flee * 1.8,
        image, width: .75, height: 1.69, shade: .96, primary: prompt === "neighbor" });
    }

    function drawPickup(ctx, item, x, y, scale) {
      const image = item === "pistol" ? pistolArt : keyArt;
      const width = (item === "pistol" ? 58 : 38) * scale;
      ctx.drawImage(image, Math.round(x - width * .50), Math.round(y - width * .24), width, width * .45);
    }

    function drawKey(ctx, x, y) {
      ctx.drawImage(keyArt, x, y, 26, 12);
    }

    return { prepare, geometry, subjects, drawPickup, drawKey };
  }

  globalThis.ChumaFoyer = { create };
})();
