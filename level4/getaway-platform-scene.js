(() => {
  const { metroFloor, trainLength, trainGap, trainCars } = window.Level4GetawayFinale;
  const { playerDepth } = window.Level4Ride;
  const halfPlatform = 62;
  const tunnelWall = 152;
  const roof = 76;
  const lampSpacing = 58;
  const lampOffset = 34.6;
  const clamp = value => Math.max(0, Math.min(1, value));
  const litColors = new Map();
  const nameplate = [
    ['00111','01001','01001','01001','01001','01001','10001'],
    ['11111','10000','10000','11110','10000','10000','11111'],
    ['01111','10000','10000','10000','10000','10000','01111'],
    ['10001','10001','10001','11111','10001','10001','10001'],
    ['01110','10001','10001','11111','10001','10001','10001'],
    ['01111','10001','10001','01111','00101','01001','10001'],
  ];

  function lampPower(index, side, time) {
    if (index < 0 || index === 7 || (index === 4 && side > 0) || (index === 10 && side < 0)) return 0;
    if ((index === 2 && side < 0) || (index === 5 && side > 0) || (index === 12 && side < 0)) {
      const phase = ((time * .94 + index * .57) % 1 + 1) % 1;
      const dip = Math.max(0, 1 - Math.abs(phase - .23) / .082, 1 - Math.abs(phase - .39) / .038);
      return clamp(1 - .97 * dip + Math.sin(time * 21.3 + index) * .026);
    }
    return .94 + Math.sin(time * 3.2 + index * .9 + side) * .025;
  }

  function lightAt(platform, x, z, time) {
    const along = (z - platform.z - lampOffset) / lampSpacing;
    const closest = Math.round(along);
    const forward = ((along - closest) * lampSpacing / 33) ** 2;
    let light = .016;
    for (const side of [-1, 1]) {
      const across = ((side * 43 - x) / 61) ** 2;
      const edge = clamp((Math.sqrt(forward + across) - .16) / .84);
      const pool = 1 - edge * edge * (3 - 2 * edge);
      light += lampPower(closest, side, time) * pool;
    }
    return clamp(light);
  }

  function shade(color, light) {
    const step = Math.round(20 * clamp(light));
    const key = color + step;
    if (!litColors.has(key)) {
      const power = step / 20;
      const gain = .14 + 1.29 * power;
      const r = Math.round(parseInt(color.slice(1,3), 16) * gain + 27 * power);
      const g = Math.round(parseInt(color.slice(3,5), 16) * gain + 18 * power);
      const b = Math.round(parseInt(color.slice(5,7), 16) * gain + 5 + 2 * power);
      litColors.set(key, `rgb(${r},${g},${b})`);
    }
    return litColors.get(key);
  }

  function shadeAlong(ctx, color, from, to, light, horizontal = false) {
    const [a, mid, b] = light;
    const axis = horizontal ? 0 : 1;
    if (Math.abs(to[axis] - from[axis]) < 1.8 || Math.max(a, mid, b) - Math.min(a, mid, b) < .07) {
      return shade(color, mid);
    }
    const gradient = horizontal ? ctx.createLinearGradient(from[0], 0, to[0], 0)
      : ctx.createLinearGradient(0, from[1], 0, to[1]);
    gradient.addColorStop(0, shade(color, a));
    gradient.addColorStop(.5, shade(color, mid));
    gradient.addColorStop(1, shade(color, b));
    return gradient;
  }

  function face(ctx, color, points) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (const [i, [x, y]] of points.entries()) {
      if (i === 0) ctx.moveTo(Math.round(x), Math.round(y));
      else ctx.lineTo(Math.round(x), Math.round(y));
    }
    ctx.closePath();
    ctx.fill();
  }

  function slab(ctx, project, color, x0, x1, y, near, far) {
    if (near >= far) return;
    face(ctx, color, [project(x0,y,near), project(x1,y,near), project(x1,y,far), project(x0,y,far)]);
  }

  function sideFace(ctx, project, color, x, low, high, near, far) {
    if (near >= far) return;
    face(ctx, color, [project(x,low,near), project(x,low,far), project(x,high,far), project(x,high,near)]);
  }

  function endFace(ctx, project, color, z, left, right, low, high) {
    face(ctx, color, [project(left,low,z), project(right,low,z), project(right,high,z), project(left,high,z)]);
  }

  function section(origin, from, to, length, draw) {
    for (let i = Math.ceil((to - origin) / length) - 1; origin + (i + 1) * length > from; i--) {
      const z = origin + i * length;
      draw(Math.max(from, z), Math.min(to, z + length), i, z);
    }
  }

  function hall(ctx, view, p, platform, near, far, time) {
    const start = platform.z;
    const ceilingTones = ['#26293b','#2d3144','#303446'];
    const concrete = ['#575966','#62636e','#6b6b72','#5b606b'];
    const paving = ['#464759','#494957','#4c4a59'];
    const ballast = ['#242638','#2b2b3d','#303043'];
    const stagger = (i,j) => ((Math.imul(i + 11, 2654435761) ^ Math.imul(j + 17, 1376312589)) >>> 5) % 12;

    if (far < platform.end) endFace(ctx, p, '#151927', far, -tunnelWall, tunnelWall, -12, roof);
    section(start, near, far, 14, (n, f, i, z) => {
      const scale = view.scaleAt(n);
      const palette = i % 3;
      const mid = (n + f) * .5;
      const power = (x, z = mid) => lightAt(platform, x, z, time);
      const roofLevels = [n, mid, f].map(z => (power(-43, z) + power(43, z)) * .45);
      const roofLight = roofLevels[1];
      const ceilingTone = shadeAlong(ctx, ceilingTones[palette], p(0,roof,n), p(0,roof,f), roofLevels);
      slab(ctx, p, ceilingTone, -tunnelWall, tunnelWall, roof, n, f + .1);
      slab(ctx, p, shade('#292b41', roofLight), -tunnelWall, tunnelWall, roof - .2, n, Math.min(n + .5,f));
      for (const x of [-119,-91,-67,-28,28,67,91,119]) {
        slab(ctx, p, shade('#424359', roofLight), x - .34, x + .34, roof - .3, n, f);
      }

      slab(ctx, p, shade('#242639', power(0) * .78), -halfPlatform, halfPlatform, 0, n, f + .1);
      for (let j = 0; j < 8; j++) {
        const x = -56 + j * 14;
        const tile = stagger(i,j);
        const light = power(x + 7);
        const end = Math.min(f,z + 13.6);
        const levels = [power(x + 7, n), light, power(x + 7, end)];
        const tone = shadeAlong(ctx, paving[tile % 3], p(0,0,n), p(0,0,end), levels);
        slab(ctx, p, tone, x + .37, x + 13.82, .02, n, end);
        if (scale > .65 && tile % 3 !== 2) {
          const a = Math.min(f, n + 4 + tile * .32);
          slab(ctx, p, shade(tile < 5 ? '#5d5a67' : '#37384d', light),
            x + 2.5, x + 4 + tile * .39, .03, a, Math.min(f,a + .55));
        }
      }

      for (const side of [-1,1]) {
        const light = power(side * 53);
        const wallLight = light * .71;
        const gap = side < 0 ? [-tunnelWall,-halfPlatform] : [halfPlatform,tunnelWall];
        slab(ctx, p, shade(ballast[palette], wallLight), ...gap, -10.6, n, f + .1);
        const kerb = side * halfPlatform;
        sideFace(ctx, p, shade('#44495d', light * .7), kerb, -10.6, 0, n, f + .1);
        sideFace(ctx, p, shade('#252839', light * .7), kerb + side * .06, -4.4, -1.7, n, f + .1);
        const a = Math.min(kerb, side * (halfPlatform - 6));
        slab(ctx, p, shade('#888079', .06 + light * .86), a, a + 6, .07, n, f + .1);
        const edgeLevels = [n, mid, f].map(z => .095 + power(side * 53, z) * .89);
        const edgeTone = shadeAlong(ctx, '#bd9f70', p(0,0,n), p(0,0,f), edgeLevels);
        slab(ctx, p, edgeTone, a + 1.1, a + 4.9, .09, n, f + .1);
        if (scale > .53) {
          for (let tick = z + 1; tick < f; tick += 4) {
            if (tick >= n) slab(ctx, p, shade('#e1be7e', .095 + light * .89), a + 1.9, a + 4.1, .12, tick, tick + .62);
          }
        }

        const x = side * (tunnelWall - .2);
        const wallLevels = [n, mid, f].map(z => power(side * 53, z) * .71);
        const wallFrom = p(x, 0, n);
        const wallTo = p(x, 0, f);
        const wallTone = color => shadeAlong(ctx, color, wallFrom, wallTo, wallLevels, true);
        sideFace(ctx, p, wallTone('#383b4c'), x, -10.6, roof, n, f + .12);
        sideFace(ctx, p, wallTone('#303449'), x - side * .04, 0, 13, n, f + .12);
        for (let row = 0; row < 7; row++) {
          const low = 13 + row * 7.2;
          const variation = stagger(i, row + side * 4);
          const tone = row === 2 ? ['#6b4b50','#755457','#5d454f','#714e55'] : concrete;
          sideFace(ctx, p, wallTone(tone[variation % 4]), x - side * .10, low + .30, low + 6.96, n, Math.min(f,z + 13.59));
          if (scale > .73) {
            sideFace(ctx, p, wallTone(row === 2 ? '#8a6668' : '#81818a'),
              x - side * .13, low + 6.6, low + 6.96, n, Math.min(f,z + 13.57));
          }
        }

        const railX = side * 111;
        slab(ctx, p, shade('#64524c', wallLight), railX - 20, railX + 20, -9.9, n, Math.min(f, z + 3.05));
        slab(ctx, p, shade('#323041', wallLight), railX - 20, railX + 20, -9.8, n, Math.min(f, z + 1.15));
        for (const rail of [railX - 13, railX + 13]) {
          slab(ctx, p, '#141827', rail - 1.52, rail + 1.52, -9.35, n, f + .09);
          slab(ctx, p, shade('#9299a7', .11 + wallLight), rail - .81, rail + .48, -8.65, n, f + .09);
          slab(ctx, p, shade('#5e6277', .075 + wallLight), rail + .32, rail + .95, -8.65, n, f + .09);
        }
      }
    });

    section(start + 24, near, far, lampSpacing, (n, f, i,z) => {
      if (i < 0 || z + 6 < n || z + 14 > f) return;
      const beamLight = (lampPower(i, -1, time) + lampPower(i, 1, time)) * .39;
      slab(ctx, p, shade('#303449', beamLight), -tunnelWall,tunnelWall, roof-2, Math.max(n,z), z+5.9);
      endFace(ctx, p, shade('#4d4d62', beamLight), Math.max(n,z), -tunnelWall,tunnelWall,roof-2,roof);
      for (const side of [-1, 1]) {
        const lampX = side * 43;
        const power = lampPower(i, side, time);
        slab(ctx, p, shade('#303549', power * .7), lampX-16,lampX+16,roof-1.6,z+6,z+15.2);
        slab(ctx, p, shade('#999085', power * .68), lampX-15,lampX+15,roof-1.45,z+6.6,z+14.8);
        slab(ctx, p, shade('#e2d5b2', power), lampX-13,lampX+13,roof-1.51,z+7.7,z+13.6);
        if (power > .12) {
          const [sx,sy] = p(lampX, roof - 2, z + 10.6);
          const radius = Math.max(3, 21 * view.scaleAt(z + 10.6));
          const halo = ctx.createRadialGradient(sx, sy, 0, sx, sy, radius);
          halo.addColorStop(0, `rgba(255,221,157,${power * .27})`);
          halo.addColorStop(.42, `rgba(255,193,118,${power * .10})`);
          halo.addColorStop(1, '#ffc47d00');
          ctx.fillStyle = halo;
          ctx.fillRect(sx - radius, sy - radius, radius * 2, radius * 2);
        }
      }
    });
  }

  function stationNames(ctx, view, p, platform) {
    const wall = -tunnelWall + .3;
    for (const start of [platform.z + 158, platform.z + 626]) {
      const end = start + 96;
      if (end < view.distance + 9 || start > view.distance + 320) continue;
      const from = Math.max(start, view.distance + 2);
      const panel = (color, low, high, n, f) =>
        sideFace(ctx, p, color, wall, low, high, Math.max(n,from), f);
      panel('#202c40', 29, 49, start, end);
      panel('#8b807a', 30.1, 48, start + 1.5, end - 1.5);
      panel('#334353', 31, 47.15, start + 3, end - 3);
      panel('#785e60', 30.7, 31.7, start + 6, end - 6);
      for (let i = 0; i < nameplate.length; i++) {
        const base = start + 11 + i * 12.5;
        for (const [row, pixels] of nameplate[i].entries()) {
          for (let column = 0; column < pixels.length; column++) {
            if (pixels[column] === '0') continue;
            const z = base + column * 2.13;
            const y = 44.65 - row * 1.69;
            panel('#e1cda8', y - 1.76, y, z, z + 2.2);
          }
        }
      }
    }
  }

  function columns(ctx, view, p, platform, queue, time) {
    const riderZ = view.distance + playerDepth;
    function pier(n, f, height, half, cap, anchored) {
      const x = view.offsetAt(n) < 0 ? half : -half;
      const light = lightAt(platform, x, (n + f) * .5, time);
      const frontLight = lightAt(platform, 0, n, time);
      sideFace(ctx, p, shade(x > 0 ? '#595b6a' : '#4b4d60', light), x, 0, height, n, f);
      sideFace(ctx, p, shade('#34384d', light), -x, 0, height, n, f);
      sideFace(ctx, p, shade('#3e4655', light), x, 0, 5, n, f);
      sideFace(ctx, p, shade('#777a81', light), x, height - 2.6, height, n, f);
      slab(ctx, p, shade(cap, light), -half, half, height, n, f);
      if (!anchored) return;
      endFace(ctx, p, shade('#70707c', frontLight), n, -half, half, 0, height);
      endFace(ctx, p, shade('#424752', frontLight), n - .02, -half, half, 0, 5.4);
      endFace(ctx, p, shade('#86858c', frontLight), n - .03, -half + .45, -half + 1.65, 5.4, height);
      endFace(ctx, p, shade('#515266', frontLight), n - .03, half - 1.6, half - .45, 5.4, height);
      for (let y = 9; y + 3 < height; y += 14) {
        endFace(ctx, p, shade('#626373', frontLight), n - .04, -half + 2, half - 2, y, y + .30);
        endFace(ctx, p, shade('#777781', frontLight), n - .04, -half + 3.4, -half + 6.7, y + 3, y + 3.6);
      }
    }
    for (const block of platform.columns) {
      const clip = view.distance - 24;
      const n = Math.max(block.startZ, clip);
      const f = block.endZ;
      if (n >= f || n > view.distance + 470) continue;
      slab(ctx,p,'#22253668',-11.9,11.9,.05,n,f);
      const widths = [[block.startZ,block.startZ + 19,roof - .5,9.3,'#939197'],
        [block.startZ + 19,block.endZ - 19,28,7.8,'#85858c'],
        [block.endZ - 19,block.endZ,roof - .5,9.3,'#939197']];
      for (const [begin,end,top,half,tone] of widths) {
        const opacity = Math.max(0, Math.min(1, (end - riderZ + 6) / 9));
        if (end <= clip || !opacity) continue;
        const from = Math.max(n,begin);
        queue(Math.max(view.distance + .1, from), () => {
          ctx.save();
          ctx.globalAlpha = opacity;
          pier(from,end,top,half,tone,from===begin);
          ctx.restore();
        });
      }
    }
  }

  function rollingStock(ctx, view, project, platform, queue, time, {
    track = 111, halfWidth = 23.5, illumination = lightAt, shaft = false, offset = null,
  } = {}) {
    for (const train of platform.trains) {
      const { side, direction, z, cars = trainCars } = train;
      const p = offset && train.curve !== undefined
        ? (x, y, depth) => project(x + offset(train, depth), y, depth) : project;
      const center = track * side;
      const inner = center - halfWidth * side;
      const outer = center + halfWidth * side;
      const left = Math.min(inner,outer);
      const right = Math.max(inner,outer);
      const blue = side < 0 ? '#315b72' : '#365f77';
      const waist = side < 0 ? '#36697e' : '#407286';
      const window = '#c9bd97';
      const darkGlass = '#404a57';
      for (let car = 0; car < cars; car++) {
        const a = z - direction * car * (trainLength + trainGap);
        const b = a - direction * trainLength;
        const low = Math.min(a,b);
        const high = Math.max(a,b);
        const n = Math.max(low, platform.z, view.distance - 23);
        const f = Math.min(high, train.end ?? Infinity, platform.end ?? Infinity, view.distance + 490);
        if (n >= f) continue;
        queue(Math.max(view.distance + .11,n), () => {
          const local = illumination(platform, shaft ? center : side * 57, (n + f) * .5, time);
          const light = shaft ? .21 + local * .68 : .30 + local * .62;
          slab(ctx,p,'#141a29',left-3,right+3,-9.6,n,f);
          slab(ctx,p,shade('#707785',light),left+.8,right-.8,34.8,n,f);
          const rim = shaft ? .25 : 3;
          slab(ctx,p,shade('#898b92',light),left+rim,right-rim,35.6,n,f);
          if (shaft) {
            for (const x of [center-12, center+11]) {
              slab(ctx,p,shade('#4f555e',light),x,x+1.15,35.61,n,f);
            }
            for (let seam = low + 9; seam < high - 4; seam += 13) {
              slab(ctx,p,shade('#646b78',light),left+3,right-3,35.62,Math.max(n,seam),Math.min(f,seam+.63));
            }
          }
          sideFace(ctx,p,shade('#434657',light),outer,-8.7,34.5,n,f);
          sideFace(ctx,p,shade(blue,light),inner,-3.3,34.5,n,f);
          sideFace(ctx,p,shade('#202d3f',light),inner,-8.6,-2,n,f);
          sideFace(ctx,p,shade(waist,light),inner,6.8,16,n,f);
          sideFace(ctx,p,shade('#7c8791',light),inner,32.4,34.4,n,f);
          sideFace(ctx,p,shade('#b1aa8d',light),inner,14,15.2,n,f);
          for (let pane = 0; pane < 6; pane++) {
            const frameZ = low + 3 + pane * 9.2;
            const s = Math.max(n,frameZ);
            const e = Math.min(f,frameZ+6.6);
            if (s >= e) continue;
            sideFace(ctx,p,'#1c2938',inner,18.3,30.7,s,e);
            sideFace(ctx,p,shaft ? shade(pane % 4 === 2 ? darkGlass : window, .16 + .40 * local)
              : pane % 4 === 2 ? darkGlass : window,inner,19,29.9,
              Math.max(s,frameZ+.65),Math.min(e,frameZ+5.95));
            if (pane % 4 !== 2 && frameZ + 4.8 < e && frameZ + 2.25 > s) {
              sideFace(ctx,p,'#69666b',inner,19,22.5,frameZ+2.25,frameZ+4.8);
              sideFace(ctx,p,'#53505a',inner,22.5,24.8,frameZ+3,frameZ+4.25);
            }
            if (pane % 2 === 0 && frameZ + 7.75 < f) {
              sideFace(ctx,p,'#243b4c',inner,0,31,frameZ+7.35,frameZ+7.75);
            }
          }
          if (n !== low) return;
          const head = car === 0 && direction < 0;
          const tail = car === cars - 1 && direction > 0;
          endFace(ctx,p,shade('#283646',light),n,left,right,-6,32.4);
          endFace(ctx,p,shade(blue,light),n-.03,left+.85,right-.85,1.6,31.9);
          endFace(ctx,p,shade('#6693a2',light),n-.04,left+1.6,right-1.3,4,5.25);
          face(ctx,'#72808a',[p(left,31.7,n),p(right,31.7,n),
            p(right-3.1,35.6,n+.68),p(left+3.1,35.6,n+.68)]);
          for (const x of [center-12,center+12]) {
            endFace(ctx,p,'#1c2b3c',n-.05,x-8,x+8,18,30);
            endFace(ctx,p,head ? '#80929a' : '#555f67',n-.06,x-7.1,x+7.1,19.1,29);
            endFace(ctx,p,'#afb4ae',n-.065,x-7.1,x+7.1,27.75,28.6);
          }
          if (!head && !tail) return;
          for (const x of [left+6,right-6]) {
            endFace(ctx,p,head ? '#f0d998' : '#d95865',n-.07,x-2.7,x+2.7,8,11.8);
            endFace(ctx,p,head ? '#fff1be' : '#ff8682',n-.08,x-1.5,x+1.5,9.4,11.3);
          }
        });
      }
    }
  }

  function draw(ctx, view, metro, queue, time) {
    const platform = metro.platform;
    if (platform.z > view.distance + 540) return;
    const floor = metroFloor(platform.z, metro);
    const p = (x,y,z) => view.project(x, floor + y, z);
    const near = Math.max(platform.z, view.distance - 27);
    const far = Math.min(platform.end, Math.max(platform.z + 190, view.distance + 370));
    if (near >= far) return;
    hall(ctx, view, p, platform, near, far, time);
    stationNames(ctx, view, p, platform);
    columns(ctx, view, p, platform, queue, time);
    rollingStock(ctx, view, p, platform, queue, time);
  }

  window.Level4MetroPlatformScene = { draw, lightAt, rollingStock };
})();
