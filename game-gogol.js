(function (root) {
  "use strict";

  const imageFiles = { gogolRoom: "gogol-room.png", gogolProps: "gogol-props.png" };
  const clamp = value => Math.max(0, Math.min(1, value));
  const progress = (time, start, end) => clamp((time - start) / (end - start));
  const ease = p => p * p * (3 - 2 * p);
  const lerp = (a, b, amount) => a + (b - a) * amount;
  const { SPEED, objectDistance } = root.RunnerCore;
  const roomLead = 336;
  const hearth = roomLead + 469;
  const desk = 548;
  const standingWriter = { x: desk + 72, y: 136 };
  const throwHand = { x: standingWriter.x - 11, y: standingWriter.y + 18 };
  const round = Math.round;
  const floor = Math.floor;

  function portalPose(time, ending, actorX, feet) {
    const p = progress(time, ending.portal, ending.protest);
    return {
      x: actorX + 12 * ease(p),
      y: lerp(feet, 157, p) - 25 * Math.sin(Math.PI * p),
    };
  }

  function create(ctx, art) {
    function box(x, y, w, h, color) {
      ctx.fillStyle = color;
      ctx.fillRect(round(x), round(y), w, h);
    }
    function prop(sx, sy, w, h, x, y) {
      ctx.drawImage(art.gogolProps, sx, sy, w, h, round(x), round(y), w, h);
    }

    function room(cam) {
      const lead = Math.max(0, roomLead - cam);
      if (lead) {
        ctx.drawImage(art.gogolRoom, 348 - lead, 0, lead, 216, 0, 0, lead, 216);
      }
      ctx.drawImage(art.gogolRoom, Math.max(0, cam - roomLead), 0, 384 - lead, 216, lead, 0, 384 - lead, 216);
      if (lead || cam < roomLead + 14) {
        // A timber post covers the seam between the entrance and the furnished room.
        ctx.drawImage(art.gogolRoom, 329, 0, 27, 166, roomLead - cam - 14, 0, 27, 166);
      }
    }

    function candles(time, cam, ending) {
      const nervous = time >= ending.gogol;
      const tick = floor(time * (nervous ? 15 : 6));
      for (const [stand, base] of [[99, 43], [roomLead + 111, 43], [roomLead + 436, 58],
        [roomLead + 500, 58], [roomLead + 575, 43]]) {
        const x = stand - cam;
        if (x < -10 || x > 394) continue;
        for (let k = -1; k <= 1; k++) {
          const px = x + k * 7, y = base - 26 + Math.abs(k) * 3;
          const size = 3 + (tick + k + stand) % 3;
          box(px - 2, y - size + 1, 4, size, "#9d604e");
          box(px - 1, y - size + 1, 2, size, "#e49c60");
          box(px, y - size, 1, size, "#ffdb92");
          box(px - 1, y - 1, 2, 1, "#ffe6b8");
        }
      }
      const brassX = roomLead + 189 - cam;
      if (brassX >= -12 && brassX <= 396) {
        prop(101, 82, 20, 31, brassX - 10, 134);
        for (const dx of [-8, -4, 0, 4, 8]) {
          const y = 133 + Math.abs(dx) * .52;
          box(brassX + dx, y, 1, (tick + dx) % 2 === 0 ? 3 : 2, "#ecc687");
        }
      }
    }

    function deskAndWriter(t, ending, cam, inkRelease) {
      const rise = ease(progress(t, ending.gogol, ending.gogol + .14));
      const face = lerp(desk + 65, standingWriter.x, rise) - cam;
      const y = lerp(110, standingWriter.y, rise);
      let frame = [0, 1, 2, 1][floor(t * 6) % 4];
      if (t >= ending.gogol) {
        if (rise < .78) frame = 3;
        else if (t < inkRelease - .12) frame = 5;
        else if (t < inkRelease - .045) frame = 6;
        else if (t < inkRelease + .14) frame = 4;
        else frame = [3, 5, 6, 5][floor((t - inkRelease) * 8) % 4];
      }
      prop(65, 0, 76, 58, desk - cam, 107);
      prop(145 + frame * 36, 0, 34, 38, face - 16, y);
      if (rise < .42) prop(65, 27, 62, 31, desk - cam, 134);
      for (let j = 0; j < 3; j++) {
        const x = desk + 23 - cam + (j * 3) % 5;
        const py = 133 - 2 * j;
        box(x, py, 19, 2, "#aa8f75");
        box(x - 1, py - 1, 19, 2, "#e2c9a0");
        box(x + 7, py - 1, 6, 1, "#a18b77");
      }
      if (t < inkRelease) {
        const take = ease(progress(t, ending.gogol + .05, ending.gogol + .13));
        const [handX, handY] = frame === 6 ? [6, 12] : frame === 5 ? [2, 15] : [5, 18];
        prop(72, 94, 16, 14, lerp(desk + 52 - cam, face - 16 + handX, take) - 8,
          lerp(128, y + handY, take) - 7);
      }
    }

    function portrait(t, ending, cam) {
      const age = t - ending.gogol;
      const angle = age < 0 ? 0 : age < .50 ? Math.sin(age * 19) * .082 * (1 - age) : -.038;
      ctx.save();
      ctx.translate(roomLead + 221 - cam, 40);
      ctx.rotate(angle);
      prop(0, 0, 55, 66, -27, 0);
      ctx.restore();
    }

    function fireplace(t, ending, cam) {
      const x = hearth - cam;
      if (x > 439 || x < -60) return;
      const heat = progress(t, ending.portal - 1.30, ending.portal + .13);
      const pulse = floor(t * 9) % 4;
      for (let i = 0; i < 3; i++) {
        const size = 19 + i % 2 * 11 + round(heat * 32);
        const frame = (floor(t * 9) + 2 * i) % 6;
        ctx.drawImage(art.pumpkinFlames, 32 * frame, 0, 32, 32,
          x - 26 + i * 13, 162 - size, 26, size);
      }
      for (let i = 0; i < 4; i++) {
        const h = 7 + round(heat * (12 + i % 3 * 6)) + (i + pulse) % 4;
        box(x - 13 + 8 * i, 159 - h, 3, h, heat > .7 ? "#fff2bd" : "#ebaa6c");
        box(x - 15 + 8 * i, 157 - h / 2, 7, 5 + floor(h / 2), heat > .8 ? "#ffe4a2" : "#e3925c");
      }
      box(x - 27, 161, 58, 2, "#b37554");
      box(x - 22, 163, 47, 2, heat > .7 ? "#efb573" : "#c59062");
      // The open journal stays visible in front of the back flames.
      box(x - 16, 152, 15, 8, "#66433b");
      box(x - 13, 150, 12, 7, "#e8bb89");
      box(x + 1, 148, 14, 9, "#775044");
      box(x + 1, 148, 12, 6, "#f5cf9a");
      box(x - 1, 151, 2, 7, "#885846");
      for (const [dx, dy] of [[-11, 152], [-10, 154], [4, 150], [5, 152]]) {
        box(x + dx, dy, 6, 1, "#987260");
      }
      for (let i = 0; i < 3; i++) {
        const flicker = (pulse + i) % 4;
        box(x - 12 + i * 11, 157 - flicker, 3, 3 + flicker, "#d97750");
        box(x - 11 + i * 11, 155 - flicker, 2, 3 + flicker, "#ffc878");
      }
      if (heat > .26) {
        for (let i = 0; i < 3; i++) {
          const age = (t * .8 + i / 3) % 1;
          const px = x - 12 + i * 9 + Math.sin(age * 7 + i) * 7;
          box(px, 146 - age * 30, 6 - floor(age * 3), 2 + (pulse + i) % 2, age < .5 ? "#e4ab77" : "#966453");
          box(px + 1, 145 - age * 30, 2, 1, age < .5 ? "#ffdb95" : "#d57952");
        }
      }
      for (let i = 0; i < 6; i++) {
        const phase = ((t * .9 + i / 6) % 1);
        box(x - 16 + i % 4 * 10 + Math.sin(phase * 7 + i) * 3, 153 - phase * (36 + heat * 15),
          1, 2, phase > .75 ? "#b27c65" : "#eab477");
      }
    }

    function flyingProp(sx, sy, w, h, x, y, angle) {
      ctx.save();
      ctx.translate(round(x), round(y));
      ctx.rotate(angle);
      prop(sx, sy, w, h, -w / 2, -h / 2);
      ctx.restore();
    }

    function encounters(state, ending, actorX, cam, inkRelease) {
      const t = state.time;
      for (const object of ending.encounters) {
        if (object.look !== "study") continue;
        const x = actorX + objectDistance(object, t);
        const feet = object.y;
        const outcome = state.outcomes.get(object.id);
        if (object.variant === "ink") {
          const land = object.time - .20;
          if (t < inkRelease) continue;
          if (t < land) {
            const u = progress(t, inkRelease, land);
            const jarX = lerp(throwHand.x - cam, x, u);
            const jarY = lerp(throwHand.y, feet - 7, u) - 21 * 4 * u * (1 - u);
            flyingProp(72, 94, 16, 14, jarX, jarY, -4 * u);
          } else if (t - object.time < .65) {
            const spread = progress(t, land, land + .09);
            box(x - 7 - 5 * spread, feet - 2, round(15 + 8 * spread), 2, "#292836");
            box(x + 11, feet - 3, 4, 2, "#302a33");
            box(x - 3, feet - 2, 4, 1, "#5e5361");
            box(x + 3, feet - 7, 7, 5, "#37313d");
            box(x + 5, feet - 7, 3, 1, "#baa083");
            box(x - 9, feet - 5, 2, 2, "#665765");
            if (outcome?.kind === "bump" && t >= object.time && t - object.time < .23) {
              for (let i = 0; i < 6; i++) {
                const d = (t - object.time) * 6;
                box(actorX + (i - 3) * 6 * d, state.y - 12 - Math.sin(d * 2) * (12 + i % 3 * 5),
                  3, 3, "#302b39");
              }
            }
          }
          continue;
        }
        const book = object.variant === "books";
        const start = book ? ending.start : object.time - .90;
        const land = object.time - (book ? .33 : .30);
        if (t < start) continue;
        const sx = book ? 0 : 36;
        if (t < land) {
          const u = progress(t, start, land);
          const pileX = lerp(standingWriter.x - cam, x, u);
          const pileY = lerp(130, feet - 8, u) - (book ? 35 : 29) * 4 * u * (1 - u);
          if (!book) {
            for (let i = 0; i < 3; i++) {
              const dy = 6 * Math.sin(u * 6 + i);
              box(pileX + 13 + i * 6, pileY + dy, 5, 2 + i % 2, "#e1c4a0");
            }
          }
          flyingProp(sx, 90, 26, 18, pileX, pileY, Math.sin(u * 2 * Math.PI) * .67);
        } else if (x >= -24 && x <= 409) {
          box(x - 11, feet - 1, 23, 2, "#674c46");
          prop(sx, 90, 26, 18, x - 13, feet - 17);
        }
      }
    }

    function draw(state, chart, actorX, drawHero, reducedMotion = false) {
      const t = state.time;
      const ending = chart.ending;
      const cam = round(Math.max(0, t - ending.start) * SPEED);
      const ink = ending.encounters.find(object => object.look === "study" && object.variant === "ink");
      const inkRelease = ink.time - .43;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      room(cam);
      fireplace(t, ending, cam);
      portrait(t, ending, cam);
      candles(t, cam, ending);
      deskAndWriter(t, ending, cam, inkRelease);
      encounters(state, ending, actorX, cam, inkRelease);
      if (t < ending.portal) drawHero(actorX, state.y);
      else {
        const pose = portalPose(t, ending, actorX, state.y);
        drawHero(pose.x, pose.y, "jump");
        const white = progress(t, ending.portal + .15, ending.protest - .012);
        if (white > 0) {
          ctx.globalAlpha = ease(white) * (reducedMotion ? .30 : 1);
          box(0, 0, 384, 216, "#fff6dc");
        }
      }
      ctx.restore();
    }

    return { draw };
  }

  root.GogolStudy = { imageFiles, create };
})(globalThis);
