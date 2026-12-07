(() => {
  const { images } = window.Level4Art;
  const { playerDepth } = window.Level4Ride;
  const clamp = value => Math.max(0, Math.min(1, value));
  const mix = (from, to, p) => from + (to - from) * p;

  function noise(key) {
    let bits = Math.imul(key + 113, 0x85ebca6b);
    bits = Math.imul(bits ^ (bits >>> 13), 0xc2b2ae35);
    return ((bits ^ (bits >>> 16)) >>> 0) / 4294967295;
  }

  function shape(ctx, color, points) {
    ctx.fillStyle = color;
    ctx.beginPath();
    points.forEach(([x, y], i) => {
      if (i) ctx.lineTo(Math.round(x), Math.round(y));
      else ctx.moveTo(Math.round(x), Math.round(y));
    });
    ctx.closePath();
    ctx.fill();
  }

  const fractureX = [-470, -300, -195, -138, -98, -72, -58, -43, -30, -19, -10, 4, 17, 26, 42, 59, 77, 104, 151, 221, 327, 470];
  const nearOffsets = [27, 38, 19, 3, 10, -5, -12, -9, -23, -13, -17, -10, -5, 1, -6, 2, 17, 8, 24, 18, 30, 43];
  const farOffsets = [-32, -43, -30, -8, 3, -6, 3, -1, 13, 9, 17, 12, 4, -4, 3, -8, -16, -24, -16, -30, -37, -31];
  const strata = [
    { depth: 0, inset: 0, colors: ['#201d30','#302941','#39304a'] },
    { depth: 3, inset: 1.5, colors: ['#534455','#4a3e50','#60505b'] },
    { depth: 8, inset: 3, colors: ['#393242','#44394a','#4a3e48'] },
    { depth: 18, inset: 1, colors: ['#292633','#322c3d','#3a2f3d'] },
    { depth: 32, inset: 6, colors: ['#211e2c','#292433','#2d2633'] },
    { depth: 51, inset: 10, colors: ['#181724','#211c2b','#241e2a'] },
    { depth: 82, inset: 18, colors: ['#12111c','#171521','#191622'] },
  ];

  function ground(ctx, view, gap) {
    if (!gap || gap.far <= view.distance + 2) return;
    const collapse = 1 - (1 - clamp(gap.age / .32)) ** 2;
    const source = gap.rampLane * 30;
    const project = (x, y, z) => view.project(
      mix(source, x, .09 + .91 * collapse),
      y * collapse,
      Math.max(view.distance + 1, mix(gap.rampZ, z, .13 + .87 * collapse)),
    );
    const near = fractureX.map((x, i) => project(x, 0, gap.near + nearOffsets[i]));
    const lip = (i, row) => {
      const { depth, inset } = strata[row];
      return [
        fractureX[i] + Math.min(depth, 14) * (noise(i * 5 + row) - .5),
        -depth * (.82 + .32 * noise(i + row * 73)),
        gap.far + farOffsets[i] + inset * (.68 + noise(i * 3 + row * 19) * .68),
      ];
    };
    const ledges = strata.map((_, row) => fractureX.map((_, i) => lip(i, row)));
    const far = ledges[0].map(point => project(...point));
    shape(ctx, '#100f1b', [...far, ...[...near].reverse()]);
    ctx.save();
    ctx.clip();
    for (let layer = 0; layer < strata.length - 1; layer++) {
      const upper = ledges[layer];
      const lower = ledges[layer + 1];
      for (let i = 0; i < upper.length - 1; i++) {
        const key = layer * 137 + i * 19;
        const swatch = strata[layer].colors[Math.floor(noise(key) * 3)];
        const a = upper[i], b = upper[i+1], c = lower[i+1], d = lower[i];
        shape(ctx, swatch, [project(...a),project(...b),project(...c),project(...d)]);
        for (let grain = 0; grain < 10; grain++) {
          const random = key + grain * 17;
          const u = noise(random + 3);
          const t = noise(random + 9);
          const x = mix(a[0], b[0], u);
          const y = mix(mix(a[1], b[1], u), mix(d[1], c[1], u), t);
          const z = mix(mix(a[2], b[2], u), mix(d[2], c[2], u), t);
          const [sx,sy] = project(x, y, z);
          const scale = view.scaleAt(z);
          ctx.fillStyle = grain % 3 === 0 && layer < 4 ? '#a695a247' : '#130f1d72';
          ctx.fillRect(Math.round(sx), Math.round(sy),
            Math.max(1, Math.round((1 + 7 * noise(random + 1)) * scale)),
            Math.max(1, Math.round(scale * (.45 + noise(random + 11) * .75))));
        }
      }
    }

    for (let i = 1; i < fractureX.length - 1; i++) {
      const x = fractureX[i];
      const z = gap.far + farOffsets[i];
      const drift = (noise(i * 9) - .5) * 19;
      shape(ctx, '#12101d9a', [
        project(x, -2, z), project(x + 2, -3, z),
        project(x + drift, -14, z + 2), project(x + drift * .55, -29 - noise(i) * 17, z + 7),
        project(x + drift - 2, -15, z + 2),
      ]);
    }
    ctx.restore();

    for (const [edge, offsets, direction] of [[gap.near, nearOffsets, -1], [gap.far, farOffsets, 1]]) {
      for (let i = 0; i < fractureX.length - 1; i++) {
        const x = fractureX[i];
        const z = edge + offsets[i];
        const xNext = fractureX[i+1];
        const nextZ = edge + offsets[i+1];
        if (Math.max(z,nextZ) <= view.distance + 1) continue;
        const rock = Math.abs((x + xNext) / 2) > 61;
        const width = 2 + 5.5 * noise(i + 89);
        const chippedLip = [project(x, .05, z), project(xNext, .05, nextZ),
          project(mix(x,xNext,.81), .05, mix(z,nextZ,.81) + direction * width * .62),
          project(mix(x,xNext,.25), .05, mix(z,nextZ,.25) + direction * width),
        ];
        shape(ctx, rock ? '#9c94ac63' : '#76647a75', chippedLip);
      }
      for (let i = 1; i < fractureX.length - 1; i++) {
        const x = fractureX[i];
        const z = edge + offsets[i];
        if (z <= view.distance + 1) continue;
        const crack = 4 + 16 * noise(i * 17);
        const skew = (noise(i * 27) - .5) * 17;
        const [px,py] = project(x, .05, z);
        shape(ctx, Math.abs(x) > 61 ? '#343249' : '#151321', [
          [px,py], project(x + 1.4, .05, z), project(x + skew + .9, .05, z + direction * crack * .65),
          project(x + skew - 5, .05, z + direction * crack), project(x + skew - .5, .05, z + direction * crack * .63),
        ]);
        for (let chip = 0; chip < 3; chip++) {
          const key = i * 29 + chip * 11;
          const fx = x + (noise(key + 4) - .5) * 15;
          const fz = z + direction * (2 + 11 * noise(key));
          const [cx,cy] = project(fx, .06, fz);
          const scale = view.scaleAt(Math.max(fz, view.distance + 1));
          ctx.fillStyle = chip % 2 ? '#222031' : '#7b6d84b0';
          ctx.fillRect(Math.round(cx), Math.round(cy), Math.max(1, Math.round(scale * (2 + noise(key + 9) * 3))), 1);
        }
      }
    }
  }

  function mount(view, distance, rival) {
    const z = distance + playerDepth + rival.ahead;
    const [x,y] = view.project(rival.lane * 30, 0, z);
    const scale = view.scaleAt(z);
    const side = Math.sign(rival.lane) || 1;
    const height = Math.round(45 * scale);
    const width = Math.round(height * images['rival-ride'].width / images['rival-ride'].height);
    return {
      x: Math.round(x) - side * Math.round(width * .137),
      y: Math.round(y) - Math.round(height * .405),
      scale, side,
    };
  }

  function charge(ctx, x, y, scale, side, armed, time) {
    const art = images['slam-charge'];
    const w = Math.max(4, Math.round(9.8 * scale));
    const h = Math.max(3, Math.round(art.height / art.width * w));
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.scale(side, 1);
    const left = -Math.round(w / 2);
    const top = -Math.round(h / 2);
    ctx.drawImage(art, left, top, w, h);
    if (armed && Math.floor(time * 6) % 2 === 0) {
      ctx.fillStyle = '#ffc989';
      ctx.fillRect(left + Math.round(.48 * w), top + Math.round(h * .35),
        Math.max(1, Math.round(1.6 * scale)), Math.max(1, Math.round(.65 * scale)));
    }
    ctx.restore();
  }

  function cloud(ctx, type, variant, x, y, w, h, opacity) {
    if (opacity <= 0) return;
    const art = images['slam-plume'];
    const cell = art.height / 3;
    ctx.globalAlpha = clamp(opacity);
    ctx.drawImage(art, (variant % 4) * cell, type * cell, cell, cell,
      Math.round(x - w / 2), Math.round(y - h / 2), Math.ceil(w), Math.ceil(h));
  }

  function plume(ctx, view, blast) {
    if (!blast || blast.age >= 4.65 || blast.z <= view.distance + 6) return;
    const { age, z, lane } = blast;
    const source = lane * 30;
    const [screenX, groundY] = view.project(source, 0, z);
    const sourceScale = view.scaleAt(z);
    const heat = Math.exp(-age * 5.2);
    const radius = Math.max(12, (39 + age * 69) * sourceScale);

    ctx.save();
    if (age < .86) {
      const light = ctx.createRadialGradient(screenX, groundY - 5, 0, screenX, groundY - 5, radius);
      light.addColorStop(0, `rgba(255,215,158,${heat * .92})`);
      light.addColorStop(.33, `rgba(239,107,48,${heat * .59})`);
      light.addColorStop(1, '#bb5c3c00');
      ctx.fillStyle = light;
      ctx.fillRect(screenX - radius, groundY - 5 - radius, radius * 2, radius * 2);
    }
    for (let i = 0; i < 13; i++) {
      const lag = noise(i + 72) * .31;
      const t = age - lag;
      if (t <= 0 || t >= 3.9) continue;
      const across = (noise(i + 30) - .5) * 2;
      const depth = z + (noise(i + 11) - .42) * (19 + t * 32);
      if (depth <= view.distance + 5) continue;
      const rise = (19 + 40 * noise(i * 3)) * (1 - Math.exp(-t * 2.2)) + t * (11 + i % 4);
      const [x,y] = view.project(source + across * (12 + 30 * Math.sqrt(t)) + 11 * t, rise, depth);
      const size = (18 + 32 * noise(i + 63) + 40 * Math.sqrt(t)) * view.scaleAt(depth);
      cloud(ctx, 0, i, x, y, size * 1.05, size, Math.min(1, t * 9) * (.80 - .16 * t));
    }
    for (let i = 0; i < 9; i++) {
      const t = age - noise(i + 200) * .16;
      if (t <= 0 || t >= 2.8) continue;
      const side = i % 2 ? -1 : 1;
      const depth = z + (noise(i + 205) - .62) * (19 + 30 * t);
      if (depth <= view.distance + 5) continue;
      const [x,y] = view.project(source + side * (11 + (24 + 36 * noise(i + 215)) * Math.sqrt(t)),
        2 + Math.min(13, t * 10) + 5 * noise(i + 240), depth);
      const size = (25 + t * 38 + i * 1.2) * view.scaleAt(depth);
      cloud(ctx, 2, i, x, y, size * 1.55, size * .48, .62 * Math.min(1, t * 8) * (1 - t / 2.8));
    }
    if (age < .7) {
      for (let i = 0; i < 6; i++) {
        const [x,y] = view.project(source + (noise(i + 141) - .5) * (22 + age * 114),
          7 + (32 + 28 * noise(i + 182)) * Math.sqrt(age), z + i * 2);
        const size = (35 + 17 * noise(i + 192) + 65 * age) * sourceScale;
        cloud(ctx, 1, i, x, y, size, size * .88, (1 - age / .7) ** 1.6);
      }
    }
    for (let i = 0; i < 33; i++) {
      const direction = i * 2.39996;
      const velocity = 34 + noise(i + 150) * 106;
      const loft = 29 + 75 * noise(i + 155);
      const depth = z + Math.sin(direction) * age * velocity * .72;
      const lift = age * (loft - age * 61) + 4;
      if (lift <= 0 || depth <= view.distance + 5) continue;
      const side = Math.cos(direction) * velocity;
      const [x,y] = view.project(source + side * age, lift, depth);
      ctx.globalAlpha = clamp(1.2 - age * .53);
      ctx.fillStyle = i % 3 && age < .57 ? (i % 2 ? '#c57548' : '#ffcc80') : '#292332';
      const width = Math.max(1, Math.round(view.scaleAt(depth) * (i % 5 === 0 ? 2.9 : 1.1)));
      ctx.fillRect(Math.round(x), Math.round(y), width, i % 5 === 0 ? width : 1);
    }
    ctx.restore();
  }

  const streetBlastTile = 112;
  const asphaltPieces = [
    { cell: 2, delay: 0, along: 266, across: 79, launch: 226, gravity: 420, width: 16, height: 19, spin: -7.3 },
    { cell: 2, delay: .028, along: 180, across: -104, launch: 255, gravity: 490, width: 14, height: 21, spin: 6.4 },
    { cell: 2, delay: .018, along: 311, across: 39, launch: 184, gravity: 463, width: 11, height: 12, spin: -9.1 },
  ];

  function streetCrater(ctx, view, charge) {
    if (charge.blastAge < 0) return;
    const spread = .66 + .34 * clamp(charge.blastAge / .095);
    const center = charge.lane * 30;
    const worldWidth = 56 * spread;
    const far = charge.z + 34 * spread;
    const near = charge.z - 29 * spread;
    const front = Math.max(near, view.distance + 1);
    if (far <= front) return;
    const [, farY] = view.project(center, 0, far);
    const [, nearY] = view.project(center, 0, front);
    if (nearY - farY < .5) return;
    const nearScale = view.scaleAt(front);
    const farScale = view.scaleAt(far);
    const atlas = images['street-blast-effects'];
    for (let y = Math.max(0, Math.floor(farY)); y <= Math.min(ctx.canvas.height - 1, Math.ceil(nearY)); y++) {
      const row = clamp((y + .5 - farY) / (nearY - farY));
      const scale = mix(farScale, nearScale, row);
      const depth = far + view.lens * (1 / scale - 1 / farScale);
      const [x] = view.project(center, 0, depth);
      const texel = Math.min(streetBlastTile - 1, Math.floor(streetBlastTile * clamp((far - depth) / (far - near))));
      const wide = Math.max(1, Math.round(worldWidth * scale));
      ctx.drawImage(atlas, 0, texel, streetBlastTile, 1, Math.round(x - wide / 2), y, wide, 1);
    }
  }

  function streetBlastSprite(ctx, view, cell, x, height, z, width, tall, opacity, angle = 0, grounded = false) {
    if (opacity <= .01 || z <= view.distance + 3) return;
    const scale = view.scaleAt(z);
    const [sx, sy] = view.project(x, height, z);
    const w = Math.round(width * scale);
    const h = Math.round(tall * scale);
    ctx.save();
    ctx.globalAlpha = clamp(opacity);
    ctx.translate(Math.round(sx), Math.round(sy));
    ctx.rotate(angle);
    ctx.drawImage(images['street-blast-effects'], cell % 3 * streetBlastTile, Math.floor(cell / 3) * streetBlastTile,
      streetBlastTile, streetBlastTile, -Math.round(w / 2), grounded ? -h : -Math.round(h / 2), w, h);
    ctx.restore();
  }

  function streetSlab(ctx, view, slab) {
    const { x, depth, height, lane, progress } = slab;
    const [sx, groundY] = view.project(x, 0, depth);
    const scale = view.scaleAt(depth);
    const shadow = clamp(1 - height / 96);
    ctx.fillStyle = `rgba(21,14,30,${.64 * shadow})`;
    ctx.beginPath();
    ctx.ellipse(sx, groundY, scale * 19, scale * 4.1, 0, 0, Math.PI * 2);
    ctx.fill();

    const inAir = Math.sin(Math.PI * progress);
    streetBlastSprite(ctx, view, 1, x, height, depth, 43, 26 + 15 * inAir,
      1, lane * (.09 + .90 * inAir), true);
  }

  function streetBurst(ctx, view, charge) {
    const { blastAge: age, z, lane, index } = charge;
    if (age < 0 || age > 1.1) return;
    const source = lane * 30;
    const dustZ = z + 19 + 172 * age;
    const flameZ = z + 5 + 134 * age;
    const dustOpacity = .87 * clamp(age / .045) * (1 - clamp((age - .19) / .64));
    streetBlastSprite(ctx, view, 5, source, 0, dustZ, 70 + 102 * age, 39 + 36 * age, dustOpacity, 0, true);
    if (age < .31) {
      const core = clamp(age / .018) * (1 - clamp((age - .041) / .27));
      if (flameZ > view.distance + 3) {
        const [px, py] = view.project(source, 9 + age * 45, flameZ);
        const radius = (37 + age * 78) * view.scaleAt(flameZ);
        const halo = ctx.createRadialGradient(px, py, 0, px, py, radius);
        halo.addColorStop(0, `rgba(255,218,156,${.66 * core})`);
        halo.addColorStop(.4, `rgba(251,127,58,${.49 * core})`);
        halo.addColorStop(1, '#eb694500');
        ctx.fillStyle = halo;
        ctx.fillRect(px - radius, py - radius, radius * 2, radius * 2);
      }
      streetBlastSprite(ctx, view, 3, source, 0, flameZ, 61 + 96 * age, 59 + 130 * age, core, 0, true);
    }
    for (let i = 0; i < 3; i++) {
      const t = age - .04 - i * .046;
      if (t <= 0) continue;
      const drift = noise(index * 17 + i * 31 + 1) - .50;
      const depth = z + 28 + i * 10 + t * (176 + i * 19);
      const lift = (30 + i * 13) * t;
      const width = 32 + 64 * Math.sqrt(t) + i * 7;
      const opacity = .88 * clamp(t / .073) * (1 - clamp((t - .28) / .74));
      streetBlastSprite(ctx, view, 4, source + drift * (18 + t * 38), lift, depth,
        width, width * 1.23, opacity, drift * (i + 1) * .17, true);
    }
    for (const piece of asphaltPieces) {
      const t = age - piece.delay;
      if (t < 0) continue;
      const depth = z + piece.along * t;
      const lift = (piece.launch - piece.gravity * t) * t;
      if (lift <= 0 || depth <= view.distance + 3) continue;
      const x = source + lane * piece.across * t;
      const [px, py] = view.project(x, 0, depth);
      const scale = view.scaleAt(depth);
      const shadow = clamp(1 - lift / 90);
      ctx.fillStyle = `rgba(21,14,30,${.44 * shadow})`;
      ctx.beginPath();
      ctx.ellipse(px, py, scale * piece.width * .35, scale * piece.width * .095, 0, 0, Math.PI * 2);
      ctx.fill();
      streetBlastSprite(ctx, view, piece.cell, x, lift, depth, piece.width, piece.height, 1, lane * t * piece.spin);
    }
    for (let i = 0; i < 17 && age < .30; i++) {
      const angle = i * 2.39996;
      const drift = 32 + 69 * noise(index * 17 + i);
      const depth = z + age * (136 + Math.sin(angle) * drift);
      if (depth <= view.distance + 3) continue;
      const lift = 5 + age * (113 + 44 * noise(i + 151) - 320 * age);
      const [sx, sy] = view.project(source + Math.cos(angle) * drift * age, lift, depth);
      ctx.fillStyle = i % 2 ? '#f6bc83' : '#fce6b3';
      const size = Math.max(1, Math.round(view.scaleAt(depth) * (1 - age / .34)));
      ctx.fillRect(Math.round(sx), Math.round(sy), size, size);
    }
  }

  function wreck(ctx, view, gap, time) {
    const z = gap.rampZ;
    const x = gap.rampLane * 30;
    const [sx,sy] = view.project(x, 0, z);
    const scale = view.scaleAt(z);
    const art = images['crash-bike'];
    const h = Math.round(22 * scale);
    const w = Math.round(h * art.width / art.height);
    ctx.save();
    ctx.translate(Math.round(sx), Math.round(sy));
    ctx.rotate(-.30);
    ctx.drawImage(art, Math.round(-w / 2), -h, w, h);
    ctx.restore();
    ctx.save();
    for (let i = 0; i < 5; i++) {
      const t = (time * .45 + i * .2) % 1;
      const size = (7 + t * 20) * scale;
      cloud(ctx, 0, i, sx + (t * 18 + i % 3 - 1) * scale, sy - (8 + 30 * t) * scale,
        size * .82, size, .7 * Math.sin(Math.PI * t));
    }
    ctx.restore();
  }

  function flash(ctx, blast, strength = 1) {
    if (!blast || blast.age >= .33) return;
    const power = .41 * strength * Math.exp(-blast.age * 14);
    ctx.fillStyle = `rgba(255,221,176,${power})`;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  }

  window.Level4GetawaySlamScene = { ground, mount, charge, plume, streetCrater, streetSlab, streetBurst, wreck, flash };
})();
