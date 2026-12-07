(() => {
  const oil = { edge: '#443d50', pool: '#252532', midtone: '#333a48', sheen: '#586e77', bright: '#a4b9ae', tint: '#675572' };
  const waste = { edge: '#66543a', pool: '#4e3827', midtone: '#735038', sheen: '#a1844c', bright: '#c4aa6b', tint: '#766640' };
  const jacket = [
    { shadow: '#301e2f', mid: '#75464b', light: '#a47160', hair: '#382331' },
    { shadow: '#262b3a', mid: '#526b76', light: '#94ada8', hair: '#39313b' },
  ];
  const frames = new Map();
  const clamp = value => Math.max(0, Math.min(1, value));
  const mix = (a, b, p) => a + (b - a) * p;

  function shape(ctx, fill, points) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(Math.round(x), Math.round(y));
    ctx.closePath();
    ctx.fill();
  }

  function resident(variant, pose) {
    const key = variant * 3 + pose;
    if (frames.has(key)) return frames.get(key);
    const canvas = document.createElement('canvas');
    canvas.width = 31;
    canvas.height = 27;
    const ctx = canvas.getContext('2d');
    const { shadow, mid, light, hair } = jacket[variant];
    const pixel = (color, x, y, w, h) => {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    };
    const h = pose === 2 ? 3 : pose === 1 ? 0 : 2;
    const b = [[22, 18], [23, 12], [25, 16]][pose];
    shape(ctx, '#201824', [[3,26],[4,17],[8,13],[15,11],[19,15],[23,18],[25,22],[22,25],[16,25],[15,27]]);
    shape(ctx, shadow, [[4,25],[5,18],[11,14],[16,13],[19,16],[22,19],[21,23],[16,24],[13,26]]);
    shape(ctx, mid, [[6,23],[7,18],[13,15],[17,15],[21,19],[18,21],[14,20],[13,25]]);
    shape(ctx, light, [[7,18],[10,16],[15,15],[15,17],[11,18],[9,21],[7,21]]);
    pixel(shadow, 9, 23, 8, 2);
    shape(ctx, '#201824', [[8,7+h],[10,3+h],[16,2+h],[20,5+h],[20,9+h],[22,11+h],[20,12+h],[20,15+h],[15,16+h],[11,13+h],[9,12+h]]);
    shape(ctx, '#b36e54', [[11,7+h],[14,6+h],[19,7+h],[19,10+h],[21,11+h],[19,12+h],[18,14+h],[15,14+h],[12,11+h]]);
    shape(ctx, '#eab076', [[13,7+h],[18,7+h],[18,10+h],[20,11+h],[18,12+h],[16,11+h],[15,9+h],[13,9+h]]);
    shape(ctx, hair, [[9,8+h],[10,5+h],[13,3+h],[17,3+h],[20,6+h],[19,7+h],[15,6+h],[12,9+h],[12,11+h],[10,11+h]]);
    pixel(variant ? '#6d6a64' : '#794941', 12, 4+h, 5, 1);
    pixel('#382331', 17, 9+h, 2, 1);
    pixel('#7b4140', 16, 13+h, 3, 1);
    shape(ctx, '#201824', [[13,16],[17,15],[19,19],[b[0]+2,b[1]+1],[b[0]+3,b[1]+5],[b[0]-1,b[1]+7],[17,24],[14,22]]);
    shape(ctx, mid, [[14,17],[17,17],[19,20],[b[0],b[1]+2],[b[0]+1,b[1]+5],[18,23],[16,22]]);
    pixel(light, 16, 18, 2, 2);
    if (pose < 2) {
      shape(ctx, '#192127', [[b[0]-5,b[1]],[b[0]+6,b[1]],[b[0]+7,b[1]+2],[b[0]+5,b[1]+5],[b[0]-3,b[1]+5]]);
      shape(ctx, '#59656a', [[b[0]-4,b[1]+2],[b[0]+6,b[1]+2],[b[0]+4,b[1]+4],[b[0]-2,b[1]+4]]);
      pixel('#a4b8ad', b[0]-4,b[1]+1,10,1);
    } else {
      shape(ctx, '#1b2328', [[20,12],[26,12],[30,16],[28,20],[24,20],[22,17]]);
      shape(ctx, '#728084', [[21,13],[26,13],[29,16],[27,18],[24,17]]);
      pixel('#a4b8ad',24,13,3,1);
    }
    pixel('#d69972', b[0]-1, b[1]+2, 3, 2);
    frames.set(key, canvas);
    return canvas;
  }

  function residentAt(ctx, view, time, event, source) {
    const { x, y, z, side } = source;
    if (z <= view.distance + 4 || time >= event.splash + .33) return;
    const appear = clamp((time - event.reveal) / .24);
    const withdraw = clamp((event.splash + .33 - time) / .22);
    const lift = Math.min(appear, withdraw);
    const pose = time < event.pour - .25 ? 0 : time < event.pour ? 1 : 2;
    const scale = view.scaleAt(z);
    const wall = (dz, altitude) => view.project(x - side * .6, y + altitude, z + dz);
    ctx.save();
    ctx.globalAlpha = lift;
    shape(ctx, '#291c24', [wall(-9,-2),wall(-9,23),wall(9,23),wall(9,-2)]);
    shape(ctx, '#48302c', [wall(-7,1),wall(-7,22),wall(-5,22),wall(-5,0)]);
    const [px, py] = view.project(x - side * (3 + 4 * lift), y - (1 - lift) * 13, z);
    const cel = resident(side > 0 ? 1 : 0, pose);
    const w = Math.max(4, Math.round(29 * scale));
    const h = Math.max(3, Math.round(24 * scale));
    ctx.translate(Math.round(px), Math.round(py));
    ctx.scale(-side, 1);
    ctx.drawImage(cel, -Math.round(w * .47), -h, w, h);
    ctx.restore();
    if (lift > .05) shape(ctx, '#927966', [wall(-12,-1),wall(-12,1),wall(12,1),wall(12,-1)]);
  }

  function noise(x, y, seed = 0) {
    return (((Math.imul(x + 13, 374761393) ^ Math.imul(y + seed + 19, 668265263)) >>> 5) & 255) / 255;
  }

  function buildPool(tone) {
    const canvas = document.createElement('canvas');
    canvas.width = 60;
    canvas.height = 46;
    const ctx = canvas.getContext('2d');
    const lobes = [[0, 0, .85, .74], [-.46, .22, .39, .40], [.56, -.26, .34, .41],
      [.33, .57, .41, .32], [-.33, -.54, .31, .29], [-.70, -.24, .20, .19]];
    for (let y = 0; y < canvas.height; y++) {
      const oy = (y + .5 - canvas.height / 2) / (canvas.height / 2);
      for (let x = 0; x < canvas.width; x++) {
        const ox = (x + .5 - canvas.width / 2) / (canvas.width / 2);
        const grain = noise(x, y);
        let edge = Infinity;
        for (const [cx, cy, wx, wy] of lobes) {
          edge = Math.min(edge, ((ox - cx) / wx) ** 2 + ((oy - cy) / wy) ** 2);
        }
        edge += Math.sin(x * 1.42 + y * .48) * .075 + (grain - .5) * .22;
        if (edge > 1.04) {
          if (edge > 1.24 || grain < .92) continue;
          ctx.fillStyle = tone.edge;
        } else {
          const ribbon = Math.sin(y * .86 + Math.sin(x * .21) * 1.2) + grain * .44;
          const glint = noise(Math.floor(x / 4), y, 23);
          const shine = ribbon > 1.06 && glint > .36;
          ctx.fillStyle = edge > .89 ? tone.edge : shine
            ? glint > .86 && edge < .67 ? tone.bright : tone.sheen
            : ribbon < -.76 && grain > .45 ? tone.midtone
              : ribbon > .74 && glint < .29 ? tone.tint : tone.pool;
        }
        ctx.fillRect(x, y, 1, 1);
      }
    }
    return canvas;
  }

  function buildDrops(tone) {
    return [0, 1, 2, 3].map(variant => {
      const canvas = document.createElement('canvas');
      canvas.width = 19;
      canvas.height = 11;
      const ctx = canvas.getContext('2d');
      for (let x = 0; x < canvas.width; x++) {
        const u = x / (canvas.width - 1);
        const center = 5 + Math.sin(u * 5 + variant * 1.5) * .92;
        const arc = Math.sin(Math.PI * u);
        const half = (.5 + (2 + u * 2.7) * arc) * (.79 + variant * .13);
        for (let y = 0; y < canvas.height; y++) {
          const d = (y - center) / half;
          const fleck = noise(x, y, variant * 13);
          if (Math.abs(d) > 1 + .21 * (fleck - .4)) continue;
          ctx.fillStyle = d > .62 || Math.abs(d) > .84 ? tone.edge
            : d < -.26 ? fleck > .52 ? tone.bright : tone.sheen : fleck > .72 ? tone.sheen : tone.midtone;
          ctx.fillRect(x, y, 1, 1);
        }
      }
      return canvas;
    });
  }

  const liquidArt = new Map();

  function liquid(tone) {
    if (!liquidArt.has(tone)) liquidArt.set(tone, { pool: buildPool(tone), drops: buildDrops(tone) });
    return liquidArt.get(tone);
  }

  function drawDrop(ctx, cel, x, y, length, width, angle) {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.rotate(angle);
    const w = Math.max(2, Math.round(length));
    const h = Math.max(1, Math.round(width));
    ctx.drawImage(cel, -Math.round(w / 2), -Math.round(h / 2), w, h);
    ctx.restore();
  }

  function pool(ctx, view, time, event, source) {
    if (time < event.splash || event.z + 27 <= view.distance) return;
    const age = time - event.splash;
    const { tone, targetX } = source;
    const { pool, drops } = liquid(tone);
    const spread = .36 + .64 * (1 - (1 - clamp(age / .24)) ** 2);
    const wide = (event.sides.length === 2 ? 31 : 23) * spread;
    const depth = 27 * spread;
    for (let row = 0; row < pool.height; row++) {
      const z = event.z + depth * (1 - 2 * row / (pool.height - 1));
      if (z <= view.distance + 1) break;
      const [x0, y0] = view.project(targetX - wide, .13, z);
      const [x1] = view.project(targetX + wide, .13, z);
      const [, y1] = view.project(targetX, .13, z - depth * 2 / (pool.height - 1));
      ctx.drawImage(pool, 0, row, pool.width, 1, Math.round(x0), Math.floor(y0),
        Math.max(1, Math.round(x1 - x0)), Math.max(1, Math.ceil(y1) - Math.floor(y0)));
    }
    if (age >= .49) return;
    for (let i = 0; i < 21; i++) {
      const speed = 16 + (i * 13 % 34);
      const life = .27 + (i * 7 % 13) / 60;
      if (age >= life) continue;
      const angle = i * 2.39996;
      const z = event.z + Math.sin(angle) * (4 + speed * age);
      if (z <= view.distance + 1) continue;
      const x = targetX + Math.cos(angle) * (4 + speed * age);
      const lift = 1 + Math.sin(Math.PI * age / life) * (5 + i * 3 % 16);
      const [px, py] = view.project(x, lift, z);
      const scale = view.scaleAt(z);
      const radius = scale * (i % 4 === 0 ? 6 : 3.5);
      drawDrop(ctx, drops[i % 4], px, py, radius * 1.6, radius, Math.sin(angle * 2) * 1.1 + (age / life - .5));
    }
  }

  function stream(ctx, view, time, event, source) {
    const elapsed = time - event.pour;
    if (elapsed < 0 || time > event.splash + .22) return;
    const { x, y, z, side, targetX, tone } = source;
    const { drops } = liquid(tone);
    const span = event.splash - event.pour;
    const point = (p, spread = 0) => {
      const depth = mix(z, event.z, p) + spread * p;
      const height = mix(y + 8.5, 1, p ** 1.6) + Math.sin(Math.PI * p) * 8 + spread * p * .75;
      return view.project(mix(x - side * 13, targetX, p) + spread * p, height, depth);
    };
    for (let i = 0; i < 18; i++) {
      const seed = i * 29 % 21;
      const progress = (elapsed - i * .015) / span;
      if (progress < 0 || progress > 1 || mix(z, event.z, progress) <= view.distance + 1) continue;
      const sideDrift = (seed - 10) * .43;
      const [px, py] = point(progress, sideDrift);
      const [tx, ty] = point(clamp(progress + .036), sideDrift);
      const scale = view.scaleAt(mix(z, event.z, progress));
      const size = i % 4 === 2 ? 3.4 : 7 + .25 * seed;
      drawDrop(ctx, drops[i % 4], px, py, size * scale * (1.7 + progress * .65),
        size * scale * (1.0 - progress * .19), Math.atan2(ty - py, tx - px));
      if (i % 3 === 1 && progress > .21) {
        const sign = i % 2 ? 1 : -1;
        const [dx, dy] = point(progress - .062, sideDrift + sign * (8 + progress * 9));
        drawDrop(ctx, drops[seed % 4], dx, dy, 4.5 * scale, 3.3 * scale, sign * .75);
      }
    }
  }

  function ground(ctx, view, time, events) {
    for (const event of events) for (const source of event.sources) pool(ctx, view, time, event, source);
  }

  function draw(ctx, view, time, events) {
    for (const event of events) {
      for (const source of event.sources) residentAt(ctx, view, time, event, source);
      for (const source of event.sources) stream(ctx, view, time, event, source);
    }
  }

  function source(site, side, lane) {
    return { ...site, side, targetX: 30 * lane, tone: side > 0 ? oil : waste };
  }

  window.Level4StreetSpill = { ground, draw, source };
})();
