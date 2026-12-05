(function (root) {
  "use strict";
  const { HERO_X, SPEED, junglePosition, streetHeight } = root.RunnerCore;
  const imageFiles = {
    jungleSoldier: "jungle-soldier.png", jungleBlood: "jungle-blood.png",
    jungleGun: "jungle-machine-gun.png", jungleExplosion: "jungle-explosion.png",
  };
  function create(ctx, art, { tintImage, tintColors }) {
    const reducedMotion = root.matchMedia("(prefers-reduced-motion: reduce)");
    const soldier = filter => ({
      image: tintImage(art.jungleSoldier, filter),
      leg: tintColors(["#222b29", "#626e49", "#91936b"], filter),
    });
    const standing = soldier("saturate(.62) sepia(.17) brightness(.88)");
    const wounded = soldier("sepia(.25) saturate(.75) brightness(1.25)");
    const blood = tintImage(art.jungleBlood, "saturate(.72) brightness(.77)");
    const explosion = tintImage(art.jungleExplosion, "saturate(.7) sepia(.18)");
    const gunPalette = "sepia(.22) brightness(1.25)";
    const machineGun = tintImage(art.jungleGun, gunPalette);
    const [grip, barrel, flash, flashCore] = tintColors(["#8f9a65", "#a7ad74", "#e9a04d", "#ffe6a0"], gunPalette);
    const box = (x, y, w, h, color) => {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), w, h);
    };
    function pose(x, y, hop, facing, hurt = false, stride) {
      ctx.save();
      ctx.translate(Math.round(x), Math.round(y));
      ctx.scale(facing, 1);
      const { image, leg: [outline, shade, light] } = hurt ? wounded : standing;
      // The source uses 32×32 cells. Assemble the feet below the jacket.
      const running = stride !== undefined;
      const frame = Number(running ? stride > 0 : hop > .45);
      const lean = hop > .5 ? 1 : 0;
      ctx.drawImage(image, frame * 32, 0, 32, 28, -16 + lean, -36, 32, 28);
      if (running) {
        const swing = Math.round(stride * 7);
        const trailingFoot = Math.round(Math.abs(stride) * 5);
        box(-3 - swing, -9, 4, 8 - trailingFoot, outline);
        box(-2 - swing, -9, 2, 6 - trailingFoot, shade);
        box(-4 - swing, -3 - trailingFoot, 6, 2, outline);
        box(-1 + swing, -9, 4, 9, outline);
        box(swing, -9, 2, 6, shade);
        box(1 + swing, -8, 1, 4, light);
        box(-2 + swing, -2, 6, 2, outline);
        ctx.restore();
        return;
      }
      const tuck = hop > .25 ? 2 : 0;
      // Extend one readable supporting shin; keep the jacket, hands and original shading.
      box(-2 + tuck, -9 - tuck, 5, 9, outline);
      box(-1 + tuck, -9 - tuck, 3, 6, shade);
      box(tuck, -8 - tuck, 1, 5, light);
      box(-4 + tuck, -2 - tuck, 7, 2, outline);
      ctx.restore();
    }
    function leaves(soldier, position, time) {
      const age = time - soldier.spawn;
      if (soldier.entry !== "tree" || age < 0 || age > .32) return;
      const t = age / .32;
      const branchX = soldier.x + 23;
      const branchY = soldier.y - 60;
      for (let i = 0; i < 5; i++) {
        const x = branchX + (i - 2) * (3 + t * 10);
        const y = branchY - Math.sin(t * Math.PI) * (4 + i) + t * t * 23;
        box(x, y, 3, 2, i % 2 ? "#8b995a" : "#425d3d");
      }
      if (position.entering && age < .10) {
        ctx.drawImage(art.jungleBotany, 0, 0, 165, 54, Math.round(branchX - 33), -2, 66, 52);
      }
    }
    // Solve the time to reach the trailing edge of the path or the near bank.
    function fallTime(y, ground, lift, gravity) {
      return (lift + Math.sqrt(lift * lift + 2 * gravity * Math.max(0, ground - y))) / gravity;
    }

    function casualty(outcome, soldier, facing, time, terrain) {
      const age = time - outcome.time;
      if (age < 0) return;

      // These X values use the camera position at the hit. Subtract the same
      // scroll as the terrain so a landed mark keeps its spot on the ground.
      const scroll = age * SPEED;
      // Allow for the landing drift, rotated body, and furthest blood drops.
      if (outcome.x - scroll < -48) return;
      const bank = soldier.entry === "below";
      const groundAt = x => streetHeight(terrain, outcome.time + (x - HERO_X) / SPEED) + (bank ? 41 : 1);
      const landingX = outcome.x + (soldier.entry === "left" ? 13 : -facing * 17);
      const startY = outcome.y - 17;
      const stopY = groundAt(landingX) - 7;
      const landAt = fallTime(startY, stopY, 20, 1050);
      const bodyX = t => landingX + (outcome.x - landingX) * (1 - Math.min(1, t / landAt)) ** 2;
      const bodyY = t => t >= landAt ? stopY : startY - 20 * t + 525 * t * t;

      if (age < .23) {
        const frame = Math.min(6, Math.floor(age * 28));
        ctx.drawImage(blood, frame * 32, 0, 32, 32,
          Math.round(outcome.x - scroll - 14), Math.round(startY - 14), 32, 32);
      }

      // Emit a short trail while the body drops. A landed drop becomes a
      // stain at its own contact point, based only on song time.
      for (let i = 0; i < 9; i++) {
        const emitted = i * .031;
        const elapsed = age - emitted;
        if (elapsed < 0) break;
        const fromX = bodyX(emitted);
        const fromY = bodyY(emitted) - 3;
        const toX = fromX + (i % 2 ? facing : -facing) * (5 + i * 2);
        const ground = groundAt(toX);
        const lift = 12 + i % 3 * 22;
        const flight = fallTime(fromY, ground, lift, 820);
        const progress = Math.min(1, elapsed / flight);
        const x = fromX + (toX - fromX) * progress - scroll;
        if (elapsed >= flight) {
          box(x - 1, ground, i % 3 ? 3 : 5, 1, "#6d2d34");
          continue;
        }
        const y = Math.min(groundAt(x + scroll) - 1, fromY - lift * elapsed + 410 * elapsed * elapsed);
        box(x, y, i % 3 ? 2 : 3, elapsed > .14 ? 3 : 2, i % 2 ? "#862e34" : "#b3443e");
      }

      if (age >= landAt) {
        const x = landingX - scroll;
        const y = groundAt(landingX);
        const spread = Math.floor(Math.min(1, (age - landAt) / .32) * 11);
        box(x - 7 - spread, y - 1, 16 + spread * 2, 2, "#6d2d34");
        box(x - 5, y + 1, 12 + spread, 1, "#862e34");
      }

      ctx.save();
      ctx.translate(Math.round(bodyX(age) - scroll), Math.round(bodyY(age)));
      ctx.rotate(-facing * Math.min(1, age / Math.min(landAt, .27)) * Math.PI / 2);
      pose(0, 17, 0, facing, age < .06);
      ctx.restore();
    }
    function crowd(state, chart) {
      const time = state.time;
      if (time >= chart.jungleCombat.end) return;
      for (const soldier of chart.jungleCombat.soldiers) {
        if (time < soldier.spawn) continue;
        const running = soldier.entry === "runner";
        const facing = !running && soldier.x < HERO_X ? 1 : -1;
        const outcome = state.outcomes.get(soldier.id);
        if (outcome?.kind === "shot") {
          casualty(outcome, soldier, facing, time, chart.terrain);
          continue;
        }
        if (outcome || (!running && time - soldier.spawn > .46)) continue;
        const position = junglePosition(soldier, time, chart.terrain);
        if (running) {
          const { x, y, stride } = position;
          if (x < -36) continue;
          const dust = ((time - soldier.spawn) * 13) % 1;
          box(x - 9, y, 18, 2, "#364438");
          box(x + 12 + dust * 13, y - 1 - dust * 4, 4, 2, "#a38554");
          box(x + 21 + dust * 9, y - dust * 4, 3, 1, "#c6a96a");
          pose(x, y, 0, facing, false, stride);
          continue;
        }
        if (soldier.entry !== "tree") box(position.x - 7, soldier.y, 13, 2, "#364438");
        pose(position.x, position.y, position.hop, facing);
        leaves(soldier, position, time);
        if (!position.entering && position.hop < .12) {
          box(position.x - 9, soldier.y - 1, 3, 1, "#9b8d61");
          box(position.x + 6, soldier.y, 4, 1, "#9b8d61");
        }
      }
    }
    function gun(state, actorX) {
      const shot = state.shot;
      if (!shot.active || state.recoverAt !== Infinity) return;
      const age = state.time - shot.time;
      const firing = age >= 0 && age < .036;
      const facing = shot.facing;
      const x = actorX + facing * 3, y = Math.round(state.y - 16);
      const targetX = firing ? shot.x : shot.aimX;
      const targetY = firing ? shot.y : shot.aimY;
      const angle = targetX == null ? .08 : Math.atan2(targetY - y, Math.abs(targetX - x));
      const recoil = firing ? 1 : 0;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(facing, 1);
      ctx.rotate(angle);
      ctx.drawImage(machineGun, -recoil, -3, 17, 8);
      box(3 - recoil, 2, 4, 3, grip);
      box(11 - recoil, 1, 3, 2, barrel);
      if (firing) {
        box(16, -2, 7, 3, flash);
        box(18, -1, 8, 1, flashCore);
      }
      ctx.restore();
      if (firing && !reducedMotion.matches) {
        const muzzleX = x + facing * 25 * Math.cos(angle);
        const muzzleY = y + 25 * Math.sin(angle);
        ctx.strokeStyle = "#f3cf80";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(Math.round(muzzleX), Math.round(muzzleY));
        ctx.lineTo(Math.round(targetX), Math.round(targetY));
        ctx.stroke();
        box(targetX - 2, targetY - 1, 4, 2, "#f7d798");
      }
      if (age >= 0 && age < .095) box(x - facing * age * 54, y - 4 - Math.sin(age * 28) * 6, 2, 1, "#caa15e");
    }
    function bombardment(time, combat) {
      for (const bomb of combat.bombs) {
        if (time < bomb.start) continue;
        const age = time - bomb.impact;
        if (age < 0) {
          const t = (time - bomb.start) / (bomb.impact - bomb.start);
          const originX = 420 - (bomb.start - combat.helicopterStart) * combat.helicopterSpeed;
          const x = originX + (bomb.x - originX) * t;
          const y = 66 + 94 * t * t;
          box(x - 3, y - 9, 7, 17, "#252e31");
          box(x - 2, y - 7, 2, 12, "#838572");
          box(x - 3, y - 4, 7, 3, "#c2a46d");
          box(x - 6, y - 12, 4, 6, "#4a5248");
          box(x + 3, y - 12, 4, 6, "#4a5248");
          box(x - 2, y + 8, 5, 2, "#181f29");
          for (let n = 1; n < 4; n++) box(x - 1, y - 15 - n * 5, 2, 3, "#85836a");
        } else if (age < .65) {
          const frame = Math.min(9, Math.floor(age * 24));
          ctx.drawImage(explosion, frame * 128, 0, 128, 80, bomb.x - 64, 91, 128, 80);
          for (let i = 0; i < 9; i++) {
            const dx = (i - 4) * age * 80;
            const y = 164 - (55 + i % 3 * 30) * age + 140 * age * age;
            box(bomb.x + dx, y, 3, 3, i % 3 ? "#4b423a" : "#c08a50");
          }
        }
      }
    }
    return { crowd, gun, bombardment };
  }
  root.JungleScene = { imageFiles, create };
})(globalThis);
