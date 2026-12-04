
(function () {
  "use strict";

  const clamp = value => Math.max(0, Math.min(1, value));
  const sweep = value => {
    const p = clamp(value);
    return p * p * (3 - 2 * p);
  };
  const lerp = (a, b, p) => a + (b - a) * p;
  const cupboard = "Консьержка", lobby = "Подъезд";
  const { phases, interactionTiming } = globalThis.ChumaPerfect;
  const { toMusic } = globalThis.ChumaKobaCues;
  const liftCheckAt = phases.find(phase => phase.id === "redLift").scripted[0];
  const liftCheckMusicTime = toMusic(liftCheckAt);
  const kickPhase = phases.find(phase => phase.id === "foyerKick");
  const kickArrival = (kickPhase.scripted[0] - kickPhase.start) / (kickPhase.end - kickPhase.start);
  const demonPhase = phases.find(phase => phase.id === "demonFight");
  const demonFightLength = demonPhase.end - demonPhase.start;
  const cardPhase = phases.find(phase => phase.id === "cardPickup");
  const demonStrikeAt = (demonPhase.attackAt - demonPhase.start) / demonFightLength;
  // Four poses at 133 ms and a 67 ms hit pose follow the assault trooper cadence in the atlas.
  const demonStepFrame = 2/15;
  const demonHitFrame = 1/15;
  const demonLandAt = .65;
  const { hallEast, officeFloor, streetWindow, windowStrike, pistol } = globalThis.ChumaMap.foyer;
  const floorY = officeFloor + .025;
  const demon = { x:6.44, y:floorY, z:2.06 };
  const deskEye = { x:lerp(pistol.x,demon.x,.57), z:lerp(pistol.z,demon.z,.57) };
  const revealYaw = Math.atan2(demon.x - deskEye.x, demon.z - deskEye.z);
  const deskYaw = revealYaw - Math.PI;
  const demonFlinches = [
    { side:0, lift:0, tilt:0 },
    { side:-.27, lift:.02, tilt:.31 },
    { side:.22, lift:.13, tilt:-.53 },
    { side:.20, lift:0, tilt:.25 },
  ];

  const paths = {
    foyerKick: [
      [0, .07, 1.87, -.57, -.018, -.04, lobby],
      [.23, .20, 1.87, -.41, .06, -.22, lobby],
      [.45, .31, 1.87, -.32, .39, -.13, lobby],
      [.64, .48, 1.87, -.23, .48, -.10, lobby],
      [1, 1.62, 1.87, .60, 1.48, -.10, lobby],
    ],
    kickFollow: [
      [0, 1.62, 1.87, .60, 1.48, -.10, lobby],
      [.16, 1.67, 1.87, .61, 1.48, -.05, lobby],
      [.46, 2.80, 1.87, .67, 1.44, -.045, cupboard],
      [.67, 3.47, 1.87, .71, 1.28, -.085, cupboard],
      [1, 3.40, 1.87, .74, 1.24, -.23, cupboard],
    ],
    kickExit: [
      [0, 3.40, 1.87, .74, 1.24, -.23, cupboard],
      [.42, 2.24, 1.87, .75, .61, -.11, lobby],
      [1, .29, 1.87, .80, -.05, -.06, lobby],
    ],
    redLift: [
      [0, .29, 1.87, .80, -.05, -.06, lobby],
      [.20, .09, 1.87, 1.38, -.053, -.07, lobby],
      [.40, .12, 1.87, 1.96, .14, -.055, lobby],
      [.69, .12, 1.87, 1.96, .14, -.055, lobby],
      [1, .42, 1.87, 1.64, 1.93, -.10, lobby],
    ],
    pistol: [
      [0, .42, 1.87, 1.64, 1.93, -.10, lobby],
      [.25, 2.27, 1.87, .64, 1.60, -.07, lobby],
      [.44, 3.39, 1.87, .47, .87, -.28, cupboard],
      [.56, 4.76, 1.87, .10, -.10, -.092, cupboard],
      [.63, 4.76, 1.87, .10, -.10, -.092, cupboard],
      [.79, deskEye.x, 1.87, deskEye.z, deskYaw, -.48, cupboard],
      [1, deskEye.x, 1.87, deskEye.z, deskYaw, -.48, cupboard],
    ],
    reform: [
      [0, deskEye.x, 1.87, deskEye.z, deskYaw, -.48, cupboard],
      [.13, deskEye.x, 1.87, deskEye.z, deskYaw, -.48, cupboard],
      [.52, deskEye.x, 1.87, deskEye.z, revealYaw, -.17, cupboard],
      [.67, deskEye.x, 1.87, deskEye.z, revealYaw, -.11, cupboard],
      [1, 4.83, 1.87, 2.02, 1.55, -.13, cupboard],
    ],
    demonFight: [
      [0, 4.83, 1.87, 2.02, 1.55, -.13, cupboard],
      [.27, 3.86, 1.87, 1.68, 1.31, -.13, cupboard],
      [1, 3.86, 1.87, 1.68, 1.31, -.13, cupboard],
    ],
  };

  function travel(points, progress) {
    const end = points.findIndex(point => point[0] > progress);
    const i = end < 0 ? points.length - 1 : Math.max(1, end);
    const a = points[i - 1], b = points[i];
    const p = sweep((progress - a[0]) / (b[0] - a[0]));
    return {
      x: lerp(a[1], b[1], p), y: lerp(a[2], b[2], p), z: lerp(a[3], b[3], p),
      yaw: lerp(a[4], b[4], p), pitch: lerp(a[5], b[5], p), zone: p < .55 ? a[6] : b[6],
      motion: Math.min(1, Math.hypot(a[1] - b[1], a[3] - b[3])), dusk: 0,
    };
  }

  function lookAt(camera, aim, amount = 1) {
    const dx = aim.x - camera.x, dy = aim.y - camera.y, dz = aim.z - camera.z;
    const turn = Math.atan2(dx, dz) - camera.yaw;
    camera.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * amount;
    camera.pitch = lerp(camera.pitch, Math.atan2(dy, Math.hypot(dx, dz)), amount);
    return camera;
  }

  function followHallFloor(camera, steps) {
    const descent = sweep((camera.z+.57)/.21);
    const climb = sweep((camera.z - steps.start) / (steps.end - steps.start));
    const office = sweep((camera.x-hallEast+.26)/.52);
    camera.y -= (steps.top - steps.base) * lerp(descent*(1-climb),1,office);
  }

  function demonPosition(progress, strikeProgress) {
    const close = clamp(progress / strikeProgress);
    const rush = sweep((progress - strikeProgress) * demonFightLength / .19 + 1);
    const pace = Math.min(progress, strikeProgress) * demonFightLength * Math.PI * 3.7;
    const stride = .054 * Math.sin(pace) * sweep(progress/.10);
    return {
      x:demon.x - (1.11 + .16 * close) * close - .39 * rush + stride*.36,
      y:demon.y,
      z:demon.z + .59 * close + .12 * rush + stride,
    };
  }

  function fightCamera(progress, target, attackAge = Infinity) {
    const camera = travel(paths.demonFight, progress);
    const shudder = 1 - sweep(attackAge / .35);
    camera.x -= .22 * shudder;
    camera.z += .11 * shudder;
    camera.y -= .09 * shudder;
    lookAt(camera, target, sweep(progress/.19));
    camera.pitch += .12 * shudder;
    camera.roll = .082 * shudder * Math.cos(Math.min(attackAge, .35) * 16);
    return camera;
  }

  function cardPosition(origin) {
    return { x:origin.x-.67, y:floorY+.014, z:origin.z-.36 };
  }

  function cardCenter(card,age=0) {
    return { x:card.x+.025, y:card.y+.082, z:card.z };
  }

  function leadToCard(s, card, corpse, now, deathTime) {
    const age = now - deathTime;
    const initial = fightCamera(s.demonDeathProgress ?? 1, { ...corpse, y:corpse.y+1.02 }, s.demonAttackAge);
    const aim = cardCenter(card,age-.27);
    const approach = sweep((age-demonLandAt)/Math.max(.15, cardPhase.scripted[0]-deathTime-demonLandAt));
    const setback = .50*sweep(age/.22);
    const camera = {
      ...initial,
      x:lerp(initial.x-setback*Math.sin(initial.yaw), Math.max(hallEast+.32,card.x-.74), approach),
      y:lerp(initial.y, 1.68, approach),
      z:lerp(initial.z-setback*Math.cos(initial.yaw), Math.min(2.38,card.z-.50), approach),
      motion:Math.sin(approach*Math.PI)*.52,
      fov:64+8*sweep(age/.14)*(1-sweep((age-demonLandAt)/.26)),
    };
    const drop = sweep((age-.25)/(demonLandAt-.25));
    lookAt(camera, { x:lerp(corpse.x+.57*drop,aim.x,approach),
      y:lerp(corpse.y+lerp(1.02,.16,drop),aim.y,approach),
      z:lerp(corpse.z-.05*drop,aim.z,approach) }, sweep(age/.22));
    const leaveAt = interactionTiming["card-pickup"].contact+.20;
    if (s.id !== "cardPickup" || s.actionAge <= leaveAt || !s.hits) return camera;
    const turn = (s.actionAge-leaveAt)/(s.actionAge+s.remaining-leaveAt);
    return travel([
      [0, camera.x, camera.y, camera.z, camera.yaw, camera.pitch, cupboard],
      [.55, hallEast+.45, 1.87, .71, 4.55, -.13, cupboard],
      [1, hallEast-.54, 1.87, .71, 2 * Math.PI - 1.20, -.01, lobby],
    ], turn);
  }

  function create(conciergeSheet, demonSheet, deskPistol,cards) {
    const sprites = globalThis.ChumaPerfectActors.create(conciergeSheet, demonSheet,cards);
    const { demonSize, neighborSize, demonCorpse } = sprites;
    const neighborCorpse = globalThis.ChumaCorpse.create(sprites.neighborFallen, { neighbor:true, thicknessScale:.61 });
    const redDiode = document.createElement("canvas");
    redDiode.width = redDiode.height = 16;
    const diodePaint = redDiode.getContext("2d");
    diodePaint.fillStyle = "rgba(255, 31, 25, .17)";
    diodePaint.fillRect(0, 3, 16, 10);
    diodePaint.fillRect(3, 0, 10, 16);
    diodePaint.fillStyle = "rgba(255, 29, 22, .51)";
    diodePaint.fillRect(3, 3, 10, 10);
    diodePaint.fillStyle = "#ff332b";
    diodePaint.fillRect(4, 5, 8, 6);
    diodePaint.fillStyle = "#ff9983";
    diodePaint.fillRect(5, 5, 5, 2);
    const entrance = { x:hallEast+.065, y:officeFloor, z:.67 };
    const impact = { x:windowStrike.x-.085, y:.54, z:windowStrike.z };
    const landing = { x:6.23, z:1.04 };

    const shatterTime = globalThis.ChumaStreet?.windowBreakAge ?? .62;
    const slideStart = shatterTime+.05;
    const onFloor = .96;
    const foldedAt = 1.145;
    const watchEnd = 1.14;
    const lookAway = 1.16;

    function kickCamera(s) {
      if (!s.hits) return travel(paths.foyerKick, clamp(s.progress/kickArrival));
      if (s.actionAge <= lookAway) return travel(paths.kickFollow, clamp(s.actionAge/watchEnd));
      const turn = (s.actionAge-lookAway) / (s.actionAge+s.remaining-lookAway);
      return travel(paths.kickExit, clamp(turn));
    }

    function drawKickedNeighbor(subjects, age, yaw) {
      if (age < shatterTime) {
        const flight = clamp((age-.09)/(shatterTime-.09));
        const forward = 1 - (1-flight)**1.23;
        const turn = lerp(-yaw, -Math.PI/2, sweep((flight-.25)/.75));
        const image = age < .09 ? sprites.neighborSwing : age < .20 ? sprites.neighborHit : sprites.neighborAir;
        const tilt = .24 * sweep(flight/.32);
        subjects.push({ ...neighborSize, image,
          x:lerp(entrance.x,impact.x,forward), y:lerp(entrance.y,impact.y,flight)+.49*Math.sin(flight*Math.PI),
          z:lerp(entrance.z,impact.z,forward), sideX:Math.cos(turn), sideZ:Math.sin(turn),
          rise:{ x:-Math.sin(tilt), y:Math.cos(tilt), z:0 } });
        return;
      }
      if (age >= foldedAt) {
        const turn = Math.PI-.29;
        neighborCorpse.draw(subjects, {
          ...neighborSize, ...landing, y:floorY+.01, sideX:Math.cos(turn), sideZ:Math.sin(turn),
          rise:{ x:Math.sin(turn), y:0, z:-Math.cos(turn) }, shade:.91,
        });
        return;
      }
      const slide = sweep((age-slideStart)/(onFloor-slideStart));
      const pose = { ...neighborSize, x:lerp(impact.x,landing.x,slide),
        y:lerp(impact.y,floorY,slide), z:lerp(impact.z,landing.z,slide),
        tiltX:.16+.12*slide, shade:.95 };
      const image = age < slideStart ? sprites.neighborAir : slide < .67 ? sprites.neighborKneel : sprites.neighborSlumped;
      subjects.push({ ...pose, image });
    }

    function windowEffects(s, pane, boxes, subjects) {
      const age = s.foyerKickAge ?? (s.id === "foyerKick" && s.hits ? s.actionAge : -Infinity);
      if (!Number.isFinite(age) || age < shatterTime) boxes.push({ glazing:true, material:"glass", points:pane });
      if (!Number.isFinite(age)) return;
      const { x, near, far, bottom, top } = streetWindow;
      if (age >= shatterTime) {
        subjects.push({ image:sprites.windowRim, x:x-.015, y:bottom, z:(near+far)/2,
          width:far-near, height:top-bottom, sideX:0, sideZ:1 });
      }
      if (age >= shatterTime+.24) {
        for (let i=0; i<7; i++) {
          subjects.push({ image:sprites.shards[i%3], x:x-.32-i%3*.17, y:floorY+i%3*.006,
            z:near+.22+i*.27, width:.11+i%2*.035, height:.13, sideX:0, sideZ:1,
            rise:{x:-.98,y:.15,z:0}, shade:.86 });
        }
      }

      const glassAge = age-shatterTime;
      if (glassAge < 0 || glassAge > .54) return;
      for (let i=0; i<24; i++) {
        const angle = i*2.4;
        const burst = .09+glassAge*(.84+i%6*.36);
        const inward = i%3 ? 1 : -1;
        const size = (.115+i%5*.024)*(1-glassAge*.65);
        const z = lerp(windowStrike.z,near+(far-near)*(i%9)/8,.23) + Math.cos(angle)*burst;
        const y = windowStrike.y + Math.sin(angle)*burst - 3.8*glassAge**2 + (i%4-.6)*.052;
        const spin = angle+glassAge*(4+i%5);
        subjects.push({ image:sprites.shards[i%3], x:x-inward*(.04+glassAge*(.65+i%7*.30)), y:Math.max(floorY,y),
          z, width:size, height:size*(.76+i%3*.17),
          sideX:Math.cos(spin), sideZ:Math.sin(spin), tiltX:spin*.31, shade:1.15-glassAge*.67 });
      }
    }

    function kickSpray(drawn, age, origin) {
      if (age < 0 || age > .64) return;
      for (let i=0; i<22; i++) {
        const angle = 2.4 * i;
        const scatter = age * (1.3 + i % 4 * .76);
        const size = .055 + .016 * (i % 5);
        drawn.push({
          image: sprites.drops[i % sprites.drops.length],
          x: origin.x - scatter,
          y: Math.max(floorY, origin.y + Math.sin(angle) * (.17 + scatter) - 2.8 * age ** 2),
          z: origin.z + Math.cos(angle) * (.12 + scatter),
          width: size, height: size * 1.12, tiltX: age * 3,
        });
      }
    }

    function demonSpray(drawn, age, origin, yaw) {
      if (age < 0 || age > .47) return;
      const sin = Math.sin(yaw), cos = Math.cos(yaw);
      for (const dir of [-1, 1]) {
        for (let i=0; i<10; i++) {
          const scatter = dir * (.12 + i % 3 * .077 + age * (2.35 + i % 5 * .65));
          const depth = .135 + age * (1.34 + i % 4 * .30);
          const size = (.075 + .021 * (i % 5)) * (1 - age * 1.22);
          const lift = (i % 7 - 2) * (.034 + age * .28) + age * .5;
          drawn.push({
            image:sprites.drops[i % sprites.drops.length],
            x:origin.x + cos*scatter - sin*depth,
            y:Math.max(floorY, origin.y + lift - 3.4 * age ** 2),
            z:Math.max(-.99, origin.z - sin*scatter - cos*depth),
            width:size, height:size*1.22, tiltX:age*3, shade:1.27-age*.8,
          });
        }
      }
    }

    function fallenDemon(position) {
      return { ...position, ...demonSize, y:position.y+.01, x:position.x-.16, z:Math.min(2.62,position.z-.09),
        sideX:0, sideZ:-1, rise:{ x:1, y:0, z:0 } };
    }

    function drawDroppedCard(subjects, origin, card, age) {
      if (age < 0) return;
      const fall = clamp(age/.40);
      const drift = sweep(fall);
      const bounce = clamp((age-.40)/.20);
      const idle=sweep((age-.45)/.24);
      const spin = 2.042 + (1-drift)*3.1 + idle*.78*Math.sin(age*4.8);
      const tilt = lerp(.24,1.24,drift)-idle*.48;
      const back=Math.cos(spin-2.042)<0;
      subjects.push({ image:back ? sprites.cardBack : sprites.card, width:.32, height:.182, shade:1.24,
        x:lerp(origin.x-.26,card.x,drift),
        y:lerp(origin.y+.93,card.y,fall*fall)+.066*Math.sin(Math.PI*bounce),
        z:lerp(origin.z+.16,card.z,drift),
        sideX:Math.cos(spin), sideZ:-Math.sin(spin),
        rise:{ x:Math.sin(spin)*Math.sin(tilt), y:Math.cos(tilt), z:Math.cos(spin)*Math.sin(tilt) } });
    }

    function fight(s, subjects, strikeProgress, deathPosition) {
      const fall = deathPosition ? sweep((s.actionAge-.12)/(demonLandAt-.12)) : 0;
      const flinch = demonFlinches[s.hits] ?? demonFlinches[0];
      const recoil = 1 - sweep((s.actionAge-demonHitFrame)/.17);
      const strikeAge = (s.progress - strikeProgress) * demonFightLength;
      const windup = strikeAge >= -.43 && strikeAge < 0;
      const swipe = s.demonAttackAge < .16;
      const lurch = windup ? sweep((strikeAge+.43)/.28) : 0;
      const impact = swipe ? 1 - sweep(s.demonAttackAge / .26) : 0;
      const position = deathPosition ?? demonPosition(s.progress, strikeProgress);
      const target = { ...position, y:position.y+lerp(1.02,.42,fall)+.10*lurch };
      const card = deathPosition ? cardPosition(position) : null;
      const now = demonPhase.start+s.progress*demonFightLength;
      const deathTime = demonPhase.start+s.demonDeathProgress*demonFightLength;
      const camera = deathPosition ? leadToCard(s, card, position, now, deathTime)
        : fightCamera(s.progress, target, s.demonAttackAge);
      const side = flinch.side * recoil;
      let aim;
      if (deathPosition) {
        const body = fallenDemon(position);
        if (s.foyerDemonBurst) {
          demonSpray(subjects,s.actionAge,{...position,y:position.y+1.04},camera.yaw);
          demonSpray(subjects,s.actionAge-.047,{...position,y:position.y+.54},camera.yaw+Math.PI);
        } else if (s.actionAge >= demonLandAt) {
          demonCorpse.draw(subjects, body);
        } else if (s.actionAge < .26) {
          const impact = s.actionAge < .112;
          subjects.push({ ...position, ...demonSize, image:impact ? sprites.hurt : sprites.kneel,
            height:demonSize.height*(impact ? 1 : .91), shade:impact ? 1.14 : .98,
            tiltX:impact ? -.13 : .09 });
        } else {
          const landing = s.actionAge >= .48;
          const turn = lerp(-camera.yaw, -Math.PI/2, landing ? fall : fall*.57);
          const sideX = Math.cos(turn), sideZ = Math.sin(turn);
          const tilt = landing ? lerp(.55,Math.PI/2,fall) : .20+fall*.36;
          const pose = {
            ...position, ...demonSize, x:lerp(position.x,body.x,fall),
            y:lerp(position.y+.04,body.y,fall), z:lerp(position.z,body.z,fall),
            height:demonSize.height*(landing ? 1 : .91),
            sideX, sideZ, rise:{ x:-sideZ*Math.sin(tilt), y:Math.cos(tilt), z:sideX*Math.sin(tilt) },
          };
          subjects.push({ ...pose, image:landing ? sprites.fallen : sprites.falling });
        }
        drawDroppedCard(subjects, position, card, now-deathTime-.27);
      } else {
        const walkTime = s.progress * demonFightLength;
        const walkFrame = Math.floor(walkTime/demonStepFrame) % sprites.walk.length;
        const hurt = s.hits > 0 && !s.lastShotStrayed && s.actionAge < demonHitFrame;
        const recovering = s.hits > 0 && s.actionAge < demonHitFrame+.105;
        let image = sprites.walk[walkFrame];
        if (hurt) image = sprites.hurt;
        else if (swipe) image = sprites.swipe;
        else if (windup && strikeAge >= -.30) image = sprites.windup;
        else if (recovering) image = sprites.walk[(walkFrame+1)%sprites.walk.length];
        else if (strikeAge >= -.43) image = sprites.demon;
        const retreat = recoil * (s.hits ? .13 : 0);
        const pose = {
          ...position, ...demonSize, image,
          x:position.x + side*Math.cos(camera.yaw)+retreat*Math.sin(camera.yaw),
          z:position.z - side*Math.sin(camera.yaw)+retreat*Math.cos(camera.yaw),
          y:position.y + flinch.lift*recoil + .08*lurch,
          tiltX:flinch.tilt*recoil - .14*lurch + .31*impact,
          shade:hurt ? 1.17 : 1,
        };
        subjects.push(pose);
        aim = { x:pose.x, y:pose.y+pose.height*.52, z:pose.z };
      }
      for (const [index, wound] of (s.demonWounds ?? []).entries()) {
        const origin = demonPosition(wound.progress, strikeProgress);
        const firingCamera = travel(paths.demonFight, wound.progress);
        const yaw = Math.atan2(origin.x-firingCamera.x, origin.z-firingCamera.z);
        demonSpray(subjects, wound.age, { ...origin, y:origin.y + (index === 2 ? .93 : 1.18) }, yaw);
      }
      return { camera, aim };
    }

    function scene(s, map) {
      const { foyer } = map;
      const boxes = [];
      const subjects = [];
      const strikeProgress = s.demonStrikeProgress ?? demonStrikeAt;
      const deathPosition = s.demonDeathProgress == null ? null : demonPosition(s.demonDeathProgress, strikeProgress);
      let camera, aim, notice, screenBlood = 0;
      if (s.id === "demonFight") {
        ({ camera, aim } = fight(s, subjects, strikeProgress, deathPosition));
      } else if (s.id === "cardPickup") {
        const center = deathPosition ?? demon;
        const card = cardPosition(center);
        const now = cardPhase.start+s.progress*(cardPhase.end-cardPhase.start);
        const deathTime = demonPhase.start+(s.demonDeathProgress ?? 1)*demonFightLength;
        camera = leadToCard(s, card, center, now, deathTime);
        if (!s.foyerDemonBurst) demonCorpse.draw(subjects, fallenDemon(center));
        aim = cardCenter(card,now-deathTime-.27);
        if (!s.card) drawDroppedCard(subjects, center, card, now-deathTime-.27);
      } else {
        camera = s.id === "foyerKick" ? kickCamera(s) : travel(paths[s.id], s.progress);
      }
      followHallFloor(camera, foyer.hallSteps);
      windowEffects(s, foyer.window, boxes, subjects);
      globalThis.ChumaPerfectLift.drawFoyerFacade(map, boxes);

      const kicking = s.id === "foyerKick";
      if (kicking && !s.hits) {
        const approach = s.progress / kickArrival;
        const wide = sweep(approach/.20) * (1-sweep((approach-.67)/.33));
        camera.fov = 64 + 13 * wide;
        const image = s.neighborStrikeAge<.30 ? sprites.neighborSwing
          : approach < .54 ? sprites.standing : approach < .76 ? sprites.neighborReady
          : approach < .934 ? sprites.neighborWindup : sprites.neighborSwing;
        subjects.push({ ...entrance, image, ...sprites.neighborSize, tiltX:-.16*sweep((approach-.77)/.23) });
        aim = { ...entrance, y:1.32 };
      } else if (kicking) {
        drawKickedNeighbor(subjects, s.actionAge, camera.yaw);
      }

      if (!kicking || s.hits && s.actionAge >= shatterTime) {
        const dark = s.id === "reform" ? 1 - s.progress * .66 : 1;
        subjects.push({ x:streetWindow.x-.021, y:floorY, z:windowStrike.z, image:sprites.stain, sideX:0, sideZ:1,
          width:1.2, height:.91, shade:.55 + dark * .45 });
        const smear = kicking ? sweep((s.actionAge-slideStart)/(onFloor-slideStart)) : 1;
        if (smear > 0) {
          for (const [offset,w,h] of [[-.31,.062,.46],[-.12,.084,.73],[.02,.105,.87],[.19,.043,.55]]) {
            boxes.push({ x:streetWindow.x-.019, y:streetWindow.bottom-h*smear, z:windowStrike.z+offset,
              w:.009, h:h*smear, d:w,
              material:"burgundy", shade:1.36 * dark });
          }
        }
        if (smear > .80) {
          const spread = .47+.53*sweep((smear-.80)/.20);
          boxes.push({ x:landing.x-.28, y:officeFloor+.009, z:landing.z+.19, w:.92*spread, h:.009, d:.63,
            material:"burgundy", shade:1.65*dark },
          { x:landing.x-.15, y:officeFloor+.014, z:landing.z+.51, w:.64*spread, h:.008, d:.82,
            material:"burgundy", shade:1.76*dark });
        }
        if (kicking) kickSpray(subjects, s.actionAge-shatterTime, windowStrike);
        if (s.id === "redLift" || s.id === "pistol" || s.id === "reform" && s.progress < .48) {
          drawKickedNeighbor(subjects, foldedAt);
        }
      }

      if (s.id === "redLift") {
        aim = foyer.liftReader;
        if (s.hits) {
          const age = toMusic(liftCheckAt + s.actionAge) - liftCheckMusicTime;
          notice = age < .80;
          // Match the two attacks in chuma-lift-locked.wav on the audio clock.
          if (age < .102 || (age >= .155 && age < .280)) {
            subjects.push({ ...aim, y:aim.y-.037, z:aim.z-.014, image:redDiode,
              width:.14, height:.13, sideX:1, sideZ:0 });
          }
        }
      }
      if (s.id === "pistol") {
        const wide = sweep((s.progress-.41)/.13) * (1-sweep((s.progress-.63)/.16));
        camera.fov = 64 + 16 * wide;
        aim = { x:foyer.pistol.x, y:foyer.pistol.y+.034, z:foyer.pistol.z };
        if (!s.armed) {
          subjects.push({ ...aim, image:deskPistol, width:.41, height:.23,
            sideX:1, sideZ:0, rise:{ x:0, y:.24, z:1 }, shade:1.20 });
        }
      }
      if (s.id === "reform") {
        if (s.progress > .49) aim = { ...demon, y:demon.y+.81 };
        if (s.progress > .33) {
          subjects.push({ ...demon, ...demonSize, image:sprites.assembling(sweep((s.progress-.33)/.67)), shade:1.04 });
        }
        const burstAge = (s.progress-.07) * 1.64;
        kickSpray(subjects, burstAge, { ...demon, y:.80 });
        screenBlood = .51 * sweep((s.progress-.16)/.12) * (1-sweep((s.progress-.35)/.31));
        for (let i=0; i<13; i++) {
          const phase = (s.progress + i/13) % 1;
          const radius = (1-phase) * (.33+.045*i);
          subjects.push({ image:sprites.drops[i%sprites.drops.length], x:demon.x+Math.sin(i*2.4+phase*6)*radius,
            y:floorY+phase*(.31+s.progress*1.41), z:demon.z+Math.cos(i*2.4+phase*6)*radius, width:.074, height:.10 });
        }
      }
      if (kicking && !s.hits && s.neighborStrikeAge<.30) {
        const recoil=sweep(s.neighborStrikeAge/.07)*(1-sweep((s.neighborStrikeAge-.09)/.21));
        camera.z-=.18*recoil;
        camera.x-=.12*recoil;
      }
      if (s.foyerDemonBurst && s.id==="demonFight") {
        screenBlood=.73*sweep(1-s.actionAge/.57);
      }
      return { camera, boxes, subjects, aim, notice, screenBlood };
    }

    return { scene, sprites };
  }

  globalThis.ChumaPerfectFoyer = { create };
})();
