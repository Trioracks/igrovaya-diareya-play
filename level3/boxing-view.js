(() => {
  "use strict";

  const W = 384;
  const H = 216;
  const FLOOR = 196;
  const INK = "#21151c";
  const NAMES = { guk: "МФ ГУК", bulldog: "БУЛЬДОГ", doberman: "ДОБЕРМАН", efim: "ЕФИМ" };
  const PALETTES = {
    guk: { skin: ["#6e3a32", "#ac6243", "#e7a26a", "#ffe0a6"], gear: ["#641d2d", "#ac2a37", "#e64e45", "#ff9470"], hair: "#382723", width: 1 },
    efim: { skin: ["#6e3d3b", "#af6b53", "#e9ab78", "#ffd9a1"], gear: ["#20305d", "#304e9a", "#4875ce", "#98aaff"], hair: "#282025", width: .89 },
    bulldog: { skin: ["#603828", "#98603b", "#c58a51", "#edbc81"], gear: ["#202450", "#323f7d", "#4a5bc0", "#8e9ae9"], hair: "#492d2d", width: 1.17 },
    doberman: { skin: ["#272126", "#554047", "#9d5a40", "#d78d62"], gear: ["#24244e", "#304a85", "#5178b5", "#9bb6ed"], hair: "#231b22", width: .94 }
  };
  const clamp = (n, low = 0, high = 1) => Math.min(high, Math.max(low, n));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = t => { const p = clamp(t); return p * p * (3 - 2 * p); };
  const pulse = (t, a, peak, b) => t < peak ? smooth((t - a) / (peak - a)) : smooth((b - t) / (b - peak));
  const tween = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
  const isDog = id => id === "bulldog" || id === "doberman";
  let background;
  let materials;
  const ready = typeof Image === "undefined" ? Promise.resolve() : new Promise((resolve, reject) => {
    const sheet = new Image();
    sheet.onload = () => {
      materials = sheet;
      background = undefined;
      resolve();
    };
    sheet.onerror = () => reject(new Error("Unable to load boxing materials"));
    sheet.src = "assets/materials.png";
  });

  function box(ctx, color, x, y, w, h) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  function shape(ctx, color, xy, outline, weight = 1) {
    ctx.beginPath();
    ctx.moveTo(Math.round(xy[0]), Math.round(xy[1]));
    for (let i = 2; i < xy.length; i += 2) ctx.lineTo(Math.round(xy[i]), Math.round(xy[i + 1]));
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    if (outline) {
      ctx.strokeStyle = outline;
      ctx.lineWidth = weight;
      ctx.lineJoin = "round";
      ctx.stroke();
    }
  }

  function stroke(ctx, color, xy, weight = 1) {
    ctx.beginPath();
    ctx.moveTo(Math.round(xy[0]), Math.round(xy[1]));
    for (let i = 2; i < xy.length; i += 2) ctx.lineTo(Math.round(xy[i]), Math.round(xy[i + 1]));
    ctx.strokeStyle = color;
    ctx.lineWidth = weight;
    ctx.lineJoin = "round";
    ctx.stroke();
  }

  function oval(ctx, color, x, y, rx, ry) {
    ctx.beginPath();
    ctx.ellipse(Math.round(x), Math.round(y), rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }

  function rand(seed) {
    let value = seed;
    return () => {
      value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
      return value / 4294967296;
    };
  }

  function poster(ctx, x, y) {
    box(ctx, "#26181a", x - 2, y - 2, 46, 50);
    box(ctx, "#663329", x, y, 42, 46);
    shape(ctx, "#b5754a", [x + 2, y + 3, x + 39, y + 1, x + 40, y + 43, x + 3, y + 44]);
    shape(ctx, "#ce925b", [x + 3, y + 4, x + 38, y + 3, x + 39, y + 21, x + 4, y + 20]);
    ctx.font = "bold 12px monospace";
    ctx.fillStyle = "#672c2c";
    ctx.fillText("БОКС", x + 6, y + 16);
    stroke(ctx, "#57312c", [x + 19, y + 20, x + 12, y + 31, x + 13, y + 40], 2);
    stroke(ctx, "#57312c", [x + 22, y + 20, x + 30, y + 31, x + 29, y + 40], 2);
    shape(ctx, "#7f3030", [x + 10, y + 27, x + 15, y + 26, x + 18, y + 31, x + 17, y + 38, x + 12, y + 40, x + 7, y + 38, x + 7, y + 32], "#5c2828");
    shape(ctx, "#862f29", [x + 26, y + 27, x + 31, y + 26, x + 35, y + 31, x + 36, y + 37, x + 32, y + 40, x + 27, y + 39, x + 23, y + 35], "#5c2828");
    stroke(ctx, "#b45439", [x + 9, y + 33, x + 12, y + 29, x + 15, y + 29]);
    stroke(ctx, "#b45439", [x + 27, y + 29, x + 30, y + 28, x + 33, y + 33]);
  }

  function lamp(ctx, x, y) {
    stroke(ctx, "#281e27", [x, 0, x, y + 6], 2);
    for (let yy = 2; yy < y; yy += 4) box(ctx, "#8d6048", x, yy, 1, 2);
    const glow = ctx.createRadialGradient(x, y + 10, 2, x, y + 19, 53);
    glow.addColorStop(0, "rgba(255,195,109,.42)");
    glow.addColorStop(.32, "rgba(245,126,56,.19)");
    glow.addColorStop(1, "rgba(181,83,27,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(x - 55, y, 110, 82);
    shape(ctx, "#4e3030", [x - 2, y - 1, x + 3, y - 1, x + 3, y + 4, x + 9, y + 6, x + 15, y + 11, x - 15, y + 11, x - 10, y + 6, x - 3, y + 4], "#271c23");
    stroke(ctx, "#af7543", [x - 12, y + 9, x - 7, y + 6, x, y + 4, x + 7, y + 6, x + 11, y + 9]);
    box(ctx, "#d0874a", x - 14, y + 10, 28, 2);
    box(ctx, "#ffd586", x - 10, y + 12, 20, 1);
    box(ctx, "#fff0b5", x - 5, y + 13, 10, 1);
  }

  function bag(ctx, x, y) {
    stroke(ctx, "#2a2029", [x, 0, x, y, x - 5, y + 5], 2);
    stroke(ctx, "#a87b60", [x + 1, 0, x + 1, y + 2, x + 7, y + 6]);
    shape(ctx, "#652b31", [x - 7, y + 6, x + 7, y + 6, x + 10, y + 10, x + 10, y + 50, x + 5, y + 55, x - 6, y + 54, x - 9, y + 49, x - 10, y + 12], "#2a2028", 2);
    shape(ctx, "#963d3a", [x - 7, y + 11, x + 4, y + 9, x + 7, y + 18, x + 6, y + 48, x + 3, y + 52, x - 5, y + 48, x - 7, y + 31]);
    stroke(ctx, "#c37052", [x - 5, y + 13, x - 6, y + 24, x - 5, y + 42, x - 3, y + 47]);
    for (let yy = y + 12; yy < y + 48; yy += 4) box(ctx, "#c17a5b", x + 6, yy, 1, 2);
  }

  function buildRoom() {
    const surface = document.createElement("canvas");
    surface.width = W + 24;
    surface.height = H;
    const ctx = surface.getContext("2d");
    const noise = rand(19432);
    const bricks = ["#4c2929", "#59302c", "#64362f", "#713b30", "#804334", "#73352e", "#61312d"];
    box(ctx, "#241b26", 0, 0, surface.width, H);
    for (let y = 0; y < 145; y += 9) {
      for (let x = -(y % 18 ? 9 : 0); x < surface.width; x += 18) {
        const w = 17 + Math.floor(noise() * 2);
        const color = bricks[Math.floor(noise() * bricks.length)];
        box(ctx, color, x, y + 1, w - 1, 7);
        box(ctx, "#95614a", x + 1, y + 1, w - 3, 1);
        box(ctx, "#352026", x, y + 7, w, 1);
        if (noise() > .38) box(ctx, "#49272b", x + 3 + noise() * 6, y + 5, 2 + noise() * 5, 1);
        if (noise() > .47) box(ctx, "#a56247", x + 3 + noise() * 8, y + 3, 2 + noise() * 4, 1);
      }
    }
    if (materials) {
      ctx.globalAlpha = .90;
      for (let x = 0; x < surface.width; x += 128) {
        ctx.drawImage(materials, 384, 128, 128, 128, x, 0, 128, 145);
      }
      ctx.globalAlpha = 1;
    }
    const shadow = ctx.createLinearGradient(0, 0, 0, 142);
    shadow.addColorStop(0, "rgba(25,14,24,.75)");
    shadow.addColorStop(.18, "rgba(42,19,24,.22)");
    shadow.addColorStop(.52, "rgba(39,20,26,.1)");
    shadow.addColorStop(1, "rgba(19,15,28,.76)");
    box(ctx, shadow, 0, 0, surface.width, 142);
    shape(ctx, "#32262a", [0, 61, 11, 58, 15, 65, 27, 73, 32, 91, 29, 103, 37, 115, 28, 132, 15, 140, 0, 144]);
    shape(ctx, "#514534", [0, 70, 11, 71, 23, 86, 23, 110, 30, 116, 22, 126, 14, 131, 0, 133]);
    shape(ctx, "#6a583b", [0, 95, 11, 98, 21, 107, 21, 118, 12, 129, 0, 132]);
    stroke(ctx, "#a45f43", [0, 61, 11, 58, 15, 65, 27, 73, 32, 91, 29, 103, 37, 115, 28, 132, 15, 140], 2);
    for (const x of [22, 385]) {
      box(ctx, "#402932", x, 0, 12, 139);
      box(ctx, "#654132", x + 1, 0, 3, 139);
      box(ctx, "#231b23", x + 10, 0, 2, 139);
      for (let y = 12; y < 130; y += 23) {
        box(ctx, "#3b2530", x, y, 12, 2);
        box(ctx, "#a47759", x + 3, y + 1, 2, 2);
      }
    }
    for (const x of [89, 192, 315]) lamp(ctx, x, x === 192 ? 28 : 23);
    poster(ctx, 178, 69);
    bag(ctx, 47, 42);
    for (const x of [68, 294, 335]) {
      box(ctx, "#2e222b", x, 83, 21, 33);
      shape(ctx, "#7c5240", [x + 2, 85, x + 19, 85, x + 18, 114, x + 2, 114]);
      stroke(ctx, "#492e2e", [x + 4, 109, x + 16, 94, x + 12, 90, x + 7, 95, x + 7, 99], 3);
    }
    for (let i = 0; i < 38; i += 1) {
      const x = 25 + i * 10 + Math.floor(noise() * 9);
      const y = 125 + Math.floor(noise() * 19);
      const colors = ["#2b212d", "#3b2933", "#4c3135", "#452b30", "#55392f"];
      const color = colors[Math.floor(noise() * colors.length)];
      const h = 4 + Math.floor(noise() * 4);
      shape(ctx, color, [x - 8, y + 17, x - 6, y + 5, x - 2, y + 2, x - 3, y - h, x, y - h - 2, x + 4, y - h, x + 5, y + 1, x + 9, y + 5, x + 10, y + 17]);
      box(ctx, "#805441", x + 1, y - h + 1, 2, 2);
    }
    shape(ctx, "#314575", [2, H, 25, 178, 74, 139, 334, 139, 386, 179, 408, H]);
    shape(ctx, "#3c5489", [24, H, 74, 151, 335, 151, 389, H]);
    shape(ctx, "#314a80", [67, H, 112, 149, 290, 149, 358, H]);
    for (let i = 0; i < 1400; i += 1) {
      const y = 142 + noise() * 74;
      const margin = 74 - (y - 142) * .93;
      const x = margin + noise() * (surface.width - margin * 2);
      const color = ["#435991", "#536cac", "#2f4477", "#293e72", "#5a6fa5"][Math.floor(noise() * 5)];
      box(ctx, color, x, y, 1 + noise() * 5, 1);
    }
    stroke(ctx, "#6782b6", [45, 202, 127, 180, 277, 180, 374, 202], 1);
    stroke(ctx, "#5570a4", [0, 210, 405, 210], 2);
    return surface;
  }

  function ringPost(ctx, x, y, gear) {
    shape(ctx, gear[0], [x - 6, y + 2, x - 2, y - 1, x + 7, y - 1, x + 10, y + 3, x + 10, y + 67, x - 6, y + 64], "#2d202b", 2);
    box(ctx, gear[1], x - 4, y + 3, 10, 60);
    box(ctx, gear[2], x - 3, y + 4, 5, 58);
    for (let k = 6; k < 60; k += 5) box(ctx, gear[3], x - 2, y + k, 1, 2);
    box(ctx, gear[3], x, y + 1, 6, 2);
  }

  function ropes(ctx, parallax, jog) {
    const x = Math.round(parallax);
    const yy = [112, 127, 143];
    for (let i = 2; i >= 0; i -= 1) {
      const y = yy[i];
      const sag = 7 - Math.abs(jog) * 2;
      const profile = [-6, y + 13, 41 + x, y, 189, y + sag, 343 + x, y, W + 6, y + 13];
      stroke(ctx, "#392430", profile, 6);
      stroke(ctx, i === 0 ? "#9a333b" : "#c2a097", profile, 4);
      const bright = profile.map((v, k) => k % 2 ? v - 1 : v);
      stroke(ctx, i === 0 ? "#e16b58" : "#f1d2b2", bright, 1);
      for (let t = 0; t < 11; t += 1) box(ctx, i ? "#997f80" : "#ae4a4b", 55 + t * 26 + x * .2, y + 2 + Math.sin(t * .29) * 5, 3, 1);
    }
    ringPost(ctx, 37 + x, 103, PALETTES.guk.gear);
    ringPost(ctx, 338 + x, 103, PALETTES.efim.gear);
  }

  function limb(ctx, start, end, sizeStart, sizeEnd, colors, stripe = false) {
    const dx = end[0] - start[0];
    const dy = end[1] - start[1];
    const length = Math.hypot(dx, dy) || 1;
    const rimX = -dy / length;
    const rimY = dx / length;
    const edge = (anchor, size) => [anchor[0] + rimX * size, anchor[1] + rimY * size];
    shape(ctx, colors[1], [...edge(start, -sizeStart), ...edge(end, -sizeEnd), ...edge(end, sizeEnd), ...edge(start, sizeStart)], INK, 1.6);
    shape(ctx, colors[0], [...edge(start, sizeStart * .45), ...edge(end, sizeEnd * .2), ...edge(end, sizeEnd), ...edge(start, sizeStart)]);
    const mid = tween(start, end, .21);
    stroke(ctx, colors[2], [...edge(start, -sizeStart + 2), ...edge(mid, -sizeStart + 2), ...edge(end, -sizeEnd + 2)], sizeStart > 9 ? 2 : 1);
    if (stripe) stroke(ctx, "#d5b9a2", [...edge(start, -sizeStart + 3), ...edge(end, -sizeEnd + 3)], 1.6);
  }

  function glove(ctx, x, y, gear, angle) {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.rotate(angle);
    shape(ctx, "#e1c4a0", [-15, 5, -12, -6, -7, -7, -5, 6, -10, 9], INK, 1.5);
    stroke(ctx, "#816777", [-14, 5, -7, 7], 2);
    shape(ctx, gear[1], [-9, 6, -9, -5, -4, -10, 4, -11, 10, -8, 13, -2, 12, 4, 9, 8, 1, 10, -5, 9], INK, 2);
    shape(ctx, gear[2], [-5, -6, 1, -9, 7, -8, 10, -5, 8, -2, 4, 1, -5, 0]);
    shape(ctx, gear[0], [-7, 5, -1, 4, 3, 5, 10, 1, 11, 4, 7, 8, -2, 9]);
    stroke(ctx, gear[3], [-3, -6, 2, -8, 6, -7, 9, -5]);
    stroke(ctx, gear[0], [-1, 4, -4, 2, -5, 6], 1.1);
    ctx.restore();
  }

  const sweatsuit = ["#27232d", "#383341", "#575061", "#736677"];

  function arm(ctx, shoulder, elbow, hand, palette, clothed, far) {
    const tones = clothed ? sweatsuit : palette.skin;
    const armTones = far ? [tones[0], tones[0], tones[1], tones[2]] : tones;
    limb(ctx, shoulder, elbow, 8, 6, armTones, clothed);
    limb(ctx, elbow, hand, 6, 5, armTones, clothed);
    oval(ctx, armTones[1], elbow[0], elbow[1], 4.7, 4.7);
    stroke(ctx, armTones[2], [elbow[0] - 3, elbow[1] - 2, elbow[0] - 2, elbow[1] - 4]);
    glove(ctx, hand[0], hand[1], far ? palette.gear.slice(0, 3).concat(palette.gear[2]) : palette.gear, Math.atan2(hand[1] - elbow[1], hand[0] - elbow[0]));
  }

  function boot(ctx, x, y, gear, bare) {
    const material = bare ? gear : ["#211c2b", "#393341", "#686273", "#a99c98"];
    shape(ctx, material[1], [x - 6, y - 15, x + 1, y - 15, x + 4, y - 10, x + 11, y - 6, x + 12, y - 2, x + 8, y + 1, x - 8, y, x - 10, y - 4], INK, 1.6);
    shape(ctx, material[0], [x - 9, y - 5, x + 11, y - 5, x + 11, y - 2, x + 6, y + 1, x - 9, y]);
    stroke(ctx, "#e6caaa", [x - 8, y - 2, x + 8, y - 2], 1.4);
    if (bare) {
      stroke(ctx, "#f1d7b4", [x - 5, y - 14, x, y - 11, x - 5, y - 9, x + 2, y - 7, x - 3, y - 5], 1);
      box(ctx, material[2], x - 8, y - 10, 2, 7);
    }
  }

  function leg(ctx, hip, knee, foot, palette, dog, far) {
    const cloth = dog ? sweatsuit : palette.gear;
    const shin = dog ? cloth : palette.skin;
    const farTones = tones => far ? [tones[0], tones[0], tones[1], tones[2]] : tones;
    const cuff = tween(hip, knee, .63);
    limb(ctx, hip, cuff, 12, 9, farTones(cloth), dog);
    limb(ctx, cuff, knee, 9, 7.5, farTones(shin), dog);
    limb(ctx, knee, [foot[0], foot[1] - 10], 8, 6, farTones(shin), dog);
    oval(ctx, farTones(shin)[1], knee[0], knee[1], 6, 5.5);
    stroke(ctx, farTones(shin)[2], [knee[0] - 5, knee[1] - 1, knee[0] - 2, knee[1] - 3], 1.1);
    if (!dog) {
      stroke(ctx, "#f0d7b2", [hip[0] - 6, hip[1] + 2, cuff[0] - 6, cuff[1]], 1.4);
      stroke(ctx, "#d6aa97", [hip[0] - 3, hip[1] + 3, cuff[0] - 3, cuff[1] + 2], 1.1);
      stroke(ctx, "#e9cfae", [foot[0] - 5, foot[1] - 13, foot[0] + 4, foot[1] - 13], 2);
    }
    boot(ctx, foot[0], foot[1], palette.gear, !dog);
  }

  function tattooPortrait(ctx) {
    shape(ctx, "#57383a", [-17, -4, -13, -11, -7, -16, 5, -17, 13, -12, 16, -5, 15, 5, 9, 12, -5, 13, -14, 8]);
    shape(ctx, "#8c6252", [-14, -4, -11, -10, -5, -13, 5, -13, 11, -8, 13, -4, 12, 4, 7, 9, -5, 10, -11, 6]);
    shape(ctx, "#cd9b72", [-11, -6, -9, -12, 2, -14, 7, -11, 10, -7, 8, -2, 9, 2, 5, 8, -6, 7, -9, 4, -10, 0]);
    shape(ctx, "#784941", [-4, -13, 1, -13, 2, -11, 0, -8, -3, -9, -6, -10]);
    stroke(ctx, "#684743", [-8, -5, -6, -7, -3, -7, -2, -5, 2, -6, 6, -5, 7, -4]);
    stroke(ctx, "#7d5a4c", [-7, -2, -4, -2, -2, -3, 0, -1, -1, 2, 2, 3, 5, 2, 6, -1]);
    stroke(ctx, "#63464a", [-6, 5, -2, 4, 2, 5, 5, 5]);
    stroke(ctx, "#e3ad7d", [-8, 4, -5, 8, 3, 9, 7, 6]);
  }

  function starTattoo(ctx, x, y, color) {
    shape(ctx, color, [x, y - 4, x + 1, y - 1, x + 5, y - 1, x + 2, y + 1, x + 3, y + 4, x, y + 2, x - 3, y + 4, x - 2, y + 1, x - 5, y - 1, x - 1, y - 1]);
  }

  function trunk(ctx, actor, x, y, lean) {
    const p = PALETTES[actor];
    const dog = isDog(actor);
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.transform(p.width, 0, -lean * .085, 1, 0, 0);
    if (dog) {
      shape(ctx, "#36313d", [-23, -25, -13, -33, 13, -31, 24, -23, 24, -10, 19, 3, 16, 15, -20, 15, -22, 7, -24, -11], INK, 2);
      shape(ctx, "#504754", [-20, -23, -12, -30, -3, -29, -7, -14, -8, 11, -18, 11, -21, 4, -22, -9]);
      shape(ctx, "#27242e", [1, -12, 6, -28, 17, -25, 22, -21, 19, 1, 15, 12, 1, 13]);
      stroke(ctx, "#a98b71", [1, -25, -1, 13], 1.6);
      stroke(ctx, "#1c1a25", [-16, 11, -9, 4, -5, 4], 2);
      stroke(ctx, "#746374", [-20, -17, -17, -21, -10, -23]);
      stroke(ctx, "#746374", [10, -23, 18, -20, 21, -17]);
      stroke(ctx, "#d1b58d", [-7, -30, -6, -22, -2, -19, 3, -21, 7, -29], 1.3);
      stroke(ctx, "#696071", [-18, -10, -15, -3, -16, 5]);
      stroke(ctx, "#403746", [8, -9, 14, -5, 15, 2]);
      stroke(ctx, "#9a8684", [6, -13, 9, -13], 1.1);
      box(ctx, "#d2ae94", 1, -22, 1, 3);
    } else {
      const skin = p.skin;
      shape(ctx, skin[1], [-19, -26, -11, -32, 7, -32, 16, -27, 21, -21, 18, -8, 12, 2, 12, 13, -15, 14, -17, 7, -20, -8, -22, -18], INK, 2);
      shape(ctx, skin[2], [-18, -22, -13, -27, -5, -28, 3, -30, 10, -28, 16, -23, 12, -16, 7, -12, 5, -4, 8, 7, 3, 11, -10, 10, -13, 3, -16, -7, -15, -14]);
      shape(ctx, skin[0], [14, -20, 19, -22, 18, -9, 12, 2, 11, 12, 4, 13, 8, 3, 8, -3, 12, -8]);
      stroke(ctx, skin[3], [-16, -21, -10, -25, -3, -25, 2, -27, 7, -27], 1.5);
      stroke(ctx, skin[0], [-17, -13, -10, -10, -4, -10, 0, -13, 6, -10, 14, -12], 1.3);
      stroke(ctx, skin[1], [-11, 1, -5, 0, 1, 2, 6, 0]);
      stroke(ctx, skin[1], [-10, 5, -5, 4, 1, 6, 6, 4]);
      stroke(ctx, skin[3], [-15, -15, -12, -16, -10, -15]);
      stroke(ctx, skin[0], [10, -4, 7, 0, 8, 3]);
      stroke(ctx, skin[3], [-10, 7, -8, 7, -7, 9]);
      if (actor === "guk") {
        ctx.save();
        ctx.translate(-1, -7);
        ctx.scale(.83, .83);
        tattooPortrait(ctx);
        ctx.restore();
      } else {
        starTattoo(ctx, -10, -14, "#594753");
        starTattoo(ctx, 1, -7, "#5e4d59");
        starTattoo(ctx, 10, -18, "#4e424f");
        stroke(ctx, "#5a4750", [-15, -18, -12, -9, -15, -6, -12, -1, -15, 3], 1.4);
        stroke(ctx, "#77595b", [5, -3, 11, -5, 10, 1, 5, 6, 10, 6]);
      }
    }
    shape(ctx, dog ? "#322e39" : p.gear[1], [-19, 12, -16, 9, 13, 9, 17, 12, 18, 26, 6, 30, -2, 21, -7, 27, -20, 24], INK, 1.8);
    shape(ctx, dog ? "#433b49" : p.gear[2], [-16, 14, -9, 14, -11, 21, -16, 23]);
    if (!dog) {
      shape(ctx, "#e9ceb5", [-17, 10, -7, 11, 14, 9, 16, 14, -4, 16, -17, 15], "#8c6570");
      stroke(ctx, "#f6dcbc", [-15, 12, -6, 13, 12, 11], 1);
      stroke(ctx, p.gear[0], [-3, 16, -2, 22, 6, 27], 2);
    } else stroke(ctx, "#55505d", [-17, 13, -5, 14, 14, 12], 2);
    ctx.restore();
  }

  function dogHead(ctx, actor, palette) {
    const [dark, base, light, glow] = palette.skin;
    if (actor === "bulldog") {
      shape(ctx, dark, [-17, -15, -21, -24, -22, -34, -18, -38, -9, -38, -3, -34, 7, -36, 16, -33, 23, -27, 26, -20, 24, -10, 17, -3, 5, 0, -8, -3, -15, -7], INK, 2);
      shape(ctx, light, [-15, -31, -8, -34, 2, -32, 10, -34, 17, -29, 21, -22, 17, -14, 14, -6, 4, -4, -7, -7, -13, -16]);
      shape(ctx, glow, [-14, -32, -6, -34, 1, -32, 0, -26, -7, -25, -11, -18, -15, -22]);
      shape(ctx, base, [17, -25, 24, -25, 28, -20, 24, -15, 25, -10, 21, -5, 13, -3, 9, -8, 9, -16, 12, -21], INK, 1.3);
      shape(ctx, "#3a2627", [20, -24, 26, -24, 29, -21, 25, -17, 20, -18, 18, -21]);
      shape(ctx, glow, [2, -21, 8, -24, 14, -21, 17, -17, 14, -13, 13, -7, 7, -7, 4, -12], dark);
      shape(ctx, base, [-20, -33, -16, -38, -11, -37, -9, -32, -13, -27, -17, -26], INK);
      stroke(ctx, dark, [-3, -28, 4, -29, 9, -27, 10, -24], 2);
      box(ctx, "#f6e3aa", 4, -27, 3, 2);
      box(ctx, "#392329", 6, -27, 1, 2);
      stroke(ctx, "#552e2e", [8, -9, 13, -12, 17, -11, 23, -12], 2);
      box(ctx, "#e6c39b", 15, -11, 3, 2);
      stroke(ctx, base, [-8, -23, -9, -17, -6, -12, -4, -10]);
    } else {
      shape(ctx, dark, [-15, -10, -15, -23, -15, -37, -10, -48, -5, -37, -3, -32, 3, -40, 8, -47, 10, -34, 15, -30, 15, -23, 28, -17, 29, -10, 22, -6, 7, -9, 4, 0, -6, 0, -13, -4], INK, 2);
      shape(ctx, base, [-12, -16, -12, -33, -10, -41, -6, -34, -1, -30, 5, -34, 8, -41, 8, -30, 12, -26, 13, -21, 10, -14, 4, -6, -6, -3, -11, -7]);
      shape(ctx, light, [-6, -26, -1, -29, 6, -28, 12, -24, 11, -20, 8, -19, 5, -22, -2, -21]);
      shape(ctx, light, [4, -15, 11, -20, 15, -18, 26, -14, 28, -11, 21, -7, 10, -10, 4, -8, -3, -10]);
      stroke(ctx, glow, [7, -17, 16, -17, 23, -14], 1.4);
      stroke(ctx, "#2a2029", [9, -11, 16, -11, 24, -10], 2);
      shape(ctx, "#261d24", [23, -16, 28, -17, 30, -14, 28, -10, 23, -11], INK);
      box(ctx, "#e2b683", 6, -25, 4, 2);
      box(ctx, "#302126", 9, -25, 2, 2);
      stroke(ctx, "#8b5147", [-11, -33, -11, -40, -7, -31], 2);
    }
  }

  function humanHead(ctx, actor, palette, presentation) {
    const [dark, base, light, glow] = palette.skin;
    shape(ctx, base, [-13, -26, -11, -33, -5, -38, 6, -38, 13, -33, 15, -25, 18, -19, 21, -13, 17, -11, 17, -5, 13, 1, 4, 2, -2, -2, -5, 4, -12, 3, -13, -6, -15, -15], INK, 1.8);
    shape(ctx, light, [-10, -26, -6, -35, 3, -36, 11, -32, 12, -21, 16, -18, 17, -14, 13, -11, 13, -6, 10, -2, 4, -3, 0, -5, -5, -9, -7, -16, -11, -19]);
    shape(ctx, dark, [-12, -14, -10, -8, -5, -3, -1, -3, -5, 6, -10, 6, -12, 1]);
    stroke(ctx, glow, [2, -33, 11, -29, 12, -23, 13, -20, 17, -16], 1);
    oval(ctx, base, -7, -17, 3, 4);
    stroke(ctx, dark, [-8, -20, -5, -19, -5, -16, -7, -15]);
    stroke(ctx, "#49302e", [5, -24, 9, -25, 14, -23], 2);
    stroke(ctx, "#f9dba3", [7, -21, 12, -21], 1.2);
    box(ctx, "#392526", 11, -22, 2, 2);
    stroke(ctx, dark, [15, -12, 13, -13, 16, -14], 1);
    stroke(ctx, "#5d3633", [9, -8, 12, -9, 17, -8], 1.4);
    if (actor === "efim") {
      shape(ctx, palette.hair, [-16, -30, -13, -37, -9, -40, -4, -38, -2, -41, 8, -38, 12, -36, 16, -32, 16, -27, 19, -22, 13, -25, 10, -24, 10, -28, 8, -25, 4, -24, 1, -29, -1, -26, -5, -22, -5, -11, -10, -14, -13, -9, -14, -19, -17, -19], INK);
      stroke(ctx, "#54424a", [-13, -27, -11, -34, -8, -36, -4, -32], 1.5);
      stroke(ctx, "#67515a", [-7, -29, -4, -36, 2, -37, 8, -35, 11, -30]);
      stroke(ctx, "#513c4a", [-5, -28, -6, -21, -7, -15]);
      if (presentation) {
        stroke(ctx, "#ebdbc0", [16, -7, 23, -6], 1.5);
        box(ctx, "#ef8855", 23, -6, 1, 1);
      }
    } else {
      shape(ctx, "#52372e", [-14, -23, -14, -30, -10, -36, -4, -39, 6, -40, 11, -37, 14, -34, 14, -30, 7, -32, 2, -32, -3, -30, -9, -23, -9, -17, -13, -17], INK);
      stroke(ctx, "#8e644c", [-12, -29, -8, -35, -2, -37, 5, -38, 10, -35], 1);
      for (let i = 0; i < 6; i += 1) box(ctx, "#70513b", -9 + i * 3, -32 - (i < 3 ? i : 5 - i), 2, 1);
    }
  }

  function damageFace(ctx, id, damage) {
    if (damage >= 1) {
      const cheek = id === "doberman" ? 11 : 13;
      stroke(ctx, "#9d3e40", [cheek, -10, cheek - 1, -7, cheek + 1, -4], 1.2);
      box(ctx, "#cf5749", cheek + 2, -8, 2, 1);
    }
    if (damage >= 2) {
      shape(ctx, "#723751", [1, -28, 8, -30, 13, -26, 12, -21, 8, -19, 2, -21]);
      stroke(ctx, "#bd6b72", [3, -23, 6, -20, 11, -21], 1.2);
      stroke(ctx, "#3b2539", [4, -27, 9, -26, 12, -24], 1.6);
    }
    if (damage >= 3) {
      const nose = id === "bulldog" ? 24 : id === "doberman" ? 27 : 17;
      stroke(ctx, "#6a2734", [nose - 2, -15, nose, -12, nose - 1, -8, nose - 1, -4], 2);
      stroke(ctx, "#e16755", [nose, -13, nose + 1, -10, nose, -6]);
      box(ctx, "#983341", nose - 6, -9, 2, 2);
    }
  }

  function head(ctx, id, pose, palette, damage, presentation) {
    ctx.save();
    ctx.translate(Math.round(pose.head[0]), Math.round(pose.head[1]));
    ctx.rotate(pose.headTilt);
    if (isDog(id)) dogHead(ctx, id, palette);
    else humanHead(ctx, id, palette, presentation);
    damageFace(ctx, id, damage);
    ctx.restore();
  }

  function standingPose(id, t, plan = {}) {
    const bob = Math.sin(t * (id === "bulldog" ? 7 : 9)) * 1.4;
    const crouch = plan.crouch || 0;
    const lean = plan.lean || 0;
    const attack = plan.attack || 0;
    const ready = plan.ready || 0;
    const height = -(id === "doberman" ? 3 : 0);
    const chest = [lean * 14, -66 + bob + 16 * crouch + height];
    const head = [chest[0] + 5 + lean * 10, chest[1] - 25 + crouch * 8];
    const rearShoulder = [chest[0] - 16, chest[1] - 16];
    const frontShoulder = [chest[0] + 11, chest[1] - 18];
    const frontGuard = [frontShoulder[0] + 13, frontShoulder[1] - 12];
    const windup = [frontGuard[0] - 17 * ready, frontGuard[1] + (plan.type === "uppercut" ? 24 : 9) * ready];
    const extension = plan.contact || [frontShoulder[0] + (plan.reach || 52), frontShoulder[1] + (plan.targetY ?? -11)];
    const frontHand = tween(windup, extension, attack);
    if (plan.type === "hook") frontHand[1] -= Math.sin(attack * Math.PI) * 13;
    if (plan.type === "uppercut") frontHand[1] += Math.sin(attack * Math.PI) * 15;
    const rearHand = [chest[0] + 16 - 16 * attack, chest[1] - 9 + 3 * crouch];
    if (plan.raise) {
      frontHand[0] = frontShoulder[0] + 21;
      frontHand[1] = frontShoulder[1] - 45;
      rearHand[0] = chest[0] - 19;
      rearHand[1] = chest[1] + 23;
    }
    const elbow = [
      mix(frontShoulder[0], frontHand[0], .51) - 8 * (1 - attack),
      mix(frontShoulder[1], frontHand[1], .57) + (plan.type === "uppercut" ? 17 : 10) * (1 - attack) + 4 - (plan.type === "hook" ? 15 * attack : 0)
    ];
    return {
      chest, head, rearShoulder, frontShoulder, frontHand, rearHand, elbow, lean,
      headTilt: lean * .2 + (plan.headTilt || 0),
      rearElbow: [rearShoulder[0] - 8 + attack * 6, rearShoulder[1] + 18],
      hip: [chest[0] * .52, chest[1] + 19],
      frontKnee: [18 + crouch * 12 + lean * 5, -26 + crouch * 8],
      rearKnee: [-14 + lean * 6, -24 - crouch * 5],
      frontFoot: [19 + (plan.step || 0), 0],
      rearFoot: [-26 - (plan.step || 0) * .35, -1]
    };
  }

  function drawFighter(ctx, id, x, y, scale, facing, t, hp, plan = {}, fall = null) {
    const p = PALETTES[id];
    const dog = isDog(id);
    const pose = standingPose(id, t, plan);
    const damage = Math.floor((100 - (hp ?? 100)) / 25);
    const fallen = fall?.land || 0;
    oval(ctx, "rgba(12,17,40,.35)", x - 16 * facing * fallen, y + 1, (36 + 20 * fallen) * scale, (4 + 2 * fallen) * scale);
    ctx.save();
    ctx.translate(Math.round(x + (fall?.shift || 0) * facing), Math.round(y + (fall?.drop || 0)));
    ctx.scale(facing * scale, scale);
    if (fall) {
      ctx.translate(0, -61);
      ctx.rotate(fall.angle);
      ctx.translate(0, 61);
    }
    const hip = pose.hip;
    leg(ctx, [hip[0] - 10, hip[1]], pose.rearKnee, pose.rearFoot, p, dog, true);
    leg(ctx, [hip[0] + 8, hip[1] + 1], pose.frontKnee, pose.frontFoot, p, dog, false);
    arm(ctx, pose.rearShoulder, pose.rearElbow, pose.rearHand, p, dog, true);
    trunk(ctx, id, pose.chest[0], pose.chest[1], pose.lean);
    head(ctx, id, pose, p, damage, plan.presentation);
    arm(ctx, pose.frontShoulder, pose.elbow, pose.frontHand, p, dog, false);
    ctx.restore();
  }

  function drawGoblin(ctx, x, y, scale, facing, time) {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.scale(scale * facing, scale);
    const cheer = Math.sin(time * 8) * 3;
    oval(ctx, "rgba(36,25,43,.5)", 0, 0, 18, 3.5);
    shape(ctx, "#413344", [-11, -22, 12, -22, 16, -12, 12, -3, 5, -2, 1, -11, -5, -3, -13, -3, -15, -12], INK, 1.5);
    stroke(ctx, "#695164", [-10, -20, -10, -14, -12, -6], 1.4);
    shape(ctx, "#a33b43", [-14, -6, -7, -6, -4, -2, -3, 1, -19, 1, -20, -1], INK);
    shape(ctx, "#b64743", [5, -5, 13, -5, 18, -1, 17, 1, 3, 1], INK);
    stroke(ctx, "#ead0b2", [-18, 0, -6, 0, 12, 0, 17, 0]);
    shape(ctx, "#912f3d", [-15, -48, -22, -39, -21, -28, -15, -25, -12, -18, 14, -18, 16, -28, 20, -36, 24, -45 + cheer, 19, -51 + cheer, 11, -45, 7, -48, -3, -51], INK, 2);
    shape(ctx, "#b84643", [-13, -43, -8, -44, -3, -40, 4, -38, 13, -39, 13, -27, 8, -22, -10, -22, -14, -31]);
    stroke(ctx, "#582940", [-16, -33, -11, -27, -9, -23], 2);
    stroke(ctx, "#d46d56", [-8, -39, -8, -32, -5, -28]);
    shape(ctx, "#77823b", [-19, -51, -12, -54, -13, -47, -18, -45], INK);
    shape(ctx, "#9fae46", [11, -54, 22, -56, 20, -50, 15, -47], INK);
    shape(ctx, "#932c3a", [-17, -48, -15, -58, -10, -65, 0, -67, 10, -64, 15, -57, 14, -48, 9, -44, 1, -42, -7, -42, -14, -44], INK, 2);
    shape(ctx, "#c55145", [-13, -55, -10, -61, -2, -64, 7, -63, 12, -59, 12, -55, 5, -58, -5, -57]);
    shape(ctx, "#576d38", [-9, -50, -6, -55, 2, -58, 8, -57, 12, -53, 12, -48, 14, -43, 9, -40, 2, -41, -4, -45], INK, 1.4);
    shape(ctx, "#a4ad4d", [-5, -49, -1, -53, 7, -55, 10, -53, 10, -47, 15, -42, 8, -40, 4, -45, -1, -45]);
    stroke(ctx, "#d9d36d", [5, -52, 8, -50, 9, -47, 13, -43]);
    box(ctx, "#fff3ad", 5, -51, 4, 1);
    box(ctx, INK, 8, -51, 1, 2);
    stroke(ctx, "#33402f", [5, -43, 8, -42, 11, -43], 1);
    shape(ctx, "#8d9f45", [17, -53 + cheer, 21, -57 + cheer, 26, -56 + cheer, 28, -52 + cheer, 25, -45 + cheer, 19, -46 + cheer], INK, 1.2);
    shape(ctx, "#7b8e3b", [-20, -33, -16, -38, -11, -37, -8, -32, -11, -28, -17, -28], INK, 1.2);
    ctx.restore();
  }

  function drawCornerCrew(ctx, opponent, time, parallax) {
    const crowdX = parallax * .75;
    drawGoblin(ctx, 71 + crowdX, 155, .72, 1, time);
    const crew = ["efim", "bulldog", "doberman"].filter(id => id !== opponent);
    for (let i = 0; i < crew.length; i += 1) {
      drawFighter(ctx, crew[i], 325 + i * 36 + crowdX, 150 + i, .47, -1, time, 100, { presentation: crew[i] === "efim" });
    }
  }

  function cameraRoom(ctx, time, slide, opponent, movement, crowd = true) {
    if (!background) background = buildRoom();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(background, -12 + Math.round(slide * .7), 0);
    if (crowd) drawCornerCrew(ctx, opponent, time, slide);
    ropes(ctx, slide, movement);
  }

  function title(ctx, value, x, y, size, color, shadow = "#251827", align = "center") {
    ctx.textAlign = align;
    ctx.textBaseline = "alphabetic";
    ctx.font = `bold ${size}px "Press Start 2P", monospace`;
    ctx.strokeStyle = shadow;
    ctx.fillStyle = color;
    ctx.lineJoin = "round";
    ctx.lineWidth = size > 20 ? 4 : 2;
    ctx.strokeText(value, Math.round(x), Math.round(y));
    ctx.fillText(value, Math.round(x), Math.round(y));
  }

  function nameplate(ctx, id, x, y, width = 112) {
    const red = id === "guk";
    box(ctx, "#201725", x - width / 2 - 2, y - 2, width + 4, 21);
    box(ctx, red ? "#bb6752" : "#7d95c1", x - width / 2, y, width, 16);
    box(ctx, red ? "#7f2a35" : "#294478", x - width / 2 + 1, y + 1, width - 2, 14);
    title(ctx, NAMES[id], x, y + 12, 9, "#f7e5cd");
  }

  function stats(ctx, id, stage, x, y) {
    const lines = id === "guk" ? [["БОЁВ", "112"], ["ПОБЕД", "107"], ["ПОРАЖЕНИЙ", "5"]] : [["БОЁВ", "10"], ["ПОБЕД", "5"], ["ПОРАЖЕНИЙ", "5"]];
    const rows = stage === 1 ? 1 : 3;
    box(ctx, "#21192b", x, y, 137, 13 * rows + 5);
    box(ctx, "#877387", x + 1, y + 1, 135, 13 * rows + 3);
    box(ctx, "#292337", x + 2, y + 2, 133, 13 * rows + 1);
    for (let i = 0; i < rows; i += 1) {
      if (i) box(ctx, "#584b66", x + 7, y + i * 13 + 2, 123, 1);
      title(ctx, lines[i][0], x + 8, y + i * 13 + 13, 8, "#f1dfc8", INK, "left");
      title(ctx, lines[i][1], x + 128, y + i * 13 + 13, 8, "#ffd991", INK, "right");
    }
  }

  function intro(ctx, frame) {
    const time = frame.time;
    const progress = clamp(frame.progress);
    const beat = Math.min(7, Math.floor(progress * 8));
    const pan = beat === 4 ? smooth(progress * 8 - 4) : beat > 4 ? 1 : 0;
    const close = beat === 3 || beat === 7;
    cameraRoom(ctx, time, mix(-6, 5, pan), null, 0, false);
    if (beat === 7) {
      drawFighter(ctx, "guk", 78, 223, 1.46, 1, time, frame.gukHP, {});
      drawFighter(ctx, "efim", 306, 223, 1.46, -1, time, 100, { presentation: true });
      nameplate(ctx, "guk", 91, 24);
      nameplate(ctx, "efim", 293, 24);
      title(ctx, "VS", 192, 116, 35, "#ffcb5c", "#562b42");
      title(ctx, "107–5", 91, 200, 13, "#ffbc9b");
      title(ctx, "5–5", 293, 200, 13, "#a1c4ff");
      return;
    }
    const scale = close ? 1.57 : 1.05;
    const left = mix(201, 49, pan);
    const right = mix(351, 191, pan);
    const ground = close ? 233 : 195;
    drawGoblin(ctx, left - 83, ground, close ? 1.19 : .98, 1, time);
    drawFighter(ctx, "guk", left, ground, scale, 1, time, frame.gukHP, { raise: true });
    if (beat >= 4) {
      drawFighter(ctx, "bulldog", right - 94, ground - 23, .62, 1, time, 100);
      drawFighter(ctx, "doberman", right + 79, ground - 23, .67, -1, time, 100);
      drawFighter(ctx, "efim", right, ground, 1.04, -1, time, 100, { raise: true, presentation: true });
      if (beat >= 5) nameplate(ctx, "efim", 198, 12);
      if (beat === 6) stats(ctx, "efim", 2, 16, 158);
    } else {
      nameplate(ctx, "guk", 198, 11);
      if (beat === 1 || beat === 2) stats(ctx, "guk", beat, 16, 159);
      if (beat === 3) {
        box(ctx, "#292137", 15, 188, 254, 21);
        title(ctx, "≈90% ПОБЕД НОКАУТОМ", 142, 202, 9, "#f5cc78");
      }
    }
  }

  function attackShape(type) {
    switch (type) {
      case "uppercut": return { reach: 57, targetY: -30, crouch: .45, lunge: .72 };
      case "hook": return { reach: 56, targetY: -17, crouch: .13, lunge: 1.01 };
      case "body": return { reach: 59, targetY: 23, crouch: .48, lunge: .86 };
      case "cross": return { reach: 65, targetY: -20, crouch: .07, lunge: .94 };
      case "upper": return { reach: 57, targetY: -30, crouch: .45, lunge: .72 };
      case "nose": return { reach: 65, targetY: -22, crouch: .07, lunge: .86 };
      case "jab":
      case "jaw":
      default: return { reach: 61, targetY: -14, crouch: .06, lunge: .85 };
    }
  }

  function offensivePose(type, ready, attack, final = false) {
    const config = attackShape(type);
    return {
      type, ready, attack,
      lean: config.lunge * attack - .24 * ready,
      reach: config.reach + (final ? 3 : 0),
      targetY: config.targetY,
      crouch: config.crouch * ready,
      step: attack * 6
    };
  }

  function defensivePose(type, effort) {
    if (type === "uppercut") return { lean: -.84 * effort, headTilt: -.3 * effort };
    if (type === "hook") return { lean: .18 * effort, crouch: effort };
    if (type === "body") return { lean: -.55 * effort, crouch: .12 * effort };
    return { lean: -.15 * effort, crouch: .7 * effort };
  }

  function motionSections(frame, opponent) {
    const time = frame.time;
    const previous = frame.last?.event;
    const event = previous?.section === opponent && time < previous.hit + .57 ? previous : frame.event || frame.current;
    if (event?.section !== opponent || event.action !== "box") return { left: {}, right: {} };
    const hit = event.hit;
    const starts = event.start - .09;
    const resolve = previous?.id === event.id ? frame.last.at : null;
    const result = previous?.id === event.id ? frame.last.result : frame.outcome;
    const successful = result === "success";
    const impactAt = successful ? Math.max(hit, resolve ?? hit) : Math.max(hit, resolve ?? event.end);
    const attackType = event.attack || "jab";
    const strikeAt = successful ? impactAt - .155 : impactAt;
    const anticipation = pulse(time, starts, strikeAt - .10, strikeAt + .01);
    const attack = pulse(time, strikeAt - .105, strikeAt, successful ? impactAt + .015 : impactAt + .195);
    const counterReady = successful ? pulse(time, impactAt - .17, impactAt - .09, impactAt) : 0;
    const counter = successful ? pulse(time, impactAt - .112, impactAt, impactAt + .31) : 0;
    const dodge = successful ? pulse(time, strikeAt - .14, strikeAt, impactAt - .039) : 0;
    const shake = pulse(time, impactAt - .006, impactAt + .037, impactAt + (event.final ? .30 : .21));
    let left = { ...offensivePose(event.counter || "jaw", counterReady, counter, event.final), ...(!counter && defensivePose(attackType, dodge)) };
    let right = offensivePose(attackType, anticipation, attack, event.final);
    if (shake > 0) {
      const react = { lean: -.84 * shake, headTilt: -.42 * shake, crouch: .12 * shake };
      if (successful) right = { ...right, ...react };
      else left = { ...left, ...react };
    }
    return {
      left, right, impact: time - impactAt, final: event.final,
      successful, type: successful ? event.counter : attackType,
      attackType, event, trigger: !!result
    };
  }

  function faceContact(id, x, scale, facing, t, plan, attack) {
    const pose = standingPose(id, t, plan);
    if (attack === "body") return [x + facing * scale * (pose.chest[0] + 11), FLOOR + scale * (pose.chest[1] - 3)];
    const muzzle = id === "bulldog" ? 22 : id === "doberman" ? 26 : 17;
    const relativeY = attack === "nose" || attack === "cross" ? -15 : -9;
    const offsetX = muzzle * Math.cos(pose.headTilt) - relativeY * Math.sin(pose.headTilt);
    const offsetY = muzzle * Math.sin(pose.headTilt) + relativeY * Math.cos(pose.headTilt);
    return [x + facing * scale * (pose.head[0] + offsetX), FLOOR + scale * (pose.head[1] + offsetY)];
  }

  function attachContact(plan, contact, x, scale, facing) {
    return { ...plan, contact: [(contact[0] - x) / (scale * facing) - 10, (contact[1] - FLOOR) / scale] };
  }

  const fallKeys = [
    { angle: 0, drop: 0, shift: 0, land: 0, crouch: 0, lean: -.60 },
    { angle: -.22, drop: -6, shift: -5, land: .08, crouch: .06, lean: -.84 },
    { angle: -.55, drop: -2, shift: -13, land: .23, crouch: .20, lean: -.59 },
    { angle: -.91, drop: 8, shift: -22, land: .51, crouch: .36, lean: -.33 },
    { angle: -1.35, drop: 25, shift: -22, land: .81, crouch: .61, lean: -.19 },
    { angle: -1.54, drop: 40, shift: -26, land: 1, crouch: .55, lean: -.10 },
    { angle: -1.53, drop: 39, shift: -27, land: 1, crouch: .55, lean: -.10 }
  ];

  function knockoutPose(elapsed) {
    const index = clamp(elapsed / .65) * (fallKeys.length - 1);
    const start = Math.min(fallKeys.length - 2, Math.floor(index));
    const left = fallKeys[start];
    const right = fallKeys[start + 1];
    return Object.fromEntries(Object.keys(left).map(key => [key, mix(left[key], right[key], index - start)]));
  }

  function impactParticles(ctx, x, y, elapsed, successful, heavy, lightImpact) {
    if (elapsed < 0 || elapsed > .4) return;
    const age = elapsed / .4;
    if (elapsed < .095) {
      const spread = heavy ? 1 : .65;
      const rays = [-20, 4, -6, -4, -12, -14, -2, -9, 6, -20, 7, -6, 20, -10, 13, 0, 20, 10, 8, 8, 8, 20, 1, 11, -13, 17, -7, 6];
      shape(ctx, elapsed < .032 ? "#ffe9a8" : "#f4ad62", rays.map((n, i) => (i % 2 ? y : x) + n * spread), "#a85d43");
      box(ctx, "#fff4c2", x - 2, y - 3, heavy ? 7 : 5, heavy ? 7 : 5);
    }
    const trail = lightImpact ? ["#faf2d0", "#f0d7b4"] : ["#e37563", "#a83643", "#f3bb84"];
    const sign = successful ? 1 : -1;
    for (let n = 0; n < (heavy ? 12 : 7); n += 1) {
      const px = x + sign * (n * 1.8 + age * (n * 2.8 + 9));
      const py = y - (n % 4 * 3) - age * (6 + n % 3 * 5) + age * age * 23;
      box(ctx, trail[n % trail.length], px, py, age < .5 ? 2 : 1, n % 3 ? 1 : 2);
    }
  }

  function finishMark(ctx, elapsed) {
    if (elapsed <= .25) return;
    const entry = smooth((elapsed - .25) / .16);
    ctx.globalAlpha = entry;
    title(ctx, "K.O.", 191, 61 - 8 * entry, 27, "#ffce62", "#772c41");
    ctx.globalAlpha = 1;
  }

  function fight(ctx, frame) {
    const opponent = frame.section.id;
    const motions = motionSections(frame, opponent);
    const relevantKO = frame.knockout?.event?.section === opponent;
    const fallStart = relevantKO ? frame.knockout.at + .048 : Infinity;
    const elapsed = relevantKO && frame.time >= fallStart ? frame.time - fallStart : null;
    const remaining = frame.section.end - fallStart;
    const fallDuration = clamp(remaining * .73, .22, .65);
    const fall = elapsed === null ? null : knockoutPose(elapsed / fallDuration * .65);
    const secondAngle = elapsed !== null && elapsed >= fallDuration + Math.min(.032, remaining * .065);
    const movement = motions.impact > 0 ? pulse(motions.impact, 0, .046, .14) : 0;
    const leftFall = frame.knockout?.winner === "opponent";
    const slide = secondAngle ? (leftFall ? 10 : -11) : Math.sin(frame.time * 2.1) * 2.4 + (motions.successful ? 4 : -4) * movement;
    ctx.save();
    if (secondAngle) {
      box(ctx, "#211827", 0, 0, W, H);
      ctx.beginPath();
      ctx.rect(0, 9, W, H - 15);
      ctx.clip();
      if (leftFall) ctx.transform(1.42, .062, -.1, 1.35, -1, -83);
      else ctx.transform(1.42, -.067, .1, 1.35, -158, -63);
    }
    cameraRoom(ctx, frame.time, slide, opponent, movement);
    const gukFall = fall && frame.knockout.winner === "opponent" ? fall : null;
    const opponentFall = fall && frame.knockout.winner === "guk" ? fall : null;
    const gukX = 129 + (motions.left.attack || 0) * 8 - (motions.right.attack || 0) * 2;
    const opponentX = 252 - (motions.right.attack || 0) * 7 + (motions.left.attack || 0) * 2;
    const gukScale = 1.07;
    const opponentScale = opponent === "doberman" ? 1.1 : 1.07;
    const pointForGuk = faceContact(opponent, opponentX, opponentScale, -1, frame.time, motions.right, motions.type);
    const pointForOpponent = faceContact("guk", gukX, gukScale, 1, frame.time, motions.left, motions.attackType);
    const left = gukFall || attachContact(motions.left, pointForGuk, gukX, gukScale, 1);
    const right = opponentFall || attachContact(motions.right, pointForOpponent, opponentX, opponentScale, -1);
    if (fall?.land > .85) {
      const x = gukFall ? gukX - 49 : opponentX + 49;
      oval(ctx, "rgba(98,33,57,.56)", x, FLOOR + 4, 11, 3);
      box(ctx, "#773045", x - 7, FLOOR + 3, 20, 2);
      box(ctx, "#9b4654", x - 3, FLOOR + 3, 10, 1);
    }
    const animationTime = relevantKO ? Math.min(frame.time, fallStart + fallDuration) : frame.time;
    drawFighter(ctx, "guk", gukX, FLOOR, gukScale, 1, animationTime, frame.gukHP, left, gukFall);
    drawFighter(ctx, opponent, opponentX, FLOOR, opponentScale, -1, animationTime, frame.opponentHP, right, opponentFall);
    if (motions.trigger) {
      const type = motions.type || "jaw";
      const location = motions.successful ? pointForGuk : pointForOpponent;
      const cleanContact = motions.successful && type === "jaw" && frame.opponentHP >= 75 && !motions.final;
      impactParticles(ctx, location[0], location[1], motions.impact, motions.successful, motions.final, cleanContact);
    }
    ctx.restore();
    if (elapsed !== null) finishMark(ctx, elapsed);
  }

  function referee(ctx, x, y, time) {
    const armAngle = pulse(time, 0, .45, 1.15);
    ctx.save();
    ctx.translate(x, y);
    const p = PALETTES.efim;
    oval(ctx, "rgba(20,18,42,.35)", 0, 0, 25, 4);
    leg(ctx, [-7, -45], [-9, -24], [-12, 0], p, true, true);
    leg(ctx, [9, -45], [12, -24], [16, 0], p, true, false);
    limb(ctx, [-17, -80], [-35, -111 - armAngle * 2], 7, 6, ["#9a8185", "#c5aeb0", "#ede0c9"]);
    limb(ctx, [-35, -111 - armAngle * 2], [-34, -142], 6, 4, ["#80544b", "#af795f", "#e7b384"]);
    oval(ctx, "#dfae7f", -35, -143, 5, 5);
    limb(ctx, [16, -79], [23, -66], 8, 6, ["#8b7484", "#c8adaf", "#e3d3ca"]);
    limb(ctx, [23, -66], [17, -53], 5, 4, p.skin);
    shape(ctx, "#ddc7bd", [-21, -78, -13, -85, 10, -85, 19, -78, 18, -67, 14, -48, -14, -48, -17, -63], "#403044", 1.8);
    shape(ctx, "#ad929c", [8, -81, 17, -76, 16, -62, 11, -49, 3, -49, 7, -58]);
    shape(ctx, "#302635", [-12, -81, -2, -78, 6, -81, 7, -75, -2, -77, -10, -74]);
    stroke(ctx, "#806877", [-2, -75, -1, -51]);
    ctx.save();
    ctx.translate(-2, -84);
    ctx.scale(.77, .77);
    humanHead(ctx, "guk", p, false);
    ctx.restore();
    ctx.restore();
  }

  function victory(ctx, frame) {
    cameraRoom(ctx, frame.time, 3, 0, 0, false);
    drawGoblin(ctx, 92, 192, .99, 1, frame.time);
    drawFighter(ctx, "guk", 177, FLOOR, 1.16, 1, frame.time, frame.gukHP, { raise: true });
    referee(ctx, 253, FLOOR, frame.time - frame.section.start);
    const gold = ["#d99a4e", "#f9cd73", "#ffedb5"];
    const float = Math.sin(frame.time * 6) * 2;
    shape(ctx, "#533449", [274, 81 + float, 287, 85 + float, 299, 81 + float, 294, 101 + float, 287, 109 + float, 280, 101 + float]);
    stroke(ctx, gold[0], [274, 81 + float, 287, 85 + float, 299, 81 + float, 294, 101 + float, 287, 109 + float, 280, 101 + float, 274, 81 + float], 2);
    oval(ctx, gold[1], 287, 101 + float, 6, 6);
    starTattoo(ctx, 287, 101 + float, "#985346");
    for (let i = 0; i < 9; i += 1) {
      const x = 70 + (i * 43) % 252;
      const y = 31 + (i * 23 + Math.floor(frame.time * 19)) % 87;
      box(ctx, gold[i % gold.length], x, y, 2 + i % 2, 1 + i % 2);
    }
  }

  function draw(ctx, frame) {
    ctx.save();
    if (frame.section.id === "intro") intro(ctx, frame);
    else if (frame.section.id === "victory") victory(ctx, frame);
    else fight(ctx, frame);
    ctx.restore();
  }

  window.Level3BoxingView = { draw, ready };
})();
