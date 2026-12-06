(() => {
  "use strict";

  const W = 384;
  const H = 216;
  const FLOOR = 196;
  const INK = "#21151c";
  const NAMES = { guk: "МФ ГУК", bulldog: "БУЛЬДОГ", doberman: "ДОБЕРМАН", efim: "ЕФИМ" };
  const PALETTES = {
    guk: { skin: ["#813e37", "#b7664d", "#edab74", "#ffdc9a"], gear: ["#741830", "#b42138", "#ef3c41", "#ff9b7b"], width: 1 },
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
  let background, entranceRoom;
  let materials, frontGuk, gukParts, frontDog, dogParts, refereeArt;
  const boutSheets = {};
  const clubSheets = {};
  let clubFacade;

  function loadArt(path, attach) {
    if (typeof Image === "undefined") return Promise.resolve();
    return new Promise(resolve => {
      const image = new Image();
      image.onload = () => { attach(image); resolve(); };
      image.onerror = resolve;
      image.src = path;
    });
  }

  const ready = Promise.all([
    loadArt("assets/materials.png", sheet => {
      materials = sheet;
      background = entranceRoom = undefined;
    }),
    loadArt("assets/mf-guk-intro.png", sheet => { frontGuk = sheet; }),
    loadArt("assets/mf-guk-ring-parts.png", sheet => { gukParts = sheet; }),
    loadArt("assets/bulldog-intro.png", sheet => { frontDog = sheet; }),
    loadArt("assets/bulldog-ring-parts.png", sheet => { dogParts = sheet; }),
    loadArt("assets/mf-guk-boxing.png", sheet => { boutSheets.guk = sheet; }),
    loadArt("assets/bulldog-boxing.png", sheet => { boutSheets.bulldog = sheet; }),
    loadArt("assets/ring-referee-v2.png", sheet => { refereeArt = sheet; }),
    ...['guk','walk','rivet','doberman','throw','props','strikes'].map(id=>loadArt('assets/club-'+id+'-cels.png',sheet=>{ clubSheets[id]=sheet; })),
    ...['guk','efim','guk-split','finish','efim-dazed','guk-laser','guk-drain'].map(id=>loadArt('assets/duel-'+id+'-cels.png',sheet=>{ clubSheets['duel-'+id]=sheet; })),
    loadArt('assets/club-street.png',sheet=>{ clubFacade=sheet; clubWall=undefined; }),
  ]);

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

  function venueWall(ctx, width, foot = 145) {
    const noise = rand(19432);
    const bricks = ["#4c2929", "#59302c", "#64362f", "#713b30", "#804334", "#73352e", "#61312d"];
    box(ctx, "#241b26", 0, 0, width, H);
    for (let y = 0; y < foot; y += 9) {
      for (let x = -(y % 18 ? 9 : 0); x < width; x += 18) {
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
      for (let x = 0; x < width; x += 128) {
        ctx.drawImage(materials, 384, 128, 128, 128, x, 0, 128, foot);
      }
      ctx.globalAlpha = 1;
    }
    const shadow = ctx.createLinearGradient(0, 0, 0, foot-3);
    shadow.addColorStop(0, "rgba(25,14,24,.75)");
    shadow.addColorStop(.18, "rgba(42,19,24,.22)");
    shadow.addColorStop(.52, "rgba(39,20,26,.1)");
    shadow.addColorStop(1, "rgba(19,15,28,.76)");
    box(ctx, shadow, 0, 0, width, foot-3);
    return noise;
  }

  function buildRoom() {
    const surface = document.createElement("canvas");
    surface.width = W + 24;
    surface.height = H;
    const ctx = surface.getContext("2d");
    const noise=venueWall(ctx,surface.width);
    ctx.save();
    // Same opening as the runner, seen obliquely from inside the ring.
    ctx.transform(.63, -.14, .04, .72, -28, 54);
    window.Level3RunnerView.drawBreachOpening(ctx, window.Level3Chart.moments.wallBreak, .35);
    ctx.restore();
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
    bag(ctx, 108, 42);
    for (const x of [118, 294, 335]) {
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

  function buildEntranceRoom() {
    const surface=document.createElement("canvas");
    surface.width=496;
    surface.height=H;
    const ctx=surface.getContext("2d");
    ctx.imageSmoothingEnabled=false;
    const noise=venueWall(ctx,surface.width,163);
    const floor=ctx.createLinearGradient(0,162,0,H);
    floor.addColorStop(0,"#73432f");
    floor.addColorStop(.38,"#573325");
    floor.addColorStop(1,"#38252b");
    box(ctx,floor,0,162,surface.width,H-162);
    for(let i=0;i<13;i++) {
      const heel=-105+49*i;
      stroke(ctx,i%3 ? "#321e24" : "#b27a4d",
        [mix(185,heel,.38),162,heel,H],i%3 ? 1 : .75);
    }
    for(let i=0;i<180;i++) {
      const y=163+noise()*53,x=noise()*surface.width;
      box(ctx,i%4 ? "#5d362a" : "#9c6647",x,y,(2+noise()*11)*(y-148)/60,1);
    }
    shape(ctx,"#36233077",[0,0,21,0,21,162,0,173]);
    stroke(ctx,"#251b25",[21,0,21,162,0,172],2);
    lamp(ctx,91,21);
    lamp(ctx,263,19);
    lamp(ctx,365,31);
    bag(ctx,40,47);
    poster(ctx,298,58);

    const posts=[
      {x:222,y:131,scale:.76,gear:PALETTES.guk.gear},
      {x:424,y:119,scale:.76,gear:PALETTES.efim.gear},
      {x:293,y:151,scale:1,gear:PALETTES.guk.gear},
      {x:493,y:139,scale:1,gear:PALETTES.efim.gear},
    ];
    const [backLeft,backRight,nearLeft,nearRight]=posts;
    const point=({x,y})=>[x,y];
    const border=[...point(backLeft),...point(backRight),...point(nearRight),...point(nearLeft)];
    shape(ctx,"#435d99",border,"#799bc3",1.3);
    for(let i=0;i<155;i++) {
      const depth=noise(), across=noise();
      const x=mix(mix(backLeft.x,nearLeft.x,depth),mix(backRight.x,nearRight.x,depth),across);
      const y=mix(mix(backLeft.y,nearLeft.y,depth),mix(backRight.y,nearRight.y,depth),across);
      box(ctx,i%2 ? "#516ba7" : "#5c79ae",x,y,1+noise()*4,1);
    }
    const foreground=document.createElement('canvas');
    foreground.width=surface.width;
    foreground.height=H;
    const front=foreground.getContext('2d');
    for(const [a,b,color,hem] of [[backLeft,nearLeft,"#252b4c","#1e2238"],[nearLeft,nearRight,"#263660","#202d4d"]]) {
      shape(front,color,[a.x,a.y,b.x,b.y,b.x,b.y+48,a.x,a.y+48],INK,1.3);
      stroke(front,"#7187b3",[a.x,a.y+2,b.x,b.y+2],2);
      stroke(front,hem,[a.x,a.y+44,b.x,b.y+44],3);
      const folds=Math.floor((b.x-a.x)/11);
      for(let i=1;i<folds;i++) {
        const x=mix(a.x,b.x,i/folds);
        const y=mix(a.y,b.y,i/folds);
        stroke(front,i%3 ? "#25304e" : "#324770",[x,y+5,x-2,y+41],i%3 ? 1 : 2);
      }
    }
    const ropeRuns=[[backLeft,backRight],[backLeft,nearLeft],[nearLeft,nearRight]];
    for(const [index,[a,b]] of ropeRuns.entries()) {
      const ropeContext=index===0 ? ctx : front;
      for(let i=2;i>=0;i--) {
        const height=47-15*i;
        const y1=a.y-height*a.scale, y2=b.y-height*b.scale;
        const cord=[a.x,y1,mix(a.x,b.x,.5),mix(y1,y2,.5)+3,b.x,y2];
        stroke(ropeContext,"#392430",cord,4.2);
        stroke(ropeContext,i ? "#c2a097" : "#b34549",cord,2.4);
        stroke(ropeContext,i ? "#f1d2b2" : "#ef8265",cord.map((value,k)=>k%2 ? value-1 : value),.8);
      }
    }
    for(const [index,{x,y,scale,gear}] of posts.entries()) {
      const postContext=index>=2 ? front : ctx;
      postContext.save();
      postContext.translate(x,y);
      postContext.scale(scale,scale);
      postContext.scale(1,.83);
      ringPost(postContext,0,-65,gear);
      postContext.restore();
    }
    return { surface, foreground };
  }

  function drawEntranceRoom(ctx) {
    entranceRoom ??=buildEntranceRoom();
    ctx.drawImage(entranceRoom.surface,0,0);
    ctx.drawImage(entranceRoom.foreground,0,0);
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
    stroke(ctx, gear[2], [3,0,6,0,9,-2], 1.6);
    stroke(ctx, "#ffedd4", [-13,3,-11,-4], 1);
    ctx.restore();
  }

  const sweatsuit = ["#27232d", "#383341", "#575061", "#736677"];

  function arm(ctx, shoulder, elbow, hand, palette, clothed, far) {
    const tones = clothed ? sweatsuit : palette.skin;
    const armTones = far ? [tones[0], tones[0], tones[1], tones[2]] : tones;
    limb(ctx, shoulder, elbow, 8, 6, armTones, clothed);
    limb(ctx, elbow, hand, 6, 5, armTones, clothed);
    oval(ctx, armTones[1], elbow[0], elbow[1], 4.7, 4.7);
    if (!clothed && !far) {
      stroke(ctx, armTones[2], [shoulder[0]-1,shoulder[1]-3,...tween(shoulder,elbow,.62)],2.2);
      stroke(ctx, armTones[0], [elbow[0]-3,elbow[1]+2,...tween(elbow,hand,.32)],1.2);
      stroke(ctx, armTones[2], [elbow[0]+1,elbow[1]-3,...tween(elbow,hand,.55)],2.4);
    }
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
      stroke(ctx, "#f6eadb", [hip[0] - 7, hip[1] + 2, cuff[0] - 6, cuff[1]], 2);
      stroke(ctx, "#fff0dc", [hip[0] - 3, hip[1] + 3, cuff[0] - 2, cuff[1] + 2], 1.6);
      stroke(ctx, "#e9cfae", [foot[0] - 5, foot[1] - 13, foot[0] + 4, foot[1] - 13], 2);
    }
    boot(ctx, foot[0], foot[1], palette.gear, !dog);
  }

  function tattooPortrait(ctx) {
    // Ink and exposed skin share the chest mesh, including its foreshortening.
    const ink = "#60404b", shade = "#926054", skin = "#d79a6f", paper = "#ecc197";
    shape(ctx, shade, [-14,-8, -9,-14, -2,-16, 7,-16, 13,-12, 16,-4, 14,4, 9,10, -5,11, -12,7, -15,0]);
    shape(ctx, ink, [-12,-6, -8,-13, -2,-15, 7,-15, 12,-11, 14,-4, 13,4, 8,9, -5,10, -10,7, -13,0]);
    shape(ctx, skin, [-9,-7, -6,-12, -1,-14, 6,-14, 10,-11, 12,-7, 11,0, 9,5, 6,8, -4,8, -8,4, -10,-1]);
    shape(ctx, paper, [-7,-9, -4,-12, -1,-13, 6,-13, 9,-10, 9,-7, 3,-8, -1,-7, -4,-6, -7,-6]);
    shape(ctx, "#8d394a", [-3,-14, 3,-14, 3,-13, 5,-12, 2,-11, 1,-9, -2,-9, -3,-11, -5,-11, -5,-12]);
    stroke(ctx, ink, [-8,-5, -6,-6, -3,-6, -1,-5, 1,-5, 3,-6, 8,-5], 1);
    box(ctx, ink, -6,-3, 3,1);
    box(ctx, ink, 4,-3, 3,1);
    stroke(ctx, shade, [0,-5, -1,-1, -2,1, 0,2, 3,1], 1);
    stroke(ctx, shade, [-5,-1, -6,1, -6,4]);
    stroke(ctx, ink, [-5,5, -2,4, 1,4, 5,5]);
    box(ctx, paper, -3,6, 7,1);
    stroke(ctx, shade, [8,-1, 7,3, 6,6]);
  }

  function starTattoo(ctx, x, y, color) {
    shape(ctx, color, [x, y - 4, x + 1, y - 1, x + 5, y - 1, x + 2, y + 1, x + 3, y + 4, x, y + 2, x - 3, y + 4, x - 2, y + 1, x - 5, y - 1, x - 1, y - 1]);
  }

  function trunk(ctx, actor, x, y, lean) {
    const p = PALETTES[actor];
    const dog = isDog(actor);
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.transform(p.width * (1 - Math.abs(lean) * .13), -lean * .11, -lean * .37, 1, 0, 0);
    if (actor === "guk" && gukParts) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(gukParts, 0,0,68,102, -34,-54,68,102);
      ctx.restore();
      return;
    }
    if (actor === "bulldog" && dogParts) {
      shape(ctx,"#35293a",[-22,-4,-12,-12,16,-11,25,-5,19,21,15,28,5,29,-1,22,-7,26,-20,22],INK,1.7);
      shape(ctx,"#463347",[-22,-5,-11,-7,4,-4,15,-8,22,-4,18,3,10,7,3,5,-10,7,-20,4]);
      shape(ctx,"#272130",[-17,10,-4,13,16,10,17,20,10,24,1,20,-7,24,-16,21]);
      stroke(ctx,"#655063",[-20,1,-14,5,-6,6,-3,9],1.3);
      stroke(ctx,"#5e495c",[15,4,12,7,13,13,7,16],1.3);
      stroke(ctx,"#886a68",[10,-9,10,2,7,9],1);
      ctx.imageSmoothingEnabled=false;
      ctx.drawImage(dogParts,0,0,72,56,-36,-52,72,56);
      ctx.restore();
      return;
    }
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
    } else if (actor === "guk") {
      const [shadow, mid, light, edge] = p.skin;
      shape(ctx, shadow, [-23,-21,-21,-27,-14,-32,-5,-34,5,-34,16,-30,22,-24,23,-16,18,-7,14,2,13,13,-15,14,-17,9,-18,0,-23,-10], INK, 2);
      shape(ctx, light, [-22,-21,-18,-27,-10,-29,-3,-29,1,-26,6,-29,14,-27,18,-23,18,-17,15,-14,8,-11,2,-14,-3,-12,-12,-12,-17,-15,-19,-10,-22,-12]);
      shape(ctx, mid, [-16,-13,-10,-10,-3,-11,1,-13,7,-10,15,-13,16,-8,11,-4,11,3,9,11,-10,12,-14,8,-14,-2]);
      shape(ctx, light, [-12,-9,-5,-7,-3,-3,-5,0,-11,-1,-13,-4]);
      shape(ctx, light, [-10,2,-3,1,4,3,6,8,4,11,-7,10,-10,7]);
      stroke(ctx, edge, [-20,-21,-17,-25,-11,-27,-6,-27], 2);
      stroke(ctx, edge, [3,-27,9,-27,14,-24], 1.5);
      stroke(ctx, mid, [-19,-19,-15,-16,-11,-15], 2);
      stroke(ctx, shadow, [-12,0,-7,0,-4,1,0,0,6,2]);
      stroke(ctx, shadow, [-13,6,-8,7,-4,7,0,8]);
      ctx.save();
      ctx.translate(1, -10);
      tattooPortrait(ctx);
      ctx.restore();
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
      starTattoo(ctx, -10, -14, "#594753");
      starTattoo(ctx, 1, -7, "#5e4d59");
      starTattoo(ctx, 10, -18, "#4e424f");
      stroke(ctx, "#5a4750", [-15, -18, -12, -9, -15, -6, -12, -1, -15, 3], 1.4);
      stroke(ctx, "#77595b", [5, -3, 11, -5, 10, 1, 5, 6, 10, 6]);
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
      shape(ctx, dark, [-22,-28,-23,-36,-18,-41,-11,-42,-6,-38,3,-40,13,-38,18,-34,22,-29,27,-26,30,-21,29,-13,24,-6,17,-1,8,1,-5,-1,-14,-7,-20,-16], INK, 2);
      shape(ctx, base, [-20,-27,-18,-35,-13,-38,-8,-35,2,-37,11,-35,16,-31,17,-24,13,-17,13,-11,9,-6,1,-6,-8,-9,-15,-16]);
      shape(ctx, light, [-17,-28,-12,-34,-7,-33,-2,-36,3,-36,8,-33,9,-28,5,-26,1,-27,-3,-24,-8,-24,-10,-19,-13,-22]);
      shape(ctx, glow, [-12,-32,-8,-32,-6,-29,-10,-26,-13,-27]);
      shape(ctx, base, [-20,-36,-16,-40,-12,-40,-8,-37,-11,-34,-12,-28,-17,-28,-20,-31], INK);
      shape(ctx, "#633731", [0,-34,6,-36,12,-34,17,-29,16,-26,11,-27,8,-30,3,-29]);
      stroke(ctx, "#f3d9a8", [8,-28,12,-28], 2);
      box(ctx, INK, 11,-29,2,2);
      shape(ctx, light, [4,-22,8,-25,14,-25,18,-22,20,-16,25,-20,28,-19,27,-12,24,-8,17,-8,13,-12,11,-6,7,-5,2,-11,1,-17], "#73463a", 1.3);
      shape(ctx, glow, [4,-20,8,-23,12,-23,15,-20,15,-16,12,-13,10,-16,6,-15,4,-17]);
      shape(ctx, "#34222c", [19,-25,23,-27,28,-26,31,-22,29,-19,23,-19,19,-21]);
      stroke(ctx, "#805054", [22,-25,26,-25,28,-24], 1.5);
      stroke(ctx, INK, [11,-10,15,-12,20,-11,25,-12], 2);
      box(ctx, "#ecdcab", 19,-11,3,3);
      stroke(ctx, base, [-8,-18,-9,-14,-5,-9], 2);
      stroke(ctx, light, [-15,-20,-13,-16,-10,-14], 1);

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

  function gukHead(ctx, palette) {
    const [shadow, mid, light, edge] = palette.skin;
    shape(ctx, shadow, [-12,4,-11,-5,-16,-12,-17,-22,-16,-31,-11,-37,-5,-40,5,-40,12,-37,16,-32,17,-25,20,-20,19,-16,16,-14,17,-11,16,-6,12,-3,8,-3,6,1,2,6,-8,8], INK, 1.7);
    shape(ctx, mid, [-15,-24,-14,-32,-10,-37,-4,-39,5,-39,12,-36,15,-31,16,-26,19,-20,18,-18,15,-16,15,-13,12,-11,15,-8,12,-5,7,-5,2,-8,-3,-7,-7,-10,-10,-7,-14,-13]);
    shape(ctx, light, [-13,-25,-12,-31,-8,-35,-3,-37,6,-37,12,-34,14,-30,14,-26,10,-27,6,-25,5,-21,10,-20,14,-22,15,-24,18,-20,17,-18,13,-17,12,-14,8,-13,9,-10,13,-9,11,-7,6,-7,1,-10,-3,-15,-6,-17,-8,-20]);
    stroke(ctx, edge, [-9,-34,-5,-36,2,-37,6,-36], 2);
    stroke(ctx, mid, [-12,-30,-7,-32,-3,-32], 1.4);
    stroke(ctx, edge, [12,-28,14,-25,15,-23,17,-21]);
    shape(ctx, "#452930", [5,-24,9,-26,14,-26,15,-24,11,-23,7,-22]);
    box(ctx, "#efc88d", 8,-22,5,1);
    box(ctx, "#342029", 12,-22,2,2);
    shape(ctx, shadow, [-11,-23,-7,-23,-5,-20,-7,-14,-10,-10,-13,-13,-14,-18]);
    stroke(ctx, light, [-11,-20,-9,-21,-8,-18,-10,-16], 1);
    stroke(ctx, "#653c3c", [11,-13,13,-14,16,-14], 1.4);
    stroke(ctx, edge, [8,-7,11,-7,13,-8]);
    shape(ctx, mid, [-10,-6,-6,-7,-3,-5,1,-3,6,-3,3,1,-1,3,-7,3,-10,5]);
    stroke(ctx, light, [-10,2,-6,0,-3,-1], 1.5);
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
    if (id === "bulldog" && dogParts) {
      ctx.imageSmoothingEnabled=false;
      ctx.drawImage(dogParts,72,0,72,56,-41,-29,72,56);
    } else if (isDog(id)) dogHead(ctx, id, palette);
    else if (id === "guk") {
      if (gukParts) {
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(gukParts,68,0,68,102,-37,-30,68,102);
      } else {
        ctx.scale(.88,.90);
        gukHead(ctx, palette);
      }
    }
    else humanHead(ctx, id, palette, presentation);
    damageFace(ctx, id, damage);
    ctx.restore();
  }

  function standingPose(id, t, plan = {}) {
    const bob = Math.round(Math.sin(t * (id === "bulldog" ? 7 : 9)) * 1.6);
    const crouch = plan.crouch || 0;
    const lean = plan.lean || 0;
    const attack = plan.attack || 0;
    const ready = plan.ready || 0;
    const height = -(id === "doberman" ? 3 : 0);
    const close = plan.boxing ? 1 : 0;
    const chest = [lean * 14 + close*3, -66 + bob + 16 * crouch + height];
    const guk = id === "guk" && gukParts;
    const head = [chest[0] + (guk ? 5 : 5 + close*7) + lean * 10, chest[1] - 25 + crouch * 8 + close*2];
    const rearShoulder = [chest[0] + (guk ? 19 : -16 - close*2), chest[1] - 16];
    const frontShoulder = [chest[0] + (guk ? -21 : 11), chest[1] - 18];
    const frontGuard = [chest[0] + (guk ? 23 : 31) - 16 * (plan.cover || 0) + close*2, frontShoulder[1] - 14 + (id === "guk" ? 8 : 0) - close*6];
    const windup = [frontGuard[0] - 17 * ready, frontGuard[1] + (plan.type === "uppercut" ? 24 : 9) * ready];
    const extension = plan.contact || [frontShoulder[0] + (plan.reach || 52), frontShoulder[1] + (plan.targetY ?? -11)];
    let frontHand = tween(windup, extension, attack);
    if (plan.type === "hook") frontHand[1] -= Math.sin(attack * Math.PI) * 13;
    if (plan.type === "uppercut") frontHand[1] += Math.sin(attack * Math.PI) * 15;
    let rearHand = [chest[0] + (id === "guk" ? 27 : 20) - 16 * attack, chest[1] - 38 + 3 * crouch];
    const rearPunch = Boolean(close && (plan.type === 'cross' || plan.type === 'body' || plan.type === 'uppercut'));
    if (rearPunch) {
      const load = plan.type === 'uppercut' ? 29 : plan.type === 'body' ? 17 : 10;
      rearHand = tween([rearHand[0] - 25*ready,rearHand[1] + load*ready],extension,attack);
      if (plan.type === 'uppercut') rearHand[1] += 19*Math.sin(Math.PI*attack);
      frontHand = [frontGuard[0]-7*attack,frontGuard[1]-3*attack];
    }
    if (plan.grapple && plan.contact) {
      rearHand = tween(rearHand, [plan.contact[0]-5, plan.contact[1]+13], plan.grapple);
    }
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
      rearForward: rearPunch && attack>.18,
      rearElbow: rearPunch ? [mix(rearShoulder[0]-11,rearHand[0],.49),mix(rearShoulder[1]+25,rearHand[1],attack*.7)]
        : [rearShoulder[0] - 8 + attack * 6, rearShoulder[1] + 18],
      hip: [chest[0] * .52, chest[1] + 19],
      frontKnee: [18 + crouch * 12 + lean * 5, -26 + crouch * 8],
      rearKnee: [-14 + lean * 6, -24 - crouch * 5],
      frontFoot: [21 + (plan.step || 0), -(plan.toe || 0)],
      rearFoot: [-26 + (plan.trailing || 0), -1 - (plan.heel || 0)]
    };
  }

  function drawFighter(ctx, id, x, y, scale, facing, t, hp, plan = {}, fall = null, shadowY = y) {
    const p = PALETTES[id];
    const dog = isDog(id);
    const pose = standingPose(id, t, plan);
    const damage = Math.floor((100 - (hp ?? 100)) / 25);
    const fallen = fall?.land || 0;
    if (shadowY !== null) oval(ctx, "rgba(12,17,40,.35)", x - 16 * facing * fallen, shadowY + 1, (36 + 20 * fallen) * scale, (4 + 2 * fallen) * scale);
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
    if (!pose.rearForward) arm(ctx, pose.rearShoulder, pose.rearElbow, pose.rearHand, p, dog, true);
    trunk(ctx, id, pose.chest[0], pose.chest[1], pose.lean);
    head(ctx, id, pose, p, damage, plan.presentation);
    arm(ctx, pose.frontShoulder, pose.elbow, pose.frontHand, p, dog, false);
    if (pose.rearForward) arm(ctx, pose.rearShoulder, pose.rearElbow, pose.rearHand, p, dog, false);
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

  function boutBackdrop(ctx, pan, introduction, cheer=0, reactionAge) {
    if (!background) background = buildRoom();
    const offset = Math.round(pan * .48);
    box(ctx, '#221520', 0, 0, W, H);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(background, -11 + offset, -8);
    const spill = ctx.createLinearGradient(0, 31, 0, 169);
    spill.addColorStop(0, 'rgba(24,13,28,.32)');
    spill.addColorStop(.60, 'rgba(24,13,28,.77)');
    spill.addColorStop(1, 'rgba(28,18,30,.63)');
    box(ctx, spill, 0, 0, W, 172);
    ctx.restore();
    const steps = 192 + offset;
    const shade = introduction ? '#352338' : '#2c2434';
    const lit = introduction ? '#64404d' : '#574252';
    shape(ctx, shade, [steps-16,54, steps+16,54, steps+33,158, steps-33,158]);
    for (let y=61; y<155; y+=6) {
      const spread = 18 + (y-61)*.15;
      box(ctx, lit, steps-spread, y, 2*spread, 1);
    }
    const crowd = rand(60291);
    const coats = ['#604037','#583447','#393950','#4a454b','#79523e'];
    const faces = ['#765243','#ad7258','#59414a','#9a7958'];
    for (let row=0; row<5; row++) {
      for (let index=0; index<30; index++) {
        const x = index*15 - 33 + offset + row%2*6 + Math.floor(crowd()*7);
        const y = 55 + row*18 + Math.floor(crowd()*9);
        const pick = crowd(), wide = pick > .49 ? 5 : 4;
        if (Math.abs(x-steps)<(17+row*4) || (x>15+offset && x<80+offset && row<4)) continue;
        const skin = faces[(index*3+row)%faces.length];
        const sleeve = coats[(index+row)%coats.length];
        shape(ctx, '#291c2a', [x-7,y+16,x-6,y+7,x-wide,y+5,x-3,y+1,x+3,y+1,x+wide,y+6,x+6,y+8,x+8,y+16]);
        shape(ctx, sleeve, [x-6,y+16,x-5,y+9,x-2,y+5,x+2,y+5,x+wide,y+9,x+5,y+16]);
        shape(ctx, skin, [x-3,y+5,x-4,y,x-2,y-2,x+2,y-2,x+4,y,x+3,y+4,x+1,y+6,x-1,y+6]);
        const hair = pick>.72 ? '#886241' : '#2d222b';
        box(ctx,hair,x-2,y-3,4,2);
        box(ctx,hair,x-3,y-2,2,2);
        if (row > 1) {
          box(ctx,'#39303c',x+1,y+1,2,1);
          box(ctx,'#bd8a68',x-2,y+1,1,2);
          stroke(ctx,'#42303a',[x-4,y+11,x-2,y+8,x,y+9]);
        }
        const delay=(index%5)*.014+(4-row)*.014;
        const lift=reactionAge===undefined ? cheer : cheer*pulse(reactionAge-delay,0,.105,.42);
        if (lift>.06 && pick>.36+row*.025) {
          for (const side of [-1,1]) {
            const elbow=[x+side*(5+2*lift),y+8-8*lift];
            const hand=[x+side*(6+2*lift),y+5-16*lift];
            stroke(ctx,sleeve,[x+side*3,y+9,...elbow],3);
            stroke(ctx,skin,[...elbow,...hand],2);
            box(ctx,skin,hand[0]-1,hand[1]-1,3,2);
          }
        } else if (pick>.82) {
          stroke(ctx,skin,[x+5,y+13,x+8,y+7,x+7,y+3],2);
        }
      }
    }
    const post = Math.round(191 + pan);
    shape(ctx, '#283859', [-4,160,post,140,388,158,388,216,-4,216]);
    shape(ctx, '#36496b', [-4,176,post,147,388,173,388,216,-4,216]);
    const canvasGrain = rand(590);
    for (let i=0;i<470;i++) {
      const x=canvasGrain()*W, y=152+canvasGrain()*64;
      if (y<152+Math.abs(x-post)*.105) continue;
      box(ctx,i%3 ? '#3d5175' : '#2e4064',x,y,1+canvasGrain()*3,1);
    }
    const ropeColors = [['#a13f52','#eb8071'], ['#af968c','#ead1aa'], ['#af968c','#ead1aa']];
    for(let i=2;i>=0;i--) {
      const y=108+i*17;
      const line=[-6,y+12,post,y,390,y+13];
      stroke(ctx, '#281e2a',line,5);
      stroke(ctx, ropeColors[i][0],line,3);
      stroke(ctx, ropeColors[i][1],line.map((v,k)=>k%2?v-1:v));
    }
    ringPost(ctx,post-5,94,['#35303c','#66606a','#aaa2aa','#e3cbbb']);
    const nearRed = -32 - pan*1.35;
    const nearBlue = 416 - pan*1.35;
    if (nearRed > -12) ringPost(ctx,nearRed,105,PALETTES.guk.gear);
    if (nearBlue < 396) ringPost(ctx,nearBlue,105,PALETTES.efim.gear);
    for (const y of [106,123,140]) box(ctx,'#c7a6a0',post-8,y,9,3);
  }

  function boutName(ctx, id, x, y) {
    const red = id === 'guk';
    box(ctx, '#211723', x - 57, y, 114, 18);
    box(ctx, red ? '#a95947' : '#6e81aa', x - 57,y,3,18);
    box(ctx, red ? '#57303a' : '#36435c', x-54,y+1,110,16);
    title(ctx, NAMES[id], x+1,y+12,8,'#f8e6cc');
  }

  function presentingArm(ctx, shoulder, side, lift, p, suit) {
    const elbow = [shoulder[0]+side*7, mix(shoulder[1]+24, shoulder[1]-25, lift)];
    const fist = [shoulder[0]+side*7, mix(shoulder[1]+46, shoulder[1]-47, lift)];
    arm(ctx,shoulder,elbow,fist,p,suit,false);
  }

  function frontalGuk(ctx) {
    const [dark, base, mid, light] = PALETTES.guk.skin;
    shape(ctx, dark, [-30,45,-29,26,-32,7,-34,-10,-30,-24,-19,-29,-12,-32,-11,-42,10,-42,14,-32,21,-29,31,-24,36,-13,31,9,28,21,30,45], INK, 1.6);
    shape(ctx, base, [-26,23,-25,11,-29,-6,-29,-18,-22,-24,-13,-26,-8,-33,7,-34,11,-27,20,-25,29,-20,30,-13,26,2,23,15,23,28]);
    shape(ctx, mid, [-26,-15,-19,-22,-9,-23,-4,-27,6,-27,13,-24,23,-21,27,-16,25,-8,17,-4,5,-4,0,-8,-4,-4,-18,-5,-25,-10]);
    shape(ctx, mid, [-21,2,-14,0,-9,4,-3,3,3,5,9,2,19,3,21,12,17,20,7,23,-3,21,-15,22,-20,15]);
    stroke(ctx,light,[-25,-15,-20,-20,-12,-21,-7,-24],2);
    stroke(ctx,light,[8,-24,16,-22,23,-18],1.6);
    stroke(ctx,dark,[0,-17,0,-8,-2,-2,1,3,-1,12,-2,18],1.2);
    stroke(ctx,dark,[-23,-8,-16,-4,-7,-5,-2,-8,6,-5,16,-3,23,-7],2);
    shape(ctx,'#ae2536',[-29,30,-16,27,17,27,29,30,31,57,7,57,0,49,-6,57,-31,57],INK,1.7);
    shape(ctx,'#661d30',[-13,35,-6,39,0,47,5,41,12,35,20,37,15,43,9,55,3,53,0,48,-5,55,-12,56,-17,38]);
    shape(ctx,'#d74844',[-29,35,-23,34,-18,38,-20,54,-28,55]);
    shape(ctx,'#e7d0ac',[-30,25,-20,24,19,24,29,26,29,33,18,34,-18,34,-29,32]);
    for(let x=-25;x<30;x+=4) box(ctx,'#b19b99',x,27,1,5);
    stroke(ctx,'#e7d0ac',[-27,36,-28,55],2);
    stroke(ctx,'#b59692',[-23,36,-24,55],2);
    stroke(ctx,'#e7d0ac',[25,36,26,55],2);
    stroke(ctx,'#b59692',[21,36,22,55],2);
    ctx.save();
    ctx.translate(0,-1);
    ctx.scale(1.05,1.05);
    tattooPortrait(ctx);
    ctx.restore();
    shape(ctx,dark,[-12,-33,-17,-42,-17,-54,-15,-63,-9,-68,-1,-70,8,-69,15,-64,17,-56,16,-44,12,-35,7,-31,-5,-31],INK,1.7);
    shape(ctx,base,[-15,-61,-12,-65,-6,-68,7,-67,12,-63,14,-55,12,-47,8,-44,9,-38,4,-33,-5,-33,-11,-38,-14,-47]);
    shape(ctx,mid,[-12,-60,-8,-64,-2,-66,6,-66,11,-62,12,-55,8,-53,3,-54,-2,-51,-7,-54,-11,-51]);
    shape(ctx,mid,[-11,-47,-7,-49,-3,-47,-5,-43,-8,-41,-6,-37,-3,-34,-7,-35,-11,-41]);
    shape(ctx,mid,[3,-50,8,-48,11,-49,10,-44,6,-43,7,-38,3,-35,0,-34,-2,-37,0,-40,-3,-43]);
    stroke(ctx,light,[-10,-61,-7,-64,-1,-65,4,-64],1.8);
    stroke(ctx,'#4e2830',[-12,-52,-8,-54,-4,-52,-1,-51,3,-53,8,-54,12,-52],1.6);
    box(ctx,'#ffe0ab',-9,-51,4,1);
    box(ctx,'#ffe0ab',5,-51,4,1);
    box(ctx,'#32222a',-7,-51,1,2);
    box(ctx,'#32222a',6,-51,1,2);
    stroke(ctx,dark,[-1,-50,-3,-43,0,-41,4,-43]);
    stroke(ctx,'#663838',[-6,-38,-2,-39,3,-39,7,-38]);
  }

  function frontBulldog(ctx) {
    shape(ctx,'#302833',[-32,51,-34,14,-34,-12,-28,-23,-14,-30,14,-30,29,-23,34,-12,34,14,32,51],INK,2);
    shape(ctx,'#4d404e',[-30,-14,-23,-21,-13,-25,-10,-16,-6,-2,-7,43,-25,42,-25,19]);
    shape(ctx,'#3b3749',[9,-22,18,-23,28,-17,29,-5,27,22,26,44,8,47,5,4]);
    stroke(ctx,'#c1aba0',[-13,-28,0,-18,13,-28],2);
    stroke(ctx,'#aa8a83',[0,-18,0,47],1.7);
    stroke(ctx,'#201e2b',[-24,32,-14,21,-10,21],2);
    stroke(ctx,'#201e2b',[23,32,13,21,9,21],2);
    shape(ctx,'#674031',[-28,-47,-31,-60,-26,-69,-19,-69,-13,-64,0,-68,13,-65,20,-70,27,-68,30,-61,27,-47,25,-38,18,-28,8,-24,-8,-24,-20,-29,-26,-36],INK,2);
    shape(ctx,'#b78356',[-24,-53,-22,-60,-13,-60,-10,-63,0,-65,10,-63,13,-60,23,-61,24,-55,21,-48,16,-43,14,-47,8,-49,2,-45,-6,-47,-11,-49,-16,-44,-21,-47]);
    shape(ctx,'#e3b485',[-22,-44,-15,-48,-8,-46,0,-42,8,-47,16,-47,22,-42,24,-35,20,-30,13,-29,5,-33,-4,-33,-11,-29,-18,-29,-23,-33], '#7a493a',1.2);
    shape(ctx,'#30222a',[-8,-46,-3,-49,4,-49,8,-46,6,-42,1,-39,-5,-41]);
    stroke(ctx,'#6a413a',[-21,-52,-15,-54,-10,-51,0,-53,10,-51,15,-54,21,-51],2);
    box(ctx,'#f3d9aa',-17,-51,5,2);
    box(ctx,'#f3d9aa',12,-51,5,2);
    box(ctx,'#241925',-14,-51,2,2);
    box(ctx,'#241925',13,-51,2,2);
    stroke(ctx,'#563437',[-15,-34,-10,-35,-6,-33,0,-34,6,-33,12,-35,17,-34],2);
    box(ctx,'#ede0b7',-15,-35,3,4);
    box(ctx,'#ede0b7',13,-35,3,4);
  }

  const GUK_SALUTE = [
    { sourceX: 0 },
    { sourceX: 120 },
    { sourceX: 240 },
  ];

  function gukSalute(lift) {
    return GUK_SALUTE[lift < .23 ? 0 : lift < .77 ? 1 : 2];
  }

  function boutPortrait(ctx, id, x, lift, top = 43) {
    const suit = id === 'bulldog';
    if (!suit && frontGuk) {
      ctx.imageSmoothingEnabled=false;
      ctx.drawImage(frontGuk,gukSalute(lift).sourceX,0,120,180,Math.round(x)-60,top,120,180);
      return;
    }
    if (suit && frontDog) {
      const raised = lift>.64;
      ctx.imageSmoothingEnabled=false;
      ctx.drawImage(frontDog,raised ? 116 : 0,0,116,116,Math.round(x)-64,top+(raised ? 22 : 28),128,128);
      return;
    }
    ctx.save();
    ctx.translate(Math.round(x),top+95);
    ctx.scale(1.13,1.13);
    presentingArm(ctx,[-29,-16],-1,suit ? 0 : lift,PALETTES[id],suit);
    presentingArm(ctx,[29,-16],1,suit ? lift : 0,PALETTES[id],suit);
    if (suit) frontBulldog(ctx);
    else frontalGuk(ctx);
    ctx.restore();
  }

  function revealRecord(ctx, id, age, x) {
    const record = id === 'guk'
      ? [['БОЁВ','112'],['ПОБЕД','107'],['ПОРАЖЕНИЙ','5'],['СТИЛЬ','ПАНЧЕР']]
      : [['БОЁВ','34'],['ПОБЕД','29'],['ПОРАЖЕНИЙ','5'],['СТИЛЬ','НАПОР']];
    if (age < 0) return;
    box(ctx,'#211925e8',x-6,43,123,72);
    box(ctx,id==='guk' ? '#b45653' : '#7485ad',x-6,43,2,72);
    title(ctx,'ПОСЛУЖНОЙ СПИСОК',x+2,55,7,'#c7a6a2','#1d1322','left');
    for(let row=0;row<record.length;row++) {
      const step=age-row*.13;
      if (step < 0) continue;
      const [label,value]=record[row];
      title(ctx,label,x+2,69+row*12,8,'#f4dec6','#1d1322','left');
      if (step>.065) title(ctx,value,x+109,69+row*12,8,'#ffd37f','#1d1322','right');
    }
  }

  function intro(ctx, frame) {
    const { moments, ringIntro } = window.Level3Chart;
    const time=frame.time;
    const ease=(from,to)=>smooth((time-from)/(to-from));
    if (time<ringIntro.guk.record) {
      const travel=ease(ringIntro.pan,ringIntro.guk.record-.09);
      const push=ease(ringIntro.push,ringIntro.guk.record);
      const focusX=mix(W/2,267,travel);
      const focusY=H/2-4*push;
      const zoom=1+.09*travel+.29*push;
      ctx.save();
      ctx.translate(W/2,H/2);
      ctx.scale(zoom,zoom);
      ctx.translate(-focusX,-focusY);
      window.Level3RunnerView.drawArenaBreach(ctx,time,moments,frame.results.wall==='miss',false);
      ctx.restore();
      return;
    }
    drawRingIntroduction(ctx,frame);
    ringFightTitle(ctx,time,ringIntro.gong);
  }

  function drawRingIntroduction(ctx,frame) {
    const { ringIntro }=window.Level3Chart;
    const time=frame.time;
    const ease=(from,to)=>smooth((time-from)/(to-from));
    ctx.save();
    const slide=ease(ringIntro.cross,ringIntro.bulldog.record+.06);
    const turn=ease(ringIntro.approach+.09,ringIntro.approach+.34);
    const centre=ease(ringIntro.approach-.15,ringIntro.approach+.36);
    const walk=ease(ringIntro.approach+.34,ringIntro.ready);
    const applause=Math.max(...[ringIntro.guk,ringIntro.bulldog].map(({salute})=>pulse(time,salute-.09,salute+.13,salute+.64)));
    boutBackdrop(ctx,mix(-38,38,slide)*(1-centre),false,applause);
    box(ctx,'#231a29',0,184,W,32);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0,0,W,184);
    ctx.clip();

    const gukX=mix(W/2-216*slide,42,centre);
    const dogX=mix(W/2+216*(1-slide),342,centre);
    const fighters=[
      { id:'guk',x:mix(gukX,boutX(122,BOUT_SCALE),walk),facing:1,hp:frame.gukHP },
      { id:'bulldog',x:mix(dogX,boutX(262,BOUT_SCALE),walk),facing:-1,hp:100 },
    ];
    startReferee(ctx,time,ringIntro);
    for (const fighter of fighters) {
      const cue=ringIntro[fighter.id];
      const lift=ease(cue.salute-.30,cue.salute+.035)*(1-ease(cue.lower,cue.lower+.25));
      ctx.save();
      ctx.translate(fighter.x,0);
      if (turn>=.5) {
        const sway=Math.sin(walk*Math.PI*4)*Math.sin(walk*Math.PI);
        if (boutSheets[fighter.id]) {
          drawBoutSprite(ctx,{...fighter,x:0,key:'guard',y:RING_WAIST-3*Math.abs(sway),
            tilt:.045*sway,scale:BOUT_SCALE});
        } else {
          drawFighter(ctx,fighter.id,0,219,1.04,fighter.facing,time,fighter.hp,{boxing:true},null,null);
        }
      } else {
        // Match the head height of the profile cel before switching out of the portrait.
        ctx.translate(0,RING_WAIST);
        ctx.scale(1,1+.10*ease(ringIntro.approach-.15,ringIntro.approach+.215));
        ctx.translate(0,-RING_WAIST);
        boutPortrait(ctx,fighter.id,0,lift);
      }
      ctx.restore();
    }
    ctx.restore();
    const records=[
      ['guk',23,1-ease(ringIntro.cross-.09,ringIntro.cross+.16)],
      ['bulldog',242,1-ease(ringIntro.approach-.09,ringIntro.approach+.14)],
    ];
    for (const [id,x,visibility] of records) {
      ctx.globalAlpha=visibility;
      revealRecord(ctx,id,time-ringIntro[id].record,x);
    }
    ctx.globalAlpha=1-ease(ringIntro.approach,ringIntro.ready);
    boutName(ctx,'guk',67,13);
    boutName(ctx,'bulldog',317,13);
    ctx.restore();
  }

  function startReferee(ctx,time,{approach,ready,gong}) {
    if (time<approach+.27 || time>gong+.42) return;
    const arrival=smooth((time-approach-.27)/(ready-approach-.27));
    const exit=smooth((time-gong-.035)/.385);
    const up=smooth((time-ready)/(gong-ready-.05));
    const chop=smooth((time-gong+.05)/.11);
    const x=mix(309,W/2,arrival)+exit*124;
    const stride=Math.sin(arrival*3*Math.PI+exit*3*Math.PI);
    const y=206-4*arrival+3*stride;
    let cel=refereeStep(stride);
    if (time>=ready && time<gong-.05) cel=REFEREE.raise+Math.round(up*7);
    else if (time>=gong-.05 && time<=gong+.15) cel=REFEREE.chop+Math.round(chop*4);
    drawReferee(ctx,x,y,cel);
  }

  function ringFightTitle(ctx,time,gong) {
    if (time<gong || time>=gong+.22) return;
    ctx.save();
    ctx.globalAlpha=1-smooth((time-gong-.14)/.08);
    title(ctx,'FIGHT!',W/2,33,24,'#ffd693','#3b2330');
    ctx.restore();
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

  function defensivePose(response, effort) {
    switch (response) {
      case "parry": return { lean: .17 * effort, cover: effort, headTilt: -.12 * effort };
      case "pull": return { lean: -1.05 * effort, headTilt: -.30 * effort, heel: 3 * effort };
      case "prop":
      case "combo":
      case "finish":
      case "duck": return { lean: .24 * effort, crouch: 1.28 * effort, cover: .46 * effort };
      default: return { lean: -.48 * effort, crouch: .49 * effort, headTilt: .20 * effort };
    }
  }

  const standardResponse = { uppercut: "pull", hook: "duck", body: "pull", cross: "parry" };

  function ringSwing(impact, lead = .25) {
    return smooth((impact + lead) / lead) * (1 - smooth((impact - .115) / .205));
  }

  function motionSections(frame, opponent) {
    const time = frame.time;
    const last = frame.last;
    const current = frame.event;
    const cueInProgress = current && time >= current.start && time <= current.end;
    const recovery = last?.event.section === opponent && time < last.at + .58;
    const event = cueInProgress ? current : recovery ? last.event : current;
    if (frame.knockout && frame.knockout.event !== event) return { left: {}, right: {} };
    if (!event || time < event.start - .09 || time > event.hit + .58) return { left: {}, right: {} };
    const hit = event.hit;
    const result = frame.results[event.id];
    const watchLead = event.defenseOnly || event.afterDefense ? .32 : .35;
    const press = frame.inputs[event.id] ?? (frame.mode === 'watch' ? hit - watchLead : Infinity);
    const successful = press <= time;
    const attackType = event.attack;
    const response = event.response || standardResponse[attackType] || "slip";
    if (event.defenseOnly) {
      const impact = time - hit;
      const recoil = successful ? 0 : pulse(impact, 0, .11, .33);
      const effort = successful ? 1 - smooth((impact - .13) / .18) : 0;
      const defense = defensivePose(response === 'slip' ? 'pull' : response, effort);
      return {
        left: { ...defense, lean: defense.lean - recoil*.88 },
        right: offensivePose(attackType, pulse(impact, -.51, -.31, -.12), ringSwing(impact)),
        impact, successful, type: attackType, attackType, event, response,
        trigger: result === 'miss', defenseOnly: true, evading: successful && impact < .22,
      };
    }
    if (event.afterDefense) {
      const impact = time - hit;
      const retaliating = !successful && event.final
        && (frame.results[event.afterDefense] !== 'success' || time >= event.inputEnd);
      const opponentEvading = successful && impact >= -.145 && impact < .27 ? event.opponentEvades : null;
      const launch = Math.max(press,hit-.25);
      const attack = successful ? ringSwing(impact,hit-launch) : 0;
      const ready = successful && impact < 0 ? 1 - attack : 0;
      return {
        left: offensivePose(event.counter,ready,attack,event.final),
        right: offensivePose(attackType,retaliating ? pulse(impact,-.46,-.30,-.10) : 0,
          retaliating ? ringSwing(impact) : 0,event.final),
        impact, successful, type: successful ? event.counter : attackType, attackType, event, response,
        final: event.final, trigger: result === 'success' || result === 'miss', opponentEvading,
      };
    }
    const anticipation = pulse(time, event.start - .09, hit - .25, hit - .065);
    const strikeAt = successful ? hit - .061 : hit;
    const attack = pulse(time, strikeAt - .11, strikeAt, hit + (successful ? .12 : .24));
    const counterLead = response === "parry" ? .052 : response === "duck" ? .080 : .135;
    const replyStart = Math.max(press, hit - counterLead);
    const reply = successful ? (time < hit ? smooth((time-replyStart)/(hit-replyStart))
      : 1-smooth((time-hit-.039)/.221)) : 0;
    const settle = successful ? smooth((time - press) / .084) : 0;
    const dodge = settle * (1 - smooth((time - hit + .05) / .16));
    const reaction = pulse(time, hit - .001, hit + .062, hit + (event.final ? .32 : .28));
    const defense = defensivePose(response, dodge);
    let left = offensivePose(event.counter, 0, reply, event.final);
    left = { ...left, ...defense, crouch: (defense.crouch || 0) * (1 - reply), lean: left.lean + (defense.lean || 0) * (1 - reply) };
    let right = offensivePose(attackType, anticipation, attack, event.final);
    if (reaction > 0) {
      const target = successful ? event.counter : attackType;
      const body = target === "body";
      const react = {
        lean: (body ? .51 : -.84) * reaction,
        crouch: (body ? .64 : .14) * reaction,
        headTilt: (body ? .18 : -.45) * reaction,
        cover: body ? .5 : 0
      };
      if (successful) right = { ...right, ...react, attack: right.attack * (1 - reaction) };
      else left = { ...left, ...react };
    }
    return {
      left, right, impact: time - hit, final: event.final, successful,
      type: successful ? event.counter : attackType, attackType, event, trigger: !!result,
      response, parried: successful && response === "parry" && time < hit,
    };
  }

  function footwork(time, entry) {
    const age = time - entry;
    const front = pulse(age, .06, .23, .42);
    const back = pulse(age, .32, .49, .72);
    const distance = 9;
    return {
      x: distance * (smooth((age - .06) / .36) + smooth((age - .32) / .40) - 2) / 2,
      step: distance * front,
      trailing: distance * (back - front) * .65,
      toe: 5 * front,
      heel: 4 * back,
      lean: .16 * (front + back),
    };
  }

  function faceContact(id, x, scale, facing, t, plan, attack, floor = FLOOR) {
    const pose = standingPose(id, t, plan);
    if (attack === "body") return [x + facing * scale * (pose.chest[0] + 11), floor + scale * (pose.chest[1] - 3)];
    const muzzle = id === "bulldog" ? (dogParts ? 15 : 24) : id === "doberman" ? 26 : gukParts && id === "guk" ? 11 : 15;
    const high = attack === "nose" || attack === "cross";
    const relativeY = gukParts && id === "guk" ? (high ? -10 : -5) : (high ? -17 : -9);
    const offsetX = muzzle * Math.cos(pose.headTilt) - relativeY * Math.sin(pose.headTilt);
    const offsetY = muzzle * Math.sin(pose.headTilt) + relativeY * Math.cos(pose.headTilt);
    return [x + facing * scale * (pose.head[0] + offsetX), floor + scale * (pose.head[1] + offsetY)];
  }

  function attachContact(plan, contact, x, scale, facing, floor = FLOOR) {
    return { ...plan, contact: [(contact[0] - x) / (scale * facing) - 10, (contact[1] - floor) / scale] };
  }

  const fallKeys = [
    { at: 0, angle: -.04, drop: 0, shift: -2, land: 0, crouch: .08, lean: -.75, headTilt: -.45, step: 4, heel: 2, cover: .6 },
    { at: .13, angle: -.22, drop: -3, shift: -8, land: .12, crouch: .18, lean: -.94, headTilt: -.26, step: 2, toe: 9, heel: 4, cover: .32 },
    { at: .28, angle: -.53, drop: 3, shift: -16, land: .3, crouch: .16, lean: -.73, headTilt: -.15, step: 4, toe: 15, trailing: -4, heel: 5 },
    { at: .43, angle: -.86, drop: 15, shift: -27, land: .5, crouch: .24, lean: -.44, headTilt: .09, toe: 19, trailing: -6, heel: 8 },
    { at: .59, angle: -1.16, drop: 22, shift: -35, land: .72, crouch: .42, lean: -.29, headTilt: .24, toe: 17, trailing: 4, heel: 11 },
    { at: .75, angle: -1.46, drop: 30, shift: -39, land: .95, crouch: .36, lean: -.12, headTilt: .31, toe: 11, trailing: 8, heel: 17 },
    { at: .90, angle: -1.57, drop: 40, shift: -41, land: 1, crouch: .31, lean: -.05, headTilt: .32, toe: 10, trailing: 4, heel: 17 },
  ];

  function knockoutPose(progress) {
    return fallKeys.findLast(key => key.at <= progress) || fallKeys[0];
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

  function bloodBurst(ctx,x,y,age,direction,heavy=false) {
    const lifetime=heavy ? .74 : .53;
    if (age<0 || age>lifetime) return;
    ctx.save();
    ctx.globalAlpha=1-smooth((age-lifetime*.51)/(lifetime*.49));
    for(let i=0;i<(heavy ? 46 : 24);i++){
      const speed=56+(i*29)%(heavy ? 158 : 111), lift=43+(i*37)%(heavy ? 153 : 87);
      const path=(.8+(i%3)*.10)*age;
      const dx=direction*(i%4+speed*path), dy=(i%5-2)+path*(-lift+330*path);
      const colors=['#ff8173','#e53b4e','#a21832','#74152c'];
      box(ctx,colors[i%4],x+dx,y+dy,i%3 ? 2 : 3,i%4 ? 2 : 3);
      if (age<.24 && i%4===0) stroke(ctx,'#b52138',[x+dx-direction*(heavy ? 11 : 6),y+dy+2,x+dx,y+dy],1);
    }
    ctx.restore();
  }

  function bloodStain(ctx,x,y,spread) {
    oval(ctx,'#471628',x,y,spread,2+spread*.075);
    stroke(ctx,'#841c36',[x-spread*.76,y-1,x-spread*.23,y-2,x+spread*.49,y]);
    for(let i=0;i<9;i++) {
      const offset=(i%2 ? -1 : 1)*spread*(.43+.097*i);
      box(ctx,i%3 ? '#66203a' : '#a02c43',x+offset,y-3+i%6,2+i%2,1+i%3);
    }
  }

  function settledBlood(ctx,x,y,contact,now,direction) {
    const age=now-contact.at;
    if (age<.23) return;
    const noise=rand(Math.round(contact.at*1000));
    const heavy=contact.event.final;
    const near=heavy ? 26 : 15;
    for(let i=0;i<(heavy ? 24 : 13);i++) {
      const p=noise(), drift=noise(), depth=noise();
      if (age<.23+p*.19) continue;
      const dx=direction*(near+(heavy ? 53 : 33)*p)-direction*(1-p)*11;
      const px=x+dx, py=y+(depth-.5)*(heavy ? 22 : 14)+p*3;
      const size=drift*(heavy ? 6 : 4);
      if (size>2) oval(ctx,'#54172dbd',px,py,size,1+size*.23);
      box(ctx,i%3 ? '#7a243c' : '#a03648',px,py-1,1+size*.7,1);
      if (size>2) box(ctx,'#b74550',px+direction,py-1,1,1);
    }
    if (age>.36) bloodStain(ctx,x+direction*near,y+2,heavy ? 17 : 6);
  }

  function ringGroundBlood(ctx,frame,pan) {
    for (const contact of window.Level3Chart.boxingContacts(frame,'bulldog')) {
      const landed=contact.result==='success';
      const body=(landed ? contact.event.counter : contact.event.attack)==='body';
      const x=(landed ? 225 : 156)+(body ? landed ? 15 : -15 : 0)+pan;
      settledBlood(ctx,x,173,contact,frame.time,landed ? 1 : -1);
    }
  }

  function clubGroundBlood(ctx,frame,camera) {
    const {boxingContacts,clubRoute,clubMoments}=window.Level3Chart;
    for (const contact of boxingContacts(frame,'doberman')) {
      const { event,result,at }=contact;
      const landed=result==='success';
      const rear=event.clubFoe==='rear';
      const tv=landed && event.response==='throw';
      const x=tv ? 822 : clubRoute(event.hit,false).x+(landed ? rear ? -23 : 48 : rear ? -13 : 13);
      const direction=(landed!==rear) && !tv ? 1 : -1;
      settledBlood(ctx,x-camera,191,contact,frame.time,direction);
      if (!tv && frame.time>at+.38) {
        const px=x-camera+20*direction, py=195;
        shape(ctx,'#2f1029',[px-11,py,px-6,py-2,px+2,py-3,px+10,py-1,px+15,py+1,px+7,py+3,px-2,py+4,px-9,py+2]);
        stroke(ctx,'#7c1c37',[px-7,py,px-2,py-2,px+5,py-1,px+9,py]);
        stroke(ctx,'#c14955',[px-4,py-1,px,py-1,px+3,py]);
        box(ctx,'#9b324a',px+direction*15,py-2,4,1);
      }
      if (tv && frame.time>at+clubMoments.tvBlast-clubMoments.tvImpact) {
        bloodStain(ctx,842-camera,197,31);
      }
    }
  }

  function clubBlast(ctx,x,y,age) {
    if (age<0 || age>.40) return;
    const ring=smooth(age/.28);
    ctx.save();
    ctx.globalAlpha=1-ring*.78;
    if (age<.10) {
      oval(ctx,age<.035 ? '#fff1be' : '#f5ae50',x,y,14+ring*34,10+ring*22);
      oval(ctx,'#fff0c1',x-11,y+3,10+ring*10,8);
    }
    for(let i=0;i<24;i++){
      const step=2*Math.PI*i/24, speed=62+(i*43)%138;
      const sx=x+Math.cos(step)*speed*age, sy=y+Math.sin(step)*speed*age+170*age*age;
      if (i%2) {
        stroke(ctx,i%3 ? '#ffe19f' : '#ef7a40',[sx,sy,sx-7*Math.cos(step),sy-7*Math.sin(step)],2);
      } else {
        shape(ctx,i%4 ? '#96b5bc' : '#3a233f',[sx-2,sy,sx+3,sy-2,sx+3,sy+3]);
      }
    }
    ctx.restore();
  }

  function finishMark(ctx, elapsed) {
    if (elapsed <= .25) return;
    const entry = smooth((elapsed - .25) / .16);
    ctx.globalAlpha = entry;
    title(ctx, "K.O.", 192, 49 - 6 * entry, 21, "#ffce62", "#772c41");
    ctx.globalAlpha = 1;
  }

  let clubWall;
  const CLUB_FACADE_X=104;

  function clubSign(ctx,name,x,y,width,color) {
    box(ctx,'#181725',x,y,width,20);
    box(ctx,color,x+2,y+2,width-4,1);
    box(ctx,'#48304a',x+2,y+17,width-4,2);
    title(ctx,name,x+width/2,y+13,8,color,'#130f20');
  }

  function buildClubWall() {
    const surface=document.createElement('canvas');
    surface.width=1110;
    surface.height=H;
    const ctx=surface.getContext('2d');
    ctx.imageSmoothingEnabled=false;
    const noise=venueWall(ctx,surface.width,131);
    box(ctx,'#343045',0,131,surface.width,H-131);
    box(ctx,'#342c43',0,151,surface.width,H-151);
    stroke(ctx,'#645068',[0,146,1109,146]);
    for(let i=0;i<680;i++) {
      const x=noise()*surface.width,y=132+noise()*84;
      box(ctx,i%4 ? '#483850' : '#65516a',x,y,1+noise()*6,1);
    }
    if (clubFacade) {
      ctx.drawImage(clubFacade,0,132,177,84,0,132,137,84);
      const shade=ctx.createLinearGradient(36,0,162,0);
      shade.addColorStop(0,'#2c243dbb');
      shade.addColorStop(1,'#2c243d00');
      box(ctx,shade,0,132,163,84);
      ctx.save();
      ctx.beginPath();
      ctx.rect(126,0,984,H);
      ctx.clip();
      ctx.drawImage(clubFacade,CLUB_FACADE_X,0);
      ctx.restore();
    }
    shape(ctx,'#211926',[124,0,136,0,135,145,124,151],INK,1.3);
    stroke(ctx,'#6a4e55',[130,1,130,141,125,147],2);
    stroke(ctx,'#8a6e78',[119,153,149,147],1.3);
    box(ctx,'#493441',90,75,37,55);
    stroke(ctx,'#8c6260',[93,126,93,76,125,76],1);
    box(ctx,'#be815c',120,108,3,2);
    lamp(ctx,108,29);
    clubSign(ctx,'БОКС-КЛУБ',257,24,106,'#ffc399');
    clubSign(ctx,'СЛУЖЕБНЫЙ ВХОД',639,20,131,'#c7a6eb');
    clubSign(ctx,'ЗАЛ 02',768,27,64,'#b1e5d0');

    // The near red corner establishes where Guk clears the ropes.
    shape(ctx,'#354874',[0,151,72,151,96,164,0,164],'#8692b2',1.2);
    shape(ctx,'#263455',[0,164,96,164,96,187,0,187],INK,1.3);
    stroke(ctx,'#657aa0',[0,165,94,165],2);
    for(let x=5;x<95;x+=10) stroke(ctx,'#303e61',[x,168,x,186]);
    for(const [index,y] of [109,124,139].entries()) {
      stroke(ctx,'#301e31',[0,y,82,y+6],5);
      stroke(ctx,index ? '#c1a699' : '#af4858',[0,y,82,y+6],3);
      stroke(ctx,index ? '#efcfb3' : '#f09381',[0,y-1,82,y+5]);
    }
    ringPost(ctx,82,107,PALETTES.guk.gear);
    return surface;
  }

  function clubProp(ctx,cel,x,y,twist=0,lit=false) {
    if (!clubSheets.props) return;
    ctx.save();
    ctx.imageSmoothingEnabled=false;
    ctx.translate(Math.round(x),Math.round(y));
    if (twist) ctx.rotate(twist);
    if (lit) ctx.filter='brightness(1.38)';
    const chair=cel>=2;
    ctx.drawImage(clubSheets.props,cel%2*144,Math.floor(cel/2)*124,144,124,-63,chair ? -84 : -102,144,124);
    ctx.restore();
  }

  const CLUB_WALK=[1,2,3,2];
  const CLUB_CEL={ width:144,height:124,foot:63,columns:4 };
  const GUK_STREET_WALK=[1,0,2,4,5,6];
  const CLUB_PAIR={ width:200,height:124,foot:54,columns:2 };

  function drawClubCel(ctx,id,cel,x,y,{facing=1,scale=1,ground=y,flat=false,hp=100,pitch=0}={}) {
    const sheet=clubSheets[id];
    if (!sheet) return;
    const {width,height,foot,columns}=id==='throw' ? CLUB_PAIR : CLUB_CEL;
    const lift=Math.max(0,ground-y);
    oval(ctx,id==='throw' ? '#1713238a' : '#17132372',Math.round(x)+(flat ? -6*facing : 0),ground+1,
      (id==='throw' ? 39 : flat ? 36 : 21)*scale,flat ? 3.8 : Math.max(.74,3.2-lift*.036));
    ctx.save();
    ctx.imageSmoothingEnabled=false;
    ctx.translate(Math.round(x),Math.round(y));
    ctx.scale(facing*scale,scale);
    if (pitch) {
      ctx.translate(0,-24);
      ctx.rotate(pitch);
      ctx.translate(0,24);
    }
    ctx.drawImage(sheet,cel%columns*width,Math.floor(cel/columns)*height,width,height,-foot,-102,width,height);
    if (hp<=75 && id==='guk' && cel<=3) {
      const [cheekX,cheekY]=[[7,-71],[15,-70],[9,-72],[14,-70]][cel];
      box(ctx,'#99505b',cheekX,cheekY,2,2);
      if (hp<=50) box(ctx,'#ad534a',cheekX+1,cheekY+3,1,2);
    }
    ctx.restore();
  }

  function clubEnemy(frame,id,moves,clubRoute) {
    const {time,results}=frame;
    const {clubMoments}=window.Level3Chart;
    const enter=move=>move.clubFoe==='rear' ? clubMoments.rearArrival
      : !move.clubFoe ? clubMoments.dobermanArrival-.25 : move.start-.70;
    const index=moves.findLastIndex((move,i)=>time>=(i ? moves[i-1].hit+.69 : enter(move)));
    if (index<0) return null;
    const event=moves[index];
    const previous=moves[index-1];
    const age=time-event.hit;
    const result=results[event.id];
    const rear=event.clubFoe==='rear';
    const side=rear ? -1 : 1;
    const reach=move=>clubRoute(move.hit,false).x+(move.clubFoe==='rear' ? -37 : move.response==='throw' ? 47 : 58);
    const target=reach(event);
    const approach=previous ? previous.hit+.69 : enter(event);
    const approachX=previous ? reach(previous)+(results[previous.id]==='success' ? (previous.defenseOnly ? 0 : 56) : 13)
      : target+side*(rear ? 118 : !event.clubFoe ? 152 : 189);
    const p=clamp((time-approach)/(event.hit-approach));
    const stride=smooth(p);
    let x=mix(approachX,target,stride);
    let floor=192-(previous ? 16*Math.sin(Math.PI*p) : (rear ? -13 : 33)*(1-stride));
    let ground=floor, facing=rear || previous && age<-.58 && approachX<target ? 1 : -1;
    const guard=Boolean(event.clubFoe);
    const throwMove=event.response==='throw';
    const finisher=event.final && result==='success';
    const hit=result==='success' && !event.defenseOnly && age>=0;
    const removed=hit && (guard || finisher);
    let visible=true;
    const walkFrame=CLUB_WALK[Math.floor(Math.abs(x)/9)%4];
    let cel=age<(rear ? -.16 : -.31) ? walkFrame : rear ? 11 : age<-.052 ? 4 : 5;
    if (event.defenseOnly && result==='success') cel=0;
    if (hit) {
      const travel=smooth(Math.max(0,age-.025)/(finisher ? .33 : .43));
      x=target+side*(finisher ? 91 : rear ? 25 : guard ? 111 : 56)*travel;
      const duration=finisher ? clubMoments.tvLanding : guard ? .40 : .29;
      const flight=clamp((age-.05)/(duration-.05));
      const height=finisher ? 41+17*smooth((age-.155)/.14) : rear ? 24 : guard ? 31 : 16;
      floor-=Math.sin(Math.PI*flight)*height;
      ground=192;
      if (age<.045) cel=rear ? 11 : 0;
      else if (age<.15) cel=6;
      else if (guard && age<.20) cel=7;
      else if (age<duration*.71) cel=8;
      else if (age<duration) cel=9;
      else if (removed || age<duration+.10) cel=10;
      else if (age<.63) cel=11;
      else cel=0;
      if (throwMove && cel>=8 && cel<=10) facing=1;
      if (finisher) {
        visible=age<clubMoments.tvLanding;
      } else if (removed) {
        const vanish=rear ? .91 : 1.08;
        visible=age<vanish && (age<.47 || Math.floor((age-.47)*18)%2===0);
      }
    } else if (result==='miss' && age>=0) {
      const retreat=smooth((age-.12)/(guard ? .55 : .53));
      x=target+(rear ? -113 : guard ? -172 : 13)*retreat;
      floor+=guard ? 9*retreat : 0;
      ground=floor;
      if (age>.14) {
        cel=guard ? CLUB_WALK[Math.floor(Math.abs(x)/9)%4] : 0;
        facing=-1;
      }
      if (guard && age>.70) visible=false;
    }
    return { id,event,x,target,floor,ground,visible,cel,facing,age };
  }

  function clubForeground(ctx,camera) {
    for(const world of [202,454,641,972]) {
      const x=Math.round(world-camera*1.10);
      if (x<-12 || x>W+12) continue;
      oval(ctx,'#1b1827aa',x,211,12,3);
      shape(ctx,'#36364a',[x-4,212,x-3,194,x+4,194,x+5,212],INK,1.2);
      box(ctx,'#6d6f80',x-3,196,2,14);
      box(ctx,'#aa785c',x-2,198,5,2);
    }
    stroke(ctx,'#111827',[0,215,W,215],2);
  }

  function clubSmoke(ctx,x,y,age,blast) {
    if (age<.07) return;
    const plume=blast<0 ? age : blast+.25;
    const colors=['#352b42','#474052','#534957','#6d5359'];
    for(let i=5;i>=0;i--) {
      const rise=plume-i*.056;
      if (rise<0) continue;
      const px=x+Math.sin(i*1.6+rise*9)*7-rise*25;
      const py=y-rise*88;
      ctx.globalAlpha=.72*(1-clamp(rise*.82));
      oval(ctx,colors[i%colors.length],px,py,4+i*.7+rise*15,3+rise*11);
      box(ctx,colors[(i+1)%colors.length],px-5,py-5,6+rise*5,4);
    }
    ctx.globalAlpha=1;
  }

  function clubFragments(ctx,x,y,age) {
    if (age<0) return;
    const sheet=clubSheets.doberman;
    if (!sheet) return;
    const parts=[
      [10,18,74,24,22,-36,-15,-178,172], // head and collar
      [10,42,81,27,19,-13,-10,-106,112], // jacket
      [9,30,39,26,27,-4,-19,76,176],    // arm and glove
      [10,66,65,21,25,11,-22,115,148],  // trouser leg
      [10,86,83,27,18,28,-10,174,128],  // boot
    ];
    for (const [i,[cel,sx,sy,w,h,ox,oy,speed,lift]] of parts.entries()) {
      const gravity=420;
      const ground=y+1+i%3*3;
      const landing=(lift+Math.sqrt(lift*lift+4*gravity*(ground-y-oy)))/(2*gravity);
      const flight=Math.min(age,landing);
      const px=x+ox+speed*flight, py=y+oy-lift*flight+gravity*flight*flight;
      if (age>=landing) oval(ctx,'#200f24ae',px,ground+3,w*.36,2);
      if (age>=landing && i%2===0) bloodStain(ctx,px,ground+4,w*.36);
      ctx.save();
      ctx.translate(Math.round(px),Math.round(py));
      ctx.rotate((i%2 ? -1 : 1)*flight*(6+i));
      ctx.drawImage(sheet,cel%4*144+sx,Math.floor(cel/4)*124+sy,w,h,-w/2,-h/2,w,h);
      const edge=i===0 ? -1 : 1;
      shape(ctx,'#641a30',[edge*w*.22,-h*.22,edge*(w*.48),-h*.17,edge*w*.50,h*.09,edge*w*.22,h*.24,edge*w*.14,0]);
      stroke(ctx,'#cb3c4e',[edge*w*.28,-h*.19,edge*w*.44,-h*.1,edge*w*.42,h*.07],2);
      box(ctx,'#ef776a',edge*w*.35,-h*.13,2,1);
      ctx.restore();
    }
  }

  function clubWallSpatter(ctx,x,age) {
    if (age<0) return;
    const noise=rand(61134);
    for(let i=0;i<42;i++) {
      const offset=(noise()-.5)*140, height=noise()*68, width=1+noise()*4;
      if (age<.045+height*.002) continue;
      const px=x+offset, py=136-height;
      box(ctx,i%3 ? '#7c2539' : '#ae3545',px,py,width,1+i%4);
      if (i%6===0) {
        const trail=3+Math.min(age,1)*15;
        stroke(ctx,'#681b35',[px+1,py,px+2,py+trail],1);
        box(ctx,'#9b2c41',px+2,py+trail,2,3);
      }
    }
  }

  function lensBlood(ctx,age) {
    if (age<.065 || age>1.12) return;
    const spots=[[18,52,22],[342,36,23],[374,122,29],[25,176,24],[294,163,10],[112,61,7],[185,138,5]];
    const fade=1-smooth((age-.66)/.46);
    ctx.save();
    for(const [i,[x,y,size]] of spots.entries()) {
      const local=age-.065-i*.014;
      if (local<0) continue;
      const spread=size*mix(.36,1,smooth(local/.067));
      const drift=Math.min(.71,local)*7;
      const center=y+drift;
      ctx.globalAlpha=fade*(i<4 ? .79 : .66);
      const noise=rand(182+i*56);
      oval(ctx,'#691629',x,center,spread*.51,spread*.34);
      oval(ctx,'#8e2436',x-spread*.17,center-spread*.08,spread*.36,spread*.24);
      oval(ctx,'#a63947',x+spread*.10,center+spread*.04,spread*.21,spread*.18);
      for(let j=0;j<(i<4 ? 11 : 6);j++) {
        const angle=i+j*2.39+noise()*.3;
        const away=spread*(.43+noise()*.91), width=spread*(.045+noise()*.10);
        const dx=Math.cos(angle), dy=Math.sin(angle);
        const px=x+dx*away, py=center+dy*away;
        shape(ctx,j%3===0 ? '#8b233a' : '#72172e',[
          x+dx*spread*.22-dy*width,center+dy*spread*.22+dx*width,
          px-dy*width*.42,py+dx*width*.42,px+dx*3,py+dy*3,
          px+dy*width*.27,py-dx*width*.27,x+dx*spread*.25+dy*width,center+dy*spread*.25-dx*width]);
        if (j%2) {
          oval(ctx,'#9d2a3c',px+dx*3,py+dy*3,Math.max(1,width*.62),Math.max(1,width*.46));
          box(ctx,'#b63c47',px+dx*9,py+dy*9,2,2);
        }
      }
      stroke(ctx,'#d15459',[x-spread*.39,center-spread*.15,x-spread*.27,center-spread*.22,x-spread*.10,center-spread*.23],2);
      if (i<4) stroke(ctx,'#74182c',[x+spread*.12,center+spread*.24,x+spread*.12,center+spread*.42,x+spread*.07,center+spread*.61],2);
    }
    ctx.restore();
  }

  const DESCENT_STONES = [
    {x:-32,size:7,turn:-1.6,delay:0,depth:2},{x:22,size:6,turn:2.6,delay:.05,depth:5},
    {x:-14,size:4,turn:-3.8,delay:.09,depth:9},{x:41,size:8,turn:3.4,delay:.12,depth:11},
    {x:-49,size:5,turn:1.9,delay:.17,depth:7},{x:57,size:4,turn:-1.2,delay:.21,depth:13},
    {x:4,size:4,turn:3.2,delay:.10,depth:14},
  ];

  function descentStone(ctx,x,y,size,angle) {
    ctx.save();
    ctx.translate(Math.round(x),Math.round(y));
    ctx.rotate(angle);
    const points=coords=>coords.map(value=>value*size);
    shape(ctx,'#4e494b',points([-1,.05,-.75,-.57,.32,-.69,.92,-.19,.67,.41,-.37,.57]),'#252431');
    shape(ctx,'#807479',points([-.88,-.02,-.65,-.50,.27,-.59,.70,-.22,.13,-.04,-.35,.17]));
    stroke(ctx,'#a3968d',points([-.65,-.47,.24,-.56,.63,-.26]));
    stroke(ctx,'#353342',points([-.35,.15,.13,-.03,.49,.21,.6,.34]));
    ctx.restore();
  }

  function clubFallingStones(ctx,x,exit) {
    if (!exit.opening) return;
    const breakAge=exit.blast-.13;
    for(const stone of DESCENT_STONES) {
      const from=Math.max(0,breakAge-stone.delay*.34);
      const flight=clamp(from/.18);
      const drop=exit.jump*(.74+stone.delay);
      const dx=stone.x*(.52+.47*flight)-stone.x*.43*drop;
      const y=184+stone.depth*.37-18*Math.sin(Math.PI*flight)+drop*drop*67;
      ctx.save();
      ctx.globalAlpha=smooth(from/.047)*(1-smooth((drop-.52)/.24));
      descentStone(ctx,x+dx,y,stone.size,stone.turn*(flight+drop));
      ctx.restore();
    }
  }

  function clubHole(ctx,x,opening,front=false) {
    if (opening<=0) return;
    const y=188;
    const outline=[[-36,4],[-28,-2],[-29,-8],[-17,-10],[-11,-15],[-1,-12],[4,-9],[16,-14],[25,-10],
      [28,-5],[39,-1],[41,5],[29,9],[25,15],[11,14],[1,17],[-12,16],[-16,11],[-28,10]];
    const points=coords=>coords.flatMap(([dx,dy])=>[x+dx*opening,y+dy*opening]);
    if (front) {
      stroke(ctx,'#332834',points(outline.slice(11)),4);
      stroke(ctx,'#77616a',points([[40,4],[29,8],[24,14],[11,13],[1,16],[-11,15],[-16,10],[-27,9]]),2);
      stroke(ctx,'#b0877f',points([[39,4],[30,7],[25,13],[18,13]]));
      stroke(ctx,'#aa8381',points([[9,14],[1,15],[-10,15],[-14,12]]));
      return;
    }
    stroke(ctx,'#271728',points([[-63,15],[-51,11],[-42,12],[-35,5],[-22,4],[-28,-5],[-43,-10],[-48,-19],[-62,-23]]),3);
    stroke(ctx,'#291622',points([[30,4],[44,1],[49,7],[55,4],[70,6],[78,3]]),2);
    stroke(ctx,'#51313f',points([[5,15],[12,21],[25,22],[31,27]]),2);
    shape(ctx,'#100c1b',points(outline),'#4a303e',3);
    shape(ctx,'#513c47',points(outline.slice(0,11).concat([[32,3],[24,0],[19,-5],[9,-4],[4,-1],[-5,-4],[-12,-5],[-21,-1],[-25,3],[-32,6]])));
    shape(ctx,'#2d2332',points([[-27,1],[-20,-2],[-13,-6],[-5,-4],[4,-1],[10,-4],[18,-6],[24,-1],[31,2],
      [27,5],[22,3],[18,1],[9,0],[5,4],[-5,1],[-12,0],[-18,4],[-22,3]]));
    shape(ctx,'#21192b',points([[-32,7],[-19,7],[-10,12],[0,13],[11,11],[24,11],[30,6],[40,4],[29,9],
      [25,15],[11,14],[1,17],[-12,16],[-16,11],[-28,10]]));
    stroke(ctx,'#b3857e',points([[-35,4],[-26,-2],[-28,-8],[-17,-9],[-11,-14],[-1,-11],[4,-8]]));
    stroke(ctx,'#906f6e',points([[7,-9],[16,-13],[24,-9],[27,-4],[37,-1]]));
    for (const [dx,dy] of [[-25,0],[-16,-7],[-6,-10],[13,-7],[21,-8],[29,0]]) {
      stroke(ctx,'#6b4c58',points([[dx,dy],[dx+1,dy+2],[dx+1,dy+5]]));
    }
  }

  function clubFight(ctx,frame) {
    const {clubRoute,clubExit,clubMoments,clubCounterHop}=window.Level3Chart;
    const {time,results}=frame;
    const [rush,rear,doberman,prop,crash]=frame.events;
    const lost=frame.knockout?.winner==='opponent';
    const won=frame.knockout?.winner==='guk';
    const route=clubRoute(lost ? frame.knockout.at : time,won);
    const exit=clubExit(time,won);
    if (!clubWall) clubWall=buildClubWall();
    const rightEdge=clubFacade ? CLUB_FACADE_X+clubFacade.naturalWidth : clubWall.width;
    const camera=Math.round(Math.min(route.camera,rightEdge-W));
    const tvX=842-camera, bodyX=823-camera, holeX=807-camera;
    ctx.drawImage(clubWall,-camera,0);
    clubGroundBlood(ctx,frame,camera);
    clubWallSpatter(ctx,tvX-9,exit.blast);
    if (exit.blast<.032) clubProp(ctx,exit.smoke<0 ? 0 : 1,tvX,156);
    else {
      shape(ctx,'#2d233b',[tvX-30,154,tvX-5,149,tvX+26,154,tvX+29,161,tvX-31,162]);
      stroke(ctx,'#846668',[tvX-28,153,tvX-11,148,tvX,155,tvX+26,153],2);
    }
    clubSmoke(ctx,tvX-6,106,exit.smoke,exit.blast);
    if (exit.body || exit.blast>=0) bloodStain(ctx,bodyX+2,193,exit.body ? 14 : 31);
    if (exit.blast>=0) clubFragments(ctx,bodyX,192,exit.blast);
    clubHole(ctx,holeX,exit.opening);
    clubFallingStones(ctx,holeX,exit);
    let heroX=route.x-camera;
    const struckX=heroX;
    const scale=1-.36*route.leaving;
    const airborne=route.air;
    let floor=route.floor-airborne;
    const turning=lost ? frame.knockout.event===rear : time>=rear.start-.04 && time<rear.hit+.29;
    const heroFacing=turning ? -1 : 1;
    const lossAge=lost ? time-frame.knockout.at : 0;
    let cel=0, sheet='guk';
    if (route.pace>.09) {
      sheet='walk';
      cel=GUK_STREET_WALK[Math.floor(route.x/7)%GUK_STREET_WALK.length];
    }
    if (airborne>2) {
      sheet='guk';
      cel=4;
    } else if (time>=clubMoments.land && time<clubMoments.land+.063) {
      sheet='strikes';
      cel=4;
    }
    if (exit.jump>0) {
      sheet='guk';
      cel=4;
    }
    if (lost) {
      const {landAt}=window.Level3Core.boxingDefeat;
      heroX-=heroFacing*39*smooth((lossAge-.027)/(landAt-.027));
      floor-=22*pulse(lossAge,.03,.19,landAt);
      sheet=lossAge>=landAt ? 'guk' : 'strikes';
      cel=lossAge>=landAt ? 11 : lossAge>.16 ? 7 : 6;
    }
    const until=lost ? frame.knockout.event.hit : Infinity;
    const enemies=[
      clubEnemy(frame,'rivet',[rush],clubRoute),
      rear.hit<=until && clubEnemy(frame,'rivet',[rear],clubRoute),
      clubEnemy(frame,'doberman',[doberman,prop,crash].filter(move=>move.hit<=until),clubRoute),
    ].filter(Boolean);
    const enemy=enemies.find(foe=>time>=foe.event.start && foe.age<.53);
    let hitPoint, pair;
    if (enemy && !lost) {
      const {event,age}=enemy;
      const press=frame.inputs[event.id] ?? (frame.mode==='watch' ? event.hit-.31 : Infinity);
      const accepted=time>=press;
      const result=results[event.id];
      if (event===rear) {
        if (accepted) {
          const hop=clubCounterHop(time,event.hit,press);
          sheet=hop.air>3 || time<hop.takeoff ? 'guk' : 'strikes';
          cel=time<hop.takeoff ? 9 : 4;
          heroX-=hop.air*.84;
          floor-=hop.air;
          if (result==='success') hitPoint={point:[enemy.target-camera+14,178],age,success:true,heavy:false};
        } else if (result==='miss') {
          if (age<.30) {
            sheet='strikes';
            cel=6;
          }
          heroX+=10*pulse(age,.02,.128,.31);
          hitPoint={point:[heroX-13,floor-36],age,success:false,heavy:false};
        }
      } else if (accepted && event===crash && age>=-.19 && age<.176) {
        pair=age<-.067 ? 0 : age<.038 ? 1 : age<.109 ? 2 : 3;
      } else if (accepted && event===prop) {
        sheet='guk';
        cel=age>=-.28 && age<.11 ? 9 : 0;
      } else if (accepted) {
        const body=event.counter==='body';
        if (event.response==='throw' && age>=0 && age<.27) {
          sheet='strikes';
          cel=3;
        } else if (event.response!=='throw' && age<.27) {
          sheet='strikes';
          cel=age<-.045 ? 0 : age<.103 ? (body ? 1 : 2) : 3;
        }
        heroX+=2*pulse(age,-.065,.017,.155);
        if (result==='success' && event.response!=='throw') {
          hitPoint={point:[heroX+(body ? 46 : 48),floor-(body ? 50 : 67)],age,success:true,heavy:event.final};
        }
      } else if (result==='miss') {
        if (age<.29) {
          sheet=age>.032 ? 'strikes' : 'guk';
          cel=age>.032 ? 6 : 0;
        }
        heroX-=9*pulse(age,.02,.128,.31);
        hitPoint={point:[heroX+13,floor-62],age,success:false,heavy:false};
      }
    }
    if (lost) hitPoint={point:[struckX+13*heroFacing,route.floor-65],age:lossAge,success:false,heavy:true};
    const chairAge=time-(prop.hit-.40);
    const chairX=clubRoute(prop.hit,false).x;
    if (chairAge<0) {
      clubProp(ctx,2,chairX+25-camera,152);
    } else if (chairAge<.62) {
      const slide=clamp(chairAge/.62);
      clubProp(ctx,slide>.22 ? 2 : 3,chairX+mix(77,-65,slide)-camera,
        123 - 27*Math.sin(Math.PI*slide)+63*slide*slide,-5.1*slide,true);
    } else {
      clubProp(ctx,2,chairX-65-camera,185,-5.1);
    }
    const drawEnemy=foe=>{
      if (foe.visible && !(pair!==undefined && foe.id==='doberman')) {
        drawClubCel(ctx,foe.id,foe.cel,foe.x-camera,foe.floor,
          {facing:foe.facing,ground:foe.ground,flat:foe.cel===10});
      }
    };
    for(const foe of enemies.filter(foe=>foe.ground<route.floor)) drawEnemy(foe);
    if (exit.body) drawClubCel(ctx,'doberman',10,bodyX,192,{facing:1,flat:true});
    ctx.save();
    if (exit.jump>.40) {
      ctx.beginPath();
      ctx.rect(0,0,W,196);
      ctx.clip();
    }
    if (pair!==undefined) drawClubCel(ctx,'throw',pair,heroX,floor);
    else drawClubCel(ctx,sheet,cel,heroX,floor,{facing:heroFacing,scale,ground:exit.jump>0 ? Math.max(floor,193) : route.floor,hp:frame.gukHP,
      flat:lost && cel===11});
    ctx.restore();
    for(const foe of enemies.filter(foe=>foe.ground>=route.floor)) drawEnemy(foe);
    if (hitPoint) {
      impactParticles(ctx,...hitPoint.point,hitPoint.age,hitPoint.success,hitPoint.heavy,false);
      bloodBurst(ctx,...hitPoint.point,hitPoint.age,heroFacing*(hitPoint.success ? 1 : -1),hitPoint.heavy);
    }
    if (exit.smoke>=0) {
      impactParticles(ctx,tvX-5,116,exit.smoke,true,true,true);
      bloodBurst(ctx,tvX-24,133,exit.smoke,-1,true);
    }
    if (exit.blast>=0) {
      bloodBurst(ctx,bodyX,168,exit.blast,-1,true);
      bloodBurst(ctx,bodyX,184,exit.blast,1,true);
    }
    clubBlast(ctx,tvX,117,exit.blast);
    clubHole(ctx,holeX,exit.opening,true);
    if (time>=clubMoments.land && time<clubMoments.land+.20) {
      const dust=(time-clubMoments.land)/.20;
      ctx.save();
      ctx.globalAlpha=1-dust;
      for(let i=0;i<5;i++) box(ctx,'#c6a19e',heroX-8-(3+i*5)*dust,floor-1-i%3*dust*8,2+i%2,1);
      ctx.restore();
    }
    clubForeground(ctx,camera);
    lensBlood(ctx,exit.blast);
    if (lost && lossAge>.25) finishMark(ctx,lossAge);
  }

  function specialArc(ctx, x, y, power, time) {
    if (power <= 0) return;
    const points = [];
    for (let i = 0; i <= 20; i++) {
      const angle = -Math.PI * .07 + i * .11;
      const radius = 23 + 31 * power + (i%3)*2;
      points.push(x - Math.sin(angle) * radius, y + Math.cos(angle) * radius * .62);
    }
    ctx.save();
    ctx.globalAlpha = .45 + power * .5;
    stroke(ctx, '#552768', points, 12);
    stroke(ctx, '#a338b7', points, 7);
    stroke(ctx, '#f76ed7', points, 4);
    stroke(ctx, '#fff0d9', points, 1);
    for (let i=0; i<8; i++) {
      const index = 2 * ((i*3+Math.floor(time*23)) % (points.length/2));
      const px = points[index], py = points[index+1];
      box(ctx, i%2 ? '#f497e0' : '#fff3d3', px-(i%3)*6, py-4-(i%4)*2, 2, 2);
    }
    ctx.restore();
  }

  const BOUT_ART = {
    guk: {
      guard: [70, 116, 92, 40, 111, 55],
      straight: [70, 116, 91, 40, 151, 52],
      body: [70, 116, 100, 42, 150, 84],
      upper: [70, 116, 95, 40, 137, 47],
      duck: [70, 116, 109, 56, 124, 73],
      pull: [70, 116, 50, 38, 93, 48],
      hit: [70, 116, 52, 28, 114, 91],
      hook: [70, 116, 95, 42, 115, 63],
    },
    bulldog: {
      guard: [70, 116, 101, 48, 117, 67],
      straight: [70, 116, 94, 48, 142, 60],
      body: [70, 116, 104, 48, 141, 86],
      upper: [70, 116, 99, 48, 127, 58],
      duck: [70, 116, 113, 61, 122, 83],
      pull: [70, 116, 65, 42, 96, 57],
      hit: [70, 116, 69, 29, 125, 99],
      hook: [70, 116, 107, 48, 118, 74],
    },
  };
  const BOUT_POSES = ['guard','straight','body','upper','duck','pull','hit','hook'];
  const BOUT_CELL = { width: 176, height: 128 };
  const BOUT_SCALE = 1.28;
  const RING_WAIST = 186;
  const RING_FALL_WAIST = 170;
  const RING_AWARD_X = 192;
  const RING_FALL_INSET = 34;
  // Landmarks in the source cels, measured at the edge facing the opponent.
  const BOUT_TARGETS = {
    guk: { jaw: [92, 40], chin: [89, 46], ribs: [86, 85], crown: [98, 36], mouth: [53, 26] },
    bulldog: { jaw: [99, 50], chin: [97, 57], ribs: [85, 88], crown: [88, 37], mouth: [67, 32] },
  };

  const BULLDOG_HEAD = [[19,33],[24,28],[33,26],[37,20],[48,16],[58,17],[69,21],[76,28],
    [78,39],[76,43],[85,54],[76,57],[66,52],[58,56],[48,50],[42,44],[31,41],[22,38]];

  function bulldogHeadPath(ctx,dx,dy) {
    BULLDOG_HEAD.forEach(([x,y],i)=>i ? ctx.lineTo(x+dx,y+dy) : ctx.moveTo(x+dx,y+dy));
    ctx.closePath();
  }

  function faceDamage(ctx,x,y,dog=false) {
    const cheek=dog ? 3 : 0;
    shape(ctx,'#681b32',[x-9,y-7,x+2,y-9,x+9+cheek,y-3,x+13+cheek,y+3,x+9,y+10,x+1,y+7,x-5,y+5]);
    shape(ctx,'#a1243d',[x-6,y-5,x+4,y-6,x+8+cheek,y-2,x+7,y+6,x+3,y+10,x-1,y+4]);
    stroke(ctx,'#de4f54',[x-4,y-4,x+2,y-3,x+5,y+1,x+9,y+2],2);
    box(ctx,'#e28b73',x+2,y-2,3,1);
    box(ctx,'#48162b',x+4,y+4,6,2);
    box(ctx,'#dca895',x+6,y+4,2,1);
    stroke(ctx,'#8e1e36',[x+3,y+6,x+5,y+12,x+3,y+16],2);
  }

  const bulldogHeadRelease=.106;

  function bulldogHeadOrigin(cue,fallTiming) {
    const time=cue.hit+bulldogHeadRelease;
    const near=pulse(time,cue.start-.23,cue.hit-.05,cue.hit+.59);
    const fallAge=bulldogHeadRelease-fallTiming.delay;
    const widen=smooth(fallAge/.29);
    const scale=BOUT_SCALE;
    const fall=ringFall(knockoutPose(fallAge/fallTiming.duration));
    const dx=-20*Math.cos(fall.angle)+44*Math.sin(fall.angle);
    const dy=-20*Math.sin(fall.angle)-44*Math.cos(fall.angle)-36;
    return { x:boutX(262-13*near,scale)-RING_FALL_INSET*widen-(fall.shift+dx)*scale,
      y:mix(RING_WAIST,RING_FALL_WAIST,widen)+(fall.drop+dy)*scale, angle:fall.angle };
  }

  function detachedBulldogHead(ctx,age,origin) {
    if (age<0) return;
    const flight=clamp(age/.36);
    const x=mix(origin.x,354,flight);
    const y=mix(origin.y,157,flight*flight)-31*Math.sin(Math.PI*flight);
    if (flight>=.95) bloodStain(ctx,x-3,175,15);
    ctx.save();
    ctx.imageSmoothingEnabled=false;
    ctx.translate(Math.round(x),Math.round(y));
    ctx.scale(-BOUT_SCALE,BOUT_SCALE);
    ctx.rotate(origin.angle+flight*3.1);
    ctx.beginPath();
    bulldogHeadPath(ctx,-50,-36);
    ctx.clip();
    ctx.drawImage(boutSheets.bulldog,2*BOUT_CELL.width,BOUT_CELL.height,BOUT_CELL.width,BOUT_CELL.height,
      -50,-36,BOUT_CELL.width,BOUT_CELL.height);
    faceDamage(ctx,15,-3,true);
    ctx.restore();
  }

  function boutX(x, scale) {
    return W/2 + (x-W/2)*scale;
  }

  function boutPose(plan, options = {}) {
    const { response, evade, hurt, fall } = options;
    if (fall || hurt) return 'hit';
    if (plan.attack > .39) {
      if (plan.type === 'body') return 'body';
      if (plan.type === 'uppercut') return 'upper';
      if (plan.type === 'hook') return 'hook';
      return 'straight';
    }
    if (evade) {
      if (response === 'pull') return 'pull';
      if (response === 'duck' || response === 'slip') return 'duck';
    }
    if (plan.ready > .24 && (plan.type === 'hook' || plan.type === 'cross')) return 'hook';
    if (plan.ready > .40 && (plan.type === 'body' || plan.type === 'uppercut')) return 'duck';
    return 'guard';
  }

  function boutPoint(fighter, point) {
    const { key,id,x,y,facing,scale,scaleY=1,tilt=0 } = fighter;
    const [pivotX,pivotY,headX,headY,gloveX,gloveY] = BOUT_ART[id][key];
    const landmarks = BOUT_TARGETS[id];
    const [localX,localY] = point === 'fist' ? [gloveX,gloveY] : landmarks[point] || [headX,headY];
    const dx = (localX-pivotX)*scale;
    const dy = (localY-pivotY)*scale*scaleY;
    const cos = Math.cos(tilt), sin = Math.sin(tilt);
    return [x+facing*(dx*cos-dy*sin),y+dx*sin+dy*cos];
  }

  function aimBoutGlove(fighter, x, y, effort) {
    const [waistX,waistY,,,gloveX,gloveY] = BOUT_ART[fighter.id][fighter.key];
    const dx = (gloveX-waistX)*fighter.scale;
    const dy = (gloveY-waistY)*fighter.scale*(fighter.scaleY ?? 1);
    const reach = Math.hypot(dx,dy);
    const tilt = Math.asin(clamp((y-fighter.y)/reach,-1,1)) - Math.atan2(dy,dx);
    fighter.tilt = clamp(tilt,-.36,.29)*effort;
    const [glove] = boutPoint(fighter,'fist');
    fighter.x += clamp(x-glove,-56*fighter.scale,56*fighter.scale)*effort;
  }

  function drawBoutSprite(ctx, fighter) {
    const { id,key,x,y,facing,hp,fall,scale,scaleY=1,tilt=0,damaged,severed,bleeding } = fighter;
    const index=BOUT_POSES.indexOf(key);
    const { width,height }=BOUT_CELL;
    const [pivotX,pivotY,headX,headY]=BOUT_ART[id][key];
    ctx.save();
    ctx.imageSmoothingEnabled=false;
    ctx.translate(Math.round(x+(fall?.shift || 0)*facing*scale),Math.round(y+(fall?.drop || 0)*scale));
    ctx.scale(facing,1);
    ctx.rotate(tilt);
    ctx.scale(scale,scaleY*scale);
    if (fall) {
      ctx.translate(0,-36);
      ctx.rotate(fall.angle);
      ctx.translate(0,36);
    }
    ctx.save();
    if (severed) {
      ctx.beginPath();
      ctx.rect(-pivotX,-pivotY,width,height);
      bulldogHeadPath(ctx,-pivotX,-pivotY);
      ctx.clip('evenodd');
    }
    ctx.drawImage(boutSheets[id],index%4*width,Math.floor(index/4)*height,width,height,-pivotX,-pivotY,width,height);
    ctx.restore();
    if (severed) {
      const x=-pivotX, y=-pivotY;
      shape(ctx,'#661a31',[x+48,y+50,x+58,y+53,x+67,y+51,x+79,y+55,x+77,y+62,x+58,y+61],'#32182a');
      stroke(ctx,'#d75154',[x+50,y+51,x+61,y+55,x+68,y+53,x+77,y+56],2);
      stroke(ctx,'#9b223b',[x+60,y+57,x+58,y+68,x+63,y+75],2);
    } else if (damaged) {
      faceDamage(ctx,headX-pivotX-2,headY-pivotY,id==='bulldog');
    } else if (hp < 100) {
      const cx=headX-pivotX-6, cy=headY-pivotY-3;
      box(ctx,hp<50 ? '#6d364f' : '#804259',cx-3,cy,6,2);
      box(ctx,'#b55f5a',cx-2,cy-1,4,1);
      if (hp<50) box(ctx,'#92404e',cx+5,cy+6,3,3);
    }
    if (bleeding && !damaged && key==='hit') {
      const [mouthX,mouthY]=BOUT_TARGETS[id].mouth;
      const cx=mouthX-pivotX, cy=mouthY-pivotY;
      stroke(ctx,'#a52239',[cx-6,cy-2,cx,cy+3,cx-3,cy+10],3);
      box(ctx,'#f06760',cx-2,cy+2,3,2);
    }
    ctx.restore();
  }

  function boutContactShadow(ctx, fighter) {
    if (!fighter.fall) return;
    const rise = fighter.fall.land;
    const x=fighter.x+(fighter.fall.shift-12-34*rise)*fighter.facing*fighter.scale;
    oval(ctx,'rgba(20,19,38,.22)',x,185,(20+25*rise)*fighter.scale,3+rise*4);
    if (rise>.57) oval(ctx,'rgba(20,18,35,.58)',x,184,(13+26*rise)*fighter.scale,2+rise*3);
  }

  function boutImpact(ctx, contact, mouth, age, direction, body, heavy) {
    const [x,y] = contact;
    if (age < .059) {
      const step = age/.059;
      ctx.globalAlpha = 1-step*.65;
      box(ctx,body ? '#f2be86' : '#ffebca',x-2,y-2,4,4);
      for (let i=0;i<5;i++) {
        const reach = 4+step*8+i%2*4;
        const dy = (i-2)*(body ? 2 : 3);
        stroke(ctx,i%2 ? '#f29961' : '#ffe2b4',
          [x-direction*(2+i%2),y+dy/2,x-direction*reach,y+dy],i%2 ? 1 : 2);
      }
      ctx.globalAlpha = 1;
    }
    if (!mouth || age < .035 || age >= .28) return;
    const flight = age-.035;
    const [startX,startY] = mouth;
    ctx.globalAlpha = 1-smooth((flight-.092)/.15);
    for (let i=0;i<(heavy ? 12 : 8);i++) {
      const speed = 177+(i*47)%262;
      const lift = 116+(i*67)%325;
      const px = startX+direction*(2+i%3*3+flight*speed);
      const py = startY+(i%4-2)*2-flight*lift+flight*flight*295;
      const size = i%3 !== 2 && flight < .14 ? 2 : 1;
      if (i%2 === 0 && flight < .106) stroke(ctx,'#99c5ec',[px-direction*5,py+3,px,py]);
      box(ctx,'#6a9cbb',px-direction,py+1,size+1,1);
      box(ctx,i%3 ? '#e5f6ff' : '#fff3de',px,py,size,1+i%2);
    }
    ctx.globalAlpha = 1;
  }

  function ringFall(key,losing='bulldog') {
    const isGuk=losing==='guk';
    return { ...key, angle:key.angle*(isGuk ? .61 : .77), shift:key.shift*.78,
      drop:key.drop+(isGuk ? 1 : 6)*key.land };
  }

  function knockoutApron(ctx, reveal) {
    const hem=mix(179,191,reveal);
    const edge=[-2,hem,192,hem+9,W+2,hem];
    shape(ctx,'#262842',[...edge,W+2,H,-2,H]);
    stroke(ctx,'#171725',edge,4);
    stroke(ctx,'#52668c',edge.map((value,index)=>index%2 ? value+1 : value),2);
    stroke(ctx,'#7483a3',edge.map((value,index)=>index%2 ? value+2 : value));
  }

  function dodgeWake(ctx,fighter,age) {
    if (age<0 || age>.22) return;
    const [x,y]=boutPoint(fighter,'fist');
    const direction=fighter.facing;
    ctx.save();
    ctx.globalAlpha=1-smooth(age/.22);
    const pull=8+age*64;
    stroke(ctx,'#d7c9b8',[x-direction*5,y-7,x-direction*pull,y-9,x-direction*(pull+10),y-13],2);
    stroke(ctx,'#827c9c',[x-direction*9,y+8,x-direction*(pull+4),y+3]);
    ctx.restore();
  }

  function ringBout(ctx, frame, verdict) {
    const { bulldogFall, bulldogFeedback, bulldogDecision, sections }=window.Level3Chart;
    if (verdict && frame.section.id!=='bulldog') {
      const ring=sections.find(section=>section.id==='bulldog');
      frame={...frame, section:ring, knockout:{winner:'guk',event:verdict.event,at:verdict.event.hit}};
    }
    const motions=motionSections(frame,'bulldog');
    const time=frame.time;
    const elapsed=frame.knockout ? time-frame.knockout.at : -1;
    const feedback=bulldogFeedback(frame.last);
    const reactionAge=feedback ? time-feedback.at : Infinity;
    const losing=frame.knockout?.winner === 'opponent' ? 'guk' : 'bulldog';
    const fallAge=elapsed-bulldogFall.delay;
    const fallingKey=fallAge>=0 ? knockoutPose(fallAge/bulldogFall.duration) : null;
    const widen=fallingKey ? smooth(fallAge/.29) : 0;
    const scale=BOUT_SCALE;
    const fall=fallingKey && ringFall(fallingKey,losing);
    const near=motions.event ? pulse(time,motions.event.start-.23,motions.event.hit-.05,motions.event.hit+.59) : 0;
    const bump=motions.trigger ? pulse(motions.impact,0,.026,.13)*3 : 0;
    const pan=Math.sin((time-frame.section.start)*1.15)*7+near*(motions.event?.afterDefense ? 8 : -8)
      + (motions.successful ? 1 : -1)*bump;
    boutBackdrop(ctx,pan,false,frame.knockout ? 1 : feedback?.damage ? .92 : .66,reactionAge);
    ringGroundBlood(ctx,frame,pan);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0,0,W,fall ? H : 184);
    ctx.clip();
    const press=motions.event && (frame.inputs[motions.event.id] ?? (frame.mode==='watch' ? motions.event.hit-.35 : Infinity));
    const evasive=motions.successful && time>=press && motions.impact<-.026;
    const hit=motions.trigger && motions.impact >= 0 && motions.impact < .31;
    const recoil=hit && motions.impact>=.044;
    const body=motions.type==='body';
    const fallenWaist=Math.round(mix(RING_WAIST,RING_FALL_WAIST,widen));
    const leftFall=losing==='guk' ? fall : null;
    const rightFall=losing==='bulldog' ? fall : null;
    const awardWalk=frame.knockout?.winner==='guk'
      ? smooth((time-bulldogDecision.walk)/(bulldogDecision.grip-bulldogDecision.walk)) : 0;
    const left={ id:'guk',facing:1,x:mix(boutX(122+10*near,scale),RING_AWARD_X,awardWalk)+(leftFall ? 42*widen : 0),
      y:leftFall ? fallenWaist : RING_WAIST,hp:frame.gukHP,fall:leftFall,scale };
    const right={ id:'bulldog',facing:-1,x:boutX(262-13*near,scale)-(rightFall ? RING_FALL_INSET*widen : 0),
      y:rightFall ? fallenWaist : RING_WAIST,hp:frame.opponentHP,fall:rightFall,scale };
    const fatal=frame.knockout?.event.final;
    if (fatal && elapsed>=.045) {
      left.damaged=losing==='guk';
      right.damaged=losing==='bulldog';
      right.severed=losing==='bulldog' && elapsed>=bulldogHeadRelease;
    }
    const slipping = motions.evading && motions.response === 'slip';
    if (slipping) left.x -= 9*scale;
    if (motions.evading && motions.response === 'duck') {
      left.y += 13*scale;
      left.scaleY = .90;
    }
    left.key=boutPose(motions.left,{response:slipping ? 'pull' : motions.response,
      evade:motions.evading || evasive,hurt:recoil&&!motions.successful,fall:left.fall});
    const spentSwing=!motions.defenseOnly && motions.successful && motions.impact>=-.028;
    if (motions.opponentEvading === 'pull') right.x += 9*scale;
    if (motions.opponentEvading === 'duck') {
      right.y += 8*scale;
      right.scaleY = .90;
    }
    right.key=boutPose(spentSwing ? { ...motions.right,attack:0 } : motions.right,{
      evade:motions.opponentEvading,response:motions.opponentEvading,hurt:recoil&&motions.successful,fall:right.fall});
    if (left.damaged) left.key='hit';
    if (right.damaged) right.key='hit';
    if (!motions.defenseOnly && !motions.event?.afterDefense && evasive && !motions.parried && right.key!=='guard' && motions.impact > -.164) {
      const face=boutPoint(left,'head'), glove=boutPoint(right,'fist');
      const clear=pulse(motions.impact,-.164,-.06,-.027);
      if (motions.response==='pull') right.x+=clamp(20*scale+face[0]-glove[0],0,18*scale)*clear;
      else aimBoutGlove(right,glove[0],Math.min(glove[1],face[1]-14*scale),clear);
    }
    const counter=motions.successful && !motions.defenseOnly;
    const hitter=counter ? left : right;
    const target=counter ? right : left;
    const armed=['straight','body','upper','hook'].includes(hitter.key);
    const contactPose=recoil ? { ...target,key:'guard' } : target;
    const landmark=body ? 'ribs' : motions.type==='uppercut' ? 'chin' : 'jaw';
    const receiver=boutPoint(contactPose,landmark);
    const align=armed && !fall && motions.impact>-.20 && motions.impact<.27;
    const approach=align ? smooth((motions.impact+.20)/.20)*(1-smooth((motions.impact-.095)/.175)) : 0;
    if (approach) {
      const avoided = motions.opponentEvading || (motions.defenseOnly && motions.successful && motions.response);
      let aimX=receiver[0]+hitter.facing*2*scale, aimY=receiver[1];
      if (avoided === 'duck') {
        const [crownX,crownY]=boutPoint(target,'crown');
        aimX=crownX-hitter.facing*2*scale;
        aimY=crownY-13*scale;
      } else if (avoided) {
        aimX=boutPoint(target,'fist')[0]-hitter.facing*12*scale;
      }
      aimBoutGlove(hitter,aimX,aimY,approach);
    }
    if (motions.parried && motions.impact > -.10) {
      const block=boutPoint(left,'fist');
      const meet=pulse(motions.impact,-.10,-.061,-.028);
      aimBoutGlove(right,block[0]+5*scale,block[1],meet);
    }
    if (recoil && !target.fall) {
      const force=smooth((motions.impact-.044)/.064)*(1-smooth((motions.impact-.177)/.133));
      target.x += hitter.facing*(body ? 6 : 14)*scale*force;
      if (body) {
        target.key='duck';
        target.tilt=.14*force;
        target.y+=9*force;
      } else if (motions.type==='uppercut') {
        target.y-=11*force;
        target.tilt=-.21*force;
      } else {
        target.tilt=-.09*force;
      }
    }
    if (!frame.knockout) startReferee(ctx,time,window.Level3Chart.ringIntro);
    const mouth=body ? null : recoil && !target.fall ? boutPoint(target,'mouth') : receiver;
    const delay=body ? .018 : motions.final ? .057 : .083;
    target.bleeding=hit && !body && motions.impact>=delay;
    boutContactShadow(ctx,left);
    boutContactShadow(ctx,right);
    if (verdict) {
      drawBoutSprite(ctx,right);
      const front=verdict.arrival>=.88;
      const winnerX=left.x;
      if (!front) {
        left.x-=21*smooth((verdict.arrival-.63)/.25);
        drawBoutSprite(ctx,left);
      }
      awardArm(ctx,winnerX,verdict.arrival,verdict.lift,{showWinner:front});
    } else if (hit && counter && motions.impact < .115) {
      drawBoutSprite(ctx,right);
      drawBoutSprite(ctx,left);
    } else {
      drawBoutSprite(ctx,left);
      drawBoutSprite(ctx,right);
    }
    if (motions.parried && motions.impact > -.062) {
      const [x,y]=boutPoint(left,'fist');
      impactParticles(ctx,x+3,y,motions.impact+.062,true,false,true);
    }
    if (hit) {
      boutImpact(ctx,receiver,mouth,motions.impact,hitter.facing,body,motions.final);
    }
    if (motions.trigger) {
      bloodBurst(ctx,...(mouth || receiver),motions.impact-delay,hitter.facing,motions.final);
    }
    if (right.severed) {
      const spray=elapsed-bulldogHeadRelease;
      const origin=bulldogHeadOrigin(frame.knockout.event,bulldogFall);
      detachedBulldogHead(ctx,spray,origin);
      bloodBurst(ctx,origin.x-6,origin.y+14,spray,1,true);
      bloodBurst(ctx,origin.x-10,origin.y+20,spray-.05,-1,true);
    } else if (left.damaged) {
      bloodBurst(ctx,89,101,elapsed-.092,-1,true);
    }
    if (feedback && !feedback.damage) dodgeWake(ctx,hitter,reactionAge);
    ctx.restore();
    if (fall) knockoutApron(ctx,widen);
    else box(ctx,'#231a29',0,184,W,32);
    if (reactionAge>=.045 && reactionAge<.48 && !frame.knockout) {
      const message=feedback.damage ? '−'+feedback.damage : feedback.target==='guk' ? 'УКЛОН' : 'МИМО';
      ctx.save();
      ctx.globalAlpha=1-smooth((reactionAge-.33)/.15);
      title(ctx,message,feedback.target==='guk' ? 77 : 308,45-10*reactionAge,
        9,feedback.damage ? '#ffd198' : '#c9e6f4');
      ctx.restore();
    }
    if (elapsed>=0 && !verdict) finishMark(ctx,elapsed);
  }

  function animationTimeForCamera(frame, knockedOut) {
    return knockedOut ? frame.knockout.at : frame.time;
  }

  function fight(ctx, frame) {
    const opponent = frame.section.id;
    const closeBout = opponent === "bulldog";
    const motions = motionSections(frame, opponent);
    const relevantKO = frame.knockout?.event?.section === opponent;
    const fallStart = relevantKO ? frame.knockout.at + .048 : Infinity;
    const elapsed = relevantKO && frame.time >= fallStart ? frame.time - fallStart : null;
    const remaining = frame.section.end - fallStart;
    const fallDuration = clamp(remaining * .73, .22, .65);
    const fall = elapsed === null ? null : knockoutPose(elapsed / fallDuration);
    const secondAngle = elapsed !== null && elapsed >= fallDuration + Math.min(.032, remaining * .065);
    const movement = motions.impact > 0 ? pulse(motions.impact, 0, .046, .14) : 0;
    const leftFall = frame.knockout?.winner === "opponent";
    const slide = secondAngle ? (leftFall ? 10 : -11) : Math.sin(animationTimeForCamera(frame, relevantKO) * 2.1) * 2.4 + (motions.successful ? 4 : -4) * movement;
    ctx.save();
    if (secondAngle && !closeBout) {
      box(ctx, "#211827", 0, 0, W, H);
      ctx.beginPath();
      ctx.rect(0, 9, W, H - 15);
      ctx.clip();
      if (leftFall) ctx.transform(1.31, .052, -.08, 1.28, 10, -75);
      else ctx.transform(1.31, -.051, .07, 1.28, -123, -58);
    }
    const age = frame.time - frame.section.start;
    const approach = smooth(age / 1.07);
    const exchange = motions.event;
    const weight = exchange ? pulse(frame.time, exchange.start-.15, exchange.hit-.06, exchange.hit+.53) : 0;
    const perspective = (1-approach)*25 + 11*Math.sin(Math.max(0,age-.55)*1.20) + (motions.successful ? 12 : -12) * weight;
    if (closeBout) boutBackdrop(ctx, perspective, false);
    else cameraRoom(ctx, frame.time, slide, opponent, movement);
    const pullBack = elapsed === null ? 0 : smooth(elapsed / .24);
    const floor = closeBout ? Math.round(mix(224, 185, pullBack)) : FLOOR;
    const lowerEdge = Math.round(mix(184,H,pullBack));
    if (closeBout) {
      box(ctx,'#231a29',0,lowerEdge,W,H-lowerEdge);
      ctx.beginPath();
      ctx.rect(0,0,W,lowerEdge);
      ctx.clip();
    }
    const gukFall = fall && frame.knockout.winner === "opponent" ? fall : null;
    const opponentFall = fall && frame.knockout.winner === "guk" ? fall : null;
    const entryStep = footwork(frame.time, frame.section.start + .16);
    const special = opponent === 'efim' ? frame.events.find(event => event.response === 'combo') : null;
    const specialAge = special ? frame.time - special.hit : Infinity;
    const power = pulse(specialAge, -.63, -.14, .19);
    const efimLift = 40 * pulse(specialAge, -.48, -.10, .145);
    const combo = special && frame.results[special.id] === 'success' ? [0, .21, .42].map((at,index) => ({
      at, type: ['nose', 'body', 'hook'][index], amount: pulse(specialAge, at - .078, at, at + .135),
    })).findLast(punch => punch.amount > 0) : null;
    const counter = combo && combo.at > 0 ? offensivePose(combo.type, 0, combo.amount) : null;
    const leftMotion = { ...entryStep, ...motions.left, ...counter, boxing: closeBout };
    const rightMotion = { ...entryStep, ...motions.right, boxing: closeBout };
    if (combo && combo.at > 0) {
      rightMotion.lean = -.58 * combo.amount;
      rightMotion.headTilt = -.35 * combo.amount;
      rightMotion.crouch = combo.type === 'body' ? .4 * combo.amount : .1;
    }
    const leftAttack = leftMotion.attack || 0;
    const rightAttack = rightMotion.attack || 0;
    const gap = motions.response === "pull" && motions.successful ? 7 * Math.max(0, -(leftMotion.lean || 0)) : 0;
    const gukX = closeBout ? mix(96, 123, approach) + 10*weight + 9*leftAttack - gap : 130 + entryStep.x + leftAttack * 10 - gap;
    const opponentX = closeBout ? mix(288, 262, approach) - 13*weight - 9*rightAttack : 254 - entryStep.x - rightAttack * 10 - power * 13;
    const animationTime = relevantKO ? Math.min(frame.time, frame.knockout.at) : frame.time;
    const gukScale = closeBout ? mix(1.12,1.00,pullBack) : 1.07;
    const opponentScale = closeBout ? mix(1.13,1.00,pullBack) : 1.07;
    const pointForGuk = faceContact(opponent, opponentX, opponentScale, -1, animationTime, rightMotion, combo?.type ?? motions.type, floor - efimLift);
    const pointForOpponent = faceContact("guk", gukX, gukScale, 1, animationTime, leftMotion, motions.attackType, floor);
    const block = standingPose("guk", animationTime, leftMotion).frontHand;
    const blockContact = [gukX + (block[0] + 8) * gukScale, floor + (block[1] - 4) * gukScale];
    const evasiveTarget = motions.parried ? blockContact : [pointForOpponent[0], pointForOpponent[1] - 24];
    const left = gukFall || attachContact(leftMotion, pointForGuk, gukX, gukScale, 1, floor);
    const right = opponentFall || attachContact(rightMotion, motions.successful ? evasiveTarget : pointForOpponent, opponentX, opponentScale, -1, floor - efimLift);
    if (fall?.land > .85) {
      const x = gukFall ? gukX - 49 : opponentX + 49;
      oval(ctx, "rgba(98,33,57,.56)", x, floor + 4, 11, 3);
      box(ctx, "#773045", x - 7, floor + 3, 20, 2);
      box(ctx, "#9b4654", x - 3, floor + 3, 10, 1);
    }
    drawFighter(ctx, "guk", gukX, floor, gukScale, 1, animationTime, frame.gukHP, left, gukFall);
    if (power > 0) specialArc(ctx, opponentX - 18, floor - 68 - efimLift * .45, power, frame.time);
    drawFighter(ctx, opponent, opponentX, floor - efimLift, opponentScale, -1, animationTime, frame.opponentHP, right, opponentFall, floor);
    if (motions.parried) impactParticles(ctx, blockContact[0], blockContact[1], motions.impact + .061, true, false, true);
    if (motions.trigger) {
      const type = motions.type || "jaw";
      const location = motions.successful ? pointForGuk : pointForOpponent;
      const cleanContact = motions.successful && type === "jaw" && frame.opponentHP >= 75 && !motions.final;
      impactParticles(ctx, location[0], location[1], motions.impact, motions.successful, motions.final, cleanContact);
    }
    if (combo && combo.at > 0) impactParticles(ctx, pointForGuk[0], pointForGuk[1], specialAge-combo.at, true, false, false);
    ctx.restore();
    if (elapsed !== null) finishMark(ctx, elapsed);
  }

  let duelForest;
  let livingForest;

  function forestTree(paint,x,width,foot,direction,colors,noise) {
    const [dark,bark,light,rim]=colors;
    paint.save();
    paint.translate(x,foot);
    paint.scale(direction,1);
    const points=coords=>coords.flatMap(([dx,dy])=>[dx*width,dy]);
    shape(paint,dark,points([[-1.28,5],[-.62,-3],[-.29,-18],[-.43,-41],[-.84,-61],[-.79,-foot],
      [.17,-foot],[.30,-63],[.21,-57],[.98,-71],[1.41,-73],[1.47,-68],[.80,-61],[.43,-47],
      [.32,-32],[.55,-15],[.78,-7],[1.30,1],[.72,1],[.36,-4],[.10,1],[-.42,1],[-.79,4]]));
    shape(paint,bark,points([[-.83,-foot],[-.35,-foot],[-.09,-61],[-.13,-46],[.02,-30],[-.03,-17],
      [.16,-7],[-.13,-3],[-.26,-9],[-.51,-3],[-.92,1],[-.49,-10],[-.31,-25],[-.43,-44],[-.63,-57]]));
    stroke(paint,light,points([[-.53,-foot],[-.44,-65],[-.28,-54],[-.24,-39],[-.12,-29],[-.19,-17],[-.42,-11],[-.55,-5]]),2);
    stroke(paint,rim,points([[1.40,-70],[.89,-67],[.51,-57],[.25,-50],[.12,-43]]));
    stroke(paint,light,points([[.20,-17],[.39,-9],[.75,-4],[1.17,0]]),2);
    stroke(paint,dark,points([[-.26,-58],[-.12,-49],[-.17,-40],[-.07,-34]]),2);
    for(let i=0;i<19;i++) {
      const rx=(-.59+noise()*.70)*width, ry=-16-noise()*66;
      if (ry< -foot) continue;
      stroke(paint,i%3 ? light : rim,[rx,ry,rx+1,ry+1+noise()*4]);
    }
    paint.restore();
  }

  function forestStone(paint,x,y,width,height,noise) {
    shape(paint,'#20292e',[x-4,y,x+2,y-height+3,x+width*.29,y-height,x+width*.79,y-height+2,
      x+width,y-5,x+width-2,y+2,x+width*.24,y+3]);
    shape(paint,'#393c39',[x-1,y-5,x+3,y-height+4,x+width*.30,y-height+1,x+width*.74,y-height+3,
      x+width-3,y-6,x+width*.46,y-4]);
    stroke(paint,'#586258',[x,y-6,x+3,y-height+4,x+width*.31,y-height+1,x+width*.75,y-height+3]);
    stroke(paint,'#222d2e',[x+width*.35,y-height+2,x+width*.42,y-height+6,x+width*.38,y-4]);
    for(let i=0;i<6;i++) {
      const xx=x+3+noise()*(width-5), yy=y-height+4+noise()*Math.max(1,height-7);
      box(paint,i%2 ? '#566150' : '#6e7153',xx,yy,1+noise()*3,1);
    }
  }

  function forestFace(paint,face,time) {
    const {x,y,width,height,side,offset,cycle,bark,light,iris}=face;
    const phase=(time+offset)%cycle;
    const inhaling=smooth((phase-.22)/.96)*(1-smooth((phase-1.42)/.73));
    const eyes=smooth((phase-.41)/.22)*(1-smooth((phase-2.22)/.23))
      *(1-.84*pulse(phase,1.53,1.64,1.76));
    const mouth=Math.round(1+inhaling*6);
    paint.save();
    paint.translate(x,y);
    paint.scale(width*side,height);
    shape(paint,'#202a2d',[-11,-14,-8,-18,-3,-16,1,-17,5,-12,9,-11,11,-4,9,3,7,8,9,14,4,16,-1,13,-6,16,-10,9,-9,4,-13,-4]);
    shape(paint,bark,[-10,-14,-7,-16,-4,-13,0,-13,4,-11,8,-10,9,-5,6,-3,8,2,6,8,7,12,4,14,0,10,-4,13,-7,11,-7,6,-10,3,-11,-4]);
    stroke(paint,light,[-9,-13,-7,-14,-5,-11,-3,-11,0,-8,3,-9,7,-8,9,-5],2);
    stroke(paint,'#282e2e',[-10,4,-7,5,-6,8,-3,9,-2,13,-3,17],1);
    stroke(paint,light,[-7,1,-6,3,-3,4,-2,6],1);
    stroke(paint,'#252b2b',[6,3,8,5,6,9,6,12,9,16],1);
    shape(paint,'#232a2b',[-10,-7,-6,-9,-3,-8,-1,-5,-3,-3,-8,-3,-10,-4]);
    shape(paint,'#252d2d',[1,-5,3,-7,6,-8,8,-7,9,-4,5,-3,2,-3]);
    for (const [left,cy] of [[-8,-6],[3,-5]]) {
      if (eyes>.31) {
        const aperture=Math.max(1,Math.round(eyes*3));
        box(paint,'#765c48',left-1,cy,6,aperture+1);
        box(paint,iris,left,cy+1,4,aperture);
        box(paint,'#28262c',left+2,cy+1,1,aperture);
        if (aperture>=2) box(paint,'#f1d49a',left,cy+1,1,1);
      } else {
        stroke(paint,light,[left-1,cy,left+1,cy+1,left+4,cy]);
      }
    }
    shape(paint,light,[-2,-5,0,-7,2,-4,1,-1,3,1,1,3,-4,2,-3,0]);
    stroke(paint,'#262b2b',[0,0,1,1,0,2,-3,2]);
    shape(paint,'#25212a',[-6,6,-3,4,-1,4,0,5,3,4,5,5,6,7,4,6+mouth,0,7+mouth,-4,6+mouth]);
    stroke(paint,light,[-6,6,-3,4,-1,4,0,5,3,4,5,5]);
    if (mouth>=3) {
      stroke(paint,'#846c5a',[-4,7,-2,7,-1,8,1,8,3,7]);
      stroke(paint,'#4e393b',[-4,6+mouth,0,7+mouth,4,6+mouth]);
      stroke(paint,light,[-5,8+mouth,-1,9+mouth,2,9+mouth,5,8+mouth]);
    }
    stroke(paint,bark,[-7,-18,-5,-21,-5,-26]);
    stroke(paint,bark,[7,12,9,17,7,21,9,27],2);
    paint.restore();
  }

  const FOREST_FACES = [
    {x:19,y:47,width:1.04,height:1.05,side:1,offset:.60,cycle:4.7,bark:'#44473c',light:'#68604a',iris:'#d3aa64'},
    {x:172,y:44,width:1.09,height:1.12,side:-1,offset:2.41,cycle:5.7,bark:'#3e443b',light:'#605b48',iris:'#c1a179'},
    {x:148,y:35,width:.55,height:.70,side:1,offset:3.74,cycle:6.1,bark:'#374540',light:'#4b5448',iris:'#96ad83'},
  ];

  function forestBackdrop(ctx,time) {
    if (!duelForest) {
      const tile=document.createElement('canvas');
      tile.width=192;
      tile.height=108;
      const paint=tile.getContext('2d');
      const noise=rand(3719);
      box(paint,'#26343c',0,0,192,108);
      oval(paint,'#344e57',107,43,76,43);
      oval(paint,'#405b62',108,40,52,37);
      oval(paint,'#536c70',109,29,25,22);
      oval(paint,'#a4a493',109,28,12,12);
      oval(paint,'#c7c1a8',112,25,9,8);
      stroke(paint,'#788d8d',[94,37,106,38,122,36,141,37]);
      stroke(paint,'#668085',[86,40,108,41,134,40]);
      for (let i=0;i<19;i++) {
        const x=i*11+noise()*8-5, width=2+noise()*2, foot=69+noise()*9;
        if (x>98 && x<119) continue;
        const colors=i%2 ? ['#344b55','#3a5058'] : ['#30454f','#3b525a'];
        shape(paint,colors[0],[x-3,0,x+width,0,x+width-1,36,x+width+3,foot,x-3,foot,x,41]);
        stroke(paint,colors[1],[x+2,foot,x+3,31,x,17,x+4,1]);
        stroke(paint,colors[0],[x+2,38,x-4,34,x-9,25,x-17,21]);
      }
      shape(paint,'#435953',[0,64,28,65,56,60,78,65,105,66,129,63,149,58,173,63,192,59,192,77,0,77]);
      shape(paint,'#26383a',[0,75,31,73,53,75,77,71,105,73,124,71,145,73,167,69,192,73,192,84,0,84]);
      for (const [x,y,width,height] of [[70,78,13,16],[86,79,8,7],[129,78,8,9],[137,76,12,18]]) {
        forestStone(paint,x,y,width,height,noise);
      }
      for (let i=0;i<18;i++) {
        const x=35+noise()*125, y=69+noise()*10;
        stroke(paint,i%4 ? '#526869' : '#708385',[x,y,x+3+noise()*13,y]);
      }
      shape(paint,'#333b37',[0,80,40,82,72,80,96,81,120,80,155,83,192,78,192,108,0,108]);
      shape(paint,'#4b4a3e',[0,93,26,92,55,89,80,88,103,87,135,90,174,90,192,94,192,108,0,108]);
      stroke(paint,'#5e604c',[29,92,59,89,77,89,89,87,106,87,124,89,153,89],2);
      for (let i=0;i<58;i++) {
        const x=noise()*192,y=86+noise()*22;
        const color=(y>94 ? ['#5b5948','#3b3e39','#696754'] : ['#505449','#737260','#3d473e'])[i%3];
        stroke(paint,color,[x,y,x+1+noise()*(y>97 ? 16 : 8),y]);
      }
      forestTree(paint,53,8,83,-1,['#262f35','#353e3e','#46504a','#555d51'],noise);
      forestTree(paint,151,9,85,1,['#222e34','#343e3e','#424c49','#535e54'],noise);
      forestTree(paint,20,23,92,1,['#17252c','#303633','#4a4b40','#69624d'],noise);
      forestTree(paint,177,24,91,-1,['#1c292f','#2d3634','#40463d','#5a5747'],noise);
      for (const [x,y,w,h] of [[1,102,22,10],[28,99,16,6],[162,104,26,12],[182,106,15,7],[116,107,13,5]]) {
        forestStone(paint,x,y,w,h,noise);
      }
      for (let i=0;i<20;i++) {
        const x=i<10 ? noise()*47 : 149+noise()*42, y=86+noise()*19;
        stroke(paint,i%2 ? '#5d6650' : '#747c57',[x-2,y-2,x,y,x+2,y-4]);
      }
      shape(paint,'#192a30',[0,0,73,0,65,4,50,5,41,8,25,10,14,16,0,13]);
      shape(paint,'#1c2a30',[131,0,192,0,192,14,174,13,162,9,156,9,149,5,138,4]);
      duelForest=tile;
      livingForest=document.createElement('canvas');
      livingForest.width=tile.width;
      livingForest.height=tile.height;
    }
    const ink=livingForest.getContext('2d');
    ink.drawImage(duelForest,0,0);
    for(const face of FOREST_FACES) forestFace(ink,face,time);
    ctx.imageSmoothingEnabled=false;
    ctx.drawImage(livingForest,0,0,W,H);
  }

  function forestDebris(ctx,age) {
    for(const stone of DESCENT_STONES) {
      const duration=.48+stone.delay*.46;
      const local=age-stone.delay;
      if (local<0) continue;
      const progress=clamp(local/duration);
      const landed=Math.max(0,local-duration);
      const floor=183+stone.depth;
      const x=166+stone.x*mix(.28,1,progress)+Math.sign(stone.x)*5*smooth(landed/.34);
      const bounce=landed<.31 ? 10*Math.abs(Math.sin(landed*27))*(1-smooth(landed/.31)) : 0;
      const y=mix(-21,floor,progress*progress)-bounce;
      if (progress>.75) oval(ctx,'#262a2994',x,floor+3,stone.size+.5,1.5);
      descentStone(ctx,x,y,stone.size,stone.turn*progress+stone.turn*.3*smooth(landed/.29));
      if (landed>0 && landed<.24) {
        ctx.save();
        ctx.globalAlpha=1-landed/.24;
        for(let i=0;i<4;i++) box(ctx,'#a39182',x+(i-1.5)*(3+landed*26),floor-1-(i%3)*landed*29,2,1);
        ctx.restore();
      }
    }
  }

  function forestGroundBlood(ctx,frame) {
    for (const contact of window.Level3Chart.boxingContacts(frame,'efim')) {
      const landed=contact.result==='success';
      const {response}=contact.event;
      if (response==='sweep-hop' || response==='split-punch') continue;
      const {eruptions,punisher,fireVents,laserFatality}=window.Level3Chart.duelVolley;
      if (response==='finish' && laserFatality(frame)) continue;
      const vent=eruptions.indexOf(contact.event);
      const x=response==='duel-body-kick' ? 233
        : response==='duel-parry' || response==='duel-slip' || response==='duel-high-evade' ? 184
        : response==='skull-duck' ? FOREST_BOUT.gukX+11 : response==='jump-kick' ? FOREST_BOUT.efimX-13
        : contact.event===punisher ? 99 : vent>=0 ? landed ? 260 : fireVents[vent]
        : response==='uppercut' ? 184 : response==='spin-kick' ? DUEL_CORNER.efimX-13
        : response==='finish' ? (landed ? DUEL_CORNER.efimX-14 : DUEL_CORNER.gukX+11) : landed ? 208 : 154;
      if (response==='finish' && !landed && frame.results[contact.event.fatalityAfter]==='success') continue;
      settledBlood(ctx,x,194,contact,frame.time,landed ? 1 : -1);
    }
  }

  const FOREST_BOUT = { floor:193, gukX:111, efimX:273, gukScale:1.13, efimScale:1.07 };
  const DUEL_CORNER = { gukX:273, efimX:324, efimDownX:342 };
  const DAZED_EFIM_X = 334;
  const EFIM_DAZE_DELAY = 1.30;
  const EFIM_DAZE_LOOP = [1,0,0,1,2,2];

  function efimDazedCel(time) {
    const {spinKick}=window.Level3Chart.duelVolley;
    const age=Math.max(0,time-spinKick.hit-EFIM_DAZE_DELAY);
    return EFIM_DAZE_LOOP[Math.floor(age*15)%EFIM_DAZE_LOOP.length];
  }

  function forestOpeningAction(frame) {
    const [skull,kick,sweep]=frame.events;
    const {castAt,kickLead,kickLand,stepPlants,sweepLead,sweepFall,sweepLand,homeAt}=window.Level3Chart.duelOpening;
    const {time,inputs,mode,results}=frame;
    if (time<skull.start || time>=homeAt) return null;
    const {floor,gukX,efimX}=FOREST_BOUT;
    const castX=efimX-45;
    const contactX=gukX+11;
    const contactY=floor-80;
    const skullAge=time-skull.hit;
    const kickAge=time-kick.hit;
    const skullResult=results[skull.id];
    const kickResult=results[kick.id];
    const duckAt=Math.max(inputs[skull.id] ?? (mode==='watch' ? skull.hit-.31 : Infinity),skull.hit-.24);
    const launchAt=Math.max(inputs[kick.id] ?? (mode==='watch' ? kick.hit-.31 : Infinity),kick.hit-kickLead);
    const pose={gukX,efimX,gukCel:0,efimCel:0,gukAir:0,gukSheet:'duel-guk',contactX,contactY,kickAge};

    if (time<castAt) pose.efimCel=3;
    else if (time<skull.hit-.16) pose.efimCel=9;
    if (time>=castAt && (skullAge<0 || skullResult==='success')) {
      const travel=(time-castAt)/(skull.hit-castAt);
      const x=mix(castX,contactX,travel);
      if (x>-25) pose.fireX=x;
    }
    if (time>=duckAt && skullAge<.17) pose.gukCel=2;
    if (skullResult==='miss' && skullAge<.34) {
      pose.gukCel=skullAge<.285 ? 8 : 0;
      pose.gukX-=15*pulse(skullAge,0,.105,.34);
      pose.skullImpact=skullAge;
    }

    const approachX=efimX-61;
    if (time>=launchAt && kickAge<kickLand) {
      const travel=smooth((time-launchAt)/(kick.hit-launchAt));
      pose.gukX=mix(gukX,approachX,travel)+3*pulse(kickAge,-.045,.055,kickLand);
      pose.gukAir=28*pulse(time,launchAt,kick.hit-.02,kick.hit+kickLand);
      pose.gukCel=kickAge<-.10 || kickAge>.10 ? 7 : 6;
    } else if (kickResult==='skipped' && kickAge<stepPlants[1]) {
      const [first,second]=stepPlants;
      const steps=smooth(kickAge/first)+smooth((kickAge-first)/(second-first));
      pose.gukX=mix(gukX,approachX,steps/2);
      pose.gukSheet='walk';
      pose.gukCel=GUK_STREET_WALK[Math.min(5,Math.floor(kickAge/second*6))];
    } else if (kickResult==='success' || kickResult==='skipped') {
      pose.gukX=approachX;
      if (kickResult==='success' && kickAge<kickLand+.08) pose.gukCel=2;
    }
    if (kickResult==='success' && kickAge<.37) {
      pose.kickHit=true;
      if (kickAge>=.02 && kickAge<.275) pose.efimCel=7;
      pose.efimX+=12*pulse(kickAge,.015,.11,.34);
    }
    if (time>=sweep.start) {
      const age=time-sweep.hit;
      const jumpAt=Math.max(inputs[sweep.id] ?? (mode==='watch' ? sweep.hit-.31 : Infinity),sweep.hit-sweepLead);
      pose.efimCel=age>=-.07 && age<.13 ? 5 : age<-.07 ? 2 : 0;
      if (time>=jumpAt && age<sweepLand) {
        pose.gukCel=7;
        pose.gukAir=30*pulse(time,jumpAt,sweep.hit+.018,sweep.hit+sweepLand);
      }
      if (results[sweep.id]) {
        const hit=results[sweep.id]==='miss';
        const retreat=smooth((age-(hit ? 0 : .055))/(homeAt-sweep.hit-(hit ? 0 : .055)));
        pose.gukX=mix(approachX,gukX,retreat);
        if (hit && age<.58) {
          pose.gukCel=age<.10 ? 9 : age<sweepFall ? 10 : age<.47 ? 11 : 2;
          pose.gukAir=11*pulse(age,0,.09,sweepFall);
          pose.sweepImpact=age;
        } else if (!hit && age>=sweepLand) {
          pose.gukSheet='walk';
          pose.gukCel=GUK_STREET_WALK[5-Math.min(5,Math.floor((age-sweepLand)/(homeAt-sweep.hit-sweepLand)*6))];
        }
      }
    }
    return pose;
  }

  function duelOpeningEffects(ctx,opening,time) {
    const {fireX,contactX,contactY,skullImpact,kickHit,kickAge,sweepImpact}=opening;
    if (fireX!==undefined) {
      duelSkull(ctx,fireX,contactY,time);
    }
    if (skullImpact!==undefined) {
      impactParticles(ctx,contactX,contactY,skullImpact,false,true,false);
      for(let i=0;i<12;i++) {
        const angle=i*2.39;
        const reach=4+skullImpact*(48+i*4);
        box(ctx,i%2 ? '#ff7a42' : '#ffcc75',contactX+Math.cos(angle)*reach,
          contactY+Math.sin(angle)*reach+skullImpact*skullImpact*180,2+i%3,2);
      }
      bloodBurst(ctx,contactX,contactY,skullImpact,-1);
    }
    if (kickHit) {
      const x=FOREST_BOUT.efimX-13, y=FOREST_BOUT.floor-61;
      impactParticles(ctx,x,y,kickAge,true,false,false);
      bloodBurst(ctx,x,y,kickAge,1);
    }
    if (sweepImpact!==undefined) {
      const y=FOREST_BOUT.floor-7;
      const x=FOREST_BOUT.efimX-61;
      impactParticles(ctx,x,y,sweepImpact,false,false,true);
      const age=sweepImpact-window.Level3Chart.duelOpening.sweepFall;
      if (age>=0 && age<.21) {
        ctx.save();
        ctx.globalAlpha=1-age/.21;
        for(let i=0;i<8;i++) box(ctx,'#b8a98b',opening.gukX-16-i*3-age*i*11,y+4-age*(i%3)*15,2+i%2,1);
        ctx.restore();
      }
    }
  }

  const DUEL_SKULL_PIXELS = [
    '.......1111111.........',
    '.....11244433211.......',
    '....1245554443321......',
    '...124555544443221.....',
    '..12455544444433221....',
    '..14555444444333321....',
    '.124554444433232221...',
    '.145544444333223321...',
    '.145544334433113321...',
    '1244431113431123321...',
    '1244411111342233321...',
    '124431161134333321....',
    '.1431111134433321.....',
    '.143224443433221......',
    '.13244343133321.......',
    '..1243111243221.......',
    '..124441134221........',
    '...12444444221........',
    '...1414141211.........',
    '..12444444321.........',
    '..12343433321.........',
    '...112222211..........',
    '.....11111............',
  ];
  const DUEL_SKULL_INK = ['','#2a181f','#68464a','#ad765d','#e3bc85','#fff2c4','#f27446'];
  let duelSkullArt;

  function duelSkull(ctx,x,y,time,angle=0) {
    if (!duelSkullArt) {
      duelSkullArt=document.createElement('canvas');
      duelSkullArt.width=DUEL_SKULL_PIXELS[0].length;
      duelSkullArt.height=DUEL_SKULL_PIXELS.length;
      const ink=duelSkullArt.getContext('2d');
      for (const [row,pixels] of DUEL_SKULL_PIXELS.entries()) {
        for (const [col,pixel] of [...pixels].entries()) {
          if (pixel!=='.') box(ink,DUEL_SKULL_INK[pixel],col,row,1,1);
        }
      }
    }
    const phase=Math.floor(time*24);
    ctx.save();
    ctx.translate(Math.round(x),Math.round(y));
    ctx.save();
    ctx.rotate(angle);
    for (let distance=-9;distance<45;distance+=2) {
      const falloff=1-clamp((distance+5)/51);
      const flutter=Math.sin(distance*.22-phase*.71);
      const center=Math.round(flutter*(3-2*falloff));
      const width=Math.max(1,Math.round((9+flutter*3)*falloff));
      box(ctx,'#5b2635',distance,center-width-2,2,width*2+4);
      box(ctx,'#b53833',distance,center-width,2,width*2);
      if (width>2) box(ctx,'#ee6d39',distance,center-width+2,2,width*2-3);
      if (width>4) box(ctx,'#ffd583',distance,center-2,2,width-1);
    }
    for (let i=0;i<9;i++) {
      const drift=(phase*3+i*11)%42;
      const side=i%2 ? -1 : 1;
      box(ctx,i%3 ? '#e56b40' : '#ffcc75',9+drift,side*(7+drift*.14+i%3*3),i%3+1,1);
    }
    ctx.restore();
    ctx.drawImage(duelSkullArt,-10,-12);
    ctx.restore();
  }

  function duelPressure(frame,pose,pressed,upperHit) {
    const {pressure,fireVents}=window.Level3Chart.duelVolley;
    const {time,results}=frame;
    const {gukX,efimX,floor}=FOREST_BOUT;
    const enter=smooth((time-100.84)/.25);
    const exit=smooth((time-(pressure.at(-1).hit+.15))/.31);
    pose.gukX=mix(mix(gukX,174,enter),fireVents[0],exit);
    pose.efimX=mix(mix(upperHit ? efimX : 197,232,enter),efimX,exit);
    if (enter<1 || exit>0 && exit<1) {
      const step=Math.floor((time-100.84)*13);
      pose.gukSheet='walk';
      pose.gukCel=GUK_STREET_WALK[step%GUK_STREET_WALK.length];
      pose.efimCel=step%2;
    }
    for (const cue of pressure) {
      const age=time-cue.hit;
      if (age<-.25 || age>.29) continue;
      const active=pressed(cue);
      const reach=pulse(age,-.25,-.015,.29);
      const contact=age>=-.058 && age<.11;
      const result=results[cue.id];
      if (!cue.attack) {
        if (!active) continue;
        const bodyKick=cue.response==='duel-body-kick';
        pose.gukX+=(bodyKick ? 16 : 14)*reach;
        pose.efimX+=bodyKick ? 8*pulse(age,0,.10,.27) : 15*reach;
        pose.gukCel=contact ? bodyKick ? 3 : 4 : 0;
        if (age>=0 && age<.19 && !bodyKick) pose.guardImpact=[232,floor-69,age];
        if (result==='success' && bodyKick && age>=0 && age<.29) {
          pose.efimCel=7;
          pose.bodyKickContact=contact;
          pose.impacts.push([233,floor-40,age,true]);
        }
      } else {
        const parry=cue.response==='duel-parry';
        const high=cue.response==='duel-high-evade';
        pose.efimX-=15*reach;
        pose.efimCel=contact || age>=.11 && age<.17 ? (parry ? 4 : high ? 6 : 5) : high && age<.19 ? 8 : 1;
        if (high) pose.efimAir=35*pulse(age,-.23,-.025,.24);
        if (active) {
          pose.gukX-=(parry ? 4 : high ? 22 : 36)*reach;
          pose.gukCel=parry && contact ? 4 : 2;
          if (parry && age>=0 && age<.19) pose.guardImpact=[176,floor-70,age];
        } else if (result==='miss' && age>=0) {
          pose.gukX-=9*pulse(age,0,.09,.26);
          pose.gukCel=parry || high ? 8 : 9;
          if (age<.23) pose.impacts.push([184,floor-(high ? 76 : parry ? 61 : 18),age,false]);
        }
        if (Math.abs(age)<.15) pose.gukSheet='duel-guk';
      }
    }
  }

  function duelVolleyAction(frame) {
    const {uppercut,eruptions,punisher,splitPunch,chargeAt,ventLead,punisherLead,fireVents,juggle,shadowKickMotion}=window.Level3Chart.duelVolley;
    const {landAt}=window.Level3Core.boxingDefeat;
    const {time,results,inputs,mode}=frame;
    if (time<99.20 || time>=110.20 || time>=splitPunch.start && results[eruptions[2].id]==='success') return null;
    const {gukX,efimX,floor}=FOREST_BOUT;
    const pose={gukX,efimX,gukCel:0,efimCel:0,gukAir:0,efimAir:0,gukSheet:'duel-guk',impacts:[],vents:[]};
    const pressed=cue=>(inputs[cue.id] ?? (mode==='watch' ? cue.hit-.28 : Infinity))<=time;
    const upperAge=time-uppercut.hit;
    const upperHit=results[uppercut.id]==='success';
    const firstVent=eruptions[0].hit-.38;
    const gathering=time>=chargeAt && time<eruptions[0].hit-ventLead;
    const stepIn=smooth((time-99.20)/.64);
    if (time<100.84) {
      pose.efimX=mix(efimX,197,stepIn);
      if (stepIn<1) pose.efimCel=Math.floor((time-99.2)*12)%2 ? 1 : 0;
      if (pressed(uppercut) && upperAge>-.24 && upperAge<.29) {
        pose.gukX+=47*pulse(upperAge,-.24,-.015,.29);
        pose.gukCel=upperAge<-.10 ? 2 : upperAge<.13 ? 5 : 0;
      }
      if (upperHit && upperAge>=0) {
        pose.efimX+=76*smooth(upperAge/.48);
        pose.efimAir=35*pulse(upperAge,.02,.20,.53);
        pose.efimCel=upperAge<.085 ? 7 : upperAge<.49 ? 10 : upperAge<.57 ? 11 : 0;
        if (upperAge<.5) pose.impacts.push([184,111,upperAge,true]);
      }
      return pose;
    }

    if (time<firstVent) duelPressure(frame,pose,pressed,upperHit);
    else pose.gukX=fireVents[0];
    if (gathering) {
      pose.efimCel=3;
      pose.charge=.32+.68*smooth((time-chargeAt)/.37);
    }
    if (time<firstVent) return pose;
    const airborne=juggle(time,results,landAt);
    for (const [index,cue] of eruptions.entries()) {
      const age=time-cue.hit;
      if (age<-.38) continue;
      const x=fireVents[index];
      const hit=results[cue.id]==='miss';
      const dodge=pressed(cue);
      const contact=juggle(cue.hit,results,landAt);
      const reach=dodge ? 65 : (contact?.lift ?? 0)+(index===0 ? 52 : 39);
      if (age<.54) pose.vents.push({x,age,reach,ventLead,duck:dodge && index===1,risingHit:hit,index});
      if (age<.19) pose.efimCel=age<-ventLead ? 3 : 9;
      pose.gukX=x;
      const after=fireVents[index+1];
      if (hit) {
        if (age>=0 && age<.43) pose.impacts.push([x,floor-reach,age,false]);
      } else if (dodge) {
        if (index===0) {
          const retreat=smooth((age+.21)/.27);
          pose.gukX=mix(x,after,retreat);
          if (retreat>0 && retreat<1) {
            pose.gukSheet='walk';
            pose.gukCel=GUK_STREET_WALK[5-Math.min(5,Math.floor(retreat*6))];
          }
        } else if (index===1) {
          pose.gukX=mix(x,after,smooth((age-.05)/.33));
          if (age>=-.18 && age<.23) pose.gukCel=2;
        } else {
          const {lead,wall,rebound}=shadowKickMotion;
          const pressAt=inputs[cue.id] ?? cue.hit-.28;
          const launchAt=Math.max(pressAt,cue.hit-lead);
          const travel=smooth((time-launchAt)/(cue.hit-launchAt));
          const follow=smooth((age-.16)/(wall-.16));
          pose.gukX=mix(mix(x,232,travel),DUEL_CORNER.gukX,follow);
          if (travel>0 && age<.15) {
            pose.gukCel=3;
            pose.greenAge=age;
          } else if (travel===0 || age<.18) {
            pose.gukCel=2;
          } else if (follow<1) {
            pose.gukSheet='walk';
            pose.gukCel=GUK_STREET_WALK[Math.floor(age*14)%6];
          }
          if (results[cue.id]==='success') {
            const flight=clamp(age/wall);
            const bounce=clamp((age-wall)/(rebound-wall));
            pose.efimX=mix(mix(efimX,350,1-(1-flight)**1.55),DUEL_CORNER.efimX,bounce);
            pose.efimAir=age<wall ? 14*flight+34*Math.sin(Math.PI*flight) : 14*(1-bounce)+15*Math.sin(Math.PI*bounce);
            pose.efimCel=age<.11 ? 7 : age<rebound ? 10 : age<1.17 ? 11 : 2;
            if (age>=0 && age<.39) pose.impacts.push([efimX-13,floor-39,age,true]);
            if (age>=wall && age<wall+.27) pose.wallAge=age-wall;
          }
        }
      }
    }

    const finishAge=time-punisher.hit;
    if (airborne) {
      pose.juggle=true;
      pose.gukX=airborne.x;
      pose.gukAir=airborne.lift;
      pose.gukCel=airborne.landed ? 11 : finishAge>=0 || airborne.age>.08 ? 10 : 8;
      if (pose.gukCel===10) {
        const next=juggle(time+.04,results,landAt);
        pose.gukPitch=.23*clamp((next.lift-airborne.lift)/7,-1,1)*clamp(airborne.lift/24);
      }
      if (finishAge>=-punisherLead) {
        const caught=juggle(punisher.hit,results,landAt);
        const approach=smooth((finishAge+punisherLead)/punisherLead);
        pose.efimX=mix(efimX,caught.x+47,approach)-15*smooth(finishAge/.34);
        pose.efimAir=(caught.lift+3)*pulse(finishAge,-punisherLead,0,.35);
        pose.efimCel=finishAge<-.12 ? 8 : finishAge<.15 ? 6 : finishAge<.35 ? 8 : 0;
        if (finishAge>=0 && finishAge<.45) pose.impacts.push([caught.x+6,floor-caught.lift-39,finishAge,false]);
      }
    }
    return pose;
  }

  function drawEruption(ctx,vent) {
    const {x,age,reach,ventLead,risingHit,index}=vent;
    const {floor}=FOREST_BOUT;
    const heat=pulse(age,-.38,-.105,.47);
    const rise=1-(1-clamp((age+ventLead)/ventLead))**2;
    const collapse=1-smooth((age-.05)/.33);
    const height=(reach+3)*rise*collapse;
    const phase=Math.floor((age+ventLead)*27)+index*7;
    ctx.save();
    ctx.globalAlpha=.66*heat;
    oval(ctx,'#52303e',x,floor+1,26+heat*5,6);
    oval(ctx,'#8e3d3b',x,floor+1,19+heat*6,4);
    oval(ctx,'#d3653c',x,floor,12+heat*3,2);
    stroke(ctx,'#f2ad65',[x-18,floor+1,x-10,floor-3,x-5,floor-2,x+1,floor-5,x+6,floor-1,x+13,floor-3,x+19,floor],1);
    stroke(ctx,'#dfa560',[x-5,floor-2,x-8,floor+1,x-13,floor+2],1);
    ctx.restore();
    if (height>0) {
      ctx.save();
      ctx.globalAlpha=.45+.55*collapse;
      for (let h=0;h<height;h+=2) {
        const ratio=h/height;
        const curl=Math.sin(h*.17-phase*.67);
        const offset=Math.round((curl*4+Math.sin(h*.10+phase*.41)*3)*Math.min(1,h/10));
        const spread=Math.round((13+curl*4)*(1-ratio*.64)*(.55+.45*collapse));
        const y=floor-h-2;
        box(ctx,'#652e40',x+offset-spread-2,y,spread*2+5,2);
        box(ctx,'#b74537',x+offset-spread,y,spread*2+1,2);
        box(ctx,'#ed7740',x+offset-Math.round(spread*.68),y,spread+1,2);
        if (spread>4) box(ctx,'#ffbf6a',x+offset-3+Math.round(curl*2),y,Math.round(spread*.64),2);
        if (spread>8 && curl>-.35) box(ctx,'#ffe9a7',x+offset,y,2,2);
      }
      ctx.restore();
    }
    if (age>=-ventLead) {
      const elapsed=age+ventLead;
      for (let i=0;i<18;i++) {
        const life=elapsed-(i%6)*.026;
        if (life<0 || life>.36) continue;
        const side=i%2 ? -1 : 1;
        const lift=life*(76+i%7*17)-life*life*110;
        const drift=x+side*(4+i%5*2+life*(24+i%4*11));
        ctx.save();
        ctx.globalAlpha=1-life/.36;
        box(ctx,i%3 ? '#ee793e' : '#ffda89',drift,floor-lift-3,i%4===0 ? 2 : 1,i%3===0 ? 3 : 1);
        ctx.restore();
      }
    }
    if (risingHit && age>=0 && age<.19) {
      const progress=smooth(age/.19);
      ctx.save();
      ctx.globalAlpha=1-progress;
      const radius=7+22*progress;
      stroke(ctx,'#ffb566',[x-radius,floor-reach+4,x-radius*.52,floor-reach-5-progress*8,
        x+radius*.42,floor-reach-6-progress*8,x+radius,floor-reach+2],2);
      stroke(ctx,'#e05248',[x-radius,floor-reach+5,x-radius*.63,floor-reach+10+progress*4,
        x+radius*.64,floor-reach+9+progress*4,x+radius,floor-reach+3],2);
      ctx.restore();
    }
  }

  function drawEruptionSkull(ctx,vent,time) {
    const {x,age,reach,duck,ventLead,risingHit,index}=vent;
    if (age<-ventLead || age>=(risingHit ? .12 : .33)) return;
    const {floor}=FOREST_BOUT;
    const rise=1-(1-clamp((age+ventLead)/ventLead))**2;
    const drift=(index===0 ? 18 : 12)*rise-(duck ? 270*Math.max(0,age+.065) : 0);
    const skullY=floor+5-(reach+5)*rise-15*smooth(age/.30);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0,0,W,floor);
    ctx.clip();
    ctx.globalAlpha=1-smooth(risingHit ? age/.12 : (age-.09)/.24);
    duelSkull(ctx,x+drift,skullY,time,duck ? Math.PI/2*(1-smooth((age+.13)/.13)) : Math.PI/2);
    ctx.restore();
  }

  let shadowKickArt;
  function greenKickTrail(ctx,x,y,age,scale) {
    const art=clubSheets['duel-guk'];
    if (!art) return;
    const {width,height,foot}=CLUB_CEL;
    if (!shadowKickArt) {
      shadowKickArt=document.createElement('canvas');
      shadowKickArt.width=width;
      shadowKickArt.height=height;
      const ink=shadowKickArt.getContext('2d');
      ink.drawImage(art,3*width,0,width,height,0,0,width,height);
      ink.globalCompositeOperation='source-atop';
      ink.fillStyle='#57ef65';
      ink.fillRect(0,0,width,height);
    }
    const strength=pulse(age,-.20,-.02,.16);
    ctx.save();
    for(let i=3;i>=1;i--) {
      ctx.globalAlpha=strength*(.60-i*.14);
      ctx.drawImage(shadowKickArt,Math.round(x-foot*scale-i*14),Math.round(y-102*scale),
        Math.round(width*scale),Math.round(height*scale));
    }
    ctx.restore();
    if (age>=-.095 && age<.10) {
      ctx.save();
      ctx.globalAlpha=.52*strength;
      shape(ctx,'#72ee6a',[x+19,y-40,x+32,y-34,x+48,y-35,x+52,y-43,x+58,y-43,x+57,y-31,x+45,y-28,x+30,y-29]);
      stroke(ctx,'#c6f77f',[x+2,y-31,x+19,y-32,x+31,y-30,x+49,y-29],2);
      ctx.restore();
    }
  }

  function splitPunchAction(frame) {
    const {splitPunch:cue}=window.Level3Chart.duelVolley;
    const {time,inputs,mode,results}=frame;
    const age=time-cue.hit;
    if (time<cue.start || age>=.48 || results[cue.requiresSuccess]!=='success') return null;
    const {gukX,efimX}=DUEL_CORNER;
    const press=inputs[cue.id] ?? (mode==='watch' ? cue.hit-.30 : Infinity);
    const dropAt=Math.max(press,cue.hit-.24);
    const active=time>=dropAt && age<.28;
    const struck=results[cue.id]==='success';
    const advance=active ? 5*pulse(age,-.18,0,.26) : 0;
    const doubledOver=struck && age>=.08;
    return {gukX:gukX+advance,efimX:efimX+(struck ? 9*pulse(age,0,.10,.46) : 0),gukAir:0,
      gukSheet:active ? 'duel-guk-split' : 'duel-guk',
      gukCel:active ? age<-.048 ? 0 : age<.14 ? 1 : 2 : 0,
      efimSheet:doubledOver ? 'duel-finish' : 'duel-efim',
      efimCel:doubledOver ? 2 : struck && age>=0 ? 7 : 0,
      impact:struck && age>=0 && age<.24 ? age : undefined};
  }

  function spinningKickAction(frame) {
    const {splitPunch,spinKick:cue}=window.Level3Chart.duelVolley;
    const {time,results,inputs,mode}=frame;
    const age=time-cue.hit;
    const struck=results[cue.id]==='success';
    if (time<splitPunch.hit+.48 || results[splitPunch.id]!=='success' || !struck && age>=.30) return null;
    const {gukX,efimX,efimDownX}=DUEL_CORNER;
    const press=inputs[cue.id] ?? (mode==='watch' ? cue.hit-.28 : Infinity);
    const turning=time>=Math.max(press,cue.hit-.24) && age<.19;
    const pose={gukX:gukX-17*pulse(age,-.23,-.025,.34)*Number(turning || struck),gukAir:0,
      gukCel:turning ? age<-.055 || age>=.095 ? 0 : 1 : 0,gukSheet:turning ? 'duel-finish' : 'duel-guk',
      efimX,efimCel:2,efimSheet:'duel-finish',efimAir:0};
    if (!struck) return pose;
    if (age>=.055) {
      const flight=clamp((age-.055)/.59);
      const rise=smooth((age-.91)/(EFIM_DAZE_DELAY-.91));
      const dazed=age>=EFIM_DAZE_DELAY;
      pose.efimSheet=dazed ? 'duel-efim-dazed' : 'duel-efim';
      pose.efimX=mix(mix(efimX,efimDownX,flight),DAZED_EFIM_X,rise);
      pose.efimAir=29*Math.sin(Math.PI*flight);
      pose.efimCel=dazed ? efimDazedCel(time) : age<.13 ? 7 : flight<1 ? 10 : age<.91 ? 11 : 2;
    }
    if (age>=0 && age<.26) pose.kickContact=age;
    return pose;
  }

  function fatalityAction(frame) {
    const {duelFinisher:cue}=window.Level3Chart.duelVolley;
    const {time,results}=frame;
    const age=time-cue.hit;
    if (time<cue.start || results[cue.fatalityAfter]!=='success') return null;
    const fall=clamp(age/.46);
    return {age,gukSheet:'duel-guk',gukX:DUEL_CORNER.gukX,gukAir:0,gukCel:0,
      efimX:mix(DAZED_EFIM_X,DUEL_CORNER.efimDownX,smooth(fall)),
      efimSheet:age<0 ? 'duel-efim-dazed' : 'duel-efim',
      efimCel:age<0 ? efimDazedCel(time) : fall<1 ? 10 : 11,efimAir:0};
  }

  let laserHeatSheet;

  function laserCutSurface(ctx,x,y,radius) {
    oval(ctx,'#561a2c',x,y,radius+1,3.8);
    oval(ctx,'#be3343',x,y-.45,radius,2.7);
    oval(ctx,'#f57868',x-1,y-.9,radius*.58,1.3);
    oval(ctx,'#f9d5a5',x+.6,y-.7,Math.max(1.4,radius*.34),1.35);
    box(ctx,'#7c3d43',x+.5,y,1,1);
  }

  function drawLaserVictimPiece(ctx,top,bottom,pivot,x,y,{angle=0,heat=0,bulge=0,cel=1}={}) {
    const sheet=clubSheets['duel-efim-dazed'];
    if (!sheet) return;
    const {width,foot}=CLUB_CEL;
    const {efimScale}=FOREST_BOUT;
    const sx=cel*width;
    ctx.save();
    ctx.translate(Math.round(x),Math.round(y));
    ctx.rotate(angle);
    ctx.scale(-efimScale*(1+bulge),efimScale*(1+bulge*.69));
    ctx.drawImage(sheet,sx,top,width,bottom-top,-foot,top-pivot,width,bottom-top);
    if (heat>0) {
      if (!laserHeatSheet) {
        laserHeatSheet=document.createElement('canvas');
        laserHeatSheet.width=sheet.width;
        laserHeatSheet.height=sheet.height;
        const ink=laserHeatSheet.getContext('2d');
        ink.drawImage(sheet,0,0);
        ink.globalCompositeOperation='source-atop';
        ink.fillStyle='#ff272dbf';
        ink.fillRect(0,0,sheet.width,sheet.height);
      }
      ctx.globalAlpha=heat;
      ctx.drawImage(laserHeatSheet,sx,top,width,bottom-top,-foot,top-pivot,width,bottom-top);
    }
    ctx.restore();
  }

  function drawEyeBeam(ctx,x,y,toX,toY,age,duration) {
    if (age<0 || age>=duration) return;
    const phase=Math.floor(age*36);
    const path=[x,y];
    for (let i=1;i<9;i++) {
      const progress=i/9;
      const flutter=Math.sin(i*1.72-phase*.9)*Math.sin(Math.PI*progress);
      path.push(mix(x,toX,progress),mix(y,toY,progress)+Math.round(flutter*1.7));
    }
    path.push(toX,toY);
    ctx.save();
    ctx.globalAlpha=.74+(phase%3)*.10;
    stroke(ctx,'#8a193f',path,8+(phase%2)*2);
    stroke(ctx,'#f2373e',path,5);
    stroke(ctx,'#fff0bb',path,2);
    for (let i=0;i<6;i++) {
      const p=((i*15+phase*9)%93+3)/100;
      const offset=(i%2===0 ? -1 : 1)*(2+i%3);
      box(ctx,i%2 ? '#ff8b67' : '#ffc28d',mix(x,toX,p),mix(y,toY,p)+offset,3,1);
    }
    box(ctx,'#fff7da',x-2,y-2,5,5);
    box(ctx,'#ffb082',toX-1,toY-2,4,4);
    ctx.restore();
  }

  const FATALITY_BLOOD_COLORS=['#8c1a34','#c42645','#eb3d52','#fb735e'];
  const FATALITY_BARK=[
    {x:31,y:130,width:12,height:42},
    {x:103,y:133,width:5,height:26},
    {x:303,y:135,width:6,height:25},
    {x:369,y:106,width:13,height:46},
  ];

  function makeFatalitySpray(count,seed,body) {
    const noise=rand(seed);
    return Array.from({length:count},(_,index)=>{
      const direction=index*2.39996;
      const launch=noise();
      const delay=noise()*(body ? .10 : .075);
      const size=1+Math.floor(noise()*3)+(index%11===0 ? 2 : 0);
      const color=FATALITY_BLOOD_COLORS[index%FATALITY_BLOOD_COLORS.length];
      if (index%5===0) {
        const bark=FATALITY_BARK[index/5%FATALITY_BARK.length];
        const dx=(noise()-.5)*bark.width*2, dy=(noise()-.5)*bark.height*2;
        const landX=bark.x+dx, landY=bark.y+dy;
        const flight=.13+Math.abs(DAZED_EFIM_X-landX)/540+noise()*.23;
        return {delay,flight,landX,landY,arc:12+launch*43,size,color,bark:true,drip:2+noise()*16};
      }
      const reach=index%6===0 ? W : 116+launch*190;
      const landX=clamp(DAZED_EFIM_X+Math.cos(direction)*reach*noise(),2,W-3);
      const landY=177+noise()*37;
      const flight=.22+Math.abs(DAZED_EFIM_X-landX)/600+noise()*.46;
      return {delay,flight,landX,landY,arc:9+launch*91,size,color,bark:false};
    });
  }

  const FATALITY_HEAD_SPRAY=makeFatalitySpray(65*5,1907,false);
  const FATALITY_BODY_SPRAY=makeFatalitySpray(52*5,7069,true);

  function drawFatalityStains(ctx,spray,age) {
    if (age<0) return;
    for (const mark of spray) {
      const settled=age-mark.delay-mark.flight;
      if (settled<0) continue;
      const {landX:x,landY:y,size,bark,drip}=mark;
      if (bark) {
        const run=drip*smooth(settled/.43);
        box(ctx,'#541627',x-1,y-1,size+1,size+run);
        box(ctx,'#93263c',x,y,size,Math.max(1,size*.55));
        if (size>2) box(ctx,'#ac3a47',x+1,y+run,size-2,2);
      } else {
        box(ctx,'#581727',x-size,y,size*2+1,1+size*.7);
        box(ctx,'#9b2940',x-size*.4,y,size*1.1,1);
      }
    }
  }

  function drawFatalityPools(ctx,age,pools) {
    for (const [x,y,delay,width,depth] of pools) {
      if (age<delay) continue;
      const spread=.18+.82*smooth((age-delay)/.39);
      const w=width*spread, h=depth*spread;
      shape(ctx,'#491321',[x-w,y,x-w*.73,y-h*.51,x-w*.47,y-h*.42,x-w*.28,y-h,
        x+w*.21,y-h*.68,x+w*.52,y-h*.75,x+w*.74,y-h*.24,x+w,y+h*.14,
        x+w*.62,y+h*.68,x+w*.26,y+h*.54,x-w*.13,y+h,x-w*.60,y+h*.59]);
      stroke(ctx,'#8e253b',[x-w*.77,y,x-w*.37,y-h*.33,x-w*.13,y-h*.61,x+w*.19,y-h*.36,x+w*.55,y-h*.45]);
      box(ctx,'#b9444f',x-w*.22,y-h*.37,Math.max(1,w*.17),1);
    }
  }

  const FATALITY_HEAD_POOLS=[
    [331,192,.27,44,9],[287,197,.45,30,7],[367,205,.49,23,6],
    [236,185,.56,22,6],[185,212,.72,25,5],[89,201,.88,17,5],
  ];
  const FATALITY_BODY_POOLS=[
    [334,199,.24,50,12],[284,210,.43,35,7],[236,200,.48,37,8],
    [181,190,.52,27,6],[128,207,.65,26,6],[64,194,.73,25,5],[21,209,.79,22,5],
  ];

  function drawLaserBurst(ctx,x,y,age,low,spray) {
    if (age<0 || age>1.38) return;
    const radius=(low ? 20 : 26)*pulse(age,-.01,.038,low ? .15 : .20);
    if (radius>0) {
      shape(ctx,'#a72b43',[x-2,y-radius*.82,x+radius*.26,y-3,x+radius,y-6,x+radius*.4,y+2,
        x+radius*.62,y+radius*.78,x+1,y+radius*.37,x-radius*.68,y+radius*.69,x-radius*.34,y+1,x-radius,y-4,x-3,y-3]);
      oval(ctx,'#ff674c',x,y,radius*.47,radius*.36);
      oval(ctx,'#ffdfaa',x,y,radius*.20,radius*.17);
    }
    ctx.save();
    if (!low && age<.18) {
      const progress=smooth(age/.18);
      const r=10+progress*36;
      ctx.globalAlpha=1-progress;
      stroke(ctx,'#ffae79',[x-r,y,x-r*.68,y-r*.59,x,y-r*.83,x+r*.66,y-r*.55,x+r,y,
        x+r*.62,y+r*.50,x,y+r*.71,x-r*.64,y+r*.49,x-r,y],age<.068 ? 2 : 1);
    }
    ctx.globalAlpha=1;
    for (const [index,drop] of spray.entries()) {
      const progress=(age-drop.delay)/drop.flight;
      if (progress<0 || progress>=1) continue;
      const px=mix(x,drop.landX,progress);
      const py=mix(y,drop.landY,progress)-4*drop.arc*progress*(1-progress);
      if (index%5===0) {
        const trail=Math.max(0,progress-.065);
        stroke(ctx,drop.color,[mix(x,drop.landX,trail),mix(y,drop.landY,trail)-4*drop.arc*trail*(1-trail),px,py],
          drop.size>3 ? 2 : 1);
      }
      box(ctx,drop.color,px,py,drop.size,drop.size*.73);
      if (drop.size>3) box(ctx,'#ff8670',px,py,2,1);
    }
    ctx.restore();
  }

  function drawNeckFountain(ctx,x,y,age) {
    if (age<0 || age>1.17) return;
    const {floor}=FOREST_BOUT;
    const flow=pulse(age,-.01,.095,.64);
    if (flow>0) {
      const height=(74+7*Math.sin(age*52))*flow;
      shape(ctx,'#751830',[x-4,y,x-5,y-height*.37,x-1,y-height*.61,x-3,y-height*.88,x+1,y-height,x+4,y-height*.83,
        x+2,y-height*.65,x+6,y-height*.34,x+4,y]);
      stroke(ctx,'#cf344b',[x-1,y,x+1,y-height*.43,x-1,y-height*.72,x+1,y-height*.91],2);
      stroke(ctx,'#f77d6e',[x+2,y-height*.29,x+3,y-height*.52,x+1,y-height*.74],1);
      stroke(ctx,'#9c223c',[x-3,y,x-13*flow,y-height*.47,x-22*flow,y-height*.58,x-29*flow,y-height*.51],3);
      stroke(ctx,'#d33a4b',[x+4,y,x+11*flow,y-height*.43,x+23*flow,y-height*.51,x+34*flow,y-height*.37],2);
    }
    const colors=['#8c2039','#ce304c','#ef4d60','#a72443'];
    for (let i=0;i<54*5;i++) {
      const t=age-i%43*.012;
      if (t<0) continue;
      const vx=(i%2===0 ? -1 : 1)*(15+(i*29)%158);
      const launchY=y-i%6*2;
      const vy=184+(i*37)%194;
      const py=launchY-vy*t+410*t*t;
      const px=x+vx*t;
      if (py>=floor) continue;
      if (t<.53 && i%4===0) stroke(ctx,colors[i%4],[px-vx*.023,py+4-(t*11),px,py],1);
      box(ctx,colors[i%4],px,py,i%5===0 ? 3 : 2,i%5===0 ? 3 : 1+i%2);
      if (i%7===0) box(ctx,'#f98b77',px,py,1,1);
    }
  }

  function drawFatalityBones(ctx,cues,age,sourceY) {
    if (age<0) return;
    const {floor}=FOREST_BOUT;
    for (const [index,bone] of cues.bones.entries()) {
      const p=clamp(age/bone.flight);
      const hop=clamp((age-bone.flight)/bone.hop);
      const landed=Math.max(0,age-bone.flight-bone.hop);
      const ground=floor+bone.depth;
      const hopHeight=4*(7+index%4*3)*hop*(1-hop);
      const lift=(ground-sourceY)*(1-p)+4*bone.lift*p*(1-p)+hopHeight;
      const slide=bone.hop*.34*(1-(1-hop)**2);
      const x=clamp(cues.boneOrigin+bone.vx*(Math.min(age,bone.flight)+slide),14,W-14);
      const y=ground-lift;
      const twitch=Math.sin(landed*(49+index%4*7))*Math.exp(-landed*12);
      const angle=bone.spin*Math.min(age,bone.flight)+.72*smooth(hop)+.19*twitch;
      if (p>.55) oval(ctx,'#211624b0',x,ground+2,11*bone.size,Math.max(1,2.4-lift*.04));
      ctx.save();
      ctx.translate(Math.round(x),Math.round(y-2));
      ctx.rotate(angle);
      ctx.scale(bone.size,bone.size);
      if (bone.kind==='spine') {
        stroke(ctx,'#4e2838',[-14,-1,-9,-3,-5,-2,0,0,6,2,13,1],7);
        stroke(ctx,'#b48472',[-14,-2,-9,-4,-5,-3,0,-1,6,1,13,0],4);
        for (let j=0;j<7;j++) {
          const dy=j<3 ? -4 : j<5 ? -2 : 0;
          box(ctx,j%2 ? '#f0d7b4' : '#ddad90',j*4-14,dy,3,4);
          box(ctx,'#875045',j*4-13,dy+3,2,2);
        }
      } else if (bone.kind==='ribs') {
        for (const offset of [-3,2]) {
          const arc=[-10,2+offset,-8,-2+offset,-4,-5+offset,2,-6+offset,8,-3+offset,10,1+offset,6,4+offset];
          stroke(ctx,'#59333e',arc,4);
          stroke(ctx,'#d7ad8a',arc,2);
          stroke(ctx,'#f4dbc3',[-7,-1+offset,-4,-4+offset,2,-5+offset,6,-3+offset],1);
        }
      } else if (bone.kind==='long') {
        shape(ctx,'#56303d',[-13,-2,-11,-5,-7,-5,-4,-2,6,-2,9,-5,13,-4,14,0,12,4,8,4,6,1,-6,2,-9,5,-12,4]);
        stroke(ctx,'#d3a68a',[-11,0,-8,-2,-4,-.5,6,-1,10,-3,12,-2],3);
        stroke(ctx,'#ffe2bc',[-10,-2,-8,-3,-4,-1,6,-2,10,-3],1);
        box(ctx,'#ba534e',9,1,3,2);
      } else {
        shape(ctx,'#5f3440',[-5,-2,-2,-5,2,-4,6,-1,4,3,0,5,-4,3]);
        box(ctx,'#dab39b',-3,-3,6,5);
        box(ctx,'#ffdebc',-2,-3,4,2);
        box(ctx,'#ac4451',2,1,3,2);
      }
      ctx.restore();
    }
  }

  function forestLaserFinish(ctx,frame,forestAge,{aftermath=false}={}) {
    const {laserCues:cues}=window.Level3Chart.duelVolley;
    const {time}=frame;
    const {floor,gukScale,efimScale}=FOREST_BOUT;
    const age=time-cues.start;
    const headAge=time-cues.head, bodyAge=time-cues.body;
    const headBurstAge=time-cues.headBurst, bodyBurstAge=time-cues.bodyBurst;
    const headHot=headAge>=0 && headBurstAge<0;
    const bodyHot=bodyAge>=0 && bodyBurstAge<0;
    const stagger=pulse(headBurstAge,0,.075,.41);
    const efimX=DAZED_EFIM_X+6*stagger;
    const neck=31;
    const neckY=floor+(neck-102)*efimScale;
    const chestY=floor-58;
    const cutX=efimX-3;
    forestBackdrop(ctx,forestAge);
    forestDebris(ctx,forestAge);
    forestGroundBlood(ctx,frame);
    ctx.save();
    ctx.globalAlpha=.26+.52*smooth(age/.073)+.055*pulse(headBurstAge,-.20,-.02,.16);
    box(ctx,'#11081b',0,0,W,H);
    ctx.restore();
    drawFatalityPools(ctx,headBurstAge,FATALITY_HEAD_POOLS);
    drawFatalityPools(ctx,bodyBurstAge,FATALITY_BODY_POOLS);
    drawFatalityStains(ctx,FATALITY_HEAD_SPRAY,headBurstAge);
    drawFatalityStains(ctx,FATALITY_BODY_SPRAY,bodyBurstAge);

    const stepDuration=.55;
    const x=mix(DUEL_CORNER.gukX,192,smooth(age/stepDuration));
    const stepping=age<stepDuration;
    const revealed=time>=cues.reveal;
    const cel=stepping ? GUK_STREET_WALK[Math.floor(age*13)%6] : !revealed ? 0 : headHot ? 2 : bodyHot ? 3 : 1;
    drawClubCel(ctx,stepping ? 'walk' : 'duel-guk-laser',cel,x,floor,{scale:gukScale,facing:stepping ? -1 : 1});

    if (headAge<0) {
      drawClubCel(ctx,'duel-efim-dazed',efimDazedCel(time),efimX,floor,{scale:efimScale,facing:-1});
    } else if (headHot) {
      const progress=clamp(headAge/(cues.headBurst-cues.head));
      const heat=.23+.77*smooth(progress);
      oval(ctx,'#95263c52',efimX,neckY-8,9+heat*8,6+heat*5);
      oval(ctx,'#2013219c',efimX,floor+1,19,3);
      drawLaserVictimPiece(ctx,neck,124,102,efimX,floor);
      const swell=.31*smooth(progress)+.12*progress**5;
      const bulge=swell+heat*.048*Math.sin(headAge*(46+progress*20));
      drawLaserVictimPiece(ctx,0,neck,neck,efimX,neckY,{heat,bulge,cel:efimDazedCel(cues.head)});
    } else if (bodyAge<0) {
      oval(ctx,'#2013219c',efimX,floor+1,19,3);
      drawLaserVictimPiece(ctx,neck,124,102,efimX,floor,{angle:.10*stagger});
      laserCutSurface(ctx,cutX,neckY,5);
      drawNeckFountain(ctx,cutX,neckY,headBurstAge);
    } else if (bodyHot) {
      const progress=clamp(bodyAge/(cues.bodyBurst-cues.body));
      const heat=.20+.80*smooth(progress);
      const bulge=heat*(.25+.17*smooth(progress)+.025*Math.sin(bodyAge*46));
      oval(ctx,'#9b213b57',efimX,floor-43,17+heat*16,24+heat*16);
      oval(ctx,'#2013219c',efimX,floor+1,19,3);
      drawLaserVictimPiece(ctx,neck,124,102,efimX,floor,{heat,bulge});
      const bulgedNeckY=floor+(neckY-floor)*(1+bulge*.69);
      laserCutSurface(ctx,cutX,bulgedNeckY,5+3*bulge);
      drawNeckFountain(ctx,cutX,bulgedNeckY,headBurstAge);
    } else {
      drawFatalityBones(ctx,cues,bodyBurstAge,chestY);
    }
    if (aftermath) return;
    if (revealed) {
      const eyeX=x+(67-CLUB_CEL.foot)*gukScale;
      const eyeY=floor+([31,32,34][cel-1]-102)*gukScale;
      const eyeCharge=pulse(headAge,-cues.eyeLead,0,.052)+pulse(bodyAge,-cues.eyeLead,0,.052);
      if (eyeCharge>0) {
        ctx.save();
        ctx.globalAlpha=eyeCharge;
        oval(ctx,'#93213e',eyeX,eyeY,4.5,3.8);
        stroke(ctx,'#ff5349',[eyeX-5,eyeY,eyeX+6,eyeY],1);
        box(ctx,'#fff0c1',eyeX-1,eyeY-1,3,3);
        ctx.restore();
      }
      drawEyeBeam(ctx,eyeX,eyeY,DAZED_EFIM_X+1,neckY-8,headAge,cues.headBurst-cues.head);
      drawEyeBeam(ctx,eyeX,eyeY,DAZED_EFIM_X, chestY,bodyAge,cues.bodyBurst-cues.body);
    }
    drawLaserBurst(ctx,DAZED_EFIM_X,neckY-7,headBurstAge,false,FATALITY_HEAD_SPRAY);
    drawLaserBurst(ctx,DAZED_EFIM_X,chestY,bodyBurstAge,true,FATALITY_BODY_SPRAY);
    if (bodyBurstAge>=0) lensBlood(ctx,bodyBurstAge+.025);
    if (bodyBurstAge>=.32) title(ctx,'FATALITY',192,65,21,'#ff5b4e','#481427');
  }

  function drawDrainStream(ctx, handX, handY, gukX, gukY, age, power) {
    ctx.save();
    ctx.globalCompositeOperation='screen';
    const glow=ctx.createRadialGradient(gukX,gukY,2,gukX,gukY,53);
    glow.addColorStop(0,'#388d54a8');
    glow.addColorStop(.46,'#276b3d59');
    glow.addColorStop(1,'#0e351800');
    ctx.globalAlpha=power;
    ctx.fillStyle=glow;
    ctx.fillRect(gukX-54,gukY-54,108,108);
    for (let strand=0;strand<3;strand++) {
      const points=[];
      for (let i=0;i<=12;i++) {
        const t=i/12;
        const curl=Math.sin(t*Math.PI)*(7-strand*5)+Math.sin(t*9-age*19+strand*2)*4*Math.sin(t*Math.PI);
        points.push(mix(gukX,handX,t),mix(gukY+strand*3,handY,t)-curl);
      }
      stroke(ctx,'#1c633f',points,5-strand);
      stroke(ctx,strand===1 ? '#c3fa9c' : '#52c967',points,strand===1 ? 2 : 1);
    }
    for (let mote=0;mote<19;mote++) {
      const t=(age*(1.12+(mote%3)*.2)+mote*.173)%1;
      const x=mix(gukX,handX,t);
      const y=mix(gukY,handY,t)+Math.sin(t*11+mote*7)*Math.sin(t*Math.PI)*(10+mote%6);
      box(ctx,mote%4===0 ? '#e2ffba' : '#83db65',x,y,mote%3+1,mote%2+1);
    }
    ctx.restore();
  }

  function drawDrainSpill(ctx, x, floor, age) {
    const spread=smooth(age/.55);
    const width=mix(14,49,spread);
    oval(ctx,'#151c25ad',x,floor+3,width+5,8);
    shape(ctx,'#1c482a',[x-width,floor+1,x-width*.55,floor-5,x+width*.24,floor-5,
      x+width,floor-1,x+width*.79,floor+5,x+width*.30,floor+7,x-width*.36,floor+8]);
    shape(ctx,'#518e40',[x-width*.87,floor+1,x-width*.37,floor-4,x+width*.29,floor-3,
      x+width*.87,floor,x+width*.46,floor+5,x-width*.43,floor+5]);
    stroke(ctx,'#a4dd69',[x-width*.73,floor+1,x-width*.44,floor-1,x-width*.19,floor,
      x+width*.12,floor-1,x+width*.37,floor+1],2);
    for (let i=0;i<17;i++) {
      const phase=clamp(age/(.28+i%5*.05));
      const fleck=x+((i*37)%85-42)*spread;
      const y=floor-4*Math.sin(phase*Math.PI)*(1+i%4)+i%5;
      box(ctx,i%4===0 ? '#bce391' : i%2 ? '#416937' : '#77b551',fleck,y,2+i%4,1+i%2);
    }
  }

  function drawDrainRunoff(ctx, x, y, floor, age, cue) {
    const runoffAt=cue.ages[2]-.07;
    if (age<runoffAt || age>=cue.landAt+.9) return;
    if (age<cue.landAt) {
      const formation=smooth((age-runoffAt)/.32);
      for (const [offset,start,length] of [[-13,43,21],[-2,40,28],[11,35,18]]) {
        const top=y-start;
        const reach=length*formation+Math.sin(age*20+offset)*3;
        const end=Math.min(floor,top+reach);
        stroke(ctx,'#326c39',[x+offset,top,x+offset-2,top+7,x+offset,end],4);
        stroke(ctx,'#a1e45d',[x+offset-1,top+1,x+offset-2,top+7,x+offset-1,end],1);
        oval(ctx,'#76bc49',x+offset,end,2.4,3);
      }
    }
    for (let i=0;i<18;i++) {
      const started=runoffAt+i*.061;
      const time=age-started;
      if (time<0 || time>.72) continue;
      const previousFall=clamp((started-cue.release)/(cue.landAt-cue.release));
      const originY=floor-42*(1-previousFall**2)-22+(i*7)%23;
      const horizontal=x+((i*19)%37-18)*(1+time*.48);
      const falling=originY+58*time+183*time*time;
      const radius=1.5+(i%4)*.43;
      if (falling<floor) {
        oval(ctx,'#4b9442',horizontal,falling,radius,radius*1.65);
        box(ctx,'#b1e877',horizontal-radius*.33,falling-radius,1,2);
      } else {
        const hit=Math.max(0,(-58+Math.sqrt(58**2+4*183*Math.max(0,floor-originY)))/(2*183));
        if (time-hit<.19) {
          const spread=1+(time-hit)*32;
          oval(ctx,'#69934a',horizontal,floor+2,spread,1);
          box(ctx,'#afe76d',horizontal+spread*.55,floor-2,2,1);
        }
      }
    }
  }

  function forestSoulDrain(ctx,frame,forestAge) {
    const cue=window.Level3Core.boxingDefeatFor(frame);
    const age=Math.max(0,frame.time-frame.knockout.at);
    const {floor,gukScale,efimScale}=FOREST_BOUT;
    const caught=smooth((age-cue.catch)/.34);
    const fall=clamp((age-cue.release)/(cue.landAt-cue.release));
    const hold=1-fall*fall;
    const recoil=smooth(age/cue.cast);
    const gukX=mix(DUEL_CORNER.gukX,188,recoil)+13*caught+Math.sin(age*12)*2*caught*hold;
    const gukY=floor-(42+Math.sin(age*8)*3)*caught*hold;
    const efimX=mix(DAZED_EFIM_X,310,smooth(age/cue.rise));
    const grip=age>=cue.cast && age<cue.release;
    const handX=efimX-41;
    const handY=floor-76;
    const chestX=gukX+4;
    const chestY=gukY-60;

    forestBackdrop(ctx,forestAge);
    forestDebris(ctx,forestAge);
    forestGroundBlood(ctx,frame);
    ctx.save();
    ctx.globalAlpha=.22+.46*smooth(age/cue.cast);
    box(ctx,'#111722',0,0,W,H);
    ctx.restore();

    if (age<cue.rise*.18) {
      drawClubCel(ctx,'duel-efim-dazed',efimDazedCel(frame.time),efimX,floor,{scale:efimScale,facing:-1});
    } else {
      const rising=age<cue.rise;
      const laughing=age>=cue.laugh;
      const efimCel=rising ? 2 : grip ? 9 : laughing ? 3 : 0;
      const laughBob=laughing ? Math.max(0,Math.sin((age-cue.laugh)*26))*1.6 : 0;
      drawClubCel(ctx,'duel-efim',efimCel,efimX,floor-laughBob,{scale:efimScale,facing:-1,ground:floor});
    }

    if (age<cue.catch || !clubSheets['duel-guk-drain']) {
      drawClubCel(ctx,'duel-guk',recoil>.05 && recoil<.99 ? 1 : 0,gukX,gukY,{scale:gukScale,ground:floor});
    } else if (age<cue.landAt) {
      const cel=cue.ages.reduce((index,at)=>index+Number(age>=at),0);
      const hitPulse=Math.max(...cue.ages.map(at=>pulse(age,at-.055,at+.013,at+.19)));
      const collapse=smooth((fall-.82)/.18);
      ctx.save();
      if (hitPulse>0) ctx.filter='brightness('+ (1+hitPulse*.35) +')';
      ctx.translate(gukX,gukY);
      ctx.scale(1+collapse*.31,1-collapse*.63);
      ctx.translate(-gukX,-gukY);
      drawClubCel(ctx,'duel-guk-drain',cel,gukX,gukY,{scale:gukScale,ground:floor,pitch:-.42*fall});
      ctx.restore();
    } else {
      drawDrainSpill(ctx,gukX,floor,age-cue.landAt);
      const settled=smooth((age-cue.landAt)/.39);
      ctx.save();
      ctx.translate(gukX,floor-1);
      ctx.scale(.95+settled*.55,.36-settled*.18);
      ctx.translate(-gukX,1-floor);
      ctx.filter='sepia(.75) hue-rotate(43deg) saturate(1.3) brightness(.78)';
      drawClubCel(ctx,'duel-guk-drain',3,gukX,floor,{scale:gukScale,pitch:-.77});
      ctx.restore();
      const sheet=clubSheets['duel-guk-drain'];
      if (sheet) {
        ctx.save();
        ctx.translate(Math.round(gukX-21-settled*6),Math.round(floor-4-settled*2));
        ctx.rotate(-.16-settled*.28);
        ctx.filter='sepia(.75) hue-rotate(43deg) saturate(1.45) brightness(.91)';
        ctx.drawImage(sheet,488,24,17,18,-9,-11,15,12);
        ctx.restore();
      }
    }

    if (age>=cue.cast && age<cue.catch) {
      const flight=clamp((age-cue.cast)/(cue.catch-cue.cast));
      for (let i=7;i>=0;i--) {
        const t=clamp(flight-i*.061);
        const x=mix(handX,chestX,t), y=mix(handY,chestY,t)-Math.sin(t*Math.PI)*14;
        oval(ctx,i===0 ? '#c8ffa1' : '#3aa963',x,y,i===0 ? 6 : 4-i*.38,i===0 ? 5 : 3-i*.32);
      }
    }
    if (age>=cue.catch && age<cue.release+.18) {
      const power=smooth((age-cue.catch)/.12)*(1-smooth((age-cue.release)/.18));
      drawDrainStream(ctx,handX,handY,chestX,chestY,age,power);
    }
    drawDrainRunoff(ctx,gukX,gukY,floor,age,cue);
    if (grip) {
      ctx.save();
      ctx.globalCompositeOperation='screen';
      for (const [x,y,r] of [[handX,handY,16],[handX+14,handY+8,12]]) {
        const palm=ctx.createRadialGradient(x,y,1,x,y,r);
        palm.addColorStop(0,'#e1ffbf');
        palm.addColorStop(.24,'#77f482b8');
        palm.addColorStop(1,'#25783a00');
        ctx.fillStyle=palm;
        ctx.globalAlpha=.72+.23*Math.sin(age*39);
        ctx.fillRect(x-r,y-r,r*2,r*2);
      }
      ctx.restore();
    }
  }

  function forestDuel(ctx,frame) {
    const {time,section,events,results,inputs}=frame;
    const {duelIntro:{land,round,corners,count,fight},duelVolley:{splitPunch,laserFatality},clubExit}=window.Level3Chart;
    const age=time-section.start;
    if (frame.knockout?.kind==='soul-drain') {
      forestSoulDrain(ctx,frame,age);
      return;
    }
    if (laserFatality(frame)) {
      forestLaserFinish(ctx,frame,age);
      return;
    }
    const {floor,gukScale,efimScale}=FOREST_BOUT;
    const nearWall=time>=splitPunch.start && results[splitPunch.requiresSuccess]==='success';
    const {gukX:homeGukX,efimX:homeEfimX}=nearWall ? DUEL_CORNER : FOREST_BOUT;
    forestBackdrop(ctx,age);
    forestDebris(ctx,age);
    forestGroundBlood(ctx,frame);
    const opening=forestOpeningAction(frame);
    const volley=duelVolleyAction(frame);
    const split=splitPunchAction(frame);
    const spin=spinningKickAction(frame);
    const fatality=fatalityAction(frame);
    const scripted=opening ?? volley ?? split ?? fatality ?? spin;
    if (fatality?.age<0) {
      const shade=.26*smooth((fatality.age+1.20)/.22);
      ctx.save();
      ctx.globalAlpha=shade;
      box(ctx,'#11081b',0,0,W,H);
      ctx.restore();
    }
    const cue=!scripted && events.find(event=>event.response==='finish' && time>=event.start-.48 && time<event.hit+.72);
    const beat=cue ? time-cue.hit : -2;
    const accepted=cue && (inputs[cue.id] ?? (frame.mode==='watch' ? cue.hit-.32 : Infinity))<=time;
    const result=cue && results[cue.id];
    const knock=frame.knockout;
    const downAge=knock ? time-knock.at : -1;
    const fallProgress=clamp(age/(land-section.start));
    const floating=199*(1-fallProgress*fallProgress);
    const landing=time-land;
    const walk=smooth((landing-.11)/(corners-land-.11));
    const walkFrame=Math.floor(landing*13);
    const walking=landing>=.11 && time<corners;
    const range=cue ? pulse(beat,-.49,-.045,.39) : 0;
    const tighten=accepted ? pulse(beat,-.15,-.012,.21) : 0;
    const impact=beat>=-.045 && beat<.105;
    let gukX=mix(166,homeGukX,walk)+(nearWall ? 7 : 52)*range+(nearWall ? 4 : 14)*tighten-15*(1-fallProgress);
    let efimX=mix(242,homeEfimX,walk)-(nearWall ? 7 : 46)*range-(nearWall ? 3 : 8)*tighten;
    let gukCel=floating>3 ? 7 : landing<.11 ? 2 : 0;
    let efimCel=!cue || beat<-.30 ? (walking && walkFrame%2===0 ? 1 : 0) : 6;
    let gukAir=floating;
    let efimAir=cue && beat<.12 ? (accepted ? 40 : 22)*pulse(beat,-.31,-.06,.12) : 0;

    if(cue && !knock) {
      const entering=beat<-.16;
      if (entering) efimCel=1;
      if (beat<-.095 && beat>-.25) efimCel=8;
      if (accepted) {
        gukCel=beat<-.03 ? 2 : impact ? 5 : beat<.19 ? 1 : 0;
        if(beat>=.044 && result==='success') {
          efimCel=beat<.24 ? 7 : 0;
          efimX+=12*pulse(beat,.035,.15,.37);
        }
      }
      if(result==='miss' && beat>=.026) {
        gukCel=beat<.21 ? 8 : 0;
        gukX-=14*pulse(beat,.012,.12,.43);
      }
    }
    if (scripted) ({gukX,efimX,gukCel,efimCel,gukAir}=scripted);
    if (scripted?.efimAir!==undefined) efimAir=scripted.efimAir;
    if (volley) {
      for (const vent of volley.vents) drawEruption(ctx,vent);
      if (volley.charge) {
        ctx.save();
        ctx.globalAlpha=volley.charge;
        for (const side of [-1,1]) for (let i=0;i<6;i++) {
          const angle=side*time*5+i*1.25;
          const x=efimX+side*27+Math.cos(angle)*(5+i);
          const y=floor-56+Math.sin(angle)*(9+i);
          box(ctx,i%2 ? '#ee6143' : '#ffc16f',x,y,i%3+1,2);
        }
        ctx.restore();
      }
    }
    if (knock) {
      const left=knock.winner==='opponent';
      const landAt=left ? window.Level3Core.boxingDefeat.landAt : .43;
      const stage=downAge<.12 ? 0 : downAge<.26 ? 1 : downAge<landAt ? 2 : 3;
      if (left && !volley?.juggle) {
        const swept=knock.event.response==='sweep-hop';
        const skullHit=knock.event.response==='skull-duck';
        gukCel=(swept ? [9,10,10,11] : [8,9,10,11])[stage];
        const struck=swept ? homeEfimX-61 : skullHit ? homeGukX : gukX;
        gukX=struck-39*smooth((downAge-.02)/(landAt-.02));
        gukAir=(swept ? 12 : 24)*pulse(downAge,.04,.18,landAt);
        efimCel=downAge<.12 ? swept ? 5 : skullHit ? 0 : 6 : 0;
      } else if (!left && !fatality) {
        efimCel=[7,7,10,11][stage];
        efimX=mix(efimX,DUEL_CORNER.efimDownX,smooth(downAge/.40));
        gukCel=downAge<.11 ? 5 : 0;
      }
    }
    const gukSheet=walking ? 'walk' : !knock && scripted ? scripted.gukSheet : 'duel-guk';
    const gukFrame=walking ? GUK_STREET_WALK[walkFrame%GUK_STREET_WALK.length] : gukCel;
    const splitContact=split?.impact!==undefined && gukSheet==='duel-guk-split' && gukCel===1;
    const showGukContact=splitContact || volley?.bodyKickContact;
    const drawEfim=()=>drawClubCel(ctx,scripted?.efimSheet ?? 'duel-efim',efimCel,efimX,floor-efimAir,
      {ground:floor,scale:efimScale,facing:walking ? 1 : -1,flat:efimCel===11});
    if (knock && downAge>.38 && !fatality) bloodStain(ctx,knock.winner==='guk' ? efimX+18 : gukX-18,floor,17);
    if (showGukContact) drawEfim();
    if (volley?.greenAge!==undefined && gukCel===3) {
      ctx.save();
      ctx.translate(gukX,floor);
      ctx.transform(1,0,.25,1,0,0);
      greenKickTrail(ctx,0,0,volley.greenAge,gukScale);
      drawClubCel(ctx,gukSheet,gukFrame,0,0,{scale:gukScale});
      ctx.restore();
    } else {
      drawClubCel(ctx,gukSheet,gukFrame,gukX,floor-gukAir,
        {ground:floor,scale:gukScale,facing:walking ? -1 : 1,flat:gukCel===11,pitch:volley?.gukPitch});
    }
    if (!showGukContact) drawEfim();
    if (volley) for (const vent of volley.vents) drawEruptionSkull(ctx,vent,time);
    if (landing>=0 && landing<.28) {
      ctx.globalAlpha=1-landing/.28;
      for (let i=0;i<9;i++) {
        const side=i%2 ? -1 : 1;
        box(ctx,i%3 ? '#8b8671' : '#bbb398',166+side*(4+i*2+71*landing),floor-3-i%4*32*landing,2+i%3,2);
      }
      ctx.globalAlpha=1;
    }
    if (opening) duelOpeningEffects(ctx,opening,time);
    if (split?.impact!==undefined) {
      const t=split.impact;
      ctx.save();
      ctx.globalAlpha=1-smooth(t/.24);
      for (let i=0;i<6;i++) {
        const angle=(i-2.5)*.62;
        const distance=2+t*(35+i*4);
        box(ctx,i%2 ? '#f49a53' : '#ffe3a3',homeEfimX-1+distance*Math.cos(angle),floor-45+distance*Math.sin(angle),2,2);
      }
      ctx.restore();
    }
    if (volley?.wallAge!==undefined) {
      const t=volley.wallAge;
      impactParticles(ctx,364,floor-35,t,true,false,false);
      for (let i=0;i<8;i++) box(ctx,i%2 ? '#7a706b' : '#b29882',367-(10+i*8)*t,floor-32+(i%4-2)*28*t+110*t*t,2+i%2,2);
    }
    if (volley) for (const [x,y,when,outgoing] of volley.impacts) {
      impactParticles(ctx,x,y,when,outgoing,false,false);
      bloodBurst(ctx,x,y,when,outgoing ? 1 : -1,Boolean(knock));
    }
    if (volley?.guardImpact) {
      const [x,y,when]=volley.guardImpact;
      ctx.save();
      ctx.globalAlpha=1-smooth(when/.19);
      for (let i=0;i<5;i++) {
        const angle=i*1.25+.3;
        const reach=2+when*(32+i*4);
        box(ctx,i%2 ? '#f49a53' : '#ffe3a3',x+Math.cos(angle)*reach,y+Math.sin(angle)*reach,2,2);
      }
      ctx.restore();
    }
    if (spin?.kickContact!==undefined) {
      impactParticles(ctx,311,floor-72,spin.kickContact,true,false,false);
      bloodBurst(ctx,311,floor-72,spin.kickContact,1);
    }
    if (cue && result==='miss') {
      const x=gukX+10, y=122;
      impactParticles(ctx,x,y,beat,false,false,false);
      bloodBurst(ctx,x+6,y-5,beat,-1,Boolean(knock));
    } else if (cue && result==='success') {
      const x=gukX+34, y=floor-84;
      if (beat<.27) impactParticles(ctx,x,y,beat,true,cue.final,false);
      bloodBurst(ctx,x,y,beat,1,cue.final);
    }
    if (time>=round && time<fight) {
      const step=count.findLastIndex(at=>time>=at);
      const counting=step>=0;
      title(ctx,'РАУНД 1',192,counting ? 55 : 65,16,'#efd59e','#513343');
      if (counting) {
        const tick=time-count[step];
        title(ctx,String(count.length-step),192,102,25+Math.round(4*(1-smooth(tick/.12))),'#ffe197','#732d44');
      }
    }
    if (time>=fight && time<fight+.28) title(ctx,'БОЙ!',192,76,23,'#ffd479','#732d44');
    if (fatality?.age<0) title(ctx,'FINISH HIM!',192,65,21,'#ff453b','#481427');
    if (knock) finishMark(ctx,downAge);
    lensBlood(ctx,clubExit(time).blast);
  }

  const REFEREE = { width:96, height:178, columns:8, footX:43, footY:170,
    raise:3, chop:11, reach:16, lift:25, liftSteps:12 };

  function refereeStep(stride) {
    return stride<-.3 ? 2 : stride>.3 ? 1 : 0;
  }

  function drawReferee(ctx,x,y,cel) {
    if (!refereeArt) return;
    const { width,height,columns,footX,footY }=REFEREE;
    ctx.imageSmoothingEnabled=false;
    ctx.drawImage(refereeArt,cel%columns*width,Math.floor(cel/columns)*height,width,height,
      Math.round(x)-footX,Math.round(y)-footY,width,height);
  }

  function awardGuk(ctx,x,top,lift) {
    const shoulder=[28,77];
    const elbow=lift<.5 ? tween([18,106],[13,86],lift*2) : tween([13,86],[15,51],lift*2-1);
    const wrist=lift<.5 ? tween([17,137],[25,82],lift*2) : tween([25,82],[22,27],lift*2-1);
    if (frontGuk) {
      ctx.save();
      ctx.translate(Math.round(x)-60,top);
      ctx.imageSmoothingEnabled=false;
      ctx.save();
      ctx.beginPath();
      const cut=[32,60,30,70,30,83,31,90,30,103,30,119,24,128,24,180,120,180,120,0,32,0];
      ctx.moveTo(cut[0],cut[1]);
      for(let index=2;index<cut.length;index+=2) ctx.lineTo(cut[index],cut[index+1]);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(frontGuk,0,0,120,180,0,0,120,180);
      ctx.restore();

      const armTones=['#a8634e','#d29169','#f2bf8e'];
      const muscle=tween(shoulder,elbow,.37);
      limb(ctx,elbow,wrist,6.6,5.3,armTones);
      limb(ctx,shoulder,elbow,9.5,6.6,armTones);
      oval(ctx,armTones[1],elbow[0],elbow[1],5.5,5.5);
      oval(ctx,armTones[1],shoulder[0]+1,shoulder[1]-1,8,7);
      stroke(ctx,'#efa974',[shoulder[0]-5,shoulder[1]-3,muscle[0]-5,muscle[1]+1],2);
      stroke(ctx,'#bd7555',[muscle[0]+3,muscle[1]+4,elbow[0]+2,elbow[1]+2],2);
      ctx.translate(Math.round(wrist[0]),Math.round(wrist[1]));
      ctx.rotate(Math.atan2(wrist[1]-elbow[1],wrist[0]-elbow[0])+1.29);
      ctx.drawImage(frontGuk,248,0,38,32,-14,-27,38,32);
      ctx.restore();
    } else {
      boutPortrait(ctx,'guk',x,lift,top);
    }
  }

  function awardArm(ctx,x,arrival,lift,{showWinner=true,scale=1,ground=205,winnerBottom}={}) {
    const judgeX=mix(x-123,x-69,arrival), judgeY=205;
    const liftFrame=Math.round(lift*REFEREE.liftSteps);
    const cel=arrival<1 ? REFEREE.reach+Math.round(arrival*8) : REFEREE.lift+liftFrame;
    ctx.save();
    ctx.translate(x,ground);
    ctx.scale(scale,scale);
    ctx.translate(-x,-judgeY);
    if (showWinner) {
      ctx.save();
      if (winnerBottom!==undefined) {
        const bottom=judgeY+(winnerBottom-ground)/scale;
        ctx.beginPath();
        ctx.rect(0,0,W,bottom);
        // Keep both gloves visible on either side of the trunks seam.
        ctx.rect(0,bottom,x-36,judgeY-bottom);
        ctx.rect(x+36,bottom,W-x-36,judgeY-bottom);
        ctx.clip();
      }
      awardGuk(ctx,x,28,liftFrame/REFEREE.liftSteps);
      ctx.restore();
    }
    drawReferee(ctx,judgeX,judgeY,cel);
    ctx.restore();
  }

  function victory(ctx, frame) {
    const age=frame.time-frame.section.start;
    const forestAge=frame.time-window.Level3Chart.sections.find(section=>section.id==='efim').start;
    if (window.Level3Chart.duelVolley.laserFatality(frame)) {
      forestLaserFinish(ctx,frame,forestAge);
      return;
    }
    const {floor,gukScale,efimScale}=FOREST_BOUT;
    forestBackdrop(ctx,forestAge);
    forestDebris(ctx,forestAge);
    forestGroundBlood(ctx,frame);
    const {duelFinisher}=window.Level3Chart.duelVolley;
    if (frame.results[duelFinisher.id]==='success') bloodStain(ctx,DUEL_CORNER.efimDownX+18,floor,17);
    drawClubCel(ctx,'duel-efim',11,DUEL_CORNER.efimDownX,floor,{scale:efimScale,facing:-1,flat:true});
    const arrival=smooth(age/.70);
    const winnerX=mix(DUEL_CORNER.gukX,172,arrival);
    const front=age>=.65;
    const trunks=171;
    ctx.save();
    if (front) {
      // The award portrait ends at the trunks. Keep the wide-shot legs on the forest floor.
      ctx.beginPath();
      ctx.rect(0,trunks,W,H-trunks);
      ctx.clip();
    }
    const cel=age<.10 || front ? 0 : GUK_STREET_WALK[Math.floor(age*13)%GUK_STREET_WALK.length];
    drawClubCel(ctx,age<.10 || front ? 'duel-guk' : 'walk',cel,winnerX,floor,{scale:gukScale,facing:front ? 1 : -1});
    ctx.restore();
    awardArm(ctx,winnerX,arrival,smooth((age-.70)/.54),{showWinner:front,scale:.63,ground:floor,winnerBottom:trunks});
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

  function drawPhoneInterlude(canvas, shot, frame) {
    const phone=shot==='phone';
    canvas.width=phone ? 168 : W;
    canvas.height=phone ? 126 : H;
    const ctx=canvas.getContext('2d');
    ctx.imageSmoothingEnabled=false;
    const {laserFatality}=window.Level3Chart.duelVolley;
    const revealed=laserFatality(frame);
    const forestAge=frame.time-window.Level3Chart.sections.find(section=>section.id==='efim').start;
    if (phone) {
      ctx.save();
      ctx.translate(-108,-39);
      forestBackdrop(ctx,forestAge);
      ctx.restore();
      box(ctx,'#11081b6b',0,0,canvas.width,canvas.height);
      if (frontGuk) {
        const laserSheet=clubSheets['duel-guk-laser'];
        if (revealed && laserSheet) {
          ctx.drawImage(frontGuk,120,57,120,92,24,34,120,92);
          ctx.drawImage(laserSheet,201,23,18,22,70,6,27,33);
          ctx.drawImage(frontGuk,120,48,46,9,24,25,46,9);
        } else ctx.drawImage(frontGuk,120,23,120,126,24,0,120,126);
      }
      // The middle portrait cel already has a raised glove beside the ear.
      box(ctx,'#15141c',67,17,8,18);
      box(ctx,'#aea5a0',68,13,1,6);
      box(ctx,'#75696f',68,18,6,5);
      box(ctx,'#b3b786',69,19,4,3);
      box(ctx,'#78626a',69,25,3,1);
      box(ctx,'#78626a',69,28,3,1);
      return;
    }

    if (revealed) {
      forestLaserFinish(ctx,frame,forestAge,{aftermath:true});
      return;
    }

    const {floor,gukScale,efimScale}=FOREST_BOUT;
    forestBackdrop(ctx,forestAge);
    forestGroundBlood(ctx,frame);
    drawClubCel(ctx,'duel-efim',11,DUEL_CORNER.efimDownX,floor,{scale:efimScale,facing:-1,flat:true});
    drawClubCel(ctx,'duel-guk',0,192,floor,{scale:gukScale});
  }

  function draw(ctx, frame) {
    ctx.save();
    const verdict = window.Level3Chart.bulldogVerdict(frame);
    if (verdict && boutSheets.guk && boutSheets.bulldog) ringBout(ctx,frame,verdict);
    else if (frame.section.id === "intro") intro(ctx, frame);
    else if (frame.section.id === "victory") victory(ctx, frame);
    else if (frame.section.id === "doberman") clubFight(ctx, frame);
    else if (frame.section.id === "efim") forestDuel(ctx,frame);
    else if (frame.section.id === "bulldog" && boutSheets.guk && boutSheets.bulldog) {
      ringBout(ctx, frame);
      ringFightTitle(ctx,frame.time,window.Level3Chart.ringIntro.gong);
    }
    else fight(ctx, frame);
    ctx.restore();
  }

  function poseAtlas() {
    const poses = [
      ['guard', {}, null], ['step', footwork(.27, 0), null],
      ['slip', defensivePose('slip', 1), null], ['parry', defensivePose('parry', 1), null],
      ['pull', defensivePose('pull', 1), null], ['duck', defensivePose('duck', 1), null],
      ...['jab', 'body', 'hook', 'uppercut'].map(type => [type, offensivePose(type, 0, 1), null]),
      ['hit', { lean: -.84, headTilt: -.45, crouch: .14 }, null],
      ...fallKeys.map((key, index) => ['fall-' + (index + 1), key, key]),
    ];
    const width = 196, height = 172;
    const cols = 6;
    const sheet = document.createElement('canvas');
    sheet.width = cols * width;
    sheet.height = Math.ceil(poses.length / cols) * height;
    const ctx = sheet.getContext('2d');
    for (const [index, [name, plan, fall]] of poses.entries()) {
      const x = index % cols * width, y = Math.floor(index / cols) * height;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, width, height);
      ctx.clip();
      drawFighter(ctx, 'guk', x + 105, y + 145, 1, 1, 0, name === 'hit' ? 75 : 100, plan, fall, null);
      ctx.restore();
    }
    return sheet;
  }

  window.Level3BoxingView = { draw, drawEntranceRoom, drawPhoneInterlude, ready, poseAtlas };
})();
