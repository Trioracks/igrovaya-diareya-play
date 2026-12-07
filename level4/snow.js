(() => {
  const fract = x => x - Math.floor(x);
  const random = (index, salt) => ((Math.imul(index + 1, 0x9e3779b1) + Math.imul(salt, 0x94d049bb)) >>> 0) / 4294967296;
  const flake = (index, salt) => ({
    x: random(index * index, salt),
    y: random(index * 31, salt * 2),
    depth: random(index * 79, salt * 3),
    shade: random(index * index + index * 17, salt * 5),
  });
  const falling = Array.from({ length: 44 }, (_, index) => flake(index, 9));
  const normalRushCount = 154;
  const rushing = Array.from({ length: 211 }, (_, index) => flake(index, 17));

  function draw(ctx, elapsed, distance, speed, lane) {
    const { width, height } = ctx.canvas;
    const wind = Math.max(0, Math.min(1.30, speed / 120));
    const vanishingX = width / 2 - lane * 9;
    const vanishingY = 88;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#d5ddf3';
    for (const flake of falling) {
      const x = width * flake.x + 3.2 * Math.sin(elapsed * (1.1 + flake.depth) + flake.y * 6);
      const y = fract(flake.y + elapsed * (.043 + flake.depth * .069)) * (height + 8) - 4;
      const size = flake.depth > .86 ? 2 : 1;
      ctx.globalAlpha = .26 + flake.shade * .41;
      ctx.fillRect(Math.round(x), Math.round(y), size, size);
    }

    const count = Math.min(rushing.length, Math.round(normalRushCount * wind ** 1.15));
    for (let i = 0; i < count; i++) {
      const flake = rushing[i];
      const pass = fract(flake.depth + distance / (210 + 160 * flake.shade));
      const radius = .17 + pass * 1.08;
      const dx = (flake.x - .5) * (width + 105);
      const dy = (flake.y - .41) * (height + 90);
      const x = vanishingX + dx * radius;
      const y = vanishingY + dy * radius;
      if (x < -6 || x > width + 6 || y < -6 || y > height + 6) continue;
      const tail = (.007 + .031 * pass) * wind;
      const size = pass > .76 && flake.shade > .48 ? 2 : 1;
      for (let step = 0; step < 6; step++) {
        const trail = step * tail / 5;
        ctx.globalAlpha = (.20 + .49 * pass) * Math.min(1, wind) * (1 - step * .14);
        ctx.fillRect(Math.round(x - dx * trail), Math.round(y - dy * trail - step * .1), size, size);
      }
    }
    ctx.globalAlpha = 1;
  }

  window.Level4Snow = { draw };
})();
