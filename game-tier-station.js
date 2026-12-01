(function (root) {
  "use strict";

  const { HERO_X, SPEED, streetHeight } = root.RunnerCore;
  const W = 384, H = 216;
  const clamp = value => Math.max(0, Math.min(1, value));
  const strata = ["#51434b", "#393646", "#574a50", "#343541"];

  function create(ctx) {
    function poly(points, color) {
      ctx.fillStyle = color;
      ctx.beginPath();
      points.forEach(([x, y], i) => i ? ctx.lineTo(Math.round(x), Math.round(y)) : ctx.moveTo(Math.round(x), Math.round(y)));
      ctx.closePath();
      ctx.fill();
    }

    function surfaceCrack(time, chart, actorX) {
      const elapsed = time - chart.collapse.start;
      if (elapsed < -.42 || elapsed >= 0) return;
      const extent = clamp((elapsed + .42) / .32);
      const x = actorX - elapsed * SPEED, y = streetHeight(chart.terrain, chart.collapse.start);
      for (const sign of [-1, 1]) {
        ctx.save();
        ctx.translate(Math.round(x), y);
        ctx.scale(sign * extent, 1);
        poly([[0,1],[9,-4],[17,-2],[24,-9],[31,-8],[40,-13],[29,-5],[25,-6],[19,1],[10,-1],[2,4]], "#201f2b");
        poly([[11,-1],[18,1],[24,-6],[18,3]], "#a09284");
        poly([[20,-4],[18,-9],[11,-11],[17,-10],[17,-7]], "#36313b");
        ctx.restore();
      }
    }

    function chip(x, y, radius, angle, pavement) {
      ctx.save();
      ctx.translate(Math.round(x), Math.round(y));
      ctx.rotate(angle);
      const r = radius;
      poly([[-r,-r*.28],[-r*.45,-r*.73],[r*.64,-r*.6],[r,-r*.17],[r*.74,r*.43],[-r*.2,r*.72],[-r*.82,r*.38]], pavement ? "#454653" : "#77646a");
      poly([[-r,-r*.28],[-r*.45,-r*.73],[r*.64,-r*.6],[r,-r*.17],[r*.18,r*.04]], pavement ? "#85818a" : "#af9182");
      poly([[r*.18,r*.04],[r,-r*.17],[r*.74,r*.43],[-r*.2,r*.72]], "#4d434e");
      if (pavement) poly([[-r*.6,-r*.46],[-r*.13,-r*.57],[r*.3,-r*.48],[-r*.22,-r*.32]], "#d5bba0");
      ctx.restore();
    }

    function draw(state, chart, x, drawStreet, drawPitch) {
      const drop = chart.collapse, age = state.time - drop.start;
      const p = clamp(age / (drop.landing - drop.start));
      const lift = Math.round(246 * p ** 1.45);
      const turfOffset = 246 - lift;
      const roadY = streetHeight(chart.terrain, drop.start);
      ctx.fillStyle = "#242331";
      ctx.fillRect(0, 0, W, H);
      ctx.save();
      ctx.translate(0, turfOffset);
      drawPitch();
      if (p < 1) {
        const haze = ctx.createLinearGradient(0, 0, 0, 44);
        haze.addColorStop(0, "rgba(36,35,49," + Math.min(1, (1 - p) * 5) + ")");
        haze.addColorStop(1, "rgba(36,35,49,0)");
        ctx.fillStyle = haze;
        ctx.fillRect(0, 0, W, 44);
      }
      ctx.restore();

      const spread = 8 + Math.round(75 * clamp(age * 2.7));
      const left = x - spread, right = x + spread;
      ctx.save();
      ctx.translate(0, -lift);
      // Broken strata frame the opening as the camera travels down to the stadium.
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(side < 0 ? left : right, roadY);
        ctx.scale(side, 1);
        for (let i = 3; i >= 0; i--) {
          const base = 13 + 19 * i;
          poly([[-3,0],[W,0],[W,base+11],[53,base+6],[39,base+10],[22,base-1],[10,base+3],[i*4,base-7]], strata[i]);
        }
        // Broken aggregate, a seam of old bricks and two bent reinforcing bars.
        for (let i = 0; i < 26; i++) {
          const u = 13 + i * 31 % W, v = 12 + i * 13 % 54;
          ctx.fillStyle = i % 2 ? "#64555a" : "#726067";
          ctx.fillRect(u, v, 3 + i % 7, 2);
          ctx.fillStyle = "#302e3a";
          ctx.fillRect(u + 3, v + 2, 4, 1);
        }
        for (let i = 0; i < 6; i++) {
          ctx.fillStyle = i % 2 ? "#77615f" : "#644e55";
          ctx.fillRect(9 + i * 14, 17 + (i % 3), 13, 5);
        }
        poly([[15,12],[0,13],[-9,19],[-14,18],[-10,22],[1,15],[15,15]], "#9a8781");
        poly([[19,29],[5,26],[-6,31],[-8,36],[-4,33],[5,29],[19,31]], "#78747b");
        ctx.restore();
      }
      ctx.beginPath();
      const streetEdge = [[0,0],[W,0],[W,roadY+32],[right+8,roadY+25],[right+4,roadY+11],[right-3,roadY+5],[right,roadY-3],
        [left,roadY-3],[left+4,roadY+1],[left-4,roadY+10],[left-8,roadY+26],[0,roadY+32]];
      streetEdge.forEach(([sx,sy], i) => i ? ctx.lineTo(sx,sy) : ctx.moveTo(sx,sy));
      ctx.closePath();
      ctx.clip();
      drawStreet();
      ctx.restore();

      fallingRocks(x, roadY, age, lift, turfOffset);
    }

    function fallingRocks(x, roadY, age, lift, turfOffset) {
      // Broad asphalt plates break first, smaller stones peel off from above a little later.
      for (let i = 0; i < 19; i++) {
        const t = age - (i < 5 ? i * .022 : .06 + (i % 7) * .052);
        if (t < 0) continue;
        const sign = i % 2 ? 1 : -1;
        const sx = x + sign * (i < 5 ? 7 + i * 5 : 12 + i * 13 % 61);
        const sy = roadY + (i < 5 ? 4 : -16 - i * 7 % 50);
        const xx = sx + sign * (9 + i * 7 % 32) * t;
        const yy = sy - lift + (i % 4 * 13 - 21) * t + (165 + i * 27 % 162) * t * t;
        const size = i < 5 ? 9 + i % 3 * 3 : 2 + i % 5;
        const floor = turfOffset + 175 - size;
        if (yy < floor) chip(xx, yy, size, sign * t * (1.2 + i % 4), i < 5);
        else if (age < 1.46) {
          const rebound = Math.max(0, 1 - (yy - floor) / 30);
          chip(xx + sign * (1 - rebound) * 5, floor - Math.sin(Math.PI * rebound) * 5, size * .72, sign * t * .8, i < 5);
        }
      }
    }

    function landingDust(time, chart) {
      const age = time - chart.collapse.landing;
      if (age < 0 || age > .60) return;
      const x = HERO_X - age * 105;
      ctx.save();
      ctx.globalAlpha = clamp((.60 - age) / .16);
      fallingRocks(x, streetHeight(chart.terrain, chart.collapse.start), time - chart.collapse.start, 246, 0);
      ctx.restore();
      if (age > .32) return;
      ctx.save();
      ctx.globalAlpha = 1 - age / .32;
      for (let i = 0; i < 10; i++) {
        const sign = i % 2 ? -1 : 1;
        const xx = x + sign * (4 + (41 + i * 8) * age);
        const yy = 175 - Math.sin(Math.PI * age / .32) * (3 + i % 4 * 2);
        chip(xx, yy, i % 3 + 2, sign * age * 4, false);
      }
      ctx.restore();
    }

    return { draw, surfaceCrack, landingDust };
  }

  root.RoadCollapse = { create };
})(globalThis);
