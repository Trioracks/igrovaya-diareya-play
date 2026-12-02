(function () {
  "use strict";

  const demonWidth = 78;
  const demonHeight = 94;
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

  function neighborPose(pose) {
    const width = pose.height + 16;
    return picture(width, pose.height, ctx => {
      ctx.drawImage(pose, Math.floor((width - pose.width) / 2), 0);
    });
  }

  function splinterSprite() {
    return picture(24, 11, ctx => {
      polygon(ctx, "#261922", [[1,5],[5,4],[3,2],[9,4],[16,2],[22,4],[23,7],[20,9],[14,8],[9,10],[4,7]]);
      polygon(ctx, "#a16a49", [[3,5],[10,5],[17,3],[22,5],[21,7],[15,7],[9,8],[6,6]]);
      polygon(ctx, "#e4b782", [[7,5],[16,3],[21,4],[19,5],[12,6]]);
      blocks(ctx, "#704039", [[9,6,6,1],[17,6,3,1],[5,7,3,1]]);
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

  function demonSprite() {
    return picture(demonWidth, demonHeight, ctx => {
      const ink = "#27131b";
      const shadow = "#462029";
      const clotted = "#622630";
      const flesh = "#8b363c";
      const glaze = "#ae5250";
      const bone = "#c39a7b";

      // The broad shoulder spines and uneven reach stay readable across the foyer.
      polygon(ctx, ink, [[34,26],[28,22],[22,9],[17,5],[19,12],[18,26],[10,19],[9,27],[14,36],
        [14,44],[23,47],[25,57],[16,70],[14,82],[7,86],[5,91],[23,91],[26,84],[26,77],[36,69],
        [40,69],[46,77],[44,85],[41,88],[40,93],[59,93],[61,88],[56,84],[58,74],[54,67],[56,57],
        [67,50],[73,50],[77,44],[76,37],[72,31],[73,42],[69,43],[65,42],[68,35],[67,29],
        [64,27],[62,29],[64,34],[59,39],[62,20],[60,14],[57,8],[57,18],[52,27],
        [47,23],[46,18],[44,15],[46,7],[44,1],[42,8],[39,13],[36,12],[32,5],[27,2],[31,8]]);
      polygon(ctx, shadow, [[23,26],[29,29],[36,26],[46,25],[51,30],[54,47],[49,59],[53,69],
        [47,72],[39,65],[32,69],[22,81],[20,88],[9,89],[17,83],[18,73],[28,58],[27,49]]);
      polygon(ctx, clotted, [[30,28],[35,25],[44,25],[49,33],[46,43],[50,52],[46,62],[37,67],
        [30,63],[31,56],[26,44],[24,33]]);
      polygon(ctx, flesh, [[30,31],[36,27],[43,28],[47,34],[42,39],[41,45],[46,51],[42,57],
        [37,64],[32,61],[34,55],[30,45],[26,37]]);
      polygon(ctx, clotted, [[27,38],[23,35],[20,33],[19,26],[21,16],[22,23],[26,28],[32,30],[32,35]]);
      polygon(ctx, glaze, [[21,11],[24,16],[25,22],[29,28],[25,26],[22,22]]);
      polygon(ctx, flesh, [[16,31],[13,26],[13,23],[20,29],[23,30],[26,36],[23,40],[19,39]]);
      polygon(ctx, clotted, [[47,33],[51,30],[57,25],[59,17],[61,21],[59,29],[57,37],[50,42]]);
      polygon(ctx, glaze, [[57,22],[59,17],[59,24],[56,31],[51,33],[54,29]]);
      polygon(ctx, shadow, [[49,39],[54,39],[58,41],[63,36],[65,32],[66,36],[62,44],[67,47],
        [70,46],[74,42],[74,38],[76,43],[73,48],[67,49],[59,54],[54,55],[48,51]]);
      polygon(ctx, flesh, [[53,44],[57,43],[60,46],[65,46],[69,49],[63,49],[58,52],[53,53],[51,49]]);
      polygon(ctx, glaze, [[62,46],[65,44],[70,45],[74,43],[73,46],[69,47]]);
      polygon(ctx, clotted, [[24,37],[22,44],[17,52],[18,60],[15,66],[12,67],[11,61],[10,64],
        [9,70],[5,69],[3,65],[4,58],[8,53],[10,54],[8,59],[9,62],[12,54],[11,50],[17,41],[17,36]]);
      polygon(ctx, ink, [[14,60],[15,64],[14,69],[12,68],[10,72],[5,71],[2,66],[3,62],[5,59],
        [5,66],[8,67],[10,61],[11,65]]);
      polygon(ctx, glaze, [[16,46],[20,42],[23,40],[21,46],[15,53],[14,59],[11,61],[12,53]]);
      polygon(ctx, flesh, [[36,63],[32,72],[25,77],[23,84],[20,84],[19,78],[22,70],[29,63]]);
      polygon(ctx, glaze, [[28,67],[32,65],[30,70],[24,74],[22,80],[21,77],[23,71]]);
      polygon(ctx, clotted, [[47,61],[51,63],[55,71],[55,75],[52,85],[56,88],[54,91],
        [43,91],[45,87],[49,84],[48,77],[43,72],[40,67]]);
      polygon(ctx, flesh, [[46,65],[51,68],[53,74],[51,81],[49,78],[49,75],[45,70]]);
      blocks(ctx, bone, [[9,88,4,1],[15,87,3,1],[44,89,3,1],[49,90,3,1],[6,62,1,3],[73,39,1,3]]);

      // Exposed rib cage, with a black gap under each broken rib.
      polygon(ctx, ink, [[29,35],[34,39],[41,38],[44,36],[43,42],[45,47],[43,51],[42,57],
        [38,62],[35,59],[35,53],[31,48],[33,43]]);
      polygon(ctx, glaze, [[30,35],[35,39],[41,38],[45,34],[43,39],[37,42],[34,42]]);
      polygon(ctx, glaze, [[28,40],[34,45],[39,44],[45,40],[43,44],[39,47],[35,48],[31,46]]);
      polygon(ctx, glaze, [[31,46],[35,50],[39,49],[43,47],[41,51],[38,54],[35,54]]);
      polygon(ctx, flesh, [[34,52],[37,55],[42,52],[40,56],[38,59],[36,59]]);
      blocks(ctx, "#d07f66", [[32,37,2,1],[38,39,3,1],[33,44,2,1],[38,45,2,1],[36,50,2,1]]);

      // A stretched skull under the horn ridges and a bright stare inside deep sockets.
      polygon(ctx, clotted, [[28,4],[32,8],[36,15],[40,15],[44,8],[44,4],[45,8],[43,16],
        [47,22],[46,27],[43,32],[41,36],[35,35],[31,31],[30,26],[32,19],[33,16],[30,10]]);
      polygon(ctx, glaze, [[30,6],[32,9],[34,14],[34,18],[32,16],[31,11]]);
      polygon(ctx, glaze, [[44,7],[44,11],[42,17],[40,18],[41,13]]);
      polygon(ctx, "#a66b5b", [[34,18],[38,16],[43,18],[45,22],[44,27],[42,30],[41,35],
        [36,34],[34,31],[33,27],[31,25],[32,21]]);
      polygon(ctx, bone, [[34,19],[37,18],[39,20],[42,18],[44,21],[43,24],[40,24],
        [39,28],[37,28],[36,24],[33,23]]);
      polygon(ctx, ink, [[33,21],[37,22],[38,24],[34,24],[32,23]]);
      polygon(ctx, ink, [[40,22],[44,20],[44,23],[42,24],[40,24]]);
      polygon(ctx, ink, [[38,24],[40,28],[37,28]]);
      polygon(ctx, ink, [[34,28],[36,30],[40,30],[43,27],[42,32],[40,34],[37,33],[35,32]]);
      blocks(ctx, "#efad65", [[34,22,2,1],[41,22,2,1]]);
      blocks(ctx, "#e1b695", [[36,30,1,2],[39,31,1,2],[41,29,1,2]]);
      blocks(ctx, "#c46758", [[24,28,2,1],[26,30,2,1],[20,36,2,1],[20,44,2,1],
        [52,46,3,1],[57,47,2,1],[32,62,2,1],[29,69,2,1],[24,75,1,2],[50,71,2,1]]);
      blocks(ctx, "#792d37", [[23,32,1,2],[25,42,1,3],[27,52,2,1],[40,61,2,1],[46,63,2,1],
        [54,49,1,2],[18,51,2,1],[11,58,1,2],[13,66,2,1],[20,84,1,2]]);
    });
  }

  function demonLeg(ctx, hip, knee, heel, outward, near) {
    const [hx, hy] = hip, [kx, ky] = knee, [fx, fy] = heel;
    const toe = fx + outward * (near ? 10 : 7);
    polygon(ctx, "#27131b", [[hx-6,hy-3],[hx+6,hy-3],[kx+5,ky-4],[kx+5,ky+3],
      [fx+4,fy-7],[fx-outward*3,fy-3],[toe,fy-4],[toe+outward*2,fy],
      [fx-outward*4,fy],[fx-5,fy-4],[fx-5,fy-9],[kx-5,ky+1],[kx-7,ky-4]]);
    polygon(ctx, near ? "#8b363c" : "#622630", [[hx-4,hy-1],[hx+4,hy-1],[kx+3,ky-3],
      [kx+2,ky+2],[fx+2,fy-7],[fx-1,fy-5],[fx-3,fy-8],[kx-3,ky],[kx-4,ky-4]]);
    polygon(ctx, near ? "#ae5250" : "#793139", [[hx-3,hy],[hx+1,hy],[kx,ky-4],
      [kx,ky],[fx,fy-8],[fx-2,fy-7],[kx-3,ky]]);
    blocks(ctx, near ? "#c39a7b" : "#895e50", [[Math.min(toe,fx),fy-2,4,1]]);
  }

  function demonWalkPose(demon, lean, rise, left, right, leftLeads) {
    return picture(demonWidth, demonHeight, ctx => {
      const leftLeg = () => demonLeg(ctx, [32+lean,61+rise], ...left, -1, leftLeads);
      const rightLeg = () => demonLeg(ctx, [46+lean,61+rise], ...right, 1, !leftLeads);
      if (leftLeads) {
        rightLeg();
        leftLeg();
      } else {
        leftLeg();
        rightLeg();
      }
      ctx.drawImage(demon, 0,0,demonWidth,64, lean,rise,demonWidth,64);
      ctx.drawImage(demon, 0,64,16,9, lean,64+rise,16,9);
    });
  }

  function demonSkull(demon, dark) {
    return picture(23, 38, ctx => {
      ctx.save();
      polygon(ctx, "#000", [[0,0],[22,0],[21,19],[22,25],[18,33],[16,38],[8,37],[3,29],[3,18]]);
      ctx.globalCompositeOperation = "source-in";
      ctx.drawImage(demon, -26, 0);
      ctx.restore();
      if (dark) blocks(ctx, "#421f25", [[8,22,2,1],[15,22,2,1]]);
    });
  }

  function placeDemonSkull(ctx, skull, x, y, angle) {
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(angle);
    ctx.drawImage(skull, -11, -32);
    ctx.restore();
  }

  function demonHurtPose(demon, skull) {
    return picture(demonWidth, demonHeight, ctx => {
      demonLeg(ctx, [44,61],[53,73],[55,89],1,false);
      demonLeg(ctx, [32,59],[22,72],[18,93],-1,true);
      polygon(ctx, "#27131b", [[8,21],[15,26],[14,11],[22,19],[26,33],[35,29],[47,34],[58,30],
        [64,18],[66,28],[62,38],[69,43],[73,39],[75,46],[70,55],[58,56],[50,50],[48,61],
        [43,69],[31,66],[25,57],[25,48],[17,46],[11,39]]);
      polygon(ctx, "#622630", [[12,27],[19,31],[17,18],[22,23],[26,37],[34,33],[47,37],[57,34],
        [62,28],[59,39],[65,44],[70,46],[68,51],[58,52],[50,45],[46,58],[43,65],[32,63],
        [28,56],[27,43],[17,43],[14,38]]);
      ctx.drawImage(demon, 28,35,18,24, 28,37,18,24);
      placeDemonSkull(ctx, skull, 43,38,.22);
      // The near hand closes across the injured ribs while the other claw opens.
      polygon(ctx, "#27131b", [[19,37],[25,41],[22,51],[25,54],[34,53],[37,47],[42,47],
        [40,51],[46,49],[48,51],[44,56],[36,61],[28,64],[18,59],[15,53]]);
      polygon(ctx, "#ae5250", [[20,40],[22,41],[20,52],[24,57],[32,56],[38,54],
        [43,53],[39,57],[32,60],[25,61],[20,57],[18,52]]);
      blocks(ctx, "#dc8b6c", [[36,49,2,2],[43,50,2,1],[40,55,2,1],[30,57,3,1],[70,46,2,1]]);
      blocks(ctx, "#a52f3c", [[47,44,3,1],[46,53,3,2],[48,55,1,4]]);
    });
  }

  function demonFallingPose(demon, skull) {
    return picture(demonWidth, demonHeight, ctx => {
      demonLeg(ctx, [43,61],[58,73],[51,88],1,true);
      demonLeg(ctx, [32,59],[17,67],[22,93],-1,false);
      polygon(ctx, "#27131b", [[9,28],[16,30],[17,16],[22,21],[25,35],[35,32],[44,32],[54,40],
        [62,34],[65,25],[69,29],[66,40],[62,45],[69,48],[74,47],[77,50],[76,54],[69,57],
        [58,56],[52,53],[49,63],[43,68],[32,65],[23,58],[19,55],[12,57],[5,55],[1,51],
        [3,47],[9,48],[15,43],[13,40]]);
      polygon(ctx, "#6b3037", [[10,32],[18,34],[19,23],[23,36],[23,42],[34,35],[43,36],[54,44],
        [61,42],[58,47],[66,51],[72,51],[73,53],[65,54],[55,52],[50,49],[45,62],[38,65],
        [28,61],[23,54],[17,51],[10,54],[5,51],[11,51],[17,45],[15,40]]);
      ctx.drawImage(demon, 28,35,18,23, 27,39,18,23);
      polygon(ctx, "#9d4645", [[18,43],[22,47],[18,51],[10,53],[9,51],[15,49]]);
      polygon(ctx, "#ad5550", [[52,46],[57,47],[62,50],[70,51],[69,53],[62,53],[56,51]]);
      placeDemonSkull(ctx, skull, 32,36,-.17);
      blocks(ctx, "#a27b68", [[4,49,2,1],[8,53,2,1],[71,49,2,1],[74,51,2,1]]);
    });
  }

  function demonCorpsePose(demon, skull) {
    return picture(demonWidth, demonHeight, ctx => {
      demonLeg(ctx, [43,60],[51,75],[58,93],1,true);
      demonLeg(ctx, [32,59],[19,70],[16,87],-1,false);
      // Splayed arms and a slack neck show the body from above once it meets the floor.
      polygon(ctx, "#27131b", [[5,37],[13,39],[17,35],[14,25],[18,20],[23,34],[29,37],[34,29],
        [43,29],[50,37],[55,35],[62,24],[67,22],[66,30],[62,41],[64,48],[69,58],[74,58],
        [77,63],[74,65],[70,63],[68,67],[64,66],[60,59],[53,55],[47,61],[43,68],[32,65],
        [25,61],[20,53],[15,51],[8,49],[2,43],[1,39]]);
      polygon(ctx, "#622630", [[6,41],[15,42],[20,38],[18,29],[22,37],[27,41],[35,34],[43,34],
        [51,42],[57,38],[62,31],[60,42],[61,49],[65,57],[70,62],[67,63],[63,59],[54,51],[50,52],
        [44,61],[40,65],[32,62],[26,58],[22,49],[16,48],[9,46]]);
      ctx.drawImage(demon, 28,35,18,24, 28,37,18,24);
      polygon(ctx, "#8b363c", [[7,41],[14,43],[20,42],[25,44],[24,47],[15,47],[11,46]]);
      polygon(ctx, "#8b363c", [[52,45],[56,46],[58,51],[63,55],[65,59],[59,57],[52,52]]);
      placeDemonSkull(ctx, skull, 33,33,-.28);
      blocks(ctx, "#a27b68", [[3,39,2,1],[7,44,2,1],[65,63,2,1],[71,61,2,1]]);
      blocks(ctx, "#803038", [[41,56,4,2],[43,58,3,2],[27,59,3,1],[36,64,3,1]]);
    });
  }

  function demonAttackPose(demon, striking) {
    return picture(demonWidth, demonHeight, ctx => {
      ctx.drawImage(demon, 0, 0);
      ctx.globalCompositeOperation = "destination-out";
      polygon(ctx, "#000", [[56,39],[62,29],[63,25],[78,25],[78,56],[57,56],[55,49]]);
      ctx.globalCompositeOperation = "source-over";

      const ink = "#27131b";
      const flesh = "#8b363c";
      const glaze = "#ae5250";
      const bone = "#c39a7b";
      if (striking) {
        polygon(ctx, ink, [[49,37],[59,43],[59,50],[51,56],[39,54],[28,49],[20,44],[10,40],[3,35],
          [0,28],[7,32],[12,32],[7,25],[13,25],[19,31],[24,32],[19,25],[25,24],[31,30],[33,37],
          [48,42],[52,42]]);
        polygon(ctx, flesh, [[51,40],[56,45],[55,50],[50,52],[41,49],[28,45],[20,39],[13,37],
          [14,33],[20,35],[24,34],[28,33],[31,40],[44,45],[52,46]]);
        polygon(ctx, glaze, [[33,41],[45,45],[54,45],[51,48],[44,48],[34,45]]);
        polygon(ctx, bone, [[3,31],[9,34],[8,37],[5,35]]);
        polygon(ctx, bone, [[10,27],[16,31],[16,34],[13,32]]);
        polygon(ctx, bone, [[21,26],[28,29],[29,34],[26,33]]);
      } else {
        polygon(ctx, ink, [[49,39],[55,38],[61,29],[61,21],[59,17],[58,9],[61,5],[64,14],[66,15],
          [67,9],[72,4],[74,5],[72,13],[71,19],[75,15],[77,15],[77,21],[73,27],[70,28],[70,33],
          [66,40],[59,47],[54,49],[48,46]]);
        polygon(ctx, flesh, [[53,41],[61,36],[65,31],[64,23],[66,20],[71,21],[72,24],[68,27],
          [68,33],[64,40],[58,44],[54,46]]);
        polygon(ctx, glaze, [[61,35],[66,30],[65,28],[67,24],[68,31],[65,36],[60,40]]);
        blocks(ctx, bone, [[60,8,2,4],[62,13,1,3],[70,8,2,3],[69,11,2,3],[74,17,2,4]]);
      }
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
    return picture(demonWidth, demonHeight, ctx => {
      ctx.globalAlpha = 1 - Math.max(0, (progress - .82) / .18);
      ctx.drawImage(stain, 15, 71, 48, 23);
      ctx.globalAlpha = 1;

      for (let y = 2; y < demonHeight; y += 2) {
        for (let x = 0; x < demonWidth; x += 2) {
          const variation = (x * 53 + y * 29) % 17 / 130;
          const threshold = .12 + .64 * (1 - y / demonHeight) + Math.abs(39 - x) / 270 + variation;
          if (progress >= threshold) ctx.drawImage(demon, x, y, 2, 2, x, y, 2, 2);
        }
      }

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

  function cardSprite() {
    return picture(40, 26, ctx => {
      polygon(ctx, "#3d1720", [[2,5],[5,2],[35,2],[38,5],[38,20],[35,24],[5,24],[2,21]]);
      polygon(ctx, "#b6303d", [[4,6],[6,4],[34,4],[36,6],[36,20],[34,22],[6,22],[4,20]]);
      blocks(ctx, "#dd5660", [[6,5,28,2],[5,7,2,13],[8,9,11,1]]);
      polygon(ctx, "#f08c62", [[9,21],[21,5],[26,5],[14,21]]);
      polygon(ctx, "#bd4752", [[16,21],[28,5],[30,5],[18,21]]);
      blocks(ctx, "#6a202d", [[7,18,7,2],[27,8,7,11],[21,19,12,2],[32,3,3,1]]);
      blocks(ctx, "#edc196", [[8,9,5,5],[28,9,1,8],[30,9,2,6],[33,9,1,8],[23,19,4,1],[29,19,3,1]]);
      blocks(ctx, "#ad735b", [[9,10,1,3],[10,11,2,1]]);
    });
  }

  function pistolSprite() {
    return picture(43, 24, ctx => {
      polygon(ctx, "#1c1924", [[3,4],[8,4],[10,2],[36,2],[37,4],[41,4],[41,9],[35,9],
        [32,12],[25,13],[23,16],[17,16],[15,21],[10,22],[5,20],[8,13],[8,9],[3,9]]);
      polygon(ctx, "#6e7480", [[5,5],[11,4],[36,4],[36,7],[33,8],[21,8],[19,10],[10,9],[5,8]]);
      polygon(ctx, "#414753", [[10,9],[32,9],[30,11],[23,11],[20,15],[17,15],[15,18],[14,20],[8,20],[11,13]]);
      blocks(ctx, "#9fa2a5", [[11,4,21,1],[34,4,2,1],[38,5,2,2],[29,9,3,1],[8,19,6,1]]);
      blocks(ctx, "#24232d", [[9,6,1,2],[12,6,1,2],[15,6,1,2],[11,13,4,1],[10,15,4,1],[9,17,4,1],[18,12,3,2]]);
      blocks(ctx, "#a27f58", [[27,7,3,1],[23,9,2,1]]);
    });
  }

  function dropSprite(variant) {
    return picture(8, 11, ctx => {
      polygon(ctx, "#631b29", [[3,1],[4,1],[4,3],[7,6],[7,8],[5,10],[2,10],[1,8],[1,6],[3,4]]);
      polygon(ctx, variant ? "#952f3b" : "#b43e48", [[3,3],[4,5],[6,6],[6,8],[3,9],[2,7]]);
      blocks(ctx, "#ca625a", [[3,6,1,2],[3,5,1,1]]);
    });
  }

  function create(grannyPoses) {
    const standing = neighborPose(grannyPoses[0]);
    const stain = stainSprite();
    const demon = demonSprite();
    const skull = demonSkull(demon, false);
    const darkSkull = demonSkull(demon, true);
    const walk = [
      demonWalkPose(demon, -2, 0, [[20,75],[14,93]], [[55,70],[48,83]], true),
      demonWalkPose(demon, -1, -2, [[30,73],[24,93]], [[43,73],[33,84]], true),
      demonWalkPose(demon, 2, 0, [[27,71],[31,83]], [[55,76],[58,93]], false),
      demonWalkPose(demon, 1, -2, [[39,73],[45,85]], [[48,73],[52,93]], false),
    ];
    const frames = Array.from({ length: frameCount }, (_, index) => risingBlood(stain, demon, index / frameCount));
    frames.push(demon);
    return {
      standing, walk, demon, stain,
      hurt: demonHurtPose(demon, skull),
      falling: demonFallingPose(demon, darkSkull),
      fallen: demonCorpsePose(demon, darkSkull),
      windup: demonAttackPose(demon, false),
      swipe: demonAttackPose(demon, true),
      neighborSize: { width: .89 * standing.width / grannyPoses[0].width, height: 1.99 },
      splinter: splinterSprite(),
      shards: Array.from({ length: 3 }, (_, i) => glassShard(i)),
      windowRim: windowRim(),
      assembling(progress) {
        const index = Math.round(progress * frameCount) || 0;
        return frames[Math.max(0, Math.min(frameCount, index))];
      },
      card: cardSprite(),
      pistol: pistolSprite(),
      drops: [dropSprite(0), dropSprite(1)],
    };
  }

  globalThis.ChumaPerfectActors = Object.freeze({ create });
}());
