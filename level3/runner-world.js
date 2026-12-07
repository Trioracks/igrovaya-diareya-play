(function () {
  "use strict";

  const { poly, stroke } = window.Level3RunnerSprites;
  const palettes = {
    mine: { sky:["#100e17","#2a181e","#120e17"],floor:["#9c531f","#53291f","#bd722e","#633820"], stone:["#271e25","#3a2a2c","#4d3534","#644738","#795846","#ad7549"], light:"#ffa44c" },
    fire: { sky:["#210e19","#751c21","#310d17"],floor:["#932c25","#431721","#c5472a","#692324"],stone:["#341522","#502028","#69272b","#87372d","#b34e32","#e57139"],light:"#ff7540" },
    water: { sky:["#0d1022","#143658","#0c182d"],floor:["#23658e","#153959","#377ca4","#1f4a66"],stone:["#182135","#232b42","#263951","#314762","#425775","#6c83a0"],light:"#57c6f6" },
    rot: { sky:["#19252b","#455441","#829167"],floor:["#46563c","#303d34","#697b46","#384732"],stone:["#1a2a29","#293b35","#35483a","#475a43","#60764c","#8a9d57"],light:"#bce572" },
    chase: { sky:["#322826","#605642","#5f4933"],floor:["#8d6338","#483427","#aa8340","#654d31"],stone:["#322526","#463228","#5e4230","#7b5835","#95643e","#b77a48"],light:"#ffd078" }
  };
  const guardTiles={floor:["#c24232","#611b2a","#dc5640","#85282e"],stone:palettes.mine.stone};
  const atlas=typeof Image==="function" ? new Image() : null;
  const mineSet=typeof Image==="function" ? new Image() : null;
  const valleyCliffs=typeof Image==="function" ? new Image() : null;
  const valleyLanterns=typeof Image==="function" ? new Image() : null;
  const swampSky=typeof Image==="function" ? new Image() : null;
  const swampProps=typeof Image==="function" ? new Image() : null;
  const swampTrees=typeof Image==="function" ? new Image() : null;
  const redSwampSky=typeof Image==="function" ? new Image() : null;
  const redSwampProps=typeof Image==="function" ? new Image() : null;
  const redSwampTrees=typeof Image==="function" ? new Image() : null;
  const redSwampStone=typeof Image==="function" ? new Image() : null;
  const runnerFoot=1.42;
  const swampRoadWidth=1.52;
  const swampTileSize=2.35;
  const materialThemes={ mine:0, fire:2, water:3, rot:4, chase:4 };

  function hash(seed) {
    const n = Math.imul((seed | 0) ^ 0x9e3779b9, 0x85ebca6b);
    return ((n ^ n >>> 13) >>> 0) / 4294967296;
  }

  function shape(ctx, color, pts) {
    poly(ctx,color,pts.map(([x,y])=>[Math.round(x),Math.round(y)]));
  }

  function material(ctx,tile,x,y,w,h,opacity=1,seed=0,source=atlas) {
    if (!source?.naturalWidth || w<1 || h<1) return;
    const u=(tile%4)*128;
    const v=Math.floor(tile/4)*128;
    const margin=seed?14:0;
    const a=seed ? Math.floor(hash(seed)*margin) : 0;
    const b=seed ? Math.floor(hash(seed*67)*margin) : 0;
    ctx.save();
    ctx.globalAlpha*=opacity;
    ctx.drawImage(source,u+a,v+b,128-margin,128-margin,Math.round(x),Math.round(y),Math.ceil(w),Math.ceil(h));
    ctx.restore();
  }

  function materialFacet(ctx,tile,points,opacity,seed,source=atlas) {
    if (!source?.naturalWidth) return;
    const xs=points.map(point=>point[0]);
    const ys=points.map(point=>point[1]);
    const x=Math.min(...xs);
    const y=Math.min(...ys);
    ctx.save();
    ctx.beginPath();
    points.forEach(([px,py],i)=>i ? ctx.lineTo(px,py) :ctx.moveTo(px,py));
    ctx.closePath();
    ctx.clip();
    material(ctx,tile,x,y,Math.max(...xs)-x,Math.max(...ys)-y,opacity,seed,source);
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
    const section=lane ? outward*Math.cos(latitude) : outward;
    const depth=Math.max(1.8,cameraBack+section*Math.sin(longitude));
    const scale=focalLength/depth;
    const eyeY=221-cameraHeight*focalLength/cameraBack;
    return [lane ? 192+outward*Math.sin(latitude)*scale : 192,
      eyeY+(cameraHeight+radius-section*Math.cos(longitude))*scale,cameraBack/depth];
  }

  function project(z, lane = 0, height = 0, turn = 0, lens = 0) {
    const p = 1 / (1 + Math.max(-1,z) * .158);
    const vanishing = 1 - Math.min(1,p);
    const horizontal = lane * 113 * p;
    const x = 192 + (turn ? turn * 104 * vanishing ** .7 : 0) + horizontal;
    const edgeSlope = lane ? Math.min(3.2, lane * lane) * Math.sin(Math.PI * vanishing) * 5.5 : 0;
    const y = 221 - 160 * vanishing ** .75 + edgeSlope - height * p;
    if (!lens) return [x,y,p];
    const [sx,sy,scale]=minePoint(z,lane,height);
    return [x+(sx-x)*lens,y+(sy-y)*lens,p+(scale-p)*lens];
  }

  function fireProject(z,lane,height) {
    return project(z,lane,height,0,1);
  }


  const cornerCenter=6.1;

  const cornerTurnLength=16.25;
  const cornerTurnSamples=160;
  const cornerEasing=.24;
  // Ease the angular speed onto a broad arc. A tighter radius folds the inner wall back on itself.
  function cornerHeading(t) {
    const edge=cornerEasing;
    const u=Math.min(t,1-t)/edge;
    const eased=edge*u**3*(1-u*.5);
    const travel=t<edge ? eased : t>1-edge ? 1-edge-eased : t-edge*.5;
    return Math.PI/2*(travel/(1-edge));
  }
  // Integrate the heading along the path so both the position and the speed join the straights.
  const cornerTurnPoints=[[0,0]];
  for(let i=0;i<cornerTurnSamples;i++) {
    const yaw=cornerHeading((i+.5)/cornerTurnSamples);
    const [west,north]=cornerTurnPoints[i];
    const step=cornerTurnLength/cornerTurnSamples;
    cornerTurnPoints.push([west+Math.sin(yaw)*step,north+Math.cos(yaw)*step]);
  }
  const cornerAdvance=cornerTurnPoints.at(-1)[1];
  const cornerTurnStart=cornerCenter-cornerAdvance;
  const cornerNear=-2.65;
  const tileTransition=3.35;
  const tileBands=Array.from({length:9},(_,i)=>(i-4)*tileTransition/4);
  const platformWellFloor=-29;
  const stoneChecks={floor:["#b5b1aa","#28272b","#dad5cc","#403e44"],stone:palettes.mine.stone};


  function mineCornerPose(distance) {
    const t=Math.max(0,Math.min(1,(distance-cornerTurnStart)/cornerTurnLength));
    const sample=t*cornerTurnSamples;
    const index=Math.min(cornerTurnSamples-1,Math.floor(sample));
    const fraction=sample-index;
    const [west,north]=cornerTurnPoints[index];
    const [nextWest,nextNorth]=cornerTurnPoints[index+1];
    const exit=Math.max(0,distance-cornerTurnStart-cornerTurnLength);
    return {yaw:cornerHeading(t),x:-west-(nextWest-west)*fraction-exit,
      z:Math.min(cornerTurnStart,distance)+north+(nextNorth-north)*fraction,station:distance};
  }

  // Camera, floor, walls and roof use the same path and perpendicular cross sections.
  function mineCornerTrack(distance,lane,height) {
    const pose=mineCornerPose(cornerCenter+distance);
    const edge=lane*mineSphere.laneWidth;
    return [pose.x+Math.cos(pose.yaw)*edge,pose.z+Math.sin(pose.yaw)*edge,height];
  }

  function projectCornerPoint([depth,lane,height,...attributes]) {
    return [...project(depth,lane,height,0,1),...attributes];
  }

  function cornerSurface(points,near=cornerNear) {
    const clipped=[];
    for (let i=0;i<points.length;i++) {
      const current=points[i], next=points[(i+1)%points.length];
      if (current[0]>=near) clipped.push(current);
      if ((current[0]>=near)===(next[0]>=near)) continue;
      const t=(near-current[0])/(next[0]-current[0]);
      clipped.push(current.map((value,j)=>value+(next[j]-value)*t));
    }
    return clipped.map(projectCornerPoint);
  }

  function mineCorner(distance,origin,well) {
    const pose=mineCornerPose(distance);
    const c=Math.cos(pose.yaw), s=Math.sin(pose.yaw);
    const joint=cornerCenter-pose.station;
    const rings=new Map();
    const view=([z,lane,height,...attributes])=>{
      let ring=rings.get(z);
      if (!ring) {
        const ahead=mineCornerPose(distance+z);
        const east=ahead.x-pose.x, north=ahead.z-pose.z;
        const angle=ahead.yaw-pose.yaw;
        ring=[c*north-s*east,(c*east+s*north)/mineSphere.laneWidth,Math.sin(angle)*mineSphere.laneWidth,Math.cos(angle)];
        rings.set(z,ring);
      }
      return [ring[0]+lane*ring[2],ring[1]+lane*ring[3],height,...attributes];
    };
    const fade=Math.max(0,Math.min(1,(pose.yaw-.16)/1.13));
    const worldView=([x,z,height])=>{
      const east=x-pose.x, north=z-pose.z;
      return [c*north-s*east,(c*east+s*north)/mineSphere.laneWidth,height];
    };
    return {
      ...pose,joint,room:joint+2.5,well,oldFittings:1-fade*fade*(3-2*fade),travel:origin+pose.station,
      depth:(z,lane,height=0)=>view([z,lane,height])[0],
      at(z,lane,height=0,clip=false) {
        const [depth,side,lift]=view([z,lane,height]);
        if (clip && depth<cornerNear) return null;
        return project(Math.max(cornerNear,depth),side,lift,0,1);
      },
      view,
      surface:(vertices,near)=>cornerSurface(vertices.map(view),near),
      worldDepth:(x,z)=>worldView([x,z,0])[0],
      worldAt(x,z,height) {
        const [depth,lane,lift]=worldView([x,z,height]);
        return project(Math.max(cornerNear,depth),lane,lift,0,1);
      },
      worldSurface:vertices=>cornerSurface(vertices.map(worldView))
    };
  }

  function checkerBlend(distance) {
    const p=Math.max(0,Math.min(1,(distance+tileTransition)/(2*tileTransition)));
    return p*p*(3-2*p);
  }

  function checkerFloorColor(from,to,mix) {
    if (mix===0) return from;
    if (mix===1) return to;
    const a=Number.parseInt(from.slice(1),16), b=Number.parseInt(to.slice(1),16);
    const channels=[16,8,0].map(shift=>{
      const start=(a>>shift)&255, end=(b>>shift)&255;
      return Math.round(start+(end-start)*mix);
    });
    return `rgb(${channels.join(',')})`;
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

  function paintBounds(ctx) {
    const {a,b,c,d,e,f}=ctx.getTransform().inverse();
    const {width,height}=ctx.canvas;
    const x1=e+a*width, x2=e+c*height, x3=x1+c*height;
    const y1=f+b*width, y2=f+d*height, y3=y1+d*height;
    return {left:Math.min(e,x1,x2,x3)-1,right:Math.max(e,x1,x2,x3)+1,
      top:Math.min(f,y1,y2,y3)-1,bottom:Math.max(f,y1,y2,y3)+1};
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
    const well=corner?.well;
    const bounds=corner ? paintBounds(ctx) : null;
    const boundaries=corner ? [corner.joint,...tileBands.map(offset=>corner.room+offset),well?.near,well?.far] : [];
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
      for (const boundary of [redEdge,...boundaries]) {
        if (!(tileFront<boundary && boundary<tileBack)) continue;
        const index=spans.findIndex(([near,far])=>near<boundary && boundary<far);
        if (index>=0) {
          const [near,far]=spans[index];
          spans.splice(index,1,[boundary,far],[near,boundary]);
        }
      }
      for (const [near,far] of spans) {
      const middle=(near+far)*.5;
      if (well && middle>well.near && middle<well.far) {
        patch("#16121a",near,far,-1.52,1.52,platformWellFloor);
        for (const side of [-1,1]) {
          const x=1.52*side;
          const wall=corner.surface([[near,x,0],[far,x,0],[far,x,platformWellFloor],[near,x,platformWellFloor]]);
          if (wall.length>=3) shape(ctx,side<0 ? "#34303a" : "#26232b",wall);
          mineCurb(ctx,near,far,side,turn,lens,(i+offset)*71+side,corner);
        }
        continue;
      }
      const wet=watery && (leavingBank ? near>=waterEdge : far<=waterEdge);
      const rockTiles=watery && !wet ? palettes[leavingBank?"fire":"rot"] : near>=redEdge ? guardTiles : p;
      const mix=corner ? checkerBlend(middle-corner.room) : 0;
      const tiles=mix===1 ? stoneChecks : rockTiles;
      const colors=mix>0 && mix<1 ? rockTiles.floor.map((color,index)=>checkerFloorColor(color,stoneChecks.floor[index],mix)) : tiles.floor;
      if (wet) {
        patch(i>8 ? "#194b79" : "#205886",near,far,-1.7,1.7);
        for(let j=0;j<34;j++) {
          const seed=(i+offset)*1329+j*49;
          const z=near+(far-near)*hash(seed+33);
          const x=(hash(seed+174)-.5)*3.2;
          const [sx,sy,scale]=at(z,x,0);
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
          patch(colors[color],near,far,x,x+1.013);
          if (near<15 && (tiles===palettes.rot || tiles===palettes.chase)) {
            const corners=[project(near,x,0,turn),project(near,x+1.013,0,turn),project(far,x+1.013,0,turn),project(far,x,0,turn)];
            materialFacet(ctx,4,corners,color?.42:.67,row*71+lane*397+1);
          }
          if (near===tileFront) patch(colors[color+2],near,Math.min(far,near+.07),x,x+1.013);
          for(let j=0;j<(lens?11:24);j++) {
            const seed=(row*467)+(lane*33)+(j*61);
            const z=near+(far-near)*hash(seed+159), sxLane=x+.03+hash(seed+63)*.9;
            const point=corner ? corner.at(z,sxLane,0,true) : at(z,sxLane,0);
            if (!point) continue;
            const [sx,sy,scale]=point;
            if (scale < .19) continue;
            const left=Math.round(sx), top=Math.round(sy);
            const width=Math.ceil(scale*(1+hash(seed+12)*7)), height=Math.ceil(scale);
            if (bounds && (left+width<bounds.left || left>bounds.right || top+height<bounds.top || top>bounds.bottom)) continue;
            ctx.globalAlpha=.18+hash(seed)*.32;
            ctx.fillStyle=hash(seed+11)>.5 ? colors[color+2] : tiles.stone[1];
            ctx.fillRect(left,top,width,height);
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
    if (well && well.far>-.1 && well.far<horizon) {
      const wall=corner.surface([[well.far,-1.52,0],[well.far,1.52,0],
        [well.far,1.52,platformWellFloor],[well.far,-1.52,platformWellFloor]]);
      if (wall.length>=3) shape(ctx,"#38313a",wall);
      patch("#988b84",well.far,well.far+.09,-1.52,1.52);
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

  function scenery(ctx, theme, travel, turn, time, minDepth=-.5, maxDepth=Infinity, lens=0) {
    const p=palettes[theme];
    const outdoors=theme==="rot" || theme==="chase";
    const phase=((travel%3.8)+3.8)%3.8;
    const n=Math.floor(travel/3.8);
    for(let i=12;i>=0;i--) {
      const z=1+i*3.8-phase;
      if (z<minDepth || z>maxDepth) continue;
      const seed=n+i;
      for (const side of [-1,1]) {
        const [x,y,s]=project(z,side*(outdoors?1.84:1.88),0,turn,lens);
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
  // Includes the largest rock lane, centre shift and surface roughness.
  const tunnelLaneLimit=3;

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
    const mix=corner ? checkerBlend((near+far)*.5-corner.room) : 0;
    const index=Math.floor(hash(seed)*4);
    const rockTone=["#8a6758","#977463","#85635b","#a27d67"][index];
    const tileTone=["#5d5c66","#64636b","#53525c","#72717a"][index];
    const lit=mix===0 ? rockTone : mix===1 ? tileTone : checkerFloorColor(rockTone,tileTone,mix);
    const shade=mineGrade((near+far)/2);
    ctx.save();
    shape(ctx,checkerFloorColor("#34262d","#353640",mix),[footNear,footFar,d,a]);
    shape(ctx,checkerFloorColor("#433139","#464450",mix),[a,b,at(start,outer,0),footNear]);
    shape(ctx,lit,[a,b,c,d]);
    ctx.globalAlpha=.42-.26*mix;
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
  function readMinePixels(canvas) {
    const {width,height}=canvas;
    const ink=canvas.getContext("2d");
    try {
      return ink.getImageData(0,0,width,height);
    } catch (error) {
      if (error.name!=="SecurityError") throw error;
    }
    // Chromium can draw local image files but prevents their pixel readback.
    const data=new Uint8ClampedArray(width*height*4);
    for(let y=0;y<height;y++) {
      for(let x=0;x<width;x++) {
        const row=Math.floor((y+3*Math.sin(x*.17))/9);
        const grain=hash(x*199+y*107)*22;
        const warmth=hash(row*71+Math.floor((x+y*.3)/14)*179);
        const seam=(y+3*Math.sin(x*.17)+90)%9;
        const value=25+warmth*37+grain+(seam<1.1 ? -11 : seam<2.1 ? 17 : 0);
        const i=(y*width+x)*4;
        data[i]=value*1.52;
        data[i+1]=value*.98;
        data[i+2]=value*.85;
        data[i+3]=255;
      }
    }
    return {width,height,data};
  }

  function readWallMaterial(seed) {
    const source=rockSurfaces[Math.floor(hash(seed+179)*rockSurfaces.length)];
    if (!wallMaterials.has(source)) {
      const canvas=shadedMineTexture(source,1);
      wallMaterials.set(source,readMinePixels(canvas));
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
      roofMaterial=readMinePixels(canvas);
    }
    return roofMaterial;
  }

  function roofUv(band,fraction,z,travel) {
    const arc=roofArc[band]+(roofArc[band+1]-roofArc[band])*fraction;
    const distance=z+travel;
    return [.335*arc+.081*distance,.318*distance-.071*arc];
  }

  function mirroredTexel(value,size) {
    // Texture coordinates already on the first tile need no wrapping.
    if (value>=0 && value<1) return Math.min(size-1,(value*size)|0);
    const period=value-2*Math.floor(value*.5);
    return Math.min(size-1,(size*(period<=1?period:2-period))|0);
  }

  function tiledTexel(value,size) {
    return ((value-Math.floor(value))*size)|0;
  }

  function tunnelTriangle(target,a,b,c,texture,overlay) {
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
    const {data,width,height,repeat}=texture;
    const axStep=-wx-vx;
    const inverseA=axStep && 1/axStep;
    const inverseB=wx && 1/wx;
    const inverseC=vx && 1/vx;
    const dx=minX+.5-ax, span=maxX-minX;
    // Barycentric weights are linear across each row. Leave a margin at edges
    // and keep the original incremental weights for the final pixel tests.
    const stepError=Number.EPSILON*1024; // Covers rounding from incremental weights across 384 pixels.
    const weightRange=1+span*(Math.abs(wx)+Math.abs(vx));
    for(let y=minY;y<=maxY;y++) {
      const dy=y+.5-ay;
      let wb=wx*dx+wy*dy, wc=vx*dx+vy*dy;
      const edgeMargin=stepError*(weightRange+Math.abs(wb)+Math.abs(wc));
      const aEdge=(wb+wc-1-edgeMargin)*inverseA;
      const bEdge=(-wb-edgeMargin)*inverseB;
      const cEdge=(-wc-edgeMargin)*inverseC;
      const first=Math.ceil(Math.max(0,inverseA>0?aEdge:0,inverseB>0?bEdge:0,inverseC>0?cEdge:0));
      const last=Math.floor(Math.min(span,inverseA<0?aEdge:span,inverseB<0?bEdge:span,inverseC<0?cEdge:span));
      if (first>last) continue;
      for(let x=0;x<first;x++) {
        wb+=wx;
        wc+=vx;
      }
      let index=y*mineWidth+minX+first;
      for(let x=first;x<=last;x++,index++,wb+=wx,wc+=vx) {
        const wa=1-wb-wc;
        if (wa<0 || wb<0 || wc<0) continue;
        const pa=wa*az, pb=wb*bz, pc=wc*cz;
        const q=pa+pb+pc;
        if (q<=depth[index]) continue;
        depth[index]=q;
        const u=(pa*au+pb*bu+pc*cu)/q;
        const v=(pa*av+pb*bv+pc*cv)/q;
        const tx=repeat ? tiledTexel(u,width) : mirroredTexel(u,width);
        const ty=repeat ? tiledTexel(v,height) : mirroredTexel(v,height);
        const light=(pa*al+pb*bl+pc*cl)/q;
        const from=(ty*width+tx)*4, to=index*4;
        color[to]=data[from]*light;
        color[to+1]=data[from+1]*light;
        color[to+2]=data[from+2]*light;
        if (overlay) {
          const mix=(pa*a[9]+pb*b[9]+pc*c[9])/q;
          const u=(pa*a[6]+pb*b[6]+pc*c[6])/q;
          const v=(pa*a[7]+pb*b[7]+pc*c[7])/q;
          const shade=(pa*a[8]+pb*b[8]+pc*c[8])/q;
          const index=(tiledTexel(v,overlay.height)*overlay.width+tiledTexel(u,overlay.width))*4;
          for(let channel=0;channel<3;channel++) {
            color[to+channel]=color[to+channel]*(1-mix)+overlay.data[index+channel]*shade*mix;
          }
        }
        color[to+3]=255;
      }
    }
  }


  const tiledBore=[
    [-1.89,-7],[-2.00,48],[-2.00,102],[-2.00,155],[-1.90,198],[-1.08,211],
    [0,212],[1.08,211],[1.90,198],[2.00,155],[2.00,102],[2.00,48],[1.89,-7]
  ];
  let checkWall, tiledRoof, roofLights;
  function corridorTexture(ceiling, fixtures=false) {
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
        const tile=stone+fleck+scuff;
        const fixture=Math.min(Math.abs(y-34),Math.abs(y-81));
        const edge=Math.abs(x-48);
        if (fixtures && fixture<8 && edge<13) {
          const lit=fixture<4 && edge<9;
          const rim=fixture===6 || edge===11;
          data[offset]=lit ? 242 : rim ? 91 : 39;
          data[offset+1]=lit ? 221 : rim ? 85 : 35;
          data[offset+2]=lit ? 190 : rim ? 87 : 42;
        } else {
          data[offset]=tile;
          data[offset+1]=tile+2;
          data[offset+2]=tile+7;
        }
        data[offset+3]=255;
      }
    }
    return {width,height,data,repeat:true};
  }

  function tunnelRows(near,far,nearDepth,corner) {
    const span=far.z-near.z;
    const firstV=Math.max(0,(nearDepth-near.z)/span);
    const slices=[.25,.5,.75,1];
    if (corner) {
      for (const boundary of [corner.joint,...tileBands.map(offset=>corner.room+offset)]) {
        const v=(boundary-near.z)/span;
        if (v>firstV && v<1) slices.push(v);
      }
    }
    const rows=[firstV,...slices.sort((a,b)=>a-b).filter(v=>v>firstV)];
    return rows.map((v,i)=>{
      const z=near.z+span*v;
      const shapeMix=corner ? checkerBlend(z-corner.room) : 0;
      const middleMix=corner && i>0 ? checkerBlend(near.z+span*(rows[i-1]+v)*.5-corner.room) : 0;
      const mode=middleMix===0 ? 0 : middleMix===1 ? 2 : 1;
      return {v,z,shapeMix,grade:mineGrade(z),mode};
    });
  }

  function paintTunnelFace(target,near,far,rows,band,turn,lens,travel,seed,corner) {
    const roof=band>=3 && band<=8 && atlas?.naturalWidth;
    const rockTexture=roof ? readRoofMaterial() : readWallMaterial(seed);
    const angle=Math.PI*band/(mineBore.length-2);
    const rockLight=roof ? .69-.11*Math.sin(angle) : .76-.18*Math.sin(angle)+hash(seed)*.09;
    function row({v,z,shapeMix,grade},mode) {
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
        const point=corner ? corner.view([z,lane,height]) : project(z,lane,height,turn,lens);
        const rock=[...(roof ? roofUv(band,u,z,travel) : [u,v]),grade*rockLight];
        if (mode===0) return [...point,...rock];
        const tile=[(z-corner.room)/6.45+(band>=9?.5:0),roof ? lane*.47+.6 : height/105,
          Math.max(.47,grade)*(roof ? .78 : .84+.12*Math.max(0,height)/210)];
        return mode===2 ? [...point,...tile] : [...point,...rock,...tile,shapeMix];
      });
    }
    function projected(points) {
      return points.map(point=>point[0]>=cornerNear ? projectCornerPoint(point) : null);
    }
    let previous;
    for(let r=1;r<rows.length;r++) {
      const {mode}=rows[r];
      const tileTexture=mode && (band===5 || band===6 ? roofLights ??=corridorTexture(true,true)
        : roof ? tiledRoof ??=corridorTexture(true) : checkWall ??=corridorTexture(false));
      const texture=mode===2 ? tileTexture : rockTexture;
      const left=previous && previous.mode===mode ? previous.points : row(rows[r-1],mode);
      const right=row(rows[r],mode);
      const leftScreen=corner && (left===previous?.points ? previous.screen : projected(left));
      const rightScreen=corner && projected(right);
      for(let column=0;column<2;column++) {
        const a=left[column], b=left[column+1], c=right[column+1], d=right[column];
        if (corner) {
          const aScreen=leftScreen[column], bScreen=leftScreen[column+1];
          const cScreen=rightScreen[column+1], dScreen=rightScreen[column];
          const overlay=mode===1 && tileTexture;
          paintCornerTriangle(target,a,b,d,aScreen,bScreen,dScreen,texture,overlay);
          paintCornerTriangle(target,b,c,d,bScreen,cScreen,dScreen,texture,overlay);
        } else {
          tunnelTriangle(target,a,b,d,texture);
          tunnelTriangle(target,b,c,d,texture);
        }
      }
      previous={mode,points:right,screen:rightScreen};
    }
  }

  function paintCornerTriangle(target,a,b,c,aScreen,bScreen,cScreen,texture,overlay) {
    if (aScreen && bScreen && cScreen) {
      tunnelTriangle(target,aScreen,bScreen,cScreen,texture,overlay);
    } else if (aScreen || bScreen || cScreen) {
      const polygon=cornerSurface([a,b,c]);
      for (let i=1;i<polygon.length-1;i++) tunnelTriangle(target,polygon[0],polygon[i],polygon[i+1],texture,overlay);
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
        const rows=tunnelRows(ring,far,Math.max(near,ring.z),corner);
        // Camera depth is linear across each row. When both sides of every
        // row are behind the near plane, clipping would discard the whole ring.
        const behind=corner && rows.every(({z})=>corner.depth(z,-tunnelLaneLimit)<cornerNear
          && corner.depth(z,tunnelLaneLimit)<cornerNear);
        if (!behind) {
          for(let band=0;band<mineBore.length-1;band++) {
            const seed=i*337+band*97+11;
            paintTunnelFace(tunnelLayer,ring,far,rows,band,turn,lens,travel,seed,corner);
          }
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
    if (corner) checkerLightPools(ink,corner);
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



  function checkerLightPools(ctx,corner) {
    const spacing=6.45;
    const index=Math.max(0,Math.floor((-7-corner.room)/spacing));
    for(let z=corner.room+(index+.5)*spacing;z<24;z+=spacing) {
      const depth=corner.depth(z,0);
      if (depth< -6 || depth>25) continue;
      const strength=checkerBlend(z-corner.room)*Math.min(1,(depth+6)/3,(25-depth)/6);
      for (const lane of [-.52,.52]) {
        const [x,y,s]=corner.at(z,lane,166);
        const [floorX,floorY,fs]=corner.at(z,lane,0);
        lightPool(ctx,x,y,138*s,180*s,.58*strength);
        lightPool(ctx,floorX,floorY,133*fs,78*fs,.45*strength);
      }
    }
  }

  function cornerDeadEnd(ctx,corner) {
    const z=cornerCenter+1.55;
    const rightShift=1.04;
    const depth=corner.worldDepth(.65+rightShift,z);
    if (depth>16 || corner.yaw>=1.25) return;
    const surfaceAt=vertices=>corner.worldSurface(vertices.map(([x,depth,height])=>[x+rightShift,depth,height]));
    const face=(left,right,base,top)=>surfaceAt([[left,z,base],[right,z,base],[right,z,top],[left,z,top]]);
    const at=(x,h)=>corner.worldAt(x+rightShift,z,h);
    const left=-2.56, right=3.63;
    const arch=[[-2.56,1],[right,1],[right,130],[2.91,156],[1.68,176],[-.55,177],[-1.88,159],[left,132]];
    const surface=surfaceAt(arch.map(([x,h])=>[x,z,h]));
    if (surface.length<3 || surface.every(([x])=>x>384)) return;
    ctx.save();
    const fade=Math.max(0,Math.min(1,(1.25-corner.yaw)/.25));
    const visibility=Math.min(1,(16-depth)/3)*fade*fade*(3-2*fade);
    ctx.globalAlpha*=visibility;
    const sill=surfaceAt([[left,z-.55,0],[right,z-.55,0],[right,z,5],[left,z,5]]);
    const reveal=surfaceAt([[left,z-.44,1],[left,z,1],[left,z,132],[left,z-.44,128]]);
    if (sill.length>=3) shape(ctx,"#21191d",sill);
    if (reveal.length>=3) shape(ctx,"#352a2b",reveal);
    shape(ctx,"#1b141a",surface);
    ctx.clip();
    const courses=[6,32,63,94,123,150,179];
    const tones=["#56413b","#604840","#735548","#634b44","#483739"];
    for(let row=0;row<courses.length-1;row++) {
      const joints=row%2 ? [-2.56,-1.80,-.38,1.08,2.58,3.63] : [-2.56,-1.14,.20,1.83,3.01,3.63];
      const lo=courses[row]+1.8, hi=courses[row+1]-1.5;
      for(let col=0;col<joints.length-1;col++) {
        const n=row*359+col*173;
        const a=joints[col]+.052, b=joints[col+1]-.055;
        const skew=(hash(n+23)-.5)*.11;
        const stone=[[a+.065,lo],[a+skew,hi-5],[a+.09,hi],
          [b-.12,hi-1+hash(n+72)*4],[b,hi-6],[b-.066,lo+2]];
        const outline=surfaceAt(stone.map(([x,h])=>[x,z,h]));
        if(outline.length<3 || outline.every(([x])=>x>384)) continue;
        shape(ctx,tones[Math.floor(hash(n+19)*tones.length)],outline);
        const texture=face(a,b,lo,hi);
        ctx.save();
        ctx.clip();
        ctx.globalAlpha*=.51;
        if (texture.length===4) gradeMineRock(ctx,rockSurfaces[(row+col)%rockSurfaces.length],
          [texture[3],texture[2],texture[1],texture[0]],Math.max(0,depth),.86);
        ctx.restore();
        const edge=stone.slice(1,4).map(([x,h])=>at(x,h-1.3));
        stroke(ctx,row<2 ? "#76574a" : "#947362",Math.max(.7,edge[1][2]*1.65),edge);
        if (hash(n+64)>.52) {
          const x=(a+b)*.5;
          stroke(ctx,"#342128",Math.max(.7,edge[1][2]*1.37),[at(x-.23,hi-7),at(x+.14,hi-11),at(x+.11,lo+7)]);
        }
      }
    }
    const archEdge=arch.slice(2).map(([x,h])=>at(x,h-2));
    stroke(ctx,"#8c6b59",Math.max(1,archEdge[2][2]*3.2),archEdge);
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

  function swampTrack(travel,reverse=false) {
    const direction=reverse ? -1 : 1;
    const origin=travel+(reverse ? 2*runnerFoot : 0);
    return {direction,worldAt:z=>origin+direction*z,depthAt:z=>direction*(z-origin)};
  }

  function swampBankClip(ctx,side,turn,lens) {
    const shoulder=side*(swampRoadWidth+.13);
    const rim=Array.from({length:26},(_,i)=>project(-.8+(mineRidge(shoulder)+.8)*i/25,shoulder,0,turn,lens));
    const outer=side<0 ? -4 : 388;
    ctx.beginPath();
    ctx.moveTo(outer,240);
    for (const [x,y] of rim) ctx.lineTo(x,y);
    ctx.lineTo(rim.at(-1)[0],-2);
    ctx.lineTo(outer,-2);
    ctx.closePath();
    ctx.clip();
  }

  const swampPalettes={
    moss:{grade:["#849267","#5f6b49","#39493b"],curb:"#25392e",light:"#87985d",dark:"#3e5b3e",
      mist:"#526846",edgeLight:"#90a8779c",edgeDark:"#92a07370",ripples:["#43856b80","#83af6570"]},
    cinder:{grade:["#a13e43","#6e2738","#431b2c"],curb:"#351424",light:"#b74948",dark:"#64273a",
      mist:"#84333f",edgeLight:"#e97c609c",edgeDark:"#cb5e5770",ripples:["#a348625e","#e6615270"]}
  };

  function drawSwampSky(ctx,time,turn,scorched=false) {
    const picture=scorched && redSwampSky?.naturalWidth ? redSwampSky : swampSky;
    if (picture?.naturalWidth) ctx.drawImage(picture,0,0);
    else base(ctx,"rot",time,turn);
  }

  const swampPropWidths=[72,102,105,125];
  const swampPropHeights=[64,82,66,100];

  function swampTreesOnBank(items,track,side,turn,lens,minDepth,far,scorched) {
    if (!swampTrees?.naturalWidth) return;
    const spacing=7.8;
    const worldSide=side*track.direction;
    const offset=worldSide<0 ? 1.25 : 5.12;
    const a=track.worldAt(minDepth), b=track.worldAt(far);
    const first=Math.ceil((Math.min(a,b)-offset-.65)/spacing);
    const last=Math.floor((Math.max(a,b)-offset+.65)/spacing);
    for(let row=first;row<=last;row++) {
      const seed=row*37+worldSide*71;
      const z=track.depthAt(row*spacing+offset+(hash(seed*121)-.5)*1.3);
      const opacity=Math.max(0,Math.min(1,(far-z)/3,(z-minDepth)/1.15));
      if (!opacity) continue;
      const lane=side*(2.45+hash(seed*87)*.41);
      const [x,y,scale]=project(z,lane,-4,turn,lens);
      const h=Math.round((192+hash(seed*117)*33)*scale);
      const w=Math.round(h*.88);
      const [edge]=project(z,side*(swampRoadWidth+.28),0,turn,lens);
      const center=side<0 ? Math.min(x,edge-.47*w) : Math.max(x,edge+.47*w);
      const sourceX=(hash(seed)>.45 ? 1 : 0)*176;
      const sprite=scorched && redSwampTrees?.naturalWidth ? redSwampTrees : swampTrees;
      items.push({sprite,sourceX,sw:176,sh:200,reflectTop:96,z,
        x:Math.round(center),y:Math.round(y),w,h,opacity});
    }
  }

  function swampScenery(ctx,track,turn,time,lens,minDepth,scorched=false) {
    const far=13;
    if (minDepth>=far) return;
    const step=3.45;
    const a=track.worldAt(minDepth), b=track.worldAt(far);
    const first=Math.ceil((Math.min(a,b)-.85)/step), last=Math.floor((Math.max(a,b)+.85)/step);
    const start=track.direction===1 ? last : first, end=track.direction===1 ? first : last;
    const sprite=scorched && redSwampProps?.naturalWidth ? redSwampProps : swampProps;
    const {ripples}=scorched ? swampPalettes.cinder : swampPalettes.moss;
    for(const side of [-1,1]) {
      ctx.save();
      swampBankClip(ctx,side,turn,lens);
      const bankOpacity=ctx.globalAlpha;
      const worldSide=side*track.direction;
      const items=[];
      for(let row=start;track.direction*(row-end)>=0;row-=track.direction) {
        const seed=row*37+worldSide*71;
        const z=track.depthAt(row*step+(hash(seed*31)-.5)*1.7);
        const opacity=Math.max(0,Math.min(1,(far-z)/3,(z-minDepth)/1.2));
        if (!opacity) continue;
        for(let i=0;i<3;i++) {
          const lane=side*(1.9+i*.53+hash(seed*103+i)*.44);
          const [x,y,scale]=project(z,lane,-4,turn,lens);
          const wave=(time*.9+hash(seed*71+i))%1;
          const width=(11+22*hash(seed*5+i))*scale*(.78+.22*wave);
          ctx.fillStyle=ripples[i===1 ? 1 : 0];
          ctx.globalAlpha=bankOpacity*opacity*(1-.65*wave);
          ctx.fillRect(Math.round(x-width/2),Math.round(y+wave*3),Math.round(width),1);
        }
        const index=Math.floor(hash(seed)*swampPropWidths.length);
        const lane=side*(2.22+hash(seed*37)*.56+(index===3 ? .38 : 0));
        const [x,y,scale]=project(z,lane,-3,turn,lens);
        const size=scale*(.84+hash(seed*53)*.28);
        const w=Math.round(swampPropWidths[index]*size);
        const h=Math.round(swampPropHeights[index]*size);
        const [edge]=project(z,side*(swampRoadWidth+.2),0,turn,lens);
        const center=side<0 ? Math.min(x,edge-w/2) : Math.max(x,edge+w/2);
        if (swampProps?.naturalWidth) items.push({sprite,sourceX:index*144,sw:144,sh:126,reflectTop:0,z,
          x:Math.round(center),y:Math.round(y),w,h,opacity});
      }
      swampTreesOnBank(items,track,side,turn,lens,minDepth,far,scorched);
      items.sort((a,b)=>b.z-a.z);
      for(const {sprite,sourceX,sw,sh,reflectTop,x,y,w,h,opacity} of items) {
        ctx.save();
        ctx.translate(x,y);
        ctx.scale(side,-1);
        ctx.globalAlpha=bankOpacity*opacity*.23;
        const reflectionH=Math.round(h*.28*(sh-reflectTop)/sh);
        ctx.drawImage(sprite,sourceX,reflectTop,sw,sh-reflectTop,-Math.round(w/2),-reflectionH,w,reflectionH);
        ctx.restore();
      }
      for(const {sprite,sourceX,sw,sh,x,y,w,h,opacity} of items) {
        ctx.save();
        ctx.translate(x,y);
        ctx.scale(side,1);
        ctx.globalAlpha=bankOpacity*opacity;
        ctx.drawImage(sprite,sourceX,0,sw,sh,-Math.round(w/2),-h,w,h);
        ctx.restore();
      }
      ctx.restore();
    }
  }

  function swampRoad(ctx,track,turn,lens,near,gap,scorched=false) {
    const width=swampRoadWidth;
    const palette=scorched ? swampPalettes.cinder : swampPalettes.moss;
    const stone=scorched && redSwampStone?.naturalWidth ? redSwampStone : atlas;
    const stoneTile=stone===redSwampStone ? 0 : 4;
    const at=(z,lane,height=0)=>project(z,lane,height,turn,lens);
    const stop=lane=>mineRidge(lane)+(1-lens)*24;
    const cross=(z,a,b)=>Array.from({length:11},(_,i)=>{
      const lane=a+(b-a)*i/10;
      return at(Math.min(z,stop(lane)),lane);
    });
    const ribbon=(a,b,color,from=near,to=Infinity)=>{
      const edge=lane=>Array.from({length:24},(_,i)=>at(from+(Math.min(to,stop(lane))-from)*i/23,lane));
      if (from>=Math.min(stop(a),stop(b),to)) return;
      shape(ctx,color,[...edge(a),...cross(to,a,b),...edge(b).reverse()]);
    };
    if (near>=stop(0)) return;
    const grade=ctx.createLinearGradient(0,at(stop(0),0)[1]-.1,0,at(near,0)[1]+.1);
    grade.addColorStop(0,palette.grade[0]);
    grade.addColorStop(.31,palette.grade[1]);
    grade.addColorStop(1,palette.grade[2]);
    const paving=(from,to)=>{
      ribbon(-width,width,grade,from,to);
      for (const side of [-1,1]) ribbon(side*width,side*(width+.17),palette.curb,from,to);
    };
    if (gap) {
      paving(near,gap.near);
      paving(Math.max(near,gap.far),Infinity);
    } else paving(near,Infinity);
    const a=track.worldAt(near), b=track.worldAt(stop(0));
    const last=Math.floor(Math.max(a,b)/swampTileSize);
    for(let row=Math.floor(Math.min(a,b)/swampTileSize);row<=last;row++) {
      const head=track.depthAt(row*swampTileSize), tail=track.depthAt((row+1)*swampTileSize);
      const lo=Math.max(near,Math.min(head,tail)), hi=Math.max(head,tail);
      const bands=gap ? [[lo,Math.min(hi,gap.near)],[Math.max(lo,gap.far),hi]] : [[lo,hi]];
      for(const [start,end] of bands) for(let col=0;col<3;col++) {
        const left=-width+col*width*2/3, right=left+width*2/3;
        const farLeft=Math.min(end,stop(left)), farRight=Math.min(end,stop(right));
        if(Math.min(farLeft,farRight)<=start) continue;
        const worldCol=track.direction===1 ? col : 2-col;
        const pale=(row+worldCol)%2===0;
        const corners=[at(start,left),at(start,right),at(farRight,right),at(farLeft,left)];
        const mist=Math.max(0,Math.min(.66,(start-3)/12));
        shape(ctx,checkerFloorColor(pale ? palette.light : palette.dark,palette.mist,mist),corners);
        if(start<7.8) materialFacet(ctx,stoneTile,corners,pale ? .19 : .15,row*17+worldCol*79,stone);
        stroke(ctx,pale ? palette.edgeLight : palette.edgeDark,.72,[corners[3],corners[0],corners[1]]);
      }
    }
  }

  function swampRavine(ctx,time,turn,lens,gap) {
    const at=(z,lane,height=0)=>project(z,lane,height,turn,lens);
    const near=Math.max(-.18,gap.near), far=Math.min(gap.far,mineRidge(0));
    if(far<=near) return;
    const lanes=[-1.72,-1.47,-1.04,-.52,0,.52,1.04,1.47,1.72];
    const lips=(z,height)=>lanes.map(lane=>at(z,lane,height));
    const front=lips(near,0), back=lips(far,0), lower=lips(far,-59);
    ctx.save();
    ctx.beginPath();
    [...front,...back.toReversed()].forEach(([x,y],i)=>i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
    ctx.closePath();
    ctx.clip();
    ctx.fillStyle="#101b1e";
    ctx.fillRect(0,0,384,216);
    for(let i=0;i<lanes.length-1;i++) {
      const wall=[back[i],back[i+1],lower[i+1],lower[i]];
      shape(ctx,i%2 ? "#344138" : "#253231",wall);
      materialFacet(ctx,4,wall,.26,413+i*59);
      stroke(ctx,"#8b9b66",Math.max(1,2*back[i][2]),[back[i],back[i+1]]);
    }
    for(let i=0;i<16;i++) {
      const lane=(hash(i*79)-.5)*3.1;
      const depth=near+(far-near)*hash(i*331+3);
      const [x,y,s]=at(depth,lane,-39-Math.sin(time*5+i)*2);
      stroke(ctx,i%3 ? "#314d31" : "#688345",1,[[x-s*11,y],[x,y-s],[x+s*7,y]]);
    }
    ctx.restore();
    if(gap.near>-.18) stroke(ctx,"#7f955e",1.4,front);
  }

  function drawSwamp(ctx,time,travel,turn,lens,gap,reverse) {
    const track=swampTrack(travel,reverse);
    drawSwampSky(ctx,time,turn,reverse);
    swampRoad(ctx,track,turn,lens,-.18,gap,reverse);
    if(gap) swampRavine(ctx,time,turn,lens,gap);
    swampScenery(ctx,track,turn,time,lens,-1,reverse);
  }

  function drawRiverExit(ctx,time,travel,turn,gap,lens) {
    const reveal=Math.max(0,Math.min(1,(15.5-gap.near)/6));
    const near=Math.max(-.1,gap.near);
    const far=Math.max(-.1,gap.far);
    const at=(z,lane,height=0)=>project(z,lane,height,turn,lens);
    const track=swampTrack(travel);
    base(ctx,"water",time,turn);
    ctx.save();
    ctx.globalAlpha*=reveal;
    drawSwampSky(ctx,time,turn);
    ctx.restore();

    if (far>near) {
      const ledge=Array.from({length:13},(_,i)=>-1.69+i*3.38/12);
      const top=ledge.map(lane=>at(far,lane,0));
      const bottom=ledge.map((lane,i)=>at(far-.23,lane*.95,-31-hash(i*351)*10));
      const wall=[...top,...bottom.toReversed()];
      shape(ctx,"#293c32",wall);
      materialFacet(ctx,4,wall,.38,271);
      stroke(ctx,"#91a2658c",1.3,top);
      for (let i=1;i<ledge.length-1;i+=2) {
        const lane=ledge[i];
        stroke(ctx,"#142e27a8",1,[at(far,lane,-7),
          at(far-.04,lane-.08,-18),at(far-.18,lane+.041,-25-hash(i*97)*8)]);
      }
    }

    if (gap.near>-.6) {
      const [x,y,scale]=at(near+.62,0,-34);
      lightPool(ctx,x,y,119*scale,24*scale,.52,"107,172,174");
      for (let i=0;i<18;i++) {
        const lane=(hash(i*171+2)-.5)*3.9;
        const fall=(time*(1.2+hash(i*71))+hash(i*89))%1;
        const [px,py,s]=at(near+.17+fall*.8,lane,-14-41*fall);
        const alpha=(1-fall)*.56;
        ctx.fillStyle=i%4 ? `rgba(106,180,185,${alpha})` : `rgba(181,224,205,${alpha})`;
        ctx.fillRect(Math.round(px),Math.round(py),Math.max(1,Math.round((1+i%3)*s)),1);
      }
    }

    swampRoad(ctx,track,turn,lens,far);
    if (gap.near>-.1) {
      const cross=Array.from({length:16},(_,i)=>-1.72+i*3.44/15);
      const lip=cross.map((lane,i)=>at(gap.near-.07+.08*Math.sin(time*11+i*.84),lane,0));
      const surface=ctx.createLinearGradient(0,lip[7][1],0,224);
      surface.addColorStop(0,"#438386");
      surface.addColorStop(.24,"#295e72");
      surface.addColorStop(1,"#16465e");
      shape(ctx,surface,[at(-.68,-1.77),...lip,at(-.68,1.77)]);
      ctx.save();
      ctx.lineWidth=1;
      ctx.globalAlpha=.6;
      for(let i=0;i<46;i++) {
        const seed=i*79+3;
        const z=-.4+(gap.near+.4)*hash(seed);
        const lane=(hash(seed*191)-.5)*3.22;
        const [x,y,s]=at(z,lane,0);
        const span=(3+hash(seed*313)*19)*s;
        const drift=Math.sin(time*5+i)*s*3;
        stroke(ctx,i%4 ? "#619aab" : "#abcfca",1,[[x-span+drift,y],[x+drift,y-s],[x+span*.57+drift,y]]);
      }
      ctx.restore();
      stroke(ctx,"#81bab9a0",2.4,lip);
      for(let i=0;i<cross.length-2;i+=3) stroke(ctx,"#cce8d9",1.1,lip.slice(i,i+3));
      for (let i=0;i<23;i++) {
        const lane=(hash(i*61+9)-.5)*3.47;
        const step=(time*(2+hash(i*351))+i*.06)%1;
        const [x,y,s]=at(gap.near-.42+step*.60,lane,3+Math.sin(step*Math.PI)*(5+i%4*2));
        ctx.fillStyle=i%3 ? "#9dddee" : "#e4f6ed";
        ctx.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round((1+i%3)*s)),1);
      }
      for (const side of [-1,1]) {
        const inner=side*1.67, outer=side*1.96;
        shape(ctx,"#39799780",[at(gap.near-.21,inner,0),at(gap.near-.04,outer,-3),
          at(gap.near+.20,outer,-43),at(gap.near+.38,inner,-48)]);
        for(let i=0;i<4;i++) {
          const lane=inner+side*(.04+i*.065);
          const phase=(time*(1.9+i*.52)+i*.23)%1;
          stroke(ctx,i%2 ? "#86c6d9" : "#4e9bb8",1.4,[
            at(gap.near-.13,lane,-2-phase*35),at(gap.near+.24,lane+side*.017,-12-phase*35),
          ]);
        }
      }
    }
    swampScenery(ctx,track,turn,time,lens,gap.far-.08);
    if (reveal<1) {
      ctx.save();
      ctx.globalAlpha*=1-reveal;
      scenery(ctx,"water",travel,turn,time,-.5,gap.near-.25,lens);
      ctx.restore();
    }
  }

  let bloodSky;

  function makeBloodSky() {
    const canvas=document.createElement("canvas");
    canvas.width=384;
    canvas.height=216;
    const ink=canvas.getContext("2d");
    const sky=ink.createLinearGradient(0,0,0,164);
    sky.addColorStop(0,"#1b0a1a");
    sky.addColorStop(.58,"#591a2b");
    sky.addColorStop(1,"#ba3537");
    ink.fillStyle=sky;
    ink.fillRect(0,0,384,216);
    const mx=288,my=54,r=33;
    lightPool(ink,mx,my,65,57,.67,"191,45,51");
    for(let y=-r;y<=r;y++) {
      const edge=Math.floor(Math.sqrt(r*r-y*y));
      for(let x=-edge;x<=edge;x++) {
        const rim=r-Math.hypot(x,y);
        const crater=.45*Math.sin(x*.17+y*.11)+.34*Math.sin(y*.29-x*.10)+.28*Math.cos((x-y)*.34);
        const tone=Math.max(0,Math.min(4,Math.floor(2.7+crater*1.65-y*.035-(x+12)*.024)));
        ink.fillStyle=rim<1.65 ? "#c34447" : ["#a42436","#b82e40","#d04549","#e45c56","#fb8069"][tone];
        ink.fillRect(mx+x,my+y,1,1);
      }
    }
    return canvas;
  }

  function drawBloodClouds(ctx,time) {
    const clouds=[
      [-35,36,181,15],[123,19,136,9],[250,42,174,14],[16,70,126,13],[156,78,152,12],[283,86,117,12]
    ];
    for(let i=0;i<clouds.length;i++) {
      const [left,y,width,height]=clouds[i];
      const x=left+Math.sin(time*.23+i)*15;
      const cloud=[ [x,y+height*.48] ];
      for(let cell=1;cell<14;cell++) {
        const t=cell/14;
        const rise=Math.sin(t*Math.PI)*(height*.36+hash(i*41+cell*61)*height*.55);
        cloud.push([x+width*t,y+height*.45-rise]);
      }
      cloud.push([x+width,y+height*.36]);
      for(let cell=13;cell>0;cell--) {
        const t=cell/14;
        cloud.push([x+width*t,y+height*(.45+.30*hash(cell*392+i*71))*Math.sin(t*Math.PI)]);
      }
      shape(ctx,i<3 ? "#421326" : "#6e1d30",cloud);
      const lip=cloud.slice(2,12).map(([x,y])=>[x,y+2]);
      stroke(ctx,i<3 ? "#63192c" : "#85253a",1,lip);
    }
  }

  const valleyRunoff=[
    [[38,68],[44,75],[46,86],[53,94],[56,109],[58,126],[61,143]],
    [[63,149],[75,159],[78,173],[80,189],[91,197]],
    [[347,74],[339,80],[335,94],[334,111],[332,125],[324,131]],
    [[326,132],[317,139],[314,151],[311,164],[310,179],[300,188],[290,197]],
  ];

  function drawValleyCliffs(ctx,time,travel) {
    if (!valleyCliffs?.naturalWidth) return;
    const progress=Math.max(0,Math.min(1,(travel-235.8)/25));
    const left=-Math.round(progress*7);
    const right=Math.round(progress*9);
    const width=192;
    ctx.drawImage(valleyCliffs,0,0,width,216,left,0,width,216);
    ctx.drawImage(valleyCliffs,width,0,width,216,width+right,0,width,216);
    ctx.save();
    const opacity=ctx.globalAlpha;
    ctx.globalCompositeOperation="screen";
    for (const [index,points] of valleyRunoff.entries()) {
      const shift=index<2 ? left : right;
      const last=points.length-1;
      for (let i=0;i<5;i++) {
        const phase=(time*(.61+index*.071)+i*.23+index*.19)%1;
        const segment=Math.floor(phase*last);
        const portion=phase*last-segment;
        const [ax,ay]=points[segment], [bx,by]=points[segment+1];
        const x=ax+(bx-ax)*portion+shift+(hash(i*59+index*71)-.5)*3;
        const y=ay+(by-ay)*portion;
        ctx.globalAlpha=opacity*.23*Math.sin(Math.PI*phase);
        stroke(ctx,i%2 ? "#db2947" : "#f45863",1,[[x,y],[x+(bx-ax)*.13,y+(by-ay)*.13+1]]);
      }
    }
    ctx.restore();
  }

  const lanternSprites=[
    {post:23,eye:[58,45]},
    {post:23,eye:[58,47]},
  ];

  const valleyRoadNear=-.8;
  const valleyRoadWidth=1.53;
  const valleyLampInset=1.10;

  function valleyLampPose(number,z,gapEdge=Infinity) {
    const side=number%2===0 ? 1 : -1;
    const lane=side*valleyLampInset;
    const pad={near:z-.33,far:z+.40,inner:side*(valleyLampInset-.29),outer:side*(valleyLampInset+.31)};
    const last=Math.min(mineRidge(pad.inner),gapEdge);
    const opacity=Math.min(1,(last-pad.far)/1.50,(pad.near-valleyRoadNear)/.55);
    return opacity>0 ? {number,side,lane,z,pad,opacity} : null;
  }

  function drawValleyLantern(ctx,time,{number,side,lane,z,pad,opacity}) {
    if (!valleyLanterns?.naturalWidth) return;
    const [x,y,s]=fireProject(z,lane,0);
    const variant=Math.abs(number%2);
    const {post,eye:[eyeX,eyeY]}=lanternSprites[variant];
    const width=80,height=110;
    ctx.save();
    ctx.globalAlpha*=opacity;
    const at=(d,l)=>fireProject(d,l,.3);
    shape(ctx,"#623339",[at(pad.near,pad.inner),at(pad.near+.04,pad.outer),
      at(pad.far,pad.outer),at(pad.far-.08,pad.inner)]);
    stroke(ctx,"#a8574b",1,[at(pad.near+.03,pad.inner),at(pad.near,pad.outer),at(pad.far,pad.outer)]);
    lightPool(ctx,x,y+1,22*s,6*s,.91,"23,9,14");
    ctx.translate(Math.round(x),Math.round(y));
    ctx.scale(-side*s,s);
    ctx.drawImage(valleyLanterns,variant*width,0,width,height,-post,-height,width,height);
    ctx.globalCompositeOperation="screen";
    const intensity=.34+.09*Math.sin(time*23+number)+.06*Math.sin(time*38-number*2);
    lightPool(ctx,eyeX-post,eyeY-height,28,30,intensity,"235,28,49");
    ctx.restore();
  }

  function redApproach(ctx,travel,gap) {
    const near=valleyRoadNear;
    const gapEdge=gap?.near ?? Infinity;
    if (gapEdge<=near) return;
    const road=(z,lane)=>fireProject(z,lane,0);
    const width=valleyRoadWidth;
    const end=lane=>Math.min(gapEdge,mineRidge(lane));
    const contour=lane=>{
      const last=end(lane);
      const count=Math.max(1,Math.ceil((last-near)/.85));
      return Array.from({length:count+1},(_,i)=>road(near+(last-near)*i/count,lane));
    };
    const cross=(a,b,z,count=10)=>Array.from({length:count+1},(_,i)=>{
      const lane=a+(b-a)*i/count;
      return road(Math.min(z,end(lane)),lane);
    });
    const strip=(a,b,color)=>shape(ctx,color,[...contour(a),...cross(a,b,Infinity),...contour(b).reverse()]);
    const gradient=ctx.createLinearGradient(0,road(mineRidge(0),0)[1]-.1,0,road(near,0)[1]+.1);
    gradient.addColorStop(0,"#9d4342");
    gradient.addColorStop(.45,"#804040");
    gradient.addColorStop(1,"#572d35");
    strip(-width,width,gradient);
    for (const side of [-1,1]) {
      strip(side*width,side*(width+.17),"#452733");
      strip(side*(width+.07),side*(width+.105),"#b36a53");
    }
    const far=end(width);
    const step=2.35;
    for (let i=Math.floor((near+travel)/step);i*step-travel<far;i++) {
      const edge=i*step-travel;
      if (edge>near && edge<end(0)-.12) stroke(ctx,i%2 ? "#a54b47" : "#6e333b",1,cross(-width,width,edge));
      for (let j=0;j<7;j++) {
        const seed=i*313+j*31;
        const z=(i+hash(seed+4))*step-travel;
        const lane=(hash(seed+9)*2-1)*width;
        if (z<near || z>end(lane)-.43) continue;
        const span=.016+.061*hash(seed+58);
        const tail=.10+.31*hash(seed+92);
        shape(ctx,j%3===0 ? "#a85244" : "#6e3740",
          [road(z,lane-span),road(z+tail*.47,lane-span*.65),road(z+tail,lane+span*.52),road(z+.02,lane+span)]);
      }
    }
  }

  function drawRedValley(ctx,time,travel,gap) {
    bloodSky??=makeBloodSky();
    ctx.drawImage(bloodSky,0,0);
    drawBloodClouds(ctx,time);
    drawValleyCliffs(ctx,time,travel);
    if(gap && gap.near<14) {
      const mist=ctx.createRadialGradient(195,204,6,195,204,141);
      mist.addColorStop(0,"#a62b46");
      mist.addColorStop(.53,"#531025");
      mist.addColorStop(1,"#3a0d2300");
      ctx.fillStyle=mist;
      ctx.fillRect(44,91,299,125);
      for (let i=0;i<24;i++) {
        const x=68+hash(i*253+47)*251;
        const y=114+(time*(14+hash(i*817)*30)+i*17)%123;
        ctx.fillStyle=i%4 ? "#9c294526" : "#d6485e72";
        ctx.fillRect(Math.round(x),Math.round(y),1+i%3,2+i%4);
      }
    }
    redApproach(ctx,travel,gap);
    const spacing=6.9, origin=240.4;
    const index=Math.ceil((travel+valleyRoadNear-origin)/spacing);
    const lamps=Array.from({length:5},(_,i)=>{
      const number=index+4-i;
      const z=origin+number*spacing-travel;
      return valleyLampPose(number,z,gap?.near);
    }).filter(Boolean);
    ctx.save();
    ctx.globalCompositeOperation="screen";
    for(const {number,side,z,opacity} of lamps) {
      const [x,y,s]=fireProject(z,side*.77,0);
      const flutter=.80+.11*Math.sin(time*19+number)+.07*Math.sin(time*31+number*5);
      lightPool(ctx,x,y,69*s,21*s,opacity*flutter*.74,"221,34,41");
    }
    ctx.restore();
    for (const lamp of lamps) drawValleyLantern(ctx,time,lamp);
  }

  function draw(ctx,section,time,travel,turn=0,reverse=false,shore=Infinity,lens=0,gap,arrowPorts=[],redFloorStart,corner) {
    if(section==="fire") drawRedValley(ctx,time,travel,gap);
    else if ((section==="water" || section==="rock") && gap && gap.near<15.5) drawRiverExit(ctx,time,travel,turn,gap,lens);
    else if (["rot","platform","chase","wall"].includes(section)) drawSwamp(ctx,time,travel,turn,1,gap,reverse);
    else if ((section==="mine" || section==="guard" || corner) && tunnelAssetsReady && mineSet?.naturalWidth) {
      drawMine(ctx,time,travel,turn,lens,gap,arrowPorts,redFloorStart,corner);
    }
    else drawBase(ctx,section,time,travel,turn,reverse,shore);
  }

  if(atlas) {
    atlas.addEventListener("load",()=>{ rockCache=new WeakMap(); });
    atlas.src="assets/materials.png";
  }
  if(mineSet) mineSet.src="assets/mine-set.png";
  if(valleyCliffs) valleyCliffs.src="assets/red-valley-cliffs.png";
  if(valleyLanterns) valleyLanterns.src="assets/red-valley-lanterns.png";
  if(swampSky) swampSky.src="assets/swamp-open-sky.png";
  if(swampProps) swampProps.src="assets/swamp-open-props.png";
  if(swampTrees) swampTrees.src="assets/swamp-canopy-trees.png";
  if(redSwampSky) redSwampSky.src="assets/swamp-red-sky.png";
  if(redSwampProps) redSwampProps.src="assets/swamp-red-props.png";
  if(redSwampTrees) redSwampTrees.src="assets/swamp-red-trees.png";
  if(redSwampStone) redSwampStone.src="assets/swamp-red-stone.png";
  let tunnelAssetsReady=false;
  const tunnelReady=Promise.all([atlas,mineSet].map(image=>image?.decode().catch(()=>undefined))).then(()=>{
    tunnelAssetsReady=true;
  });
  const backgroundSheets=[valleyCliffs,valleyLanterns,swampSky,swampProps,swampTrees,redSwampSky,redSwampProps,redSwampTrees,redSwampStone];
  const ready=Promise.all([tunnelReady,...backgroundSheets.map(image=>image?.decode().catch(()=>undefined))]);
  window.Level3RunnerWorld={ draw, mineCorner, mineCornerPose, mineCornerTrack, platformWellFloor, drawMineDoor, mineEntranceLamps, mineLampSwing, mineLightAt, drawMineLighting, mineTexture, rollingLogMesh, project, fireProject, swampTrack, runnerFoot, valleyLampPose, mineLens, mineHorizon, mineRidge, clipMineRidge, mineRing, mineWallLane, tunnelTriangle, roofUv, crossbeamOpacity, rockFace, hash, plane, shape, material, materialFacet, palettes, ready };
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
