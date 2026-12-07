(function () {
  "use strict";

  const {box,face,sprite,look,ease,mix} = globalThis.ChumaChapterLift;
  const floor = 15.7;
  const west = -Math.PI/2;
  const window601 = {x:125.4,y:17.19,z:12.25};
  const window603 = {x:125.4,y:17.19,z:16.5};
  const facadeHit = {x:125.34,y:18.05,z:12.17};
  const koba = {x:128.59,y:floor+.013,z:17.25};
  const kitchenStart = {x:127.05,y:17.25,z:12.25,yaw:west,pitch:0};
  const kitchenFire = {x:126.22,y:17.26,z:12.53,yaw:west,pitch:.016};
  const corridor = {x:132.56,y:17.20,z:12.13,yaw:west,pitch:0};
  const door603 = {x:131.43,y:16.76,z:15.5};
  const kobaEntry = {x:130.39,y:17.24,z:15.55,yaw:-.61,pitch:-.07};
  const finalFire = {x:126.34,y:17.30,z:16.61,yaw:west,pitch:.028};
  const highFive = {x:127.89,y:17.27,z:16.55,yaw:.78,pitch:-.10};
  const clamp = n => Math.min(1,Math.max(0,n));
  const airframeWidth=240, airframeHeight=88;
  const airframeSize={width:10.45,height:3.98};
  const panelSites=[[47,40],[93,68],[155,16],[220,66],[118,79],[226,57],[108,27],[183,69]];
  const tornPanels=[3,0,5,2,7,4,1,6];
  let airframeArt;
  const hovers = {
    B01:[[110.2,17.50,19.1],[114.4,17.48,12.88]],
    B02:[[114.4,17.48,12.88],[114.7,17.46,12.82]],
    B03:[[114.7,17.46,12.82],[114.0,17.86,12.26]],
    B04:[[114.0,17.86,12.26],[112.7,17.88,12.61]],
    B05:[[112.7,17.88,12.61],[113.85,17.64,14.18]],
    B06:[[113.85,17.64,14.18],[113.32,17.54,16.42]],
    B07:[[113.32,17.54,16.42],[114.56,17.68,16.81]],
    B08:[[114.56,17.68,16.81],[114.38,17.83,16.43]],
    B09:[[114.38,17.83,16.43],[114.03,17.51,16.83]],
  };

  function point(a,b,t) {
    return {x:mix(a.x,b.x,t),y:mix(a.y,b.y,t),z:mix(a.z,b.z,t)};
  }

  function eye(a,b,t) {
    return {...point(a,b,t),yaw:mix(a.yaw,b.yaw,t),pitch:mix(a.pitch,b.pitch,t)};
  }

  function aimAt({x,y,z},width=.22,height=.24) {
    return {x,y:y-height*.58,z,width,height};
  }

  function hover(id,p) {
    const [[sx,sy,sz],[ex,ey,ez]] = hovers[id] ?? hovers.B09;
    const t=ease(id==="B01" ? p/.59 : p);
    const age=Number(id.slice(1))+clamp(p);
    return {x:mix(sx,ex,t)+.27*Math.sin(age*3.12),
      y:mix(sy,ey,t)+.16*Math.sin(age*8.1),z:mix(sz,ez,t)+.30*Math.sin(age*4.54)};
  }

  function lamp({x,y,z},falloff=.3) {
    return {x,y,z,falloff};
  }

  function worldCamera(pose,fov=57,motion=0) {
    return {...pose,fov,motion,roll:0,zone:"HELI_BOSS",dusk:.91,
      lamps:globalThis.ChumaChapterApartments.lights(pose)};
  }

  function pulse(progress,impact,width) {
    return Math.max(0,1-Math.abs(progress-impact)/width);
  }

  function facing(camera,distance,right,height) {
    const sin=Math.sin(camera.yaw), cos=Math.cos(camera.yaw);
    return {x:camera.x+sin*distance+cos*right,y:camera.y+height,z:camera.z+cos*distance-sin*right};
  }

  function screenCenter(camera,depth) {
    return facing(camera,depth*Math.cos(camera.pitch),0,depth*Math.sin(camera.pitch));
  }

  function screenOffset(camera,at,offsetX,offsetY) {
    const sin=Math.sin(camera.yaw),cos=Math.cos(camera.yaw);
    const sp=Math.sin(camera.pitch),cp=Math.cos(camera.pitch);
    const forward=(at.x-camera.x)*sin+(at.z-camera.z)*cos;
    const depth=forward*cp+(at.y-camera.y)*sp;
    const pixelsToWorld=depth*Math.tan(camera.fov*Math.PI/360)/108;
    const x=offsetX*pixelsToWorld,y=offsetY*pixelsToWorld;
    return {x:at.x+cos*x+sin*sp*y,y:at.y-cp*y,z:at.z-sin*x+cos*sp*y};
  }

  function screenPoint(camera,at) {
    const sine=Math.sin(camera.yaw), cosine=Math.cos(camera.yaw);
    const pitchSine=Math.sin(camera.pitch), pitchCosine=Math.cos(camera.pitch);
    const x=at.x-camera.x,y=at.y-camera.y,z=at.z-camera.z;
    const forward=x*sine+z*cosine;
    const depth=forward*pitchCosine+y*pitchSine;
    if (depth<=.08) return null;
    const scale=108/(depth*Math.tan(camera.fov*Math.PI/360));
    return {x:192+(x*cosine-z*sine)*scale,y:108-(y*pitchCosine-forward*pitchSine)*scale};
  }

  function scene(s,sprites,art) {
    const {id,chapter,progress:p,time,automaticShotAge} = s;
    const doorKick=chapter.door603KickProgress ?? .74;
    const geometryState=id==="B06" ? {...s,actionAge:Math.max(0,p-doorKick)*2.65} : s;
    const {boxes,subjects} = globalThis.ChumaChapterApartments.geometry(geometryState,sprites,art);
    const helicopter=hover(id,p);
    const facadeImpact=chapter.missileImpactProgress ?? .43;
    const death=chapter.helicopterDeathProgress ?? (chapter.rpgAim === false ? .65 : .47);
    const fiveContact=chapter.highFiveProgress ?? .72;
    const caught=chapter.rpgCatchProgress ?? .63;
    const mount=airframePoint(helicopter,time,126,54);
    let camera,aim,rocketPickup,screenBlood=0;
    let outgoing=0;
    let incoming=0;
    let target=window601;

    switch (id) {
      case "B01": {
        const approach=ease(p/.63);
        camera=worldCamera(eye(kitchenStart,kitchenFire,approach),mix(64,54,approach),.26*(1-approach));
        look(camera,helicopter,.91*ease((p-.19)/.39));
        camera.pitch-=.082*ease((p-.29)/.35);
        if (p>.55) aim=aimAt(helicopter,1.8,.85);
        break;
      }
      case "B02":
      case "B03": {
        const strafe=id==="B03" ? .094*Math.sin(p*8) : 0;
        camera=worldCamera({...kitchenFire,z:kitchenFire.z+strafe},52);
        look(camera,helicopter,.94);
        camera.pitch-=id==="B02" ? mix(.078,.034,ease(p)) : .034;
        aim=aimAt(helicopter,1.8,.85);
        break;
      }
      case "B04": {
        const dodge = chapter.facadeCover ? .48 * ease((p - chapter.facadeCoverProgress) / .23) : 0;
        const recoil=Math.max(dodge,chapter.missileHitFacade ? ease((p-facadeImpact)/.48) : 0);
        const wave=chapter.missileHitFacade ? Math.max(0,p-facadeImpact) : 0;
        camera=worldCamera(eye(kitchenFire,corridor,recoil),mix(54,63,recoil),recoil*(1-recoil)*4);
        const blast=chapter.missileHitFacade
          ? (1-ease(wave/.52))*ease(wave/.055)*(chapter.facadeCover ? .35 : 1) : 0;
        camera.y-=.50*blast;
        camera.pitch+=.26*blast*Math.cos(wave*17);
        camera.roll=.12*blast*Math.sin(wave*22);
        look(camera,point(helicopter,facadeHit,ease((p-.12)/.28)),.76*(1-recoil));
        if (!chapter.missileHitFacade && p>.11) {
          const launch=hover(id,.11);
          rocket(subjects,{x:launch.x+.58,y:launch.y-.58,z:launch.z+.42},facadeHit,(p-.11)/(facadeImpact-.11),.47);
        } else if (chapter.missileHitFacade) {
          impact(boxes,subjects,facadeHit,wave*2.15,3.55,false);
          if (wave<.25) camera.lamps.unshift(lamp({x:125.72,y:17.76,z:12.18},.095+1.79*wave));
          screenBlood=.12*blast;
        }
        break;
      }
      case "B05": {
        const sweep=ease((p-.43)/.19);
        const returnFire=ease((p-.65)/.18);
        const glance=sweep*(1-returnFire);
        const crouch=.24*ease((p-.53)/.15)*(1-ease((p-.73)/.15));
        camera=worldCamera({...corridor,x:mix(corridor.x,132.30,ease(p/.54)),
          y:corridor.y-crouch,z:12.13+sweep*.50-returnFire*.30},61,.34*glance);
        look(camera,helicopter,1-glance*.92);
        camera.yaw+=glance*1.24;
        camera.roll=.019*glance*Math.sin(time*10);
        target=point(window601,{x:131.83,y:16.96,z:18.12},sweep);
        if (p<.43 || p>.81) aim=aimAt(helicopter,2.1,.94);
        break;
      }
      case "B06": {
        const sprint=ease(p/.62);
        const turn=ease(p/.31)*(1-ease((p-.56)/.18));
        const jump=ease((p-.15)/.36);
        const enter=chapter.apartment603Open ? ease((p-doorKick)/(1-doorKick)) : 0;
        const sidestep = chapter.corridorCover
          ? ease((p - chapter.corridorCoverProgress) / .17) * (1 - ease((p - .58) / .35)) : 0;
        const route={x:mix(132.03,132.14,sprint)+.27*sidestep,y:17.21+Math.sin(jump*Math.PI)*.34-.18*sidestep,
          z:mix(12.33,15.5,sprint),yaw:west+turn*1.54,pitch:-.15*Math.sin(jump*Math.PI)};
        camera=worldCamera(eye(route,kobaEntry,enter),mix(61,56,sprint),.85*(1-sprint));
        if (p>.55) look(camera,chapter.apartment603Open ? {x:koba.x,y:17.04,z:koba.z} : door603,
          ease((p-.55)/(doorKick-.55))*(1-enter)*.97);
        camera.roll=.047*Math.sin(time*19)*(1-sprint);
        aim=aimAt(door603,.54,.50);
        if (chapter.apartment603Open && p<doorKick+.20) fragments(boxes,door603,Math.max(0,p-doorKick)*2.6,12,.72,"wood");
        target={x:132.93,y:17.05,z:15.18};
        incoming=pulse(p,.26,.23);
        break;
      }
      case "B07": {
        const receive=ease((p-.06)/.28);
        const spot={x:129.66,y:17.29,z:15.98,yaw:-.51,pitch:-.076};
        camera=worldCamera(eye(kobaEntry,spot,receive),56,.2*(1-receive));
        look(camera,{x:koba.x-.10,y:17.06,z:koba.z},.87);
        rocketPickup=kobaHandoff(subjects,art,s,camera,caught);
        aim=aimAt(rocketPickup.grip,.21,.21);
        break;
      }
      case "B08": {
        const origin={x:129.66,y:17.29,z:15.98,yaw:-.55,pitch:-.08};
        const advance=ease((p-.07)/.83);
        camera=worldCamera(eye(origin,finalFire,advance),mix(58,54,advance),.52*Math.sin(advance*Math.PI));
        look(camera,helicopter,.99*ease(p/.62));
        addKoba(subjects,art,camera,p<.52 ? 2 : 0);
        aim=aimAt(helicopter,1.8,.84);
        break;
      }
      case "B09": {
        const impactAge=chapter.helicopterDead ? Math.max(0,p-death) : 0;
        const launch=chapter.rpgFireProgress ?? (chapter.rpgAim === false ? .32 : .19);
        const recoil=pulse(p,launch+.01,.10)*.09;
        camera=worldCamera({...finalFire,x:finalFire.x+recoil},54-recoil*18);
        look(camera,helicopter,1-ease((impactAge-.10)/.51)*.20);
        camera.roll=Math.sin(impactAge*34)*.036*pulse(impactAge,0,.26)-recoil*.35;
        addKoba(subjects,art,camera,0);
        aim=chapter.helicopterDead ? null : aimAt(helicopter,1.8,.85);
        if (p>launch && !chapter.helicopterDead) {
          const muzzle=globalThis.ChumaChapterWeapons.launcherMuzzle(s,camera);
          const tip=screenOffset(camera,screenCenter(camera,1.17),muzzle.x-192,muzzle.y-108);
          const flight=(p-launch)/(death-launch);
          rocket(subjects,tip,helicopter,flight,mix(.16,.54,ease(flight/.13)),true);
        }
        break;
      }
      case "B10": {
        const turn=ease(p/.48);
        const approach=ease((p-.19)/.47);
        const start={...finalFire,pitch:-.01};
        camera=worldCamera({...eye(start,highFive,approach),yaw:mix(start.yaw,highFive.yaw,turn)},56,.48*Math.sin(approach*Math.PI));
        aim=kobaHighFive(subjects,art,s,camera,fiveContact);
        break;
      }
      case "B11": {
        const move=ease(p/.52);
        const settle=ease((p-.26)/.63);
        const newEye={x:koba.x-.20,y:17.31,z:koba.z-.37,yaw:west-.28,pitch:.007};
        const lookout={...finalFire,x:127.05,z:16.55,pitch:-.027};
        const pose=eye(highFive,newEye,move);
        pose.yaw=mix(highFive.yaw,west-.28,ease(p/.68));
        camera=worldCamera(eye(pose,lookout,settle),mix(58,56,settle),.4*Math.sin(settle*Math.PI));
        camera.roll=.081*Math.sin(move*Math.PI);
        if (!chapter.controllingKoba) addKoba(subjects,art,camera,5);
        break;
      }
      default:
        return null;
    }

    if (/^B0[1-5]$/.test(id)) {
      const lastCounter=s.counterTrail?.at(-1);
      if (lastCounter) camera.roll+=.026*pulse(lastCounter.age,.15,.13)*Math.sin(time*39);
      if (s.weapon==="rotary" && (s.automaticReload==null || s.automaticReload<.052)) outgoing=burstAmount(automaticShotAge);
      if (id==="B04" && p<.44) aim=aimAt(helicopter,1.8,.85);
    }

    addCity(boxes,subjects,time);
    if (chapter.helicopterDead) {
      const age=id==="B09" ? Math.max(0,p-death)*2.9 : (1-death)*2.9+(id==="B10" ? p*2 : 2+p*2.4);
      const wreckOrigin=hover("B09",death);
      wreck(boxes,subjects,wreckOrigin,age,s.airframeHits);
    } else {
      const damage=1-clamp((s.bossHp ?? chapter.bossHp ?? 100)/100);
      drawHelicopter(boxes,subjects,helicopter,time,damage,bossAirframe(s.airframeHits ?? 0));
      if (id==="B01" && p>.48) dropBombs(boxes,subjects,(p-.48)*2.0);
      else if (id==="B02" && p<.25) dropBombs(boxes,subjects,1.04+p*2.1);
      if (outgoing>.02) {
        const aimPoint=aim ? screenPoint(camera,{...aim,y:aim.y+aim.height*.58}) : null;
        const muzzle=globalThis.ChumaChapterWeapons.rotaryMuzzle(s,camera,aimPoint);
        const from=screenOffset(camera,screenCenter(camera,.92),muzzle.x-192,muzzle.y-108);
        const site=panelSites[(s.automaticTarget ?? 0)%panelSites.length];
        const goal=s.automaticTarget==null ? {x:131.35,y:16.88,z:17.57} : airframePoint(helicopter,time,...site);
        const travel=automaticShotAge/globalThis.ChumaPerfect.automaticTiming.flight;
        if (travel<1.34) tracer(subjects,point(from,goal,clamp(travel-.34)),point(from,goal,clamp(travel)),.066);
      }
      if (incoming>.025) {
        spark(subjects,mount,.89*incoming,time);
        returnFire(boxes,subjects,mount,target,time,incoming,id,p);
      }
      if (id === "B06" && chapter.corridorCover === false) {
        const age = p - chapter.corridorCoverProgress;
        const opening = screenOffset(camera, screenCenter(camera, .84), 98, -19);
        const inside = screenCenter(camera, .38);
        for (const [delay, offset] of [[0, -13], [.025, 9]]) {
          const travel = (age - delay) / .072;
          if (travel <= 0 || travel >= 1.26) continue;
          const hit = screenOffset(camera, inside, offset, 7);
          const tail = point(opening, hit, clamp(travel - .60));
          const head = point(opening, hit, clamp(travel));
          tracer(subjects, tail, head, .026);
        }
        spark(subjects, opening, .16 * pulse(age, .041, .082), time);
      }
      airframeImpacts(subjects,s.airframeTrail ?? [],time);
      counterStrikes(boxes,subjects,s.counterTrail ?? [],camera,time);
    }
    if (s.bossGlassAge>=0 && s.bossGlassAge<.79) {
      windowShards(subjects,s.bossGlassAge);
    }
    return {camera,boxes,subjects,aim,rocketPickup,screenBlood};
  }

  function burstAmount(age) {
    return age>=0 && age<.115 ? 1-age/.115 : 0;
  }

  const pictures=new Map();
  function picture(key,width,height,paint) {
    if (pictures.has(key)) return pictures.get(key);
    const tile=document.createElement("canvas");
    tile.width=width;
    tile.height=height;
    const ctx=tile.getContext("2d");
    ctx.imageSmoothingEnabled=false;
    paint(ctx);
    pictures.set(key,tile);
    return tile;
  }

  function pixels(ctx,color,x,y,w,h) {
    ctx.fillStyle=color;
    ctx.fillRect(x,y,w,h);
  }

  function polygon(ctx,color,shape) {
    const points=typeof shape==="string" ? shape.split(" ").map(p=>p.split(",").map(Number)) : shape;
    const bottom=Math.max(...points.map(p=>p[1]));
    const top=Math.min(...points.map(p=>p[1]));
    ctx.fillStyle=color;
    for (let y=Math.floor(top);y<bottom;y++) {
      const cuts=[];
      for (let i=0;i<points.length;i++) {
        const [ax,ay]=points[i], [bx,by]=points[(i+1)%points.length];
        if ((ay>y+.5)===(by>y+.5)) continue;
        cuts.push(Math.ceil(ax+(bx-ax)*(y+.5-ay)/(by-ay)-.5));
      }
      cuts.sort((a,b)=>a-b);
      for (let i=0;i<cuts.length;i+=2) ctx.fillRect(cuts[i],y,cuts[i+1]-cuts[i],1);
    }
  }

  function paintParts(ctx,parts) {
    for (const [color,shape,...size] of parts) {
      if (typeof shape==="string") polygon(ctx,color,shape);
      else pixels(ctx,color,shape,...size);
    }
  }

  function rand(seed) {
    let value=(seed+1)>>>0;
    return () => {
      value=(Math.imul(value,1664525)+1013904223)>>>0;
      return value/4294967296;
    };
  }

  const alphabet={
    "А":[14,17,17,31,17,17,17],"Б":[31,16,16,30,17,17,30],
    "С":[15,16,16,16,16,16,15],"О":[14,17,17,17,17,17,14],
    "К":[17,18,20,24,20,18,17],"Т":[31,4,4,4,4,4,4],
    "Р":[30,17,17,30,16,16,16],"И":[17,17,19,21,25,17,17],
  };
  function lettering(ctx,text,x,y,color,stroke=1) {
    for (const symbol of text) {
      alphabet[symbol].forEach((bits,row)=>{
        for (let col=0;col<5;col++) if (bits & (16>>col)) pixels(ctx,color,x+col,y+row,stroke,stroke);
      });
      x+=6;
    }
  }

  function dog(ctx,pilot,braced) {
    ctx.save();
    ctx.translate(pilot ? 125 : 94,pilot ? 20 : 19);
    const hide=pilot ? "#80523c" : "#b17b49";
    const sun=pilot ? "#bb895d" : "#d9a369";
    const sleeve=pilot ? "#51483d" : "#746956";
    paintParts(ctx,[
      ["#1c181b","1,17 4,12 16,13 22,19 24,25 0,25"],
      [sleeve,"0,20 5,14 15,14 21,19 23,25 1,25"],
      ["#413b30","7,14 10,16 16,14 18,24 6,24"],
      ["#d0a570",11,18,2,2],["#2e2928",15,17,2,8],
      ["#b94c38",3,16,3,2],["#8b3529",18,18,2,2],
      ["#231b1c","4,9 3,0 6,0 10,6 14,5 17,0 19,1 19,8 22,11 22,16 18,19 12,19 8,16 5,14"],
      [hide,"5,9 5,2 9,7 14,6 17,2 18,8 20,11 21,14 18,17 13,18 9,15 6,14"],
      ["#543033","6,4 8,8 6,9"],["#543033","17,4 17,8 15,8"],
      [sun,"8,8 12,7 15,8 16,12 22,12 22,15 19,17 14,16 11,14 9,14 7,12"],
      ["#261c1c","12,13 16,13 18,15 21,15 18,18 14,17"],
      ["#e6c6a0",15,15,2,1],["#261d1e",19,12,3,2],["#efba80",12,13,3,1],
    ]);
    if (pilot) {
      paintParts(ctx,[
        ["#242530","7,9 15,8 18,9 18,12 13,13 11,11 7,12"],
        ["#6e7685",10,9,3,1],["#343336",5,7,3,7],["#a3947b",5,8,1,4],
        ["#2d2726","5,18 8,19 13,21 17,19 20,20 20,23 14,24 8,23 4,21"],
        [sleeve,"5,18 8,19 12,21 11,23 7,22 4,21"],
        [hide,"12,21 16,20 19,20 19,22 16,23 12,23"],
      ]);
    } else {
      paintParts(ctx,[
        ["#3d2928",8,9,3,2],["#3d2928",14,9,3,2],["#f2d394",10,10,1,1],["#f2d394",15,10,1,1],
        ["#2d2424","3,17 7,19 11,21 17,19 20,22 18,25 9,25 2,22"],
        [sleeve,"4,17 8,20 11,21 9,24 3,22"],
        [hide,"9,22 12,20 16,22 16,24 12,25 10,24"],
        [sun,braced ? 12 : 14,21,3,1],
      ]);
    }
    ctx.restore();
  }

  function fuselage(damaged,braced) {
    return picture("fuselage-"+damaged+"-"+braced,166,63,ctx=>{
      paintParts(ctx,[
        ["#221b20","3,25 7,20 12,18 14,7 20,6 30,20 57,20 73,16 82,9 108,8 120,12 135,15 149,25 164,42 164,50 159,55 136,57 124,60 77,60 61,55 48,51 35,41 25,32 7,31"],
        ["#574d40","6,24 14,20 17,8 21,8 30,22 57,22 75,17 85,11 106,10 120,14 134,17 147,26 160,41 159,48 143,53 120,56 75,55 58,51 43,47 34,38 24,30 7,29"],
        ["#756657","28,23 57,23 77,18 84,13 106,11 116,14 136,18 146,26 151,33 135,29 117,23 91,22 68,25 42,31 29,31"],
        ["#443930","23,30 39,31 56,32 83,30 90,41 116,44 138,45 158,39 161,43 159,51 145,54 123,57 76,57 57,52 42,47 35,39"],
        ["#6d5645","37,30 64,26 85,24 88,43 84,48 60,49 41,43"],
        ["#493d37","42,31 68,28 84,25 86,42 80,46 60,47 42,42"],
        ["#624c3c","39,33 64,28 68,45 59,47 45,43"],
        ["#865e4c","14,13 20,8 23,13 21,19 19,22 17,24 14,23"],
        ["#7d362f","12,21 20,18 24,19 23,23 19,26 12,26"],
        ["#704334","26,28 40,25 49,25 43,29 31,33"],
        ["#8b3c2f","45,46 77,48 88,47 84,51 65,53 49,49"],
        ["#b2533a","52,47 75,48 80,47 78,49 57,50"],
        ["#4a403a",85,15,28,5],["#29282c",88,14,24,5],
        ["#504b4b",87,13,26,2],["#786658",89,12,13,1],
        ["#6f685c","116,20 135,19 146,26 158,42 141,46 119,45"],
        ["#292934","120,21 133,21 144,27 154,40 143,44 121,43"],
        ["#3e414d","121,22 133,22 143,28 151,38 140,38 122,35"],
        ["#59596c","139,25 144,29 152,38 149,39 143,33"],
        ["#756656","88,21 119,21 118,45 88,46"],
        ["#252227","90,23 116,22 116,44 91,44"],
        ["#332d33",92,24,22,3],["#574842",91,26,2,14],
      ]);
      dog(ctx,true,false);
      dog(ctx,false,braced);
      paintParts(ctx,[
        ["#837267","119,20 121,20 122,41 143,42 156,39 157,42 143,46 118,45"],
        ["#897d70","136,22 138,23 144,41 142,42"],
        ["#686773","147,31 150,34 153,37 150,37 146,33"],["#554c4a",122,26,1,11],
        ["#816d52",88,43,30,3],["#4d3834",90,45,28,2],["#a28362",89,43,27,1],
        ["#2c2526","114,45 120,44 114,50 99,52 97,50"],
        ["#654943","84,48 121,47 115,51 86,52"],
        ["#9c4938","144,46 158,41 163,43 163,50 155,54 143,55 138,51"],
        ["#c16345","145,46 158,42 161,44 153,48 143,49"],
        ["#683633","142,51 153,50 161,48 158,52 145,54"],
        ["#332925","78,52 98,52 99,56 96,59 79,59 74,56"],
        ["#73624e","78,54 96,53 98,56 95,58 80,57"],
        ["#2a2525",80,54,10,1],["#a98c65",93,56,3,1],
        ["#30272b","117,54 135,53 139,55 135,61 117,62 113,60 113,56"],
        ["#625040","117,56 133,55 135,57 132,60 117,60 115,59"],
        ["#af845a",127,56,5,1],["#a28b64",79,58,4,1],
        ["#d8a06a",133,60,4,1],["#734c47",131,61,3,1],
        ["#2f292c","65,47 66,45 67,51 65,53 62,52 62,48"],
        ["#4b4139","94,48 92,46 98,41 103,41 104,43 99,47"],
        ["#2b272a","101,40 105,41 111,45 112,47 109,50 105,49 105,47 99,43"],
        ["#767078","101,41 104,41 110,46 109,47 106,45"],
        ["#a39081",106,45,2,1],["#989593",109,47,2,1],
      ]);
      for (const [x,y] of [[35,34],[41,34],[48,30],[56,29],[64,27],[72,27],[83,25],[40,42],[48,45],
        [71,47],[81,46],[86,42],[90,47],[115,47],[125,48],[129,51],[137,48],[140,52],[152,50],
        [85,19],[91,20],[107,19],[114,20],[147,42],[31,27],[27,27],[23,25],[17,28]]) {
        pixels(ctx,"#9d876f",x,y,1,1);
        pixels(ctx,"#302a2a",x,y+1,1,1);
      }
      const rough=rand(904);
      for (let i=0;i<85;i++) {
        const x=42+Math.floor(rough()*43), y=29+Math.floor(rough()*17);
        pixels(ctx,i%2 ? "#6c5546" : "#594539",x,y,1,1);
      }
      paintParts(ctx,[
        ["#a94b38","33,31 35,35 40,35 36,38 38,42 33,40 29,42 30,37 27,35 32,35"],
        ["#bd8a70","33,33 34,36 38,36 35,38 36,40 33,39 31,40 32,37 29,36 32,36"],
      ]);
      lettering(ctx,"СОБАКА",49,28,"#d4b8a0");
      lettering(ctx,"АБСТРАКТА",36,37,"#e0c1a8");
      if (damaged) {
        paintParts(ctx,[
          ["#2a2427","74,11 81,14 92,12 98,17 93,22 82,20 74,22 69,17"],
          ["#8f543e","75,11 83,15 88,13 87,16 83,18 76,17 72,19"],
          ["#bc7451",80,16,2,1],["#bb6550",91,19,3,1],
          ["#302426","128,47 132,49 130,53 126,53 124,51"],
        ]);
      }
    });
  }

  function beam(out,a,b,width,color,shade=1) {
    const dx=b.x-a.x,dz=b.z-a.z;
    const length=Math.hypot(dx,dz);
    if (length<.001) return;
    const angle=Math.atan2(dz,dx);
    const sideX=Math.sin(angle)*width/2, sideZ=-Math.cos(angle)*width/2;
    box(out,a.x+sideX,a.y,a.z+sideZ,length,width,width,color,shade,
      {yaw:angle,hingeX:a.x+sideX,hingeZ:a.z+sideZ});
  }

  function bankAt(time) { return .089*Math.sin(time*1.1); }
  function strafeAt(time) { return Math.sin(time*1.03)*.12; }

  function airframePoint(at,time,x,y,motion) {
    const along=(x/airframeWidth-.5)*airframeSize.width;
    const up=(1-y/airframeHeight)*airframeSize.height;
    const bank=motion?.bank ?? bankAt(time);
    const strafe=motion?.strafe ?? strafeAt(time);
    return {x:at.x+.20+strafe*along+bank*up,y:at.y-1.32+Math.sqrt(1-bank**2)*up,z:at.z+along};
  }

  function loadAirframe() {
    return globalThis.ChumaImages.load("assets/chuma-boss-helicopter.png").then(image=>{ airframeArt=image; });
  }

  function bossAirframe(hits) {
    if (!airframeArt) return fuselage(hits>15,false);
    const damage=Math.min(tornPanels.length,Math.floor((hits+1)/5));
    return picture("boss-airframe-"+damage,airframeWidth,airframeHeight,ctx=>{
      ctx.drawImage(airframeArt,0,0,airframeWidth,airframeHeight);
      ctx.save();
      ctx.translate(73,34);
      ctx.scale(1.06,1.29);
      lettering(ctx,"СОБАКИ",9,0,"#e5c7a6",1.31);
      lettering(ctx,"АБСТРАКТА",0,9,"#e5c7a6",1.31);
      ctx.restore();
      for (let i=0;i<damage;i++) {
        const [x,y]=panelSites[tornPanels[i]];
        const span=3+i%3;
        polygon(ctx,"#201c1a",[[x-span,y],[x-3,y-3],[x+2,y-2],[x+span,y+1],[x+2,y+4],[x-2,y+3]]);
        pixels(ctx,"#91664e",x-1,y+3,4,1);
        pixels(ctx,"#b48f66",x+1,y+2,2,1);
      }
      if (damage>0) {
        ctx.globalCompositeOperation="destination-out";
        polygon(ctx,"#000",[[218,72],[222,67],[229,68],[240,64],[240,88],[215,88]]);
        if (damage>=6) polygon(ctx,"#000",[[112,77],[124,76],[129,80],[132,87],[137,88],[109,88]]);
      }
    });
  }

  function drawHelicopter(boxes,subjects,at,time,damage,body,friendly=false,motion) {
    const idleBank=bankAt(time);
    const bank=mix(idleBank,motion?.bank ?? idleBank,motion?.blend ?? 1);
    const strafe=motion?.strafe ?? strafeAt(time);
    const turn=motion?.yaw===undefined ? undefined : mix(strafe,motion.yaw,motion.blend ?? 1);
    const sideX=turn===undefined ? strafe : Math.sin(turn);
    const sideZ=turn===undefined ? 1 : Math.cos(turn);
    const rise={x:bank*sideZ,y:Math.sqrt(1-bank**2),z:turn===undefined ? 0 : -bank*sideX};
    const mount=(along,up,out)=>turn===undefined ? {x:at.x+out,y:at.y+up,z:at.z+along} : {
      x:at.x+sideX*along+rise.x*(up+1.32)+sideZ*out,
      y:at.y-1.32+rise.y*(up+1.32),
      z:at.z+sideZ*along+rise.z*(up+1.32)-sideX*out,
    };
    sprite(subjects,body ?? bossAirframe(0),at.x,at.y-1.32,at.z,airframeSize.width,airframeSize.height,
      {sideX,sideZ,shade:1.26,rise});
    const hub=friendly ? mount(.75,2.34,-.14) : airframePoint(at,time,153,-1,motion);
    box(boxes,hub.x-.12,hub.y-.23,hub.z-.12,.24,.31,.24,"metal",1.3);
    box(boxes,hub.x-.23,hub.y-.065,hub.z-.23,.46,.12,.46,"cabSteel",1.4);
    const spin=motion?.spin ?? time*26;
    for (let i=0;i<4;i++) {
      const heading=spin+i*Math.PI/2;
      const tail=Math.sin(heading), straight=Math.cos(heading);
      const a={x:hub.x+straight*.18,y:hub.y+.057,z:hub.z+tail*.18};
      const b={x:hub.x+straight*5.45,y:a.y,z:hub.z+tail*5.45};
      beam(boxes,a,b,.115,"cabSteel",1.12);
      face(boxes,[[a.x,a.y-.023,a.z],[b.x,b.y-.023,b.z],
        [b.x-tail*.48,b.y-.02,b.z+straight*.48],[a.x-tail*.12,a.y-.02,a.z+straight*.12]],"dark",1.03);
      beam(boxes,point(a,b,.92),b,.135,"hallPaint",1.35);
    }
    const tail=friendly ? mount(-4.03,1.79,.04) : airframePoint(at,time,13,13,motion);
    box(boxes,tail.x-.08,tail.y-.10,tail.z-.10,.20,.20,.20,"metal",1.26);
    sprite(subjects,rotorTail(Math.floor(time*43)%4),tail.x+.12,tail.y-.57,tail.z,.96,1.14,
      {sideX:0,sideZ:1,shade:1.20});
    if (damage>.18) smoke(subjects,airframePoint(at,time,141,16,motion),time,1.26+damage,.48+damage);
  }

  function rotorTail(frame) {
    return picture("tail-"+frame,18,18,ctx=>{
      const spin=frame*Math.PI/8;
      for (let i=0;i<4;i++) {
        const t=spin+i*Math.PI/2, dx=Math.cos(t),dy=Math.sin(t);
        polygon(ctx,i%2 ? "#483b40" : "#312a36",[[9-dy,9+dx],[9+dx*8-dy*1.7,9+dy*8+dx*1.7],
          [9+dx*8+dy,9+dy*8-dx],[9+dy,9-dx]]);
      }
      pixels(ctx,"#776758",8,8,2,2);
    });
  }

  const city=[];
  const cityFires=[];
  function cityBuilding(x,z,w,d,height,seed) {
    const random=rand(seed);
    box(city,x,0,z,w,height,d,"concrete",.67+random()*.15);
    box(city,x-.13,height-.26,z-.13,w+.26,.33,d+.26,"hallRiser",1.02);
    box(city,x+.35,height+.07,z+d*.56,w*.43,.56,d*.33,"concrete",.77);
    box(city,x+.28,height+.61,z+d*.54,w*.47,.11,d*.38,"roof",.93);
    const columns=Math.floor(d/1.53);
    const rows=Math.floor((height-1.04)/2.42);
    for (let column=0;column<columns;column++) {
      const along=z+.45+column*1.53;
      for (let row=0;row<rows;row++) {
        const y=1.12+row*2.42;
        face(city,[[x+w+.01,y,along],[x+w+.01,y,along+.79],
          [x+w+.01,y+1.14,along+.79],[x+w+.01,y+1.14,along]],"dark",.72);
        const lit=random()>.54;
        face(city,[[x+w+.016,y+.13,along+.09],[x+w+.016,y+.13,along+.69],
          [x+w+.016,y+1.01,along+.69],[x+w+.016,y+1.01,along+.09]],lit?"windowGlow":"glass",lit?1.57:.89);
        face(city,[[x+w+.025,y+.09,along+.36],[x+w+.025,y+.09,along+.421],
          [x+w+.025,y+1.04,along+.421],[x+w+.025,y+1.04,along+.36]],"concrete",.69);
      }
    }
    for (let row=0;row<rows-1;row++) {
      const y=2.36+row*2.42;
      face(city,[[x+w+.021,y,z],[x+w+.021,y,z+d],[x+w+.021,y+.10,z+d],[x+w+.021,y+.10,z]],"hallRiser",.91);
    }
    if (seed%2===0) cityFires.push({x:x+w*.83,y:height+.05,z:z+d*.44});
  }

  function distantBlock(x,z,w,d,height,seed) {
    const random=rand(seed);
    box(city,x,0,z,w,height,d,"hallRiser",.62+random()*.19);
    box(city,x-.085,height-.14,z-.085,w+.17,.20,d+.17,"cabSide",.91+random()*.25);
    box(city,x+w*.42,height+.06,z+d*.58,w*.45,.45+random()*.81,d*.25,"concrete",.67);
    if (seed%3===0) box(city,x+w*.46,height+.7,z+d*.77,.19,1.22,.19,"cabSide",.83);
    const windows=Math.floor(d/1.94);
    for (let row=0;row<Math.floor(height/2.5);row++) {
      const y=1.04+row*2.35;
      face(city,[[x+w+.014,y-.26,z],[x+w+.014,y-.26,z+d],[x+w+.014,y-.13,z+d],[x+w+.014,y-.13,z]],"cabSide",.86);
      for (let col=0;col<windows;col++) {
        const left=z+.54+col*1.94;
        const right=left+(col%3===1 ? .75 : .50);
        const lit=random()>.79;
        face(city,[[x+w+.02,y,left],[x+w+.02,y,right],[x+w+.02,y+.91,right],[x+w+.02,y+.91,left]],
          lit ? "windowGlow" : "dark",lit ? .98+random()*.66 : .81);
      }
    }
  }

  function prepareCity() {
    const ground={x:18,y:-.54,z:-35,w:96,h:.54,d:105,material:"road",shade:.83};
    city.push(ground);
    cityBuilding(93.7,5.5,8,8.35,12.6,4);
    cityBuilding(96.8,25.9,6.6,9.3,14.4,19);
    cityBuilding(91.4,30.1,8.2,12.2,11.8,18);
    cityBuilding(85.3,-4.7,8.1,8.4,16.3,14);
    cityBuilding(81.3,9.1,8.6,11.9,14.4,55);
    cityBuilding(80.6,22.0,8.2,10.1,16.2,45);
    cityBuilding(73.5,-17.2,10.3,14.1,15.2,29);
    cityBuilding(67.5,5.0,9.5,11.2,18.1,17);
    cityBuilding(66.3,19.5,9.6,7.8,14.5,61);
    cityBuilding(69.7,32.2,10,13.8,16.8,32);
    for (let i=0;i<8;i++) distantBlock(39+i%3*3,-17+i*8.15,7.8,6.92,12.4+(i*11)%7,i*291+59);
    for (let i=0;i<10;i++) distantBlock(16+i%3*3,-28+i*10.4,8.7,7.22,15.2+(i*19)%9,i*391+17);
    const tower={x:69.22,y:18.06,z:12.21};
    box(city,tower.x,tower.y,tower.z,1.04,3.62,1.04,"cabSide",1.29,{topInset:[.4,.4,.4,.4]});
    box(city,tower.x+.38,21.64,tower.z+.38,.29,5.8,.29,"cabSide",1.36);
    box(city,tower.x+.17,24.25,tower.z+.17,.70,.2,.70,"cabSide",1.32);
    box(city,tower.x+.44,27.50,tower.z+.44,.16,.19,.16,"liftLamp",1.35);
    for (const y of [22.9,25.61]) box(city,tower.x+.40,y,tower.z+.40,.25,.13,.25,"liftLamp",.83);
  }

  function addCity(boxes,subjects,time) {
    boxes.push(...cityGeometry());
    addCityAtmosphere(subjects,time);
  }

  function cityGeometry() {
    if (!city.length) prepareCity();
    return city;
  }

  function addCityAtmosphere(subjects,time) {
    sprite(subjects,cloudBand("upper",189),17.0,23.5,17.1,170,49.8,
      {sideX:0,sideZ:1,shade:1.04});
    sprite(subjects,cloudBand("lower",723),30.4,18.1,14.4,132,27.0,
      {sideX:0,sideZ:1,shade:1.10});
    for (let i=0;i<cityFires.length;i++) {
      const at=cityFires[i];
      sprite(subjects,fireGlare(),at.x-.75,at.y-.96,at.z,7.7,5.6,{sideX:0,sideZ:1,shade:1.26});
      sprite(subjects,flame(Math.floor((time+i*.3)*12)%4),at.x,at.y,at.z,3.38,3.06,{shade:1.17});
      smoke(subjects,{x:at.x,y:at.y+1.35,z:at.z-.09},time+i*1.7,2.4+i*.12,1.04,true);
    }
  }

  function noise(x,y,seed) {
    const n=(ix,iy)=>{
      let a=Math.imul(ix+59,19349663)^Math.imul(iy+71,83492791)^Math.imul(seed+31,73856093);
      a=Math.imul(a^(a>>>13),1274126177);
      return ((a^(a>>>16))>>>0)/4294967296;
    };
    const ix=Math.floor(x),iy=Math.floor(y),fx=ease(x-ix),fy=ease(y-iy);
    return mix(mix(n(ix,iy),n(ix+1,iy),fx),mix(n(ix,iy+1),n(ix+1,iy+1),fx),fy);
  }

  function cloudBand(level,seed) {
    return picture("cloud-bank-"+level,262,109,ctx=>{
      const data=ctx.createImageData(262,109);
      const lower=level==="lower";
      const cloudBands=lower ? [[22,9,.64],[48,12,.91],[78,8,.60]] : [[15,14,.62],[45,17,.83],[79,12,.69]];
      for (let y=0;y<109;y++) for (let x=0;x<262;x++) {
        const broad=noise(x/29,y/13,seed);
        const mid=noise(x/13,y/6.5,seed+7),detail=noise(x/4.7,y/2.8,seed+91);
        const turbulence=(broad-.5)*18+(mid-.5)*7;
        let body=0;
        for (const [centre,radius,strength] of cloudBands) {
          const wave=Math.sin(x*.019+seed*.04+centre)*4+Math.sin(x*.042+centre)*2;
          const across=Math.abs(y-centre-wave+turbulence)/radius;
          const breakup=(noise(x/23,centre/13,seed+39)-.47)*.76;
          body=Math.max(body,((1-across)*.84+breakup+(detail-.5)*.24)*strength);
        }
        const density=Math.min(.91,Math.max(0,body));
        if (density<.15) continue;
        const edge=noise(x/18,(y-2)/6.7,seed+29);
        const edgeLight=ease((y-28)/69)*.71+edge*.20;
        const darkness=Math.round((density+mid*.23)*20)*2;
        const index=(y*262+x)*4;
        data.data[index]=94+Math.round(edgeLight*(lower ? 52 : 32))-darkness;
        data.data[index+1]=75+Math.round(edgeLight*18)-darkness;
        data.data[index+2]=105+Math.round(edgeLight*6)-darkness;
        data.data[index+3]=Math.round(density*(lower ? 164 : 218)/9)*9;
      }
      ctx.putImageData(data,0,0);
    });
  }

  function fireGlare() {
    return picture("city-fire-glare",50,38,ctx=>{
      const data=ctx.createImageData(50,38);
      for (let y=0;y<38;y++) for (let x=0;x<50;x++) {
        const ox=(x-25)/24,oy=(y-23)/16;
        const radius=Math.sqrt(ox*ox+oy*oy);
        if (radius>.97) continue;
        const t=1-radius;
        const i=(y*50+x)*4;
        data.data[i]=230;
        data.data[i+1]=65+Math.round(68*t);
        data.data[i+2]=29;
        data.data[i+3]=Math.round(t*t*113/7)*7;
      }
      ctx.putImageData(data,0,0);
    });
  }

  function exterior(time=0) {
    const boxes=[],subjects=[];
    addCity(boxes,subjects,time);
    return {boxes,subjects};
  }

  function smokePuff(frame) {
    return picture("smoke-"+frame,24,24,ctx=>{
      const lift=frame%3;
      paintParts(ctx,[
        ["#2f252c","2,9 5,8 6,4 10,2 14,3 18,1 21,4 21,8 24,12 21,18 17,21 12,20 10,23 5,21 2,17 0,14"],
        ["#403038","3,10 7,9 7,5 11,3 14,5 18,3 21,6 20,9 23,11 21,14 17,15 16,18 12,16 9,19 5,16 3,16"],
        ["#53404a","5,10 8,9 9,5 12,5 14,7 18,5 20,8 17,10 17,13 13,12 11,15 7,14 5,14"],
        ["#614a50","9,8 10,5 13,6 14,9 11,11 7,11"],
        ["#4c3a45",16,12+lift,4,2],["#5b4550",11,12-lift,3,2],
        ["#3c313c",4,15+lift,4,2],["#271f29",10,17+lift,6,2],
        ["#70605c",10,6+lift,2,1],["#6b5558",14,8+lift,3,1],
      ]);
    });
  }

  function smoke(subjects,source,time,drift,scale,citySmoke=false) {
    for (let i=0;i<8;i++) {
      const travel=((time*.61+i/8)%1+1)%1;
      const size=(.60+travel*(citySmoke ? 4.9 : 2.7))*scale;
      const x=source.x-.51*travel*drift;
      const y=source.y+travel*drift*(citySmoke ? 3.04 : 2.2)-size*.32;
      const wind=citySmoke ? mix(.3,1.3,travel) : 1;
      const z=source.z+travel*drift*2.6*wind+Math.sin(i*2.4+travel*2)*.34*scale;
      sprite(subjects,smokePuff(i%4),x,y,z,size,size,{shade:citySmoke ? 1.32-travel*.32 : 1.04-travel*.22});
    }
  }

  function flame(frame) {
    return picture("flame-"+frame,31,26,ctx=>{
      paintParts(ctx,[
        ["#b63925","0,25 2,19 4,21 5,13 8,16 11,8 13,13 15,0 17,2 18,13 21,7 25,15 26,20 29,16 31,26"],
        ["#e46626","1,26 4,21 7,22 8,16 12,18 13,12 16,6 20,17 22,11 25,20 28,21 29,26"],
        ["#ff9b23","4,26 7,23 10,22 12,18 14,18 16,10 19,19 21,19 22,15 25,22 28,26"],
        ["#ffd46b","7,26 10,24 13,22 15,22 16,15 18,19 19,24 22,20 25,26"],
        ["#fff0ae","12,26 14,24 17,21 19,25 22,24 24,26"],
        ["#ee7a33",4+frame,10-frame,1,2],["#ffbd50",23+frame,8+frame,1,2],
        ["#ffca65",10+frame,3+frame,1,2],["#e97136",27-frame,12-frame,2,1],
      ]);
    });
  }

  function sparkPicture(frame) {
    return picture("spark-"+frame,25,25,ctx=>{
      const paths=[
        "0,12 10,10 5,5 11,9 13,0 14,9 21,4 17,10 25,12 17,14 21,20 15,16 13,25 11,16 5,21 9,14",
        "0,8 10,10 7,3 12,9 16,0 16,10 23,7 18,12 25,16 16,16 17,24 13,18 9,22 10,16 2,17 8,13",
        "0,13 10,10 4,5 10,8 12,0 15,9 23,2 18,11 25,13 18,15 23,21 16,17 13,25 11,17 4,22 8,15",
      ];
      polygon(ctx,"#e86527",paths[frame]);
      polygon(ctx,"#ffab3d","3,12 11,11 12,4 14,10 20,8 16,12 22,13 16,14 18,18 13,16 12,22 11,15 6,17 9,13");
      polygon(ctx,"#fff1c4","6,12 11,11 13,6 14,11 20,12 14,14 13,20 11,14 9,15 10,13");
      pixels(ctx,"#fff8dd",11,11,4,3);
    });
  }

  function spark(subjects,at,size,time) {
    if (size<.02) return;
    sprite(subjects,sparkPicture(Math.floor(time*49)%3),at.x,at.y-size/2,at.z,size,size,{shade:1.3});
  }

  function tracerImage() {
    return picture("tracer",7,24,ctx=>paintParts(ctx,[
      ["#c04327","3,0 7,2 7,10 5,18 3,24 2,17 0,10 0,3"],
      ["#ff9434","3,0 6,2 6,9 4,19 3,22 2,13 1,4"],
      ["#ffe279","3,1 5,2 5,9 3,17 2,7"],["#fffad1",3,2,1,7],
    ]));
  }

  function tracer(subjects,from,to,width,image=tracerImage()) {
    const dx=to.x-from.x,dy=to.y-from.y,dz=to.z-from.z;
    const length=Math.hypot(dx,dy,dz);
    if (length<.01) return;
    const horizontal=Math.hypot(dx,dz)||1;
    sprite(subjects,image,from.x,from.y,from.z,width,length,
      {sideX:-dz/horizontal,sideZ:dx/horizontal,shade:1.25,rise:{x:dx/length,y:dy/length,z:dz/length}});
  }

  function tracerVolley(subjects,from,to,time,force) {
    const count=Math.ceil(4*force);
    for (let i=0;i<count;i++) {
      const flight=(time*6.8+i*.27)%1;
      const goal={x:to.x,y:to.y+.12*(i-1),z:to.z+.13*Math.sin(i*6.7+time*49)};
      const head=point(from,goal,flight);
      const tail=point(from,goal,Math.max(0,flight-.17));
      tracer(subjects,tail,head,.077+force*.044);
    }
  }

  function brokenPanel(site) {
    return picture("torn-panel-"+site,16,13,ctx=>{
      const [x,y]=panelSites[site];
      paintParts(ctx,[["#302726","0,5 4,0 13,1 16,6 11,13 3,11"],
        ["#a37d64","1,5 5,0 13,1 11,4 5,3 3,7"]]);
      ctx.globalCompositeOperation="source-atop";
      ctx.drawImage(bossAirframe(0),x-5,y-3,10,7,0,1,16,12);
      ctx.globalCompositeOperation="source-over";
      paintParts(ctx,[["#e0c3a0","1,5 4,0 13,1 11,3 5,2 3,6"],
        ["#b08e70","12,4 15,5 13,9 11,10"],["#160f13",9,11,3,1]]);
    });
  }

  function airframeImpacts(subjects,events,time) {
    for (const {id,p,at,index,age:hitAge} of events) {
      const site=index%panelSites.length;
      const origin=airframePoint(hover(id,p),at,...panelSites[site]);
      if (hitAge<0) continue;
      if (hitAge<.12) spark(subjects,origin,(.60+index%4*.074)*(1-hitAge/.16),time+index);
      const random=rand(index*23);
      for (let i=0;i<3;i++) {
        if (hitAge>.90 && i>0) break;
        const plate=i===0 && index%5===3;
        const side=plate ? Math.sign(panelSites[site][0]-airframeWidth/2) : i===0 ? -1 : 1;
        const scatter=random();
        const direction=side*(plate ? 4.2+scatter*1.8 : 1+scatter*2.2);
        const width=plate ? .77+random()*.25 : i===0 ? .29+random()*.23 : .09+random()*.11;
        const tumble=plate ? hitAge*1.95*side : index*1.793+i+hitAge*(5.2+i*3.1);
        const x=origin.x+hitAge*(plate ? 2.71 : 1.22+i*.55);
        const lift=random();
        const y=origin.y+hitAge*(plate ? 3.2+lift*.95 : 1.25+lift*1.7)-hitAge*hitAge*5.7;
        const z=origin.z+hitAge*direction;
        sprite(subjects,brokenPanel(site),x,y,z,width,width*.78,
          {sideX:Math.sin(tumble),sideZ:Math.cos(tumble),tiltX:tumble*.65,shade:plate ? 1.42 : 1.26});
      }
    }
  }

  function counterTarget(id,index) {
    if (index===0) return window601;
    if (id==="B05") {
      const {door603}=globalThis.ChumaChapterApartments;
      const z=[13.91,14.48,15.25,15.66,16.76][index-10] ?? door603.z;
      const onDoor=Math.abs(z-door603.z)<door603.width/2;
      return {x:door603.x+(onDoor ? .093 : .116),y:16.84+.27*Math.sin(index*3.2),z,onDoor};
    }
    const side=index%2===0 ? -1 : 1;
    return {x:125.47,y:16.48+(index%4)*.43,z:window601.z+side*(1.08+index%3*.17)};
  }

  function counterStrikes(boxes,subjects,events,camera,time) {
    for (const {id,p,at,index,age,targetsPlayer} of events) {
      const source=airframePoint(hover(id,p),at,126,54);
      if (targetsPlayer && age>=0 && age<.11) {
        const goal=screenOffset(camera,screenCenter(camera,.42),9,7);
        const flight=age/.11;
        tracer(subjects,point(source,goal,Math.max(0,flight-.22)),point(source,goal,flight),.083);
      }
      const hit=counterTarget(id,index);
      if (age<.28) {
        spark(subjects,source,(.64+.24*Math.sin(age*153)**2)*(1-age/.38),time);
        tracerVolley(subjects,source,hit,age+index*.13,Math.max(.22,1-age/.27));
      }
      const impactAge=age-.11;
      if (impactAge<0 || impactAge>.55) continue;
      // These hit points belong to the window frame or room wall, so the dust stays in the room.
      const near={...hit,x:hit.x+Math.sign(camera.x-hit.x)*(id==="B05" ? .025 : .15)};
      if (impactAge<.10) spark(subjects,near,(1-impactAge/.11)*.65,time+index);
      fragments(boxes,near,impactAge,index===0 ? 6 : 8,.63,index===0 || hit.onDoor ? "wood" : "hallOldPlaster");
      for (let i=0;i<3;i++) {
        const size=.14+impactAge*(.84+i*.29);
        sprite(subjects,smokePuff(i),near.x+impactAge*(.75+i*.32),near.y+impactAge*(.35+i*.21),
          near.z+(i-1)*(.13+impactAge*.23),size,size,{shade:1.4-impactAge*.87});
      }
    }
  }

  function returnFire(boxes,subjects,from,to,time,force,id,p) {
    const wall=id==="B03" ? {...to,x:to.x+.12,z:to.z+.67*Math.sin(p*15)} : to;
    tracerVolley(subjects,from,wall,time+.1,force);
    const hit={...wall,y:wall.y+.27*Math.sin(time*18),z:wall.z+.17*Math.cos(time*27)};
    spark(subjects,hit,.74*force,time);
    fragments(boxes,hit,Math.max(0,.22*(1-force)),5,.48,"concrete");
    if (id==="B05" && p>.48 && p<.85) {
      const sweep=ease((p-.49)/.34);
      for (let i=0;i<3;i++) {
        const scan={x:131.27,y:16.98+(i-1)*.33,z:mix(13.13,18.55,sweep)+i*.25};
        const exit={x:133.92,y:scan.y-.15,z:scan.z+.85};
        tracerVolley(subjects,scan,exit,time+i*.27,force);
        spark(subjects,scan,.44*force,time+i);
      }
    }
  }

  function dropBombs(boxes,subjects,age) {
    for (let i=0;i<2;i++) {
      const t=age-i*.18;
      if (t<=0) continue;
      const source=hover("B01",.48+i*.09);
      const at={x:source.x-1-t*1.4,y:source.y-1.42-4.9*t*t,z:source.z+(i-.5)*1.3+t*.49};
      if (at.y<1) continue;
      const end={x:at.x+.17,y:at.y+.43,z:at.z-.1};
      tracer(subjects,at,end,.19,rocketImage());
      if (t>.64) spark(subjects,{x:at.x-.75,y:at.y-.32,z:at.z},.83,t*2);
      box(boxes,at.x-.04,at.y,at.z-.04,.08,.11,.08,"metal",1.3);
    }
  }

  function rocketImage() {
    return picture("rocket",11,32,ctx=>paintParts(ctx,[
      ["#d04f27","5,12 9,16 10,21 8,26 5,32 3,26 0,22 2,16"],
      ["#ff9b36","5,14 8,17 8,22 5,29 3,24 2,21 3,16"],
      ["#fff1b1","5,15 7,18 6,24 4,26 4,20"],
      ["#33292a","5,0 7,2 8,5 8,12 10,16 7,17 5,15 3,17 1,16 3,12 3,5"],
      ["#867453","5,1 6,3 7,6 7,13 6,15 4,14 4,4"],
      ["#d6a75e",4,3,1,8],["#df9f4f",3,10,5,2],["#c09265",5,15,2,2],
    ]));
  }

  function rocket(subjects,from,to,progress,size,fromMuzzle=false) {
    if (!(progress>=0 && progress<=1)) return;
    const t=clamp(progress);
    const at=point(from,to,t);
    const tail=point(from,to,fromMuzzle ? Math.max(0,t-.072) : t-.072);
    tracer(subjects,tail,at,size,rocketImage());
    spark(subjects,tail,size*.83,t*3);
    for (let i=0;i<9;i++) {
      const behind=t-.08-i*.053;
      if (behind<0) break;
      const part=point(from,to,behind);
      const diameter=size*(.87+i*.24);
      sprite(subjects,smokePuff(i%4),part.x,part.y-diameter*.46+i*.036,part.z,diameter,diameter,{shade:1.32-i*.06});
    }
  }

  function glassImage(index) {
    return picture("glass-"+index,13,16,ctx=>{
      const shapes=["2,0 12,3 9,11 4,16 6,8","2,4 11,0 12,9 7,14 0,11","1,0 12,4 12,7 6,16 5,8"];
      polygon(ctx,"#b7b0c5",shapes[index]);
      polygon(ctx,"#6b6880",["3,2 10,4 8,10 5,13 7,8","2,6 9,2 10,8 7,12 2,10","3,2 10,4 11,6 7,13 6,7"][index]);
      polygon(ctx,"#d4c4ae",["2,0 11,3 7,3","11,0 11,8 10,5","1,0 10,3 7,3"][index]);
    });
  }

  function windowShards(subjects,age) {
    if (age>.79) return;
    for (let i=0;i<23;i++) {
      const size=.08+i%5*.039;
      const x=window601.x+age*(.22+i%7*.30)*(i%3===0 ? -1 : 1);
      const y=16.69+i%8*.146+Math.sin(i*2.4)*age*.66-age*age*2.9;
      const z=window601.z+Math.cos(i*2.3999)*(.09+i%5*.109+age*.88);
      const tumble=i*1.9+age*7;
      sprite(subjects,glassImage(i%3),x,y,z,size,size*1.28,{sideX:Math.sin(tumble),sideZ:Math.cos(tumble),tiltX:tumble*.53,shade:1.27});
    }
  }

  function explosion(frame) {
    return picture("explosion-"+frame,60,58,ctx=>{
      const random=rand(49+frame*83);
      const layers=["#5b292d","#a53c24","#dd5522","#f77b22","#ffb33b","#ffdc75","#fff3c0"];
      const bursts=[];
      for (let i=0;i<13;i++) {
        const a=i*Math.PI*2/13;
        const radius=(8+random()*11+i%2*4)*(1+frame*.035);
        bursts.push([30+Math.cos(a)*radius,29+Math.sin(a)*radius,5+random()*7]);
      }
      const lobe=([x,y,r],scale)=>Array.from({length:11},(_,i)=>{
        const a=i*6.283/11, irregular=.76+.24*random();
        return [x+Math.cos(a)*r*scale*irregular,y+Math.sin(a)*r*scale*irregular];
      });
      layers.forEach((color,layer)=>{
        for (let i=0;i<bursts.length;i++) {
          if (layer>3 && (i+frame)%4===0) continue;
          const [x,y,r]=bursts[i];
          const inner=1-layer*.115;
          polygon(ctx,color,lobe([mix(30,x,inner),mix(29,y,inner),r],1.22-layer*.101));
        }
        polygon(ctx,color,lobe([30,29,25-layer*2.6],.92-frame*.034));
      });
      for (let i=0;i<15;i++) {
        const a=i*2.3999, d=14+random()*14;
        polygon(ctx,i%2 ? "#fc932f" : "#ffd372",[[30+Math.cos(a)*d*.71,29+Math.sin(a)*d*.71],
          [30+Math.cos(a-.045)*d,29+Math.sin(a-.045)*d],[30+Math.cos(a+.045)*d,29+Math.sin(a+.045)*d]]);
      }
    });
  }

  function fragments(boxes,at,age,count,spread,material) {
    for (let i=0;i<count;i++) {
      const angle=i*2.3999;
      const speed=(.70+i%9*.19)*spread;
      const x=at.x+Math.cos(angle)*(.19+age*speed);
      const z=at.z+Math.sin(angle)*(.24+age*speed);
      const y=at.y+(.16+i%11*.15)*age*spread-age*age*3.4;
      const chunk=.06+spread*(.025+i%4*.029);
      box(boxes,x,y,z,chunk,chunk*.63,chunk*(.73+i%3*.57),material,.65+i%7*.14,
        {yaw:angle+age*(3+i%4),tiltX:age*(2+i%3)+i});
    }
  }

  function impact(boxes,subjects,at,age,radius,steel) {
    if (age<.57) {
      const diameter=radius*(.54+ease(age/.34)*1.49);
      sprite(subjects,explosion(Math.min(5,Math.floor(age/.084))),at.x+.08,at.y-diameter*.49,at.z,diameter,diameter,{shade:1.18});
      if (age<.16) spark(subjects,{...at,x:at.x+.20},radius*(1.53-age*2.4),age);
    }
    if (age<1.53) fragments(boxes,at,age,steel ? 27 : 21,radius*.48,steel ? "metal" : "brick");
    if (age>2.65) return;
    for (let i=0;i<7;i++) {
      const size=radius*(.33+i%4*.10+age*.45);
      const theta=i*2.3999;
      const travel=(.59+age*.88)*(i%3+.89);
      sprite(subjects,smokePuff(i%4),at.x+Math.cos(theta)*travel*radius*.28,
        at.y+age*(.35+i%4*.37)-size*.48,at.z+Math.sin(theta)*travel*radius*.58,size,size,{shade:1.16-age*.19});
    }
  }

  function wreckPlate() {
    return picture("wreck",50,29,ctx=>{
      paintParts(ctx,[
        ["#231c24","1,7 8,6 10,2 17,4 25,1 37,4 46,3 45,9 50,13 46,20 40,21 40,27 34,25 30,28 25,25 22,28 15,25 13,20 5,19 7,14 1,13"],
        ["#4b3531","5,8 12,5 21,6 27,3 39,5 44,9 41,12 47,14 42,20 36,22 29,21 26,25 20,24 16,20 7,18"],
        ["#72412e","6,7 13,6 19,8 27,5 35,6 43,8 41,11 36,11 32,8 22,10 13,10"],
        ["#c47140","10,7 14,7 23,8 30,6 37,7 35,9 28,9 20,10 14,9"],
        ["#3a292c","7,14 14,15 24,19 37,17 43,15 41,19 35,21 29,21 25,24 17,22 16,19 8,17"],
      ]);
      lettering(ctx,"СОБАКА",9,12,"#c0a08a");
      lettering(ctx,"АБСТ",14,20,"#9f775e");
    });
  }

  function wreck(boxes,subjects,origin,age,hits=0) {
    impact(boxes,subjects,origin,age,4.14,true);
    const land=Math.sqrt((origin.y-.54-1.04)/2.24);
    const movingAge=Math.min(land,age);
    const target=globalThis.ChumaKobaStreet?.firstWreck;
    const fraction=movingAge/land;
    const fall={x:target ? mix(origin.x,target.x,fraction) : origin.x-movingAge*2.72,
      y:origin.y-.54-movingAge*movingAge*2.24,z:target ? mix(origin.z,target.z,fraction) : origin.z-movingAge*1.12};
    if(age>=land && target) {
      globalThis.ChumaKobaStreet.wreck(boxes,subjects,target,age);
      return;
    }
    const roll=age*1.8;
    const airframe=airframeArt ? bossAirframe(Math.max(35,hits)) : wreckPlate();
    sprite(subjects,airframe,fall.x,fall.y-1.06,fall.z,airframeSize.width,airframeSize.height,
      {sideX:Math.sin(roll),sideZ:Math.cos(roll),tiltX:Math.min(Math.PI/2,roll*.7),shade:.88});
    sprite(subjects,flame(Math.floor(age*11)%4),fall.x+.23,fall.y-.33,fall.z-.34,2.45,2.8,{shade:1.38});
    if (age>=land) {
      smoke(subjects,fall,age,1.92,.96);
      return;
    }
    for (let i=1;i<10;i++) {
      const t=Math.max(0,age-i*.10);
      const size=1.69+i*.24;
      sprite(subjects,smokePuff(i%4),origin.x-t*2.72,origin.y-t*t*2.24+(.15+age-t)*1.12,
        origin.z-t*1.12+i*.26,size,size,{shade:1.10});
    }
    const bladeEnd={x:origin.x+age*3.9,y:origin.y+age-.19,z:origin.z+age*2.6};
    beam(boxes,bladeEnd,{...bladeEnd,x:bladeEnd.x+2.7*Math.cos(roll),z:bladeEnd.z+2.7*Math.sin(roll)},.16,"cabSteel",1.4);
  }

  // Palm centers in local pixels of the 3-by-2 atlas. Null poses carry no object.
  const palms=[null,[171,138],[181,138],[351,312],[327,88],[347,96]];
  const cellSize=512, sourceWidth=304, poseHeight=192, kobaHeight=1.84;
  let kobaFrames,kobaPortrait,kobaLauncherFrame;
  const kobaCarryAngle=.27;

  function kobaBounds(data,sheetWidth,x0,y0) {
    let top=cellSize,bottom=0,minX=cellSize,maxX=0;
    for (let y=0;y<cellSize;y++) {
      const start=((y0+y)*sheetWidth+x0)*4+3;
      let opaque=0;
      for (let x=0;x<cellSize;x++) if (data[start+x*4]>=128) opaque++;
      if (opaque<4) continue;
      top=Math.min(y,top);
      bottom=y;
    }
    if (bottom<=top) throw new Error("Missing Chuma Koba pose");
    for (let y=Math.max(top,bottom-17);y<=bottom;y++) {
      const start=((y0+y)*sheetWidth+x0)*4+3;
      for (let x=0;x<cellSize;x++) if (data[start+x*4]>=128) {
        minX=Math.min(minX,x);
        maxX=Math.max(maxX,x);
      }
    }
    const center=Math.round((minX+maxX)/2);
    const sole=bottom+1;
    return {center,sole,height:sole-top};
  }

  function loadKoba() {
    return globalThis.ChumaImages.load("assets/chuma-koba-poses.png").then(source=>{
      if (source.naturalWidth!==3*cellSize || source.naturalHeight!==2*cellSize) {
        throw new Error("Invalid Chuma Koba atlas dimensions");
      }
      const atlas=document.createElement("canvas");
      atlas.width=source.naturalWidth;
      atlas.height=source.naturalHeight;
      const brush=atlas.getContext("2d",{willReadFrequently:true});
      brush.drawImage(source,0,0);
      const {data}=brush.getImageData(0,0,atlas.width,atlas.height);
      kobaPortrait=picture("koba-photo-portrait",36,36,ctx=>{
        ctx.imageSmoothingEnabled=true;
        ctx.drawImage(source,199,7,93,111,3,0,30,36);
      });
      kobaFrames=palms.map((palm,index)=>{
        const x0=index%3*cellSize,y0=Math.floor(index/3)*cellSize;
        const {center,sole,height}=kobaBounds(data,atlas.width,x0,y0);
        const startX=x0+center-sourceWidth/2;
        const startY=y0+sole-height;
        const scale=kobaHeight/height;
        const tile=document.createElement("canvas");
        tile.width=Math.round(poseHeight*sourceWidth/height);
        tile.height=poseHeight;
        const ctx=tile.getContext("2d");
        ctx.imageSmoothingEnabled=false;
        ctx.drawImage(source,startX,startY,sourceWidth,height,0,0,tile.width,tile.height);
        const hand=palm && {offset:(palm[0]-center)*scale,height:(sole-palm[1])*scale};
        return {image:tile,width:sourceWidth*scale,hand};
      });
    });
  }

  function kobaSide(camera) {
    const dx=koba.x-camera.x,dz=koba.z-camera.z;
    const length=Math.hypot(dx,dz)||1;
    return {x:dz/length,z:-dx/length};
  }

  function kobaPalm(pose,side) {
    const palm=palms[pose];
    if (!palm) return null;
    const hand=kobaFrames?.[pose]?.hand ?? {offset:(palm[0]-257)*kobaHeight/490,height:(500-palm[1])*kobaHeight/490};
    return {x:koba.x+hand.offset*side.x+side.z*.018,y:koba.y+hand.height,
      z:koba.z+hand.offset*side.z-side.x*.018};
  }

  function carryingKoba(frame,weapon,mount) {
    if (kobaLauncherFrame) return kobaLauncherFrame;
    const tile=document.createElement("canvas");
    const units=frame.image.height/kobaHeight;
    const pad=Math.ceil(units*.60);
    tile.width=frame.image.width+pad*2;
    tile.height=frame.image.height;
    const ctx=tile.getContext("2d",{willReadFrequently:true});
    ctx.imageSmoothingEnabled=false;
    ctx.drawImage(frame.image,pad,0);
    const x=Math.round(tile.width/2+frame.hand.offset*units);
    const y=Math.round(tile.height-frame.hand.height*units);
    const size=Math.round(mount.width*units),height=Math.round(size*weapon.height/weapon.width);
    const radius=11;
    const fingers=ctx.getImageData(x-radius,y-radius,2*radius,2*radius);
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(kobaCarryAngle);
    ctx.drawImage(weapon,-size*mount.grip.x,-height*mount.grip.y,size,height);
    ctx.restore();
    const top=ctx.getImageData(x-radius,y-radius,2*radius,2*radius);
    for (let i=0;i<fingers.data.length;i+=4) {
      const [r,g,b,a]=fingers.data.subarray(i,i+4);
      if (a>220 && r>g*1.14 && g>b*1.08) top.data.set(fingers.data.subarray(i,i+4),i);
    }
    ctx.putImageData(top,x-radius,y-radius);
    return kobaLauncherFrame={image:tile,width:frame.width+pad*2/units};
  }

  function addKoba(subjects,art,camera,pose,carry=false) {
    let frame=kobaFrames?.[pose];
    if (carry && frame?.hand) {
      const weapons=globalThis.ChumaChapterWeapons;
      const weapon=weapons.pickup("rocket");
      if (weapon) frame=carryingKoba(frame,weapon,weapons.launcher);
    }
    const fallback=frame ? null : art.actor?.("koba",0)?.image ?? art.sprite("koba");
    const side=kobaSide(camera);
    const image=frame?.image ?? fallback;
    const width=frame?.width ?? fallback.width/fallback.height*kobaHeight;
    sprite(subjects,image,koba.x,koba.y,koba.z,width,kobaHeight,{sideX:side.x,sideZ:side.z,shade:1.16});
    return kobaPalm(pose,side);
  }

  function kobaHandoff(subjects,art,s,camera,caught) {
    const release=.40;
    const holding=s.progress<release;
    addKoba(subjects,art,camera,holding ? 1 : 2,holding);
    const weapons=globalThis.ChumaChapterWeapons;
    const weapon=weapons.pickup("rocket");
    const mount=weapons.launcher;
    const fromSide=kobaSide(camera);
    const from=kobaPalm(1,fromSide);
    const grip=screenOffset(camera,screenCenter(camera,.94),24,43);
    const travel=ease((s.progress-release)/(caught-release));
    const hand=point(from,grip,travel);
    hand.y+=Math.sin(travel*Math.PI)*.065;
    const horizontal=point({...fromSide,y:0},{x:Math.cos(camera.yaw),y:0,z:-Math.sin(camera.yaw)},travel);
    const breadth=Math.hypot(horizontal.x,horizontal.z)||1;
    const tilt=mix(kobaCarryAngle,.66,travel);
    const side={x:horizontal.x/breadth*Math.cos(tilt),y:-Math.sin(tilt),z:horizontal.z/breadth*Math.cos(tilt)};
    const rise={x:horizontal.x/breadth*Math.sin(tilt),y:Math.cos(tilt),z:horizontal.z/breadth*Math.sin(tilt)};
    const wide=mix(mount.width,.72,travel);
    const high=wide*(weapon ? weapon.height/weapon.width : .42);
    const locate=(u,v)=>{
      const across=(u-mount.grip.x)*wide,up=(mount.grip.y-v)*high;
      return {x:hand.x+across*side.x+up*rise.x,y:hand.y+across*side.y+up*rise.y,
        z:hand.z+across*side.z+up*rise.z};
    };
    if (!holding && !s.chapter.rpgCaught && weapon) {
      const base=locate(.5,1);
      sprite(subjects,weapon,base.x,base.y,base.z,wide,high,{sideX:side.x,sideY:side.y,sideZ:side.z,rise,shade:1.29});
    }
    return {grip,muzzle:locate(mount.muzzle.x,mount.muzzle.y)};
  }

  function kobaHighFive(subjects,art,s,camera,contactAt) {
    const pose=s.progress<.47 || s.progress>contactAt+.21 ? 3 : s.progress<contactAt+.06 ? 4 : 5;
    const palm=addKoba(subjects,art,camera,pose);
    look(camera,{x:koba.x+.20,y:17.19,z:koba.z-.13},.91*ease((s.progress-.24)/.28));
    camera.highFiveContact=screenPoint(camera,palm);
    const wrist=screenOffset(camera,palm,8,15);
    return {...aimAt(wrist,.22,.24),contact:palm};
  }

  const ready=Promise.all([loadKoba(),loadAirframe()]);
  const flight={airframe:()=>bossAirframe(28),helicopter:drawHelicopter,kobaPose:index=>kobaFrames?.[index]?.image,
    impact,rocket,tracer,spark,smoke,smokePuff,flame,cityGeometry,addCityAtmosphere};
  globalThis.ChumaChapterBoss={scene,exterior,ready,flight,portrait:()=>kobaPortrait};
})();
