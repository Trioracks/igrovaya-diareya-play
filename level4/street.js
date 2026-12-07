
(() => {
  const width = 384;
  const height = 216;
  const horizon = 88;
  const nearPlane = 43.5;
  const focal = 112;
  const cameraHeight = 50;
  const riderHeight = 34;
  const roadHalf = 60;
  const dawnRoadHalf = 114;
  const dawnStreetProps = [
    [39, -135, 'bench', 13], [126, 139, 'utility', 19], [183, 134, 'bench', 13],
    [245, -132, 'utility', 17], [301, -137, 'bench', 13], [397, 140, 'bench', 13],
    [450, -135, 'utility', 18], [597, 133, 'utility', 18], [669, -135, 'bench', 13],
  ];
  const splashTime = 6.45;
  const { travel, playerDepth } = window.Level4Ride;
  const riverStart = travel(5.13) + 12;
  const riverImpact = travel(splashTime) + 145;
  const byRiver = z => z >= riverStart;
  const { images } = window.Level4Art;
  const apartmentBlocks = [
    { texture: 'facade-panel', floors: 4, frontage: 158, windows: [[8, 26], [43, 58], [74, 98], [117, 135]], sills: [24, 49, 75], porch: [60, 99, 65] },
    { texture: 'facade-brick', floors: 4, frontage: 149, windows: [[8, 24], [37, 51], [66, 81], [94, 110], [122, 136]], sills: [24, 49, 75], porch: [56, 90, 62] },
    { texture: 'facade-balconies', floors: 5, frontage: 169, windows: [[6, 24], [38, 55], [67, 80], [92, 106], [119, 137]], sills: [22, 45, 70, 92], balconies: [25, 50, 74] },
  ];
  const southernBlocks = [
    { texture: 'south-blue', height: 111, depth: 145, setback: 91 },
    { texture: 'south-red', height: 122, depth: 134, setback: 89 },
    { texture: 'south-green', height: 104, depth: 140, setback: 94 },
  ];
  const balconyWindows = [
    { positions: [.19, .50, .81], sill: .52 },
    { positions: [.34, .58, .81], sill: .54 },
    { positions: [.44, .65, .85], sill: .51 },
  ];
  const floorHeight = 39;
  const strips = {};
  const horizonLayer = document.createElement('canvas').getContext('2d');
  horizonLayer.canvas.width = width;
  horizonLayer.canvas.height = horizon + 16;
  const clamp = (n, low, high) => Math.max(low, Math.min(n, high));
  const wrap = (number, period) => ((number % period) + period) % period;
  const bend = z => 28 * Math.sin(z / 118) + 35 * Math.sin(z / 251);
  const leftVerge = -470;
  const rightVerge = 530;

  function distantCabins(bankZ, near, far, visit) {
    const start = bankZ + 220;
    const spacing = 154;
    const first = Math.max(0, Math.floor((near - start) / spacing));
    for (let i = first; start + i * spacing < far; i++) {
      const z = start + i * spacing + (i % 3) * 11;
      if (z <= near || z >= far) continue;
      visit([541, 638, 569][i % 3], z, [44, 49, 39][i % 3], i % 2 === 1);
    }
  }

  function prepare() {
    for (const name of ['asphalt', 'snow', 'paving', 'water', 'south-road', 'south-cobbles', 'south-earth']) {
      const strip = document.createElement('canvas');
      const tile = images[name];
      strip.width = tile.width * 16;
      strip.height = tile.height;
      const ctx = strip.getContext('2d');
      for (let x = 0; x < strip.width; x += tile.width) ctx.drawImage(tile, x, 0);
      strips[name] = strip;
    }
  }

  function viewAt(distance, lane, eye = cameraHeight, lens = focal, woodland = null) {
    function centerAt(z) {
      if (!woodland || z < woodland.z) return bend(z);
      const fade = clamp((z - woodland.z) / Math.max(1, woodland.turnZ - woodland.z), 0, 1);
      const length = woodland.straightZ - woodland.turnZ;
      const progress = Math.max(0, (z - woodland.turnZ) / length);
      const onArc = Math.min(1, progress);
      const curve = .5 * onArc ** 2 + Math.max(0, progress - 1);
      const base = bend(z) * (1 - fade) + bend(woodland.turnZ) * fade - curve * length * 1.77;
      const secondLength = woodland.secondStraightZ - woodland.secondTurnZ;
      const second = Math.max(0, (z - woodland.secondTurnZ) / secondLength);
      return base - (.5 * Math.min(1, second) ** 2 + Math.max(0, second - 1)) * secondLength * 2.24;
    }
    const center = centerAt(distance) + lane;
    const heading = (centerAt(distance + 45) - centerAt(distance)) * .45;
    const intoForest = woodland ? clamp((distance - woodland.z) / 115, 0, 1) : 0;
    const tangent = (centerAt(distance + 16) - centerAt(distance)) / 16;
    const offsetAt = z => centerAt(z) - center -
      heading * Math.min((z - distance) / 45, 3.2) * (1 - intoForest) - tangent * (z - distance) * intoForest;
    const scaleAt = z => lens / (z - distance + nearPlane);
    const project = (x, y, z) => {
      const scale = scaleAt(z);
      return [width / 2 + (x + offsetAt(z)) * scale, horizon + (eye - y) * scale];
    };
    return { distance, eye, lens, offsetAt, scaleAt, project };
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

  function roadBarrier(ctx, view, gate, time) {
    const { z, hit, closure = 1 } = gate;
    const left = -101;
    const right = 87;
    const low = 24;
    const high = 29;
    const p = (x, y, depth = 0) => view.project(x, y, z + depth);
    function panel(color, x0, x1, bottom, top, depth = 0) {
      polygon(ctx, color, [p(x0, bottom, depth), p(x1, bottom, depth), p(x1, top, depth), p(x0, top, depth)]);
    }

    const reach = 14 + (right - left - 28) * .5 * closure;
    const sections = closure >= 1 ? [[left, right]] : [[left, left + reach], [right - reach, right]];
    for (const [from, to] of sections) {
      polygon(ctx, '#221f3e75', [p(from, 0, 3), p(to, 0, 3), p(to, 0, 13), p(from, 0, 13)]);
    }
    for (const x of [left + 3, right - 3]) {
      panel('#28243c', x - 5, x + 5, 0, 5, 2);
      panel('#645265', x - 3.3, x + 3.3, 0, 34, 1);
      panel('#a096a6', x - 3.3, x - 1.1, 0, 33, .8);
      panel('#1e1d32', x - 3.5, x + 3.5, 18, 30, .6);
      panel('#c58468', x - 2.4, x + 1.9, 21, 28, .4);
      panel('#dfd4e5', x - 4.1, x + 3.8, 33, 35, .3);
      if (gate.closure !== undefined) {
        const [px, py] = p(x, 35.8, -1.5);
        const size = Math.max(1.5, view.scaleAt(z) * 4);
        const open = closure <= .4;
        rectangle(ctx, open ? '#a06942' : '#9d4c50', px - size / 2 - 1, py - size / 2, size + 2, size + 1);
        rectangle(ctx, open ? '#ffcf80' : '#ff8876', px - size / 2, py - size / 2 - .5, size, size);
        const laneSide = Math.sign(x);
        const inset = x - laneSide * 17;
        polygon(ctx, open ? '#e6b8708c' : '#d27c648c', [
          p(inset - 3, .1, -6), p(inset + 3, .1, -6), p(inset + 5, .1, 13), p(inset - 5, .1, 13),
        ]);
      }
    }

    const sag = x => hit ? Math.max(0, 1 - Math.abs(x) / 95) * 4 : 0;
    for (const [from, to] of sections) {
      for (let x = from, index = 0; x < to; x += 13, index++) {
        const end = Math.min(x + 13, to);
        const stripe = index % 2 === 0;
        const base = sag(x);
        const tip = sag(end);
        polygon(ctx, stripe ? '#ba514b' : '#c9bcc7', [
          p(x, low - base, -2.2), p(end, low - tip, -2.2), p(end, high - tip, -2.2), p(x, high - base, -2.2),
        ]);
        polygon(ctx, stripe ? '#e29883' : '#f0dce1', [
          p(x, high - base, -2.2), p(end, high - tip, -2.2), p(end, high - tip, 2.2), p(x, high - base, 2.2),
        ]);
        polygon(ctx, stripe ? '#762e43' : '#8a788c', [
          p(x, low - base, -2.2), p(end, low - tip, -2.2), p(end, low - tip + 1.3, -2.2), p(x, low - base + 1.3, -2.2),
        ]);
      }
    }

    const red = Math.sin(time * 11) > -.14;
    for (const x of [-62, 0, 62]) {
      if (!sections.some(([from, to]) => x >= from && x <= to)) continue;
      const [px, py] = p(x, 26.7 - sag(x), -2.4);
      const size = Math.max(1, view.scaleAt(z) * 1.8);
      rectangle(ctx, red ? '#ffad91' : '#985868', px - size / 2, py - size / 2, size, size);
    }
  }

  function getawayBarrier(ctx, view, { z, age = -Infinity, lane, speed, metro }, queue) {
    const art = images['getaway-barrier'];
    const frameHeight = art.height / 2;
    if (z > view.distance + 2) queue(z, () => {
      const sections = age < 0 ? [[0, 144]] : [[0, 17], [127, 144]];
      for (const [from, to] of sections) {
        const [left, top] = view.project(from - 72, 39, z);
        const [right, bottom] = view.project(to - 72, -1, z);
        polygon(ctx, '#221f3e75', [
          view.project(from - 72, 0, z), view.project(to - 72, 0, z),
          view.project(to - 72, 0, z + 7), view.project(from - 72, 0, z + 7),
        ]);
        ctx.drawImage(art, from, 0, to - from, frameHeight,
          Math.round(left), Math.round(top), Math.round(right) - Math.round(left), Math.round(bottom) - Math.round(top));
      }
    });
    if (age < 0) return;

    const side = lane < 0 ? -1 : 1;
    const split = 30 * Math.abs(lane);
    const shards = images['getaway-barrier-shards'];
    const pieces = [
      { x: split - 16, wide: 30, side: -38, forward: .88 * speed + 255, air: .48, lift: 20, turn: -2.95, rest: -.26 },
      { x: (split + 54) / 2, wide: 54 - split, side: 52, forward: -.28 * speed, air: .38, lift: 15, turn: 3.2, rest: .13 },
      { x: split - 43, wide: 29, side: -92, forward: .64 * speed + 150, air: .36, lift: 12, turn: 4.2, rest: .28 },
      { x: split, wide: 12, side: 75, forward: .94 * speed + 365, air: .42, lift: 29, turn: 5.2, rest: -.40 },
      { x: split - 3, wide: 8, side: -106, forward: .59 * speed + 210, air: .28, lift: 23, turn: -4.4, rest: .41 },
      { x: split + 3, wide: 10, side: -49, forward: -.57 * speed, air: .30, lift: 26, turn: 4.6, rest: -.35 },
    ];
    for (const [i, piece] of pieces.entries()) {
      const fall = clamp(age / piece.air, 0, 1);
      const bounce = clamp((age - piece.air) / .16, 0, 1);
      // Stop each fragment in world space after it skips once on the road.
      const travel = piece.air * (1 - (1 - fall) ** 2 * .40 - (1 - fall) * .60) + .075 * bounce;
      const depth = z + piece.forward * travel;
      if (depth < view.distance - 17 || depth > view.distance + 700) continue;
      const x = side * (piece.x + piece.side * travel);
      const floor = metro ? window.Level4GetawayFinale.metroFloor(depth, metro) : 0;
      const y = floor + 2.8 + 20 * (1 - fall) + 4 * piece.lift * fall * (1 - fall) + 11 * bounce * (1 - bounce);
      const scale = view.scaleAt(depth);
      const [px, py] = view.project(x, y, depth);
      const [shadowX, shadowY] = view.project(x, floor, depth);
      const spin = piece.turn * Math.sin(Math.PI * fall) + piece.rest * fall;
      const frame = i < 3 ? i : 3;
      const wide = Math.max(2, Math.round(piece.wide * scale * (1 - .25 * Math.abs(Math.sin(spin * .82)))));
      const tall = Math.max(2, Math.round((i < 3 ? 9 : 5) * scale));
      queue(Math.max(view.distance + .1, depth), () => {
        rectangle(ctx, '#211e35ac', shadowX - wide * .39, shadowY - 1, wide * .78, Math.max(1, scale * 1.6));
        ctx.save();
        ctx.translate(Math.round(px), Math.round(py));
        ctx.rotate(side * spin);
        ctx.scale(i === 1 ? side : -side, 1);
        ctx.drawImage(shards, frame * 48, 0, 48, 14, -Math.round(wide / 2), -Math.round(tall / 2), wide, tall);
        ctx.restore();
      });
    }

    for (let i = 0; i < 12 && age < .17; i++) {
      const depth = z + ((i % 5) * 112 - .17 * speed) * age;
      if (depth < view.distance - 17) continue;
      const x = lane * 30 + ((i % 7) - 3) * age * 57;
      const y = 22 + (29 + (i % 4) * 37) * age - 490 * age ** 2;
      const [px, py] = view.project(x, y, depth);
      const scale = view.scaleAt(depth);
      const trail = Math.max(1, Math.round((i % 3 + 1) * scale));
      queue(Math.max(view.distance + .1, depth - .05), () => {
        ctx.save();
        ctx.globalAlpha = 1 - age / .17;
        rectangle(ctx, '#ee9b51', px - trail, py, trail + 1, Math.max(1, scale));
        rectangle(ctx, '#fff0bd', px, py - 1, Math.max(1, scale), Math.max(1, scale));
        ctx.restore();
      });
    }
  }

  function sky(ctx, distance, southern) {
    const offset = Math.round(bend(distance) * (southern ? .72 : .44));
    const x = -64 - offset;
    ctx.drawImage(images[southern ? 'south-sky' : 'skyline'], x, 0, 512, horizon + 16);
  }

  function districtHorizon(ctx, view, boundary, southern) {
    const depth = boundary - view.distance;
    const openness = clamp(1 - depth / 520, 0, 1);
    const [center] = view.project(0, 0, boundary);
    const half = 66 + openness ** 3 * 330;
    const top = 71 - openness ** 2 * 120;
    const feather = (1 - openness) * 29 + 4;
    const layer = horizonLayer;
    const h = layer.canvas.height;
    layer.clearRect(0, 0, width, h);
    sky(layer, view.distance, southern);
    layer.save();
    layer.globalCompositeOperation = 'destination-in';
    const horizontal = layer.createLinearGradient(center - half, 0, center + half, 0);
    horizontal.addColorStop(0, 'transparent');
    horizontal.addColorStop(.24, '#fff');
    horizontal.addColorStop(.76, '#fff');
    horizontal.addColorStop(1, 'transparent');
    layer.fillStyle = horizontal;
    layer.fillRect(0, 0, width, h);
    const vertical = layer.createLinearGradient(0, top, 0, top + feather);
    vertical.addColorStop(0, 'transparent');
    vertical.addColorStop(1, '#fff');
    layer.fillStyle = vertical;
    layer.fillRect(0, 0, width, h);
    layer.restore();
    ctx.save();
    ctx.globalAlpha = clamp(openness * 4.4, 0, 1);
    ctx.drawImage(layer.canvas, 0, 0);
    ctx.restore();
  }

  function ground(ctx, view, time, southZ, winterZ, forestZ, downtown, dawnSite) {
    const roadEdge = dawnSite?.curb ?? roadHalf;
    for (let y = horizon + 5; y < height; y++) {
      const scale = (y + .5 - horizon) / view.eye;
      const z = view.distance + view.lens / scale - nearPlane;
      const southern = z >= southZ && z < winterZ;
      const verge = southern ? 'south-earth' : 'snow';
      const pavement = southern ? 'south-cobbles' : 'paving';
      const asphalt = southern ? 'south-road' : 'asphalt';
      const center = width / 2 + view.offsetAt(z) * scale;
      const exit = downtown.exit;
      const metro = dawnSite || (z >= downtown.bankZ && z < exit.rampZ);
      const rural = z >= forestZ;
      const waterside = byRiver(z) && !rural;
      const distantVerge = z >= exit.bankZ;
      const bankEdge = z >= winterZ ? 136 : 96;
      const opacity = clamp((y - horizon + 8) / 38, .32, 1);
      rectangle(ctx, southern ? '#87735f' : waterside ? '#35304d' : '#514e67', 0, y, width, 1);
      if (waterside) {
        const bank = Math.round(center + bankEdge * scale);
        rectangle(ctx, '#35304d', bank, y, width - bank, 1);
      }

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

      if ((z >= downtown.edgeZ && z < downtown.bankZ) || (z >= exit.rampZ && z < exit.bankZ)) {
        rectangle(ctx, '#202941', 0, y, width, 1);
        ctx.globalAlpha = .46;
        band('water', -3000, 3000, 166, time * 3, time * .04);
        ctx.globalAlpha = 1;
        continue;
      }

      ctx.globalAlpha = opacity;
      if (metro) {
        rectangle(ctx, '#30354e', 0, y, width, 1);
        band('paving', -340, -roadEdge, 76);
        band('paving', roadEdge, 390, 76, 22);
      } else {
        band(verge, leftVerge, waterside ? bankEdge : rightVerge, 104);
        if (distantVerge) {
          const shore = leftVerge + 36 * clamp((z - view.distance - 210) / 210, 0, 1)
            + 13 * Math.sin(z / 109);
          const bank = Math.round(center + shore * scale);
          const edge = Math.round(center + rightVerge * scale);
          if (bank > 0) {
            ctx.globalAlpha = 1;
            rectangle(ctx, '#364969', 0, y, bank, 1);
            ctx.globalAlpha = opacity * .92;
            band('water', Math.min(shore, -center / scale), shore, 136, time * 1.8, time * .021);
            rectangle(ctx, '#94a9c5', bank - 1, y, 1, 1);
          }
          if (edge < width) {
            ctx.globalAlpha = 1;
            rectangle(ctx, '#393a56', Math.max(0, edge), y, width - Math.max(0, edge), 1);
            ctx.globalAlpha = opacity * .73;
            band(verge, rightVerge, (width - center) / scale, 104);
          }
          ctx.globalAlpha = opacity;
        }
        if (waterside) band('water', bankEdge, (width - center) / scale, 125, time * 2.1, time * .032);
      }
      if (metro) {
        band('paving', -roadEdge - 5, -roadEdge, 50);
        band('paving', roadEdge, roadEdge + 5, 50, 19);
      } else if (rural) {
        band('paving', -70, -63, 63);
        band('paving', 63, 70, 63, 13);
      } else {
        band(pavement, -93, -64, 59);
        band(pavement, 64, waterside ? 87 : 93, 59, 31);
      }
      if (!metro) {
        band(verge, -65, -roadHalf, 61);
        band(verge, roadHalf, 65, 61);
      }
      band(asphalt, -roadEdge, roadEdge, 75);
      const asphaltLeft = Math.round(center - roadEdge * scale);
      const asphaltWidth = Math.round(roadEdge * scale * 2);
      rectangle(ctx, metro ? '#20314e65' : southern ? '#66493231' : '#3933454d', asphaltLeft, y, asphaltWidth, 1);
      ctx.globalAlpha = 1;
      if (metro) {
        const curb = wrap(z, 44) < 11 ? '#747f99' : '#46506b';
        rectangle(ctx, curb, center - (roadEdge + 3) * scale, y, 3 * scale, 1);
        rectangle(ctx, curb, center + roadEdge * scale, y, 3 * scale, 1);
      }
      if (dawnSite) {
        const stripe = (x, wide, color) => rectangle(ctx, color, center + x * scale, y, wide * scale, 1);
        if (dawnSite.airfield && z >= dawnSite.airfield.edge) {
          stripe(-100, 1.6, '#c3b0a9');
          stripe(100, 1.6, '#c3b0a9');
          if (wrap(z - dawnSite.airfield.edge, 140) < 16) {
            stripe(-10, 4, '#a198a5');
            stripe(6, 4, '#a198a5');
          }
        } else if (wrap(z - dawnSite.bankZ - 77, 213) < 10) {
          for (let x = -103; x <= 105; x += 16) stripe(x, 8, '#bca3a2');
        } else {
          stripe(-65, 1.2, '#c6a47d');
          stripe(-61, 1.2, '#c6a47d');
          if (wrap(z, 41) < 17) stripe(61, 1.25, '#a299ac');
        }
      }

      if (wrap(z, 35) < 14) {
        const markWidth = Math.max(1, Math.round(scale * 1.55));
        const tone = southern ? '#c1ab89' : wrap(z, 9) < 1.5 ? '#81758e' : '#a9a0b0';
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
      const span = Math.max(4, Math.round(54 * view.scaleAt(hole.z)));
      rectangle(ctx, '#211d31', center - span * .37, y, span * .74, 2);
      ctx.drawImage(texture, Math.round(center - span / 2), Math.round(y - 1), span, 2);
      rectangle(ctx, '#b5abc5', center - span * .34, y - 1, Math.max(1, span * .29), 1);
      rectangle(ctx, '#807994', center + span * .15, y - 1, Math.max(1, span * .23), 1);
      return;
    }
    const from = Math.max(horizon + 4, Math.floor(farY));
    const to = Math.min(height - 1, Math.ceil(nearY));
    for (let y = from; y <= to; y++) {
      const scale = (y + .5 - horizon) / view.eye;
      const z = view.distance + view.lens / scale - nearPlane;
      if (z < near || z > far) continue;
      const center = view.project(x, 0, z)[0];
      const row = Math.min(texture.height - 1, Math.floor((far - z) / (far - near) * texture.height));
      const span = Math.max(1, Math.round(54 * scale));
      ctx.drawImage(texture, 0, row, texture.width, 1, Math.round(center - span / 2), y, span, 1);
    }
  }

  function boostPanels(ctx, view, boost, time) {
    if (!boost || boost.z + boost.length <= view.distance + 1) return;
    const near = boost.z;
    const far = near + boost.length;
    const panelZ = Math.max(near - 2, view.distance + 1);
    for (const lane of boost.lanes) {
      const center = lane * roadHalf / 2;
      const p = (x, z) => view.project(center + x, .23, Math.max(z, panelZ));
      polygon(ctx, '#182135b8', [p(-25, near - 2), p(25, near - 2), p(25, far + 2), p(-25, far + 2)]);
      polygon(ctx, '#3c5960', [p(-23, near), p(23, near), p(23, far), p(-23, far)]);
      polygon(ctx, '#253b47', [p(-20, near + 2), p(20, near + 2), p(20, far - 1), p(-20, far - 1)]);
      for (const x of [-21, 21]) {
        polygon(ctx, '#73908a', [p(x - 1, near + 3), p(x + 1, near + 3), p(x + 1, far - 3), p(x - 1, far - 3)]);
        for (const z of [near + 2.4, far - 2.4]) {
          if (z < panelZ) continue;
          const [sx, sy] = p(x, z);
          rectangle(ctx, '#c6bda8', sx - 1, sy - 1, 2, 2);
        }
      }
      const lit = Math.floor(time * 10) % 3;
      for (let i = 0; i < 3; i++) {
        const z = near + 3 + i * 8.5;
        if (z + 11 < panelZ) continue;
        polygon(ctx, '#123148', [p(-17, z), p(0, z + 6), p(17, z), p(17, z + 4), p(0, z + 11), p(-17, z + 4)]);
        const highlight = i === lit ? '#befff0' : '#59c1be';
        polygon(ctx, highlight, [p(-15, z + 2), p(0, z + 7), p(15, z + 2), p(15, z + 4), p(0, z + 10), p(-15, z + 4)]);
        if (i === lit) polygon(ctx, '#7ce9d679',
          [p(-19, z), p(0, z + 5), p(19, z), p(19, z + 6), p(0, z + 13), p(-19, z + 6)]);
      }
    }
  }

  function boostWake(ctx, view, boost, motion) {
    if (!boost?.active || boost.age >= .73 || motion.crash) return;
    const x = motion.lane * roadHalf / 2;
    const vanish = 1 - boost.age / .73;
    const [px, py] = view.project(x, .12, view.distance + playerDepth);
    ctx.save();
    ctx.globalAlpha = vanish;
    for (let i = 0; i < 12; i++) {
      const lean = i % 2 ? 1 : -1;
      const dx = (5 + i * 3.7) * lean;
      const y = py + 4 + (i * 13 + boost.age * 85) % 23;
      const length = (6 + i * 11 % 19) * (1 + boost.age);
      polygon(ctx, i % 3 ? '#4ac6ca' : '#adfff0', [[px + dx, y], [px + dx + 2 * lean, y + 1],
        [px + dx + length * lean, y + length * .53]]);
    }
    ctx.restore();
  }

  function speedStreaks(ctx, view, motion) {
    const charge = motion.boost?.charge ?? 0;
    if (charge <= .02 || motion.defeat) return;
    const surge = Math.exp(-motion.boost.age * 1.65);
    const strength = charge * (.27 + surge * .35) * (1 - Math.abs(motion.woodland.lean) * .81);
    const [center] = view.project(0, view.eye, view.distance + 420);
    ctx.save();
    for (let i = 0; i < 23; i++) {
      const side = i % 2 ? 1 : -1;
      const travel = wrap(view.distance / (140 + i * 19 % 62) + i * .38197, 1);
      const distanceFromCenter = 99 + travel ** 1.7 * 109;
      const dx = side * distanceFromCenter;
      const dy = (-86 + i * 31 % 205) * (.66 + travel * .59);
      const stretch = .031 + travel * (.055 + surge * .062);
      const px = center + dx;
      const py = horizon + dy;
      ctx.globalAlpha = strength * (.39 + travel * .61);
      polygon(ctx, i % 3 ? '#a4c4e3' : '#dbebf4', [
        [px, py], [px - dx * stretch, py - dy * stretch], [px + side * (i % 5 === 0 ? 2 : 1), py + 1],
      ]);
    }
    ctx.restore();
  }

  function rivalBike(ctx, view, rival, z) {
    const x = rival.lane * roadHalf / 2;
    const [px, py] = view.project(x, 0, z);
    const size = Math.round(view.scaleAt(z) * riderHeight);
    const side = rival.targetLane;
    window.Level4Rider.draw(ctx, px, py, size, {
      rival: true, pose: rival.pose, flip: rival.pose !== 'ride' && side > 0, livery: rival.variant,
    });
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

  function facade(ctx, view, side, near, far, blockIndex, southern = false) {
    const clip = Math.max(near, view.distance + 1);
    const block = (southern ? southernBlocks : apartmentBlocks)[blockIndex];
    const x = side * (block.setback ?? (95 + blockIndex * 5));
    const top = block.height ?? block.floors * floorHeight;
    const face = images[block.texture];
    if (clip === near) {
      const [frontX, frontBase] = view.project(x, 0, clip);
      const outerX = view.project(x + side * 33, 0, near)[0];
      const faceTop = view.project(x, top, near)[1];
      ctx.drawImage(images[southern ? 'south-gable' : 'gable'], Math.round(Math.min(frontX, outerX)), Math.round(faceTop),
        Math.round(Math.abs(outerX - frontX)), Math.ceil(frontBase - faceTop));
    }
    if (!wallTexture(ctx, view, side, near, far, x, top, face)) return;
    if (!southern) facadeFeatures(ctx, view, block, side, x, near, far, top, clip);
  }

  function wallTexture(ctx, view, side, near, far, x, top, face) {
    const clip = Math.max(near, view.distance + 1);
    const [frontX, frontBase] = view.project(x, 0, clip);
    const [backX, backBase] = view.project(x, 0, far);
    const first = Math.max(0, Math.floor(Math.min(frontX, backX)));
    const last = Math.min(width, Math.ceil(Math.max(frontX, backX)));
    if (first >= last || Math.abs(frontX - backX) < .5) return false;
    const frontDenominator = clip - view.distance + nearPlane;
    const backDenominator = far - view.distance + nearPlane;
    for (let column = first; column < last; column++) {
      const blend = clamp((column + .5 - frontX) / (backX - frontX), 0, 1);
      const depth = 1 / ((1 - blend) / frontDenominator + blend / backDenominator);
      const worldZ = depth + view.distance - nearPlane;
      const fraction = clamp((worldZ - near) / (far - near), 0, 1);
      const u = side < 0 ? fraction : 1 - fraction;
      const texel = Math.round(u * (face.width - 1));
      const scale = view.lens / depth;
      const topY = Math.round(horizon + (view.eye - top) * scale);
      const base = Math.round(frontBase + (backBase - frontBase) * blend);
      ctx.drawImage(face, texel, 0, 1, face.height, column, topY, 1, Math.max(1, base - topY));
    }
    return true;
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

  const lampFrames = [];

  function lampFrame(power) {
    const level = Math.round(power * 6);
    const source = images.lamp;
    if (level === 6) return source;
    if (lampFrames[level]) return lampFrames[level];
    const sprite = document.createElement('canvas');
    sprite.width = source.width;
    sprite.height = source.height;
    const paint = sprite.getContext('2d', { willReadFrequently: true });
    paint.drawImage(source, 0, 0);
    // The lower pane of the lamp head carries both the amber glow and the pale bulb.
    const bulb = paint.getImageData(24, 4, 12, 5);
    const darkness = 1 - level / 6;
    for (let i = 0; i < bulb.data.length; i += 4) {
      if (!bulb.data[i + 3]) continue;
      const shade = Math.min(72, Math.round((bulb.data[i] + bulb.data[i + 1]) * .20));
      bulb.data[i] += (shade - bulb.data[i]) * darkness;
      bulb.data[i + 1] += (shade - bulb.data[i + 1]) * darkness;
      bulb.data[i + 2] += (shade + 13 - bulb.data[i + 2]) * darkness;
    }
    paint.putImageData(bulb, 24, 4);
    lampFrames[level] = sprite;
    return sprite;
  }

  function prop(ctx, view, name, x, z, worldHeight, flip = false, power = 1) {
    const image = name === 'lamp' ? lampFrame(power) : images[name];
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

  function lampPool(ctx, view, x, z, power = 1) {
    const [cx, cy] = view.project(x, 0, z);
    const scale = view.scaleAt(z);
    if (cy < horizon + 5 || cy > height + 12 || cx < -25 || cx > width + 25) return;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, .32);
    ctx.globalAlpha = power;
    const radius = scale * 23;
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
    glow.addColorStop(0, 'rgba(238, 166, 97, .44)');
    glow.addColorStop(.52, 'rgba(215, 132, 79, .23)');
    glow.addColorStop(1, 'rgba(206, 132, 79, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
    ctx.restore();
  }

  function headlights(ctx, view, x, z, glare, strength = 1) {
    const { project } = view;
    const depth = z - view.distance;
    const brightness = clamp(1 - depth / 260, .14, 1);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = strength;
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

  function drawRearHeadlights(ctx, view, lights) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (const { lane, power, distance } of lights) {
      const center = roadHalf * .5 * lane;
      const source = view.distance + playerDepth + 4 - distance;
      const near = Math.max(source, view.distance - 23);
      const far = source + 169 + 65 * power;
      if (far <= near) continue;

      const heightAt = z => 12 * (1 - clamp((z - source) / 32, 0, 1));
      const [nx, ny] = view.project(center, heightAt(near), near);
      const [fx, fy] = view.project(center, 0, far);
      const beam = ctx.createLinearGradient(nx, ny, fx, fy);
      beam.addColorStop(0, `rgba(255,239,204,${power * .63})`);
      beam.addColorStop(.24, `rgba(255,233,193,${power * .54})`);
      beam.addColorStop(.63, `rgba(230,220,203,${power * .26})`);
      beam.addColorStop(1, '#e1dccf00');
      const landing = clamp(source + 32, near, far);
      const slices = [near, landing, (landing + far) * .5, far];
      const reverse = [far, slices[2], landing, near];
      for (const [spread, opacity] of [[.33, .10], [.28, .18], [.23, .27], [.17, .45]]) {
        const edge = (z, side) => view.project(center + side * (1.7 + spread * (z - source)), heightAt(z), z);
        ctx.globalAlpha = opacity;
        polygon(ctx, beam, [...slices.map(z => edge(z, -1)), ...reverse.map(z => edge(z, 1))]);
      }
    }
    ctx.restore();
  }

  function mirror(ctx, time, motion, side) {
    const w = ctx.canvas.width;
    const h = ctx.canvas.height;
    const distance = motion.distance;
    const southern = distance - 90 >= motion.southZ && distance - 90 < motion.winterZ;
    const horizonY = 7;
    const chasing = Boolean(motion.departure.tail?.visible);
    const focalDepth = chasing ? 850 : 170;
    const nearDepth = chasing ? 48 : 0;
    const groundYAt = depth => horizonY - Number(chasing) + focalDepth / (depth + nearDepth);
    const depthAtY = y => focalDepth / (y - horizonY + 1) - nearDepth;
    const halfWidthAtY = y => 4 + (y - horizonY) * 2.45;
    const laneInMirror = chasing ? motion.cameraLane : motion.lane;
    const centerAt = z => w / 2 + (bend(z) - bend(distance)) * .16 - side * 10 - laneInMirror * 3;
    const laneXAtY = (lane, y) => centerAt(distance - depthAtY(y)) + lane * halfWidthAtY(y) * .49;
    ctx.imageSmoothingEnabled = false;
    const station = motion.getaway?.finale?.metro;
    const stairsAge = station?.stairsAge ?? -1;
    if (stairsAge > .40) {
      ctx.fillStyle = '#29253a';
      ctx.fillRect(0, 0, w, h);
      const center = w / 2 - side * 6;
      polygon(ctx, '#514a62', [[0, 0], [center - 7, 7], [center - 7, 10], [0, h]]);
      polygon(ctx, '#514a62', [[w, 0], [center + 7, 7], [center + 7, 10], [w, h]]);
      const onPlatform = (station.platform?.age ?? -1) > .40;
      for (let y = 10; y < h; y++) {
        const half = 7 + (y - 10) * 2.8;
        const edge = Math.floor(y + stairsAge * 15) % 3 === 0;
        rectangle(ctx, edge ? onPlatform ? '#6a6275' : '#73697e' : '#413b55', center - half, y, half * 2, 1);
        if (onPlatform) for (const sign of [-1, 1]) {
          rectangle(ctx, '#ae956e', center + sign * half * .72, y, 1, 1);
          rectangle(ctx, '#292b3c', center + sign * half * .88, y, 2, 1);
          if (edge) rectangle(ctx, '#747985', center + sign * half * 1.04, y, 1, 1);
        }
      }
      rectangle(ctx, stairsAge < 1.8 ? '#8c8baa' : '#1a192a', center - 5, 6, 10, 4);
      return;
    }
    ctx.drawImage(images[southern ? 'south-sky' : 'skyline'], 0, 0, w, horizonY + 1);
    for (let y = horizonY; y < h; y++) {
      const depth = depthAtY(y);
      const z = distance - depth;
      const center = centerAt(z);
      const half = halfWidthAtY(y);
      const row = Math.floor(wrap(z, 96));
      const southern = z >= motion.southZ && z < motion.winterZ;
      const metro = z >= motion.city.bankZ && z < motion.city.exit.rampZ;
      if ((!metro && z >= motion.city.edgeZ && z < motion.city.bankZ) ||
          (z >= motion.city.exit.rampZ && z < motion.city.exit.bankZ)) {
        ctx.drawImage(strips.water, 0, row, 160, 1, 0, y, w, 1);
        continue;
      }
      ctx.drawImage(strips[metro ? 'paving' : southern ? 'south-earth' : 'snow'], 0, row, 96 * 3, 1, 0, y, w, 1);
      if (byRiver(z) && z < motion.woodland.z) {
        ctx.drawImage(strips.water, 0, row, 160, 1, center + half, y, w - center, 1);
      }
      ctx.drawImage(images[southern ? 'south-road' : 'asphalt'], 0, row, 96, 1,
        center - half, y, half * 2, 1);
      if (wrap(z, 35) < 14) rectangle(ctx, southern ? '#c1ab89' : '#9b91a6', center, y, 1, 1);
    }
    for (const [offset, index] of [[152, 1], [91, 0], [52, 1]]) {
      const z = distance - offset;
      const base = groundYAt(offset);
      const rise = 310 / offset;
      const center = centerAt(z);
      const separation = 570 / offset;
      const southern = z >= motion.southZ && z < motion.winterZ;
      if (z >= motion.city.bankZ && z < motion.city.exit.rampZ) {
        const face = images[index ? 'metro-concrete' : 'metro-glass'];
        ctx.drawImage(face, center - separation - rise * 2, base - rise * 4, rise * 2, rise * 4);
        ctx.drawImage(face, center + separation, base - rise * 4, rise * 2, rise * 4);
      }
      if (z >= motion.woodland.z) continue;
      const image = images[(southern ? southernBlocks : apartmentBlocks)[index].texture];
      ctx.drawImage(image, center - separation - rise * 2, base - rise, rise * 2, rise);
      if (southern || !byRiver(z) || z >= motion.winterZ) ctx.drawImage(image, center + separation, base - rise, rise * 2, rise);
    }
    const behind = -motion.carAhead - playerDepth;
    if (behind > 15 && behind < 200 && !motion.carCrashed) {
      const z = distance - behind;
      const y = groundYAt(behind);
      const x = centerAt(z) + 108 / behind * motion.carLane;
      const size = clamp(73 / behind, 2, 8);
      rectangle(ctx, '#242236', x - size, y - size, size * 2, size);
      rectangle(ctx, '#ed685e', x - size, y - 2, 1, 1);
      rectangle(ctx, '#ed685e', x + size - 1, y - 2, 1, 1);
    }
    const patrol = motion.city.ram;
    if (patrol?.ahead < 0 && patrol.ahead > (patrol.parked ? -315 : -130)) {
      const depth = Math.max(12, -patrol.ahead);
      const base = Math.min(h, groundYAt(depth));
      const center = centerAt(distance - depth) + 145 / depth * patrol.lane;
      const wide = Math.round(clamp(260 / depth, 4, 17));
      const tall = Math.round(wide * 80 / 96);
      const frame = Math.floor((time + patrol.phase) * 6.5) % 2;
      ctx.drawImage(images['patrol-car-front'], frame * 96, 0, 96, 80,
        Math.round(center - wide / 2), Math.round(base - tall), wide, tall);
    }
    for (const light of window.Level4GetawayFinale.pursuitHeadlights(motion)) {
      const visibility = clamp(.58 + light.lane * side * .64, 0, 1);
      if (!visibility) continue;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const start = Math.round(clamp(groundYAt(Math.max(0, light.distance)) - 2, horizonY + 1, h - 5));
      for (let y = start; y < h; y++) {
        const half = halfWidthAtY(y);
        const x = laneXAtY(light.lane, y);
        const progress = (y - start + 1) / (h - start);
        const width = 1 + half * .40 * progress;
        const strength = visibility * light.power * (1 - .5 * progress);
        rectangle(ctx, `rgba(232,222,194,${strength * .36})`, x - width, y, width * 2, 1);
        rectangle(ctx, `rgba(248,242,214,${strength * .27})`, x - width * .54, y, width * 1.08, 1);
      }
      ctx.restore();
    }
    window.Level4Departure.mirror(ctx, time, motion, side, centerAt, groundYAt, laneXAtY);
    rectangle(ctx, '#8a77932c', 0, 0, w, 1);
  }

  function nearbyStreetBlast(motion) {
    const charge = motion.getaway?.finale?.streetCharges?.find(item => item.blastAge >= 0 && item.blastAge < .27);
    if (!charge) return null;
    const distance = Math.abs(charge.z - motion.distance - playerDepth);
    return { age: charge.blastAge, strength: clamp(1 - distance / 185, 0, 1) };
  }

  function cameraView(steer, motion) {
    const foot = motion.departure.foot;
    const footProgress = foot?.phase === 'flight' ? clamp(foot.age / .91, 0, 1) : Number(Boolean(foot));
    const flightPan = (foot?.side ?? 0) * 70 * footProgress * (1 - (motion.getaway?.merge ?? 0));
    const cityRider = motion.city.rider;
    const spikesFocus = cityRider?.emphasis ? clamp((cityRider.age + .20) / .20, 0, 1) *
      (1 - clamp(cityRider.hitAge / .22, 0, 1)) : 0;
    const standardPan = motion.cameraLane * 14 + (motion.crash ? 0 : steer * 4) + flightPan;
    const drift = Math.abs(motion.woodland.lean);
    const charge = (motion.boost?.charge ?? 0) * (1 - drift * .52);
    const surge = charge * Math.exp(-(motion.boost?.age ?? 0) * 2.8);
    const station = motion.getaway?.finale?.metro;
    const stairEnd = station?.platform?.z;
    const exit = station?.exit;
    const surfaceZ = motion.distance + playerDepth * .35;
    const stationFloor = stairEnd === undefined ? 0 : window.Level4GetawayFinale.stairFloor(stairEnd, station.z);
    const descent = stairEnd === undefined ? 0 : stationFloor * clamp((surfaceZ - station.z) / (stairEnd - station.z), 0, 1);
    const ascent = exit ? -stationFloor * clamp((surfaceZ - exit.stairsZ) / (exit.topZ - exit.stairsZ), 0, 1) : 0;
    const eye = cameraHeight - 3.5 * charge - 4.5 * surge + (motion.city.stunt?.lift ?? 0) * .22
      - 6.5 * footProgress + 3.5 * spikesFocus + descent + ascent;
    const lens = focal * (1 - .075 * charge - .095 * surge);
    if (motion.defeat) {
      const { drop, cameraZ, cameraLane, getaway } = motion.defeat;
      if (getaway) {
        const gateCrash = motion.getaway?.finale?.gate?.crash;
        const jolt = gateCrash ? (1 - clamp(gateCrash.age / .22, 0, 1)) ** 2 : 0;
        const shakeX = gateCrash ? Math.sin(gateCrash.age * 55 + .9) * 6 * jolt : 0;
        const shakeY = gateCrash ? Math.cos(gateCrash.age * 38) * 4 * jolt : 0;
        return viewAt(cameraZ, standardPan + (cameraLane * 30 - standardPan) * drop + shakeX,
          eye - 10 * drop + shakeY, lens * (1 + .26 * drop), motion.woodland);
      }
      return viewAt(cameraZ, standardPan + (cameraLane * roadHalf / 2 - standardPan) * drop,
        eye + (11 - eye) * drop, lens + (focal - lens) * drop, motion.woodland);
    }
    const hit = motion.kick;
    const age = hit?.id === window.Level4Ride.south.kick.id ? hit.age : 0;
    const glance = clamp((age - .08) / .32, 0, 1) * clamp((1.63 - age) / .58, 0, 1);
    const blast = window.Level4Patrol.blastAt(motion);
    const slam = motion.getaway?.finale?.blast;
    const slamShake = slam ? (1 - clamp(slam.age / 1.18, 0, 1)) ** 1.45 : 0;
    const busted = motion.busted;
    const rupture = nearbyStreetBlast(motion);
    const streetShake = rupture ? rupture.strength * (1 - rupture.age / .27) ** 2 : 0;
    const shakeX = (blast ? 19 * Math.sin(blast.age * 34) * blast.shake : 0)
      + (slamShake ? 30 * Math.sin(slam.age * 31) * slamShake : 0)
      + (streetShake ? 5 * Math.sin(rupture.age * 42) * streetShake : 0);
    const shakeY = (blast ? 8 * Math.cos(blast.age * 30) * blast.shake : 0)
      + (slamShake ? 12 * Math.cos(slam.age * 27) * slamShake : 0)
      + (streetShake ? 3.2 * Math.cos(rupture.age * 39) * streetShake : 0);
    const retreat = busted ? clamp((busted.age - .15) / 1.12, 0, 1) : 0;
    const pull = retreat * retreat * (3 - 2 * retreat);
    const makarevich = motion.getaway?.finale?.makarevich;
    const focus = makarevich?.focus ?? 0;
    const surgeLens = (makarevich?.surge ?? 0) * (1 - focus);
    const gate = motion.getaway?.finale?.gate;
    const gateLift = gate?.air ?? 0;
    const landingShot = clamp((gate?.endingAge ?? 0) / .70, 0, 1);
    const pan = standardPan * (1 - .38 * landingShot) + (hit?.side ?? 0) * 14 * glance - drift * 5 + shakeX;
    const rideEye = eye + shakeY + 4 * pull + (motion.getaway?.finale?.air ?? 0) * .17 + gateLift * .51 + 16 * landingShot;
    const shotLens = lens * (1 - .10 * pull + 1.24 * focus - .11 * surgeLens - .13 * landingShot - .11 * clamp(gateLift / 90, 0, 1));
    const distance = motion.distance - 15 * pull;
    if (!focus) return viewAt(distance, pan, rideEye, shotLens, motion.woodland);

    const rivalZ = motion.distance + playerDepth + makarevich.ahead;
    const closeDistance = distance + Math.max(0, rivalZ - distance - 36) * focus;
    const closeEye = rideEye + (28 - rideEye) * focus;
    const view = viewAt(closeDistance, pan, closeEye, shotLens, motion.woodland);
    const framing = (makarevich.lane * 30 + view.offsetAt(rivalZ) - 13 / view.scaleAt(rivalZ)) * focus;
    return viewAt(closeDistance, pan + framing, closeEye, shotLens, motion.woodland);
  }

  function winterScenery(ctx, view, objects, queue, boundary) {
    const camera = view.distance;
    const { project } = view;
    const queueWinter = (z, render) => {
      if (z < boundary) queue(z, render);
    };
    for (let i = 0; i < 30; i++) {
      const left = -19 + i * 184;
      const blockIndex = i % apartmentBlocks.length;
      const leftFar = Math.min(left + apartmentBlocks[blockIndex].frontage, boundary);
      if (leftFar > Math.max(left, camera + 1) && left < camera + 650) {
        objects.push([Math.max(left, camera) + 9, () => facade(ctx, view, -1, left, leftFar, blockIndex)]);
      }
      const right = 38 + i * 152;
      const rightFar = Math.min(right + 128, riverStart - 12, boundary);
      if (rightFar > camera + 1 && rightFar > right + 60 && right < camera + 650) {
        objects.push([Math.max(right, camera) + 9, () => facade(ctx, view, 1, right, rightFar, 1 - i % 2)]);
      }
      const post = 57 + i * 77;
      if (post > camera && post < boundary) lampPool(ctx, view, -77, post);
      queueWinter(post, () => prop(ctx, view, 'lamp', -85, post, 81));
      const rightPost = post + 15;
      if (rightPost < riverStart) {
        if (rightPost > camera && rightPost < boundary) lampPool(ctx, view, 76, rightPost);
        queueWinter(rightPost, () => prop(ctx, view, 'lamp', 84, rightPost, 81, true));
      }
      const trunk = 22 + i * 92;
      queueWinter(trunk, () => prop(ctx, view, 'tree', -91, trunk, 78));
      if (trunk + 11 < riverStart) queueWinter(trunk + 11, () => prop(ctx, view, 'tree', 92, trunk + 11, 70, true));
      const bench = 39 + i * 97;
      queueWinter(bench, () => prop(ctx, view, 'bench', -79, bench, 9));
      const utility = 87 + i * 144;
      queueWinter(utility, () => prop(ctx, view, 'utility', -86, utility, 15));
    }
    const firstPost = riverStart + Math.max(0, Math.floor((camera + 1 - riverStart) / 13)) * 13;
    for (let z = firstPost; z < Math.min(camera + 500, boundary); z += 13) {
      const near = Math.max(z, camera + 1);
      const far = Math.min(z + 13, boundary);
      if (far > near) objects.push([z, () => rail(ctx, project, near, far)]);
    }
  }

  function southBlock(boundary, side, i) {
    const index = (i + (side < 0 ? 0 : 1)) % southernBlocks.length;
    const block = southernBlocks[index];
    const near = boundary + i * 172 + (side > 0 && i > 0 ? 21 : 0);
    return { index, near, far: near + block.depth, setback: block.setback };
  }

  function spillWindow(boundary, winterZ, side, target) {
    const i = Math.max(0, Math.floor((target - boundary) / 172));
    let closest;
    for (let index = Math.max(0, i - 1); index <= i + 1; index++) {
      const block = southBlock(boundary, side, index);
      const windows = balconyWindows[block.index];
      for (const u of windows.positions) {
        const z = block.near + (block.far - block.near) * (side < 0 ? u : 1 - u);
        if (z >= winterZ - 12) continue;
        if (!closest || Math.abs(target - z) < Math.abs(target - closest.z)) {
          closest = { z, x: side * block.setback, y: southernBlocks[block.index].height * (1 - windows.sill) };
        }
      }
    }
    return closest;
  }

  function southImpactSite(boundary, side, origin) {
    const target = origin + 106;
    const i = Math.max(0, Math.floor((target - boundary) / 172));
    let contact = null;
    for (let index = Math.max(0, i - 1); index <= i + 1; index++) {
      const block = southBlock(boundary, side, index);
      const z = clamp(target, Math.max(origin + 73, block.near + 9), block.far - 59);
      if (z < origin + 73 || z < block.near + 9 || z > block.far - 59) continue;
      if (!contact || Math.abs(target - z) < Math.abs(target - contact.z)) {
        const next = southBlock(boundary, side, index + 1);
        contact = {
          x: side * block.setback, z, near: block.near, far: block.far, texture: block.index,
          next: { x: side * next.setback, z: next.near + 7, near: next.near, far: next.far, texture: next.index },
        };
      }
    }
    return contact;
  }

  function southScenery(ctx, view, objects, queue, boundary, winterZ) {
    const camera = view.distance;
    const first = Math.max(0, Math.floor((camera - boundary) / 172));
    for (const side of [-1, 1]) {
      for (let i = first; i < first + 5; i++) {
        const block = southBlock(boundary, side, i);
        const { index, near } = block;
        const far = Math.min(block.far, winterZ);
        if (far > Math.max(near, camera + 1) && near < camera + 670) {
          objects.push([Math.max(near, camera) + 6, () => facade(ctx, view, side, near, far, index, true)]);
        }
        if (block.far + 11 >= winterZ) continue;
        queue(far + 11, () => prop(ctx, view, 'south-cypress', side * (i % 2 ? 80 : 88), far + 11,
          i % 3 === 0 ? 97 : 77, side > 0));
      }
    }
  }

  function returnScenery(ctx, view, objects, queue, winterZ, forestZ) {
    for (const side of [-1, 1]) {
      const first = Math.max(0, Math.floor((view.distance - winterZ) / 176));
      for (let i = first; i < first + 5; i++) {
        const index = (i + (side > 0 ? 2 : 1)) % apartmentBlocks.length;
        const near = winterZ + i * 176 + (side > 0 ? 13 : 0);
        const far = Math.min(near + apartmentBlocks[index].frontage - 8, forestZ);
        if (far > Math.max(near, view.distance + 1) && near < view.distance + 650) {
          objects.push([Math.max(near, view.distance) + 9, () => facade(ctx, view, side, near, far, index)]);
        }
        const light = near + 65;
        if (light < forestZ) {
          if (light > view.distance && light < view.distance + 650) lampPool(ctx, view, side * 77, light);
          queue(light, () => prop(ctx, view, 'lamp', side * 84, light, 81, side > 0));
        }
        if (far > near && far + 6 < forestZ) queue(far + 6, () => prop(ctx, view, 'tree', side * 92, far + 6, 74, side > 0));
      }
    }
  }

  function coldBreath(ctx, view, breath) {
    const { age, lane, z } = breath;
    const side = lane < 0 ? -1 : 1;
    const scale = clamp(view.scaleAt(z), 1.0, 2.9);
    const [x, y] = view.project(lane * roadHalf / 2 + side * (3.9 + age * 16), 31 + age * 6, z);
    const swell = 1 + age * 1.9;
    const strength = clamp(age / .10, 0, 1) * (1 - age / .72) ** 1.35;
    const lobes = [
      [0, 0, 2.8, .68], [1.9, -.9, 2.65, .56], [4, -.35, 2.36, .46],
      [5.1, -1.6, 1.76, .35], [-1.7, .46, 1.63, .46], [2.4, 1.15, 2.47, .34],
      [6.8, -1.9, 1.12, .29], [8, -2.35, .85, .19],
    ];
    ctx.save();
    for (const [dx, dy, size, alpha] of lobes) {
      const cx = Math.round(x + side * dx * scale * swell);
      const cy = Math.round(y + dy * scale * swell);
      const wide = Math.max(1, Math.round(size * scale * swell));
      const tall = Math.max(1, Math.round(wide * .58));
      ctx.globalAlpha = alpha * strength;
      ctx.fillStyle = '#d7e3ed';
      ctx.fillRect(cx - wide, cy - tall + 1, wide * 2, tall * 2 - 1);
      ctx.fillRect(cx - wide + 1, cy - tall, Math.max(1, wide * 2 - 2), 1);
      ctx.fillRect(cx - wide + 1, cy + tall, Math.max(1, wide * 2 - 2), 1);
    }
    ctx.restore();
  }

  function draw(ctx, time, steer, motion) {
    const ending = window.Level4Departure;
    ctx.imageSmoothingEnabled = false;
    const view = cameraView(steer, motion);
    const camera = view.distance;
    const { project } = view;
    const southern = motion.district === 'south';
    const southVisible = motion.southZ - camera < 520;
    const winterVisible = motion.winterZ - camera < 520;
    const boundary = southVisible ? motion.southZ : Infinity;
    const returnBoundary = winterVisible ? motion.winterZ : Infinity;
    const forest = window.Level4Woodland;
    const metro = window.Level4Metropolis;
    const woodland = motion.woodland;
    const treeline = woodland.z;
    const getawayFinale = window.Level4GetawayFinaleScene;
    const finale = motion.getaway?.finale;
    const station = finale?.metro;
    const exitTop = station?.exit?.topZ;
    const field = finale?.airfield;
    const arrivingOutside = exitTop !== undefined && camera + playerDepth > exitTop - 173;
    const dawnAge = arrivingOutside ? station.exit.age - window.Level4GetawayFinale.timing.exitRide : 0;
    const dawnProgress = clamp((dawnAge + .70) / 6.40, 0, 1);
    const daylight = dawnProgress * dawnProgress * (3 - 2 * dawnProgress);
    const dawnSite = arrivingOutside
      ? { z: exitTop, bankZ: exitTop, curb: dawnRoadHalf, dawn: true, dawnAge, daylight, airfield: field, exit: { rampZ: field?.edge ?? exitTop + 3100 } }
      : null;
    const exterior = finale?.exterior;
    const forestEnd = finale?.exterior?.forestEnd ?? Infinity;
    const underground = station && !arrivingOutside && window.Level4GetawayMetroScene.coversFrame(view, station, width, height);
    if (underground) {
      ctx.fillStyle = '#171626';
      ctx.fillRect(0, 0, width, height);
    } else {
      if (arrivingOutside) {
        getawayFinale.dawnSky(ctx, view, horizon, dawnAge, daylight, field, motion.distance - exitTop);
      } else {
        sky(ctx, camera, southern);
        if (southVisible && camera < boundary) districtHorizon(ctx, view, boundary, true);
        if (winterVisible && southern) districtHorizon(ctx, view, returnBoundary, false);
        const forestSky = clamp(1 - (treeline - camera) / 145, 0, 1);
        if (forestSky) forest.sky(ctx, view, forestSky, treeline);
        metro.skyline(ctx, view, motion.city, woodland, horizon);
        if (exterior) getawayFinale.skyline(ctx, view, finale, exterior);
      }
      ground(ctx, view, time, boundary, returnBoundary, treeline, motion.city, dawnSite);
      if (arrivingOutside) {
        const reflection = ctx.createLinearGradient(0, horizon + 5, 0, height);
        reflection.addColorStop(0, '#cda69353');
        reflection.addColorStop(.56, '#a998a126');
        reflection.addColorStop(1, '#acacbc0d');
        ctx.fillStyle = reflection;
        ctx.fillRect(0, horizon + 5, width, height - horizon - 5);
      }
    }
    const gap = finale?.gap;
    getawayFinale.ground(ctx, view, gap);
    for (const charge of finale?.streetCharges ?? []) getawayFinale.streetCrater(ctx, view, charge);
    for (const pass of field?.passes ?? []) getawayFinale.airstrike(ctx, view, pass);
    getawayFinale.tracer(ctx, view, motion.getaway?.finale?.gunshot);
    if (motion.city.edgeZ - camera < 690) {
      metro.gorge(ctx, view, motion.city);
      metro.ramp(ctx, view, motion.city);
    }
    const exit = motion.departure.bridge;
    if (exit.rampZ - camera < 690) {
      metro.gorge(ctx, view, { ...exit, edgeZ: exit.rampZ });
      ending.bridge(ctx, view, exit, time);
    }
    const spillArt = window.Level4StreetSpill;
    const spills = motion.spills.filter(event => event.z + 34 > camera).map(event => ({
      ...event, sources: event.sides.map(side => spillArt.source(
        spillWindow(boundary, motion.winterZ, side, event.z - 38), side, event.lane || -side)),
    }));
    spillArt.ground(ctx, view, time, spills);
    for (let i = motion.holes.length - 1; i >= 0; i--) pothole(ctx, view, motion.holes[i]);
    if (motion.getaway) {
      for (const hole of [...motion.getaway.holes].reverse()) pothole(ctx, view, hole);
    }
    const rearLights = window.Level4GetawayFinale.pursuitHeadlights(motion);
    drawRearHeadlights(ctx, view, rearLights);
    boostPanels(ctx, view, motion.boost, time);

    const objects = [];
    const queue = (z, render) => {
      if (z > camera && z < camera + 700) objects.push([z, render]);
    };
    if (dawnSite) {
      const blockLength = 740;
      const firstBlock = Math.max(0, Math.floor((camera - exitTop - 60) / blockLength));
      const cityEnd = field?.edge ?? Infinity;
      const cityQueue = (z, render) => { if (z < cityEnd) queue(z, render); };
      for (let block = firstBlock; block <= firstBlock + 1; block++) {
        const start = exitTop + block * blockLength;
        if (start >= cityEnd) break;
        window.Level4GetawayShopScene.draw(ctx, view, { ...dawnSite, z: start, bankZ: start }, cityQueue);
        for (const [offset, x, asset, worldHeight] of dawnStreetProps) {
          const z = start + offset;
          cityQueue(z, () => prop(ctx, view, asset, x, z, worldHeight, x > 0));
        }
      }
      metro.scenery(ctx, view, dawnSite, cityQueue, wallTexture, prop, lampPool);
      if (field) getawayFinale.fieldScenery(ctx, view, field, queue, time);
      if (finale?.gate) {
        getawayFinale.baseGate(ctx, view, finale.gate, queue);
        getawayFinale.departureJet(ctx, view, finale.gate.departure, queue);
      }
    } else if (exterior && !underground) {
      getawayFinale.exterior(ctx, view, exterior);
    }
    getawayFinale.station(ctx, view, station, queue, time);
    const chaseBarrier = motion.getaway?.barrier;
    if (chaseBarrier) getawayBarrier(ctx, view, chaseBarrier, queue);
    if (station) getawayBarrier(ctx, view, {
      z: station.barrierZ, age: station.barrierAge, lane: station.barrierLane, speed: station.barrierSpeed,
      metro: station,
    }, queue);
    for (const gate of [...motion.gateHints, ...motion.barriers]) queue(gate.z, () => {
      ctx.save();
      ctx.globalAlpha = clamp((time - gate.reveal) / .20, 0, 1);
      roadBarrier(ctx, view, gate, time);
      ctx.restore();
    });
    if (southVisible && camera < returnBoundary) southScenery(ctx, view, objects, queue, boundary, returnBoundary);
    if (camera < boundary) winterScenery(ctx, view, objects, queue, boundary);
    if (winterVisible && camera < treeline) returnScenery(ctx, view, objects, queue, returnBoundary, treeline);
    if (treeline - camera < 675 && motion.city.edgeZ > camera) forest.scenery(ctx, view, woodland, queue, motion.city.edgeZ);
    if (motion.city.bankZ - camera < 700) metro.scenery(ctx, view, motion.city, queue, wallTexture, prop, lampPool);
    if (exit.bankZ - camera < 700) {
      forest.scenery(ctx, view, { z: exit.bankZ + 11 }, queue, forestEnd, 1.24);
    }
    if (motion.getaway) {
      forest.scenery(ctx, view, { z: motion.getaway.denseZ }, queue, forestEnd, 1.54);
    }
    distantCabins(exit.bankZ, camera + 1, camera + 700, (x, z, size, flip) => {
      if (z < forestEnd) queue(z, () => prop(ctx, view, 'getaway-cabin', x, z, size, flip));
    });
    forest.rider(ctx, view, woodland.rider, woodland.lean, queue);
    forest.rider(ctx, view, motion.city.rider, -.30, queue);
    const approaching = [{ lane: motion.carLane, ahead: motion.carAhead, crashed: motion.carCrashed }, ...motion.lateCars,
      ...(motion.getaway?.supportCars ?? []), ...(finale?.cars ?? []),
      ...motion.city.patrols.map(car => ({ ...car, patrol: true, crashed: car.hit }))];
    const patrol = window.Level4Patrol;
    if (motion.city.spikes) queue(motion.city.spikes.z, () => patrol.drawSpikes(ctx, view, motion.city.spikes));
    const ambush = motion.departure.ambush;
    if (ambush && !ambush.behind) queue(ambush.z, () => patrol.draw(ctx, view, ambush.x, ambush.z, time,
      { rear: true, phase: .12, roll: -.09, braking: ambush.deploying ? .88 : .40 }));
    const finalRival = motion.departure.rival;
    if (finalRival) {
      const z = motion.distance + playerDepth + finalRival.ahead;
      const x = finalRival.lane * roadHalf / 2;
      queue(z, () => {
        const [px, py] = view.project(x, 0, z);
        const size = Math.round(riderHeight * view.scaleAt(z));
        window.Level4Rider.draw(ctx, px, py, size, { rival: true, pose: finalRival.pose,
          flip: finalRival.lane > 0, roll: woodland.lean * .39 });
      });
      for (const item of motion.departure.debris) queue(item.z, () => ending.debris(ctx, view, item, x));
    }
    for (const strip of motion.departure.strips) queue(strip.z, () => patrol.drawSpikes(ctx, view, strip));
    if (motion.departure.foot?.phase === 'flight') ending.flight(ctx, view, motion, queue);
    else if (motion.departure.foot) ending.runner(ctx, view, time, motion, queue);
    window.Level4Pickup.queue(ctx, view, time, motion, queue, rearLights);
    getawayFinale.queue(ctx, view, time, motion, queue);
    const lights = [];
    for (const car of approaching) {
      const z = motion.distance + playerDepth + car.ahead;
      if (car.crashed || z <= camera + 2) continue;
      const x = car.lane * roadHalf / 2;
      if (car.ahead < 355) headlights(ctx, view, x, z, false, dawnSite ? .30 * (1 - daylight) : 1);
      lights.push([x, z]);
      objects.push([z, () => {
        if (car.patrol) {
          patrol.draw(ctx, view, x, z, time, { phase: car.phase });
          return;
        }
        ctx.save();
        if (car.variant === 1) ctx.filter = 'hue-rotate(52deg) saturate(.85)';
        if (dawnSite && car.variant === 2) ctx.filter = 'hue-rotate(314deg) saturate(.72)';
        prop(ctx, view, 'car', x, z, 23);
        ctx.restore();
      }]);
    }
    const ram = motion.city.ram;
    if (ram) {
      const z = motion.distance + playerDepth + ram.ahead;
      const x = ram.lane * roadHalf / 2;
      queue(z, () => {
        patrol.brakeSmoke(ctx, view, x, z, time, ram.braking);
        patrol.draw(ctx, view, x, z, time, { rear: true, phase: ram.phase, roll: ram.roll, braking: ram.braking });
      });
    }
    const rival = motion.rival;
    const rivalZ = rival ? motion.distance + playerDepth + rival.ahead : 0;
    const duel = rival?.foreground;
    if (rival && !duel) queue(rivalZ, () => rivalBike(ctx, view, rival, rivalZ));
    for (const bike of motion.overtakes) {
      queue(bike.z, () => rivalBike(ctx, view, { ...bike, pose: 'ride', reach: 0 }, bike.z));
    }
    if (riverImpact > camera + 2) objects.push([riverImpact, () => riverEvent(ctx, project, time)]);
    if (motion.crash) window.Level4CrashScene.queue(ctx, view, motion.crash, roadHalf / 2, objects);
    if (motion.rivalCrash) window.Level4CrashScene.queue(ctx, view, motion.rivalCrash, roadHalf / 2, objects, true);
    objects.sort((a, b) => b[0] - a[0]);
    for (const [, drawObject] of objects) drawObject();
    if (duel) rivalBike(ctx, view, rival, rivalZ);
    spillArt.draw(ctx, view, time, spills);
    if (motion.kick?.result) {
      const hit = motion.kick;
      const site = southern ? southImpactSite(boundary, hit.side, hit.z) : leftImpactSite(hit.z + 123);
      window.Level4RivalFinish.draw(ctx, view, hit, site);
    }
    const riderView = motion.venue.visible ? window.Level4Club.portal(ctx, view, time, steer, motion) : view;
    if (motion.breath) coldBreath(ctx, view, motion.breath);
    speedStreaks(ctx, view, motion);
    forest.smoke(ctx, view, woodland.smoke);
    boostWake(ctx, riderView, motion.boost, motion);
    if (!motion.departure.foot) player(ctx, riderView, time, steer, motion);
    for (const [x, z] of lights) headlights(ctx, view, x, z, true, dawnSite ? .33 - .22 * daylight : 1);
    window.Level4Pickup.patrolLight(ctx, view, time, motion);
    getawayFinale.flash(ctx, finale?.blast);
    const streetBlast = nearbyStreetBlast(motion);
    if (streetBlast) getawayFinale.flash(ctx, streetBlast, .64 * streetBlast.strength);
    const blast = window.Level4Patrol.blastAt(motion);
    if (blast?.heat > 0) {
      const spill = ctx.createLinearGradient(0, height * .21, 0, height);
      spill.addColorStop(0, '#ff962c00');
      spill.addColorStop(.52, `rgba(255,171,87,${blast.heat * .36})`);
      spill.addColorStop(1, `rgba(255,210,157,${blast.heat * .74})`);
      ctx.fillStyle = spill;
      ctx.fillRect(0, 0, width, height);
    }
    if (blast?.flash > 0) {
      ctx.fillStyle = `rgba(255,242,219,${blast.flash * .57})`;
      ctx.fillRect(0, 0, width, height);
    }
    if (station?.dim > 0) {
      ctx.fillStyle = `rgba(16,14,26,${station.dim})`;
      ctx.fillRect(0, 0, width, height);
    }
  }

  function player(ctx, view, time, steer, motion) {
    if (motion.cannotRide || (motion.crash && motion.crash.phase !== 'respawn')) return;
    const laneX = motion.lane * roadHalf / 2 * (1 - .40 * motion.closingIn) + 10 * motion.city.headOnClear;
    const { project } = view;
    const cityJump = motion.city.stunt;
    const compression = Math.round(cityJump?.suspension ?? (time > 0 && Math.floor(time * 9) % 3 === 1 ? 1 : 0));
    const playerZ = view.distance + playerDepth;
    const stunt = motion.venue.pair?.stunt ?? motion.barrierStunt ?? motion.spillStunt;
    if (stunt) {
      window.Level4Rider.drawStunt(ctx, view, laneX, playerZ, stunt);
      return;
    }
    const hit = motion.kick;
    const kickStep = hit?.id === window.Level4Ride.south.kick.id
      ? hit.side * 9 * clamp((hit.age + .09) / .09, 0, 1) * clamp((.18 - hit.age) / .13, 0, 1)
      : hit?.pose === 'extend' ? hit.side * 4 : 0;
    const stage = motion.venue.finale;
    const rebound = motion.woodland.bounce;
    const lift = cityJump?.lift ?? stage?.lift ?? rebound?.lift ?? 0;
    const [playerX, playerY] = project(laneX + steer * 7 + motion.evade * 10 + kickStep, lift, playerZ);
    const playerPixels = Math.round(view.scaleAt(playerZ) * riderHeight * focal / (view.lens ?? focal));
    if (lift > 3 && !cityJump) {
      const [, ground] = project(laneX + steer * 7, 0, playerZ);
      ctx.fillStyle = '#21172886';
      ctx.beginPath();
      ctx.ellipse(playerX, ground, playerPixels * .30, playerPixels * .062, 0, 0, Math.PI * 2);
      ctx.fill();
    }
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
    if (Math.abs(motion.woodland.lean) > .12 && !cityJump) {
      const { forest, departure } = window.Level4Ride;
      const straight = time >= departure.turnAt ? departure.straightAt : forest.straightAt;
      const returning = time >= straight || motion.woodland.balance?.unstable;
      ctx.save();
      if (motion.crash && Math.floor(respawn * 15) % 2) ctx.globalAlpha = .54;
      window.Level4Rider.drawDrift(ctx, playerX, playerY, playerPixels + 2, motion.woodland.lean, returning, lift > 2);
      ctx.restore();
      return;
    }
    const kickPose = motion.kick?.pose ? `kick-${motion.kick.pose === 'prep' ? 'prep-' : ''}${motion.kick.side > 0 ? 'right' : 'left'}` : null;
    window.Level4Rider.draw(ctx, playerX, playerY, playerPixels, {
      lean: steer + motion.dashDirection * motion.dash,
      roll: motion.lean + (stage?.roll ?? 0) + (cityJump?.pitch ?? motion.woodland.lean * .43 + (rebound?.pitch ?? 0)),
      airborne: cityJump?.airborne ?? lift > 3,
      compression,
      wind: Math.max(0, (motion.kmh - 7) / 113) + (motion.boost?.charge ?? 0) * .34,
      tuck: cityJump?.airborne ? .94 : (motion.boost?.charge ?? 0) * (1 - Math.abs(motion.woodland.lean) * .44),
      phase: .8 * time + view.distance * .11 + (motion.boost?.age ?? 0) * 4.2,
      opacity: motion.crash && Math.floor(respawn * 15) % 2 ? .54 : 1,
      kick: kickPose,
    });
  }

  window.Level4Street = { draw, prepare, mirror, player, cameraView };
})();
