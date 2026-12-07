(function () {
  "use strict";

  const {box,face,sprite,look,ease,mix} = globalThis.ChumaChapterLift;
  const boss=globalThis.ChumaChapterBoss;
  const fx=boss.flight;
  const starts={S08:100.23,S09:106.35,S10:112.83};
  const end=117.216;
  const shots=[102.39,103.83,105.27];
  const firstLaunch=107.07, secondLaunch=108.15, interceptShot=108.51, intercept=108.69, critical=110.67;
  const hitAt=111.44, cutIn=110.60, cutOut=112.34;
  const aperture=globalThis.ChumaKobaTunnels.opening;
  const hatchCut={left:116.36,right:119.24,near:35.94,far:39.07};
  const hatchClose={start:102.80,end:103.21};
  const roof={x:108.42,y:11.92,z:47.55};
  const ladderLength=10.19, rungSpacing=.56, halfSpan=.491;
  const gripDepth=15*rungSpacing;
  const riderFrame={width:232,height:202,worldWidth:2.13,worldHeight:1.88};
  const ladderCarbine={x:24,y:23,width:138,height:43,muzzleX:26,muzzleY:37};
  const clamp=n=>Math.min(1,Math.max(0,n));
  const point=(x,y,z)=>({x,y,z});
  const interpolate=(a,b,t)=>point(mix(a.x,b.x,t),mix(a.y,b.y,t),mix(a.z,b.z,t));
  const offset=(p,x=0,y=0,z=0)=>point(p.x+x,p.y+y,p.z+z);
  const frontGroup={origin:point(108.9,0,37.36),shot:shots[0],blast:102.60,phase:1.41};
  const leftGroup={origin:point(110.7,0,29.24),shot:shots[1],blast:104.03,phase:1.25};
  const rightGroup={origin:point(110.7,0,46.84),shot:shots[2],blast:105.48,phase:1.51};
  const groups=[frontGroup,leftGroup,rightGroup];
  const streetRunners=Array.from({length:17},(_,index)=>{
    const angle=index*2.388, distance=10.4+(index*17%13)*.85;
    return {angle,distance,index,x:aperture.x+Math.cos(angle)*distance};
  }).filter(runner=>runner.x>=110.3 && runner.x<=128.5);
  const flightPath=[
    [99.60,point(104.24,8.52,38.48)], [100.00,point(107.25,9.47,38.46)],
    [100.23,point(109.60,9.45,38.27)],
    [100.52,point(111.15,9.12,38.11)],
    [101.14,point(117.425,8.42,37.51)],
    [102.10,point(117.47,9.12,37.61)], [103.83,point(117.95,11.38,38.65)],
    [106.35,point(119.1,15.18,42.38)], [108.51,point(120.35,17.05,47.51)],
    [110.67,point(122.05,19.06,54.70)], [112.83,point(123.88,21.54,62.94)],
    [117.216,point(131.6,32.45,98.18)],
  ];

  function roadTime(s) {
    if (Number.isFinite(s.musicTime)) return s.musicTime;
    const stop=s.id==="S08" ? starts.S09 : s.id==="S09" ? starts.S10 : end;
    return mix(starts[s.id],stop,s.progress ?? 0);
  }

  function onRoute(keys,time,blend=clamp) {
    for (let i=1;i<keys.length;i++) {
      const [to,next]=keys[i];
      if (time>to) continue;
      const [from,last]=keys[i-1];
      return interpolate(last,next,blend((time-from)/(to-from)));
    }
    return keys.at(-1)[1];
  }

  function aircraft(time) {
    const at=onRoute(flightPath,time);
    return offset(at,.047*Math.sin(time*3.1),.09*Math.sin(time*4.4),.072*Math.sin(time*2.7));
  }

  function approachingBank(time) {
    if (time>=102.10) return undefined;
    return {yaw:.37,bank:mix(.47,.74,wave(time,100.23,100.94)),blend:1-wave(time,101.43,102.10)};
  }

  function ladderCenter(heli,time,depth) {
    const sag=clamp(depth/ladderLength);
    const wind=ease((time-101.32)/5.7);
    const swing=wave(time,100.77,101.11)*(1-wave(time,101.48,102.13));
    return {
      x:heli.x+.59+sag*(.07+Math.sin(time*2.96-depth*.27)*.11)-.56*sag*swing,
      y:heli.y-.44-depth+wind*sag*sag*.205,
      z:heli.z+.04+sag*(.07*Math.sin(time*2.31-depth*.32))-.99*wind*sag*sag,
    };
  }

  function rungPoint(heli,time,depth,side=0) {
    const center=ladderCenter(heli,time,depth);
    const twist=.38*wave(time,100.77,101.06)*(1-wave(time,101.48,102.13));
    return offset(center,side*(halfSpan*Math.sin(twist)+.031*Math.sin(time*2.4-depth)),
      side*.054*Math.cos(time*2.1-depth),side*halfSpan*Math.cos(twist));
  }

  function riderDepth(time) {
    const schedule=[[100.23,8.75],[101.31,8.75],[101.72,8.66],
      [102.39,8.52],[103.83,7.40],[105.27,6.28]];
    for (let i=1;i<schedule.length;i++) {
      const [stop,destination]=schedule[i];
      if (time>stop) continue;
      const [start,origin]=schedule[i-1];
      return mix(origin,destination,ease((time-start)/(stop-start)));
    }
    return schedule.at(-1)[1];
  }

  function rider(time,heli=aircraft(time)) {
    return offset(ladderCenter(heli,time,riderDepth(time)),.51,.01,-.015);
  }

  function riderFoot(heli,time) {
    const step=Math.round((riderDepth(time)+1.54)/rungSpacing);
    return offset(rungPoint(heli,time,step*rungSpacing,.41),.26,.011,-.065);
  }

  function carbineMuzzle(foot) {
    return offset(foot,.025,riderFrame.worldHeight*(1-ladderCarbine.muzzleY/riderFrame.height),
      riderFrame.worldWidth*(ladderCarbine.muzzleX/riderFrame.width-.5));
  }

  function firingEye(time,heli=aircraft(time)) {
    const lean=wave(time,101.80,102.23);
    return offset(rider(time,heli),-.84*lean,.072*lean,0);
  }

  function cameraAt(at,yaw=-Math.PI/2,pitch=0,fov=57,motion=0) {
    return {...at,yaw,pitch,fov,motion,roll:0,zone:"KOBA_FLIGHT",dusk:.94,lamps:[]};
  }

  function pointAim(p,width=.22,height=.28) {
    return {...p,y:p.y-height*.58,width,height};
  }

  function wave(t,a,b) {
    return ease((t-a)/(b-a));
  }

  function attack(er,t) {
    const run=clamp((t-(100.28+er.phase*.31))/(er.shot-(100.28+er.phase*.31)));
    return interpolate(er.origin,offset(aperture,-1.92,.025,(er.origin.z-aperture.z)*.26),run*.78);
  }

  function groundLook(time) {
    const focus=group=>offset(attack(group,Math.min(time,group.shot)),0,1.10);
    const left=wave(time,102.62,103.55),right=wave(time,104.07,105.02);
    return interpolate(interpolate(focus(frontGroup),focus(leftGroup),left),focus(rightGroup),right);
  }

  let tunnelExit;
  function exitScene(sprites,art) {
    if (tunnelExit) return tunnelExit;
    tunnelExit=globalThis.ChumaKobaTunnels.scene(
      {id:"S07",progress:1,musicTime:starts.S08-.001},sprites,art);
    // The tunnel scene reuses its corpse canvas for earlier poses.
    for (const subject of tunnelExit.subjects) {
      if (!subject.dynamic) continue;
      const frame=document.createElement("canvas");
      frame.width=subject.image.width;
      frame.height=subject.image.height;
      frame.getContext("2d").drawImage(subject.image,0,0);
      subject.image=frame;
      subject.dynamic=false;
    }
    return tunnelExit;
  }

  const ladderDrop=time=>wave(time,100.84,101.26);
  const rotorFlight=time=>wave(time,99.60,100.97)*(1-wave(time,end-1.80,end));

  function approach(time,heli,scene) {
    const {exit}=globalThis.ChumaKobaTunnels;
    const climb=wave(time,101.28,101.93);
    const at=interpolate(exit,firingEye(time,heli),climb);
    const scan=wave(time,100.26,100.83)*(1-wave(time,101.14,101.51));
    const camera=cameraAt(at,exit.yaw,exit.pitch,mix(scene?.camera?.fov ?? 57,67,climb)+9*scan,climb*.19);
    camera.lamps=scene?.camera?.lamps ?? [point(117.38,-1.10,36.98)];
    const touch=rungPoint(heli,time,gripDepth);
    const unroll=wave(time,100.86,101.04)*(1-wave(time,101.08,101.23));
    const grab=wave(time,101.03,101.24)*(1-wave(time,101.43,101.74));
    look(camera,offset(heli,.50,.29,.05),wave(time,100.23,100.56));
    look(camera,ladderCenter(heli,time,ladderDrop(time)*ladderLength*.48),.87*unroll);
    look(camera,touch,.97*grab);
    const brace=wave(time,101.31,101.88);
    look(camera,groundLook(time),brace);
    const footLook=wave(time,101.39,101.63)*(1-wave(time,101.73,102.035));
    const lowestRung=Math.min(18,Math.round((riderDepth(time)+1.54)/rungSpacing));
    look(camera,rungPoint(heli,time,(lowestRung-.39)*rungSpacing),.94*footLook);
    camera.roll=.031*Math.sin(time*8.6)*climb;
    return {camera,aim:pointAim(touch,.74,.15)};
  }

  function ladderView(time,heli,target,up=0) {
    const camera=cameraAt(firingEye(time,heli),-Math.PI/2,-.20,61+up,.087);
    look(camera,target,.985);
    camera.roll=.031*Math.sin(time*2.99)+.009*Math.sin(time*6.46);
    return camera;
  }

  const roofHead=offset(roof,.053,1.67,.24);
  const launcher=offset(roof,.13,1.42,.65);
  const missEnd=offset(firingEye(107.76),4.15,.84,-8.4);
  const interceptEnd=interpolate(launcher,offset(firingEye(interceptShot),-.28,-.16,2.1),.70);
  const shotOrigin=carbineMuzzle(riderFoot(aircraft(critical),critical));

  const interceptHit=interpolate(firingEye(intercept),launcher,.10);
  const wolfHit=interpolate(firingEye(hitAt),launcher,.04);

  function inbound(time,missedIntercept,wolfFires) {
    if (wolfFires && time>=critical && time<hitAt) {
      return {start:launcher,end:wolfHit,age:(time-critical)/(hitAt-critical),miss:false,closeAttack:true};
    }
    if (time<firstLaunch) return null;
    if (time<107.84) return {start:launcher,end:missEnd,age:(time-firstLaunch)/.77,miss:true};
    if (time>=secondLaunch && time<intercept) {
      const end=missedIntercept ? interpolate(interceptEnd,interceptHit,wave(time,interceptShot-.005,intercept)) : interceptEnd;
      return {start:launcher,end,age:(time-secondLaunch)/(intercept-secondLaunch),miss:false};
    }
    return null;
  }

  function defenseView(time,heli,missedIntercept,wolfFires) {
    if (wolfFires && time>=cutIn) {
      if (time<critical+.29) {
        const recoil=wave(time,critical,critical+.10)*(1-wave(time,critical+.10,critical+.29));
        const camera=cameraAt(offset(roof,2.38+.10*recoil,1.49,-1.23),-1.55,-.15,47);
        look(camera,offset(roof,.06,1.18,.38));
        return {camera,aim:null,external:true};
      }
      const target=interpolate(launcher,wolfHit,.60*wave(time,critical,hitAt));
      return {camera:ladderView(time,heli,offset(target,0,.24,-.58),1.5),aim:null,external:false};
    }
    const bulletAge=clamp((time-critical)/(hitAt-critical));
    const currentMuzzle=carbineMuzzle(riderFoot(heli,time));
    const bulletOrigin=interpolate(currentMuzzle,shotOrigin,wave(time,critical+.125,critical+.18));
    const bulletAt=interpolate(bulletOrigin,roofHead,bulletAge);
    if (time>=cutIn && time<cutOut) {
      let camera;
      if (time<critical+.125) {
        const side=offset(rider(time,heli),2.02,.52,-1.28);
        camera=cameraAt(side,-1.03,-.20,54);
        look(camera,offset(rider(time,heli),-.38,-.50,.25));
      } else if (time<hitAt-.03) {
        const zoom=wave(bulletAge,.34,.91);
        camera=cameraAt(offset(bulletAt,mix(.93,.48,zoom),.24,-.42),-1.42,-.19,mix(56,38,zoom));
        look(camera,interpolate(roofHead,bulletAt,.34));
      } else {
        const fall=wave(time,hitAt+.16,cutOut-.03);
        camera=cameraAt(offset(roof,mix(1.89,4.35,fall),mix(1.59,2.54,fall),mix(-1.04,-2.36,fall)),
          -1.55,-.15,mix(43,54,fall));
        look(camera,offset(roof,0,mix(1.50,.29,fall),.06));
      }
      return {camera,external:true,aim:null,bulletAt,bulletOrigin};
    }
    const rocket=inbound(time,missedIntercept,wolfFires);
    const firstTurn=wave(time,starts.S09,firstLaunch-.035);
    const reacquire=time>=107.61 && time<secondLaunch;
    const followRoof=wave(time,107.60,108.095);
    let target=interpolate(groundLook(starts.S09),roofHead,firstTurn);
    if (rocket?.miss) target=interpolate(launcher,missEnd,clamp(rocket.age-.015));
    else if (rocket) target=interpolate(launcher,rocket.end,clamp(rocket.age+.04));
    else if (reacquire) target=missEnd;
    else if (time>=intercept && time<109.11) target=interpolate(missedIntercept ? interceptHit : interceptEnd,roofHead,wave(time,missedIntercept ? 108.73 : 108.79,109.11));
    const zoom=6.9*wave(time,108.23,108.43)*(1-wave(time,108.81,109.12));
    const camera=ladderView(time,heli,target,4*(1-firstTurn)-zoom);
    if (reacquire) look(camera,roofHead,followRoof);
    if (rocket || time>=intercept && time<109.11) {
      camera.yaw+=.088;
      camera.pitch-=.068;
    }
    return {camera,aim:pointAim(reacquire&&followRoof>.42 ? roofHead : target,.36,.28),external:false,bulletAt};
  }

  function farewell(time,heli) {
    const span=clamp((time-starts.S10)/(end-starts.S10));
    const pull=wave(span,.06,.65),far=wave(span,.56,1);
    const leftBehind=onRoute([[0,point(2.89,1.25,2.93)],[.32,point(9.25,4.35,-2.16)],
      [.63,point(21.3,9.75,-8.40)],[1,point(52.4,22.3,-24.7)]],span,ease);
    const camera=cameraAt(offset(heli,leftBehind.x,leftBehind.y,leftBehind.z),-Math.PI/2,-.16,mix(51,58,pull));
    const still=offset(heli,.03,mix(.68,-4.55,pull),mix(2.83,-.10,pull));
    const wide=offset(heli,-17.1,-13.6,-17.4);
    look(camera,interpolate(still,wide,far));
    return camera;
  }

  const illustrations=new Map();
  let actorAssets={};
  function bitmap(key,w,h,paint) {
    if (illustrations.has(key)) return illustrations.get(key);
    const tile=document.createElement("canvas");
    tile.width=w;
    tile.height=h;
    const ctx=tile.getContext("2d");
    ctx.imageSmoothingEnabled=false;
    paint(ctx);
    illustrations.set(key,tile);
    return tile;
  }

  function polygon(ctx,color,shape) {
    const points=shape.split(" ").map(p=>p.split(",").map(Number));
    ctx.beginPath();
    points.forEach(([x,y],i)=>i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
    ctx.closePath();
    ctx.fillStyle=color;
    ctx.fill();
  }

  function fill(ctx,color,x,y,w,h) {
    ctx.fillStyle=color;
    ctx.fillRect(x,y,w,h);
  }

  function artParts(ctx,parts) {
    for (const [color,shape,...rest] of parts) {
      if (typeof shape==="string") polygon(ctx,color,shape);
      else fill(ctx,color,shape,...rest);
    }
  }

  function rifleSide() {
    const shared=globalThis.ChumaKobaViewmodels?.rifleSide();
    if (shared) return shared;
    return bitmap("rifle",100,28,ctx=>artParts(ctx,[
      ["#1d181f","0,18 8,14 17,11 23,10 24,7 30,5 31,8 70,7 71,4 75,4 76,7 96,7 98,6 100,6 100,12 78,13 61,15 50,16 45,22 37,23 33,18 21,19 14,23 9,27 2,26"],
      ["#675047","2,20 10,15 21,12 34,12 38,15 34,18 20,18 14,21 7,25 3,24"],
      ["#9a6546","5,20 12,15 21,13 31,13 36,15 33,16 20,16 13,18 8,23"],
      ["#b58360","9,18 16,15 23,14 28,14 27,15 16,16"],
      ["#3c3b43","24,9 29,7 31,9 66,8 79,8 99,8 99,11 66,12 47,14 33,13 24,12"],
      ["#81818a","27,9 30,8 31,10 59,9 78,8 98,8 98,9 59,10 33,11"],
      ["#4c3730","44,12 66,11 80,11 79,14 57,15 47,15"],
      ["#a36b4b","47,12 78,11 78,12 61,13 48,14"],["#c18a61",53,12,16,1],
      ["#27252c","34,14 48,13 46,18 42,20 37,19 37,17 34,16"],
      ["#65626a","37,15 45,14 43,16 41,17 38,17"],["#b6b0a7",28,9,3,1],
      ["#b5a69a",72,5,2,1],["#81786d",92,9,3,1],["#8b6a51",4,22,3,1],
    ]));
  }

  async function loadSheet(path,w,h) {
    const image=await globalThis.ChumaImages.load(path);
    if (image.naturalWidth!==w || image.naturalHeight!==h) throw new Error(`Invalid flight actor atlas dimensions for ${path}`);
    return image;
  }

  const ready=typeof Image==="function" ? Promise.all([loadSheet("assets/chuma-koba-action-poses.png",1536,1024),
    loadSheet("assets/chuma-goblin-poses.png",2172,724),loadSheet("assets/chuma-roof-wolf.png",2172,724),
    loadSheet("assets/chuma-headless-runners.png",2195,716)]).then(([actions,goblin,wolf,runners])=>{
    actorAssets={actions,goblin,wolf,runners};
    const corpses=globalThis.ChumaCorpse;
    if (corpses) {
      fallingWolf=corpses.create(texturedWolf(1),{profile:"wolfFalling",thicknessScale:1.55});
      roofCorpse=corpses.create(texturedWolf(2),{profile:"wolf",thicknessScale:1.58});
    }
  }) : Promise.resolve();

  function friendlyHelicopter() {
    const original=fx.airframe();
    if (!actorAssets.goblin) return original;
    return bitmap("friendly-helicopter",332,126,ctx=>{
      ctx.drawImage(original,0,0,332,126);
      ctx.scale(2,2);
      artParts(ctx,[
        ["#453f32","29,32 46,26 71,24 89,23 90,47 74,49 56,48 43,45 35,41"],
        ["#655941","30,31 47,26 71,23 89,23 88,27 66,29 47,31 35,36"],
        ["#5d553d","33,34 54,29 68,28 88,28 87,43 82,46 55,46 42,43"],
        ["#75654c","37,34 55,30 67,29 85,28 85,30 64,32 54,34 40,36"],
        ["#484237","36,39 54,38 65,34 85,33 84,45 57,47 41,43"],
        ["#766249","42,42 62,43 85,40 84,43 61,46 48,45"],
        ["#2f2c30","52,31 63,29 69,29 69,37 53,38"],
        ["#4c4e52","53,31 63,30 68,30 68,36 54,37"],
        ["#626167","55,32 63,31 66,31 64,34 55,35"],
        ["#3c3934","72,27 85,26 85,34 72,35"],
        ["#6a655b","74,28 84,27 84,32 74,33"],
        ["#332d2c","87,21 118,20 119,45 89,47"],
        ["#28252a","89,24 116,23 116,43 91,43"],
        ["#413930","92,24 113,23 114,40 94,42"],
        ["#685742","95,29 96,26 99,26 99,40 96,41"],
        ["#594938","100,38 112,37 115,39 115,43 101,44"],
        ["#92765a",101,39,12,1],["#796850",93,42,23,1],
        ["#61563d","88,45 118,43 122,47 113,50 94,51 86,49"],
        ["#927958","89,43 118,42 117,45 89,46"],
        ["#534638","93,46 116,45 113,49 98,50"],
        ["#39353b","118,21 135,20 147,28 156,42 145,45 119,44"],
        ["#473a3a","120,24 134,22 143,27 150,37 147,43 120,42"],
      ]);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(119,24);ctx.lineTo(133,22);ctx.lineTo(144,26);ctx.lineTo(151,38);
      ctx.lineTo(146,43);ctx.lineTo(120,43);ctx.closePath();ctx.clip();
      ctx.drawImage(actorAssets.goblin,228,39,268,345,120,23,24,29);
      artParts(ctx,[
        ["#4e2c29","127,36 133,35 138,38 143,37 146,39 145,42 137,43 132,41"],
        ["#9f5d46","129,35 133,35 137,38 142,37 145,39 144,40 138,40 134,39"],
        ["#857244","141,37 144,36 147,37 147,40 145,41 141,39"],
        ["#3d3731",146,35,2,7],["#8b856d",146,35,3,1],
        ["rgba(112,114,135,.19)","120,23 133,22 140,24 137,25 124,27 120,33"],
        ["rgba(182,140,109,.42)","138,26 141,26 146,32 143,32"],
        ["rgba(112,114,135,.18)","121,32 130,27 135,25 136,28 123,35"],
      ]);
      ctx.restore();
      artParts(ctx,[
        ["#9c8567","118,20 120,21 121,43 143,43 154,40 155,43 144,46 118,45"],
        ["#79735d","136,22 138,23 145,41 143,42"],
        ["#625741","143,46 155,42 162,43 163,48 155,53 143,54 139,51"],
        ["#8b7954","145,46 158,42 161,43 155,46 146,49 142,49"],
        ["#443c35","145,51 158,48 161,47 159,51 145,53"],
        ["#a99771",91,43,26,1],["#453930",96,43,2,5],["#453930",113,43,2,5],
        ["#978466",97,44,2,2],["#978466",114,44,2,2],
      ]);
      for (let i=0;i<78;i++) {
        const x=34+(i*79)%53,y=28+(i*37)%16;
        if (x>=51 && x<=69 && y<39 || x>=71 && y<36) continue;
        fill(ctx,i%4===0 ? "#8d7957" : "#514a38",x,y,.6+i%3*.15,.50);
      }
      for (const [x,y] of [[37,34],[42,40],[51,40],[63,41],[81,41],[86,27],[91,48],[99,48],[111,47],[122,46],[139,49],[151,49]]) {
        fill(ctx,"#ab9274",x,y,.9,.8);
        fill(ctx,"#46332d",x,y+.8,.9,.65);
      }
    });
  }

  function hangingPose(shooting) {
    const source=actorAssets.actions;
    if (!source) return fx.kobaPose(0);
    return bitmap(shooting ? "koba-ladder-shoot" : "koba-ladder-climb",riderFrame.width,riderFrame.height,ctx=>{
      if (!shooting) {
        ctx.drawImage(source,1030,527,430,486,17,0,179,202);
      } else {
        ctx.drawImage(source,1036,714,425,298,23,80,176,122);
        ctx.drawImage(source,1036,26,425,245,23,0,176,101);
        const {x,y,width,height}=ladderCarbine;
        const grips=globalThis.ChumaKobaViewmodels?.rifleGrips();
        if (grips) {
          ctx.clearRect(55,34,29,21);
          ctx.clearRect(110,33,19,16);
          ctx.drawImage(grips.sleeve,62,46,41,13);
        }
        ctx.drawImage(rifleSide(),x,y,width,height);
        if (grips) {
          ctx.drawImage(grips.support,46,37,24,24);
          ctx.drawImage(grips.rear,102,40,23,24);
        }
      }
      const hip=shooting ? [112,95] : [104,97];
      artParts(ctx,[
        ["#3b2d26",`${hip[0]-26},${hip[1]-3} ${hip[0]+22},${hip[1]+4} ${hip[0]+17},${hip[1]+11} ${hip[0]-29},${hip[1]+5}`],
        ["#9e7b52",`${hip[0]-26},${hip[1]-2} ${hip[0]+21},${hip[1]+5} ${hip[0]+17},${hip[1]+8} ${hip[0]-27},${hip[1]+3}`],
        ["#d0a47a",hip[0]-17,hip[1],13,1],["#27262b",hip[0]+10,hip[1]+3,8,7],
        ["#aba39a",hip[0]+11,hip[1]+4,6,5],["#594c47",hip[0]+12,hip[1]+5,4,3],
      ]);
    });
  }

  function legImage(raised) {
    const source=actorAssets.actions;
    if (!source) return null;
    return bitmap(raised ? "ladder-boot-up" : "ladder-boot-down",57,110,ctx=>{
      if (raised) ctx.drawImage(source,1110,724,142,163,1,1,55,108);
      else ctx.drawImage(source,1116,821,153,191,0,0,57,110);
    });
  }

  function handImage(right) {
    const source=actorAssets.actions;
    if (!source) return null;
    return bitmap(right ? "ladder-grab-right" : "ladder-grab-left",54,87,ctx=>{
      if (right) {
        ctx.translate(54,0);
        ctx.scale(-1,1);
      }
      ctx.drawImage(source,1164,529,72,131,0,0,54,87);
    });
  }

  function bar(boxes,a,b,radius,material,shade,points=6,endRadius=radius) {
    const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
    const length=Math.hypot(dx,dy,dz);
    if (length<.003) return;
    const u=point(dx/length,dy/length,dz/length);
    const flat=Math.hypot(dx,dz);
    const v=flat>.004 ? point(-dz/flat,0,dx/flat) : point(0,0,1);
    const n=point(u.y*v.z-u.z*v.y,u.z*v.x-u.x*v.z,u.x*v.y-u.y*v.x);
    const ring=(p,i,size)=>{
      const angle=i*Math.PI*2/points,cos=Math.cos(angle)*size,sin=Math.sin(angle)*size;
      return [p.x+cos*v.x+sin*n.x,p.y+cos*v.y+sin*n.y,p.z+cos*v.z+sin*n.z];
    };
    for (let j=0;j<points;j++) {
      face(boxes,[ring(a,j,radius),ring(a,j+1,radius),ring(b,j+1,endRadius),ring(b,j,endRadius)],material,shade*(.85+.22*Math.sin(j+1)));
    }
  }

  function drawLadder(boxes,heli,time,deploy) {
    const length=deploy*ladderLength;
    const partial=Math.ceil(length/.218);
    for (const sign of [-1,1]) {
      for (let i=0;i<partial;i++) {
        const a=rungPoint(heli,time,i*.218,sign);
        const b=rungPoint(heli,time,Math.min(length,(i+1)*.218),sign);
        bar(boxes,a,b,.035,"foyerWood",1.38+i%4*.09);
        if (i%2===0) {
          bar(boxes,offset(a,.023,.008,-.007),offset(b,.013,.007,.022),.015,"box",1.43+i%3*.11,4);
        }
      }
    }
    for (let i=0;i<=Math.floor(length/rungSpacing);i++) {
      const depth=i*rungSpacing;
      const left=rungPoint(heli,time,depth,-1),right=rungPoint(heli,time,depth,1);
      const a=offset(left,0,0,-.075),b=offset(right,0,0,.075);
      bar(boxes,a,b,.043,"wood",1.44,8);
      bar(boxes,offset(a,.026,.027),offset(b,.026,.027),.010,"box",1.49,4);
      for (const rope of [left,right]) {
        bar(boxes,offset(rope,0,-.055,-.014),offset(rope,.005,.059,.013),.057,"foyerWood",1.53);
        bar(boxes,offset(rope,.038,-.038,-.037),offset(rope,.038,.038,.037),.017,"box",1.65,5);
      }
    }
    if (length>.12) {
      const left=rungPoint(heli,time,length,-1),right=rungPoint(heli,time,length,1);
      const bottom=ladderCenter(heli,time,length+.27);
      bar(boxes,left,offset(bottom,0,.02,-.20),.034,"foyerWood",1.44);
      bar(boxes,offset(bottom,0,.02,-.20),offset(bottom,0,.02,.20),.034,"foyerWood",1.46);
      bar(boxes,offset(bottom,0,.02,.20),right,.034,"foyerWood",1.44);
      for (const sign of [-1,1]) {
        const top=rungPoint(heli,time,0,sign);
        bar(boxes,offset(top,-.18,.025,0),offset(top,.06,0,0),.075,"cabSteel",1.52);
      }
    }
  }

  function drawRider(boxes,subjects,time,heli,camera,external,rifleLowered) {
    const depth=riderDepth(time),eyes=rider(time,heli);
    const step=Math.round((depth+1.54)/rungSpacing);
    const toeLeft=rungPoint(heli,time,(step-1)*rungSpacing,-.47);
    const toeRight=rungPoint(heli,time,step*rungSpacing,.41);
    const belt=offset(eyes,-.09,-.68,0);
    const clip=rungPoint(heli,time,Math.round((depth+.53)/rungSpacing)*rungSpacing,.91);
    const slack=interpolate(belt,clip,.53);
    slack.y-=.088;
    bar(boxes,belt,slack,.020,"foyerWood",1.83);
    bar(boxes,slack,clip,.020,"foyerWood",1.83);
    bar(boxes,offset(clip,.026,-.058,0),offset(clip,.026,.059,.034),.043,"metal",1.62,5);
    if (external) {
      const shoot=time>=cutIn && time<critical+.125;
      const image=hangingPose(shoot);
      if (!image) return;
      const feet=riderFoot(heli,time);
      sprite(subjects,image,feet.x,feet.y,feet.z,riderFrame.worldWidth,riderFrame.worldHeight,
        {sideX:0,sideZ:1,flip:!shoot,shade:1.15});
      if (shoot && time>=critical) fx.spark(subjects,carbineMuzzle(feet),.55,time);
      if (!shoot) {
        const rifle=rifleSide();
        sprite(subjects,rifle,feet.x+.14,feet.y+.62,feet.z-.21,.84,.234,
          {sideX:0,sideZ:-.59,rise:{x:0,y:.66,z:.71},shade:1.16});
      }
      return;
    }
    const overlayBoots=globalThis.ChumaKobaViewmodels && (rifleLowered || time<102.18);
    if (!overlayBoots && (time<101.67 || time>105.40 || camera.pitch<-.31)) {
      const hook=wave(time,101.80,102.23);
      for (const [foot,raised] of [[toeLeft,true],[toeRight,false]]) {
        const image=legImage(raised);
        if (!image) continue;
        const anchor=offset(foot,mix(.135,-.195,hook),.027,raised ? -.043 : .02);
        sprite(subjects,image,anchor.x,anchor.y,anchor.z,.28,raised ? .69 : .84,
          {sideX:0,sideZ:1,rise:{x:mix(raised ? .54 : .37,-.34,hook),y:raised ? .83 : .92,z:0},shade:1.14});
      }
    }
    if (rifleLowered) {
      const rifle=rifleSide();
      sprite(subjects,rifle,eyes.x-.27,eyes.y-.91,eyes.z+.29,.92,.26,
        {sideX:0,sideZ:-.71,rise:{x:0,y:.71,z:.70},shade:1.13});
    }
  }

  function drawHands(subjects,heli,time,camera) {
    if (time<100.85) return;
    const depth=Math.round((riderDepth(time)-.47)/rungSpacing)*rungSpacing;
    for (const sign of [-1,1]) {
      const image=handImage(sign===1);
      if (!image) continue;
      const grip=rungPoint(heli,time,depth,sign*.55);
      const at=offset(grip,.33,-.43,sign*.055);
      sprite(subjects,image,at.x,at.y,at.z,.32,.49,
        {sideX:0,sideZ:1,rise:{x:-.60,y:.79,z:0},shade:1.27});
    }
  }

  function projectSupport(at,camera) {
    const dx=at.x-camera.x,dy=at.y-camera.y,dz=at.z-camera.z;
    const sy=Math.sin(camera.yaw),cy=Math.cos(camera.yaw);
    const sp=Math.sin(camera.pitch),cp=Math.cos(camera.pitch);
    const sr=Math.sin(camera.roll),cr=Math.cos(camera.roll);
    const forward=dx*sy+dz*cy;
    const depth=forward*cp+dy*sp;
    if (depth<.045) return undefined;
    const x=dx*cy-dz*sy,y=dy*cp-forward*sp;
    const scale=108/Math.tan(camera.fov*Math.PI/360)/depth;
    const screen={x:192+(x*cr-y*sr)*scale,y:108-(x*sr+y*cr)*scale};
    return screen.x>=-65&&screen.x<=449&&screen.y>=-54&&screen.y<=264 ? screen : undefined;
  }

  function supportAnchors(camera,heli,time) {
    const step=Math.round((riderDepth(time)+1.54)/rungSpacing);
    return {
      left:time>=101.16 ? projectSupport(rungPoint(heli,time,gripDepth,-.52),camera) : undefined,
      right:time>=101.16 ? projectSupport(rungPoint(heli,time,gripDepth,.52),camera) : undefined,
      leftFoot:projectSupport(offset(rungPoint(heli,time,(step-1)*rungSpacing,-.47),time>=102.23 ? -.18 : 0,.023),camera),
      rightFoot:projectSupport(offset(rungPoint(heli,time,step*rungSpacing,.41),time>=102.23 ? -.18 : 0,.023),camera),
    };
  }

  const street=[],fires=[];
  function wallFace(out,x,y,z,w,h,material,shade) {
    face(out,[[x,y,z],[x,y,z+w],[x,y+h,z+w],[x,y+h,z]],material,shade);
  }

  function tenement(x,z,w,d,height,seed,withFire=false) {
    const east=x+w;
    box(street,x,0,z,w,height,d,"concrete",.77+seed%5*.055);
    box(street,x+.041,height-.139,z+.051,w-.084,.169,d-.102,"roof",.79);
    box(street,x-.102,height-.270,z-.102,w+.204,.27,d+.204,"hallRiser",1.17);
    box(street,east-.14,height,z,.15,.29,d,"brick",1.03);
    box(street,x,height,z,w,.29,.17,"brick",.93);
    box(street,x,height,z+d-.17,w,.29,.17,"brick",1.03);
    const columns=Math.max(2,Math.floor(d/1.76));
    const rows=Math.floor(height/2.42);
    for (let col=0;col<columns;col++) {
      const along=z+.66+col*(d-.72)/columns;
      wallFace(street,east+.003,.34,along-.19,.11,height-.77,"hallRiser",.86);
      for (let row=0;row<rows;row++) {
        const low=.79+row*2.35;
        const lit=(row*17+col*13+seed)%7<2;
        wallFace(street,east+.009,low-.054,along-.032,.987,1.48,"hallRiser",.85);
        wallFace(street,east+.018,low,along,.91,1.36,"dark",.75);
        wallFace(street,east+.025,low+.10,along+.091,.72,1.14,lit?"windowGlow":"glass",lit?1.42:.59);
        wallFace(street,east+.032,low+.105,along+.402,.036,1.135,"wood",.93);
        wallFace(street,east+.035,low+.715,along+.082,.752,.035,"wood",.93);
        if (row<2 || seed%4===0) box(street,east-.015,low-.095,along-.032,.166,.079,.984,"hallRiser",1.08);
      }
    }
    for (let row=0;row<rows;row++) wallFace(street,east+.006,2.24+row*2.35,z,d,.13,"hallRiser",1.02);
    for (const [px,pz] of [[x+.85,z+1.6],[x+w-.88,z+d*.68]]) {
      box(street,px,height,pz,.61,.89,.56,"brick",.93+seed%3*.065);
      box(street,px-.053,height+.84,pz-.062,.71,.14,.67,"concrete",1.03);
    }
    if (withFire) fires.push({x:east-.79,y:height-.03,z:z+d*.33});
  }

  function hatchApron(boxes) {
    const {left,right,near,far}=hatchCut;
    const corners=[point(left,.046,near),point(right,.046,near),point(right,.046,far),point(left,.046,far)];
    const edge=at=>{
      const x=at.x-aperture.x,z=at.z-aperture.z;
      const radius=Math.hypot(x/aperture.halfWidth,z/aperture.halfDepth);
      return [aperture.x+x/radius,at.y,aperture.z+z/radius];
    };
    for (let side=0;side<corners.length;side++) {
      const a=corners[side],b=corners[(side+1)%corners.length];
      for (let i=0;i<7;i++) {
        const from=interpolate(a,b,i/7),to=interpolate(a,b,(i+1)/7);
        face(boxes,[[from.x,from.y,from.z],[to.x,to.y,to.z],edge(to),edge(from)],"streetAsphalt",1.145);
      }
    }
  }

  function hatchCover() {
    return bitmap("sewer-hatch-cover",48,48,ctx=>{
      const steel=["#484445","#514d4d","#565253","#5f5855","#665f5a"];
      for (let y=0;y<48;y++) for (let x=0;x<48;x++) {
        const radius=Math.hypot(x-23.5,y-23.5);
        if (radius>23.5) continue;
        let tone=steel[(x*17+y*11+x*y*3)%steel.length];
        if (radius>22.1 || radius>18.3 && radius<19.3) tone="#242327";
        else if (radius>20.2) tone=y<24 ? "#9b8b7b" : "#6e625d";
        else if (radius<17.5 && (x+y)%8===0) tone="#867d71";
        else if (radius<17.5 && (x+y)%8===1) tone="#383435";
        if (x>=19 && x<=28 && (y===11 || y===12 || y===35 || y===36)) tone="#272428";
        fill(ctx,tone,x,y,1,1);
      }
    });
  }

  function drawHatch(boxes,subjects,time) {
    const across=aperture.halfWidth+.034,span=aperture.halfDepth+.034;
    const slide=1-wave(time,hatchClose.start,hatchClose.end);
    const x=aperture.x+across*2.08*slide,y=.067,z=aperture.z;
    const plate=Array.from({length:24},(_,i)=>{
      const angle=i*Math.PI/12;
      return [x+Math.cos(angle)*across,y-.021,z+Math.sin(angle)*span];
    });
    face(boxes,plate,"metal",.90);
    sprite(subjects,hatchCover(),x+across,y,z,span*2,across*2,{
      sideX:0,sideZ:1,rise:{x:-1,y:0,z:0},shade:1.04,
    });
  }

  function streetGeometry() {
    if (street.length) return street;
    const curbY=-.12, {left,right,near,far}=hatchCut;
    for (const [x,z,w,d] of [[101.5,23,left-101.5,52],[right,23,136-right,52],[left,23,right-left,near-23],[left,far,right-left,75-far]]) {
      box(street,x,curbY+.046,z,w,.12,d,"streetAsphalt",1.06);
    }
    hatchApron(street);
    box(street,97,-.144,75,43,.19,43,"streetAsphalt",.93);
    box(street,103.6,-.015,21.5,1.16,.21,72,"paving",1.11);
    box(street,130.3,-.016,25,1.22,.16,70.7,"paving",1.02);
    box(street,103.58,.11,21.5,.087,.067,70,"concrete",1.28);
    for (let i=0;i<122;i++) {
      const x=106.6+(i*137%273)*.084, z=28+(i*211%422)*.092;
      if (x>115.86&&x<119.60&&z>35.48&&z<39.46) continue;
      const w=.053+(i%7)*.035;
      box(street,x,.002,z,w,.021+(i*17%8)*.020,w*(.65+i%5*.28),
        i%9===0?"brick":i%3===0?"dark":"concrete",.65+i%8*.081,{yaw:i*.59,topInset:[.012,.03,.007,.012]});
      if (i%7===0) {
        face(street,[[x-.23,.009,z-.061],[x+.21,.009,z-.04],[x+.63,.009,z+.137],[x+.18,.009,z+.099]],"dark",.69);
      }
    }
    tenement(102.55,43.48,6.53,8.35,roof.y,17,false);
    tenement(96.2,31.0,7.15,10.6,13.93,27,true);
    tenement(100.4,23.1,5.34,6.4,11.67,22,false);
    tenement(99.6,56.0,8.73,9.3,15.4,47,true);
    tenement(100.5,68.3,7.3,12.4,13.3,38,true);
    tenement(106.4,83.8,8.3,10.5,15.7,51,true);
    tenement(89.3,47.41,7.1,10.34,15.54,39,true);
    tenement(81.4,64.16,9.8,9.44,17.4,44,true);
    tenement(77.8,76.1,8.1,8.77,12.91,56,false);
    tenement(89.1,80.8,9.72,10.5,18.16,61,true);
    tenement(95.6,94.0,9.0,7.69,13.6,39,true);
    tenement(79.4,91.74,9.27,8.8,16.1,56,false);
    tenement(70.2,59.0,6.52,10.8,17.2,64,true);
    tenement(63.8,71.8,9.71,12.4,16.1,67,true);
    tenement(65.6,85.3,7.62,10.34,17.6,18,true);
    tenement(125.1,17.2,7.61,8.15,15.83,71,false);
    tenement(132.2,31.1,7.66,10.54,12.9,42,true);
    const alleyWall=point(108.3,0,31.15);
    for (let i=0;i<12;i++) {
      const h=1.03+(i<4 ? .71 : i%5*.113);
      const z=alleyWall.z-i*.51;
      box(street,alleyWall.x,-.012,z,.33,h,.49,"brick",.86+i%4*.11);
      box(street,alleyWall.x-.021,h-.057,z+.022,.369,.068,.39,"concrete",.94);
    }
    box(street,104.75,.10,34.75,.16,2.56,2.15,"foyerWood",.76);
    box(street,104.92,.17,34.82,.12,2.38,.99,"vestibuleDoor",.94);
    box(street,104.92,.17,35.87,.12,2.38,.96,"vestibuleDoor",.82);
    box(street,105.03,1.32,35.75,.036,.142,.25,"metal",1.41);
    for (const [x,z] of [[107.45,35.1],[107.51,43.88],[114.72,47.28],[111.87,54.44]]) {
      bar(street,point(x,.06,z),point(x,4.27,z),.063,"metal",.92);
      bar(street,point(x,4.27,z),point(x+.63,4.65,z),.051,"metal",1.12);
      box(street,x+.44,4.57,z-.13,.34,.086,.26,"cabSteel",1.16);
      box(street,x+.49,4.539,z-.095,.24,.055,.20,"liftLamp",1.34);
    }
    const wreck=point(111.15,0,45.55);
    box(street,wreck.x,.21,wreck.z,1.76,.67,3.54,"taxi",.93,{topInset:[.065,.11,.08,.15],yaw:.08});
    box(street,wreck.x+.27,.83,wreck.z+.94,1.18,.58,1.64,"cabSteel",1.17,{topInset:[.16,.16,.37,.31]});
    box(street,wreck.x+.39,1.37,wreck.z+1.05,.89,.082,1.32,"taxi",.87);
    for (const [x,z] of [[wreck.x-.055,wreck.z+.53],[wreck.x+1.55,wreck.z+.53],
      [wreck.x-.055,wreck.z+2.65],[wreck.x+1.55,wreck.z+2.65]]) {
      box(street,x,.048,z,.31,.52,.52,"dark",.61,{topInset:[.018,.018,.026,.026]});
    }
    fires.push(offset(wreck,.65,.85,1.20),{...point(114.1,.08,29.9),smokeDrift:1.55},point(107.78,.11,51.25));
    for (const [x,z] of [[106.35,47.48],[107.15,46.84]]) {
      const p=point(x,roof.y,z), top=offset(p,-.61,2.44,-.16);
      bar(street,p,top,.048,"metal",1.18);
      bar(street,offset(top,-.17,0,-.96),offset(top,.12,0,.91),.035,"metal",1.22);
      for (let i=0;i<5;i++) {
        const arm=offset(top,0,0,(i-2)*.34);
        bar(street,offset(arm,-.46,-.019,0),offset(arm,.48,.023,0),.023,"metal",1.27);
      }
    }
    return street;
  }

  function streetFires(subjects,time) {
    fires.forEach((at,index)=>{
      const span=index%4===0 ? 2.98 : 1.74;
      sprite(subjects,fx.flame(Math.floor((time+index*.13)*12)%4),at.x,at.y,at.z,span,span*.92,{shade:1.29});
      const drift=at.smokeDrift ?? 2.04+index%4*.38;
      fx.smoke(subjects,offset(at,0,.92,0),time+index*.31,drift,.87+index%3*.16,true);
    });
  }

  function grenade(ctx,x,y) {
    artParts(ctx,[
      ["#1d2223",`${x-4},${y+2} ${x-3},${y-3} ${x+3},${y-4} ${x+7},${y} ${x+7},${y+5} ${x+4},${y+8} ${x-2},${y+7}`],
      ["#526048",x-2,y-2,7,8],["#384438",x-2,y+2,8,2],["#75846a",x-1,y-1,4,1],
      ["#68745c",x-1,y+4,4,2],["#75806f",x+5,y,1,5],
      ["#796a59",x+1,y-5,3,3],["#a39175",x+2,y-5,4,1],["#302c2c",x+1,y-3,3,1],
    ]);
  }

  function runnerImage(art,step) {
    if (actorAssets.runners) {
      const poses=[[136,9,486,699],[877,9,477,683],[1594,33,510,676]];
      const index=[0,1,0,2][step];
      const [x,y,w,h]=poses[index];
      return bitmap("bomb-runner-atlas-"+index,Math.round(w*.255),Math.round(h*.255),
        ctx=>ctx.drawImage(actorAssets.runners,x,y,w,h,0,0,ctx.canvas.width,ctx.canvas.height));
    }
    const pose=art.actor?.("mutant",0)?.image ?? art.sprite("mutant");
    const shift=[0,5,0,-5][step];
    return bitmap("bomb-runner-"+step,78,94,ctx=>{
      const x=13,w=52;
      const hip=Math.round(pose.height*.57), torso=Math.round(pose.height*.17);
      const sourceHalf=Math.floor(pose.width/2);
      ctx.drawImage(pose,0,hip,sourceHalf,pose.height-hip,x+Math.min(0,shift),52,w/2,36+Math.max(0,shift));
      ctx.drawImage(pose,sourceHalf,hip,pose.width-sourceHalf,pose.height-hip,x+w/2+Math.max(0,shift),52,w/2,36-Math.min(0,shift));
      ctx.drawImage(pose,0,torso,pose.width,hip-torso,x,14,w,43);
      ctx.clearRect(29,13,22,6);
      const surface=ctx.getImageData(0,0,78,94);
      const {data}=surface;
      for (let py=20;py<87;py++) for (let px=14;px<65;px++) {
        const i=(py*78+px)*4;
        if (data[i+3]<120) continue;
        const light=data[i]*.32+data[i+1]*.52+data[i+2]*.16;
        if (py>=55) {
          const fleck=Math.sin(px*.56+py*.76)+Math.sin(px*.93-py*.78);
          data[i]=light*.76+fleck*5;
          data[i+1]=light*.80+fleck*7;
          data[i+2]=light*.62+fleck*4;
        } else if (px>=26&&px<=53&&light>45) {
          data[i]=light*1.12+9;
          data[i+1]=light*.72+11;
          data[i+2]=light*.57+10;
        }
      }
      ctx.putImageData(surface,0,0);
      artParts(ctx,[
        ["#381f25","32,16 33,13 38,11 44,12 47,15 46,19 40,21 34,19"],
        ["#996152","33,16 36,13 43,13 45,16 42,20 37,20"],
        ["#503033","34,15 37,13 43,14 44,15 42,17 37,17"],
        ["#bd8a68","34,18 37,17 43,17 44,18 40,20 36,20"],
        ["#8a5a4b","31,31 36,33 38,33 37,34 34,34 29,32"],["#8b594a","42,34 45,34 48,33 50,32 49,33 44,35"],
        ["#ba8868",37,38,2,2],["#a77257",43,38,2,2],["#6d463d",40,43,2,2],
      ]);
      for (let i=0;i<21;i++) {
        const px=20+(i*19)%37,py=56+(i*37)%24;
        if (px>35&&px<44&&py>66) continue;
        fill(ctx,i%3 ? "#544833" : "#6b6141",px,py,1+i%3,1+i%2);
      }
      grenade(ctx,14+shift*.2,47);
      grenade(ctx,60-shift*.2,46);
    });
  }

  function drawRunner(subjects,art,camera,at,step,shade,flip) {
    const {x,y,z}=at;
    const dx=camera.x-x,dz=camera.z-z,range=Math.hypot(dx,dz)||1;
    const pitch=Math.atan2(Math.max(0,camera.y-y),range)*.58;
    const lean=Math.sin(pitch);
    const rise={x:-dx/range*lean,y:Math.cos(pitch),z:-dz/range*lean};
    const image=runnerImage(art,step);
    const height=actorAssets.runners ? image.height*1.88/178 : 1.84;
    sprite(subjects,image,x,y,z,actorAssets.runners ? image.width*1.88/178 : 1.19,height,{
      shade,flip,sideX:-dz/range,sideZ:dx/range,rise,
    });
  }

  function drawKamikazes(boxes,subjects,art,camera,time) {
    for (const group of groups) {
      const age=time-group.blast;
      const center=attack(group,Math.min(time,group.shot));
      if (time>=group.shot && time<group.blast) {
        const from=offset(firingEye(group.shot),-.43,-.17,.23);
        const to=offset(center,0,1.10,0);
        const travel=(time-group.shot)/(group.blast-group.shot);
        fx.tracer(subjects,interpolate(from,to,Math.max(0,travel-.26)),interpolate(from,to,travel),.038);
      }
      for (let i=0;i<8;i++) {
        const delay=i===0 ? 0 : .065+i%4*.058;
        const a=i*2.3999+group.phase;
        const rad=i===0 ? 0 : .78+i*.33;
        const dodge=i>5 ? 2.8*wave(time,group.blast,group.blast+2.25) : 0;
        const at=offset(center,Math.cos(a)*(rad+dodge),0,Math.sin(a)*(rad+dodge));
        if (age<delay || i>5) {
          const step=((Math.floor(time*8+i*1.3)%4)+4)%4;
          drawRunner(subjects,art,camera,at,step,.90+i%3*.095,i%2===0);
        } else if (age<delay+.65) {
          fx.impact(boxes,subjects,offset(at,0,.53),age-delay,i===0 ? 1.72 : .85,false);
        } else if (age<delay+2.8) {
          sprite(subjects,fx.flame(Math.floor((time+i*.12)*12)%4),at.x,.017,at.z,.72,.69,{shade:1.12});
        }
      }
    }
    const run=Math.max(0,time-100.99);
    for (const {angle,distance,index} of streetRunners) {
      const dist=distance-2.8*clamp(run*.20);
      const route=angle+run*(index%2 ? .052 : -.052);
      const x=aperture.x+Math.cos(route)*dist,z=aperture.z+Math.sin(route)*dist;
      drawRunner(subjects,art,camera,point(x,.008,z),(Math.floor(time*7+index)%4+4)%4,.98,index%2===0);
    }
  }

  function wolfImage(art,bruise=false,armed=true) {
    return bitmap("wolf-"+bruise+"-"+armed,82,96,ctx=>{
      const base=art.actor?.("guard",0)?.image ?? art.sprite("guard");
      const cut=Math.round(base.height*.19);
      ctx.drawImage(base,0,cut,base.width,base.height-cut,16,20,48,75);
      artParts(ctx,[
        ["#241e22","29,14 26,3 30,2 36,8 44,8 50,3 53,3 53,13 60,17 63,21 62,27 55,30 47,34 34,29 28,24"],
        ["#766451","29,13 28,4 34,9 37,10 45,9 51,5 51,14 55,16 59,18 61,22 58,26 52,28 45,31 34,27 29,23"],
        ["#9a805f","30,13 34,10 39,11 41,12 46,11 51,13 55,17 54,19 49,19 47,22 42,25 36,23 31,21"],
        ["#554138","29,6 33,10 32,13 30,12"],["#584034","50,7 50,13 47,12"],
        ["#3b2b2c","32,16 36,15 39,17 38,19 34,18"],
        ["#3b2b2c","44,16 48,15 51,16 49,19 45,19"],
        ["#e6ad58",35,16,2,1],["#f0b660",47,16,2,1],
        ["#b09270","49,19 54,18 61,20 62,24 58,26 53,25 49,23"],
        ["#3d292b","51,24 56,24 61,23 59,27 55,28 52,27"],
        ["#d9b48e",54,25,4,1],["#35282a","57,19 61,20 62,22 60,24 57,22"],
        ["#514238","33,22 37,22 42,26 47,26 43,29 37,27"],
        ["#877052","32,23 36,26 36,29 40,28 46,32 49,29 51,31 43,35 35,31"],
        ["#414439","24,33 33,31 45,35 56,33 63,38 62,50 49,54 37,49 25,49"],
        ["#6e6a51","25,34 34,34 45,38 54,36 59,38 59,43 51,43 45,45 34,40 25,42"],
        ["#534837","48,40 57,39 64,43 63,47 57,47 49,45"],
      ]);
      const launcher=globalThis.ChumaChapterWeapons?.pickup("rocket");
      if (launcher && armed) {
        ctx.save();
        ctx.translate(81,31);
        ctx.scale(-1,1);
        ctx.drawImage(launcher,0,0,73,28);
        ctx.restore();
      }
      artParts(ctx,[
        ["#574435","30,43 34,41 40,42 41,45 39,48 34,50 28,47"],
        ["#a48160","31,43 34,42 39,43 39,45 36,47 32,47 29,46"],
        ["#6d5641","56,41 61,39 66,40 68,43 65,45 61,45 56,44"],
        ["#b4916a","58,41 62,40 65,41 65,43 61,44 57,43"],
      ]);
      if (!bruise) return;
      artParts(ctx,[
        ["#68202a","44,16 48,14 51,16 50,20 53,20 52,23 48,23 45,20"],
        ["#b3312c","47,16 50,16 49,19 53,22 51,22 47,20"],
      ]);
    });
  }

  const wolfPoses=[[38,12,510,702],[744,13,599,699],[1404,424,759,283]];
  const wolfPhysical=1.97/702;
  let roofCorpse, fallingWolf;
  function texturedWolf(pose) {
    const [x,y,w,h]=wolfPoses[pose];
    return bitmap("roof-wolf-atlas-"+pose,Math.round(w*.32),Math.round(h*.32),ctx=>{
      ctx.drawImage(actorAssets.wolf,x,y,w,h,0,0,ctx.canvas.width,ctx.canvas.height);
      if (pose!==0) return;
      const rifle=globalThis.ChumaChapterWeapons?.pickup("rocket");
      if (!rifle) return;
      ctx.save();
      ctx.translate(155,73);
      ctx.rotate(.088);
      ctx.scale(-1,1);
      ctx.drawImage(rifle,0,-29,133,59);
      ctx.restore();
      // The launcher passes between the palms; the fingers cross the front lip of the tube.
      ctx.drawImage(actorAssets.wolf,147,142,57,38,35,41,18,12);
      ctx.drawImage(actorAssets.wolf,446,192,64,45,131,57,20,14);
    });
  }

  function droppedRpg(subjects,age) {
    const weapon=globalThis.ChumaChapterWeapons?.pickup("rocket");
    if (!weapon) return;
    const fall=ease(age/.43);
    const at=offset(roof,mix(.14,.47,fall),mix(1.33,.048,fall)+.10*Math.sin(fall*Math.PI),
      mix(.18,-.34,fall));
    const angle=mix(.16,1.52,fall);
    sprite(subjects,weapon,at.x,at.y,at.z,1.23,.55,{sideX:.39,sideZ:.92,
      rise:{x:-.92*Math.sin(angle),y:Math.cos(angle),z:.39*Math.sin(angle)},shade:1.28});
  }

  function drawWolf(subjects,boxes,art,time,wolfFires) {
    const age=wolfFires ? -Infinity : time-hitAt;
    const fall=ease((age-.05)/.55);
    const stage=age<0 ? 0 : fall<.997 ? 1 : 2;
    const detailed=Boolean(actorAssets.wolf);
    const image=detailed ? texturedWolf(stage) : wolfImage(art,age>=0,age<.14);
    const at=offset(roof,-.54*fall,.016,.28*fall);
    const [, ,width,height]=wolfPoses[stage];
    if (stage===1 && fallingWolf) {
      const tilt=mix(.07,1.43,fall);
      const along=Math.sin(tilt);
      fallingWolf.draw(subjects,{...at,groundY:roof.y+.032,sideX:.18,sideZ:.98,
        rise:{x:-.98*along,y:Math.cos(tilt),z:.18*along},
        width:width*wolfPhysical,height:height*wolfPhysical,shade:1.19});
    } else if (stage<2) {
      sprite(subjects,image,at.x,at.y,at.z,detailed ? width*wolfPhysical : 1.52,detailed ? height*wolfPhysical : 1.93,
        {sideX:.18,sideZ:.98,shade:1.19,tiltX:-fall*.96});
    } else if (roofCorpse) {
      const pose={...offset(at,-.21,0,.03),groundY:roof.y+.032,sideX:.18,sideZ:.98,rise:{x:-.98,y:0,z:.18},
        width:width*wolfPhysical,height:height*wolfPhysical,shade:1.14};
      roofCorpse.draw(subjects,pose);
    } else {
      sprite(subjects,image,at.x,at.y,at.z,detailed ? width*wolfPhysical : 1.51,detailed ? height*wolfPhysical : 1.92,
        {sideX:.18,sideZ:.98,rise:{x:-.98,y:.045,z:.18},shade:1.12});
    }
    if (age>=0) droppedRpg(subjects,age);
    if (age>=0 && age<.47) {
      for (let i=0;i<12;i++) {
        const theta=i*2.3999;
        const a=offset(roofHead,-age*(.91+i%3*.22),Math.sin(theta)*age*2.6-age*age*2.4,Math.cos(theta)*age*2.3);
        const size=.024+(i%5)*.009;
        box(boxes,a.x,a.y,a.z,size,size*.71,size,"burgundy",1.28+i%3*.28,{yaw:theta});
      }
    }
    if (wolfFires && time>=critical && time<critical+.21) {
      const age=(time-critical)/.21;
      const flash=.66+.96*(1-age);
      sprite(subjects,fx.flame(Math.min(3,Math.floor(age*4))),launcher.x,launcher.y-.23,launcher.z,flash,flash*.82,{shade:1.55});
    }
    for (const launchAt of wolfFires ? [firstLaunch,secondLaunch,critical] : [firstLaunch,secondLaunch]) {
      if (time>=launchAt && time<launchAt+.17) fx.spark(subjects,launcher,.68,time);
    }
  }

  function bullet(subjects,origin,at,time) {
    const image=bitmap("airborne-bullet",14,40,ctx=>artParts(ctx,[
      ["#482e29","7,0 11,4 14,12 14,27 11,36 8,40 4,38 1,31 0,13 3,5"],
      ["#a86741","7,1 9,5 12,13 12,26 10,34 7,37 4,34 2,26 2,14 4,6"],
      ["#dda571","6,4 8,5 9,13 9,28 7,34 6,33 7,25 6,14"],
      ["#f1cb94",5,15,2,14],["#503735",2,30,9,3],["#d1975a",4,32,5,1],
    ]));
    const t=clamp((time-critical)/(hitAt-critical));
    const back=interpolate(origin,roofHead,Math.max(0,t-.049)),tip=offset(at,-.05,0,0);
    fx.tracer(subjects,back,tip,.11,image);
    if (t>.049) fx.tracer(subjects,interpolate(origin,roofHead,Math.max(0,t-.131)),back,.030);
  }

  function missile(boxes,subjects,flight,time) {
    const amount=clamp(flight.age);
    const at=interpolate(flight.start,flight.end,amount);
    const {x,y,z}=flight.start;
    const dx=flight.end.x-x,dy=flight.end.y-y,dz=flight.end.z-z;
    const length=Math.hypot(dx,dy,dz);
    const locate=d=>offset(at,d*dx/length,d*dy/length,d*dz/length);
    for (const [left,right,r0,r1,material,shade] of [
      [-.68,-.52,.149,.154,"metal",1.24],[-.52,-.30,.154,.16,"green",1.22],
      [-.30,.25,.16,.172,"green",1.38],[.25,.33,.173,.176,"metal",1.53],
      [.33,.47,.176,.129,"foyerWood",1.63],[.47,.65,.129,.033,"foyerWood",1.89],
    ]) bar(boxes,locate(left),locate(right),r0,material,shade,8,r1);
    for (const [oy,oz] of [[.285,0],[-.285,0],[0,.285],[0,-.285]]) {
      const a=locate(-.63),b=locate(-.40),c=offset(locate(-.60),0,oy,oz);
      face(boxes,[[a.x,a.y,a.z],[b.x,b.y,b.z],[c.x,c.y,c.z]],"metal",1.32);
    }
    const tail=locate(-.71);
    fx.tracer(subjects,locate(flight.closeAttack ? -1.88 : -1.43),tail,flight.closeAttack ? .41 : .23);
    fx.spark(subjects,tail,.32,time);
    for (let i=0;i<8;i++) {
      const old=amount-(i+.70)*.04;
      if (old<0) break;
      const point=interpolate(flight.start,flight.end,old);
      const size=.41+i*.113;
      sprite(subjects,fx.smokePuff(i%4),point.x,point.y-size*.45+i*.019,point.z,size,size,{shade:1.41-i*.052});
    }
  }

  function viewAnchor(camera,depth,across,up) {
    const sin=Math.sin(camera.yaw),cos=Math.cos(camera.yaw);
    const sp=Math.sin(camera.pitch),cp=Math.cos(camera.pitch);
    return offset(camera,depth*sin*cp+across*cos-up*sin*sp,depth*sp+up*cp,
      depth*cos*cp-across*sin-up*cos*sp);
  }

  function visibleHarness(boxes,heli,time,camera) {
    const seat=offset(rider(time,heli),-.09,-.68,0);
    const buckle=viewAnchor(camera,.42,-.368,-.184);
    const shoulder=viewAnchor(camera,.43,-.368,-.122);
    const hip=viewAnchor(camera,.32,-.33,-.232);
    bar(boxes,seat,hip,.028,"foyerWood",1.57,5);
    bar(boxes,hip,buckle,.028,"foyerWood",1.67,5);
    bar(boxes,buckle,shoulder,.028,"foyerWood",1.79,5);
    bar(boxes,offset(buckle,.009,-.015,.009),offset(buckle,.009,.017,.031),.038,"metal",1.68,5);
    bar(boxes,offset(shoulder,0,-.015,.012),offset(buckle,0,.027,.014),.012,"box",1.83,4);
  }

  function groundFire(subjects,time,heli) {
    for (let i=0;i<5;i++) {
      const phase=((time*3.4+i*.23)%1+1)%1;
      const start=point(105.4-i*5.4,1.3+(i%3)*3.1,58+i*4.43);
      const miss=offset(heli,-2.16+i*.7,-2.27+(i%2)*2.1,-2.7+(i%3)*.95);
      const tip=interpolate(start,miss,phase);
      const tail=interpolate(start,miss,Math.max(0,phase-.14));
      fx.tracer(subjects,tail,tip,.069);
      if (phase<.11) fx.spark(subjects,start,.56,time);
    }
  }

  function flightFrustum(camera) {
    const sin=Math.sin(camera.yaw),cos=Math.cos(camera.yaw);
    const sp=Math.sin(camera.pitch),cp=Math.cos(camera.pitch);
    const vertical=Math.tan(camera.fov*Math.PI/360)*1.13;
    const horizontal=vertical*16/9;
    const offscreenMargin=Math.max(vertical,horizontal)+1.08;
    function inView(x,y,z,radius) {
      const dx=x-camera.x,dy=y-camera.y,dz=z-camera.z;
      const forward=dx*sin+dz*cos;
      const depth=forward*cp+dy*sp;
      if (depth+radius<=0 || depth-radius>=180) return false;
      const horizontalPosition=dx*cos-dz*sin;
      const verticalPosition=dy*cp-forward*sp;
      return Math.abs(horizontalPosition)<depth*horizontal+radius*offscreenMargin &&
        Math.abs(verticalPosition)<depth*vertical+radius*offscreenMargin;
    }
    return item=>{
      if (!item.points) {
        const {x,y,z,w,h,d,yaw,tiltX}=item;
        const radius=Math.hypot(w,h,d)*(yaw||tiltX ? 1.04 : .52);
        return inView(x+w*.5,y+h*.5,z+d*.5,radius);
      }
      const [first]=item.points;
      let [minX,minY,minZ]=first;
      let maxX=minX,maxY=minY,maxZ=minZ;
      for (let i=1;i<item.points.length;i++) {
        const [x,y,z]=item.points[i];
        minX=Math.min(minX,x); minY=Math.min(minY,y); minZ=Math.min(minZ,z);
        maxX=Math.max(maxX,x); maxY=Math.max(maxY,y); maxZ=Math.max(maxZ,z);
      }
      const width=maxX-minX,height=maxY-minY,depth=maxZ-minZ;
      return inView(minX+width*.5,minY+height*.5,minZ+depth*.5,Math.hypot(width,height,depth)*.5);
    };
  }

  function scene(s,sprites,art) {
    if (!(s.id in starts)) return null;
    const t=roadTime(s);
    const heli=aircraft(t);
    const {rocketInterceptMissed,wolfShotMissed}=s.chapter ?? {};
    const boxes=[],subjects=[];
    const staticLayers=[{shapes:fx.cityGeometry(),after:0}];
    fx.addCityAtmosphere(subjects,t);
    let camera,aim,external=false,ladderHold=false,rifleLowered=false,bulletAt,bulletOrigin;
    const lowering=ladderDrop(t);
    if (s.id==="S08") {
      const early=t<102.035;
      const tunnels=t<103.74 ? exitScene(sprites,art) : null;
      const near=early ? approach(t,heli,tunnels) : null;
      camera=early ? near.camera : ladderView(t,heli,groundLook(t),4);
      if (tunnels) {
        staticLayers.push({shapes:tunnels.boxes,after:boxes.length});
        subjects.push(...tunnels.subjects);
      }
      ladderHold=t>=101.02 && t<101.60;
      rifleLowered=ladderHold || t>105.59;
      aim=early ? near.aim : pointAim(groundLook(t),.51,.55);
    } else if (s.id==="S09") {
      const plan=defenseView(t,heli,rocketInterceptMissed,wolfShotMissed);
      ({camera,aim,external,bulletAt,bulletOrigin}=plan);
    } else {
      camera=farewell(t,heli);
      external=true;
      rifleLowered=true;
    }

    staticLayers.push({shapes:streetGeometry(),after:boxes.length});
    streetFires(subjects,t);
    drawHatch(boxes,subjects,t);
    drawKamikazes(boxes,subjects,art,camera,t);
    drawLadder(boxes,heli,t,lowering);
    drawHelicopter(boxes,subjects,t,heli);
    if (s.id==="S08" || s.id==="S09") drawWolf(subjects,boxes,art,t,wolfShotMissed);
    if (s.id==="S09") {
      const flight=inbound(t,rocketInterceptMissed,wolfShotMissed);
      if (flight) missile(boxes,subjects,flight,t);
      if (!rocketInterceptMissed && t>=interceptShot && t<intercept) {
        const from=offset(firingEye(interceptShot),-.43,-.18,.19);
        const travel=(t-interceptShot)/(intercept-interceptShot);
        fx.tracer(subjects,interpolate(from,interceptEnd,Math.max(0,travel-.31)),interpolate(from,interceptEnd,travel),.041);
      }
      if (t>=intercept && t<109.78) {
        fx.impact(boxes,subjects,rocketInterceptMissed ? interceptHit : interceptEnd,t-intercept,2.38,true);
      }
      if (wolfShotMissed && t>=hitAt) {
        fx.impact(boxes,subjects,wolfHit,.065+s.damageAge,1.90,true);
      } else if (!wolfShotMissed && t>=critical && t<hitAt) {
        bullet(subjects,bulletOrigin,bulletAt,t);
      }
    }
    if (s.id==="S10") groundFire(subjects,t,heli);
    camera.external=external;
    if (!external && (s.id==="S08" || s.id==="S09")) {
      camera.ladderGrip=supportAnchors(camera,heli,t);
      if (s.id==="S08" && t>=101.54 && t<102.035) camera.kobaPose="ladderFeet";
      else if (ladderHold) camera.kobaPose="ladder";
      else if (s.id==="S08" && t<101.02) camera.rifleRaise=1-.72*wave(t,100.26,100.95);
      else if (s.id==="S08" && t>=102.035 && t<102.39) camera.rifleRaise=wave(t,102.035,102.39);
      else if (rifleLowered) camera.kobaPose="lowered";
      else if (s.id==="S09" && t>=109.92 && t<cutIn) camera.kobaPose="sights";
      if (t>=102.23) visibleHarness(boxes,heli,t,camera);
    }
    if (t>=101.28) {
      drawRider(boxes,subjects,t,heli,camera,external,rifleLowered);
      if (!external && !globalThis.ChumaKobaViewmodels && t<101.54) drawHands(subjects,heli,t,camera);
    }
    const visible=flightFrustum(camera);
    let visibleCount=0, layerIndex=0;
    function finishLayers(index) {
      while (staticLayers[layerIndex]?.after===index) staticLayers[layerIndex++].after=visibleCount;
    }
    const dynamicBoxes=boxes.filter((box,index)=>{
      finishLayers(index);
      if (!visible(box)) return false;
      visibleCount++;
      return true;
    });
    finishLayers(boxes.length);
    const rotor={...heli,flight:rotorFlight(t)};
    return {camera,boxes:dynamicBoxes,staticLayers,subjects,aim,external,ladderHold,rifleLowered,rotor};
  }

  function collisionBoxes({camera,boxes,staticLayers}) {
    const visible=flightFrustum(camera);
    const geometry=[];
    let start=0;
    for (const {shapes,after} of staticLayers) {
      geometry.push(...boxes.slice(start,after),...shapes.filter(visible));
      start=after;
    }
    return geometry.concat(boxes.slice(start));
  }

  function drawHelicopter(boxes,subjects,time,heli=aircraft(time)) {
    fx.helicopter(boxes,subjects,heli,time,0,friendlyHelicopter(),true,approachingBank(time));
  }

  function rescueApproach(s,scene) {
    if (s.musicTime>=flightPath[0][0] && !s.chapter.spiderShotMissed) {
      const heli=aircraft(s.musicTime);
      drawHelicopter(scene.boxes,scene.subjects,s.musicTime,heli);
      scene.rotor={...heli,flight:rotorFlight(s.musicTime)};
    }
  }

  function prepare(view,sprites,art) {
    friendlyHelicopter();
    hatchCover();
    view.prepareStaticGeometry(fx.cityGeometry());
    view.prepareStaticGeometry(streetGeometry());
    view.prepareStaticGeometry(exitScene(sprites,art).boxes);
  }

  globalThis.ChumaKobaFlight={scene,ready,prepare,collisionBoxes,rescueApproach};
})();
