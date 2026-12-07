(function (root) {
  "use strict";

  const { SPEED, streetHeight, fireHoopGeometry } = root.RunnerCore;
  const imageFiles = { villagePig: "village-pig.png" };
  const cellWidth = 19, cellHeight = 14, pigWidth = 34, pigHeight = 25;
  const mix = (a, b, amount) => a + (b - a) * amount;
  const clamp = amount => Math.max(0, Math.min(1, amount));
  const mud = ["#483132", "#734932", "#a27448", "#c89a66"];
  const grandmotherColors = {
    shadow: "rgba(57,46,46,.32)",
    leftShoe: "#403438",
    darkDetail: "#49383c",
    coatEdge: "#493e4a",
    coat: "#6c5365",
    hem: "#907076",
    lapel: "#7b5d6e",
    hand: "#ac806a",
    cane: "#503b3c",
    caneLight: "#8c6555",
    scarfEdge: "#564854",
    scarf: "#93716d",
    face: "#c8a287",
    mouth: "#af8079",
    collar: "#886864",
  };
  const leashColors = {
    rope: "#ba9b70",
    collar: "#75464c",
  };

  function create(ctx, art, { tintImage, tintColors }) {
    const pigSheet = tintImage(art.villagePig, "saturate(.62) brightness(.93)");

    function recolor(colors, filter) {
      const keys = Object.keys(colors);
      const tinted = tintColors(Object.values(colors), filter);
      return Object.fromEntries(keys.map((key, index) => [key, tinted[index]]));
    }

    // The paint paths and pose transforms stay the same; only their palettes are prepared ahead.
    function appearance(filter) {
      const [waxGlow] = tintColors(["#edd19e"], filter);
      return {
        elder: recolor(root.ChorusScenes.villageElderColors, filter),
        grandmother: recolor(grandmotherColors, filter),
        leash: recolor(leashColors, filter),
        legs: tintImage(art.gopnik, filter),
        mud: tintColors(mud, filter),
        waxGlow,
      };
    }

    const waxAppearance = appearance("grayscale(1) sepia(1) saturate(2.4) brightness(.69)");
    const warmAppearance = appearance("sepia(1) saturate(1.4) brightness(.84)");
    const charredAppearance = appearance("grayscale(1) brightness(.42)");
    function pixel(x, y, w, h, color) {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), w, h);
    }

    function polygon(points, color) {
      ctx.beginPath();
      ctx.moveTo(...points[0]);
      for (const point of points.slice(1)) ctx.lineTo(...point);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    }

    function pig(x, feet, time, direction, tilt = 0) {
      const frame = Math.floor(time * 13) % 6;
      ctx.save();
      ctx.translate(Math.round(x), Math.round(feet));
      if (tilt) ctx.rotate(tilt);
      ctx.scale(direction, 1);
      ctx.drawImage(pigSheet, frame * cellWidth, 0, cellWidth, cellHeight,
        -pigWidth / 2, -pigHeight, pigWidth, pigHeight);
      ctx.restore();
    }

    function leashed(x, y, time, colors = leashColors) {
      const tail = Math.round(x + 22), hand = Math.round(x + 1);
      const handY = Math.round(y - 12);
      for (let i = hand; i < tail; i++) {
        const part = (i - hand) / (tail - hand);
        pixel(i, handY + 4 * Math.sin(part * Math.PI) - 3 * part, 1, 1, colors.rope);
      }
      pig(x + 36, y, time, -1);
      pixel(x + 25, y - 16, 2, 5, colors.collar);
    }

    function grandmother(x, y, time, colors = grandmotherColors) {
      const step = Math.round(Math.sin(time * 13) * 3);
      const bob = Math.abs(step) > 2 ? 1 : 0;
      pixel(x - 9, y - 1, 18, 2, colors.shadow);
      ctx.save();
      ctx.translate(Math.round(x), Math.round(y));
      pixel(-6 + step, -3, 5, 3, colors.leftShoe);
      pixel(2 - step, -3, 5, 3, colors.darkDetail);
      polygon([[-5,-18],[4,-19],[7,-13],[9,-4],[5,-2],[-8,-3],[-8,-9]], colors.coatEdge);
      polygon([[-5,-17],[3,-17],[6,-13],[7,-5],[-7,-5],[-7,-9]], colors.coat);
      pixel(-6, -7, 13, 1, colors.hem);
      pixel(-4, -15, 3, 9, colors.lapel);
      pixel(5, -12, 4, 3, colors.hand);
      pixel(8, -9, 3, 6, colors.cane);
      pixel(9, -8, 3, 4, colors.caneLight);
      ctx.translate(0, -bob);
      polygon([[-7,-19],[-9,-23],[-6,-28],[0,-30],[6,-26],[7,-20],[4,-15],[-1,-16]], colors.scarfEdge);
      polygon([[-8,-23],[-5,-27],[0,-29],[4,-26],[4,-21],[1,-19],[-4,-20]], colors.scarf);
      pixel(-6, -24, 6, 5, colors.face);
      pixel(-8, -22, 3, 2, colors.face);
      pixel(-5, -23, 1, 1, colors.darkDetail);
      pixel(0, -22, 4, 2, colors.mouth);
      pixel(-2, -17, 7, 2, colors.collar);
      ctx.restore();
    }

    function puddle(x, y, age) {
      const spread = Math.min(1, age * 10);
      const width = Math.max(2, Math.floor(17 * spread));
      pixel(x - width / 2 + 2, y + 3, width - 2, 2, mud[0]);
      pixel(x - width / 2, y + 1, width, 2, mud[1]);
      pixel(x - width * .27, y + 1, Math.max(1, Math.round(width * .36)), 1, mud[2]);
    }

    function waxed(x, y, age, drawFigure, outerAppearance) {
      drawFigure(waxAppearance);
      const colors = outerAppearance?.mud ?? mud;
      pixel(x - 5, y - 21, 2, 2, colors[3]);
      pixel(x - 4, y - 14, 2, 6, colors[2]);
      pixel(x + 3, y - 10, 2, 5, colors[1]);
      if (age < .24) pixel(x + 2, y - 24 - age * 6, 2, 1, outerAppearance?.waxGlow ?? "#edd19e");
    }

    function flame(x, y, height, phase) {
      const tip = Math.round(Math.sin(phase * 2.4) * 2);
      const shoulder = Math.round(Math.sin(phase * 3.2 + 1) * 2);
      polygon([[x-4,y],[x-5,y-height*.28],[x-3+shoulder,y-height*.57],
        [x-2,y-height*.45],[x+tip,y-height],[x+3,y-height*.54],
        [x+5,y-height*.37],[x+4,y]], "#a94343");
      polygon([[x-3,y],[x-2,y-height*.46],[x+tip,y-height*.77],
        [x+3,y-height*.37],[x+3,y]], "#ef884f");
      pixel(x - 1, y - height * .38, 2, Math.max(1, Math.round(height * .37)), "#ffcb81");
    }

    function fire(x, y, time, object) {
      const age = time - object.igniteAt;
      if (age < 0) return;
      const width = object.width ?? 26;
      const height = object.height ?? 14;
      const rise = .30 + .70 * clamp(age / .16);
      const phase = Math.floor(time * 16);
      pixel(x - width / 2 - 2, y, width + 4, 2, "#5e3d40");
      pixel(x - width / 2 + 2, y + 2, width - 4, 1, "#785042");
      for (let i = 0; i < 6; i++) {
        const tx = x + (i / 5 - .5) * (width - 7);
        const peak = height * rise * (.77 + .23 * Math.sin(phase * .9 + i * 2.8));
        flame(tx, y, peak, phase + i * 2.3);
        const lift = (phase + i * 9) % 17;
        if (lift < 12 && i % 2 === 0)
          pixel(tx - lift * .3, y - peak - lift, 1, 1, i ? "#ec9a67" : "#ffd69b");
      }
    }

    function hoopRope(anchor, x, top) {
      const length = Math.max(0, Math.round(top) - 4);
      const segments = Math.max(1, Math.ceil(Math.abs(x - anchor)));
      for (let i = 0; i < segments; i++) {
        const from = Math.round(length * i / segments);
        const to = Math.round(length * (i + 1) / segments);
        if (to <= from) continue;
        const at = mix(anchor, x, (i + .5) / segments);
        pixel(at - 1, from, 3, to - from, "#48353e");
        pixel(at, from, 1, to - from, "#d6b280");
        for (let y = from + (6 - from % 6) % 6; y < to; y += 6)
          pixel(at - 1, y, 2, 1, "#9e785b");
      }
      pixel(x - 2, top - 5, 5, 7, "#50404a");
      pixel(x - 1, top - 4, 3, 5, "#a58665");
      pixel(x, top - 3, 1, 3, "#e4c59b");
    }

    function hoop(x, y, time, object) {
      if (time < object.dropAt) return;
      const { center, top, bottom, innerTop, innerBottom } = fireHoopGeometry(y);
      const progress = clamp((time - object.dropAt) / (object.landAt - object.dropAt));
      const descent = (1 - Math.cos(progress * Math.PI)) / 2;
      const lift = (bottom + 18) * (1 - descent);
      const cx = x + (1 - progress) * 7 * Math.sin(progress * Math.PI * 2);
      const rx = Math.round((object.width ?? 34) / 2);
      const ry = bottom - center;
      const apertureCenter = (innerTop + innerBottom) / 2;
      const apertureRadius = (innerBottom - innerTop) / 2;
      const heat = time - object.landAt;
      const litPast = bottom - heat * 265;
      hoopRope(x, cx, top - lift);

      for (let row = Math.ceil(top); row <= Math.floor(bottom); row++) {
        const outer = Math.round(rx * Math.sqrt(Math.max(0, 1 - ((row - center) / ry) ** 2)));
        const inner = row <= innerTop || row >= innerBottom ? 0 :
          Math.floor((rx - 5) * Math.sqrt(1 - ((row - apertureCenter) / apertureRadius) ** 2));
        const hot = row >= litPast;
        const left = hot ? "#f4a054" : "#697077";
        const right = hot ? "#9e3b42" : "#484955";
        const band = outer - inner + 1;
        pixel(cx - outer, row - lift, inner > 0 ? band : 2 * outer + 1, 1, left);
        if (inner > 0) pixel(cx + inner, row - lift, band, 1, right);
        if (outer > 2 && row % 4 === 0)
          pixel(cx - outer + 1, row - lift, 1, 1, hot ? "#ffd087" : "#c5ac86");
      }
      if (heat < 0) return;

      const phase = Math.floor(time * 15);
      if (heat < .25) {
        const reach = 14 + (y - bottom) * Math.sin(Math.PI * heat / .25);
        flame(cx, y, reach, phase);
      }
      for (let i = 0; i < 14; i++) {
        const angle = Math.PI / 2 + i * Math.PI / 7;
        const row = center + Math.sin(angle) * ry;
        if (row < litPast) continue;
        const px = cx + Math.cos(angle) * (rx + 2);
        flame(px, row + 2, 4 + (phase + i * 5) % 4, phase + i);
        if ((phase + i * 3) % 7 < 2) pixel(px + 2, row - 8, 1, 1, "#ffe4a0");
      }
    }

    function burning(x, y, time, object, drawFigure) {
      const age = time - object.burnAt;
      if (!(age >= 0)) return false;
      if (age > .88) return true;
      const collapse = clamp((age - .25) / .30);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-collapse * 1.33);
      ctx.translate(-x, -y - (age < .24 ? 6 * Math.sin(age / .24 * Math.PI) : 0));
      drawFigure(age < .17 ? warmAppearance : charredAppearance);
      ctx.restore();

      const phase = Math.floor(age * 21);
      for (let i = 0; i < 5; i++) {
        const heatX = x - collapse * (i * 4 + 3) + i * 3 - 6;
        const heatY = y - (1 - collapse) * (4 + 5 * i);
        flame(heatX, heatY, 5 + (phase + i * 3) % 7, phase + i);
        const lift = (phase * 2 + i * 7) % 25;
        pixel(heatX - lift * .45, heatY - lift - 6, i % 2 ? 2 : 1, 1,
          lift < 15 ? "#f8a36e" : "#6b5753");
      }
      return true;
    }

    function projectiles(state, chart, actorX) {
      const time = state.time;
      for (const toss of chart.pigRide.throws) {
        const origin = state.mudThrows.get(toss.index);
        if (origin === undefined || time < toss.launch) continue;
        const mark = toss.target ?? toss.hit + .52;
        const impactX = actorX + (mark - time) * SPEED;
        if (impactX < -24 || impactX > 408) continue;
        const ground = streetHeight(chart.terrain, mark);
        const impactY = ground - (toss.target === null ? 0 : 17);
        if (time < toss.hit) {
          const progress = (time - toss.launch) / (toss.hit - toss.launch);
          const x = mix(actorX + 9 - (time - toss.launch) * SPEED, impactX, progress);
          const y = mix(origin, impactY, progress) - 24 * 4 * progress * (1 - progress);
          pixel(x - 4, y - 3, 8, 6, mud[0]);
          pixel(x - 3, y - 4, 5, 6, mud[1]);
          pixel(x - 2, y - 3, 4, 2, mud[2]);
          pixel(x - 1, y - 4, 2, 1, mud[3]);
        } else {
          const age = time - toss.hit;
          puddle(impactX, ground, age);
          if (age > .26) continue;
          for (let i = 0; i < 7; i++) {
            const dx = (i - 3) * age * 25;
            const y = Math.min(ground, impactY - (32 + (i % 3) * 25) * age + 220 * age ** 2);
            pixel(impactX + dx, y, 2 + (i % 2), 2, mud[1 + i % 3]);
          }
        }
      }
    }

    function ride(state, chart, actorX, drawRider, reducedMotion) {
      const time = state.time;
      const age = time - state.pigRideAt;
      const progress = Math.min(1, age / chart.pigRide.mount);
      const settle = 1 - (1 - progress) ** 2;
      const ground = streetHeight(chart.terrain, time);
      const x = actorX + 36 * (1 - settle);
      const feet = mix(ground, state.y, settle);
      const stir = Math.sin(progress * Math.PI);
      const throwAge = time - chart.pigRide.throws.find(toss =>
        time >= toss.launch - .12 && time < toss.launch + .18)?.launch;
      const throwing = Number.isFinite(throwAge);
      ctx.save();
      if (!reducedMotion && time < state.damageUntil && Math.floor((time - state.damageAt) / .075) % 2 === 0)
        ctx.globalAlpha = .42;
      pig(x, feet, time, progress < .32 ? -1 : 1);
      drawRider(mix(actorX, x - 5, settle), state.y - settle * 16 - stir * 12,
        throwing ? Math.floor((throwAge + .12) / .075) : -1, progress < .50, stir);
      ctx.restore();

      if (progress < .78 && progress > .08) {
        for (let i = 0; i < 7; i++) {
          const angle = i * 2.4;
          const radius = 4 + progress * (14 + i);
          pixel(mix(actorX, x, .5) + Math.cos(angle) * radius, feet - 16 + Math.sin(angle) * radius * .7,
            1 + (i % 3), 2, i % 2 ? "#f5d490" : "#c98f64");
        }
      }
    }

    function blast(state, chart, actorX, reducedMotion) {
      const age = state.time - chart.pigRide.end;
      if (!Number.isFinite(state.pigRideAt) || age < 0 || age > .60) return;
      const origin = state.pigBlastY || streetHeight(chart.terrain, chart.pigRide.end);
      pig(actorX - age * 242, origin - age * 185 + age * age * 286, state.time, -1,
        reducedMotion ? 0 : -.12 - age * 6);
    }

    return { leashed, grandmother, waxed, burning, fire, hoop, projectiles, ride, blast };
  }

  root.VillageRide = { imageFiles, create };
})(globalThis);
