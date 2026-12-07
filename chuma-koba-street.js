(function () {
  "use strict";

  const {box,face,sprite,look,ease,mix}=globalThis.ChumaChapterLift;
  const clamp=n=>Math.max(0,Math.min(1,n));
  const west=-Math.PI/2;
  const manhole={x:104.5,y:.03,z:18.2};
  const first={x:117.8,y:.08,z:16.55};
  const glass={x:first.x+1.60,y:1.43,z:first.z};
  const cockpit=globalThis.ChumaKobaCues.cockpit;
  const chase=globalThis.ChumaKobaCues.street;
  const crater={west:108.10,east:112.95,north:13.0,south:23.5,bottom:-2.44};
  const second={x:110.60,y:-2.09,z:17.92};
  const crowbar={x:115.67,y:.024,z:18.71};
  const initial={x:128.68,y:17.28,z:17.10,yaw:-1.38,pitch:-.065};
  const point=(x,y,z,yaw=west,pitch=-.04,fov=57)=>({x,y,z,yaw,pitch,fov});
  const takeoff=point(125.36,17.03,first.z,west,-.10,68);
  const glassEye=point(glass.x+.89,2.18,first.z,west,-.52,69);
  const streetStart=point(115.95,1.56,18.05,west,.12,71);
  const farLanding=point(107.74,1.57,16.56,west+.38,-.26,65);
  const holeLip=point(104.76,1.54,18.14,west+.14,-.94,68);
  const goblin={x:127.34,y:15.71,z:17.42};
  const launcher={x:125.02,y:16.96,z:16.50};
  const air1=point(103.58,6.30,23.90),air2=point(107.38,6.05,12.11),air3=point(91.80,9.65,17.04);
  const art=new Map();
  let goblinPoses,pilotPoses,busArt,muralArt,rimArt,flameArt,smokeArt,streetCity;

  function picture(key,w,h,paint) {
    if (!art.has(key)) {
      const tile=document.createElement("canvas");
      tile.width=w;
      tile.height=h;
      const ctx=tile.getContext("2d");
      ctx.imageSmoothingEnabled=false;
      paint(ctx);
      art.set(key,tile);
    }
    return art.get(key);
  }

  const loadArt=name=>globalThis.ChumaImages.load(`assets/${name}.png`);
  const ready=Promise.all([loadArt("chuma-goblin-poses"),loadArt("chuma-dog-pilot"),loadArt("chuma-courtyard-bus"),
    loadArt("chuma-courtyard-mural"),loadArt("chuma-cockpit-rim"),loadArt("chuma-courtyard-flames"),
    loadArt("chuma-courtyard-smoke")]).then(([sheet,pilots,bus,mural,rim,flames,smoke])=>{
    if (sheet.naturalWidth!==2172 || sheet.naturalHeight!==724) throw new Error("Invalid Goblin poses");
    const horizontal=[137,34,132], width=594, y=29, height=678;
    goblinPoses=horizontal.map((offset,i)=>picture(`goblin-pose-${i}`,149,170,
      ctx=>ctx.drawImage(sheet,724*i+offset,y,width,height,0,0,149,170)));
    pilotPoses=[0,1].map(i=>picture(`pilot-pose-${i}`,148,106,ctx=>{
      ctx.imageSmoothingEnabled=true;
      ctx.drawImage(pilots,i*pilots.width/2,0,pilots.width/2,pilots.height,0,0,148,106);
      if(i===1) {
        ctx.globalCompositeOperation="destination-out";
        ctx.fillStyle="#000";ctx.beginPath();
        ctx.moveTo(0,0);ctx.lineTo(148,0);ctx.lineTo(148,46);ctx.lineTo(98,46);
        ctx.lineTo(89,54);ctx.lineTo(86,51);ctx.lineTo(77,57);ctx.lineTo(69,54);
        ctx.lineTo(65,59);ctx.lineTo(58,55);ctx.lineTo(53,50);ctx.lineTo(0,50);
        ctx.closePath();ctx.fill();
        ctx.globalCompositeOperation="source-over";
        ctx.fillStyle="#752528";ctx.fillRect(65,57,4,2);ctx.fillRect(76,56,6,3);ctx.fillRect(85,53,4,4);
      }
    }));
    busArt=picture("courtyard-bus",212,69,ctx=>{
      ctx.imageSmoothingEnabled=true;
      ctx.drawImage(bus,0,31,2188,672,0,0,212,69);
    });
    muralArt=picture("courtyard-mural",160,118,ctx=>{
      ctx.imageSmoothingEnabled=true;
      ctx.drawImage(mural,0,0,160,118);
    });
    rimArt=picture("courtyard-cockpit-rim",174,130,ctx=>{
      ctx.imageSmoothingEnabled=true;
      ctx.drawImage(rim,15,164,1416,763,0,0,174,130);
    });
    flameArt=Array.from({length:4},(_,i)=>picture(`courtyard-fire-${i}`,90,93,ctx=>{
      ctx.imageSmoothingEnabled=true;
      ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(90,0);ctx.lineTo(90,58);
      ctx.lineTo(66,93);ctx.lineTo(0,93);ctx.closePath();ctx.clip();
      ctx.drawImage(flames,i*543+36,80,463,421,0,0,90,93);
      ctx.globalCompositeOperation="destination-in";
      const fade=ctx.createLinearGradient(0,81,0,93);
      fade.addColorStop(0,"#fff");fade.addColorStop(1,"#fff0");
      ctx.fillStyle=fade;ctx.fillRect(0,0,90,93);
    }));
    smokeArt=Array.from({length:3},(_,i)=>[.16,.31,.49,.63,.79].map((alpha,j)=>
      picture(`courtyard-smoke-${i}-${j}`,92,86,ctx=>{
        ctx.imageSmoothingEnabled=true;
        ctx.globalAlpha=alpha;
        ctx.drawImage(smoke,i*724,0,724,693,0,0,92,86);
      })));
  });

  function pose(a,b,p) {
    return {x:mix(a.x,b.x,p),y:mix(a.y,b.y,p),z:mix(a.z,b.z,p),
      yaw:mix(a.yaw,b.yaw,p),pitch:mix(a.pitch,b.pitch,p),fov:mix(a.fov??58,b.fov??58,p)};
  }

  function path(t,points) {
    for (let i=1;i<points.length;i++) {
      const [at,b]=points[i];
      if (t>at) continue;
      const [start,a]=points[i-1];
      return pose(a,b,ease((t-start)/(at-start)));
    }
    return {...points.at(-1)[1]};
  }

  function dive(t) {
    const time=clamp((t-71.43)/(cockpit.glass-71.43));
    const camera=point(mix(takeoff.x,glassEye.x,time),mix(takeoff.y,glassEye.y,time**1.61),first.z,west,-.10,69);
    look(camera,pilotContact,ease((t-71.43)/.34));
    return camera;
  }

  function runToHatch(t) {
    const step=clamp((t-chase.farSide)/(chase.drainJump-chase.farSide));
    const camera=pose(farLanding,holeLip,step);
    camera.y+=.036*Math.sin(Math.PI*step*4)*Math.sin(Math.PI*step);
    camera.motion=1.02;
    return camera;
  }

  function lamp(camera,extra=[]) {
    const lamps=globalThis.ChumaChapterApartments.lights(camera);
    return [...extra,...lamps].slice(0,4);
  }

  function line(out,a,b,wide,material,shade=1) {
    const dx=b.x-a.x,dz=b.z-a.z;
    const span=Math.hypot(dx,dz);
    if (span<.001) return;
    const yaw=Math.atan2(dz,dx), off=wide*.5;
    const x=a.x+Math.sin(yaw)*off,z=a.z-Math.cos(yaw)*off;
    box(out,x,a.y,z,span,wide,wide,material,shade,{yaw,hingeX:x,hingeZ:z});
  }

  const sample=i=>Math.sin(i*12.934+782)*43758.7%1;
  const scatter=(n,i)=>Math.abs(sample(n+i));
  function rubble(out,c,count,span,h,seed) {
    for (let i=0;i<count;i++) {
      const a=i*2.399963, r=Math.sqrt(scatter(seed,i))*span;
      const x=c.x+Math.cos(a)*r,z=c.z+Math.sin(a)*r;
      const size=.04+scatter(seed+117,i)*h;
      box(out,x,c.y,z,size,.02+size*.28,size*(.54+scatter(seed+245,i)*.80),i%4===0 ? "brick" : "hallRiser",
        .75+i%5*.10,{yaw:i*.47,tiltX:i%3*.13});
    }
  }

  function road(out,removed,open) {
    const bands=removed ?
      [[90,95,16,30],[95,crater.west,11,26],[crater.east,127,11,26],[crater.west,crater.east,11,13],[crater.west,crater.east,23.5,26]]
      : [[90,104,11,26],[104,127,11,26]];
    if (open) {
      const radius=1.19;
      for (let i=bands.length-1;i>=0;i--) {
        const [left,right,front,back]=bands[i];
        if (right<manhole.x-radius || left>manhole.x+radius) continue;
        bands.splice(i,1,...[
          [left,Math.max(left,manhole.x-radius),front,back],[Math.min(right,manhole.x+radius),right,front,back],
          [Math.max(left,manhole.x-radius),Math.min(right,manhole.x+radius),front,manhole.z-radius],
          [Math.max(left,manhole.x-radius),Math.min(right,manhole.x+radius),manhole.z+radius,back],
        ].filter(segment=>segment[1]>segment[0]));
      }
    }
    for (const [left,right,front,back] of bands) box(out,left,-.19,front,right-left,.19,back-front,"streetAsphalt",1.12);
    box(out,17,-1.21,-35,73,1.10,105,"streetAsphalt",.77);
    box(out,90,-.46,-35,37,.38,45.95,"streetAsphalt",.83);
    box(out,90,-.46,26.05,37,.38,44,"streetAsphalt",.83);
    for (const z of [11,25.6]) {
      box(out,93,-.20,z,33.3,.27,.39,"hallRiser",1.12);
      for(let x=94;x<126;x+=1.38) box(out,x,.07,z-.052,1.35,.043,.48,"hallFloor",.94);
    }
    for (let n=0;n<28;n++) {
      const x=93+n*1.14,z=13.0+scatter(903,n)*10.8;
      if (removed && x>crater.west-.19 && x<crater.east+.19 ||
          open && Math.hypot(x-manhole.x,z-manhole.z)<1.70) continue;
      const w=.12+scatter(219,n)*.76;
      face(out,[[x,.005,z],[x+w,.005,z-.06],[x+w*1.53,.005,z+.02],[x+w*.43,.005,z+.075]],"dark",.69);
    }
    rubble(out,{x:121,y:.017,z:24.73},39,2.4,.31,871);
    rubble(out,{x:123,y:.017,z:11.81},38,2.0,.38,647);
    if (!removed) {
      for (let i=0;i<9;i++) {
        const z=13.7+i*.98,x=109.25+.018*i;
        const w=i%4===2 ? .77 : 1.26;
        face(out,[[x,.007,z],[x+w,.007,z+.034],[x+w-.10,.007,z+.39],[x-.05,.007,z+.36]],"concrete",.92);
      }
      return;
    }
    for (const z of [crater.north-.12,crater.south]) {
      box(out,crater.west-.07,crater.bottom,z,crater.east-crater.west+.14,-crater.bottom,.13,"hallRiser",.84);
      for (let i=0;i<10;i++) {
        const x=crater.west+i*(crater.east-crater.west)/10;
        const h=.14+scatter(672,i)*.44;
        box(out,x,-h,z-.09,.52,h,.35,"streetAsphalt",.87+i%5*.08,{topInset:[.033,.056,.03,.021]});
      }
    }
    for(const edge of [crater.west,crater.east]) {
      const side=edge===crater.west ? 1 : -1;
      for (let i=0;i<17;i++) {
        const z=crater.north+i*.617;
        const lip=.14+scatter(867,i)*.27;
        box(out,edge+Math.min(0,side*lip),crater.bottom,z,lip,2.26+scatter(74,i)*.10,.66,
          i%4===2 ? "brick" : "hallRiser",.67+i%5*.10,{topInset:[.037,0,.03,.044]});
        box(out,edge+Math.min(0,side*(lip+.12)),-.24,z,lip+.12,.29,.62,"road",.93+i%3*.08,
          {topInset:[0,.081,.014,.028]});
      }
    }
    box(out,crater.west,crater.bottom-.12,crater.north,crater.east-crater.west,.12,crater.south-crater.north,"hallRiser",.62);
    rubble(out,{x:110.12,y:crater.bottom+.01,z:18.14},55,2.1,.42,331);
  }

  function shed(out,x,z) {
    const w=2.13,d=1.88,eave=1.71,ridge=2.21;
    box(out,x-.10,-.04,z-.12,w+.20,.17,d+.24,"hallRiser",.86);
    box(out,x,.11,z,w,eave-.11,d,"foyerWood",.77);
    box(out,x+w-.12,.17,z+.24,.17,1.43,.88,"hallGreen",.81);
    box(out,x+w+.054,.88,z+.96,.061,.041,.093,"metal",1.20);
    for (let i=0;i<8;i++) {
      box(out,x+w-.015,.13,z+i*d/8,.038,1.47,.025,"wood",.56);
    }
    const ridgeZ=z+d*.49, farZ=z+d+.16;
    face(out,[[x-.17,eave,z-.16],[x+w+.15,eave,z-.16],[x+w+.15,ridge,ridgeZ],[x-.17,ridge,ridgeZ]],"cabSteel",1.20);
    face(out,[[x-.17,ridge,ridgeZ],[x+w+.15,ridge,ridgeZ],[x+w+.15,eave,farZ],[x-.17,eave,farZ]],"metal",.92);
    face(out,[[x+w+.01,eave,z],[x+w+.01,eave,z+d],[x+w+.01,ridge,ridgeZ]],"foyerWood",.90);
    for (let i=0;i<6;i++) {
      const seamX=x-.135+i*.467;
      face(out,[[seamX,eave+.014,z-.14],[seamX+.035,eave+.014,z-.14],
        [seamX+.035,ridge+.013,ridgeZ],[seamX,ridge+.013,ridgeZ]],"hallRiser",.84);
      face(out,[[seamX,ridge+.013,ridgeZ],[seamX+.035,ridge+.013,ridgeZ],
        [seamX+.035,eave+.014,farZ],[seamX,eave+.014,farZ]],"metal",1.13);
    }
  }

  function bark(out,a,b,base,tip) {
    const [x,y,z]=a,[endX,endY,endZ]=b;
    const lower=[[x-base,y,z-base],[x+base,y,z-base],[x+base,y,z+base],[x-base,y,z+base]];
    const upper=[[endX-tip,endY,endZ-tip],[endX+tip,endY,endZ-tip],
      [endX+tip,endY,endZ+tip],[endX-tip,endY,endZ+tip]];
    for (let i=0;i<4;i++) {
      const next=(i+1)%4;
      face(out,[lower[i],lower[next],upper[next],upper[i]],"foyerWood",[.88,.75,.66,.97][i]);
    }
  }

  function tree(out,x,z,height,seed) {
    const fork=[x+.09,height*.58,z-.14];
    bark(out,[x,-.01,z],[x-.12,height*.30,z+.09],.16,.114);
    bark(out,[x-.12,height*.30,z+.09],fork,.114,.086);
    bark(out,fork,[x-.21,height*.83,z+.15],.086,.041);
    bark(out,[x-.21,height*.83,z+.15],[x-.52,height,z+.29],.041,.014);
    for (let i=0;i<5;i++) {
      const angle=seed+i*2.39, span=.72+scatter(seed,i)*.56;
      const a=i<3 ? fork : [x-.20,height*.80,z+.14];
      const b=[a[0]+Math.cos(angle)*span*.54,a[1]+.48,a[2]+Math.sin(angle)*span*.56];
      const tip=[a[0]+Math.cos(angle)*span,a[1]+1.11,a[2]+Math.sin(angle)*span];
      bark(out,a,b,.059,.03);
      bark(out,b,tip,.032,.011);
      bark(out,b,[b[0]+Math.cos(angle+.88)*.53,b[1]+.46,b[2]+Math.sin(angle+.88)*.51],.025,.012);
    }
  }

  function courtyard(out) {
    // Keep the landing, the turn to the crowbar, and the later sprint down the middle open.
    for (const z of [11.39,22.64]) {
      box(out,112.98,-.05,z,12.9,.13,1.61,"paving",.91);
      for (let i=0;i<12;i++) {
        const x=113+i*1.06,broken=i===5 || i===8;
        const end=broken ? .27 : 1.01;
        box(out,x,.02,z+(z<16 ? 1.57 : -.08),end,.16,.18,"hallRiser",1.12,
          {yaw:broken ? -.19 : 0});
      }
    }
    shed(out,115.68,22.05);
    shed(out,115.30,11.20);
    tree(out,120.47,12.83,4.05,19);
    tree(out,120.01,20.81,4.48,133);
    tree(out,114.43,23.77,3.91,71);
    for (const [x,z,turn] of [[121.6,19.36,.06],[123.0,19.36,.09],[124.10,19.39,.31],[118.95,13.43,-.18]]) {
      box(out,x,0,z,1.16,.20,.27,"hallRiser",1.04,{yaw:turn});
      box(out,x+.12,.20,z+.064,.082,.64,.084,"metal",.94,{yaw:turn});
      box(out,x+.12,.62,z+.062,.99,.058,.084,"metal",1.19,{yaw:turn});
      for (const offset of [.40,.67,.91]) box(out,x+offset,.20,z+.064,.035,.43,.042,"metal",.91,{yaw:turn});
    }
    for (const [x,z,yaw] of [[120.56,13.94,-.49],[119.11,18.75,.52],[116.70,20.37,-.34],[115.94,15.95,-.57]]) {
      box(out,x,.009,z,.65,.16,.33,"hallRiser",1.05,{yaw,topInset:[.04,.03,0,.03],tiltX:.19});
      box(out,x+.34,.06,z+.07,.51,.10,.41,"streetAsphalt",1.18,{yaw:yaw+.65,topInset:[.08,.14,.01,.05],tiltX:-.26});
      rubble(out,{x,y:.008,z},13,1.12,.19,Math.floor(x*229));
    }
    for (const [x,z,angle] of [[120.12,14.61,.64],[119.23,18.55,-.62],[116.66,18.77,.25]]) {
      box(out,x,.018,z,1.04,.052,.31,"cabSide",1.28,{yaw:angle,topInset:[.13,.052,.07,0],tiltX:.17});
      box(out,x+.22,.014,z-.38,.34,.036,.16,"metal",1.23,{yaw:angle+1.5});
    }
    for (const [x,span,angle] of [[114.82,.66,.05],[115.51,.37,-.14],[116.0,.62,.08]]) {
      box(out,x,.005,19.14,span,.22,.33,"hallRiser",1.24,{yaw:angle,topInset:[.04,.07,.02,.02]});
      box(out,x+.045,.22,19.19,span-.115,.025,.22,"hallFloor",.94,{yaw:angle});
    }
    rubble(out,{x:115.81,y:.014,z:19.65},13,.55,.31,913);
    yardRow(out,107.2,23.89,19.30,-1);
    yardRow(out,113.1,10.38,13.50,1);
    for (const [x,z,arm] of [[107.7,21.82,-.79],[110.15,13.15,.84],[124.10,21.43,-.60]]) {
      box(out,x-.14,.035,z-.15,.29,.21,.31,"hallRiser",.81);
      box(out,x,0,z,.075,4.45,.077,"metal",.95);
      box(out,x,4.39,z+Math.min(0,arm),.061,.068,Math.abs(arm),"metal",.97);
      box(out,x-.12,4.32,z+arm-.136,.28,.10,.26,"metal",1.12);
      box(out,x-.103,4.296,z+arm-.111,.25,.031,.223,"diffuser",1.18);
    }
    box(out,103.60,.28,10.94,6.6,2.06,1.52,"cabSteel",1.22,{topInset:[.08,.22,.11,.08]});
    box(out,103.55,.25,11.40,.11,.56,.83,"hallRiser",1.12);
    box(out,110.14,.49,11.16,.11,1.59,1.15,"burgundy",.92);
  }

  function yardRow(out,start,z,length,side) {
    const edge=z+side*.015,depth=.82, wallZ=z+(side<0 ? 0 : -depth);
    box(out,start,-.04,wallZ,length,10.37,depth,"hallOldPlaster",.88);
    box(out,start,-.025,edge+Math.min(0,side*.13),length,.63,.13,"hallRiser",1.05);
    for (let column=0;column<Math.floor(length/2.42);column++) {
      const x=start+.53+column*2.42;
      for (let floor=0;floor<4;floor++) {
        if(side<0 && floor<2 && column>=1 && column<=3) continue;
        const y=.96+floor*2.43;
        box(out,x,y,edge+Math.min(0,side*.036),1.08,1.39,.036,"foyerWood",.76);
        const lit=(column+floor*3)%5<2;
        box(out,x+.105,y+.095,edge+Math.min(0,side*.075),.866,1.19,.075,lit ? "windowGlow" : "dark",lit ? 1.24 : .74);
        box(out,x+.485,y+.096,edge+Math.min(0,side*.101),.060,1.19,.101,"cabSteel",.92);
        box(out,x-.05,y-.084,edge+Math.min(0,side*.16),1.19,.083,.16,"hallRiser",.95);
      }
    }
  }

  function pavementMark(wet) {
    return picture(wet ? "courtyard-wet" : "courtyard-scorch",112,78,ctx=>{
      for (let i=0;i<1360;i++) {
        const x=Math.floor(scatter(93,i)*112), y=Math.floor(scatter(472,i)*78);
        const radius=Math.hypot((x-55)/53,(y-38)/36);
        if (radius>.92 || scatter(642,i)<radius*.63) continue;
        ctx.fillStyle=wet ? ["#3c313a80","#55425191","#8d626a7d","#5a48568a"][i%4]
          : ["#291f21ab","#33282b95","#49302d9f","#3d282c9b"][i%4];
        ctx.fillRect(x,y,5+Math.floor(scatter(947,i)*10),1+i%3);
      }
      if (!wet) {
        for (const [start,shade] of [[32,"#2b2023a0"],[65,"#403030b0"]]) {
          ctx.strokeStyle=shade;ctx.lineWidth=2;
          ctx.beginPath();ctx.moveTo(start,2);ctx.lineTo(start+6,25);
          ctx.lineTo(start+2,46);ctx.lineTo(start-4,69);ctx.stroke();
        }
        return;
      }
      for (let i=0;i<29;i++) {
        const y=7+Math.floor(scatter(165,i)*64), x=45+Math.floor(scatter(744,i)*26);
        ctx.fillStyle=["#e18a4da0","#ba624bad","#fbaf61ad","#9a595f94"][i%4];
        ctx.fillRect(x,y,1+Math.floor(scatter(917,i)*13),i%7===0 ? 2 : 1);
      }
    });
  }

  function courtyardFloor(subjects,time) {
    const pavement={sideX:0,sideZ:1,rise:{x:-1,y:0,z:0}};
    sprite(subjects,pavementMark(false),120.96,.008,16.53,4.65,7.37,{...pavement,shade:.93});
    sprite(subjects,pavementMark(true),117.23,.009,14.94,1.68,2.55,{...pavement,shade:1.04});
    sprite(subjects,pavementMark(true),115.33,.009,19.13,1.93,2.15,{...pavement,shade:.93});
    sprite(subjects,pavementMark(true),107.48,.009,17.97,2.36,1.73,{...pavement,shade:.92});
    if(busArt) sprite(subjects,busArt,106.90,.002,12.53,7.23,2.57,{sideX:-1,sideZ:0,shade:.91});
    if(muralArt) sprite(subjects,muralArt,113.09,.55,23.85,5.75,4.19,{sideX:1,sideZ:0,shade:.89});
    for (const [i,fire] of [[0,{x:105.80,y:.17,z:14.40}],[1,{x:99.14,y:.20,z:22.42}]]) {
      yardFire(subjects,fire,time+i*.77,2.31,2.42,i===0 ? -1 : .48);
    }
  }

  function yardFire(subjects,base,t,width,height,wind) {
    if (!flameArt || !smokeArt) return;
    const glow=flameArt[Math.floor(t*13)%4];
    sprite(subjects,glow,base.x,base.y,base.z,width,height,{shade:1.18});
    for (let i=0;i<8;i++) {
      const travel=((t*.52+i/8)%1+1)%1;
      const opacity=ease(travel/.14)*(1-ease((travel-.69)/.31));
      if (opacity<.08) continue;
      const puff=smokeArt[i%3][Math.floor(opacity*4.99)];
      const size=width*(.32+travel*.98);
      const x=base.x-travel*1.13;
      const y=base.y+height*.68+travel*5.56;
      const z=base.z+wind*travel*2.35+Math.sin(i*1.82+travel*3.1)*size*.20;
      sprite(subjects,puff,x,y,z,size,size*.94,{shade:.91+opacity*.17});
    }
  }

  function facade(out) {
    for (let level=0;level<5;level++) {
      const y=level*3.1;
      for (let i=0;i<7;i++) {
        const z=8.15+i*2.74;
        box(out,125.42,y,z,.27,3.10,2.74,"hallOldPlaster",.84+i%3*.08);
        box(out,125.28,y+.76,z+.58,.14,1.48,1.61,"foyerWood",.83);
        box(out,125.229,y+.862,z+.67,.091,1.243,1.44,i%4===0 ? "windowGlow" : "dark",.77);
        for(const zOff of [.671,1.36,2.06]) box(out,125.203,y+.867,z+zOff,.051,1.24,.050,"metal",.72);
        box(out,125.198,y+1.52,z+.68,.052,.059,1.38,"metal",.79);
        box(out,125.20,y+.75,z+.48,.19,.075,1.82,"hallRiser",.83);
      }
    }
    box(out,125.39,15.50,7.89,.32,.20,18.92,"hallRiser",1.08);
    for(const z of [9.18,13.50,20.72,24.88]) {
      box(out,125.14,0,z,.122,15.51,.112,"metal",.64);
      for(let y=.45;y<15.2;y+=1.52) box(out,125.089,y,z-.025,.17,.052,.158,"cabSteel",.84);
    }
  }

  const pane={width:1.75,height:1.43,bottom:.625,nose:2.035,rise:{x:-.568,y:.823,z:0}};
  const paneMarks=[[62,50],[109,48]];
  const paneContact=([u,v])=>{
    const height=pane.height*(1-v/130);
    return {x:first.x+pane.nose+pane.rise.x*height,y:first.y+pane.bottom+pane.rise.y*height,
      z:first.z+pane.width*(u/174-.5)};
  };
  const glassContacts=paneMarks.map(paneContact);
  const pilotContact={x:first.x+1.23,y:1.55,z:first.z-.026};

  function cockpitGlass(state) {
    return picture(`first-wreck-glazing-${state}`,174,130,ctx=>{
      const shape=points=>{
        ctx.beginPath();ctx.moveTo(...points[0]);points.slice(1).forEach(p=>ctx.lineTo(...p));ctx.closePath();
      };
      shape([[38,12],[135,12],[147,25],[160,109],[151,118],[23,118],[13,109],[24,27]]);
      ctx.clip();
      if (state==="broken") {
        const fragments=[
          [[10,119],[42,118],[26,101],[22,76]],[[42,119],[62,119],[56,102]],
          [[107,119],[142,119],[133,97],[114,111]],[[140,65],[158,79],[162,37],[143,44]],
          [[26,29],[46,27],[38,16],[22,14]],[[109,13],[140,19],[132,13]],
        ];
        ctx.fillStyle="#7296a286";ctx.strokeStyle="#c5dadcdb";
        for(const points of fragments){shape(points);ctx.fill();ctx.stroke();}
        return;
      }
      ctx.fillStyle="#42677a38";ctx.fillRect(0,0,174,130);
      ctx.fillStyle="#a6c1ca1b";ctx.fillRect(24,7,14,109);
      ctx.fillStyle="#dba16c28";ctx.fillRect(31,11,7,105);
      const impact=state==="impact";
      ctx.lineWidth=1;
      ctx.strokeStyle=impact ? "#d9ecebdc" : "#b3c9ce66";
      const origins=impact ? paneMarks : [[101,88]];
      for (const origin of origins) {
        const rays=impact ? 11 : 4;
        const tips=Array.from({length:rays},(_,i)=>{
          const dir=i*2*Math.PI/rays+.09*scatter(61,i);
          const reach=(impact ? 54 : 26)+scatter(79,i)*36;
          return [origin[0]+Math.cos(dir)*reach,origin[1]+Math.sin(dir)*reach];
        });
        for (let i=0;i<tips.length;i++) {
          const [x,y]=tips[i],part=impact ? .45 : .62;
          ctx.beginPath();ctx.moveTo(...origin);
          ctx.lineTo(mix(origin[0],x,part)+scatter(134,i)*9-4,mix(origin[1],y,part)+scatter(197,i)*9-4);
          ctx.lineTo(x,y);ctx.stroke();
        }
        if(impact) for (const radius of [.28,.58]) {
          shape(tips.map(([x,y],i)=>[mix(origin[0],x,radius)+scatter(134,i)*5-2,
            mix(origin[1],y,radius)+scatter(197,i)*5-2]));
          ctx.stroke();
        }
      }
    });
  }

  function cockpitWindow(subjects,at,state) {
    const options={sideX:0,sideZ:1,rise:pane.rise,shade:1.08};
    sprite(subjects,cockpitGlass(state),at.x+pane.nose,at.y+pane.bottom,at.z,pane.width,pane.height,options);
    if(rimArt) sprite(subjects,rimArt,at.x+pane.nose+.012,at.y+pane.bottom-.004,at.z,pane.width,pane.height,
      {...options,shade:1.28});
  }

  function glassShard(index) {
    return picture(`cockpit-shard-${index}`,16,18,ctx=>{
      ctx.beginPath();
      ctx.moveTo(2+index,1);
      ctx.lineTo(15,4+index*2);
      ctx.lineTo(9-index,17);
      ctx.lineTo(3,10+index);
      ctx.closePath();
      ctx.fillStyle="#72909f69";ctx.fill();
      ctx.strokeStyle="#c8d6dddf";ctx.stroke();
      ctx.fillStyle="#f1e4d7";ctx.fillRect(11,5+index*2,3,1);
    });
  }

  function bloodSpray(index) {
    return picture(`cockpit-blood-${index}`,8,12,ctx=>{
      ctx.fillStyle=["#941018","#ab1823","#701019","#870d19"][index];
      ctx.beginPath();ctx.moveTo(4,0);ctx.lineTo(7,7);
      ctx.lineTo(6,10);ctx.lineTo(2,11);ctx.lineTo(1,8);
      ctx.closePath();ctx.fill();
      ctx.fillStyle="#c2303c";ctx.fillRect(4,5,2,3);
    });
  }

  function breakWindshield(subjects,age) {
    if(age>=.57) return;
    for (let i=0;i<38;i++) {
      const origin=glassContacts[i%2];
      const step=age+.024, spread=scatter(61,i), lift=scatter(103,i);
      const z=origin.z+(spread-.5)*(.55+step*3.1);
      const y=origin.y+(lift-.55)*.73+step*(.55+lift*1.1)-5.9*step*step;
      const spin=i*1.96+age*(4+i%6);
      const cos=Math.cos(spin*.63), sin=Math.sin(spin*.63);
      const sideX=Math.sin(spin), sideZ=Math.cos(spin);
      const size=.058+.102*scatter(149,i);
      const x=origin.x+step*(.36+scatter(43,i)*1.03)-.58*(y-origin.y);
      sprite(subjects,glassShard(i%3),x,y,z,size,size*1.19,
        {sideX:sideX*cos,sideY:sin,sideZ:sideZ*cos,rise:{x:-sideX*sin,y:cos,z:-sideZ*sin},shade:1.15});
    }
  }

  function impactFragments(index) {
    return picture(`cockpit-impact-fragment-${index}`,13,12,ctx=>{
      ctx.fillStyle="#491c20";ctx.beginPath();ctx.moveTo(2,2);
      ctx.lineTo(7+index,0);ctx.lineTo(11,4+index);ctx.lineTo(9,10);ctx.lineTo(4,11);ctx.lineTo(0,7);ctx.closePath();ctx.fill();
      ctx.fillStyle="#963943";ctx.fillRect(2,3,7,5);ctx.fillRect(5,2,4,7);
      ctx.fillStyle="#c07572";ctx.fillRect(4,3,3,2);ctx.fillRect(7,5,2,2);
      ctx.fillStyle="#d3a090";ctx.fillRect(6+index,5,2,1);
    });
  }

  function hitPilot(subjects,age,stain) {
    const source=pilotContact;
    if (stain) {
      sprite(subjects,stain,source.x-.32,source.y-.55,source.z,.66,.58,{sideX:0,sideZ:1,shade:.87});
      sprite(subjects,stain,source.x-.07,source.y-.75,source.z+.70,.83,.68,{sideX:1,sideZ:0,shade:.91});
    }
    if (age>=.70) return;
    for (let i=0;i<83;i++) {
      const step=age+.037-(i%4)*.009;
      const direction=i*2.39996, speed=1.1+scatter(233,i)*3.3;
      const dx=.18+scatter(279,i)*1.52;
      const rad=.042+speed*step*.82;
      const z=source.z+Math.cos(direction)*rad;
      const y=source.y+.025+Math.sin(direction)*rad+1.9*step-6.3*step*step;
      const shrink=1-.57*ease((age-.19)/.39);
      const fragment=i%6===0;
      const size=(fragment ? .061+scatter(99,i)*.041 : .018+scatter(99,i)*.039)*shrink;
      const along=-direction+Math.PI*.5, sin=Math.sin(along), cos=Math.cos(along);
      sprite(subjects,fragment ? impactFragments(i%5) : bloodSpray(i%4),source.x+dx*step,y,z,
        size,size*(fragment ? 1.1 : i%5===0 ? 2.65 : 1.58),
        {sideX:0,sideY:sin,sideZ:cos,rise:{x:0,y:cos,z:-sin},shade:1.12});
    }
  }

  function wornPanel() {
    return picture("wreck-riveted-skin",116,72,ctx=>{
      ctx.fillStyle="#463631";ctx.fillRect(0,0,116,72);
      ctx.fillStyle="#664e3e";ctx.fillRect(3,3,111,63);
      ctx.fillStyle="#705744";ctx.fillRect(5,3,105,22);
      ctx.fillStyle="#523c32";ctx.fillRect(6,43,105,21);
      for (let i=0;i<960;i++) {
        const x=4+Math.floor(scatter(79,i)*108), y=3+Math.floor(scatter(133,i)*64);
        ctx.fillStyle=["#3228277d","#99775672","#3c302983","#83604b76","#60483791"][i%5];
        ctx.fillRect(x,y,1+i%6,1+i%2);
      }
      for (const x of [3,32,87,112]) {
        ctx.fillStyle="#302626";ctx.fillRect(x,1,1,68);
        for (let y=5;y<70;y+=7) {
          ctx.fillStyle="#312426";ctx.fillRect(x+2,y,2,2);
          ctx.fillStyle="#a17e59";ctx.fillRect(x+2,y,1,1);
        }
      }
      for (const y of [5,49,66]) {
        ctx.fillStyle="#b18c656c";ctx.fillRect(9,y,97,1);
        ctx.fillStyle="#382f31";ctx.fillRect(9,y+1,97,2);
      }
      ctx.fillStyle="#552c29";ctx.fillRect(9,19,14,30);
      ctx.fillStyle="#844438";ctx.fillRect(11,19,10,26);
      ctx.fillStyle="#a16b4b";ctx.fillRect(13,20,7,1);
    });
  }

  function armouredRoof(out,subjects,{x,y,z}) {
    const height=y+1.965;
    const rear=x-1.71, front=x+1.13;
    const knee=x-.035, hingeZ=z-.64;
    face(out,[[front,height-.014,hingeZ],[knee,height-.014,hingeZ],
      [knee,height-.014,z+.64],[front,height-.014,z+.64]],"cabSteel",1.14);
    face(out,[[knee,height-.014,hingeZ],[rear,y+1.55,z-.50],
      [rear,y+1.55,z+.50],[knee,height-.014,z+.64]],"cabSteel",1.13);
    for (const side of [-1,1]) {
      face(out,[[front,height-.014,z+side*.64],[knee,height-.014,z+side*.64],
        [knee,y+1.44,z+side*.82],[front-.23,y+1.50,z+side*.80]],"cabSteel",1.16);
      face(out,[[knee,height-.014,z+side*.64],[rear,y+1.55,z+side*.50],
        [rear-.38,y+1.15,z+side*.60],[knee,y+1.44,z+side*.82]],"cabSteel",1.02);
    }
    const panel=wornPanel();
    sprite(subjects,panel,front,height,z,1.28,front-knee,{sideX:0,sideZ:1,rise:{x:-1,y:0,z:0},shade:1.28});
    sprite(subjects,panel,knee,height,z,1.19,1.725,{sideX:0,sideZ:1,rise:{x:-.97,y:-.244,z:0},shade:1.09});
    box(out,x-.85,y+1.82,z-.41,.51,.15,.82,"cabSteel",1.3,{topInset:[.08,.04,.05,.05]});
    const nose={x:x+2.62,y:y+.47,z},base={x:x+2.034,y:y+.65,z};
    face(out,[[nose.x,nose.y,z-.54],[base.x,base.y,z-.82],
      [base.x,base.y,z+.82],[nose.x,nose.y,z+.54]],"cabSteel",1.19);
    for (const side of [-1,1]) {
      face(out,[[nose.x,nose.y,z+side*.54],[base.x,base.y,z+side*.82],
        [base.x,y+.24,z+side*.72],[nose.x,y+.32,z+side*.49]],"cabSteel",1.16);
    }
    sprite(subjects,panel,nose.x,nose.y+.014,z,1.08,.61,
      {sideX:0,sideZ:1,rise:{x:-.958,y:.287,z:0},shade:1.18});
    box(out,nose.x-.12,y+.28,z-.48,.16,.17,.96,"cabRed",1.20,{topInset:[.01,.016,.027,.027]});
  }

  function wreckSide(out,subjects,{x,y,z},source) {
    if (!source) return;
    const armor=picture("wreck-side-name",106,37,ctx=>{
      ctx.imageSmoothingEnabled=true;
      ctx.drawImage(source,64,28,69,34,0,0,106,37);
    });
    for (const side of [-1,1]) {
      box(out,x-2.43,y+.21,z+Math.min(side*.76,side*1.00),2.72,.69,.24,"cabSteel",1.13,
        {topInset:[.12,.11,.022,.046]});
      const ledge=z+side*1.048,shoulder=z+side*.767;
      face(out,[[x-2.01,y+.63,ledge],[x+1.11,y+.63,ledge],
        [x+1.11,y+1.58,shoulder],[x-2.01,y+1.58,shoulder]],"cabSteel",1.14);
      sprite(subjects,armor,x-.45,y+.65,ledge+side*.014,3.105,.99,
        {sideX:-side,sideZ:0,rise:{x:0,y:.96,z:-side*.283},shade:1.17});
      box(out,x-2.22,y+.07,z+Math.min(side*.68,side*1.16),1.69,.13,.48,"cabSide",1.20,
        {topInset:[.06,.08,.07,.06]});
    }
  }

  function glassOnNose(subjects,{x,y,z}) {
    for (let i=0;i<17;i++) {
      const along=scatter(391,i),size=.028+scatter(981,i)*.043;
      sprite(subjects,glassShard(i%3),x+2.10+.47*along,y+.64-.155*along,z+(scatter(443,i)-.5)*1.01,
        size,size*1.1,{sideX:0,sideZ:1,rise:pane.rise,shade:1.20});
    }
  }

  function brokenRotor(out,x,y,z) {
    box(out,x-.13,y-.36,z-.14,.28,.35,.28,"metal",1.23);
    box(out,x-.23,y-.10,z-.20,.47,.12,.40,"cabSteel",1.28);
    for (const [dx,dz,breadth] of [[-4.58,-1.44,.36],[.72,3.26,.28],[2.12,-1.65,.25]]) {
      const length=Math.hypot(dx,dz), normalX=-dz/length,normalZ=dx/length;
      const end={x:x+dx,y:y-.09,z:z+dz};
      const root={x:x+dx*.055,y,z:z+dz*.055};
      line(out,root,end,.087,"metal",1.19);
      const edge=(p,span)=>[p.x+normalX*span,p.y+.006,p.z+normalZ*span];
      face(out,[edge(root,-.085),edge(end,-.078),edge(end,breadth),edge(root,.19)],"cabSide",1.21);
      const notch={x:end.x-dx*.09,y:end.y+.003,z:end.z-dz*.09};
      face(out,[edge(notch,.02),edge(end,.02),edge(end,breadth),edge(notch,breadth)],"metal",1.06);
    }
  }

  function wreck(out,subjects,at,time,killed=false,submerged=false,glassState="intact",hitAge=Infinity) {
    const {x,y,z}=at;
    const styles=globalThis.ChumaChapterBoss.flight;
    const ribs=[[x-3.54,y+.28,2.50,.65,.68],[x-1.10,y+.05,1.48,1.53,1.70],
      [x+.24,y+.12,.81,submerged ? 1.81 : .63,1.38],[x+1.40,y+.055,.69,.50,1.36]];
    for (const [a,b,w,h,d] of ribs) box(out,a,b,z-d/2,w,h,d,"cabSteel",1.13,{topInset:[.101,.15,.13,.11]});
    wreckSide(out,subjects,at,styles?.airframe?.());
    const cockpitX=x+1.32,left=z-.91,right=z+.91, dash=y+.57;
    for (const [toward,edge] of [[1,left],[-1,right]]) {
      const top=edge+toward*.31;
      face(out,[[x+.60,dash,edge],[x+2.01,dash,edge],[cockpitX-.22,y+1.85,top],[x+.43,y+1.91,top]],"cabSteel",1.16);
      face(out,[[cockpitX+.62,dash,edge],[cockpitX-.22,y+1.85,top],
        [cockpitX-.22,y+1.85,top+toward*.07],[cockpitX+.62,dash,edge+toward*.085]],"metal",1.03);
      box(out,x+.42,y+.16,edge-.025,1.52,.07,.07,"metal",.94);
    }
    face(out,[[x+.43,y+1.91,z-.61],[cockpitX-.22,y+1.85,z-.60],
      [cockpitX-.22,y+1.85,z+.60],[x+.43,y+1.91,z+.61]],"cabSteel",1.13);
    face(out,[[x+2.01,dash,left],[x+2.01,dash,right],[x+2.10,y+.25,z+.73],[x+2.10,y+.25,z-.73]],"cabSteel",1.16);
    if (!submerged) {
      box(out,x+.62,y+.54,z-.52,.40,.44,1.04,"cabSide",1.17,
        {topInset:[.026,.061,.045,.045]});
      box(out,x+.73,y+.98,z-.30,.25,.028,.60,"metal",1.24);
      for (let i=0;i<5;i++) {
        box(out,x+.89,y+1.012,z-.232+i*.105,.036,.015,.047,i===2 ? "hallGreen" : "liftLamp",1.17);
      }
      const pilot=pilotPoses?.[killed ? 1 : 0];
      const fall=killed ? ease(hitAge/.32) : 0;
      if(pilot) sprite(subjects,pilot,x+1.23-.13*fall,y+.48-.15*fall,z-.03+.16*fall,1.38,1.29,
        {sideX:.17*fall,sideZ:1,tiltX:.34*fall,shade:killed ? .96 : 1.20});
      cockpitWindow(subjects,at,glassState);
    }
    if (!submerged) {
      armouredRoof(out,subjects,at);
      brokenRotor(out,x-.46,y+2.29,z);
      if(glassState==="broken") glassOnNose(subjects,at);
    }
    const flames={x:x-1.83,y:y+.54,z:z-1.33};
    if(submerged && styles) {
      sprite(subjects,styles.flame(Math.floor(time*15)%4),flames.x,flames.y,flames.z,1.54,1.95,{shade:1.28});
      styles.smoke(subjects,flames,time,1.56,.42);
    } else {
      yardFire(subjects,{x:x-2.24,y:y+.17,z:z-1.21},time,1.86,2.97,-.91);
    }
  }

  function cover(out,open) {
    const y=open ? .21 : .011, x=open ? manhole.x+.94 : manhole.x;
    const z=open ? manhole.z-.75 : manhole.z;
    const points=Array.from({length:20},(_,i)=>{
      const a=i*Math.PI/10;
      return [x+Math.cos(a)*.715,y+(open ? Math.cos(a)*.36 : 0),z+Math.sin(a)*.715];
    });
    face(out,points,"grate",1.1);
    for(let i=0;i<20;i++) {
      const a=points[i],b=points[(i+1)%20];
      const p=1.09;
      face(out,[[x+(a[0]-x)*p,a[1]-.018,z+(a[2]-z)*p],
        [x+(b[0]-x)*p,b[1]-.018,z+(b[2]-z)*p],b,a],"metal",.82);
    }
    if (open) coverRim(out);
  }

  function coverRim(out) {
    for(let i=0;i<18;i++) {
      const a=i*Math.PI/9,n=a+.36;
      const pt=(t,r,y)=>[manhole.x+Math.cos(t)*r,y,manhole.z+Math.sin(t)*r];
      face(out,[pt(a,1.21,.021),pt(n,1.21,.021),pt(n,.96,-.13),pt(a,.96,-.13)],"hallRiser",.97+i%3*.10);
      face(out,[pt(a,.96,-.13),pt(n,.96,-.13),pt(n,.96,-.82),pt(a,.96,-.82)],"brick",.69);
    }
  }

  const architecture=new Map();
  function ground(cracked,open) {
    const key=`${cracked}/${open}`;
    if(!architecture.has(key)) {
      const out=[];
      road(out,cracked,open);
      facade(out);
      courtyard(out);
      cover(out,open);
      architecture.set(key,out);
    }
    return architecture.get(key);
  }

  function bladeHeading(time) {
    return Math.PI+(time-chase.board)*.54;
  }

  function blade(out,time) {
    const a=bladeHeading(time),x=second.x,z=second.z;
    const r=(t,h,width)=>({x:x+Math.cos(a)*t-Math.sin(a)*width,y:h,z:z+Math.sin(a)*t+Math.cos(a)*width});
    const tip=r(3.21,.035,0);
    const b=r(-2.87,.035,0);
    line(out,b,tip,.16,"cabSteel",1.18);
    const xyz=p=>[p.x,p.y,p.z];
    face(out,[r(-2.87,.13,-.27),r(3.21,.13,-.20),r(3.21,.13,.20),r(-2.87,.13,.27)].map(xyz),"metal",1.42);
    for (const side of [-1,1]) {
      face(out,[r(-2.87,.137,side*.26),r(3.21,.137,side*.195),
        r(3.21,.137,side*.154),r(-2.87,.137,side*.214)].map(xyz),"screen",1.21);
    }
    for (const t of [-2.83,-2.61,2.65,2.88]) {
      face(out,[r(t,.141,-.19),r(t+.14,.141,-.19),r(t+.22,.141,.19),r(t+.08,.141,.19)].map(xyz),"taxi",1.48);
    }
    return {a,tip};
  }

  function fallingAircraft(t) {
    const age=t-chase.hit,fall=clamp(age/(chase.touchdown-chase.hit));
    return {x:mix(air2.x,second.x,fall),y:mix(air2.y,second.y+1.31,fall**1.62),
      z:mix(air2.z,second.z,fall),motion:{bank:.39*Math.sin(Math.PI*fall)+.18*fall,
        strafe:.22*fall,spin:(chase.hit+.18)*26+26*age-9*age*fall}};
  }

  function street(s,boxes,subjects) {
    const t=s.musicTime,c=s.chapter,h=globalThis.ChumaChapterBoss.flight;
    if (s.id==="S02" || s.id==="S03" || s.id==="S04") {
      h?.helicopter?.(boxes,subjects,air1,t,0);
      if (!c.secondWreck) h?.helicopter?.(boxes,subjects,air2,t+.18,0);
      h?.helicopter?.(boxes,subjects,air3,t+.34,0);
    }
    if(s.id==="S03") {
      for(const [mark,from,z] of [[76.28,air1,20.23],[76.92,air2,15.27]]) {
        const age=t-mark;
        if(age<0 || age>.72) continue;
        for(let i=0;i<5;i++) {
          h?.tracer?.(subjects,from,{x:114.6-age*3.8+i*.77,y:.42+i*.067,z:z+.46*Math.sin(i*2.1)},.026);
        }
        h?.impact?.(boxes,subjects,{x:114.86-age*2.4,y:.17,z},age,.59,false);
      }
      if(t>=77.24 && t<77.55) h?.rocket?.(subjects,air3,{x:110.4,y:.23,z:18.08},(t-77.24)/.31,.38);
      if(c.streetCrater && t<78.67) h?.impact?.(boxes,subjects,{x:110.4,y:.29,z:16.48},t-77.55,2.05,false);
      if(c.goblinRocketLaunched && !c.secondWreck) h?.rocket?.(subjects,launcher,air2,(t-chase.launch)/(chase.hit-chase.launch),.40);
      if(t>=chase.launch && t<chase.launch+.09) h?.spark?.(subjects,launcher,.89*(1-(t-chase.launch)/.12),t);
      if(c.secondWreck && t<chase.touchdown) {
        const falling=fallingAircraft(t);
        h?.helicopter?.(boxes,subjects,falling,t+.18,.79,h.airframe(),false,falling.motion);
        const age=t-chase.hit;
        h?.impact?.(boxes,subjects,air2,age,1.18,true);
        if (age<.26) h?.spark?.(subjects,{x:falling.x+.32,y:falling.y+.39,z:falling.z-.44},.98*(1-age/.26),t);
      }
    }
    if(c.secondWreck && t>=chase.touchdown) {
      wreck(boxes,subjects,second,t,true,true);
      if(t<chase.touchdown+.64) h?.impact?.(boxes,subjects,{...second,y:-.72,z:second.z-.98},t-chase.touchdown,1.16,false);
    }
    if(t>=chase.drainRocket && t<chase.drainBlast) h?.rocket?.(subjects,air3,manhole,
      (t-chase.drainRocket)/(chase.drainBlast-chase.drainRocket),.43);
    if(c.manholeOpen && t<chase.drainBlast+.48) h?.impact?.(boxes,subjects,manhole,t-chase.drainBlast,1.06,false);
  }

  function yardEmbers(subjects,time) {
    const glow=picture("courtyard-ember",6,10,ctx=>{
      ctx.fillStyle="#a54c38b7";ctx.fillRect(1,2,4,5);
      ctx.fillStyle="#ef8139";ctx.fillRect(2,2,2,5);
      ctx.fillStyle="#ffc96b";ctx.fillRect(2,6,2,2);
    });
    for (let i=0;i<22;i++) {
      const age=((time*.73+i/22)%1+1)%1;
      const x=first.x-2.24-age*(.4+scatter(23,i));
      const y=.70+age*(1.9+3.1*scatter(215,i));
      const z=first.z-1.10+(scatter(64,i)-.46)*(1+age*2.35);
      const size=(.025+.034*scatter(91,i))*(1-age*.49);
      sprite(subjects,glow,x,y,z,size,size*(2.2+age),{shade:1.28});
    }
  }

  function fallingDebris(out,camera,time) {
    const age=time-71.43;
    if (age<0 || age>1.82) return;
    const lean=ease(age/.55)*(1-ease((age-1.02)/.61));
    camera.roll=-.107*lean+.037*lean*Math.sin(age*12);
    camera.fov+=7.5*lean;
    for(let i=0;i<17;i++) {
      const fall=age-(i%6)*.035;
      if(fall<0) continue;
      const x=125.10-fall*(2.3+scatter(419,i)*3.35);
      const y=16.48+scatter(221,i)*.8-fall*2.25-fall*fall*(3.46+scatter(55,i)*1.3);
      if (y<.08) continue;
      const z=16.57+(scatter(320,i)-.52)*(2.06+fall*2.9);
      const size=.056+scatter(29,i)*.083;
      box(out,x,y,z,size,size*.53,size*.84,i%3===0 ? "brick" : "hallRiser",
        .85+i%4*.11,{yaw:i*.74+fall*6.2,tiltX:i*.41+fall*7});
    }
  }

  function cityAlongRoad(part) {
    if(part.x===18 && part.z===-35 && part.w===96) return false;
    // Leave an opening behind the street while retaining the apartment's original skyline.
    const onFormerBlock=(x,z)=>x>=81.16 && x<=90.06 && z>=8.94 && z<=21.16;
    return part.points ? !part.points.every(([x,,z])=>onFormerBlock(x,z)) : !onFormerBlock(part.x,part.z);
  }

  function bootStrike(camera,t) {
    const extension=ease((t-73.05)/(cockpit.glass-73.05));
    const penetrate=ease((t-cockpit.glass)/(cockpit.pilot-cockpit.glass));
    const seated=ease((t-73.677)/.145);
    const recovery=ease((t-73.88)/.13);
    const weight=extension*(1-recovery);
    const feet=glassContacts.map((at,i)=>{
      const side=i*2-1;
      const front={x:camera.x-.37,y:camera.y-1.51,z:camera.z+side*.27};
      const end={x:pilotContact.x-.09*penetrate,y:pilotContact.y-.08*penetrate,z:pilotContact.z+side*.178};
      const floor={x:first.x+.86+side*.04,y:.59,z:first.z+side*.192};
      const to={x:mix(mix(at.x,end.x,penetrate),floor.x,seated),
        y:mix(mix(at.y,end.y,penetrate),floor.y,seated),z:mix(mix(at.z,end.z,penetrate),floor.z,seated)};
      return {x:mix(front.x,to.x,weight),y:mix(front.y,to.y,weight),z:mix(front.z,to.z,weight)};
    });
    return {feet,weight};
  }

  function crowbarOnStreet(subjects,s,t) {
    const side={x:.989,z:.145};
    const rise={x:-.145,y:.032,z:.989};
    const width=1.26,height=.40;
    const marker=globalThis.ChumaKobaViewmodels?.crowbarGroundGrip;
    const tool=globalThis.ChumaKobaViewmodels?.pickup("crowbar");
    if(tool && !s.chapter.crowbarPicked) sprite(subjects,tool,crowbar.x,crowbar.y,crowbar.z,width,height,
      {sideX:side.x,sideZ:side.z,rise,shade:1.28});
    if(!marker || t<74.89) return null;
    const across=width*(marker[0]-.5),up=height*(1-marker[1]);
    return {x:crowbar.x+across*side.x+up*rise.x,y:crowbar.y+up*rise.y,z:crowbar.z+across*side.z+up*rise.z};
  }

  function cameraPoint(camera, depth, side, height) {
    const sin=Math.sin(camera.yaw), cos=Math.cos(camera.yaw);
    const pitchSin=Math.sin(camera.pitch), pitchCos=Math.cos(camera.pitch);
    const forward=depth*pitchCos-height*pitchSin;
    return point(camera.x+sin*forward+cos*side, camera.y+depth*pitchSin+height*pitchCos,
      camera.z+cos*forward-sin*side);
  }

  function windshieldCut(subjects,camera,age) {
    if (age<0 || age>=.54) return;
    const flinch=ease(age/.05)*(1-ease((age-.08)/.37));
    camera.roll=(camera.roll ?? 0)-.16*flinch;
    camera.pitch+=.071*flinch;
    if (age<.28) {
      const spin=age*14;
      for(let i=0;i<8;i++) {
        const depth=.83-age*(1.9+(i%3)*.51);
        const side=.17+(i%4-.95)*.085+age*(i%2 ? -.63 : .42);
        const height=.15+(i%3-1)*.067-age*(.45+i%3*.38);
        const at=cameraPoint(camera,depth,side,height);
        const size=.032+(i%4)*.009;
        sprite(subjects,glassShard(i%3),at.x,at.y-size/2,at.z,size,size*(1.38+Math.sin(spin+i)*.37),{shade:1.26});
      }
    }
    for(let i=0;i<4;i++) {
      const at=cameraPoint(camera,.56+age*.5,.12+(i%2)*.1+age*.17,.14-i*.067-age*.18);
      const size=(.036+(i%2)*.011)*(1-ease((age-.18)/.36));
      sprite(subjects,bloodSpray(i),at.x,at.y-size/2,at.z,size,size*1.65,{shade:1.18});
    }
  }

  function dodgeBlast(camera,age) {
    if (age<0 || age>=.74) return;
    const duck=ease(age/.16)*(1-ease((age-.28)/.46));
    camera.y-=.50*duck;
    camera.z+=.52*duck;
    camera.pitch-=.17*duck;
    camera.roll=(camera.roll ?? 0)-.19*duck;
  }

  function volley(subjects,camera,time,age,contact,muzzle,mark,fromBehind=false) {
    if (age<0 || age>=contact+.34) return;
    const {tracer,spark,smokePuff}=globalThis.ChumaChapterBoss.flight;
    const interpolate=(a,b,p)=>point(mix(a.x,b.x,p),mix(a.y,b.y,p),mix(a.z,b.z,p));
    for (let i=0;i<3;i++) {
      const shot=age-i*.045;
      if (shot<0 || shot>contact) continue;
      const from=fromBehind ? cameraPoint(camera,.20,.49+i*.09,.10+i*.09) : muzzle;
      const goal=fromBehind ? cameraPoint(camera,2.18,-.21+i*.16,.04-i*.13)
        : cameraPoint(camera,.73,.30+i*.085,.15+i*.06);
      const travel=1-(1-shot/contact)**2;
      const width=(fromBehind ? .047 : .075)+i*.008;
      tracer(subjects,interpolate(from,goal,Math.max(0,travel-.30)),interpolate(from,goal,travel),width);
    }
    if (age<.08 && !fromBehind) spark(subjects,muzzle,.86*(1-age/.08),time);
    const sinceHit=age-contact;
    if (sinceHit<0) return;
    const flinch=1-ease(sinceHit/.34);
    camera.roll=(camera.roll ?? 0)+(fromBehind ? -.15 : .10)*flinch;
    camera.pitch+=(fromBehind ? -.07 : .055)*flinch;
    if (sinceHit<.088) spark(subjects,mark,.49*(1-sinceHit/.088),time);
    if (smokePuff) {
      const size=.26+sinceHit*.81;
      sprite(subjects,smokePuff(2),mark.x,mark.y+sinceHit*.42-size*.42,mark.z,size,size,{shade:1.17});
    }
  }

  function scene(s,sprites,actors) {
    const t=s.musicTime, p=s.progress, c=s.chapter;
    const atHatch=s.id==="S04";
    const tunnels=globalThis.ChumaKobaTunnels;
    if (atHatch && t>=chase.drainLand) {
      const {entry}=tunnels;
      const startTunnel=tunnels.scene({...s,progress:1},sprites,actors);
      const lookBack=ease((t-82.60)/.57)*(1-ease((t-83.62)/.92));
      const ladderCamera={...entry,y:entry.y-.06*lookBack,z:entry.z+.84*lookBack,fov:mix(58,74,lookBack),
        roll:.018*Math.sin(t*18)*lookBack,lamps:startTunnel.camera.lamps,motion:.12};
      look(ladderCamera,{x:manhole.x,y:-1.64,z:17.27},lookBack);
      if (s.timedTaps) tunnels.sewerAmbush(s,ladderCamera,startTunnel.subjects);
      startTunnel.camera=ladderCamera;
      return startTunnel;
    }
    const room=globalThis.ChumaChapterApartments.geometry({...s,id:"B11"},sprites,actors);
    const render=globalThis.ChumaChapterBoss.exterior(t);
    streetCity??=render.boxes.filter(cityAlongRoad);
    const streetGround=ground(c.streetCrater,c.manholeOpen);
    const boxes=atHatch ? room.boxes.slice() : [...room.boxes,...streetCity,...streetGround];
    const staticLayers=atHatch ? [{shapes:streetCity,after:boxes.length},{shapes:streetGround,after:boxes.length}] : null;
    const subjects=[...room.subjects,...render.subjects];
    let camera,aim,cabFeet,cabKick,crowbarGrip;
    const lamps=[];
    street(s,boxes,subjects);
    courtyardFloor(subjects,t);
    yardEmbers(subjects,t);
    if (s.id==="S01") {
      const lean=point(125.87,17.20,16.54,west,-.87,65);
      const setback=point(129.25,17.24,16.49,west,-.045,62);
      camera=path(t,[[68.90,initial],[69.42,point(128.45,17.27,16.99,west,-.03)],
        [70.01,lean],[70.32,lean],[70.96,setback],[71.43,takeoff]]);
      if(t>69.75 && t<70.42) look(camera,{...first,y:1.24},.74*ease((t-69.75)/.22)*(1-ease((t-70.24)/.18)));
      if(t>=71.43) camera=dive(t);
      const actor=goblinPoses?.[t<69.13 ? 0 : 1];
      if(actor) sprite(subjects,actor,goblin.x,goblin.y,goblin.z,1.55,1.75,{shade:1.04});
      camera.motion=t>71.02 && t<71.43 ? .94 : .26;
      if(c.windowJumped) camera.kobaPose="fall";
    } else if (s.id==="S02") {
      const driveEye=point(glass.x+.45,2.03,first.z,west,-.65,68);
      const inCockpit=point(first.x+1.23,1.72,first.z,west,-.945,69);
      const turned=point(first.x+1.30,1.81,first.z+.14,.12,-.20,70);
      const overSide=point(119.57,2.51,17.37,-.24,-.27,70);
      const offNose=point(117.97,2.04,18.28,west+.36,-.66,68);
      const step=point(116.91,1.58,18.10,west,-.09,61);
      const pickup=point(116.72,1.30,18.21,west+.61,-.58,63);
      camera=t<=cockpit.glass ? dive(t) : path(t,[[cockpit.glass,dive(cockpit.glass)],[cockpit.pilot,driveEye],
        [73.665,driveEye],[73.82,inCockpit],[73.89,inCockpit],[74.09,turned],[74.30,overSide],
        [74.54,offNose],[74.73,step],[75.24,pickup],[75.54,pickup],[76.11,streetStart]]);
      if(t<73.72) {
        aim={...pilotContact,width:.40,height:0};
        look(camera,aim,ease((t-cockpit.glass)/.10)*(1-ease((t-73.66)/.06))*.78);
      }
      if (t>=73.05 && t<74.01) {
        const kick=bootStrike(camera,t);
        cabFeet=kick.feet;
        cabKick=kick.weight;
      }
      if (t>=74.43 && t<74.73) {
        const step=ease((t-74.43)/.30);
        const toes=camera.x-.70+.06*step;
        cabFeet=[{x:toes-.11,y:camera.y-1.25,z:camera.z-.22},
          {x:toes+.09,y:camera.y-1.39,z:camera.z+.25}];
      }
      const shatter=c.firstWreckGlassBroken ? Math.sin(Math.PI*ease((t-cockpit.glass)/.11)) : 0;
      const thud=c.pilotDown ? Math.sin(Math.PI*ease((t-cockpit.pilot)/.17)) : 0;
      camera.pitch-=.035*shatter+.055*thud;
      camera.roll=(camera.roll ?? 0)+.033*thud;
      crowbarGrip=crowbarOnStreet(subjects,s,t);
      if(crowbarGrip && !c.crowbarPicked) aim={...crowbarGrip,width:.25,height:0};
    } else if(s.id==="S03") {
      const lip=point(113.56,1.55,18.21,west,-.40,65);
      const watch=point(114.17,1.57,18.18,1.71,.89,28);
      look(watch,launcher,1);
      const revealBridge=point(114.13,1.69,18.12,west+.065,-.44,67);
      const watchWreck={...watch,yaw:west,fov:71};
      look(watchWreck,{...second,y:.10},1);
      camera=path(t,[[76.11,streetStart],[77.55,point(114.24,1.56,17.95,west,-.19,64)],
        [78.39,watch],[chase.launch,watch],[chase.touchdown,watchWreck],
        [chase.touchdown+.18,revealBridge],[chase.board,lip],[chase.farSide,farLanding]]);
      if(t>78.14 && t<chase.launch) {
        const weight=ease((t-78.14)/.24);
        look(camera,{x:125.12,y:16.56,z:16.50},weight);
      }
      if(t>78.14 && t<chase.hit) {
        const actor=goblinPoses?.[2];
        if(actor) sprite(subjects,actor,125.09,15.51,16.49,1.49,1.78,{sideX:0,sideZ:-1,shade:1.33});
        const weapon=globalThis.ChumaChapterWeapons.pickup("rocket");
        if(weapon) sprite(subjects,weapon,124.91,16.53,16.49,1.06,1.06*weapon.height/weapon.width,
          {sideX:.58,sideZ:.82,shade:1.31});
      }
      if(t>=chase.launch && t<chase.hit) {
        const track=clamp((t-chase.launch)/(chase.hit-chase.launch));
        camera={...watch,fov:mix(watch.fov,74,ease(track/.63))};
        look(camera,air2,ease(track/.89));
      } else if(t>=chase.hit && t<chase.touchdown) {
        const falling=fallingAircraft(t);
        camera={...watch,yaw:west,fov:74};
        look(camera,{...falling,y:falling.y+.10},1);
      }
      if(c.secondWreck && t>=chase.touchdown) {
        const rotor=blade(boxes,t);
        if(c.bladeCrossed && !c.farSideReached) {
          const step=clamp((t-chase.board)/(chase.farSide-chase.board));
          const r=mix(-2.55,2.67,step);
          const along=point(second.x+Math.cos(rotor.a)*r,1.69,second.z+Math.sin(rotor.a)*r,west,-.88,67);
          camera=pose(camera,along,ease(step/.13)*(1-ease((step-.87)/.13)));
          if(step>.12 && step<.86) {
            const pace=Math.sin(step*Math.PI*6);
            cabFeet=[-1,1].map(side=>{
              const stride=Math.min(3.14,r+.77+side*.20*pace);
              const across=side*.095;
              return {x:second.x+Math.cos(rotor.a)*stride-Math.sin(rotor.a)*across,
                y:.146+Math.max(0,side*pace)*.080,
                z:second.z+Math.sin(rotor.a)*stride+Math.cos(rotor.a)*across};
            });
          }
        }
      }
      if(c.streetCrater && t<78.04) {
        const impulse=1-ease((t-77.55)/.49);
        camera.roll=.10*impulse*Math.sin(t*35);
        lamps.push({x:110.54,y:1.19,z:18.12,falloff:.055});
      }
      if(t>=chase.farSide) {
        camera=runToHatch(t);
        aim={...manhole,width:.29,height:.03};
      }
      camera.motion??=.68;
    } else {
      const entry=tunnels.entry;
      const down=point(104.53,-.14,18.20,.12,-.75,68);
      camera=t<chase.drainJump ? runToHatch(t) : path(t,[[chase.drainJump,holeLip],
        [81.95,down],[chase.drainLand,{...entry,pitch:-.03,fov:66}]]);
      if(c.manholeOpen) {
        staticLayers.push(tunnels.staticLayer(boxes.length));
        blade(boxes,t);
      }
      aim={...manhole,width:.39,height:.04};
      if(c.sewerEntered) camera.kobaPose="fall";
    }
    if(s.id==="S01" || s.id==="S02") {
      fallingDebris(boxes,camera,t);
      camera.openHands=ease((t-71.44)/.28)*(1-ease((t-73.01)/.23));
      const pulse=.036*Math.sin(t*23)+.032*Math.sin(t*15.3);
      lamps.push({x:first.x-1.96,y:1.33,z:first.z-1.19,falloff:.13+pulse});
    }
    const glassState=c.firstWreckGlassBroken ? "broken" : t>=cockpit.glass-.044 ? "impact" : "intact";
    if(c.firstWreckGlassBroken) breakWindshield(subjects,t-cockpit.glass);
    if(c.pilotDown) hitPilot(subjects,t-cockpit.pilot,sprites.stain);
    wreck(boxes,subjects,first,t,c.pilotDown,false,glassState,t-cockpit.pilot);
    if(c.cockpitCut) windshieldCut(subjects,camera,t-cockpit.pilot);
    if(c.blastDodged) dodgeBlast(camera,t-77.55);
    const branches=globalThis.ChumaKobaCues.branches;
    if(c.bladeHit) volley(subjects,camera,t,t-chase.board,branches.bladeHitAt-chase.board,
      {...air1,y:air1.y-.40,z:air1.z+.26},point(second.x+1.36,.16,second.z+.15));
    if(c.hatchHit) volley(subjects,camera,t,t-chase.drainJump,branches.hatchHitAt-chase.drainJump,
      null,point(manhole.x-.24,manhole.y+.07,manhole.z-.51),true);
    camera.lamps=lamp(camera,lamps);
    Object.assign(camera,{dusk:.91,zone:"CITY_RAIL"});
    const result={camera,boxes,subjects,aim,cabFeet,cabKick,crowbarGrip};
    if (staticLayers) {
      result.staticLayers=staticLayers;
      result.collisionBoxes=tunnels.collisionBoxes;
    }
    return result;
  }

  function prepare(view) {
    streetCity??=globalThis.ChumaChapterBoss.exterior().boxes.filter(cityAlongRoad);
    view.prepareStaticGeometry(streetCity);
    view.prepareStaticGeometry(ground(true,false));
    view.prepareStaticGeometry(ground(true,true));
    globalThis.ChumaKobaTunnels.prepare(view);
  }

  globalThis.ChumaKobaStreet={scene,ready,prepare,initial,firstWreck:first,wreck};
})();
