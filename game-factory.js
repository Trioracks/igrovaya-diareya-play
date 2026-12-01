(function (root) {
  "use strict";

  const imageFiles = {
    factoryHall: "factory-hall.png",
    factoryNatalia: "factory-natalia.png",
    factoryWorkers: "factory-workers.png",
    factoryParts: "factory-parts.png",
  };
  const W = 384, FLOOR = 175;
  const clamp = n => Math.max(0, Math.min(1, n));
  function ease(value) {
    const t = clamp(value);
    return t * t * (3 - 2 * t);
  }

  // Every cell contains one piece on the same 64 × 80 rig. The anchor is the
  // point held by its crane. The offset spreads the suspended pieces apart.
  const rig = {
    legL:    { cell: 0, anchor: [24, 44], offset: [-51, -17] },
    legR:    { cell: 1, anchor: [36, 44], offset: [48, -12] },
    torso:   { cell: 2, anchor: [31, 22], offset: [-2, -16] },
    armL:    { cell: 3, anchor: [19, 23], offset: [-71, -15] },
    armR:    { cell: 4, anchor: [46, 24], offset: [67, -9] },
    coupler: { cell: 5, anchor: [30, 39], offset: [29, -26] },
    head:    { cell: 6, anchor: [36,  4], offset: [13, -28] },
  };
  const depthOrder = ["legR", "armR", "legL", "torso", "armL", "coupler", "head"];

  function painter(ctx) {
    function box(x, y, w, h, color) {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), w, h);
    }
    // Stepped clusters keep diagonal and rotating contours sharp at native size.
    function pixels(x, y, u, v, color, width = 1) {
      x = Math.round(x); y = Math.round(y);
      u = Math.round(u); v = Math.round(v);
      const length = Math.max(1, Math.abs(u - x), Math.abs(v - y));
      ctx.fillStyle = color;
      for (let i = 0; i <= length; i++)
        ctx.fillRect(Math.round(x + (u - x) * i / length), Math.round(y + (v - y) * i / length), width, width);
    }
    return { box, pixels };
  }

  function create(ctx, art) {
    const { box, pixels } = painter(ctx);
    function stamp(image, sx, sy, w, h, x, y) {
      ctx.drawImage(image, sx, sy, w, h, Math.round(x), Math.round(y), w, h);
    }
    function puff(x, y, size, color) {
      const a = Math.max(1, Math.round(size / 3));
      box(x + a, y - a, size, size, color);
      box(x, y, size + a * 2, Math.max(1, size - a), color);
    }
    function steam(x, y, t) {
      for (let i = 0; i < 6; i++) {
        const t1 = (t * .62 + i / 6) % 1;
        const drift = Math.sin(t1 * 5.4) * 5 + t1 * 17;
        const color = t1 < .38 ? "#877170" : t1 < .63 ? "#6f5d61" : "#564c54";
        puff(x + drift, y - t1 * 31, 3 + Math.floor(t1 * 4), color);
      }
    }
    function crate(x, y) {
      box(x, y, 13, 9, "#302c36"); box(x + 1, y + 1, 11, 6, "#695754");
      box(x + 2, y + 2, 7, 1, "#84695b"); box(x + 3, y + 1, 2, 7, "#493e44");
      box(x + 9, y + 1, 2, 7, "#493e44"); box(x + 2, y + 8, 10, 1, "#84675b");
    }
    function hall(time, cue) {
      const age = time - cue.start;
      const shift = -46 + Math.round(age * 8);
      ctx.drawImage(art.factoryHall, shift, 0);
      steam(32 + shift, 153, age + .4);
      steam(362 + shift, 119, age + 1.2);
      const cargo = (age * 25 + 15) % 205;
      for (let x = cargo - 205; x < W; x += 205) {
        crate(Math.round(x), 137); crate(Math.round(x + 14), 137);
      }
      box(0, 167, W, 6, "#282830");
      box(0, 169, W, 2, "#675258");
      for (let x = shift - 20; x < W; x += 50) {
        box(x, 164, 31, 3, "#483a42");
        box(x + 1, 164, 28, 1, "#705556");
      }
    }
    let beltLayers;
    function buildBeltLayers() {
      const base = document.createElement("canvas");
      base.width = W;
      base.height = 43;
      const baseContext = base.getContext("2d");
      baseContext.translate(0, -173);
      {
        const { box, pixels } = painter(baseContext);
        box(0, 173, W, 43, "#252632"); box(0, 173, W, 2, "#b39781");
        box(0, 175, W, 10, "#6a5355"); box(0, 176, W, 1, "#876960");
        box(0, 185, W, 2, "#ab8875"); box(0, 187, W, 1, "#443945");
        for (let x = -5; x < W + 8; x += 31) {
          box(x - 5, 189, 9, 9, "#61535a"); box(x - 6, 191, 11, 5, "#61535a");
          box(x - 4, 189, 6, 1, "#988074"); box(x - 5, 190, 2, 2, "#988074");
          box(x - 3, 191, 6, 5, "#34323d"); box(x - 1, 192, 2, 2, "#a58a77");
        }
        box(0, 200, W, 6, "#68494d"); box(0, 200, W, 1, "#94695e");
        for (let x = -36; x < W; x += 100) {
          box(x, 200, 31, 6, "#3b3640");
          for (let j = 0; j < 3; j++) pixels(x + 5 + j * 9, 204, x + 9 + j * 9, 200, "#b78052", 2);
          box(x + 20, 206, 6, 10, "#4c404a"); box(x + 61, 206, 6, 10, "#4c404a");
          pixels(x + 26, 207, x + 39, 215, "#4c404a", 2);
          pixels(x + 61, 207, x + 48, 215, "#4c404a", 2);
        }
      }

      // One extra period lets the tread scroll across the full width in one blit.
      const tread = document.createElement("canvas");
      tread.width = W + 66;
      tread.height = 10;
      const treadContext = tread.getContext("2d");
      const { box, pixels } = painter(treadContext);
      for (let x = 0; x < tread.width; x += 22) {
        pixels(x + 4, 0, x, 9, "#4d4249");
        pixels(x + 5, 0, x + 1, 9, "#82685f");
      }
      for (let x = 0; x < tread.width; x += 66) {
        box(x, 4, 9, 2, "#d09969");
        box(x + 7, 2, 2, 6, "#d09969");
        box(x + 9, 3, 2, 4, "#d09969");
        box(x + 11, 4, 2, 2, "#d09969");
      }
      return { base, tread };
    }
    function belt(age) {
      beltLayers ??= buildBeltLayers();
      ctx.drawImage(beltLayers.base, 0, 173);
      const travel = Math.round(age * 175) % 66;
      ctx.drawImage(beltLayers.tread, 66 - travel, 0, W, 10, 0, 175, W, 10);
      const angle = Math.floor(age * 14) % 8 * Math.PI / 4;
      for (let x = -5; x < W + 8; x += 31)
        box(x - 1 + Math.cos(angle) * 3, 193 + Math.sin(angle) * 3, 2, 1, "#a58a77");
    }
    function claw(x, y) {
      x = Math.round(x); y = Math.round(Math.max(31, y));
      box(x - 2, 26, 4, y - 26, "#302e39"); box(x - 1, 26, 1, y - 26, "#a18070");
      box(x - 5, 23, 10, 6, "#3c353e"); box(x - 4, 24, 8, 3, "#9b7768");
      box(x - 4, y - 2, 8, 5, "#312d36"); box(x - 3, y - 2, 6, 3, "#a28071");
      pixels(x - 3, y, x - 7, y + 4, "#9b796b", 2);
      pixels(x + 3, y, x + 6, y + 4, "#9b796b", 2);
      box(x - 7, y + 4, 2, 3, "#bf9a7e"); box(x + 6, y + 4, 2, 3, "#bf9a7e");
      box(x, y - 1, 1, 1, "#e2b488");
    }
    function burst(x, y, age, dust = false) {
      if (age < 0 || age >= .25) return;
      const t = age / .25;
      for (let i = 0; i < 6; i++) {
        const side = i % 2 ? 1 : -1;
        const dx = (4 + (i % 3) * 5) * side * t;
        const dy = -(9 + i % 3 * 4) * Math.sin(t * Math.PI * .8);
        if (dust) puff(x + dx, y + dy + t * 3, t < .7 ? 4 : 2, t < .55 ? "#ac8974" : "#69595c");
        else box(x + dx, y + dy, t < .48 ? 3 : 1, 2, t < .52 ? "#ffe5a1" : "#ce8b5e");
      }
    }
    function robot(state, cue, actorX) {
      const time = state.time;
      const approach = clamp((time - cue.approach) / (cue.city - cue.approach));
      const land = clamp((time - cue.eyes) / (cue.robotLand - cue.eyes));
      const assemblyX = 129;
      const x = assemblyX + (actorX - 21 - assemblyX) * ease(approach);
      const stride = Math.sin(approach * Math.PI * 3);
      const feet = 153 + 22 * land * land - Math.abs(stride) * 2;
      const pieces = new Map();
      for (const cuePart of cue.parts) {
        const piece = rig[cuePart.id];
        if (!piece || time < cuePart.drop) continue;
        const fall = clamp((time - cuePart.drop) / (cuePart.land - cuePart.drop));
        const join = ease((time - cuePart.land) / (cuePart.join - cuePart.land));
        const airborne = 1 - fall * fall;
        let px = x - 32 + piece.offset[0] * (1 - join);
        let py = feet - 79 + piece.offset[1] * (1 - join) - airborne * 154;
        if (cuePart.id === "legL" || cuePart.id === "legR") {
          const step = stride * (cuePart.id === "legL" ? 1 : -1);
          px += step * 5;
          py -= Math.max(0, step * 4);
        }
        if (cuePart.id === "armR") px += approach * 5;
        const anchorX = px + piece.anchor[0], anchorY = py + piece.anchor[1];
        pieces.set(cuePart.id, { piece, px, py, anchorX, anchorY, joined: time - cuePart.join });
      }
      // Two idle hoists are always visible. The assembly hoists follow their load
      // until the locking instant, then retract to the overhead rail.
      for (const idleX of [78, 230]) {
        const idle = Math.sin((time - cue.start) * 2.8 + idleX) * 2;
        claw(idleX, 33 + idle);
      }
      for (const part of pieces.values()) {
        if (part.joined > .16 || part.anchorY < 30) continue;
        const lift = ease(part.joined / .16);
        claw(part.anchorX, (part.anchorY - 9) * (1 - lift) + 32 * lift);
      }
      if (time >= cue.eyes)
        box(x - 16, FLOOR - 1, 34, 2, "#473b43");
      for (const id of depthOrder) {
        const part = pieces.get(id);
        if (!part) continue;
        stamp(art.factoryNatalia, part.piece.cell * 64, 0, 64, 80, part.px, part.py);
        if (id === "head" && time >= cue.eyes) {
          const eye = time - cue.eyes < .1 ? "#fff6cf" : "#ffcc6e";
          box(part.px + 35, part.py + 11, 3, 1, eye);
          box(part.px + 40, part.py + 11, 3, 1, eye);
        }
      }
      for (const part of pieces.values()) burst(part.anchorX, part.anchorY, part.joined);
      burst(x - 10, FLOOR - 2, time - cue.robotLand, true);
      burst(x + 13, FLOOR - 2, time - cue.robotLand, true);
    }
    function obstacle(object, state, actorX) {
      const time = state.time;
      const delta = time - object.time;
      if (delta > .85 || (object.drop != null && time < object.drop)) return;
      const result = state.outcomes.get(object.id);
      const age = result ? time - result.time : 0;
      const baseX = actorX - root.RunnerCore.objectDistance(object, time);
      if (object.kind === "worker") {
        const hit = result?.kind === "punch";
        if (hit && age >= .36) return;
        const row = object.variant === "riveter" ? 1 : 0;
        let x = baseX, y = object.y;
        let frame = Math.floor(time * 16) % 6;
        if (delta >= -.20 && delta < .18) frame = delta < -.075 ? 6 : delta < .055 ? 7 : 8;
        if (hit) {
          const contact = actorX - root.RunnerCore.objectDistance(object, result.time);
          const flight = clamp(age / .36);
          x = contact - 43 * flight;
          y += -18 * Math.sin(flight * Math.PI) + 53 * flight * flight;
          ctx.save(); ctx.translate(Math.round(x), Math.round(y - 13));
          ctx.rotate(-Math.round(flight * 4) * Math.PI / 8);
          stamp(art.factoryWorkers, 8 * 40, row * 36, 40, 36, -18, -22);
          ctx.restore();
          burst(contact + 4, object.y - 19, age);
          return;
        }
        if (result && age >= 0) x += age * 270;
        if (x < -36 || x > W + 30) return;
        box(x - 11, FLOOR - 1, 20, 2, "#493c42");
        stamp(art.factoryWorkers, frame * 40, row * 36, 40, 36, x - 18, y - 35);
        return;
      }
      if (object.kind !== "machinePart") return;
      let x = baseX, feet = object.y;
      if (object.land != null && time < object.land) {
        const fall = clamp((time - object.drop) / (object.land - object.drop));
        x = actorX - root.RunnerCore.objectDistance(object, object.land);
        feet -= (1 - fall * fall) * (FLOOR - 24);
        if (feet > 42) {
          box(x - 7, feet - 32, 1, 8, "#bb9078");
          box(x + 5, feet - 29, 1, 5, "#a67c6b");
        }
      }
      if (x < -26 || x > W + 25) return;
      const row = object.variant === "coupling" ? 1 : object.variant === "gauntlet" ? 2 : 0;
      const frame = row === 0 ? Math.floor(time * 17) % 8 : 0;
      box(x - 7, FLOOR - 1, 14, 2, "#443941");
      stamp(art.factoryParts, frame * 32, row * 32, 32, 32, x - 16, feet - [31, 29, 28][row]);
      if (object.land != null)
        burst(actorX - root.RunnerCore.objectDistance(object, object.land), FLOOR - 2, time - object.land, true);
      if (result?.kind === "bump") burst(x, feet - 7, age);
    }
    function draw(state, chart, actorX) {
      const cue = chart.foundry;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      hall(state.time, cue);
      belt(state.time - cue.start);
      robot(state, cue, actorX);
      for (const object of chart.objects) {
        if (object.look === "factory") obstacle(object, state, actorX);
      }
      ctx.restore();
    }
    return { draw };
  }
  root.FactoryScene = { create, imageFiles };
})(typeof globalThis !== "undefined" ? globalThis : window);
