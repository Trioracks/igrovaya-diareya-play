(function () {
  "use strict";

  const atlasColumns = 3;
  const atlasRows = 3;
  const frameCount = 18;

  function picture(width, height, paint) {
    const image = document.createElement("canvas");
    image.width = width;
    image.height = height;
    const ctx = image.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    paint(ctx);
    return image;
  }

  function polygon(ctx, color, points) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.closePath();
    ctx.fill();
  }

  function blocks(ctx, color, rectangles) {
    ctx.fillStyle = color;
    for (const rect of rectangles) ctx.fillRect(...rect);
  }

  function cutPoses(sheet) {
    const width = sheet.width / atlasColumns;
    const height = sheet.height / atlasRows;
    return Array.from({ length:atlasColumns * atlasRows }, (_, index) =>
      picture(width, height, ctx => {
        ctx.drawImage(sheet, index % atlasColumns * width, Math.floor(index / atlasColumns) * height,
          width, height, 0, 0, width, height);
      }));
  }

  function roofClaw(demon) {
    // The full-size pose already has the source shading and pixel density.
    const points = [[26,42],[42,50],[49,59],[42,72],[39,79],[46,94],
      [41,104],[34,106],[25,102],[20,91],[18,72],[21,55]];
    return picture(38,68,ctx => {
      ctx.translate(-15,-40);
      ctx.beginPath();
      ctx.moveTo(...points[0]);
      for (const point of points.slice(1)) ctx.lineTo(...point);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(demon,0,0);
    });
  }

  function glassShard(variant) {
    const shapes = [ [[0,2],[12,1],[6,12]], [[1,2],[11,4],[8,7],[3,12]], [[1,8],[10,0],[12,4],[9,8],[5,12]] ];
    const edges = [ [[0,2],[12,1],[7,4],[3,4]], [[1,2],[11,4],[9,5],[4,4]], [[1,8],[10,0],[11,3],[5,8]] ];
    return picture(13, 13, ctx => {
      polygon(ctx, "#afd2d9bf", shapes[variant]);
      polygon(ctx, "#d8edf0f3", edges[variant]);
    });
  }

  function windowRim() {
    const remains = [
      [[0,0],[33,0],[25,7],[17,6],[12,13],[8,11],[0,21]],
      [[0,28],[7,33],[5,38],[10,48],[0,43]],
      [[0,60],[11,68],[15,65],[21,73],[27,72],[35,78],[0,78]],
      [[37,0],[49,0],[52,27],[47,20],[43,23],[42,10]],
      [[47,44],[51,50],[49,61],[60,68],[53,69],[62,78],[36,78],[45,69],[43,62]],
      [[62,0],[96,0],[96,31],[90,24],[88,15],[80,11],[77,6],[68,9]],
      [[96,39],[91,41],[94,48],[96,55]],
      [[96,60],[88,65],[80,62],[76,69],[70,72],[67,78],[96,78]],
    ];
    return picture(96, 78, ctx => {
      for (const shape of remains) polygon(ctx, "#73899495", shape);
      ctx.strokeStyle = "#b3cbd2e0";
      ctx.lineWidth = 2;
      for (const shape of remains) {
        ctx.beginPath();
        ctx.moveTo(...shape[0]);
        for (const point of shape.slice(1)) ctx.lineTo(...point);
        ctx.stroke();
      }
      polygon(ctx, "#d2e0dfba", [[2,3],[21,2],[14,5],[3,13]]);
      polygon(ctx, "#d2e0dfba", [[77,3],[93,2],[93,19],[90,9],[83,7]]);
      polygon(ctx, "#9fb5c8bb", [[0,70],[7,72],[12,76],[0,76]]);
    });
  }

  function stainSprite() {
    return picture(67, 47, ctx => {
      polygon(ctx, "#37151b", [[3,39],[9,38],[14,34],[22,34],[23,31],[27,28],[25,26],
        [24,19],[27,20],[29,15],[28,11],[32,9],[33,4],[36,5],[38,10],[43,10],[43,16],
        [48,15],[50,20],[45,26],[48,30],[54,29],[56,34],[62,36],[64,40],[60,44],[48,44],
        [45,46],[19,45],[15,43],[5,43]]);
      polygon(ctx, "#651e28", [[8,40],[19,36],[26,36],[26,31],[32,26],[28,22],[31,16],
        [31,12],[36,7],[37,13],[41,13],[41,18],[45,18],[47,21],[41,27],[45,32],[50,32],
        [55,37],[62,39],[56,42],[46,42],[43,44],[22,43],[18,41]]);
      polygon(ctx, "#942f36", [[16,40],[24,38],[30,34],[33,30],[35,22],[33,18],[35,14],[38,17],
        [38,22],[42,21],[40,28],[41,33],[49,35],[54,39],[44,40],[38,43],[29,41],[21,41]]);
      blocks(ctx, "#571c28", [[17,18,3,2],[22,11,2,3],[45,9,3,2],[40,6,2,2],[37,2,2,2],[50,22,2,3],
        [55,17,3,2],[54,26,2,2],[11,29,3,2],[5,34,2,1],[59,32,3,2],[25,29,2,2],[19,25,2,4]]);
      blocks(ctx, "#c0504b", [[30,37,7,1],[37,38,5,1],[42,37,3,1],[37,33,2,2],[35,25,1,3],
        [34,18,1,2],[25,39,3,1],[55,39,2,1],[47,40,4,1]]);
      blocks(ctx, "#82303b", [[31,10,1,7],[26,23,1,5],[48,20,1,5],[40,10,1,3],[24,31,1,4]]);
    });
  }

  function risingBlood(stain, demon, progress) {
    const { width, height } = demon;
    return picture(width, height, ctx => {
      ctx.globalAlpha = 1 - Math.max(0, (progress - .82) / .18);
      ctx.drawImage(stain, width*.19, height*.75, width*.62, height*.25);
      ctx.globalAlpha = 1;

      for (let y = 2; y < height; y += 2) {
        for (let x = 0; x < width; x += 2) {
          const variation = (x * 53 + y * 29) % 17 / 130;
          const threshold = .11 + .62 * (1 - y / height) + Math.abs(.5 - x / width) * .28 + variation;
          if (progress >= threshold) ctx.drawImage(demon, x, y, 2, 2, x, y, 2, 2);
        }
      }

      ctx.scale(width/78,height/94);
      const colors = ["#581622", "#80232e", "#a33543", "#641823", "#c2554e"];
      for (let i = 0; i < 10; i++) {
        const rise = Math.min(1, Math.max(0, progress * (1.21 - i * .013) - i * .022));
        if (rise === 0) continue;
        const top = 91 - Math.round(rise * (79 - i % 4 * 3));
        ctx.fillStyle = colors[i % colors.length];
        ctx.globalAlpha = 1 - Math.max(0, progress - .57) * 2.15;
        for (let y = 91; y >= top; y--) {
          const spread = 1 - (y - top) / (92 - top);
          const x = 38 + (i - 4.5) * (2.1 + rise * 1.15) * spread +
            Math.sin(i * 1.9 + y * .21 + progress * 4) * (1 + spread * 4);
          const thickness = (y + i * 3) % 16 < 5 ? 2 : 1;
          ctx.fillRect(Math.round(x), y, thickness, 2);
        }
      }
      ctx.globalAlpha = 1;

      for (let i = 0; i < 24; i++) {
        const age = progress * 1.36 - (i % 7) * .047;
        if (age <= 0 || age > 1) continue;
        const x = 37 + (i % 2 ? 1 : -1) * (3 + i % 8 * 2 + age * (3 + i % 5));
        const y = 89 - age * (23 + (i * 13) % 61);
        blocks(ctx, colors[i % colors.length], [[Math.round(x), Math.round(y), 1 + i % 3, 1 + i % 2]]);
      }
    });
  }

  function cardSprite(sheet,back=false) {
    return picture(106,59,ctx=>{
      ctx.imageSmoothingEnabled=true;
      ctx.drawImage(sheet,back ? 981 : 85,242,715,400,0,0,106,59);
    });
  }

  function dropSprite(variant) {
    return picture(8, 11, ctx => {
      polygon(ctx, "#631b29", [[3,1],[4,1],[4,3],[7,6],[7,8],[5,10],[2,10],[1,8],[1,6],[3,4]]);
      polygon(ctx, variant ? "#952f3b" : "#b43e48", [[3,3],[4,5],[6,6],[6,8],[3,9],[2,7]]);
      blocks(ctx, "#ca625a", [[3,6,1,2],[3,5,1,1]]);
    });
  }

  function create(conciergeSheet, demonSheet,cards) {
    const [standing, neighborReady, neighborWindup, neighborSwing, neighborHit,
      neighborAir, neighborKneel, neighborSlumped, neighborFallen] = cutPoses(conciergeSheet);
    const [demon, stepLeft, stepRight, windup, swipe, hurt, kneel, falling, fallen] = cutPoses(demonSheet);
    const demonSize = Object.freeze({width:2.20,height:2.08});
    const demonCorpse = globalThis.ChumaCorpse.create(fallen,{thicknessScale:.70});
    const stain = stainSprite();
    const frames = Array.from({ length: frameCount }, (_, index) => risingBlood(stain, demon, index / frameCount));
    frames.push(demon);
    return {
      standing, neighborReady, neighborWindup, neighborSwing, neighborHit,
      neighborAir, neighborKneel, neighborSlumped, neighborFallen,
      walk:[stepLeft, demon, stepRight, demon], demon, stain, hurt, kneel, falling, fallen, windup, swipe,
      roofClaw:roofClaw(demon),
      neighborSize: { width:2.27, height:1.98 },
      demonSize, demonCorpse,
      shards: Array.from({ length: 3 }, (_, i) => glassShard(i)),
      windowRim: windowRim(),
      assembling(progress) {
        const index = Math.round(progress * frameCount) || 0;
        return frames[Math.max(0, Math.min(frameCount, index))];
      },
      card:cardSprite(cards),cardBack:cardSprite(cards,true),
      drops: [dropSprite(0), dropSprite(1)],
    };
  }

  function createBoar(sheet,extra) {
    function pose(source,x,y,w,h) {
      const sample=picture(w,h,ctx=>ctx.drawImage(source,x,y,w,h,0,0,w,h));
      const data=sample.getContext("2d").getImageData(0,0,w,h).data;
      let left=w,right=0,top=h,bottom=0;
      for (let row=0;row<h;row++) for (let col=0;col<w;col++) {
        if (data[(row*w+col)*4+3]<120) continue;
        left=Math.min(left,col);right=Math.max(right,col);
        top=Math.min(top,row);bottom=Math.max(bottom,row);
      }
      const sw=right-left+1,sh=bottom-top+1,scale=Math.min(153/sh,183/sw);
      return picture(192,168,ctx=>ctx.drawImage(sample,left,top,sw,sh,
        Math.round((192-sw*scale)/2),Math.round(161-sh*scale),Math.round(sw*scale),Math.round(sh*scale)));
    }
    const tiles=Array.from({length:6},(_,i)=>pose(sheet,i%3*512,Math.floor(i/3)*512,512,i===4 ? 444 : 512));
    const shotgun=picture(111,26,ctx=>ctx.drawImage(sheet,599,950,341,73,0,0,111,24));
    const walk=Array.from({length:3},(_,i)=>pose(extra,i*724,0,724,724));
    return {
      size:{width:2.24,height:2.09},
      ready:tiles[0],aim:tiles[1],fire:tiles[2],hurt:tiles[3],fall:tiles[4],fallen:tiles[5],walk,shotgun,
      corpse:globalThis.ChumaCorpse.create(tiles[5],{profile:"boar",thicknessScale:1.04}),
    };
  }

  globalThis.ChumaPerfectActors = Object.freeze({ create,createBoar });
}());
