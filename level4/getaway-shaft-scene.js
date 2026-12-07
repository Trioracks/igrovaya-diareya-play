(() => {
  const { metroFloor, stairTread } = window.Level4GetawayFinale;
  const { rampDepth, rampHeight, trackHalf, trainHalfWidth, trainOffset } = window.Level4GetawayRailRun;
  const wall = 79;
  const roof = 76;
  const bed = -14;
  const spacing = 86;
  const clamp = n => Math.max(0, Math.min(1, n));

  function face(ctx, color, points) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (const [i, [x, y]] of points.entries()) {
      if (i === 0) ctx.moveTo(Math.round(x), Math.round(y));
      else ctx.lineTo(Math.round(x), Math.round(y));
    }
    ctx.closePath();
    ctx.fill();
  }

  const glow = (base, power) => {
    const [r, g, b] = base;
    return `rgb(${Math.round(r + 89 * power)},${Math.round(g + 59 * power)},${Math.round(b + 32 * power)})`;
  };
  const offset = side => side < 0 ? 27 : 57;
  function lamp(index, side, time) {
    if (index < 0) return 0;
    const t = ((time + index * .831 + side * .32) % 2.45 + 2.45) % 2.45;
    const flutter = Math.max(0, 1 - Math.abs(t - .61) / .12, .68 - Math.abs(t - 1.07) / .18);
    return .86 - .78 * flutter + .045 * Math.sin(time * 16 + index * 2);
  }

  function lightAt(shaft, x, z, time) {
    let light = .025;
    for (const side of [-1, 1]) {
      const position = (z - shaft.z - offset(side)) / spacing;
      const i = Math.round(position);
      const depth = (position - i) * spacing / 45;
      const width = (x - side * 65) / 77;
      const reach = 1 - clamp(Math.hypot(depth, width));
      light += lamp(i, side, time) * reach * reach * (3 - 2 * reach);
    }
    return Math.min(1, light);
  }

  function geometry(ctx, view, metro, time) {
    const shaft = metro.shaft;
    const floor = metroFloor(metro.platform.z, metro);
    const p = (x, y, z) => view.project(x, floor + y, z);
    const plane = (color,x0,x1,y,n,f) => face(ctx,color,[p(x0,y,n),p(x1,y,n),p(x1,y,f),p(x0,y,f)]);
    const sideFace = (color,x,low,high,n,f) => face(ctx,color,[p(x,low,n),p(x,low,f),p(x,high,f),p(x,high,n)]);
    const near = Math.max(shaft.start, view.distance - 26);
    const far = Math.min(shaft.exit?.stairsZ ?? Infinity, view.distance + 420);
    if (near >= far) return;
    face(ctx, '#171925', [p(-wall,bed,far),p(wall,bed,far),p(wall,roof,far),p(-wall,roof,far)]);
    const field = { z: shaft.start };
    const step = 9;
    for (let i = Math.ceil((far - shaft.start) / step) - 1; shaft.start + (i + 1) * step > near; i--) {
      const origin = shaft.start + i * step;
      const n = Math.max(near, origin);
      const f = Math.min(far, origin + step);
      const z = (n + f) * .5;
      const mid = lightAt(field, 0, z, time);
      const station = shaft.exit && z >= shaft.exit.stationZ;
      const rightWall = station ? 98 : wall;
      plane(glow([19,20,30], mid * .36), -wall, rightWall, roof, n, f + .09);
      plane(glow([20,20,30], mid * .36), -wall, rightWall, bed, n, f + .09);
      plane(glow([33,31,42], mid * .42), -6, 6, bed + .12, n, f);
      for (const side of [-1, 1]) {
        const x = side < 0 ? -wall : rightWall;
        const light = lightAt(field, x, z, time);
        const railLight = lightAt(field, side * trackHalf, z, time);
        sideFace(glow([23,23,34], light * .68), x, bed, roof, n, f + .09);
        sideFace(glow([33,31,44], light * .76), x - side * .1, 8, 41, n, f);
        sideFace(glow([29,26,38], light * .68), x - side * .2, 40, 43, n, f);
        sideFace(glow([46,36,43], light * .79), x - side * .4, 17, 18.5, n, f);
        if (n === origin) {
          sideFace(glow([20,20,30], light * .56), x - side * .5, bed, roof, n, Math.min(n+.72,f));
          plane(glow([49,37,42], railLight * .47), side*trackHalf-18, side*trackHalf+18, bed+.2, n, Math.min(f,n+1.9));
        }
        for (const rail of [side * trackHalf - 13, side * trackHalf + 13]) {
          plane(glow([47,47,63], railLight * .79), rail - .83, rail + .83, bed + .85, n, f + .08);
          plane(glow([71,67,80], railLight * .73), rail - .36, rail + .31, bed + 1.05, n, f);
        }
      }
    }
    for (const side of [-1, 1]) {
      const x = side * (wall - .5);
      const start = shaft.start + offset(side);
      for (let i = Math.floor((far - start) / spacing); i >= 0; i--) {
        const z = start + i * spacing;
        if (z + 6 <= near) break;
        if (side > 0 && shaft.exit && z >= shaft.exit.stationZ) continue;
        const power = lamp(i, side, time);
        const n = Math.max(near, z - 6);
        const f = Math.min(far, z + 6);
        if (f <= n) continue;
        sideFace('#2b2332', x, 34, 41, n, f);
        sideFace(glow([63,44,50], power * 2), x - side * .5, 36, 39, n, f);
        if (z <= near || power < .20) continue;
        const [px, py] = p(x, 37, z);
        const r = Math.max(4, 21 * view.scaleAt(z));
        const halo = ctx.createRadialGradient(px, py, 0, px, py, r);
        halo.addColorStop(0, `rgba(255,182,117,${power * .31})`);
        halo.addColorStop(1, '#ffb67500');
        ctx.fillStyle = halo;
        ctx.fillRect(px-r,py-r,r*2,r*2);
      }
    }
  }

  function stationPlatform(ctx, view, exit, floor) {
    const near = Math.max(exit.stationZ, view.distance - 26);
    const far = Math.min(exit.stairsZ, view.distance + 420);
    if (near >= far) return;
    const p = (x, y, z) => view.project(x, floor + y, z);
    const platformEdge = trackHalf + trainHalfWidth + 2;
    const slab = (color, left, right, y, n, f) =>
      face(ctx, color, [p(left,y,n),p(right,y,n),p(right,y,f),p(left,y,f)]);
    const panel = (color, x, low, high, n, f) =>
      face(ctx, color, [p(x,low,n),p(x,low,f),p(x,high,f),p(x,high,n)]);

    for (let z = far; z > near; z -= 12) {
      const n = Math.max(near, z - 12);
      const light = .51 + .22 * Math.cos((z - exit.stationZ) / 18);
      slab(glow([52,55,65], light), platformEdge, 98, 0, n, z);
      slab(glow([133,111,76], light), platformEdge + 1, platformEdge + 4, .10, n, z);
      slab('#3d3c49', platformEdge + 4.5, 98, .10, n, Math.min(n + .4, z));
      panel(glow([39,41,52], light), platformEdge, -10, 0, n, z);
      panel(glow([43,47,63], light), 97.8, 0, 68, n, z);
      panel(glow([62,62,70], light), 97.6, 9.5, 29, n, z);
      panel('#584354', 97.3, 23.8, 25.2, n, z);
      panel('#292b3d', 97.2, 0, 39, n, Math.min(n + .45, z));
    }

    const sign = exit.stairsZ - 15;
    if (sign > view.distance - 10) {
      panel('#232a3b', 97, 30, 45, sign - 20, sign + 4);
      panel('#9b8866', 96.8, 44, 46, sign - 20, sign + 4);
      const [x,y] = p(96.4, 33.3, sign - 8);
      ctx.save();
      ctx.font = 'bold ' + Math.max(4, Math.round(7.5 * view.scaleAt(sign))) + 'px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffdfab';
      ctx.fillText('ВЫХОД ↑', Math.round(x), Math.round(y));
      ctx.restore();
      slab('#a59371', 49, 80, 65, sign - 10, sign - 3);
      slab('#ffdeaa', 51, 78, 64.9, sign - 9, sign - 4);
    }
  }

  function draw(ctx, view, metro, queue, time) {
    const { shaft } = metro;
    if (!shaft || shaft.start >= view.distance + 420) return;
    geometry(ctx, view, metro, time);
    const floor = metroFloor(metro.platform.z, metro);
    if (shaft.exit) {
      stationPlatform(ctx, view, shaft.exit, floor);
      window.Level4GetawayMetroScene.drawReturn(ctx, view, shaft.exit, floor);
    }
    const project = (x, y, z) => view.project(x, floor - 12 + y, z);
    window.Level4MetroPlatformScene.rollingStock(ctx, view, project, {
      z: shaft.start, end: shaft.exit?.stairsZ, trains: shaft.trains,
    }, queue, time,
      { track: trackHalf, halfWidth: trainHalfWidth, illumination: lightAt, shaft: true, offset: trainOffset });
  }

  function portal(ctx, view, metro) {
    const z = metro.shaft?.start;
    if (z === undefined || z - view.distance > 390 || z < view.distance - 26) return;
    const floor = metroFloor(metro.platform.z, metro);
    const p = (x, y, d = z) => view.project(x, floor + y, d);
    const panel = (color, l, r, low, high, d = z) => face(ctx, color, [p(l,low,d),p(r,low,d),p(r,high,d),p(l,high,d)]);
    for (const side of [-1, 1]) {
      const l = side < 0 ? -152 : wall;
      const r = side < 0 ? -wall : 152;
      panel('#31313d', l, r, bed, roof);
      panel('#666071', side*wall-2.8, side*wall+2.8, bed, roof, z-.12);
      panel('#988078', side*wall-1, side*wall+1, 13, 30, z-.2);
    }
    panel('#383443', -wall, wall, 65, roof);
    panel('#736471', -wall, wall, 65, 66.3, z-.12);
    const near = Math.max(view.distance - 26, z - rampDepth);
    for (let f = z; f > near; f -= stairTread) {
      const n = Math.max(near, f - stairTread);
      const high = rampHeight(f, z);
      const low = rampHeight(f - stairTread, z);
      panel('#40394a',-57,57,low,high,f);
      panel(f === z ? '#e7aa65' : '#9a7a78',-56,56,high-.48,high,f-.05);
      face(ctx, '#524856', [p(-56,low,n),p(56,low,n),p(56,low,f),p(-56,low,f)]);
      for (const x of [-52, 50]) {
        face(ctx, '#a78b73', [p(x,low+.11,n),p(x+2,low+.11,n),p(x+2,low+.11,f),p(x,low+.11,f)]);
      }
    }
  }

  window.Level4GetawayShaftScene = { draw, portal, lightAt };
})();
