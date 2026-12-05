(function (root) {
  "use strict";

  const WIDTH = 384;
  const HEIGHT = 216;
  const { HERO_X, SPEED, streetHeight } = root.RunnerCore;
  const imageFiles = {
    cemeterySky: "cemetery-sky.png", cemeteryRidge: "cemetery-ridge.png", cemeteryGraves: "cemetery-graves.png",
    cemeteryTiles: "cemetery-tiles.png", cemeteryTree: "cemetery-tree.png", cemeteryReaper: "cemetery-reaper.png",
    graveRound: "grave-round.png", graveCross: "grave-cross.png",
    jungleTreeA: "jungle-tree-a.png", jungleTreeB: "jungle-tree-b.png", jungleHelicopter: "jungle-helicopter.png",
    jungleBank: "jungle-bank.png", jungleSoil: "jungle-soil.png", jungleVine: "jungle-vine.png",
    jungleBotany: "jungle-botany.png",
    olympusKronos: "olympus-kronos.png", olympusHyperion: "olympus-hyperion.png",
  };

  function create(ctx, art, { tintImage, tintColors }) {
    const gravePalette = "hue-rotate(293deg) saturate(.31) brightness(1.26)";
    const gravePropsPalette = "saturate(.43) brightness(.86)";
    const jungleTreesPalette = "saturate(.68) sepia(.16) brightness(.84)";
    const tinted = {
      cemeterySky: tintImage(art.cemeterySky, gravePalette),
      cemeteryRidge: tintImage(art.cemeteryRidge, gravePalette),
      cemeteryGraves: tintImage(art.cemeteryGraves, gravePalette),
      cemeteryReaper: tintImage(art.cemeteryReaper, "saturate(.38) brightness(1.43)"),
      cemeteryTree: tintImage(art.cemeteryTree, gravePropsPalette),
      graveCross: tintImage(art.graveCross, gravePropsPalette),
      graveRound: tintImage(art.graveRound, gravePropsPalette),
      cemeteryBacking: tintImage(art.cemeteryTiles, "grayscale(.70) hue-rotate(307deg) brightness(.66)"),
      cemeteryStone: tintImage(art.cemeteryTiles, "grayscale(.68) hue-rotate(307deg) brightness(.95)"),
      helicopter: tintImage(art.jungleHelicopter, "hue-rotate(31deg) saturate(.42) brightness(.7)"),
      jungleBank: tintImage(art.jungleBank, "saturate(.62) brightness(.94)"),
      jungleTreeA: tintImage(art.jungleTreeA, jungleTreesPalette),
      jungleTreeB: tintImage(art.jungleTreeB, jungleTreesPalette),
      jungleVine: tintImage(art.jungleVine, "saturate(.54) brightness(.78)"),
      jungleSoil: tintImage(art.jungleSoil, "saturate(.44) brightness(.77)"),
    };
    const [rootShade, graveShade] = tintColors(["#26292f", "#2a2d32"], gravePropsPalette);

    function block(x, y, w, h, color) {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), w, h);
    }

    function silhouette(points, color) {
      ctx.beginPath();
      ctx.moveTo(...points[0]);
      for (let i = 1; i < points.length; i++) ctx.lineTo(...points[i]);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    }

    function repeated(time, speed, gap, draw) {
      const offset = Math.floor(time * speed);
      const first = Math.floor(offset / gap) - 1;
      for (let i = first; i * gap - offset <= WIDTH + gap; i++) {
        draw(i * gap - offset, i);
      }
    }

    function cloud(x, y, width, color, highlight) {
      block(x + width * .11, y + 8, width * .83, 15, color);
      block(x, y + 15, width, 8, color);
      block(x + width * .29, y + 2, width * .38, 13, color);
      block(x + width * .37, y, width * .24, 3, highlight);
      block(x + width * .17, y + 8, width * .56, 2, highlight);
    }

    function cemetery(time) {
      const age = time - 29.06;
      block(0, 0, WIDTH, HEIGHT, "#1a2130");
      ctx.drawImage(tinted.cemeterySky, 0, -11);
      repeated(age, 15, tinted.cemeteryRidge.width, x => ctx.drawImage(tinted.cemeteryRidge, x, 86));
      repeated(age, 39, tinted.cemeteryGraves.width, x => ctx.drawImage(tinted.cemeteryGraves, x, 116));
      const haze = ctx.createLinearGradient(0, 104, 0, 186);
      haze.addColorStop(0, "rgba(57,66,79,0)");
      haze.addColorStop(1, "rgba(57,66,79,.22)");
      block(0, 104, WIDTH, HEIGHT - 104, haze);

      // The approaching figure and hero face each other across the path.
      const reaperX = Math.round(291 - age * 77);
      const reaperY = 108 + Math.round(Math.sin(age * 7) * 4);
      const frame = Math.floor(age * 9) % 7;
      const halo = ctx.createRadialGradient(reaperX, reaperY - 7, 3, reaperX, reaperY - 7, 41);
      halo.addColorStop(0, "rgba(130,162,175,.42)");
      halo.addColorStop(1, "rgba(130,162,175,0)");
      block(reaperX - 46, reaperY - 48, 92, 92, halo);
      ctx.save();
      ctx.translate(reaperX, reaperY);
      silhouette([[-28,24],[-24,25],[-14,-47],[-17,-49]], "#6c717c");
      silhouette([[-15,-47],[-24,-50],[-35,-48],[-46,-42],[-52,-34],
        [-49,-45],[-40,-54],[-25,-57],[-14,-53]], "#84949f");
      silhouette([[-15,-51],[-27,-55],[-40,-52],[-48,-44],[-39,-50],[-26,-52]], "#aeb8ba");
      ctx.drawImage(tinted.cemeteryReaper, frame * 64 + 17, 16, 30, 52, -30, -52, 60, 104);
      ctx.restore();
    }

    function cemeteryGround(time, heightAt, band) {
      // The fence, roots and headstones share the same strip of earth behind the path.
      band(-18, HEIGHT, "#383b40");
      repeated(time, SPEED, 17, x => {
        const y = Math.round(heightAt(x)) - 16;
        const next = Math.round(heightAt(x + 17)) - 16;
        for (const rise of [20, 9]) {
          silhouette([[x, y - rise], [x + 17, next - rise], [x + 17, next - rise + 2],
            [x, y - rise + 2]], "#3b434d");
        }
        block(x, y - 25, 2, 26, "#525965");
        block(x + 2, y - 21, 1, 21, "#272e3b");
      });
      repeated(time, SPEED, 119, x => {
        const treeX = x + 51;
        const rootX = treeX + 42;
        const rootY = Math.round(heightAt(rootX)) - 13;
        block(rootX - 12, rootY - 1, 25, 2, rootShade);
        ctx.drawImage(tinted.cemeteryTree, treeX, rootY - 78, 99, 78);
      });

      repeated(time, SPEED, 16, (x, tile) => {
        const y = Math.round(heightAt(x + 8));
        ctx.drawImage(tinted.cemeteryBacking, 64 + tile % 4 * 16, 55, 16, 14, x, y - 25, 16, 14);
      });

      repeated(time, SPEED, 119, (x, index) => {
        const stone = index % 2 ? tinted.graveCross : tinted.graveRound;
        const stoneX = x + 22;
        const footY = Math.round(heightAt(stoneX + stone.width / 2)) - 9;
        block(stoneX - 2, footY - 1, stone.width + 4, 2, graveShade);
        ctx.drawImage(stone, stoneX, footY - stone.height);
      });

      // The atlas has a transparent grass crest and a separate opaque stone interior.
      // Keep the stone in world space beneath the walking surface as the camera advances.
      repeated(time, SPEED, 16, (x, tile) => {
        const y = Math.round(heightAt(x + 8));
        const sourceX = 304 + tile % 4 * 16;
        for (let top = y + 1; top < HEIGHT; top += 32) {
          ctx.drawImage(tinted.cemeteryStone, sourceX, 96, 16, 32, x, top, 16, 32);
        }
      });
      band(-6, 7, "#565258");
      band(-6, -4, "#716b70");
      band(5, 7, "#3f3d46");
      repeated(time, SPEED, 29, (x, index) => {
        const y = Math.round(heightAt(x)) - 2 + index % 4;
        block(x, y, 4, 1, "#443f48");
        block(x + 8, y + 1, 2, 1, "#797276");
      });
    }

    function palm(x, y, scale, shade, leaf, light, sway) {
      ctx.save();
      ctx.translate(Math.round(x), Math.round(y));
      ctx.scale(scale, scale);
      silhouette([[-7,100],[-3,50],[4,21],[15,-2],[21,0],[11,24],[6,53],[5,100]], shade);
      silhouette([[16,0],[1,-14],[-20,-9],[-39,9],[-26,5],[-32,18],[-18,7],
        [-19,16],[-8,7],[5,2],[19,6]], leaf);
      silhouette([[16,0],[27,-16],[45,-13],[60,-2],[69,15],[53,8],[53,17],[41,8],
        [40,13],[34,5],[19,6]], leaf);
      silhouette([[17,2],[30,-5],[42,0],[59,10],[68,30],[56,17],[57,28],[46,21],
        [37,10],[19,7]], shade);
      silhouette([[16,1],[5,13],[-5,23],[-9,42],[-5,33],[-1,36],[4,28],
        [7,23],[18,8]], leaf);
      silhouette([[17,1],[28,1],[39,6],[49,13],[26,6],[18,7]], light);
      silhouette([[15,1],[1,-10],[-18,-6],[-28,2],[-17,-2],[3,-4]], light);
      block(14, 4 + sway, 4, 3, light);
      ctx.restore();
    }

    function helicopterPosition(time) {
      const age = time - root.FirstLevel.jungleCombat.helicopterStart;
      return { x: Math.round(420 - age * root.FirstLevel.jungleCombat.helicopterSpeed), y: Math.round(61 + Math.sin(age * 3) * 6) };
    }

    function helicopter(time) {
      const { x, y } = helicopterPosition(time);
      if (x < -55 || x > WIDTH + 42) return;
      const rotor = Math.floor(time * 32) % 3;
      // The cockpit in the source sprite points left, along the inbound flight.
      ctx.drawImage(tinted.helicopter, x - 23, y - 9, 56, 27);
      block(x - 24 + rotor * 4, y - 9, 42 - rotor * 8, 1, "#e3c98a");
    }

    function impactBurst(x, y, age, span, tint) {
      if (age < 0 || age > span) return;
      const progress = age / span;
      const radius = 10 + progress * 102;
      ctx.save();
      ctx.globalAlpha = 1 - progress * .55;
      silhouette([[x-radius,y],[x-9,y-4],[x,y-radius*.69],[x+8,y-4],
        [x+radius,y],[x+8,y+5],[x,y+radius*.69],[x-9,y+5]], tint);
      silhouette([[x-15,y],[x,y-12],[x+16,y],[x,y+11]], "#fff6d7");
      for (let i = 0; i < 17; i++) {
        const angle = i * Math.PI * 2 / 17;
        const reach = radius * (.45 + i % 4 * .17);
        const vx = Math.cos(angle), vy = Math.sin(angle);
        const px = x + vx * reach, py = y + vy * reach;
        block(px, py, 2 + i%3, 2, i%2 ? tint : "#fdf0c7");
      }
      ctx.restore();
    }

    function jungle(time) {
      block(0, 0, WIDTH, HEIGHT, "#ba9159");
      block(0, 36, WIDTH, 29, "#d8ad65");
      block(0, 65, WIDTH, 63, "#c3a76c");
      const sun = 274 - Math.floor((time - 32.04) * 9);
      ctx.save();
      ctx.translate(0, -18);
      silhouette([[sun-49,73],[sun-35,49],[sun-9,35],[sun+25,37],[sun+47,56],[sun+53,82],
        [sun+36,113],[sun+5,124],[sun-28,111],[sun-47,95]], "#d5b575");
      silhouette([[sun-28,72],[sun-18,55],[sun-4,50],[sun+14,51],[sun+27,60],[sun+33,78],
        [sun+28,95],[sun+15,104],[sun-8,105],[sun-25,94]], "#ffe3a0");
      block(sun - 12, 64, 30, 22, "#fff4bf");
      block(sun - 7, 59, 22, 31, "#fff4bf");
      ctx.restore();

      repeated(time, 20, 98, (x, i) => {
        const top = 89 + (i % 3) * 9;
        silhouette([[x - 34,151],[x + 3,top + 5],[x + 25,top],[x + 49,top + 5],
          [x + 76,top + 20],[x + 113,151]], i % 2 ? "#768352" : "#819058");
      });
      repeated(time, 31, tinted.jungleBank.width, x => ctx.drawImage(tinted.jungleBank, x, 111));
      const farBank = 145;
      block(0, farBank, WIDTH, 32, "#506342");
      repeated(time, 34, 65, (x, i) => {
        const rootY = farBank + 7;
        const crown = 89 + (i % 5) * 7;
        silhouette([[x-6,rootY],[x+1,crown+14],[x-10,crown+4],[x-8,crown+2],
          [x+3,crown+10],[x+8,crown],[x+9,crown+6],[x+5,crown+21],[x+3,rootY]],
          "#576c48");
        for (let k = 0; k < 3; k++) {
          const ax = x - 17 + k * 10, ay = crown + Math.abs(k-1)*4;
          silhouette([[ax-10,ay+8],[ax-4,ay],[ax+4,ay-3],[ax+14,ay],
            [ax+21,ay+7],[ax+13,ay+6],[ax+9,ay+10],[ax+4,ay+7]], "#617c4e");
        }
      });
      repeated(time, 47, 81, (x, i) => {
        const ground = farBank + 5 + i % 3 * 4;
        const [image, bottomPadding] = i % 2 ? [tinted.jungleTreeA, 13] : [tinted.jungleTreeB, 15];
        const scale = 1.16 + i % 3 * .25;
        const imageLeft = x + 7;
        const rootX = imageLeft + image.width * scale / 2;
        ctx.drawImage(image, Math.round(imageLeft), Math.round(ground + 2 - (image.height - bottomPadding) * scale),
          Math.round(image.width * scale), Math.round(image.height * scale));
        silhouette([[rootX-11,ground+3],[rootX-2,ground-3],[rootX+2,ground-2],
          [rootX+12,ground+3],[rootX+2,ground+5]], "#42543b");
        block(rootX-3, ground+2, 9, 1, "#6b6b47");
        for (let leaf = 0; leaf < 3; leaf++) {
          const sx = x + 3 + leaf * 19;
          silhouette([[sx,ground+3],[sx+3,ground-7],[sx+9,ground-3],
            [sx+13,ground-5],[sx+19,ground+3]], leaf % 2 ? "#516c43" : "#45603d");
        }
      });
      repeated(time, 87, 139, (x, i) => {
        const ground = 161;
        const row = i % 3;
        if (i % 2 === 0) palm(x + 12, ground - 55, .55, "#394d39", "#4c663d", "#78864e", row);
        for (const rootX of (i % 2 ? [] : [x + 12])) {
          silhouette([[rootX - 11,ground+1],[rootX-5,ground-2],[rootX,ground-11],
            [rootX+3,ground-4],[rootX+10,ground-1],[rootX+15,ground+2]], "#3a4d36");
          block(rootX-3,ground-2,9,1,"#72684b");
        }
        ctx.drawImage(tinted.jungleVine, Math.round(x + 39), ground - 15, 18, 16);
        for (let n = 0; n < 4; n++) {
          const variant = (i+n)%3;
          ctx.drawImage(art.jungleBotany, variant*60,62,59,34,
            Math.round(x+n*35),ground-26-(n%2)*5,53,28+(n%2)*5);
        }
      });
      helicopter(time);
      repeated(time - 32.04, 57, 202, (x,i) => {
        const canopyWidth = i % 2 ? 145 : 161;
        ctx.drawImage(art.jungleBotany,0,0,165,54,Math.round(x),-4,canopyWidth,54);
      });
      for (let i = 0; i < 5; i++) {
        const x = ((i * 102 - Math.floor(time * 28)) % WIDTH + WIDTH) % WIDTH;
        const y = 98 + (i * 41) % 57 + Math.sin(time * 3 + i) * 6;
        block(x, y, 2, 1, i % 3 ? "#a1a362" : "#ecd393");
      }
    }

    function foreground(time, chart) {
      repeated(time, SPEED, 116, (x, i) => {
        const y = streetHeight(chart.terrain, time + (x - HERO_X) / SPEED) + 21;
        const variant = ((i%3)+3)%3;
        const base = Math.round(y + 5);
        ctx.drawImage(art.jungleBotany,variant*60,62,59,34,
          Math.round(x-24),base-25,49,25);
      });
    }

    function temple(x, y) {
      block(x - 8, y + 55, 101, 6, "#a68f93");
      block(x - 2, y + 50, 89, 5, "#c4a998");
      for (const dx of [0, 18, 36, 54, 72]) {
        block(x + dx, y + 7, 8, 43, "#b6978b");
        block(x + dx + 1, y + 14, 3, 34, "#d0b49d");
        block(x + dx + 5, y + 12, 1, 35, "#a4888e");
        block(x + dx - 2, y + 8, 12, 5, "#d3b69d");
      }
      silhouette([[x - 7,y + 9],[x + 41,y - 17],[x + 89,y + 9]], "#cbb097");
      silhouette([[x + 7,y + 5],[x + 41,y - 12],[x + 72,y + 5]], "#a78c8c");
      block(x - 7, y + 7, 96, 3, "#d9bea0");
    }

    function titanSprite(sheet, row, frame, x, foot, facing) {
      ctx.save();
      ctx.translate(Math.round(x), foot);
      ctx.scale(facing, 1);
      ctx.drawImage(sheet, frame * 168, row * 116, 168, 116, -84, -112, 168, 116);
      ctx.restore();
    }

    function titanDuel(time, center, foot, finale, start) {
      const firstClash = start + .76;
      const counterClash = start + 2.19;
      const nextFrame = (from, to, elapsed, duration) =>
        from + Math.floor(Math.max(0, Math.min(1, elapsed / duration)) * (to - from));
      const impulse = (mark, length) => {
        const elapsed = time - mark;
        return elapsed < 0 || elapsed > length ? 0 : Math.sin(elapsed / length * Math.PI);
      };
      let kronos = [0, Math.floor((time - start) * 11) % 6];
      let hyperion = [0, Math.floor((time - start) * 9) % 6];
      let advance = 0, retreat = 0;

      if (time >= finale.start) {
        const windup = time - finale.start;
        const contact = finale.impact - finale.start;
        kronos = [1, windup < contact ? nextFrame(0, 5, windup, contact) : 5];
        hyperion = windup < contact * .66
          ? [1, nextFrame(0, 1, windup, contact * .58)]
          : time < finale.impact + .035
            ? [2, 0]
            : [3, nextFrame(0, 2, time - finale.impact - .035, .05)];
        advance = 14 * Math.max(0, Math.min(1, (windup / contact - .6) / .4));
        retreat = 12 * Math.min(1, Math.max(0, (time - finale.impact) / .08));
      } else if (time >= counterClash - .34 && time < counterClash + .37) {
        const contact = time - counterClash;
        hyperion = [2, contact < 0 ? nextFrame(0, 1, contact + .34, .18) : nextFrame(2, 3, contact, .12)];
        retreat = -12 * impulse(counterClash - .22, .58);
        if (contact >= 0) {
          kronos = [2, nextFrame(1, 2, contact, .23)];
          advance = -10 * impulse(counterClash, .37);
        }
      } else if (time >= firstClash - .48 && time < firstClash + .59) {
        const contact = time - firstClash;
        kronos = [1, contact < 0 ? nextFrame(0, 4, contact + .48, .43) : nextFrame(5, 12, contact, .58)];
        advance = 13 * impulse(firstClash - .14, .50);
        hyperion = contact < 0
          ? [1, nextFrame(0, 1, contact + .48, .29)]
          : [3, nextFrame(0, 2, contact, .31)];
        retreat = 11 * impulse(firstClash, .47);
      }

      const left = center - 43 + advance;
      const right = center + 43 + retreat;
      block(left - 17, foot, 32, 2, "#686580");
      block(right - 17, foot, 32, 2, "#686580");
      titanSprite(art.olympusKronos, ...kronos, left, foot, 1);
      titanSprite(art.olympusHyperion, ...hyperion, right, foot, -1);

      const hit = [firstClash, counterClash].find(mark => time >= mark && time - mark < .16);
      if (hit !== undefined) {
        const x = center + (hit === firstClash ? 19 : -12), y = foot - 50;
        const spread = 4 + Math.round((time - hit) * 48);
        block(x - 2, y - 2, 5, 4, "#ffe4ae");
        block(x, y - spread, 1, spread * 2, "#e4c4a4");
        block(x - spread, y, spread * 2 + 1, 1, "#e4c4a4");
        block(x + spread, y - spread, 2, 2, "#ffe4ae");
        block(x - spread, y + spread, 2, 2, "#d5b39a");
      }
    }

    function olympus(time) {
      const start = root.FirstLevel.storyCues.bomb.cut;
      const age = time - start;
      block(0, 0, WIDTH, HEIGHT, "#565f88");
      block(0, 60, WIDTH, 135, "#70799a");
      silhouette([[0,104],[40,82],[77,100],[112,73],[145,94],[183,86],[223,98],
        [272,72],[310,96],[364,78],[384,90],[384,187],[0,187]], "#7d84a4");
      repeated(time, 13, 142, (x, i) =>
        cloud(x, 66 + (i % 3) * 12, 120, "#8b90ad", "#979ab6"));

      const center = Math.round(206 - age * 7);
      const finale = root.FirstLevel.storyCues.titan;
      const clashAge = time - finale.impact;
      const foot = 126;
      silhouette([[center-78,foot+10],[center-62,foot-3],[center-43,foot-6],
        [center-17,foot-4],[center+28,foot-5],[center+57,foot-1],[center+74,foot+10],
        [center+54,foot+29],[center-58,foot+26]], "#73738e");
      silhouette([[center-62,foot-3],[center-43,foot-6],[center-17,foot-4],
        [center+28,foot-5],[center+57,foot-1],[center+59,foot+2],[center-63,foot+3]], "#9791a7");

      titanDuel(time, center, foot, finale, start);

      repeated(time, 28, 137, (x, i) => {
        ctx.globalAlpha = .70;
        cloud(x, 115 + (i % 2) * 12, 122, "#9b9ab1", "#b3aabc");
        ctx.globalAlpha = 1;
      });
      temple(18 - age * 12, 115);
      temple(303 - age * 10, 121);
      const clashX = center + 17, clashY = foot - 36;
      impactBurst(clashX, clashY, clashAge, finale.cut - finale.impact, "#ead3ff");
      if (clashAge >= 0 && time < finale.cut) {
        const extent = 13 + 122 * Math.sqrt(clashAge / (finale.cut - finale.impact));
        for (const direction of [-1,1]) {
          const arc = [[0,0],[.19,-.18],[.27,-.1],[.45,-.23],[.53,-.19],[.68,-.3],[.79,-.23],[1,-.34]];
          const path = arc.map(([u,v]) => [clashX+u*extent*direction,clashY+v*extent]);
          silhouette(path.concat(path.slice().reverse().map(([px,py])=>[px,py+2])), "#fff0c4");
        }
      }
      repeated(time, 49, 168, (x, i) =>
        cloud(x, 155 + (i % 2) * 6, 102, "#aea7b8", "#c6b7c2"));
    }

    const backdrops = { cemetery, jungle, olympus };
    const pathColors = {
      jungle: ["#3c3d34", "#6e6446", "#9b8956", "#c6a96a"],
      olympus: ["#777f9b", "#a6a5b6", "#dfc9bb", "#f0d8c2"],
    };

    function background(stage, time) {
      backdrops[stage](time);
    }

    function terrain(stage, chart, time) {
      const heightAt = x => streetHeight(chart.terrain, time + (x - HERO_X) / SPEED);
      const points = [[-20, heightAt(-20)]];
      for (const [at, y] of chart.terrain) {
        const x = HERO_X + (at - time) * SPEED;
        if (x > -20 && x < WIDTH + 20) points.push([x, y]);
      }
      points.push([WIDTH + 20, heightAt(WIDTH + 20)]);
      const band = (a, b, col) => {
        const raised = points.map(([x,y]) => [x,y+a]);
        const lower = points.map(([x,y]) => [x,y+b]).reverse();
        silhouette(raised.concat(lower), col);
      };
      if (stage === "cemetery") {
        cemeteryGround(time, heightAt, band);
        return;
      }
      const [dirt, edge, face, rim] = pathColors[stage];
      band(10, HEIGHT, dirt);
      band(8, 22, edge);
      band(-6, 10, face);
      band(-6, -4, rim);
      if (stage === "jungle") {
        band(38, 42, "#514936");
        band(42, HEIGHT, "#36392e");
        band(39, 40, "#68583c");
        const soil = tinted.jungleSoil;
        const left = HERO_X - (time * SPEED) % soil.width - soil.width;
        ctx.save();
        ctx.globalAlpha = .23;
        for (let x = left; x < WIDTH; x += soil.width) {
          const y = Math.round(heightAt(x + soil.width * .5));
          ctx.drawImage(soil, Math.round(x), y + 10);
        }
        ctx.restore();
      }
      const shift = Math.floor(time * SPEED) % 42;
      for (let x = -shift - 12; x < WIDTH; x += 42) {
        const y = Math.round(heightAt(x));
        if (stage === "olympus") {
          cloud(x - 11, y + 5, 58, "#b9b5c9", "#e0cbd1");
          block(x + 3, y - 2, 17, 1, "#cdb5b0");
        } else {
          block(x + 5, y - 3, 8, 2, edge);
          block(x + 12, y + 2, 3, 1, rim);
          if (stage === "jungle") {
            block(x + 24, y - 9, 2, 4, "#667752");
            block(x + 20, y - 7, 7, 2, "#798958");
            block(x + 18, y + 42, 4, 1, "#625840");
          }
        }
      }
    }

    function cloudDeck(left, right, y) {
      const width = Math.round(right - left);
      const x = Math.round(left);
      silhouette([[x, y], [x + width, y], [x + width + 3, y + 6], [x + width - 4, y + 13],
        [x + width - 17, y + 15], [x + width - 21, y + 18], [x + 16, y + 17], [x + 10, y + 13],
        [x - 3, y + 10], [x - 5, y + 5]], "#8d7e9d");
      block(x - 3, y + 3, width + 5, 6, "#d5b9c9");
      block(x, y + 1, width, 5, "#ede1d8");
      block(x, y, width, 2, "#fff4d9");
      block(x + 5, y + 8, 12, 4, "#e1c4cf");
      block(x + width - 24, y + 8, 16, 5, "#bca2b9");
    }

    function fighter(stage, x, y, time, falling = false) {
      ctx.save();
      ctx.translate(Math.round(x), Math.round(y));
      if (stage === "jungle") {
        const step = Math.sin(time * 17);
        const hop = falling ? 0 : Math.round(Math.max(0, step) * 8);
        if (!falling) block(-6 + (hop >> 2), -1, 12 - (hop >> 1), 2, "#4d493d");
        ctx.translate(0, -hop);
        block(-5, -22, 9, 7, "#b09870");
        block(-8, -23, 15, 2, "#786b50");
        block(-5, -25, 8, 3, "#a58c59");
        block(-4, -21, 2, 2, "#474644");
        block(-6, -15, 11, 9, "#58664b");
        block(-5, -13, 5, 2, "#87906b");
        block(-9, -11 + Math.round(step * 2), 6, 3, "#9b825d");
        silhouette([[4,-11],[9,-9],[10,-14],[13,-14],[12,-5],[7,-4],[3,-6]], "#857258");
        block(8,-16,5,3,"#353d36");
        block(1, -7, 4, 6, "#323e3b");
        block(Math.round(step * 3), -3, 5, 3, "#282e35");
      } else {
        const step = falling ? 0 : Math.round(Math.sin(time * 18) * 4);
        if (!falling) block(-7, -1, 15, 2, "#857988");
        block(-4, -22, 8, 7, "#bc987e");
        block(-5, -25, 11, 6, "#aa8d64");
        block(-2, -28, 8, 3, "#a95762");
        block(-6, -24, 4, 2, "#d4aa75");
        block(-5, -18, 10, 10, "#b99a96");
        block(-5, -12, 11, 6, "#9f6873");
        block(-9, -15, 8, 8, "#7e6267");
        block(-10, -13, 6, 6, "#c79b74");
        block(-9, -12, 3, 3, "#e0b786");
        block(step - 4, -7, 3, 6, "#9f7b71");
        block(-step + 2, -7, 3, 6, "#9f7b71");
        block(step - 6, -2, 5, 2, "#584956");
        block(-step, -2, 5, 2, "#584956");
      }
      ctx.restore();
    }
    return { background, terrain, cloudDeck, fighter, foreground };
  }

  root.RunnerScenes = { imageFiles, create };
})(globalThis);
