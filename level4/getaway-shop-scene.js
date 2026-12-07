(() => {
  const rows = [
    { side: -1, shops: [
      [-333, -279, 115, 58, 'ЧАЙ', 'amber'],
      [-269, -204, 94, 48, 'ВИНИЛ', 'pink'],
      [-198, -124, 80, 56, 'РАДИО', 'cyan'],
      [-110, -43, 88, 42, 'ЦВЕТЫ', 'green'],
      [-36, 57, 72, 53, 'ПИЦЦА', 'pink'],
      [63, 139, 88, 57, '24', 'cyan'],
    ] },
    { side: 1, shops: [
      [-332, -266, 128, 62, '24', 'cyan'],
      [-253, -199, 81, 41, 'ПИЦЦА', 'amber'],
      [-187, -118, 89, 49, 'РЕТРО', 'pink'],
      [-111, -46, 77, 45, 'ЧАЙ', 'green'],
      [-39, 49, 74, 54, 'ВИНИЛ', 'cyan'],
      [56, 141, 87, 55, 'НОЧЬ', 'pink'],
    ] },
  ];
  const dawnRows = [
    { side: -1, shops: [
      [10, 87, 152, 49, 'КАФЕ', 'amber'],
      [99, 170, 142, 56, 'АПТЕКА', 'green'],
      [196, 268, 155, 44, 'ХЛЕБ', 'pink'],
      [280, 361, 149, 56, 'ПОЧТА', 'cyan'],
      [395, 460, 151, 51, 'ЦВЕТЫ', 'pink'],
      [477, 565, 160, 53, 'КОФЕ', 'amber'],
      [596, 693, 149, 54, '24', 'cyan'],
    ] },
    { side: 1, shops: [
      [23, 105, 149, 58, 'ОТЕЛЬ', 'cyan'],
      [116, 188, 156, 47, 'КИОСК', 'amber'],
      [211, 286, 144, 52, 'ВИНИЛ', 'pink'],
      [314, 401, 157, 56, 'ПЕЧАТЬ', 'green'],
      [411, 496, 153, 49, 'ЧАЙ', 'amber'],
      [529, 610, 148, 57, '24', 'cyan'],
      [631, 711, 161, 52, 'КАФЕ', 'pink'],
    ] },
  ];
  const colors = {
    amber: ['#ffb84f', '#fff1b7', '#ae7450', '#43384b', '#a76240', '#5f5a6d'],
    pink: ['#ff6cbb', '#ffe3f4', '#b25d80', '#48344e', '#914477', '#66576f'],
    cyan: ['#5ef6fa', '#d2ffff', '#4b9ca1', '#263e55', '#40768d', '#4a5368'],
    green: ['#b2f48b', '#f3ffd5', '#619c83', '#324851', '#527b67', '#5c6e74'],
  };
  const signs = new Map();
  const nearClip = 28;

  function outline(ctx, points) {
    ctx.beginPath();
    for (const [i, [x, y]] of points.entries()) {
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

  function signArt(text, ink) {
    const key = text + ink;
    if (signs.has(key)) return signs.get(key);
    const image = document.createElement('canvas');
    image.width = text.length * 8 + 4;
    image.height = 15;
    const ctx = image.getContext('2d');
    ctx.font = 'bold 13px monospace';
    ctx.fillStyle = ink;
    ctx.fillText(text, 2, 12);
    signs.set(key, image);
    return image;
  }

  function label(ctx, project, side, from, to, clip, bottom, top, text, ink) {
    const visible = Math.max(from, clip);
    if (visible >= to) return;
    const image = signArt(text, ink);
    const a = side < 0 ? visible : to;
    const b = side < 0 ? to : visible;
    const [x, y] = project(top, a);
    const [right, rightY] = project(top, b);
    const [, lower] = project(bottom, a);
    if (right - x < 5 || lower - y < 5) return;
    const remaining = image.width * (to - visible) / (to - from);
    const crop = side < 0 ? image.width - remaining : 0;
    ctx.save();
    outline(ctx, [[x,y], [right,rightY], project(bottom,b), project(bottom,a)]);
    ctx.clip();
    ctx.transform((right - x) / remaining, (rightY - y) / remaining, 0, (lower - y) / image.height, x, y);
    ctx.drawImage(image, crop, 0, remaining, image.height, 0, 0, remaining, image.height);
    ctx.restore();
  }

  function sidewalk(ctx, view, side, bank, end, curb) {
    const p = (x, y, z) => view.project(x * side, y, z);
    const start = Math.max(bank, view.distance - nearClip);
    if (end <= start) return;
    const tiles = 24;
    for (let i = Math.ceil((end - bank) / tiles) - 1; bank + (i + 1) * tiles > start; i--) {
      const z = bank + i * tiles;
      const n = Math.max(start, z);
      const f = Math.min(end, z + tiles);
      const slab = (color, a, b, y, to = f) => face(ctx, color, [p(a,y,n), p(b,y,n), p(b,y,to), p(a,y,to)]);
      slab(i % 2 ? '#4b465a' : '#50495d', curb, 208, .7);
      slab('#625874', curb + 5, curb + 18, .76);
      slab('#8e819d', curb, curb + 3.5, .82);
      if (n === z) slab('#332f48', curb + 5, 208, .84, Math.min(f, n + .8));
    }
  }

  function shop(ctx, view, side, start, data, daylight) {
    const [from, to, setback, top, title, hue] = data;
    const [neon, signInk, litGlass, wall, litTrim, roof] = colors[hue];
    const near = start + from;
    const far = start + to;
    const clip = Math.max(near, view.distance - nearClip);
    if (far <= clip || near - view.distance > 950) return;
    const { mixColor } = window.Level4Art;
    const accent = daylight ? mixColor(neon, '#6d6673', daylight) : neon;
    const ink = daylight > .40 ? '#c1bab5' : signInk;
    const glass = daylight ? mixColor(litGlass, '#455162', daylight) : litGlass;
    const trim = daylight ? mixColor(litTrim, '#5e5b68', daylight) : litTrim;
    const windowShine = '#fff2b4' + Math.round(121 * (1 - daylight)).toString(16).padStart(2, '0');
    const windowSpill = '#f7ce86' + Math.round(79 * (1 - daylight)).toString(16).padStart(2, '0');
    const x = side * setback;
    const p = (y, z) => view.project(x, y, z);
    const panel = (color, y, height, fromZ = near, toZ = far) => {
      const a = Math.max(clip, fromZ);
      const b = Math.min(far, toZ);
      if (a < b) face(ctx, color, [p(y,a), p(y,b), p(y+height,b), p(y+height,a)]);
    };
    const overhang = (color, width, y, n, f) => {
      if (f <= n) return;
      face(ctx, color, [p(y,n), p(y,f), view.project(x + width * side,y,f), view.project(x + width * side,y,n)]);
    };

    overhang(roof, 54, top, clip, far);
    if (near === clip) {
      const endPoint = (width, y) => view.project(x + width * side, y, near);
      const endPanel = (color, a, b, y, h) => face(ctx, color,
        [endPoint(a,y), endPoint(b,y), endPoint(b,y+h), endPoint(a,y+h)]);
      endPanel(wall, 0, 54, 0, top);
      endPanel(trim, 0, 54, top - 4, 4);
      endPanel('#202034', 6, 44, 5, 23);
      endPanel(glass, 9, 23, 8, 17);
      endPanel(glass, 26, 40, 8, 17);
      endPanel(windowShine, 10, 22, 21, 1.2);
      endPanel(windowShine, 27, 39, 21, 1.2);
      endPanel(accent, 0, 49, 27, 2.4);
      endPanel(trim, 0, 49, 29.4, 2.3);
      if (from < -320) {
        endPanel('#1c2034', 9, 47, top - 19, 13);
        endPanel(accent, 11, 45, top - 17, 7);
        endPanel(ink, 13, 43, top - 14.5, 2);
      }
    }
    panel(wall, 0, top);
    panel(roof, top - 4, 4);
    panel('#181b2e', 4, 23, near + 4, far - 3);
    panel(trim, 5, 2, near + 4, far - 3);
    for (let z = near + 6, i = 0; z < far - 8; z += 13, i++) {
      const end = Math.min(z + 10, far - 4);
      panel(i % 3 === 1 ? '#32334a' : glass, 8, 17, z, end);
      if (i % 3 !== 1) {
        panel(windowSpill, 9, 8, z + 1, end - 1);
        panel('#222739a8', 12, 1.4, z, end);
        panel(windowShine, 22, 1, z + 1, end - 1);
      } else {
        panel(ink, 15, 2, z + 1.25, z + 2.2);
      }
    }
    overhang('#25243c', -3, 27, clip, far);
    panel(accent, 27, 2.4);
    panel(trim, 29.4, 2.3);
    const signNear = near + 5;
    const signFar = Math.min(far - 6, signNear + Math.max(31, title.length * 7.2));
    panel('#1c2034', 33, 12, signNear, signFar);
    panel(accent, 33, 1.3, signNear, signFar);
    label(ctx, p, side, signNear + 1, signFar - 1, clip, 34, 44.5, title, ink);
  }

  function busShelter(ctx, view, z) {
    const p = (x, y, depth = z) => view.project(x, y, depth);
    face(ctx, '#a08c7946', [p(124,0,z - 17), p(152,0,z - 17), p(152,0,z + 17), p(124,0,z + 17)]);
    face(ctx, '#68869085', [p(148,1,z - 15), p(148,24,z - 15), p(148,24,z + 15), p(148,1,z + 15)]);
    face(ctx, '#8ca7ab85', [p(148,17,z - 10), p(148,19,z - 13), p(148,10,z + 6), p(148,8,z + 9)]);
    for (const depth of [z - 15, z + 15]) {
      face(ctx, '#282635', [p(125,0,depth), p(127,0,depth), p(127,24,depth), p(125,24,depth)]);
      face(ctx, '#635b65', [p(148,0,depth), p(150,0,depth), p(150,24,depth), p(148,24,depth)]);
    }
    face(ctx, '#524e61', [p(122,26,z - 17), p(153,26,z - 17), p(153,26,z + 17), p(122,26,z + 17)]);
    face(ctx, '#dbad73', [p(122,24,z - 17), p(122,26,z - 17), p(122,26,z + 17), p(122,24,z + 17)]);
    face(ctx, '#443544', [p(141,5,z - 10), p(149,5,z - 10), p(149,5,z + 10), p(141,5,z + 10)]);
  }

  function planter(ctx, view, x, z) {
    const p = (offset, y, depth) => view.project(x + offset, y, z + depth);
    face(ctx, '#68555b', [p(-5,5,-11), p(5,5,-11), p(5,0,-11), p(-5,0,-11)]);
    face(ctx, '#463743', [p(5,5,-11), p(5,5,11), p(5,0,11), p(5,0,-11)]);
    face(ctx, '#9b7d73', [p(-5,5,-11), p(5,5,-11), p(5,5,11), p(-5,5,11)]);
    face(ctx, '#373f3d', [p(-4,6,-9), p(-5,9,-4), p(-3,12,4), p(3,10,9), p(5,7,9), p(3,6,-9)]);
    face(ctx, '#64726b', [p(-5,9,-4), p(-3,12,4), p(3,10,9), p(1,10,-3)]);
  }

  function draw(ctx, view, site, queue) {
    const start = site.z;
    if (start - 333 - view.distance > 950) return;
    const layout = site.dawn ? dawnRows : rows;
    const end = site.dawn ? Math.min(start + 790, view.distance + 720, site.airfield?.edge ?? Infinity) : start + 148;
    const curb = site.curb ?? 60;
    for (const { side, shops } of layout) {
      sidewalk(ctx, view, side, site.bankZ, end, curb);
      for (let i = shops.length - 1; i >= 0; i--) {
        const data = shops[i];
        const render = () => shop(ctx, view, side, start, data, site.daylight ?? 0);
        if (!queue) render();
        else if (start + data[1] > view.distance - nearClip) queue(Math.max(view.distance + 1, start + data[0]), render);
      }
    }
    if (!site.dawn) return;
    for (const offset of [102, 351, 564]) {
      const z = start + offset;
      queue(z - 16, () => busShelter(ctx, view, z));
    }
    for (const offset of [51, 142, 188, 277, 323, 420, 487, 552, 638, 702]) {
      const z = start + offset;
      const side = offset % 2 ? -1 : 1;
      queue(z - 11, () => planter(ctx, view, side * (curb + 22), z));
    }
  }

  window.Level4GetawayShopScene = { draw };
})();
