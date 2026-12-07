(function (root) {
  "use strict";

  const WIDTH = 384, HEIGHT = 216;
  const { SPEED, GROUND, DECK, HERO_X, objectDistance, objectHeight, streetHeight,
    debrisPosition, bridgeRunoutPose } = root.RunnerCore;
  const imageFiles = {
    far: "city-far.png", middle: "city-middle.png", tiles: "tiles.png",
    hero: "goblin.png", gopnik: "gopnik.png",
    ambulance: "traffic-ambulance.png", firetruck: "traffic-firetruck.png", police: "traffic-police.png",
    backgroundCar: "car-green.png",
    cityVillain: "opening-villain.png", cityVillainBlink: "opening-villain-blink.png",
    scaffoldBeam: "scaffold-beam.png", scaffoldPost: "scaffold-post.png",
    ...root.RunnerScenes.imageFiles,
    ...root.ChorusScenes.imageFiles,
    ...root.VillageRide.imageFiles,
    ...root.JungleScene.imageFiles,
    ...root.FootballScene.imageFiles,
    ...root.FactoryScene.imageFiles,
    ...root.PumpkinCity.imageFiles,
    ...root.GogolStudy.imageFiles,
    ...root.ProtestSquare.imageFiles,
    ...root.GorillaFinale.imageFiles,
    ...root.RunnerFinale.imageFiles,
  };
  const frames = {
    idle: [[0,0],[32,0]],
    run: [[0,32],[32,32],[64,32],[96,32],[128,32],[160,32]],
    jump: [[128,64],[160,64]],
    fall: [[0,96],[32,96]],
    attack: [[128,96],[160,96],[192,96],[224,96]],
    hurt: [[128,128],[160,128]],
  };

  const crashShake = [[-4, 3], [4, -2], [-3, -2], [3, 2], [-2, 1], [2, -1], [-1, 0], [1, 0]];
  const rubbleStyles = [
    ["#9c7970", "#ceb199", -4], ["#9e9a90", "#c5c0aa", 2],
    ["#808995", "#b0bdbe", -1], ["#9d796c", "#d0a684", 3],
  ];

  async function loadArt(onProgress, assetBase = "assets/") {
    const files = Object.entries({ cover: "cover.png", ...imageFiles });
    let loaded = 0;
    const pairs = await Promise.all(files.map(async ([name, file]) => {
      const image = new Image();
      image.decoding = "sync";
      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = reject;
        image.src = assetBase + file;
      });
      loaded++;
      onProgress?.(Math.floor(100 * loaded / files.length));
      return [name, image];
    }));
    return Object.fromEntries(pairs);
  }

  function filteredCanvas(width, height, filter) {
    const surface = document.createElement("canvas");
    surface.width = width;
    surface.height = height;
    const context = surface.getContext("2d");
    context.imageSmoothingEnabled = false;
    context.filter = filter;
    return context;
  }

  // Apply the fixed scene palettes once, before the gameplay renderer starts.
  function tintImage(image, filter) {
    const context = filteredCanvas(image.width, image.height, filter);
    context.drawImage(image, 0, 0);
    return context.canvas;
  }

  function tintColors(colors, filter) {
    const context = filteredCanvas(colors.length, 1, filter);
    for (const [x, color] of colors.entries()) {
      context.fillStyle = color;
      context.fillRect(x, 0, 1, 1);
    }
    const { data } = context.getImageData(0, 0, colors.length, 1);
    return colors.map((_, x) => {
      const offset = x * 4;
      const color = data[offset] + ", " + data[offset + 1] + ", " + data[offset + 2];
      const alpha = data[offset + 3];
      return alpha === 255 ? "rgb(" + color + ")" : "rgba(" + color + ", " + alpha / 255 + ")";
    });
  }

  function createView(canvas, art) {
    const ctx = canvas.getContext("2d", { alpha: false });
    ctx.imageSmoothingEnabled = false;
    const palette = { tintImage, tintColors, filteredCanvas };
    const scaffoldFilter = "grayscale(1) brightness(.64)";
    const scaffoldBeam = tintImage(art.scaffoldBeam, scaffoldFilter);
    const scaffoldPost = tintImage(art.scaffoldPost, scaffoldFilter);
    const scenes = root.RunnerScenes.create(ctx, art, palette);
    const jungle = root.JungleScene.create(ctx, art, palette);
    const chorus = root.ChorusScenes.create(ctx, art);
    const village = root.VillageRide.create(ctx, art, palette);
    const cityShops = root.CityShops.create(ctx, art);
    const gothic = root.CastleActors.create(ctx);
    const finale = root.RunnerFinale.create(ctx, art);
    const study = root.GogolStudy.create(ctx, art);
    const square = root.ProtestSquare.create(ctx, art, palette);
    const gorilla = root.GorillaFinale.create(ctx, art);
    const collapse = root.RoadCollapse.create(ctx);
    const backgammon = root.SouthBackgammon.create(ctx, art);
    const pitch = root.FootballScene.create(ctx, art);
    const factory = root.FactoryScene.create(ctx, art);
    const pumpkinCity = root.PumpkinCity.create(ctx, art);
    const reducedMotion = root.matchMedia("(prefers-reduced-motion: reduce)");
    function rect(x, y, w, h, color) {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), w, h);
    }

    function words(value, x, y, size = 8, color = "#dcd5aa") {
      ctx.font = "bold " + size + "px Consolas, monospace";
      ctx.textBaseline = "top";
      ctx.fillStyle = color;
      ctx.fillText(value, Math.round(x), Math.round(y));
    }

    function piece(sx, sy, sw, sh, x, y, w = sw, h = sh) {
      ctx.drawImage(art.tiles, sx, sy, sw, sh, Math.round(x), Math.round(y), w, h);
    }

    function skyline(name, distance, y, opacity) {
      const x = ((Math.round(distance) % WIDTH) + WIDTH) % WIDTH;
      ctx.globalAlpha = opacity;
      ctx.drawImage(art[name], -x, y);
      ctx.drawImage(art[name], WIDTH - x, y);
      ctx.globalAlpha = 1;
    }

    function powerLine(x, y, width) {
      ctx.beginPath();
      ctx.moveTo(Math.round(x), y + .5);
      ctx.lineTo(Math.round(x + width * .37), y + 6.5);
      ctx.lineTo(Math.round(x + width * .65), y + 6.5);
      ctx.lineTo(Math.round(x + width), y + .5);
      ctx.strokeStyle = "#212831";
      ctx.stroke();
    }

    const districts = [
      [0, [1,0,1,3], "#282f39", "#75644e"],
      [4.05, [1,0,2,1], "#302e36", "#8b6b55"],
      [8.37, [2,1,3,0], "#2b3336", "#6c765b"],
      [12.52, [0,1,3,0], "#35313b", "#91765b"],
      [17.7, [3,1,0,2], "#293239", "#7b7770"],
      [21.65, [2,0,2,3], "#34313a", "#80644f"],
      [26.25, [1,3,0,2], "#29313f", "#6b7a71"],
      [31.22, [0,1,0,3], "#303c3d", "#8b805e"],
      [45.18, [2,3,2,1], "#382e32", "#987352"],
      [50.15, [0,2,3,0], "#2a323d", "#777b68"],
      [73.28, [1,0,1,3], "#2c3543", "#78837d"],
      [94.0, [0,3,0,2], "#343239", "#8d7c66"],
      [112, [2,3,0,1], "#292a36", "#7c6f79"],
      [120.5, [0,1,2,3], "#323a40", "#877456"],
    ];

    function passingX(time, cue, xAtCue, speed, width) {
      const x = xAtCue - (time - cue) * speed;
      return x < WIDTH + 6 && x + width > -6 ? x : null;
    }

    const paperGusts = [
      [.24, 6.7, 132, 159],
      [10.2, 5.1, 149, 152],
      [19, 4.6, 163, 143],
      [30.64, 5.6, 115, 126],
    ];

    function motionInStreet(time) {
      const sinceFirstFlock = time - 1.35;
      if (sinceFirstFlock >= 0) {
        const elapsed = sinceFirstFlock % 7.4;
        const x = passingX(elapsed, 0, WIDTH + 12, 96, 38);
        if (x !== null) {
          for (let i = 0; i < 3; i++) {
            const left = x + 14 * i;
            const y = 67 + i * 9 - elapsed * 7 + Math.sin(elapsed * 3 + i) * 3;
            const wing = Math.floor(elapsed * 14 + i) % 4 < 2 ? -2 : 1;
            rect(left, y + wing, 2, 1, "#7b8390");
            rect(left + 2, y, 3, 1, "#8a929b");
            rect(left + 5, y + wing, 2, 1, "#6c7481");
          }
        }
      }

      for (const [start, period, speed, height] of paperGusts) {
        if (time < start) continue;
        const elapsed = (time - start) % period;
        const x = passingX(elapsed, 0, WIDTH + 12, speed, 18);
        if (x !== null) {
          for (let i = 0; i < 2; i++) {
            const y = height - Math.abs(Math.sin(elapsed * 2 + i)) * (5 + i * 3);
            rect(x + 12 * i, y, 4, 2, i % 2 ? "#6d6556" : "#827a6a");
          }
        }
      }
    }

    const letters = {
      "А": [2, 5, 7, 5, 5], "В": [6, 5, 6, 5, 6], "Д": [2, 3, 3, 7, 5], "И": [5, 5, 7, 7, 5],
      "К": [5, 5, 6, 5, 5], "Л": [3, 5, 5, 5, 5], "М": [5, 7, 7, 5, 5], "Н": [5, 5, 7, 5, 5],
      "О": [7, 5, 5, 5, 7], "П": [7, 5, 5, 5, 5], "С": [7, 4, 4, 4, 7], "Т": [7, 2, 2, 2, 2],
      "У": [5, 5, 7, 1, 6], "Ч": [5, 5, 7, 1, 1], "№": [5, 7, 5, 1, 7], "6": [7, 4, 7, 5, 7],
    };
    function pixelWords(target, value, x, y, scale, color) {
      target.fillStyle = color;
      for (const char of value) {
        const glyph = letters[char];
        if (glyph) {
          for (let row = 0; row < 5; row++) {
            for (let col = 0; col < 3; col++) {
              if (glyph[row] & (4 >> col)) target.fillRect(x + col * scale, y + row * scale, scale, scale);
            }
          }
        }
        x += 4 * scale;
      }
    }

    function courtyardBlock(x, number, time, intensity, district) {
      const [, order, wall, glow] = district;
      const kind = order[((number % order.length) + order.length) % order.length];
      const beatTime = Math.max(0, (time - .2) / .625);
      const beat = Math.floor(beatTime);
      const phase = beatTime - beat;
      const failing = ((number * 3 + beat) % 7 + 7) % 7 < intensity;
      const dark = failing && phase < .59 ? "#333d46" : glow;
      const top = [92, 114, 125, 141][kind];
      const burning = (time >= root.FirstLevel.foundry.city && time < root.FirstLevel.foundry.end) ||
        time >= root.FirstLevel.ending.chaos;
      if (burning) {
        ctx.save();
        pumpkinCity.clipFacade(x, number, kind, top);
      }

      rect(x + 5, top, 117, GROUND - top, wall);
      rect(x + 5, GROUND, 117, 40, "#393d45");
      for (let brick = 0; brick < 7; brick++) rect(x + 12 + brick * 15, GROUND + 3 + brick % 3 * 4, 8, 1, "#494952");
      rect(x + 5, top, 117, 3, "#40434a");
      rect(x + 8, top + 4, 3, GROUND - top - 4, "#343943");
      rect(x + 9, 169, 110, 4, "#333639");

      if (kind === 0) {
        for (const offset of [16, 44, 73, 96]) {
          rect(x + offset - 2, top + 5, 19, 63, "#333941");
          for (let row = 0; row < 2; row++) {
            const y = top + 9 + row * 19;
            rect(x + offset, y, 15, 13, "#1b2330");
            rect(x + offset + 2, y + 2, 11, 8, (offset + row + number) % 3 ? "#3d4653" : dark);
            rect(x + offset + 7, y + 2, 1, 8, "#29323d");
            rect(x + offset - 1, y + 12, 17, 1, "#52565a");
          }
        }
        rect(x + 47, 141, 29, 28, "#1a2226");
        rect(x + 52, 145, 19, 23, "#364d49");
        rect(x + 57, 148, 9, 7, "#263736");
        rect(x + 65, 157, 3, 1, "#96916d");
        rect(x + 39, 137, 43, 4, "#545a59");
        rect(x + 42, 141, 3, 7, "#414847");
        rect(x + 76, 141, 3, 7, "#414847");
        rect(x + 43, 167, 36, 2, "#5a5c57");
        rect(x + 39, 170, 44, 2, "#505555");
        rect(x + 84, 142, 22, 10, "#435d6b");
        words("ВСЖ", x + 89, 143, 7, "#ded4b2");
        rect(x + 10, top + 2, 2, 76, "#363e41");
      } else if (kind === 1) {
        cityShops.storefront(x, number, time, failing && phase < .53);
      } else if (kind === 2) {
        for (const offset of [16, 62]) {
          rect(x + offset, 137, 37, 31, "#1d222c");
          const opening = failing ? Math.round(14 * Math.sin(phase * Math.PI)) : 3;
          rect(x + offset + 3, 140, 31, 26 - opening, "#424851");
          for (let y = 142; y < 168 - opening; y += 4) rect(x + offset + 3, y, 31, 1, "#30363d");
        }
        rect(x + 17, 130, 27, 3, dark);
      } else {
        rect(x + 17, 145, 82, 4, "#41454b");
        for (let dx = 22; dx < 97; dx += 8) rect(x + dx, 144, 1, 29, "#3c414a");
      }

      ctx.globalAlpha = .48;
      piece(128, 64, 16, 16, x + 104, top + 9, 11, 10);
      piece(192, 160, 16, 20, x + 99, 151, 8, 10);
      ctx.globalAlpha = 1;
      rect(x + 111, top - 28, 2, 28, "#343b43");
      rect(x + 99, top - 24, 25, 1, "#384049");
      powerLine(x - 3, top - 23, 114);

      if (failing && intensity > 1 && phase >= .43 && phase <= .81) {
        const travel = (phase - .43) / .38;
        const sparkX = x + (kind === 1 ? 64 : 111);
        const sparkY = kind === 1 ? 135 : top - 21;
        rect(sparkX - 5 * travel, sparkY + 15 * travel, 2, 1, "#857457");
        if (intensity >= 3) rect(sparkX + 8 * travel, sparkY + 18 * travel, 1, 1, "#9b805d");
      }
      if (burning) {
        ctx.restore();
        const fireTime = time >= root.FirstLevel.ending.chaos ? root.ChorusScenes.sceneryTime(time) : time;
        pumpkinCity.facade(x, number, fireTime, kind, top);
      }
    }

    function courtyard(time, actorX, chart) {
      const { courtyard: layer, droneCrash } = root.FirstLevel;
      const { blockWidth: width, speed } = layer;
      const distance = (time - (actorX - HERO_X) / SPEED) * speed;
      const block = Math.floor(distance / width);
      const intensity = time < 4 ? 0 : time < 10.2 ? 1 : time < 19 ? 2 : time < 30.64 ? 3 : 4;
      for (let offset = 0; offset <= 3; offset++) {
        const number = block + offset;
        const x = number * width - distance;
        if (number === droneCrash.block) {
          crashFacade(x + droneCrash.facadeInset, time, droneCrash);
        } else {
          const enters = Math.max(0, (number * width - WIDTH * .74) / speed);
          const district = districts.findLast(([start]) => start <= enters);
          // A block stands at one elevation for its entire pass through the camera.
          const passAt = (number * width + width / 2 - HERO_X) / speed;
          const footing = streetHeight(chart.terrain, passAt);
          ctx.save();
          const lowFrontage = time >= chart.ending.chaos ? 21 : 0;
          ctx.translate(0, Math.round(footing - GROUND - 27 + lowFrontage));
          courtyardBlock(x, number, time, intensity, district);
          ctx.restore();
        }
      }

      motionInStreet(time);
    }

    function crashFacade(x, time, { start, impact, end, strikeInset, y: strikeY }) {
      const strikeX = x + strikeInset;
      const age = time - impact;

      rect(x, 41, 103, 134, "#333945");
      rect(x + 4, 45, 99, 3, "#616575");
      rect(x + 8, 35, 68, 6, "#414853");
      rect(x + 91, 50, 6, 125, "#404654");
      for (let h = 0; h < 5; h++) {
        rect(x + 9, 54 + 22 * h, 81, 12, "#202937");
        for (let i = 0; i < 5; i++) {
          const damaged = age >= 0 && h === 1 && i < 2;
          rect(x + 11 + i * 16, 56 + 22 * h, 9, 7,
            damaged ? "#57413d" : (i + h) % 3 === 0 ? "#776a53" : "#46515a");
        }
      }
      rect(x + 20, 149, 60, 22, "#252d36");
      rect(x + 19, 149, 63, 3, "#5a626a");
      words("УЗЕЛ", x + 45, 155, 8, "#7b7e77");

      if (age < 0) {
        if (time > start + (impact - start) * .67) {
          rect(strikeX - 1, strikeY - 3, 4, 6, "#776956");
        }
        return;
      }

      rect(strikeX - 3, strikeY - 7, 16, 15, "#252532");
      rect(strikeX + 12, strikeY - 10, 3, 8, "#222734");
      rect(strikeX + 12, strikeY + 5, 7, 2, "#292836");
      if (time >= end) return;
      if (age < .25) {
        const size = Math.round(13 + age * 91);
        rect(strikeX - size / 2, strikeY - size / 2, size, size, "#c96546");
        rect(strikeX - size / 2 - 3, strikeY - size / 5, size + 6, size / 2.5, "#dd814f");
        rect(strikeX - size / 3, strikeY - size / 3, size * .65, size * .65, "#f2ae67");
        if (age < .12) rect(strikeX - 5, strikeY - 5, 11, 9, "#f6e5ab");
      }

      for (let i = 0; i < 11; i++) {
        const drift = age * (19 + (i % 4) * 13);
        const y = strikeY + (i % 5 - 3) * drift * .43 + 15 * age * age;
        const px = strikeX + (i % 2 ? 1 : -1) * drift + (i % 3) * 4;
        if (age < .78) rect(px, y, 2 + i % 3, 2, i % 3 ? "#c27852" : "#d9b77d");
      }

      for (let i = 9; i >= 0; i--) {
        const born = age - i * .09;
        if (born < 0) continue;
        const plume = (born % 1.85) / 1.85;
        const distance = plume * (22 + i * 3.2);
        const width = 10 + 26 * plume + (i % 3) * 4;
        const height = 8 + 16 * plume;
        const x = strikeX - 4 - distance * .28 + Math.sin(plume * 4 + i) * (3 + plume * 8);
        const y = strikeY - 7 - distance;
        ctx.globalAlpha = .92 - plume * .54;
        rect(x - width * .46, y + 3, width, height - 3, "#343440");
        rect(x - width * .4, y, width * .82, height - 3, "#5e5963");
        rect(x - width * .24, y - 2, width * .54, Math.max(4, height * .5), "#756a6d");
        rect(x - width * .52, y + 6, width * .73, height * .52, "#464550");
      }
      ctx.globalAlpha = 1;
      rect(strikeX - 7, strikeY - 3, 12, 5, "#55515a");
    }

    function droneFlight(time) {
      const { start, impact, x: impactX, y: strikeY } = root.FirstLevel.droneCrash;
      if (time < start || time >= impact) return;
      const p = (time - start) / (impact - start);
      const dx = -20 + (impactX + 20) * p;
      const dy = 48 + (strikeY - 48) * p ** 2;
      const rotorY = dy - 2 + Math.floor(p * 21) % 2;
      rect(dx - 31, dy - 5, 13, 1, "#535765");
      rect(dx - 21, dy - 3, 12, 1, "#7a726a");
      rect(dx - 13, rotorY, 10, 1, "#a4a99f");
      rect(dx + 4, rotorY, 10, 1, "#a4a99f");
      rect(dx - 6, dy + 1, 14, 4, "#5f6872");
      rect(dx - 4, dy, 10, 1, "#888b87");
      rect(dx - 3, dy + 4, 9, 2, "#333947");
      rect(dx + 5, dy + 1, 3, 2, "#efaa62");
    }

    function billboardPosts(x, top, width) {
      for (const dx of [12, width - 18]) {
        rect(x + dx - 2, top, 8, 82, "#242731");
        rect(x + dx, top, 2, 82, "#55505a");
      }
    }

    function villainBillboard(time) {
      const x = passingX(time, 9.26, 331, 61, 110);
      if (x === null) return;
      const y = 38;
      billboardPosts(x, y + 50, 110);
      const red = ctx.createRadialGradient(x + 54, y + 34, 15, x + 54, y + 34, 88);
      red.addColorStop(0, "rgba(227,45,56,.48)");
      red.addColorStop(.60, "rgba(219,41,57,.22)");
      red.addColorStop(1, "rgba(213,32,55,0)");
      ctx.fillStyle = red;
      ctx.fillRect(x - 36, y - 40, 180, 161);
      rect(x - 3, y + 3, 116, 52, "#1c1924");
      rect(x, y, 109, 53, "#3b232c");
      rect(x + 2, y + 1, 105, 2, "#af555a");
      rect(x + 2, y + 49, 105, 2, "#713642");
      const blink = !reducedMotion.matches && (time - 9.26 + 2.45) % 2.45 > 2.28;
      const portrait = blink ? art.cityVillainBlink : art.cityVillain;
      if (portrait) ctx.drawImage(portrait, Math.round(x + 7), y + 4, 94, 44);
      rect(x + 7, y + 4, 94, 44, "rgba(212,36,49,.16)");
      for (let row = y + 6; row < y + 48; row += 4) {
        rect(x + 7, row, 94, 1, "rgba(36,15,28,.26)");
      }
      rect(x + 103, y + 44, 2, 2, "#ff716b");
    }

    function openingLyrics(time) {
      const backup = passingX(time, 31.22, 260, 78, 73);
      if (backup !== null) {
        const x = backup;
        for (let i = 2; i >= 0; i--) {
          rect(x + i * 16, 84 - i * 5, 41, 12, i === 0 ? "#3e3c37" : "#303743");
          words("БЭКАП", x + 5 + i * 16, 85 - i * 5, 7, i === 0 ? "#ad915e" : "#656457");
        }
      }

      const brokenCanopy = passingX(time, 33.22, 239, 73, 67);
      if (brokenCanopy !== null) {
        const x = brokenCanopy;
        const fall = Math.max(0, Math.min(27, (time - 34.1) * 54));
        rect(x + 17, 139, 3, 34, "#51535b");
        rect(x + 53 + fall * .3, 139 + fall, 2, Math.max(1, 34 - fall), "#51535b");
        rect(x + 11, 133 + Math.round(fall * .18), 55, 6, "#58554e");
        rect(x + 14, 134 + Math.round(fall * .18), 20, 1, "#807256");
      }
    }

    const cloudLayers = [
      { span: 190, speed: 9, y: -3, color: "#34354c", rim: "#49445b",
        bands: [[0, 108, 45], [4, 70, 99], [9, 18, 154], [15, 0, 170], [21, 32, 121]] },
      { span: 172, speed: 17, y: 19, color: "#242c43", rim: "#384257",
        bands: [[0, 19, 62], [4, 4, 105], [10, 0, 145], [16, 9, 148], [22, 26, 108]] },
    ];

    function stormClouds(time, flash) {
      for (const layer of cloudLayers) {
        const drift = Math.floor(time * layer.speed) % layer.span;
        for (let x = -drift; x < WIDTH; x += layer.span) {
          for (const [y, offset, width] of layer.bands) {
            rect(x + offset, layer.y + y, width, 7, layer.color);
            if (y < 12) rect(x + offset, layer.y + y, width - 4, 1, layer.rim);
          }
        }
      }
      if (flash && !reducedMotion.matches) {
        const [, x] = flash;
        rect(x - 27, 34, 53, 6, "#625472");
        rect(x - 15, 40, 33, 4, "#89758c");
        rect(x - 8, 44, 20, 2, "#a58ca3");
      }
    }

    function lightningBolt(x, deckY) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x + 6, 40);
      ctx.lineTo(x - 1, 53);
      ctx.lineTo(x + 8, 57);
      ctx.lineTo(x - 5, 71);
      ctx.lineTo(x + 1, 75);
      ctx.lineTo(x - 13, 92);
      if (deckY !== undefined) {
        ctx.lineTo(x + 2, 105);
        ctx.lineTo(x - 8, 123);
        ctx.lineTo(x + 6, 132);
        ctx.lineTo(x, deckY);
      }
      ctx.moveTo(x - 5, 71);
      ctx.lineTo(x - 20, 75);
      ctx.lineTo(x - 28, 87);
      ctx.strokeStyle = "#665b87";
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.strokeStyle = "#c0afcf";
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    }

    function rain(time) {
      if (reducedMotion.matches) return;
      for (let i = 0; i < 35; i++) {
        const x = ((i * 109 - Math.floor(time * (31 + i % 4)) % 401) + 401) % 401 - 7;
        const y = (i * 53 + Math.floor(time * (118 + i % 7 * 5))) % 186;
        rect(x, y, 1, 4 + i % 4, i % 5 === 0 ? "#62687d" : "#404a62");
        rect(x - 1, y + 4, 1, 2, "#3c465b");
      }
    }

    function citySky(time, lightning, actorX) {
      const { freezes } = root.FirstLevel;
      const backdrop = root.ChorusScenes.sceneryTime(time);
      let cityTime = backdrop;
      for (const freeze of freezes) cityTime -= Math.max(0, Math.min(.625, time - freeze));
      const cameraShift = actorX - HERO_X;

      const flash = lightning && time - lightning[0] < .16 ? lightning : null;
      rect(0, 0, WIDTH, HEIGHT, "#171d29");
      stormClouds(cityTime, flash);
      skyline("far", (cityTime * SPEED - cameraShift) * .20, -27, .36);
      if (flash) lightningBolt(flash[1]);
      skyline("middle", (backdrop * SPEED - cameraShift) * .50, -31, .87);
    }

    function scenery(time, lightning, actorX, chart) {
      citySky(time, lightning, actorX);
      courtyard(time, actorX, chart);
      villainBillboard(time);
      openingLyrics(time);
      droneFlight(time);
      rain(time);

    }

    function projectDeck(x, y, depth) {
      const vanishingX = WIDTH + 124;
      return [x + (x - vanishingX) * depth * .0033, y + depth];
    }

    function trace(points) {
      ctx.moveTo(...points[0]);
      for (let i = 1; i < points.length; i++) ctx.lineTo(...points[i]);
    }

    function polygon(points, color) {
      ctx.beginPath();
      trace(points);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    }

    function deckBand(back, front, color) {
      ctx.beginPath();
      trace(back);
      for (let i = front.length - 1; i >= 0; i--) ctx.lineTo(...front[i]);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    }

    function deckLine(points, color, width = 1) {
      ctx.beginPath();
      trace(points);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    }

    function manhole(x, y, slope) {
      ctx.beginPath();
      ctx.ellipse(x, y, 6, 2.7, slope, 0, 2 * Math.PI);
      ctx.fillStyle = "#222935";
      ctx.fill();
      ctx.strokeStyle = "#73767d";
      ctx.lineWidth = .9;
      ctx.stroke();
      for (const notch of [-2, 1]) rect(x + notch, y + notch * slope, 2, 1, "#626670");
    }

    let worksiteWall;
    function drawWorksiteWall(left) {
      const margin = 64;
      if (!worksiteWall) {
        worksiteWall = document.createElement("canvas");
        worksiteWall.width = WIDTH + margin * 2;
        worksiteWall.height = HEIGHT;
        const wall = worksiteWall.getContext("2d");
        function tile(x, y, w, h, color) {
          wall.fillStyle = color;
          wall.fillRect(x, y, w, h);
        }
        tile(0, 0, worksiteWall.width, HEIGHT, "#262630");
        for (let row = 0; row < 7; row++) {
          const y = 124 + row * 15;
          for (let col = -1; col * 30 < worksiteWall.width; col++) {
            const x = col * 30 + row % 2 * 15;
            tile(x, y, 29, 14, ["#383440", "#403942", "#36323d"][(row + col + 3) % 3]);
            tile(x + 1, y + 1, 26, 1, "#50474b");
            tile(x + 13, y + 5, 6, 1, "#54484b");
            if ((row + col) % 3 === 0) tile(x + 5, y + 10, 4, 2, "#625151");
          }
        }
        for (const y of [159, 195]) {
          tile(0, y, worksiteWall.width, 7, "#202430");
          tile(0, y + 1, worksiteWall.width, 3, "#535761");
          tile(0, y + 1, worksiteWall.width, 1, "#6c6870");
          for (let x = y % 32; x < worksiteWall.width; x += 53) {
            tile(x, y - 2, 5, 9, "#343843");
            tile(x + 1, y - 2, 2, 6, "#737078");
            tile(x + 1, y + 5, 2, 1, "#54484b");
          }
        }
      }
      // Brick joints and pipe clamps belong to the same site as the scaffold feet.
      ctx.drawImage(worksiteWall, Math.round(left) - margin, 0);
    }

    function excavation(cut, rim) {
      const [backLeft, backRight] = rim;
      const [left, right] = [cut.left[1], cut.right[1]];
      const near = x => left[1] + (right[1] - left[1]) * (x - left[0]) / (right[0] - left[0]);
      const spans = ["#3c3540", "#37323b", "#312d37", "#2a2a35"];
      for (let i = 0; i < spans.length; i++) {
        const depth = i * 13 + 8;
        const a = [left[0], left[1] + depth], b = [right[0], right[1] + depth];
        deckBand([a, b], [[a[0], a[1] + 13], [b[0], b[1] + 13]], spans[i]);
        deckLine([a, b], i % 2 ? "#4b4045" : "#534748");
        for (let x = left[0] + i % 2 * 8; x < right[0]; x += 16) {
          const y = near(x) + depth;
          rect(x, y + 2, 1, 9, "#292935");
          rect(x + 2, y + 4, 5, 1, "#54484b");
          rect(x + 9, y + 8, 3, 2, "#625151");
        }
      }
      const pipes = [
        [[backLeft[0], backLeft[1] + 15], [backRight[0], backRight[1] + 18]],
        [[left[0], left[1] + 26], [right[0], right[1] + 26]],
      ];
      for (const [a, b] of pipes) {
        deckLine([a, b], "#1d2330", 7);
        deckLine([[a[0], a[1] - 1], [b[0], b[1] - 1]], "#535761", 3);
        deckLine([[a[0], a[1] - 2], [b[0], b[1] - 2]], "#6c6870");
        for (let x = a[0] + 18; x < b[0]; x += 37) {
          const y = a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]);
          rect(x, y - 4, 4, 7, "#343843");
          rect(x + 1, y - 4, 2, 4, "#737078");
        }
      }
    }

    function excavationSides(cut) {
      for (const [edge, sign] of [[cut.left, 1], [cut.right, -1]]) {
        const [a, b] = edge;
        polygon([a, b, [b[0] + sign * 13, HEIGHT + 28], [a[0] + sign * 8, a[1] + 31]], "#33323d");
        deckLine([a, b, [b[0] + sign * 13, HEIGHT + 28]], "#655459", 1.4);
        for (let depth = 8; depth < 47; depth += 8) {
          deckLine([[a[0], a[1] + depth], [b[0] + sign * depth * .19, b[1] + depth]], "#4b424a");
        }
      }
    }

    function floor(chart, time, actorX, { country = false, crossing = false, drawInCuts } = {}) {
      const distance = time * SPEED;
      const edgeMargin = 100;
      const roadBack = -36;
      const curb = -10;
      const front = 14;
      const thickness = 18;
      const asphaltDrop = 2;
      const { roadMix, roadStart, roadEnd } = root.ChorusScenes;
      const markAt = x => time + (x - actorX) / SPEED;
      const screenAt = mark => actorX + (mark - time) * SPEED;
      const heightAt = x => streetHeight(chart.terrain, markAt(x));
      const dirt = x => country ? roadMix(markAt(x)) : 0;
      const project = (x, y, depth) => projectDeck(x, y, depth * (1 - .51 * dirt(x)));
      const material = (street, gravel, soil) => {
        if (!country || screenAt(roadStart) > WIDTH + edgeMargin) return street;
        if (screenAt(roadEnd) < -edgeMargin) return soil;
        const gradient = ctx.createLinearGradient(screenAt(roadStart), 0, screenAt(roadEnd), 0);
        gradient.addColorStop(0, street);
        gradient.addColorStop(.52, gravel);
        gradient.addColorStop(1, soil);
        return gradient;
      };
      const profile = [[-edgeMargin, heightAt(-edgeMargin)]];
      for (const [mark, y] of chart.terrain ?? []) {
        const x = screenAt(mark);
        if (x > -edgeMargin && x < WIDTH + edgeMargin) profile.push([x, y]);
      }
      if (country) {
        for (let mark = roadStart; mark <= roadEnd; mark += .24) {
          const x = screenAt(mark);
          if (x > -edgeMargin && x < WIDTH + edgeMargin) profile.push([x, heightAt(x)]);
        }
        profile.sort(([x1], [x2]) => x1 - x2);
      }
      profile.push([WIDTH + edgeMargin, heightAt(WIDTH + edgeMargin)]);
      const atDepth = (depth, drop = 0) => profile.map(([x, y]) => project(x, y + drop, depth));
      const roadStrip = (from, to, depth) => {
        const section = [[from, heightAt(from)], ...profile.filter(([x]) => x > from && x < to), [to, heightAt(to)]];
        return section.map(([x, y]) => project(x, y + asphaltDrop, depth));
      };
      const { bridge } = root.FirstLevel;
      const visibleGaps = (chart.gaps ?? []).filter(gap => time >= (gap.openAt ?? -Infinity) &&
        (gap.kind !== "bridge" || (!crossing && time >= bridge.strike)));
      if (crossing) visibleGaps.push(...root.ChorusScenes.bridgeOpenings(time));
      const cuts = visibleGaps.map(gap => {
        const left = actorX + (gap.start - time) * SPEED;
        const right = actorX + (gap.end - time) * SPEED;
        if (right < -edgeMargin || left > WIDTH + edgeMargin) return null;
        const rim = x => [project(x, heightAt(x) + asphaltDrop, roadBack),
          project(x, heightAt(x), front)];
        return { span: gap, kind: gap.kind, left: rim(left), right: rim(right), start: left, end: right };
      }).filter(Boolean);
      const frontBottom = ([x]) => [x, HEIGHT + 50];
      const shape = cut => [cut.left[0], cut.right[0], cut.right[1], frontBottom(cut.right[1]),
        frontBottom(cut.left[1]), cut.left[1]];

      for (const cut of cuts) {
        const rim = shape(cut);
        if (cut.kind === "bridge" && crossing) continue;
        const [left, right] = rim;
        deckBand([left, right], [rim[4], rim[3]], "#181820");
        ctx.save();
        ctx.beginPath();
        trace(rim);
        ctx.closePath();
        ctx.clip();
        if (cut.kind === "worksite") {
          drawWorksiteWall(cut.start);
          excavationSides(cut);
          ctx.restore();
          continue;
        }
        const colors = ["#292a35", "#222431", "#1c1e29"];
        for (let i = 0; i < colors.length; i++) {
          const y = 4 + 14 * i;
          deckBand([[left[0], left[1] + y], [right[0], right[1] + y]],
            [[left[0], left[1] + y + 10], [right[0], right[1] + y + 18]], colors[i]);
        }
        for (let x = cut.start + 12; x < cut.end; x += 27) {
          const y = heightAt(x) + Math.round(Math.abs(x - cut.start) % 22);
          rect(x, y + 9, 5, 2, "#3c343b");
          rect(x + 3, y + 7, 2, 2, "#484046");
        }
        if (cut.kind === "detour") {
          excavation(cut, rim);
          excavationSides(cut);
        }
        ctx.restore();
      }

      // Falling figures sit above the pit background and behind the real pavement edges.
      drawInCuts?.();
      ctx.save();
      if (cuts.length) {
        ctx.beginPath();
        ctx.rect(-edgeMargin, -edgeMargin, WIDTH + edgeMargin * 2, HEIGHT + edgeMargin * 2);
        for (const cut of cuts) {
          const rim = shape(cut);
          // The rear painted line extends half a pixel past the pavement polygon.
          // Include its upper half in the opening when the entire bay detaches.
          if (cut.kind === "bridge") rim.splice(1, 0, [rim[0][0], -edgeMargin], [rim[1][0], -edgeMargin]);
          trace(rim);
          ctx.closePath();
        }
        ctx.clip("evenodd");
      }
      const backEdge = atDepth(roadBack, asphaltDrop);
      const curbEdge = atDepth(curb);
      const gutter = atDepth(curb, asphaltDrop);
      const frontEdge = atDepth(front);
      const footOfGirder = frontEdge.map(([x, y], index) => [x, y + thickness * (1 - .57 * dirt(profile[index][0]))]);
      if (country) {
        const verge = art.villageVerge;
        for (let x = actorX - distance % verge.width - verge.width; x < WIDTH + 52; x += verge.width) {
          const mix = dirt(x + verge.width * .5);
          if (mix <= 0) continue;
          const [edgeX, y] = project(x, heightAt(x + verge.width * .5), roadBack);
          ctx.globalAlpha = mix * .70;
          ctx.drawImage(verge, Math.round(edgeX), Math.round(y - 9), verge.width, 12);
        }
        ctx.globalAlpha = 1;
      }

      const groundColor = material("#181e2d", "#3b3740", "#494046");
      if (crossing) {
        const start = project(screenAt(bridge.start), heightAt(screenAt(bridge.start)), front)[0];
        const end = project(screenAt(bridge.exit), heightAt(screenAt(bridge.exit)), front)[0];
        ctx.save();
        ctx.beginPath();
        ctx.rect(-edgeMargin, 0, Math.max(0, start + edgeMargin), HEIGHT);
        ctx.rect(end, 0, Math.max(0, WIDTH + edgeMargin - end), HEIGHT);
        ctx.clip();
        deckBand(footOfGirder, footOfGirder.map(([x]) => [x, HEIGHT + 12]), groundColor);
        ctx.restore();
      } else {
        deckBand(footOfGirder, footOfGirder.map(([x]) => [x, HEIGHT + 12]), groundColor);
      }
      deckBand(frontEdge, footOfGirder, material("#383b45", "#52484c", "#5f514d"));
      deckBand(backEdge, gutter, material("#333945", "#5b575a", "#706051"));
      deckBand(atDepth(curb - 3, asphaltDrop), gutter, material("#484d57", "#65605d", "#736352"));
      deckBand(curbEdge, frontEdge, material("#565c69", "#716862", "#86735e"));
      deckBand(atDepth(curb + 1), atDepth(curb + 4), material("#646875", "#756d63", "#84725d"));
      deckBand(atDepth(8), frontEdge, material("#505560", "#69615b", "#7a6655"));

      const markingSpacing = 41;
      for (let x = actorX - distance % markingSpacing - 3 * markingSpacing; x < WIDTH + edgeMargin; x += markingSpacing) {
        ctx.globalAlpha = Math.max(0, 1 - 1.45 * dirt(x + 9));
        deckLine(roadStrip(x, x + 19, -23), "#9a988b", 1.45);
        deckLine(roadStrip(x + 24, x + 30, -31), "#484f5b", 1);
      }
      for (let x = actorX - (distance + 37) % 129 - 129; x < WIDTH + edgeMargin; x += 129) {
        ctx.globalAlpha = Math.max(0, 1 - 1.7 * dirt(x));
        const [hx, hy] = project(x, heightAt(x) + asphaltDrop, -17);
        manhole(hx, hy, Math.atan2(heightAt(x + 8) - heightAt(x - 8), 16));

        const drain = x + 41;
        deckBand(roadStrip(drain, drain + 10, -16), roadStrip(drain, drain + 10, -12), "#252b35");
        for (const slat of [2, 5, 8]) {
          const dx = drain + slat;
          const y = heightAt(dx) + asphaltDrop;
          deckLine([project(dx, y, -16), project(dx, y, -12)], "#606570");
        }
      }

      const panelWidth = 56;
      for (let x = actorX - distance % panelWidth - 2 * panelWidth; x < WIDTH + edgeMargin; x += panelWidth) {
        ctx.globalAlpha = Math.max(0, 1 - 1.32 * dirt(x));
        const y = heightAt(x);
        const frontPoint = project(x, y, front);
        deckLine([project(x, y, curb), frontPoint], "#3c414c", 1.35);
        const [fx, fy] = frontPoint;
        deckLine([frontPoint, [fx, fy + thickness]], "#242936", 1.4);
        rect(fx + 5, fy + 6, 11, 6, "#242a36");
        rect(fx + 6, fy + 7, 9, 1, "#646973");
        rect(fx + 17, fy + 8, 2, 2, "#938a86");
        rect(fx + 2, fy + thickness, 6, 28, "#2b303b");
        rect(fx + 2, fy + thickness, 1, 28, "#494957");

        const [chipX, chipY] = project(x + 23, heightAt(x + 23), 7);
        rect(chipX, chipY, 4, 1, "#777984");
        rect(chipX + 3, chipY + 1, 2, 1, "#676a75");
      }

      if (country) {
        for (let x = actorX - (distance + 17) % 32 - 32; x < WIDTH + 32; x += 32) {
          ctx.globalAlpha = dirt(x + 5) * .72;
          const [px, py] = project(x + 5, heightAt(x + 5), -9);
          rect(px, py, 4, 1, "#9a8367");
          rect(px + 12, py + 5, 2, 1, "#63534c");
          rect(px + 21, py + 8, 5, 1, "#726053");
        }
      }
      ctx.globalAlpha = 1;
      deckLine(backEdge, material("#696e75", "#6e6b64", "#78705d"), 1);
      deckLine(gutter, material("#3d4149", "#655d58", "#776653"), 1.1);
      deckLine(curbEdge, material("#aea89d", "#8e8171", "#85735d"), 1.55);
      deckLine(frontEdge, material("#9c9d9f", "#897b6e", "#9a8269"), 1.3);
      deckLine(frontEdge.map(([x, y]) => [x, y + 3]), material("#5d6470", "#625952", "#6d594f"));
      deckLine(footOfGirder, material("#232936", "#4c4449", "#594d4a"));
      ctx.restore();
      for (const cut of cuts) {
        if (cut.kind === "pumpkinCut" || cut.kind === "fracture") {
          pumpkinCity.roadBreakRim(cut, time);
          continue;
        }
        for (const edge of [cut.left, cut.right]) {
          deckLine(edge, "#887576", 1.4);
          const [x, y] = edge[1];
          deckLine([[x, y], [x, y + 15], [x - 3, y + 21]], "#52484f");
        }
        if (cut.kind === "bridge") continue;
        for (const [x, sign] of [[cut.start, -1], [cut.end, 1]]) {
          const [postX, postY] = project(x + sign * 5, heightAt(x), -10);
          rect(postX, postY - 15, 2, 16, "#483a38");
          rect(postX - 3, postY - 15, 8, 4, "#e4b26b");
          rect(postX, postY - 15, 2, 4, "#786045");
        }
      }
    }

    function bridgeSlab(time, span, left, right, front, y, heat, falling) {
      const point = (x, depth, drop = 0) => projectDeck(x, y + drop, depth);
      if (falling) {
        for (const lift of [4, 17]) deckLine([point(left, -36, -lift), point(right, -36, -lift)], "#51535d", 2);
        for (let x = left + 7; x < right; x += 20) deckLine([point(x, -36), point(x, -36, -18)], "#68616a", 2);
      }
      deckBand([point(left, -36, 2), point(front, -36, 2)], [point(left, -10), point(front, -10)], "#36343b");
      deckBand([point(left, -10), point(front, -10)], [point(left, 14), point(front, 14)], "#49414a");
      deckBand([point(left, 14), point(front, 14)], [point(left, 14, 18), point(front, 14, 18)], "#332f38");
      deckLine([point(left, 14), point(front, 14)], "#806960", 2);
      deckLine([point(left, -10), point(front, -10)], "#8c7569", 1.5);
      const worldLeft = time * SPEED + left - root.ChorusScenes.cameraX(time);
      const stripe = left + Math.ceil((worldLeft - 19) / 41) * 41 - worldLeft;
      for (let x = stripe; x < front; x += 41) {
        deckLine([point(Math.max(left, x), -23, 2), point(Math.min(front, x + 19), -23, 2)], "#86796d", 1.5);
      }
      if (front - left > 8) {
        const fracture = [point(front - 2, -35, 2), point(front - 6, -24), point(front, -17),
          point(front - 5, -9), point(front - 2, -2), point(front - 6, 6), point(front - 3, 14)];
        deckLine(fracture, "#251f29", 3);
        deckLine(fracture.slice(2, 6), "#d68156", 1);
        deckLine([point(front - 3, 14), point(front - 7, 14, 8), point(front - 4, 14, 17)], "#a85c49", 1.5);
      }
      chorus.bridgeFire(time, Math.max(left, front - 48), front, y + 1, span.index, heat);
    }

    function exitBridgeFall(time, span, left, right, y, age) {
      const joint = left + (right - left) * .52;
      const seam = [[joint + 2, -36], [joint - 4, -26], [joint + 3, -18],
        [joint - 2, -9], [joint + 4, 1], [joint - 1, 14]];

      for (const side of [-1, 1]) {
        const outer = side < 0 ? left : right;
        const delay = side < 0 ? 0 : .065;
        const dropAge = Math.max(0, age - delay);
        const hinge = projectDeck(outer, y, -10);
        const drop = Math.max(0, dropAge - .065);
        const sag = 480 * drop * drop;
        const angle = -side * Math.min(1.38, dropAge * (2.1 + dropAge));
        const point = (x, depth, extra = 0) => projectDeck(x, y + extra, depth);
        const atSplit = seam.map(([x, depth]) => point(x + side, depth));
        const outerBack = point(outer, -36), outerFront = point(outer, 14);
        const tornFront = atSplit.at(-1), tornBack = atSplit[0];
        const frontEdge = [outerFront, tornFront];
        const lower = frontEdge.map(([x, py]) => [x, py + 18]);

        ctx.save();
        ctx.translate(hinge[0] + side * dropAge * 14, hinge[1] + sag);
        ctx.rotate(angle);
        ctx.translate(-hinge[0], -hinge[1]);
        polygon([outerBack, ...atSplit, outerFront], "#4b424b");
        deckBand(frontEdge, lower, "#332f38");
        deckLine([outerFront, tornFront], "#a58b7e", 2);
        deckLine(lower, "#82706d", 2);
        deckLine([point(outer, -12), point(joint + side, -12)], "#92847c");
        deckLine([point(outer, -24), point(joint + side * 4, -24)], "#c1a17f", 1.4);
        deckLine(atSplit, "#211c27", 3);
        if (age < .24) deckLine(atSplit, "#d69156");
        deckLine([outerBack, tornBack], "#534e57", 2);
        deckLine([point(outer, -36, -13), point(joint - side * 4, -36, -10)], "#8c7d7a", 2);
        deckLine([point(outer, -36, -13), outerBack], "#716772", 2);
        chorus.bridgeFire(time, Math.min(outer, joint), Math.max(outer, joint), y, span.index + side, Math.max(0, .9 - age * 1.9));
        ctx.restore();
      }

      for (let i = 0; i < 10; i++) {
        const drift = (i - 4.5) * (3 + 17 * age);
        const fall = age * (435 * age - 26 - (i % 3) * 16);
        rect(joint + drift, y - 10 + i % 4 * 7 + fall, 2 + i % 3, 1 + i % 2, i % 3 ? "#805857" : "#f2ae72");
      }
      const waterAge = age - .36;
      if (waterAge >= 0 && waterAge < .27) {
        const radius = 8 + waterAge * 91;
        deckLine([[joint - radius, 200], [joint - radius * .55, 204], [joint + radius * .72, 204],
          [joint + radius, 200]], "#738b98");
        for (let i = -3; i <= 3; i++) {
          const x = joint + i * (3 + waterAge * 47);
          const dy = waterAge * (380 * waterAge - 101 - (3 - Math.abs(i)) * 14);
          rect(x, 201 + dy, 2, 2, i % 2 ? "#b3c5bf" : "#7f9da3");
        }
      }
    }

    function burningBridgeSpans(time, actorX, y, falling) {
      const { strike } = root.FirstLevel.bridge;
      for (const span of root.ChorusScenes.bridgeSpans) {
        if (time >= strike && span.fall > strike) continue;
        const age = time - span.fall;
        if (time < span.warn || (age >= 0) !== falling || age > .66) continue;
        const left = actorX + (span.start - time) * SPEED, width = (span.end - span.start) * SPEED;
        const right = left + width;
        if (right < -85 || left > WIDTH + 45) continue;
        if (!falling) {
          const progress = (time - span.warn) / (span.fall - span.warn);
          const front = actorX + (root.ChorusScenes.bridgeFireFront(span, time) - time) * SPEED;
          bridgeSlab(time, span, left, right, front, y, span.index === 0 ? 1 : Math.min(1, progress * 3), false);
          continue;
        }

        if (span.fall === strike) {
          exitBridgeFall(time, span, left, right, y, age);
          continue;
        }

        // Hinged end bays, a nearly vertical free drop, and a deck splitting at the joint.
        const variant = span.index % 4;
        const seam = left + width * .53;
        const pieces = variant === 2 ? [[left, seam], [seam, right]] : [[left, right]];
        for (const [i, [start, end]] of pieces.entries()) {
          const pivot = variant === 0 ? start : variant === 1 ? end : (start + end) / 2;
          const turn = variant === 2 ? (i ? -2.2 : 2.5) : [2.05, -1.95, 0, -.30][variant];
          const gravity = [385, 435, i ? 540 : 345, 590][variant];
          const drift = variant === 2 ? (i ? 28 : -24) : [11, -17, 0, 5][variant];
          ctx.save();
          ctx.translate(pivot + drift * age, y + age * age * gravity);
          ctx.rotate(turn * age * (1 + .65 * age));
          ctx.translate(-pivot, -y);
          bridgeSlab(time, span, start, end, end, y, Math.max(0, 1 - age * 1.7), true);
          ctx.restore();
        }
        for (let i = 0; i < 4; i++) {
          const chipX = seam + (i - 1.5) * (4 + age * 60);
          const chipY = y + 8 + age * (age * 410 - 17 - i * 6);
          rect(chipX, chipY, i % 2 ? 3 : 2, 2, i % 2 ? "#795b57" : "#c38867");
        }
        const splash = age - .31;
        if (splash >= 0) {
          for (let i = 0; i < 7; i++) {
            const offset = i - 3;
            const lift = splash * (260 * splash - 85 + 9 * Math.abs(offset));
            rect(seam + offset * (2 + splash * 45), 202 + lift, i % 2 ? 3 : 2, 2, "#82959e");
          }
        }
      }
    }

    function fallingBridgeRunout(time, actorX, y) {
      const { bridge } = root.FirstLevel;
      const age = time - bridge.strike;
      if (age < 0 || age > .66) return;
      const span = root.ChorusScenes.bridgeRunout;
      const left = actorX + (span.start - time) * SPEED;
      const lip = actorX + (span.end - time) * SPEED;
      const { angle, drop, slide } = bridgeRunoutPose(bridge, time);
      ctx.save();
      ctx.translate(lip - slide, y + drop);
      ctx.rotate(angle);
      ctx.translate(-lip, -y);
      bridgeSlab(time, span, left, lip, lip, y, Math.max(0, 1 - age * 1.65), true);
      ctx.restore();

      for (let i = 0; i < 9; i++) {
        const x = left + (lip - left) * i / 9 - age * (32 + i * 7);
        const feet = y + age * (375 * age - i * 5);
        rect(x, feet, 2 + i % 3, 2, i % 3 ? "#805d58" : "#e6a16b");
      }
    }

    function bridgeStructure(chart, time, actorX) {
      const { start, exit } = root.FirstLevel.bridge;
      const screenAt = mark => actorX + (mark - time) * SPEED;
      const from = screenAt(start), shore = screenAt(exit);
      const y = streetHeight(chart.terrain, start);
      const point = (x, depth, lift = 0) => projectDeck(x, y - lift, depth);
      chorus.bridgeWater(time, actorX, point(from, 14)[0], point(shore, -36)[0]);
      const surface = root.ChorusScenes.bridgeSurface(time);
      // Caps and steel under the roadway leave with the detached bay.
      const firstPier = Math.max(0, Math.ceil((-55 - from - 21) / 81));
      for (let x = from + 21 + firstPier * 81; x < Math.min(shore, WIDTH + 75); x += 81) {
        const mark = time + (x - actorX) / SPEED;
        if (mark < surface.start || mark >= surface.end) continue;
        const [px, py] = point(x, 14);
        rect(px - 12, py + 11, 24, 11, "#484955");
        rect(px - 9, py + 19, 18, HEIGHT - py, "#373d4b");
        rect(px - 9, py + 19, 3, HEIGHT - py, "#5a5e6a");
        rect(px + 4, py + 19, 4, HEIGHT - py, "#272e3a");
        for (let depth = 23; py + depth < HEIGHT; depth += 8) {
          rect(px - 7, py + depth, 14, 1, "#2c303c");
          rect(px - 6, py + depth + 1, 8, 1, "#535461");
        }
      }
      burningBridgeSpans(time, actorX, y, true);
      fallingBridgeRunout(time, actorX, y);
      const startX = Math.max(screenAt(surface.start), -85), endX = Math.min(screenAt(surface.end), WIDTH + 75);
      if (endX <= startX) return;
      for (const lift of [4, 17]) {
        deckLine([point(startX, -36, lift), point(endX, -36, lift)], "#293342", 3);
        deckLine([point(startX, -36, lift + 1), point(endX, -36, lift + 1)], "#777982");
      }
      const firstPost = Math.max(0, Math.ceil((startX - from - 4) / 20));
      for (let x = from + 4 + firstPost * 20; x < endX; x += 20) {
        const [px, py] = point(x, -36);
        rect(px - 1, py - 19, 3, 19, "#444b57");
        rect(px - 1, py - 19, 1, 17, "#8c8990");
        rect(px - 2, py - 19, 5, 2, "#686b76");
      }
    }

    function canopy(start, end) {
      const backEdge = [projectDeck(start, DECK, -6), projectDeck(end, DECK, -6)];
      const frontEdge = [projectDeck(start, DECK, 7), projectDeck(end, DECK, 7)];

      ctx.globalAlpha = .48;
      for (let x = start + 16; x < end; x += 82) {
        const [postX, postY] = projectDeck(x, DECK, 7);
        if (postX < -8 || postX >= WIDTH) continue;
        for (let y = postY + 5; y < GROUND - 4; y += 16) piece(224, 64, 8, 16, postX, y);
      }
      ctx.globalAlpha = 1;
      deckBand(frontEdge, frontEdge.map(([x, y]) => [x, y + 6]), "#3d4450");
      deckBand(backEdge, frontEdge, "#61686e");
      for (let x = start + 16; x < end; x += 32) {
        deckLine([projectDeck(x, DECK, -6), projectDeck(x, DECK, 7)], "#3d4650");
      }
      deckLine(backEdge, "#909596");
      deckLine(frontEdge, "#b4b6ae");
    }

    function scaffold(start, end, y) {
      const left = Math.round(start) + 13;
      const right = Math.round(end) - 17;
      const midpoint = y + 44;
      for (const x of [left, right]) {
        rect(x, y + 7, 5, HEIGHT - y, "#242c3b");
        rect(x + 1, y + 7, 2, HEIGHT - y, "#576271");
        rect(x + 3, y + 7, 1, HEIGHT - y, "#394452");
        for (let top = y + 20; top < HEIGHT; top += 29) {
          rect(x - 1, top, 7, 2, "#65717b");
          rect(x + 3, top, 2, 1, "#85858a");
        }
      }
      for (const [x1, x2] of [[left, right], [right, left]]) {
        deckLine([[x1 + 2, y + 9], [x2 + 2, midpoint]], "#242c3b", 4);
        deckLine([[x1 + 2, y + 10], [x2 + 2, midpoint]], "#545b66", 1.5);
      }
      rect(left, midpoint, right - left + 5, 3, "#414b5a");

      const width = Math.round(end - start);
      const x = Math.round(start);
      ctx.drawImage(scaffoldBeam, 0, 0, 10, 18, x, y, 10, 9);
      for (let dx = 10; dx < width - 10; dx += 18) {
        const span = Math.min(18, width - dx - 10);
        ctx.drawImage(scaffoldBeam, 18, 0, span, 18, x + dx, y, span, 9);
      }
      ctx.drawImage(scaffoldBeam, 44, 0, 10, 18, x + width - 10, y, 10, 9);
      ctx.drawImage(scaffoldPost, left - 2, y + 8, 9, 9);
      ctx.drawImage(scaffoldPost, right - 2, y + 8, 9, 9);
      deckBand([[start + 6, y - 4], [end + 6, y - 4]], [[start, y], [end, y]], "#5c6773");
      rect(start, y, end - start, 1, "#96999c");
      rect(start, y + 9, end - start, 2, "#303746");
    }

    function parkedTraffic(chart, time) {
      const van = chart.platforms.find(platform => platform.kind === "car");
      if (!van) return;
      const queue = [[-1.12, 40, "hue-rotate(36deg) saturate(.42) brightness(.49)"],
        [-.44, 50, "saturate(.35) brightness(.55)"]];
      for (const [offset, width, filter] of queue) {
        const cue = van.start + offset;
        const x = HERO_X + (cue - time) * SPEED;
        if (x < -105 || x > WIDTH + 12) continue;
        const y = streetHeight(chart.terrain, cue);
        const [rear, road] = projectDeck(x, y, -25);
        rect(rear + 3, road - 1, width - 5, 3, "#292e3a");
        ctx.save();
        ctx.filter = filter;
        ctx.drawImage(art.backgroundCar, Math.round(rear), Math.round(road - 17), width, 17);
        ctx.restore();
      }
    }

    function streetVehicle(start, end, y, truck) {
      const x = Math.round(start);
      const width = Math.round(end - start);
      ctx.save();
      ctx.translate(x, y);
      const axle = truck ? 37 : 26;
      const tire = truck ? 6 : 5;
      const pier = axle + tire + 1;
      const axlePoints = [14, width - 15];
      polygon([[-3,pier],[width-3,pier],[width+1,pier-3],[4,pier-3]], "#696776");
      rect(-3, pier, width, 4, "#3b414f");
      if (!truck) {
        const bank = Math.round(width * .61);
        polygon([[bank-19,pier+4],[width-6,pier+4],[width-13,pier+12],[bank+1,pier+20],
          [bank-8,pier+43],[bank-31,pier+43]], "#3e414d");
        rect(bank-12,pier+6,width-bank+2,2,"#585760");
        rect(bank-5,pier+13,17,1,"#58505a");
      } else {
        rect(15, pier + 4, 8, HEIGHT - y, "#333748");
        rect(18, pier + 4, 2, HEIGHT - y, "#474c5c");
      }

      if (truck) {
        const cab = Math.round(width * .67);
        rect(1, 0, cab - 1, 32, "#555d6b");
        rect(4, 3, cab - 8, 24, "#6c747d");
        rect(5, 4, cab - 10, 1, "#8b8e93");
        rect(cab - 5, 3, 2, 26, "#48515f");
        for (let line = 8; line < cab - 6; line += 6) rect(line, 6, 1, 19, "#606a75");
        polygon([[cab,0],[width-11,0],[width-5,13],[width,15],[width,31],
          [cab,31]], "#775e62");
        polygon([[cab+4,4],[width-12,4],[width-8,15],[cab+4,15]], "#303c50");
        polygon([[cab+5,5],[cab+10,5],[cab+7,13],[cab+5,13]], "#647587");
        rect(cab + 5, 19, 6, 2, "#a58c82");
        rect(width - 9, 24, 8, 3, "#b9a887");
        rect(3, 28, 5, 2, "#9e6262");
        rect(0, 31, width, 5, "#2b3040");
        rect(0, 0, width - 10, 1, "#a19ba0");
        rect(cab + 3, -1, width - cab - 3, 1, "#857b7c");
      } else {
        polygon([[0,3],[5,0],[width-15,0],[width-7,7],[width-4,14],
          [width,17],[width,25],[width-5,29],[1,29],[-2,23]], "#38495d");
        polygon([[5,1],[width-15,1],[width-9,6],[9,6]], "#727e8d");
        polygon([[13,7],[width-14,7],[width-8,15],[12,15]], "#232e43");
        for (const pillar of [23, Math.round(width * .53), width - 24]) {
          rect(pillar, 5, 3, 14, "#4d5b6f");
        }
        polygon([[width-21,8],[width-15,8],[width-10,14],[width-17,14]], "#647785");
        rect(1, 19, width - 7, 1, "#637180");
        rect(width - 30, 18, 5, 1, "#969394");
        rect(Math.round(width * .53) + 1, 18, 5, 1, "#969394");
        rect(1, 17, 4, 3, "#a76465");
        rect(width - 6, 17, 5, 3, "#d3b48a");
        rect(-2, 24, width + 2, 3, "#282f3d");
        rect(0, 0, width, 1, "#8e969e");
      }
      for (const wheel of axlePoints) {
        rect(wheel - tire + 1, axle - tire, tire * 2 - 2, tire * 2, "#191f2a");
        rect(wheel - tire, axle - tire + 2, tire * 2, tire * 2 - 4, "#191f2a");
        rect(wheel - 2, axle - 2, 4, 4, "#656d78");
        rect(wheel - 1, axle - 1, 2, 2, "#85878b");
      }
      ctx.restore();
    }

    const facadeArt = [
      { body: "#424354", dark: "#303546", trim: "#696473", top: "#726e7d", sill: "#a0999d", span: 18, step: 18 },
      { body: "#4e4852", dark: "#393743", trim: "#6f5e63", top: "#74696e", sill: "#a29790", span: 22, step: 22 },
      { body: "#3a4651", dark: "#2b3744", trim: "#5a6875", top: "#69747e", sill: "#98a0a4", span: 17, step: 20 },
    ];

    function rooftop(start, end, y, index, terrace) {
      const { body, dark, trim, top, sill, span, step } = facadeArt[index];
      const front = [[start, y], [end, y]];
      const back = [[start + 6, y - 8], [end + 6, y - 8]];
      const base = HEIGHT + 8;
      const width = end - start;
      rect(start + 1, y + 2, width - 2, base - y, body);
      polygon([[end-1,y+2],[end+6,y-7],[end+6,base],[end-1,base]], dark);
      rect(start + 3, y + 5, 2, base - y, trim);
      for (let row = 13; y + row < base; row += step) {
        rect(start + 5, y + row + 13, width - 8, 1, dark);
        for (let dx = 10; dx + 12 < width; dx += span) {
          const pane = (Math.floor(dx / span) + Math.floor(row / step) + index * 2) % 4;
          rect(start + dx, y + row, 10, 11, dark);
          rect(start + dx + 1, y + row + 1, 8, 7, pane ? "#596475" : "#8a775e");
          rect(start + dx + 4, y + row + 1, 1, 8, dark);
          rect(start + dx - 1, y + row + 10, 12, 1, trim);
        }
      }
      deckBand(back, front, top);
      deckLine(back, trim);
      deckLine(front, sill);
      rect(start, y + 1, width, 3, trim);
      rect(start, y + 4, width, 1, dark);
      if (terrace) {
        for (let dx = 12; dx < width; dx += 10) rect(start + dx, y - 16, 1, 8, trim);
        deckLine([[start + 6, y - 16], [end + 6, y - 16]], trim);
      } else if (index === 0) {
        rect(start + 13, y - 10, 13, 5, "#414653");
        rect(start + 14, y - 11, 13, 1, sill);
        rect(start + 16, y - 8, 9, 1, "#626471");
      } else if (index === 1) {
        rect(start + 14, y - 14, 6, 8, dark);
        rect(start + 12, y - 15, 10, 2, trim);
        rect(start + 35, y - 6, 11, 1, trim);
      } else {
        rect(start + 28, y - 11, 2, 5, sill);
        rect(start + 23, y - 11, 12, 1, trim);
        rect(start + 33, y - 10, 3, 3, dark);
      }
    }

    function routePlatform(platform, start, end, time, roofIndex) {
      const { y, kind } = platform;
      if (kind === "scaffold") scaffold(start, end, y);
      else if (kind === "car" || kind === "truck") streetVehicle(start, end, y, kind === "truck");
      else rooftop(start, end, y, roofIndex, kind === "terrace");

      // Reflective edge tape links the playable surfaces across the excavation.
      // It stays fixed to each deck, including while the next landing is still ahead.
      const { firstBeat, beat } = root.FirstLevel.bridge;
      const beatsFromAccent = (time - firstBeat) / beat;
      const onAccent = Math.abs(beatsFromAccent - Math.round(beatsFromAccent)) < .12;
      const rim = kind === "scaffold" ? "#aebcba" : "#b5afb0";
      rect(start + 1, y - 1, end - start - 2, 1, rim);
      for (const corner of [start + 2, end - 10]) {
        rect(corner, y, 8, 3, "#424651");
        for (let dx = 0; dx <= 4; dx += 4) {
          rect(corner + dx + 1, y, 3, 1, onAccent ? "#ffdfa1" : "#d1bb88");
          rect(corner + dx, y + 1, 3, 1, "#bba774");
        }
      }
    }

    function emergencyVehicles(chart, time) {
      for (const {kind, start, duration} of root.FirstLevel.emergencyTraffic) {
        const progress = (time - start) / duration;
        if (progress < 0 || progress >= 1) continue;
        const roadX = WIDTH + 72 - (WIDTH + 144) * progress;
        const roadY = streetHeight(chart.terrain, time + (roadX - HERO_X) / SPEED) + 2;
        const [x, y] = projectDeck(roadX, roadY, -17);
        const image = art[kind];
        const width = image.width * 2;
        const height = image.height * 2;
        rect(x - width * .40, y - 1, width * .80, 3, "#242a35");
        const flash = Math.floor((time - start) * 13) % 3;
        const light = kind === "firetruck" || flash === 0 ? "#d67761" : "#79a4c8";
        ctx.save();
        ctx.globalAlpha = .34;
        rect(x - width * .43, y - 2, width * .73, 2, light);
        ctx.restore();
        ctx.save();
        ctx.translate(Math.round(x), Math.round(y));
        ctx.scale(-1, 1);
        ctx.filter = "saturate(.76) brightness(.81)";
        ctx.drawImage(image, -Math.round(width / 2), -height, width, height);
        ctx.restore();
        if (flash !== 2) {
          rect(x + width * .08, y - height, 4, 2, light);
          rect(x + width * .1, y - height - 2, 2, 2, light);
        }
      }
    }

    function drawFighter(sheet, x, y, [sx, sy], faceLeft = false) {
      ctx.save();
      ctx.translate(Math.round(x), Math.round(y) - 31);
      ctx.scale(faceLeft ? -1 : 1, 1);
      ctx.drawImage(sheet, sx, sy, 32, 32, -18, 0, 36, 32);
      ctx.restore();
    }

    function burningRunner(runner, contact, time, actorX, chart) {
      const age = time - contact.time;
      if (age >= .66) return;
      const hit = contact.time + objectDistance(runner, contact.time) / SPEED;
      const x = actorX + (hit - time) * SPEED - age * 8;
      const y = streetHeight(chart.terrain, hit);
      // The shock sends the runner over the near edge; the camera keeps travelling.
      const drop = Math.max(0, age - .1);
      const feet = y - 6 * Math.sin(Math.PI * Math.min(1, age / .20)) + 620 * drop * drop;
      const frame = age < .065 ? 0 : age < .17 ? 1 : age < .29 ? 2 : 3;
      ctx.save();
      ctx.translate(Math.round(x), Math.round(feet - 13));
      ctx.rotate(-Math.min(.64, drop * 1.55));
      drawFighter(art.bridgeRunnerBurn, 0, 13, [frame * 32, 0], true);
      ctx.restore();
      for (let i = 0; i < 4; i++) {
        const drift = (age * 38 + i * 6) % 20;
        rect(x - 5 + i * 3 - drift * .2, feet - 17 - drift, 2, 1, i % 2 ? "#c97d55" : "#71505a");
      }
    }

    function sprintFlames(x, y, age, heat) {
      ctx.save();
      ctx.globalAlpha = heat;
      for (const [i, [dx, dy]] of [[-5, -12], [-2, -18], [2, -8]].entries()) {
        const flicker = Math.floor(age * 21 + i * 2) % 5;
        const left = Math.round(x + dx);
        const base = Math.round(y + dy);
        polygon([[left + 5, base + 2], [left - 4, base + 2], [left - 8 - flicker, base - 4],
          [left - 5, base - 4], [left - 10 - flicker, base - 13], [left - 2, base - 10],
          [left + 2, base - 13 + flicker], [left + 6, base - 4]], "#e95527");
        polygon([[left + 4, base], [left - 3, base], [left - 7 - flicker, base - 8],
          [left - 1, base - 5], [left + 1, base - 9 + flicker], [left + 4, base - 4]], "#ff9d39");
        rect(left - 1, base - 3, 5, 2, "#ffe29a");
      }
      for (let i = 0; i < 9; i++) {
        const drift = (age * 103 + i * 7) % 42;
        rect(x - drift, y - 10 - (i * 13 % 15) - drift * .30, i % 3 ? 2 : 3, 1, i % 2 ? "#fe7935" : "#ffd16d");
      }
      ctx.restore();
    }

    function sprintSkeleton(x, y, step) {
      const swing = 2 * Math.PI * step / frames.run.length;
      const stride = 6 * Math.sin(swing);
      const nearLift = 4 * Math.max(0, Math.cos(swing));
      const farLift = 4 * Math.max(0, -Math.cos(swing));
      const ivory = "#ffeece";
      const shadow = "#bb9e86";
      function bone(x1, y1, x2, y2, color) {
        const steps = Math.ceil(Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1)));
        for (let i = 0; i <= steps; i++) {
          const t = steps ? i / steps : 0;
          rect(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 1, 1, color);
        }
      }

      ctx.save();
      ctx.translate(Math.round(x), Math.round(y - Math.abs(Math.sin(swing))));
      bone(0, -9, -1 - stride * .65, -5 - farLift, shadow);
      bone(-1 - stride * .65, -5 - farLift, -stride, -farLift, shadow);
      bone(1, -19, 2 + stride * .55, -14, shadow);
      bone(2 + stride * .55, -14, 6 + stride * .55, -16, shadow);
      bone(-1, -10, 2, -21, ivory);
      rect(-3, -11, 6, 2, shadow);
      for (let i = 0; i < 3; i++) rect(i - 2, -18 + i * 2, 7 - i, 1, ivory);
      bone(1, -9, 2 + stride * .65, -5 - nearLift, ivory);
      bone(2 + stride * .65, -5 - nearLift, stride, -nearLift, ivory);
      rect(stride, -nearLift, 3, 1, ivory);
      bone(2, -19, -1 - stride * .55, -14, ivory);
      bone(-1 - stride * .55, -14, 3 - stride * .55, -16, ivory);
      rect(2, -28, 5, 7, ivory);
      rect(7, -26, 2, 4, ivory);
      rect(5, -22, 3, 2, shadow);
      rect(6, -26, 2, 2, "#2a2733");
      rect(7, -23, 1, 1, "#2a2733");
      ctx.restore();
    }

    function sprintBurst(x, y, elapsed) {
      const colors = ["#b2a5a2", "#e0cdc0", "#928793", "#c5b9b5"];
      const centerY = y - 13;
      ctx.save();
      if (elapsed < .15) {
        const radius = 11 + Math.floor(105 * elapsed);
        const height = 11 + Math.floor(45 * elapsed);
        ctx.globalAlpha = (1 - elapsed / .15) ** .8;
        rect(x - radius, centerY - 4, radius * 2, 8, "#e65c32");
        rect(x - radius * .72, centerY - height * .64, radius * 1.44, height * 1.28, "#fb873b");
        rect(x - radius * .46, centerY - height, radius * .92, height * 2, "#fba343");
        rect(x - radius * .33, centerY - height * .67, radius * .66, height * 1.34, "#ffe4a0");
        rect(x - radius - 4, centerY - height + 1, 4, 2, "#ffba62");
        rect(x + radius + 1, centerY + height * .5, 5, 2, "#ffba62");
      }
      for (let i = 0; i < 34; i++) {
        const age = elapsed - (i * 11 % 31) / 800;
        const life = .34 + (i * 13 % 31) / 100;
        if (age < 0 || age >= life) continue;
        const kick = ((i * 11 % 29) - 12) * (1 - Math.exp(-17 * age));
        const px = x + (i * 5 % 13) - 6 + kick + (24 + i * 19 % 65) * age + 39 * age * age;
        const py = centerY + (i * 17 % 19) - 9 - (12 + i * 11 % 27) * age + 2 * Math.sin(i + age * 10);
        ctx.globalAlpha = .88 * (1 - age / life) ** 1.15;
        const grain = age < .19 && i % 3 !== 1 ? 2 : 1;
        const color = age < .13 && i % 3 === 0 ? "#ffc172" : colors[i % colors.length];
        rect(px, py, age > .16 && i % 5 === 0 ? 4 : grain, grain, color);
      }
      ctx.restore();
    }

    function bridgeSprint(object, x, y, time) {
      if (time >= object.burnoutAt) {
        sprintBurst(x, y, time - object.burnoutAt);
        return;
      }
      const age = time - object.igniteAt;
      const step = age * 22;
      const bones = Math.max(0, 1 - Math.max(0, object.skeletonAt - time) / .12);
      if (bones < 1) {
        sprintFlames(x, y, age, .94 * (1 - bones));
        ctx.save();
        ctx.globalAlpha = 1 - bones;
        ctx.filter = "sepia(.58) saturate(1.8) brightness(1.25)";
        drawFighter(art.gopnik, x, y, frames.run[Math.floor(step) % frames.run.length]);
        ctx.restore();
      }
      if (bones > 0) {
        ctx.save();
        ctx.globalAlpha = bones;
        sprintSkeleton(x, y, step);
        ctx.restore();
      }
    }

    function bridgeFeint(object, x, y, time, floorY) {
      const takeoff = object.time - object.leap.lead;
      if (time < takeoff - .10 || time >= takeoff + object.leap.duration) {
        streetFighter(x, y, time, object.time);
        return;
      }
      rect(x - 7, floorY - 1, 14, 2, "#292630");
      const descending = time >= takeoff + object.leap.duration / 2;
      if (time < takeoff) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(1.12, .78);
        drawFighter(art.gopnik, 0, 0, frames.jump[0], true);
        ctx.restore();
      } else {
        drawFighter(art.gopnik, x, y, frames.jump[Number(descending)], true);
      }
    }

    function shoreRunners(chart, time, actorX) {
      const { exit } = root.FirstLevel.bridge;
      for (const [i, start] of [exit + .15, exit + .68].entries()) {
        const age = time - start;
        if (age < 0) continue;
        const x = WIDTH + 24 - age * (SPEED - 42 - i * 9);
        if (x < -22) continue;
        const roadY = streetHeight(chart.terrain, time + (x - actorX) / SPEED);
        const [runX, runY] = projectDeck(x, roadY, -19 - i * 7);
        rect(runX - 7, runY - 1, 14, 2, "#292e39");
        ctx.save();
        ctx.filter = i ? "hue-rotate(50deg) saturate(.48) brightness(.68)" : "saturate(.51) brightness(.79)";
        drawFighter(art.gopnik, runX, runY, frames.run[Math.floor((age + i * .13) * 16) % frames.run.length]);
        ctx.restore();
      }
    }

    function streetFighter(x, y, time, arrival) {
      const approach = time - arrival + .17;
      const frame = approach >= 0 && approach < .28
        ? frames.attack[Math.min(3, Math.floor(approach * 15))]
        : frames.run[Math.floor(time * 15) % frames.run.length];
      drawFighter(art.gopnik, x, y, frame, true);
    }

    function obstaclePoint(x, y) {
      return (offset, depth, lift = 0) => projectDeck(x + offset, y - lift, depth);
    }

    function barricade(x, y) {
      const point = obstaclePoint(x, y);
      deckBand([point(-12, -5), point(11, -5)], [point(-12, 5), point(11, 5)], "#393942");
      deckLine([point(-8, 0, 17), point(-11, -6, 0)], "#637283", 1.65);
      deckLine([point(8, 0, 17), point(10, -6, 0)], "#3f5168", 1.8);
      deckLine([point(3, -4, 7), point(10, -4, 7)], "#525e70");
      deckBand([point(-8, -.5, 17), point(8, -.5, 17)],
        [point(-8, 2.2, 17), point(8, 2.2, 17)], "#83a0b0");
      deckBand([point(8, 1.1, 16), point(9, 2.8, 16)],
        [point(10, 2.2, 1), point(11, 4.4, 1)], "#28425a");
      deckBand([point(-8, 2.2, 16), point(8, 2.2, 16)],
        [point(-10, 4, 2), point(10, 4, 2)], "#314963");
      deckBand([point(-6.7, 2.3, 14.8), point(6.7, 2.3, 14.8)],
        [point(-8.3, 3.8, 3), point(8.3, 3.8, 3)], "#647688");
      deckBand([point(-5.9, 2.6, 14.2), point(6.4, 2.6, 14.2)],
        [point(-7.3, 3.7, 4.2), point(7.6, 3.7, 4.2)], "#3c526e");
      const [tx, ty] = point(-6.9, 3.4, 7.8);
      pixelWords(ctx, "СТОП", Math.round(tx - 1), Math.round(ty - 1), 1, "#efdbb5");
      deckLine([point(-5, 2.7, 13), point(5, 2.7, 13)], "#c17873", 1.55);
      deckLine([point(-8, 2.2, 16), point(-10.4, 4.4)], "#8da1a7", 1.2);
      deckLine([point(8, 2.2, 16), point(10.4, 4.4)], "#5d778f", 1.2);
      for (const offset of [-10, 10]) {
        const [fx, fy] = point(offset, 4.8);
        rect(fx - 1, fy, 3, 1, "#252e3d");
      }
    }

    function parkingGate(x, y, time, arrival) {
      const approach = Math.max(0, Math.min(1, (time - arrival + .72) / .47));
      const lift = 32 - 10 * approach;
      const point = obstaclePoint(x, y);
      deckBand([point(-14, -3), point(-7, -3)], [point(-14, 4), point(-7, 4)], "#66646d");
      deckBand([point(-12, 1, 28), point(-8, 1, 28)], [point(-12, 1), point(-8, 1)], "#86838c");
      deckBand([point(-8, -2, 28), point(-8, 1, 28)], [point(-8, -2), point(-8, 1)], "#51525f");
      deckBand([point(-10, -1, lift), point(13, -1, lift)],
        [point(-10, 1.5, lift), point(13, 1.5, lift)], "#eee0ba");
      deckBand([point(-10, 1.5, lift), point(13, 1.5, lift)],
        [point(-10, 1.5, lift - 5), point(13, 1.5, lift - 5)], "#d4bda4");
      for (const stripe of [-7, 1, 9]) {
        deckBand([point(stripe + 1, 1.5, lift), point(stripe + 4, 1.5, lift)],
          [point(stripe, 1.5, lift - 5), point(stripe + 3, 1.5, lift - 5)], "#a34e47");
      }
      deckLine([point(-10, 1.5, lift - 5), point(13, 1.5, lift - 5)], "#825455");
    }

    function fallingRubble(object, position, time) {
      const { start, land } = object.flight;
      const { distance, y } = position;
      const x = HERO_X + distance;
      const landingX = HERO_X + objectDistance(object, time);
      const airborne = time < land;
      if (airborne) {
        const tail = debrisPosition(object, Math.max(start, time - .08));
        const tailX = HERO_X + tail.distance;
        for (let i = 1; i <= 3; i++) {
          const t = i / 3;
          rect(x + (tailX - x) * t, y + (tail.y - y) * t - 5, 3, 2, i === 1 ? "#ae845f" : "#7e6760");
        }
        const landing = obstaclePoint(landingX, object.y);
        deckBand([landing(-10, -2), landing(10, -2)], [landing(-10, 1), landing(10, 1)], "#bc8b58");
      } else {
        const age = time - land;
        const ground = obstaclePoint(x, y);
        deckBand([ground(-13, -3), ground(12, -3)], [ground(-13, 3), ground(12, 3)], "#3f373e");
        if (age < .32) {
          for (let i = 0; i < 5; i++) {
            const spread = (i - 2) * (4 + age * 23);
            rect(x + spread, y - 4 - age * (31 + i * 6), 3 + i % 2, 2, "#97795f");
          }
        }
      }

      const [face, edge, offset] = rubbleStyles[object.variant];
      rect(x - 11, y - 6, 22, 6, "#5b5058");
      rect(x - 8, y - 11, 18, 8, face);
      rect(x + offset - 5, y - 14, 13, 9, face);
      rect(x + offset - 3, y - 17, 10, 4, face);
      rect(x + offset - 2, y - 17, 9, 2, edge);
      rect(x + offset - 5, y - 14, 5, 2, edge);
      rect(x + offset + 1, y - 12, 2, 5, "#62505a");
      rect(x + offset - 2, y - 8, 3, 2, "#62505a");
      rect(x + 8, y - 7, 4, 3, edge);
      rect(x - 12, y - 4, 4, 3, face);
      const point = obstaclePoint(x, y);
      deckBand([point(9, -3, 10), point(9, 1, 8)],
        [point(11, -3, 2), point(11, 1, 2)], "#6d5c59");
      deckBand([point(offset - 1, -3, 15), point(offset + 5, -3, 15)],
        [point(offset - 1, 0, 15), point(offset + 5, 0, 15)], edge);
    }

    function doubleEnemy(x, y, time) {
      const [sx, sy] = frames.run[Math.floor(time * 19 + 3) % frames.run.length];
      ctx.save();
      ctx.translate(Math.round(x), Math.round(y) - 31);
      ctx.filter = "hue-rotate(94deg) saturate(.8)";
      ctx.globalAlpha = .28;
      ctx.drawImage(art.hero, sx, sy, 32, 32, -23, 1, 36, 32);
      ctx.globalAlpha = .9;
      ctx.drawImage(art.hero, sx, sy, 32, 32, -17, 0, 36, 32);
      ctx.restore();
      if (Math.floor(time * 9) % 3 === 0) rect(x + 4, y - 16, 11, 1, "#a59a6d");
    }

    function pickup(x, y, time) {
      const top = Math.round(y - 21 + Math.sin(time * 9) * 2);
      const width = 2 + Math.round(5 * Math.abs(Math.cos(time * 9)));
      rect(x - width / 2, top - 1, width, 11, "#98683c");
      rect(x - width / 2 + 1, top, Math.max(1, width - 2), 8, "#e3b45f");
      rect(x - 1, top + 2, 2, 4, "#fff0a9");
    }

    function villageFighter(object, x, y, time, appearance) {
      if (object.variant === "pig-keeper" && time < object.time) village.leashed(x, y, time, appearance?.leash);
      const waxAge = time - object.waxAt;
      const wax = waxAge >= 0;
      const poseTime = wax ? object.waxAt : time;
      const draw = colors => {
        if (object.variant === "grandmother") village.grandmother(x, y, poseTime, colors?.grandmother);
        else chorus.fighter("village", x, y, poseTime, false, y, colors);
      };
      if (wax) village.waxed(x, y, waxAge, draw, appearance);
      else draw(appearance);
    }

    function objectSprite(object, x, y, time, floorY) {
      if (object.kind === "coin") {
        pickup(x, y, time);
      } else if (object.kind === "fireSkull") {
        chorus.fireSkull(x, y, time, object);
      } else if (object.kind === "groundFire" || object.kind === "fireHoop") {
        village.fire(x, y, time, object);
        if (object.kind === "fireHoop") village.hoop(x, y, time, object);
      } else if (object.kind === "gopnik") {
        if (object.look === "jungle" || object.look === "olympus") scenes.fighter(object.look, x, y, time);
        else if (object.look === "castle") gothic.zombie(x, y, time);
        else if (object.look === "village") villageFighter(object, x, y, time);
        else if (object.variant === "bridge-feint") bridgeFeint(object, x, y, time, floorY);
        else if (root.ChorusScenes.mobileFighter(object.look)) chorus.fighter(object.look, x, y, time, false, floorY);
        else streetFighter(x, y, time, object.time);
      } else if (object.kind === "double") {
        doubleEnemy(x, y, time);
      } else if (object.kind === "gate") {
        parkingGate(x, y, time, object.time);
      } else if (object.kind === "barrier") {
        barricade(x, y);
      }
    }

    function particles(x, y, age, kind) {
      if (age < 0 || age > .34) return;
      ctx.globalAlpha = Math.max(0, 1 - age / .34);
      for (const [dx, dy] of [[-20,-18],[-7,-40],[13,-26],[26,-13],[17,8]]) {
        rect(x + dx * age, y + dy * age, 2, 2, kind === "strike" ? "#e6ca70" : "#d1a761");
      }
      ctx.globalAlpha = 1;
    }

    function knockback(object, outcome, chart, time, actorX) {
      const age = time - outcome.time;
      if (age < 0 || age > .76) return;
      const originX = actorX + objectDistance(object, outcome.time);
      const x = originX + Math.min(38, age * 148) - Math.max(0, age - .27) * 37;
      const y = objectHeight(object, outcome.time, chart.terrain) - age * 124 + age * age * 486;
      if (object.look === "castle") {
        gothic.zombieFall(x, y, age);
        particles(originX, object.y - 17, age, outcome.kind);
        return;
      }
      ctx.save();
      ctx.translate(Math.round(x), Math.round(y) - 12);
      ctx.rotate(age * 4.8);
      if (object.look === "jungle" || object.look === "olympus") scenes.fighter(object.look, 0, 12, time, true);
      else if (object.look === "village") villageFighter(object, 0, 12, time, true);
      else if (root.ChorusScenes.mobileFighter(object.look)) chorus.fighter(object.look, 0, 12, time, true);
      else {
        drawFighter(object.kind === "gopnik" ? art.gopnik : art.hero, 0, 12, frames.hurt[0], object.kind === "gopnik");
      }
      ctx.restore();
      particles(originX, object.y - 17, age, outcome.kind);
    }

    function drawActor(state, time, idle, actorX, faceLeft = false) {
      const launch = Math.max(state.damageAt + .12, state.recoverAt - .48);
      // A short recovery keeps the hurt pose on the ground until the road breaks.
      if (state.recoverAt !== Infinity && state.recoverAt - state.damageAt >= .48 && state.lives > 0 && time >= launch) {
        const progress = Math.max(0, Math.min(1, (time - launch) / (state.recoverAt - launch)));
        const edge = faceLeft ? WIDTH + 23 : -23;
        const x = actorX + (edge - actorX) * (1 - progress) ** 2;
        const y = -25 + (state.recoverY + 25) * progress ** 2;
        drawFighter(art.hero, x, y, frames.fall[Number(progress > .72)], faceLeft);
        return;
      }
      const spinAge = time - state.spinAt;
      if (spinAge >= 0 && spinAge < .62) {
        ctx.save();
        ctx.translate(Math.round(actorX), Math.round(state.y - 14));
        ctx.rotate(reducedMotion.matches ? 0 : Math.PI * 2 * spinAge / .62);
        drawFighter(art.hero, 0, 14, frames.fall[0]);
        ctx.restore();
        return;
      }
      let animation = "run";
      let index = Math.floor(time * 19);
      if (idle) {
        animation = "idle";
      } else if (time < state.stumbleUntil) {
        animation = "hurt";
        const remaining = state.stumbleUntil - time;
        index = state.recoverAt !== Infinity && remaining > .12 && remaining < .52 ? 1 : 0;

      } else if (time - state.punchAt < .22) {
        animation = "attack";
        index = Math.min(3, Math.floor((time - state.punchAt) / .055));
      } else if (!state.surface) {
        animation = state.vy < 0 ? "jump" : "fall";
        index = Math.abs(state.vy) > 100 ? 0 : 1;
      }
      const strip = frames[animation];
      const damageAge = time - state.damageAt;
      const hit = !idle && damageAge >= 0 && time < state.damageUntil;
      ctx.save();
      if (hit && !reducedMotion.matches && Math.floor(damageAge / .075) % 2 === 0) {
        ctx.globalAlpha = .26;
      }
      drawFighter(art.hero, actorX, state.y, strip[index % strip.length], faceLeft || state.shot.active && state.shot.facing === -1);
      ctx.restore();
      if (hit && damageAge < .20) {
        rect(actorX - 13, state.y - 26 - damageAge * 19, 4, 2, "#d68065");
        rect(actorX + 12, state.y - 19, 3, 2, "#e9a477");
      }
      const sinceLanding = time - state.respawnedAt;
      if (sinceLanding >= 0 && sinceLanding < .17) {
        const spread = 7 + sinceLanding * 42;
        rect(actorX - spread, state.y - 3 - sinceLanding * 18, 4, 2, "#a78e78");
        rect(actorX + spread, state.y - 2 - sinceLanding * 12, 3, 2, "#c0a68e");
      }
    }

    function paint(state, chart, idle = false) {
      const time = state.time;
      const stage = root.FirstLevel.stageAt(time);
      const transition = root.FirstLevel.transitionAt(time);
      const onBelt = stage === "factory" || stage === "assembly";
      const burningCity = stage === "burningCity" || stage === "giantPumpkin";
      const scene = chart.foundry;
      const ending = chart.ending;
      const endingFrame = stage === "chaos" || stage === "finish" ?
        root.RunnerFinale.finishFrame(state, ending, reducedMotion.matches) : null;
      const actorX = onBelt ? 273 + Math.round(Math.sin((time - scene.start) * 9) * 1.5) :
        endingFrame?.cameraX ?? root.ChorusScenes.cameraX(time);
      const bridge = root.FirstLevel.bridge;
      const screenAt = mark => actorX + (mark - time) * SPEED;
      const lightning = root.FirstLevel.lightningAt(time);
      const crashAge = time - root.FirstLevel.droneCrash.impact;
      const flashAge = lightning ? time - lightning[0] : Infinity;
      const accentAge = lightning?.[2] ? flashAge : Infinity;
      const blastAge = time - chart.blastAt;
      const impactAge = transition && time >= transition.impact ? time - transition.impact : Infinity;
      const foundryBlast = burningCity && [...scene.roadBombs, scene.bombs.at(-1)].findLast(bomb => time >= bomb.time);
      const foundryShake = burningCity ? time - (foundryBlast?.time ?? scene.city) : Infinity;
      const policeAge = time - ending.police.impact;
      const fractureAge = time - ending.fracture.openAt;
      const shakeAge = Math.min(foundryShake, crashAge >= 0 ? crashAge : Infinity, blastAge >= 0 ? blastAge : Infinity,
        policeAge >= 0 ? policeAge : Infinity, fractureAge >= 0 ? fractureAge : Infinity, accentAge, impactAge);
      const shakeFrame = Math.floor(shakeAge * 23);
      const shake = reducedMotion.matches ? undefined : crashShake[shakeFrame];
      ctx.save();
      if (shake) {
        rect(0, 0, WIDTH, HEIGHT, "#11151e");
        const inSettlement = (stage === "outskirts" || stage === "village") &&
          lightning?.[0] !== root.FirstLevel.monumentCue.change;
        ctx.translate(inSettlement ? 0 : shake[0], shake[1]);
      }
      if (stage === "city") {
        scenery(time, lightning, actorX, chart);
        for (const platform of chart.platforms) {
          const x = screenAt(platform.start), end = screenAt(platform.end);
          if (!platform.kind && end >= 0 && x <= WIDTH) canopy(x, end);
        }
        const approachingBridge = time >= 47.8 && time < bridge.start;
        if (approachingBridge) bridgeStructure(chart, time, actorX);
        floor(chart, time, actorX, { crossing: approachingBridge });
        collapse.surfaceCrack(time, chart, actorX);
        parkedTraffic(chart, time);
        emergencyVehicles(chart, time);
        let roofIndex = 0;
        for (const platform of chart.platforms) {
          const x = screenAt(platform.start), end = screenAt(platform.end);
          const style = platform.kind === "roof" ? roofIndex++ : 0;
          if (platform.kind && end >= -24 && x <= WIDTH + 24) routePlatform(platform, x, end, time, style);
        }
      } else if (stage === "bridge" || (stage === "outskirts" && projectDeck(screenAt(bridge.exit), 0, -36)[0] >= -3)) {
        citySky(time, null, actorX);
        const approach = Math.max(0, 1 - (time - bridge.start) / .85);
        if (approach > 0) {
          ctx.save();
          ctx.globalAlpha = approach;
          courtyard(time, actorX, chart);
          ctx.restore();
        }
        ctx.save();
        const blend = Math.max(0, Math.min(1, (time - 57.7) / 2.25));
        ctx.globalAlpha = blend * blend * (3 - 2 * blend);
        chorus.countryside(time, chart, actorX);
        ctx.restore();
        const mark = lightning?.[0];
        const deckStrike = bridge.strikes.includes(mark);
        if (lightning && !deckStrike && flashAge < .16) lightningBolt(lightning[1]);
        bridgeStructure(chart, time, actorX);
        floor(chart, time, actorX, { country: true, crossing: true });
        const deckY = streetHeight(chart.terrain, bridge.start);
        burningBridgeSpans(time, actorX, deckY, false);
        if (deckStrike && flashAge < .16) {
          const target = root.ChorusScenes.bridgeStrikeTarget(mark);
          lightningBolt(screenAt(target), deckY);
        }
        rain(time);
        shoreRunners(chart, time, actorX);
      } else if (stage === "outskirts" || stage === "village") {
        chorus.countryside(time, chart, actorX);
        if (lightning && flashAge < .16) {
          if (lightning[0] === root.FirstLevel.monumentCue.change) {
            const x = root.ChorusScenes.monumentStrikeX(time, actorX);
            const bolt = [[x - 37, -2], [x - 9, 9], [x - 16, 15], [x + 5, 23], [x, 30]];
            deckLine(bolt, "#ad576a", 5);
            deckLine(bolt, "#ffe4ea", 2);
            deckLine([bolt[1], [x + 1, 7], [x + 18, 12]], "#e5a9b5", 1.4);
          } else {
            lightningBolt(lightning[1]);
          }
        }
        floor(chart, time, actorX, { country: true });
        if (stage === "outskirts") shoreRunners(chart, time, actorX);
        if (stage === "village") {
          village.projectiles(state, chart, actorX);
          chorus.villageLaser(time, chart, actorX);
          chorus.firecracker(time, chart, actorX);
        }
      } else if (stage === "collapse") {
        const opening = chart.collapse.start;
        collapse.draw(state, chart, actorX, () => {
          scenery(opening, null, actorX, chart);
          floor(chart, opening, actorX);
        }, () => {
          pitch.draw({ ...state, time: chart.football.start, y: GROUND }, chart, () => {});
        });
      } else if (stage === "football") {
        pitch.draw(state, chart, (x, stand) => drawActor(state, time, stand, x));
        collapse.landingDust(time, chart);
      } else if (onBelt) {
        factory.draw(state, chart, actorX);
      } else if (burningCity) {
        citySky(time, null, actorX);
        pumpkinCity.backdrop(state, chart, actorX);
        courtyard(time, actorX, chart);
        floor(chart, time, actorX);
        pumpkinCity.street(state, chart, actorX);
      } else if (stage === "study") {
        study.draw(state, chart, actorX, (x, feet, pose) => {
          if (pose === "jump") drawFighter(art.hero, x, feet, frames.jump[0]);
          else drawActor(state, time, idle, x);
        }, reducedMotion.matches);
      } else if (stage === "protest" || (stage === "chaos" && time < ending.police.cut)) {
        citySky(time, null, actorX);
        courtyard(time, actorX, chart);
        const hallX = square.hallX(time, ending, actorX);
        gorilla.courthouseAttack(time, ending, hallX);
        square.backdrop(state, chart, actorX);
        floor(chart, time, actorX);
        if (stage === "protest") square.actors(state, chart, actorX);
        if (time >= ending.chaos - .78) gorilla.actors(state, chart, actorX, streetFighter, barricade);
        gorilla.policeAction(state, chart, actorX, hallX);
      } else if (stage === "chaos" || stage === "finish") {
        const worldTime = endingFrame?.worldTime ?? time;
        const worldState = worldTime === time ? state : { ...state, time: worldTime };
        citySky(worldTime, lightning, actorX);
        gorilla.distant(worldState, chart, actorX);
        courtyard(worldTime, actorX, chart);
        gorilla.streetBackdrop(worldState, chart, actorX);
        square.lamps(worldTime, ending, actorX);
        const people = gorilla.crowdFrame(state, chart, (at, lane) => {
          const camera = root.RunnerFinale.cameraXAt(at, ending);
          return [ending.fracture.start, ending.fracture.end].map(mark => {
            const x = camera + (mark - at) * SPEED;
            const y = streetHeight(chart.terrain, mark);
            const [rearX, rearY] = projectDeck(x, y + 2, -36);
            const [frontX, frontY] = projectDeck(x, y, 14);
            return rearX + (frontX - rearX) * (lane - rearY) / (frontY - rearY);
          });
        });
        floor(chart, worldTime, actorX, { drawInCuts: () => gorilla.drawCrowd(people, true) });
        gorilla.drawCrowd(people, false);
        gorilla.actors(worldState, chart, actorX, streetFighter, barricade);
        gorilla.policeAction(state, chart, actorX);
        if (endingFrame) finale.sign(endingFrame, chart);
      } else if (stage === "castle") {
        chorus.castle(time);
        chorus.castleFloor(time, chart, actorX);
      } else if (stage === "south") {
        chorus.south(time);
        if (lightning && flashAge < .16) lightningBolt(lightning[1]);
        chorus.southRoad(chart, time, actorX);
        backgammon.draw(time, chart, actorX);
        if (blastAge < .57) chorus.firecracker(time, chart, actorX);
      } else {
        scenes.background(stage, time);
        if (lightning && flashAge < .16) lightningBolt(lightning[1]);
        scenes.terrain(stage, chart, time);
        if (stage === "olympus") {
          for (const deck of chart.platforms) {
            if (deck.kind !== "cloud") continue;
            const left = screenAt(deck.start), right = screenAt(deck.end);
            if (right >= 0 && left <= WIDTH) scenes.cloudDeck(left, right, deck.y);
          }
        }
      }

      for (const object of chart.objects) {
        if (object.look === "factory" || object.look === "burningCity") continue;
        if (object.look === "bridge" && object.kind === "gopnik") {
          if (object.variant === "bridge-sprint") {
            if (stage === "bridge" && time >= object.igniteAt && time < object.burnoutAt + .68) {
              const poseTime = Math.min(time, object.burnoutAt);
              const x = actorX + objectDistance(object, poseTime);
              const y = objectHeight(object, poseTime, chart.terrain);
              bridgeSprint(object, x, y, time);
            }
            continue;
          }
          if (time >= object.time) {
            const contact = root.FirstLevel.bridgeRunnerContact(object);
            if (contact && time >= contact.time) {
              if (object.variant !== "bridge-flare") burningRunner(object, contact, time, actorX, chart);
              continue;
            }
          }
        }
        if (!root.FirstLevel.roadEncounterVisible(object, stage) || time >= chart.ending.start) continue;
        if (stage === "football") continue;
        if (object.kind === "debris") {
          if (time <= object.time + .6) {
            const position = debrisPosition(object, time);
            if (position) fallingRubble(object, position, time);
          }
          continue;
        }
        const outcome = state.outcomes.get(object.id);
        if (outcome?.kind === "burn") {
          const x = screenAt(outcome.mark);
          if (x >= -36 && x <= WIDTH + 36) {
            const y = streetHeight(chart.terrain, outcome.mark);
            village.burning(x, y, time, { burnAt: outcome.time }, colors => villageFighter(object, x, y, outcome.time, colors));
          }
          continue;
        }

        const distance = root.FirstLevel.encounterDistance(object, time, actorX);
        const x = actorX + distance;
        if (x < -36 || x > WIDTH + 36) continue;
        const height = objectHeight(object, time, chart.terrain);
        const y = object.followsStreet ? height + streetHeight(chart.terrain, time + distance / SPEED) -
          streetHeight(chart.terrain, time + objectDistance(object, time) / SPEED) : height;
        if (!outcome || outcome.kind === "bump" || outcome.kind === "clear") {
          const floorY = object.leap ? streetHeight(chart.terrain, time + distance / SPEED) : y;
          objectSprite(object, x, y, time, floorY);

        } else {
          particles(x, y - 16, time - outcome.time, outcome.kind);
        }
      }

      if (stage === "jungle") jungle.crowd(state, chart);
      if (stage === "collapse" && state.recoverAt === Infinity) {
        const progress = (time - chart.collapse.start) / (chart.collapse.landing - chart.collapse.start);
        ctx.save();
        ctx.translate(actorX, Math.round(state.y));
        if (!reducedMotion.matches) ctx.rotate(-.16 * Math.sin(progress * Math.PI));
        drawFighter(art.hero, 0, 0, frames.fall[Number(progress > .46)]);
        ctx.restore();
      } else if (stage === "south" && time >= chart.southExit.impact - .15) {
        const age = time - chart.southExit.impact;
        const feet = age < 0 ? state.y + (streetHeight(chart.terrain, time) - state.y) * (1 + age / .15) : state.y;
        const recoil = Math.max(0, age / (chart.southExit.cut - chart.southExit.impact));
        drawActor({ ...state, y: feet, stumbleUntil: age >= 0 ? chart.southExit.end : state.stumbleUntil }, time, idle, actorX - 9 * recoil);
      } else if (stage === "village" && Number.isFinite(state.pigRideAt) && time < chart.pigRide.end &&
          (state.recoverAt === Infinity || state.damageAt < state.pigRideAt)) {
        village.ride(state, chart, actorX, (x, y, tossFrame, faceLeft, turn) => {
          const pose = tossFrame >= 0 ? frames.attack[Math.min(3, tossFrame)] : turn > .55 ? frames.jump[0] : frames.idle[0];
          drawFighter(art.hero, x, y, pose, faceLeft);
        }, reducedMotion.matches);
      } else if (stage !== "football" && stage !== "study") {
        const exitX = endingFrame?.actorX ?? actorX;
        if (stage !== "finish" || (state.lives > 0 && exitX < WIDTH + 24))
          drawActor(state, time, idle, exitX, onBelt);
      }
      if (stage === "chaos") gorilla.heroWeapons(state, chart, actorX);
      if (stage === "village" || stage === "south") village.blast(state, chart, actorX, reducedMotion.matches);
      if (burningCity) pumpkinCity.foreground(state, chart, actorX, reducedMotion.matches);
      if (stage === "jungle") jungle.gun(state, actorX);
      if (transition && (transition.kind === "titan" || transition.kind === "bomb") && impactAge < .19 && !reducedMotion.matches) {
        const glow = ctx.createRadialGradient(actorX, state.y - 19, 1, actorX, state.y - 19, 26);
        glow.addColorStop(0, "rgba(255,227,170," + .52 * (1 - impactAge / .19) + ")");
        glow.addColorStop(1, "rgba(255,227,170,0)");
        ctx.fillStyle = glow;
        ctx.fillRect(actorX - 26, state.y - 45, 52, 52);
      }
      if (stage === "jungle") {
        scenes.foreground(time, chart);
        jungle.bombardment(time, chart.jungleCombat);
      }
      if (transition?.kind === "crows" && stage === "city") gothic.crows(time, actorX, state.y);
      if (stage === "castle") gothic.vampire(time, actorX, state.y);
      ctx.restore();
      chorus.villageDistortion(time, reducedMotion.matches);
      const bonusAge = time - state.hoopBonus?.time;
      if (bonusAge >= 0 && bonusAge < .76) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, (.76 - bonusAge) / .20);
        const x = actorX + 16, y = state.y - 42 - bonusAge * 13;
        const label = "+" + state.hoopBonus.points;
        words(label, x + 1, y + 1, 10, "#362c2c");
        words(label, x, y, 10, "#ffde8e");
        ctx.restore();
      }
      if (policeAge >= 0 && time < ending.police.end) {
        const white = 1 - Math.max(0, (time - ending.police.cut - .08) / (ending.police.end - ending.police.cut - .08));
        rect(0, 0, WIDTH, HEIGHT, "rgba(255,251,242," + white * (reducedMotion.matches ? .28 : 1) + ")");
      }
      if (blastAge >= 0 && time < chart.southStart + .26) {
        const fromCut = time - chart.southStart;
        const shock = .85 * Math.max(0, 1 - blastAge / .21) ** 1.8;
        const wash = fromCut < 0 ? Math.max(0, 1 + fromCut / .19) ** 1.55 :
          Math.max(0, 1 - fromCut / .26) ** 1.5;
        ctx.save();
        ctx.globalAlpha = Math.max(shock, wash) * (reducedMotion.matches ? .28 : 1);
        rect(0, 0, WIDTH, HEIGHT, "#fffdf7");
        ctx.restore();
      }
      const table = chart.southExit;
      if (time >= table.impact && time < table.end) {
        const opacity = time < table.cut ? Math.min(1, (time - table.impact) / .075) : (table.end - time) / (table.end - table.cut);
        rect(0, 0, WIDTH, HEIGHT, "rgba(255,251,240," + opacity * (reducedMotion.matches ? .28 : 1) + ")");
      }
      const cityEntry = time - chart.ending.protest;
      if (cityEntry >= 0 && cityEntry < .16) {
        ctx.save();
        ctx.globalAlpha = (reducedMotion.matches ? .30 : 1) * (1 - cityEntry / .16);
        rect(0, 0, WIDTH, HEIGHT, "#fff6dc");
        ctx.restore();
      }
      const cut = time >= scene.end ? scene.end : time >= scene.city ? scene.city : scene.start;
      const cutAge = time - cut;
      const fade = cut === scene.end ? .24 : .14;
      if (cutAge >= 0 && cutAge < fade) {
        ctx.save();
        ctx.globalAlpha = (reducedMotion.matches ? .30 : 1) * (1 - cutAge / fade);
        rect(0, 0, WIDTH, HEIGHT, cut === scene.end ? "#fff6d6" : "#fff7eb");
        ctx.restore();
      }
      if (crashAge >= 0 && crashAge < .19) {
        const glow = (reducedMotion.matches ? .16 : .78) * (1 - crashAge / .19) ** 2;
        rect(0, 0, WIDTH, HEIGHT, "rgba(255, 248, 228, " + glow + ")");
      }
      const courtAge = time - ending.courthouse.impact;
      if (courtAge >= 0 && courtAge < .27) {
        const strength = (reducedMotion.matches ? .22 : .54) * (1 - courtAge / .27) ** 1.55;
        rect(0, 0, WIDTH, HEIGHT, "rgba(255,251,245," + strength + ")");
      }
      if (!reducedMotion.matches && flashAge < .18 && lightning[0] !== ending.courthouse.impact) {
        const peak = lightning[0] === root.FirstLevel.monumentCue.change ? .48 :
          bridge.strikes.includes(lightning[0]) ? .51 : time >= chart.ending.chaos ? .32 : lightning[2] ? .84 : .64;
        const opacity = peak * (1 - flashAge / .18) ** 1.55;
        rect(0, 0, WIDTH, HEIGHT, "rgba(248, 249, 255, " + opacity + ")");
      }
      if (transition && time >= transition.impact) {
        const build = Math.min(1, (time - transition.impact) / (transition.cut - transition.impact) * 1.6);
        const tail = 1 - Math.max(0, (time - transition.cut) / (transition.end - transition.cut));
        const peak = reducedMotion.matches ? .30 : (time < transition.cut && ["bomb", "titan"].includes(transition.kind) ? .54 : .95);
        rect(0, 0, WIDTH, HEIGHT, "rgba(255, 246, 239, " + peak * build * tail ** 1.45 + ")");
      }
    }

    function paintStreet(time, chart, actorX = HERO_X) {
      citySky(time, null, actorX);
      courtyard(time, actorX, chart);
      floor(chart, time, actorX);
      rain(time);
    }

    return { paint, paintStreet };
  }

  root.RunnerView = { loadArt, createView };
})(globalThis);


