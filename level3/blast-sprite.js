(() => {
  "use strict";

  const width = 144;
  const height = 88;
  const times = [0, .036, .081, .14, .22, .33, .47, .64, .83];
  const palette = [
    [35, 18, 30], [65, 28, 37], [99, 38, 42], [145, 52, 38],
    [195, 72, 38], [235, 112, 43], [255, 170, 64], [255, 223, 115], [255, 245, 196],
  ];
  const crown = [
    [-.81, .033, .25, .085], [-.64, -.030, .28, .105], [-.45, -.091, .31, .123],
    [-.17, -.026, .32, .112], [.06, -.117, .30, .130], [.32, -.039, .33, .123],
    [.57, -.072, .29, .103], [.80, .024, .26, .081],
  ];
  const clamp = value => Math.max(0, Math.min(1, value));
  const smooth = value => value * value * (3 - 2 * value);
  let atlas;

  function hash(x, y) {
    let bits = Math.imul(x, 374761393) + Math.imul(y, 668265263);
    bits = Math.imul(bits ^ (bits >>> 13), 1274126177);
    return ((bits ^ (bits >>> 16)) >>> 0) / 4294967296;
  }

  function noise(x, y) {
    const ix = Math.floor(x), iy = Math.floor(y);
    const sx = smooth(x - ix), sy = smooth(y - iy);
    const upper = hash(ix, iy) * (1 - sx) + hash(ix + 1, iy) * sx;
    const lower = hash(ix, iy + 1) * (1 - sx) + hash(ix + 1, iy + 1) * sx;
    return upper * (1 - sy) + lower * sy;
  }

  function field(x, y, cx, cy, rx, ry) {
    return 1 - ((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2;
  }

  function bake() {
    const canvas = document.createElement("canvas");
    canvas.width = width * times.length;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    for (const [frame, age] of times.entries()) {
      const pixels = ctx.createImageData(width, height);
      const rise = 1 - Math.exp(-age * 6.5);
      const breadth = .19 + rise * .69;
      const headY = .76 - rise * .42;
      const hot = 1 - smooth(clamp(age / .52));
      const fade = 1 - smooth(clamp((age - .30) / .64));
      for (let py = 0; py < height; py++) {
        const y = py / height;
        const curl = noise(2, y * 8 + age * 4) - .52;
        for (let px = 0; px < width; px++) {
          const x = 2 * px / width - 1;
          const folds = noise(x * 9 + age * 2, y * 11 + age * 6);
          const grain = noise(x * 31, y * 35 + age * 7);
          const xx = Math.abs(x) * 1.08 - .04 + x * .037 + curl * .13;
          const yy = y + (folds - .5) * .069;
          let cloud = field(xx, yy, 0, .79 - rise * .23, .11 + .16 * rise, .12 + .19 * rise);
          cloud = Math.max(cloud, field(xx, yy, 0, .82, .20 + .75 * rise, .049 + .056 * rise));
          for (const [side, top, radius, depth] of crown) {
            const cx = side * breadth;
            const cy = headY + top * rise;
            cloud = Math.max(cloud, field(x + curl * .12, yy, cx, cy, radius * breadth, depth * (.63 + rise)));
          }
          cloud += (folds - .55) * .49 + (grain - .5) * .31;
          if (cloud <= .01) continue;

          const fromCore = Math.hypot(x * .86, (y - (.80 - rise * .28)) * 1.16);
          const light = clamp(.15 + .31 * clamp(cloud) + .30 * folds + .21 * grain
            + hot * (.37 - fromCore * .39) - .23 * rise * fromCore);
          const color = palette[Math.round(light * (palette.length - 1))];
          const index = (py * width + px) * 4;
          pixels.data[index] = color[0];
          pixels.data[index + 1] = color[1];
          pixels.data[index + 2] = color[2];
          pixels.data[index + 3] = Math.round(245 * fade * clamp(cloud * 3.2));
        }
      }
      ctx.putImageData(pixels, frame * width, 0);
    }
    return canvas;
  }

  function draw(ctx, x, y, age) {
    if (age < 0 || age > .94) return;
    atlas ??= bake();
    const frame = times.findLastIndex(time => time <= age);
    ctx.drawImage(atlas, frame * width, 0, width, height, Math.round(x) - width,
      Math.round(y - height * 1.64), width * 2, height * 2);
  }

  window.Level3BlastSprite = { draw, prepare: () => { atlas ??= bake(); } };
})();
