(() => {
  const { images, litSprite, mixColor } = window.Level4Art;
  const { playerDepth } = window.Level4Ride;
  const { metroFloor, timing } = window.Level4GetawayFinale;
  const slam = window.Level4GetawaySlamScene;
  const clamp = value => Math.max(0, Math.min(1, value));

  function brakeLight(ctx, view, x, z, strength) {
    const scale = view.scaleAt(z);
    const [sx, sy] = view.project(x, 20, z);
    const [roadX, roadY] = view.project(x, 0, z - 7);
    ctx.save();
    ctx.globalAlpha = strength;
    ctx.fillStyle = '#ff4a4244';
    ctx.beginPath();
    ctx.ellipse(roadX, roadY, 8.5 * scale, 2.6 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    const radius = 15 * scale;
    const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, radius);
    glow.addColorStop(0, '#ffb36bdf');
    glow.addColorStop(.24, '#ff493b99');
    glow.addColorStop(.58, '#f7243252');
    glow.addColorStop(1, '#e9243400');
    ctx.fillStyle = glow;
    ctx.fillRect(sx - radius, sy - radius, radius * 2, radius * 2);
    ctx.fillStyle = '#f4423b';
    ctx.fillRect(Math.round(sx - 3.8 * scale), Math.round(sy - 1.5 * scale),
      Math.max(3, Math.round(7.6 * scale)), Math.max(2, Math.round(3.0 * scale)));
    ctx.fillStyle = '#ffe4b2';
    ctx.fillRect(Math.round(sx - 2.5 * scale), Math.round(sy - .85 * scale),
      Math.max(2, Math.round(5 * scale)), Math.max(1, Math.round(1.7 * scale)));
    ctx.restore();
  }

  function directionLamp(ctx, view, x, z, signal) {
    if (!signal || (!signal.blink && !signal.locked)) return;
    const scale = view.scaleAt(z);
    const [sx, sy] = view.project(x + 10 * signal.lane, 17, z - 1);
    const radius = (signal.locked ? 15 : 10) * scale;
    const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, radius);
    glow.addColorStop(0, signal.locked ? '#fff1bbde' : '#ffae4dde');
    glow.addColorStop(1, '#ff882200');
    ctx.fillStyle = glow;
    ctx.fillRect(sx - radius, sy - radius, radius * 2, radius * 2);
    ctx.fillStyle = signal.locked ? '#fff1bb' : '#ffb556';
    ctx.fillRect(Math.round(sx - 3 * scale), Math.round(sy - 1.5 * scale),
      Math.max(2, Math.round(6 * scale)), Math.max(2, Math.round(3 * scale)));
  }

  function brakeDust(ctx, view, smoke, add) {
    const art = images['filya-drift-smoke'];
    for (const { x, z, age, frame } of smoke) {
      if (z <= view.distance - 13) continue;
      add(Math.max(view.distance + .1, z), () => {
        const [sx, sy] = view.project(x, 1 + age * 10, z);
        const size = (.36 + age * .95) * view.scaleAt(z);
        const phase = age < .035 ? 0 : age < .10 ? 1 : age < .21 ? 2 : 3;
        ctx.save();
        ctx.translate(Math.round(sx), Math.round(sy));
        if (frame % 2) ctx.scale(-1, 1);
        ctx.globalAlpha = .90 * (1 - (age / .36) ** 1.5);
        ctx.drawImage(art, phase * 56, 0, 56, 20,
          Math.round(-28 * size), Math.round(-16 * size), Math.round(56 * size), Math.round(20 * size));
        ctx.restore();
      });
    }
  }

  function drawStreetCharge(ctx, view, charge) {
    const { x, depth, height, flight, fuseOn } = charge;
    const [sx, sy] = view.project(x, height, depth);
    const [, roadY] = view.project(x, 0, depth);
    const scale = view.scaleAt(depth);
    const art = images['street-dynamite'];
    const wide = Math.max(9, Math.round(16 * scale));
    const tall = Math.round(wide * art.height / art.width);
    ctx.save();
    ctx.fillStyle = '#21182991';
    ctx.beginPath();
    ctx.ellipse(sx, roadY, 8 * scale, 2.8 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    if (flight === 1) {
      ctx.strokeStyle = fuseOn ? '#ed885dbb' : '#c3624c67';
      ctx.lineWidth = Math.max(1, scale * .58);
      ctx.beginPath();
      ctx.ellipse(sx, roadY, 19 * scale, 5.2 * scale, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.translate(Math.round(sx), Math.round(sy - tall * .30));
    ctx.rotate(.17 + charge.side * flight * Math.PI * 2);
    ctx.drawImage(art, -Math.round(wide / 2), -Math.round(tall / 2), wide, tall);
    if (fuseOn || flight < 1) {
      const fx = wide * .41;
      const fy = -tall * .39;
      const spark = Math.max(1, scale * (fuseOn ? 1.75 : .75));
      if (fuseOn) {
        const radius = Math.max(3, scale * 5.2);
        const glow = ctx.createRadialGradient(fx, fy, 0, fx, fy, radius);
        glow.addColorStop(0, '#ffb36c9c');
        glow.addColorStop(1, '#f3723900');
        ctx.fillStyle = glow;
        ctx.fillRect(fx - radius, fy - radius, radius * 2, radius * 2);
      }
      ctx.fillStyle = '#ffe4ad';
      ctx.fillRect(Math.round(fx), Math.round(fy), spark, spark);
    }
    ctx.restore();
  }

  function queue(ctx, view, time, motion, add) {
    const finale = motion.getaway?.finale;
    if (!finale) return;
    const { rival, gap, makarevich } = finale;
    if (makarevich) {
      const z = motion.distance + playerDepth + makarevich.ahead;
      const x = makarevich.lane * 30;
      if (z > view.distance + 3) add(z, () => {
        const [sx, sy] = view.project(x, 0, z);
        const scale = view.scaleAt(z);
        window.Level4Rider.drawMakarevich(ctx, sx, sy, Math.round(47 * scale), makarevich, time);
        brakeLight(ctx, view, x, z, makarevich.blocking && !makarevich.reaction ? .54 : .12);
        directionLamp(ctx, view, x, z, makarevich.signal);
      });
    }
    if (rival) {
      const z = motion.distance + playerDepth + rival.ahead;
      const x = rival.lane * 30;
      add(z, () => {
        const [sx, sy] = view.project(x, 0, z);
        const scale = view.scaleAt(z);
        window.Level4Rider.draw(ctx, sx, sy, Math.round(45 * scale), {
          rival: true, pose: rival.pose, flip: (rival.targetLane ?? motion.lane) > rival.lane,
        });
        if (rival.braking) brakeLight(ctx, view, x, z, rival.braking);
        if (rival.charge) {
          const point = slam.mount(view, motion.distance, rival);
          slam.charge(ctx, point.x, point.y, point.scale, point.side, true, time);
        }
      });
      for (const item of finale.debris) {
        add(Math.max(item.z, view.distance + 2), () => window.Level4Departure.debris(ctx, view, item, x));
      }
    }
    for (const charge of finale.streetCharges ?? []) {
      if (!charge.released) continue;
      if (charge.blastAge >= 0) {
        if (charge.z + 92 > view.distance) {
          add(Math.max(view.distance + 3, charge.z), () => slam.streetBurst(ctx, view, charge));
        }
        const slab = charge.slab;
        if (slab && slab.depth > view.distance + 3) {
          add(slab.depth, () => slam.streetSlab(ctx, view, slab));
        }
      } else {
        add(charge.depth, () => drawStreetCharge(ctx, view, charge));
      }
    }
    if (finale.brakeSmoke?.length) brakeDust(ctx, view, finale.brakeSmoke, add);
    if (gap) add(gap.rampZ, () => {
      slam.wreck(ctx, view, gap, time);
      slam.plume(ctx, view, finale.blast);
    });
  }

  function tracer(ctx, view, shot) {
    if (!shot || shot.age >= .20) return;
    const x = shot.lane * 30;
    const [tailX, tailY] = view.project(x, 12, view.distance + 2 + shot.age * 150);
    const [tipX, tipY] = view.project(x, 14, view.distance + 60 + shot.age * 630);
    const opacity = 1 - clamp((shot.age - .075) / .125);
    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.beginPath();
    ctx.moveTo(Math.round(tailX), Math.round(tailY));
    ctx.lineTo(Math.round(tipX), Math.round(tipY));
    ctx.strokeStyle = shot.warning ? '#e88945' : '#f49a53';
    ctx.lineWidth = shot.warning ? 3 : 4;
    ctx.stroke();
    ctx.strokeStyle = shot.warning ? '#ffe4a0' : '#fff3cb';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#fff9df';
    ctx.fillRect(Math.round(tipX) - 1, Math.round(tipY) - 1, 3, 2);
    ctx.restore();
  }

  function skyline(ctx, view, finale, site) {
    if (!finale?.city) return;
    const art = images['metro-skyline'];
    const near = clamp(1 - (site.z - view.distance) / 760);
    const wide = Math.round(366 + 174 * near);
    const tall = Math.round(wide * art.height / art.width);
    const [center] = view.project(0, 0, view.distance + 420);
    ctx.save();
    ctx.globalAlpha = finale.city;
    ctx.drawImage(art, Math.round(ctx.canvas.width / 2 - wide / 2 + (center - ctx.canvas.width / 2) * .28),
      93 - tall, wide, tall);
    ctx.restore();
  }


  const dawnBlocks = [
    [-16,31,23], [12,22,32], [32,29,25], [58,15,37], [71,29,28], [96,13,39],
    [107,19,21], [125,15,15], [143,12,10], [246,18,14], [264,14,23], [277,17,26],
    [294,19,39], [312,21,30], [330,16,42], [344,24,28], [366,21,31], [383,18,18],
  ];
  const dawnTowers = [
    [-8,23,36], [14,16,48], [28,22,30], [44,32,55], [72,16,35], [83,22,43],
    [101,27,27], [122,17,21], [251,17,23], [265,26,34], [288,25,48],
    [312,18,31], [326,26,57], [350,20,39], [370,24,45],
  ];

  function dawnAirport(ctx, x, horizon, age, distanceFromExit) {
    const airport = images['airport-skyline'];
    const approach = 1 - Math.exp(-Math.max(0, distanceFromExit) / 3000);
    const wide = Math.round(146 + 138 * approach);
    const tall = Math.round(wide * airport.height / airport.width);
    const left = Math.round(x - wide / 2);
    const top = horizon + 5 - tall;
    ctx.save();
    ctx.globalAlpha = .76 + .23 * approach;
    ctx.drawImage(airport, left, top, wide, tall);

    const pulse = 1 - clamp(((age + 1.24) % 1.62) / .32);
    if (pulse > 0) {
      // The beacon sits on the mast built into the airport sprite.
      const beaconX = left + Math.floor(wide * .622);
      const beaconY = top + Math.floor(tall * .031);
      ctx.globalAlpha *= pulse;
      ctx.fillStyle = '#f18b7742';
      ctx.fillRect(beaconX - 1, beaconY - 1, 3, 3);
      ctx.fillStyle = '#ffc096';
      ctx.fillRect(beaconX, beaconY, 1, 1);
    }
    ctx.restore();
  }

  function dawnSky(ctx, view, horizon, age, daylight, field, distanceFromExit) {
    const { width } = ctx.canvas;
    const parallax = Math.round(view.offsetAt(view.distance + 420) * .065);
    const gradient = ctx.createLinearGradient(0, 0, 0, horizon + 6);
    gradient.addColorStop(0, mixColor('#3b4765', '#809bb9', daylight));
    gradient.addColorStop(.44, mixColor('#766782', '#acaec1', daylight));
    gradient.addColorStop(.72, mixColor('#b67c82', '#d2adb1', daylight));
    gradient.addColorStop(1, mixColor('#e5a181', '#f0ceaa', daylight));
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, horizon + 6);

    const sunX = Math.round(width / 2 - 20 + .4 * parallax);
    const rise = 33 * clamp((age + 1.05) / 3.5) + 8 * clamp(age / timing.exitRunout);
    const sunY = horizon + 11 - Math.round(rise);
    const radius = 16;
    ctx.fillStyle = '#ffb17a22';
    ctx.fillRect(sunX - 37, sunY - 12, 74, 24);
    ctx.fillRect(sunX - 27, sunY - 18, 54, 36);
    for (let row = -radius; row <= radius; row++) {
      const half = Math.floor(Math.sqrt(radius * radius - row * row));
      ctx.fillStyle = row < -6 ? '#ffcf9f' : row < 5 ? '#ffb982' : '#f19b76';
      ctx.fillRect(sunX - half, sunY + row, 2 * half + 1, 1);
    }

    ctx.save();
    ctx.globalAlpha = .47 - .17 * daylight;
    for (const [x, y, length, tall, color] of [
      [12, 22, 107, 3, '#4b283f'], [57, 27, 105, 2, '#683044'], [218, 29, 171, 4, '#633045'],
      [232, 34, 124, 2, '#783648'], [-20, 46, 91, 2, '#a44248'], [292, 46, 124, 3, '#8e3d48'],
      [89, 61, 93, 2, '#c0574c'], [196, 66, 122, 1, '#d26650'], [115, 77, 132, 1, '#ec9368a8'],
    ]) {
      ctx.fillStyle = color;
      ctx.fillRect(x + Math.round(parallax * .4), y, length, tall);
    }

    ctx.restore();

    ctx.save();
    if (field) ctx.globalAlpha = clamp(1 - (view.distance - field.edge + 180) / 450);
    ctx.fillStyle = mixColor('#8a697d', '#a28c9a', daylight);
    for (const [x, wide, tall] of dawnBlocks) {
      ctx.fillRect(x + parallax, horizon - tall, wide, tall + 5);
    }
    const towerDark = mixColor('#51435f', '#737084', daylight);
    const towerLight = mixColor('#625269', '#827e8f', daylight);
    const towerEdge = mixColor('#765f72', '#938696', daylight);
    const windowLit = mixColor('#ae887b', '#928692', daylight);
    for (const [i, [x, wide, tall]] of dawnTowers.entries()) {
      const left = x + parallax * 2;
      const roof = horizon + 6 - tall;
      ctx.fillStyle = i % 2 ? towerDark : towerLight;
      ctx.fillRect(left, roof, wide, tall);
      ctx.fillRect(left + 3, roof - 2, wide - 8, 2);
      if (i % 3 === 0) ctx.fillRect(left + 7, roof - 7, 1, 5);
      ctx.fillStyle = towerEdge;
      ctx.fillRect(left + wide - 3, roof + 2, 2, tall - 2);
      for (let dx = 4; dx < wide - 4; dx += 5) {
        for (let dy = 6; dy < tall - 5; dy += 7) {
          ctx.fillStyle = (dx * dy + i * 7) % 4 === 1 ? windowLit : towerEdge;
          ctx.fillRect(left + dx, roof + dy, 2, 1);
        }
      }
    }
    ctx.restore();
    dawnAirport(ctx, width / 2 + parallax, horizon, age, distanceFromExit);
  }

  function fieldFace(ctx, view, color, points) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (const [x, y, z] of points) {
      const [sx, sy] = view.project(x, y, z);
      ctx.lineTo(Math.round(sx), Math.round(sy));
    }
    ctx.closePath();
    ctx.fill();
  }

  function fieldSprite(ctx, view, art, x, z, width, tall, mirrored = false) {
    const [left, top] = view.project(x, tall, z);
    const scale = view.scaleAt(z);
    const w = Math.max(1, Math.round(width * scale));
    const h = Math.max(1, Math.round(tall * scale));
    if (!mirrored) {
      ctx.drawImage(art, Math.round(left), Math.round(top), w, h);
      return;
    }
    ctx.save();
    ctx.translate(Math.round(left) + w, Math.round(top));
    ctx.scale(-1, 1);
    ctx.drawImage(art, 0, 0, w, h);
    ctx.restore();
  }

  function fieldLamp(ctx, view, x, y, z, color, power = 1) {
    const [sx, sy] = view.project(x, y, z);
    const scale = view.scaleAt(z);
    const radius = Math.max(1.5, 7 * scale);
    const spot = ctx.createRadialGradient(sx, sy, 0, sx, sy, radius);
    spot.addColorStop(0, color);
    spot.addColorStop(1, color + '00');
    ctx.save();
    ctx.globalAlpha = power;
    ctx.fillStyle = spot;
    ctx.fillRect(sx - radius, sy - radius, radius * 2, radius * 2);
    ctx.fillStyle = color;
    const size = Math.max(1, Math.round(1.6 * scale));
    ctx.fillRect(Math.round(sx - size / 2), Math.round(sy - size / 2), size, size);
    ctx.restore();
  }

  function guardPost(ctx, view, x, z, time) {
    const w = 28;
    const h = 56;
    const side = Math.sign(x);
    for (const leg of [-1, 1]) {
      const px = x + leg * 10;
      fieldFace(ctx, view, '#393442', [[px-2,0,z],[px-2,h-7,z],[px+2,h-7,z],[px+2,0,z]]);
    }
    fieldFace(ctx, view, '#5e5260', [[x-12,7,z],[x-12,11,z],[x+13,h-13,z],[x+13,h-17,z]]);
    fieldFace(ctx, view, '#453f4c', [[x+side*w/2,h-22,z],[x+side*w/2,h,z],
      [x+side*w/2,h,z+21],[x+side*w/2,h-22,z+21]]);
    fieldFace(ctx, view, '#726571', [[x-w/2,h-22,z],[x-w/2,h,z],[x+w/2,h,z],[x+w/2,h-22,z]]);
    fieldFace(ctx, view, '#a08a86', [[x-17,h,z],[x-17,h+3,z],[x+17,h+3,z],[x+17,h,z]]);
    for (const dx of [-11, -3, 5]) {
      fieldFace(ctx, view, '#c2a097', [[x+dx,h-13,z-1],[x+dx,h-4,z-1],[x+dx+6,h-4,z-1],[x+dx+6,h-13,z-1]]);
      fieldFace(ctx, view, '#625362', [[x+dx,h-13,z-2],[x+dx,h-11,z-2],[x+dx+6,h-11,z-2],[x+dx+6,h-13,z-2]]);
    }
    const sweep = Math.sin(time * 1.15 + z * .024);
    const lampX = x + 7 * sweep;
    fieldFace(ctx, view, '#453c4b', [[x+7,h,z],[x+7,h+14,z],[x+8,h+14,z],[x+8,h,z]]);
    fieldFace(ctx, view, '#a78c88', [[lampX-7,h+9,z],[lampX-7,h+11,z],[lampX+7,h+11,z],[lampX+7,h+9,z]]);
    fieldLamp(ctx, view, x + 7, h + 14, z, '#f17965', .25 + .75 * (Math.sin(time * 5 + z) > .3));
    fieldLamp(ctx, view, x + sweep * 9, h - 17, z - 3, '#ffd597', .62);
  }

  function baseGate(ctx, view, gate, add) {
    if (gate.rampLane && gate.ramp > view.distance + 4) {
      const x = gate.rampLane * 30;
      const front = Math.max(view.distance + 4, gate.ramp - 56);
      const h = 18 * (front - gate.ramp + 56) / 56;
      add(front, () => {
        fieldFace(ctx, view, '#242932', [[x+22,0,front],[x+22,h,front],[x+22,18,gate.ramp],[x+22,0,gate.ramp]]);
        fieldFace(ctx, view, '#4b4d5a', [[x-22,h,front],[x+22,h,front],[x+22,18,gate.ramp],[x-22,18,gate.ramp]]);
        for (const rail of [-21, 19]) {
          fieldFace(ctx, view, '#e1ad66', [[x+rail,h+.35,front],[x+rail+2,h+.35,front],
            [x+rail+2,18.3,gate.ramp],[x+rail,18.3,gate.ramp]]);
        }
        for (let z = gate.ramp - 49; z < gate.ramp - 5; z += 13) {
          if (z <= front) continue;
          const y = (z - gate.ramp + 56) * 18 / 56;
          fieldFace(ctx, view, '#d6be8d', [[x-13,y,z],[x,y+1.5,z+4],[x+13,y,z],
            [x+13,y+.6,z+3],[x,y+2,z+7],[x-13,y+.6,z+3]]);
        }
        fieldFace(ctx, view, '#272635', [[x-22,0,gate.ramp],[x+22,0,gate.ramp],[x+22,18,gate.ramp],[x-22,18,gate.ramp]]);
        for (const edge of [-22, 22]) {
          const [sx, sy] = view.project(x + edge, 22, gate.ramp - 2);
          const size = Math.max(2, 4 * view.scaleAt(gate.ramp));
          ctx.fillStyle = Math.floor(gate.age * 6) % 2 ? '#f09857' : '#ffe19c';
          ctx.fillRect(Math.round(sx-size/2), Math.round(sy-size), size, size);
        }
      });
    }
    const z = gate.z;
    if (z <= view.distance + 3) return;
    for (const side of [-1, 1]) add(z + 16, () => guardPost(ctx, view, side * 154, z + 16, gate.age));
    add(z, () => {
      const moving = gate.open > .015 && gate.open < .985;
      const rail = Math.max(view.distance + 4, z - 4);
      const leaf = images['airbase-gate'];
      fieldFace(ctx, view, '#3b3544', [[-235,0,rail],[235,0,rail],[235,0,z+4],[-235,0,z+4]]);
      fieldFace(ctx, view, '#a18f8d', [[-235,.12,rail],[235,.12,rail],[235,.12,rail+.9],[-235,.12,rail+.9]]);
      for (const side of [-1, 1]) {
        const shift = side * 115 * gate.open;
        const x = shift + (side < 0 ? -115 : 0);
        const outer = x + 115;
        fieldFace(ctx, view, '#343242', [[outer,0,z],[outer,65,z],[outer,65,z+4],[outer,0,z+4]]);
        fieldSprite(ctx, view, leaf, x, z, 115, 65, side > 0);
        const post = side * 119;
        fieldFace(ctx, view, '#33313e', [[post-9,0,z-4],[post-9,79,z-4],[post-9,79,z+15],[post-9,0,z+15]]);
        fieldFace(ctx, view, '#7e737c', [[post-9,0,z-5],[post-9,79,z-5],[post+9,79,z-5],[post+9,0,z-5]]);
        fieldFace(ctx, view, '#a699a3', [[post-9,79,z-5],[post-9,82,z-5],[post+9,82,z-5],[post+9,79,z-5]]);
        fieldFace(ctx, view, '#4b4653', [[post-7,3,z-6],[post-7,76,z-6],[post-4,76,z-6],[post-4,3,z-6]]);
        for (let y = 9; y <= 64; y += 11) {
          fieldFace(ctx, view, '#a1959b', [[post+3,y,z-6],[post+3,y+1,z-6],[post+6,y+1,z-6],[post+6,y,z-6]]);
        }
        fieldFace(ctx, view, '#302b3e', [[post-6,65,z-7],[post-6,75,z-7],[post+6,75,z-7],[post+6,65,z-7]]);
        const led = moving ? '#ffb859' : gate.open > .75 ? '#9bdfb5' : '#f16c5a';
        fieldLamp(ctx, view, post, 70, z-8, led, moving && Math.floor(gate.age * 9) % 2 ? .27 : 1);
        if (moving) {
          const pivot = side < 0 ? outer - 5 : x + 5;
          fieldLamp(ctx, view, pivot, 6, z - 3, '#e99d73', .55 + .3 * Math.sin(gate.age * 40));
        }
      }
    });
  }

  function fieldHangar(ctx, view, x, z, width, time) {
    const far = z + 94;
    const wall = 43;
    const roof = 62;
    const center = x + width / 2;
    const rim = x < 0 ? x + width : x;
    fieldFace(ctx, view, '#514b5c', [[rim,0,z],[rim,wall,z],[rim,wall,far],[rim,0,far]]);
    fieldFace(ctx, view, '#827787', [[center,roof,z],[rim,wall,z],[rim,wall,far],[center,roof,far]]);
    for (let seam = 9; seam < 92; seam += 10) {
      fieldFace(ctx, view, '#665d6c', [[rim,wall,z+seam],[center,roof,z+seam],
        [center,roof,z+seam+1.6],[rim,wall,z+seam+1.6]]);
    }
    fieldSprite(ctx, view, images['airbase-hangar'], x, z, width, roof);
    fieldLamp(ctx, view, center - width*.31, 31, z-3, '#efbc85', .68);
    fieldLamp(ctx, view, center + width*.31, 31, z-3, '#efbc85', .68);
    fieldLamp(ctx, view, center, roof+1, z, '#e47a67', .22 + .68 * (Math.sin(time * 3.8 + z*.08) > .2));
  }

  function yardSupplies(ctx, view, x, z) {
    const width = 15;
    for (let pile = 0; pile < 3; pile++) {
      const near = z - pile * 12;
      const px = x + pile * 12;
      const h = pile === 1 ? 17 : 10;
      fieldFace(ctx, view, '#524b4d', [[px,0,near],[px,h,near],[px+width,h,near],[px+width,0,near]]);
      fieldFace(ctx, view, '#857060', [[px,h,near],[px,h,near+12],[px+width,h,near+12],[px+width,h,near]]);
      fieldFace(ctx, view, '#39353d', [[px+width,0,near],[px+width,h,near],[px+width,h,near+12],[px+width,0,near+12]]);
      for (const offset of [2, 11]) {
        fieldFace(ctx, view, '#ac8c75', [[px+offset,0,near-1],[px+offset,h,near-1],
          [px+offset+1,h,near-1],[px+offset+1,0,near-1]]);
      }
    }
  }

  function serviceCart(ctx, view, x, z, time) {
    fieldFace(ctx, view, '#302c39', [[x-17,0,z],[x+16,0,z],[x+16,0,z+20],[x-17,0,z+20]]);
    fieldFace(ctx, view, '#746968', [[x-14,4,z],[x+13,4,z],[x+13,12,z],[x-14,12,z]]);
    fieldFace(ctx, view, '#9d8471', [[x-14,12,z],[x+13,12,z],[x+13,12,z+22],[x-14,12,z+22]]);
    fieldFace(ctx, view, '#605454', [[x-14,4,z],[x-14,12,z],[x-14,12,z+22],[x-14,4,z+22]]);
    fieldFace(ctx, view, '#5e4d59', [[x-12,12,z+7],[x+4,12,z+7],[x+4,18,z+7],[x-12,18,z+7]]);
    fieldFace(ctx, view, '#a69a9b', [[x-11,14,z+6],[x+3,14,z+6],[x+3,17,z+6],[x-11,17,z+6]]);
    fieldLamp(ctx, view, x-10, 7, z-1, '#e9a47e', .7);
    fieldLamp(ctx, view, x+9, 7, z-1, '#f8aa7b', .7);
    fieldLamp(ctx, view, x-4, 20, z+6, '#ffb25d', .28 + .72 * (Math.sin(time * 9) > .1));
  }

  function fieldScenery(ctx, view, field, add, time) {
    const apron = Math.max(field.edge + 48, view.distance + 6);
    const farApron = view.distance + 710;
    if (apron < farApron) {
      for (const side of [-1, 1]) {
        const inner = side * 139;
        const outer = side * 328;
        fieldFace(ctx, view, '#535363', [[inner,0,apron],[outer,0,apron],[outer,0,farApron],[inner,0,farApron]]);
        fieldFace(ctx, view, '#746679', [[inner,0,apron],[inner+side*2,0,apron],
          [inner+side*2,0,farApron],[inner,0,farApron]]);
        const joint = field.edge + 62 + Math.max(0, Math.ceil((apron - field.edge - 62) / 47)) * 47;
        for (let z = joint; z < farApron; z += 47) {
          fieldFace(ctx, view, '#444353', [[inner,0,z],[outer,0,z],[outer,0,z+1.6],[inner,0,z+1.6]]);
          const mark = side * 177;
          fieldFace(ctx, view, '#ad9275', [[mark,0,z+4],[mark+side*1.5,0,z+4],
            [mark+side*1.5,0,z+20],[mark,0,z+20]]);
        }
      }
    }
    const first = Math.max(0, Math.floor((view.distance - field.edge - 50) / 42));
    for (let i = first; i < first + 19; i++) {
      const z = field.edge + i * 42;
      for (const side of [-1, 1]) {
        const x = side * 126;
        const near = Math.max(z, view.distance + 4);
        const far = z + 42;
        if (far <= near) continue;
        add(near, () => {
          fieldFace(ctx, view, '#38364345', [[x,0,near],[x,24,near],[x,24,far],[x,0,far]]);
          fieldFace(ctx, view, '#88808c', [[x,24,near],[x,26,near],[x,26,far],[x,24,far]]);
          fieldFace(ctx, view, '#6d6271', [[x,12,near],[x,13,near],[x,13,far],[x,12,far]]);
          fieldFace(ctx, view, '#665967', [[x,1,near],[x,3,near],[x,3,far],[x,1,far]]);
          fieldFace(ctx, view, '#726375', [[x+side*2,30,near],[x+side*2,31,near],[x+side*2,31,far],[x+side*2,30,far]]);
          if (far - near > 7 && near < view.distance + 460) {
            ctx.lineWidth = 1;
            ctx.strokeStyle = '#5c566b99';
            ctx.beginPath();
            for (let post = near; post < far - 3; post += 8) {
              const end = Math.min(far, post + 8);
              const [ax, ay] = view.project(x, 2, post);
              const [bx, by] = view.project(x, 23, end);
              const [cx, cy] = view.project(x, 23, post);
              const [dx, dy] = view.project(x, 2, end);
              ctx.moveTo(ax, ay);
              ctx.lineTo(bx, by);
              ctx.moveTo(cx, cy);
              ctx.lineTo(dx, dy);
            }
            ctx.stroke();
          }
          if (near === z) {
            fieldFace(ctx, view, '#b0a1a0', [[x-1,0,z],[x-1,28,z],[x+2,28,z],[x+2,0,z]]);
            fieldFace(ctx, view, '#ac999c', [[x,25,z],[x+side*2,30,z],[x+side*3,30,z],[x+side,25,z]]);
          }
          if (i % 2 === 0 && near === z) fieldLamp(ctx, view, side*140, 2.5, z, '#9ecee8', .78);
          if (i % 3 === 0 && near === z) {
            const [sx, sy] = view.project(x, 29, z);
            const size = Math.max(2, Math.round(view.scaleAt(z) * 2.8));
            ctx.fillStyle = i % 2 ? '#8a6b63' : '#784e61';
            ctx.fillRect(Math.round(sx-size/2), Math.round(sy-size/2), size, size);
            fieldLamp(ctx, view, x, 29, z, i % 2 ? '#f5ae70' : '#dc7869', .44 + .56 * (Math.sin(time*5 - i*.4) > .1));
          }
        });
        if (i % 9 === (side < 0 ? 2 : 5)) {
          const hangarZ = z + 85;
          add(hangarZ, () => fieldHangar(ctx, view, side < 0 ? -331 : 196, hangarZ, 135, time));
        }
        if (i % 7 === (side < 0 ? 1 : 4)) add(z + 27, () => yardSupplies(ctx, view, side * 179 - 14, z + 27));
        if (i % 17 === (side < 0 ? 3 : 8)) add(z + 49, () => guardPost(ctx, view, side * 181, z + 49, time));
        if (i % 11 === (side < 0 ? 5 : 2)) {
          const cartZ = z + 32 + 100 * (.5 + .5 * Math.sin(time * .57 + i));
          const cartX = side * (166 + 7 * Math.sin(time * .57 + i));
          add(cartZ, () => serviceCart(ctx, view, cartX, cartZ, time));
        }
      }
    }
  }

  function departureJet(ctx, view, departure, add) {
    if (!departure) return;
    const { age, x, z, lift } = departure;
    add(z, () => {
      const [sx, sy] = view.project(x, lift, z);
      const plane = images['airbase-departure'];
      const size = Math.max(1, Math.round(view.scaleAt(z) * 187));
      const height = Math.round(size * plane.height / plane.width);
      ctx.save();
      ctx.globalAlpha = 1 - clamp((age - 1.38) / .34);
      ctx.translate(Math.round(sx), Math.round(sy));
      ctx.rotate(-.07 - .12 * clamp(age / .32));
      if (age > .12) {
        for (const side of [-1, 1]) {
          ctx.fillStyle = side < 0 ? '#f3a97861' : '#f6bc876b';
          ctx.beginPath();
          ctx.moveTo(-size*.32, height*(.15 + side*.10));
          ctx.lineTo(-size*(.32 + .39 * clamp(age / .72)), height*(.24 + side*.10));
          ctx.lineTo(-size*.28, height*(.23 + side*.10));
          ctx.fill();
        }
      }
      ctx.drawImage(plane, -Math.round(size / 2), -Math.round(height / 2), size, height);
      ctx.restore();
    });
  }

  function airstrike(ctx, view, { fighter, marks, strafe }) {
    if (fighter && fighter.z > view.distance + 3) {
      const [x, y] = view.project(fighter.x, fighter.lift, fighter.z);
      const sprite = images['airfield-fighter'];
      const size = Math.min(322, Math.round(192 * view.scaleAt(fighter.z)));
      const tall = Math.round(size * sprite.height / sprite.width);
      ctx.drawImage(sprite, Math.round(x-size/2), Math.round(y-tall/2), size, tall);
      if (fighter.flash) {
        const muzzle = x + (fighter.flash.index % 2 ? 1 : -1) * size * .15;
        const target = fighter.flash;
        const [gx, gy] = view.project(target.x, 0, Math.max(view.distance + 4, target.z));
        ctx.lineWidth = Math.max(1.5, size * .023);
        ctx.strokeStyle = '#ffac62de';
        ctx.beginPath();
        ctx.moveTo(muzzle, y + size * .08);
        ctx.lineTo(gx, gy);
        ctx.stroke();
        ctx.lineWidth = 1;
        ctx.strokeStyle = '#fff7c6';
        ctx.beginPath();
        ctx.moveTo(muzzle, y + size * .08);
        ctx.lineTo(gx, gy - 1);
        ctx.stroke();
        ctx.fillStyle = '#fff2b7';
        ctx.fillRect(Math.round(muzzle-size*.055), Math.round(y+size*.035), Math.max(3, size*.11), Math.max(2, size*.08));
      }
    }
    for (const { age, x, z, index, dangerous } of marks) {
      if (z <= view.distance + 4) continue;
      const scale = view.scaleAt(z);
      const [sx, sy] = view.project(x, 0, z);
      if (age < 0) {
        if (strafe.age > -.65 && strafe.age < -.20 && index % 2 === 0 && Math.floor(strafe.age / .12) % 2 !== 0) {
          ctx.fillStyle = '#f6ac65b8';
          ctx.fillRect(Math.round(sx - 7*scale), Math.round(sy), Math.max(2, 14*scale), Math.max(1, 1.7*scale));
        }
        continue;
      }
      fieldFace(ctx, view, '#201b2b', [[x-16,0,z-5],[x-6,0,z-13],[x+9,0,z-10],[x+17,0,z+4],[x+4,0,z+13],[x-12,0,z+8]]);
      fieldFace(ctx, view, '#897180', [[x-16,0,z-5],[x-5,0,z-13],[x+9,0,z-10],[x,0,z-7]]);
      if (age > .56) continue;
      if (age < .14) {
        const radius = Math.max(3, scale * (dangerous ? 30 : 23));
        const glow = ctx.createRadialGradient(sx, sy - 4*scale, 0, sx, sy - 4*scale, radius);
        glow.addColorStop(0, '#fff0afea');
        glow.addColorStop(.4, '#fa9b5080');
        glow.addColorStop(1, '#fa9b5000');
        ctx.fillStyle = glow;
        ctx.fillRect(sx - radius, sy - radius - 4*scale, 2*radius, 2*radius);
        ctx.fillStyle = age < .058 ? '#fff6cf' : '#f6b16e';
        ctx.fillRect(Math.round(sx - 8*scale), Math.round(sy - 9*scale), Math.max(3, 16*scale), Math.max(2, 10*scale));
      }
      const debris = images['street-blast-effects'];
      ctx.save();
      ctx.globalAlpha = .83 * clamp(age / .09) * clamp(1 - age / .57);
      const dustWidth = Math.round((25 + 58 * age) * scale);
      if (dustWidth > 1) {
        ctx.drawImage(debris, 224, 112, 112, 112, Math.round(sx-dustWidth/2),
          Math.round(sy-dustWidth*.54), dustWidth, Math.max(2, Math.round(dustWidth*.59)));
      }
      ctx.globalAlpha = clamp(1 - age / .56);
      for (let shard = 0; shard < 15; shard++) {
        const spread = ((shard * 5 + index) % 13 - 6) * (2 + 31 * age);
        const lift = Math.max(0, 4 + age * (94 + (shard % 5) * 47 - age * 280));
        const [px, py] = view.project(x + spread, lift, z + age * ((shard % 5) * 47 - 88));
        if (shard < 6) {
          const chunk = Math.max(3, Math.round((10 + (shard % 4) * 4 + (dangerous ? 4 : 0)) * scale));
          ctx.save();
          ctx.translate(Math.round(px), Math.round(py));
          ctx.rotate((shard % 2 ? 1 : -1) * age * (3 + shard));
          ctx.drawImage(debris, shard === 0 ? 112 : 224, 0, 112, 112, -chunk/2, -chunk/2, chunk, chunk);
          ctx.restore();
        } else {
          ctx.fillStyle = shard % 3 === 0 ? '#3d3347' : shard % 3 === 1 ? '#bc8d77' : '#75667e';
          ctx.fillRect(Math.round(px), Math.round(py), Math.max(1, scale * (shard % 3 + 1)), Math.max(1, scale * 2));
        }
      }
      ctx.restore();
    }
  }

  function buildings(ctx, view, metro) {
    const blocks = [
      [-128, 130, 88, 176, 'metro-concrete'], [137, 147, 112, 221, 'metro-glass'],
      [-176, 67, 83, 134, 'metro-glass'], [160, 83, 77, 149, 'metro-steel'],
    ];
    for (const [x, offset, wide, height, name] of blocks) {
      const z = metro.z + offset;
      if (z - view.distance > 760 || z <= view.distance + 23) continue;
      const [px, py] = view.project(x - wide / 2, 0, z);
      const scale = view.scaleAt(z);
      ctx.drawImage(images[name], Math.round(px), Math.round(py - height * scale),
        Math.round(wide * scale), Math.round(height * scale));
    }
  }

  function exterior(ctx, view, site) {
    buildings(ctx, view, site);
    window.Level4GetawayShopScene.draw(ctx, view, site);
  }

  function pedestrians(ctx, view, metro, person, time) {
    const laneX = person.lane * 30;
    const [x,y] = view.project(laneX, metroFloor(person.z, metro), person.z);
    let art = images[person.index % 2 ? 'club-rapper-target' : 'club-punk'];
    const height = Math.round(34 * view.scaleAt(person.z));
    const width = Math.round(height * art.width / art.height);
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.fillStyle = '#171a2a82';
    ctx.fillRect(-Math.round(width * .36), 0, Math.round(width * .72), Math.max(1, Math.round(height * .07)));
    if (person.lane > 0) ctx.scale(-1, 1);
    if (metro.platform && person.z >= metro.platform.z && person.z < metro.platform.end) {
      const light = window.Level4MetroPlatformScene.lightAt(metro.platform, laneX, person.z, time);
      art = litSprite(art, .28 + .96 * light, .38 + .64 * light);
      if (light < .26) {
        ctx.shadowColor = `rgba(119,143,173,${.43 * (1 - light / .26)})`;
        ctx.shadowOffsetX = person.lane;
        ctx.shadowOffsetY = -1;
      }
    }
    ctx.drawImage(art, -Math.round(width / 2), -height, width, height);
    ctx.restore();
  }

  function station(ctx, view, metro, add, time) {
    if (!metro) return;
    const stairs = window.Level4GetawayMetroScene;
    const exit = metro.exit;
    if (exit) stairs.drawReturn(ctx, view, exit, metroFloor(exit.stairsZ, metro), add);
    if (metro.platform) window.Level4MetroPlatformScene.draw(ctx, view, metro, add, time);
    if (exit) stairs.drawExitMouth(ctx, view, exit, metroFloor(exit.stairsZ, metro));
    stairs.draw(ctx, view, metro, add);
    for (const person of metro.crowd ?? []) add(person.z, () => pedestrians(ctx, view, metro, person, time));
  }

  window.Level4GetawayFinaleScene = { ground: slam.ground, streetCrater: slam.streetCrater, queue, flash: slam.flash, tracer, skyline, dawnSky, exterior, station, fieldScenery, airstrike, baseGate, departureJet };
})();
