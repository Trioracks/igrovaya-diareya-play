(function (root) {
  "use strict";

  const imageFiles = {
    pumpkinRider: "pumpkin-rider.png",
    pumpkinSmall: "pumpkin-lantern.png",
    pumpkinGiant: "pumpkin-great-lantern.png",
    pumpkinFlames: "pumpkin-flames.png",
    pumpkinSmoke: "pumpkin-smoke.png",
  };
  const { streetHeight, objectDistance, SPEED } = root.RunnerCore;
  const { round, sin, cos, floor, PI } = Math;
  const mix = (a, b, amount) => a + (b - a) * amount;
  const unit = n => Math.min(1, Math.max(0, n));
  const phase = (time, from, to) => unit((time - from) / (to - from));
  const mod = (n, m) => ((n % m) + m) % m;

  function create(ctx, art) {
    function block(x, y, w, h, color) {
      ctx.fillStyle = color;
      ctx.fillRect(round(x), round(y), round(w), round(h));
    }

    function pixelLine(x1, y1, x2, y2, color, weight = 1) {
      const dx = Math.abs(x2 - x1), dy = Math.abs(y2 - y1);
      const steps = Math.max(1, round(Math.max(dx, dy)));
      const left = round(Math.min(x1, x2)), top = round(Math.min(y1, y2));
      const width = round(Math.max(x1, x2)) - left;
      const height = round(Math.max(y1, y2)) - top;
      ctx.fillStyle = color;
      // An opaque, contiguous row or column can be drawn as a single rectangle.
      if (ctx.globalAlpha === 1 && (height === 0 && dx <= steps || width === 0 && dy <= steps)) {
        ctx.fillRect(left, top, width + weight, height + weight);
        return;
      }
      for (let i = 0; i <= steps; i++) {
        ctx.fillRect(round(mix(x1, x2, i / steps)), round(mix(y1, y2, i / steps)), weight, weight);
      }
    }

    function smoke(x, bottom, width, palette, flip) {
      const h = round(width * 28 / 36);
      const left = -round(width / 2), w = round(width);
      if (!flip) {
        ctx.drawImage(art.pumpkinSmoke, palette * 36, 0, 36, 28, round(x) + left, round(bottom) - h, w, h);
        return;
      }
      ctx.save();
      ctx.translate(round(x), round(bottom));
      ctx.scale(-1, 1);
      ctx.drawImage(art.pumpkinSmoke, palette * 36, 0, 36, 28, left, -h, w, h);
      ctx.restore();
    }

    function flame(x, bottom, width, height, time, seed) {
      const frame = mod(floor(time * 10) + seed, 6);
      ctx.drawImage(art.pumpkinFlames, frame * 32, 0, 32, 32,
        round(x - width / 2), round(bottom - height), round(width), round(height));
    }

    // Closed cycle of rising billows, small at the vent, broad and dark at the top.
    function chimneySmoke(x, bottom, time, seed, size) {
      const alpha = ctx.globalAlpha;
      const cycle = mod(time * .82 + seed * .19, 1);
      for (let i = 3; i >= 0; i--) {
        const p = (i + cycle) / 4;
        ctx.globalAlpha = unit((1 - p) * 7);
        smoke(x + (p * p * 30 + sin(p * 7 + seed) * 2) * size, bottom - p * 43 * size,
          (12 + p * 36) * size, i === 0 ? 1 : 0, (seed + i) % 2);
      }
      ctx.globalAlpha = alpha;
    }

    // These are roof coordinates on the repeating city-middle.png strip used by citySky.
    const distantRoofs = [[77,86], [168,75], [252,107], [345,94]];
    function backdrop(state, chart, actorX) {
      const t = state.time;
      const offset = mod(round((root.ChorusScenes.sceneryTime(t) * SPEED - actorX + root.RunnerCore.HERO_X) * .5), 384);
      ctx.save();
      block(-5, 0, 394, 216, "rgba(105,46,44,.44)");
      block(-5, 75, 394, 116, "rgba(145,63,44,.11)");
      for (const [roofX, roofY] of distantRoofs) {
        for (const shift of [0,384]) {
          const x = roofX - offset + shift, y = roofY - 31;
          if (x < -42 || x > 411) continue;
          chimneySmoke(x + 1, y, t, roofX, .66);
          ctx.globalAlpha = .82;
          flame(x - 4, y, 9, 13, t, roofX);
          flame(x + 3, y, 13, 20, t, roofX + 2);
          ctx.globalAlpha = 1;
          block(x - 9, y, 19, 1, "#775248");
        }
      }
      ctx.restore();
    }

    // Section of roof that collapsed. Cutting it out before the wall is painted reveals
    // the moving city behind it. These same ledges carry highlights and reinforcement.
    function brokenRoof(number, kind) {
      const left = mod(number, 2) ? 73 : 12;
      const deep = kind === 0 ? 17 : kind === 2 ? 14 : 8;
      return [[left,0],[left+4,0],[left+4,3],[left+11,3],[left+11,7],
        [left+15,7],[left+15,deep],[left+24,deep],[left+24,deep-4],
        [left+30,deep-4],[left+30,5],[left+38,5],[left+38,0]];
    }

    function clipFacade(x, number, kind, top) {
      const edge = brokenRoof(number, kind);
      ctx.beginPath();
      ctx.rect(-512,-256,1408,768);
      ctx.moveTo(round(x + edge[0][0]), top - 2);
      for (const [dx,dy] of edge) ctx.lineTo(round(x + dx), top + dy);
      ctx.lineTo(round(x + edge[edge.length - 1][0]), top - 2);
      ctx.closePath();
      ctx.clip("evenodd");
    }

    function breach(x, y, seed) {
      // Exposed floor slabs, a sheared column, bent reinforcing bar and a masonry crack.
      const rows = [[6,16],[4,22],[1,26],[2,23],[0,19],[4,18],[7,10]];
      for (let i = 0; i < rows.length; i++) {
        const [left, width] = rows[i];
        block(x + left - 1, y + i * 3, width + 2, 3, "#83685c");
        block(x + left, y + i * 3, width, 3, i < 4 ? "#332e39" : "#3b3340");
      }
      block(x + 2, y + 9, 8, 2, "#a18872");
      block(x + 20, y + 8, 6, 2, "#a18872");
      pixelLine(x + 12, y + 1, x + 12, y + 6, "#ac8263");
      pixelLine(x + 12, y + 6, x + 15, y + 8, "#90614f");
      pixelLine(x + 4, y + 12, x + 12, y + 14, "#77574f");
      const tip = seed % 2 ? -4 : 7;
      pixelLine(x + 18, y + 16, x + 23, y + 21, "#453940");
      pixelLine(x + 23, y + 21, x + 21, y + 24, "#453940");
      pixelLine(x + 21, y + 24, x + 21 + tip, y + 32, "#453940");
    }

    function windowFire(x, y, w, h, t, seed) {
      block(x - 2, y - 2, w + 4, h + 4, "rgba(182,83,51,.38)");
      block(x, y, w, h, "#6c3939");
      block(x + 1, y + 2, w - 2, h - 3, "#a65137");
      flame(x + w * .41, y + h - 1, w * .8, h * .90, t, seed);
      flame(x + w * .72, y + h - 1, w * .52, h * 1.22, t, seed + 3);
      block(x + w * .53, y, 1, h, "#603c37");
      block(x - 1, y + h - 1, w + 2, 2, "#926652");
    }

    // Local coordinates match courtyardBlock, including its fixed elevation for this pass.
    function facade(x, number, time, kind, top) {
      if (x < -155 || x > 400) return;
      const seed = mod(number, 15);
      ctx.save();
      ctx.translate(round(x), 0);
      ctx.save();
      clipFacade(0, number, kind, top);
      block(5, top, 117, 171 - top, "rgba(155,69,45,.28)");
      ctx.restore();
      const edge = brokenRoof(number, kind);
      for (let i = 1; i < edge.length; i++) {
        const [a,b] = edge[i - 1], [c,d] = edge[i];
        pixelLine(a,top+b,c,top+d,i % 2 ? "#b38b6a" : "#705c55");
      }
      const gap = edge[0][0];
      pixelLine(gap + 10, top + 6, gap + 18, top + 9, "#665054", 2);
      pixelLine(gap + 23, top + edge[6][1], gap + 20, top + 4, "#77594e");
      const roofX = mod(number, 2) ? 22 + seed % 5 * 4 : 64 + seed % 5 * 5;
      chimneySmoke(roofX + 2, top - 2, time, seed, .76 + seed % 3 * .12);
      flame(roofX - 9, top + 1, 16, 16 + seed % 3 * 4, time, seed);
      flame(roofX + 1, top + 1, 21, 23 + seed % 4 * 3, time, seed + 1);
      flame(roofX + 11, top + 1, 11, 14 + seed % 4, time, seed + 4);
      block(roofX - 18, top, 39, 2, "#a06149");
      // A snapped roof beam silhouettes the fire and breaks the intact roofline.
      pixelLine(roofX - 12, top - 9, roofX + 2, top - 1, "#413740", 2);
      block(roofX - 12, top - 8, 2, 8, "#493b40");
      if (kind === 0) {
        const columns = [16,44,73,96];
        const col = mod(number, 2) ? seed % 2 : 2 + seed % 2;
        windowFire(columns[col], top + 9, 15, 13, time, seed);
        windowFire(columns[(col + 2) % 4], top + 28, 15, 13, time, seed + 1);
        breach(gap + 7, top + 21, seed);
      } else if (kind === 1) {
        const displayX = mod(number, 3) === 1 ? 69 : 16;
        windowFire(displayX, 140, 25, 17, time, seed);
        breach(85, top + 9, seed);
      } else if (kind === 2) {
        breach(59, 134, seed);
        windowFire(18, 143, 32, 20, time, seed);
      } else {
        breach(68, top + 9, seed);
      }
      ctx.restore();
    }

    function runnerFloor(chart, t, actorX, x) {
      return streetHeight(chart.terrain, t + (x - actorX) / SPEED);
    }

    function roadBreakRim({span, left, right}, time) {
      const rimLight = time - span.openAt < .32 ? "#d8a87a" : "#ab9989";
      const jagged = [[0,0],[.13,0],[.19,3],[.29,1],[.37,2],[.44,-1],
        [.58,-1],[.65,3],[.72,3],[.81,0],[.93,2],[1,0]];
      for (const [edge, side] of [[left,-1], [right,1]]) {
        const [[backX,backY],[frontX,frontY]] = edge;
        const point = (p, width = 0) => [mix(backX, frontX, p) + side * width, mix(backY, frontY, p)];
        for (let i = 1; i < jagged.length; i++) {
          const [x0, y0] = point(...jagged[i - 1]);
          const [x1, y1] = point(...jagged[i]);
          pixelLine(x0, y0, x1, y1, "#282532", 2);
          pixelLine(x0 + side, y0, x1 + side, y1, rimLight);
        }
        const [curbX, curbY] = point(.57, 1);
        pixelLine(curbX, curbY, curbX + side * 6, curbY + 1, "#32303a");
        pixelLine(curbX + side * 6, curbY + 1, curbX + side * 12, curbY - 2, "#32303a");
        block(curbX + side * 6, curbY + 2, 4, 1, rimLight);
        pixelLine(frontX, frontY, frontX - side * 5, frontY + 19, "#57505a", 2);
        for (let i = 1; i <= 3; i++) {
          block(frontX - side * (i + 1) - 2, frontY + i * 4, 5, 1, "#6e605d");
        }
      }
    }

    function riderAt(t, scene) {
      const lift = phase(t, scene.giant, scene.giant + .53);
      return {
        x: 259 + 16 * sin((t - scene.city) * 1.46) - lift * 12,
        y: 22 + 5 * sin((t - scene.city) * 2.2) - lift * 6,
      };
    }

    // Feet of the held sprite sit against the fingers. This same anchor starts the throw.
    function hand(t, scene, bomb) {
      const rider = riderAt(t, scene);
      return bomb.giant
        ? { x: rider.x - 9, y: rider.y + 60 }
        : { x: rider.x + 13, y: rider.y + 24 };
    }

    function rider(time, scene, bombs) {
      const at = riderAt(time, scene);
      const held = bombs.some(b => time >= b.appear && time < b.throwAt);
      const thrown = bombs.some(b => time >= b.throwAt && time < b.throwAt + .23);
      const laughing = bombs.some(b => time >= b.time && time < b.time + .36);
      const pose = held ? 1 : thrown ? 2 : laughing ? 3 : 0;
      // An S-shaped trail attached to the bottom of the coat. The curl unfurls into puffs.
      for (let j = 7; j >= 0; j--) {
        const u = (j + mod(time * 2.3, 1)) / 8;
        const x = at.x + 48 + 81 * u;
        const y = at.y + 51 - u * 37 + 7 * sin(u * 8 + time * 3.2);
        ctx.save();
        ctx.globalAlpha = .98 * unit((1 - u) * 3.4);
        smoke(x, y, 13 + 21 * sin(PI * u), 2, j % 2);
        ctx.restore();
      }
      const laughBob = pose === 3 ? floor(time * 13) % 2 * 2 : 0;
      ctx.drawImage(art.pumpkinRider, pose * 76, 0, 76, 60, round(at.x), round(at.y - laughBob), 76, 60);
    }

    function lantern(x, y, giant, t, size = 1) {
      const sprite = giant ? art.pumpkinGiant : art.pumpkinSmall;
      const w = round(sprite.width * size), h = round(sprite.height * size);
      ctx.drawImage(sprite, round(x - w / 2), round(y - h), w, h);
      const sparkX = x + (giant ? 7 : 3) * size + sin(t * 16);
      const sparkY = y - h - (giant ? 8 : 4) * size;
      pixelLine(x + 1, y - h + 1, sparkX, sparkY, "#bf8e54", giant ? 2 : 1);
      const reach = (giant ? 3 : 1) + floor(t * 12) % 2;
      block(sparkX - reach, sparkY, reach * 2 + 1, 1, "#ffd36b");
      block(sparkX, sparkY - reach, 1, reach * 2 + 1, "#fff4c1");
      if (giant) {
        block(sparkX - 4, sparkY - 4, 2, 1, "#ed944b");
        block(sparkX + 4, sparkY + 3, 2, 1, "#ed944b");
      }
    }

    function bombTarget(bomb, time, chart, actorX) {
      const offset = bomb.gap
        ? ((bomb.gap.start + bomb.gap.end) / 2 - time) * SPEED
        : objectDistance(bomb, time);
      const x = actorX + offset;
      return {x, y: runnerFloor(chart, time, actorX, x)};
    }

    function bombPosition(bomb, t, chart, actorX) {
      const scene = chart.foundry;
      if (t < bomb.throwAt) return hand(t, scene, bomb);
      if (t >= bomb.land) return bombTarget(bomb, t, chart, actorX);
      const target = bombTarget(bomb, bomb.land, chart, actorX);
      const start = hand(bomb.throwAt, scene, bomb);
      const u = phase(t, bomb.throwAt, bomb.land);
      const arc = bomb.giant ? 50 : bomb.gap ? 54 : 38;
      return {
        x: mix(start.x, target.x, u),
        y: mix(start.y, target.y, u) - arc * 4 * u * (1 - u),
      };
    }

    function lanterns(time, chart, actorX, bombs) {
      for (const b of bombs) {
        if (time < b.appear || time >= b.time) continue;
        const at = bombPosition(b, time, chart, actorX);
        if (!b.giant) {
          const {x, y} = bombTarget(b, time, chart, actorX);
          const bright = floor((b.time - time) * 12) % 3 !== 2;
          const color = bright ? "#e6af6b" : "#b17c59";
          const width = b.gap ? (b.gap.end - b.gap.start) * SPEED / 2 : 16;
          for (const side of [-1, 1]) {
            const edge = x + side * width;
            const weight = b.gap && time >= b.land ? 2 : 1;
            pixelLine(edge, y + 3, edge - side * 5, y + 3, color, weight);
            pixelLine(edge, y + 3, edge + side * 2, y - 1, color, weight);
          }
        }
        if (time > b.throwAt && time < b.land) {
          for (let i = 1; i <= 3; i++) {
            const prev = bombPosition(b, Math.max(b.throwAt, time - i * .027), chart, actorX);
            const h = b.giant ? 56 : 21;
            block(prev.x + 5, prev.y - h - 1 + i % 2, 3 - i * .45, 1, i === 1 ? "#ffc966" : "#b87c53");
          }
        }
        const grow = b.giant ? .47 + .53 * phase(time, b.appear, b.appear + .14) : 1;
        lantern(at.x, at.y, b.giant, time, grow);
      }
    }

    function ordinaryBlast(b, time, chart, actorX) {
      const e = time - b.time;
      const {x, y} = bombTarget(b, time, chart, actorX);
      const p = unit(e / b.blastDuration);
      if (p < 1) {
        const fr = Math.min(9, floor(p * 10));
        ctx.drawImage(art.jungleExplosion, fr * 128, 0, 128, 80, round(x - 23), round(y - 29), 46, 29);
      }
      if (p > .46) {
        ctx.save();
        ctx.globalAlpha = unit((b.end - time) / .12);
        smoke(x + 3 + e * 8, y - e * 18, 10 + e * 20, 1, false);
        ctx.restore();
      }
    }

    function roadBlast(bomb, time, chart, actorX) {
      const age = time - bomb.time;
      const {x, y} = bombTarget(bomb, time, chart, actorX);
      if (age < .24) {
        const frame = floor(age / .04);
        ctx.drawImage(art.jungleExplosion, frame * 128, 0, 128, 80,
          round(x - 21), round(y - 34), 42, 34);
      }
      ctx.save();
      ctx.globalAlpha = unit((bomb.end - time) / .20);
      for (let i = -1; i <= 1; i++) {
        smoke(x + i * (6 + age * 32), y + 5 - age * (42 + i * 9),
          11 + age * 56, 1, i < 0);
      }
      for (let i = 0; i < 14; i++) {
        const side = i % 2 ? 1 : -1;
        const dx = side * (2 + i % 5 * 3 + age * (24 + (i * 19) % 71));
        const dy = age * (385 * age - 126 - (i * 43) % 156);
        if (dy > 29) continue;
        const chunkX = x + dx, chunkY = y + dy;
        const width = 4 + (i * 3) % 10, height = 3 + i % 4;
        block(chunkX + 1, chunkY, width - 2, 2, i % 3 ? "#88828a" : "#b7a59a");
        block(chunkX, chunkY + 2, width, height, "#50505a");
        block(chunkX + side, chunkY + height, width - 1, 2, "#34323b");
      }
      ctx.restore();
    }

    function street(state, chart, actorX) {
      const time = state.time;
      const scene = chart.foundry;
      const bombs = [...scene.bombs, ...(scene.roadBombs ?? [])];
      for (let i = 0; i < 29; i++) {
        const x = mod(i * 103 - time * (21 + i % 9), 397) - 5;
        const y = mod(i * 59 + time * (12 + i % 8), 140) + 8;
        block(x, y, i % 5 === 0 ? 2 : 1, 1, i % 4 === 0 ? "#f2bc6d" : "#b08268");
      }
      rider(time, scene, bombs);
      lanterns(time, chart, actorX, bombs);
      for (const bomb of bombs) {
        if (bomb.giant || time < bomb.time || time >= bomb.end) continue;
        if (bomb.gap) roadBlast(bomb, time, chart, actorX);
        else ordinaryBlast(bomb, time, chart, actorX);
      }
    }

    function foreground(state, chart, actorX, reducedMotion = false) {
      const scene = chart.foundry;
      const b = scene.bombs.find(b => b.giant);
      if (!b || state.time < b.time || state.time > scene.end) return;
      const t = state.time;
      const p = phase(t, b.time, scene.end);
      const x = actorX, y = runnerFloor(chart, t, actorX, x);
      const radius = 14 + 190 * p;
      // A ground-hugging shock front, followed by hot rolling clouds on both sides.
      for (let i = -3; i <= 4; i++) {
        const cx = x + i * radius * .48;
        const plume = (1 - Math.abs(i) / 6) * radius;
        smoke(cx + 4, y + 7, 12 + plume, 1, i % 2);
        if (Math.abs(i) < 3) flame(cx, y + 3, 15 + plume * .7, 13 + plume * .85, t, i + 4);
      }
      const w = 32 + p * 283;
      const frame = Math.min(4, floor(p * 6));
      ctx.drawImage(art.jungleExplosion, frame * 128, 0, 128, 80,
        round(x - w / 2), round(y + 5 - w * .74), round(w), round(w * .74));
      // The face splits along the ribs before the white core consumes the shell.
      if (p < .56) {
        for (let i = 0; i < 4; i++) {
          const sx = [0,13,30,46][i], width = [13,17,16,16][i];
          const drift = (i - 1.5) * 64 * p;
          const rise = (i % 2 ? 53 : 79) * sin(p * PI);
          ctx.drawImage(art.pumpkinGiant, sx, 9, width, 39,
            round(x - 31 + sx + drift), round(y - 46 - rise), width, 39);
        }
      }
      if (p < .7) {
        for (let i = 0; i < 11; i++) {
          const angle = .10 + i * .29;
          const reach = (70 + i % 3 * 41) * Math.sin(Math.min(1, p * 3) * PI / 2);
          const dx = cos(angle) * reach, dy = -sin(angle) * reach;
          const tail = .38 + p * .62;
          pixelLine(x + dx * tail, y + dy * tail, x + dx, y + dy, "#ffd882");
        }
      }
      // Chunks have ballistic trajectories, separate from the camera impulse.
      for (let i = 0; i < 18; i++) {
        const a = .11 + (2.91 * i / 17);
        const reach = (75 + mod(i * 67, 169)) * p;
        const dx = -cos(a) * reach, dy = -sin(a) * reach + 48 * p * p;
        const color = i % 3 === 0 ? "#4d3d42" : "#b16541";
        block(x + dx, y + dy, 3 + i % 5, 2 + i % 4, color);
        block(x + dx, y + dy, 2 + i % 3, 1, "#efba70");
      }
      ctx.save();
      const flash = p < .15 ? .39 * (1 - p / .15) : unit((p - .48) / .52);
      ctx.globalAlpha = flash * (reducedMotion ? .30 : 1);
      block(-8, -8, 400, 232, "#fff6d6");
      ctx.restore();
    }
    return {backdrop, clipFacade, facade, roadBreakRim, street, foreground};
  }
  root.PumpkinCity = {create, imageFiles};
})(globalThis);
