(function () {
  "use strict";

  const atlas = new Image();
  atlas.src = "assets/runner-goblin.png";
  const somersault = new Image();
  somersault.src = "assets/runner-somersault.png";
  const fireSkulls = new Image();
  fireSkulls.src = "../assets/castle-skull.png";
  const casterAtlas = new Image();
  casterAtlas.src = "assets/runner-pyromancer.png";
  const casterImpact = new Image();
  casterImpact.src = "assets/runner-pyromancer-impact.png";
  const casterBody = new Image();
  casterBody.src = "assets/runner-pyromancer-down.png";
  const casterSkeleton = new Image();
  casterSkeleton.src = "assets/runner-pyromancer-skeleton.png";
  const swordswoman = new Image();
  swordswoman.src = "assets/runner-swamp-swordswoman.png";
  const swordswomanRun = new Image();
  swordswomanRun.src = "assets/runner-swamp-pursuit.png";
  const fireSwordswoman = new Image();
  fireSwordswoman.src = "assets/runner-swamp-swordswoman-fire.png";
  const fireSwordswomanRun = new Image();
  fireSwordswomanRun.src = "assets/runner-swamp-pursuit-fire.png";
  const CASTER_TILE = 80;
  const SOMERSAULT_FRAMES = 32;
  const SOMERSAULT_TILE = 48;
  const ready = Promise.allSettled([atlas, somersault, fireSkulls, casterAtlas, casterImpact, casterBody, casterSkeleton,
    swordswoman, swordswomanRun, fireSwordswoman, fireSwordswomanRun].map(image=>image.decode()));
  const BLEND_TILE = 72;
  const poseBlend = document.createElement("canvas");
  poseBlend.width = poseBlend.height = BLEND_TILE;
  const poseInk = poseBlend.getContext("2d");
  poseInk.imageSmoothingEnabled = false;

  function poly(ctx, color, points) {
    ctx.fillStyle = color;
    ctx.beginPath();
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.closePath();
    ctx.fill();
  }

  function stroke(ctx, color, width, points) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineJoin = "bevel";
    ctx.beginPath();
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.stroke();
  }

  function shadow(ctx, x, y, width, height, opacity = .5) {
    ctx.fillStyle = `rgba(15,9,13,${opacity})`;
    ctx.beginPath();
    ctx.ellipse(x, y, width, height, 0, 0, 2 * Math.PI);
    ctx.fill();
  }

  function chunk(ctx, ink, color, shine, a, b, width) {
    stroke(ctx, ink, width + 3, [a, b]);
    stroke(ctx, color, width, [a, b]);
    stroke(ctx, shine, 1, [[a[0] - width * .23, a[1]], [b[0] - width * .23, b[1]]]);
  }

  function boot(ctx, x, y, heel) {
    ctx.save();
    ctx.translate(x, y);
    poly(ctx, "#170f14", [[-5,-6],[2,-7],[6,-4],[7,2],[5,4],[-4,4],[-6,1]]);
    poly(ctx, heel ? "#ad592e" : "#6e2927", [[-4,-5],[2,-6],[5,-3],[6,1],[4,2],[-4,2]]);
    poly(ctx, "#dfbc89", [[-5,0],[6,0],[5,3],[-4,3]]);
    stroke(ctx, "#733a2c", 1, [[-3,1],[3,1],[5,0]]);
    if (heel) stroke(ctx, "#ed9850", 1, [[-4,-2],[4,-2]]);
    ctx.restore();
  }

  function glove(ctx, x, y) {
    ctx.save();
    ctx.translate(x, y);
    poly(ctx, "#16170d", [[-5,-4],[1,-6],[5,-3],[5,2],[2,4],[-4,4],[-6,0]]);
    poly(ctx, "#597831", [[-4,-3],[1,-5],[4,-3],[4,1],[1,3],[-4,3]]);
    poly(ctx, "#a4a64b", [[-4,-2],[1,-4],[2,-2],[-3,0],[-4,2]]);
    ctx.restore();
  }

  const standFrames = [];
  const frontStandFrames = [];
  function standingFront(inhale) {
    if (frontStandFrames[inhale]) return frontStandFrames[inhale];
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = 64;
    const ink = sprite.getContext('2d');
    ink.imageSmoothingEnabled = false;
    ink.drawImage(atlas,28,106,16,19,33,42-inhale,16,20+inhale);
    ink.save();
    ink.translate(64,0);
    ink.scale(-1,1);
    ink.drawImage(atlas,28,106,16,19,34,42-inhale,16,20+inhale);
    ink.restore();
    ink.drawImage(atlas,0,64,64,43,0,-inhale,64,43);
    frontStandFrames[inhale] = sprite;
    return sprite;
  }

  function standingBack(inhale) {
    if (standFrames[inhale]) return standFrames[inhale];
    const sprite = document.createElement("canvas");
    sprite.width = sprite.height = 64;
    const ink = sprite.getContext("2d");
    ink.imageSmoothingEnabled = false;
    // Use the supporting leg from each stride, with both soles on atlas row 61.
    ink.drawImage(atlas, 19, 40, 11, 18, 19, 39 - inhale, 11, 23 + inhale);
    ink.drawImage(atlas, 97, 41, 12, 15, 33, 39 - inhale, 12, 23 + inhale);
    ink.drawImage(atlas, 20, 39, 24, 4, 20, 37 - inhale, 24, 5);
    // Keep both arms down and let only the upper body rise with the breath.
    ink.drawImage(atlas, 0, 0, 64, 25, 0, -inhale, 64, 25);
    ink.drawImage(atlas, 0, 25, 44, 14, 0, 25 - inhale, 44, 14);
    ink.drawImage(atlas, 108, 25, 20, 16, 44, 25 - inhale, 20, 16);
    standFrames[inhale] = sprite;
    return sprite;
  }

  function goblin(ctx, x, y, size, view, time, pose, intensity = 0, turn = 0, pace = 1) {
    if (atlas.naturalWidth && (pose === 'stand' && view !== 'side' || pose === 'surf' && view === 'back')) {
      const inhale = Number(Math.sin(time * Math.PI / 1.12) > .27);
      const width = Math.round(64 * size);
      const height = pose === "surf" ? Math.round(width * .93) : width;
      ctx.drawImage(view === 'front' ? standingFront(inhale) : standingBack(inhale), Math.round(x) - Math.round(width / 2),
        Math.round(y) - Math.round(height * 62 / 64), width, height);
      return;
    }
    const tuckAmount = pose === "jump" ? Math.max(0, Math.min(1, (intensity - .12) / .56)) : 0;
    const tuck = tuckAmount * tuckAmount * (3 - 2 * tuckAmount);
    if (tuck > 0 && somersault.naturalWidth) {
      const row = view === "back" ? 0 : view === "front" ? 1 : 2;
      const column = Math.round((turn % 1) * SOMERSAULT_FRAMES) % SOMERSAULT_FRAMES;
      let image = somersault;
      let sx = column * SOMERSAULT_TILE;
      let sy = row * SOMERSAULT_TILE;
      let tile = SOMERSAULT_TILE;
      if (tuck < 1 && atlas.naturalWidth) {
        const center = BLEND_TILE / 2;
        const height = Math.round(64 * (1 - tuck * .24));
        const width = Math.round(64 * (view === "side" ? .76 : 1));
        poseInk.clearRect(0, 0, BLEND_TILE, BLEND_TILE);
        poseInk.globalCompositeOperation = "source-over";
        poseInk.globalAlpha = 1 - tuck;
        poseInk.drawImage(atlas, 128, view === "back" ? 0 : 64, 64, 64,
          center - Math.round(width / 2), center - Math.round(height * 34 / 64), width, height);
        // Add the weighted poses on a transparent tile before compositing onto the scenery.
        poseInk.globalCompositeOperation = "lighter";
        poseInk.globalAlpha = tuck;
        poseInk.drawImage(image, sx, sy, tile, tile, center - tile / 2, center - tile / 2, tile, tile);
        image = poseBlend;
        sx = sy = 0;
        tile = BLEND_TILE;
      }
      const side = Math.round(tile * size);
      ctx.save();
      ctx.translate(Math.round(x), Math.round(y - 28 * size));
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(image, sx, sy, tile, tile, -Math.round(side / 2), -Math.round(side / 2), side, side);
      ctx.restore();
      return;
    }
    if (atlas.naturalWidth && pose !== "stand") {
      const stride = Math.sin(time * 17);
      const upright = pose === "run";
      const row = view === "back" ? 0 : 1;
      const column = upright ? Number(stride < 0) : pose === "dash" ? 3 : 2;
      const tilt = pose === "fall" ? -.94 * intensity : pose === "dash" ? -.18 * intensity : 0;
      const width = Math.round(64 * size * (view === "side" ? .76 : 1));
      const height = Math.round(64 * size * (pose === "surf" ? .93 : 1));
      const bounce = upright ? Math.round((1 - Math.abs(stride)) * -2 * pace) : 0;
      ctx.save();
      ctx.translate(Math.round(x), Math.round(y));
      ctx.rotate(tilt);
      ctx.drawImage(atlas, column * 64, row * 64, 64, 64,
        -Math.round(width / 2), -Math.round(height * 62 / 64) + bounce, width, height);
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.scale(size, size);
    const standing = pose === "stand";
    const stride = standing ? 0 : Math.sin(time * 17);
    const planted = standing || pose === "surf" || pose === "fall";
    const airborne = pose === "jump" || pose === "fall";
    const crouching = pose === "dash" ? 5 : 0;
    const roll = pose === "fall" ? -.62 * intensity : pose === "dash" ? -.28 * intensity : 0;
    ctx.rotate(roll);
    const bounce = planted || airborne ? 0 : -Math.abs(stride) * 2 * pace;
    const chest = -28 + bounce + crouching;
    const head = chest - 12;
    const front = view === "front";
    const middle = view === "side";
    const leftFoot = planted ? -10 : -6 - stride * 3;
    const rightFoot = planted ? 10 : 6 + stride * 3;
    const leftY = airborne ? -8 + intensity * -4 : planted ? -1 : -Math.max(0, stride) * 7;
    const rightY = airborne ? -3 + intensity * -5 : planted ? -1 : Math.min(0, stride) * 7;
    chunk(ctx, "#120f16", "#48404d", "#766071", [-5,chest + 11], [leftFoot,leftY - 5], 7);
    boot(ctx, leftFoot, leftY - 3, (front && stride < 0) || (!front && stride > 0));
    chunk(ctx, "#120f16", "#534353", "#796171", [5,chest + 11], [rightFoot,rightY - 5], 7);
    boot(ctx, rightFoot, rightY - 3, (front && stride > 0) || (!front && stride < 0));
    const leftHand = [-14 - (airborne ? 3 : 0), chest + 7 + stride * 4];
    const rightHand = [14 + (airborne ? 3 : 0), chest + 7 - stride * 4];
    chunk(ctx, "#261114", "#82352c", "#c65c3e", [-8,chest], leftHand, 8);
    chunk(ctx, "#261114", "#80322a", "#c05638", [8,chest], rightHand, 8);
    glove(ctx, ...leftHand);
    glove(ctx, ...rightHand);
    const torso = [[-9,chest - 6],[8,chest - 6],[12,chest],[12,chest + 12],[5,chest + 15],[-7,chest + 14],[-12,chest + 10],[-12,chest]];
    poly(ctx, "#271214", torso);
    poly(ctx, "#853127", [[-9,chest - 4],[8,chest - 4],[10,chest],[10,chest + 11],[5,chest + 13],[-7,chest + 12],[-10,chest + 9],[-10,chest]]);
    poly(ctx, "#b14631", [[-7,chest - 4],[2,chest - 4],[5,chest + 8],[-2,chest + 11],[-8,chest + 9],[-9,chest + 2]]);
    stroke(ctx, "#ce6844", 1.4, [[-9,chest],[ -6,chest + 5],[-5,chest + 8]]);
    stroke(ctx, "#542326", 1, [[-6,chest + 12],[6,chest + 12],[10,chest + 10]]);
    if (front) {
      stroke(ctx, "#3e2e1f", 2.2, [[-2,chest - 3],[1,chest + 7],[1,chest + 12]]);
      stroke(ctx, "#e2af64", 1, [[-2,chest - 2],[0,chest + 7]]);
      if (stride > 0 || airborne) glove(ctx, -10, chest + 3 + stride * 2);
      if (stride < 0 || airborne) glove(ctx, 10, chest + 4 - stride * 2);
    }
    ctx.translate(0, head);
    poly(ctx, "#19180d", [[-8,-2],[-17,-8],[-19,-6],[-18,1],[-13,7],[-8,7],[8,7],[14,6],[19,0],[18,-8],[9,-2]]);
    poly(ctx, "#8d9644", [[-10,-1],[-17,-6],[-17,0],[-12,5],[-8,4],[8,4],[13,4],[17,-1],[17,-6],[10,-1]]);
    poly(ctx, "#c0b361", [[-17,-6],[-12,-3],[-10,1],[-15,-1]]);
    poly(ctx, "#687434", [[11,2],[15,-2],[17,-6],[16,1],[13,5]]);
    poly(ctx, "#291518", [[-13,-8],[-9,-13],[-4,-15],[5,-14],[10,-11],[13,-7],[14,3],[10,10],[4,13],[-3,13],[-11,10],[-14,4]]);
    poly(ctx, "#853127", [[-12,-7],[-8,-12],[-3,-13],[5,-12],[10,-9],[12,-5],[12,3],[9,9],[3,11],[-4,11],[-10,8],[-12,3]]);
    poly(ctx, "#ab4131", [[-11,-7],[-7,-11],[-2,-12],[6,-10],[10,-6],[9,-2],[4,-3],[-2,-1],[-8,2],[-12,0]]);
    stroke(ctx, "#d26847", 1.2, [[-11,-6],[-7,-10],[-2,-11],[4,-10]]);
    if (front || middle) {
      poly(ctx, "#401c20", [[-11,1],[-7,-5],[4,-7],[10,-3],[12,2],[10,8],[6,12],[-2,13],[-9,9]]);
      poly(ctx, "#222717", [[-9,1],[-5,-4],[3,-5],[8,-3],[10,4],[5,11],[-3,10],[-8,6]]);
      poly(ctx, "#839844", [[-8,1],[-4,-3],[3,-4],[8,0],[8,5],[4,9],[-3,9],[-7,5]]);
      poly(ctx, "#b4b55c", [[-8,1],[-5,-1],[-1,1],[-4,4],[-7,3],[3,0],[7,-1],[8,1],[6,3]]);
      stroke(ctx, "#394225", 1.7, [[-8,-1],[-3,0],[-2,2]]);
      stroke(ctx, "#394225", 1.7, [[2,2],[4,0],[8,-2]]);
      stroke(ctx, "#fff598", 1, [[-6,1],[-3,2]]);
      if (!middle) stroke(ctx, "#fff598", 1, [[4,2],[6,1]]);
      poly(ctx, "#3d4d25", [[-1,2],[2,2],[4,8],[1,12],[-3,8]]);
      poly(ctx, "#c2bb59", [[-1,2],[1,3],[2,8],[0,10],[-2,7]]);
    } else {
      stroke(ctx, "#562329", 1.2, [[-8,4],[-5,7],[0,9],[7,8],[10,5]]);
      stroke(ctx, "#c45a3d", 1.2, [[-8,7],[-5,9],[2,10]]);
      stroke(ctx, "#78252a", 1, [[-2,-10],[2,-8],[0,-4],[-2,-1]]);
    }
    ctx.restore();
  }

  function steel(ctx, points, base, light) {
    stroke(ctx, "#1c171a", 3, points.concat([points[0]]));
    poly(ctx, base, points);
    stroke(ctx, light, 1.35, points.slice(0, 3));
  }

  function casterFrame(ctx,frame) {
    ctx.drawImage(casterAtlas,frame*CASTER_TILE,0,CASTER_TILE,CASTER_TILE,-40,-74,CASTER_TILE,CASTER_TILE);
  }

  function pyromancer(ctx,x,y,s,time,{wind,throwing,recoil,crouch,side}) {
    if (!casterAtlas.naturalWidth) return;
    const frame=crouch>.43 || (recoil>.62 && throwing<.18) ? 3 : throwing>.19 ? 2 : wind>.23 ? 1 : 0;
    ctx.save();
    ctx.translate(Math.round(x),Math.round(y));
    ctx.scale(s*(frame===1 || frame===2 ? -side : 1),s);
    ctx.rotate(throwing*.045-recoil*.04);
    casterFrame(ctx,frame);
    if(frame===1) {
      const px=-22, py=-45;
      const radius=3+wind*3+.6*Math.sin(time*28);
      ctx.globalAlpha*=.82;
      poly(ctx,"#f46438",[[px-radius,py+1],[px,py-radius*1.52],[px+radius,py],[px+1,py+radius]]);
      poly(ctx,"#ffe096",[[px-radius*.48,py],[px,py-radius*.75],[px+radius*.42,py],[px,py+radius*.57]]);
    }
    ctx.restore();
  }

  function fireSkull(ctx,x,y,s,time,variant) {
    const width=Math.max(4,Math.round(s*35)), height=Math.round(width*112/96);
    if(fireSkulls.naturalWidth) {
      const frame=1+(Math.floor(time*15)+variant*3)%7;
      ctx.drawImage(fireSkulls,frame*96,0,96,112,Math.round(x-width*.5),Math.round(y-height*.60),width,height);
    } else {
      poly(ctx,"#e74530",[[x-s*12,y],[x,y-s*18],[x+s*11,y],[x,y+s*10]]);
      poly(ctx,"#fdda88",[[x-s*6,y],[x,y-s*8],[x+s*6,y],[x+s*3,y+s*6],[x-s*3,y+s*6]]);
    }
    if(width>=19) {
      ctx.save();
      ctx.translate(Math.round(x),Math.round(y));
      ctx.scale(s,s);
      poly(ctx,"#b43d2d",[[-10,-6],[-8,-11],[8,-11],[10,-5],[8,3],[6,9],[-6,9],[-8,4]]);
      poly(ctx,"#f6b765",[[-8,-6],[-6,-10],[6,-10],[8,-6],[7,2],[5,4],[5,7],[-5,7],[-5,4],[-7,2]]);
      poly(ctx,"#72222e",[[-7,-4],[-3,-5],[-2,-1],[-5,1],[-7,0]]);
      poly(ctx,"#72222e",[[7,-4],[3,-5],[2,-1],[5,1],[7,0]]);
      poly(ctx,"#7d2931",[[-2,3],[0,0],[2,3],[1,4],[-1,4]]);
      stroke(ctx,"#963334",1,[[-4,5],[4,5]]);
      ctx.restore();
    }
  }

  function drawCasterBody(ctx,image,x,y,s,tilt,anchorX=.5,anchorY=.51) {
    if (!image.naturalWidth) return;
    ctx.save();
    ctx.translate(Math.round(x),Math.round(y));
    ctx.scale(s,s);
    ctx.rotate(tilt);
    ctx.drawImage(image,-image.width*anchorX,-image.height*anchorY);
    ctx.restore();
  }

  function pyromancerImpact(ctx,x,y,s,tilt) {
    drawCasterBody(ctx,casterImpact,x,y,s,tilt,.61,.32);
  }

  function pyromancerBody(ctx,x,y,s,tilt) {
    drawCasterBody(ctx,casterBody,x,y,s,tilt);
  }

  function pyromancerSkeleton(ctx,x,y,s,tilt) {
    drawCasterBody(ctx,casterSkeleton,x,y,s,tilt);
  }

  function enemy(ctx, type, x, y, size, time, attack, amount, armless = false, weaponStuck = false) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    const stride = Math.sin(time * (type === "guard" ? 7 : 12));
    const shade = type === "ghost" ? "#6e211b" : type === "guard" ? "#53322b" : "#241d26";
    const base = type === "ghost" ? "#d45828" : type === "warrior" ? "#8a6c45" : type === "knight" ? "#594e5a" : "#674943";
    const highlight = type === "ghost" ? "#fba94d" : type === "warrior" ? "#e1ba76" : type === "knight" ? "#a29091" : "#a87759";
    const ink = type === "ghost" ? "#601a16" : "#1e171a";
    if (type === "warrior" || type === "ghost") {
      for (let i=0;i<5;i++) {
        const hair = Math.sin(time * 12 + i * .6) * (4 + i * .9);
        const color = ["#56212a","#783133","#ad4936","#c65e39","#e5804a"][i];
        poly(ctx, type === "ghost" ? ["#851f19","#a72f1d","#cf4d21","#ec6829","#ffa245"][i] : color,
          [[0,-42+i*2],[12,-42+i*2],[20+amount*6,-34+i*2+hair],[34+amount*12,-37+i*5+hair],[27,-26+i*4+hair],[15,-26+i*2],[4,-34+i*2]]);
      }
    }
    chunk(ctx, ink, shade, base, [-6,-19], [-9+stride*3,-4+Math.max(0,stride)*2], type === "guard" ? 10 : 6);
    chunk(ctx, ink, shade, highlight, [7,-18], [9-stride*3,-4+Math.max(0,-stride)*2], type === "guard" ? 10 : 6);
    poly(ctx, shade, [[-13+stride*3,-4],[-5+stride*3,-5],[-5+stride*3,0],[-14+stride*3,0]]);
    poly(ctx, shade, [[5-stride*3,-4],[12-stride*3,-5],[15-stride*3,0],[6-stride*3,0]]);
    steel(ctx, [[-12,-32],[-8,-37],[7,-38],[13,-31],[12,-23],[5,-17],[-7,-17],[-12,-23]], base, highlight);
    poly(ctx, shade, [[-11,-31],[1,-29],[10,-33],[12,-26],[5,-18],[-5,-19],[-9,-23]]);
    stroke(ctx, highlight, 2, [[-10,-26],[-1,-22],[8,-25]]);
    const hit = attack === "center" || attack === "hammer";
    const weaponHand = [hit ? 10+9*amount : 14+12*amount, hit ? -25-20*amount : -24+9*amount];
    if (!armless) {
      chunk(ctx, ink, shade, highlight, [10,-32], weaponHand, type === "guard" ? 10 : 5);
      if (!weaponStuck) {
        ctx.save();
        ctx.translate(...weaponHand);
        ctx.rotate(hit ? -amount * 1.7 : .1 + amount * 1.8);
        stroke(ctx, "#2c2020", 4, [[0,7],[0,-23]]);
        stroke(ctx, "#995e40", 1.4, [[-1,6],[-1,-21]]);
        if (type === "guard") {
          steel(ctx, [[-10,-27],[-10,-33],[-6,-36],[6,-36],[10,-33],[10,-25],[5,-23],[-6,-23]], base, highlight);
          stroke(ctx,"#402526",2,[[-7,-29],[7,-29]]);
          stroke(ctx,"#d4945f",1,[[-7,-33],[-4,-33],[4,-31]]);
        } else {
          poly(ctx, ink, [[-2,-2],[-4,-32],[0,-43],[4,-33],[3,-2]]);
          poly(ctx, type === "ghost" ? "#ffd072" : "#e5bf83", [[-1,-4],[-2,-32],[0,-41],[2,-32],[1,-4]]);
          stroke(ctx, base, 2.8, [[-5,-4],[5,-4]]);
        }
        ctx.restore();
      }
    }
    chunk(ctx, ink, shade, highlight, [-10,-30], [-16,-18+amount*3], type === "guard" ? 10 : 5);
    const wide = type === "guard" ? 9 : 6;
    steel(ctx, [[-wide,-40],[-wide+1,-47],[-3,-51],[5,-50],[wide,-46],[wide+1,-37],[3,-34],[-6,-35]], base, highlight);
    poly(ctx, type === "ghost" ? "#d96533" : "#2c2226", [[-wide+1,-42],[-3,-44],[5,-43],[wide-1,-41],[6,-38],[-3,-39]]);
    stroke(ctx, type === "ghost" ? "#fff0ab" : "#e99249", 1.2, [[-4,-41],[-2,-41],[4,-41],[6,-42]]);
    if (type === "warrior" || type === "ghost") {
      poly(ctx, highlight, [[-3,-47],[-11,-54],[-9,-48],[-4,-41],[1,-44],[4,-43],[9,-51],[6,-56],[6,-50],[2,-48]]);
      poly(ctx, type === "ghost" ? "#f2803f" : "#d09a68", [[-3,-39],[0,-40],[4,-39],[3,-35],[0,-34]]);
    } else {
      stroke(ctx, shade, 1.4, [[-5,-46],[-1,-45],[3,-46]]);
      stroke(ctx, highlight, 1, [[7,-47],[7,-44]]);
    }
    ctx.restore();
  }

  function swampSwordswoman(ctx,x,y,size,pose,time,burning=false) {
    if (!swordswoman.naturalWidth) {
      enemy(ctx,"warrior",x,y,size,time,pose===3 ? "sweep" : "center",pose===0 ? 0 : .7);
      return;
    }
    const pursuit=pose>=4 && swordswomanRun.naturalWidth;
    const index=pursuit ? pose-4 : pose<4 ? pose : pose===7 ? 1 : 0;
    const sheet=pursuit ? swordswomanRun : swordswoman;
    const flameSheet=pursuit ? fireSwordswomanRun : fireSwordswoman;
    const width=Math.round(128*size), height=Math.round(112*size);
    ctx.drawImage(burning && flameSheet.naturalWidth ? flameSheet : sheet,index*128,0,128,112,
      Math.round(x)-Math.round(width/2),Math.round(y-98*size),width,height);
  }

  window.Level3RunnerSprites = { goblin, enemy, swampSwordswoman, pyromancer, pyromancerImpact, pyromancerBody, pyromancerSkeleton, fireSkull, poly, shadow, stroke, ready };
})();
