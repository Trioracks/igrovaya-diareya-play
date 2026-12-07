(() => {
  const { images } = window.Level4Art;
  const clamp = value => Math.max(0, Math.min(1, value));

  function shape(ctx, color, points) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(Math.round(points[0][0]), Math.round(points[0][1]));
    for (const [x, y] of points.slice(1)) ctx.lineTo(Math.round(x), Math.round(y));
    ctx.fill();
  }

  function sprite(ctx, view, name, x, z, bottom, height, angle, opacity = 1) {
    if (z <= view.distance - 22) return;
    const image = images[name];
    const [px, py] = view.project(x, bottom, z);
    const h = Math.round(height * view.scaleAt(z));
    const w = Math.round(h * image.width / image.height);
    ctx.save();
    ctx.translate(Math.round(px), Math.round(py - h * .38));
    ctx.rotate(angle);
    ctx.globalAlpha = opacity;
    ctx.drawImage(image, -Math.round(w / 2), -Math.round(h * .62), w, h);
    ctx.restore();
  }

  function stain(ctx, view, crash, laneHalf) {
    if (crash.age < crash.landAge) return;
    const start = Math.max(crash.landingZ - 3, view.distance + 1);
    const end = crash.riderZ + 3;
    if (end <= start) return;
    const path = (z, side, spread) => {
      const progress = clamp((z - crash.landingZ) / 42);
      const lane = crash.shove ? crash.lane + crash.shove * (1.45 + .43 * progress) : crash.lane * (.43 - .13 * progress);
      return view.project(laneHalf * lane + side * spread, .06, z);
    };
    const shade = ['#48192f', '#681f35', '#5b1d32', '#75243b'];
    const segment = 5;
    for (let z = start; z < end; z += segment) {
      const after = Math.min(end, z + segment + .5);
      const choice = Math.floor(z / segment) % 4;
      const half = [2.4, 4.8, 3.3, 5.2][choice];
      shape(ctx, shade[choice], [path(z, -1, half), path(z + 1, 1, half + 1), path(after, 1, half * .8), path(after, -1, half * .65)]);
      if (choice % 2 === 0) {
        shape(ctx, '#893349', [path(z + .4, -1, 1.4), path(z + 1, 1, 1.8), path(after, 1, 1), path(after, -1, .8)]);
        shape(ctx, '#4d1c30', [path(z + 1, 1, half + 2.2), path(z + 2, 1, half + 4), path(z + 4, 1, half + 2.4)]);
      }
    }
  }

  function contactSparks(ctx, view, crash, laneHalf) {
    const { age, impactZ } = crash;
    if (age >= .32 || impactZ < view.distance + 1) return;
    const intensity = 1 - age / .32;
    ctx.save();
    ctx.globalAlpha = intensity;
    for (let i = 0; i < 13; i++) {
      const sideways = (i - 6) * (2 + 19 * age);
      const pop = 7 + (i % 5) * 2 + age * (17 - (i % 3) * 20);
      const z = impactZ + 7 + age * (12 + (i % 3) * 13);
      const x = crash.lane * laneHalf + sideways;
      const color = crash.kind === 'pothole' && i % 3 !== 0 ? '#9587a2' : i % 3 === 0 ? '#fff1be' : '#f29853';
      shape(ctx, color, [view.project(x, pop, z), view.project(x + sideways * .20 + 1, pop - 2, z), view.project(x + sideways * .47, pop - 3, z + 2)]);
    }
    ctx.restore();
  }

  function queue(ctx, view, crash, laneHalf, objects, rival = false) {
    stain(ctx, view, crash, laneHalf);
    const wobble = Math.exp(-crash.age * 4);
    if (crash.kind === 'car' && !crash.sharedCar) {
      const roll = Math.sin(crash.age * 18) * wobble * .16;
      const drawCar = crash.patrol
        ? () => window.Level4Patrol.draw(ctx, view, crash.carLane * laneHalf, crash.carZ, crash.age, { roll, wreck: true })
        : () => sprite(ctx, view, 'crash-car', crash.carLane * laneHalf, crash.carZ, 0, 23, roll);
      objects.push([crash.carZ, drawCar]);
    }
    const bikeBounce = 10 * Math.abs(Math.sin(crash.age * 12)) * Math.exp(-crash.age * 4.4);
    objects.push([crash.bikeZ, () => sprite(ctx, view, 'crash-bike', crash.bikeLane * laneHalf, crash.bikeZ, bikeBounce, 16,
      crash.lane * .27 * Math.sin(crash.age * 15) * wobble)]);
    if (crash.phase === 'airborne' || crash.phase === 'slide' || crash.phase === 'rest') {
      const x = crash.riderLane * laneHalf;
      const z = crash.riderZ;
      const flying = crash.phase === 'airborne';
      const pose = rival
        ? flying ? crash.age < .24 ? 'rival-vault' : 'rival-tumble' : 'rival-skid'
        : flying ? crash.age < .17 ? 'filya-vault' : crash.age < .36 ? 'filya-tumble' : 'filya-fall' : 'filya-slide';
      const opacity = flying || crash.phase === 'rest' || crash.fatal ? 1 : clamp((crash.hideAge - crash.age) / .16);
      const angle = flying ? .20 * Math.sin(crash.age * 11) - .08 : -.04;
      objects.push([z, () => {
        if (z < view.distance + 1) return;
        const [sx, sy] = view.project(x, 0, z);
        ctx.fillStyle = '#150f2390';
        ctx.fillRect(Math.round(sx - 11), Math.round(sy - 1), 22, 3);
        sprite(ctx, view, pose, x, z, crash.riderLift, flying ? 29 : 14, angle, opacity);
      }]);
    }
    if (!crash.sharedCar) objects.push([crash.impactZ - 1, () => contactSparks(ctx, view, crash, laneHalf)]);
  }

  window.Level4CrashScene = { queue };
})();
