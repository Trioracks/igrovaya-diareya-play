
(() => {
  const { images } = window.Level4Art;
  const { venue, travel, playerDepth } = window.Level4Ride;
  const width = 384;
  const height = 216;
  const horizon = 48;
  const focal = 112;
  const nearPlane = 43.5;
  const eye = 67;
  const runLength = (travel(venue.impact) - travel(venue.at)) * venue.scale;
  const aisleHalf = 67;
  const plankRepeat = 74;
  const perimeterRepeat = 56;
  const beatLength = .366;
  const stageFootY = 85;
  const lighting = [
    { x: -33, phase: 8, color: [255, 170, 82] },
    { x: 34, phase: 39, color: [239, 146, 106] },
    { x: -96, phase: 20, color: [255, 168, 71] },
    { x: 92, phase: 39, color: [172, 88, 199] },
  ];
  // World positions and dimensions use the same scale as Filya and the obstacles.
  const furnishings = [
    ['round-table', -92, 33, 24, 37],
    ['bar-table', -118, 63, 30, 42],
    ['amber-post', -130, 93, 88, 27],
    ['square-table', -92, 114, 26, 34],
    ['low-table', -117, 152, 26, 44],
    ['bar-booth', -127, 196, 33, 49],
    ['empty-table', -91, 225, 21, 33],
    ['amber-post', -131, 252, 88, 27],
    ['round-table', -94, 278, 23, 36],
    ['square-table', -117, 314, 27, 35],
    ['bar-table', -93, 348, 28, 38, true],
    ['low-table', -123, 383, 27, 45, true],
    ['amber-post', -127, 415, 88, 27],
    ['bar-booth', -128, 450, 31, 47],
    ['empty-table', -93, 473, 21, 34, true],
    ['round-table', -106, 510, 24, 35],
    ['floor-monitor', 105, 23, 18, 30],
    ['side-speakers', 129, 55, 32, 34],
    ['side-bench', 132, 87, 30, 40],
    ['violet-post', 137, 121, 88, 27, true],
    ['floor-monitor', 98, 151, 18, 29, true],
    ['side-bench', 128, 188, 31, 42, true],
    ['side-speakers', 128, 227, 33, 36, true],
    ['floor-monitor', 107, 264, 19, 30],
    ['violet-post', 138, 299, 88, 27, true],
    ['side-bench', 130, 333, 30, 42],
    ['side-speakers', 126, 376, 31, 34],
    ['floor-monitor', 103, 410, 18, 29, true],
    ['side-bench', 128, 456, 30, 41, true],
    ['floor-monitor', 122, 504, 19, 30, true],
  ].map(([name, x, z, tall, wide, flip]) => ({ name, x, z, tall, wide, flip }));
  const patrons = [
    ['rapper', -90, 21, 32, true],
    ['goth', -118, 45, 33],
    ['bomber', -141, 63, 34, true],
    ['plaid', -104, 85, 35],
    ['track-jacket', -85, 99, 32],
    ['goth', -131, 118, 33, true],
    ['mohawk', -93, 139, 34, true],
    ['track-jacket', -141, 164, 33],
    ['rapper', -92, 180, 32],
    ['bomber', -106, 192, 34, true],
    ['goth', -134, 220, 32],
    ['plaid', -116, 232, 34, true],
    ['mohawk', -90, 255, 34],
    ['track-jacket', -121, 272, 32, true],
    ['bomber', -138, 295, 35],
    ['plaid', -93, 307, 35, true],
    ['goth', -141, 327, 33, true],
    ['track-jacket', -85, 334, 32],
    ['rapper', -114, 362, 31],
    ['mohawk', -88, 389, 34, true],
    ['bomber', -133, 402, 34],
    ['track-jacket', -121, 431, 32, true],
    ['plaid', -94, 437, 34],
    ['goth', -137, 466, 33, true],
    ['rapper', -116, 483, 32, true],
    ['mohawk', -93, 504, 34],
    ['bomber', -128, 526, 34, true],
    ['goth', -94, 548, 33],
    ['bomber', 88, 29, 34, true],
    ['goth', 112, 33, 32],
    ['mohawk', 89, 46, 34],
    ['track-jacket', 132, 59, 32, true],
    ['rapper', 111, 63, 32, true],
    ['plaid', 88, 80, 34, true],
    ['goth', 108, 93, 33, true],
    ['mohawk', 118, 109, 35, true],
    ['bomber', 103, 116, 35],
    ['plaid', 93, 135, 34],
    ['track-jacket', 133, 148, 32, true],
    ['rapper', 115, 156, 31],
    ['goth', 105, 173, 33, true],
    ['mohawk', 90, 183, 34],
    ['bomber', 120, 194, 34, true],
    ['rapper', 91, 207, 32, true],
    ['plaid', 112, 218, 34, true],
    ['goth', 137, 237, 34],
    ['mohawk', 96, 246, 34, true],
    ['track-jacket', 124, 252, 32, true],
    ['bomber', 103, 274, 34, true],
    ['plaid', 87, 280, 35],
    ['rapper', 119, 293, 32, true],
    ['goth', 109, 307, 32],
    ['mohawk', 91, 319, 34],
    ['track-jacket', 117, 329, 32, true],
    ['rapper', 88, 349, 32, true],
    ['plaid', 111, 361, 35, true],
    ['bomber', 102, 379, 34],
    ['mohawk', 93, 390, 34, true],
    ['goth', 125, 398, 33, true],
    ['rapper', 120, 420, 32],
    ['plaid', 91, 430, 35],
    ['track-jacket', 136, 440, 32],
    ['bomber', 111, 451, 34, true],
    ['mohawk', 91, 463, 33],
    ['goth', 130, 474, 33, true],
    ['rapper', 114, 483, 32, true],
    ['plaid', 88, 503, 34],
    ['track-jacket', 126, 518, 32],
    ['mohawk', 99, 535, 34, true],
    ['bomber', 118, 548, 34],
  ].map(([name, x, z, tall, flip], index) => ({
    name, x, z, tall, flip, phase: (index * 7 % 17) / 17,
  }));
  const sides = [...furnishings, ...patrons]
    .map(prop => ({ ...prop, z: prop.z * 1.17 }))
    .sort((a, b) => a.z - b.z);
  const runners = [
    { start: 17, end: 70, outer: -141, inner: -74 },
    { start: 101, end: 170, outer: -146, inner: -73 },
    { start: 190, end: 244, outer: -144, inner: -77 },
    { start: 263, end: 329, outer: -142, inner: -73 },
    { start: 341, end: 403, outer: -145, inner: -76 },
    { start: 440, end: 489, outer: -142, inner: -74 },
  ];
  const clamp = value => Math.max(0, Math.min(1, value));
  const mix = (from, to, p) => from + (to - from) * p;
  const wrap = (n, period) => ((n % period) + period) % period;
  const ease = p => p * p * (3 - 2 * p);
  let preview;
  let entrance;
  let planks;
  let perimeter;

  function viewAt(distance, pan, height = eye) {
    const scaleAt = z => focal / (z - distance + nearPlane);
    const project = (x, y, z) => {
      const scale = scaleAt(z);
      return [width / 2 + (x - pan) * scale, horizon + (height - y) * scale];
    };
    return { distance, pan, eye: height, scaleAt, project };
  }

  function blendView(from, to, progress) {
    if (progress === 0) return from;
    const shift = to.distance - from.distance;
    const scaleAt = z => mix(from.scaleAt(z), to.scaleAt(z + shift), progress);
    const project = (x, y, z) => {
      const [fromX, fromY] = from.project(x, y, z);
      const [toX, toY] = to.project(x, y, z + shift);
      return [mix(fromX, toX, progress), mix(fromY, toY, progress)];
    };
    return { distance: from.distance, scaleAt, project };
  }

  function shape(ctx, fill, points) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(Math.round(points[0][0]), Math.round(points[0][1]));
    for (const [x, y] of points.slice(1)) ctx.lineTo(Math.round(x), Math.round(y));
    ctx.fill();
  }

  function backdrop(ctx, view) {
    const progress = clamp(view.distance / runLength);
    const zoom = 1 + .52 * progress;
    const anchorX = 198;
    const anchorY = 48;
    const y = anchorY * (1 - zoom);
    const plate = images['club-stage-shell'];
    const density = plate.width / width;
    const sourceAt = x => {
      const offset = (x - anchorX + view.pan * .28) / zoom;
      const side = Math.max(0, Math.abs(offset) - 48);
      return (anchorX + offset - Math.sign(offset) * side * (.10 + .22 * progress)) * density;
    };
    ctx.imageSmoothingEnabled = true;
    for (let x = 0; x < width; x += 8) {
      const left = sourceAt(x);
      ctx.drawImage(plate, left, 0, sourceAt(x + 8) - left, plate.height,
        x, Math.round(y), 8, Math.ceil(height * zoom));
    }
    ctx.imageSmoothingEnabled = false;
    return Math.round(y + stageFootY * zoom);
  }

  function floor(ctx, view, stageFoot) {
    const tile = images['club-floor'];
    const far = view.distance + (focal * view.eye) / (stageFoot + .5 - horizon) - nearPlane;
    for (let y = stageFoot; y < height; y++) {
      const scale = (y + .5 - horizon) / view.eye;
      const z = view.distance + focal / scale - nearPlane;
      const center = width / 2 - view.pan * scale;
      const edge = aisleHalf * scale;
      const fade = Math.min(1, (y - stageFoot) / 17);
      function band(surface, repeat, left, right, shade, alpha, phase = 0) {
        const from = Math.max(0, Math.round(center + left));
        const to = Math.min(width, Math.round(center + right));
        if (to <= from) return;
        const u = wrap((from - center) / scale, repeat) * tile.width / repeat;
        const row = Math.floor(wrap(z + phase, repeat) * tile.height / repeat);
        const span = (to - from) / scale * tile.width / repeat;
        ctx.globalAlpha = alpha;
        ctx.drawImage(surface, u, row, span, 1, from, y, to - from, 1);
        ctx.fillStyle = shade;
        ctx.fillRect(from, y, to - from, 1);
      }

      const sideFade = clamp((y - stageFoot - 4) / 27);
      band(perimeter, perimeterRepeat, -width, -edge, '#441e29a0', sideFade, 13);
      band(perimeter, perimeterRepeat, edge, width, '#2b183da1', sideFade);
      band(planks, plankRepeat, -edge, 0, '#88443836', fade);
      band(planks, plankRepeat, 0, edge, '#582e5836', fade);

      const rugDepth = z / 1.17;
      const runner = runners.find(({ start, end }) => rugDepth >= start && rugDepth < end);
      if (runner) {
        const { start, end, outer, inner } = runner;
        const from = Math.round(center + outer * scale);
        const to = Math.round(center + inner * scale);
        const trim = Math.max(1, Math.round(1.7 * scale));
        const binding = rugDepth < start + 2.5 || rugDepth > end - 2.5;
        ctx.globalAlpha = sideFade;
        ctx.fillStyle = binding ? '#986063bd' : '#582c3bbb';
        ctx.fillRect(from, y, to - from, 1);
        if (!binding) {
          ctx.fillStyle = '#b37b6b85';
          ctx.fillRect(to - trim, y, trim, 1);
          ctx.fillRect(from, y, trim, 1);
          const zig = Math.abs(wrap(rugDepth - start, 14) - 7);
          ctx.fillStyle = '#b677683a';
          for (let x = outer + 12; x < inner - 5; x += 16) {
            ctx.fillRect(Math.round(center + (x - zig * .66) * scale), y, trim, 1);
            ctx.fillRect(Math.round(center + (x + zig * .66) * scale), y, trim, 1);
          }
        }
      }

      ctx.globalAlpha = fade;
      const boardWidth = 10;
      for (let board = -6; board <= 6; board++) {
        const grain = wrap(z + board * 37, 46);
        const x = Math.round(center + (board * boardWidth - 4.5) * scale);
        const seamWidth = Math.max(1, Math.round(scale * boardWidth));
        if (grain < .8) {
          ctx.fillStyle = '#281723a3';
          ctx.fillRect(x, y, seamWidth, 1);
        } else if (grain < 1.65) {
          ctx.fillStyle = '#da946448';
          ctx.fillRect(x, y, seamWidth, 1);
        }
      }

      const joint = Math.max(1, Math.round(scale * .85));
      ctx.fillStyle = '#301b26';
      ctx.fillRect(Math.round(center - joint), y, joint * 2, 1);
      ctx.fillStyle = wrap(z, 52) < 21 ? '#bc8256' : '#714532';
      ctx.fillRect(Math.round(center), y, joint, 1);
      for (const side of [-1, 1]) {
        const x = Math.round(center + side * edge);
        ctx.fillStyle = '#29182a';
        ctx.fillRect(x - joint, y, joint * 2 + 1, 1);
        ctx.fillStyle = side < 0
          ? (wrap(z, 29) < 10 ? '#bf8062' : '#71464b')
          : (wrap(z + 16, 29) < 10 ? '#d283ae' : '#78445c');
        ctx.fillRect(x, y, joint, 1);
      }
    }
    ctx.globalAlpha = 1;

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, stageFoot + 5, width, height - stageFoot - 5);
    ctx.clip();
    for (const { x, phase, color } of lighting) {
      const step = 58;
      const first = Math.floor((view.distance - phase) / step) * step + phase;
      for (let z = first; z <= far; z += step) {
        if (z < view.distance - 6 || z > runLength) continue;
        const [px, py] = view.project(x, 0, z);
        const scale = view.scaleAt(z);
        const radius = scale * 23;
        const [r, g, b] = color;
        const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
        glow.addColorStop(0, `rgba(${r},${g},${b},.85)`);
        glow.addColorStop(.34, `rgba(${r},${g},${b},.52)`);
        glow.addColorStop(1, `rgba(${r},${g},${b},0)`);
        ctx.save();
        ctx.translate(Math.round(px), Math.round(py));
        ctx.scale(1, Math.min(.72, scale * .31));
        ctx.fillStyle = glow;
        ctx.globalCompositeOperation = 'screen';
        ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
        ctx.restore();
      }
    }
    ctx.restore();
    return far;
  }

  function stamp(ctx, view, name, x, y, z, h, options = {}) {
    if (z <= view.distance - 15) return;
    const [px, py] = view.project(x, y, z);
    const image = images[name];
    const scale = view.scaleAt(z);
    const tall = Math.max(1, Math.round(h * scale));
    const wide = Math.max(1, Math.round((options.width ?? h * image.width / image.height) * scale));
    if (px + wide / 2 < 0 || px - wide / 2 > width) return;
    ctx.save();
    ctx.translate(Math.round(px), Math.round(py));
    if (options.flip) ctx.scale(-1, 1);
    if (options.angle) ctx.rotate(options.angle);
    if (options.lean) ctx.transform(1, 0, options.lean, 1, 0, 0);
    ctx.globalAlpha = options.alpha ?? 1;
    ctx.drawImage(image, -Math.round(wide / 2), -tall, wide, tall);
    ctx.restore();
  }

  function shadow(ctx, view, x, z, w, marked) {
    if (z <= view.distance + 1) return;
    const [px, py] = view.project(x, 0, z);
    const r = view.scaleAt(z) * w;
    ctx.fillStyle = '#2c1b3392';
    ctx.beginPath();
    ctx.ellipse(Math.round(px), Math.round(py), r, r * .24, 0, 0, Math.PI * 2);
    ctx.fill();

    if (!marked) return;
    const light = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 2.2);
    light.addColorStop(0, '#ffbe753d');
    light.addColorStop(.52, '#ffb35425');
    light.addColorStop(1, '#ffb35400');
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(1, .30);
    ctx.fillStyle = light;
    ctx.fillRect(-r * 2.2, -r * 2.2, r * 4.4, r * 4.4);
    ctx.restore();
  }

  function propBurst(ctx, view, item) {
    const { x, z, age, kind } = item;
    const punk = kind === 'punk';
    const hard = item.jumpHit;
    if (punk && age < (hard ? .31 : .24)) {
      const asset = item.asset === 'club-rapper-target' ? item.asset : 'club-punk-hit';
      stamp(ctx, view, asset, x + item.lane * age * (hard ? 92 : 45), age * 56,
        z + age * (hard ? 106 : 52), 26, { angle: item.lane * age * 2 });
    }
    if (!punk && age < .72) stamp(ctx, view, 'club-table-break', x + age * 18, Math.max(0, Math.sin(Math.PI * clamp(age / .55)) * 14), z + age * 43, 16,
      { angle: age * 6.7 });
    if (age > .85) return;
    const count = hard ? 43 : punk ? 26 : 15;
    const colors = hard ? ['#8c2040', '#cb3153', '#f34e63', '#ff9288']
      : punk ? ['#d6548b', '#a03267', '#e88e9e', '#733151'] : ['#a1653b', '#d18e52', '#704132', '#efd2a1'];
    for (let i = 0; i < count; i++) {
      const dir = (i % 2 ? 1 : -1);
      const offset = (3 + (i * 13) % 29) * (1 - Math.exp(-age * 6)) * (hard ? 1.65 : 1);
      const lift = (hard ? 10 : 0) + (i % 5 + 2) * (hard ? 5 : 3) * Math.sin(Math.PI * clamp(age * (2.1 + (i % 3) * .25)));
      const dz = ((i * 17) % 41) * (1 - Math.exp(-age * 5)) + (hard ? age * 94 : 0);
      if (z + dz < view.distance + 1) continue;
      const [px, py] = view.project(x + dir * offset, lift, z + dz);
      const unit = Math.max(1, Math.round(view.scaleAt(z + dz) * (i % 3 === 0 ? 2 : 1)));
      ctx.fillStyle = colors[i % 4];
      ctx.fillRect(Math.round(px), Math.round(py), unit * (i % 3 === 0 ? 2 : 1), unit);
    }
  }

  function impactMark(ctx, view, item) {
    if (item.age < .16 || item.z + 24 <= view.distance + 1) return;
    const p = (dx, dz) => view.project(item.x + dx, .04, Math.max(view.distance + 1, item.z + dz));
    if (item.kind === 'punk') {
      shape(ctx, '#772e4d', [p(-10,1),p(-13,9),p(-5,12),p(-8,21),p(4,18),p(8,24),p(11,14),p(16,12),p(10,6),p(13,0),p(0,4)]);
      shape(ctx, '#ad4770', [p(-5,5),p(-9,10),p(0,11),p(3,18),p(7,12),p(12,9),p(4,7)]);
    } else {
      shape(ctx, '#754734', [p(-8,1),p(-13,14),p(-5,11),p(-3,4)]);
      shape(ctx, '#a76b43', [p(6,5),p(12,14),p(8,20),p(4,11)]);
    }
  }

  function softenedCrash(crash, local) {
    const place = z => local(z - playerDepth) + playerDepth;
    return { ...crash, riderZ: place(crash.riderZ), landingZ: place(crash.landingZ), impactZ: place(crash.impactZ), bikeZ: place(crash.bikeZ) };
  }

  function sidePose(prop, time) {
    if (prop.phase === undefined) return { asset: `club-${prop.name}`, x: prop.x, lean: 0 };
    const beat = (time - venue.at) / beatLength + prop.phase * 2;
    const accent = wrap(beat, 2);
    const step = Math.sin(beat * Math.PI);
    const secondPose = accent >= .74 && accent < 1.62;
    return {
      asset: `club-${prop.name}-${secondPose ? 'b' : 'a'}`,
      x: prop.x + step * 2.3,
      lean: Math.sin(beat * Math.PI * 2) * (prop.name === 'rapper' || prop.name === 'track-jacket' ? .09 : .063),
    };
  }

  function room(ctx, view, props, crash, cue, time, stageZ, motion) {
    const far = floor(ctx, view, backdrop(ctx, view));
    const broken = motion?.venue.finale?.broken;
    if (!broken) window.Level4ClubFinale.draw(ctx, view, stageZ, time, motion);
    const objects = [];
    function queue(z, drawObject) { if (z > view.distance - 10 && z < far) objects.push([z, drawObject]); }
    for (const prop of sides) {
      const { z, tall, wide, flip } = prop;
      queue(z, () => {
        const depth = z - view.distance;
        const alpha = clamp((far - z) / 28) * clamp((depth + 10) / 17);
        const { asset, x, lean } = sidePose(prop, time);
        shadow(ctx, view, x, z, wide === undefined ? 7 : wide * .43, false);
        stamp(ctx, view, asset, x, 0, z, tall, { width: wide, flip, alpha, lean });
      });
    }
    for (const item of props) {
      const table = item.kind === 'table';
      if (item.hit) {
        impactMark(ctx, view, item);
        objects.push([item.z, () => propBurst(ctx, view, item)]);
      } else {
        queue(item.z, () => {
          shadow(ctx, view, item.x, item.z, table ? 18 : 10, cue?.id === item.id);
          stamp(ctx, view, item.asset ?? (table ? 'club-table' : 'club-punk'), item.x, 0, item.z, table ? 25 : 39,
            { flip: item.lane < 0, width: table ? 41 : undefined });
        });
      }
      if (table) {
        const retreat = item.hit ? Math.min(18, item.age * 83) : 0;
        const x = item.x + item.lane * (13 + retreat);
        queue(item.z + 13, () => stamp(ctx, view, 'club-guest', x, 0, item.z + 13, 30, { flip: item.lane < 0 }));
      }
    }
    if (crash) window.Level4CrashScene.queue(ctx, view, crash, 30, objects);
    objects.sort((a, b) => b[0] - a[0]);
    for (const [, drawObject] of objects) drawObject();
    if (broken) window.Level4ClubFinale.draw(ctx, view, stageZ, time, motion);
  }

  function prepare() {
    const tile = images['club-floor'];
    planks = document.createElement('canvas');
    planks.width = tile.width * 24;
    planks.height = tile.height;
    const surface = planks.getContext('2d');
    for (let x = 0; x < planks.width; x += tile.width) surface.drawImage(tile, x, 0);

    perimeter = document.createElement('canvas');
    perimeter.width = planks.width;
    perimeter.height = tile.height;
    const sideFloor = perimeter.getContext('2d');
    for (let x = 0; x < perimeter.width; x += tile.width) {
      sideFloor.setTransform(0, 1, -1, 0, x + tile.width, 0);
      sideFloor.drawImage(tile, 0, 0);
    }

    preview = document.createElement('canvas');
    preview.width = width;
    preview.height = height;
    room(preview.getContext('2d'), viewAt(0, 0), [], null, null, venue.at, runLength + playerDepth);
    entrance = document.createElement('canvas');
    entrance.width = width;
    entrance.height = height;
  }

  function currentRoom(ctx, view, time, motion, withCrash) {
    const local = z => (z - motion.venue.z) * venue.scale;
    const props = motion.venue.props.map(prop => ({
      ...prop, x: prop.lane * (prop.kind === 'table' ? 23 : 21), z: local(prop.z - playerDepth) + playerDepth,
    }));
    const pair = motion.venue.pair;
    if (pair) {
      for (const lane of [-1, 1]) {
        props.push({
          id: venue.clubPair.id, kind: 'punk', asset: lane < 0 ? 'club-punk' : 'club-rapper-target',
          x: lane * 30, lane, z: local(pair.z - playerDepth) + playerDepth,
          hit: pair.hitLane === lane, age: pair.age, jumpHit: pair.jumpHit,
        });
      }
    }
    const crash = withCrash && motion.crash ? softenedCrash(motion.crash, local) : null;
    const stage = local(motion.venue.stageZ - playerDepth) + playerDepth;
    room(ctx, view, props, crash, motion.cue, time, stage, motion);
  }

  function draw(ctx, time, steer, motion) {
    const defeat = motion.defeat;
    const distance = ((defeat?.cameraZ ?? motion.distance) - motion.venue.z) * venue.scale;
    const finale = motion.venue.finale;
    const steering = finale || defeat ? 0 : steer;
    const pan = motion.cameraLane * 13 + steering * 4;
    const view = defeat ? viewAt(distance, mix(pan, defeat.cameraLane * 30, defeat.drop), mix(eye, 13, defeat.drop))
      : viewAt(distance, pan);
    const vocalImpact = finale?.singerHit ? .77 * (1 - clamp(finale.singerAge / .18)) : 0;
    const drumImpact = finale?.broken ? 1 - clamp(finale.age / .32) : 0;
    const pairImpact = motion.venue.pair?.jumpHit ? .58 * (1 - clamp(motion.venue.pair.age / .23)) : 0;
    const impact = Math.max(vocalImpact, drumImpact, pairImpact);
    ctx.save();
    if (impact) {
      ctx.fillStyle = '#211728';
      ctx.fillRect(0, 0, width, height);
      ctx.translate(Math.round(Math.sin(time * 108) * impact * 4), Math.round(Math.cos(time * 131) * impact * 3));
    }
    currentRoom(ctx, view, time, motion, true);
    const exit = finale?.portal ?? 0;
    const riderView = exit > .58
      ? blendView(view, window.Level4Street.cameraView(steering, motion), ease(clamp((exit - .58) / .42)))
      : view;
    window.Level4Street.player(ctx, riderView, time, steering, motion);
    ctx.restore();
    if (impact > .75) {
      ctx.fillStyle = `rgba(255,154,192,${(impact - .75) * .85})`;
      ctx.fillRect(0, 0, width, height);
    }
  }

  function mirror(ctx, time, motion, side) {
    const w = ctx.canvas.width;
    const h = ctx.canvas.height;
    const horizonY = 6;
    const distance = (motion.distance - motion.venue.z) * venue.scale;
    const trim = 14 + side * 11;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(preview, trim, 35, 326, 55, 0, 0, w, horizonY);
    const tile = images['club-floor'];
    const center = w / 2 - side * 9 + motion.cameraLane * 3;
    for (let y = horizonY; y < h; y++) {
      const scale = (y + .5 - horizonY) / 30;
      const z = distance + nearPlane - 36 / scale;
      const row = Math.floor(wrap(z, plankRepeat) * tile.height / plankRepeat);
      const half = Math.max(2, Math.round(scale * aisleHalf));
      ctx.drawImage(planks, 0, row, tile.width * 4, 1, 0, y, w, 1);
      ctx.fillStyle = '#28182e91';
      ctx.fillRect(0, y, Math.max(0, center - half), 1);
      ctx.fillRect(center + half, y, w, 1);
      ctx.fillStyle = '#b27d67';
      ctx.fillRect(Math.round(center), y, 1, 1);
    }
    for (const prop of sides) {
      const depth = distance - prop.z;
      if (depth < 8 || depth > 133) continue;
      const scale = 23 / (depth + 21);
      const { asset, x } = sidePose(prop, time);
      const image = images[asset];
      const tall = prop.tall;
      const wide = prop.wide ?? tall * image.width / image.height;
      const px = center - x * scale;
      const py = horizonY + 27 * scale;
      ctx.drawImage(image, Math.round(px - wide * scale / 2), Math.round(py - tall * scale),
        Math.ceil(wide * scale), Math.ceil(tall * scale));
    }
    ctx.fillStyle = '#49305054';
    ctx.fillRect(0, 0, w, h);
  }

  function entranceProgress(time) {
    return ease(clamp((time - venue.at + .52) / .495));
  }

  function portal(ctx, view, time, steer, motion) {
    const z = motion.venue.z;
    const scale = view.scaleAt(z);
    const [center, ground] = view.project(0, 0, z);
    const progress = entranceProgress(time);
    const reveal = ease(clamp((time - venue.reveal) / .24));
    const target = viewAt(0, motion.cameraLane * 13 + steer * 4);
    const liveRoom = ease(clamp((time - venue.at + .70) / .16));
    if (liveRoom > 0) currentRoom(entrance.getContext('2d'), target, time, motion, false);
    ctx.imageSmoothingEnabled = false;
    if (progress === 1) {
      ctx.drawImage(entrance, 0, 0);
      return blendView(view, target, progress);
    }

    const oldHalf = scale * mix(41, 66, reveal);
    const oldRise = scale * mix(75, 120, reveal) / 2;
    const half = mix(oldHalf, width / 2, progress);
    const rise = mix(oldRise, height / 2, progress);
    const cx = mix(center, width / 2, progress);
    const cy = mix(ground - oldRise, height / 2, progress);
    const ripple = Math.sin(time * 41) * Math.min(scale, 1.35) * (1 - progress);
    // The projected crack gradually reaches the four corners of the viewport.
    const rim = [
      [-.96, 1, -1, 1], [-.91, .61, -1, .61], [-1, .39, -1, .39], [-.87, .20, -1, .20],
      [-.83, -.23, -1, -.23], [-.71, -.67, -1, -1], [-.40, -.82, -.40, -1],
      [-.12, -1, -.12, -1], [.28, -.93, .28, -1], [.48, -.87, .48, -1],
      [.71, -.73, 1, -1], [.79, -.35, 1, -.35], [.95, -.10, 1, -.10],
      [.89, .22, 1, .22], [1, .54, 1, .54], [.98, 1, 1, 1],
    ];
    const points = rim.map(([x, y, endX, endY], i) => [
      cx + half * mix(x, endX, progress),
      cy + rise * mix(y, endY, progress) + (i % 3 === 1 && y > -.8 && y < .8 ? ripple : 0),
    ]);
    ctx.save();
    ctx.globalAlpha = reveal;
    shape(ctx, '#25172e', points);
    ctx.clip();
    const left = Math.floor(cx - half);
    const top = Math.floor(cy - rise);
    const span = Math.ceil(half * 2) + 1;
    const reach = Math.ceil(rise * 2) + 1;
    if (liveRoom < 1) ctx.drawImage(preview, left, top, span, reach);
    if (liveRoom > 0) {
      ctx.globalAlpha = reveal * liveRoom;
      ctx.drawImage(entrance, left, top, span, reach);
    }
    ctx.restore();
    ctx.save();
    ctx.lineWidth = Math.min(5, Math.max(1, scale * 2.6));
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#b74fa7';
    ctx.globalAlpha = reveal * (1 - progress) * (.8 + .12 * Math.sin(time * 38));
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.stroke();
    ctx.lineWidth = Math.min(1.5, Math.max(.6, scale * .72));
    ctx.strokeStyle = '#edb4bf';
    ctx.stroke();
    ctx.restore();
    return blendView(view, target, progress);
  }

  window.Level4Club = { prepare, draw, mirror, portal, entranceProgress };
})();
