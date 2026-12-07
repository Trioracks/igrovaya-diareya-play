(() => {
  const { stairFloor, stairLength, metroSpeed } = window.Level4GetawayFinale;
  const span = 60;
  const ceiling = 67;
  const entranceDepth = 24;
  const nearClip = 28;
  const tileDepth = 10.5;
  const fixtureSpacing = 54;
  const fixtureCenter = 6.9;
  const damagedFixture = 2;
  const wallDecor = [
    { side: -1, offset: 70, width: 23, height: 23, bottom: 25, art: 'show' },
    { side: 1, offset: 110, width: 38, height: 16, bottom: 29, art: 'tag' },
    { side: -1, offset: 162, width: 35, height: 15, bottom: 26, art: 'tag' },
    { side: 1, offset: 196, width: 26, height: 23, bottom: 27, art: 'race' },
    { side: -1, offset: 246, width: 25, height: 22, bottom: 27, art: 'race' },
    { side: 1, offset: 292, width: 23, height: 23, bottom: 25, art: 'show' },
    { side: -1, offset: 343, width: 38, height: 17, bottom: 29, art: 'tag' },
    { side: 1, offset: 410, width: 30, height: 15, bottom: 26, art: 'tag' },
  ];
  const tagLetters = [
    ['11111', '10000', '11110', '10001', '10001', '11110'],
    ['01110', '10001', '10001', '11111', '10001', '10001'],
    ['01111', '11000', '10000', '10000', '11000', '01111'],
  ];
  const clamp = n => Math.max(0, Math.min(1, n));
  const hash = (a, b) => ((Math.imul(a + 97, 19990303) ^ Math.imul(b + 91, 83492791)) >>> 5) % 31 / 30;
  const palettes = {
    terrazzo: [[26,29,47], [127,108,83]],
    tread: [[19,23,39], [60,65,84]],
    nosing: [[46,50,73], [208,184,145]],
    grout: [[35,41,60], [93,100,105]],
    ceramic: [[44,47,68], [157,144,122]],
    ceramicLit: [[53,59,82], [192,174,136]],
    darkStone: [[24,31,49], [68,83,98]],
    stoneEdge: [[52,64,78], [115,129,130]],
    burgundy: [[45,31,48], [111,69,67]],
    concrete: [[25,28,47], [93,83,72]],
    rib: [[23,26,41], [62,70,83]],
    bevel: [[45,51,69], [111,119,123]],
    brass: [[84,61,57], [190,148,104]],
    brassLit: [[126,91,69], [238,200,139]],
    iron: [[27,29,43], [75,75,90]],
    ironLit: [[63,64,82], [136,136,135]],
    enamel: [[50,45,58], [255,238,183]],
    paper: [[71,63,69], [211,185,126]],
    ink: [[28,34,50], [47,58,66]],
    teal: [[44,65,76], [105,169,157]],
    coral: [[71,45,62], [201,109,91]],
  };
  const colors = Object.fromEntries(Object.entries(palettes).map(([name, [shadow, light]]) => [
    name, Array.from({ length: 25 }, (_, i) =>
      '#' + shadow.map((channel, j) => Math.round(channel + (light[j] - channel) * i / 24)
        .toString(16).padStart(2, '0')).join('')),
  ]));
  const tint = (name, light) => colors[name][Math.round(24 * clamp(light))];

  function outline(ctx, points) {
    ctx.beginPath();
    for (let i = 0; i < points.length; i++) {
      const [x, y] = points[i];
      if (i === 0) ctx.moveTo(Math.round(x), Math.round(y));
      else ctx.lineTo(Math.round(x), Math.round(y));
    }
    ctx.closePath();
  }

  function face(ctx, color, points) {
    ctx.fillStyle = color;
    outline(ctx, points);
    ctx.fill();
  }

  function damagedPower(distance) {
    const dip = (start, low, hold, end) => clamp((distance - start) / (low - start)) * clamp((end - distance) / (end - hold));
    return 1 - .60 * dip(57.72, 62.16, 68.82, 76.96) - .88 * dip(93.98, 99.16, 116.92, 125.06);
  }

  function space(view, { z: start, stairsAge = 0 }, top = null) {
    const ascending = top !== null;
    const beam = ascending ? start : start + entranceDepth;
    const floor = z => (ascending ? 1 : -1) * Math.max(0, (z - start) * .22);
    const stepFloor = z => (ascending ? -1 : 1) * stairFloor(z, start);
    const slope = (x, y, z) => view.project(x, floor(z) + y, z);
    const project = (x, y, z) => view.project(x, y, z);
    const daylight = z => ascending ? clamp((z - top + 92) / 92) : clamp((beam + 26 - z) / 55);
    const failingPower = damagedPower(stairsAge * metroSpeed);
    const fixturePower = index => index === damagedFixture ? failingPower : 1;
    const light = (z, side = 0) => {
      const position = (z - beam - fixtureCenter) / fixtureSpacing;
      const index = Math.round(position);
      const reach = 1 - 2 * Math.abs(position - index);
      const pool = index < 0 ? 0 : reach * reach * (3 - 2 * reach) * fixturePower(index);
      return .12 + .80 * pool + .39 * daylight(z) + side * .025
        - .08 * clamp((z - view.distance - 70) / 210);
    };
    return { start, beam, ascending, top, stepFloor, slope, project, light, fixturePower, view };
  }

  function depthTiles(origin, near, far, step, visit) {
    for (let i = Math.ceil((far - origin) / step) - 1; origin + (i + 1) * step > near; i--) {
      const z = origin + i * step;
      visit(Math.max(near, z), Math.min(far, z + step), i, z);
    }
  }

  function drawTreads(ctx, s, near, far) {
    depthTiles(s.start, near, far, 6, (n, f, i, z) => {
      const y = s.stepFloor(z + .02);
      const light = s.light((n + f) * .5);
      const p = (x, d, h = 0) => s.project(x, y + h, d);
      const mat = (name, t, left, right, begin, end, falloff = false) => {
        if (end <= begin) return;
        const points = [p(left, begin), p(right, begin), p(right, end), p(left, end)];
        let color = tint(name, t);
        if (falloff) {
          const middle = (begin + end) / 2;
          const [a] = p(left, middle);
          const [b] = p(right, middle);
          color = ctx.createLinearGradient(a, 0, b, 0);
          color.addColorStop(0, tint(name, t * .70));
          color.addColorStop(.5, tint(name, t));
          color.addColorStop(1, tint(name, t * .70));
        }
        face(ctx, color, points);
      };
      const edgeZ = s.ascending ? n : f;
      if (!s.ascending || (i > 0 && n === z)) {
        face(ctx, tint('tread', light * .68), [p(-span, edgeZ), p(span, edgeZ), p(span, edgeZ, -1.32), p(-span, edgeZ, -1.32)]);
      }
      mat('terrazzo', light + .10 * (hash(i, 2) - .5), -span, span, n, f + .10, true);
      const scale = s.view.scaleAt(n);
      if (scale > .61) {
        for (let x = -48, j = 0; x <= 48; x += 16, j++) {
          const value = hash(i, j);
          const chipX = x + value * 10;
          const chipZ = z + 1.6 + hash(j, i) * 3.1;
          if (chipZ >= n && chipZ + .47 <= f) {
            mat(value > .43 ? 'nosing' : 'tread', light * .64, chipX, chipX + 1 + value * 3, chipZ, chipZ + .47);
          }
        }
      }
      mat('darkStone', light, -span, -55.8, n, f);
      mat('darkStone', light, 55.8, span, n, f);
      if (s.ascending) {
        mat('nosing', light * .86 + .07, -55.5, 55.5, n, Math.min(f, z + 1.35), true);
        mat('tread', light * .68, -55.5, 55.5, Math.max(n, z + 1.35), Math.min(f, z + 2.82));
      } else {
        mat('tread', light * .68, -55.5, 55.5, Math.max(n, z + 3.18), Math.min(f, z + 4.65));
        mat('nosing', light * .86 + .07, -55.5, 55.5, Math.max(n, z + 4.65), f, true);
      }
      if ((s.ascending ? n === z : f === z + 6) && scale > .46) {
        const [lx, ly] = p(-55.5, edgeZ);
        const [rx] = p(55.5, edgeZ);
        const y0 = Math.round(ly);
        const x0 = Math.round(lx);
        const rim = Math.round(rx) - x0;
        ctx.fillStyle = tint('tread', light * .60);
        ctx.fillRect(x0, y0 - Math.max(1, Math.round(scale * .6)), rim, Math.max(1, Math.round(scale * .6)));
        ctx.fillStyle = tint('nosing', light * .82 + .11);
        ctx.fillRect(x0, y0, rim, 1);
        if (scale > 1.17) {
          ctx.fillStyle = tint('nosing', light * .83 + .19);
          for (let x = -50; x < 50; x += 8) {
            const chip = hash(i, x);
            if (chip > .48) {
            const [edge] = p(x + chip * 3, edgeZ);
              ctx.fillRect(Math.round(edge), y0, Math.max(1, Math.round(scale * chip * 2.9)), 1);
            }
          }
        }
      }
      if (i === 0) {
        mat('brass', .62, -53, 53, n, Math.min(f, z + 1.1));
        for (let x = -49; x <= 49; x += 4) mat('brassLit', .65, x, x + 1.15, n, Math.min(f, z + .9));
      }
    });
  }

  function wall(ctx, s, side, near, far) {
    const x = span * side;
    const edge = (mat, l, low, high, n, f, dx = 0) => face(ctx, tint(mat, l), [
      s.slope(x + dx, low, n), s.slope(x + dx, low, f),
      s.slope(x + dx, high, f), s.slope(x + dx, high, n),
    ]);
    depthTiles(s.start, near, far, 12, (n, f, i) => {
      const open = s.ascending ? n >= s.top - entranceDepth : f <= s.beam;
      const light = s.light((n + f) * .5, side);
      edge('grout', light, 0, open ? 22 : ceiling, n, f + .10);
      edge('darkStone', light + .12 * (hash(i, side) - .5), 0, 9.5, n, f + .08);
      edge('stoneEdge', light, 9.5, 10.1, n, f + .08);
      edge('burgundy', light, 19.2, 22.2, n, f + .08);
      edge('brass', light * .72, 21.45, 22.2, n, f + .08);
      if (open) face(ctx, tint('stoneEdge', light + .15), [
        s.slope(x, 22.15, n), s.slope(x + side * 4.5, 22.45, n),
        s.slope(x + side * 4.5, 22.45, f), s.slope(x, 22.15, f),
      ]);
      if (!open) {
        edge('darkStone', light, 57, ceiling, n, f + .08);
        edge('stoneEdge', light * .84, 56.9, 57.65, n, f + .08);
        face(ctx, tint('concrete', light * .80), [
          s.slope(x, 58, n), s.slope(x, 58, f + .08),
          s.slope(x - side * 6.5, ceiling, f + .08), s.slope(x - side * 6.5, ceiling, n),
        ]);
        face(ctx, tint('bevel', light * .75), [
          s.slope(x, 58, n), s.slope(x, 58, f + .08),
          s.slope(x - side * .7, 59, f + .08), s.slope(x - side * .7, 59, n),
        ]);
      }
    });
    const courses = [10.25, 14.8, 22.35, 29.15, 36, 42.85, 49.7];
    for (const [row, y] of courses.entries()) {
      const high = row === 0 ? 14.6 : row === 1 ? 19 : y + 6.63;
      const begin = row < 2 ? near : Math.max(near, s.beam);
      if (begin >= far) continue;
      const offset = (row % 2) * tileDepth * .5;
      depthTiles(s.start + offset, begin, far, tileDepth, (n, f, i, z) => {
        const rand = hash(i, row + side * 9);
        const light = s.light((n + f) * .5, side) + (rand - .5) * .16;
        const end = Math.min(f, z + tileDepth - .30);
        if (end <= n) return;
        edge('ceramic', light, y, high, n, end);
        if (s.view.scaleAt(n) < .68) return;
        edge('ceramicLit', light * .91, high - .45, high, n, end);
        const mark = z + 2.4 + rand * 5.3;
        if (rand > .26 && mark > n + .5 && mark + 2.4 < end) {
          const k = y + .85 + rand * 1.9;
          edge('ceramic', light - .12, k, k + .43, mark, mark + 2.4);
          edge('ceramicLit', light - .03, k + .44, k + .78, mark + 1.2, mark + 2.1);
        }
      });
    }
    depthTiles(s.beam + 36 + (side < 0 ? 21 : 0), Math.max(near, s.beam), far, fixtureSpacing * 2, (n, f, i, z) => {
      if (i < 0 || z + 10 <= n || z >= f || s.view.scaleAt(n) < .57) return;
      const end = Math.min(f, z + 10);
      const l = s.light(n, side);
      edge('rib', l, 28, 43.8, n, end, -side * .14);
      edge('ironLit', l, 29, 43.1, n, Math.min(end, z + 9.5), -side * .22);
      if (z + 2.2 < n || z + 7.8 > end) return;
      edge('iron', l + .20, 29.8, 41.7, n, Math.min(end, z + 8.6), -side * .30);
      for (let y = 33.3; y < 40; y += 1.53) {
        edge('ironLit', l + .21, y, y + .42, z + 2.2, z + 7.8, -side * .34);
      }
    });
  }

  function drawWallDecor(ctx, s, near, far) {
    for (const { side, offset, width, height, bottom, art } of wallDecor) {
      const z = s.start + offset;
      const front = Math.max(near, z - width / 2);
      const back = Math.min(far, z + width / 2);
      if (front >= back || s.view.scaleAt(front) < .44) continue;

      const x = side * (span - .05);
      const point = (u, v) => s.slope(x, bottom + (1 - v / 24) * height, z - side * (u / 24 - .5) * width);
      const draw = (material, points, bias = 0) => {
        const u = points.reduce((sum, p) => sum + p[0], 0) / points.length;
        const light = s.light(z - side * (u / 24 - .5) * width, side);
        face(ctx, tint(material, .14 + light * .86 + bias), points.map(([u, v]) => point(u, v)));
      };
      const rect = (material, u, v, w, h, bias) =>
        draw(material, [[u,v], [u+w,v], [u+w,v+h], [u,v+h]], bias);
      ctx.save();
      outline(ctx, [s.slope(x,bottom,front), s.slope(x,bottom,back),
        s.slope(x,bottom+height,back), s.slope(x,bottom+height,front)]);
      ctx.clip();

      if (art === 'tag') {
        // Slanted block letters, with a second ink for the drop shadow and a trailing drip.
        const accent = side < 0 ? 'teal' : 'coral';
        for (const [letter, rows] of tagLetters.entries()) {
          for (const [row, pixels] of rows.entries()) {
            for (const run of pixels.matchAll(/1+/g)) {
              const u = 2.8 + letter * 6.3 + run.index + (5 - row) * .32;
              const v = 3.2 + row * 2.45 + letter * .45;
              rect('ink', u + .55, v + 1.15, run[0].length + .2, 2.5);
              rect(accent, u, v, run[0].length + .17, 2.51);
            }
          }
        }
        draw(accent, [[2,21], [20.4,18.6], [23,19.5], [11,21.6], [9.6,23.5], [9.2,21.9], [3,22.4]]);
        rect(accent, 4.7, 17.1, .52, 2.4);
        rect(accent, 21, 4, .75, .85);
      } else {
        rect('ink', 1.1, 1, 22.4, 22.8);
        draw('paper', [[.6,.6], [22.8,.4], [23,21], [20.1,23], [17.6,22.1], [16.4,23.6], [.8,23.2]]);
        rect('ink', 2, 2, 19.7, 15.1);
        const accent = art === 'show' ? 'coral' : 'teal';
        rect(accent, 3.4, 3.1, 17, 2.1);
        if (art === 'show') {
          draw('coral', [[12,5.4], [17.5,5.4], [14,9.3], [18,9.3], [8,16], [10.5,11], [7.6,11]]);
          draw('paper', [[12,6], [14,6], [10.8,10.6], [9.3,10.6]]);
          rect('teal', 4.4, 13.8, 2.6, .9);
        } else {
          draw('teal', [[5.3,12.5], [8.1,9.4], [11,9.4], [13.3,7.3], [17.5,7.3],
            [17.9,10.4], [20.2,11.4], [20.2,13.7], [5.3,13.7]]);
          rect('ink', 7.3, 12.7, 2.9, 2.6);
          rect('ink', 16.4, 12.7, 2.9, 2.6);
          rect('paper', 5.2, 11.6, 2.5, .85);
        }
        rect(accent, 2.8, 18.1, 17.9, 1);
        rect('ink', 2.8, 20.25, 8.7, .8);
        rect('ink', 13.0, 20.25, 4, .8);
        rect('paper', 19.6, .2, 3.5, 1.5, .15);
      }
      ctx.restore();
    }
  }

  function drawCeiling(ctx, s, near, far) {
    const begin = Math.max(near, s.beam);
    if (begin >= far) return;
    const p = s.slope;
    const plane = (material, l, x0, x1, n, f, height = ceiling) =>
      face(ctx, tint(material, l), [p(x0,height,n), p(x1,height,n), p(x1,height,f), p(x0,height,f)]);
    depthTiles(s.beam, begin, far, 9, (n, f, i) => {
      const l = s.light((n + f) * .5);
      plane('concrete', l + (hash(i, 2) - .5) * .10, -span, span, n, f + .08);
      for (let x = -48; x <= 48; x += 16) {
        plane('rib', l * .84, x - .3, x + .25, n, f);
        if (s.view.scaleAt(n) > 1.20 && hash(i, x) > .36) {
          const fade = hash(x, i);
          plane('bevel', l * .56, x + 1.7 + fade * 4, x + 4.2 + fade * 4, n + .9, f - .36);
        }
      }
      plane('rib', l * .85, -span, span, n, Math.min(n + .38, f));
      for (const side of [-1, 1]) plane('bevel', l * .78, side * 49 - .37, side * 49 + .37, n, f, ceiling - 1.1);
    });
    depthTiles(s.beam, begin, far, 27, (n, f, index, z) => {
      const y = ceiling - 3.2;
      if (z + 3 > begin && z < far) {
        const l = s.light(z);
        const front = Math.max(z, begin);
        plane('rib', l, -span, span, front, Math.min(z + 3.1, far), y);
        face(ctx, tint('bevel', l * .68), [p(-span,y,front), p(span,y,front), p(span,ceiling,front), p(-span,ceiling,front)]);
      }
      if (index % 2 !== 0) return;
      const power = s.fixturePower(index / 2);
      const fixture = (material, l, wide, from, to, height) => {
        const a = Math.max(n, z + from);
        const b = Math.min(f, z + to);
        if (a < b) plane(material, l, -wide, wide, a, b, height);
      };
      fixture('iron', .24 + .38 * power, 22, 1.8, 12, y - .42);
      fixture('brass', .15 + .71 * power, 19, 2.48, 11.25, y - .63);
      fixture('enamel', power, 17.7, 2.95, 10.75, y - .72);
      fixture('enamel', power * .72, 17.7, 5.2, 6.25, y - .75);
    });
  }

  function tube(ctx, a, b, width, dark, lit, shine) {
    if (width < .6) return;
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length < .1) return;
    const nx = (b[1] - a[1]) / length * width;
    const ny = (a[0] - b[0]) / length * width;
    const cross = (low, high, color) => face(ctx, color, [
      [a[0] + nx * low, a[1] + ny * low], [b[0] + nx * low, b[1] + ny * low],
      [b[0] + nx * high, b[1] + ny * high], [a[0] + nx * high, a[1] + ny * high],
    ]);
    cross(-.56, .56, dark);
    cross(-.12, .43, lit);
    if (width > 1.65) cross(.16, .43, shine);
  }

  function wallRails(ctx, s, near, far) {
    for (const side of [-1,1]) {
      depthTiles(s.start + 2.5, near, far, 15, (n, f, i, z) => {
        const x = side * 56.6;
        const light = s.light(n, side);
        const w = 1.38 * s.view.scaleAt(n);
        const a = s.slope(x, 14.65, n);
        const b = s.slope(x, 14.65, f + .08);
        if (z >= n && i % 2 === 0) {
          const bracket = s.slope(side * 59.75, 12.1, z);
          tube(ctx, bracket, a, w, tint('iron', light), tint('ironLit', light), tint('bevel', light));
          face(ctx, tint('iron', light), [
            s.slope(side * 59.85, 10.6, z - .9), s.slope(side * 59.85, 10.6, z + .9),
            s.slope(side * 59.85, 13.55, z + .9), s.slope(side * 59.85, 13.55, z - .9),
          ]);
        }
        tube(ctx, a, b, w, tint('iron', light), tint('ironLit', light + .18), tint('brassLit', light * .92));
      });
    }
  }

  function centerRails(ctx, s, rails, add) {
    for (const rail of rails) {
      const length = rail.endZ - rail.startZ;
      const count = Math.ceil(length / 11);
      const depth = length / count;
      for (let i = 0; i < count; i++) {
        const start = rail.startZ + depth * i;
        const end = start + depth;
        if (end <= s.view.distance || start > s.view.distance + 420) continue;
        const a = Math.max(start, s.view.distance + .1);
        add(a, () => {
          const l = s.light(a);
          const dark = tint('iron', l);
          const steel = tint('ironLit', l + .20);
          const top = 14.15;
          const w = s.view.scaleAt(a);
          const post = z => {
            const floor = s.stepFloor(z + .02);
            const base = (x, dz) => s.project(x, floor + .04, z + dz);
            face(ctx, '#191c2c75', [base(-2.2,-1.2), base(3.4,-1.2), base(4.0,2.1), base(-1.5,2.1)]);
            tube(ctx, s.project(0, floor, z), s.slope(0, top, z),
              1.13 * s.view.scaleAt(z), dark, steel, tint('bevel', l + .25));
          };
          if (i === count - 1) post(end);
          if (a === start) post(start);
          const brass = tint('brass', l + .20);
          const bright = tint('brassLit', l + .24);
          tube(ctx, s.slope(0, 7.1, a), s.slope(0, 7.1, end + .06), w * .92, dark, steel, tint('bevel', l));
          tube(ctx, s.slope(0, top, a), s.slope(0, top, end + .06), w * 1.65, dark, brass, bright);
          if (a === rail.startZ || i === count - 1) {
            const z = i === count - 1 ? end : a;
            const [px,py] = s.slope(0, top, z);
            const cap = Math.max(1, Math.round(s.view.scaleAt(z) * 1.08));
            ctx.fillStyle = brass;
            ctx.fillRect(Math.round(px - cap / 2), Math.round(py - cap / 2), cap, cap);
          }
        });
      }
    }
  }

  function entrance(ctx, s) {
    const z = s.beam;
    if (z < s.view.distance - nearClip) return;
    const p = (x, y) => s.slope(x,y,z);
    const panel = (color,x0,x1,y0,y1) =>
      face(ctx, color, [p(x0,y0),p(x1,y0),p(x1,y1),p(x0,y1)]);
    const pBack = (x, y) => s.slope(x,y,z + 5.3);
    face(ctx, '#596b7c', [p(-64,69),p(64,69),pBack(64,69),pBack(-64,69)]);
    face(ctx, '#202a3f', [p(-64,61),p(64,61),pBack(64,61),pBack(-64,61)]);
    panel('#3b495e', -64, 64, 61, 69);
    panel('#283342', -63, 63, 61, 62.6);
    panel('#74848e', -64, 64, 67, 68.6);
    panel('#c3a47e', -55, 55, 62, 62.75);
    for (const side of [-1,1]) {
      const lo = side < 0 ? -64 : 58.2;
      const hi = side < 0 ? -58.2 : 64;
      panel('#546374', lo, hi, 0, 67);
      panel('#859294', lo + .8, lo + 1.8, 0, 66);
      const inner = side < 0 ? hi : lo;
      face(ctx, '#29384a', [p(inner,0),pBack(inner,0),pBack(inner,61),p(inner,61)]);
    }
    const signZ = s.start - 2;
    if (signZ < s.view.distance - nearClip) return;
    const sign = (x,y) => s.project(x, y, signZ);
    face(ctx, '#404653', [sign(56,0),sign(58.5,0),sign(58.5,45),sign(56,45)]);
    face(ctx, '#24283a', [sign(48,34),sign(67,34),sign(67,52),sign(48,52)]);
    face(ctx, '#a74b49', [sign(49,35),sign(66,35),sign(66,51),sign(49,51)]);
    const [x,y] = sign(57.5,37);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold ' + Math.max(3, Math.round(14 * s.view.scaleAt(signZ))) + 'px monospace';
    ctx.fillStyle = '#ffe4b9';
    ctx.fillText('М', Math.round(x), Math.round(y));
    ctx.restore();
  }

  function coversFrame(view, metro, width, height) {
    const entranceZ = metro.z + entranceDepth;
    if (entranceZ >= view.distance) return false;
    if (entranceZ < view.distance - nearClip) return true;
    const floor = -.22 * entranceDepth;
    const [left, top] = view.project(-span + 6.5, floor + ceiling, entranceZ);
    const [right, bottom] = view.project(span - 6.5, floor, entranceZ);
    return left <= 0 && right >= width && top <= 0 && bottom >= height;
  }

  function draw(ctx, view, metro, queue) {
    if (metro.z - view.distance > 650) return;
    const s = space(view, metro);
    const near = Math.max(metro.z, view.distance - nearClip);
    const terminal = metro.platform?.z ?? metro.z + stairLength + 64;
    const far = Math.min(terminal, Math.max(metro.z + 184, view.distance + 246));
    if (far <= near) return;
    if (!metro.platform) {
      face(ctx, '#1b2032', [s.slope(-span,0,far), s.slope(span,0,far),
        s.slope(span,ceiling,far), s.slope(-span,ceiling,far)]);
    }
    drawCeiling(ctx, s, near, far);
    drawTreads(ctx, s, near, far);
    wall(ctx, s, -1, near, far);
    wall(ctx, s, 1, near, far);
    drawWallDecor(ctx, s, near, far);
    wallRails(ctx, s, near, far);
    entrance(ctx, s);
    centerRails(ctx, s, metro.rails ?? [], queue);
  }


  function drawExitMouth(ctx, view, exit, floor) {
    const z = exit.stairsZ;
    if (z < view.distance - nearClip || z - view.distance > 390) return;
    const opening = span;
    const panel = (color, left, right, low, high, depth = z) => face(ctx, color, [
      view.project(left, floor + low, depth), view.project(right, floor + low, depth),
      view.project(right, floor + high, depth), view.project(left, floor + high, depth),
    ]);
    for (const [left, right] of [[-152, -opening], [opening, 152]]) {
      panel('#302d40', left, right, -12, 76);
      panel('#4b4759', left, right, 2, 6, z - .3);
      panel('#46465a', left, right, 20, 33, z - .2);
      panel('#686277', left, right, 30, 31.6, z - .32);
      for (let x = left + 9; x < right; x += 16) {
        panel('#39374a', x, x + .7, 5, 65, z - .22);
      }
    }
    for (const side of [-1, 1]) {
      const x = side * opening;
      panel('#767386', x - 2.4, x + 2.4, 0, 68, z - .45);
      panel('#aba49b', x - 1.2, x + .3, 10, 58, z - .52);
      panel('#4c485c', x - 3.2, x + 3.2, 0, 4, z - .55);
    }
    panel('#38374b', -opening, opening, 65, 76, z - .38);
    panel('#cfc1a6', -opening + 4, opening - 4, 63.8, 65.6, z - .47);
    panel('#232a36', -15, 15, 51, 61.5, z - .63);
    panel('#486963', -13.6, 13.6, 52.3, 60.3, z - .71);
    const [x,y] = view.project(0, floor + 54.5, z - .78);
    const size = Math.floor(view.scaleAt(z) * 5.3);
    if (size >= 4) {
      ctx.save();
      ctx.fillStyle = '#eaf3c9';
      ctx.font = 'bold ' + size + 'px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('ВЫХОД ↑', Math.round(x), Math.round(y));
      ctx.restore();
    }
  }

  function drawReturn(ctx, view, exit, floor, queue) {
    const near = Math.max(exit.stairsZ, view.distance - nearClip);
    const far = Math.min(exit.topZ, view.distance + 245);
    if (near >= far) return;
    const local = {
      ...view,
      project: (x, y, z) => view.project(x, floor + y, z),
    };
    const s = space(local, { z: exit.stairsZ, stairsAge: exit.age }, exit.topZ);
    drawCeiling(ctx, s, near, Math.min(far, exit.topZ - entranceDepth));
    drawTreads(ctx, s, near, far);
    wall(ctx, s, -1, near, far);
    wall(ctx, s, 1, near, far);
    drawWallDecor(ctx, s, near, far);
    wallRails(ctx, s, near, far);
    centerRails(ctx, s, exit.rails, queue);
  }

  window.Level4GetawayMetroScene = { draw, drawReturn, drawExitMouth, coversFrame };
})();
