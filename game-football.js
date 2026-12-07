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
  const slideLead = .39;
  const poweredTackle = cue.tackles[2];
  const burnPhases = [
    [.155, "burning"], [.305, "charred"], [.46, "scorched"], [.615, "exposed"],
    [.76, "bones"], [.865, "cracking"], [.94, "fragments"], [1, "dust"],
  ];

  function tackleFrame(slide, actorX, time) {
    const age = time - (slide.time - slideLead);
    const powered = slide.time === poweredTackle;
    const windup = ease((age + .40) / .40);
    const lunge = clamp(age / slideLead);
    const offset = powered ? 31 * windup * (1 - lunge ** 2) : 0;
    return {
      x: actorX + objectDistance(slide, time) + offset,
      age,
      charged: powered && age >= 0 && age < slideLead + .15,
    };
  }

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
    const burnAge = age - keeperImpact;
    const keeperBurn = burnAge >= 0;
    // Leave the settled pile on screen even after the late shot.
    const burnDuration = Math.min(2.18, cue.end - strike - keeperImpact - .24);
    const burnProgress = clamp(burnAge / burnDuration);
    const remains = keeperBurn ? burnPhases.find(([end]) => burnProgress < end)?.[1] ?? "ash" : "none";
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
      remains, burnAge, burnProgress, cheer: goal,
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
    function raisedHands() {
      const { width, height } = art.footballStand;
      const canvas = () => Object.assign(document.createElement("canvas"), { width, height });
      const stand = canvas().getContext("2d", { willReadFrequently: true });
      stand.drawImage(art.footballStand, 0, 0);
      const pixels = stand.getImageData(0, 0, width, height).data;
      const color = (x, y) => {
        const offset = (y * width + x) * 4;
        return pixels[offset] * 65536 + pixels[offset + 1] * 256 + pixels[offset + 2];
      };
      const skinTones = new Set([0xc4aa8f, 0xaca194, 0x9a8c83, 0x7c777f, 0xb09b89]);
      const spectators = [];
      for (const y of [61, 66, 71, 80, 85, 90]) {
        for (let x = 1; x < width - 2; x++) {
          const skin = color(x, y);
          if (!skinTones.has(skin) || color(x - 1, y) === skin) continue;
          spectators.push({ x, y, skin, sleeve: color(x, y + 3) });
        }
      }
      const css = value => "#" + value.toString(16).padStart(6, "0");
      return [0, 1, 2, 1].map((pose, phase) => {
        const layer = canvas().getContext("2d");
        for (const { x, y, skin, sleeve } of spectators) {
          const armTop = y - 2 - (x + y + pose) % 2;
          const outward = (x + phase) % 3 === 0;
          layer.fillStyle = css(sleeve === 0x283749 ? 0x768495 : sleeve);
          layer.fillRect(x - 1, armTop + 1, 1, y - armTop + 1);
          layer.fillRect(x + 2, armTop + 1, 1, y - armTop + 1);
          layer.fillStyle = css(skin);
          layer.fillRect(x - 1 - Number(outward), armTop, 1, 1);
          layer.fillRect(x + 2 + Number(outward), armTop, 1, 1);
        }
        return layer.canvas;
      });
    }
    const crowdPoses = raisedHands();
    function supporters(frame, time) {
      const scroll = Math.floor(frame.camera * .24);
      const celebration = frame.cheer ? 1 : 0;
      if (frame.cheer) ctx.drawImage(crowdPoses[Math.floor(frame.netRip * 9) % crowdPoses.length], -scroll, 0);
      for (const [i, homeX] of [31, 139, 322, 475].entries()) {
        const x = homeX - scroll;
        const beat = Math.floor(time * 6 + i) % 4;
        const lean = [0, 1, 1, -1][beat];
        const tipY = 73 - celebration * (9 + beat);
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
    function ashes(x, ground, burnProgress) {
      const crumble = ease((burnProgress - .68) / .32);
      if (!crumble) return;
      const w = 17 * crumble;
      poly([[x-w-3,ground],[x-w*.72,ground-2],[x-w*.34,ground-5*crumble],
        [x+w*.14,ground-8*crumble],[x+w*.45,ground-4*crumble],[x+w+2,ground-1]], "#33343b");
      poly([[x-w*.78,ground-1],[x-w*.33,ground-4*crumble],[x+w*.14,ground-7*crumble],
        [x+w*.45,ground-3*crumble],[x+w*.63,ground-1]], "#727178");
      for (let i = 0; i < 12; i++) {
        const dx = ((i * 13) % 31 - 15) * crumble;
        const y = ground - crumble * (1 + (i * 7) % 4);
        rect(x + dx, y, i % 3 ? 1 : 2, 1, i % 2 ? "#929098" : "#50515b");
      }
    }
    function skeleton(x, ground, cracking = false) {
      const collapse = cracking ? .67 : 0;
      const bone = "#d8d1b3", light = "#f4e3b8", shade = "#92928a";
      const headX = x - 15 + 3 * collapse;
      const shoulderY = ground - mix(8, 3, collapse);
      const skullY = shoulderY - mix(5, 1, collapse);
      poly([[headX-5,skullY+2],[headX-3,skullY],[headX+1,skullY],[headX+4,skullY+3],
        [headX+3,skullY+6],[headX,skullY+6],[headX-1,skullY+8],[headX-4,skullY+7]], bone);
      rect(headX - 3, skullY + 2, 4, 1, light);
      rect(headX - 3, skullY + 4, 2, 2, "#343740");
      rect(headX - 5, skullY + 6, 3, 1, shade);
      const breakWidth = cracking ? 2 : 0;
      line(headX + 3, shoulderY, x - breakWidth, ground - 5, shade, 2);
      line(x + breakWidth, ground - 5 + breakWidth, x + 8, ground - 3, shade, 2);
      for (let i = 0; i < 4; i++) {
        if (cracking && i === 2) continue;
        const ribX = x - 8 + i * 3;
        const ribY = shoulderY + i * .8;
        line(ribX, ribY - 2 + collapse, ribX + 3, ribY + 3, bone);
        rect(ribX + 1, ribY - 1 + collapse, 1, 2, light);
      }
      rect(x + 4, ground - 5, 6, 4, bone);
      line(x + 7, ground - 3, x + 17, ground - mix(7, 2, collapse), shade, 2);
      line(x + 17, ground - mix(7, 2, collapse), x + 25 - 8 * collapse, ground - 3, bone);
      line(x + 8, ground - 2, x + 17, ground - 1, light);
      line(x + 17, ground - 1, x + 23 - 5 * collapse, ground - 2, bone);
      line(x - 8, shoulderY, x - 15, ground - 2, shade, 2);
      line(x - 15, ground - 2, x - 23 + 6 * collapse, ground - 4, light);
    }
    function burnedBody(x, ground, remains) {
      if (remains === "exposed") {
        skeleton(x, ground);
        poly([[x-12,ground-11],[x-8,ground-12],[x-4,ground-9],[x-7,ground-6],[x-12,ground-7]], "#733b37");
        line(x - 10, ground - 10, x - 7, ground - 8, "#b56856");
        poly([[x+2,ground-6],[x+8,ground-7],[x+13,ground-5],[x+9,ground-2],[x+3,ground-2]], "#88473f");
        line(x + 5, ground - 5, x + 10, ground - 5, "#bb7057");
        rect(x + 18, ground - 4, 3, 2, "#7b5145");
        rect(x - 18, ground - 12, 2, 1, "#915646");
        return;
      }
      const scorched = remains === "scorched";
      const shadow = "#392a2d";
      const skin = scorched ? "#875345" : "#805f4d";
      const light = scorched ? "#b7775a" : "#a78061";
      const headY = ground - 16;
      poly([[x-21,headY+1],[x-17,headY-1],[x-12,headY+1],[x-10,headY+5],
        [x-12,headY+8],[x-17,headY+8],[x-20,headY+6]], shadow);
      poly([[x-20,headY+2],[x-16,headY],[x-12,headY+2],[x-12,headY+6],[x-16,headY+7],[x-19,headY+5]], skin);
      rect(x - 19, headY + 2, 4, 1, light);
      rect(x - 19, headY + 4, 2, 1, "#3d302f");
      poly([[x-14,ground-10],[x-9,ground-15],[x+1,ground-12],[x+9,ground-8],
        [x+18,ground-10],[x+20,ground-7],[x+25,ground-5],[x+26,ground-2],
        [x+17,ground-1],[x+9,ground-3],[x+3,ground-4],[x-7,ground-5]], shadow);
      poly([[x-12,ground-10],[x-8,ground-14],[x+1,ground-11],[x+8,ground-7],
        [x+8,ground-5],[x+1,ground-5],[x-8,ground-7]], skin);
      line(x - 8, ground - 13, x + 2, ground - 10, light);
      line(x + 8, ground - 7, x + 17, ground - 8, skin, 3);
      line(x + 17, ground - 8, x + 23, ground - 4, skin, 2);
      line(x + 8, ground - 4, x + 23, ground - 2, light, 2);
      line(x - 7, ground - 10, x - 15, ground - 4, shadow, 3);
      line(x - 15, ground - 4, x - 23, ground - 5, skin, 2);
      rect(x - 25, ground - 6, 3, 2, light);
      if (scorched) {
        poly([[x-10,ground-12],[x-5,ground-13],[x,ground-10],[x-1,ground-7],
          [x-7,ground-8]], "#8c3d37");
        line(x - 8, ground - 11, x - 3, ground - 9, "#c56752");
        line(x + 9, ground - 7, x + 15, ground - 8, "#a75448", 2);
        line(x - 14, ground - 6, x - 10, ground - 9, "#9d473b");
        rect(x - 15, headY + 1, 3, 2, "#6b3531");
      } else {
        rect(x - 4, ground - 11, 3, 1, "#be6948");
        rect(x + 14, ground - 6, 2, 1, "#b56044");
      }
    }
    function boneFragments(x, ground, dusty) {
      if (!dusty) {
        poly([[x-15,ground-6],[x-11,ground-7],[x-8,ground-5],[x-10,ground-3],[x-14,ground-3]], "#c7c0a3");
        rect(x - 14, ground - 5, 2, 1, "#45434a");
        line(x - 4, ground - 7, x - 1, ground - 5, "#d3caac");
        line(x + 3, ground - 5, x + 7, ground - 6, "#b2ac98");
        line(x + 10, ground - 2, x + 16, ground - 4, "#d2c4a5");
        rect(x + 4, ground - 3, 3, 1, "#d8c5a5");
      } else {
        rect(x - 10, ground - 4, 2, 1, "#aba294");
        rect(x + 4, ground - 5, 2, 1, "#b8ab94");
        rect(x + 12, ground - 3, 2, 1, "#a29b90");
      }
    }
    function keeper(frame, time) {
      const x = frame.keeperX;
      if (x > 407) return;
      const feet = frame.keeperFeet;
      const { remains, burnAge, burnProgress } = frame;
      const ground = feet - 6;
      shadow(x, remains === "none" ? 161 : ground, frame.keeperPose === 0 ? 21 : 36);
      if (remains === "none") {
        person(2, frame.keeperPose, x, feet);
        return;
      }
      ashes(x, ground, burnProgress);
      if (remains === "burning") {
        const uncover = ease((burnProgress - .10) / .055);
        ctx.save();
        ctx.globalAlpha = 1 - uncover;
        person(2, frame.keeperPose, x, feet);
        ctx.globalAlpha = uncover;
        burnedBody(x, ground, "charred");
        ctx.restore();
      } else if (remains === "charred" || remains === "scorched" || remains === "exposed") {
        burnedBody(x, ground, remains);
      } else if (remains === "bones" || remains === "cracking") {
        skeleton(x, ground, remains === "cracking");
      } else if (remains === "fragments" || remains === "dust") {
        boneFragments(x, ground, remains === "dust");
      }
      const heat = Math.floor(time * 17);
      if (burnProgress > .72 && burnProgress < 1) {
        const drift = (burnProgress - .72) / .28;
        for (const side of [-1, 1]) {
          for (let i = 0; i < 6; i++) {
            const float = (i * 3 + heat) % 8;
            const dx = (12 + i * 2) * (1 - drift * .52);
            rect(x + side * dx, ground - 2 - float * Math.sin(Math.PI * drift),
              1, 1, i % 2 ? "#c4ab93" : "#787382");
          }
        }
      }
      if (burnProgress > .15) {
        const smoke = 1 - ease((burnAge - 1.45) / .95);
        ctx.save();
        ctx.globalAlpha = smoke * .63;
        for (let i = 0; i < 9; i++) {
          const rise = (heat + i * 7) % 23;
          rect(x - 8 + i * 2 + Math.floor(rise * .3), ground - 4 - rise, 2 + (rise > 10), 1,
            rise < 5 ? "#aa6750" : "#a8a0a4");
        }
        ctx.restore();
      }
      if (burnProgress > .59) return;
      ctx.save();
      ctx.globalAlpha = 1 - ease((burnProgress - .14) / .45);
      for (let i = 0; i < 5; i++) {
        const base = x - 15 + i * 6, y = feet - 21 + i * 2;
        const h = 6 + (heat + i * 5) % 8;
        poly([[base-4,y],[base-2,y-h+3],[base+1,y-h+5],[base+2,y-h],[base+5,y-3],[base+4,y]], "#e75539");
        poly([[base-2,y],[base,y-4],[base+2,y-h+4],[base+4,y]], "#ffc67a");
        const rise = (heat + i * 3) % 17;
        rect(base + (rise % 5) - 2, y - 10 - rise, 1, 2, rise < 6 ? "#fff0a0" : "#cc583a");
      }
      ctx.restore();
      if (burnAge < .13) {
        const p = burnAge / .13;
        rect(x - 21 - p * 15, feet - 16 + Math.sin(p * 4) * 5, 6, 2, "#ffd386");
        rect(x + 5 + p * 12, feet - 25 - p * 7, 5, 2, "#fff0a0");
      }
    }
    function tornTurf(slide, camera, time) {
      const start = slide.time - slideLead;
      const end = Math.min(time, slide.time + .14);
      let last;
      for (let i = 0; i <= 23; i++) {
        const at = start + i * .022;
        if (at > end) break;
        const boot = tackleFrame(slide, actorAt(at), at).x - 16;
        const x = boot + cameraAt(at) - camera;
        const y = GROUND + 1 + (i * 5 % 3);
        if (last) {
          line(last.x, last.y, x, y, "#2a3831", 3);
          line(last.x, last.y - 1, x, y - 1, i % 3 ? "#805e49" : "#af8660", 2);
        }
        rect(x + i % 3, y + 3 + i % 2, 2, 1, "#334938");
        rect(x - i % 5, y - 3 - i % 4, 2, 1, i % 2 ? "#8f754f" : "#6f8d54");
        const age = time - at;
        if (age < .31 && i % 2) {
          const lift = age * (30 + i % 5 * 6) - 85 * age ** 2;
          rect(x + age * (14 + i % 4 * 8), y - 4 - lift, 2 + i % 3, 1,
            i % 3 ? "#ac925c" : "#81ce8b");
        }
        last = { x, y };
      }
    }
    function defender(slide, actorX, time, terrain) {
      const { x, age, charged } = tackleFrame(slide, actorX, time);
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
      if (age < 0) person(0, Math.floor((time + slide.time) * 12) % 6, x, GROUND);
      else {
        person(3, Math.min(2, Math.floor(age * 8)), x + 6, GROUND + 1);
        if (charged) {
          const y = GROUND + 1, flicker = Math.floor(time * 39) % 3;
          poly([[x-22-flicker,y],[x-14,y-6],[x+3,y-11],[x+7,y-8],[x-3,y-3],[x-14,y+1]], "#328b8e");
          line(x - 18, y - 2, x + 3, y - 9, "#91f3d9", 2);
          line(x - 16, y - 2, x - 6, y - 6, "#fff5c3", 2);
          rect(x + 5 + flicker * 4, y - 7, 4, 1, "#8debd9");
          rect(x - 29 - flicker, y + 1, 4, 1, "#7cd2bc");
        }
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
        if (object.look !== "football") continue;
        if (object.time === poweredTackle) tornTurf(object, frame.camera, time);
        defender(object, frame.actorX, time, chart.terrain);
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

  const api = { cue, create, imageFiles, matchFrame, tackleFrame };
  if (typeof module === "object") module.exports = api;
  else root.FootballScene = api;
})(globalThis);
