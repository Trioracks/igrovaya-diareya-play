/* Side-on stadium sequence. Positions use the same 384 × 216 grid as the runner. */
(function (root) {
  "use strict";

  const cue = root.FirstLevel.football;
  const { GROUND, HERO_X, objectDistance, objectHeight } = root.RunnerCore;
  const imageFiles = {
    footballStand: "football-stand.png",
    footballPlayers: "football-players.png",
    footballBall: "football-ball.png",
  };
  const clamp = x => Math.max(0, Math.min(1, x));
  const ease = x => { const t = clamp(x); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;
  const lateKick = cue.tackle + .70;
  const keeperImpact = .235;
  const netImpact = .35;
  const ballExit = .485;

  function cameraAt(time) {
    const brake = cue.tackle - .18;
    const coast = cue.whistle - brake;
    const t = clamp((time - brake) / coast);
    return 120 * (Math.min(time, brake) - cue.start + coast * (1 - (1 - t) ** 3) / 3);
  }

  function actorAt(time) {
    return HERO_X + 66 * ease((time - cue.start) / (cue.whistle - cue.start));
  }

  // x is measured along the player's running lane. The far touchline recedes to the right.
  function pitchX(x, y) {
    return 192 + (x - 192) * (1 + (y - GROUND) * .0023) - (y - GROUND) * .71;
  }

  function matchFrame(state) {
    const time = state.time;
    const camera = cameraAt(time);
    const actorX = actorAt(time);
    const result = state.outcomes.get("football-slide");
    const clear = result?.kind === "clear";
    const strike = clear ? result.time : lateKick;
    const age = time - strike;
    const goalX = 213 + cameraAt(cue.whistle) - camera;
    const homeGoalX = 43 - camera;
    const midfieldX = (homeGoalX + goalX) / 2;
    const netX = pitchX(goalX + 32, 144);
    const keeperX = pitchX(goalX + 16, 161);
    const diving = ease((age - .055) / (keeperImpact - .055));
    const keeperBurn = age >= keeperImpact;
    const knockback = ease((age - keeperImpact) / .24);
    const netRip = age - netImpact;
    const goal = netRip >= 0;
    const refX = mix(404, actorAt(cue.whistle) + 32, ease((time - cue.referee) / (cue.whistle - cue.referee)));
    let ball;
    if (age < 0) {
      const step = (time - cue.start) * 2.45;
      const align = ease((time - (cue.tackle - .31)) / .24);
      const legY = result?.kind === "bump" ? GROUND : state.y;
      const bounce = Math.abs(Math.sin(Math.PI * step));
      ball = {
        x: actorX + 15 + 12 * bounce * (1 - align),
        y: mix(GROUND - 5 - bounce * 7 - Math.max(0, GROUND - state.y) * .83, legY - 8, align),
      };
    } else {
      const startY = (clear ? result.y ?? GROUND : GROUND) - 8;
      const hitX = keeperX - 11;
      const hitY = 138;
      const netY = 131;
      if (!keeperBurn) {
        const t = clamp(age / keeperImpact);
        ball = { x: mix(actorAt(strike) + 15, hitX, t), y: mix(startY, hitY, t) - Math.sin(Math.PI * t) * 8 };
      } else if (!goal) {
        const t = clamp((age - keeperImpact) / (netImpact - keeperImpact));
        ball = { x: mix(hitX, netX, t), y: mix(hitY, netY, t) };
      } else {
        const t = clamp(netRip / (ballExit - netImpact));
        ball = { x: mix(netX, 435, t), y: mix(netY, 112, t) };
      }
      ball.hot = true;
    }
    return {
      camera, actorX, homeGoalX, midfieldX, goalX, refX, ball, goal, age, strike, netRip,
      keeperHitAt: strike + keeperImpact, netTearAt: strike + netImpact,
      keeperX: keeperX - diving * 11 + knockback * 13,
      keeperFeet: 161 - diving * 10 + knockback * 20,
      keeperPose: keeperBurn ? 2 : age >= .055 ? 1 : 0,
      keeperBurn,
      kick: age >= -.055 && age < .155 && (clear || time >= lateKick - .055),
      idle: time >= cue.whistle,
      card: time >= cue.whistle,
    };
  }

  function create(ctx, art) {
    function rect(x, y, w, h, color) {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), w, h);
    }
    function poly(points, color) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(Math.round(points[0][0]), Math.round(points[0][1]));
      for (let i = 1; i < points.length; i++) ctx.lineTo(Math.round(points[i][0]), Math.round(points[i][1]));
      ctx.closePath(); ctx.fill();
    }
    // One-pixel chalk, goalposts and net strands keep their crisp silhouette
    // even when perspective puts successive vertices on different scanlines.
    function line(x1, y1, x2, y2, color, size = 1, missing) {
      const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1))));
      ctx.fillStyle = color;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = Math.round(mix(x1, x2, t)), y = Math.round(mix(y1, y2, t));
        if (!missing || !missing(x, y)) ctx.fillRect(x, y, size, size);
      }
    }
    const digits = [
      ["111","101","101","101","111"],
      ["010","110","010","010","111"],
    ];
    function scoreBoard(x, scored) {
      const y = 39;
      rect(x + 8, y + 22, 3, 7, "#344050"); rect(x + 41, y + 22, 3, 7, "#344050");
      rect(x, y, 52, 24, "#192437"); rect(x, y, 52, 2, "#889099");
      rect(x + 2, y + 3, 48, 18, "#313e49");
      rect(x + 4, y + 5, 44, 14, "#222e37");
      for (const [side, value] of [[0, Number(scored)], [1, 0]]) {
        const off = x + 11 + side * 20;
        digits[value].forEach((row, yy) => {
          for (let xx = 0; xx < 3; xx++) if (row[xx] === "1") rect(off + 2 * xx, y + 7 + yy * 2, 2, 1, "#f1d486");
        });
      }
      rect(x + 24, y + 9, 2, 2, "#a2a481"); rect(x + 24, y + 14, 2, 2, "#a2a481");
      rect(x + 5, y + 21, 18, 1, "#be7174"); rect(x + 28, y + 21, 18, 1, "#7297a6");
    }
    function supporters(frame, time) {
      const scroll = Math.floor(frame.camera * .24);
      const celebration = ease(frame.netRip / .14);
      for (const [i, homeX] of [31, 139, 322, 475].entries()) {
        const x = homeX - scroll;
        const beat = Math.floor(time * 6 + i) % 4;
        const lean = [0, 1, 1, -1][beat];
        const tipY = 73 - Math.round(celebration * (3 + beat));
        line(x, 87, x + lean - 1, tipY, "#afae9d");
        poly([[x+lean,tipY],[x+lean+5,tipY-2],[x+lean+9,tipY-1],[x+lean+15,tipY-2+lean],
          [x+lean+13,tipY+4+lean],[x+lean+7,tipY+5],[x+lean+2,tipY+4],[x+lean,tipY+5]], i % 2 ? "#43677c" : "#964655");
        line(x + lean + 1, tipY + 2, x + lean + 8, tipY + 2, "#d4b99d");
      }
    }
    const chalk = "#c6ceb0";
    function fieldLine(x1, y1, x2, y2, width = 1) {
      line(pitchX(x1, y1), y1, pitchX(x2, y2), y2, chalk, width);
    }
    function penaltyArea(x, side) {
      if (x < -180 || x > 540) return;
      fieldLine(x, 126, x, 215, 2);
      for (const [depth, far, near] of [[121, 135, 205], [40, 145, 189]]) {
        const edge = x + depth * side;
        fieldLine(x, far, edge, far);
        fieldLine(edge, far, edge, near, 2);
        fieldLine(edge, near, x, near, 2);
      }
      rect(pitchX(x + 76 * side, 167), 167, 3, 2, chalk);
    }
    function pitch(frame, time) {
      const { camera, homeGoalX, midfieldX, goalX } = frame;
      ctx.drawImage(art.footballStand, -Math.floor(camera * .24), 0);
      scoreBoard(234 - Math.floor(camera * .24), frame.goal);
      supporters(frame, time);
      rect(0, 125, 384, 91, "#496f5e");
      // Far edge is flatter and less saturated. Stripe spacing grows toward the near touchline.
      const firstStripe = Math.floor((camera - 110) / 98) * 98 - camera;
      for (let x = firstStripe; x < 495; x += 98) {
        poly([[pitchX(x, 125), 125], [pitchX(x + 49, 125), 125],
          [pitchX(x + 49, 216), 216], [pitchX(x, 216), 216]], "#527b63");
      }
      rect(0, 125, 384, 2, "#99a68c");rect(0, 128, 384, 1, "#718e77");
      const offset = (camera * .73) % 384;
      for (let i = 0; i < 55; i++) {
        const x = (i * 101 - offset + 768) % 384;
        const y = 135 + (i * 23) % 80;
        rect(x, y, y > 186 ? 3 : 2, 1, i % 3 ? "#5c816b" : "#406853");
      }
      penaltyArea(homeGoalX, 1);
      penaltyArea(goalX, -1);
      if (midfieldX < -100 || midfieldX > 455) return;
      fieldLine(midfieldX, 125, midfieldX, 216, 2);
      let last;
      for (let i = 0; i <= 32; i++) {
        const a = Math.PI * 2 * i / 32;
        const y = 167 + Math.sin(a) * 17;
        const x = pitchX(midfieldX + Math.cos(a) * 47, y);
        if (last) line(last[0], last[1], x, y, chalk);
        last = [x,y];
      }
      rect(pitchX(midfieldX, 167) - 1, 167, 3, 2, chalk);
    }
    function netPanel(a, b, c, d, columns, rows, missing) {
      const point = (p, q, t) => [mix(p[0], q[0], t), mix(p[1], q[1], t)];
      for (let i = 0; i <= columns; i++) {
        const t = i / columns;
        line(...point(a, b, t), ...point(d, c, t), "#97ada2", 1, missing);
      }
      for (let i = 0; i <= rows; i++) {
        const t = i / rows;
        line(...point(a, d, t), ...point(b, c, t), "#819a91", 1, missing);
      }
    }
    function goal(x, side, rip, front = false) {
      if (x < -90 || x > 465) return;
      const near = [pitchX(x, 189), 189], far = [pitchX(x, 145), 145];
      const barNear = [near[0], 126], barFar = [far[0], 99];
      const backNear = [pitchX(x + side * 35, 189), 189], backFar = [pitchX(x + side * 35, 145), 145];
      const roofNear = [near[0] + side * 26, 130], roofFar = [far[0] + side * 26, 102];
      const frame = front ? [[near,barNear],[barNear,barFar]] : [[barFar,far]];
      if (front) {
        netPanel(barNear, barFar, roofFar, roofNear, 7, 3);
        netPanel(barNear, roofNear, backNear, near, 4, 8);
        line(...roofNear,...backNear,"#b1b9a6");
      } else {
        poly([near,far,backFar,backNear], "#436958");
        const holeX = pitchX(x + side * 32, 144), holeY = 131;
        const size = 4 + 13 * ease(rip / .13);
        const hole = rip < 0 ? undefined : (px, py) => {
          const dx = px - holeX, dy = py - holeY;
          return dx ** 2 + (dy * 1.55) ** 2 < (size + (px + 2 * py) % 4) ** 2;
        };
        netPanel(roofNear, roofFar, backFar, backNear, 7, 7, hole);
        if (hole) {
          line(holeX - size - 5, holeY - 5, holeX - size + 2, holeY - 3, "#b1b9a6");
          line(holeX - 3, holeY + size * .71, holeX, holeY + size * .49, "#b1b9a6");
          line(holeX + size * .57, holeY - size * .59, holeX + size * .52, holeY - size * .39, "#a9ae9d");
        }
        line(...backNear,...backFar,"#b1b9a6");
      }
      for (const [a,b] of frame) {
        line(...a,...b,"#435761",3); line(...a,...b,"#eee1be",2);
      }
    }
    function person(row, frame, x, feet, height = 48) {
      ctx.drawImage(art.footballPlayers, frame * 48, row * 48, 48, 48,
        Math.round(x) - 24, Math.round(feet) - height + 2, 48, height);
    }
    function shadow(x, y, w) {
      rect(x - w / 2, y - 1, w, 2, "#355549");
    }
    function keeper(frame, time) {
      const x = frame.keeperX;
      if (x > 407) return;
      const feet = frame.keeperFeet;
      shadow(x, 161, frame.keeperPose === 0 ? 21 : 29);
      person(2, frame.keeperPose, x, feet);
      if (!frame.keeperBurn) return;
      const heat = Math.floor(time * 17);
      for (let i = 0; i < 5; i++) {
        const base = x - 15 + i * 6, y = feet - 21 + i * 2;
        const h = 6 + (heat + i * 5) % 8;
        poly([[base-4,y],[base-2,y-h+3],[base+1,y-h+5],[base+2,y-h],[base+5,y-3],[base+4,y]], "#e75539");
        poly([[base-2,y],[base,y-4],[base+2,y-h+4],[base+4,y]], "#ffc67a");
        const rise = (heat + i * 3) % 17;
        rect(base + (rise % 5) - 2, y - 10 - rise, 1, 2, rise < 6 ? "#fff0a0" : "#cc583a");
      }
      if (frame.age - keeperImpact < .13) {
        const p = (frame.age - keeperImpact) / .13;
        rect(x - 21 - p * 15, feet - 16 + Math.sin(p * 4) * 5, 6, 2, "#ffd386");
        rect(x + 5 + p * 12, feet - 25 - p * 7, 5, 2, "#fff0a0");
      }
    }
    function defender(slide, actorX, time, terrain) {
      const x = actorX + objectDistance(slide, time);
      if (x < -35 || x > 411) return;
      if (slide.id === "football-slide") {
        const y = objectHeight(slide, time, terrain);
        const runFrame = Math.floor((time + slide.time) * 12) % 6;
        const sinceTakeoff = time - slide.time + (slide.leap ?? cue.leap)?.lead;
        const bracing = sinceTakeoff < 0 && sinceTakeoff >= -.14;
        const pose = y < GROUND - 2 ? (time < slide.time ? 2 : 4) : bracing ? 0 : runFrame;
        shadow(x, GROUND, y < GROUND - 10 ? 13 : 22);
        person(0, pose, x, y, bracing ? 42 : 48);
        if (sinceTakeoff >= 0 && sinceTakeoff < .12) {
          rect(x + 6 + sinceTakeoff * 40, GROUND - 3 - sinceTakeoff * 18, 3, 1, "#b4ab73");
          rect(x + 14 + sinceTakeoff * 45, GROUND - 1, 2, 1, "#9fa171");
        }
        return;
      }
      shadow(x, GROUND, 22);
      const age = time - (slide.time - .39);
      if (age < 0) person(0, Math.floor((time + slide.time) * 12) % 6, x, GROUND);
      else {
        person(3, Math.min(2, Math.floor(age * 8)), x + 6, GROUND + 1);
        for (let i = 0; i < 4; i++) {
          const dx = (i * 7 + Math.floor(time * 62)) % 24;
          rect(x + 18 + dx, GROUND - Math.sin(Math.PI * dx / 24) * (3 + i), 2, 1, "#b4ab73");
        }
      }
    }
    function referee(frame, time) {
      const x = frame.refX;
      if (x > 409) return;
      shadow(x, GROUND, 18);
      person(1, frame.card ? 5 : Math.floor(time * 14) % 5, x, GROUND);
      if (frame.card) {
        const top = GROUND - 47 - Math.round(ease((time - cue.whistle) / .10) * 3);
        rect(x + 1, top, 9, 12, "#362831");
        rect(x + 2, top + 1, 7, 10, "#f34342");
        rect(x + 2, top + 1, 6, 1, "#ff9b75");
        rect(x + 3, top + 12, 3, 2, "#d19a79");
      }
    }

    function drawBall(frame, time) {
      const { ball } = frame;
      if (ball.x > 429) return;
      shadow(ball.x, frame.goal ? 168 : GROUND, 6);
      if (ball.hot) {
        const { x, y } = ball;
        const length = Math.min(42, 8 + frame.age * 180);
        const flicker = Math.floor(time * 29) % 4;
        poly([[x-length,y+2],[x-11,y-3],[x-8,y-7],[x+5,y-5],[x+9,y],[x+4,y+6],[x-7,y+6]], "#ae3c38");
        poly([[x-length*.73,y+1],[x-10,y-2],[x-6,y-5],[x+4,y-4],[x+6,y],[x+3,y+4],[x-7,y+4]], "#f78445");
        rect(x - 2, y - 3, 6, 6, "#fff0a5");
        rect(x + 2, y - 2, 3, 3, "#fffbd0");
        rect(x - length - 3 - flicker, y + 1, 3, 1, "#e65b3a");
        rect(x - length * .63, y - 4 + flicker, 3, 1, "#fca35d");
      } else {
        ctx.drawImage(art.footballBall, Math.floor(time * 13) % 4 * 10, 0, 9, 9, Math.round(ball.x) - 4, Math.round(ball.y) - 4, 9, 9);
      }
    }

    function draw(state, chart, drawHero) {
      const time = state.time;
      const frame = matchFrame(state);
      pitch(frame, time);
      goal(frame.homeGoalX, -1, -1);
      goal(frame.goalX, 1, frame.netRip);
      keeper(frame, time);
      for (const object of chart.objects) {
        if (object.look === "football") defender(object, frame.actorX, time, chart.terrain);
      }
      shadow(frame.actorX, GROUND, state.y < GROUND - 10 ? 12 : 20);
      if (frame.kick) {
        person(4, Number(frame.age >= 0), frame.actorX, state.y);
      } else {
        drawHero(frame.actorX, frame.idle);
      }
      drawBall(frame, time);
      goal(frame.homeGoalX, -1, -1, true);
      goal(frame.goalX, 1, frame.netRip, true);
      referee(frame, time);
    }
    return { draw };
  }

  const api = { cue, create, imageFiles, matchFrame };
  if (typeof module === "object") module.exports = api;
  else root.FootballScene = api;
})(globalThis);
