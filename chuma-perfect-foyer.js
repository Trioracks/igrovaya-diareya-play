
(function () {
  "use strict";

  const clamp = value => Math.max(0, Math.min(1, value));
  const sweep = value => {
    const p = clamp(value);
    return p * p * (3 - 2 * p);
  };
  const lerp = (a, b, p) => a + (b - a) * p;
  const cupboard = "Консьержка", lobby = "Подъезд";
  const { phases } = globalThis.ChumaPerfect;
  const kickPhase = phases.find(phase => phase.id === "foyerKick");
  const kickArrival = (kickPhase.open - kickPhase.start) / (kickPhase.end - kickPhase.start);
  const demonPhase = phases.find(phase => phase.id === "demonFight");
  const demonFightLength = demonPhase.end - demonPhase.start;
  const cardPhase = phases.find(phase => phase.id === "cardPickup");
  const demonStrikeAt = (demonPhase.attackAt - demonPhase.start) / demonFightLength;
  const demon = { x:4.66, y:.34, z:-.35 };
  const demonSize = { width:1.27, height:1.96 };
  const demonFlinches = [
    { side:0, lift:0, tilt:0 },
    { side:-.27, lift:.02, tilt:.31 },
    { side:.22, lift:.13, tilt:-.53 },
    { side:.20, lift:0, tilt:.25 },
  ];

  const paths = {
    foyerKick: [
      [0, .07, 1.87, -.57, -.018, -.04, lobby],
      [.46, .10, 1.87, .24, -.034, -.046, lobby],
      [.73, .26, 1.87, .55, .81, -.07, lobby],
      [1, .53, 1.87, .86, 1.56, -.09, lobby],
    ],
    kickFollow: [
      [0, .53, 1.87, .86, 1.56, -.09, lobby],
      [.15, .56, 1.87, .86, 1.60, -.08, lobby],
      [.29, 1.09, 1.87, .83, 1.77, -.05, lobby],
      [.45, 1.88, 1.87, .84, 1.91, -.075, cupboard],
      [.59, 2.13, 1.87, .87, 2.06, -.125, cupboard],
      [.76, 2.13, 1.87, .87, 2.05, -.15, cupboard],
      [1, 2.12, 1.87, .87, 1.97, -.29, cupboard],
    ],
    kickExit: [
      [0, 2.12, 1.87, .87, 1.97, -.29, cupboard],
      [.38, 1.55, 1.87, .92, .99, -.19, lobby],
      [1, .10, 1.87, 1.57, -.035, .01, lobby],
    ],
    redLift: [
      [0, .10, 1.87, 1.57, -.035, .01, lobby],
      [.16, .00, 1.87, 1.93, -.09, -.02, lobby],
      [.37, .33, 1.87, 2.23, .36, -.12, lobby],
      [.76, .33, 1.87, 2.23, .36, -.12, lobby],
      [1, -.02, 1.87, 2.07, 2.11, -.09, lobby],
    ],
    pistol: [
      [0, -.02, 1.87, 2.07, 2.11, -.09, lobby],
      [.27, .38, 1.87, 1.51, 2.22, -.085, lobby],
      [.57, .67, 1.87, 1.37, 2.28, -.02, lobby],
      [.72, 1.91, 1.87, 1.06, 1.51, -.18, cupboard],
      [.83, 2.65, 1.87, 1.38, .68, -.60, cupboard],
      [1, 2.71, 1.87, 1.58, .77, -.59, cupboard],
    ],
    reform: [
      [0, 2.71, 1.87, 1.58, .77, -.59, cupboard],
      [.36, 2.75, 1.87, 1.47, 2.29, -.36, cupboard],
      [1, 2.40, 1.87, 1.13, 2.14, -.13, cupboard],
    ],
    demonFight: [
      [0, 2.40, 1.87, 1.13, 2.14, -.13, cupboard],
      [.27, 1.89, 1.87, .88, 1.98, -.13, cupboard],
      [1, 1.89, 1.87, .88, 1.98, -.13, cupboard],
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
    return { x:origin.x-.76, y:.354, z:origin.z+.28 };
  }

  function cardCenter(card) {
    return { x:card.x+.095, y:card.y+.035, z:card.z-.049 };
  }

  function leadToCard(s, card, corpse, now, deathTime) {
    const age = now - deathTime;
    const initial = fightCamera(s.demonDeathProgress ?? 1, { ...corpse, y:corpse.y+1.02 }, s.demonAttackAge);
    const aim = cardCenter(card);
    const approach = sweep((age-.24)/Math.max(.15, cardPhase.open-deathTime-.24));
    const camera = {
      ...initial,
      x:lerp(initial.x, card.x-.84, approach),
      y:lerp(initial.y, 1.68, approach),
      z:lerp(initial.z, card.z+.64, approach),
      motion:Math.sin(approach*Math.PI)*.52,
    };
    lookAt(camera, { x:lerp(corpse.x,aim.x,approach), y:lerp(corpse.y+.48,aim.y,approach),
      z:lerp(corpse.z,aim.z,approach) }, sweep(age/.42));
    if (s.id !== "cardPickup" || !s.hits || s.actionAge <= .21) return camera;
    const turn = (s.actionAge-.21)/(s.actionAge+s.remaining-.21);
    return travel([
      [0, camera.x, camera.y, camera.z, camera.yaw, camera.pitch, cupboard],
      [.57, lerp(camera.x,1.23,.52), 1.87, lerp(camera.z,1.20,.52), 4.69, -.13, cupboard],
      [1, 1.23, 1.87, 1.20, 2 * Math.PI - 1.20, -.01, lobby],
    ], turn);
  }

  function create(poses) {
    const sprites = globalThis.ChumaPerfectActors.create(poses);
    const demonCorpse = globalThis.ChumaCorpse.create(sprites.fallen);
    const demonTumbling = globalThis.ChumaCorpse.create(sprites.falling);
    const neighborCorpse = globalThis.ChumaCorpse.create(sprites.standing, { neighbor:true });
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
    const entrance = { x:1.72, y:.32, z:.87 };
    const impact = { x:5.07, y:.70, z:-.42 };
    const floorY = .34;

    const kickImpactTime = .455;
    const slideStart = .53;
    const onFloor = .94;
    const foldedAt = 1.145;
    const watchEnd = 1.185;
    const lookAway = 1.325;
    const shatterTime = globalThis.ChumaStreet?.windowBreakAge ?? .62;

    function kickCamera(s) {
      if (!s.hits) return travel(paths.foyerKick, clamp(s.progress/kickArrival));
      if (s.actionAge <= lookAway) return travel(paths.kickFollow, clamp(s.actionAge/watchEnd));
      const turn = (s.actionAge-lookAway) / (s.actionAge+s.remaining-lookAway);
      return travel(paths.kickExit, clamp(turn));
    }

    function drawKickedNeighbor(subjects, age, yaw) {
      if (age < kickImpactTime) {
        const flight = clamp((age-.106)/(kickImpactTime-.106));
        const forward = 1 - (1-flight)**1.60;
        const turn = lerp(-yaw, -Math.PI/2, sweep((flight-.66)/.34));
        subjects.push({ ...sprites.neighborSize, image:sprites.standing,
          x:lerp(entrance.x,impact.x,forward), y:lerp(entrance.y,impact.y,flight)+.49*Math.sin(flight*Math.PI),
          z:lerp(entrance.z,impact.z,forward), sideX:Math.cos(turn), sideZ:Math.sin(turn),
          tiltX:.12*Math.sin(flight*Math.PI) });
        return;
      }
      const slide = sweep((age-slideStart)/(onFloor-slideStart));
      const fold = sweep((age-onFloor)/(foldedAt-onFloor));
      const pitch = Math.PI/2 * fold;
      const pose = { ...sprites.neighborSize, x:impact.x-.07*fold, y:lerp(impact.y,floorY,slide), z:impact.z,
        sideX:0, sideZ:-1, rise:{ x:-Math.sin(pitch), y:Math.cos(pitch), z:0 }, shade:.95 };
      if (fold > 0) neighborCorpse.draw(subjects, pose);
      else subjects.push({ ...pose, image:sprites.standing });
    }

    function windowEffects(s, pane, boxes, subjects) {
      const age = s.foyerKickAge ?? (s.id === "foyerKick" && s.hits ? s.actionAge : -Infinity);
      if (!Number.isFinite(age) || age < shatterTime) boxes.push({ glazing:true, material:"glass", points:pane });
      if (!Number.isFinite(age)) return;
      const [[left,bottom,z],[right], [,top]] = pane;
      const strike = { x:lerp(left,right,.79), y:lerp(bottom,top,.53), z };
      if (age >= shatterTime) {
        subjects.push({ ...strike, image:sprites.windowRim, x:(left+right)/2, y:bottom, z:z+.014,
          width:right-left, height:top-bottom, sideX:1, sideZ:0 });
      }
      if (age >= shatterTime+.24) {
        for (let i=0; i<7; i++) {
          subjects.push({ image:sprites.shards[i%3], x:left+.21+i*.19, y:.336+i%3*.006,
            z:z+.31+i%3*.17, width:.11+i%2*.035, height:.13, sideX:1, sideZ:0,
            tiltX:1.42, shade:.64 });
        }
      }

      const splinterAge = age-kickImpactTime;
      if (splinterAge >= 0 && age < shatterTime+.095) {
        const t = splinterAge/(shatterTime-kickImpactTime);
        for (let i=0; i<4; i++) {
          const p = t-i*.11;
          if (p < 0) continue;
          const long = i === 0;
          const size = long ? .33 : .11-i*.017;
          subjects.push({ image:sprites.splinter, x:lerp(impact.x-.13,strike.x,p),
            y:lerp(impact.y+1.01,strike.y-.03,p)+.11*Math.sin(p*Math.PI)-i*.035,
            z:lerp(impact.z-.04,strike.z+.006,p)+i*.033, width:size, height:size*.57,
            tiltX:splinterAge*3, shade:long ? 1.22 : 1.04 });
        }
      }

      const glassAge = age-shatterTime;
      if (glassAge < 0 || glassAge > .54) return;
      for (let i=0; i<24; i++) {
        const angle = i*2.4;
        const burst = .09+glassAge*(.84+i%6*.36);
        const inward = i%3 ? 1 : -1;
        const size = (.115+i%5*.024)*(1-glassAge*.65);
        const x = lerp(strike.x,left+(right-left)*(i%9)/8,.23) + Math.cos(angle)*burst;
        const y = strike.y + Math.sin(angle)*burst - 3.8*glassAge**2 + (i%4-.6)*.052;
        const spin = angle+glassAge*(4+i%5);
        subjects.push({ image:sprites.shards[i%3], x, y:Math.max(.35,y),
          z:z+inward*(.04+glassAge*(.65+i%7*.30)), width:size, height:size*(.76+i%3*.17),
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
          y: Math.max(.36, origin.y + Math.sin(angle) * (.17 + scatter) - 2.8 * age ** 2),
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
            y:Math.max(.35, origin.y + lift - 3.4 * age ** 2),
            z:Math.max(-.99, origin.z - sin*scatter - cos*depth),
            width:size, height:size*1.22, tiltX:age*3, shade:1.27-age*.8,
          });
        }
      }
    }

    function fallenDemon(position) {
      // The feet slide back as the full-length body settles into the space away from the wall.
      return { ...position, ...demonSize, y:position.y+.01, z:Math.max(-.91, position.z-.74),
        sideX:-1, sideZ:0, rise:{ x:0, y:0, z:1 } };
    }

    function drawDroppedCard(subjects, origin, card, age) {
      const fall = clamp(age/.40);
      const drift = sweep(fall);
      const bounce = clamp((age-.40)/.20);
      const spin = 2.042 + (1-drift)*.78;
      const tilt = lerp(.24,1.24,drift);
      subjects.push({ image:sprites.card, width:.32, height:.22, shade:1.28,
        x:lerp(origin.x-.26,card.x,drift), y:lerp(origin.y+.93,card.y,fall*fall)+.066*Math.sin(Math.PI*bounce),
        z:lerp(origin.z+.16,card.z,drift),
        sideX:Math.cos(spin), sideZ:-Math.sin(spin),
        rise:{ x:Math.sin(spin)*Math.sin(tilt), y:Math.cos(tilt), z:Math.cos(spin)*Math.sin(tilt) } });
    }

    function fight(s, subjects, strikeProgress, deathPosition) {
      const fall = deathPosition ? sweep(s.actionAge / .40) : 0;
      const flinch = demonFlinches[s.hits] ?? demonFlinches[0];
      const recoil = 1 - sweep(s.actionAge / .26);
      const strikeAge = (s.progress - strikeProgress) * demonFightLength;
      const windup = !deathPosition && strikeAge >= -.43 && strikeAge < 0;
      const swipe = !deathPosition && s.demonAttackAge < .21;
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
        if (fall >= .96) {
          demonCorpse.draw(subjects, body);
        } else {
          const turn = lerp(-camera.yaw, -Math.PI, fall);
          const sideX = Math.cos(turn), sideZ = Math.sin(turn);
          const tilt = lerp(.19,Math.PI/2,fall);
          const pose = {
            ...position, ...demonSize, y:lerp(position.y+.04,body.y,fall), z:lerp(position.z,body.z,fall),
            sideX, sideZ, rise:{ x:sideZ*Math.sin(tilt), y:Math.cos(tilt), z:-sideX*Math.sin(tilt) },
            groundShadow:false,
          };
          if (s.actionAge < .10) subjects.push({ ...pose, image:sprites.hurt });
          else demonTumbling.draw(subjects, pose);
        }
        drawDroppedCard(subjects, position, card, now-deathTime);
      } else {
        const walkTime = s.progress * demonFightLength;
        const walkFrame = Math.floor(walkTime * 7) % sprites.walk.length;
        const readyPose = strikeAge < 0 ? sprites.walk[walkFrame] : sprites.demon;
        const recoiling = s.hits > 0 && s.actionAge < .18;
        const image = swipe ? sprites.swipe : recoiling ? sprites.hurt : windup ? sprites.windup : readyPose;
        const pose = {
          ...position, ...demonSize, image,
          x:position.x + side*Math.cos(camera.yaw), z:position.z - side*Math.sin(camera.yaw),
          y:position.y + flinch.lift*recoil + .13*lurch,
          tiltX:flinch.tilt*recoil - .14*lurch + .31*impact,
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
      let camera, aim, label;
      if (s.id === "demonFight") {
        ({ camera, aim } = fight(s, subjects, strikeProgress, deathPosition));
      } else if (s.id === "cardPickup") {
        const center = deathPosition ?? demon;
        const card = cardPosition(center);
        const now = cardPhase.start+s.progress*(cardPhase.end-cardPhase.start);
        const deathTime = demonPhase.start+(s.demonDeathProgress ?? 1)*demonFightLength;
        camera = leadToCard(s, card, center, now, deathTime);
        demonCorpse.draw(subjects, fallenDemon(center));
        aim = cardCenter(card);
        if (!s.hits || s.actionAge < .18) drawDroppedCard(subjects, center, card, now-deathTime);
      } else {
        camera = s.id === "foyerKick" ? kickCamera(s) : travel(paths[s.id], s.progress);
      }
      windowEffects(s, foyer.window, boxes, subjects);
      globalThis.ChumaPerfectLift.drawFoyerFacade(map, boxes);

      const kicking = s.id === "foyerKick";
      if (kicking && !s.hits) {
        subjects.push({ ...entrance, image:sprites.standing, ...sprites.neighborSize });
        aim = { ...entrance, y:1.32 };
      } else if (kicking) {
        drawKickedNeighbor(subjects, s.actionAge, camera.yaw);
      }

      if (!kicking || s.hits && s.actionAge >= kickImpactTime) {
        const dark = s.id === "reform" ? 1 - s.progress * .66 : 1;
        subjects.push({ ...impact, x:5.153, y:.98, image:sprites.stain, sideX:0, sideZ:-1,
          width:1.11, height:1.04, shade:.55 + dark * .45 });
        const smear = kicking ? sweep((s.actionAge-slideStart)/(onFloor-slideStart)) : 1;
        if (smear > 0) {
          for (const [z,w,h] of [[-.67,.08,.54],[-.50,.11,.84],[-.38,.13,.98],[-.24,.05,.65]]) {
            boxes.push({ x:5.169, y:1.34-h*smear, z, w:.009, h:h*smear, d:w,
              material:"burgundy", shade:1.36 * dark });
          }
        }
        if (smear > .80) {
          const spread = .47+.53*sweep((smear-.80)/.20);
          boxes.push({ x:4.48, y:.331, z:-.70, w:.67, h:.009, d:.46*spread, material:"burgundy", shade:1.65*dark },
            { x:4.63, y:.341, z:-.59, w:.51, h:.008, d:.49*spread, material:"burgundy", shade:1.76*dark });
        }
        if (kicking) kickSpray(subjects, s.actionAge-kickImpactTime, { ...impact, y:1.64 });
        if (s.id === "redLift" || s.id === "pistol") {
          drawKickedNeighbor(subjects, foldedAt);
        }
      }

      if (s.id === "redLift") {
        aim = foyer.liftReader;
        if (s.hits) {
          label = "ТРЕБУЕТСЯ КРАСНАЯ КАРТА";
          // Match the two attacks in chuma-lift-locked.wav.
          const age = s.actionAge;
          if (age < .102 || (age >= .155 && age < .280)) {
            subjects.push({ ...aim, y:aim.y-.037, z:aim.z-.014, image:redDiode,
              width:.14, height:.13, sideX:1, sideZ:0 });
          }
        }
      }
      if (s.id === "pistol") {
        aim = { x:foyer.pistol.x, y:1.47, z:foyer.pistol.z };
        if (!s.hits || s.actionAge < .18) {
          const spin = s.time * 4.9;
          subjects.push({ x:aim.x, y:aim.y-.12+.038*Math.sin(spin*.63), z:aim.z, image:sprites.pistol,
            width:.47, height:.26, sideX:Math.cos(spin), sideZ:Math.sin(spin), shade:1.10 });
        }
      }
      if (s.id === "reform") {
        if (s.progress > .36) aim = { ...demon, y:demon.y+.81 };
        subjects.push({ ...demon, ...demonSize, image:sprites.assembling(s.progress), shade:1.04 });
        for (let i=0; i<13; i++) {
          const phase = (s.progress + i/13) % 1;
          const radius = (1-phase) * (.33+.045*i);
          subjects.push({ image:sprites.drops[i%sprites.drops.length], x:demon.x+Math.sin(i*2.4+phase*6)*radius,
            y:.35+phase*(.31+s.progress*1.41), z:demon.z+Math.cos(i*2.4+phase*6)*radius, width:.074, height:.10 });
        }
      }
      return { camera, boxes, subjects, aim, label };
    }

    return { scene, sprites };
  }

  globalThis.ChumaPerfectFoyer = { create };
})();
