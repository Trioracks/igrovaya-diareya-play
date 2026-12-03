(function () {
  "use strict";

  const {box,face,sprite,look,ease,mix}=globalThis.ChumaChapterLift;
  const clamp=n=>Math.max(0,Math.min(1,n));
  const west=-Math.PI/2;
  const manhole={x:104.5,y:.03,z:18.2};
  const first={x:117.8,y:.08,z:16.55};
  const glass={x:first.x+1.60,y:1.43,z:first.z};
  const crater={west:108.10,east:112.95,north:13.0,south:23.5,bottom:-2.44};
  const second={x:110.60,y:-2.09,z:17.92};
  const crowbar={x:115.62,y:.023,z:16.94};
  const initial={x:128.68,y:17.28,z:17.10,yaw:-1.38,pitch:-.065};
  const point=(x,y,z,yaw=west,pitch=-.04,fov=57)=>({x,y,z,yaw,pitch,fov});
  const flying=point(120.47,6.17,16.54,west,-1.30,68);
  const streetStart=point(115.95,1.56,18.05,west,-.09,62);
  const shaftApproach=point(106.81,1.54,18.39,west,-.25,62);
  const goblin={x:127.34,y:15.71,z:17.42};
  const art=new Map();
  let goblinPoses,pilotPoses;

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

  const sheet=new Image();
  sheet.src="assets/chuma-goblin-poses.png";
  const pilots=new Image();
  pilots.src="assets/chuma-dog-pilot.png";
  const ready=Promise.all([sheet.decode(),pilots.decode()]).then(()=>{
    if (sheet.naturalWidth!==2172 || sheet.naturalHeight!==724) throw new Error("Invalid Goblin poses");
    const horizontal=[137,34,132], width=594, y=29, height=678;
    goblinPoses=horizontal.map((offset,i)=>picture(`goblin-pose-${i}`,149,170,
      ctx=>ctx.drawImage(sheet,724*i+offset,y,width,height,0,0,149,170)));
    pilotPoses=[0,1].map(i=>picture(`pilot-pose-${i}`,148,106,ctx=>{
      ctx.imageSmoothingEnabled=true;
      ctx.drawImage(pilots,i*pilots.width/2,0,pilots.width/2,pilots.height,0,0,148,106);
    }));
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
    if (!removed) return;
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

  function windowCracks(ctx,w,h) {
    ctx.strokeStyle="#c6ced4";
    ctx.lineWidth=1;
    for(const [x,y] of [[6,22],[16,8],[67,5],[74,28],[58,34],[32,3]]) {
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(w*.53+(x-w*.5)*.51,h*.47+(y-h*.5)*.43);
      ctx.lineTo(w*.53,h*.49);ctx.stroke();
    }
  }

  function cockpitGlass() {
    return picture("first-wreck-glazing",80,43,ctx=>{
      ctx.fillStyle="rgba(68,94,105,.27)";ctx.fillRect(0,0,80,43);
      ctx.fillStyle="rgba(178,163,148,.22)";ctx.fillRect(6,1,16,43);
      windowCracks(ctx,80,43);
    });
  }

  function wreck(out,subjects,at,time,killed=false,submerged=false) {
    const {x,y,z}=at;
    const styles=globalThis.ChumaChapterBoss.flight;
    const ribs=[[x-3.54,y+.28,2.50,.65,.68],[x-1.10,y+.05,1.48,1.53,1.70],
      [x+.24,y+.12,.81,1.81,1.38],[x+1.40,y+.055,.69,.50,1.36]];
    for (const [a,b,w,h,d] of ribs) box(out,a,b,z-d/2,w,h,d,"cabSteel",1.13,{topInset:[.101,.15,.13,.11]});
    const side=styles?.airframe?.();
    if(side) sprite(subjects,side,x-1.0,y+.04,z-.71,6.72,2.35,{sideX:-1,sideZ:0,shade:1.12});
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
      const pilot=pilotPoses?.[killed ? 1 : 0];
      if(pilot) sprite(subjects,pilot,x+1.47,killed ? y+.49 : y+.60,z-.03,1.16,1.08,
        {sideX:0,sideZ:1,tiltX:killed ? .28 : 0,shade:killed ? .87 : 1.20});
      if(!killed) sprite(subjects,cockpitGlass(),x+1.982,dash+.048,z,1.62,1.332,
        {sideX:0,sideZ:1,rise:{x:-.568,y:.823,z:0},shade:1});
    }
    box(out,x-.74,y+1.90,z-.19,.43,.38,.38,"metal",1.13);
    if (!submerged) {
      line(out,{x:x-.45,y:y+2.24,z},{x:x-4.58,y:y+2.24,z:z-1.44},.13,"cabSteel",1.04);
      line(out,{x:x-.45,y:y+2.24,z},{x:x+.72,y:y+2.24,z:z+3.26},.105,"cabSteel",.99);
    }
    const flames={x:x-1.83,y:y+.54,z:z-1.33};
    if(styles) {
      sprite(subjects,styles.flame(Math.floor(time*15)%4),flames.x,flames.y,flames.z,1.54,1.95,{shade:1.28});
      styles.smoke(subjects,flames,time,1.56,submerged ? .42 : .54);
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
      cover(out,open);
      architecture.set(key,out);
    }
    return architecture.get(key).slice();
  }

  function bladeHeading(time) {
    return Math.PI+(time-79.71)*.30;
  }

  function blade(out,time) {
    const a=bladeHeading(time),x=second.x,z=second.z;
    const r=(t,h,width)=>({x:x+Math.cos(a)*t-Math.sin(a)*width,y:h,z:z+Math.sin(a)*t+Math.cos(a)*width});
    const tip=r(3.21,.035,0);
    const b=r(-2.87,.035,0);
    line(out,b,tip,.16,"cabSteel",1.18);
    const near=width=>r(-2.87,.13,width), far=width=>r(3.21,.13,width);
    const xyz=p=>[p.x,p.y,p.z];
    face(out,[near(-.23),far(-.19),far(.19),near(.23)].map(xyz),"cabSteel",1.19);
    for(const t of [-2.84,2.88]) {
      face(out,[r(t,.132,-.196),r(t+.16,.132,-.196),r(t+.16,.132,.196),r(t,.132,.196)].map(xyz),"liftLamp",.86);
    }
    return {a,tip};
  }

  function street(s,boxes,subjects) {
    const t=s.musicTime,c=s.chapter,h=globalThis.ChumaChapterBoss.flight;
    const air1=point(107.69,8.35,22.07),air2=point(100.22,10.12,12.25),air3=point(107.40,13.74,16.86);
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
      if(c.goblinRocketLaunched && !c.secondWreck) h?.rocket?.(subjects,{x:125.02,y:16.96,z:16.5},air2,(t-78.63)/.47,.40);
      if(t>=79.10 && t<79.57) h?.impact?.(boxes,subjects,
        {x:mix(air2.x,second.x,ease((t-79.10)/.52)),y:mix(air2.y,second.y,ease((t-79.1)/.51)),z:16.40},t-79.1,1.41,true);
    }
    if(s.id==="S04") {
      if(t>=82.39 && t<82.95) h?.rocket?.(subjects,air3,manhole,(t-82.39)/.56,.40);
      if(c.manholeOpen) h?.impact?.(boxes,subjects,manhole,t-82.95,1.14,false);
    }
  }

  function scene(s,sprites,actors) {
    const t=s.musicTime, p=s.progress, c=s.chapter;
    const room=globalThis.ChumaChapterApartments.geometry({...s,id:"B11"},sprites,actors);
    const render=globalThis.ChumaChapterBoss.exterior(t);
    const city=render.boxes.filter(part=>!(part.x===18 && part.z===-35 && part.w===96));
    const boxes=[...room.boxes,...city,...ground(c.streetCrater,c.manholeOpen)], subjects=[...room.subjects,...render.subjects];
    let camera,aim,bladeFoot;
    const lamps=[];
    street(s,boxes,subjects);
    if (s.id==="S01") {
      const lean=point(125.87,17.20,16.54,west,-.87,65);
      const setback=point(129.25,17.24,16.49,west,-.045,62);
      const takeoff=point(125.36,17.03,16.52,west,-.10,68);
      camera=path(t,[[68.90,initial],[69.42,point(128.45,17.27,16.99,west,-.03)],
        [70.01,lean],[70.32,lean],[70.96,setback],[71.43,takeoff],[72.51,flying]]);
      if(t>69.75 && t<70.42) look(camera,{...first,y:1.24},.74*ease((t-69.75)/.22)*(1-ease((t-70.24)/.18)));
      const actor=goblinPoses?.[t<69.13 ? 0 : 1];
      if(actor) sprite(subjects,actor,goblin.x,goblin.y,goblin.z,1.55,1.75,{shade:1.04});
      camera.motion=t>71.02 && t<71.43 ? .94 : .26;
      if(c.windowJumped) camera.kobaPose="fall";
    } else if (s.id==="S02") {
      const shot=point(glass.x+1.01,glass.y+.56,glass.z,west,-.47,66);
      const onNose=point(glass.x+.25,2.84,glass.z-.15,west,-.19,62);
      const step=point(116.91,1.58,18.10,west,-.09,61);
      camera=path(t,[[72.51,flying],[73.34,shot],[73.61,shot],[74.01,onNose],[74.34,point(118.19,2.55,17.97,west,-.20)],
        [74.86,step],[75.30,point(116.39,1.59,17.87,west-.56,-.56,64)],[75.60,point(116.39,1.59,17.87,west-.56,-.56,64)],[76.11,streetStart]]);
      if(t<74.04) {
        aim={...glass,width:.36,height:.23};
        look(camera,aim,.68);
      }
      if (c.firstWreckGlassBroken && t<74.20) {
        const age=t-73.59;
        if(sprites.stain) sprite(subjects,sprites.stain,glass.x+.03,glass.y-.13,glass.z,1.18,.79,
          {sideX:0,sideZ:1,shade:1.4});
        for(let i=0;i<25;i++){
          const x=glass.x+age*(.48+i%4*.20), y=glass.y+i%5*.09+age*(1.9+i%3*.59)-age**2*4.44;
          box(boxes,x,y,glass.z+Math.sin(i*2.34)*age*2.4,.016+i%3*.016,.055,.061,"metal",1.38,{yaw:i+age*7,tiltX:i*.41+age*8});
        }
      }
      if(!c.crowbarPicked) {
        const tool=globalThis.ChumaKobaViewmodels?.pickup("crowbar");
        const take=.14*ease((t-75.21)/.18);
        if(tool) sprite(subjects,tool,crowbar.x,crowbar.y+take,crowbar.z,1.06,.40,
          {sideX:.76,sideZ:.65,rise:{x:-.52,y:.61,z:.62},shade:1.25});
        if(t>74.89) aim={...crowbar,y:crowbar.y+.16+take,width:.25,height:.13};
      }
    } else if(s.id==="S03") {
      const lip=point(113.56,1.55,18.21,west,-.40,65);
      const far=point(107.63,1.56,18.26,west,-.24,64);
      camera=path(t,[[76.11,streetStart],[77.55,point(114.24,1.56,17.95,west,-.19,64)],
        [78.38,point(114.17,1.56,18.18,1.69,.75,67)],[78.84,point(114.17,1.56,18.18,1.69,.78,67)],
        [79.47,lip],[79.71,lip],[80.79,far],[81.87,shaftApproach]]);
      if(t>78.14 && t<79.00) {
        const weight=ease((t-78.14)/.24)*(1-ease((t-78.87)/.13));
        look(camera,{x:125.47,y:16.60,z:16.53},weight);
        const actor=goblinPoses?.[2];
        if(actor) sprite(subjects,actor,125.94,15.72,16.41,1.56,1.75,{sideX:0,sideZ:-1,shade:1.18});
        const weapon=globalThis.ChumaChapterWeapons.pickup("rocket");
        if(weapon) sprite(subjects,weapon,125.55,16.63,16.46,.92,.92*weapon.height/weapon.width,
          {sideX:.75,sideZ:.66,shade:1.18});
      }
      if(c.secondWreck) {
        wreck(boxes,subjects,second,t,true,true);
        const rotor=blade(boxes,t);
        if(c.bladeCrossed && !c.farSideReached) {
          const step=ease((t-79.71)/1.08);
          const r=mix(-2.55,2.67,step);
          const along=point(second.x+Math.cos(rotor.a)*r,1.69,second.z+Math.sin(rotor.a)*r,west,-.64,67);
          camera=pose(camera,along,ease(step/.13)*(1-ease((step-.87)/.13)));
          if(step>.12 && step<.88) {
            const toe=r+.75+.15*Math.sin(step*Math.PI*4);
            bladeFoot={x:second.x+Math.cos(rotor.a)*toe,y:.155,z:second.z+Math.sin(rotor.a)*toe};
          }
        }
      }
      if(c.streetCrater && t<78.04) {
        const impulse=1-ease((t-77.55)/.49);
        camera.roll=.10*impulse*Math.sin(t*35);
        lamps.push({x:110.54,y:1.19,z:18.12,falloff:.055});
      }
      if(t>81.12) aim={...manhole,width:.29,height:.03};
      camera.motion=.56;
    } else {
      const tunnels=globalThis.ChumaKobaTunnels;
      const entry=tunnels.entry;
      if (t>=84.32) {
        const startTunnel=tunnels.scene({...s,progress:1},sprites,actors);
        const lookBack=ease((t-84.32)/.30)*(1-ease((t-84.82)/.62));
        const ladderCamera={...entry,y:entry.y-.06*lookBack,z:entry.z+1.10*lookBack,fov:mix(58,74,lookBack),
          roll:.018*Math.sin(t*18)*lookBack,lamps:startTunnel.camera.lamps,motion:.12};
        look(ladderCamera,{x:manhole.x,y:-1.64,z:17.27},lookBack);
        startTunnel.camera=ladderCamera;
        return startTunnel;
      }
      const rim=point(105.53,1.55,18.45,west,-.70,65);
      const down=point(104.53,-.14,18.20,.12,-.75,68);
      camera=path(t,[[81.87,shaftApproach],[82.92,rim],[83.32,rim],[83.67,point(104.80,1.57,18.31,west,-.89)],
        [84.09,down],[84.32,{...entry,pitch:-.03,fov:66}]]);
      if(c.manholeOpen) boxes.push(...tunnels.geometry());
      aim={...manhole,width:.39,height:.04};
      if(c.sewerEntered) camera.kobaPose="fall";
    }
    wreck(boxes,subjects,first,t,c.pilotDown);
    camera.lamps=lamp(camera,lamps);
    Object.assign(camera,{dusk:.91,zone:"CITY_RAIL"});
    return {camera,boxes,subjects,aim,bladeFoot};
  }

  globalThis.ChumaKobaStreet={scene,ready,initial,firstWreck:first,wreck};
})();
