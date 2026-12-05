(function () {
  "use strict";

  const { poly, stroke } = window.Level3RunnerSprites;
  const ink="#1f151a", deep="#432722", rust="#854b32", copper="#b77348";
  const gold="#de9d63", seam="#693b2d", silver="#c2a182";
  const clamp=value=>Math.max(0,Math.min(1,value));
  const mix=(a,b,t)=>a+(b-a)*t;
  const blend=(a,b,t)=>a.map((value,i)=>mix(value,b[i],t));
  let tiles;

  function tile(width,height,originX,originY,paint) {
    const canvas=document.createElement("canvas");
    canvas.width=width;
    canvas.height=height;
    const ctx=canvas.getContext("2d");
    ctx.translate(originX,originY);
    paint(ctx);
    return {canvas,originX,originY};
  }

  function rivet(ctx,x,y) {
    ctx.fillStyle=ink;
    ctx.fillRect(x-2,y-2,4,4);
    ctx.fillStyle=silver;
    ctx.fillRect(x-1,y-1,2,2);
  }

  function plate(ctx,outline,face,bevel,scuff) {
    poly(ctx,ink,outline);
    poly(ctx,rust,face);
    poly(ctx,copper,bevel);
    stroke(ctx,gold,1.3,scuff);
  }

  function makeTiles() {
    return {
      helmet:tile(38,33,19,17,ctx=>{
        plate(ctx,[[-17,3],[-17,-5],[-13,-12],[-7,-16],[7,-16],[14,-12],[17,-6],[17,9],[10,14],[-9,15],[-15,10]],
          [[-15,2],[-15,-4],[-11,-11],[-6,-14],[6,-14],[12,-11],[15,-6],[15,8],[9,12],[-9,13],[-13,9]],
          [[-14,-4],[-10,-11],[-5,-14],[6,-14],[12,-10],[8,-9],[-6,-9],[-12,-5]],
          [[-13,-5],[-9,-11],[-4,-13],[5,-13]]);
        poly(ctx,seam,[[12,-9],[15,-6],[15,8],[9,12],[0,13],[6,9],[9,3]]);
        poly(ctx,deep,[[-14,-1],[-8,-5],[6,-6],[14,-2],[13,3],[6,6],[-8,6],[-13,4]]);
        poly(ctx,ink,[[-12,0],[-7,-3],[6,-4],[12,-1],[11,2],[5,4],[-7,4],[-11,3]]);
        stroke(ctx,"#f1a94c",1.3,[[-7,1],[-2,0],[4,0],[8,-1]]);
        stroke(ctx,gold,1,[[-11,6],[-7,8],[7,7],[11,4]]);
        for (const [x,y] of [[-13,5],[12,4],[-6,10],[6,10]]) rivet(ctx,x,y);
        stroke(ctx,seam,1,[[1,-12],[4,-9],[2,-7]]);
      }),
      torso:tile(56,53,28,5,ctx=>{
        plate(ctx,[[-25,3],[-19,-2],[16,-3],[25,4],[25,18],[19,27],[15,43],[9,46],[-13,46],[-19,38],[-22,25],[-26,18]],
          [[-23,4],[-18,0],[15,-1],[23,5],[23,17],[17,26],[13,41],[8,43],[-12,43],[-17,37],[-20,24],[-24,17]],
          [[-23,5],[-17,1],[9,0],[17,4],[10,7],[-2,6],[-9,12],[-22,14]],
          [[-21,6],[-17,3],[-3,2],[10,2]]);
        poly(ctx,seam,[[0,8],[18,4],[23,7],[23,17],[15,24],[11,34],[-9,39],[-17,35],[-9,28],[-1,26],[7,19]]);
        poly(ctx,deep,[[-22,14],[-15,15],[-1,22],[10,20],[23,14],[22,19],[15,24],[0,28],[-16,22],[-22,19]]);
        stroke(ctx,gold,1.6,[[-19,16],[-13,19],[-1,23],[9,21],[18,17]]);
        poly(ctx,ink,[[-17,33],[-5,37],[10,35],[16,31],[15,38],[10,42],[-12,44],[-16,40]]);
        stroke(ctx,silver,1.1,[[-15,35],[-5,39],[8,37],[14,34]]);
        for (const [x,y] of [[-19,8],[18,7],[-13,29],[12,27],[-9,41],[5,39]]) rivet(ctx,x,y);
        stroke(ctx,"#522b26",1.2,[[-7,7],[-3,10],[-5,15],[-2,17]]);
        stroke(ctx,copper,1.4,[[6,9],[11,8],[15,7]]);
      }),
      shoulder:tile(31,25,15,12,ctx=>{
        plate(ctx,[[-14,2],[-12,-6],[-4,-11],[7,-10],[13,-4],[14,6],[9,11],[-8,11],[-13,6]],
          [[-12,2],[-10,-5],[-4,-9],[6,-8],[11,-3],[12,5],[8,9],[-8,9],[-11,5]],
          [[-11,-3],[-4,-9],[6,-8],[10,-5],[4,-5],[-5,-5],[-9,-1]],
          [[-11,-3],[-5,-7],[4,-8],[9,-5]]);
        stroke(ctx,deep,3,[[-11,4],[-6,6],[6,5],[10,3]]);
        for (const [x,y] of [[-9,3],[7,3]]) rivet(ctx,x,y);
      }),
      fist:tile(23,22,11,11,ctx=>{
        plate(ctx,[[-10,-5],[-5,-9],[7,-9],[10,-4],[9,5],[4,9],[-5,9],[-10,4]],
          [[-8,-4],[-4,-7],[6,-7],[8,-3],[7,4],[3,7],[-5,7],[-8,3]],
          [[-7,-3],[-3,-7],[6,-7],[7,-4],[0,-4],[-6,-1]],
          [[-5,-5],[-1,-6],[5,-5]]);
        for (const x of [-4,0,4]) stroke(ctx,deep,1.2,[[x,-2],[x+1,4]]);
        rivet(ctx,-4,4);
      }),
      boot:tile(26,20,13,16,ctx=>{
        plate(ctx,[[-9,-15],[8,-15],[10,-10],[12,-3],[10,2],[-10,2],[-12,-3],[-11,-8]],
          [[-8,-13],[7,-13],[8,-9],[10,-3],[8,0],[-9,0],[-10,-3],[-9,-8]],
          [[-8,-10],[-3,-13],[6,-12],[7,-9],[3,-7],[-7,-7]],
          [[-8,-8],[-1,-10],[6,-9]]);
        stroke(ctx,deep,2,[[-9,-3],[-5,-2],[8,-2]]);
        rivet(ctx,5,-5);
      }),
      hammer:tile(50,27,25,13,ctx=>{
        poly(ctx,ink,[[-24,-8],[-19,-12],[-9,-11],[-6,-9],[7,-9],[10,-11],[20,-12],[24,-7],[24,8],[19,12],
          [10,11],[6,8],[-7,8],[-10,11],[-19,12],[-24,8]]);
        poly(ctx,rust,[[-22,-7],[-18,-10],[-9,-9],[-6,-7],[8,-7],[11,-9],[19,-10],[22,-6],[22,7],
          [18,10],[11,9],[6,6],[-7,6],[-10,9],[-18,10],[-22,7]]);
        poly(ctx,copper,[[-21,-6],[-17,-9],[-10,-8],[-7,-6],[8,-6],[11,-8],[19,-9],[21,-5],[17,-3],
          [10,-4],[6,-3],[-7,-3],[-11,-4],[-19,-3]]);
        poly(ctx,deep,[[-20,3],[-10,4],[-5,2],[7,2],[12,4],[21,2],[21,6],[18,9],[11,8],[7,5],[-6,5],[-11,8],[-18,9],[-21,7]]);
        stroke(ctx,gold,1.4,[[-20,-6],[-17,-8],[-10,-7],[-7,-5],[7,-5],[12,-7],[19,-7]]);
        for (const [x,y] of [[-17,-2],[-17,5],[0,-1],[16,-2],[16,5]]) rivet(ctx,x,y);
        stroke(ctx,seam,1.2,[[3,-6],[1,-3],[4,0],[3,3]]);
      })
    };
  }

  function drawTile(ctx,tile,x,y,angle=0,mirror=1) {
    ctx.save();
    ctx.translate(Math.round(x),Math.round(y));
    if (angle) ctx.rotate(angle);
    if (mirror<0) ctx.scale(-1,1);
    ctx.drawImage(tile.canvas,-tile.originX,-tile.originY);
    ctx.restore();
  }

  function segment(ctx,a,b,width) {
    stroke(ctx,ink,width+3,[a,b]);
    stroke(ctx,rust,width,[a,b]);
    stroke(ctx,seam,width*.45,[[a[0]+width*.22,a[1]+1],[b[0]+width*.22,b[1]+1]]);
    stroke(ctx,copper,1.6,[[a[0]-width*.27,a[1]],[b[0]-width*.27,b[1]]]);
  }

  function armElbow(shoulder,hand,side) {
    return [mix(shoulder[0],hand[0],.49)+8*side,mix(shoulder[1],hand[1],.50)+6];
  }

  function arm(ctx,shoulder,hand,side) {
    const elbow=armElbow(shoulder,hand,side);
    const wrist=blend(elbow,hand,.81);
    segment(ctx,shoulder,elbow,11);
    segment(ctx,elbow,hand,9);
    drawTile(ctx,tiles.shoulder,...shoulder,(hand[0]-shoulder[0])*.012,side);
    drawTile(ctx,tiles.fist,...wrist,Math.atan2(hand[1]-elbow[1],hand[0]-elbow[0])-.6);
  }

  function weapon(ctx,x,y,angle) {
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(angle);
    stroke(ctx,ink,7,[[0,5],[0,47]]);
    stroke(ctx,deep,4.5,[[0,6],[0,46]]);
    stroke(ctx,gold,1.2,[[-1,7],[-1,44]]);
    for (const cy of [13,30,36,45]) stroke(ctx,ink,1.6,[[-3,cy],[3,cy]]);
    drawTile(ctx,tiles.hammer,0,0);
    ctx.restore();
  }

  function drawHammerGlow(ctx,x,y,scale,angle,heat,time) {
    if (heat<=.01) return;
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(scale,scale);
    ctx.rotate(angle);
    ctx.globalAlpha*=heat;
    ctx.globalCompositeOperation="screen";
    const aura=ctx.createRadialGradient(0,-1,5,0,-1,44);
    aura.addColorStop(0,"#ff9b46b9");
    aura.addColorStop(.52,"#f35a2764");
    aura.addColorStop(1,"#e84b1300");
    ctx.fillStyle=aura;
    ctx.fillRect(-44,-44,88,88);
    poly(ctx,"#ee663b",[[-20,-5],[-16,-8],[-9,-7],[-6,-4],[7,-4],[12,-7],[19,-7],
      [21,-3],[20,5],[16,8],[10,7],[6,4],[-8,4],[-12,8],[-19,7]]);
    stroke(ctx,"#ff9c4a",3.1,[[-21,-6],[-18,-9],[-8,-7],[-5,-4],[7,-4],[12,-8],[20,-7]]);
    stroke(ctx,"#ffe5aa",1.3,[[-19,-7],[-16,-8],[-9,-7],[-4,-4],[8,-4],[13,-7],[19,-7]]);
    stroke(ctx,"#f87530",2.3,[[-21,4],[-14,7],[-8,6],[9,5],[16,8],[21,5]]);
    ctx.fillStyle="#ffd278";
    for (let i=0;i<5;i++) {
      const rise=(time*(17+i*3)+i*4.3)%20;
      ctx.fillRect(Math.round(-18+i*9+Math.sin(time*8+i)*3),-10-Math.round(rise),i%2 ? 2 : 1,2);
    }
    ctx.restore();
  }

  function hammerPose(time,at) {
    const age=time-at;
    const windup=clamp((age+.51)/.22);
    const fall=clamp((age+.135)/.135);
    const followThrough=1-clamp(age/.43);
    return {
      raise:windup*windup*(3-2*windup)*(1-clamp(age/.23)),
      drop:fall**1.72*followThrough,
      recover:Math.sin(Math.PI*clamp(age/.29))*.91
    };
  }

  function draw(ctx,x,y,scale,time,pose) {
    tiles ??= makeTiles();
    const { raise,drop,recover,centre,highStrike,sideWind=0,sideHit=0,heat=0,frontWeapon }=pose;
    const attack=Math.max(raise*.72,drop,sideWind*.77,sideHit);
    const stride=Math.sin(time*8.6)*(1-attack*.94);
    const lean=-drop*3-sideHit*14+recover*2;
    const crouch=drop*8+sideHit*4-raise*2+Math.abs(stride)*2;
    const chestY=-60+crouch;

    ctx.save();
    ctx.translate(Math.round(x),Math.round(y));
    ctx.scale(scale,scale);
    ctx.imageSmoothingEnabled=false;

    for (const side of [-1,1]) {
      const foot=[side*(12+attack*4)+stride*3,-Math.max(0,stride*side)*6];
      const knee=[side*(11+attack*4)+stride*3+lean*.42,-15+crouch*.62];
      segment(ctx,[side*11+lean*.56,-32+crouch*.46],knee,13);
      segment(ctx,knee,[foot[0],foot[1]-5],12);
      stroke(ctx,gold,1.6,[[knee[0]-5,knee[1]],[knee[0]+4,knee[1]-1]]);
      drawTile(ctx,tiles.boot,...foot,.08*stride*side);
    }

    let head=[33,-70+3*stride];
    let angle=-.41;
    if (sideWind>0 || sideHit>0) {
      head=blend(head,[43,-86],sideWind);
      head=blend(head,highStrike,sideHit);
      angle=mix(mix(angle,.48,sideWind),-1.42,sideHit);
    } else {
      head=blend(head,[-3,-107],raise);
      head=blend(head,centre,drop);
      head[1]-=recover*12;
      angle=mix(mix(angle,.04,raise),-2.93,drop);
    }

    const grip=offset=>[head[0]-Math.sin(angle)*offset,head[1]+Math.cos(angle)*offset];
    const left=[-20+lean,chestY+6], right=[20+lean,chestY+6];
    const twoHanded=Math.max(drop,raise*.83,sideHit,sideWind*.64);
    arm(ctx,left,blend([-28+lean+stride*3,chestY+26],grip(42),twoHanded),-1);
    drawTile(ctx,tiles.torso,lean,chestY,-drop*.13-sideHit*.14);
    drawTile(ctx,tiles.helmet,lean-4*drop,chestY-7+drop*2,-drop*.12);
    arm(ctx,right,grip(30),1);
    if (!frontWeapon) weapon(ctx,...head,angle);
    drawTile(ctx,tiles.fist,...grip(30),angle);
    if (twoHanded>.42) drawTile(ctx,tiles.fist,...grip(42),angle);
    ctx.restore();
    if (frontWeapon || heat>.01) {
      return {frontWeapon,position:[Math.round(x)+head[0]*scale,Math.round(y)+head[1]*scale,scale,angle,heat,time]};
    }
  }

  function drawHammer(ctx,x,y,scale,angle) {
    tiles ??= makeTiles();
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(scale,scale);
    ctx.imageSmoothingEnabled=false;
    weapon(ctx,0,0,angle);
    ctx.restore();
  }

  function emberHash(x,y) {
    const n=Math.imul(x+311,0x27d4eb2d)^Math.imul(y+719,0x85ebca6b);
    return ((n ^ n>>>16)>>>0)/4294967295;
  }

  function emberNoise(x,y) {
    const ix=Math.floor(x), iy=Math.floor(y);
    const u=x-ix, v=y-iy;
    return mix(mix(emberHash(ix,iy),emberHash(ix+1,iy),u),
      mix(emberHash(ix,iy+1),emberHash(ix+1,iy+1),u),v);
  }

  const fireColors=[
    [93,28,30,95],[157,38,28,178],[218,52,24,248],[247,80,27,255],
    [255,123,33,255],[255,168,46,255],[255,205,83,255],[255,238,156,255]
  ];
  const fireFrames=[];
  const flameWidth=120, flameHeight=56, flameFrames=14;

  function fireTile(index) {
    if (fireFrames[index]) return fireFrames[index];
    const canvas=document.createElement("canvas");
    canvas.width=flameWidth;
    canvas.height=flameHeight;
    const art=canvas.getContext("2d");
    const pixels=art.createImageData(flameWidth,flameHeight);
    const phase=index/flameFrames*2*Math.PI;
    for (let x=0;x<flameWidth;x++) {
      const u=x/(flameWidth-1);
      const envelope=(.15+.66*Math.sin(Math.PI*u)**.67)*(1-u**6);
      const curl=.19*u*Math.sin(u*19-phase)+.075*Math.sin(u*33-phase*2);
      for (let y=0;y<flameHeight;y++) {
        const v=2*y/(flameHeight-1)-1;
        const cells=emberNoise(u*12+Math.cos(phase)*1.44,v*3.4+Math.sin(phase));
        const grain=emberNoise(u*27+Math.sin(phase)*1.24,v*10-phase*.31);
        const fold=(cells-.49)*.55+(grain-.5)*.17;
        const edge=envelope-Math.abs(v-curl)+fold;
        if (edge<=.01 || u>=.995) continue;
        const hot=edge*.92+(grain-.32)*.36+(1-u)*.13;
        const color=fireColors[Math.min(fireColors.length-1,Math.floor(clamp(hot)*8))];
        pixels.data.set(color,(y*flameWidth+x)*4);
      }
    }
    art.putImageData(pixels,0,0);
    fireFrames[index]=canvas;
    return canvas;
  }

  function drawFirePlume(ctx,[x,y],[tx,ty],radius,time,opacity) {
    const dx=tx-x, dy=ty-y;
    const length=Math.hypot(dx,dy);
    if (length<2 || opacity<=.01) return;
    const nx=-dy/length*radius, ny=dx/length*radius;
    const index=Math.floor(time*34)%flameFrames;
    ctx.save();
    ctx.globalAlpha*=opacity;
    ctx.imageSmoothingEnabled=false;
    ctx.transform(dx/flameWidth,dy/flameWidth,nx*2/flameHeight,ny*2/flameHeight,x-nx,y-ny);
    ctx.drawImage(fireTile(index),0,0);
    ctx.restore();
  }

  function charredSkeleton(ctx,{lean,crouch,limbs}) {
    const bone=(a,b,width)=>{
      const [x,y]=a, [u,v]=b;
      const length=Math.hypot(u-x,v-y);
      ctx.save();
      ctx.translate(x,y);
      ctx.rotate(Math.atan2(v-y,u-x));
      const w=width*.5;
      poly(ctx,"#291920",[[-2,-w],[-.7,-w-1.6],[3,-w-1.1],[length-4,-w*.68],
        [length-2,-w-1.6],[length+2,-w],[length+2,w],[length,w+1.6],[length-4,w*.63],[3,w+1],[-1,w+1.5]]);
      poly(ctx,"#96715d",[[0,-w],[3,-w*.65],[length-3,-w*.85],[length+1,-w*.52],[length+1,w*.52],
        [length-2,w],[length-5,w*.3],[3,w*.73],[0,w*.68]]);
      poly(ctx,"#c4a17f",[[0,-w+.25],[length-3,-w*.65],[length-.5,-w*.86],[length+.6,-w*.33],
        [length-5,.38],[3,.65],[0,.32]]);
      stroke(ctx,"#f0ca95",.95,[[1,-w+.42],[Math.min(7,length-1),-w*.45],[length-3,-w*.52]]);
      ctx.restore();
    };
    for (const {side,shoulder,hand,hip,knee,foot} of limbs) {
      const elbow=armElbow(shoulder,hand,side);
      bone(hip,knee,5.6);
      bone(knee,[foot[0],foot[1]-5],4.2);
      bone([foot[0],foot[1]-5],[foot[0]+side*6,foot[1]-2],3.4);
      bone(shoulder,elbow,4.5);
      bone(elbow,hand,3.8);
      bone(hand,[hand[0]+side*3,hand[1]-4],2.5);
    }
    ctx.save();
    ctx.translate(lean,crouch);

    for (let i=0;i<8;i++) {
      const y=-64+i*4.3;
      poly(ctx,i%2 ? "#b79272" : "#806154",[[-4,y-1],[-2,y-2],[2,y-2],[5,y],[3,y+2],[-3,y+2]]);
    }
    poly(ctx,"#332227",[[0,-59],[13,-56],[17,-49],[15,-42],[10,-35],[0,-33],[-12,-36],[-16,-47],[-12,-55]]);
    for (const side of [-1,1]) {
      for (let i=0;i<5;i++) {
        const y=-57+4.8*i, w=15-i*.87;
        const rib=[[side*2,y+7],[side*(w-5),y+5.1],[side*w,y+1.4],[side*(w-2.2),y-1.2],[side*4,y-.6]];
        stroke(ctx,"#704c44",3.9,rib);
        stroke(ctx,i%2 ? "#bf9773" : "#cba680",2.5,rib);
        stroke(ctx,"#ebc090",1.14,[rib[1],rib[2],rib[3]]);
      }
    }
    bone([0,-51],[0,-37],3.5);
    poly(ctx,"#402930",[[-13,-34],[-9,-38],[-3,-34],[2,-32],[8,-37],[13,-36],[14,-30],[6,-24],[-6,-24],[-13,-29]]);
    poly(ctx,"#bc9573",[[-12,-34],[-8,-36],[-5,-32],[0,-29],[6,-33],[10,-35],[12,-34],[11,-30],
      [5,-29],[4,-26],[-5,-26],[-5,-29],[-11,-30]]);
    stroke(ctx,"#f3c793",1,[[-11,-34],[-8,-34],[-6,-32]]);
    bone([1,-64],[1,-58],4.3);
    ctx.translate(0,-69);
    ctx.scale(.88,.9);
    ctx.translate(0,74);
    poly(ctx,"#281920",[[-14,-78],[-11,-85],[-6,-89],[3,-91],[10,-87],[14,-83],[16,-75],[11,-69],
      [10,-64],[6,-61],[-6,-61],[-11,-65],[-10,-69],[-14,-72]]);
    poly(ctx,"#c8a47f",[[-12,-78],[-9,-84],[-5,-88],[3,-89],[9,-86],[12,-82],[14,-76],[9,-71],
      [8,-65],[5,-63],[-5,-63],[-9,-66],[-8,-71],[-12,-73]]);
    poly(ctx,"#f2d29a",[[-11,-79],[-8,-84],[-4,-87],[2,-88],[7,-85],[1,-84],[-6,-82],[-8,-78],[-8,-75]]);
    poly(ctx,"#976959",[[8,-85],[12,-80],[14,-76],[9,-71],[8,-66],[5,-64],[1,-64],[3,-69],[8,-74],[9,-79]]);
    poly(ctx,"#38212a",[[-10,-77],[-7,-79],[-3,-78],[-1,-75],[-4,-73],[-9,-74]]);
    poly(ctx,"#38212a",[[1,-76],[4,-78],[10,-77],[11,-75],[8,-73],[4,-73]]);
    poly(ctx,"#694438",[[0,-74],[2,-70],[-1,-70]]);
    stroke(ctx,"#efd29e",1,[[-10,-71],[-7,-72],[-5,-71]]);
    stroke(ctx,"#69433a",1.2,[[-7,-67],[-4,-68],[1,-67],[7,-68]]);
    for (const x of [-4,0,4]) stroke(ctx,"#976959",1,[[x,-68],[x,-64]]);
    stroke(ctx,"#8d6457",1,[[1,-87],[2,-85],[1,-83],[4,-81]]);
    ctx.restore();
  }

  function burningRig(time,{age,raise,fire,collapse}) {
    const stride=Math.sin(time*8.6)*(1-raise);
    const tremor=fire*Math.sin(age*39);
    const lean=-1.7*raise+12*collapse+1.4*tremor;
    const crouch=Math.abs(stride)*2-4*raise+29*collapse+1.2*tremor;
    const limbs=[-1,1].map(side=>{
      const shoulder=[lean+side*20,-54+crouch];
      const rest=side<0 ? [-28+stride*3,-34+crouch] : [45,-43+3*stride];
      const uplift=[lean+side*(35+tremor*2),-91-side*tremor*3+crouch];
      const hand=blend(blend(rest,uplift,raise),[lean+side*35,-24+crouch],collapse);
      const hip=[side*11+lean*.56,-32+crouch*.46];
      const knee=[side*(11+7*collapse)+stride*3+lean*.42,-15+crouch*.41];
      const foot=[side*(12+6*collapse)+stride*3,-Math.max(0,stride*side)*6];
      return {side,shoulder,hand,hip,knee,foot};
    });
    return {lean,crouch,stride,limbs};
  }

  const burnArt={width:138,height:145,x:65,y:121};
  function burnCanvas() {
    const canvas=document.createElement("canvas");
    canvas.width=burnArt.width;
    canvas.height=burnArt.height;
    const art=canvas.getContext("2d",{willReadFrequently:true});
    art.imageSmoothingEnabled=false;
    return art;
  }

  let burnSurface;
  function burningArmor(rig,bare) {
    tiles ??=makeTiles();
    burnSurface ??=burnCanvas();
    const art=burnSurface;
    const {x,y,width,height}=burnArt;
    const {lean,crouch,stride,limbs}=rig;
    art.clearRect(0,0,width,height);
    art.save();
    art.translate(x,y);
    for (const {side,hip,knee,foot} of limbs) {
      segment(art,hip,knee,13);
      segment(art,knee,[foot[0],foot[1]-5],12);
      stroke(art,gold,1.6,[[knee[0]-5,knee[1]],[knee[0]+4,knee[1]-1]]);
      drawTile(art,tiles.boot,...foot,.08*stride*side);
    }
    const [left,right]=limbs;
    arm(art,left.shoulder,left.hand,-1);
    drawTile(art,tiles.torso,lean,-60+crouch);
    drawTile(art,tiles.helmet,lean,-67+crouch);
    arm(art,right.shoulder,right.hand,1);
    drawTile(art,tiles.fist,...left.hand,-.9);
    drawTile(art,tiles.fist,...right.hand,.63);
    art.restore();
    if (bare<=0) return art.canvas;

    const frame=art.getImageData(0,0,width,height);
    const data=frame.data;
    const front=bare*1.52;
    for (let py=0;py<height;py++) {
      for (let px=0;px<width;px++) {
        const i=(py*width+px)*4;
        if (!data[i+3]) continue;
        const layer=(y-py)/109*.67+(x+42-px)/123*.31+emberNoise(px*.21,py*.21)*.24;
        const distance=front-layer;
        if (distance<-.12) continue;
        const glow=clamp(1-Math.abs(distance-.017)/.13);
        const ash=clamp(distance/.26);
        const grit=emberHash(px,py);
        data[i]=mix(data[i]*(1-ash*.72),grit>.46?254:150,glow*.92);
        data[i+1]=mix(data[i+1]*(1-ash*.84),grit>.58?163:59,glow*.73);
        data[i+2]=mix(data[i+2]*(1-ash*.80),29,glow*.61);
        data[i+3]*=1-clamp((distance-.109-grit*.08)/.17);
      }
    }
    art.putImageData(frame,0,0);
    return art.canvas;
  }

  let ashSurface, ashPixels;
  function crumblingBones(rig,age) {
    ashSurface ??=burnCanvas();
    const art=ashSurface;
    const {x,y,width,height}=burnArt;
    art.clearRect(0,0,width,height);
    art.save();
    art.translate(x,y);
    charredSkeleton(art,rig);
    art.restore();
    const source=art.getImageData(0,0,width,height).data;
    ashPixels ??=art.createImageData(width,height);
    const target=ashPixels.data;
    target.fill(0);
    for (let py=0;py<height;py++) {
      for (let px=0;px<width;px++) {
        const i=(py*width+px)*4;
        if (!source[i+3]) continue;
        const column=px>>2, row=py>>2;
        const flake=emberHash(column,row);
        const t=Math.max(0,age-.025-.19*py/y-flake*.10);
        const dx=Math.round(px+t*(flake*111-43));
        const dy=Math.round(Math.min(y+2+flake*5,py+t*(14+flake*80)+245*t*t));
        if (dx<0 || dx>=width || dy<0 || dy>=height) continue;
        const j=(dy*width+dx)*4;
        const fade=1-clamp((t-.05)/.21);
        const alpha=source[i+3]*fade;
        if (alpha<=target[j+3]) continue;
        const soot=clamp(t/.18);
        target[j]=mix(source[i],126+flake*63,soot);
        target[j+1]=mix(source[i+1],106+flake*51,soot);
        target[j+2]=mix(source[i+2],99+flake*39,soot);
        target[j+3]=alpha;
      }
    }
    art.putImageData(ashPixels,0,0);
    return art.canvas;
  }

  function drawAshDrift(ctx,age) {
    if (age<=.06) return;
    const alpha=ctx.globalAlpha;
    for (let i=0;i<68;i++) {
      const grit=emberHash(i,9);
      const drift=emberHash(i,17);
      const t=age-i%7*.025-.062;
      if (t<=0) continue;
      const airborne=Math.sin(Math.PI*clamp(t/.56));
      const x=(grit-.53)*(47+t*132)+t*36;
      const y=-18-drift*54+t*(32+drift*94);
      const puff=1+Math.round(grit*2.7+4*t*drift);
      ctx.fillStyle=["#baa18b","#8a7471","#e1c5a5","#a08878","#756362"][i%5];
      ctx.globalAlpha=alpha*airborne*(.36+drift*.52)*(1-clamp((age-.39)/.14));
      ctx.fillRect(Math.round(x),Math.round(Math.min(y,3+drift*4)),puff,1+Math.floor(puff*.62));
    }
    ctx.globalAlpha=alpha;
  }

  function drawBurningGuard(ctx,x,y,scale,time,pose,emission) {
    const {age,bare,fire,collapse,crumbleAge}=pose;
    const rig=burningRig(time,pose);
    const alpha=ctx.globalAlpha;
    ctx.save();
    ctx.imageSmoothingEnabled=false;
    ctx.translate(x,y);
    ctx.scale(scale,scale);
    if (!emission) {
      if (bare>.04) {
        ctx.globalAlpha=alpha*clamp(bare*3.6);
        if (crumbleAge>0) ctx.drawImage(crumblingBones(rig,crumbleAge),-burnArt.x,-burnArt.y);
        else charredSkeleton(ctx,rig);
      }
      if (bare<1) {
        ctx.globalAlpha=alpha;
        ctx.drawImage(burningArmor(rig,bare),-burnArt.x,-burnArt.y);
      }
      if (age<.55) {
        const t=clamp(age/.29);
        ctx.globalAlpha=alpha*(1-clamp((age-.36)/.19));
        weapon(ctx,33+21*t,-70+3*rig.stride+63*t*t,-.41+1.98*t);
      }
      ctx.restore();
      return;
    }

    if (fire>.01) {
      ctx.save();
      ctx.globalCompositeOperation="screen";
      ctx.globalAlpha*=fire*.72;
      const glow=ctx.createRadialGradient(rig.lean,-51,6,rig.lean,-51,76);
      glow.addColorStop(0,"#ff7b3975");
      glow.addColorStop(.52,"#cf411e3d");
      glow.addColorStop(1,"#a8291700");
      ctx.fillStyle=glow;
      ctx.fillRect(-75,-130,156,156);
      ctx.restore();
    }

    for (const [px,py,delay,length,radius,drift] of [[19,-13,0,54,18,-7],[12,-42,.039,49,16,-11],
      [-12,-40,.071,47,14,-10],[3,-58,.095,52,16,-9],[-8,-62,.12,39,12,-5]]) {
      const flare=fire*clamp((age-delay)/.085)*(.82+.18*Math.sin(age*33+delay*56));
      const base=[px+rig.lean,py+rig.crouch];
      const tip=[base[0]+drift+4*Math.sin(time*38+px),base[1]-length*(.45+.55*flare)];
      drawFirePlume(ctx,base,tip,radius,time+delay,flare*.87);
    }
    for (const {side,shoulder,hand} of rig.limbs) {
      const flare=fire*clamp((age-.11)/.17)*.45;
      const from=blend(armElbow(shoulder,hand,side),hand,.47);
      drawFirePlume(ctx,from,[from[0]+side*6,from[1]-30],8,time+side*.038,flare);
    }
    for (let i=0;i<36;i++) {
      const grit=emberHash(i,4);
      const t=(age*(.81+grit*.44)+i*.033)%.38;
      const x=rig.lean+(grit-.48)*(44+76*t)+t*16;
      const y=-13-i%7*9-(50+grit*134)*t+rig.crouch;
      const spark=fire*Math.min(1,age/.067)*(1-clamp(t/.38));
      if (spark<.06) continue;
      ctx.fillStyle=["#9c382b","#e34b28","#ff9142","#ffca68","#6d5150"][i%5];
      ctx.globalAlpha=alpha*spark;
      ctx.fillRect(Math.round(x),Math.round(y),1+Math.round(grit*3),2+i%3);
    }
    ctx.globalAlpha=alpha*(1-collapse*.30);
    drawAshDrift(ctx,crumbleAge);
    ctx.restore();
  }

  function drawRollingHit(ctx,x,y,scale,time,age) {
    if (age<0 || age>=.12) return;
    const wind=clamp(age/.105);
    ctx.save();
    ctx.globalAlpha*=1-clamp((age-.05)/.07);
    ctx.translate(x-10*wind*scale,y-35*scale);
    ctx.rotate(-.78*wind**.72);
    draw(ctx,0,35*scale,scale*(1+.11*wind),time,{raise:0,drop:0,recover:wind*.64,centre:[0,0]});
    ctx.restore();
  }

  // Local heights anchor the pieces to the intact armour at the moment it breaks.
  const rollParts=[
    {type:"helmet",lane:-.05,height:111,drift:-3.15,speed:22,lift:154,spin:-8,delay:.077,scale:.98},
    {type:"torso",lane:-.03,height:91,drift:1.55,speed:23,lift:46,spin:11,delay:.102,scale:.86},
    {type:"shoulder",lane:-.31,height:91,drift:-4.7,speed:14,lift:73,spin:-16,delay:.053,scale:.87},
    {type:"shoulder",lane:.32,height:93,drift:4.7,speed:13,lift:151,spin:14,delay:.071,scale:.84},
    {type:"fist",lane:-.37,height:58,drift:-3.9,speed:18,lift:35,spin:-10,delay:.036,scale:.94},
    {type:"fist",lane:.41,height:64,drift:3.85,speed:25,lift:16,spin:16,delay:.084,scale:.98},
    {type:"boot",lane:-.20,height:23,drift:-1.9,speed:11,lift:122,spin:-14,delay:.105,scale:.97},
    {type:"boot",lane:.20,height:23,drift:2.6,speed:15,lift:89,spin:16,delay:.11,scale:.91},
    {type:"hammer",lane:.49,height:110,drift:5.75,speed:12,lift:135,spin:13,delay:.066,scale:.90}
  ];

  function drawRollingDebris(ctx,age,victimZ,frontZ,projection,front) {
    if (age<0 || age>.71) return;
    tiles ??=makeTiles();
    const inLayer=z=>z> -1.32 && (z<frontZ)===front;
    const colors=["#9c2c32","#bd3838","#ec5e46","#70212c","#ec8151"];
    const alpha=ctx.globalAlpha;
    ctx.save();
    ctx.imageSmoothingEnabled=false;
    for (let i=0;i<36;i++) {
      const grit=((i*43+17)%71)/70;
      const spread=((i*59+8)%51)/50;
      const t=age-i%6*.010;
      if (t<=0) continue;
      const z=victimZ-(5+grit*19)*t;
      if (!inLayer(z)) continue;
      const lane=(spread-.5)*(.61+8*t);
      const h=Math.max(2,34+grit*45+(63+96*spread)*t-450*t*t);
      const [x,y,s]=projection(z,lane,h);
      const fade=1-clamp((age-.31)/.36);
      const width=Math.max(1,Math.round((1+3.4*grit)*s));
      const length=Math.max(1,Math.round((1+11*grit*(1-clamp(t/.34)))*s));
      ctx.globalAlpha=alpha*fade*(.54+.43*spread);
      poly(ctx,colors[i%colors.length],[[Math.round(x),Math.round(y)],[Math.round(x+width),Math.round(y-1)],
        [Math.round(x+width+lane*length*.7),Math.round(y+length)],
        [Math.round(x+lane*length*.7),Math.round(y+length)]]);
    }
    const pieces=[];
    for (const part of rollParts) {
      const t=age-part.delay;
      if (t<=0) continue;
      const z=victimZ-part.speed*t;
      if (!inLayer(z)) continue;
      const lane=part.lane+part.drift*t;
      const h=Math.max(8,part.height+part.lift*t-510*t*t);
      pieces.push({part,t,z,lane,h,point:projection(z,lane,h)});
    }
    pieces.sort((a,b)=>b.z-a.z);
    for (const {part,t,z,lane,h,point:[x,y,s]} of pieces) {
      const opacity=clamp(t/.045)*(1-clamp((-.72-z)/.6));
      const angle=part.spin*t;
      const scale=1.65*s*part.scale;
      ctx.save();
      ctx.translate(x,y);
      ctx.scale(scale,scale);
      ctx.globalAlpha=alpha*opacity;
      if (part.type==="hammer") weapon(ctx,0,0,angle);
      else drawTile(ctx,tiles[part.type],0,0,angle);
      ctx.restore();
      if (h>11 && !front) {
        const [sx,sy,ss]=projection(z,lane,0);
        ctx.globalAlpha=alpha*opacity*.26;
        ctx.fillStyle=ink;
        ctx.fillRect(Math.round(sx-8*ss),Math.round(sy),Math.ceil(16*ss),Math.ceil(2*ss));
      }
    }
    ctx.restore();
  }

  window.Level3GuardSprites={draw,drawHammer,drawHammerGlow,drawFirePlume,drawBurningGuard,drawRollingHit,drawRollingDebris,hammerPose};
})();
