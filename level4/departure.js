(() => {
  const { images } = window.Level4Art;
  const { city, departure } = window.Level4Ride;
  const { rearHeadlightPower } = window.Level4GetawayFinale;
  const clamp = value => Math.max(0, Math.min(1, value));
  const ease = value => value * value * (3 - 2 * value);

  function shape(ctx, fill, points) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(Math.round(x), Math.round(y));
    ctx.closePath();
    ctx.fill();
  }

  function bridgeSprite(width, height, paint) {
    const sprite = document.createElement('canvas');
    sprite.width = width;
    sprite.height = height;
    const ctx = sprite.getContext('2d');
    const rect = (color, x, y, w, h) => {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    };
    paint(ctx, rect);
    return sprite;
  }

  const bridgeLantern = bridgeSprite(20, 35, (ctx, rect) => {
    rect('#141e33', 2, 30, 8, 5);
    rect('#253448', 4, 8, 4, 25);
    rect('#66788a', 5, 9, 1, 21);
    rect('#253448', 4, 5, 11, 4);
    rect('#8296a6', 6, 4, 7, 1);
    rect('#344456', 11, 7, 8, 5);
    rect('#584354', 12, 12, 7, 2);
    rect('#ffc478', 12, 10, 7, 2);
    rect('#ffe5a7', 14, 10, 3, 1);
    rect('#96adc5', 3, 31, 5, 1);
  });

  function steamboat(ctx, view, bankZ, time) {
    const z = bankZ - 57;
    if (z <= view.distance) return;
    const steamer = images['river-steamer'];
    const smoke = images['filya-drift-smoke'];
    const crossingAge = time - city.exit.launch;
    const [x, y] = view.project((crossingAge - .15) * 198, -39, z);
    const scale = view.scaleAt(z);
    const w = Math.max(1, Math.round(112 * scale));
    const h = Math.max(1, Math.round(w * steamer.height / steamer.width));
    if (x + w < 0 || x - w * 1.7 > ctx.canvas.width || y - h > ctx.canvas.height) return;
    const left = Math.round(x - w / 2);
    const base = Math.round(y);

    ctx.save();
    for (let i = 0; i < 7; i++) {
      const age = (time * 1.75 + i / 7) % 1;
      const trail = Math.round(left + (6 - age * 67) * scale);
      const spread = Math.round((3 + age * 8) * scale);
      ctx.fillStyle = i % 2 ? '#a0b2ca' : '#547795';
      ctx.globalAlpha = (1 - age) * .65;
      ctx.fillRect(trail, base + spread, Math.max(1, Math.round((7 + age * 8) * scale)), 1);
      ctx.fillRect(trail - 3, base - spread * .42, Math.max(1, Math.round(8 * scale)), 1);
    }
    for (let i = 0; i < 4; i++) {
      const age = (time * 1.4 + i / 4) % 1;
      const size = Math.max(3, Math.round((13 + age * 19) * scale));
      const rise = Math.round((2 + age * 14) * scale);
      const sx = Math.round(left + w * .41 - age * 43 * scale);
      ctx.globalAlpha = (1 - age) * .45;
      ctx.drawImage(smoke, Math.floor(age * 4) * 56, 0, 56, 20,
        sx - size, base - h - rise, size, Math.max(2, Math.round(size * .36)));
    }
    ctx.restore();

    ctx.drawImage(steamer, left, base - h + 1, w, h);
    ctx.fillStyle = '#b0b9c9b0';
    ctx.fillRect(Math.round(x + w * .26), base + 1, Math.max(1, Math.round(w * .24)), 1);
    ctx.fillStyle = '#cc946b77';
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(Math.round(x + (i * 8 - 13) * scale), base + 2 + i % 2,
        Math.max(1, Math.round(3 * scale)), 1);
    }
  }

  function drawBridgeLantern(ctx, at, x, z, scale) {
    const [footX, footY] = at(x, z);
    const facing = x < 0 ? 1 : -1;
    const [lightX, lightY] = at(x + facing * 10, z, 25);
    const radius = Math.max(2, 12 * scale);
    const glow = ctx.createRadialGradient(lightX, lightY, 0, lightX, lightY, radius);
    glow.addColorStop(0, '#ffb97172');
    glow.addColorStop(1, '#ffb97100');
    ctx.fillStyle = glow;
    ctx.fillRect(lightX - radius, lightY - radius, radius * 2, radius * 2);
    ctx.save();
    ctx.translate(Math.round(footX), Math.round(footY));
    ctx.scale(facing, 1);
    const h = Math.round(bridgeLantern.height * scale);
    ctx.drawImage(bridgeLantern, -Math.round(6 * scale), -h, Math.round(bridgeLantern.width * scale), h);
    ctx.restore();
  }

  function bridge(ctx, view, crossing, time) {
    const { rampZ, edgeZ, bankZ, open, crest } = crossing;
    const half = (bankZ - rampZ) / 2;
    const span = half + (edgeZ - rampZ - half) * open;
    const rise = crest * open;
    const signalOn = departure.signals.some(at => time >= at && time < at + .19);
    steamboat(ctx, view, bankZ, time);
    for (const [hinge, side] of [[bankZ, -1], [rampZ, 1]]) {
      const tip = hinge + side * span;
      const near = Math.max(view.distance + 1, Math.min(hinge, tip));
      const far = Math.max(hinge, tip);
      if (near >= far || near - view.distance > 680) continue;
      const at = (x, z, offset = 0) => view.project(x, offset + rise * Math.abs(z - hinge) / span, z);
      const strip = (color, x1, x2, a = near, b = far) => shape(ctx, color,
        [at(x1, a), at(x2, a), at(x2, b), at(x1, b)]);
      const beam = (color, x, a, b, top, bottom) => shape(ctx, color,
        [at(x, a, top), at(x, b, top), at(x, b, bottom), at(x, a, bottom)]);
      if (hinge > view.distance + 2) {
        for (const x of [-76, 76]) {
          const pier = (dx, y) => view.project(x + dx, y, hinge);
          if (side < 0) {
            shape(ctx, '#26304a', [pier(-11, 1), pier(11, 1), pier(9, -38), pier(-9, -38)]);
            shape(ctx, '#4e5971', [pier(-8, -5), pier(3, -5), pier(3, -35), pier(-7, -35)]);
            for (let y = -10; y >= -31; y -= 10) {
              shape(ctx, '#353e55', [pier(-8, y), pier(8, y), pier(8, y - 2), pier(-8, y - 2)]);
            }
          }
          shape(ctx, '#8e9bb2', [pier(-12, 3), pier(12, 3), pier(11, 0), pier(-11, 0)]);
        }
      }
      for (const rail of [-63, 63]) {
        beam('#252e44', rail, near, far, 0, -10);
        beam('#536076', rail, near, far, -6.5, -8);
      }
      strip('#4a556d', -63, 63);
      for (let z = hinge + side * 4; Math.abs(z - hinge) < span; z += side * 16) {
        const a = Math.max(near, Math.min(z, z + side * 3));
        const b = Math.min(far, Math.max(z, z + side * 3));
        if (b <= a) continue;
        const index = Math.floor(Math.abs(z - hinge) / 16);
        strip('#394359', -61, 61, a, b);
        const seam = index % 2 ? b - .8 : a + .8;
        if (seam > a && seam < b) strip('#626c81', -58, 58, seam, b);
        for (const x of [-51, -25, 23, 49]) strip('#8996ab', x, x + 2, a, b);
        const drift = index % 3 ? 5 : 8;
        const snowEnd = Math.min(far, b + (index % 2 ? 9 : 5));
        if (snowEnd > b) {
          for (const x of [-62, 62 - drift]) strip('#a0adca', x, x + drift, b, snowEnd);
        }
      }
      strip('#ae8b68', -56, -54);
      strip('#ae8b68', 54, 56);
      for (let z = hinge + side * 5; Math.abs(z - hinge) < span; z += side * 25) {
        const a = Math.max(near, Math.min(z, z + side * 12));
        const b = Math.min(far, Math.max(z, z + side * 12));
        if (b > a) strip('#a2acbb', -1, 1, a, b);
      }
      for (const x of [-65, 65]) {
        beam('#1d2c43', x, near, far, 10, 7.5);
        beam('#526580', x, near, far, 10.6, 9.6);
        beam('#41526d', x, near, far, 4, 2.5);
        for (let z = hinge + side * 2; Math.abs(z - hinge) < span; z += side * 19) {
          const a = Math.max(near, Math.min(z, z + side * 3));
          const b = Math.min(far, Math.max(z, z + side * 3));
          if (b <= a) continue;
          beam('#677b95', x, a, b, 10, 0);
          beam('#a2b3ca', x, a, b, 11, 9.5);
          const diagonal = z + side * 14;
          if (diagonal >= near && diagonal <= far) {
            const post = side > 0 ? b : a;
            shape(ctx, '#3e516b', [at(x, post, 7.5), at(x, diagonal, 3.5),
              at(x, diagonal, 2.4), at(x, post, 6)]);
          }
        }
        for (const offset of [66, 22]) {
          const z = hinge + side * offset;
          if (z < near || z > far) continue;
          const a = Math.max(near, z - 10);
          const b = Math.min(far, z + 10);
          const [inner, outer] = x < 0 ? [-46, -62] : [46, 62];
          shape(ctx, '#eab6752b', [at(outer, a), at(inner, z - 3), at(inner, z + 4), at(outer, b)]);
          drawBridgeLantern(ctx, at, x, z, view.scaleAt(z));
        }
        if (hinge > view.distance + 2) {
          const project = (dx, y, dz = 0) => view.project(x * 1.15 + dx, y, hinge + dz);
          shape(ctx, '#263947', [project(-4, 0), project(4, 0), project(4, 53), project(-4, 53)]);
          shape(ctx, '#5d788e', [project(-4, 11), project(-2, 11), project(-2, 52), project(-4, 52)]);
          const [sx, sy] = project(0, 49);
          const size = Math.max(2, Math.round(6 * view.scaleAt(hinge)));
          ctx.fillStyle = signalOn ? '#ff7b5c' : '#79334c';
          ctx.fillRect(Math.round(sx - size / 2), Math.round(sy - size / 2), size, size);
          if (signalOn) {
            const halo = ctx.createRadialGradient(sx, sy, 0, sx, sy, 5 + size * 2.2);
            halo.addColorStop(0, '#ffb07d97');
            halo.addColorStop(1, '#e7496500');
            ctx.fillStyle = halo;
            ctx.fillRect(sx - 5 - size * 2.2, sy - 5 - size * 2.2, 10 + size * 4.4, 10 + size * 4.4);
          }
        }
      }
    }
  }

  function debris(ctx, view, item, rivalX) {
    if (item.hit || item.z <= view.distance) return;
    const travel = ease(item.progress);
    const z = item.z + (item.launchZ - item.z) * (1 - travel);
    const x = rivalX + (item.lane * 30 - rivalX) * travel;
    const lift = 22 * Math.sin(item.progress * Math.PI) + 10 * (1 - travel);
    const [sx, sy] = view.project(x, lift, z);
    const [, base] = view.project(x, 0, z);
    const s = Math.max(.45, view.scaleAt(z));
    ctx.save();
    if (item.kind === 'rival-debris' && item.progress < 1) {
      ctx.fillStyle = '#d2bd8c9a';
      ctx.fillRect(Math.round(sx - 3 * s), Math.round(sy - 2 * s), Math.max(2, 8 * s), 1);
      ctx.fillStyle = '#b7a29457';
      ctx.fillRect(Math.round(sx - 5 * s), Math.round(sy + 2 * s), Math.max(1, 5 * s), 1);
    }
    ctx.fillStyle = '#171427aa';
    ctx.fillRect(sx - s * 6, base, 12 * s, Math.max(1, 2 * s));
    ctx.translate(Math.round(sx), Math.round(sy));
    ctx.rotate(item.progress < 1 ? item.progress * Math.PI * 3 : .20);
    ctx.scale(s, s);
    if (item.index === 0) {
      ctx.fillStyle = '#382c35';
      ctx.fillRect(-6, -6, 12, 6);
      ctx.fillStyle = '#b58979';
      ctx.fillRect(-6, -7, 12, 2);
      ctx.fillStyle = '#775064';
      ctx.fillRect(1, -5, 5, 3);
    } else if (item.index === 1) {
      ctx.fillStyle = '#243b36';
      ctx.fillRect(-6, -5, 10, 5);
      ctx.fillRect(3, -4, 5, 2);
      ctx.fillStyle = '#a1bd94';
      ctx.fillRect(-4, -4, 7, 2);
      ctx.fillStyle = '#d1ae81';
      ctx.fillRect(7, -4, 2, 2);
    } else if (item.index === 2) {
      ctx.fillStyle = '#2c232e';
      ctx.fillRect(-6, -8, 11, 8);
      ctx.fillStyle = '#c07855';
      ctx.fillRect(-5, -7, 9, 4);
      ctx.fillStyle = '#f2ba74';
      ctx.fillRect(-3, -6, 2, 3);
    } else {
      ctx.fillStyle = '#6f6061';
      ctx.fillRect(-6, -2, 13, 3);
      ctx.fillStyle = '#b7a982';
      ctx.fillRect(-6, -4, 5, 6);
      ctx.fillRect(3, -3, 5, 5);
    }
    ctx.restore();
  }

  function atlas(ctx, view, name, frame, x, z, lift, size, mirror = false) {
    if (z <= view.distance) return;
    const [sx, ground] = view.project(x, 0, z);
    const zoom = view.scaleAt(z);
    const scale = size * zoom;
    ctx.fillStyle = lift > 3 ? '#14182358' : '#131627a9';
    ctx.beginPath();
    ctx.ellipse(sx, ground, Math.max(1, 10 * zoom), Math.max(1, 2.6 * zoom), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(Math.round(sx), Math.round(ground - lift * zoom));
    if (mirror) ctx.scale(-1, 1);
    ctx.drawImage(images[name], frame * 96, 0, 96, 80,
      -Math.round(48 * scale), -Math.round(78 * scale), Math.round(96 * scale), Math.round(80 * scale));
    ctx.restore();
  }

  function flight(ctx, view, motion, queue) {
    const foot = motion.departure.foot;
    const progress = clamp(foot.age / (departure.touchDown - departure.wipe));
    const slide = ease(progress);
    const riderZ = view.distance + 11 + 31 * (1 - progress);
    const rx = foot.side * (Math.abs(motion.lane) * 30 + (86 - Math.abs(motion.lane) * 30) * slide);
    const lift = 16 * (1 - progress) + 31 * 4 * progress * (1 - progress);
    const frame = progress < .27 ? 0 : progress < .63 ? 1 : 2;
    queue(riderZ, () => atlas(ctx, view, 'filya-fall-and-rise', frame, rx, riderZ, lift, .63, foot.side < 0));
    const bikeZ = view.distance + 17 + 27 * (1 - progress);
    const bikeX = foot.side * (22 - 106 * slide);
    queue(bikeZ, () => atlas(ctx, view, 'filya-crash-bike', Math.min(2, Math.floor(progress * 3.4)),
      bikeX, bikeZ, 11 * Math.sin(progress * Math.PI), .62, foot.side > 0));
  }

  function runner(ctx, view, time, motion, queue) {
    const { foot, rescue } = motion.departure;
    if (rescue?.age >= departure.rescue.mount) return;
    if (motion.busted?.foot) {
      const z = motion.distance + window.Level4Pickup.runnerDepth;
      const [x, y] = view.project(foot.side * window.Level4Pickup.runnerX, 0, z);
      const art = images['filya-surrender'];
      const lift = ease(clamp(motion.busted.age / .39));
      const tall = Math.round((39 + lift * 4) * view.scaleAt(z));
      const wide = Math.round(tall * art.width / art.height);
      queue(z, () => {
        ctx.fillStyle = '#171925a4';
        ctx.beginPath();
        ctx.ellipse(x, y, wide * .35, 2.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.drawImage(art, Math.round(x - wide / 2), Math.round(y - tall), wide, tall);
      });
      return;
    }
    const z = view.distance + window.Level4Pickup.runnerDepth;
    const x = foot.side * window.Level4Pickup.runnerX;
    const rise = clamp((time - departure.touchDown) / (departure.run - departure.touchDown));
    const trip = foot.tripAge ?? 0;
    const name = foot.phase === 'run' ? 'filya-run-forward' : 'filya-fall-and-rise';
    const stopped = rescue?.age >= departure.rescue.stop;
    const frame = stopped ? 0 : foot.phase === 'stumble'
      ? trip < .14 ? 1 : trip < .31 ? 3 : trip < .49 ? 4 : 5
      : foot.phase === 'rise' ? 3 + Math.min(2, Math.floor(rise * 3)) : foot.stride;
    const lift = stopped ? 0 : foot.phase === 'stumble' && trip < .14 ? Math.sin(Math.PI * trip / .14) * 5 : foot.lift;
    queue(z, () => atlas(ctx, view, name, frame, x, z, lift, .63, foot.phase === 'stumble' && foot.side < 0));
  }

  function mirrorPatrol(ctx, time, patrol, x, y, wide) {
    const frame = Math.floor(time * 6.5 + patrol.flash) % 2;
    const power = rearHeadlightPower(patrol.distance);
    if (patrol.kind === 'motorcycle' || patrol.kind === 'rival-bike') {
      const rival = patrol.kind === 'rival-bike';
      const base = images[rival ? (patrol.aim || patrol.gunshot ? 'rival-bike-aim' : 'rival-bike-front') : 'police-bike-front'];
      const stunned = !rival && patrol.stunAge >= 0 && patrol.stunAge < 1.60;
      const art = stunned ? window.Level4Pickup.electricSprite(base, patrol.stunAge) : base;
      const h = Math.round(wide * .88);
      const w = Math.round(h * art.width / art.height);
      if (!patrol.halted && !stunned) {
        const headlightY = y - h * .49;
        const radius = 2 + wide * (.34 + .45 * power);
        const halo = ctx.createRadialGradient(x, headlightY, 0, x, headlightY, radius);
        halo.addColorStop(0, `rgba(255,235,184,${.16 + power * .72})`);
        halo.addColorStop(.35, `rgba(253,222,167,${power * .40})`);
        halo.addColorStop(1, '#0000');
        ctx.fillStyle = halo;
        ctx.fillRect(x - wide, headlightY - wide, wide * 2, wide * 2);
      }
      ctx.save();
      if (patrol.halted) ctx.filter = 'brightness(.83)';
      ctx.drawImage(art, Math.round(x - w / 2), y - h, w, h);
      ctx.restore();
      if (rival && patrol.gunshot && !patrol.gunshot.warning) {
        const muzzleX = Math.round(x - w * .22);
        const muzzleY = Math.round(y - h * .81);
        const strength = 1 - clamp(patrol.gunshot.age / .20);
        const radius = 5 + wide * .24;
        const glow = ctx.createRadialGradient(muzzleX, muzzleY, 0, muzzleX, muzzleY, radius);
        glow.addColorStop(0, `rgba(255,244,198,${strength})`);
        glow.addColorStop(.34, `rgba(255,140,68,${strength * .84})`);
        glow.addColorStop(1, '#ffa62e00');
        ctx.fillStyle = glow;
        ctx.fillRect(muzzleX-radius, muzzleY-radius, radius*2, radius*2);
        if (strength > .36) {
          ctx.fillStyle = '#fff4bd';
          ctx.fillRect(muzzleX - 2, muzzleY, 5, 1);
          ctx.fillRect(muzzleX, muzzleY - 2, 1, 5);
        }
      }
      if (patrol.ramming) {
        const lampX = Math.round(x);
        const lampY = y - Math.round(h * .48);
        ctx.fillStyle = '#fff1c7';
        ctx.fillRect(lampX - 1, lampY, 2, 1);
        ctx.fillStyle = `rgba(255,199,127,${power * .58})`;
        ctx.fillRect(lampX - 3, lampY + 1, 6, 1);
      }
      return;
    }
    const tall = Math.round(wide * 80 / 96);
    if (patrol.wreckAge != null) {
      const blast = patrol.wreckAge;
      ctx.save();
      ctx.translate(Math.round(x), y);
      ctx.rotate((patrol.flash ? -.72 : .72) * clamp(blast / .24));
      ctx.globalAlpha = 1 - clamp((blast - 2.45) / .64);
      ctx.filter = 'brightness(.52)';
      ctx.drawImage(images['patrol-car-front'], frame * 96, 0, 96, 80, -Math.round(wide / 2), -tall, wide, tall);
      ctx.restore();
      if (blast < 1.70) {
        const flare = (9 + wide * 1.75) * (.78 + clamp(blast * 2.9));
        const heat = (1 - clamp(blast / 1.70)) ** 1.35;
        const light = ctx.createRadialGradient(x, y - tall * .53, 0, x, y - tall * .53, flare);
        light.addColorStop(0, `rgba(255,244,187,${heat})`);
        light.addColorStop(.4, `rgba(255,137,55,${heat * .93})`);
        light.addColorStop(1, '#a7453200');
        ctx.fillStyle = light;
        ctx.fillRect(x - flare, y - tall - flare, flare * 2, tall + flare * 2);
        for (let i = 0; i < 17; i++) {
          ctx.fillStyle = i % 2 ? '#fbd07a' : '#bd4538';
          const spread = Math.sqrt(blast);
          ctx.globalAlpha = heat;
          ctx.fillRect(Math.round(x + (i - 8) * spread * 4),
            Math.round(y - tall / 2 - spread * (4 + (i % 3) * 3)), i % 4 === 0 ? 2 : 1, 1);
        }
        ctx.globalAlpha = 1;
      }
      ctx.save();
      const smoke = clamp((blast - .22) / .46) * clamp((3.10 - blast) / .58);
      for (let i = 8; i >= 0; i--) {
        const lift = (blast * 1.15 + i / 9) % 1;
        const size = Math.round((3 + wide * .34) * (.66 + lift * .62));
        const px = Math.round(x - size / 2 + lift * 8 + Math.sin(i * 2.3) * 2.4);
        const py = Math.round(y - tall * .69 - lift * (7 + tall * .68));
        ctx.globalAlpha = smoke * (1 - lift * .53);
        ctx.fillStyle = i % 3 === 0 ? '#837081' : '#493845';
        ctx.fillRect(px + 1, py, size - 2, Math.max(2, size - 1));
        ctx.fillRect(px, py + 1, size, Math.max(1, size - 3));
      }
      const fire = clamp((2.58 - blast) / 1.32);
      for (let i = 0; i < 6; i++) {
        const flicker = .45 + .55 * Math.abs(Math.sin(blast * 22 + i * 2.1));
        const offset = (i - 2.5) * wide * .17;
        const flame = Math.ceil((2 + wide * .56) * flicker * fire);
        const base = y - Math.round(tall * .39);
        const px = Math.round(x + offset);
        ctx.globalAlpha = fire * flicker;
        ctx.fillStyle = '#ee7338';
        ctx.fillRect(px, base - flame, 2, flame);
        ctx.fillStyle = '#ffe09c';
        ctx.fillRect(px, base - Math.round(flame * .42), 1, Math.max(1, Math.round(flame * .42)));
      }
      ctx.restore();
      return;
    }
    const lightY = y - tall * .73;
    const halo = ctx.createRadialGradient(x, lightY, 0, x, lightY, wide * .85);
    halo.addColorStop(0, frame ? '#fc617aae' : '#77aeffae');
    halo.addColorStop(1, '#a97dff00');
    ctx.fillStyle = halo;
    ctx.fillRect(x - wide, y - tall - wide, wide * 2, wide * 2);
    ctx.drawImage(images['patrol-car-front'], frame * 96, 0, 96, 80, Math.round(x - wide / 2), y - tall, wide, tall);
    for (const side of [-1, 1]) {
      const lampX = x + side * wide * .27;
      const lampY = y - tall * .32;
      const radius = 2 + wide * (.16 + .26 * power);
      const headlight = ctx.createRadialGradient(lampX, lampY, 0, lampX, lampY, radius);
      headlight.addColorStop(0, `rgba(255,238,183,${.12 + power * .70})`);
      headlight.addColorStop(1, '#fff0bd00');
      ctx.fillStyle = headlight;
      ctx.fillRect(lampX - radius, lampY - radius, radius * 2, radius * 2);
    }
  }

  function mirror(ctx, time, motion, side, centerAt, groundYAt, laneXAtY) {
    const { tail, rescue } = motion.departure;
    if (!tail?.visible) return;
    const { width, height } = ctx.canvas;
    if (side === 1 && rescue?.phase === 'mirror') {
      const x = centerAt(motion.distance - 88) + 4;
      const y = height - 2;
      const [lead, wing] = tail.patrols;
      mirrorPatrol(ctx, time, wing, x + 12, y - 2, 8);
      mirrorPatrol(ctx, time, lead, x, y, 10);
      window.Level4Pickup.mirror(ctx, rescue, x, y);
    } else {
      const patrols = [...tail.patrols].sort((a, b) => b.distance - a.distance);
      for (const patrol of patrols) {
        const bike = patrol.kind === 'motorcycle' || patrol.kind === 'rival-bike';
        const lane = patrol.attackLight?.lane ?? patrol.attackSide ?? patrol.lane;
        if (patrol.wreckAge != null && patrol.lane * side < 0) continue;
        if (bike && lane * side < 0) continue;
        const depth = patrol.wreckAge != null ? Math.min(patrol.distance, 102 + patrol.wreckAge * 26)
          : patrol.halted ? Math.min(patrol.distance, 91 + patrol.haltedAge * 55) : patrol.distance;
        const aiming = patrol.aim || patrol.gunshot;
        const base = groundYAt(depth);
        const y = Math.min(height - 1, Math.round(aiming ? base + (height - 1 - base) * patrol.focus
          : base + (patrol.ramming ? 3 : 0)));
        const x = bike ? laneXAtY(lane, y) : centerAt(motion.distance - depth) + patrol.lane * (880 / (depth + 35));
        const minimumWidth = patrol.kind === 'rival-bike' ? (aiming ? 20 : 9)
          : patrol.wreckAge == null ? 4 : 11 - 2.25 * clamp(patrol.wreckAge / 2.5);
        const wide = patrol.ramming ? Math.round(11 + 11 * patrol.charging)
          : Math.round(Math.max(minimumWidth, Math.min(20, 1070 / (depth + 36))));
        mirrorPatrol(ctx, time, patrol, x, y, wide);
      }
    }
    const blast = window.Level4Patrol.blastAt(motion);
    if (blast?.flash > 0) {
      const flash = blast.flash * (side === blast.side ? .84 : .52);
      ctx.fillStyle = `rgba(255,244,218,${flash})`;
      ctx.fillRect(0, 0, width, height);
    }
    if (motion.departure.escape?.caught) {
      ctx.fillStyle = Math.floor(time * 6.5) % 2 ? '#d34a6558' : '#5596eb61';
      ctx.fillRect(0, 0, width, height);
    }
  }

  window.Level4Departure = { bridge, debris, flight, runner, mirror };
})();
