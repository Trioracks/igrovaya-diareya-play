(() => {
  const { images } = window.Level4Art;
  const { venue, travel } = window.Level4Ride;
  const lipOffset = (travel(venue.impact) - travel(venue.launch)) * venue.scale;
  const singerOffset = (travel(venue.impact) - travel(venue.vocal)) * venue.scale;
  const clamp = value => Math.max(0, Math.min(1, value));
  const mix = (a, b, t) => a + (b - a) * t;
  const fragments = [
    ['club-cymbal', -24, 21, 14, -94, 122, 34, -9],
    ['club-cymbal', 25, 27, 16, 104, 151, 42, 12],
    ['club-cymbal', 12, 31, 11, 48, 177, 64, -15],
    ['club-bass-torn', -3, 17, 24, 40, 35, 18, 3],
    ['club-toms', 15, 24, 23, 81, 114, 59, 8],
    ['club-drum-debris', -11, 22, 18, -124, 94, 58, -13],
    ['club-drummer-fall', -5, 28, 37, -49, 112, 62, -5],
  ];

  let exitView;
  let bloodiedDrummer;

  function polygon(ctx, fill, points) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    points.forEach(([x, y], i) => {
      if (i === 0) ctx.moveTo(Math.round(x), Math.round(y));
      else ctx.lineTo(Math.round(x), Math.round(y));
    });
    ctx.closePath();
    ctx.fill();
  }

  function boards(ctx, view, half, near, far, yAt, shade) {
    const tile = images['club-floor'];
    let start = view.project(-half, yAt(near), near);
    for (let z = near; z < far;) {
      const end = Math.min(z + .65, far);
      const next = view.project(-half, yAt(end), end);
      const bottom = Math.round(start[1]);
      const top = Math.round(next[1]);
      if (bottom > top) {
        const x = Math.round(start[0]);
        const w = Math.round(view.project(half, yAt(z), z)[0]) - x;
        const row = Math.floor(z * 2.8) % tile.height;
        ctx.drawImage(tile, 0, row, tile.width, 1, x, top, w, bottom - top);
        ctx.fillStyle = shade;
        ctx.fillRect(x, top, w, bottom - top);
      }
      z = end;
      start = next;
    }
  }

  function ramp(ctx, view, stage, lip) {
    const foot = lip - 26;
    const rise = 16;
    const half = 66;
    const { project } = view;
    const heightAt = z => rise * (z - foot) / (lip - foot);
    const deckNear = Math.max(lip, view.distance - 13);
    const deckFar = stage + 17;
    if (deckNear < deckFar) {
      const deckHalf = half;
      for (const x of [-deckHalf, deckHalf]) {
        polygon(ctx, '#3c2431', [project(x, 0, deckNear), project(x, rise, deckNear),
          project(x, rise, deckFar), project(x, 0, deckFar)]);
      }
      polygon(ctx, '#55303b', [project(-deckHalf, 0, deckNear), project(deckHalf, 0, deckNear),
        project(deckHalf, rise, deckNear), project(-deckHalf, rise, deckNear)]);
      boards(ctx, view, deckHalf, deckNear, deckFar, () => rise, '#36203568');
    }
    const near = Math.max(foot, view.distance - 13);
    if (near >= lip) return;
    for (const x of [-half, half]) {
      polygon(ctx, '#4b2a34', [project(x, 0, near), project(x, heightAt(near), near),
        project(x, rise, lip), project(x, 0, lip)]);
    }
    boards(ctx, view, half, near, lip, heightAt, '#8e492539');
    for (let z = foot + 4; z < lip; z += 4) {
      if (z < near) continue;
      const left = project(-half, heightAt(z), z);
      const right = project(half, heightAt(z), z);
      ctx.fillStyle = '#e5a56e65';
      ctx.fillRect(Math.round(left[0]), Math.round(left[1]), Math.round(right[0] - left[0]), 1);
    }
    for (const x of [-half, half]) {
      const [x0, y0] = project(x, heightAt(near), near);
      const [x1, y1] = project(x, rise, lip);
      ctx.strokeStyle = '#d7965d';
      ctx.lineWidth = Math.max(1, view.scaleAt(lip));
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
  }

  function sprite(ctx, view, name, x, h, z, size, angle = 0) {
    const image = name === 'club-drummer-fall' ? fallingDrummer() : images[name];
    const proportions = name === 'club-drum-kit-down' ? images['club-drum-kit'] : image;
    const [px, py] = view.project(x, h, z);
    const tall = Math.max(1, Math.round(size * view.scaleAt(z)));
    const wide = Math.max(1, Math.round(tall * proportions.width / proportions.height));
    ctx.save();
    ctx.translate(Math.round(px), Math.round(py));
    ctx.rotate(angle);
    ctx.drawImage(image, -Math.round(wide / 2), -tall, wide, tall);
    ctx.restore();
  }

  function fallingDrummer() {
    if (bloodiedDrummer) return bloodiedDrummer;
    const image = images['club-drummer-fall'];
    bloodiedDrummer = document.createElement('canvas');
    bloodiedDrummer.width = image.width;
    bloodiedDrummer.height = image.height;
    const ink = bloodiedDrummer.getContext('2d');
    ink.drawImage(image, 0, 0);
    ink.globalCompositeOperation = 'source-atop';
    const stains = [[22, 23, 8, 3], [27, 38, 6, 9], [32, 45, 10, 4], [42, 48, 4, 9],
      [18, 30, 7, 4], [39, 68, 11, 3], [31, 50, 5, 6], [48, 57, 7, 2]];
    for (const [i, [x, y, w, h]] of stains.entries()) {
      ink.fillStyle = i % 2 ? '#a5233ad9' : '#dc3c4cbd';
      ink.fillRect(x, y, w, h);
      ink.fillRect(x + 2, y + h, Math.max(1, w - 4), 2);
    }
    return bloodiedDrummer;
  }

  function scatter(ctx, view, z, age) {
    for (const [asset, x, y, size, vx, vy, vz, spin] of fragments) {
      const fall = Math.max(4, y + vy * age - 158 * age ** 2);
      sprite(ctx, view, asset, x * Math.min(1, age * 10) + vx * age, fall, z + vz * age, size, spin * age);
    }
    const colors = ['#801737', '#bc2546', '#e93c57', '#f27775', '#6c1230', '#e6a56c'];
    for (let i = 0; i < 80; i++) {
      const side = i % 2 ? -1 : 1;
      const h = Math.max(1, 21 + (51 + i * 19 % 138) * age - 210 * age ** 2);
      const depth = z + (12 + i * 7 % 50) * age;
      const x = side * (i % 7 + (24 + i * 13 % 170) * age);
      const [px, py] = view.project(x, h, depth);
      const size = Math.max(1, Math.round(view.scaleAt(depth) * (i % 7 === 0 ? 2 : 1)));
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect(Math.round(px), Math.round(py), size + (i % 3 ? 0 : 1), size);
    }
  }

  function drumRiser(ctx, view, stage) {
    const { project } = view;
    const near = stage - 6;
    const far = stage + 13;
    const rise = 29;
    const half = 22;
    polygon(ctx, '#4d2a3d', [project(-half, 16, near), project(half, 16, near),
      project(half, rise, near), project(-half, rise, near)]);
    polygon(ctx, '#6d4049', [project(-half, rise, near), project(half, rise, near),
      project(half, rise, far), project(-half, rise, far)]);
    return rise;
  }

  function performance(ctx, view, stage, singer, time, finale) {
    const beat = (time - venue.at) / .366;
    const startled = finale?.singerHit ? clamp(finale.singerAge * 4) : 0;
    const bassPose = Math.floor(beat + .32) % 2 ? 'b' : 'a';
    const guitarPose = Math.floor(beat * 2 + .76) % 2 ? 'b' : 'a';
    const vocalPose = Math.floor(beat + .09) % 2 ? 'b' : 'a';
    const kit = Math.floor(beat * 2) % 2 ? 'club-drum-kit-down' : 'club-drum-kit';
    const sideDepth = Math.max(stage - 9, view.distance + 9);
    if (!finale?.broken) sprite(ctx, view, kit, 0, drumRiser(ctx, view, stage), stage, 31);
    sprite(ctx, view, `club-bassist-${bassPose}`, -49 - startled * 15, 16, sideDepth, 34, -.07 * startled);
    sprite(ctx, view, `club-guitarist-${guitarPose}`, 49 + startled * 16, 16, sideDepth, 35, .08 * startled);
    if (!finale?.singerHit) {
      sprite(ctx, view, `club-singer-${vocalPose}`, 1, 16, singer, 36);
      sprite(ctx, view, 'club-mic-stand', -6, 16, singer - 1.6, 30);
    }
  }

  function vocalBurst(ctx, view, singerZ, age) {
    if (age >= .52) return;
    const depth = Math.max(singerZ, view.distance + 13);
    const lift = Math.max(3, 23 + 138 * age - 240 * age ** 2);
    const fly = 8 + age * 160;
    ctx.save();
    ctx.globalAlpha *= 1 - clamp((age - .16) / .20);
    sprite(ctx, view, 'club-singer-fall', -fly, lift, depth + 42 * age, 37, -age * 8);
    sprite(ctx, view, 'club-singer-debris', -fly * .79 + 4, lift + 6, depth + 44 * age, 33, -age * 7);
    ctx.restore();
    ctx.save();
    ctx.globalAlpha *= 1 - clamp((age - .36) / .16);
    const micDepth = depth + 62 * age;
    const fall = Math.max(2, 20 + 85 * age - 185 * age ** 2);
    sprite(ctx, view, 'club-mic-stand', 6 + 146 * age, fall, micDepth, 30, age * 12);
    for (let i = 0; i < 53; i++) {
      const dir = i % 2 ? 1 : -1;
      const x = dir * (i % 5 + (48 + i * 19 % 164) * age);
      const y = Math.max(3, 30 + (i * 13 % 98) * age - 182 * age ** 2);
      const z = depth + (10 + i * 7 % 56) * age;
      const [px, py] = view.project(x, y, z);
      const size = Math.max(1, Math.round(view.scaleAt(z) * (i % 7 === 0 ? 2 : 1)));
      ctx.fillStyle = ['#7b1634', '#bd254b', '#e74b61', '#f0827e', '#73303b'][i % 5];
      ctx.fillRect(Math.round(px), Math.round(py), size + (i % 3 ? 0 : 1), size);
    }
    if (age < .17) {
      for (let i = 0; i < 9; i++) {
        const [px, py] = view.project(11 + (66 + 14 * i) * age,
          fall + 21 + (i % 5 - 2) * age * 90, micDepth);
        ctx.fillStyle = i % 2 ? '#f49a53' : '#ffe094';
        ctx.fillRect(Math.round(px), Math.round(py), 2 + i % 3, 1);
      }
    }
    ctx.restore();
  }

  function rift(ctx, view, depth, time, motion, open) {
    if (!exitView) {
      exitView = document.createElement('canvas');
      exitView.width = ctx.canvas.width;
      exitView.height = ctx.canvas.height;
    }
    const { width, height } = exitView;
    const road = exitView.getContext('2d');
    window.Level4Street.draw(road, time, 0, { ...motion, cannotRide: true, crash: null });
    const settle = clamp((open - .79) / .16);
    const frame = mix(open, 1, settle);
    if (frame === 1) {
      ctx.drawImage(exitView, 0, 0);
      return;
    }
    const [x, ground] = view.project(0, 15, depth + 13);
    const center = mix(x, width / 2, open);
    const half = mix(20, width * .74, open);
    const bottom = mix(ground + 4, height * 1.18, open);
    const top = mix(ground - 39, -height * .30, open);
    const heightAt = p => mix(top, bottom, p);
    const shimmer = Math.sin(time * 83) * 3;
    const outline = [
      [center - half * .85, bottom], [center - half, heightAt(.75)],
      [center - half * .87, heightAt(.43) + shimmer], [center - half * .97, heightAt(.25)],
      [center - half * .59, heightAt(.06)], [center - half * .17, top],
      [center + half * .28, heightAt(.05)], [center + half * .70, heightAt(.02)],
      [center + half * .9, heightAt(.23) - shimmer], [center + half * .85, heightAt(.39)],
      [center + half, heightAt(.68)], [center + half * .91, bottom],
    ];
    ctx.save();
    polygon(ctx, '#352443', outline);
    ctx.clip();
    ctx.drawImage(exitView, mix(center - half, 0, frame), mix(top, 0, frame),
      mix(half * 2, width, frame), mix(bottom - top, height, frame));
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = '#cc54aa';
    ctx.shadowColor = '#e14cad';
    ctx.shadowBlur = 10;
    ctx.globalAlpha = 1 - settle;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = '#ffe1e8';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  function draw(ctx, view, stageZ, time, motion) {
    const finale = motion?.venue.finale;
    const gap = stageZ - view.distance;
    const approach = clamp((182 - gap) / 47);
    const stage = Math.min(stageZ, view.distance + 182);
    const front = motion ? (motion.venue.stageZ - motion.venue.singerZ) * venue.scale : singerOffset;
    const launch = motion ? (motion.venue.stageZ - motion.venue.launchZ) * venue.scale : lipOffset;
    const singer = stage - mix(8, front, approach);
    if (!finale?.broken) {
      if (approach > 0) {
        ctx.save();
        ctx.globalAlpha = approach;
        ramp(ctx, view, stageZ, stageZ - launch);
        ctx.restore();
      }
      performance(ctx, view, stage, singer, time, finale);
      if (finale?.singerHit) vocalBurst(ctx, view, stageZ - front, finale.singerAge);
      return;
    }
    const depth = Math.max(stageZ, view.distance + 12);
    performance(ctx, view, depth, singer, time, finale);
    rift(ctx, view, depth, time, motion, finale.portal);
    ctx.save();
    ctx.globalAlpha = 1 - clamp((finale.portal - .53) / .42);
    scatter(ctx, view, depth, finale.age);
    vocalBurst(ctx, view, stageZ - front, finale.singerAge);
    ctx.restore();
  }

  window.Level4ClubFinale = { draw };
})();
