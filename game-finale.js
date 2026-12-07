(function (root) {
  "use strict";

  const { HERO_X, SPEED, streetHeight } = root.RunnerCore;
  const imageFiles = { finishGoblin: "finish-goblin.png" };
  const FIELD_WIDTH = 384;
  const BOARD_WIDTH = 92;
  const clamp = value => Math.max(0, Math.min(1, value));
  const ease = value => { const t = clamp(value); return t * t * (3 - 2 * t); };

  function cameraXAt(worldTime, ending) {
    return HERO_X + 108 * ease((worldTime - ending.finish + 1.27) / 1.27);
  }

  function finishFrame(state, ending, reducedMotion = false) {
    const { time } = state;
    const worldTime = Math.min(time, ending.finish);
    const cameraX = cameraXAt(worldTime, ending);
    const signX = cameraX + (ending.finish - worldTime) * SPEED;
    const contact = state.finishContactAt ?? Infinity;
    const showCompletion = time >= contact && state.lives > 0 && (state.recoverAt ?? Infinity) === Infinity;
    const age = showCompletion ? time - contact : 0;
    const spin = showCompletion ? clamp(age / 1.82) : 0;
    const angle = Math.PI * (1 + 7 * (1 - (1 - spin) ** 2));
    const face = reducedMotion && showCompletion ? 1 : Math.cos(angle);
    const width = Math.max(4, Math.round(BOARD_WIDTH * Math.abs(face)));
    return {
      worldTime, cameraX, signX, showCompletion,
      actorX: cameraX + age * SPEED,
      portrait: face > 0,
      width,
      boardVisible: signX - width / 2 < FIELD_WIDTH && signX + width / 2 + 2 > 0,
    };
  }

  function create(ctx, art) {
    function box(x, y, width, height, color) {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), width, height);
    }

    function sign(frame, chart) {
      if (!frame.boardVisible) return;
      const x = frame.signX;
      const roadY = streetHeight(chart.terrain, chart.ending.finish);
      const top = roadY - 72;
      const w = frame.width, left = Math.round(x - w / 2);
      box(x - 12, roadY - 1, 24, 3, "#25222a");
      box(x - 7, roadY - 4, 14, 4, "#526066");
      box(x - 4, roadY - 27, 8, 24, "#252b32");
      box(x - 3, roadY - 27, 2, 23, "#748284");
      box(x + 1, roadY - 26, 1, 22, "#505852");
      box(left + 2, top + 2, w, 49, "#1c1c26");
      box(left, top, w, 49, "#445058");
      if (w < 10) {
        box(left + 1, top + 2, w - 2, 45, "#82918d");
        box(left + 2, top + 6, 1, 37, "#333b3d");
        return;
      }
      box(left + 2, top + 1, w - 4, 1, "#a9aca1");
      box(left + 3, top + 3, w - 6, 43, "#242a30");
      box(left + 4, top + 4, w - 8, 41, "#101415");
      if (frame.portrait) {
        box(left + 5, top + 5, w - 10, 39, "#212a2b");
        const portraitWidth = Math.max(1, Math.round((w - 8) * .67));
        ctx.drawImage(art.finishGoblin, Math.round(x - portraitWidth / 2), top + 5, portraitWidth, 39);
        for (const [dx, dy] of [[.15, 13], [.87, 11], [.82, 35]]) {
          const star = left + Math.round(w * dx);
          box(star - 1, top + dy, 3, 1, "#a6ac70");
          box(star, top + dy - 1, 1, 3, "#a6ac70");
        }
      } else {
        // Frame the cover's loading mark and lettering without its square margins.
        ctx.save();
        ctx.imageSmoothingEnabled = true;
        ctx.filter = "brightness(1.38)";
        ctx.drawImage(art.cover, 331, 608, 740, 412, left + 5, top + 5, w - 10, 39);
        ctx.restore();
      }
      box(left + 4, top + 45, w - 8, 1, "#6b786c");
      for (const bolt of [left + 2, left + w - 3]) {
        box(bolt, top + 4, 1, 2, "#c4bb9e");
        box(bolt, top + 44, 1, 2, "#878e7c");
      }
    }
    return { sign };
  }
  root.RunnerFinale = { imageFiles, create, finishFrame, cameraXAt };
})(globalThis);
