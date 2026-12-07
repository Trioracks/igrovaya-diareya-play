(() => {
  const { images, litSprite } = window.Level4Art;
  const { playerDepth, departure, getawayFatalCrashDuration } = window.Level4Ride;
  const { stairFloor, metroFloor, stairTread, stairDustAge, railContactDelay, crashReturn } = window.Level4GetawayFinale;
  const timing = departure.rescue;
  const runnerX = 86;
  const runnerDepth = 12;
  const stopX = 62;
  const stopDepth = 18;
  const clamp = value => Math.max(0, Math.min(1, value));
  const ease = value => value * value * (3 - 2 * value);
  const mix = (from, to, p) => from + (to - from) * p;
  const shockCell = { width: 118, height: 91 };
  const policePose = { raise: 0, windup: 1, swing: 2, strike: 3, release: 4, recover: 5 };
  const filyaPose = { reach: 0, grab: 1, hold: 2, windup: 3, strike: 4, recover: 5 };
  const bikesWithGuitar = new Map();

  function bikeWithGuitar(name) {
    if (bikesWithGuitar.has(name)) return bikesWithGuitar.get(name);
    const art = images[name];
    const body = images['filya-bike-guitar'];
    const sprite = document.createElement('canvas');
    sprite.width = art.width;
    sprite.height = art.height;
    const ink = sprite.getContext('2d');
    ink.drawImage(art, 0, 0);

    // The existing poses already carry the neck. Fit the body to its lower end.
    const x = 23 + (art.width === 70 ? 0 : 24);
    const y = 32;
    if (name === 'getaway-shock-atlas') {
      const bodyShift = [1, 2, 0, 1, 2, 0];
      for (const row of [2, 3]) {
        for (const [column, shift] of bodyShift.entries()) {
          ink.drawImage(body, column * shockCell.width + x + (row === 2 ? shift : -shift), row * shockCell.height + y);
        }
      }
    } else {
      ink.drawImage(body, x, y);
    }
    bikesWithGuitar.set(name, sprite);
    return sprite;
  }

  function shockPoses(cop) {
    if (!cop || cop.distance > 8) return {};
    const { strikeAge, snatchAge, stunAge } = cop;
    if (snatchAge >= 0 && stunAge < .40) {
      const officer = snatchAge < .08 ? policePose.swing
        : snatchAge < .22 ? policePose.strike : snatchAge < .44 ? policePose.release : policePose.recover;
      const passenger = snatchAge < .105 ? filyaPose.reach
        : snatchAge < .22 ? filyaPose.grab
        : stunAge < -.22 ? filyaPose.hold
        : stunAge < -.055 ? filyaPose.windup
        : stunAge < .14 ? filyaPose.strike : filyaPose.recover;
      return { officer, passenger };
    }
    if (!cop.windup && !cop.jab) return {};
    const officer = strikeAge < -.79 ? policePose.raise
      : strikeAge < -.38 ? policePose.windup
      : strikeAge < -.09 ? policePose.swing
      : strikeAge < .17 ? policePose.strike
      : strikeAge < .32 ? policePose.swing : policePose.raise;
    return { officer };
  }

  function drawShockFrame(ctx, column, row, tall) {
    const { width, height } = shockCell;
    const wide = Math.round(tall * width / height);
    const art = row >= 2 ? bikeWithGuitar('getaway-shock-atlas') : images['getaway-shock-atlas'];
    ctx.drawImage(art, column * width, row * height, width, height,
      -Math.round(wide / 2), -tall + 1, wide, tall);
  }

  function plantCharge(ctx, plant, x, y, tall, scale, time) {
    const { socket, reach, armed } = plant;
    const { side } = socket;
    const shoulderX = side * Math.round(6 * scale);
    const shoulderY = -Math.round(tall * .71);
    const dx = mix(5 * scale, Math.max(4 * scale, side * (socket.x - x - shoulderX)), reach);
    const dy = mix(5 * scale, socket.y - y - shoulderY, reach);
    const length = Math.hypot(dx, dy);
    const span = Math.min(length, 18.5 * scale);
    const art = images['slam-plant-arm'];
    const h = Math.max(3, Math.round(5.5 * scale));
    const angle = Math.atan2(dy, dx);
    ctx.save();
    ctx.translate(shoulderX, shoulderY);
    ctx.scale(side, 1);
    ctx.rotate(angle);
    ctx.drawImage(art, -Math.round(scale), -Math.round(h * .42), Math.round(span + scale), h);
    ctx.restore();
    if (!armed) window.Level4GetawaySlamScene.charge(ctx,
      shoulderX + side * Math.cos(angle) * span, shoulderY + Math.sin(angle) * span,
      mix(scale, socket.scale, reach), side, false, time);
  }

  function bike(ctx, view, time, x, z, {
    side, profile = false, passenger = false, brake = 0, duck = 0, plant, lift = 0, pitch = 0,
    shockFrame, shockSide, evadeFrame, evadeSide, light = 1,
  }) {
    const [sx, ground] = view.project(x, 0, z);
    const scale = view.scaleAt(z);
    const tall = Math.round(44 * scale);
    const base = passenger ? bikeWithGuitar('goblin-bike-pillion')
      : images[profile ? 'goblin-bike-side' : 'goblin-bike-rear'];
    const hasActionPose = shockFrame !== undefined || evadeFrame !== undefined;
    const art = hasActionPose ? base : litSprite(base, light);
    const wide = Math.round(tall * art.width / art.height);
    const bounce = brake ? 0 : Math.round(.7 * Math.abs(Math.sin(time * 22)));
    ctx.fillStyle = lift > 6 ? '#1617255e' : '#161725a8';
    ctx.beginPath();
    ctx.ellipse(sx, ground, (profile ? 17 : 10) * scale, 2.4 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(Math.round(sx), Math.round(ground - bounce - lift * scale));
    ctx.rotate(pitch);
    if (profile) ctx.scale(side, 1);
    if (hasActionPose && light !== 1) ctx.filter = `brightness(${light})`;
    if (shockFrame !== undefined) {
      drawShockFrame(ctx, shockFrame, shockSide < 0 ? 3 : 2, tall);
    } else if (evadeFrame !== undefined) {
      const evade = images['getaway-duck-atlas'];
      const frameWidth = evade.width / 3;
      const frameHeight = evade.height / 2;
      ctx.drawImage(evade, evadeFrame * frameWidth, evadeSide < 0 ? frameHeight : 0, frameWidth, frameHeight,
        -Math.round(wide / 2), -tall + 1, wide, tall);
    } else if (duck > 0) {
      const top = 43;
      const upper = Math.round(top / art.height * tall);
      const lower = tall - upper;
      const drop = Math.round(duck * Math.min(upper - 1, tall * .27));
      ctx.drawImage(art, 0, 0, art.width, top, -Math.round(wide / 2), -tall + 1 + drop, wide, upper - drop);
      ctx.drawImage(art, 0, top, art.width, art.height - top, -Math.round(wide / 2), -lower + 1, wide, lower);
    } else ctx.drawImage(art, -Math.round(wide / 2), -tall + 1, wide, tall);
    if (hasActionPose && light !== 1) ctx.filter = 'none';
    if (plant) plantCharge(ctx, plant, sx, ground - bounce, tall, scale, time);
    if (brake > .05) {
      const lightX = profile ? -Math.round(wide * .39) : 0;
      const lightY = -Math.round(tall * (profile ? .53 : .35));
      const glow = ctx.createRadialGradient(lightX, lightY, 0, lightX, lightY, 5);
      glow.addColorStop(0, `rgba(249,106,88,${brake * .52})`);
      glow.addColorStop(1, '#fa665000');
      ctx.fillStyle = glow;
      ctx.fillRect(lightX - 5, lightY - 5, 10, 10);
    }
    ctx.restore();
  }

  function mount(ctx, view, side, x, z, age) {
    const progress = clamp((age - timing.mount) / (timing.seated - timing.mount));
    const feet = view.project(side * runnerX, 0, view.distance + runnerDepth);
    const seat = view.project(x, 12, z);
    const lift = 29 * Math.sin(Math.PI * progress);
    const body = images[progress < .54 ? 'filya-stunt-push' : 'filya-stunt-land'];
    const height = Math.round(mix(53, 47, progress));
    const width = Math.round(height * body.width / body.height);
    ctx.save();
    ctx.globalAlpha = 1 - ease(clamp((progress - .83) / .17));
    ctx.drawImage(body, Math.round(mix(feet[0], seat[0], progress) - width / 2),
      Math.round(mix(feet[1], seat[1], progress) - lift - height), width, height);
    ctx.restore();
  }

  function crashSprite(ctx, view, art, x, z, lift, size, roll, alpha = 1, flip = false) {
    const [groundX, groundY] = view.project(x, 0, z);
    const [sx, sy] = view.project(x, lift, z);
    const h = Math.round(view.scaleAt(z) * size);
    const w = Math.round(h * art.width / art.height);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#1716239b';
    ctx.beginPath();
    ctx.ellipse(groundX, groundY, w * .41, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(Math.round(sx), Math.round(sy - h * .38));
    ctx.rotate(roll);
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(art, -Math.round(w / 2), -Math.round(h * .62), w, h);
    ctx.restore();
  }

  function twoUpCrash(ctx, view, getaway, x, z, fromRoof = false) {
    const age = getaway.hearts > 0 ? getaway.bump : .98 * clamp(getaway.bump / getawayFatalCrashDuration);
    const side = Math.sign(getaway.impact.lane ?? getaway.lane) || 1;
    const fall = 1 - (1 - clamp(age / .56)) ** 2;
    const air = Math.sin(Math.PI * clamp(age / .48));
    const skid = clamp((age - .23) / .38);
    const base = fromRoof ? mix(window.Level4GetawayRailRun.trainRoof, -12, clamp(age / .46) ** 2) : 0;
    for (const [direction, width, offset] of [[-side, 27, -3], [side, 29, 7]]) {
      for (let i = 0; i < 15 * skid; i++) {
        const trail = i / 14;
        const [px, py] = view.project(x + (direction * (width * fall - trail * 7) + i % 4 - 2),
          fromRoof ? -12 : 0, z + offset * fall - (3 + trail * 25) * skid);
        ctx.fillStyle = i % 3 ? '#8a2942' : '#bf4156';
        const size = Math.max(1, Math.round(view.scaleAt(z) * (4 - trail * 2.5)));
        ctx.fillRect(Math.round(px), Math.round(py), size, Math.max(1, size - 2));
      }
    }
    crashSprite(ctx, view, images['goblin-bike-empty'], x + side * 4 * fall, z + fall * 11,
      base + air * 4, 37, side * .94 * fall);
    crashSprite(ctx, view, images['filya-tumble'], x - side * 27 * fall, z - fall * 3,
      base + 23 * air, 34, -side * fall * 2.2, 1, side < 0);
    crashSprite(ctx, view, images['goblin-getaway-tumble'], x + side * 29 * fall, z + fall * 7,
      base + 18 * air, 25, side * fall * 2.5, 1, side > 0);
  }

  const electricCanvas = document.createElement('canvas');
  electricCanvas.width = 118;
  electricCanvas.height = 91;
  const electricCtx = electricCanvas.getContext('2d');

  function electricSprite(base, age, xray = false) {
    const { width, height } = electricCanvas;
    const paint = electricCtx;
    const fade = 1 - ease(clamp((age - .72) / .87));
    const pulse = .38 + .62 * Math.sin(age * 20 + .8) ** 2;
    paint.save();
    paint.clearRect(0, 0, width, height);
    paint.drawImage(base, Math.round((width - base.width) / 2), height - base.height);
    paint.globalCompositeOperation = 'source-atop';
    if (xray) {
      paint.globalAlpha = fade * (.49 + .35 * pulse);
      paint.drawImage(images['police-bike-skeleton'], 0, 0);
    }
    paint.globalAlpha = fade * (.18 + .36 * pulse);
    const current = paint.createLinearGradient(0, 0, width, height * .64);
    current.addColorStop(0, '#4d79ef');
    current.addColorStop(.34 + .26 * Math.sin(age * 9), '#e4fbff');
    current.addColorStop(.81, '#7572dc');
    current.addColorStop(1, '#3b69bf00');
    paint.fillStyle = current;
    paint.fillRect(0, 0, width, height * .80);
    paint.restore();
    return electricCanvas;
  }

  function officer(ctx, view, time, cop, playerX, playerZ, side, pose, add) {
    if (!cop || cop.distance > 8) return;
    const z = playerZ - cop.distance;
    if (cop.carHitAge >= 0) {
      const slip = ease(clamp(cop.carHitAge / .82));
      add(z, () => {
        crashSprite(ctx, view, images['police-bike-rear'], cop.lane * 30, z, 12 * Math.sin(Math.PI * slip),
          44, slip * 1.92, 1 - ease(clamp((slip - .55) / .45)));
        for (let i = 0; i < 10; i++) {
          const [sx, sy] = view.project(cop.lane * 30 - i * slip * 3, 3 + (i % 3) * slip * 7, z + i);
          ctx.fillStyle = i % 2 ? '#fdae6d' : '#ffebad';
          if (cop.carHitAge < .45) ctx.fillRect(Math.round(sx), Math.round(sy), 2, 1);
        }
      });
      return;
    }
    const skeleton = cop.stunAge >= 0 && cop.stunAge < 1.16;
    const jabReach = ease(clamp((cop.strikeAge + .92) / .44)) * ease(clamp((.68 - cop.strikeAge) / .38));
    const exchange = cop.snatchAge >= 0 && cop.stunAge < .40;
    const parallel = exchange ? 1 - ease(clamp((cop.stunAge - .11) / .29)) : jabReach;
    const idleX = cop.lane * 30;
    const x = mix(idleX, playerX + side * 29, parallel);
    const [sx, sy] = view.project(x, 0, z);
    const tall = Math.round(44 * view.scaleAt(z));
    const art = images['police-bike-rear'];
    add(z, () => {
      const sprite = skeleton ? electricSprite(art, cop.stunAge, true) : art;
      const wide = Math.round(tall * sprite.width / sprite.height);
      ctx.save();
      ctx.translate(Math.round(sx), Math.round(sy));
      if (skeleton) ctx.globalAlpha = 1 - ease(clamp((cop.distance - 3) / 5));
      else ctx.globalAlpha = ease(clamp((8 - cop.distance) / 5));
      if (pose !== undefined && !skeleton) drawShockFrame(ctx, pose, side < 0 ? 1 : 0, tall);
      else ctx.drawImage(sprite, -Math.round(wide / 2), -tall + 1, wide, tall);
      const red = Math.floor(time * 4.5) % 2;
      ctx.fillStyle = red ? '#fb6f87ad' : '#71b4ffad';
      ctx.fillRect(red ? 3 : -7, -Math.round(tall * .60), 4, 2);
      ctx.restore();
    });
  }

  function vaultPassenger(ctx, view, x, z, stunt) {
    const { progress, lift } = stunt;
    const art = images[progress < .23 ? 'filya-stunt-push' : progress < .72 ? 'filya-stunt-tuck' : 'filya-stunt-land'];
    const [sx, sy] = view.project(x, 32 + lift, z);
    const h = Math.round(view.scaleAt(z) * 26);
    const w = Math.round(h * art.width / art.height);
    const pitch = progress < .23 ? -.30 * (progress / .23)
      : progress < .72 ? mix(-.72, .68, (progress - .23) / .49) : .22 * (1 - progress);
    ctx.save();
    ctx.translate(Math.round(sx), Math.round(sy));
    ctx.rotate(pitch);
    ctx.drawImage(art, -Math.round(w / 2), -Math.round(h * .66), w, h);
    ctx.restore();
  }

  function stairSmoke(ctx, view, metro, add) {
    const art = images['filya-drift-smoke'];
    const cellWidth = 56;
    const cellHeight = 20;
    for (const puff of metro.wheelDust ?? []) {
      const { age, front, step, slip } = puff;
      const drift = clamp(Math.abs(slip) * 1.5);
      const spread = Math.sign(-slip) || (step % 2 ? -1 : 1);
      const progress = age / stairDustAge;
      const z = puff.z - age * (front ? 9 : 15);
      if (z < view.distance - 22) continue;
      const floor = stairFloor(puff.z + .02, metro.z);
      const scale = view.scaleAt(z);
      const x = puff.x - slip * progress * 13;
      const frame = age < .035 ? 0 : age < .13 ? 1 : age < .24 ? 2 : 3;
      const alpha = (front ? .61 : .90) * (1 - progress ** 1.65);
      add(Math.max(view.distance + .1, z), () => {
        const paint = (direction, offset, volume, opacity) => {
          const [sx, sy] = view.project(x + direction * offset, floor + 1.1 + progress * 3.2, z);
          const size = scale * volume;
          ctx.save();
          ctx.translate(Math.round(sx), Math.round(sy));
          ctx.scale(direction, 1);
          ctx.globalAlpha = opacity;
          ctx.drawImage(art, frame * cellWidth, 0, cellWidth, cellHeight,
            Math.round(-6 * size), Math.round(-18 * size), Math.round(cellWidth * size), Math.round(cellHeight * size));
          ctx.restore();
        };
        const size = (front ? .49 : .73) + .21 * progress + .37 * drift;
        paint(spread, 1 + progress * 5, size, alpha);
        if (!front) paint(-spread, 2 + progress * 4, size * (.84 - .20 * drift), alpha * .79);
      });
    }
  }

  function railSparks(ctx, view, rebound) {
    const { z, side, contactAge, surface } = rebound;
    const concrete = surface === 'column';
    ctx.save();
    for (let i = 0; i < 6; i++) {
      const [x, y] = view.project(side * ((concrete ? 9 : 0) + contactAge * (13 + i * 7)),
        (concrete ? 21 : 14) + contactAge * (38 + (i % 3) * 28) - 160 * contactAge ** 2,
        z - contactAge * (6 + i * 5));
      ctx.fillStyle = concrete ? '#bcb7ae' : i % 2 ? '#f6bc72' : '#ffe4ae';
      ctx.globalAlpha = (1 - contactAge / .095) * (i % 2 ? .82 : 1);
      ctx.fillRect(Math.round(x), Math.round(y), i % 3 === 0 ? 2 : 1, 1);
    }
    ctx.restore();
  }

  function queue(ctx, view, time, motion, add, rearLights) {
    const { rescue } = motion.departure;
    const { busted, getaway } = motion;
    if (busted) {
      const { side, age, foot } = busted;
      const approach = 1 - (1 - clamp(age / 1.62)) ** 2;
      const carZ = motion.distance + mix(busted.finaleCaught ? 1 : -13, foot ? 15 : 21, approach);
      const carX = mix(-side * 43, -side * (busted.finaleCaught ? 30 : 5), approach);
      add(carZ, () => window.Level4Patrol.draw(ctx, view, carX, carZ, time,
        { rear: true, braking: .85 * ease(clamp((age - .16) / .56)) }));
      if (!foot) {
        const z = motion.distance + (busted.finaleCaught ? playerDepth : stopDepth);
        const x = busted.finaleCaught ? getaway.lane * 30 : side * stopX;
        add(z, () => bike(ctx, view, time, x, z, { side, passenger: true, brake: .78 }));
      }
      return;
    }
    if (!rescue || rescue.age < 0) return;
    const { side, age } = rescue;
    if (getaway) {
      const { merge } = getaway;
      const metro = getaway.finale?.metro;
      const shaft = metro?.shaft;
      const x = shaft?.active ? shaft.x : mix(side * stopX, getaway.lane * 30, merge);
      const z = motion.distance + mix(stopDepth, playerDepth, merge);
      const ramp = shaft && z < shaft.start ? window.Level4GetawayRailRun.rampHeight(z, shaft.start) : 0;
      const climbing = shaft?.stage === 'ascent' || shaft?.stage === 'surface';
      const floorLift = climbing ? shaft.y : 0;
      const trainLift = shaft?.active ? shaft.y - floorLift : ramp;
      const riderView = metro ? { ...view, project: (xx, y, zz) => view.project(xx, y + metroFloor(zz, metro) + floorLift, zz) } : view;
      const onStairs = metro && z > metro.z && z < (metro.platform?.z ?? Infinity);
      const hop = onStairs ? 1.65 * Math.sin(Math.PI * ((z - metro.z) % stairTread) / stairTread) : 0;
      const platform = metro?.platform;
      const spill = rearLights.reduce((sum, { lane, power }) => {
        const across = clamp(1 - Math.abs(x - lane * 30) / 66);
        return sum + power * across;
      }, 0);
      const light = climbing ? .84 + .16 * ease(clamp((z - shaft.exit.topZ + 95) / 95))
        : shaft?.active ? .53 + .66 * window.Level4GetawayShaftScene.lightAt({ z: shaft.start }, x, z, time)
        : platform && z >= platform.z
        ? .45 + .78 * window.Level4MetroPlatformScene.lightAt(platform, x, z, time) : 1 + .43 * clamp(spill);
      const cop = getaway.officer;
      const poses = shockPoses(cop);
      const opponentSide = Math.sign((cop?.lane ?? 0) * 30 - x) || 1;
      const stunt = getaway.stunt;
      const { finale } = getaway;
      const gateAge = finale?.metro?.barrierAge ?? getaway.barrier?.age ?? -1;
      const strike = gateAge >= 0 ? Math.sin(Math.PI * clamp(gateAge / .18)) * .13 : 0;
      const plant = finale?.reach && finale.rival ? {
        socket: window.Level4GetawaySlamScene.mount(view, motion.distance, finale.rival),
        reach: Math.abs(finale.reach),
        armed: finale.rival.charge,
      } : null;
      if (metro?.wheelDust?.length) stairSmoke(ctx, view, metro, add);
      const rebound = getaway.railRebound;
      const lean = rebound ? rebound.side * (rebound.contactAge < 0
        ? -.19 * ease(clamp(1 + rebound.contactAge / railContactDelay))
        : mix(-.19, .13, clamp(rebound.contactAge / .027)) * (1 - ease(clamp(rebound.contactAge / .14)))) : 0;
      if (rebound?.contactAge >= 0 && rebound.contactAge < .095) {
        add(Math.max(view.distance + .1, rebound.z - .1), () => railSparks(ctx, riderView, rebound));
      }
      add(shaft?.active ? view.distance + .03 : z, () => {
        if (getaway.crashing) {
          twoUpCrash(ctx, riderView, getaway, x, z, getaway.impact?.kind === 'train');
        } else if (!getaway.hidden) {
          ctx.save();
          if (getaway.invulnerable && Math.floor((getaway.bump - crashReturn) * 12) % 2) ctx.globalAlpha = .25;
          if (shaft?.support) {
            const [sx, sy] = riderView.project(x, trainLift, z);
            const scale = view.scaleAt(z);
            ctx.fillStyle = '#141321a0';
            ctx.beginPath();
            ctx.ellipse(sx, sy, 6.5 * scale, 1.6 * scale, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          bike(ctx, riderView, time, x, z, {
            side, passenger: !stunt, duck: stunt?.duck ?? 0, plant,
            shockFrame: poses.passenger, shockSide: opponentSide, evadeFrame: cop?.evadeFrame, evadeSide: cop?.evadeSide,
            lift: (getaway.finale?.air ?? 0) + hop + trainLift,
            pitch: (shaft?.active ? shaft.pitch : getaway.finale?.roadPitch ?? 0) + lean + strike, light,
            brake: shaft?.stage === 'braking' || finale?.phase === 'braking' || finale?.phase === 'restart' ? .85 : 0,
          });
          if (stunt) vaultPassenger(ctx, riderView, x, z, stunt);
          ctx.restore();
        }
      });
      officer(ctx, view, time, cop, x, z, opponentSide, poses.officer, add);
      return;
    }
    const approach = 1 - (1 - clamp(age / timing.stop)) ** 2;
    const x = mix(-side * 37, side * stopX, approach);
    const z = view.distance + mix(1, stopDepth, approach);
    const brake = .86 * ease(clamp((age - .22) / .32));
    add(z, () => bike(ctx, view, time, x, z, { side, profile: age < timing.mount, passenger: age >= timing.seated, brake }));
    if (age >= timing.mount && age < timing.seated) {
      add(view.distance + runnerDepth - .2, () => mount(ctx, view, side, x, z, age));
    }
  }

  function patrolLight(ctx, view, time, motion) {
    const { rescue, tail } = motion.departure;
    const busted = motion.busted;
    if ((!rescue && !busted) || !tail?.visible) return;
    const carDistance = Math.min(...tail.patrols.filter(patrol => !patrol.kind && patrol.wreckAge == null)
      .map(patrol => patrol.distance));
    const near = busted?.finaleCaught ? .82 : clamp((53 - carDistance) / 37);
    const lit = near * ease(clamp(busted ? (busted.age + .18) / .53 : (rescue.age + .38) / .52));
    if (lit < .02) return;
    const flash = time * 4.5;
    const pulse = .38 + .62 * Math.sin(Math.PI * (flash % 1)) ** 2;
    const color = Math.floor(flash) % 2 ? '255,62,90' : '67,137,255';
    const power = lit * pulse;
    const side = busted?.side ?? rescue.side;
    const merge = motion.getaway?.merge ?? 0;
    const mount = busted?.foot ? 0 : ease(clamp((rescue.age - timing.mount) / (timing.seated - timing.mount)));
    const roadside = mix(side * runnerX, side * stopX, mount);
    const [x, y] = view.project(mix(roadside, (motion.getaway?.lane ?? side) * 30, merge), 0,
      view.distance + mix(mix(runnerDepth, stopDepth, mount), playerDepth, merge));

    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.translate(x + 16, y + 9);
    ctx.scale(1, .34);
    const ground = ctx.createRadialGradient(0, 0, 0, 0, 0, 148);
    ground.addColorStop(0, `rgba(${color},${power * .61})`);
    ground.addColorStop(.54, `rgba(${color},${power * .23})`);
    ground.addColorStop(1, `rgba(${color},0)`);
    ctx.fillStyle = ground;
    ctx.fillRect(-148, -148, 296, 296);
    ctx.restore();

    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const body = ctx.createRadialGradient(x + 8, y - 28, 1, x + 8, y - 28, 68);
    body.addColorStop(0, `rgba(${color},${power * .37})`);
    body.addColorStop(1, `rgba(${color},0)`);
    ctx.fillStyle = body;
    ctx.fillRect(x - 60, y - 96, 136, 136);
    ctx.restore();
  }

  function mirror(ctx, rescue, patrolX, patrolY) {
    if (!rescue || rescue.age >= 0) return;
    const age = rescue.mirrorAge;
    const progress = clamp(age / timing.mirrorEnd);
    const flight = clamp((age - timing.jump) / (timing.land - timing.jump));
    const jump = Math.sin(Math.PI * flight);
    const [w, h] = [ctx.canvas.width, ctx.canvas.height];
    const art = images['goblin-bike-front'];
    const wide = Math.round(mix(5, 12, progress) - 2 * jump);
    const tall = Math.round(wide * art.height / art.width);
    const x = Math.round(mix(patrolX - 11, w + wide, progress ** 1.7));
    const base = Math.max(tall, Math.round(mix(patrolY - 5, h + 1, progress) - 13 * jump));
    ctx.fillStyle = '#ffdc9c65';
    ctx.fillRect(x - 1, base - Math.round(tall * .48), 3, 2);
    ctx.save();
    ctx.translate(x, base);
    ctx.rotate(-.30 * jump * Math.cos(Math.PI * flight));
    ctx.drawImage(art, -Math.round(wide / 2), -tall, wide, tall);
    ctx.restore();
  }

  window.Level4Pickup = { queue, mirror, patrolLight, electricSprite, runnerX, runnerDepth };
})();
