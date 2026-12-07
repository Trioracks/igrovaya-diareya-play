(() => {
  const { images } = window.Level4Art;
  const wallAt = .31;
  const southWallAt = .42;
  const riverAt = .37;
  const clamp = value => Math.max(0, Math.min(1, value));
  const mix = (from, to, p) => from + (to - from) * p;

  function paint(ctx, fill, points) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(Math.round(points[0][0]), Math.round(points[0][1]));
    for (const [x, y] of points.slice(1)) ctx.lineTo(Math.round(x), Math.round(y));
    ctx.fill();
  }

  function stamp(ctx, view, name, x, y, z, size, angle, flip = false) {
    if (z <= view.distance - 20) return;
    const image = images[name];
    const [px, py] = view.project(x, y, z);
    const height = Math.round(size * view.scaleAt(z));
    const width = Math.round(height * image.width / image.height);
    ctx.save();
    ctx.translate(Math.round(px), Math.round(py));
    ctx.rotate(angle);
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(image, -Math.round(width / 2), -height, width, height);
    ctx.restore();
  }

  function flight(ctx, view, hit, site, contactAt) {
    const p = clamp(hit.age / contactAt);
    const lateral = p * (2 - p);
    const x = mix(hit.side * 17, site.x, lateral);
    const z = mix(hit.z, site.z, p);
    const gap = Math.min(1, hit.age / .12);
    if (gap < .40) {
      const [px, py] = view.project(x, 0, z);
      window.Level4Rider.draw(ctx, px, py, Math.round(34 * view.scaleAt(z)), { rival: true, roll: hit.side * p * 1.8 });
      return;
    }
    const arc = Math.sin(p * Math.PI);
    const body = p > .6 ? 'rival-tumble' : 'rival-vault';
    const water = hit.result === 'river';
    stamp(ctx, view, 'crash-bike', x - hit.side * 8 * gap, arc * 11, z - gap * 8, 15, hit.side * (.14 + p * .55), hit.side > 0);
    stamp(ctx, view, body, x + hit.side * 4 * (1 - p), arc * 22 + (water ? 10 * (1 - p) : 14 + p * 5), z, 27,
      hit.side * (.10 + p * .58), hit.side > 0);
  }

  function wall(ctx, view, site, age) {
    const spread = 48 * (1 - Math.exp(-age * 5));
    const bodyZ = site.z + spread;
    const bodyY = Math.max(0, 18 - spread * .42);
    if (bodyZ <= view.distance + 1) return;
    const inward = -Math.sign(site.x);
    const x = site.x + inward * .3;
    const yAt = z => Math.max(2, 24 - (z - site.z) * .44);
    const row = (z, delta) => view.project(x, yAt(z) + delta, z);
    const start = Math.max(site.z - 1, view.distance + 2);
    for (let z = start; z < bodyZ; z += 3.5) {
      const next = Math.min(z + 4, bodyZ);
      const seed = Math.floor(z) % 4;
      const thickness = [3.8, 5.2, 2.4, 4.4][seed];
      paint(ctx, seed % 2 ? '#6d2039' : '#52172d', [row(z, -thickness), row(z, thickness), row(next, thickness * .69), row(next, -thickness * .61)]);
      paint(ctx, '#9a394e', [row(z + .4, -1), row(z + .4, 1.4), row(next, .8), row(next, -.7)]);
      if (seed === 1) paint(ctx, '#672139', [row(z, -5), row(z + .8, -8), row(next, -6)]);
    }
    if (age < .12) {
      for (let i = 0; i < 9; i++) {
        const z = site.z + i * (1 + age * 17);
        const glow = view.project(site.x + inward * (1 + i * .8), 6 + (i % 3) * 3, z);
        const [px, py] = glow.map(Math.round);
        ctx.fillStyle = i % 2 ? '#f2a353' : '#ffd28a';
        ctx.fillRect(px, py, 2, 1);
      }
    }
    stamp(ctx, view, 'crash-bike', site.x + inward * 7, 0, site.z + spread * .48, 14, -inward * .40, inward < 0);
    if (age < .59) stamp(ctx, view, age < .15 ? 'rival-wall' : 'rival-skid', site.x + inward * 3.2, bodyY, bodyZ, 27, -inward * age * .9, inward < 0);
  }

  function river(ctx, view, site, age) {
    if (site.z <= view.distance + 2 || age > .85) return;
    const [x, y] = view.project(site.x, 0, site.z);
    const scale = view.scaleAt(site.z);
    const spread = 27 + age * 115;
    ctx.save();
    ctx.globalAlpha = clamp(1 - age / .85);
    ctx.drawImage(images.foam, Math.round(x - spread / 2), Math.round(y - spread * .10), Math.round(spread), 10);
    const lift = Math.sin(Math.PI * clamp((age + .065) / .56));
    if (lift > .05) {
      const w = Math.round((31 + lift * 25) * scale);
      const h = Math.round(42 * lift * scale);
      ctx.drawImage(images.splash, Math.round(x - w / 2), Math.round(y - h + 4), w, h);
    }
    ctx.restore();
  }

  function wheelShadow(ctx, view, x, z, width) {
    if (z <= view.distance) return;
    const [px, py] = view.project(x, .12, z);
    const scale = view.scaleAt(z);
    ctx.fillStyle = '#21172865';
    ctx.beginPath();
    ctx.ellipse(px, py, width * scale, 1.6 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function wallBreak(ctx, view, side, site, age) {
    const { x, z, texture } = site;
    if (age < 0 || z < view.distance + 1) return;
    const at = (out, y, depth) => view.project(x - side * out, y, z + depth);
    const mortars = [
      ['#b2a08a', '#7b6e65', '#d2bc9f'],
      ['#b78d70', '#825c50', '#e3b889'],
      ['#aa9b7d', '#716b59', '#d3bf99'],
    ];
    const [stone, cut, lit] = mortars[texture];
    paint(ctx, '#54403d', [at(.7, 7, -7), at(.7, 15, -3), at(.7, 19, 3), at(.7, 15, 11), at(.7, 8, 7), at(.7, 5, 0)]);
    paint(ctx, cut, [at(.8, 13, -4), at(.8, 17, 3), at(.8, 14, 8), at(.8, 11, 3), at(.8, 9, -3)]);
    paint(ctx, stone, [at(.9, 8, -6), at(.9, 9, -2), at(.9, 6, 4), at(.9, 7, 0)]);

    if (age < .095) {
      const flash = 1 - age / .095;
      paint(ctx, '#f1884b', [at(0, 8, -5), at(4, 17, -8), at(8, 26, 4), at(22 * flash + 4, 13, 9), at(9, 6, 12)]);
      paint(ctx, '#ffe4a7', [at(1, 10, -5), at(5, 20, -1), at(13 * flash + 3, 14, 8), at(4, 9, 6)]);
    }

    for (let i = 0; i < 17 && age < .70; i++) {
      const seed = (i * 17 % 31) / 30;
      const rock = i < 10;
      const time = Math.min(age, .32 + seed * .20);
      const depth = (i % 5 - 2) * (3 + time * 29);
      if (z + depth < view.distance + 1) continue;
      const out = 2 + time * (17 + seed * 101);
      const y = Math.max(1, 9 + (i % 5) * 2 + time * (44 + seed * 83) - time ** 2 * 220);
      const [px, py] = at(out, y, depth);
      const size = Math.max(1, Math.round(view.scaleAt(z + depth) * (rock ? 2.4 + seed * 3.2 : 1.9)));
      const dx = Math.round(px);
      const dy = Math.round(py);
      if (rock) {
        const skew = Math.sin(i + time * 14) * size * .5;
        paint(ctx, cut, [[dx - size, dy], [dx + skew, dy - size], [dx + size, dy - 1], [dx + size - 1, dy + size * .65], [dx - 2, dy + size]]);
        paint(ctx, stone, [[dx - size, dy], [dx + skew, dy - size], [dx + size, dy - 1], [dx - 1, dy + 1]]);
        ctx.fillStyle = lit;
        ctx.fillRect(dx + Math.round(skew), dy - size, Math.max(1, Math.round(size / 2)), 1);
      } else if (age < .24) {
        paint(ctx, i % 2 ? '#f38748' : '#f9c374',
          [[dx, dy], [dx + side * size, dy - size], [dx + side * size * 4, dy - size * 2], [dx + side * size, dy]]);
      }
    }
  }

  const burstCels = [];
  const fireColors = ['#52242d', '#a3322b', '#e6532c', '#f7983c', '#ffcf68', '#ffefac', '#fff8d2'];
  const smokeColors = ['#302832', '#463842', '#5f494b', '#785b50', '#a87455'];
  const plumeLobes = [[0, 0, 14],[-9,-5,9],[7,-9,11],[11,1,7],[-14,-10,7],[-3,7,9],[2,-16,6],[12,-12,6],[-7,-18,6]];
  const metalParts = [
    ['..####..','.#++++#.','#++..++#','#+.gg.+#','#+.gg.+#','#++..++#','.#++++#.','..####..'],
    ['..+++...','.++ggg..','#ggrrr+.','###rrr+#','.##++###','..####..'],
    ['.gg......','+gg++....','.#gg++...','...gg++..','.....g++#','......###'],
    ['.##....','###rr..','##rffg.','.##rrg#','..##gg#','...###.'],
  ];
  const partColors = { '#': '#231d2a', '+': '#483b4b', g: '#948185', r: '#8b3136', f: '#f0844f' };
  const partCels = [];

  function burstCel(frame) {
    if (burstCels[frame]) return burstCels[frame];
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 58;
    const ctx = canvas.getContext('2d');
    const heat = Math.max(0, 1 - frame / 7);
    const expansion = [.43, .64, .79, .91, 1, 1.07, 1.13, 1.17, 1.20][frame];
    for (let y = 0; y < canvas.height; y++) {
      for (let x = 0; x < canvas.width; x++) {
        const px = (x - 32) / expansion;
        const py = (y - 34 + frame * .94) / expansion;
        const grain = Math.sin(x * 3.11 + y * 4.93) * .065 + Math.sin(x * 1.77 + y * 2.64) * .062;
        let face = -1;
        let center = -1;
        for (const [lx, ly, size] of plumeLobes) {
          const dist = ((px - lx) ** 2 + (py - ly) ** 2) / size ** 2;
          const weight = 1 - dist + grain;
          face = Math.max(face, weight);
          center = Math.max(center, weight - (Math.abs(lx) + Math.abs(ly)) * .019);
        }
        if (face < .017 || (frame > 5 && face < .17 + (frame - 5) * .095)) continue;
        const flame = heat > 0 && center + heat * .6 + grain > .56;
        const colors = flame ? fireColors : smokeColors;
        const shade = flame ? (center * .45 + heat * .55 + grain) : face * .57 + heat * .31 + grain;
        ctx.fillStyle = colors[Math.min(colors.length - 1, Math.max(0, Math.floor(shade * colors.length)))];
        ctx.fillRect(x, y, 1, 1);
      }
    }
    burstCels[frame] = canvas;
    return canvas;
  }

  function partCel(index) {
    if (partCels[index]) return partCels[index];
    const rows = metalParts[index];
    const canvas = document.createElement('canvas');
    canvas.width = rows[0].length;
    canvas.height = rows.length;
    const ctx = canvas.getContext('2d');
    rows.forEach((row, y) => Array.from(row).forEach((value, x) => {
      if (value === '.') return;
      ctx.fillStyle = partColors[value];
      ctx.fillRect(x, y, 1, 1);
    }));
    partCels[index] = canvas;
    return canvas;
  }

  function blast(ctx, view, side, site, age) {
    const { x, z } = site;
    if (age < 0 || age > .95) return;
    if (age < .62 && z + 15 > view.distance + 1) {
      const frame = age < .06 ? 0 : Math.min(8, 1 + Math.floor((age - .06) / .068));
      const [px, py] = view.project(x - side * (11 + age * 29), 13 + age * 32, z + 15 + age * 12);
      const scale = view.scaleAt(z + 15) * 1.11;
      const w = Math.round(64 * scale);
      const h = Math.round(58 * scale);
      ctx.save();
      ctx.globalAlpha = age < .38 ? 1 : clamp((.62 - age) / .24);
      ctx.drawImage(burstCel(frame), Math.round(px - w / 2), Math.round(py - h * .59), w, h);
      ctx.restore();
    }

    for (let i = 0; i < 13; i++) {
      const seed = i * 19 % 23 / 22;
      const t = age - i % 4 * .013;
      if (t < 0) continue;
      const move = Math.min(t, .44 + seed * .20);
      const depth = z + (i % 5 - 1.2) * (3 + 25 * move) + 32 * move;
      if (depth <= view.distance + 1) continue;
      const lift = Math.max(2, 8 + move * (32 + 96 * seed) - 155 * move ** 2);
      const [px, py] = view.project(x - side * (7 + move * (28 + 80 * seed)), lift, depth);
      const type = i < 2 ? 0 : i % 3 + 1;
      const cel = partCel(type);
      const scale = view.scaleAt(depth) * (i < 4 ? 1.05 : .50 + seed * .36);
      const w = Math.max(1, Math.round(cel.width * scale));
      const h = Math.max(1, Math.round(cel.height * scale));
      ctx.save();
      ctx.translate(Math.round(px), Math.round(py));
      ctx.rotate(side * (seed * 6 + move * (i % 2 ? 12 : -13)));
      ctx.drawImage(cel, -Math.round(w / 2), -Math.round(h / 2), w, h);
      ctx.restore();
      if (t < .26 && i % 2 === 0) {
        const streak = Math.round(scale * (4 + 8 * seed) * (1 - t / .29));
        paint(ctx, i % 4 ? '#ee793e' : '#ffe399', [[px,py],[px + side * streak,py - streak * .55],[px + side * (streak - 2),py - streak * .25]]);
      }
    }
  }


  function wallStreak(ctx, view, side, surface, start, end, age, origin) {
    const from = Math.max(start, view.distance + 1);
    const to = Math.min(end, surface.far - 1);
    if (to <= from) return;
    const at = (z, y) => view.project(surface.x - side * .53, y, z);
    const heightAt = z => 26 - (z - origin) * .045 + 3 * Math.sin((z - start) / 17);
    const outerTop = [], outerBottom = [], top = [], bottom = [], reflection = [], reflectionEdge = [];
    function mark(z) {
      const i = Math.floor(z / 2.45);
      const strength = clamp((z - start + 5) / 13) * clamp((to + 15 - z) / 18);
      const center = heightAt(z);
      const high = center + strength * (7.2 + 2.5 * Math.sin(z * .24) + (i * 19 % 11) * .18);
      const low = center - strength * (8.4 + 3.8 * Math.sin(z * .19 + 1.4) + (i * 7 % 13) * .18);
      outerTop.push(at(z, high + .8));
      outerBottom.unshift(at(z, low - 2.3));
      top.push(at(z, high - 1.7));
      bottom.unshift(at(z, low + 2.1));
      reflection.push(at(z, center + strength * (1.5 + (i % 3) * .8)));
      reflectionEdge.unshift(at(z, center - 1.1 + (i % 4) * .35));
      if (i % 3 === 1) {
        const drip = (3 + i * 7 % 11) * clamp((age - (z - origin) / 190) / .26);
        paint(ctx, '#6d192b', [at(z, low + 4),at(z + 1.8,low + 3),at(z + .3,Math.max(1,low - drip))]);
      }
    }
    for (let z = from; z < to; z += 2.45) mark(z);
    mark(to);
    paint(ctx, '#4e172b', [...outerTop, ...outerBottom]);
    paint(ctx, '#832039', [...top, ...bottom]);
    paint(ctx, '#a02b3e', [...reflection, ...reflectionEdge]);

    for (let i = Math.ceil(from / 1.68); i * 1.68 < to; i++) {
      const z = i * 1.68;
      const offset = (i * 19 % 29) - 14;
      const [px, py] = at(z + .3, heightAt(z) + offset);
      ctx.fillStyle = ['#54202d', '#701d36', '#bd4758', '#96283b'][i % 4];
      ctx.fillRect(Math.round(px), Math.round(py), i % 4 ? 1 : 2, 1 + (i * 13 % 3));
    }
  }

  function slideAlongWall(ctx, view, hit, site, age) {
    const { side } = hit;
    const start = site.z + 14;
    const next = site.next;
    const progress = Math.min(1.03, age);
    const end = Math.min(next.far - 4, start + progress * 173 + 22 * (1 - Math.exp(-progress * 5)));
    wallStreak(ctx, view, side, site, start, end, age, start);
    if (end > next.z) wallStreak(ctx, view, side, next, next.z, end, age, start);
    if (end <= view.distance - 1 || age >= 1.17) return;

    const acrossGap = clamp((end - site.far) / (next.z - site.far));
    const gapLift = Math.sin(acrossGap * Math.PI) * 7;
    const drop = clamp((age - .89) / .27);
    const x = mix(site.x, next.x, acrossGap) - side * (5.5 + gapLift * .45 + drop * 3);
    const height = Math.max(1, 12 - (end - start) * .043 + gapLift - drop * 11);
    const recoil = clamp(1 - Math.abs(end - next.z - 5) / 13);
    const pose = age < .075 || recoil > .52 ? 'rival-wall' : 'rival-skid';
    stamp(ctx, view, pose, x, height, end, 24 - drop * 5 - recoil * 2.2, side * (.14 + gapLift * .046 + recoil * .19), side > 0);
    if (end >= next.z && end < next.z + 26) wallBreak(ctx, view, side, next, (end - next.z) / 217);
  }


  function southImpact(ctx, view, hit, site) {
    const { x: wallX, z: wallZ } = site;
    const { age, side } = hit;
    const startX = side * 13.5;
    const releasesAt = .145;
    const riderWallAt = southWallAt + .095;
    const wallAge = age - southWallAt;
    const onBike = time => {
      const p = clamp(time / southWallAt);
      return {
        x: mix(startX, wallX - side * 6, 1 - (1 - p) ** 1.24),
        z: mix(hit.z, wallZ, p ** 1.08),
      };
    };
    if (wallAge < 0) {
      const bike = onBike(age);
      wheelShadow(ctx, view, bike.x, bike.z, 7.5);
      if (age < releasesAt) {
        const [px, py] = view.project(bike.x, 0, bike.z);
        window.Level4Rider.draw(ctx, px, py, Math.round(34 * view.scaleAt(bike.z)),
          { rival: true, roll: side * .32 * clamp(age / releasesAt), airborne: true });
      } else {
        const separate = clamp((age - releasesAt) / (southWallAt - releasesAt));
        stamp(ctx, view, 'filya-stunt-bike', bike.x, Math.sin(Math.PI * separate) * 3.5, bike.z, 21,
          side * (.32 + .46 * separate), side > 0);
      }
    } else {
      wallBreak(ctx, view, side, site, wallAge);
    }

    if (age >= releasesAt && age < riderWallAt) {
      const p = clamp((age - releasesAt) / (riderWallAt - releasesAt));
      const release = onBike(releasesAt);
      const bodyX = mix(release.x + side * 4, wallX - side * 5, p ** 1.14);
      const bodyZ = mix(release.z + 3, wallZ + 14, p);
      const lift = 12 + Math.sin(p * Math.PI) * 17;
      stamp(ctx, view, p < .65 ? 'rival-vault' : 'rival-tumble', bodyX, lift, bodyZ, 24,
        side * (.28 + Math.sin(p * Math.PI) * .46), side > 0);
    } else if (age >= riderWallAt) {
      slideAlongWall(ctx, view, hit, site, age - riderWallAt);
    }
    if (wallAge >= 0) blast(ctx, view, side, site, wallAge);

    if (age < .093) {
      const [px, py] = view.project(startX - side * (4 + age * 25), 19, hit.z);
      const rise = 1 + age * 19;
      ctx.save();
      ctx.globalAlpha = 1 - age / .093;
      paint(ctx, '#f6d69d', [[px, py - 4 * rise], [px + side * 2, py - 1], [px + side * 6 * rise, py - 1],
        [px + side * 2, py + 1], [px, py + 3 * rise], [px - side * 1, py + 1]]);
      ctx.restore();
    }
  }

  function draw(ctx, view, hit, wallSite) {
    if (wallSite?.far !== undefined) {
      southImpact(ctx, view, hit, wallSite);
    } else if (hit.result === 'wall' && wallSite) {
      if (hit.age < wallAt) flight(ctx, view, hit, wallSite, wallAt);
      else wall(ctx, view, wallSite, hit.age - wallAt);
    } else if (hit.result === 'river') {
      const site = { x: 136, z: hit.z + 131 };
      if (hit.age < riverAt) flight(ctx, view, hit, site, riverAt);
      else river(ctx, view, site, hit.age - riverAt);
    }
  }

  window.Level4RivalFinish = { draw, wallAt, southWallAt, riverAt };
})();
