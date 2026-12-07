(() => {
  const { images } = window.Level4Art;
  const { playerDepth } = window.Level4Ride;
  const { metroFloor } = window.Level4GetawayFinale;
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

  function queue(ctx, view, time, motion, add) {
    const finale = motion.getaway?.finale;
    if (!finale) return;
    const { rival, gap } = finale;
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

  function skyline(ctx, view, finale) {
    if (!finale?.city) return;
    const art = images['metro-skyline'];
    const near = clamp(1 - (finale.exterior.z - view.distance) / 760);
    const wide = Math.round(366 + 174 * near);
    const tall = Math.round(wide * art.height / art.width);
    const [center] = view.project(0, 0, view.distance + 420);
    ctx.save();
    ctx.globalAlpha = finale.city;
    ctx.drawImage(art, Math.round(ctx.canvas.width / 2 - wide / 2 + (center - ctx.canvas.width / 2) * .28),
      93 - tall, wide, tall);
    ctx.restore();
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
    const art = images[person.index % 2 ? 'club-rapper-target' : 'club-punk'];
    const height = Math.round(34 * view.scaleAt(person.z));
    const width = Math.round(height * art.width / art.height);
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.fillStyle = '#171a2a82';
    ctx.fillRect(-Math.round(width * .36), 0, Math.round(width * .72), Math.max(1, Math.round(height * .07)));
    if (person.lane > 0) ctx.scale(-1, 1);
    if (metro.platform && person.z >= metro.platform.z) {
      const light = window.Level4MetroPlatformScene.lightAt(metro.platform, laneX, person.z, time);
      ctx.filter = `brightness(${.28 + .96 * light}) saturate(${.38 + .64 * light})`;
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
    window.Level4GetawayShaftScene.draw(ctx, view, metro, add, time);
    if (metro.platform) window.Level4MetroPlatformScene.draw(ctx, view, metro, add, time);
    window.Level4GetawayShaftScene.portal(ctx, view, metro);
    window.Level4GetawayMetroScene.draw(ctx, view, metro, add);
    for (const person of metro.crowd ?? []) add(person.z, () => pedestrians(ctx, view, metro, person, time));
  }

  window.Level4GetawayFinaleScene = { ground: slam.ground, queue, flash: slam.flash, tracer, skyline, exterior, station };
})();
