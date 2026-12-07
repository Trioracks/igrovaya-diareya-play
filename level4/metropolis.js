(() => {
  const { images, litSprite } = window.Level4Art;
  const { city } = window.Level4Ride;
  const clamp = value => Math.max(0, Math.min(1, value));
  const towers = [
    { texture: 'metro-glass', height: 272, length: 141, setback: 108, width: 73 },
    { texture: 'metro-steel', height: 208, length: 171, setback: 104, width: 67 },
    { texture: 'metro-concrete', height: 318, length: 124, setback: 115, width: 88 },
    { texture: 'metro-steel', height: 238, length: 146, setback: 112, width: 75 },
  ];

  function shape(ctx, fill, points) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(Math.round(x), Math.round(y));
    ctx.closePath();
    ctx.fill();
  }

  function skyline(ctx, view, downtown, woodland, horizon) {
    const turn = clamp((view.distance - woodland.turnZ) / (woodland.straightZ - woodland.turnZ));
    if (!turn) return;
    const image = images['metro-skyline'];
    const close = clamp(1 - (downtown.bankZ - view.distance) / 1600);
    const heading = (1 - turn) ** 1.65;
    const [roadAhead] = view.project(0, 0, view.distance + 470);
    const x = ctx.canvas.width / 2 + (roadAhead - ctx.canvas.width / 2) * .28 - 125 * heading;
    const base = horizon + 6;
    const width = Math.round(246 + close * 328);
    const draw = (center, wide, foot) => {
      const tall = Math.round(wide * image.height / image.width);
      ctx.drawImage(image, Math.round(center - wide / 2), foot - tall, wide, tall);
    };
    ctx.save();
    const strength = clamp(turn / .30);
    const downtownFade = 1 - clamp((view.distance - downtown.exit.rampZ + 290) / 585);
    ctx.globalAlpha = strength * downtownFade * .33;
    draw(x + 54 + heading * 36, Math.round(width * 1.35), base + 3);
    ctx.globalAlpha = strength * downtownFade * (.76 + close * .24);
    draw(x, width, base);
    ctx.restore();
  }

  function gorge(ctx, view, downtown) {
    const { bankZ, edgeZ } = downtown;
    if (bankZ <= view.distance) return;
    const bottom = edgeZ > view.distance ? view.project(0, 0, edgeZ)[1] : ctx.canvas.height;
    const top = view.project(0, 0, bankZ)[1];
    if (bottom < top + 1 || top >= ctx.canvas.height) return;
    const p = (x, y, z = bankZ) => view.project(x, y, z);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, Math.round(top), ctx.canvas.width, Math.ceil(bottom - top));
    ctx.clip();
    for (let i = -10; i < 10; i++) {
      const left = i * 87;
      const right = left + 87;
      const split = left + 30 + (i * i % 21);
      const foot = 33 + (i * i % 13);
      shape(ctx, i % 2 ? '#41475f' : '#373e56', [p(left, 0), p(right, 0), p(right, -foot), p(split, -foot - 9), p(left, -foot)]);
      shape(ctx, '#252d45', [p(split, -6), p(right, -13), p(right, -foot), p(split, -foot - 9)]);
      shape(ctx, '#5e6276', [p(left, -.5), p(right, -.5), p(right, -3), p(split, -5), p(left, -3.5)]);
      shape(ctx, '#4d546e', [p(left, -17), p(split, -14), p(right, -21), p(right, -23), p(split, -17), p(left, -20)]);
    }
    shape(ctx, '#969aac', [p(-61, 0), p(61, 0), p(61, -2.5), p(-61, -2.5)]);
    shape(ctx, '#5e7d93', [p(-60, -3), p(60, -3), p(60, -6), p(-60, -6)]);
    ctx.restore();
  }

  function ramp(ctx, view, downtown) {
    const { rampZ, edgeZ } = downtown;
    const front = Math.max(rampZ, view.distance + 1);
    if (front >= edgeZ || front - view.distance > 680) return;
    const at = (x, z, offset = 0) => {
      const elevation = (downtown.crest ?? city.crest) * clamp((z - rampZ) / (edgeZ - rampZ));
      return view.project(x, elevation + offset, z);
    };
    const strip = (color, a, b, near = front, far = edgeZ) =>
      shape(ctx, color, [at(a, near), at(b, near), at(b, far), at(a, far)]);
    for (const side of [-1, 1]) {
      shape(ctx, '#45475a', [at(side * 59, front), at(side * 59, edgeZ),
        view.project(side * 59, 0, edgeZ), view.project(side * 59, 0, front)]);
    }
    strip('#4a465a', -59, 59);
    for (let z = rampZ; z < edgeZ; z += 13) {
      const end = Math.min(edgeZ, z + 12);
      if (end <= front) continue;
      strip('#565465', -54, 54, Math.max(z, front), end);
    }
    strip('#bd8d5f', -56, -51);
    strip('#bd8d5f', 51, 56);
    strip('#29283b', -50, -48);
    strip('#29283b', 48, 50);
    for (let i = -1; i <= 1; i++) {
      const x = i * 24;
      const atDepth = edgeZ - 15;
      if (atDepth - 8 < front) continue;
      shape(ctx, '#f2d19a', [at(x - 9, atDepth - 8), at(x, atDepth), at(x + 9, atDepth - 8),
        at(x + 9, atDepth - 3), at(x, atDepth + 6), at(x - 9, atDepth - 3)]);
    }
    strip('#efbd7c', -59, 59, Math.max(front, edgeZ - 2), edgeZ);
  }

  function scenery(ctx, view, downtown, queue, wall, lamp, pool) {
    const dawn = downtown.dawn;
    const start = downtown.bankZ + (dawn ? 47 : 78);
    const span = 201;
    const first = Math.max(0, Math.floor((view.distance - start - 65) / span));
    for (let i = first; i < first + 6; i++) {
      for (const side of [-1, 1]) {
        const index = (i + (side < 0 ? 0 : 2)) % towers.length;
        const { texture, height, length, setback, width } = towers[index];
        const topHeight = dawn ? height * (.76 + (i % 3) * .10) : height;
        const near = start + i * span + (side < 0 ? 0 : i % 2 ? 35 : 62);
        const far = Math.min(near + length, downtown.exit.rampZ - 42);
        if (far <= near) continue;
        if (far <= view.distance || near > view.distance + 680) continue;
        const x = side * (setback + (dawn ? 65 + Math.min(i * 19, 105) : 0));
        const textureArt = images[texture];
        const face = dawn ? litSprite(textureArt, .79 + .10 * downtown.daylight, .49 - .27 * downtown.daylight) : textureArt;
        queue(Math.max(view.distance + 1, near), () => {
          if (near >= view.distance + 1) {
            const [inner, bottom] = view.project(x, 0, near);
            const [outer, top] = view.project(x + width * side, topHeight, near);
            const left = Math.round(Math.min(inner, outer));
            const wide = Math.max(1, Math.round(Math.abs(inner - outer)));
            const tall = Math.max(1, Math.round(bottom - top));
            ctx.drawImage(face, left, Math.round(top), wide, tall);
            ctx.fillStyle = dawn ? '#5d60792b' : '#10142765';
            ctx.fillRect(left, Math.round(top), wide, tall);
          }
          wall(ctx, view, side, near, far, x, topHeight, face);
          const clip = Math.max(near, view.distance + 1);
          shape(ctx, dawn ? '#9a716e' : '#607f9c', [view.project(x, topHeight, clip), view.project(x, topHeight, far),
            view.project(x, topHeight - 2.4, far), view.project(x, topHeight - 2.4, clip)]);
        });
        for (const z of [near - 22, near + length * .56]) {
          if (z <= view.distance + 3) continue;
          const curb = downtown.curb ?? 60;
          const switchAt = .65 + ((i * 3 + (side > 0 ? 2 : 0) + Number(z > near)) % 6) * .27;
          const power = dawn ? 1 - clamp((downtown.dawnAge - switchAt) / .32) : 1;
          if (power > 0) pool(ctx, view, side * (dawn ? curb - 8 : 72), z, power);
          queue(z, () => lamp(ctx, view, 'lamp', side * (dawn ? curb + 9 : 77), z, dawn ? 59 : 43, side > 0, power));
        }
      }
    }
  }

  window.Level4Metropolis = { skyline, gorge, ramp, scenery };
})();
