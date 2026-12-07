(function () {
  "use strict";

  const {box,face,sprite,look,ease,mix} = globalThis.ChumaChapterLift;
  const fight = globalThis.ChumaPerfect.stairFight;
  const entry = Object.freeze({x:132.8,y:9.5,z:4.2,width:1.24,height:2.13});
  const exit = Object.freeze({...entry,y:15.7});
  const floor5 = 12.6;
  const left = 129.98, right = 133.91;
  const downLane = 131.10, upLane = entry.x;
  const laneWidth = 1.52;
  const bottom = 6.4, rise = 1.55, eye = 1.55;
  const treads = 9;
  const turn = -1.07, split = 1.75, back = -2.47;
  const depth = split-turn;
  const landingHold = split+.12;
  const approachFromHall = 2.79;
  const doorLeft = entry.x-entry.width/2, doorRight = entry.x+entry.width/2;
  const demon = {x:131.13,y:floor5,z:3.85};
  const pig = {x:131.92,y:exit.y,z:3.78};
  const dropPoint = {x:132.83,y:exit.y,z:3.27};
  const bodySpace={minX:left+.055,maxX:right-.055,minZ:split+.025,maxZ:entry.z-.08};
  const fixed = [], lamps = [];
  const textures = new Map();

  function slab(y,z,d,shade=1) {
    box(fixed,left,y-.19,z,right-left,.19,d,"hallFloor",shade);
  }

  function wall(x,y,z,w,d,height,lower=.91) {
    if (lower > 0) box(fixed,x,y,z,w,lower,d,"hallGreen",1.14);
    if (height > lower) box(fixed,x,y+lower,z,w,height-lower,d,"hallOldPlaster",1.12);
  }

  function slope(x,z1,y1,z2,y2,w,h,material,shade) {
    const dz = z2-z1, dy = y2-y1;
    const length = Math.hypot(dz,dy);
    box(fixed,x,(y1+y2-h)/2,(z1+z2-length)/2,w,h,length,material,shade,
      {tiltX:-Math.atan2(dy,dz),pivotY:(y1+y2)/2,pivotZ:(z1+z2)/2});
  }

  function flight(x,y,towardWindow) {
    const tread = depth/treads, step = rise/treads;
    const railX = towardWindow ? x-laneWidth/2+.055 : x+laneWidth/2-.055;
    const treadX = towardWindow ? x-laneWidth/2 : left;
    const treadWidth = towardWindow ? right-treadX : x+laneWidth/2-left;
    for (let i=0; i<treads; i++) {
      const z = towardWindow ? split-(i+1)*tread : turn+i*tread;
      const level = y+(i+1)*step;
      box(fixed,treadX,level-.24,z,treadWidth,.24,tread,"hallRiser",1.10);
      box(fixed,treadX,level-.028,z+.002,treadWidth,.029,tread-.004,"hallFloor",1.29);
      const edge = towardWindow ? z+tread-.032 : z+.006;
      box(fixed,x-laneWidth/2+.015,level-.017,edge,laneWidth-.030,.021,.024,"concrete",1.27);
      if (i%2===0) box(fixed,railX-.023,level-.008,z+tread*.45,.046,.83,.046,"rail",1.19);
    }
    const windowY = towardWindow ? y+rise : y;
    const landingY = towardWindow ? y : y+rise;
    slope(railX-.032,turn,windowY+.84,split,landingY+.84,.064,.058,"metal",1.31);
    slope(railX-.018,turn,windowY+.32,split,landingY+.32,.036,.035,"rail",1.03);
  }

  function light(x,y,z) {
    box(fixed,x-.47,y,z-.14,.94,.068,.28,"metal",1.10);
    box(fixed,x-.40,y-.014,z-.098,.80,.028,.196,"diffuser",1.11);
    lamps.push({x,y:y-.09,z});
  }

  function windowAt(y) {
    const x = 131.18, w = 1.58, sill = y+.86, head = y+2.10;
    wall(left-.14,y-.19,back-.11,x-left+.14,.26,3.10,1.10);
    wall(x+w,y-.19,back-.11,right-x-w+.14,.26,3.10,1.10);
    wall(x,y-.19,back-.11,w,.26,sill-y+.19,.92);
    wall(x,head,back-.11,w,.26,y+2.91-head,0);
    box(fixed,x-.105,sill-.067,back-.08,w+.21,.068,.35,"concrete",1.20);
    for (const edge of [x,x+w/2-.026,x+w-.051]) {
      box(fixed,edge,sill,back+.023,.051,head-sill,.166,"metal",1.11);
    }
    for (const h of [sill,head-.054,sill+.50]) {
      box(fixed,x,h,back+.020,w,.054,.17,"metal",1.11);
    }
    fixed.push({points:[[x+.05,sill+.02,back+.03],[x+w-.05,sill+.02,back+.03],
      [x+w-.05,head-.03,back+.03],[x+.05,head-.03,back+.03]],material:"glass",glazing:true});
    for (let i=0;i<9;i++) box(fixed,x+.205+i*.141,y+.15,back+.14,.087,.50,.092,"cabSteel",1.09);
    box(fixed,x+.19,y+.61,back+.14,1.28,.071,.091,"metal",1.11);
  }

  function portal(y,open) {
    // At level four the hall module owns the face of the frame on the corridor side.
    const z = y===entry.y ? entry.z-.14 : entry.z;
    wall(left,y,z,doorLeft-left,.13,3.1);
    wall(doorRight,y,z,right-doorRight,.13,3.1);
    wall(doorLeft,y+entry.height,z,entry.width,.13,3.1-entry.height,0);
    for (const x of [doorLeft-.075,doorRight]) {
      box(fixed,x,y,z-.065,.075,2.20,.22,"foyerWood",1.06);
    }
    box(fixed,doorLeft-.075,y+entry.height,z-.065,entry.width+.15,.071,.22,"foyerWood",1.06);
    if (!open) box(fixed,doorLeft+.023,y+.023,z+.008,entry.width-.046,entry.height-.048,.067,"apartmentDoor",.98);
  }

  function buildStairwell() {
    const top = exit.y+2.82;
    for (const wallX of [left-.13,right]) {
      box(fixed,wallX,bottom-1.6,back,.13,top-bottom+1.60,entry.z-back,"hallOldPlaster",.98);
    }
    for (const y of [bottom,entry.y,floor5,exit.y]) {
      slab(y,split,entry.z-split+.008,1.17);
      portal(y,y===entry.y || y===exit.y);
      light(132.08,y+2.71,3.39);
      for (const x of [left+.002,right-.013]) {
        box(fixed,x,y,split,.012,.97,entry.z-split,"hallGreen",1.03);
        box(fixed,x,y+.005,split,.016,.082,entry.z-split,"foyerWood",.77);
      }
      if (y===exit.y) break;
      const half = y+rise;
      slab(half,back,turn-back,1.05);
      flight(upLane,y,true);
      flight(downLane,half,false);
      windowAt(half);
      light(132.24,half+2.72,back+.79);
      // Angled paint follows the treads on the two outer stairwell walls.
      for (const [x,low,high] of [[right-.003,half,y],[left+.003,half,y+2*rise]]) {
        face(fixed,[[x,low-.17,turn],[x,high-.17,split],[x,high+.97,split],[x,low+.97,turn]],"hallGreen",1.08);
        face(fixed,[[x,low-.12,turn],[x,high-.12,split],[x,high+.018,split],[x,low+.018,turn]],"hallGreen",.83);
        box(fixed,x-.001,half,back+.15,.002,.96,turn-back-.15,"hallGreen",1.07);
      }
    }
    box(fixed,left,bottom-1.60,back-.12,right-left,2.96,.28,"hallOldPlaster",.89);
    box(fixed,left,exit.y-rise+2.91,back-.12,right-left,1.48,.28,"hallOldPlaster",.86);
    box(fixed,left,top,back,right-left,.17,entry.z-back,"hallCeiling",.94);
    // Distant panel blocks remain at the same positions across all landing windows.
    for (let i=0;i<3;i++) {
      const x = 126.9+i*3.48, z = -13.1-i*1.9, y = 21.7+(i%2)*2.1;
      box(fixed,x,2.3,z,3.05,y-2.3,1.61,"concrete",.52+i*.06);
      box(fixed,x-.10,y-.13,z-.13,3.25,.25,1.85,"hallCeiling",.83);
      for (let row=0;row<8;row++) for (let col=0;col<3;col++) {
        const wx=x+.30+col*.87, wy=5.28+row*1.68;
        const lit=(row*3+col+i*5)%7===0;
        box(fixed,wx,wy,z+1.612,.48,.60,.019,lit ? "windowGlow" : "dark",lit ? .94 : .81);
      }
    }
  }

  function geometry() {
    return fixed.slice();
  }

  function picture(key,w,h,draw) {
    if (!textures.has(key)) {
      const image = document.createElement("canvas");
      image.width = w;
      image.height = h;
      const ctx = image.getContext("2d");
      ctx.imageSmoothingEnabled = false;
      draw(ctx);
      textures.set(key,image);
    }
    return textures.get(key);
  }

  const glyphs = {
    4:["10010","10010","10010","11111","00010","00010","00010"],
    5:["11111","10000","10000","11110","00001","00001","11110"],
    6:["01111","10000","10000","11110","10001","10001","01110"],
    Э:["11110","00001","00001","01111","00001","00001","11110"],
    Т:["11111","00100","00100","00100","00100","00100","00100"],
    А:["01110","10001","10001","11111","10001","10001","10001"],
    Ж:["10101","10101","01110","00100","01110","10101","10101"],
  };

  function floorMark(number) {
    return picture("floor"+number,48,57,ctx => {
      function stencil(glyph,x,y,scale) {
        glyphs[glyph].forEach((row,dy) => Array.from(row).forEach((pixel,dx) => {
          if (pixel==="1") ctx.fillRect(x+dx*scale,y+dy*scale,scale,scale);
        }));
      }
      ctx.fillStyle = "#304e31";
      stencil(number,10,1,6);
      Array.from("ЭТАЖ").forEach((letter,index) => stencil(letter,1+index*12,43,2));
      for (let i=0;i<51;i++) ctx.clearRect((i*37+9)%48,(i*17+2)%57,i%4===0 ? 2 : 1,1);
    });
  }

  function signSubjects(subjects) {
    for (const [number,y,x] of [[4,entry.y,131.00],[5,floor5,131.73],[6,exit.y,130.87]]) {
      const stencil = floorMark(number);
      const z = number===4 ? entry.z-.14 : entry.z;
      sprite(subjects,stencil,x,y+1.14,z-.003,.73,.87,{sideX:1,sideZ:0});
      if (number<6) sprite(subjects,stencil,right-.018,y+1.24,split-.47,.62,.74,{sideX:0,sideZ:1,shade:.92});
    }
  }

  function cameraAt(x,y,z,yaw,pitch=-.03) {
    return {x,y:y+eye,z,yaw,pitch,fov:53,roll:0,motion:0,zone:"STAIRS",dusk:.72};
  }

  function between(a,b,p) {
    return cameraAt(mix(a.x,b.x,p),mix(a.y,b.y,p)-eye,mix(a.z,b.z,p),
      mix(a.yaw,b.yaw,p),mix(a.pitch,b.pitch,p));
  }

  function climb(y,p,initialZ) {
    const fromHall=y===entry.y;
    const first = fromHall ? .25 : .13;
    const turnStart = fromHall ? .52 : .45;
    const turnEnd = fromHall ? .72 : .67;
    if (p<first) {
      const t=ease(p/first);
      const camera=cameraAt(fromHall ? mix(upLane-.70,upLane,t) : upLane,y,mix(initialZ,split,p/first),
        Math.PI+(fromHall ? .12*(1-t) : 0),mix(fromHall ? -.53 : -.03,.095,t));
      if (fromHall) camera.fov=mix(76,53,t);
      return camera;
    }
    if (p<turnStart) {
      const t = (p-first)/(turnStart-first);
      return cameraAt(upLane,y+rise*t,mix(split,turn,t),Math.PI,.095-.12*t);
    }
    if (p<turnEnd) {
      const t = (p-turnStart)/(turnEnd-turnStart);
      return cameraAt(mix(upLane,downLane,ease(t)),y+rise,turn-.90*Math.sin(Math.PI*t),Math.PI*(1+ease(t)),-.025);
    }
    const t = (p-turnEnd)/(1-turnEnd);
    return cameraAt(downLane,y+rise+rise*t,mix(turn,split,t),0,-.025+.055*Math.sin(Math.PI*t));
  }

  function approachLanding(from,y,p) {
    const approach = ease(p);
    return cameraAt(from.x,y,mix(from.z,landingHold,approach),0,-.025);
  }

  function cameraLights(camera) {
    return lamps.slice().sort((a,b) => distance(a)-distance(b)).slice(0,4);
    function distance(lamp) {
      return (lamp.x-camera.x)**2+((lamp.y-camera.y)*1.8)**2+(lamp.z-camera.z)**2;
    }
  }

  function demonPosition(progress) {
    const approach=ease((progress-.025)/(fight.windup-.025));
    const charge=ease((progress-fight.windup)/(fight.strike-fight.windup));
    const recoil=ease((progress-fight.firstShot)/(fight.death-fight.firstShot));
    return {x:demon.x+.10*approach+.27*recoil,y:demon.y,
      z:demon.z-.49*approach-.25*charge+.24*recoil};
  }

  function stairDemonPosition(s) {
    const active=s.id==="F05A";
    const progress=s.chapter.floor5DefeatProgress ?? (active ? s.progress
      : s.chapter.floor5DemonDead || s.chapter.passedFloor5Demon ? fight.death : 0);
    const position=demonPosition(Math.min(progress,fight.death));
    const contact=active && s.activeGoblinFight ? 1-ease(s.demonAttackAge/.32) : 0;
    const shift=s.chapter.passedFloor5Demon ? ease((s.encounterPassAge+.05)/.25) : 0;
    return {...position,x:position.x-.53*shift,z:position.z-.31*contact};
  }

  function stairDemon(subjects,sprites,s) {
    const dead = s.chapter.floor5DemonDead;
    const progress=s.id==="F05A" ? s.progress : dead ? fight.landed : 0;
    const live=s.id==="F05A" && s.activeGoblinFight;
    const position=stairDemonPosition(s);
    if (dead) {
      const fall=live ? ease(s.encounterDefeatAge/.32) : ease((progress-fight.death)/(fight.landed-fight.death));
      const tip=Math.PI/2*fall;
      const turn=mix(-.09,-1.80,ease((fall-.23)/.77));
      const sideX=Math.cos(turn), sideZ=Math.sin(turn);
      const pose=sprites.demonCorpse.keepInside({
        x:position.x-.12,y:position.y+.014,z:position.z-.12,...sprites.demonSize,sideX,sideZ,
        rise:{x:-sideZ*Math.sin(tip),y:Math.cos(tip),z:sideX*Math.sin(tip)},shade:.99,groundY:position.y,
      },bodySpace);
      if (fall>=.31) sprites.demonCorpse.draw(subjects,pose);
      else subjects.push({...pose,image:sprites.falling});
      if (fall>.55) {
        sprite(subjects,sprites.stain,position.x,position.y+.006,position.z-.19,1.20,.75,{sideX:1,sideZ:0,rise:{x:0,y:0,z:1}});
      }
      return;
    }
    const contact=live ? 1-ease(s.demonAttackAge/.32) : 0;
    const frame=live ? contact>.55 ? sprites.swipe : s.activeAim ? sprites.windup
      : progress>.035 && progress<fight.windup ? sprites.walk[Math.floor((progress-.035)*31)%sprites.walk.length] : sprites.demon
      : s.shotAge<.16 && progress>=fight.firstShot ? sprites.hurt
      : progress>=fight.strike-.023 && progress<fight.firstShot ? sprites.swipe
      : progress>=fight.windup && progress<fight.strike ? sprites.windup
      : progress>.035 && progress<fight.windup ? sprites.walk[Math.floor((progress-.035)*31)%sprites.walk.length]
      : sprites.demon;
    const swing=ease((progress-fight.windup)/(fight.strike-fight.windup))*
      (1-ease((progress-fight.strike)/(fight.firstShot-fight.strike)));
    sprite(subjects,frame,position.x,position.y+.012,position.z,sprites.demonSize.width,sprites.demonSize.height,
      {primary:true,shade:1.04,tiltX:(live ? contact : swing)*.17});
  }

  function shotgunPose(s,fall=1) {
    const take=s.id==="F06B" ? ease((s.progress-.35)/.10) : 0;
    const angle=-.34+1.38*(1-fall)+.46*Math.sin((s.time-66.5)*2.9)*fall;
    const x=Math.cos(angle),z=Math.sin(angle);
    const turn=-.69*take;
    const side={x:x*Math.cos(turn)-.32*z*Math.sin(turn),y:.948*Math.sin(turn),
      z:z*Math.cos(turn)+.32*x*Math.sin(turn)};
    const rise={x:-.32*z*Math.cos(turn)-x*Math.sin(turn),y:.948*Math.cos(turn),
      z:.32*x*Math.cos(turn)-z*Math.sin(turn)};
    return {x:mix(pig.x+.20,dropPoint.x,fall)-take*.15,z:mix(pig.z-.31,dropPoint.z,fall)-take*.15,
      y:pig.y+mix(.94,.021,fall)+Math.sin(Math.PI*fall)*.54+take*.20,
      width:1.18,height:.39,sideX:side.x,sideY:side.y,sideZ:side.z,rise,shade:1.27};
  }

  function shotgunPoint(pose,u,v) {
    const along=(u-.5)*pose.width, up=(1-v)*pose.height;
    return {x:pose.x+along*pose.sideX+up*pose.rise.x,
      y:pose.y+along*pose.sideY+up*pose.rise.y,
      z:pose.z+along*pose.sideZ+up*pose.rise.z};
  }

  function stairPig(subjects,sprites,s) {
    const {id,shotAge,chapter,progress,boarFireAge}=s;
    const boar=sprites.boar;
    const dead = chapter.floor6PigDead;
    const live=id==="F06A" && s.activeGoblinFight;
    const fall=dead ? Number.isFinite(s.boarDefeatAge) ? ease(s.boarDefeatAge/.30)
      : id==="F06A" ? ease((progress-.80)/.155) : 1 : 0;
    const approach=id==="F06A" ? ease((progress-(live ? .35 : .49))/.14) : 1;
    const recoil=boarFireAge>=0 && !dead ? 1-ease(boarFireAge/.25) : 0;
    const x=pig.x+.17*(1-approach)+.35*fall+.060*recoil;
    const z=pig.z+.22*(1-approach)-.16*fall+.12*recoil;
    if (fall>.31) {
      if (fall>.74) sprite(subjects,sprites.stain,pig.x-.48,pig.y+.006,pig.z-.52,1.65,.90,
        {sideX:1,sideZ:0,rise:{x:0,y:0,z:1}});
      const tip=Math.PI*.5*ease((fall-.13)/.87);
      const turn=mix(.07,1.79,ease((fall-.37)/.63));
      const sideX=Math.cos(turn), sideZ=Math.sin(turn);
      const pose=boar.corpse.keepInside({x,y:pig.y+.018,z,...boar.size,sideX,sideZ,
        rise:{x:-sideZ*Math.sin(tip),y:Math.cos(tip),z:sideX*Math.sin(tip)},shade:1.02,groundY:pig.y},bodySpace);
      boar.corpse.draw(subjects,pose);
    } else {
      const aiming=live ? progress>.46 : progress>.61 && progress<.76;
      const firing=boarFireAge>=0 && boarFireAge<.22;
      const pose=dead ? boar.fall : shotAge<.13 ? boar.hurt
        : firing ? (boarFireAge<.075 ? boar.aim : boar.fire) : aiming ? boar.aim
          : approach>0 && approach<1 ? boar.walk[Math.floor(approach*3)] : boar.ready;
      sprite(subjects,pose,x,pig.y+.011,z,boar.size.width,boar.size.height,{
        primary:!dead,shade:1.09,tiltX:-.68*fall+.095*recoil,
      });
    }
    if (dead && !chapter.shotgunPicked) {
      subjects.push({image:boar.shotgun,...shotgunPose(s,fall)});
    }
    return {x,y:pig.y,z};
  }

  function brokenDoor(boxes,age) {
    const impact = ease(age/.59);
    const tiltX = 1.49*impact;
    const baseZ = entry.z+.023+impact*.66;
    const baseY = exit.y+.023+Math.sin(impact*Math.PI)*.17;
    for (let i=0;i<3;i++) {
      const x = doorLeft+.023+i*.40;
      const brokenHeight = [1.71,2.035,1.44][i];
      box(boxes,x,baseY,baseZ,.384,brokenHeight,.078,"foyerWood",1.01-i*.078,
        {tiltX,pivotY:baseY,pivotZ:baseZ,topInset:[i===1 ? .042 : .013,i===1 ? .12 : .067,0,0],
          decal:{id:"floor-six-exit",axis:"x",u0:i*.40}});
    }
    if (age>.84) return;
    for (let i=0;i<15;i++) {
      const x = entry.x+Math.sin(i*3.1)*(.18+age*.71);
      const z = baseZ+age*(.38+i%5*.24)+i%3*.033;
      const y = Math.max(exit.y+.008,exit.y+.91+i%7*.16+age*(.3+i%3*.21)-2.85*age*age);
      box(boxes,x,y,z,.030+i%4*.019,.015+i%5*.026,.10,"wood",.86+i%4*.09,{yaw:i*.74+age*7,tiltX:i*.41+age*8});
    }
  }

  function scene(s,sprites,art) {
    const {id,chapter,progress,actionAge,damageAge} = s;
    const p = Math.min(1,Math.max(0,progress));
    const boxes = geometry(), subjects = [];
    let shotgunPickup,boarBlast,actor;
    signSubjects(subjects);
    let camera, aim;
    if (id==="F04F") {
      camera = climb(entry.y,p,approachFromHall);
      stairDemon(subjects,sprites,{...s,progress:0});
    } else if (id==="F05A") {
      const arrival = approachLanding(climb(entry.y,1,approachFromHall),floor5,p/.25);
      const depart = ease((p-.875)/.125);
      const turnToStairs = cameraAt(upLane,floor5,2.96,Math.PI);
      camera = between(arrival,turnToStairs,depart);
      const target=stairDemonPosition(s);
      aim = {x:target.x,y:target.y+1.04,z:target.z,width:.46,height:.44};
      const engage = ease(p/.24)*(1-depart);
      camera.fov += engage*9;
      const survey=s.activeGoblinFight ? ease(s.encounterDefeatAge/.30) : ease((p-fight.death)/.16);
      const livingFocus={...target,y:floor5+1.50};
      const corpseFocus={x:target.x-.10,y:floor5+mix(1.50,.24,survey),z:target.z-.12};
      if (chapter.floor5DemonDead) {
        camera.x+=.23*survey*(1-depart);
        camera.z-=.44*survey*(1-depart);
      }
      look(camera,chapter.floor5DemonDead ? corpseFocus : livingFocus,engage*.95);
      stairDemon(subjects,sprites,s);
    } else {
      stairDemon(subjects,sprites,{...s,progress:0});
      const boar=stairPig(subjects,sprites,s);
      if (id==="F06A") {
        const climbEnd = s.activeGoblinFight ? .38 : .53;
        camera = p<climbEnd ? climb(floor5,p/climbEnd,2.96)
          : approachLanding(climb(floor5,1,2.96),exit.y,(p-climbEnd)/.14);
        aim = {...boar,y:boar.y+1.14,width:.48,height:.45};
        actor={...boar,y:boar.y+1.34,sprayScale:2.1,wallChip:true};
        const facing=Math.atan2(boar.x-camera.x,boar.z-camera.z);
        boarBlast={
          muzzle:{x:boar.x+.24*Math.cos(facing),y:boar.y+1.52,z:boar.z-.11-.24*Math.sin(facing)},
          target:{x:camera.x,y:camera.y-.08,z:camera.z},
        };
        const engage = ease((p-climbEnd)/.15);
        const down=s.activeGoblinFight ? ease(s.boarDefeatAge/.32) : ease((p-.81)/.16);
        const floorFocus={x:131.62,y:exit.y+.18,z:3.32};
        camera.fov += engage*6;
        camera.z-=.28*down;
        if (s.activeGoblinFight) {
          const age=s.boarDodgeAge;
          const dodge=ease((age+.10)/.12)*(1-ease((age-.10)/.22));
          camera.x+=.57*dodge;
          camera.y-=.28*dodge;
          camera.roll-=.13*dodge;
        }
        look(camera,chapter.floor6PigDead ? {
          x:mix(aim.x,floorFocus.x,down),y:mix(aim.y,floorFocus.y,down),z:mix(aim.z,floorFocus.z,down),
        } : aim,engage);
      } else if (id==="F06B") {
        const approach = ease(p/.40), leave = ease((p-.64)/.36);
        const glance = ease(p/.34)*(1-ease((p-.60)/.18));
        camera = cameraAt(mix(mix(downLane,131.79,approach),132.54,leave),exit.y,
          mix(mix(landingHold-.28,2.26,approach),3.35,leave),.28*(1-leave),mix(-.58,-.03,leave));
        camera.fov=59-leave*6;
        const pose=shotgunPose(s);
        const grip=shotgunPoint(pose,.26,.48);
        shotgunPickup={muzzle:shotgunPoint(pose,.06,.24),receiver:shotgunPoint(pose,.62,.34)};
        aim=grip;
        look(camera,aim,glance*.64);
      } else if (id==="F06C") {
        const approach = ease(p/.32);
        const push = chapter.floor6CorridorOpen ? ease((p-.42)/.58)*ease(actionAge/.15) : 0;
        camera = cameraAt(mix(132.54,exit.x,approach),exit.y,mix(3.35,3.52,approach)+1.43*push,0);
        camera.pitch += .055*Math.sin(Math.PI*ease(actionAge/.28));
        aim = {x:exit.x,y:exit.y+1.14,z:exit.z,width:.38,height:.58};
      }
    }
    if (!camera) return null;
    if (chapter.floor6CorridorOpen) {
      brokenDoor(boxes,id==="F06C" ? Math.max(0,actionAge-.15) : Infinity);
    } else {
      box(boxes,doorLeft+.023,exit.y+.023,exit.z+.023,entry.width-.046,entry.height-.048,.067,"foyerWood",1.04,
        {decal:{id:"floor-six-exit",axis:"x"}});
      for (const [y,h] of [[.12,.10],[.98,.11],[1.84,.12]]) {
        box(boxes,doorLeft+.082,exit.y+y,exit.z+.010,entry.width-.164,h,.025,"wood",.83,{ignoreDecals:true});
      }
      box(boxes,doorLeft+.148,exit.y+.92,exit.z-.003,.075,.140,.024,"dark",.95,{ignoreDecals:true});
      box(boxes,doorLeft+.168,exit.y+1.00,exit.z-.042,.117,.027,.049,"metal",1.18,{ignoreDecals:true});
    }
    camera.lamps = cameraLights(camera);
    const screenBlood = id==="F06A" && damageAge<.48 ? .24*ease(1-damageAge/.48) : 0;
    return {camera,boxes,subjects,aim,actor,boarBlast,shotgunPickup,screenBlood};
  }

  buildStairwell();

  globalThis.ChumaChapterStairs = {scene,geometry,entry,exit};
})();
