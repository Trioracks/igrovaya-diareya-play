(function () {
  "use strict";

  const { goblin, enemy, shadow, stroke } = window.Level3RunnerSprites;
  const { guardDash, guardFlamePressure, guardBurnPose, guardRollMotion, stepPlatformPose, stepRoute } = window.Level3Chart;
  const { draw: drawGuard, drawHammer, drawHammerGlow, drawFirePlume, drawBurningGuard, drawRollingHit, drawRollingDebris, hammerPose } = window.Level3GuardSprites;
  const { project, shape, plane, hash, rockFace, material, materialFacet, palettes, mineLens, mineHorizon, clipMineRidge, mineCorner, drawMineDoor, mineEntranceLamps, mineLightAt, drawMineLighting, mineWallLane, mineTexture, rollingLogMesh, draw: drawWorld } = window.Level3RunnerWorld;
  const FOOT = 1.42;
  const SPEED = 8.6;
  const turnStart=window.Level3Chart.sections.find(section=>section.id==="turn").start;
  const solid = ["#543831","#745248","#996c50","#b28659"];
  const clamp = value => Math.max(0, Math.min(1, value));
  const smooth = value => { const p = clamp(value); return p * p * (3 - 2 * p); };

  function boxPlatform(ctx, z, back, lane, width, height, turn, moss = false) {
    const surface = moss ? ["#736437", "#484735", "#938347", "#413a2a"] : ["#bb7435", "#643d2a", "#d3904c", "#523230"];
    const left = lane - width;
    const right = lane + width;
    shape(ctx, surface[3], [project(z,left,height,turn),project(z,right,height,turn),project(z,right,0,turn),project(z,left,0,turn)]);
    for (let col=0;col<3;col++) {
      const a=left+(right-left)*col/3;
      const b=left+(right-left)*(col+1)/3;
      const middle=(back+z)/2;
      plane(ctx,surface[col%2],z,middle,a,b,turn,height);
      plane(ctx,surface[(col+1)%2],middle,back,a,b,turn,height);
      stroke(ctx,solid[1],1.2,[project(z,a,height,turn),project(z,a,0,turn)]);
    }
    for (let i=0;i<42;i++) {
      const w=hash(i+44);
      const [x,y,s]=project(z,left+(right-left)*w,hash(i*79)*height,turn);
      ctx.fillStyle=solid[i%3];
      ctx.fillRect(x|0,y|0,Math.max(1,3*s),1);
    }
    stroke(ctx,surface[2],1.2,[project(z,left,height,turn),project(z,right,height,turn)]);
    stroke(ctx,solid[2],1.35,[project(z,right,height,turn),project(back,right,height,turn),project(back,left,height,turn),project(z,left,height,turn)]);
  }


  function stonePlatform(ctx,front,{height,width,length},at,signal,seed) {
    const back=front+length;
    const floor=(z,x)=>at(z,x,0);
    const top=(z,x)=>at(z,x,height);
    const polygon=(ink,z0,z1,a,b,h=height)=>shape(ctx,ink,[at(z0,a,h),at(z0,b,h),at(z1,b,h),at(z1,a,h)]);
    const foot=floor(front,0);
    const stone=[top(front,-width),top(front,width),floor(front,width),floor(front,-width)];
    shadow(ctx,foot[0],foot[1]+4,111*foot[2],11*foot[2],.70);
    shape(ctx,"#3e373e",stone);
    shape(ctx,"#342b30",[top(front,width),top(back,width),floor(back,width),floor(front,width)]);

    for (let row=0;row<2;row++) {
      const high=height-4-row*(height-4)/2;
      const low=height-4-(row+1)*(height-4)/2;
      for (let col=0;col<4;col++) {
        const a=-width+.04+(2*width-.08)*col/4;
        const b=-width+.04+(2*width-.08)*(col+1)/4;
        const bevel=(b-a)*.10;
        const n=seed+row*389+col*119;
        const block=[at(front,a,low+1.6),at(front,a+bevel,high-1),at(front,b-bevel,high-1.6),
          at(front,b-.022,low+1),at(front,a+bevel,low+.2)];
        const colors=["#555055","#62585b","#736563","#4e4951"];
        shape(ctx,colors[Math.floor(hash(n)*colors.length)],block);
        materialFacet(ctx,0,block,.20,n);
        stroke(ctx,"#99877d",Math.max(.7,1.3*foot[2]),[block[1],block[2]]);
        for (let i=0;i<5;i++) {
          const [sx,sy,s]=at(front,a+bevel+(b-a-2*bevel)*hash(n+i*17),low+1.3+(high-low-2)*hash(n+i*33+12));
          ctx.fillStyle=i%2 ? "#887874" : "#413b43";
          ctx.fillRect(Math.round(sx),Math.round(sy),Math.ceil(s*(2+3*hash(n+i*11))),Math.ceil(s));
        }
      }
    }
    shape(ctx,"#50454a",[top(front,-width),top(front,width),at(front,width,height-5),at(front,-width,height-5)]);
    const border=.105;
    const left=-width+border, right=width-border;
    for (let row=0;row<2;row++) {
      const z=front+.15+row*(length-.30)*.5;
      const far=z+(length-.30)*.5;
      for (let col=0;col<3;col++) {
        const a=left+(right-left)*col/3;
        const b=left+(right-left)*(col+1)/3;
        const light=(row+col)%2===0;
        polygon(light ? "#b9b5b0" : "#302d31",z,far,a,b);
        polygon(light ? "#d9d3c7" : "#434047",z,z+.055,a,b);
        for (let i=0;i<14;i++) {
          const n=seed+row*725+col*131+i*117;
          const [sx,sy,s]=top(z+.09+(far-z-.13)*hash(n+63),a+.03+(b-a-.06)*hash(n+42));
          if (s<.23) continue;
          ctx.fillStyle=light ? (i%2 ? "#aba39e" : "#cec8bf") : (i%2 ? "#48444a" : "#38333a");
          ctx.fillRect(Math.round(sx),Math.round(sy),Math.ceil(s*(1.3+hash(n)*5)),Math.ceil(s));
        }
      }
    }
    for (const side of [-1,1]) {
      polygon("#5e514e",front,back,side*width,side*(width-border));
      stroke(ctx,"#ad9a85",Math.max(1,2*foot[2]),[top(front,side*width),top(back,side*width)]);
      for (const z of [front+.10,(front+back)*.5,back-.08]) {
        const [x,y,s]=top(z,side*(width-border*.42));
        ctx.fillStyle="#30272a";
        ctx.fillRect(Math.round(x-2.8*s),Math.round(y-2.8*s),Math.ceil(s*6),Math.ceil(s*6));
        ctx.fillStyle="#bbb1a2";
        ctx.fillRect(Math.round(x-1.6*s),Math.round(y-2*s),Math.ceil(s*3),Math.ceil(s*2));
      }
    }
    polygon("#685650",front,front+.16,-width,width);
    polygon("#504646",back-.13,back,-width,width);
    for (const side of [-1,1]) {
      const x=side*width, end=x-side*.19;
      const plate=[top(front,x),top(front,end),at(front,end,1),at(front,x,3)];
      shape(ctx,"#6c6163",plate);
      stroke(ctx,"#ad9c90",Math.max(1,2*foot[2]),[plate[3],plate[0],plate[1]]);
      for (const h of [height-5,6]) {
        const [rx,ry,rs]=at(front,x-side*.087,h);
        ctx.fillStyle="#2e272e";
        ctx.fillRect(Math.round(rx-2.6*rs),Math.round(ry-2.3*rs),Math.ceil(rs*6),Math.ceil(rs*5));
        ctx.fillStyle="#d0b596";
        ctx.fillRect(Math.round(rx-rs),Math.round(ry-rs),Math.ceil(rs*2.7),Math.ceil(rs*2.7));
      }
    }
    const lip=[top(front,left),top(front,right)];
    stroke(ctx,"#baa997",Math.max(.9,2*foot[2]),lip);
    if (signal>.01) {
      ctx.save();
      ctx.globalAlpha*=signal;
      stroke(ctx,"#a96644",Math.max(2,7*foot[2]),lip);
      stroke(ctx,"#ffe7aa",Math.max(1,2.6*foot[2]),lip);
      ctx.restore();
    }
  }

  let logSprite;
  function makeLogSprite() {
    const sprite = document.createElement("canvas");
    sprite.width = 236;
    sprite.height = 46;
    const art = sprite.getContext("2d");
    art.imageSmoothingEnabled = false;
    const contour = [[4,13],[15,9],[13,7],[37,5],[63,6],[91,4],[131,5],
      [158,4],[188,6],[214,5],[231,10],[227,14],[235,18],[230,23],
      [235,29],[226,33],[231,37],[214,41],[188,40],[171,42],[144,41],
      [112,43],[85,41],[63,42],[41,39],[15,41],[17,37],[5,35],[0,30],[7,25],[1,21],[8,17]];
    art.beginPath();
    for (const [index,[x,y]] of contour.entries()) {
      if (index===0) art.moveTo(x,y);
      else art.lineTo(x,y);
    }
    art.closePath();
    art.save();
    art.clip();
    art.fillStyle = "#2b1615";
    art.fillRect(0,0,236,46);
    const bark = ["#774529","#a25d33","#ce8748","#b96c36","#964f2d","#713b26","#512921","#371d1a"];
    for (const [i,color] of bark.entries()) {
      const y = 5+i*4.6;
      shape(art,color,[[10,y+2],[46,y-1],[91,y],[134,y-1],[188,y+.4],[230,y-1],
        [232,y+4.9],[174,y+6],[119,y+4.8],[71,y+6],[25,y+6],[3,y+7]]);
    }
    material(art,1,1,5,234,37,.34,197);
    for (let i=0;i<176;i++) {
      const x=hash(i*147+17)*245-9;
      const y=7+hash(i*97+4)*34;
      const length=3+hash(i*91+5)*33;
      const ink = y<21 ? ["#f3bb6e","#e7944a","#774527","#59301b"] : ["#b66f42","#78412a","#50271f","#361c1b"];
      stroke(art,ink[i%4],i%9===0?2:1,[[x,y],[x+length*.62,y+(i%3-1)],[x+length,y+(i%3-1)*2]]);
    }
    for (const [x,y] of [[74,18],[143,27],[194,16]]) {
      shape(art,"#502720",[[x-11,y+1],[x-3,y-3],[x+6,y-2],[x+10,y],[x+2,y+3],[x-7,y+3]]);
      stroke(art,"#d28b4d",1,[[x-9,y+3],[x-4,y+1],[x+4,y+1],[x+9,y-1]]);
    }
    shape(art,"#b27043",[[4,14],[13,12],[19,19],[17,32],[10,36],[4,32],[7,25],[1,21]]);
    stroke(art,"#633824",1.3,[[9,16],[13,19],[14,26],[11,32],[7,32],[9,27],[8,21]]);
    stroke(art,"#e29a58",1,[[4,19],[8,17],[11,20],[11,24]]);
    stroke(art,"#351e1c",2,[[227,12],[222,18],[221,31],[227,35]]);
    art.restore();
    for (const x of [30,190]) {
      shape(art,"#221d20",[[x,9],[x+5,3],[x+18,2],[x+22,6],[x+24,36],[x+21,43],
        [x+6,44],[x+2,38]]);
      shape(art,"#4f4a4b",[[x+3,10],[x+7,5],[x+18,4],[x+20,7],[x+21,35],[x+18,41],
        [x+7,41],[x+5,36]]);
      shape(art,"#7f7975",[[x+4,10],[x+8,5],[x+13,5],[x+11,16],[x+12,32],[x+8,38],[x+6,34]]);
      stroke(art,"#b9a489",1.2,[[x+7,8],[x+6,14],[x+7,26],[x+9,37]]);
      stroke(art,"#302a2c",1.6,[[x+19,10],[x+19,27],[x+17,39]]);
      for (const y of [10,23,36]) {
        art.fillStyle="#31282a";
        art.fillRect(x+12,y-1,4,4);
        art.fillStyle="#c6a37b";
        art.fillRect(x+12,y-1,2,2);
        art.fillStyle="#7e6a56";
        art.fillRect(x+14,y,1,2);
      }
    }
    return sprite;
  }

  function logChain(ctx, start, end, scale, slack) {
    const length = Math.hypot(end[0]-start[0],end[1]-start[1]);
    const links = Math.max(1,Math.floor(length/Math.max(3,6*scale)));
    for (let i=0;i<=links;i++) {
      const t=i/links;
      const x=start[0]+(end[0]-start[0])*t+Math.sin(Math.PI*t)*slack;
      const y=start[1]+(end[1]-start[1])*t;
      const w=Math.max(.85,scale*(i%2===0 ? 2.8 : 1.65));
      const h=Math.max(1.45,3.8*scale);
      shape(ctx,"#291b1c",[[x-w,y-h*.5],[x,y-h],[x+w,y-h*.5],[x+w,y+h*.51],
        [x,y+h],[x-w,y+h*.51]]);
      stroke(ctx,i%2===0?"#bc8855":"#8a5b38",Math.max(.7,1.15*scale),
        [[x+w*.15,y+h*.7],[x-w*.69,y+h*.22],[x-w*.69,y-h*.23],[x,y-h*.68],[x+w*.51,y-h*.25]]);
    }
  }

  function timberPoint(shot,across,height,turn,lens,depthOffset=0) {
    const y=shot.leftHeight+(shot.rightHeight-shot.leftHeight)*(across+1)*.5;
    return project(shot.z+across*shot.skew+depthOffset,shot.lane+across*1.49,y+height,turn,lens);
  }

  function logMounts(ctx,shot,time,turn,lens) {
    const anchorZ=shot.mountZ;
    if (anchorZ<=.14 || anchorZ>27) return;
    ctx.save();
    clipMineRidge(ctx,anchorZ,turn,lens,-1.56,1.56);
    ctx.globalAlpha*=Math.min(1,(anchorZ-.14)/1.9)*(1-Math.min(.67,Math.max(0,anchorZ-4)*.03));
    const bar=[project(anchorZ,-1.56,165,turn,lens),project(anchorZ,1.56,165,turn,lens)];
    stroke(ctx,"#221417",Math.max(2,12*bar[0][2]),bar);
    stroke(ctx,"#654633",Math.max(1,5*bar[0][2]),bar);
    for (const side of [-1,1]) {
      const pin=project(anchorZ,side*1.02,156,turn,lens);
      const release=side<0 ? shot.beam.release : shot.beam.rightRelease;
      const age=time-release;
      const eye=timberPoint(shot,side*.73,26,turn,lens);
      const s=pin[2];
      ctx.fillStyle="#4a4144";
      ctx.fillRect(Math.round(pin[0]-6*s),Math.round(pin[1]-7*s),Math.ceil(12*s),Math.ceil(11*s));
      ctx.fillStyle="#b4987a";
      ctx.fillRect(Math.round(pin[0]-2*s),Math.round(pin[1]-4*s),Math.ceil(4*s),Math.ceil(4*s));
      if (age<0) {
        logChain(ctx,pin,eye,s,0);
        ctx.beginPath();
        ctx.ellipse(eye[0],eye[1]+1.5*eye[2],Math.max(1.6,4.4*eye[2]),Math.max(1.6,3.8*eye[2]),0,0,2*Math.PI);
        ctx.fillStyle="#30242a";
        ctx.fill();
        ctx.strokeStyle="#b4987a";
        ctx.lineWidth=Math.max(1,1.9*eye[2]);
        ctx.stroke();
        continue;
      }
      const recoil=smooth(age/.20);
      const arc=Math.sin(age*21)*(1-smooth(age/.48));
      const broken=project(anchorZ,side*(1.02+.15*recoil+.19*arc),95+41*recoil,turn,lens);
      logChain(ctx,pin,broken,s,side*4*s*arc);
      if (age<.22) {
        ctx.save();
        ctx.globalAlpha*=1-age/.22;
        const reach=12+age*117;
        for (let i=0;i<11;i++) {
          const x=eye[0]+(hash(i*79+68+side)-.5)*reach*eye[2];
          const y=eye[1]+(hash(i*43+31)-.6)*age*101*eye[2]+age*age*230*eye[2];
          if (i%4===0) {
            shape(ctx,"#dcc19c",[[x-2,y],[x,y-2],[x+2,y],[x+1,y+2]]);
          } else {
            ctx.fillStyle=i%2 ? "#ab7750" : "#e9c599";
            ctx.fillRect(Math.round(x),Math.round(y),2,1+i%2);
          }
        }
        ctx.restore();
      }
    }
    ctx.restore();
  }

  function logImpactDust(ctx,shot,turn,lens) {
    if (shot.impactAge<0 || shot.impactAge>=.31) return;
    for (const side of [-1,1]) {
      const [x,y,s]=project(shot.strikeZ,side*.96,0,turn,lens);
      dust(ctx,x,y,shot.impactAge,.75*s,["#5b3324","#9b6343","#dfaa69"]);
    }
  }


  let rollingBark;
  function makeRollingBark() {
    const ring=document.createElement("canvas");
    ring.width=224;
    ring.height=256;
    const art=ring.getContext("2d");
    art.fillStyle="#755034";
    art.fillRect(0,0,224,128);
    const bark=["#4b3027","#87552f","#a87846","#5e382d","#b28851","#92633a"];
    for (let i=0;i<38;i++) {
      const y=i*3.5-2;
      const cut=22+hash(i*79+14)*178;
      const ripple=(hash(i*31+77)-.5)*7;
      const track=[[0,y],[cut-13,y+ripple],[cut,y+ripple+2],[cut+11,y-1],[225,y+1]];
      stroke(art,bark[i%bark.length],2+hash(i*41)*4,track);
      if (i%2===0) stroke(art,"#372521",1,track.map(([x,py])=>[x,py+2]));
    }
    for (let i=0;i<230;i++) {
      const x=hash(i*147+17)*224;
      const y=hash(i*97+4)*128;
      const n=2+hash(i*91+5)*27;
      stroke(art,bark[(i+2)%bark.length],i%6===0?2:1,[[x,y],[x+n*.6,y-1],[x+n,y+1]]);
    }
    for (const [x,y,w] of [[74,17,14],[145,51,13],[89,104,15],[171,88,9]]) {
      shape(art,"#4a2d24",[[x-w,y+1],[x-3,y-5],[x+5,y-4],[x+w,y],[x+4,y+4],[x-6,y+3]]);
      stroke(art,"#c28f56",1,[[x-w,y+3],[x-5,y+5],[x+5,y+6],[x+w,y+2]]);
      stroke(art,"#2f2020",2,[[x-5,y],[x+3,y-1],[x+6,y]]);
    }
    for (const x of [38,174]) {
      art.fillStyle="#282329";
      art.fillRect(x-2,0,14,128);
      art.fillStyle="#736a61";
      art.fillRect(x,0,10,128);
      art.fillStyle="#b49d7f";
      art.fillRect(x,0,2,128);
      art.fillStyle="#45383b";
      art.fillRect(x+8,0,3,128);
      for (let y=5;y<128;y+=16) {
        art.fillStyle="#362829";
        art.fillRect(x+3,y,4,4);
        art.fillStyle="#c4a878";
        art.fillRect(x+3,y,2,2);
      }
    }
    art.drawImage(ring,0,0,224,128,0,128,224,128);
    return ring;
  }

  function paintLogEnd(ctx,face,spin) {
    const { points,ring,side }=face;
    shape(ctx,"#503324",points);
    stroke(ctx,"#382320",Math.max(1,2.4*face.depth),[...points,points[0]]);
    const rings=["#cf995a","#bd7b44","#d6a164","#b67643","#d19a61","#a96a41","#d59b5a"];
    const [ringCentre]=ring(0,0);
    for (let i=0;i<rings.length;i++) {
      const size=.79-i*.097;
      const loop=ring(size,.12*i).map(([x,y],j)=>{
        const pitch=.88+.16*hash(j*34+i*27+13);
        const [cx,cy]=ringCentre;
        return [cx+(x-cx)*pitch+(side*.5+i*.14)*face.depth,cy+(y-cy)*pitch];
      });
      shape(ctx,rings[i],loop);
    }
    const [x,y]=ringCentre;
    const crack=ring(.69,.17)[3];
    const split=ring(.54,.24)[3];
    const chip=ring(.70,.21)[3];
    shape(ctx,"#77482d",[[x,y],split,crack,chip]);
    const knot=ring(.23,-spin*.38)[1];
    stroke(ctx,"#825130",Math.max(1,1.4*face.depth),[[x,y],knot]);
  }

  function rollingLog(ctx,shot,turn,lens,time) {
    const { surfaces,caps }=rollingLogMesh(shot,turn,lens);
    const foot=project(shot.z,shot.lane,0,turn,lens);
    const height=(shot.leftHeight+shot.rightHeight)*.5;
    ctx.save();
    clipMineRidge(ctx,shot.z,turn,lens,-1.68,1.68);
    ctx.globalAlpha*=(1-Math.min(.6,Math.max(0,shot.z-4)*.027))*(1-smooth((-shot.z-1.10)/.76));
    shadow(ctx,foot[0],foot[1]+1,(101+height*.14)*foot[2],(8+height*.037)*foot[2],.70-height*.0047);
    rollingBark ??=makeRollingBark();
    const strips=[[0,13],[13,198],[211,13]];
    const faces=[...surfaces,...caps].sort((a,b)=>a.depth-b.depth);
    for (const face of faces) {
      if (face.ring) {
        paintLogEnd(ctx,face,shot.spin ?? 0);
        continue;
      }
      const [x,w]=strips[face.tier];
      shape(ctx,"#63432c",face.points);
      mineTexture(ctx,rollingBark,face.points,[x,Math.floor(face.grain*8),w,8]);
      shape(ctx,"rgba(33,16,24,"+(1-face.light)+")",face.points);
    }
    if (shot.spin===undefined) swingingLogLinks(ctx,shot,turn,lens,time);
    ctx.restore();
  }

  function rollingWake(ctx,shot,turn,lens) {
    if (shot.spin===undefined || shot.z<.4 || shot.z>19) return;
    for (let i=0;i<21;i++) {
      const speed=.77+hash(i*47)*.34;
      const age=(shot.impactAge*2.6*speed+i*.297)%1;
      const z=shot.z+.33+2.35*age;
      const lane=shot.lane+(i%2 ? 1 : -1)*(.38+hash(i*23+4)*.89+age*.39);
      const h=(3+hash(i*31+16)*32)*Math.sin(Math.PI*age);
      const [x,y,s]=project(z,lane,h,turn,lens);
      ctx.save();
      ctx.globalAlpha*=Math.sin(Math.PI*age)*.69*smooth(shot.impactAge/.09);
      ctx.fillStyle=["#f1bd76","#95533c","#d78f5a","#63332f"][i%4];
      const size=Math.max(1,Math.round((1+3*hash(i*7))*s));
      ctx.fillRect(Math.round(x),Math.round(y),size,Math.max(1,size-1));
      ctx.restore();
    }
  }

  function log(ctx,shot,turn,lens,time) {
    if (shot.z< -1.86 || shot.z>27) return;
    if (shot.rolling) {
      rollingLog(ctx,shot,turn,lens,time);
      return;
    }
    const point=(across,h,d=0)=>timberPoint(shot,across,h,turn,lens,d);
    const topLeft=point(-1,23), topRight=point(1,23);
    const foot=project(shot.z,shot.lane,0,turn,lens);
    const height=(shot.leftHeight+shot.rightHeight)*.5;
    ctx.save();
    clipMineRidge(ctx,shot.z,turn,lens,-1.62,1.62);
    ctx.globalAlpha*=1-Math.min(.67,Math.max(0,shot.z-4)*.03);
    ctx.globalAlpha*=1-smooth((-shot.z-1.10)/.76);
    shadow(ctx,foot[0],foot[1]+1,(101+height*.18)*foot[2],(5+height*.043)*foot[2],.70-height*.0054);
    logSprite ??= makeLogSprite();
    const lid=[point(-1,19,.49),point(1,19,.49),topRight,topLeft];
    if (shot.skew>.16 || time>=shot.beam.release) {
      shape(ctx,"#573325",lid);
      materialFacet(ctx,1,lid,.57,639);
      stroke(ctx,"#a97444",Math.max(1,1.5*foot[2]),[lid[0],lid[1]]);
    }
    mineTexture(ctx,logSprite,[topLeft,topRight,point(1,-23),point(-1,-23)]);
    swingingLogLinks(ctx,shot,turn,lens,time);
    ctx.restore();
  }

  function swingingLogLinks(ctx,shot,turn,lens,time) {
    const { rolling,beam }=shot;
    for (const side of [-1,1]) {
      const release=side<0 ? beam.release : beam.rightRelease;
      if (time<release) continue;
      const age=time-release;
      const eye=timberPoint(shot,side*.73,rolling ? 15 : 17,turn,lens,rolling ? -.45 : 0);
      const reach=rolling ? 9+7*Math.sin(age*17) : 11+8*Math.sin(age*17);
      const tip=[eye[0]+(side*4+Math.sin(age*26)*6)*eye[2],eye[1]-reach*eye[2]];
      logChain(ctx,eye,tip,eye[2]*(rolling ? .74 : .84),0);
    }
  }

  function spikeRow(ctx,z,turn,amount,lens,ceiling,age) {
    const rack=ceiling ? 155-49*amount : 0;
    const facing=ceiling ? -1 : 1;
    const pulse=.47+.21*Math.cos(age*10.4);
    ctx.save();
    if (lens) clipMineRidge(ctx,z,turn,lens,-1.43,1.43);
    plane(ctx,"#291f29",z-.26,z+.44,-1.38,1.38,turn,rack,lens);
    plane(ctx,"#645b5c",z-.18,z+.31,-1.34,1.34,turn,rack,lens);
    plane(ctx,"#a18a74",z-.20,z-.10,-1.37,1.37,turn,rack,lens);
    if (ceiling) {
      const corners=[project(z-.22,-1.39,rack,turn,lens),project(z-.22,1.39,rack,turn,lens),
        project(z-.22,1.39,rack+8,turn,lens),project(z-.22,-1.39,rack+8,turn,lens)];
      shape(ctx,"#433941",corners);
      stroke(ctx,"#73665e",Math.max(1,1.65*corners[0][2]),[corners[0],corners[1]]);
      for (const side of [-1,1]) {
        const guide=project(z,side*1.17,201,turn,lens);
        const carriage=project(z,side*1.17,rack+4,turn,lens);
        stroke(ctx,"#251b25",Math.max(1,7*carriage[2]),[guide,carriage]);
        stroke(ctx,"#8d7b6f",Math.max(1,2*carriage[2]),[guide,carriage]);
      }
    }
    for (let i=0;i<8;i++) {
      const lane=-1.16+i*.332;
      const [x,y,s]=project(z,lane,rack,turn,lens);
      shadow(ctx,x,y,7.3*s,Math.max(1.2,2.7*s),.91);
      if (age<.04 && (i===0 || i===7 || i===3)) {
        ctx.save();
        ctx.globalAlpha*=pulse+(amount>.75 ? .21 : 0);
        ctx.fillStyle="#e8a65c";
        ctx.fillRect(Math.round(x-2*s),Math.round(y+2*s),Math.max(1,Math.round(4*s)),Math.max(1,Math.round(2*s)));
        ctx.restore();
      }
      const length=(ceiling ? 34+i%3*3 : 26+i%2*4)*amount;
      if (length<.5) continue;
      const [,tip]=project(z,lane,rack+facing*length,turn,lens);
      shape(ctx,"#29252c",[[x-5.7*s,y],[x-2.7*s,tip+5*s*facing],[x+.8*s,tip],
        [x+3.1*s,tip+6*s*facing],[x+5.7*s,y]]);
      shape(ctx,ceiling ? "#968a89" : "#b3a78f",[[x-3.8*s,y],[x-1.6*s,tip+6*s*facing],[x+.7*s,tip+1.6*s*facing],[x+2.6*s,y]]);
      stroke(ctx,"#eee0c7",Math.max(1,1.25*s),[[x-2.5*s,y],[x-.4*s,tip+3.4*s*facing]]);
      if (age>=0 && age<.17 && i%3===0) {
        const side=i<4?-1:1;
        ctx.save();
        ctx.globalAlpha*=1-age/.17;
        ctx.fillStyle="#eaba78";
        ctx.fillRect(Math.round(x+side*age*60*s),Math.round(y+facing*(1+age*38)*s),
          Math.max(1,Math.round(2*s)),1);
        ctx.restore();
      }
    }
    ctx.restore();
  }

  const ARROW_HEIGHT=21;

  function drawWallFlame(ctx,port,time,turn,lens) {
    const { z,lane,height,event,jet,reveal }=port;
    if (jet<=0) return;
    const head=-1.05;
    const at=(u,depth=0,lift=0)=>project(z+depth,lane+(head-lane)*u,
      height+(event.wallFlame.clearanceHeight-height)*smooth(u)+lift,turn,lens);
    ctx.save();
    clipMineRidge(ctx,z,turn,lens,head-.22,lane+.25);
    const mouth=at(0);
    const tip=at(1,.17,7);
    const width=(19+17*jet)*mouth[2];
    const visible=jet*reveal;
    drawFirePlume(ctx,mouth,at(.83,.19,17),width*.77,time+.064,visible*.49);
    drawFirePlume(ctx,mouth,tip,width,time,visible*.98);
    drawFirePlume(ctx,at(.18,0,-2),at(.68,-.17,10),width*.51,time+.14,visible*.49);

    ctx.save();
    ctx.globalAlpha*=visible;
    for (let i=0;i<27;i++) {
      const grit=hash(i*79+14);
      const u=(time*(1.9+grit*.85)+i*.133)%1;
      const lift=grit*(8+39*u)-6;
      const [x,y,s]=at(u,hash(i*59)*.66-.33,lift);
      ctx.fillStyle=["#ffd676","#ff8c43","#f74e2d","#882a28"][i%4];
      const size=Math.max(1,Math.round((1+2.6*hash(i*11))*s));
      const px=Math.round(x), py=Math.round(y);
      ctx.fillRect(px,py,size+1,size);
      if (grit>.7) {
        ctx.fillStyle="#a3402d";
        ctx.fillRect(px+size,py+1,size+1,1);
      }
    }
    ctx.restore();
    ctx.restore();
  }

  function sideArrow(ctx,z,lane,turn,lens,progress,hit,arrowHeight) {
    const side=Math.sign(lane);
    const reach=Math.abs(lane);
    const travel=Math.min(progress,hit ? 1 : 2);
    const head=lane*(1-travel);
    const tail=side*Math.min(reach,reach*(1-travel)+.61);
    const at=(lane,height=arrowHeight)=>project(z,lane,height,turn,lens);
    const tip=at(head);
    if (progress>2 || (hit && progress>1.36)) return;
    if (hit && progress>1) {
      dust(ctx,tip[0],tip[1],(progress-1)*.25,.5,["#5c3229","#c27c53","#eabc87"]);
      return;
    }
    if (Math.abs(head-tail)<.025) return;
    const feather=at(tail);
    const shoulder=at(head+side*Math.min(.16,Math.abs(head-tail)));
    const s=tip[2];
    stroke(ctx,"#25181d",Math.max(1.6,4.2*s),[feather,shoulder]);
    stroke(ctx,"#b28358",Math.max(1,2.1*s),[feather,shoulder]);
    if (progress>.31) {
      const collar=tail-side*.18;
      shape(ctx,"#af5a41",[at(tail,arrowHeight+4.8),at(collar,arrowHeight+1.5),
        at(collar,arrowHeight-1),at(tail,arrowHeight-4.1)]);
      stroke(ctx,"#e79258",Math.max(1,1.1*s),[at(tail,arrowHeight+3),at(collar,arrowHeight+1)]);
    }
    shape(ctx,"#201c24",[at(head+side*.19,arrowHeight+4.8),tip,at(head+side*.19,arrowHeight-4.7)]);
    shape(ctx,"#c9b9a2",[at(head+side*.15,arrowHeight+3.2),tip,at(head+side*.15,arrowHeight-2.9)]);
    stroke(ctx,"#ffebc1",Math.max(.7,s),[at(head+side*.115,arrowHeight+2.8),tip]);
  }

  function fog(ctx, x, y, w, h, opacity, time) {
    if(opacity <= 0) return;
    ctx.save();
    ctx.globalAlpha=clamp(opacity);
    ctx.translate(x,y);
    ctx.scale(w,h);
    for (let i=0;i<8;i++) {
      const ox=Math.sin(time*.85+i*2.7)*.53;
      const oy=Math.sin(time*.6+i*3.3)*.51;
      const glow=ctx.createRadialGradient(ox,oy,.01,ox,oy,.54+hash(i+94)*.31);
      glow.addColorStop(0,"#a799a886");
      glow.addColorStop(.52,"#8e899f46");
      glow.addColorStop(1,"#b9a3a300");
      ctx.fillStyle=glow;
      ctx.fillRect(-1.6,-1.6,3.2,3.2);
    }
    ctx.restore();
  }

  function veil(ctx,density,time) {
    ctx.save();
    ctx.globalAlpha*=density;
    const curtain=ctx.createLinearGradient(0,0,0,216);
    curtain.addColorStop(0,"#a19ea755");
    curtain.addColorStop(.52,"#b8b1b8c2");
    curtain.addColorStop(1,"#877983a0");
    ctx.fillStyle=curtain;
    ctx.fillRect(0,0,384,216);
    ctx.restore();
    fog(ctx,192+19*Math.sin(time*1.6),135,202,99,.82*density,time);
    fog(ctx,189-12*Math.sin(time*1.3),174,234,50,.72*density,time+2.2);
  }

  function mineFog(ctx,{z,opacity},turn,lens,time) {
    const [farX,farY,farScale]=project(z+3.1,0,57,turn,lens);
    fog(ctx,farX,farY,150*farScale,69*farScale,opacity*.84,time);
    const [x,y,scale]=project(z,0,34,turn,lens);
    fog(ctx,x,y,153*scale,49*scale,opacity,time+.8);
  }

  function dashAfterimages(ctx,origin,y,scale,view,time,poseTime,hit,press,dash) {
    const tail=guardDash(time-.128,hit,press);
    const distance=dash.offset-tail.offset;
    if (Math.abs(distance)<2.5) return;
    const direction=Math.sign(-distance);
    const stretch=Math.abs(distance);
    const strength=smooth(stretch/35);
    let last;

    ctx.save();
    for (const [delay,opacity] of [[.113,.14],[.074,.25],[.038,.39]]) {
      const after=guardDash(time-delay,hit,press);
      if (Math.abs(after.offset-dash.offset)<7 || (last!==undefined && Math.abs(last-after.offset)<8)) continue;
      ctx.globalAlpha=opacity*strength;
      goblin(ctx,origin-after.offset,y+3*after.speed,scale,view,poseTime-delay,"dash",-direction*.91);
      last=after.offset;
    }

    ctx.restore();
    return {head:origin-dash.offset,start:origin-tail.offset,y,scale,stretch,direction,strength};
  }

  function dashStreaks(ctx,{head,start,y,scale,stretch,direction,strength}) {
    ctx.save();
    const strokes=[[-30,17,.83,1.1],[-23,10,1.02,2.3],[-17,14,.86,1.55],[-10,9,1.12,2],[-4,18,.84,1.3]];
    for (const [rise,inset,length,width] of strokes) {
      const x=head-direction*inset*scale;
      const row=y+rise*scale;
      const tip=x-direction*(stretch*length+10)*scale;
      ctx.globalAlpha=.66*strength;
      shape(ctx,"#b15b3c",[[tip,row+3*scale],[x,row-2*scale],[x+direction*9*scale,row+1*scale],
        [x,row+3*scale]]);
      ctx.globalAlpha=.84*strength;
      shape(ctx,width>1.8 ? "#ffe6b7" : "#e5a56d",[[tip,row+1],[x,row-width*scale],
        [x+direction*7*scale,row],[x,row+width*.47*scale]]);
    }
    ctx.globalAlpha=.78*strength;
    for (let i=0;i<5;i++) {
      const spread=6+hash(i*79+14)*16;
      const px=start-direction*spread*scale;
      const py=y-(2+hash(i*31+29)*12)*scale;
      ctx.fillStyle=i%2 ? "#a26648" : "#ffc479";
      ctx.fillRect(Math.round(px),Math.round(py),i%2 ? 3 : 2,1.3);
    }
    ctx.restore();
  }

  function hammerTarget(ctx,z,turn,lens,amount) {
    ctx.save();
    ctx.globalAlpha*=amount*.48;
    plane(ctx,"#d3442a",z-.78,z+.76,-.38,.38,turn,0,lens);
    ctx.globalAlpha=amount*.94;
    for (const side of [-1,1]) {
      for (const edge of [-1,1]) {
        const at=(lane,depth)=>project(z+depth*edge,lane*side,2,turn,lens);
        const corner=at(.38,.76);
        stroke(ctx,"#ffa65b",Math.max(1.3,2.4*corner[2]),[at(.23,.76),corner,at(.38,.48)]);
      }
    }
    ctx.restore();
  }

  function hammerShockwave(ctx,z,turn,lens,progress) {
    const points=[];
    for (let i=0;i<=12;i++) {
      const angle=Math.PI*i/6;
      points.push(project(z+Math.sin(angle)*(.20+.84*progress),
        Math.cos(angle)*(.12+.52*progress),2,turn,lens));
    }
    ctx.save();
    ctx.globalAlpha*=.92*(1-progress);
    stroke(ctx,"#ad4734",6,points);
    stroke(ctx,"#ffd190",2,points);
    ctx.restore();
  }

  function crack(ctx,x,y,s,which) {
    const p=which?"#ffe1a0":"#e89963";
    for(let i=0;i<7;i++) {
      const angle=Math.PI*1.25+i*.61;
      const r=(17+hash(i*77)*36)*s;
      const a=[x+Math.cos(angle)*r*.39,y+Math.sin(angle)*r*.18];
      const b=[x+Math.cos(angle+.13)*r,y+Math.sin(angle+.13)*r*.56];
      stroke(ctx,"#261b24",2.45*s,[[x,y],a,b]);
      stroke(ctx,p,Math.max(.5,s),[[x,y-1],a,b]);
    }
  }

  function arc(ctx,x,y,s,a,strong = false) {
    if(a<.05) return;
    const radius=(45+65*a)*s;
    ctx.save();
    ctx.globalAlpha=clamp(1.65-a);
    const poses=[];
    for(let i=0;i<=12;i++) {
      const angle=-.2+i*.185;
      poses.push([x+Math.cos(angle)*radius,y+Math.sin(angle)*radius*.29]);
    }
    stroke(ctx,strong?"#ad3527":"#ac523d",8*s,poses);
    stroke(ctx,strong?"#ffb545":"#e3a057",4*s,poses);
    stroke(ctx,"#ffe6ad",1.1*s,poses);
    ctx.restore();
  }

  function dust(ctx,x,y,age,strength,tone=["#8a5033", "#c98e57", "#f0aa68"]) {
    if(age<0 || age>.72 || strength<=0) return;
    ctx.save();
    for(let i=0;i<24;i++) {
      const a=hash(i*73+17)*Math.PI*2;
      const v=(12+hash(i*11)*74)*strength;
      const oy=y-v*age*(1.2+Math.sin(a)) + 35*age*age;
      const ox=x+Math.cos(a)*age*v;
      const size=(1+Math.floor(hash(i*44)*4))*Math.min(1,(.75-age)*4);
      ctx.globalAlpha=clamp((.73-age)*2.1);
      ctx.fillStyle=tone[i%3];
      ctx.fillRect(ox|0,oy|0,size,Math.max(1,size*.7));
    }
    ctx.restore();
  }

  function television(ctx,z,corner,time) {
    const [x,y,s]=corner.at(z,-1.76,10);
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(s,s);
    shape(ctx,"#412923",[[-24,-1],[22,-1],[27,9],[18,26],[14,26],[14,10],[-15,10],[-18,26],[-23,26]]);
    stroke(ctx,"#8f5c3c",3,[[-23,1],[23,1]]);
    stroke(ctx,"#948478",1.4,[[-7,-31],[2,-22],[11,-37]]);
    shape(ctx,"#242331",[[-24,-26],[-19,-31],[18,-31],[23,-27],[23,-4],[20,-1],[-22,-1],[-25,-6]]);
    shape(ctx,"#5b5772",[[-21,-24],[-17,-28],[15,-28],[18,-25],[18,-4],[-20,-4]]);
    shape(ctx,"#2e6a9c",[[-17,-22],[-13,-25],[11,-25],[15,-22],[14,-7],[-16,-7]]);
    for(let j=0;j<7;j++) {
      const scan=Math.sin(time*8+j);
      stroke(ctx,j%2?"#5499b6":"#6eafcc",.5,[[-15,-23+j*2],[13,-23+j*2+scan*.4]]);
    }
    const face=Math.sin(time*11)>.35;
    shape(ctx,face?"#cbe2af":"#d5e9fb",face?[[-10,-20],[-4,-23],[4,-23],[8,-19],[4,-13],[-4,-12]]:[[-6,-23],[8,-16],[-6,-10]]);
    ctx.fillStyle="#bb9070";
    ctx.fillRect(19,-22,2,2);
    ctx.fillRect(19,-16,2,2);
    ctx.restore();
  }

  function cereal(ctx,z,turn,height,time,at=(depth,lane,level)=>project(depth,lane,level,turn)) {
    const [x,y,s]=at(z,0,height+12+Math.sin(time*11)*2);
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(s,s);
    ctx.rotate(Math.sin(time*4)*.1);
    shape(ctx,"#371d26",[[-23,-8],[23,-8],[23,7],[-24,7]]);
    shape(ctx,"#783e72",[[-22,-6],[22,-6],[22,5],[-22,5]]);
    stroke(ctx,"#e9ad63",1,[[-21,-6],[21,-6]]);
    if (s>.38) {
      ctx.font="bold 7px monospace";
      ctx.fillStyle="#f3bb62";
      ctx.textAlign="center";
      ctx.fillText("ХРУТКА",0,2.7);
    }
    ctx.restore();
  }

  function woodenCross(ctx,z,turn,tilt,raise=0) {
    const [x,y,s]=project(z,0,raise,turn);
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(s,s);
    const up=1-clamp(tilt);
    shadow(ctx,0,6,36,up*3+4,.37);
    const head=-10-up*69;
    const leg=(1-up)*31;
    const beam=up?13:14;
    const bar=head*.6;
    shape(ctx,"#352029",[[-beam/2,leg],[-beam/2+tilt*7,head],[beam/2+tilt*7,head],[beam/2,leg+1]]);
    shape(ctx,"#905633",[[-beam/2+2,leg-1],[-beam/2+2+tilt*7,head+1],[beam/2+tilt*7-1,head+1],[beam/2-2,leg-1]]);
    stroke(ctx,"#ba7549",1.4,[[-3,leg-2],[2,head+3]]);
    shape(ctx,"#502d29",[[-34,bar-4],[34,bar-7],[36,bar+5],[-34,bar+7]]);
    shape(ctx,"#ac6842",[[-32,bar-3],[32,bar-6],[33,bar+2],[-32,bar+5]]);
    stroke(ctx,"#e3a071",1.4,[[-31,bar-3],[31,bar-5]]);
    stroke(ctx,"#55332b",1.1,[[-26,bar+1],[22,bar-1]]);
    stroke(ctx,"#e09a67",1,[[-3,bar-6],[2,bar+7]]);
    ctx.restore();
  }

  function waterMouth(ctx,z,turn,time,opacity) {
    const [x,y,s]=project(z,0,0,turn);
    ctx.save();
    ctx.globalAlpha=opacity;
    const blue=ctx.createRadialGradient(x,y-4*s,0,x,y,100*s);
    blue.addColorStop(0,"#78ceee99");
    blue.addColorStop(.4,"#4c91c575");
    blue.addColorStop(1,"#417ab100");
    ctx.fillStyle=blue;
    ctx.fillRect(x-100*s,y-100*s,200*s,106*s);
    plane(ctx,"#173d66",z,42,-1.55,1.55,turn);
    for(let i=0;i<36;i++) {
      const wave=project(z+hash(i*79)*(42-z),(hash(i*37)-.5)*2.9,0,turn);
      const width=(2+hash(i*31)*11)*wave[2];
      const ww=wave[0]+Math.sin(time*8+i)*wave[2]*2;
      stroke(ctx,i%2?"#387496":"#6fb3d5",1,[[ww-width,wave[1]],[ww,wave[1]-.5],[ww+width,wave[1]]]);
    }
    ctx.restore();
  }

  function ramp(ctx,z,turn) {
    const a=project(z,-.79,0,turn),b=project(z,.79,0,turn);
    const c=project(z+1.6,.79,15,turn),d=project(z+1.6,-.79,15,turn);
    shape(ctx,"#40303a",[a,b,c,d]);
    for(let i=0;i<7;i++) {
      const f=i/7;
      stroke(ctx,i%2?"#905b45":"#b17f53",2,[[a[0]+(d[0]-a[0])*f,a[1]+(d[1]-a[1])*f],[b[0]+(c[0]-b[0])*f,b[1]+(c[1]-b[1])*f]]);
    }
    stroke(ctx,"#b09a90",2,[a,d,c,b]);
  }

  function heart(ctx,z,turn,time,visible) {
    if (!visible) return;
    const [x,y,s]=project(z,0,29+Math.sin(time*7)*4,turn);
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(s,s);
    shape(ctx,"#381a25",[[-10,-1],[-10,-6],[-6,-9],[-2,-9],[0,-6],[2,-9],[6,-9],[10,-6],[10,-1],[0,9]]);
    shape(ctx,"#ef6046",[[-8,-2],[-8,-5],[-5,-7],[-2,-7],[0,-4],[2,-7],[5,-7],[8,-5],[8,-1],[0,7]]);
    stroke(ctx,"#ffd399",1.4,[[-6,-4],[-5,-5],[-3,-5]]);
    ctx.restore();
  }

  function wake(ctx,x,y,time,strength,waterline=216) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0,0,384,waterline);
    ctx.clip();
    ctx.globalAlpha=.59*strength;
    for (const direction of [-1,1]) for(let i=0;i<5;i++) {
      const bend=4*Math.sin(time*8+i*1.1);
      const points=[[x+direction*(9+i*2),y-i*2],[x+direction*(16+i*3),y+5-i+bend*.23],[x+direction*(26+i*5),y+9-i+bend],[x+direction*(37+i*6),y+18+bend*.66]];
      stroke(ctx,i%2?"#a3d8f6":"#75ade1",i<2?2:1,points);
    }
    for(let i=0;i<44;i++) {
      const phase=(time*(1.5+i%4*.42)+hash(i*37))%1;
      const sign=i%2?1:-1;
      const xx=x+sign*(10+phase*(23+hash(i*79)*30));
      const yy=y-6-phase*(12+hash(i*19)*12)+29*phase*phase;
      ctx.globalAlpha=(1-phase)*.75*strength;
      ctx.fillStyle=["#c8eef7","#8bc9e9","#63a9d8"][i%3];
      ctx.fillRect(xx|0,yy|0,i%9===0?3:2,i%5===0?2:1);
    }
    ctx.restore();
  }

  function pit(ctx,z,turn) {
    const left=project(z,-1.45,0,turn),right=project(z,1.45,0,turn);
    const far=project(z+2.8,1.45,0,turn),farLeft=project(z+2.8,-1.45,0,turn);
    shape(ctx,"#211b25",[left,right,far,farLeft]);
    const low=7+left[2]*8;
    shape(ctx,"#4d3e2d",[farLeft,far,[far[0],far[1]+low],[farLeft[0],farLeft[1]+low]]);
    stroke(ctx,"#b08e51",2,[farLeft,far]);
    for(let i=0;i<13;i++) {
      const x=left[0]+(right[0]-left[0])*i/13;
      const xf=farLeft[0]+(far[0]-farLeft[0])*i/13;
      shape(ctx,i%2?"#715941":"#897248",[[x-3,left[1]],[x-6,left[1]-2],[x+9,left[1]],[x+4,left[1]+5]]);
      stroke(ctx,i%2?"#3c322b":"#6e5337",1,[[xf,far[1]],[xf+3,far[1]+low*.71]]);
    }
  }

  function flower(ctx,z,turn,open,time) {
    const [x,y,s]=project(z,0,0,turn);
    const flare=smooth(open);
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(s,s);
    for(let i=0;i<13;i++) {
      const angle=-Math.PI*.99+i*(Math.PI*.98/12);
      const cx=Math.cos(angle),cy=Math.sin(angle);
      const length=86+hash(i*17)*37+flare*47;
      const width=28+hash(i*76)*13;
      const ox=cx*flare*54;
      const oy=-4+cy*flare*66;
      ctx.save();
      ctx.translate(ox,oy);
      ctx.rotate(angle+Math.PI*.5 + Math.sin(time*3+i)*.037);
      shape(ctx,"#451d26",[[-width*.57,6],[-width,-length*.48],[-width*.77,-length*.7],[-width*.24,-length*.77],[0,-length],[width*.13,-length*.74],[width*.63,-length*.66],[width,-length*.39],[width*.6,3]]);
      shape(ctx,i%2?"#9c382b":"#ad432e",[[-width*.51,3],[-width*.89,-length*.48],[-width*.61,-length*.69],[0,-length*.94],[width*.1,-length*.73],[width*.54,-length*.63],[width*.87,-length*.41],[width*.54,1]]);
      shape(ctx,"#d3653a",[[-width*.83,-length*.46],[-width*.58,-length*.69],[0,-length*.94],[-width*.1,-length*.7],[width*.3,-length*.55],[width*.63,-length*.38],[width*.01,-length*.48],[-width*.47,-length*.43]]);
      materialFacet(ctx,6,[[-width*.51,3],[-width*.89,-length*.48],[-width*.61,-length*.69],[0,-length*.94],[width*.1,-length*.73],[width*.54,-length*.63],[width*.87,-length*.41],[width*.54,1]],.68,i*72+11);
      stroke(ctx,"#f3924e",1.35,[[0,-length*.87],[-width*.14,-length*.57],[width*.04,-length*.33],[-width*.26,1]]);
      for(let j=0;j<16;j++) {
        const sx=(hash(i*177+j*379)-.5)*width*1.25;
        const sy=-length*(hash(i*73+j*83)*.55+.18);
        ctx.fillStyle=j%3===0?"#eca35a":"#74352b";
        ctx.fillRect(Math.round(sx),Math.round(sy),1+hash(j*53)*4,2);
      }
      ctx.restore();
    }
    ctx.restore();
  }

  function brick(ctx,warm,time) {
    ctx.fillStyle=warm?"#351f21":"#422426";
    ctx.fillRect(0,0,384,216);
    for(let j=0;j<14;j++) for(let i=-1;i<12;i++) {
      const n=j*53+i*219;
      const x=34*i-(j%2)*16;
      const y=j*15;
      const lum=hash(n);
      ctx.fillStyle=["#743c31","#8f442f","#9c4c34","#aa5737"][Math.floor(lum*4)];
      ctx.fillRect(x+1,y+1,32-hash(n+17)*2,13);
      stroke(ctx,lum>.4?"#bf7247":"#a3563c",1,[[x+2,y+2],[x+30,y+2],[x+32,y+4]]);
      for(let k=0;k<8;k++) {
        ctx.fillStyle=k%2?"#63312c":"#ad643e";
        ctx.fillRect(Math.floor(x+2+hash(n+k*23)*28),Math.floor(y+4+hash(n+k*43)*9),1+hash(n+k*71)*4,1);
      }
    }
    for(let row=0;row<3;row++) for(let col=0;col<4;col++) material(ctx,7,col*120-(row%2)*30,row*78,120,78,.62);
    const shadowing=ctx.createLinearGradient(0,0,0,216);
    shadowing.addColorStop(0,warm?"#2819216b":"#301e2350");
    shadowing.addColorStop(.49,"#4e2e2100");
    shadowing.addColorStop(1,"#291b26c9");
    ctx.fillStyle=shadowing;
    ctx.fillRect(0,0,384,216);
    if(warm) {
      const flicker=.88+Math.sin(time*11)*.03;
      for (const x of [70,334]) {
        const light=ctx.createRadialGradient(x,58,2,x,71,79);
        light.addColorStop(0,`rgba(255,179,73,${flicker*.44})`);
        light.addColorStop(1,"#e7a14b00");
        ctx.fillStyle=light;
        ctx.fillRect(x-82,0,164,168);
        stroke(ctx,"#211821",2,[[x,0],[x,24]]);
        shape(ctx,"#654438",[[x-13,33],[x-8,25],[x+8,25],[x+13,33]]);
        stroke(ctx,"#ffd498",2,[[x-13,33],[x+13,33]]);
      }
    }
  }

  let roomRoute;
  function room(ctx, time, p, outcome) {
    brick(ctx,true,time);
    shape(ctx,"#68412e",[[0,164],[384,164],[384,216],[0,216]]);
    for(let i=0;i<9;i++) {
      const y=165+i*i*.78;
      if (y>217) continue;
      stroke(ctx,i%2?"#a86d42":"#4a3228",1,[[0,y],[384,y]]);
    }
    const hole=clamp((p-.43)/.23);
    ctx.save();
    ctx.translate(122,112);
    ctx.scale(hole,hole);
    shape(ctx,"#311f22",[[-75,-8],[-65,-40],[-43,-52],[-31,-63],[8,-61],[22,-55],[39,-50],[64,-42],[66,-22],[80,-10],[71,7],[66,28],[38,41],[15,45],[-20,44],[-52,31],[-69,15]]);
    const holeEdge=[[-66,-5],[-57,-34],[-29,-49],[5,-53],[30,-45],[56,-34],[67,-11],[61,12],[32,31],[-18,34],[-47,25]];
    if(hole>.01) {
      if(!roomRoute) {
        roomRoute=document.createElement("canvas");
        roomRoute.width=384;
        roomRoute.height=216;
        const plate=roomRoute.getContext("2d");
        plate.imageSmoothingEnabled=false;
        drawWorld(plate,"chase",time,time*SPEED,0,true);
      }
      ctx.beginPath();
      holeEdge.forEach(([x,y],i)=>i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(roomRoute,-73,-58,150,108);
    }
    ctx.restore();
    if(p<.55) crack(ctx,122,105,.7+smooth((p-.23)/.25),false);
    const ringProgress=smooth((p-.5)/.5);
    const ring=235-ringProgress*28;
    shape(ctx,"#202842",[[ring,157],[384,157],[384,193],[ring,193]]);
    shape(ctx,"#253970",[[ring,156],[384,156],[384,174],[ring,179]]);
    stroke(ctx,"#52618c",2,[[ring,177],[384,173]]);
    for (let i=0;i<65;i++) {
      const x=ring+hash(i*97)*(384-ring);
      const y=157+hash(i*33)*17;
      ctx.fillStyle=i%2?"#334b85":"#516091";
      ctx.fillRect(x|0,y|0,1+hash(i)*4,1);
    }
    for (const y of [114,133,150]) {
      stroke(ctx,"#2e1a23",5,[[ring+8,y+5],[384,y]]);
      stroke(ctx,y===114?"#be443d":"#c4a49a",3,[[ring+8,y+5],[384,y]]);
      stroke(ctx,"#edc0a2",.7,[[ring+8,y+4],[384,y-1]]);
    }
    stroke(ctx,"#3e252a",13,[[ring+8,109],[ring+8,173]]);
    stroke(ctx,"#963f3e",8,[[ring+8,109],[ring+8,173]]);
    stroke(ctx,"#de8275",1.5,[[ring+6,108],[ring+6,172]]);
    stroke(ctx,"#30202b",3,[[30,39],[31,67]]);
    shape(ctx,"#552327",[[19,64],[37,62],[44,72],[45,128],[41,138],[25,140],[18,131],[16,74]]);
    shape(ctx,"#a54340",[[21,67],[35,66],[40,73],[41,127],[36,135],[25,136],[19,128],[20,75]]);
    stroke(ctx,"#db7059",2,[[22,75],[23,126],[28,131]]);
    ctx.fillStyle="#bf895b";
    ctx.fillRect(288,55,47,44);
    ctx.fillStyle="#6f352a";
    ctx.font="bold 10px sans-serif";
    ctx.fillText("БОКС",298,67);
    shape(ctx,"#934634",[[299,74],[307,71],[312,74],[312,83],[306,90],[298,85]]);
    shape(ctx,"#a84f38",[[313,73],[322,73],[326,78],[325,85],[319,89],[313,84]]);
    if(p<.44) return;
    const age=clamp((p-.44)/.56);
    dust(ctx,128,171,age*.71,1.35);
    for(let i=0;i<22;i++) {
      const x=122+(hash(i*83)-.5)*(55+age*211);
      const y=146-Math.sin(age*Math.PI)*(43+hash(i*183)*48)+age*(24+hash(i*175)*31);
      const size=2+hash(i*177)*11;
      ctx.save();
      ctx.translate(x,y);
      ctx.rotate((hash(i*139)-.5)*age*5);
      ctx.fillStyle=i%3?"#a65940":"#583431";
      ctx.fillRect(-size*.5,-size*.3,size,size*.6);
      ctx.fillStyle="#c3885e";
      ctx.fillRect(-size*.5,-size*.3,size,1);
      ctx.restore();
    }
    const missed=outcome === "miss";
    const x=101+age*36;
    const y=115+age*63-Math.sin(Math.PI*age)*19;
    shadow(ctx,x,178,15+age*5,4,.45);
    const flip=clamp(age/.8);
    goblin(ctx,x,y,.85+age*.18,"front",time,age>.8?"run":missed?"fall":"jump",
      missed ? .72 : Math.sin(Math.PI*flip),flip);
  }

  function draw(ctx, frame) {
    const { section }=frame;
    const fatal=frame.recovery?.fatal ?? false;
    const time=fatal ? Math.min(frame.time,frame.recovery.at+.36) : frame.time;
    const id=section.id;
    const p=clamp((time-section.start)/(section.end-section.start));
    const event=frame.event ?? frame.current;
    const events=frame.events ?? (event?[event]:[]);
    const outcome=ev=>frame.results?.[ev.id] ?? (event?.id===ev.id?frame.outcome:null)
      ?? (frame.mode==="watch" && time>=ev.start ? "success" : null);
    const stage = name => events.find(ev=>ev.id===name);
    const mineBeams=id==="mine" ? events.filter(ev=>ev.beam) : [];
    const centreStrike=stage("guard-hammer");
    const beat = ev => ev.hit ?? (ev.start+ev.end)*.5;
    const motion=ev=>time-beat(ev);
    const zAt=ev=>FOOT-motion(ev)*SPEED;
    const visual=(ev,before=.57,after=.44)=>Math.sin(Math.PI*clamp((motion(ev)+before)/(before+after)));
    const inputEase=ev=>frame.inputs?.[ev.id] === undefined ? 1 : smooth((time-frame.inputs[ev.id])/.105);
    const chase=id==="chase" || id==="wall";
    const preturn=id==="chase"?smooth(p/.18):1;
    const swerving=id==="chase"&&preturn<1;
    const camera=swerving ? Math.sin(Math.PI*preturn)*.93 : 0;
    const inTunnel=id==="mine" || id==="guard" || id==="turn";
    const front=chase&&preturn>.57;
    const {moments,mineEntrance,fogGate,fogTraversal}=window.Level3Chart;
    const lens=inTunnel ? Math.max(mineLens(time),smooth((time-moments.fogGateStart+.27)/.98)) : 0;
    const corner=id==="guard" || id==="turn" ? mineCorner((time-turnStart)*SPEED,fogTraversal(turnStart).travelTime*SPEED) : null;
    const entrance=id==="mine" && time<moments.mineRunFull ? mineEntrance(time) : null;
    const passage=inTunnel ? fogTraversal(time) : null;
    const fogAge=time-moments.fogGateCrossing;
    const fogDepth=FOOT+(moments.fogGateCrossing-(passage?.travelTime ?? time))*SPEED;
    const exit=inTunnel && time>=moments.fogReveal && fogDepth>-.25 ? fogGate(time) : null;
    ctx.save();
    ctx.imageSmoothingEnabled=false;
    const floorStrike=mineBeams.find(({beam})=>time>=beam.impact && time<beam.impact+.16);
    const logShake=floorStrike ? 1-smooth((time-floorStrike.beam.impact)/.16) : 0;
    const hammerAge=centreStrike ? time-centreStrike.hit : -1;
    const sideStrike=stage("guard-side");
    const dashCue=events.find(ev=>ev.quickDodge && time>=ev.start && time<ev.hit+.46);
    const dashPress=dashCue && frame.inputs?.[dashCue.id];
    const dodge=dashCue && (dashPress!==undefined || frame.mode==="watch")
      ? guardDash(time,dashCue.hit,dashPress) : null;
    const hammerShake=hammerAge>=0 ? .9*(1-smooth(hammerAge/.19)) : 0;
    const shake=Math.max(entrance?.shake ?? 0,exit?.shake ?? 0,logShake,hammerShake);
    if (shake && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      const zoom=1+.036*shake;
      const jitterX=Math.round(2.1*shake*Math.sin(time*47));
      const jitterY=Math.round(2.8*shake*Math.sin(time*71+.6));
      ctx.fillStyle="#140e12";
      ctx.fillRect(0,0,384,216);
      ctx.translate(192+jitterX,108+jitterY);
      ctx.scale(zoom,zoom);
      ctx.translate(-192,-108);
    }
    if(fatal) {
      const drop=smooth((frame.time-frame.recovery.at-.18)/.56);
      const settle=smooth(frame.defeatAge ?? 0);
      const scale=1+drop*.11+settle*.045;
      ctx.fillStyle="#22171c";
      ctx.fillRect(0,0,384,216);
      ctx.translate(192+drop*7,108-drop*9-settle*7);
      ctx.rotate(drop*.14+settle*.045);
      ctx.scale(scale,scale);
      ctx.translate(-192,-108);
    }
    const wall=stage("wall");
    const breakAt=moments.wallBreak ?? (wall ? beat(wall)+.39 : section.start+(section.end-section.start)*.74);
    const wallClose=breakAt-.25;
    const wallReverse=breakAt-.14;
    if(id==="wall" && time>wallClose && !fatal) {
      if(time<wallReverse) {
        brick(ctx,false,time);
        crack(ctx,190,103,smooth((time-wallClose)/(wallReverse-wallClose)),false);
      } else {
        const roomProgress=time<breakAt ? .4+.04*clamp((time-wallReverse)/(breakAt-wallReverse))
          : .44+.56*clamp((time-breakAt)/(section.end-breakAt));
        room(ctx,time,roomProgress,wall?outcome(wall):null);
      }
      ctx.restore();
      return;
    }
    const strideTime=entrance?.travelTime ?? passage?.travelTime ?? time;
    const travel=corner?.travel ?? (front ? section.start*SPEED-(time-section.start)*SPEED : strideTime*SPEED);
    const launching=moments.surfLaunch ?? (section.start+.1);
    const landDepth=Math.max(.001,FOOT+(launching+.18-time)*SPEED);
    const shore=id==="rock" ? Math.max(0,39*(1-smooth((p-.28)/.46))-.35)
      : id==="water" ? -landDepth : Infinity;
    let gap=null;
    if (inTunnel) {
      const horizon=mineHorizon(lens);
      for (const obstacle of events) {
        if (!obstacle.recoverFor) continue;
        const near=FOOT+(obstacle.end-time)*SPEED;
        const far=near+obstacle.width;
        if (near<horizon && far>-.1) {
          gap={near,far};
          break;
        }
      }
    }
    const arrowPorts=[];
    let flamePort;
    if (inTunnel) {
      for (const event of events) {
        const flame=event.wallFlame;
        if (!event.arrowSide && !flame) continue;
        const age=time-event.hit;
        const z=FOOT+((flame ? event.end : event.hit)-time)*SPEED;
        const reveal=smooth((25-z)/7);
        if (z< -1.5 || reveal<=0) continue;
        const side=event.arrowSide ?? 1;
        const height=flame?.height ?? ARROW_HEIGHT;
        const lane=mineWallLane(z,travel,side,height)-side*(flame ? .21 : .14);
        if (flame) {
          const jet=guardFlamePressure(time,event);
          const signal=jet;
          flamePort={z,lane,height,reveal,signal,jet,age,event,flame};
          arrowPorts.push(flamePort);
        } else {
          const signal=age<0 ? smooth((age+.77)/.59)*(.68+.32*smooth((age+.20)/.16))
            : 1-smooth(age/.18);
          arrowPorts.push({z,lane,height,reveal,signal,age,event});
        }
      }
    }
    const redFloorStart=moments.fogGateCrossing*SPEED+FOOT+3.0;
    drawWorld(ctx,id,time,travel,camera,front,shore,lens,gap,arrowPorts,redFloorStart,corner);
    const flameAhead=flamePort && flamePort.z>FOOT+.54;
    if (flameAhead) drawWallFlame(ctx,flamePort,time,camera,lens);
    const distantFog=exit ? {z:fogDepth+1.6,opacity:smooth((time-moments.fogReveal)/.86)} : null;
    if (distantFog) mineFog(ctx,distantFog,camera,lens,time);
    const gateDepth=entrance ? 3.05-entrance.distance*SPEED : fogDepth;
    const door=entrance ? {...entrance,opensAt:moments.mineDoorStart,stopsAt:moments.mineDoorOpen} : exit;
    const entryLamps=door && gateDepth<27 ? mineEntranceLamps(gateDepth,camera,lens) : [];
    if (exit) {
      const visibility=.62*smooth((27-gateDepth)/6);
      for (const lamp of entryLamps) lamp.strength*=visibility;
    }
    if (door && gateDepth>=0 && gateDepth<27) {
      drawMineDoor(ctx,gateDepth,door,time,camera,lens,entryLamps);
      if (exit) {
        const [x,y,s]=project(gateDepth-.42,0,9,camera,lens);
        fog(ctx,x,y,139*s,27*s,distantFog.opacity*(.43+.64*exit.open),time+.4);
      }
    }

    const [charX,charY,charScale]=project(FOOT,0,0,camera,lens);
    let vertical=0;
    let platformRun;
    let lateral=0;
    let move=entrance && entrance.pace<.035 ? "stand" : "run";
    let power=0;
    let flip=0;
    const heartsLost=ev=>outcome(ev)==="miss";
    for (const ev of events) {
      const age=motion(ev);
      if(age<-.42 || age>.68) continue;
      const result=outcome(ev);
      if(result==="success") {
        if (ev.platform || ev.quickDodge || ev.action==="run-under" || ((ev.spikes || ev.jumpClearance !== undefined) && frame.mode!=="watch")) continue;
        let strength=visual(ev,.32,.55)*inputEase(ev);
        let turn=clamp((age+.32)/.87);
        if (ev.spikes || ev.arrowSide) {
          turn=ev.arrowSide ? clamp((age+.06)/.32) : clamp((age+.14)/.34);
          strength=Math.sin(Math.PI*turn);
        }
        if (ev.beam) {
          const crest=ev.end;
          const lift=Math.max(beat(ev)-.36,frame.inputs?.[ev.id] ?? ev.start);
          strength=(time<crest ? smooth((time-lift)/(crest-lift)) : 1-smooth((time-crest)/.34))*inputEase(ev);
          turn=clamp((time-lift)/(crest+.34-lift));
        }
        const dash=ev.action==="dash";
        if(dash) lateral=Math.max(lateral,39*strength);
        if(!dash) vertical=Math.max(vertical,(ev.id==="gap"||ev.recoverFor?47:35)*strength);
        if(dash && strength>Math.max(.09,power)) move="dash";
        if(!dash && strength>Math.max(.09,power)) {
          move="jump";
          flip=frame.inputs?.[ev.id] === undefined ? turn : frame.jumpRotation ?? turn;
        }
        power=Math.max(power,strength);
      }
    }
    if (dodge?.offset>0) {
      lateral=dodge.offset;
      move="dash";
      power=.55+.45*dodge.speed;
      vertical=Math.max(vertical,dodge.speed*4);
    }
    let nearLog;
    let guardHammer;
    let crushedGuard,burningGuard;
    const nearSpikes=[];
    const trapLights=[];
    if(id==="mine") {
      for (const obstacle of mineBeams.toReversed()) {
        const travelToContact=FOOT+(obstacle.end-time)*SPEED;
        if (travelToContact< -4 || travelToContact>27) continue;
        const pose=window.Level3Chart.mineLogMotion(time,obstacle);
        const shot={...pose,beam:obstacle.beam,z:travelToContact+pose.lead,mountZ:travelToContact+pose.anchorLead,
          strikeZ:travelToContact+pose.impactLead};
        logMounts(ctx,shot,time,camera,lens);
        logImpactDust(ctx,shot,camera,lens);
        if (shot.z>FOOT+.02) log(ctx,shot,camera,lens,time);
        else if (shot.z>=-1.86) nearLog=shot;
      }
      for (const ev of events.toReversed()) {
        if (!ev.spikes) continue;
        const ceiling=ev.spikes==="ceiling";
        const z=FOOT+((ceiling ? ev.hit : ev.end)-time)*SPEED;
        if (z< -1.02 || z>20) continue;
        const age=time-ev.hit;
        const amount=age<0 ? .14*smooth((age+.77)/.49)+.86*smooth((age+.105)/.105)
          : 1-smooth((age-.098)/.17);
        if (z>0 && z<14.5) trapLights.push({z,height:ceiling ? 155-49*amount : 0,amount});
        if (z>FOOT) spikeRow(ctx,z,camera,amount,lens,ceiling,age);
        else nearSpikes.push({z,amount,ceiling,age});
      }
    }
    if(id==="guard") {
      const approach=smooth((time-section.start-.38)/.88);
      const wallFire=stage("guard-flame");
      const {burn,targetLane}=wallFire.wallFlame;
      const logBeat=stage("guard-roll");
      const sideAge=motion(sideStrike);
      const hammer=hammerPose(time,centreStrike.hit);
      const sideWind=smooth((sideAge+.60)/.31)*(1-smooth(sideAge/.24));
      const sideHit=smooth((sideAge+.153)/.153)*(1-smooth(sideAge/.19));
      const sidestep=smooth((time-centreStrike.end-.105)/.43);
      const lane=targetLane*sidestep-.42*sideHit;
      const brace=smooth((sideAge-.31)/.41);
      const z=FOOT+1.66-1.60*sidestep+16.7*(1-approach)-.54*hammer.drop+.50*brace;
      const [x,y,s]=project(z,lane,0,camera,lens);
      const scale=s*(1.60-.23*sidestep);
      const strikeZ=Math.max(-.35,zAt(centreStrike));
      const telegraph=smooth((hammerAge+.49)/.20)*(1-smooth((hammerAge+.021)/.021));
      const sideWarning=smooth((sideAge+.53)/.22)*(1-smooth((sideAge+.021)/.021));
      const heat=Math.max(.98*smooth((hammerAge+.56)/.24)*(1-smooth((hammerAge+.115)/.15)),
        .78*sideWind*(1-smooth((sideAge+.105)/.15)));
      if (telegraph>0) hammerTarget(ctx,strikeZ,camera,lens,telegraph);
      if (sideWarning>0) hammerTarget(ctx,zAt(sideStrike),camera,lens,sideWarning*.92);
      const reveal=smooth((time-moments.fogThins+.055)/.37);
      if (hammerAge<.32 && reveal>.15) trapLights.push({z,height:51,amount:reveal});
      const targets={
        centre:project(strikeZ,0,9,camera,lens),
        high:project(FOOT,0,35,camera,lens)
      };
      const local=([ax,ay])=>[(ax-x)/scale,(ay-y)/scale];
      if (time<burn) {
        ctx.save();
        clipMineRidge(ctx,z,camera,lens,lane-.69,lane+.69);
        ctx.globalAlpha=reveal;
        shadow(ctx,x,y,36*s,5.5*s,.68);
        guardHammer=drawGuard(ctx,x,y,scale,time,{...hammer,sideWind,sideHit,heat,
          centre:local(targets.centre),highStrike:local(targets.high),
          frontWeapon:hammer.drop>.62 || sideHit>.68});
        ctx.restore();
      } else {
        const burnPose=guardBurnPose(time-burn);
        if (!burnPose.ended) {
          const stagger=smooth(burnPose.age/.27);
          const settle=smooth(burnPose.crumbleAge/.53);
          const shoulder=smooth((burnPose.age-.25)/.43);
          const [bx,by,bs]=project(z+.32*stagger+.84*settle,lane+.12*stagger+.28*shoulder,0,camera,lens);
          shadow(ctx,bx,by,(36-13*settle)*bs,5.5*bs,.68*(1-settle));
          burningGuard=[bx,by,bs*1.37,time,burnPose];
          drawBurningGuard(ctx,...burningGuard,false);
        }
      }

      if (hammerAge>=0 && hammerAge<.31) {
        const [sx,sy,ss]=project(strikeZ,0,0,camera,lens);
        crack(ctx,sx,sy-2,smooth(hammerAge/.11),true);
        hammerShockwave(ctx,strikeZ,camera,lens,clamp(hammerAge/(centreStrike.end-centreStrike.hit)));
        dust(ctx,sx,sy,hammerAge,ss*1.07,["#784238","#c49569","#f3bb76"]);
      }
      if (sideAge>=-.08 && sideAge<.19) {
        const [sx,sy,ss]=targets.high;
        arc(ctx,sx,sy,ss,1-smooth(Math.abs(sideAge)/.19),true);
      }

      const rolling=logBeat.rolling;
      const roll=guardRollMotion(time,logBeat);
      const travelToContact=FOOT+(logBeat.end-time)*SPEED;
      const victimZ=travelToContact+rolling.victimLead;
      const impactAge=time-rolling.victim;
      const shot={...roll,beam:rolling,rolling:true,z:travelToContact+roll.lead,
        mountZ:travelToContact+roll.anchorLead,strikeZ:travelToContact+roll.impactLead};
      if (time>wallFire.hit+.08) {
        logMounts(ctx,shot,time,camera,lens);
        logImpactDust(ctx,shot,camera,lens);
        rollingWake(ctx,shot,camera,lens);
      }
      if (time>wallFire.wallFlame.off && impactAge<.12) {
        const [gx,gy,gs]=project(victimZ-Math.max(0,impactAge)*5,0,0,camera,lens);
        ctx.save();
        clipMineRidge(ctx,victimZ,camera,lens,-.73,.73);
        ctx.globalAlpha*=smooth((time-wallFire.wallFlame.off)/.42);
        shadow(ctx,gx,gy,35*gs,4*gs,.64);
        if (impactAge<0) drawGuard(ctx,gx,gy,gs*1.65,time*.83,{raise:0,drop:0,recover:0,centre:[0,0]});
        else drawRollingHit(ctx,gx,gy,gs*1.65,time*.83,impactAge);
        ctx.restore();
      }
      if (impactAge>=0 && impactAge<.71) {
        crushedGuard=[impactAge,victimZ,shot.z-.55,(z,lane,height)=>project(z,lane,height,camera,lens)];
        drawRollingDebris(ctx,...crushedGuard,false);
      }
      if (time>wallFire.hit+.08) {
        if (shot.z>FOOT+.02) log(ctx,shot,camera,lens,time);
        else if (shot.z>=-1.86) nearLog=shot;
      }
    }
    if(id==="turn") {
      const tv=corner.joint+6.6;
      if(corner.yaw>.92 && corner.depth(tv,-1.76)>.63 && tv<20) television(ctx,tv,corner,time);
      const steps=events.filter(ev=>ev.platform);
      platformRun=stepRoute(time,steps,frame.inputs ?? {},frame.results,frame.mode==="watch");
      for(let i=steps.length-1;i>=0;i--) {
        const ev=steps[i];
        const pose=stepPlatformPose(time,ev);
        const z=zAt(ev)-pose.front;
        if(z+ev.platform.length>-.85 && z<19) {
          const at=(depth,lane,height)=>corner.at(depth,ev.platform.lane+lane,height);
          stonePlatform(ctx,z,ev.platform,at,outcome(ev) ? 0 : pose.vigil,170+i*337);
          if(ev.reward && !outcome(ev) && z>-.5) cereal(ctx,z+1.25,camera,ev.platform.height,time,corner.at);
        }
      }
    }
    if(id==="fire") {
      const sword=stage("swordsman");
      const flames=stage("flame");
      const caster=stage("pyro");
      if(p>.66) {
        const launch=moments.surfLaunch ?? (section.end+.1);
        const crossDepth=FOOT+Math.max(0,launch+.25-time)*SPEED;
        waterMouth(ctx,crossDepth+.64,camera,time,smooth((p-.66)/.33));
        woodenCross(ctx,crossDepth,camera,0);
      }
      if(caster && zAt(caster)>-1) {
        const [x,y,s]=project(Math.min(43,zAt(caster)),0,0,camera);
        shadow(ctx,x,y,19*s,4*s,.72);
        enemy(ctx,"pyro",x,y,s*(motion(caster)>.18?.7:.97),time,"throw",flames?visual(flames,.41,.3):.17);
      }
      if(sword && zAt(sword)>-1) {
        const [x,y,s]=project(zAt(sword),.72,0,camera);
        shadow(ctx,x,y,18*s,4*s,.63);
        enemy(ctx,"knight",x,y,s,time,"center",visual(sword));
        if(Math.abs(motion(sword))<.3) crack(ctx,charX,charY-3,smooth((motion(sword)+.1)/.2),true);
      }
      if(flames && zAt(flames)>-1 && motion(flames)>-.58) {
        const [x,y,s]=project(zAt(flames),0,1,camera);
        for(let i=0;i<32;i++) {
          const xx=x+(i-16)*5*s;
          const h=7+Math.sin(time*19+i*.6)*4+hash(i*79)*7;
          shape(ctx,i%3?"#f78336":"#fdbb65",[[xx-4*s,y],[xx-2*s,y-3*s],[xx+4*s,y-h*s],[xx+3*s,y-3*s],[xx+7*s,y]]);
        }
        stroke(ctx,"#ffeebc",1.5*s,[[x-79*s,y+1],[x+79*s,y+1]]);
      }
    }
    if(id==="water") {
      const launch=moments.surfLaunch ?? (section.start+.1);
      const reward=moments.surfHeart ?? (section.end-.65);
      const mounting=smooth((time-launch+.04)/.48);
      const rampIn=FOOT+(reward-.24-time)*SPEED;
      const rampFlight=clamp((time-reward+.33)/.65);
      const jump=Math.max(0,Math.sin(Math.PI*rampFlight));
      if(rampIn>-.8) ramp(ctx,rampIn,camera);
      if(time<reward) heart(ctx,FOOT+(reward-time)*SPEED,camera,time,true);
      vertical=jump*35;
      const crossDepth=FOOT+Math.max(0,launch+.25-time)*SPEED*(1-mounting*.3);
      woodenCross(ctx,crossDepth,camera,mounting,vertical);
      if(mounting>.29) {
        move=jump>.12?"jump":"surf";
        power=jump;
        flip=rampFlight;
        if(FOOT>=landDepth) {
          const waterline=project(landDepth,0,0,camera)[1];
          wake(ctx,charX,charY+7,time,(1-jump*.87)*mounting,waterline);
        }
      }
      if(p>.77){
        const [rx,ry,rs]=project(10+28*(1-p),0,0,camera);
        rockFace(ctx,rx,ry,31*rs,17*rs,palettes.water,197);
      }
    }
    if(id==="rock") {
      const obstacle=stage("rock");
      const age=obstacle?motion(obstacle):-1;
      const win=obstacle?outcome(obstacle)==="success":false;
      const [rx,ry,rs]=project(Math.max(-.8,obstacle?zAt(obstacle):5),0,0,camera);
      if(age<.4) rockFace(ctx,rx,ry,35*rs,21*rs,palettes.water,197);
      if(age<.1) {
        woodenCross(ctx,FOOT,camera,1);
        if(move==="run") move="surf";
      } else if(age<.75) {
        woodenCross(ctx,Math.max(-.8,FOOT-age*4.4),camera,.94+(win?.05:0),win?0:Math.sin(age*12)*13);
        if(!win) dust(ctx,rx,ry,age-.1,1.6,["#88cbf5","#c6e7ed","#4c94c8"]);
      }
      wake(ctx,charX,charY+7,time,clamp(1-age*4));
      if(p>.25) fog(ctx,192,camera+94,148+p*90,80+p*40,smooth((p-.25)/.75),time);
    }
    if(id==="rot" || id==="platform" || id==="chase") {
      const center=stage("warrior-center") ?? stage("chase-center") ?? stage("chase-dash");
      const low=stage("warrior-low") ?? stage("chase-low");
      const second=stage("chase-dash");
      const leap=stage("chase-jump");
      const high=stage("warrior-platform");
      const gap=stage("gap");
      const strike=ev=>ev?visual(ev,.32,.35):0;
      const central=Math.max(strike(center),strike(second));
      const sweep=Math.max(strike(low),strike(leap));
      if(id==="platform") {
        if(high && zAt(high)>-3) {
          const near=Math.max(-.8,zAt(high)-.9);
          boxPlatform(ctx,near,near+5.9,0,1.28,24,camera,true);
          if(outcome(high)==="success") vertical+=18*visual(high,.11,.7)*inputEase(high);
        }
        if(gap && zAt(gap)>-1.6) pit(ctx,Math.max(-.8,zAt(gap)-1),camera);
      }
      if(id==="chase" && leap && second && outcome(second)==="success" && motion(leap)<.6 && motion(leap)>-.5) {
        const hold=smooth((motion(second)+.17)/.29)*(1-smooth((motion(leap)-.19)/.39))*inputEase(second);
        lateral=Math.max(lateral,40*hold);
      }
      let woman=p<.28&&id==="rot" ? 16-9*smooth(p/.28):4.7;
      woman=woman-(central+sweep)*1.1+(id==="platform"?smooth((p-.39)/.27)*12:0);
      if(id!=="chase" || preturn>.42) {
        const [x,y,s]=project(woman,.53,0,camera);
        ctx.save();
        if(id==="chase") ctx.globalAlpha=smooth((preturn-.42)/.55)*.91;
        if(id==="platform") ctx.globalAlpha=1-smooth((p-.60)/.15);
        shadow(ctx,x,y,22*s,5*s,.61);
        enemy(ctx,id==="chase"?"ghost":"warrior",x,y,s*1.3,time,central>sweep?"center":"sweep",Math.max(central,sweep));
        if(sweep>.12) arc(ctx,x-19*s,y-12*s,s,sweep,id==="chase");
        if(central>.5) crack(ctx,charX,charY-11,(central-.47)*1.8,true);
        ctx.restore();
      }
      const bloom=moments.flowerBloom ?? (section.start+(section.end-section.start)*.65);
      if(id==="platform" && time>bloom-.13) {
        const approach=smooth((time-bloom+.13)/(section.end-bloom+.13));
        flower(ctx,FOOT+11*(1-approach),camera,smooth((approach-.3)/.7),time);
      }
      if(id==="chase" && preturn<.82) flower(ctx,FOOT+smooth(preturn)*9,camera,1-smooth(preturn/.45),time);
      if(id==="rot" && p<.13) fog(ctx,192,119,178,84,1-smooth(p/.13),time);
    }
    if(id==="wall") {
      const close=smooth((time-section.start)/(wallClose-section.start));
      const [x,y,s]=project(13*(1-close),0,0,camera);
      ctx.save();
      ctx.beginPath();
      ctx.rect(x-225*s,y-251*s,450*s,252*s);
      ctx.clip();
      ctx.translate(x-225*s,y-251*s);
      ctx.scale(Math.max(.25,s*1.48),Math.max(.25,s*1.32));
      brick(ctx,false,time);
      ctx.restore();
    }

    const jumpPower=frame.jumpPower ?? 0;
    vertical=Math.max(vertical,jumpPower*35);
    if (jumpPower>.08 && (move==="stand" || move==="run" || move==="surf" || move==="jump")) {
      move="jump";
      power=Math.max(power,jumpPower);
      flip=frame.jumpRotation ?? 0;
    }
    if (platformRun?.airborne) {
      move="jump";
      power=Math.sin(Math.PI*platformRun.progress);
      flip=platformRun.progress;
      vertical=0;
    } else if (platformRun?.height>0 && frame.jumpAt===platformRun.press) {
      move="run";
      vertical=0;
    }
    const jumpDepth=move==="jump" && !platformRun?.airborne ? .62*power*(front ? -1 : 1) : 0;
    const [baseX,baseY,baseScale]=platformRun ? corner.at(FOOT+jumpDepth,platformRun.lane,platformRun.height)
      : jumpDepth ? project(FOOT+jumpDepth,0,0,camera,lens) : [charX,charY,charScale];
    let x=baseX-lateral;
    let y=baseY-vertical;
    const groundY=platformRun ? corner.at(FOOT+jumpDepth,platformRun.lane,platformRun.floor)[1] : baseY;
    const jumpLift=Math.max(0,groundY-baseY)+vertical;
    let shadowX=x,shadowY=groundY+1,shadowWidth=18-jumpLift*.13;
    const recovery=frame.recovery && (fatal || frame.time<frame.recovery.until) ? frame.recovery : null;
    let recoveryScale=1, reentry=0, falling=false, hidden=false;
    if (recovery) {
      const phase=clamp((frame.time-recovery.at)/(recovery.until-recovery.at));
      if (phase<.38) {
        const drop=phase/.38;
        move="fall";
        power=.24+.91*drop;
        recoveryScale=1-.23*drop;
        if (recovery.kind==="pit") {
          x=charX+7*drop;
          y=charY+126*drop*drop;
          falling=true;
        } else {
          const offscreen=recovery.direction<0 ? -34 : 418;
          x=charX+(offscreen-charX)*(1-(1-drop)**2);
          y=charY-35*recovery.lift*(1-drop)-36*Math.sin(Math.PI*drop)+72*drop**2;
          power*=recovery.direction<0 ? 1 : -1;
        }
        dust(ctx,charX,charY,phase*.63,.68,["#3d2831","#83604e","#b08a69"]);
      } else if (phase<.44 || fatal) {
        hidden=true;
      } else {
        reentry=(phase-.44)/.56;
        x=charX-(charX+27)*(1-reentry)**2;
        y=60+(charY-60)*reentry**1.56-Math.sin(Math.PI*reentry)*14;
        move=reentry>.94 ? "run" : "fall";
        power=.68*(1-reentry);
        recoveryScale=.71+.29*smooth(reentry);
        shadowX=x;
        shadowY=charY+1;
        if (reentry>.92) dust(ctx,x,charY,(reentry-.92)*1.8,.53,["#513a35","#986950","#c2956c"]);
      }
    }
    const footing=!gap || FOOT+jumpDepth<gap.near || FOOT+jumpDepth>gap.far;
    const showShadow=footing && (!recovery || reentry>.86);
    const light=inTunnel ? mineLightAt(travel,FOOT+jumpDepth,time) : null;
    if (light?.strength>.06 && showShadow && !fatal) {
      const [tipX,tipY]=project(FOOT+jumpDepth+light.shadowDepth,light.shadowLane,0,camera,lens);
      const width=shadowWidth*.54;
      const jointX=shadowX+(tipX-shadowX)*.66;
      const jointY=shadowY+(tipY-shadowY)*.66;
      ctx.save();
      ctx.globalAlpha=.54*light.strength*clamp(1-vertical*.016);
      shape(ctx,"#110912",[[shadowX-width,shadowY],[jointX-width*.79,jointY],
        [tipX-width*.44,tipY],[tipX+width*.39,tipY-1],
        [jointX+width*.69,jointY],[shadowX+width,shadowY]]);
      ctx.restore();
    }
    if (showShadow) shadow(ctx,shadowX,shadowY,shadowWidth,4,clamp(.62-vertical*.009));
    const turnLean=id==="turn" ? -.10*Math.sin(2*corner.yaw) : 0;
    const heroScale=(.90+(chase ? .32*smooth((preturn-.47)/.53) : 0))*baseScale/charScale*recoveryScale;
    const poseTime=move==="stand" ? time : strideTime;
    const heroView=swerving&&preturn>.24&&preturn<.68 ? "side" : front ? "front" : "back";
    let streaks;
    if (!hidden) {
      ctx.save();
      if (falling && gap && gap.near>-.1) {
        const [,rimY]=project(gap.near,0,0,camera,lens);
        ctx.beginPath();
        ctx.rect(0,0,384,rimY+1);
        ctx.clip();
      }
      if (frame.recovery && !fatal && (!recovery || reentry>0)
        && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
        && Math.floor((frame.time-frame.recovery.at)/.075)%2===0) ctx.globalAlpha*=.26;
      if (dodge && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
        streaks=dashAfterimages(ctx,baseX,y,heroScale,heroView,time,poseTime,dashCue.hit,dashPress,dodge);
      }
      if (turnLean) {
        ctx.translate(x,y);
        ctx.rotate(turnLean);
        ctx.translate(-x,-y);
      }
      const lean=move==="dash" && dodge?.direction===1 ? -power : power;
      goblin(ctx,x,y,heroScale,heroView,poseTime,move,lean,flip,passage?.pace ?? 1);
      ctx.restore();
    }
    for (const {z,amount,ceiling,age} of nearSpikes) spikeRow(ctx,z,camera,amount,lens,ceiling,age);
    if (nearLog) log(ctx,nearLog,camera,lens,time);
    if (guardHammer?.frontWeapon) drawHammer(ctx,...guardHammer.position);
    for(const ev of events) {
      const since=motion(ev);
      if (!ev.platform && outcome(ev)==="success" && ev.action!=="dash" && since>.21 && since<.6) dust(ctx,x,charY,since-.21,.56);
    }
    if (!recovery && platformRun?.landAge>=0 && platformRun.landAge<.22) {
      dust(ctx,shadowX,shadowY,platformRun.landAge,.62,["#726d70","#9c999b","#d4cfc5"]);
    }
    if(id==="rock" && p>.74) fog(ctx,192,111,225,129,.67*smooth((p-.74)/.26),time);
    if(light) {
      const ambient=.88-.24*smooth((time-16.05)/1.20)-.08*smooth((time-moments.fogGateCrossing)/.83);
      drawMineLighting(ctx,travel,camera,lens,ambient,entryLamps,x,y,light.strength,time,gap,trapLights,arrowPorts,distantFog,corner);
    }
    if (passage?.density>0) {
      veil(ctx,passage.density,time);
    }
    if (guardHammer) drawHammerGlow(ctx,...guardHammer.position);
    if (burningGuard) drawBurningGuard(ctx,...burningGuard,true);
    if (flamePort && !flameAhead) drawWallFlame(ctx,flamePort,time,camera,lens);
    if (crushedGuard) drawRollingDebris(ctx,...crushedGuard,true);
    if (streaks) dashStreaks(ctx,streaks);
    for (const {lane,height,age,event} of arrowPorts) {
      if (!event.arrowSide || age<0 || age>=.24) continue;
      ctx.save();
      ctx.globalAlpha*=.74;
      sideArrow(ctx,FOOT,lane,camera,lens,age/(event.end-event.hit),heartsLost(event),height);
      ctx.restore();
    }
    ctx.restore();
  }

  window.Level3RunnerView={ draw };
})();
