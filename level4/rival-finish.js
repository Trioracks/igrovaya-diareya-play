(() => {
  const { images } = window.Level4Art;
  const wallAt = .31;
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
    const x = site.x + .3;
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
        const glow = view.project(site.x + 1 + i * .8, 6 + (i % 3) * 3, z);
        const [px, py] = glow.map(Math.round);
        ctx.fillStyle = i % 2 ? '#f2a353' : '#ffd28a';
        ctx.fillRect(px, py, 2, 1);
      }
    }
    stamp(ctx, view, 'crash-bike', site.x + 7, 0, site.z + spread * .48, 14, -.40);
    if (age < .59) stamp(ctx, view, age < .15 ? 'rival-wall' : 'rival-skid', site.x + 3.2, bodyY, bodyZ, 27, -age * .9);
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

  function draw(ctx, view, hit, wallSite) {
    if (hit.result === 'wall') {
      if (hit.age < wallAt) flight(ctx, view, hit, wallSite, wallAt);
      else wall(ctx, view, wallSite, hit.age - wallAt);
    } else if (hit.result === 'river') {
      const site = { x: 136, z: hit.z + 131 };
      if (hit.age < riverAt) flight(ctx, view, hit, site, riverAt);
      else river(ctx, view, site, hit.age - riverAt);
    }
  }

  window.Level4RivalFinish = { draw, wallAt, riverAt };
})();
