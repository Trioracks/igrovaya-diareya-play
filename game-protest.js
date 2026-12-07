(function (root) {
  "use strict";

  const imageFiles = {
    protestHall: "protest-hall.png", protestPeople: "protest-people.png",
    protestSigns: "protest-signs.png", protestVan: "protest-van.png",
  };
  const { objectDistance } = root.RunnerCore;
  const round = Math.round;
  const wrap = (n, period) => (n % period + period) % period;
  const runnerCostumes = {
    signBearer: [4, "#50505a", "#92827d"],
    megaphone: [1, "#555347", "#ad8d70"],
    leafletRunner: [2, "#614b58", "#b8827c"],
  };
  const strideFeet = [[-8, 0], [-4, -4], [6, 0], [4, -3]];
  const hallX = (time, cue, actorX) => 87 - (time - cue.protest) * 13 + (actorX - root.RunnerCore.HERO_X) * .12;
  const hallPieces = [
    [0,27,51,75,-64,-45], [51,28,44,74,-50,-65], [95,0,61,34,-39,-86],
    [33,0,62,28,-92,-77], [156,0,56,31,80,-91], [95,34,50,68,-19,-64],
    [145,31,51,71,55,-86], [196,27,54,75,97,-62],
  ];

  function create(ctx, art, { filteredCanvas }) {
    const fleeingWidth = 17, fleeingHeight = 24;
    const fleeingCrowd = filteredCanvas(6 * fleeingWidth, 3 * fleeingHeight, "sepia(.26) saturate(.82)");
    for (let frame = 0; frame < 3; frame++) {
      for (let costume = 0; costume < 6; costume++) {
        fleeingCrowd.drawImage(art.protestPeople, costume * 24, (frame + 4) * 32, 24, 32,
          costume * fleeingWidth, frame * fleeingHeight, fleeingWidth, fleeingHeight);
      }
    }

    function box(x, y, w, h, color) {
      ctx.fillStyle = color;
      ctx.fillRect(round(x), round(y), w, h);
    }

    function person(x, feet, costume, frame, width, height) {
      ctx.drawImage(art.protestPeople, costume * 24, frame * 32, 24, 32,
        round(x - width / 2), round(feet - height), width, height);
    }

    function lamp(x, y, lit) {
      box(x - 3, y - 2, 7, 2, "#474452");
      box(x - 1, y - 34, 3, 32, "#4a4550");
      box(x, y - 26, 1, 22, "#766563");
      for (const arm of [-7, 7]) {
        box(x + Math.min(arm, 0), y - 34, 8, 2, "#49434c");
        box(x + arm - 2, y - 39, 6, 6, "#51434a");
        box(x + arm - 1, y - 38, 4, 4, lit ? "#dfa665" : "#4e4850");
        box(x + arm - 1, y - 38, 2, 3, lit ? "#f5ce83" : "#68616b");
        box(x + arm - 3, y - 40, 8, 2, "#453e48");
        box(x + arm - 1, y - 42, 4, 2, "#534a50");
      }
    }

    function lamps(time, cue, actorX) {
      const travel = (time - cue.protest) * 32 - (actorX - root.RunnerCore.HERO_X) * .31;
      for (let i = 0; i < 3; i++) {
        const x = i * 180 - travel + 31;
        if (x > -12 && x < 396) lamp(x, 135, time < cue.chaos);
      }
    }

    function smoke(x, y, t, dense) {
      // Compact stepped silhouettes keep the flares behind the signs.
      for (let i = 0; i < (dense ? 8 : 5); i++) {
        const p = wrap(t * .49 + i / 8, 1);
        const sx = x + p * 19 + Math.sin(i * 2.7 + p * 5) * 4;
        const sy = y - p * 43;
        const w = round(6 + p * 12);
        const h = round(w * .55);
        const color = p < .22 ? "#a46e66" : p < .56 ? "#805d67" : "#615260";
        ctx.globalAlpha = .76 * (1 - p);
        box(sx - w / 2, sy, w, h, color);
        box(sx - w / 2 + 2, sy - 2, w - 4, h + 4, color);
      }
      ctx.globalAlpha = 1;
      box(x, y, 2, 5, "#d66b48");
      box(x, y - 2 - (Math.floor(t * 9) % 2), 2, 4, "#efbb73");
    }

    function crowdSign(x, floor, slogan, t, papers) {
      const frame = Math.floor(t * 3 + slogan) % 4;
      const bob = [0, -1, -2, -1][frame];
      const board = floor - [50, 46, 54, 48][slogan] + bob;
      box(x - 1, board + 15, 3, 20 - bob, "#493b42");
      box(x, board + 17, 1, 16, "#94775c");
      ctx.drawImage(art.protestSigns, 0, slogan * 22, 56, 22, round(x - 28), board, 56, 22);
      if (t >= papers) box(x - 12, board + 20, 24, 1, "#493d45");
    }

    function skylineSmoke(age, chaos) {
      for (let column = 0; column < 3; column++) {
        const x = [30, 346, 376][column] - age * 7;
        for (let i = 0; i < (chaos ? 6 : 4); i++) {
          const p = wrap(age * .19 + i * .16, 1);
          const size = round(3 + p * 12);
          const dx = x + 20 * p + i % 2 * 2;
          const dy = [75, 64, 79][column] - 54 * p;
          ctx.globalAlpha = (chaos ? .62 : .34) * (1 - p);
          box(dx, dy, size, size - 2, "#695965");
          box(dx + 2, dy - 2, size - 3, size + 1, "#695965");
        }
      }
      ctx.globalAlpha = 1;
    }

    function paperStorm(t, papers) {
      const age = t - papers;
      if (age < 0) return;
      for (let i = 0; i < 28; i++) {
        const p = age - i % 7 * .085;
        if (p < 0) continue;
        const x = wrap(i * 47 + 212 - p * (32 + i % 5 * 7), 405) - 10;
        const rise = 24 + (i * 13) % 61;
        const y = 121 - rise * Math.sin(Math.min(p, 1.7) * 1.7)
          + Math.sin(p * 5 + i) * 5;
        const edge = Math.floor(p * 7 + i) % 3;
        const w = [2, 4, 6][edge];
        box(x, y, w, 2, i % 3 === 0 ? "#d0b596" : "#ac9d96");
        if (edge !== 0) box(x + 1, y - 1, w - 2, 1, "#dfc6a5");
      }
    }

    function fallenHall(x, floor, age) {
      const top = floor - 109;
      for (const [i, [sx, sy, w, h, dx, vy]] of hallPieces.entries()) {
        const px = x + sx + w / 2 + dx * age;
        const fall = top + sy + vy * age + 155 * age * age;
        if (fall + h - 4 < floor) {
          ctx.save();
          ctx.translate(round(px), round(fall + h / 2));
          ctx.rotate((i % 2 ? 1 : -1) * (1.2 + i * .12) * age);
          ctx.drawImage(art.protestHall, sx, sy, w, h, -w / 2, -h / 2, w, h);
          ctx.restore();
        }
      }
      for (let i = 0; i < 29; i++) {
        const px = x + (i * 67) % 258 - 9;
        const height = 4 + (i * 5 + 2) % 18;
        const size = 6 + (i * 3) % 17;
        const py = floor - 6 - height * Math.min(1, age * 3.8);
        box(px, py, size, height, i % 3 ? "#514851" : "#73606a");
        box(px + 1, py - 1, size - 3, 2, "#90746e");
      }
      if (age >= .02 && age < .9) {
        for (let i = 0; i < 23; i++) {
          const spread = age * (42 + i % 7 * 18);
          const x1 = x + 191 + Math.cos(i * 2.4) * spread;
          const y = top + 50 + Math.sin(i * 2.4) * spread * .53 + age * age * 117;
          box(x1, y, 2 + i % 4, 1 + i % 3, i % 4 ? "#96746c" : "#f1b878");
        }
      }
      for (const [i, offset] of [37, 112, 184, 231].entries())
        smoke(x + offset, floor - 15, age + i * .31, true);
    }

    function burningCrowd(x, floor, age, time) {
      for (let i = 0; i < 20; i++) {
        const delay = i % 6 * .041;
        const flight = Math.max(0, age - delay);
        const facing = i < 11 ? -1 : 1;
        const px = x + 5 + i * 13 + facing * flight * (57 + i % 5 * 21);
        if (px < -21 || px > 406) continue;
        const y = floor - 1 + i % 3 * 3 - Math.abs(Math.sin(flight * 20 + i)) * 3;
        const frame = Math.floor(time * 16 + i) % 3;
        box(px - 6, floor - 1 + i % 3 * 3, 12, 1, "#4f404a");
        ctx.drawImage(fleeingCrowd.canvas, (i % 6) * fleeingWidth, frame * fleeingHeight, fleeingWidth, fleeingHeight,
          round(px - fleeingWidth / 2), round(y - fleeingHeight), fleeingWidth, fleeingHeight);
        const flame = (Math.floor(time * 12) + i) % 6;
        ctx.drawImage(art.pumpkinFlames, flame * 32, 0, 32, 32,
          round(px - 6 - facing * 6), round(y - 24), 12, 21);
        box(px - facing * (9 + i % 6), y - 25 - (Math.floor(time * 32) + i) % 8, 2, 1, "#f5b86d");
      }
    }

    function backdrop(state, chart, actorX) {
      const t = state.time;
      const cue = chart.ending;
      const age = t - cue.protest;
      const shift = actorX - root.RunnerCore.HERO_X;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      const floor = 139;
      ctx.fillStyle = "rgba(133,83,83,.20)";
      ctx.fillRect(0, 0, 384, floor);
      skylineSmoke(age, t >= cue.papers);
      const civicX = hallX(t, cue, actorX);
      const hitAge = t - cue.courthouse.impact;
      if (hitAge >= 0) {
        fallenHall(civicX, floor, hitAge);
        box(0, floor - 5, 384, 5, "#665761");
        burningCrowd(civicX, floor, hitAge, t);
        ctx.restore();
        return;
      }
      ctx.drawImage(art.protestHall, round(civicX), floor - 109);
      box(0, floor - 9, 384, 9, "#69606a");
      box(0, floor - 9, 384, 1, "#a68f83");

      // The rear line is muted and small enough to leave the windows in view.
      const rear = age * 18 - shift * .19;
      ctx.globalAlpha = .75;
      for (let i = -1; i < 30; i++) {
        const x = i * 17 - wrap(rear, 17);
        const k = i + Math.floor(rear / 17);
        const gesture = Math.floor(t * 3 + k * 1.6);
        const pose = t >= cue.papers && k % 3 ? 4 + gesture % 3 : gesture % 4;
        person(x, floor - 7 + k % 2, wrap(k * 3, 6), pose, 15, 19);
      }
      ctx.globalAlpha = 1;
      const street = age * 32 - shift * .31;
      const vanX = 45 - street;
      ctx.drawImage(art.protestVan, round(vanX - 26), floor - 26);
      if (vanX > -26 && Math.floor(t * 7) % 3 === 0) box(vanX - 4, floor - 24, 6, 1, "#abbcce");
      person(vanX + 24, floor - 1, 6, 0, 19, 24);
      person(vanX + 39, floor - 1, 7, Math.floor(t * 2) % 4, 19, 24);
      lamps(t, cue, actorX);
      const offset = 123 - street;
      for (let i = 0; i < 6; i++) {
        const x = offset + i * 81 + [0, -5, 2, 7][i % 4];
        if (x < -60 || x > 410) continue;
        const bob = Math.floor(t * 3.2 + i * 1.9) % 4;
        if (i % 3 === 1) smoke(x + 22, floor - 25, age + i, t >= cue.papers);
        crowdSign(x, floor - 2, i % 4, t, cue.papers);
        person(x + 8, floor - 1, [0,2,5,4][i % 4], bob, 21, 27);
        const tossing = t >= cue.papers + i % 3 * .08;
        const gesture = tossing ? 4 + Math.floor((t - cue.papers) * 4.5 + i) % 3 : (bob + 2) % 4;
        person(x + 31, floor - 3, [3,1,4,5][i % 4], gesture, 21, 26);
      }
      for (let i = -1; i < 8; i++) {
        const x = i * 82 - wrap(street, 82);
        box(x, floor - 8, 41, 2, "#9b9391");
        box(x, floor - 7, 2, 8, "#736b71");
        box(x + 39, floor - 7, 2, 8, "#736b71");
        for (let j = 1; j < 6; j++) box(x + 6 * j, floor - 6, 1, 6, "#867b7d");
        box(x, floor - 2, 41, 1, "#92878a");
      }
      paperStorm(t, cue.papers);
      ctx.restore();
    }

    function runningPerson(variant, stride, bob) {
      const [costume, trousers, shoes] = runnerCostumes[variant];
      for (const [phase, shade] of [[(stride + 2) % 4, "#3e3641"], [stride, trousers]]) {
        const [toe, lift] = strideFeet[phase];
        const knee = round(toe / 2);
        box(knee - 1, 3 + bob, 4, 6, shade);
        box(Math.min(knee, toe) - 1, 7 + Math.min(0, lift + 2), Math.abs(knee - toe) + 4, 4, shade);
        box(toe - 3, 11 + lift, 6, 2, shoes);
      }
      ctx.drawImage(art.protestPeople, costume * 24, stride * 32, 24, 23, -12, -18 + bob, 24, 23);
    }

    function activeMob(object, state, actorX, x, feet, appear) {
      const hit = state.outcomes.get(object.id);
      const knocked = hit?.kind === "punch" && state.time >= hit.time;
      const afterHit = knocked ? state.time - hit.time : 0;
      if (knocked && afterHit > .52) return;
      const variant = object.variant;
      const stride = Math.floor(((knocked ? hit.time : state.time) - appear) * 12) % 4;
      const bob = [0, -1, -2, -1][stride] + (variant === "leafletRunner" ? 2 : 0);
      const floor = feet;
      if (knocked) {
        x = actorX + objectDistance(object, hit.time) + 95 * afterHit;
        feet -= Math.sin(Math.PI * afterHit / .52) * 25 - 9 * afterHit;
      }
      box(x - 9, floor, 18, 1, "#4b4550");
      ctx.save();
      ctx.translate(round(x), round(feet - 13));
      if (knocked) ctx.rotate(Math.floor(afterHit * 16) * .12);
      runningPerson(variant, stride, bob);
      if (variant === "signBearer") {
        box(5, -13 + bob, 2, 18, "#614947");
        ctx.drawImage(art.protestSigns, 0, 0, 56, 22, -9, -24 + bob, 34, 13);
      } else if (variant === "megaphone") {
        const distance = x - actorX;
        const reach = object.punchRange ?? 38;
        const ready = !knocked && distance > 0 && distance <= reach;
        const warning = !knocked && distance > 0 && distance <= reach + 24;
        box(-13, -10 + bob, 3, 10, ready ? "#fae197" : "#d8c6ae");
        box(-11, -9 + bob, 4, 8, "#9b9091");
        box(-8, -8 + bob, 5, 6, "#ded0b5");
        box(-4, -6 + bob, 3, 3, "#776670");
        box(-5, -2 + bob, 2, 4, "#937260");
        if (warning || (!knocked && stride === 2)) {
          const color = ready ? "#fae197" : "#e5b984";
          box(-20, -11 + bob, ready ? 4 : 3, 2, color);
          box(-21, -6 + bob, ready ? 5 : 3, 2, color);
          box(-19, -1 + bob, 3, 1, color);
        }
      } else {
        box(0, -4 + bob, 12, 7, "#695457");
        box(1, -6 + bob, 12, 5, "#c9b394");
        box(3, -7 + bob, 9, 2, "#f2d6a8");
        box(5, -2 + bob, 6, 1, "#fae197");
        box(15 + stride * 3, -8 - stride, 5, 2, "#dab991");
        box(21 + stride * 2, -3 - stride * 2, 4, 2, "#bba18d");
      }
      ctx.restore();
    }

    function obstacle(variant, x, y) {
      if (variant === "fence") {
        box(x - 12, y - 16, 25, 9, "#45424b");
        box(x - 11, y - 15, 23, 7, "#b6aba0");
        for (let i = 0; i < 3; i++)
          for (let row = 0; row < 6; row++) box(x - 10 + i * 7 + Math.floor((5 - row) / 2), y - 14 + row, 3, 1, "#995e58");
        box(x - 9, y - 7, 3, 7, "#555662"); box(x + 7, y - 7, 3, 7, "#555662");
        box(x - 11, y - 2, 6, 2, "#414552"); box(x + 5, y - 2, 6, 2, "#414552");
      } else {
        box(x - 10, y - 12, 20, 12, "#4d4245");
        box(x - 9, y - 11, 18, 9, "#92745e");
        box(x - 8, y - 10, 16, 2, "#af8f70");
        box(x - 5, y - 10, 1, 8, "#756050"); box(x + 4, y - 10, 1, 8, "#756050");
        box(x - 7, y - 14, 15, 3, "#d3bd99"); box(x + 1, y - 15, 9, 1, "#e6ceb0");
        box(x - 3, y - 9, 6, 4, "#c1ab92");
      }
    }

    function actors(state, chart, actorX) {
      const age = state.time - chart.ending.protest;
      // Wind catches the discarded handbills in the gutter, below the playing line.
      for (let i = -1; i < 10; i++) {
        const x = i * 45 - wrap(age * 98, 45);
        const k = Math.floor(age * 98 / 45) + i;
        box(x, 165 + wrap(k * 3, 5), 5, 1, "#928381");
        box(x + 2, 164 + wrap(k * 3, 5), 4, 1, "#b1a096");
      }
      for (const object of chart.ending.encounters) {
        const appear = object.appear ?? chart.ending.protest;
        if (object.look !== "protest" || state.time < appear) continue;
        const x = actorX + objectDistance(object, state.time);
        if (x < -56 || x > 412) continue;
        if (object.kind === "gopnik") activeMob(object, state, actorX, x, object.y, appear);
        else obstacle(object.variant, x, object.y);
      }
    }

    return { backdrop, actors, lamps, hallX };
  }
  root.ProtestSquare = { imageFiles, create };
})(globalThis);
