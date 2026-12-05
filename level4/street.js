
(() => {
  const width = 384;
  const height = 216;
  const horizon = 88;
  const nearPlane = 43.5;
  const focal = 112;
  const cameraHeight = 50;
  const riderHeight = 34;
  const roadHalf = 60;
  const splashTime = 6.45;
  const { travel, playerDepth } = window.Level4Ride;
  const riverStart = travel(5.13) + 12;
  const riverImpact = travel(splashTime) + 145;
  const { images } = window.Level4Art;
  const apartmentBlocks = [
    { texture: 'facade-panel', floors: 4, frontage: 158, windows: [[8, 26], [43, 58], [74, 98], [117, 135]], sills: [24, 49, 75], porch: [60, 99, 65] },
    { texture: 'facade-brick', floors: 4, frontage: 149, windows: [[8, 24], [37, 51], [66, 81], [94, 110], [122, 136]], sills: [24, 49, 75], porch: [56, 90, 62] },
    { texture: 'facade-balconies', floors: 5, frontage: 169, windows: [[6, 24], [38, 55], [67, 80], [92, 106], [119, 137]], sills: [22, 45, 70, 92], balconies: [25, 50, 74] },
  ];
  const floorHeight = 39;
  const strips = {};
  const clamp = (n, low, high) => Math.max(low, Math.min(n, high));
  const wrap = (number, period) => ((number % period) + period) % period;
  const bend = z => 28 * Math.sin(z / 118) + 35 * Math.sin(z / 251);

  function prepare() {
    for (const name of ['asphalt', 'snow', 'paving', 'water']) {
      const strip = document.createElement('canvas');
      const tile = images[name];
      strip.width = tile.width * 16;
      strip.height = tile.height;
      const ctx = strip.getContext('2d');
      for (let x = 0; x < strip.width; x += tile.width) ctx.drawImage(tile, x, 0);
      strips[name] = strip;
    }
  }

  function viewAt(distance, lane) {
    const center = bend(distance) + lane;
    const heading = (bend(distance + 45) - bend(distance)) * .45;
    const offsetAt = z => bend(z) - center - heading * Math.min((z - distance) / 45, 3.2);
    const scaleAt = z => focal / (z - distance + nearPlane);
    const project = (x, y, z) => {
      const scale = scaleAt(z);
      return [width / 2 + (x + offsetAt(z)) * scale, horizon + (cameraHeight - y) * scale];
    };
    return { distance, offsetAt, scaleAt, project };
  }

  function polygon(ctx, color, points) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(Math.round(points[0][0]), Math.round(points[0][1]));
    for (const [x, y] of points.slice(1)) ctx.lineTo(Math.round(x), Math.round(y));
    ctx.fill();
  }

  function rectangle(ctx, color, x, y, w, h) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  function sky(ctx, distance) {
    const offset = Math.round(bend(distance) * .44);
    const x = -64 - offset;
    ctx.drawImage(images.skyline, x, 0, 512, horizon + 16);
  }

  function ground(ctx, view, time) {
    for (let y = horizon + 5; y < height; y++) {
      const scale = (y + .5 - horizon) / cameraHeight;
      const z = view.distance + focal / scale - nearPlane;
      const center = width / 2 + view.offsetAt(z) * scale;
      const waterside = z > riverStart;
      const opacity = clamp((y - horizon + 8) / 38, .32, 1);
      rectangle(ctx, waterside ? '#35304d' : '#514e67', 0, y, width, 1);

      function band(name, x1, x2, period, drift = 0, variation = 0) {
        const first = Math.max(0, Math.round(center + x1 * scale));
        const last = Math.min(width, Math.round(center + x2 * scale));
        if (last <= first) return;
        const worldX = (first - center) / scale + drift;
        const u = wrap(worldX / period, 1) * 96;
        const v = Math.floor(wrap(z / (period * .85) + variation, 1) * 96);
        const sourceWidth = (last - first) * 96 / (period * scale);
        ctx.drawImage(strips[name], u, v, sourceWidth, 1, first, y, last - first, 1);
      }

      ctx.globalAlpha = opacity;
      band('snow', -470, waterside ? 105 : 530, 104);
      if (waterside) band('water', 96, 1550, 125, time * 2.1, time * .032);
      band('paving', -93, -64, 59);
      band('paving', 64, waterside ? 87 : 93, 59, 31);
      band('snow', -65, -roadHalf, 61);
      band('snow', roadHalf, 65, 61);
      band('asphalt', -roadHalf, roadHalf, 75);
      const asphaltLeft = Math.round(center - roadHalf * scale);
      const asphaltWidth = Math.round(roadHalf * scale * 2);
      rectangle(ctx, '#3933454d', asphaltLeft, y, asphaltWidth, 1);
      ctx.globalAlpha = 1;

      if (wrap(z, 35) < 14) {
        const markWidth = Math.max(1, Math.round(scale * 1.55));
        const tone = wrap(z, 9) < 1.5 ? '#81758e' : '#a9a0b0';
        rectangle(ctx, tone, center - markWidth / 2, y, markWidth, 1);
      }
    }
  }

  function pothole(ctx, view, hole) {
    const near = hole.z - 14;
    const far = hole.z + 24;
    if (far < view.distance + 1) return;
    const texture = images[`pothole-${hole.variant + 1}`];
    const x = hole.lane * roadHalf / 2;
    const farY = view.project(x, 0, far)[1];
    const nearY = view.project(x, 0, Math.max(near, view.distance + 1))[1];
    if (nearY - farY < 2) {
      const [center, y] = view.project(x, 0, hole.z);
      const span = Math.round(54 * view.scaleAt(hole.z));
      ctx.drawImage(texture, Math.round(center - span / 2), Math.round(y - 1), span, 2);
      return;
    }
    const from = Math.max(horizon + 4, Math.floor(farY));
    const to = Math.min(height - 1, Math.ceil(nearY));
    for (let y = from; y <= to; y++) {
      const scale = (y + .5 - horizon) / cameraHeight;
      const z = view.distance + focal / scale - nearPlane;
      if (z < near || z > far) continue;
      const center = view.project(x, 0, z)[0];
      const row = Math.min(texture.height - 1, Math.floor((far - z) / (far - near) * texture.height));
      const span = Math.max(1, Math.round(54 * scale));
      ctx.drawImage(texture, 0, row, texture.width, 1, Math.round(center - span / 2), y, span, 1);
    }
  }

  function rivalBike(ctx, view, rival, z) {
    const x = rival.lane * roadHalf / 2;
    const [px, py] = view.project(x, 0, z);
    const size = Math.round(view.scaleAt(z) * riderHeight);
    const side = rival.targetLane;
    window.Level4Rider.draw(ctx, px, py, size, { rival: true, pose: rival.pose, flip: rival.pose !== 'ride' && side > 0 });
    if (rival.reach <= 0) return;

    const grip = { windup: [.23, .79], strike: [.53, .74], recover: [.31, .49] }[rival.pose];
    const fromX = px + side * grip[0] * size;
    const fromY = py - grip[1] * size;
    const playerZ = view.distance + playerDepth;
    const [targetX, targetY] = view.project(rival.targetLane * roadHalf / 2, riderHeight * .74, playerZ);
    const toX = fromX + (targetX + side * 4 - fromX) * rival.reach;
    const toY = fromY + (targetY - fromY) * rival.reach - (rival.pose === 'windup' ? size * .29 : 0);
    const count = Math.max(4, Math.ceil(Math.hypot(toX - fromX, toY - fromY) / 4));
    const points = Array.from({ length: count + 1 }, (_, index) => {
      const progress = index / count;
      const slack = Math.sin(progress * Math.PI) * size * (.19 - rival.reach * .12);
      return [Math.round(fromX + (toX - fromX) * progress), Math.round(fromY + (toY - fromY) * progress + slack)];
    });
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#211c30';
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.stroke();
    for (const [index, [lx, ly]] of points.entries()) {
      rectangle(ctx, index % 2 ? '#c8bdb5' : '#8c8599', lx - 1, ly - 1, 3, 2);
      if (index % 2 === 0) rectangle(ctx, '#e8d7ba', lx - 1, ly - 1, 1, 1);
    }
    ctx.restore();
  }

  function facade(ctx, view, side, near, far, blockIndex) {
    const clip = Math.max(near, view.distance + 1);
    const x = side * (95 + blockIndex * 5);
    const block = apartmentBlocks[blockIndex];
    const top = block.floors * floorHeight;
    const face = images[block.texture];
    const [frontX, frontBase] = view.project(x, 0, clip);
    const [backX, backBase] = view.project(x, 0, far);

    if (clip === near) {
      const outerX = view.project(x + side * 33, 0, near)[0];
      const faceTop = view.project(x, top, near)[1];
      ctx.drawImage(images.gable, Math.round(Math.min(frontX, outerX)), Math.round(faceTop),
        Math.round(Math.abs(outerX - frontX)), Math.ceil(frontBase - faceTop));
    }

    const first = Math.max(0, Math.floor(Math.min(frontX, backX)));
    const last = Math.min(width, Math.ceil(Math.max(frontX, backX)));
    if (first >= last || Math.abs(frontX - backX) < .5) return;
    const frontDenominator = clip - view.distance + nearPlane;
    const backDenominator = far - view.distance + nearPlane;
    for (let column = first; column < last; column++) {
      const blend = clamp((column + .5 - frontX) / (backX - frontX), 0, 1);
      const depth = 1 / ((1 - blend) / frontDenominator + blend / backDenominator);
      const worldZ = depth + view.distance - nearPlane;
      const fraction = clamp((worldZ - near) / (far - near), 0, 1);
      const u = side < 0 ? fraction : 1 - fraction;
      const texel = Math.round(u * (face.width - 1));
      const scale = focal / depth;
      const topY = Math.round(horizon + (cameraHeight - top) * scale);
      const base = Math.round(frontBase + (backBase - frontBase) * blend);
      ctx.drawImage(face, texel, 0, 1, face.height, column, topY, 1, Math.max(1, base - topY));
    }
    facadeFeatures(ctx, view, block, side, x, near, far, top, clip);
  }

  function facadeFeatures(ctx, view, block, side, x, near, far, top, clip) {
    const { project } = view;
    const zAt = u => near + (far - near) * (side < 0 ? u / 144 : 1 - u / 144);
    const altitude = row => top * (1 - row / 104);
    ctx.save();
    ctx.globalAlpha = clamp((view.scaleAt(clip) - .22) / .32, 0, 1);

    function ledge(u1, u2, y, depth, thickness, topColor, frontColor, endColor) {
      const z1 = Math.max(clip, Math.min(zAt(u1), zAt(u2)));
      const z2 = Math.max(zAt(u1), zAt(u2));
      if (z1 >= z2) return;
      const out = x - side * depth;
      const underside = Math.max(0, y - thickness);
      polygon(ctx, endColor, [project(x, y, z1), project(out, y, z1), project(out, underside, z1), project(x, underside, z1)]);
      polygon(ctx, frontColor, [project(out, y, z1), project(out, y, z2), project(out, underside, z2), project(out, underside, z1)]);
      polygon(ctx, topColor, [project(x, y, z1), project(out, y, z1), project(out, y, z2), project(x, y, z2)]);
    }

    for (const [rowIndex, row] of block.sills.entries()) {
      for (const [column, [left, right]] of block.windows.entries()) {
        if (block.porch && rowIndex === 2 && column === 2) continue;
        ledge(left - 1, right + 1, altitude(row), 1.65, 1.35, '#a4a8ba', '#66647f', '#3c344d');
      }
    }
    if (block.balconies) {
      for (const row of block.balconies) {
        for (const [left, right] of [block.windows[0], block.windows.at(-1)]) {
          ledge(left - 2, right + 3, altitude(row), 4.4, 3.8, '#9395ae', '#595673', '#3f3955');
        }
      }
    }
    if (block.porch) {
      const [left, right, row] = block.porch;
      ledge(left + 3, right - 3, altitude(row) - 2.4, 7.6, 3.1, '#625164', '#443748', '#3a293a');
      ledge(left - 1, right + 1, altitude(row), 8.5, 2.6, '#bac4d7', '#7b829e', '#59536d');
      ledge(left + 3, right - 3, 1.7, 9.8, 1.7, '#887e8e', '#50495d', '#3d364c');
      ledge(left + 5, right - 5, 3.4, 7.1, 1.7, '#a99ba5', '#686072', '#464053');
      ledge(left + 7, right - 7, 5.1, 4.5, 1.7, '#b7a398', '#867188', '#514456');
    }
    ctx.restore();
  }

  function prop(ctx, view, name, x, z, worldHeight, flip = false) {
    const image = images[name];
    const [px, py] = view.project(x, 0, z);
    const h = Math.round(worldHeight * view.scaleAt(z));
    const w = Math.round(h * image.width / image.height);
    if (h < 2 || px + w < 0 || px - w > width) return;
    ctx.save();
    ctx.translate(Math.round(px), Math.round(py));
    if (flip) ctx.scale(-1, 1);
    const foot = name === 'lamp' ? .19 : .5;
    ctx.drawImage(image, -Math.round(w * foot), -h, w, h);
    ctx.restore();
  }

  function lampPool(ctx, view, x, z) {
    const [cx, cy] = view.project(x, 0, z);
    const scale = view.scaleAt(z);
    if (cy < horizon + 5 || cy > height + 12 || cx < -25 || cx > width + 25) return;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, .32);
    const radius = scale * 23;
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
    glow.addColorStop(0, 'rgba(238, 166, 97, .44)');
    glow.addColorStop(.52, 'rgba(215, 132, 79, .23)');
    glow.addColorStop(1, 'rgba(206, 132, 79, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
    ctx.restore();
  }

  function headlights(ctx, view, x, z, glare) {
    const { project } = view;
    const depth = z - view.distance;
    const brightness = clamp(1 - depth / 260, .14, 1);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (const side of [-1, 1]) {
      const lamp = x + side * 9.5;
      const [lx, ly] = project(lamp, 10.1, z);
      if (glare) {
        const radius = 4 + view.scaleAt(z) * (12 + brightness * 26);
        const bloom = ctx.createRadialGradient(lx, ly, 0, lx, ly, radius);
        bloom.addColorStop(0, 'rgba(255,255,242,.98)');
        bloom.addColorStop(.14, 'rgba(255,241,191,.80)');
        bloom.addColorStop(.39, 'rgba(255,208,129,.36)');
        bloom.addColorStop(1, 'rgba(238,164,92,0)');
        ctx.fillStyle = bloom;
        ctx.fillRect(lx - radius, ly - radius, radius * 2, radius * 2);
        const core = Math.max(1, view.scaleAt(z) * 2);
        rectangle(ctx, '#fffbea', lx - core, ly - core / 3, 2 * core, core);
        continue;
      }
      const end = Math.max(view.distance + 1, z - 100);
      const [fx, fy] = project(lamp + side * 8, 0, end);
      const beam = ctx.createLinearGradient(lx, ly, fx, fy);
      beam.addColorStop(0, 'rgba(255,237,192,.65)');
      beam.addColorStop(.45, 'rgba(255,211,148,.33)');
      beam.addColorStop(1, 'rgba(255,203,127,0)');
      polygon(ctx, beam, [project(lamp - 2, 9, z), project(lamp + 2, 9, z), project(lamp + 20 + side * 8, 0, end), project(lamp - 20 + side * 8, 0, end)]);
    }
    ctx.restore();
  }

  function rail(ctx, project, near, far) {
    const x = 85;
    polygon(ctx, '#282437', [project(x, 0, near), project(x, 9, near), project(x, 9, near + 1.8), project(x, 0, near + 1.8)]);
    polygon(ctx, '#423c55', [project(x, 7, near), project(x, 9.5, near), project(x, 9.5, far), project(x, 7, far)]);
    polygon(ctx, '#abb2c4', [project(x - 1, 9, near), project(x - 1, 10.1, near), project(x - 1, 10.1, far), project(x - 1, 9, far)]);
  }

  function riverEvent(ctx, project, time) {
    if (time < 5.13 || time > 8.35) return;
    const [x, y] = project(122, 1, riverImpact);
    if (time < splashTime) {
      const p = (time - 5.13) / (splashTime - 5.13);
      const bx = 113 + (x - 113) * p;
      const by = 33 + (y - 33) * p - 36 * Math.sin(p * Math.PI);
      const size = 4 + p * 6;
      polygon(ctx, '#726e96', [[bx - 3, by + 1], [bx - 19, by - 7], [bx - 4, by - 2], [bx + 1, by]]);
      ctx.drawImage(images.ball, Math.round(bx - size / 2), Math.round(by - size / 2), Math.round(size), Math.round(size));
      return;
    }
    const age = time - splashTime;
    const progress = clamp(age / 1.9, 0, 1);
    const spread = 26 + progress * 66;
    ctx.globalAlpha = .9 * (1 - progress);
    ctx.drawImage(images.foam, Math.round(x - spread / 2), Math.round(y - spread * .12), Math.round(spread), Math.round(7 + progress * 4));
    if (age < .69) {
      const rise = Math.sin(Math.PI * Math.min(1, (age + .06) / .76));
      const splashHeight = Math.round(37 * rise);
      const splashWidth = Math.round(32 + 28 * rise);
      ctx.drawImage(images.splash, Math.round(x - splashWidth / 2), Math.round(y - splashHeight + 3), splashWidth, splashHeight);
    }
    ctx.globalAlpha = 1;
  }

  function leftImpactSite(target) {
    let order = Math.floor((target + 19) / 184);
    let near = -19 + order * 184;
    if (target > near + apartmentBlocks[order % apartmentBlocks.length].frontage - 53) {
      order++;
      near += 184;
    }
    return { x: -(95 + (order % apartmentBlocks.length) * 5), z: Math.max(target, near + 4) };
  }

  function mirror(ctx, time, motion, side) {
    const w = ctx.canvas.width;
    const h = ctx.canvas.height;
    const distance = motion.distance;
    const horizonY = 7;
    const centerAt = z => w / 2 + (bend(z) - bend(distance)) * .16 - side * 10 - motion.lane * 3;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(images.skyline, 0, 0, w, horizonY + 1);
    for (let y = horizonY; y < h; y++) {
      const depth = 170 / (y - horizonY + 1);
      const z = distance - depth;
      const center = centerAt(z);
      const half = 4 + (y - horizonY) * 2.45;
      const row = Math.floor(wrap(z, 96));
      ctx.drawImage(strips.snow, 0, row, 96 * 3, 1, 0, y, w, 1);
      if (z >= riverStart) ctx.drawImage(strips.water, 0, row, 160, 1, center + half, y, w - center, 1);
      ctx.drawImage(images.asphalt, 0, row, 96, 1, center - half, y, half * 2, 1);
      if (wrap(z, 35) < 14) rectangle(ctx, '#9b91a6', center, y, 1, 1);
    }
    for (const [offset, index] of [[152, 1], [91, 0], [52, 1]]) {
      const z = distance - offset;
      const base = horizonY + 170 / offset;
      const rise = 310 / offset;
      const center = centerAt(z);
      const separation = 570 / offset;
      const image = images[apartmentBlocks[index].texture];
      ctx.drawImage(image, center - separation - rise * 2, base - rise, rise * 2, rise);
      if (z < riverStart) ctx.drawImage(image, center + separation, base - rise, rise * 2, rise);
    }
    const behind = -motion.carAhead - playerDepth;
    if (behind > 15 && behind < 200 && !motion.carCrashed) {
      const z = distance - behind;
      const y = horizonY + 170 / behind;
      const x = centerAt(z) + 108 / behind * motion.carLane;
      const size = clamp(73 / behind, 2, 8);
      rectangle(ctx, '#242236', x - size, y - size, size * 2, size);
      rectangle(ctx, '#ed685e', x - size, y - 2, 1, 1);
      rectangle(ctx, '#ed685e', x + size - 1, y - 2, 1, 1);
    }
    rectangle(ctx, '#8a77932c', 0, 0, w, 1);
  }

  function draw(ctx, time, steer, motion) {
    const camera = motion.distance;
    const laneX = motion.lane * roadHalf / 2 * (1 - .40 * motion.closingIn);
    const view = viewAt(camera, motion.cameraLane * 14 + (motion.crash ? 0 : steer * 4));
    const { project } = view;
    ctx.imageSmoothingEnabled = false;
    sky(ctx, camera);
    ground(ctx, view, time);
    for (let i = motion.holes.length - 1; i >= 0; i--) pothole(ctx, view, motion.holes[i]);

    const objects = [];
    const queue = (z, render) => {
      if (z > camera && z < camera + 700) objects.push([z, render]);
    };
    for (let i = 0; i < 30; i++) {
      const left = -19 + i * 184;
      const blockIndex = i % apartmentBlocks.length;
      const leftFar = left + apartmentBlocks[blockIndex].frontage;
      if (leftFar > camera + 1 && left < camera + 650) {
        objects.push([Math.max(left, camera) + 9, () => facade(ctx, view, -1, left, leftFar, blockIndex)]);
      }
      const right = 38 + i * 152;
      const rightFar = Math.min(right + 128, riverStart - 12);
      if (rightFar > camera + 1 && rightFar > right + 60 && right < camera + 650) {
        objects.push([Math.max(right, camera) + 9, () => facade(ctx, view, 1, right, rightFar, 1 - i % 2)]);
      }
      const post = 57 + i * 77;
      if (post > camera) lampPool(ctx, view, -77, post);
      queue(post, () => prop(ctx, view, 'lamp', -85, post, 81));
      const rightPost = post + 15;
      if (rightPost < riverStart) {
        if (rightPost > camera) lampPool(ctx, view, 76, rightPost);
        queue(rightPost, () => prop(ctx, view, 'lamp', 84, rightPost, 81, true));
      }
      const trunk = 22 + i * 92;
      queue(trunk, () => prop(ctx, view, 'tree', -91, trunk, 78));
      if (trunk + 11 < riverStart) queue(trunk + 11, () => prop(ctx, view, 'tree', 92, trunk + 11, 70, true));
      const bench = 39 + i * 97;
      queue(bench, () => prop(ctx, view, 'bench', -79, bench, 9));
      const utility = 87 + i * 144;
      queue(utility, () => prop(ctx, view, 'utility', -86, utility, 15));
    }
    for (let z = riverStart; z < camera + 500; z += 13) {
      if (z + 13 > camera + 1) objects.push([z, () => rail(ctx, project, Math.max(z, camera + 1), z + 13)]);
    }
    const approaching = [{ lane: motion.carLane, ahead: motion.carAhead, crashed: motion.carCrashed }, ...motion.lateCars];
    const lights = [];
    for (const car of approaching) {
      const z = camera + playerDepth + car.ahead;
      if (car.crashed || z <= camera + 2) continue;
      const x = car.lane * roadHalf / 2;
      if (car.ahead < 355) headlights(ctx, view, x, z, false);
      lights.push([x, z]);
      objects.push([z, () => {
        ctx.save();
        if (car.variant === 1) ctx.filter = 'hue-rotate(52deg) saturate(.85)';
        prop(ctx, view, 'car', x, z, 23);
        ctx.restore();
      }]);
    }
    if (motion.rival) {
      const z = camera + playerDepth + motion.rival.ahead;
      queue(z, () => rivalBike(ctx, view, motion.rival, z));
    }
    if (riverImpact > camera + 2) objects.push([riverImpact, () => riverEvent(ctx, project, time)]);
    if (motion.crash) window.Level4CrashScene.queue(ctx, view, motion.crash, roadHalf / 2, objects);
    if (motion.rivalCrash) window.Level4CrashScene.queue(ctx, view, motion.rivalCrash, roadHalf / 2, objects, true);
    objects.sort((a, b) => b[0] - a[0]);
    for (const [, drawObject] of objects) drawObject();
    if (motion.kick?.result) window.Level4RivalFinish.draw(ctx, view, motion.kick, leftImpactSite(motion.kick.z + 123));
    if (motion.cannotRide || (motion.crash && motion.crash.phase !== 'respawn')) {
      for (const [x, z] of lights) headlights(ctx, view, x, z, true);
      return;
    }

    const compression = time > 0 && Math.floor(time * 9) % 3 === 1 ? 1 : 0;
    const playerZ = camera + playerDepth;
    const kickStep = motion.kick?.pose === 'extend' ? motion.kick.side * 4 : 0;
    const [playerX, playerY] = project(laneX + steer * 7 + motion.evade * 10 + kickStep, 0, playerZ);
    const playerPixels = Math.round(view.scaleAt(playerZ) * riderHeight);
    let lastX = Infinity;
    for (const [index, lane] of motion.trail.entries()) {
      const [x, y] = project(lane * roadHalf / 2 + steer * 7, 0, playerZ);
      if (Math.abs(x - playerX) < 8 || Math.abs(x - lastX) < 9) continue;
      window.Level4Rider.draw(ctx, x, y, playerPixels, { lean: motion.dashDirection * .85, opacity: .14 + index * .12 });
      lastX = x;
    }
    if (motion.trail.length && motion.dash > .12) {
      const length = 11 + motion.dash * 31;
      for (let i = 0; i < 3; i++) {
        const x = playerX - motion.dashDirection * (12 + i * 6);
        const y = playerY - 3 - i * 8;
        polygon(ctx, i === 1 ? '#c2b9c9b0' : '#81778db0', [[x, y], [x - motion.dashDirection * length, y + 1], [x - motion.dashDirection * 4, y + 3]]);
      }
    }
    const respawn = motion.crash ? motion.crash.age - motion.crash.returnAge : 0;
    const kickPose = motion.kick?.pose ? `kick-${motion.kick.pose === 'prep' ? 'prep-' : ''}${motion.kick.side > 0 ? 'right' : 'left'}` : null;
    window.Level4Rider.draw(ctx, playerX, playerY, playerPixels, {
      lean: steer + motion.dashDirection * motion.dash,
      roll: motion.lean,
      compression,
      wind: Math.max(0, (motion.kmh - 7) / 113),
      phase: .8 * time + camera * .11,
      opacity: motion.crash && Math.floor(respawn * 15) % 2 ? .54 : 1,
      kick: kickPose,
    });
    for (const [x, z] of lights) headlights(ctx, view, x, z, true);
  }

  window.Level4Street = { draw, prepare, mirror };
})();
