(function (root) {
  "use strict";

  const { SPEED, streetHeight } = root.RunnerCore;
  const { round, floor } = Math;
  const clamp = value => Math.max(0, Math.min(1, value));

  // Cut the seated guests away from their café table and replace the mugs and tails.
  // Source x coordinates are in the first 85 × 35 terrace frame of south-guests.png.
  const guests = [
    { center: 22, head: [22, 0, 13, 9], collar: [18, 9, 15, 3],
      coat: [[16, 12, 15, 2], [15, 14, 14, 3], [14, 17, 12, 3], [14, 20, 10, 3]],
      sleeve: "#a99b97", cuff: "#d0b4a1", trousers: "#48505a", crease: "#626778" },
    { center: 64, head: [51, 0, 14, 10], collar: [52, 10, 15, 3],
      coat: [[55, 13, 13, 3], [56, 16, 14, 3], [57, 19, 14, 3], [59, 22, 11, 1]],
      sleeve: "#6d5160", cuff: "#9b7780", trousers: "#58434b", crease: "#775b5e" },
  ];

  function create(ctx, art) {
    const reduced = root.matchMedia("(prefers-reduced-motion: reduce)");
    function box(x, y, w, h, color) {
      ctx.fillStyle = color;
      ctx.fillRect(round(x), round(y), w, h);
    }

    // Stepped strokes keep the elbows, chair rungs and tapered trouser legs on the pixel grid.
    function stroke(x, y, endX, endY, w, h, color) {
      const steps = Math.max(1, Math.abs(endX - x), Math.abs(endY - y));
      for (let i = 0; i <= steps; i++) {
        const p = i / steps;
        box(x + (endX - x) * p, y + (endY - y) * p, w, h, color);
      }
    }

    function guestPatch(index, patch, dx = 0, dy = 0) {
      const [x, y, w, h] = patch;
      // The local drawing axes face the board for both guests. Unmirror the right guest's art.
      ctx.save();
      ctx.scale(index ? -1 : 1, 1);
      ctx.drawImage(art.southGuests, x, 113 + y, w, h,
        x - guests[index].center + (index ? -dx : dx), -37 + y + dy, w, h);
      ctx.restore();
    }

    function chair() {
      stroke(-13, -27, -10, -13, 3, 3, "#4c3538");
      stroke(-12, -26, -10, -15, 2, 1, "#92634d");
      box(-14, -28, 7, 3, "#674740");
      box(-13, -28, 5, 1, "#b68865");
      box(-12, -24, 4, 2, "#a17b60");
      stroke(-8, -13, -11, -1, 3, 2, "#573f3e");
      stroke(6, -13, 8, -1, 2, 2, "#644744");
      box(-9, -6, 18, 2, "#785744");
      box(-10, -15, 20, 3, "#684743");
      box(-9, -15, 18, 1, "#bc8864");
    }

    function guest(index, reach, recoil) {
      const g = guests[index];
      const lean = round(reach * 2 - recoil * 3);
      ctx.save();
      ctx.translate(index ? 33 : -33, 0);
      ctx.scale(index ? -1 : 1, 1);
      chair();
      stroke(-1, -14, 8, -12, 5, 4, "#383440");
      stroke(8, -11, 6, -3, 4, 3, "#413a45");
      box(6, -2, 8, 2, "#342f38");
      stroke(-4, -15, 11, -13, 5, 5, g.trousers);
      stroke(-2, -15, 11, -13, 4, 1, g.crease);
      stroke(11, -11, 10, -4, 4, 2, g.trousers);
      box(10, -4, 4, 2, g.crease);
      box(10, -2, 8, 3, "#352e36");
      box(13, -2, 4, 1, "#85695c");
      for (const patch of g.coat) guestPatch(index, patch);
      guestPatch(index, g.collar, round(lean / 2));
      guestPatch(index, g.head, lean, -round(recoil * 2));
      ctx.restore();
    }

    function arm(index, reach, recoil, windup) {
      const g = guests[index];
      ctx.save();
      ctx.translate(index ? 33 : -33, 0);
      ctx.scale(index ? -1 : 1, 1);
      const handX = round(12 + 11 * reach - 6 * recoil - 3 * windup);
      const handY = round(-21 + 5 * reach - 12 * recoil - 6 * windup);
      const elbowX = round(1 + 6 * reach);
      stroke(-1, -26, elbowX, -19, 4, 4, g.sleeve);
      stroke(elbowX, -19, handX - 3, handY, 3, 3, g.cuff);
      stroke(handX - 3, handY, handX, handY - 1, 3, 3, "#bd775d");
      box(handX, handY - 1, 3, 1, "#ebaa81");
      ctx.restore();
    }

    function checker(x, y, light) {
      box(x - 1, y + 1, 3, 1, light ? "#93654d" : "#392f37");
      box(x - 2, y, 5, 1, light ? "#dfc18e" : "#51404a");
      box(x - 1, y - 1, 3, 1, light ? "#fff0bc" : "#77616b");
    }

    function die(x, y, double) {
      box(x - 2, y - 2, 5, 4, "#755650");
      box(x - 2, y - 3, 4, 4, "#ffebba");
      box(x - (double ? 2 : 1), y - (double ? 3 : 2), 1, 1, "#503a40");
      if (double) box(x, y - 1, 1, 1, "#503a40");
    }

    function board(recoil, move) {
      // Project each row onto the tabletop. The near rim is wider than the far rim.
      const screenX = (u, row) => round(u * (.84 + .16 * row / 14) + 2 - 2 * row / 14);
      const top = -25;
      function stripe(u, width, row, color) {
        const left = screenX(u, row);
        box(left, top + row, Math.max(1, screenX(u + width, row) - left), 1, color);
      }
      // Twelve points on each edge, six on either side of the folding bar.
      for (let row = 0; row <= 14; row++) {
        stripe(-28, 56, row, "#51393b");
        stripe(-27, 54, row, "#966246");
        if (row === 0 || row === 14) continue;
        stripe(-25, 50, row, "#bd9265");
        const depth = Math.min(row - 1, 13 - row);
        const pointWidth = [4, 3, 2, 2, 1, 1][depth];
        if (pointWidth) {
          for (let point = 0; point < 12; point++) {
            const u = -25 + point * 4 + Number(point >= 6) * 2;
            const dark = (point + Number(row > 7)) % 2;
            stripe(u + floor((4 - pointWidth) / 2), pointWidth, row, dark ? "#843e35" : "#f4ce92");
          }
        }
        stripe(-1, 2, row, "#825349");
      }
      box(-27, top + 15, 54, 2, "#5e403e");
      box(-26, top + 15, 52, 1, "#ab7651");
      box(-1, top + 14, 3, 2, "#dbab66");
      for (const [u, row, n, direction, light] of [
        [-23,2,3,1,true],[-11,12,2,-1,false],[-7,2,2,1,false],
        [7,12,3,-1,true],[19,2,2,1,false],[23,12,1,-1,false],
      ]) {
        for (let i = 0; i < n; i++) {
          const depth = row + i * direction * 2;
          checker(screenX(u, depth), top + depth, light);
        }
      }
      checker(screenX(15 - move * 8, 11) + recoil * 7, top + 11 - move * 6 - recoil * 13, true);
      checker(screenX(-19, 12) - recoil * 9, top + 12 - recoil * 10, false);
    }

    function draw(time, chart, actorX) {
      const { impact, cut } = chart.southExit;
      const x = round(actorX + (impact - time) * SPEED) + 32;
      if (x > 434 || time >= cut) return;
      const foot = round(streetHeight(chart.terrain, impact));
      const recoil = clamp((time - impact) / .105);
      const phase = ((time - impact + .66) % 1.24 + 1.24) % 1.24;
      const gesture = reduced.matches ? 1 : phase;
      const windup = Math.sin(Math.PI * clamp(gesture / .22));
      const cast = Math.sin(Math.PI * clamp((gesture - .17) / .40));
      const reply = Math.sin(Math.PI * clamp((gesture - .68) / .5));
      const toss = clamp((gesture - .27) / .32);
      ctx.save();
      ctx.translate(x, foot);
      ctx.imageSmoothingEnabled = false;
      box(-46, 0, 85, 2, "rgba(60,40,52,.28)");
      guest(0, cast, recoil);
      guest(1, reply, recoil);
      for (const side of [-1, 1]) {
        stroke(side * 20, -18, side * 19, -4, 2, 3, "#835c50");
        stroke(side * 17, -11, side * 18, -1, 3, 2, "#604348");
        box(side * 18, -8, 1, 6, "#976a50");
      }
      ctx.save();
      ctx.translate(round(recoil * 5), -round(recoil * 3));
      board(recoil, reply);
      arm(0, cast, recoil, windup);
      arm(1, reply, recoil, 0);
      if (gesture >= .27 || reduced.matches) {
        const arc = Math.sin(toss * Math.PI);
        die(-13 + toss * 9 + recoil * 15, -18 - 12 * arc - recoil * 22, false);
        die(-12 + toss * 16 + recoil * 12, -17 - 15 * arc - recoil * 18, true);
      }
      ctx.restore();
      ctx.restore();
    }
    return { draw };
  }

  root.SouthBackgammon = { create };
})(globalThis);
