(function () {
  "use strict";

  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  const mix=(a,b,t)=>a+(b-a)*t;
  const ease=n=>{const t=clamp(n,0,1);return t*t*(3-2*t);};
  const point=(x,y)=>({x,y});
  const view={
    shotgun:{base:point(184,103),muzzle:point(13,10),breech:point(70,63),kick:15,bob:1,frames:3,width:116,height:107},
    rotary:{base:point(111,107),muzzles:[point(64,5),point(81,5),point(97,5)],
      breech:point(120,72),grip:point(45,64),kick:8,bob:.7,width:147,height:186},
    rocket:{base:point(163,107),muzzle:point(47,15),grip:point(54,73),kick:22,bob:.8,width:157,height:145},
  };

  const launcher=Object.freeze({width:.95,grip:Object.freeze(point(.45,.83)),muzzle:Object.freeze(point(.055,.38))});

  function canvas(w,h) {
    const tile=document.createElement("canvas");
    tile.width=w;
    tile.height=h;
    return tile;
  }

  function pixel(ctx,color,x,y,w=1,h=1) {
    ctx.fillStyle=color;
    ctx.fillRect(Math.round(x),Math.round(y),w,h);
  }

  function polygon(ctx,color,shape) {
    const points=typeof shape==="string" ? shape.split(" ").map(p=>p.split(",").map(Number)) : shape;
    const top=Math.max(0,Math.floor(Math.min(...points.map(p=>p[1]))));
    const bottom=Math.min(ctx.canvas.height,Math.ceil(Math.max(...points.map(p=>p[1]))));
    ctx.fillStyle=color;
    for (let y=top;y<bottom;y++) {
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

  function randomFrom(seed) {
    return () => {
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      return seed/4294967296;
    };
  }

  function flash(ctx,x,y,strength,kind,step) {
    const rand=randomFrom(418+step*467);
    const outer=kind==="rocket"?34:kind==="shotgun"?31:27;
    const rays=Array.from({length:28},(_,i)=>{
      const a=i*Math.PI/14, radius=(i%2 ? 9+rand()*5 : outer*(.52+rand()*.45))*strength;
      return [x+Math.cos(a)*radius,y+Math.sin(a)*radius];
    });
    const scale=span=>rays.map(([rx,ry])=>[mix(x,rx,span),mix(y,ry,span)]);
    polygon(ctx,"#c64c28",rays);
    polygon(ctx,"#f26e2d",scale(.84));
    polygon(ctx,"#fba545",scale(.55));
    polygon(ctx,"#ffd478",scale(.37));
    polygon(ctx,"#fff2c3",scale(.21));
    for (let i=0;i<5;i++) {
      const ray=rays[i*4];
      const [px,py]=[mix(x,ray[0],1.22),mix(y,ray[1],1.22)];
      pixel(ctx,i%2 ? "#ffc97f" : "#f28a48",px,py,2,1);
    }
  }

  function dust(ctx,x,y,age,weapon) {
    const tint=weapon==="rocket" ? "#8f746e" : "#75635a";
    for (let i=0;i<6;i++) {
      const travel=age*(54+7*i);
      const ox=x-2-i*1.6-travel*.44,oy=y-travel-i*2.7;
      const size=(2+i*.64+age*7);
      polygon(ctx,tint,[[ox-size,oy],[ox-size*.39,oy-size],[ox+size*.7,oy-size*.72],
        [ox+size,oy+.1*size],[ox+size*.42,oy+size*.54],[ox-size*.49,oy+size*.47]]);
    }
  }

  function shell(ctx,x,y,age,weapon) {
    const shotgun=weapon==="shotgun";
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(age*11-.8);
    const width=shotgun?11:7;
    pixel(ctx,"#2c2025",-1,-1,width+2,6);
    pixel(ctx,shotgun ? "#903f36" : "#ac763f",0,0,width,4);
    pixel(ctx,shotgun ? "#c0684e" : "#e2b470",0,0,width,1);
    pixel(ctx,"#d4ab72",width-2,0,2,4);
    ctx.restore();
  }

  const pickups=new Map();
  function shotgunAtlas(image) {
    const {width,height,frames}=view.shotgun;
    const cell=image.naturalWidth/2;
    const sheet=canvas(frames*width,height);
    const ctx=sheet.getContext("2d");
    ctx.imageSmoothingEnabled=false;
    // Use one crop so the barrel and receiver stay in place as the hand cycles the pump.
    const poses=[[0,0],[0,1],[1,0]];
    for (const [index,[column,row]] of poses.entries()) {
      ctx.drawImage(image,column*cell+18,row*cell+74,598,553,index*width,0,width,height);
    }
    const world=canvas(144,48);
    const worldCtx=world.getContext("2d");
    worldCtx.imageSmoothingEnabled=false;
    worldCtx.drawImage(image,cell+24,cell+252,578,191,0,0,world.width,world.height);
    pickups.set("shotgun",world);
    return sheet;
  }

  function automaticAtlas(image) {
    const {width,height}=view.rotary;
    const held=canvas(width,height);
    const ctx=held.getContext("2d");
    ctx.imageSmoothingEnabled=false;
    // The lower edge continues off screen while the player swings the weapon into view.
    ctx.drawImage(image,4,184,830,660,0,0,width,117);
    ctx.drawImage(image,4,844,830,91,0,117,width,height-117);
    const world=canvas(152,96);
    const ground=world.getContext("2d");
    ground.imageSmoothingEnabled=false;
    ground.drawImage(image,883,328,756,480,0,0,world.width,world.height);
    pickups.set("rotary",world);
    return held;
  }

  function launcherAtlas(image) {
    const {width,height}=view.rocket;
    const held=canvas(width,height);
    const ctx=held.getContext("2d");
    ctx.imageSmoothingEnabled=false;
    ctx.drawImage(image,0,36,1086,580,0,0,width,84);
    // The sleeve and receiver continue below the status bar during the catch.
    ctx.drawImage(image,0,616,1086,108,0,84,width,height-84);
    const world=canvas(162,68);
    const worldCtx=world.getContext("2d");
    worldCtx.imageSmoothingEnabled=false;
    worldCtx.drawImage(image,1124,169,1014,425,0,0,world.width,world.height);
    pickups.set("rocket",world);
    return held;
  }

  function launcherReachFrame(held) {
    const hand=canvas(held.width,held.height);
    const ctx=hand.getContext("2d",{willReadFrequently:true});
    ctx.drawImage(held,0,0);
    const pixels=ctx.getImageData(0,0,hand.width,hand.height);
    const {data}=pixels;
    for (let y=0;y<hand.height;y++) for (let x=0;x<hand.width;x++) {
      const i=(y*hand.width+x)*4;
      if (!data[i+3]) continue;
      const r=data[i],g=data[i+1],b=data[i+2];
      const skin=y>=48 && x<64 && g>b*1.38 && r<g*1.37;
      const cuff=y>=74 && x<47 && r>g*1.18 && r>b*1.09;
      if (!skin && !cuff) data[i+3]=0;
    }
    ctx.putImageData(pixels,0,0);
    return hand;
  }

  function pickup(kind) {
    return pickups.get(kind) ?? null;
  }

  function screenOrigin(info,s,camera,aim=null,pump=null) {
    const age=s.weapon==="rotary" ? s.automaticShotAge ?? Infinity : s.shotAge>=0 ? s.shotAge : Infinity;
    const impulse=(1-ease(age/(s.weapon==="rotary" ? .11 : .17)))*info.kick;
    const motion=camera?.motion ?? 0;
    const phase=(s.time ?? 0)*10.2;
    const ax=aim ? clamp((aim.x-194)*.42,-27,34) : 0;
    const ay=aim ? clamp((aim.y-111)*.22,-12,9) : 0;
    const reload=s.automaticReload;
    const timing=globalThis.ChumaPerfect.automaticTiming;
    const lower=reload===null || reload===undefined ? 0 : ease(reload/timing.lower)*
      (1-ease((reload-timing.load)/(timing.end-timing.load)));
    return point(Math.round(info.base.x+ax+Math.sin(phase)*motion*3*info.bob+impulse*.49-(pump?.lift ?? 0)*20+lower*17),
      Math.round(info.base.y+ay+Math.abs(Math.cos(phase))*motion*3*info.bob-impulse*.45+(pump?.lift ?? 0)*4+lower*100));
  }

  function rotaryMuzzle(s,camera,aim) {
    const info=view.rotary;
    const origin=screenOrigin(info,s,camera,aim);
    const muzzle=info.muzzles[s.barrel ?? 0];
    return point(origin.x+muzzle.x,origin.y+muzzle.y);
  }

  function launcherMuzzle(s,camera) {
    const {x,y}=screenOrigin(view.rocket,s,camera);
    return point(x+view.rocket.muzzle.x,y+view.rocket.muzzle.y);
  }

  function pumpPose(age) {
    const {start,lock,end}=globalThis.ChumaPerfect.shotgunTiming;
    const lift=ease((age-.066)/.13)*(1-ease((age-lock)/(end-lock)));
    const frame=age<start || age>=.365 ? 0 : age<.185 || age>=lock ? 1 : 2;
    return {frame,turn:.54*lift,lift};
  }
  function create() {
    let atlas;
    const image=src=>{
      const asset=new Image();
      asset.src=src;
      return asset.decode().then(()=>asset);
    };
    const ready=Promise.all([image("assets/chuma-goblin-shotgun.png"),image("assets/chuma-goblin-automatic.png"),
      image("assets/chuma-shared-launcher.png")]).then(([shotgun,automatic,rocket])=>{
        const launcher=launcherAtlas(rocket);
        atlas={shotgun:shotgunAtlas(shotgun),rotary:automaticAtlas(automatic),rocket:launcher,rocketReach:launcherReachFrame(launcher)};
      });

    function draw(ctx,s,aim,camera) {
      const kind=s.weapon,info=view[kind];
      if (!atlas || !info) return false;
      const age=kind==="rotary" ? s.automaticShotAge ?? Infinity : s.shotAge>=0 ? s.shotAge : Infinity;
      const time=s.time ?? 0;
      const shotgun=kind==="shotgun", automatic=kind==="rotary", rocket=kind==="rocket";
      const recent=age<(shotgun ? globalThis.ChumaPerfect.shotgunTiming.end : .32);
      const pump=shotgun ? pumpPose(age) : null;
      const aimForFire=rocket || automatic && s.id==="A601G" ? null : aim;
      const {x,y}=screenOrigin(info,s,camera,aimForFire,pump);
      const {width:frameWidth,height:frameHeight}=info;
      const frame=pump?.frame ?? 0;
      ctx.save();
      ctx.imageSmoothingEnabled=false;
      const sheet=atlas[kind];
      const pickup=camera?.shotgunPickup;
      if (shotgun && pickup?.muzzle && pickup.receiver && s.equipAge<.42) {
        const lift=ease(s.equipAge/.42);
        const {muzzle,breech}=info;
        const angle=Math.atan2(pickup.receiver.y-pickup.muzzle.y,pickup.receiver.x-pickup.muzzle.x);
        const frameAngle=Math.atan2(breech.y-muzzle.y,breech.x-muzzle.x);
        const turn=clamp(angle-frameAngle,.035,.16);
        const widthAtContact=clamp((pickup.receiver.x-pickup.muzzle.x)/(breech.x-muzzle.x),.68,1.05);
        // Match the projected muzzle, then carry the sprite into its resting pose without shearing it.
        ctx.translate(mix(pickup.muzzle.x,x+muzzle.x,lift),mix(pickup.muzzle.y,y+muzzle.y,lift));
        ctx.rotate(turn*(1-lift));
        ctx.scale(mix(widthAtContact,1,lift),1);
        ctx.filter="brightness("+mix(1.16,1,lift)+")";
        ctx.drawImage(sheet,0,0,frameWidth,frameHeight,-muzzle.x,-muzzle.y,frameWidth,frameHeight);
        ctx.restore();
        return true;
      }
      const automaticPickup=camera?.automaticPickup;
      if (automatic && aim && automaticPickup?.muzzle && automaticPickup.receiver && s.equipAge<.46) {
        const lift=ease(s.equipAge/.46);
        const {grip,muzzles}=info;
        const {muzzle,receiver}=automaticPickup;
        const dx=muzzle.x-receiver.x,dy=muzzle.y-receiver.y;
        const turn=clamp(Math.atan2(dy,dx)+Math.PI/2,-.18,.87);
        const size=clamp(Math.hypot(dx,dy)/61,.77,1.12);
        const spanX=muzzles[1].x-grip.x,spanY=muzzles[1].y-grip.y;
        const reachX=muzzle.x-size*(spanX*Math.cos(turn)-spanY*Math.sin(turn));
        const reachY=muzzle.y-size*(spanX*Math.sin(turn)+spanY*Math.cos(turn));
        const contactX=mix(clamp(aim.x,90,298),reachX,.37);
        const contactY=mix(clamp(aim.y,99,156),reachY,.37);
        const scale=mix(size,1,lift);
        ctx.translate(mix(contactX,x+grip.x,lift),mix(contactY,y+grip.y,lift));
        ctx.rotate(turn*(1-lift));
        ctx.scale(scale,scale);
        ctx.drawImage(sheet,-grip.x,-grip.y);
        ctx.restore();
        return true;
      }
      if (rocket && s.equipAge<.44 && drawRocketCatch(ctx,s,camera,sheet,1,ease(s.equipAge/.44))) {
        ctx.restore();
        return true;
      }
      const turn=pump?.turn ?? 0;
      const pivot=point(22,94);
      const cos=Math.cos(turn),sin=Math.sin(turn);
      const inView=({x:localX,y:localY})=>point(x+pivot.x+(localX-pivot.x)*cos-(localY-pivot.y)*sin,
        y+pivot.y+(localX-pivot.x)*sin+(localY-pivot.y)*cos);
      ctx.save();
      ctx.translate(x+pivot.x,y+pivot.y);
      ctx.rotate(turn);
      ctx.drawImage(sheet,frame*frameWidth,0,frameWidth,frameHeight,-pivot.x,-pivot.y,frameWidth,frameHeight);
      ctx.restore();
      const muzzle=automatic ? info.muzzles[s.barrel ?? 0] : info.muzzle;
      const {x:mx,y:my}=inView(muzzle);
      const flashSpan=rocket ? .11 : automatic ? .067 : .095;
      if (age<flashSpan) {
        const strength=automatic ? .64*(1-.65*age/flashSpan) : clamp(1-age*7.7,.35,1);
        flash(ctx,mx,my,strength,kind,Math.floor(time*45)%4);
      }
      if (age>.058 && age<(rocket ? .48 : .32)) {
        ctx.save();
        ctx.globalAlpha*=(rocket ? .59 : .45)*(1-ease(age/(rocket ? .49 : .34)));
        dust(ctx,mx,my,age,kind);
        ctx.restore();
      }
      const ejection=age-(shotgun ? .185 : .022);
      if (recent && kind!=="rocket" && ejection>0 && ejection<.24) {
        const breech=inView(info.breech);
        shell(ctx,breech.x+ejection*177,breech.y-ejection*137+ejection*ejection*460,ejection,kind);
      }
      ctx.restore();
      return true;
    }

    function drawRocketCatch(ctx,s,camera,sheet,reach,settle) {
      const handoff=camera?.rocketPickup;
      if (!handoff?.grip || !handoff.muzzle) return false;
      const info=view.rocket;
      const {x,y}=screenOrigin(info,s,camera);
      const {muzzle,grip}=info;
      const wx=handoff.muzzle.x-handoff.grip.x,wy=handoff.muzzle.y-handoff.grip.y;
      const px=muzzle.x-grip.x,py=muzzle.y-grip.y;
      const turn=clamp(Math.atan2(wy,wx)-Math.atan2(py,px),-.49,.24);
      const size=clamp(Math.hypot(wx,wy)/Math.hypot(px,py),.78,1.10);
      const scale=mix(size,1,settle);
      const contactX=mix(162,handoff.grip.x,reach),contactY=mix(219,handoff.grip.y,reach);
      ctx.save();
      ctx.imageSmoothingEnabled=false;
      ctx.translate(mix(contactX,x+grip.x,settle),mix(contactY,y+grip.y,settle));
      ctx.rotate(turn*reach*(1-settle));
      ctx.scale(scale*mix(.84,1,settle),scale);
      ctx.drawImage(sheet,-grip.x,-grip.y);
      ctx.restore();
      return true;
    }

    function reachRocket(ctx,s,camera,extend) {
      if (!atlas) return false;
      return drawRocketCatch(ctx,s,camera,atlas.rocketReach,extend,0);
    }

    return {ready,draw,reachRocket};
  }

  globalThis.ChumaChapterWeapons={create,pickup,launcher,launcherMuzzle,rotaryMuzzle};
})();
