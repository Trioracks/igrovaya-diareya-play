(() => {
  const { images } = window.Level4Art;
  const { playerDepth } = window.Level4Ride;
  const trees = new Map();
  let night;
  const clamp = number => Math.max(0, Math.min(1, number));
  const hash = (x, y, seed = 0) => {
    const n = Math.imul(x + seed + 17, 374761393) ^ Math.imul(y + 23, 668265263);
    return ((n ^ (n >>> 15)) >>> 0) / 4294967296;
  };

  function shape(ctx, color, points) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(Math.round(x), Math.round(y));
    ctx.closePath();
    ctx.fill();
  }

  function skyline() {
    if (night) return night;
    night = document.createElement('canvas');
    night.width = 512;
    night.height = 103;
    const ctx = night.getContext('2d');
    const horizon = 88;
    const bands = ['#171630', '#1d1b3e', '#24254a', '#2d3158', '#393e65', '#454a71'];
    for (let y = 0; y < horizon; y++) {
      const band = Math.min(bands.length - 1, Math.floor(y / 16));
      ctx.fillStyle = bands[band];
      ctx.fillRect(0, y, night.width, 1);
      if (band + 1 < bands.length && y % 16 > 8) {
        ctx.fillStyle = bands[band + 1];
        for (let x = 0; x < night.width; x++) {
          if (hash(x, y, 44) < (y % 16 - 8) / 8) ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    for (let i = 0; i < 96; i++) {
      const x = Math.floor(hash(21, i, 19) * 512);
      const y = Math.floor(hash(i, 11, 33) * 65) + 2;
      ctx.fillStyle = i % 7 === 0 ? '#adaacf' : i % 3 === 0 ? '#69698e' : '#53567d';
      ctx.fillRect(x, y, i % 23 === 0 ? 2 : 1, 1);
    }
    const circle = (x, y, r, color) => {
      ctx.fillStyle = color;
      for (let row = -r; row <= r; row++) {
        const half = Math.floor(Math.sqrt(r ** 2 - row ** 2));
        ctx.fillRect(x - half, y + row, half * 2 + 1, 1);
      }
    };
    circle(346, 25, 16, '#6d6c9b36');
    circle(346, 25, 12, '#a3a2bf49');
    circle(346, 25, 9, '#d7d4da');
    circle(351, 22, 8, '#312d50');
    for (let x = 0; x < night.width; x++) {
      const gentleRidge = 72 - Math.abs(Math.sin(x * .022) * 13 + Math.sin(x * .044) * 7);
      const lower = 82 - Math.abs(Math.sin((x + 25) * .029) * 9 + Math.cos(x * .066) * 5);
      const far = Math.round(gentleRidge + hash(x, 8) * 2);
      const near = Math.round(lower + hash(x, 2) * 2);
      ctx.fillStyle = '#4b557a';
      ctx.fillRect(x, far, 1, horizon - far + 10);
      if (x % 3 !== 2 && far < 65) {
        ctx.fillStyle = '#6e7799';
        ctx.fillRect(x, far, 1, 2);
      }
      ctx.fillStyle = '#323b60';
      ctx.fillRect(x, near, 1, horizon - near + 14);
      ctx.fillStyle = '#464f72';
      ctx.fillRect(x, near, 1, 1);
    }
    return night;
  }

  function sky(ctx, view, strength, depth) {
    ctx.save();
    ctx.globalAlpha = strength;
    const offset = Math.sin((view.distance - depth) / 870) * 25;
    ctx.drawImage(skyline(), -64 - Math.round(offset), 0);
    ctx.restore();
  }

  function fir(key) {
    if (trees.has(key)) return trees.get(key);
    const tall = key % 2 ? 72 : 68;
    const wide = key % 3 ? 43 : 47;
    const stem = Math.floor(wide / 2);
    const canvas = document.createElement('canvas');
    canvas.width = wide;
    canvas.height = tall;
    const ctx = canvas.getContext('2d');
    const shade = key > 4 ? ['#202b48', '#293752', '#3f4b65', '#5d6b87'] : ['#142538', '#24394e', '#415870', '#70819a'];
    const frost = key > 4 ? ['#626f8b', '#8795ae'] : ['#8d9fbd', '#b9c9dd'];
    ctx.fillStyle = '#46394c';
    ctx.fillRect(stem - 2, tall - 15, 5, 15);
    ctx.fillStyle = '#7b6975';
    ctx.fillRect(stem - 2, tall - 10, 1, 8);
    const boughs = [2, 13, 23, 35, 44];
    for (let b = boughs.length - 1; b >= 0; b--) {
      const top = boughs[b] + key % 3;
      const length = 19 + b;
      for (let dy = 0; dy < length; dy++) {
        const y = top + dy;
        const p = dy / length;
        const reach = 2 + (8 + b * 3.2) * p;
        for (let x = 1; x < wide - 1; x++) {
          const side = x - stem + .9 * Math.sin(b + key);
          const edge = Math.abs(side) + hash(x, y, key * 13) * 4;
          if (edge > reach + Math.sin(x * .85 + b) * 2.3) continue;
          if (dy > length - 5 && hash(x, y, b + key) > .67) continue;
          const shelves = Math.floor((dy + Math.abs(side) * -.45 + hash(x, y, b) * 6) / 4) % 4;
          if (dy < length * .53 && shelves === 1 && hash(x, y, key * 7) > .32) {
            ctx.fillStyle = frost[side < 0 && hash(x, y) > .54 ? 1 : 0];
          } else {
            const lum = shelves === 2 ? 2 : side < 0 ? 1 : 0;
            ctx.fillStyle = shade[Math.max(0, lum - (dy > length * .85 ? 1 : 0))];
          }
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    trees.set(key, canvas);
    return canvas;
  }

  function bitmap(ctx, view, sprite, x, y, z, height, angle = 0) {
    if (z <= view.distance + 1) return;
    const [sx, sy] = view.project(x, y, z);
    const h = Math.max(1, Math.round(height * view.scaleAt(z)));
    const w = Math.max(1, Math.round(h * sprite.width / sprite.height));
    ctx.save();
    ctx.translate(Math.round(sx), Math.round(sy));
    if (angle) ctx.rotate(angle);
    ctx.drawImage(sprite, -Math.round(w / 2), -h, w, h);
    ctx.restore();
  }

  function scenery(ctx, view, woodland, queue, end, spread = 1, clearingSide = 0) {
    const first = Math.max(0, Math.floor((view.distance - woodland.z) / 49));
    for (let i = first; i < first + 17; i++) {
      for (const side of [-1, 1]) {
        const seed = i * 7 + (side < 0 ? 9 : 21);
        const z = woodland.z + i * 49 + hash(seed, 6) * 29;
        if (z + 24 >= end) continue;
        const gap = i % 6 === 4 ? 58 : 0;
        const opening = side === clearingSide && z >= end - 255 ? 72 : 0;
        const near = side * (85 + hash(seed, 16) * 41 + gap + opening) * spread;
        const far = side * (155 + hash(seed, 21) * 110) * spread;
        const height = 37 + hash(seed, 29) * 66;
        const farZ = z + 24;
        queue(farZ, () => bitmap(ctx, view, fir(5 + seed % 4), far, 0, farZ, 80 + seed % 33));
        queue(z, () => {
          const p = (x, offset) => view.project(x, .12, z + offset);
          const width = 8 + height * .16;
          shape(ctx, '#59698363', [p(near - width, 2), p(near, -1), p(near + width * .8, 3), p(near + side * width * 2, 13)]);
          bitmap(ctx, view, fir(seed % 5), near, 0, z, height);
        });
        if (i % 3 === 2 || i === 0) {
          const depth = z + 17;
          queue(depth, () => {
            const x = side * (68 + hash(seed, 33) * 18);
            const p = (dx, y, dz = 0) => view.project(x + dx, y, depth + dz);
            shape(ctx, '#53627d', [p(-7, 0), p(-3, 5), p(5, 6, 2), p(11, 1, 5), p(7, 0, 7)]);
            shape(ctx, '#92a0b7', [p(-5, 3), p(-3, 6), p(5, 6, 2), p(7, 4, 3), p(0, 3, 1)]);
          });
        }
      }
    }
  }

  function rider(ctx, view, state, lean, queue) {
    if (!state) return;
    const { z, lane, age, braking, hit, hitAge, landingZ } = state;
    const x = lane * 30;
    if (age < 0) {
      queue(z, () => {
        const [px, py] = view.project(x, 0, z);
        const scale = view.scaleAt(z);
        if (braking) {
          const streak = (dx, dz) => view.project(x + dx, .15, z - dz);
          shape(ctx, '#191825ad', [streak(-1, 0), streak(2, 0), streak(7, braking * 38), streak(4, braking * 35)]);
        }
        const roll = lean * .43 + braking * (.71 + Math.sin(age * 26) * .28);
        window.Level4Rider.draw(ctx, px, py, Math.round(42 * scale), { rival: true, livery: 1, roll });
        if (braking) {
          ctx.fillStyle = '#b73e56a8';
          ctx.fillRect(Math.round(px - 6 * scale), Math.round(py - 15 * scale), Math.round(12 * scale), Math.max(2, Math.round(5 * scale)));
          ctx.fillStyle = '#ffae82';
          ctx.fillRect(Math.round(px - 3 * scale), Math.round(py - 14 * scale), Math.max(2, Math.round(7 * scale)), 1);
        }
      });
      return;
    }
    const slide = 1 - (1 - clamp(age / .91)) ** 2;
    const side = -lane || -1;
    const bikeSide = state.bikeSide ?? side;
    const bikeZ = (state.fallZ ?? landingZ - 64) + slide * 142;
    const bikeX = x + (bikeSide * 95 - x) * slide;
    const bikeLift = 7 * Math.abs(Math.sin(age * 19)) * (1 - slide);
    const bikeCel = age < .11 ? 0 : age < .25 ? 1 : age < .46 ? 2 : 3;
    queue(bikeZ, () => {
      if (age > .14 && age < .78) scrape(ctx, view, bikeX, bikeZ, bikeSide, age);
      crashCel(ctx, view, images['forest-crash-bike'], bikeCel, bikeX, bikeZ, bikeLift, .66, 14, bikeSide < 0);
    });
    const roadX = x + side * 16 * clamp(age / .48);
    if (!hit) {
      queue(z, () => {
        const bodyAge = age * (state.emphasis ? 1.52 : 1);
        const air = clamp(bodyAge / .32);
        const lift = (8 + 37 * air) * (1 - air);
        const cel = bodyAge < .14 ? 0 : bodyAge < .32 ? 1 : bodyAge < .51 ? 2 : 3;
        const headlight = .30 * clamp(1 - (z - view.distance - playerDepth) / 110);
        crashCel(ctx, view, images['forest-crash-rider'], cel, roadX, z, lift, state.emphasis ? .78 : .65,
          cel < 2 ? 11 : 19, side > 0, headlight);
      });
    } else {
      mark(ctx, view, roadX, landingZ, hitAge);
    }
  }

  function crashCel(ctx, view, atlas, frame, x, z, lift, size, shadow, mirror, light = 0) {
    const [sx, ground] = view.project(x, 0, z);
    const scale = view.scaleAt(z);
    const pixel = scale * size;
    ctx.fillStyle = lift > 2 ? '#17172877' : '#171423c4';
    ctx.beginPath();
    ctx.ellipse(sx, ground, Math.max(1, shadow * scale), Math.max(1, 3 * scale), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(Math.round(sx), Math.round(ground - lift * scale));
    if (mirror) ctx.scale(-1, 1);
    if (light) ctx.filter = 'brightness(' + (1 + light) + ')';
    ctx.drawImage(atlas, frame * 80, 0, 80, 72,
      -Math.round(40 * pixel), -Math.round(70 * pixel), Math.round(80 * pixel), Math.round(72 * pixel));
    ctx.restore();
  }

  function scrape(ctx, view, x, z, side, age) {
    const point = (dx, dz) => view.project(x - side * dx, .18, z - dz);
    shape(ctx, '#211c30a0', [point(-1, 1), point(2, 0), point(23, 35), point(17, 26)]);
    const heat = 1 - clamp((age - .25) / .53);
    for (let i = 0; i < 7; i++) {
      const step = (age * (5 + i) + hash(i, 2)) % 1;
      const [px, py] = view.project(x - side * (4 + 30 * step), 1 + 8 * Math.sin(Math.PI * step), z - 33 * step);
      ctx.fillStyle = i % 2 ? '#eec198' : '#d97b69';
      ctx.globalAlpha = heat * (1 - step);
      ctx.fillRect(Math.round(px), Math.round(py), 2, 1);
    }
    ctx.globalAlpha = 1;
  }

  function mark(ctx, view, x, z, age) {
    const width = 11 + clamp(age / .24) * 9;
    const length = 14 + clamp(age / .46) * 58;
    const at = (dx, dz, y = .2) => view.project(x + dx, y, Math.max(view.distance + 1, z + dz));
    if (z + length <= view.distance + 1) return;
    for (let i = 0; i < 12; i++) {
      const offset = i * length / 12;
      if (z + offset + length / 12 <= view.distance + 1) continue;
      const spread = width * (1 - i * .058) * (.72 + hash(i, 16) * .47);
      shape(ctx, i % 3 ? '#76223c' : '#9a3047',
        [at(-spread, offset), at(spread * .82, offset + 2), at(spread, offset + length / 12), at(-spread * .78, offset + length / 12)]);
    }
    if (age >= .38) return;
    for (let i = 0; i < 28; i++) {
      const x = (hash(i, 22) - .5) * (29 + age * 147);
      const z = age * (26 + hash(i, 47) * 194);
      const lift = Math.sin(Math.PI * age / .38) * (7 + hash(i, 28) * 49);
      const [sx, sy] = at(x, z, lift);
      if (sy < 0 || sy > ctx.canvas.height) continue;
      ctx.fillStyle = ['#aa374a', '#79213e', '#d45860'][i % 3];
      ctx.fillRect(Math.round(sx), Math.round(sy), i % 5 ? 2 : 4, 1 + i % 3);
    }
  }

  function smoke(ctx, view, puffs) {
    for (const puff of puffs) {
      const { age, z, x, pressure } = puff;
      if (z <= view.distance - 23) continue;
      const frame = Math.min(3, Math.floor(age / .098));
      const [px, py] = view.project(x + age * 29, .45 + age * 5, z);
      const scale = view.scaleAt(z) * (.44 + age * .44);
      const width = Math.max(1, Math.round(56 * scale));
      const height = Math.max(1, Math.round(20 * scale));
      ctx.save();
      ctx.globalAlpha = pressure * (1 - clamp(age / .46));
      ctx.drawImage(images['filya-drift-smoke'], 56 * frame, 0, 56, 20,
        Math.round(px - 6 * scale), Math.round(py - 18 * scale), width, height);
      ctx.restore();
    }
  }

  window.Level4Woodland = { sky, scenery, rider, smoke, fir };
})();
