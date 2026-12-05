(function () {
  "use strict";

  const { poly, stroke } = window.Level3RunnerSprites;
  const palettes = {
    mine: { sky:["#100e17","#2a181e","#120e17"],floor:["#9c531f","#53291f","#bd722e","#633820"], stone:["#271e25","#3a2a2c","#4d3534","#644738","#795846","#ad7549"], light:"#ffa44c" },
    fire: { sky:["#210e19","#751c21","#310d17"],floor:["#932c25","#431721","#c5472a","#692324"],stone:["#341522","#502028","#69272b","#87372d","#b34e32","#e57139"],light:"#ff7540" },
    water: { sky:["#0d1022","#143658","#0c182d"],floor:["#23658e","#153959","#377ca4","#1f4a66"],stone:["#182135","#232b42","#263951","#314762","#425775","#6c83a0"],light:"#57c6f6" },
    rot: { sky:["#2c2828","#726d4c","#786743"],floor:["#736437","#3c3a2a","#92743c","#484735"],stone:["#262622","#36382a","#494534","#635538","#786447","#9e7a4c"],light:"#e67737" },
    chase: { sky:["#322826","#605642","#5f4933"],floor:["#8d6338","#483427","#aa8340","#654d31"],stone:["#322526","#463228","#5e4230","#7b5835","#95643e","#b77a48"],light:"#ffd078" }
  };
  const guardTiles={floor:["#c24232","#611b2a","#dc5640","#85282e"],stone:palettes.mine.stone};
  const atlas=typeof Image==="function" ? new Image() : null;
  const mineSet=typeof Image==="function" ? new Image() : null;
  const materialThemes={ mine:0, fire:2, water:3, rot:4, chase:4 };

  function hash(seed) {
    const n = Math.imul((seed | 0) ^ 0x9e3779b9, 0x85ebca6b);
    return ((n ^ n >>> 13) >>> 0) / 4294967296;
  }

  function shape(ctx, color, pts) {
    poly(ctx,color,pts.map(([x,y])=>[Math.round(x),Math.round(y)]));
  }

  function material(ctx,tile,x,y,w,h,opacity=1,seed=0) {
    if (!atlas?.complete || !atlas.naturalWidth || w<1 || h<1) return;
    const u=(tile%4)*128;
    const v=Math.floor(tile/4)*128;
    const margin=seed?14:0;
    const a=seed ? Math.floor(hash(seed)*margin) : 0;
    const b=seed ? Math.floor(hash(seed*67)*margin) : 0;
    ctx.save();
    ctx.globalAlpha*=opacity;
    ctx.drawImage(atlas,u+a,v+b,128-margin,128-margin,Math.round(x),Math.round(y),Math.ceil(w),Math.ceil(h));
    ctx.restore();
  }

  function materialFacet(ctx,tile,points,opacity,seed) {
    if (!atlas?.naturalWidth) return;
    const xs=points.map(point=>point[0]);
    const ys=points.map(point=>point[1]);
    const x=Math.min(...xs);
    const y=Math.min(...ys);
    ctx.save();
    ctx.beginPath();
    points.forEach(([px,py],i)=>i ? ctx.lineTo(px,py) :ctx.moveTo(px,py));
    ctx.closePath();
    ctx.clip();
    material(ctx,tile,x,y,Math.max(...xs)-x,Math.max(...ys)-y,opacity,seed);
    ctx.restore();
  }

  function mineLens(time) {
    const release = Math.max(0, Math.min(1, (time - 10.36) / .76));
    return 1 - release * release * (3 - 2 * release);
  }

  const mineSphere = { radius:18.6, cameraBack:6.23, cameraHeight:7.56, focalLength:205, laneWidth:3.43 };

  function mineRidge(lane) {
    const { radius, cameraBack, cameraHeight, laneWidth }=mineSphere;
    const latitude=lane*laneWidth/radius;
    const alpha=Math.atan2(cameraBack,radius+cameraHeight);
    return radius*(Math.acos(radius*Math.cos(latitude)/Math.hypot(radius+cameraHeight,cameraBack))-alpha);
  }

  function mineHorizon(lens) {
    return 38 + (mineRidge(1.52)+1.4-38)*lens;
  }

  function minePoint(z,lane,height) {
    const { radius, cameraBack, cameraHeight, focalLength, laneWidth }=mineSphere;
    const longitude=Math.max(-4,z)/radius;
    const latitude=lane*laneWidth/radius;
    const outward=radius+height*cameraBack/focalLength;
    const section=outward*Math.cos(latitude);
    const depth=Math.max(1.8,cameraBack+section*Math.sin(longitude));
    const scale=focalLength/depth;
    const eyeY=221-cameraHeight*focalLength/cameraBack;
    return [192+outward*Math.sin(latitude)*scale,
      eyeY+(cameraHeight+radius-section*Math.cos(longitude))*scale,cameraBack/depth];
  }

  function project(z, lane = 0, height = 0, turn = 0, lens = 0) {
    const p = 1 / (1 + Math.max(-1,z) * .158);
    const vanishing = (1 - Math.min(1,p));
    const horizontal = lane * 113 * p;
    const x = 192 + turn * 104 * vanishing ** .7 + horizontal;
    const edgeSlope = Math.min(3.2, lane * lane) * Math.sin(Math.PI * vanishing) * 5.5;
    const y = 221 - 160 * vanishing ** .75 + edgeSlope - height * p;
    if (!lens) return [x,y,p];
    const [sx,sy,scale]=minePoint(z,lane,height);
    return [x+(sx-x)*lens,y+(sy-y)*lens,p+(scale-p)*lens];
  }



  const cornerCenter=6.1;

  const cornerTurnLength=8.9;
  const cornerTurnSamples=96;
  const cornerHeading=t=>Math.PI/2*t*t*(3-2*t);
  // Integrate the heading along the path so both the position and the speed join the straights.
  const cornerTurnPoints=[[0,0]];
  for(let i=0;i<cornerTurnSamples;i++) {
    const yaw=cornerHeading((i+.5)/cornerTurnSamples);
    const [west,north]=cornerTurnPoints[i];
    const step=cornerTurnLength/cornerTurnSamples;
    cornerTurnPoints.push([west+Math.sin(yaw)*step,north+Math.cos(yaw)*step]);
  }
  const cornerAdvance=cornerTurnPoints.at(-1)[1];
  const cornerMiter=12.8;
  const cornerNear=-2.65;
  const stoneChecks={floor:["#b5b1aa","#28272b","#dad5cc","#403e44"],stone:palettes.mine.stone};


  function mineCornerPose(distance) {
    const turnStart=cornerCenter-cornerAdvance;
    const t=Math.max(0,Math.min(1,(distance-turnStart)/cornerTurnLength));
    const sample=t*cornerTurnSamples;
    const index=Math.min(cornerTurnSamples-1,Math.floor(sample));
    const fraction=sample-index;
    const [west,north]=cornerTurnPoints[index].map((value,axis)=>value+(cornerTurnPoints[index+1][axis]-value)*fraction);
    const exit=Math.max(0,distance-turnStart-cornerTurnLength);
    const station=distance+(2*cornerAdvance-cornerTurnLength)*t*t*(3-2*t);
    return {yaw:cornerHeading(t),x:-west-exit,z:Math.min(turnStart,distance)+north,station};
  }

  // The straight approaches share one diagonal joint, including the floor and wall shoulders.
  function mineCornerTrack(distance,lane,height) {
    const edge=lane*mineSphere.laneWidth;
    const joint=edge*Math.max(0,1-Math.abs(distance)/cornerMiter);
    return distance<0 ? [edge,cornerCenter+distance+joint,height]
      : [-distance+joint,cornerCenter+edge,height];
  }

  function cornerSurface(view,vertices,near=cornerNear) {
    const points=vertices.map(view);
    const clipped=[];
    for (let i=0;i<points.length;i++) {
      const current=points[i], next=points[(i+1)%points.length];
      if (current[0]>=near) clipped.push(current);
      if ((current[0]>=near)===(next[0]>=near)) continue;
      const t=(near-current[0])/(next[0]-current[0]);
      clipped.push(current.map((value,j)=>value+(next[j]-value)*t));
    }
    return clipped.map(([depth,lane,height,...attributes])=>[...project(depth,lane,height,0,1),...attributes]);
  }

  function mineCorner(distance,origin) {
    const pose=mineCornerPose(distance);
    const c=Math.cos(pose.yaw), s=Math.sin(pose.yaw);
    const joint=cornerCenter-pose.station;
    const view=([z,lane,height,...attributes])=>{
      const [x,north]=mineCornerTrack(z-joint,lane,height);
      const side=x-pose.x, forward=north-pose.z;
      return [c*forward-s*side,(c*side+s*forward)/mineSphere.laneWidth,height,...attributes];
    };
    const fade=Math.max(0,Math.min(1,(pose.yaw-.22)/.81));
    return {
      ...pose,joint,room:joint+.85,oldFittings:1-fade*fade*(3-2*fade),travel:origin+pose.station,
      depth:(z,lane,height=0)=>view([z,lane,height])[0],
      at(z,lane,height=0) {
        const [depth,side,lift]=view([z,lane,height]);
        return project(Math.max(cornerNear,depth),side,lift,0,1);
      },
      surface:(vertices,near)=>cornerSurface(view,vertices,near)
    };
  }

  const logSides=16;
  const fullTurn=2*Math.PI;
  const logStep=fullTurn/logSides;

  function rollingLogMesh(shot,turn,lens) {
    const taper=[[-1,.84],[-.90,1],[.90,1],[1,.84]];
    const spin=shot.spin ?? 0;
    const ring=(across,radius,phase)=>Array.from({length:logSides},(_,i)=>{
      const angle=i*logStep+phase;
      const height=shot.leftHeight+(shot.rightHeight-shot.leftHeight)*(across+1)*.5;
      const radial=radius*Math.sin(angle);
      const bevel=.26*Math.max(0,across);
      return project(shot.z+across*shot.skew+.74*radial,
        shot.lane+across*1.49+radial*(bevel-shot.skew*.044),height+23*radius*Math.cos(angle),turn,lens);
    });
    const tiers=taper.map(([across,radius])=>ring(across,radius,0));
    const area=points=>points.reduce((sum,[x,y],i)=>{
      const [nx,ny]=points[(i+1)%points.length];
      return sum+x*ny-y*nx;
    },0);
    const depth=points=>points.reduce((sum,point)=>sum+point[2],0)/points.length;
    const surfaces=[];
    for (let tier=0;tier<tiers.length-1;tier++) {
      const [left,right]=tiers.slice(tier,tier+2);
      for (let i=0;i<logSides;i++) {
        const next=(i+1)%logSides;
        const points=[left[i],right[i],right[next],left[next]];
        if (area(points)>=0) continue;
        const angle=(i+.5)*logStep;
        const light=.55+.23*Math.cos(angle)-.17*Math.sin(angle);
        const grain=((i-spin/logStep)%logSides+logSides)%logSides;
        surfaces.push({points,tier,light,grain,depth:depth(points)});
      }
    }
    const caps=[];
    for (const [side,points] of [[-1,tiers[0]],[1,tiers.at(-1)]]) {
      if (area(points)*side<=0) continue;
      caps.push({points,side,depth:depth(points),ring:(radius,phase)=>ring(side,radius,phase+spin)});
    }
    return {surfaces,caps};
  }

  function clipMineRidge(ctx,z,turn,lens,left,right) {
    if (!lens || z<=mineRidge(0)) return;
    const edge=[];
    for (let i=0;i<=6;i++) {
      const lane=left+(right-left)*i/6;
      const [x,floor]=project(z,lane,0,turn,lens);
      const ridge=mineRidge(lane);
      const y=z>ridge ? project(ridge,lane,0,turn,lens)[1] : floor;
      edge.push([x,y]);
    }
    ctx.beginPath();
    ctx.moveTo(edge[0][0]-2,-220);
    ctx.lineTo(edge.at(-1)[0]+2,-220);
    ctx.lineTo(edge.at(-1)[0]+2,edge.at(-1)[1]);
    for (let i=edge.length-1;i>=0;i--) ctx.lineTo(edge[i][0],edge[i][1]);
    ctx.lineTo(edge[0][0]-2,edge[0][1]);
    ctx.closePath();
    ctx.clip();
  }

  function plane(ctx, color, z0, z1, a, b, turn, height = 0, lens = 0) {
    const points = [project(z0,a,height,turn,lens), project(z0,b,height,turn,lens),
      project(z1,b,height,turn,lens), project(z1,a,height,turn,lens)];
    if (lens) {
      const middle = (a+b)/2;
      points.splice(3,0,project(z1,middle,height,turn,lens));
      points.splice(1,0,project(z0,middle,height,turn,lens));
    }
    shape(ctx,color,points);
  }

  const skyCache = new Map();
  function base(ctx, key, time, turn) {
    let cached = skyCache.get(key);
    if (!cached) {
      cached = document.createElement("canvas");
      cached.width=384;
      cached.height=216;
      const ink=cached.getContext("2d");
      const p=palettes[key];
      const out=key === "rot" || key === "chase";
      const g=ink.createRadialGradient(195,90,8,194,81,216);
      g.addColorStop(0,p.sky[2]);
      g.addColorStop(.4,p.sky[1]);
      g.addColorStop(1,p.sky[0]);
      ink.fillStyle=g;
      ink.fillRect(0,0,384,216);
      if (out) {
        // Ruined towers and trunks in the mist separate the horizon from the near geometry.
        for(let i=0;i<36;i++) {
          const x=i*12+Math.round(hash(i*198)*10)-25;
          const h=21+hash(i*79)*78;
          const lean=(hash(i+33)-.5)*28;
          const b=113+hash(i+51)*13;
          ink.globalAlpha=.25+hash(i*34)*.32;
          shape(ink,p.stone[hash(i*12)>.6?0:1],[[x-5,b],[x+lean-2,b-h],[x+lean+4,b-h-6],[x+lean+10,b-h],[x+6,b]]);
          if (i%3===0) stroke(ink,p.stone[2],2,[[x+lean,b-h+21],[x+lean-11,b-h+12],[x+lean-19,b-h+7]]);
        }
        ink.globalAlpha=1;
      }
      for (let i=0;i<780;i++) {
        const x=hash(i+11)*384;
        const y=hash(i+314)*149;
        const center=Math.abs(x-192) + Math.abs(y-80)*.8;
        if (center < 43 || hash(i*53) > .3) continue;
        ink.fillStyle=p.stone[i%4];
        ink.globalAlpha=.16+hash(i*44)*.17;
        ink.fillRect(Math.floor(x),Math.floor(y),1+Math.floor(hash(i*61)*3),1);
      }
      skyCache.set(key,cached);
    }
    ctx.drawImage(cached,Math.round(turn*31),0);
    if (turn) {
      ctx.fillStyle=palettes[key].sky[0];
      const x=Math.round(turn*31);
      if (x>0) ctx.fillRect(0,0,x,216);
      else ctx.fillRect(x+384,0,-x,216);
    }
    if (key === "fire" || key === "chase") {
      for(let i=0;i<30;i++) {
        const x=(hash(i*37)*384+(time*(i%3+4)))%384;
        const y=164-(hash(i*57)*165+time*(11+i%6)*3)%168;
        ctx.fillStyle=i%4===0 ? "#ffd07c" : i%2 ? "#a54639" : "#e57742";
        ctx.globalAlpha=.25+hash(i*61)*.52;
        ctx.fillRect(Math.round(x),Math.round(y),i%4===0?2:1,1);
      }
      ctx.globalAlpha=1;
    }
  }

  function floor(ctx, theme, distance, turn, watery, direction, time, shore, lens, gap, redFrom=Infinity, corner) {
    const at=corner ? corner.at : (z,lane,height)=>project(z,lane,height,turn,lens);
    const patch=(color,z0,z1,left,right,height=0)=>{
      if (!corner) {
        plane(ctx,color,z0,z1,left,right,turn,height,lens);
        return;
      }
      const points=corner.surface([[z0,left,height],[z0,right,height],[z1,right,height],[z1,left,height]]);
      if (points.length>=3) shape(ctx,color,points);
    };
    const p=palettes[theme];
    const tile=2.35;
    const phase=((distance%tile)+tile)%tile;
    const offset=Math.floor(distance/tile);
    const horizon = mineHorizon(lens)+(corner ? 6.6 : 0);
    const redEdge=redFrom-distance;
    for(let i=18;i>=0;i--) {
      const tileBack=Math.min(horizon,(i+1)*tile-phase);
      const tileFront=Math.max(-.1,i*tile-phase);
      if (tileFront>=horizon) continue;
      const leavingBank=shore<0;
      const waterEdge=Math.abs(shore);
      const split=watery && tileFront<waterEdge && tileBack>waterEdge;
      const spans=split ? [[waterEdge,tileBack],[tileFront,waterEdge]] : [[tileFront,tileBack]];
      if (gap && tileFront<gap.far && tileBack>gap.near) {
        spans.length=0;
        if (tileBack>gap.far) spans.push([gap.far,tileBack]);
        if (tileFront<gap.near) spans.push([tileFront,gap.near]);
      }
      if (tileFront<redEdge && redEdge<tileBack) {
        const index=spans.findIndex(([near,far])=>near<redEdge && redEdge<far);
        if (index>=0) {
          const [near,far]=spans[index];
          spans.splice(index,1,[redEdge,far],[near,redEdge]);
        }
      }
      for (const [near,far] of spans) {
      const wet=watery && (leavingBank ? near>=waterEdge : far<=waterEdge);
      const tiles=corner && near>=corner.room ? stoneChecks : watery && !wet ? palettes[leavingBank?"fire":"rot"] : near>=redEdge ? guardTiles : p;
      if (wet) {
        plane(ctx,i>8 ? "#194b79" : "#205886",near,far,-1.7,1.7,turn);
        for(let j=0;j<34;j++) {
          const seed=(i+offset)*1329+j*49;
          const z=near+(far-near)*hash(seed+33);
          const x=(hash(seed+174)-.5)*3.2;
          const [sx,sy,scale]=project(z,x,0,turn);
          const ripple=Math.sin(time*8+j*.9+i)*scale*4;
          const w=(3+hash(seed)*24)*scale;
          const crest=sx+ripple;
          ctx.globalAlpha=.22+hash(seed+68)*.56;
          stroke(ctx,j%3===0 ? "#a4d5fb" : j%3===1 ? "#3e94d0" : "#163e74",scale>.6?1.5:1,
            [[crest-w,sy+scale*1.1],[crest-w*.4,sy-scale],[crest+w*.43,sy+.6],[crest+w,sy+.32]]);
        }
        ctx.globalAlpha=1;
      } else {
        for(let lane=0;lane<3;lane++) {
          const row=(i+offset)*direction;
          const color=(lane+Math.abs(row))%2;
          const x=-1.52+lane*1.013;
          patch(tiles.floor[color],near,far,x,x+1.013);
          if (near<15 && (tiles===palettes.rot || tiles===palettes.chase)) {
            const corners=[project(near,x,0,turn),project(near,x+1.013,0,turn),project(far,x+1.013,0,turn),project(far,x,0,turn)];
            materialFacet(ctx,4,corners,color?.42:.67,row*71+lane*397+1);
          }
          patch(tiles.floor[color+2],near,Math.min(far,near+.07),x,x+1.013);
          for(let j=0;j<(lens?11:24);j++) {
            const seed=(row*467)+(lane*33)+(j*61);
            const z=near+(far-near)*hash(seed+159), sxLane=x+.03+hash(seed+63)*.9;
            if (corner && corner.depth(z,sxLane)<cornerNear) continue;
            const [sx,sy,scale]=at(z,sxLane,0);
            if (scale < .19) continue;
            ctx.globalAlpha=.18+hash(seed)*.32;
            ctx.fillStyle=hash(seed+11)>.5 ? tiles.floor[color+2] : tiles.stone[1];
            ctx.fillRect(Math.round(sx),Math.round(sy),Math.ceil(scale*(1+hash(seed+12)*7)),Math.ceil(scale));
          }
          ctx.globalAlpha=1;
        }
      }
      if (wet) continue;
      if (lens && far>5.6) {
        const start = Math.max(near,5.6);
        for (let z=start;z<far;z+=.40) {
          const end=Math.min(far,z+.40);
          const shade=Math.min(1,(z-5.6)/3.1);
          ctx.globalAlpha=lens*.71*shade*shade;
          patch(tiles===stoneChecks ? "#1b1921" : "#22151b",z,end,-1.52,1.52);
        }
        ctx.globalAlpha=1;
      }
      for(const side of [-1,1]) {
        if (lens) {
          mineCurb(ctx,near,far,side,turn,lens,(i+offset)*71+side,corner);
          continue;
        }
        const curb=2.1;
        const z=project(near,1.52*side,curb,turn);
        const f=project(far,1.52*side,curb,turn);
        shape(ctx,tiles.stone[0],[z,f,project(far,1.52*side,0,turn),project(near,1.52*side,0,turn)]);
        const curbColor=tiles.stone[3+Math.floor(hash((i+offset)*17+side)*2)];
        plane(ctx,curbColor,near+.055,far,1.52*side,1.77*side,turn,curb);
        stroke(ctx,tiles.stone[5],.65,[z,f]);
      }
      }
    }
  }

  function rawRock(ctx, x, y, w, h, p, seed) {
    const bump=hash(seed)*.17;
    shape(ctx,p.stone[1],[[x-w,y-h*.25],[x-w*.76,y-h*(.7+bump)],[x-w*.26,y-h],[x+w*.48,y-h*.91],[x+w*.79,y-h*.58],[x+w,y-h*.26],[x+w*.48,y],[x-w*.53,y]]);
    shape(ctx,p.stone[2+Math.floor(hash(seed+71)*2)],[[x-w*.86,y-h*.34],[x-w*.75,y-h*.71],[x-w*.23,y-h*.97],[x+w*.46,y-h*.88],[x+w*.4,y-h*.61],[x-w*.22,y-h*.4]]);
    shape(ctx,p.stone[3+Math.floor(hash(seed+97)*2)],[[x-w*.71,y-h*.72],[x-w*.23,y-h*.96],[x+w*.43,y-h*.87],[x+w*.21,y-h*.77],[x-w*.21,y-h*.85]]);
    shape(ctx,p.stone[0],[[x+w*.37,y-h*.61],[x+w*.77,y-h*.57],[x+w*.93,y-h*.25],[x+w*.46,y-1],[x+w*.09,y-h*.29]]);
    ctx.save();
    ctx.beginPath();
    const outline=[[x-w*.92,y-h*.26],[x-w*.74,y-h*(.7+bump)],[x-w*.26,y-h*.97],[x+w*.45,y-h*.89],[x+w*.75,y-h*.57],[x+w*.94,y-h*.3],[x+w*.48,y-1],[x-w*.54,y-1]];
    outline.forEach(([px,py],i)=>i ? ctx.lineTo(px,py) :ctx.moveTo(px,py));
    ctx.closePath();
    ctx.clip();
    const theme=Object.keys(palettes).find(k=>palettes[k]===p);
    material(ctx,materialThemes[theme],x-w,y-h,w*2,h,.79,seed);
    const light=ctx.createLinearGradient(x-w,y-h,x+w*.5,y);
    light.addColorStop(0,"#f4946216");
    light.addColorStop(.45,"#29253421");
    light.addColorStop(1,"#1718207a");
    ctx.fillStyle=light;
    ctx.fillRect(x-w,y-h,w*2,h);
    for(let j=0;j<(atlas?.naturalWidth?35:210);j++) {
      const sx=x-w*.46+hash(seed+j*417)*w*.77;
      const sy=y-h*.84+hash(seed+j*199)*h*.55;
      const step=hash(seed+j*139);
      const l=hash(seed+j*273);
      ctx.globalAlpha=.16+step*.34;
      ctx.fillStyle=p.stone[(step>.86?5:step>.63?4:step>.41?3:1)];
      ctx.fillRect(Math.round(sx+(l-.5)*w),Math.round(sy+(step-.5)*h*.47),1+Math.round(hash(seed+j)*w*.10),1+Math.round(l*2));
    }
    ctx.globalAlpha=.45;
    for(let i=0;i<5;i++) {
      const ax=x+(hash(seed+i*77)-.5)*w*1.7;
      const ay=y-h*(.2+hash(seed+i*113)*.63);
      const cx=ax+(hash(seed+i*173)-.5)*w*.8;
      const cy=ay+(hash(seed+i*192)-.5)*h*.73;
      const seam=[[ax,ay],[ax+(cx-ax)*.6,ay+(cy-ay)*.38],[cx,cy]];
      stroke(ctx,p.stone[0],1.3,seam);
      stroke(ctx,p.stone[4],.81,seam.map(([px,py])=>[px-1,py+1]));
    }
    ctx.restore();
  }

  let rockCache = new WeakMap();
  function rockSample(p,id) {
    let variations=rockCache.get(p);
    if (!variations) {
      variations=new Map();
      rockCache.set(p,variations);
    }
    let sample=variations.get(id);
    if (!sample) {
      sample=document.createElement("canvas");
      sample.width=110;
      sample.height=88;
      rawRock(sample.getContext("2d"),55,86,54,85,p,id*277);
      variations.set(id,sample);
    }
    return sample;
  }

  function rockFace(ctx,x,y,w,h,p,seed) {
    if(w<.6||h<1) return;
    const sample=rockSample(p,Math.floor(hash(seed)*16));
    ctx.drawImage(sample,Math.round(x-w),Math.round(y-h),Math.ceil(2*w),Math.ceil(h));
  }

  function timber(ctx, a, b, thickness, seed) {
    stroke(ctx,"#201416",thickness+4,[a,b]);
    stroke(ctx,"#482820",thickness,[a,b]);
    stroke(ctx,"#835133",thickness*.63,[a,b]);
    grain(ctx,1,a,b,thickness*.77,.78,seed);
    stroke(ctx,"#b47949",Math.max(.7,thickness*.12),[[a[0]-thickness*.27,a[1]],[b[0]-thickness*.27,b[1]]]);
    for(let j=0;j<5;j++) {
      const f=hash(seed+137*j),g=Math.min(.99,f+.1+hash(seed+491*j)*.22),side=(hash(seed+71*j)-.5)*thickness*.75;
      stroke(ctx,j%2 ? "#4b2b24" : "#b67b50",.75,[[a[0]+(b[0]-a[0])*f+side,a[1]+(b[1]-a[1])*f],[a[0]+(b[0]-a[0])*g+side,a[1]+(b[1]-a[1])*g]]);
    }
  }

  function grain(ctx,tile,a,b,width,opacity,seed) {
    if (!atlas?.naturalWidth || width<1.6) return;
    ctx.save();
    ctx.translate(a[0],a[1]);
    ctx.rotate(Math.atan2(b[1]-a[1],b[0]-a[0])-Math.PI/2);
    material(ctx,tile,-width/2,0,width,Math.hypot(b[1]-a[1],b[0]-a[0]),opacity,seed);
    ctx.restore();
  }

  function lantern(ctx, x, y, scale, time, theme) {
    const w=4.5*scale;
    const h=7*scale;
    const glow=ctx.createRadialGradient(x,y,0,x,y,18*scale);
    glow.addColorStop(0,"#ffa345ad");
    glow.addColorStop(.43,"#cc612839");
    glow.addColorStop(1,"#bd502600");
    ctx.fillStyle=glow;
    ctx.fillRect(x-h*3,y-h*3,h*6,h*6);
    const wave=Math.sin(time*13+x)*.5;
    stroke(ctx,"#2d1c1c",1.6*scale,[[x,y-h*3],[x,y-h]]);
    shape(ctx,"#442627",[[x-w,y-h],[x-w*.46,y-h*1.3],[x+w*.43,y-h*1.3],[x+w,y-h],[x+w,y+h],[x-w,y+h]]);
    ctx.fillStyle=theme==="fire"?"#ff6b41":"#ebb267";
    ctx.fillRect(Math.round(x-w*.64),Math.round(y-h*.72),Math.max(1,w*1.28),h*1.38);
    ctx.fillStyle="#ffecab";
    ctx.fillRect(Math.round(x-w*.29+(wave|0)),Math.round(y-h*.7),Math.max(1,w*.62),h*1.41);
    stroke(ctx,"#6f3f2a",Math.max(.5,scale),[[x-w,y+h*.35],[x+w,y+h*.35]]);
  }

  function fungus(ctx,x,y,s,seed,theme) {
    const tint=theme==="chase" ? "#e2753f" : "#ad5739";
    const r=(.8+hash(seed+73)*.35)*s;
    stroke(ctx,"#362c25",r*1.35,[[x-r*.45,y],[x+r*.18,y-r*2.7]]);
    stroke(ctx,"#966942",r*.56,[[x-r*.52,y-1],[x,y-r*2.65]]);
    shape(ctx,"#49252a",[[x-r*2.45,y-r*2.36],[x-r*1.42,y-r*3.23],[x,y-r*4],[x+r*1.75,y-r*3.6],[x+r*2.28,y-r*2.42],[x+r*1.7,y-r*2.09],[x-r*2.05,y-r*2.1]]);
    shape(ctx,tint,[[x-r*2.13,y-r*2.47],[x-r*1.24,y-r*3.2],[x,y-r*3.76],[x+r*1.6,y-r*3.38],[x+r*1.98,y-r*2.45],[x+r*.55,y-r*2.6],[x-r*.84,y-r*2.59]]);
    shape(ctx,"#cf9758",[[x-r*2.12,y-r*2.45],[x-r*1.34,y-r*3.01],[x-r*.1,y-r*3.48],[x-r*.14,y-r*3.27],[x-r*1.32,y-r*2.67]]);
    for(let i=0;i<4;i++) {
      ctx.fillStyle="#e3ae72";
      ctx.fillRect(Math.round(x+(hash(seed+151*i)-.5)*r*3),Math.round(y-r*(2.62+hash(seed+79*i)*.6)),Math.ceil(r*.24),1);
    }
  }

  function rottenTree(ctx,x,y,s,seed,side,p) {
    const tall=(124+hash(seed*121)*34)*s;
    const lean = (hash(seed*272)-.31)*s*64;
    const w=17*s;
    const tip=[x+lean,y-tall];
    const base=[x,y];
    const spine=[[x,y],[x+lean*.3,y-tall*.3],[x+lean*.85,y-tall*.72],tip];
    stroke(ctx,p.stone[0],w,spine);
    stroke(ctx,p.stone[2],w*.68,spine.map(([px,py])=>[px-w*.09,py]));
    stroke(ctx,p.stone[3],w*.24,spine.map(([px,py])=>[px-w*.24,py]));
    for(let i=1;i<spine.length;i++) grain(ctx,5,spine[i-1],spine[i],w*(.76-.13*i),.71,seed+i*971);
    for(let i=0;i<5;i++) {
      const rx=tip[0]+(hash(seed+i*77)-.5)*s*93;
      const ry=tip[1]+(hash(seed+i*46)-.42)*s*37;
      rockFace(ctx,rx,ry,s*(19+hash(seed+i*87)*27),s*(9+hash(seed+i*54)*17),p,seed+i*67);
    }
    for(let i=0;i<3;i++) {
      const oy=y-tall*(.35+i*.21);
      const ox=x+lean*(.4+i*.21);
      const branch=(.7+hash(seed+i*135)*.4)*side*s;
      const points=[[ox,oy],[ox+branch*(16+5*i),oy-s*5],[ox+branch*(25+9*i),oy-s*(12+6*i)],[ox+branch*(34+7*i),oy-s*(20+9*i)]];
      stroke(ctx,p.stone[0],w*(.55-i*.1),points);
      stroke(ctx,p.stone[3],w*(.22-i*.04),points);
      grain(ctx,5,points[0],points[2],w*(.29-i*.05),.59,seed+i*327);
      const root=[[...base],[x-side*(11+i*5)*s,y-s*(2+i)],[x-side*(18+i*11)*s,y+s*(3+i)]];
      stroke(ctx,p.stone[0],w*(.28-i*.05),root);
      stroke(ctx,p.stone[3],w*.13,root);
    }
  }

  function scenery(ctx, theme, travel, turn, time) {
    const p=palettes[theme];
    const outdoors=theme==="rot" || theme==="chase";
    const phase=((travel%3.8)+3.8)%3.8;
    const n=Math.floor(travel/3.8);
    for(let i=12;i>=0;i--) {
      const z=1+i*3.8-phase;
      if (z<-.5) continue;
      const seed=n+i;
      for (const side of [-1,1]) {
        const [x,y,s]=project(z,side*(outdoors?1.84:1.88),0,turn);
        const dist=outdoors?57:114;
        rockFace(ctx,x+side*25*s,y,55*s,28*s,p,seed*29+side*61);
        if (outdoors) {
          rockFace(ctx,x+side*dist*s,y-s*6,39*s,47*s,p,seed*127+side*47);
          for(let j=0;j<3;j++) fungus(ctx,x+side*(4+j*15)*s,y-j*4*s,(4+j*1.4)*s,seed*979+j*173+side,theme);
          if (Math.abs(seed+side)%3!==0) rottenTree(ctx,x+side*(29+hash(seed*416+side)*43)*s,y-2*s,s,seed*171+side,side,p);
        } else {
          for(let j=0;j<5;j++) {
            const w=(50+hash(seed*37+j*76)*31)*s;
            const oy=y+(5-j*38)*s;
            const ox=x+side*(27+j*7+hash(seed*37+j*73)*10)*s;
            rockFace(ctx,ox,oy,w,(54+hash(seed*113+j*24)*23)*s,p,seed*961+j*175+side);
          }
          if (theme==="fire") {
            const fx=x+side*31*s;
            const fy=y-5*s;
            for(let j=0;j<5;j++) {
              const v=(Math.sin(time*14+seed+j)*.5+.5);
              shape(ctx,j%2?"#e44a2b":"#92252c",[[fx+side*j*9*s,fy],[fx+side*(j*9-5)*s,fy-12*s],[fx+side*(j*9+4)*s,fy-(23+v*25)*s],[fx+side*(j*9+11)*s,fy-17*s],[fx+side*(j*9+15)*s,fy]]);
              shape(ctx,"#ffd073",[[fx+side*j*9*s,fy-1],[fx+side*(j*9+5)*s,fy-(12+v*12)*s],[fx+side*(j*9+9)*s,fy-1]]);
            }
          }
          if(theme==="mine" && seed%2===0) {
            const foot=[x+side*13*s,y-1*s];
            const crown=[x+side*26*s,y-119*s];
            timber(ctx,foot,crown,16*s,seed*78+side);
            const roof=[[crown[0],crown[1]],[192+turn*72+side*68*s,y-149*s],[192+turn*72,y-156*s]];
            timber(ctx,roof[0],roof[1],14*s,seed*18+side);
            timber(ctx,roof[1],roof[2],14*s,seed*118+side);
            stroke(ctx,"#483a37",5*s,[[foot[0]-8*s,foot[1]-19*s],[foot[0]+8*s,foot[1]-19*s]]);
            if ((seed/2)%2=== (side>0?1:0)) lantern(ctx,foot[0]-side*5*s,y-86*s,Math.max(.25,s),time,theme);
          }
        }
      }
    }
  }

  const mineSprites = {
    brace: { source:[42,1,527,589], width:1.20, height:153, anchor:.32, lane:1.87 },
    wall: { source:[879,1,600,594], width:1.22, height:127, anchor:.53, lane:2.16 },
    stack: { source:[63,660,563,362], width:.76, height:48, anchor:.30, lane:1.90 },
    rubble: { source:[849,660,563,362], width:.64, height:45, anchor:.65, lane:1.85 },
  };
  const rockSurfaces = [[1090,160,260,366],[1104,202,236,299],[1113,181,228,341],
    [1144,214,209,309],[1087,223,248,303],[1166,175,205,345]];

  // Section indices are fixed in the world. The same vertices are used by both
  // adjacent slices, so walls, rock shoulders and ceiling stay connected.
  const mineBore = [
    [-1.87,-7],[-2.26,43],[-2.44,99],[-2.31,159],[-1.60,203],[-.82,232],
    [0,245],[.81,233],[1.59,205],[2.28,159],[2.40,99],[2.21,44],[1.87,-7],
  ];
  const boreStep=4.4;

  function mineRing(index,travel) {
    const z=index*boreStep+(hash(index*107+183)-.5)*.88-travel;
    const shift=(hash(index*59+26)-.5)*.24;
    return {
      z,
      vertices:mineBore.map(([lane,height],i)=>{
        if (height<0) return [lane+shift*.2,height];
        const roughness=hash(index*331+i*151+71)-.5;
        return [lane+shift+roughness*.19,height+roughness*26];
      }),
    };
  }

  function mineWallLane(z,travel,side,height) {
    let index=Math.floor((z+travel)/boreStep);
    if (mineRing(index,travel).z>z) index--;
    else if (mineRing(index+1,travel).z<z) index++;
    const near=mineRing(index,travel), far=mineRing(index+1,travel);
    const along=(z-near.z)/(far.z-near.z);
    const [base,shoulder]=(side<0 ? [0,1] : [12,11]).map(vertex=>
      near.vertices[vertex].map((value,axis)=>value+(far.vertices[vertex][axis]-value)*along));
    const rise=(height-base[1])/(shoulder[1]-base[1]);
    return base[0]+(shoulder[0]-base[0])*rise;
  }

  const mineLandmarks = [
    [4.1,-1,"brace"], [5.0,1,"wall"], [6.9,1,"stack"],
    [16,-1,"rubble"], [20,1,"wall"], [25,-1,"brace"],
    [29.5,1,"stack"], [37,1,"wall"], [39,-1,"rubble"],
    [45.7,-1,"brace"], [49.4,1,"wall"], [51,1,"stack"],
    [61.6,-1,"rubble"], [65,1,"wall"], [69.4,-1,"brace"],
    [81.0,-1,"brace"], [84.2,1,"wall"], [84.0,1,"stack"],
    [89.5,-1,"rubble"], [101,1,"wall"],
  ].sort((a,b)=>a[0]-b[0]);

  const mineTextureCache=new Map();
  function shadedMineTexture(source,brightness) {
    const key=source.join(",")+":"+brightness;
    if (mineTextureCache.has(key)) return mineTextureCache.get(key);
    const [sx,sy,sw,sh]=source;
    const sample=document.createElement("canvas");
    sample.width=Math.max(1,Math.round(sw*.30));
    sample.height=Math.max(1,Math.round(sh*.30));
    const ink=sample.getContext("2d");
    ink.imageSmoothingEnabled=false;
    ink.drawImage(mineSet,sx,sy,sw,sh,0,0,sample.width,sample.height);
    if (source===mineSprites.brace.source) {
      // The brace and lantern share the source atlas. Only the timber stays on the wall.
      ink.globalCompositeOperation="destination-out";
      const lanternMask=[[405,119],[443,120],[476,154],[504,190],[534,246],[521,343],[475,365],
        [349,353],[319,314],[333,277],[361,236],[387,181]];
      shape(ink,"#000",lanternMask.map(([x,y])=>[(x-sx)*sample.width/sw,(y-sy)*sample.height/sh]));
    }
    ink.globalCompositeOperation="source-atop";
    ink.fillStyle="rgba(0,0,0,"+(1-brightness)+")";
    ink.fillRect(0,0,sample.width,sample.height);
    mineTextureCache.set(key,sample);
    return sample;
  }

  function mineTexture(ctx,sample,points,source) {
    const [sx,sy,sw,sh]=source ?? [0,0,sample.width,sample.height];
    const [a,b,c,d]=points;
    function triangle(origin,right,bottom,clip,flip) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(clip[0][0],clip[0][1]);
      ctx.lineTo(clip[1][0],clip[1][1]);
      ctx.lineTo(clip[2][0],clip[2][1]);
      ctx.closePath();
      ctx.clip();
      const xx=(right[0]-origin[0])/sw, xy=(right[1]-origin[1])/sw;
      const yx=(bottom[0]-origin[0])/sh, yy=(bottom[1]-origin[1])/sh;
      ctx.transform(xx,xy,yx,yy,origin[0],origin[1]);
      if (flip) {
        ctx.translate(sw,sh);
        ctx.scale(-1,-1);
      }
      ctx.drawImage(sample,sx,sy,sw,sh,0,0,sw,sh);
      ctx.restore();
    }
    triangle(a,b,d,[a,b,d],false);
    triangle(c,d,b,[c,d,b],true);
  }

  function mineGrade(z) {
    return 1-Math.min(.77,Math.max(0,z-2)*.036);
  }

  function gradeMineRock(ctx,source,points,z,light=1) {
    if (!mineSet?.naturalWidth) return;
    if (points.every(point=>point[0]<0) || points.every(point=>point[0]>384)
      || points.every(point=>point[1]<0) || points.every(point=>point[1]>216)) return;
    const grade=Math.round(16*mineGrade(z)*light)/16;
    mineTexture(ctx,shadedMineTexture(source,grade),points);
  }

  function mineCurb(ctx,near,far,side,turn,lens,seed,corner) {
    const at=corner ? corner.at : (z,lane,height)=>project(z,lane,height,turn,lens);
    const seam=.07;
    const start=near+seam, end=far-.05;
    if (end<=start) return;
    const inner=side*1.52, outer=side*1.85;
    const bevel=(outer-inner)*.15;
    const height=2.1+4.4*lens;
    if (corner && corner.depth(start,outer)<cornerNear && corner.depth(end,outer)<cornerNear) return;
    const footNear=at(start,inner,0);
    const footFar=at(end,inner,0);
    const a=at(start,inner+bevel,height);
    const b=at(start,outer-bevel,height);
    const c=at(end,outer-bevel,height);
    const d=at(end,inner+bevel,height);
    const tileBase=corner && near>=corner.room;
    const tones=tileBase ? ["#5d5c66","#64636b","#53525c","#72717a"] : ["#8a6758","#977463","#85635b","#a27d67"];
    const lit=tones[Math.floor(hash(seed)*4)];
    const shade=mineGrade((near+far)/2);
    ctx.save();
    shape(ctx,tileBase ? "#353640" : "#34262d",[footNear,footFar,d,a]);
    shape(ctx,tileBase ? "#464450" : "#433139",[a,b,at(start,outer,0),footNear]);
    shape(ctx,lit,[a,b,c,d]);
    ctx.globalAlpha=tileBase ? .16 : .42;
    gradeMineRock(ctx,rockSurfaces[Math.floor(hash(seed+71)*rockSurfaces.length)],[a,b,c,d],near,.96);
    ctx.globalAlpha=.62*shade;
    stroke(ctx,"#c18a68",Math.max(1,a[2]*1.3),[d,a,b]);
    ctx.globalAlpha=1-shade;
    shape(ctx,"#261b24",[a,b,c,d,footFar,footNear]);
    ctx.restore();
  }

  const mineWidth=384, mineHeight=216;
  const roofArc=[0];
  for(let i=1;i<mineBore.length;i++) {
    const [a,h]=mineBore[i-1], [b,k]=mineBore[i];
    roofArc.push(roofArc.at(-1)+Math.hypot((b-a)*mineSphere.laneWidth,
      (k-h)*mineSphere.cameraBack/mineSphere.focalLength));
  }
  let tunnelLayer, roofMaterial;
  const wallMaterials=new Map();
  function readWallMaterial(seed) {
    const source=rockSurfaces[Math.floor(hash(seed+179)*rockSurfaces.length)];
    if (!wallMaterials.has(source)) {
      const canvas=shadedMineTexture(source,1);
      const ink=canvas.getContext("2d");
      wallMaterials.set(source,ink.getImageData(0,0,canvas.width,canvas.height));
    }
    return wallMaterials.get(source);
  }

  function readRoofMaterial() {
    if (!roofMaterial) {
      const canvas=document.createElement("canvas");
      canvas.width=64;
      canvas.height=64;
      const ink=canvas.getContext("2d");
      ink.imageSmoothingEnabled=true;
      ink.drawImage(atlas,0,0,128,128,0,0,64,64);
      roofMaterial=ink.getImageData(0,0,64,64);
    }
    return roofMaterial;
  }

  function roofUv(band,fraction,z,travel) {
    const arc=roofArc[band]+(roofArc[band+1]-roofArc[band])*fraction;
    const distance=z+travel;
    return [.335*arc+.081*distance,.318*distance-.071*arc];
  }

  function mirroredTexel(value,size) {
    const period=value-2*Math.floor(value*.5);
    return Math.min(size-1,Math.floor(size*(period<=1?period:2-period)));
  }

  function tunnelTriangle(target,a,b,c,texture) {
    const [ax,ay,az,au,av,al]=a, [bx,by,bz,bu,bv,bl]=b, [cx,cy,cz,cu,cv,cl]=c;
    const determinant=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay);
    // Only the inside of the tunnel faces the camera.
    if (determinant<.001) return;
    const minX=Math.max(0,Math.floor(Math.min(ax,bx,cx)));
    const maxX=Math.min(mineWidth-1,Math.floor(Math.max(ax,bx,cx)));
    const minY=Math.max(0,Math.floor(Math.min(ay,by,cy)));
    const maxY=Math.min(mineHeight-1,Math.floor(Math.max(ay,by,cy)));
    if (maxX<minX || maxY<minY) return;
    const wx=(cy-ay)/determinant, wy=-(cx-ax)/determinant;
    const vx=-(by-ay)/determinant, vy=(bx-ax)/determinant;
    const {color,depth}=target;
    const {data,width,height}=texture;
    for(let y=minY;y<=maxY;y++) {
      const dx=minX+.5-ax, dy=y+.5-ay;
      let wb=wx*dx+wy*dy, wc=vx*dx+vy*dy;
      for(let x=minX;x<=maxX;x++,wb+=wx,wc+=vx) {
        const wa=1-wb-wc;
        if (wa<0 || wb<0 || wc<0) continue;
        const pa=wa*az, pb=wb*bz, pc=wc*cz;
        const q=pa+pb+pc;
        const index=y*mineWidth+x;
        if (q<=depth[index]) continue;
        depth[index]=q;
        const u=(pa*au+pb*bu+pc*cu)/q;
        const v=(pa*av+pb*bv+pc*cv)/q;
        const tx=texture.repeat ? Math.floor((u-Math.floor(u))*width) : mirroredTexel(u,width);
        const ty=texture.repeat ? Math.floor((v-Math.floor(v))*height) : mirroredTexel(v,height);
        const light=(pa*al+pb*bl+pc*cl)/q;
        const from=(ty*width+tx)*4, to=index*4;
        color[to]=data[from]*light;
        color[to+1]=data[from+1]*light;
        color[to+2]=data[from+2]*light;
        color[to+3]=255;
      }
    }
  }


  const tiledBore=[
    [-1.89,-7],[-2.00,48],[-2.00,102],[-2.00,155],[-1.90,198],[-1.08,211],
    [0,212],[1.08,211],[1.90,198],[2.00,155],[2.00,102],[2.00,48],[1.89,-7]
  ];
  let checkWall, tiledRoof;
  function corridorTexture(ceiling) {
    const width=96,height=96;
    const data=new Uint8ClampedArray(width*height*4);
    for(let y=0;y<height;y++) {
      for(let x=0;x<width;x++) {
        const seam=x%48===0 || y%48===0;
        const lip=x%48===1 || y%48===1;
        const white=(Math.trunc(x/48)+Math.trunc(y/48))%2===0;
        const fleck=(hash(x*97+y*127)-.5)*(ceiling ? 19 : 23);
        const stone=ceiling ? seam ? 55 : 82 : seam ? 57 : white ? (lip ? 214 : 177) : (lip ? 86 : 50);
        const scuff=hash(Math.floor(x/5)*17+Math.floor(y/3)*379)*11;
        const offset=(y*width+x)*4;
        data[offset]=stone+fleck+scuff;
        data[offset+1]=stone+fleck+scuff+2;
        data[offset+2]=stone+fleck+scuff+7;
        data[offset+3]=255;
      }
    }
    return {width,height,data,repeat:true};
  }

  function paintTunnelFace(target,near,far,band,turn,lens,travel,nearDepth,seed,corner) {
    const span=far.z-near.z;
    const firstV=Math.max(0,(nearDepth-near.z)/span);
    const roof=band>=3 && band<=8 && atlas?.naturalWidth;
    const rockTexture=roof ? readRoofMaterial() : readWallMaterial(seed);
    const angle=Math.PI*band/(mineBore.length-2);
    const rockLight=roof ? .69-.11*Math.sin(angle) : .76-.18*Math.sin(angle)+hash(seed)*.09;
    const slices=[.25,.5,.75,1];
    if (corner) {
      for (const boundary of [corner.joint,corner.room]) {
        const v=(boundary-near.z)/span;
        if (v>firstV && v<1) slices.push(v);
      }
    }
    const rows=[firstV,...slices.sort((a,b)=>a-b).filter(v=>v>firstV)];
    function row(v,tiled) {
      const z=near.z+span*v;
      const shapeMix=corner ? Math.max(0,Math.min(1,(z-corner.room+1.6)/1.6)) : 0;
      const [a,b]=[0,1].map(offset=>{
        const left=near.vertices[band+offset];
        const right=far.vertices[band+offset];
        return left.map((value,i)=>{
          const rock=value+(right[i]-value)*v;
          return rock+(tiledBore[band+offset][i]-rock)*shapeMix;
        });
      });
      return [0,.5,1].map(u=>{
        const lane=a[0]+(b[0]-a[0])*u, height=a[1]+(b[1]-a[1])*u;
        const textureUv=tiled ? [(z-corner.room)/6.45+(band>=9?.5:0),roof ? lane*.47+.6 : height/105]
          : roof ? roofUv(band,u,z,travel) : [u,v];
        const shade=tiled ? Math.max(.47,mineGrade(z))*(roof ? .78 : .84+.12*Math.max(0,height)/210)
          : mineGrade(z)*rockLight;
        return [...(corner ? [z,lane,height] : project(z,lane,height,turn,lens)),...textureUv,shade];
      });
    }
    let previous;
    for(let r=1;r<rows.length;r++) {
      const tiled=corner && near.z+span*(rows[r-1]+rows[r])*.5>=corner.room;
      const texture=tiled ? (roof ? tiledRoof ??=corridorTexture(true) : checkWall ??=corridorTexture(false)) : rockTexture;
      const left=previous && previous.tiled===tiled ? previous.points : row(rows[r-1],tiled);
      const right=row(rows[r],tiled);
      for(let column=0;column<2;column++) {
        const a=left[column], b=left[column+1], c=right[column+1], d=right[column];
        if (corner) {
          for (const face of [[a,b,d],[b,c,d]]) {
            const rearRoof=cornerNear+(.44-cornerNear)*(1-corner.oldFittings);
            const polygon=corner.surface(face,roof ? (tiled ? .44 : rearRoof) : undefined);
            for (let i=1;i<polygon.length-1;i++) tunnelTriangle(target,polygon[0],polygon[i],polygon[i+1],texture);
          }
        } else {
          tunnelTriangle(target,a,b,d,texture);
          tunnelTriangle(target,b,c,d,texture);
        }
      }
      previous={tiled,points:right};
    }
  }

  function mineTunnel(ctx,travel,turn,lens,corner) {
    if (!tunnelLayer) {
      const canvas=document.createElement("canvas");
      canvas.width=mineWidth;
      canvas.height=mineHeight;
      const ink=canvas.getContext("2d");
      const image=ink.createImageData(mineWidth,mineHeight);
      tunnelLayer={canvas,ink,image,color:image.data,depth:new Float32Array(mineWidth*mineHeight)};
    }
    tunnelLayer.color.fill(0);
    tunnelLayer.depth.fill(0);

    const near=corner ? -10.2 : -3.1;
    const first=Math.floor((travel+near)/boreStep);
    const last=Math.ceil((travel+25.8)/boreStep);
    let far;
    for(let i=last;i>=first;i--) {
      const ring=mineRing(i,travel);
      if (far && far.z>near) {
        const nearDepth=Math.max(near,ring.z);
        for(let band=0;band<mineBore.length-1;band++) {
          const seed=i*337+band*97+11;
          paintTunnelFace(tunnelLayer,ring,far,band,turn,lens,travel,nearDepth,seed,corner);
        }
      }
      far=ring;
    }
    tunnelLayer.ink.putImageData(tunnelLayer.image,0,0);
    ctx.drawImage(tunnelLayer.canvas,0,0);
  }

  const mineFrameSpacing=11.2;
  const mineFrameDepth=index=>index*mineFrameSpacing+7.7;
  const mineBeamReach=index=>151+hash(index*79)*18;
  const lanternFrames=new Set([3,5,7,9,11,13,15,17,19]);
  const lampSwingPeriod=8*60/140;

  function mineLampSwing(index,time) {
    const sign=index%4===3 ? 1 : -1;
    const lane=-.19*sign;
    const phase=sign*Math.sin(time*(2*Math.PI/lampSwingPeriod));
    return {lane,lanternLane:lane+.19*phase,lightLane:lane+.36*phase,rise:2.5*phase*phase};
  }

  function mineLightAt(travel,depth,time=0) {
    let offset=Infinity, lane=0;
    for (const index of lanternFrames) {
      const delta=mineFrameDepth(index)-travel-depth;
      if (Math.abs(delta)<Math.abs(offset)) {
        offset=delta;
        lane=mineLampSwing(index,time).lightLane;
      }
    }
    const p=Math.max(0,1-Math.abs(offset)/9.3);
    const strength=p*p*(3-2*p);
    return {strength,shadowDepth:-offset*strength*1.65,shadowLane:-lane*(.5+.47*Math.abs(offset))*strength};
  }

  function mineEntranceLamps(z,turn,lens) {
    const fade=Math.max(0,Math.min(1,(z+1.2)/3.45));
    if (fade===0) return [];
    const strength=fade*fade*(3-2*fade);
    const depth=Math.max(-.78,z-.22);
    return [-1,1].map(side=>({
      wall:project(depth,side*1.88,116,turn,lens),
      anchor:project(depth,side*1.65,113,turn,lens),
      lamp:project(depth,side*1.65,79,turn,lens),
      floor:project(Math.max(-.45,depth-.67),side*1.03,0,turn,lens),
      strength
    }));
  }

  function lightPool(ctx,x,y,rx,ry,strength,color="0,0,0") {
    if (strength<=.01) return;
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(rx,ry);
    const pool=ctx.createRadialGradient(0,0,0,0,0,1);
    pool.addColorStop(0,"rgba("+color+","+strength+")");
    pool.addColorStop(.46,"rgba("+color+","+strength*.67+")");
    pool.addColorStop(1,"rgba("+color+",0)");
    ctx.fillStyle=pool;
    ctx.fillRect(-1,-1,2,2);
    ctx.restore();
  }

  let mineLighting;
  function drawMineLighting(ctx,travel,turn,lens,ambient,entryLamps,heroX,heroY,heroLight,time,gap,trapLights,arrowPorts,distantFog,corner) {
    if (!mineLighting) {
      const canvas=document.createElement("canvas");
      canvas.width=mineWidth;
      canvas.height=mineHeight;
      mineLighting=canvas.getContext("2d");
    }
    const ink=mineLighting;
    ink.globalCompositeOperation="source-over";
    ink.clearRect(0,0,mineWidth,mineHeight);
    ink.fillStyle="rgba(8,6,12,"+ambient+")";
    ink.fillRect(0,0,mineWidth,mineHeight);
    ink.globalCompositeOperation="destination-out";
    for (const {lamp:[x,y,s],floor:[fx,fy,fs],strength} of entryLamps) {
      lightPool(ink,x,y,149*s,149*s,.99*strength);
      lightPool(ink,fx,fy+8*fs,206*fs,95*fs,.96*strength);
    }
    const crest=lens ? mineRidge(0) : 27;
    const lamps=Array.from(lanternFrames,index=>({index,z:mineFrameDepth(index)-travel}))
      .filter(({z})=>!corner || z<corner.joint-1.6);
    const oldFittings=corner?.oldFittings ?? 1;
    for (const {index,z} of lamps) {
      const depth=corner ? corner.depth(z,0) : z;
      if (depth< -8 || depth>27 || oldFittings<=.01) continue;
      const {lane,lanternLane,lightLane,rise}=mineLampSwing(index,time);
      const beam=mineBeamReach(index)+62-Math.abs(lane)*9.66;
      const [x,y,s]=corner ? corner.at(z,lanternLane,beam-35+rise) : project(Math.max(.36,z),lanternLane,beam-35+rise,turn,lens);
      const [fx,fy,fs]=corner ? corner.at(z,lightLane,0) : project(Math.max(.06,z),lightLane,0,turn,lens);
      const visibility=crossbeamOpacity(depth)*Math.max(0,Math.min(1,(crest+12-depth)/7));
      lightPool(ink,x,y+9*s,138*s,128*s,.99*visibility*oldFittings);
      const after=Math.max(0,1-Math.max(0,-depth)/8);
      const floor=Math.max(0,Math.min(1,(crest+1.5-depth)/3));
      lightPool(ink,fx,fy+8*fs,175*fs,68*fs,.96*after*floor*oldFittings);
    }
    if (corner) ceilingRailPools(ink,corner);
    if (gap) {
      for (const z of [gap.near,gap.far]) {
        if (z<0 || z>=mineHorizon(lens)) continue;
        const [rimX,rimY,s]=project(z,0,0,turn,lens);
        lightPool(ink,rimX,rimY,149*s,22*s,.42);
      }
    }
    for (const {z,height,amount} of trapLights) {
      const visible=Math.max(0,Math.min(1,(14.5-z)/5.5));
      const [x,y,s]=project(z,0,height,turn,lens);
      lightPool(ink,x,y+(height>0 ? 8 : -7)*s,139*s,33*s,visible*(.29+.18*amount));
    }
    for (const {z,lane,height,reveal,signal} of arrowPorts) {
      const [x,y,s]=project(z,lane,height,turn,lens);
      lightPool(ink,x,y,112*s,63*s,reveal*(.25+.74*signal));
    }
    if (distantFog) {
      const [x,y,s]=project(distantFog.z+1.4,0,33,turn,lens);
      lightPool(ink,x,y,179*s,77*s,.79*distantFog.opacity);
    }
    lightPool(ink,heroX,heroY-15,68,61,.96*heroLight*(1-(entryLamps[0]?.strength ?? 0)));
    ctx.drawImage(ink.canvas,0,0);
    if (entryLamps.length || arrowPorts.some(port=>port.signal>.01)) {
      ctx.save();
      ctx.globalCompositeOperation="screen";
      for (const {z,lane,height,reveal,signal,flame,jet} of arrowPorts) {
        if (signal<=.01) continue;
        const [x,y,s]=project(z,lane,height,turn,lens);
        lightPool(ctx,x-Math.sign(lane)*12*s,y+4*s,100*s,53*s,(flame ? .69 : .39)*signal*reveal,
          flame && jet<.1 ? "255,34,36" : "255,120,31");
        if (flame && jet>.01) {
          const [fx,fy,fs]=project(z,lane*.40,0,turn,lens);
          lightPool(ctx,fx,fy,178*fs,57*fs,.62*jet,"255,89,29");
        }
      }
      for (const {lamp:[x,y,s],floor:[fx,fy,fs],strength} of entryLamps) {
        lightPool(ctx,x,y+6*s,115*s,124*s,.25*strength,"255,143,54");
        lightPool(ctx,fx,fy+7*fs,132*fs,54*fs,.19*strength,"255,148,65");
      }
      ctx.restore();
    }
  }
  const hangingLanternBody=[358,189,132,142];

  function mineHangingLantern(ctx,z,lanternLane,turn,lens,bodyHeight,anchor) {
    const [x,top]=project(z,lanternLane,bodyHeight-17,turn,lens);
    const [,bottom]=project(z,lanternLane,bodyHeight-60,turn,lens);
    const height=bottom-top;
    if (bottom<=-1 || height<5) return;
    const crest=mineRidge(0);
    const ridgeY=project(crest,0,0,turn,lens)[1];
    const visible=!lens || z<=crest ? 1 : Math.max(0,Math.min(1,(ridgeY-bottom)/5));
    if (visible===0) return;

    ctx.save();
    ctx.globalAlpha*=visible;
    drawHangingLantern(ctx,x,top,height,anchor);
    ctx.restore();
  }

  function drawHangingLantern(ctx,x,top,height,anchor) {
    if (!mineSet?.naturalWidth) return;
    const width=height*hangingLanternBody[2]/hangingLanternBody[3];
    const radius=width*2.32;
    const y=top+height*.56;
    ctx.save();
    const halo=ctx.createRadialGradient(x,y,0,x,y,radius);
    halo.addColorStop(0,"#ffbf5080");
    halo.addColorStop(.38,"#ed843a31");
    halo.addColorStop(1,"#e3722f00");
    ctx.fillStyle=halo;
    ctx.fillRect(x-radius,y-radius,radius*2,radius*2);

    const chainTop=anchor[1]+Math.max(1,anchor[2]*2);
    stroke(ctx,"#291b1c",Math.max(1.3,width*.14),[[anchor[0],chainTop],[x,top+2]]);
    for (let link=0;link<3;link++) {
      const t=(link+.52)/3;
      const cy=chainTop+(top-chainTop)*t;
      const cx=anchor[0]+(x-anchor[0])*t;
      const offset=width*(link%2===0?.080:.045);
      stroke(ctx,link%2===0?"#bc8855":"#8a5b38",Math.max(.7,width*.045),
        [[cx+offset,cy-1],[cx-offset,cy],[cx,cy+Math.max(1,width*.070)]]);
    }
    ctx.translate(Math.round(x),Math.round(top));
    ctx.rotate(-Math.atan2(x-anchor[0],Math.max(1,top-chainTop))*.42);
    ctx.drawImage(mineSet,...hangingLanternBody,-Math.round(width/2),0,Math.ceil(width),Math.ceil(height));
    ctx.restore();
  }

  let crossbeamInk;
  function crossbeamOpacity(z) {
    const t=Math.max(0,Math.min(1,(z-.36)/2.54));
    return t*t*(3-2*t);
  }

  function mineTimberSet(ctx,z,turn,lens,index,time,corner) {
    const at=corner ? corner.at : (depth,lane,height)=>project(depth,lane,height,turn,lens);
    const depth=corner ? corner.depth(z,0) : z;
    if (corner && (depth<-.9 || corner.oldFittings<=.01)) return;
    const reach=mineBeamReach(index);
    const left=at(z,-1.77,0), right=at(z,1.77,0);
    const leftTop=at(z,-2.10,reach), rightTop=at(z,2.10,reach);
    const leftShoulder=at(z,-1.45,reach+48), rightShoulder=at(z,1.45,reach+48);
    const center=at(z,0,reach+62);
    const s=center[2];
    ctx.save();
    if (!corner || corner.yaw===0) clipMineRidge(ctx,z,turn,lens,-2.63,2.63);
    ctx.globalAlpha*=Math.min(.78,mineGrade(depth))*(corner?.oldFittings ?? 1);
    timber(ctx,left,leftTop,17*s,index*71+5);
    timber(ctx,right,rightTop,17*s,index*71+8);
    const opacity=crossbeamOpacity(depth);
    if (opacity>0) {
      let ink=ctx;
      if (opacity<1) {
        if (!crossbeamInk) {
          const canvas=document.createElement("canvas");
          canvas.width=mineWidth;
          canvas.height=mineHeight;
          crossbeamInk=canvas.getContext("2d");
          crossbeamInk.imageSmoothingEnabled=false;
        }
        ink=crossbeamInk;
        ink.clearRect(0,0,mineWidth,mineHeight);
        ink.globalAlpha=ctx.globalAlpha;
      }
      timber(ink,leftTop,leftShoulder,15*s,index*71+11);
      timber(ink,leftShoulder,center,14*s,index*71+14);
      timber(ink,center,rightShoulder,14*s,index*71+17);
      timber(ink,rightShoulder,rightTop,15*s,index*71+20);
      if (lanternFrames.has(index)) {
        const {lane,lanternLane,rise}=mineLampSwing(index,time);
        const height=reach+62-Math.abs(lane)*9.66;
        const anchor=at(z,lane,height);
        if (corner) {
          const [x,top]=at(z,lanternLane,height+rise-17);
          const [,bottom]=at(z,lanternLane,height+rise-60);
          if (depth>.58 && bottom-top>=5) drawHangingLantern(ink,x,top,bottom-top,anchor);
        } else mineHangingLantern(ink,z,lanternLane,turn,lens,height+rise,anchor);
      }
      if (ink!==ctx) {
        ctx.save();
        ctx.globalAlpha=opacity;
        ctx.drawImage(ink.canvas,0,0);
        ctx.restore();
      }
    }
    ctx.restore();
  }

  function mineProp(ctx,z,side,kind,turn,lens) {
    const {source,width,height,anchor,lane}=mineSprites[kind];
    const left=side*lane-width*anchor;
    const right=left+width;
    const points=[project(z,left,height,turn,lens),project(z,right,height,turn,lens),
      project(z,right,0,turn,lens),project(z,left,0,turn,lens)];
    // Distant props keep their world position while the bank covers their bases.
    ctx.save();
    clipMineRidge(ctx,z,turn,lens,left,right);
    gradeMineRock(ctx,source,points,z,kind==="wall"?.93:1);
    ctx.restore();
  }

  const mineGapLanes=[-1.86,-1.52,-.96,-.48,0,.48,.96,1.52,1.86];

  function drawMineGap(ctx,gap,turn,lens) {
    const near=Math.max(-.1,gap.near);
    const far=Math.min(gap.far,mineHorizon(lens));
    if (far<=near) return;
    const lanes=mineGapLanes;
    const edge=(z,height)=>lanes.map(lane=>project(z,lane,height,turn,lens));
    const lip=edge(near,0), bank=edge(far,0), bottom=edge(far,-56);
    const silhouette=[...lip,...bank.toReversed()];
    ctx.save();
    ctx.beginPath();
    silhouette.forEach(([x,y],i)=>i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
    ctx.closePath();
    ctx.clip();
    ctx.fillStyle="#130f16";
    ctx.fillRect(0,0,384,216);
    for(let i=0;i<lanes.length-1;i++) {
      const wall=[bank[i],bank[i+1],bottom[i+1],bottom[i]];
      shape(ctx,i%2 ? "#352530" : "#402d31",wall);
      materialFacet(ctx,0,wall,.29,621+i*39);
      stroke(ctx,"#82604c",Math.max(1,2.1*bank[i][2]),[bank[i],bank[i+1]]);
      const shard=project(far-.1,lanes[i]+.095,-8-hash(i*43+4)*11,turn,lens);
      shape(ctx,"#5e4441",[bank[i],bank[i+1],shard]);
    }
    const shade=ctx.createLinearGradient(0,bank[4][1],0,Math.max(bank[4][1]+6,lip[4][1]));
    shade.addColorStop(0,"#09071000");
    shade.addColorStop(.63,"#090710a0");
    shade.addColorStop(1,"#090710e0");
    ctx.fillStyle=shade;
    ctx.fillRect(0,0,384,216);
    ctx.restore();
  }

  function drawMineGapTrim(ctx,gap,turn,lens) {
    const lanes=mineGapLanes;
    // Fractured trim stays attached to both floor edges as the gap approaches.
    for (const z of [gap.near,gap.far]) {
      if (z<-.1 || z>mineHorizon(lens)) continue;
      for(let i=0;i<lanes.length-1;i++) {
        const a=lanes[i], b=lanes[i+1], s=z===gap.near ? -.27 : .22;
        const top=[project(z+s,a,0,turn,lens),project(z+s,b,0,turn,lens),
          project(z,b,0,turn,lens),project(z,(a+b)*.5,-4-hash(i+67)*6,turn,lens),project(z,a,0,turn,lens)];
        shape(ctx,i%3 ? "#805c48" : "#a0795a",top);
        stroke(ctx,"#b78963",Math.max(1,1.5*top[0][2]),[top[0],top[1]]);
      }
    }
  }

  function arrowPort(ctx,{z,lane,height,age,reveal,signal},turn,lens) {
    const [x,y,s]=project(z,lane,height,turn,lens);
    const facing=-Math.sign(lane);
    ctx.save();
    ctx.globalAlpha*=reveal;
    if (lens) clipMineRidge(ctx,z,turn,lens,lane-.29,lane+.29);
    ctx.translate(x,y);
    ctx.scale(facing*s,s);
    shape(ctx,"#221820",[[-25,-11],[-20,-21],[13,-22],[23,-12],[24,12],[13,22],[-19,20],[-25,12]]);
    shape(ctx,"#513a35",[[-22,-10],[-18,-18],[11,-19],[19,-11],[20,12],[11,18],[-18,17],[-22,10]]);
    shape(ctx,"#77584a",[[-20,-10],[-16,-16],[11,-17],[16,-12],[5,-10],[-10,-11],[-17,-7]]);
    shape(ctx,"#32292c",[[-15,-7],[-10,-12],[10,-12],[15,-7],[15,7],[9,12],[-10,11],[-15,6]]);
    shape(ctx,"#807065",[[-13,-7],[-9,-10],[9,-10],[13,-6],[13,6],[9,9],[-9,9],[-13,5]]);
    shape(ctx,"#100d17",[[-10,-6],[-7,-8],[8,-8],[11,-4],[11,5],[8,7],[-8,7],[-10,4]]);
    stroke(ctx,"#221616",1.3,[[-21,12],[-14,12],[-11,15],[-3,14]]);
    stroke(ctx,"#93755a",1.3,[[-18,-11],[-15,-15],[-7,-16]]);
    for (const [px,py] of [[-18,-12],[15,-13],[-17,13],[15,13]]) {
      ctx.fillStyle="#2a2026";
      ctx.fillRect(px-1,py-1,4,4);
      ctx.fillStyle="#ac886b";
      ctx.fillRect(px,py,2,2);
    }
    if (signal>.01 && age<0) {
      ctx.save();
      ctx.globalAlpha*=signal;
      shape(ctx,"#a15431",[[-13,-7],[-8,-10],[8,-10],[13,-6],[13,6],[8,9],[-8,9],[-13,5]]);
      shape(ctx,"#f07831",[[-10,-5],[-6,-8],[6,-8],[10,-5],[10,4],[6,7],[-6,7],[-10,4]]);
      shape(ctx,"#ffc450",[[-7,-4],[-4,-6],[5,-6],[8,-3],[8,3],[5,5],[-6,5],[-7,3]]);
      ctx.fillStyle="#fff0b0";
      ctx.fillRect(-5,-2,11,4);
      ctx.restore();
    }
    if (age>=0 && age<.10) {
      ctx.globalAlpha*=1-age/.10;
      shape(ctx,"#ffc778",[[-8,-5],[2,-4],[10,-1],[26,1],[9,4],[1,6],[-7,4]]);
      stroke(ctx,"#fff2c7",1.4,[[-5,0],[11,0],[21,1]]);
    }
    ctx.restore();
  }


  function flameNozzle(ctx,{z,lane,height,reveal,signal,jet},turn,lens) {
    const [x,y,s]=project(z,lane,height,turn,lens);
    ctx.save();
    ctx.globalAlpha*=reveal;
    if (lens) clipMineRidge(ctx,z,turn,lens,lane-.23,lane+.51);
    ctx.translate(x,y);
    ctx.scale(s,s);
    shape(ctx,"#22171d",[[-7,-9],[2,-16],[28,-21],[38,-14],[40,14],[30,22],[10,19],[-6,11]]);
    shape(ctx,"#684638",[[2,-13],[28,-18],[34,-12],[35,13],[27,18],[3,15],[-3,9],[-3,-7]]);
    shape(ctx,"#3d292e",[[4,6],[24,4],[33,-4],[35,12],[27,18],[3,15],[-3,9]]);
    stroke(ctx,"#a17a55",2,[[1,-11],[13,-13],[26,-16],[32,-12]]);
    for (const [px,py] of [[15,-11],[17,11],[29,-10],[30,10]]) {
      ctx.fillStyle="#221c24";
      ctx.fillRect(px-1,py-1,4,4);
      ctx.fillStyle="#b38866";
      ctx.fillRect(px,py,2,2);
    }
    shape(ctx,"#261d24",[[-9,-9],[-4,-13],[5,-13],[10,-7],[10,7],[5,13],[-5,12],[-9,7]]);
    shape(ctx,"#986749",[[-8,-7],[-4,-11],[3,-11],[7,-6],[8,6],[3,10],[-5,10],[-8,6]]);
    shape(ctx,"#1d1018",[[-6,-5],[-3,-8],[2,-8],[5,-4],[5,4],[2,8],[-4,7],[-6,4]]);
    if (signal>.01) {
      ctx.save();
      ctx.globalAlpha*=signal;
      shape(ctx,"#d02f28",[[-6,-5],[-3,-8],[2,-8],[5,-4],[5,4],[2,8],[-4,7],[-6,4]]);
      shape(ctx,"#fb4833",[[-6,-3],[-1,-5],[4,-3],[3,3],[-2,5],[-6,2]]);
      ctx.fillStyle=jet>.1 ? "#fff2a1" : "#ff8460";
      ctx.fillRect(-6,-2,7,4);
      ctx.fillRect(16,-12,7,2);
      ctx.fillRect(18,9,7,2);
      ctx.restore();
    }
    ctx.restore();
  }



  function drawCeilingRail(ctx,corner) {
    const near=Math.max(corner.room,-2.4);
    const far=Math.min(corner.room+57,22.2);
    if (far<=near) return;
    const elevation=207;
    const strip=(a,b,width,color)=>{
      const face=corner.surface([[a,-width,elevation],[a,width,elevation],
        [b,width,elevation],[b,-width,elevation]],.55);
      if (face.length>=3) shape(ctx,color,face);
    };
    for(let z=far;z>near;z-=1.45) {
      const start=Math.max(near,z-1.45);
      const depth=corner.depth(z,0);
      if (depth>21 || corner.depth(start,0)<.55 && depth<.55) continue;
      ctx.save();
      ctx.globalAlpha*=Math.max(0,Math.min(1,(21-depth)/5.5));
      strip(start,z,.107,"#2f3440");
      strip(start,z,.077,"#91a7af");
      strip(start,z,.047,"#eff8ee");
      ctx.restore();
    }
  }

  function ceilingRailPools(ctx,corner) {
    for(let z=Math.max(corner.room+.65,-.65);z<23;z+=2.35) {
      const depth=corner.depth(z,0);
      if (depth< -1.32 || depth>25) continue;
      const [x,y,s]=corner.at(z,0,151);
      const [floorX,floorY,fs]=corner.at(z,0,0);
      const strength=Math.max(.31,1-Math.max(0,depth-7)*.039);
      lightPool(ctx,x,y+22*s,175*s,164*s,.68*strength);
      lightPool(ctx,floorX,floorY+4*fs,191*fs,87*fs,.57*strength);
    }
  }

  function cornerDeadEnd(ctx,corner) {
    const z=corner.joint;
    if (z<-9.4 || z>22) return;
    const at=(d,h)=>corner.at(z+d,1.97,h);
    const surface=corner.surface([[z+1.8,1.97,4],[z+7.7,1.97,4],
      [z+7.7,1.97,162],[z+1.8,1.97,162]]);
    const panel=corner.surface([[z+2.02,1.965,10],[z+7.48,1.965,10],
      [z+7.48,1.965,154],[z+2.02,1.965,154]]);
    if (surface.length<3 || panel.length!==4) return;
    ctx.save();
    if (corner.yaw<.43) clipMineRidge(ctx,corner.depth(z+4.6,1.97),0,1,-2.35,2.35);
    shape(ctx,"#221c23",surface);
    shape(ctx,"#887469",panel);
    ctx.save();
    ctx.globalAlpha*=.48;
    gradeMineRock(ctx,rockSurfaces[0],[panel[3],panel[2],panel[1],panel[0]],Math.max(4,z+2),.95);
    ctx.restore();
    const rim=[at(2.07,15),at(2.07,152),at(7.43,152)];
    stroke(ctx,"#978275",Math.max(1,3.6*rim[1][2]),rim);
    stroke(ctx,"#382c32",Math.max(1,4.0*rim[1][2]),[at(7.41,151),at(7.41,10),at(2.06,10)]);
    stroke(ctx,"#211a20",Math.max(1,3.8*rim[1][2]),[at(4.16,153),at(4.78,113),at(4.24,91),at(5.10,57),at(5.43,13)]);
    stroke(ctx,"#2c2229",Math.max(1,2.1*rim[1][2]),[at(2.10,51),at(3.41,74),at(4.24,91),at(5.8,113),at(7.43,103)]);
    for (const [d,h] of [[2.34,141],[7.09,141],[2.34,23],[7.09,23]]) {
      const [x,y,s]=at(d,h);
      ctx.fillStyle="#2e252a";
      ctx.fillRect(x-3*s,y-3*s,7*s,7*s);
      ctx.fillStyle="#b49b84";
      ctx.fillRect(x-2*s,y-2*s,3*s,3*s);
    }
    ctx.restore();
  }

  function drawMine(ctx,time,travel,turn,lens,gap,arrowPorts,redFloorStart,corner) {
    base(ctx,"mine",time,turn);
    mineTunnel(ctx,travel,turn,lens,corner);
    const scenery=[];
    const first=Math.floor((travel-3.3-7.7)/mineFrameSpacing);
    const last=Math.ceil((travel+27-7.7)/mineFrameSpacing);
    for(let index=first;index<=last;index++) {
      const z=mineFrameDepth(index)-travel;
      if (z>=-3.3 && z<=27 && (!corner || z<corner.joint-1.6)) scenery.push({z,index});
    }
    for (const [distance,side,kind] of mineLandmarks) {
      const z=distance-travel;
      if (z>=-3.3 && z<=27) scenery.push({z,side,kind});
    }
    for (const port of arrowPorts) scenery.push({z:port.z,port});
    scenery.sort((a,b)=>b.z-a.z);
    for (const {z,side,kind,index,port} of scenery) {
      if (port) {
        if (port.flame) flameNozzle(ctx,port,turn,lens);
        else arrowPort(ctx,port,turn,lens);
      } else if (kind) mineProp(ctx,z,side,kind,turn,lens);
      else mineTimberSet(ctx,z,turn,lens,index,time,corner);
    }

    // Shadows, the trap and the runner are drawn by the caller above this pass.
    if (gap) drawMineGap(ctx,gap,turn,lens);
    floor(ctx,"mine",travel,turn,false,1,time,Infinity,lens,gap,redFloorStart,corner);
    if (corner) {
      cornerDeadEnd(ctx,corner);
      drawCeilingRail(ctx,corner);
    }
    if (gap) drawMineGapTrim(ctx,gap,turn,lens);
  }

  const mineDoorArch = [
    [-1.25,0],[-1.25,35],[-1.25,69],[-1.25,104],[-1.25,130],[-.91,153],[-.52,166],
    [0,171],[.52,166],[.91,153],[1.25,130],[1.25,104],[1.25,69],[1.25,35],[1.25,0]
  ];

  function drawMineDoor(ctx,z,{open,opensAt,stopsAt,portal=false},time,turn,lens,entryLamps) {
    const [center,floorY,scale]=project(z,0,0,turn,lens);
    const at=(lane,height)=>project(z,lane,height,turn,lens);
    const arch=mineDoorArch.map(([lane,height])=>at(lane,height));
    const surround=mineDoorArch.map(([lane,height])=>at(lane*1.21,height===0 ? -1 : height+Math.max(1,(height-108)*.39)));
    const shadowWall=[[-3,-3],[387,-3],[387,floorY+21],arch.at(-1),arch[0],[-3,floorY+21]];
    const edgeFade=crossbeamOpacity(z+1.6);
    ctx.save();
    ctx.globalAlpha*=edgeFade;
    if (portal) {
      ctx.globalAlpha*=Math.max(0,Math.min(1,(27-z)/5));
      clipMineRidge(ctx,z,turn,lens,-1.61,1.61);
    } else {
      ctx.save();
      ctx.beginPath();
      for (const outline of [shadowWall,arch]) {
        outline.forEach(([x,y],i)=>i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
        ctx.closePath();
      }
      ctx.clip("evenodd");
      ctx.fillStyle="#22191c";
      ctx.fillRect(0,0,384,216);
      const slab=160*scale;
      for (let row=-1;row<3;row++) {
        for (let col=-3;col<3;col++) {
          material(ctx,0,center+(col+(row&1)*.37)*slab,floorY-(row+1)*slab*.74,slab+1,slab*.74+1,.63,421+row*11+col);
        }
      }
      ctx.restore();
    }

    for (let i=0;i<arch.length-1;i++) {
      const course=[arch[i],surround[i],surround[i+1],arch[i+1]];
      shape(ctx,i%3===0 ? "#664638" : "#513832",course);
      materialFacet(ctx,0,course,.48,138+i*67);
      stroke(ctx,"#291b1c",Math.max(1,3*scale),[surround[i],arch[i]]);
      stroke(ctx,"#9c7351",Math.max(1,1.7*scale),[surround[i],surround[i+1]]);
    }
    stroke(ctx,"#2b1d1b",Math.max(2,7*scale),arch);
    stroke(ctx,"#6e4a36",Math.max(1,2*scale),[at(-1.25,1),at(1.25,1)]);

    const lift=open*180;
    const gate=(lane,height)=>at(lane,height+lift);
    ctx.save();
    ctx.beginPath();
    arch.forEach(([x,y],i)=>i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
    ctx.closePath();
    ctx.clip();
    for (let slab=0;slab<6;slab++) {
      const left=-1.29+.43*slab, right=left+.43;
      const panel=[gate(left,2),gate(left,175),gate(right,175),gate(right,2)];
      shape(ctx,slab%2 ? "#42434a" : "#505058",panel);
      materialFacet(ctx,0,panel,.22,709+slab*37);
      stroke(ctx,"#242027",Math.max(1,2.4*scale),[panel[0],panel[1]]);
      stroke(ctx,"#75717a",Math.max(1,1.3*scale),[gate(left+.023,2),gate(left+.023,175)]);
      for (let i=0;i<14;i++) {
        const seed=i*137+slab*431;
        const lane=left+.055+.30*hash(seed+9);
        const h=12+149*hash(seed);
        const nick=.025+hash(seed+33)*.15;
        stroke(ctx,i%3 ? "#373037" : "#825c4c",Math.max(1,(1+hash(seed+4))*scale),
          [gate(lane,h),gate(lane+nick,h+hash(seed+82)*5-2),gate(lane+nick*.55,h+4)]);
      }
    }
    for (const h of [13,64,124]) {
      shape(ctx,"#2b2830",[gate(-1.29,h-7),gate(-1.29,h+7),gate(1.29,h+7),gate(1.29,h-7)]);
      stroke(ctx,"#787671",Math.max(1,2*scale),[gate(-1.29,h+7),gate(1.29,h+7)]);
      stroke(ctx,"#1b171e",Math.max(1,2*scale),[gate(-1.29,h-7),gate(1.29,h-7)]);
      for (let i=0;i<9;i++) {
        const [x,y,s]=gate(-1.15+.2875*i,h);
        ctx.fillStyle=i%2 ? "#9b7866" : "#918984";
        ctx.fillRect(Math.round(x-2*s),Math.round(y-2*s),Math.max(1,Math.round(4*s)),Math.max(1,Math.round(4*s)));
      }
    }
    ctx.restore();

    for (const lane of [-1.04,1.04]) {
      const [x,y,s]=at(lane,141);
      const radius=14*s;
      if (lift+27<145) {
        stroke(ctx,"#1b171d",Math.max(2,7*s),[at(lane,27+lift),at(lane,141)]);
        for (let h=27+lift;h<140;h+=8) {
          const [cx,cy,cs]=at(lane,h);
          ctx.beginPath();
          ctx.ellipse(cx,cy,Math.max(1,(h%16>8?2.3:3.3)*cs),Math.max(1,4.7*cs),0,0,2*Math.PI);
          ctx.strokeStyle=h%16>8 ? "#716d71" : "#9c9184";
          ctx.lineWidth=Math.max(1,2*cs);
          ctx.stroke();
        }
      }
      ctx.fillStyle="#261e24";
      ctx.fillRect(Math.round(x-radius*1.14),Math.round(y-radius*.86),Math.ceil(radius*2.28),Math.ceil(radius*1.72));
      ctx.beginPath();
      ctx.arc(x,y,radius,0,2*Math.PI);
      ctx.fillStyle="#38343d";
      ctx.fill();
      ctx.strokeStyle="#8b796d";
      ctx.lineWidth=Math.max(1,2.2*s);
      ctx.stroke();
      for (let i=0;i<8;i++) {
        const angle=i*Math.PI/4+open*12;
        stroke(ctx,i%2 ? "#6e625d" : "#a18a77",Math.max(1,2.4*s),[
          [x+Math.cos(angle)*radius*.54,y+Math.sin(angle)*radius*.54],
          [x+Math.cos(angle)*radius*.89,y+Math.sin(angle)*radius*.89]]);
      }
      ctx.fillStyle="#bd936e";
      ctx.fillRect(Math.round(x-2.7*s),Math.round(y-2.7*s),Math.ceil(5.4*s),Math.ceil(5.4*s));
    }

    for (const {wall:[wx,wy,ws],anchor,lamp:[x,y,s],strength} of entryLamps) {
      ctx.save();
      ctx.globalAlpha*=Math.min(1,strength*1.35);
      const boltX=Math.round(wx);
      const boltY=Math.round(wy);
      ctx.fillStyle="#221d22";
      ctx.fillRect(boltX-3,boltY-6,7,13);
      ctx.fillStyle="#a08468";
      ctx.fillRect(boltX-1,boltY-4,2,2);
      ctx.fillRect(boltX-1,boltY+3,2,2);
      const arm=[[wx,wy],[(wx+anchor[0])*.5,anchor[1]-6*ws],anchor];
      stroke(ctx,"#22191d",Math.max(2,7*ws),arm);
      stroke(ctx,"#74645b",Math.max(1,2.4*ws),arm);
      drawHangingLantern(ctx,x,y-13*s,27*s,anchor);
      ctx.restore();
    }

    const liftDuration=stopsAt-opensAt;
    if (time>=opensAt && time<stopsAt+.76) {
      for (const [lane,delay] of [[-.96,.14],[.94,.37],[-.28,.77],[.76,1.18]]) {
        const age=time-opensAt-delay;
        if (age<=0 || age>=.82) continue;
        const [x,y,s]=at(lane+age*.10,Math.max(14,150-161*age*age));
        ctx.save();
        ctx.globalAlpha*=Math.sin(Math.PI*age/.82)*.36;
        ctx.translate(x,y);
        ctx.scale(s*(20+17*age),s*(22+43*age));
        const grit=ctx.createRadialGradient(0,0,0,0,0,1);
        grit.addColorStop(0,"#c49e73a2");
        grit.addColorStop(1,"#b58e6500");
        ctx.fillStyle=grit;
        ctx.fillRect(-1,-1,2,2);
        ctx.restore();
      }
      for (let i=0;i<90;i++) {
        const seed=i*809+117;
        const age=time-opensAt-liftDuration*hash(seed+8);
        if (age<0 || age>.88) continue;
        const startLane=(hash(seed+41)-.5)*2.65;
        const lane=startLane+(hash(seed+51)-.5)*age*.70;
        const height=148+30*hash(seed+33)-age*(31+27*hash(seed+14))-223*age*age;
        const [x,y,s]=at(lane,Math.max(1,height));
        const grit=i%7===0;
        ctx.save();
        ctx.globalAlpha*=Math.max(0,1-Math.max(0,(age-.38)/.50))*(.68+.30*hash(seed+71));
        if (grit) {
          const size=(2.7+2.6*hash(seed+59))*s;
          shape(ctx,"#b5a092",[[x-size,y],[x,y-size*.8],[x+size*.7,y-size*.23],[x+size*.42,y+size*.66]]);
          stroke(ctx,"#51434a",Math.max(1,s),[[x-size,y],[x+size*.42,y+size*.66]]);
        } else {
          ctx.fillStyle=i%3 ? "#bea17d" : "#edcc9d";
          ctx.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round(2*s)),Math.max(1,Math.round((1.5+3*age)*s)));
        }
        ctx.restore();
      }
    }
    ctx.restore();
  }

  function drawBase(ctx, section, time, travel, turn, reverse, shore) {
    const theme=section==="fire" ? "fire" : section==="water" || section==="rock" ? "water" : section==="chase" || section==="wall" ? "chase" : section==="rot" || section==="platform" ? "rot" : "mine";
    const watery=section==="rock" || section==="water";
    const bank=section==="rock" && shore<1 ? "rot" : theme;
    base(ctx,bank,time,turn);
    if (!watery && theme!=="rot" && theme!=="chase") {
      const p=palettes[theme];
      for (let i=0;i<16;i++) {
        const side=i%2?1:-1;
        const x=192+turn*24+side*(i*13+11);
        rockFace(ctx,x,30+hash(i*15)*15,38+hash(i*36)*18,55,p,i*49+12);
      }
    }
    floor(ctx,theme,travel,turn,watery,reverse?-1:1,time,shore,0);
    scenery(ctx,bank,travel,turn,time);
  }

  function draw(ctx,section,time,travel,turn=0,reverse=false,shore=Infinity,lens=0,gap,arrowPorts=[],redFloorStart,corner) {
    if ((section==="mine" || section==="guard" || corner) && tunnelAssetsReady && mineSet?.naturalWidth) {
      drawMine(ctx,time,travel,turn,lens,gap,arrowPorts,redFloorStart,corner);
    }
    else drawBase(ctx,section,time,travel,turn,reverse,shore);
  }

  if(atlas) {
    atlas.addEventListener("load",()=>{ rockCache=new WeakMap(); });
    atlas.src="assets/materials.png";
  }
  if(mineSet) mineSet.src="assets/mine-set.png";
  let tunnelAssetsReady=false;
  const ready=Promise.all([atlas,mineSet].map(image=>image?.decode().catch(()=>undefined))).then(()=>{
    tunnelAssetsReady=true;
  });
  window.Level3RunnerWorld={ draw, mineCorner, mineCornerPose, mineCornerTrack, drawMineDoor, mineEntranceLamps, mineLampSwing, mineLightAt, drawMineLighting, mineTexture, rollingLogMesh, project, mineLens, mineHorizon, mineRidge, clipMineRidge, mineRing, mineWallLane, tunnelTriangle, roofUv, crossbeamOpacity, rockFace, hash, plane, shape, material, materialFacet, palettes, ready };
  if (typeof window.requestIdleCallback === "function") {
    const themes=Object.values(palettes);
    let remaining=themes.length*16;
    const warmRocks=deadline=>{
      while(remaining>0 && deadline.timeRemaining()>1) {
        remaining--;
        rockSample(themes[Math.floor(remaining/16)],remaining%16);
      }
      if(remaining>0) window.requestIdleCallback(warmRocks);
    };
    window.requestIdleCallback(warmRocks);
  }
})();
