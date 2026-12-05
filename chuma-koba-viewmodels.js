(function () {
  "use strict";

  const width = 384, height = 216, hudTop = 188;
  const clamp = (v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v));
  const ease = v=>{ const p=clamp(v); return p*p*(3-2*p); };
  const mix = (a,b,t)=>a+(b-a)*t;
  const pt = (x,y)=>({x,y});
  const lerp = (a,b,t)=>pt(mix(a.x,b.x,t),mix(a.y,b.y,t));
  const floor = Math.round;
  const steel = ["#191723","#2d2932","#49444a","#67616a","#877b7e","#b1a095","#e1cabb"];
  const riflePoints = Object.freeze({muzzle:[2,18],grip:[109,36]});
  const rifleSize = Object.freeze([174,56]);
  const riflePickupLayout = Object.freeze({x:3,y:1,width:90,height:28,tileWidth:96,tileHeight:30});
  const barPoints = Object.freeze({hook:[10,40],grip:[82,108],cuff:[112,129],forearm:[149,164]});
  const crowbarGroundGrip = Object.freeze([.63,.285]);
  let rifleGround, rifleReady, rifleRaised, rifleWorked, sleeveArt, rifleGrips, barGround, barHeld;
  const slate = ["#171521","#272631","#353741","#484b56","#525766","#646675","#757c86"];
  const denim = ["#101623","#172239","#203047","#293d5c","#354966","#415773","#506884"];
  const pickups=new Map();

  function canvas(w,h,paint) {
    const tile=document.createElement("canvas");
    tile.width=w;
    tile.height=h;
    const brush=tile.getContext("2d",{willReadFrequently:true});
    brush.imageSmoothingEnabled=false;
    if (paint) paint(brush);
    return tile;
  }

  function polygon(ctx,color,points) {
    ctx.fillStyle=color;
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.closePath();
    ctx.fill();
  }

  function pixel(ctx,color,x,y,w=1,h=1) {
    ctx.fillStyle=color;
    ctx.fillRect(floor(x),floor(y),w,h);
  }

  function ribbon(ctx,color,points,weight) {
    ctx.strokeStyle=color;
    ctx.lineWidth=weight;
    ctx.lineJoin="round";
    ctx.lineCap="round";
    ctx.beginPath();
    ctx.moveTo(points[0].x,points[0].y);
    for (const point of points.slice(1)) ctx.lineTo(point.x,point.y);
    ctx.stroke();
  }

  function pickup(kind) {
    if (kind!=="crowbar" && kind!=="rifle") return null;
    if (pickups.has(kind)) return pickups.get(kind);
    const rifle=kind==="rifle";
    const source=rifle ? rifleGround : barGround;
    if (!source) return null;
    const {x,y,width,height,tileWidth,tileHeight}=riflePickupLayout;
    const tile=rifle ? canvas(tileWidth,tileHeight,ctx=>{
      ctx.shadowColor="#c9893e";
      ctx.shadowBlur=2;
      ctx.drawImage(source,x,y,width,height);
    }) : source;
    pickups.set(kind,tile);
    return tile;
  }

  function rifleSide() {
    return rifleGround;
  }

  function riflePickupUv(x,y) {
    const layout=riflePickupLayout;
    return [(layout.x+layout.width*x/rifleSize[0])/layout.tileWidth,
      (layout.y+layout.height*y/rifleSize[1])/layout.tileHeight];
  }

  function sourceImage(path) {
    const image=new Image();
    image.src=path;
    return image.decode().then(()=>image);
  }

  function spriteTile(source,[x,y,w,h],width,height) {
    return canvas(width,height,ctx=>{
      ctx.imageSmoothingEnabled=true;
      ctx.imageSmoothingQuality="high";
      ctx.drawImage(source,x,y,w,h,0,0,width,height);
    });
  }

  function carbinePose(sheet,rect,grip,muzzle) {
    const [x,y,w,h]=rect;
    const size=.168;
    const anchor=([px,py])=>[(px-x)*size,(py-y)*size];
    return {image:spriteTile(sheet,rect,Math.round(w*size),Math.round(h*size)),
      grip:anchor(grip),muzzle:anchor(muzzle)};
  }

  function kobaHand(source,rect,wrist,grip,blood=false,factor=.225) {
    const [sx,sy,sw,sh]=rect;
    const w=Math.round(sw*factor), h=Math.round(sh*factor);
    const registration=([x,y])=>pt((x-sx)*w/sw,(y-sy)*h/sh);
    const fist=registration(grip);
    const tile=canvas(w,h,ctx=>{
      ctx.drawImage(source,sx,sy,sw,sh,0,0,w,h);
      const pixels=ctx.getImageData(0,0,w,h);
      for (let i=0;i<pixels.data.length;i+=4) {
        const [r,g,b,a]=pixels.data.subarray(i,i+4);
        const x=i/4%w,y=Math.floor(i/4/w);
        if (a<104) pixels.data[i+3]=0;
        else if (blood && r>g*1.25 && r>b*1.24 && Math.hypot(x-fist.x,y-fist.y)<13 && (x*29+y*17)%47<5) {
          pixels.data[i]*=.72;
          pixels.data[i+1]*=.38;
          pixels.data[i+2]*=.48;
        }
      }
      ctx.putImageData(pixels,0,0);
    });
    return {image:tile,wrist:registration(wrist),grip:fist};
  }

  function sleeveTexture(sheet) {
    const source=canvas(59,50,ctx=>ctx.drawImage(sheet,125,350,210,119,0,0,59,50));
    const {width:w,height:h}=source;
    const image=source.getContext("2d").getImageData(0,0,w,h);
    return canvas(w,h,ctx=>{
      const filled=ctx.createImageData(w,h);
      for (let y=0;y<h;y++) {
        const row=y*w*4;
        let lo=0, hi=w-1;
        while (lo<hi && image.data[row+lo*4+3]<170) lo++;
        while (hi>lo && image.data[row+hi*4+3]<170) hi--;
        for (let x=0;x<w;x++) {
          const from=row+Math.round(mix(lo,hi,x/(w-1)))*4;
          const to=row+x*4;
          filled.data.set(image.data.subarray(from,from+3),to);
          filled.data[to+3]=255;
        }
      }
      ctx.putImageData(filled,0,0);
    });
  }

  function sideSleeve() {
    return canvas(54,19,ctx=>{
      ctx.beginPath();
      [[0,7],[7,4],[32,2],[49,1],[54,5],[53,15],[46,19],[15,16],[0,13]].forEach(([x,y])=>ctx.lineTo(x,y));
      ctx.closePath();
      ctx.clip();
      ctx.translate(0,19);
      ctx.rotate(-Math.PI/2);
      ctx.drawImage(sleeveArt,0,0,19,54);
    });
  }

  function band(axes,t,off) {
    const [a,b,c]=axes;
    const inner=lerp(a,b,t), outer=lerp(b,c,t);
    const center=lerp(inner,outer,t);
    const length=Math.hypot(outer.x-inner.x,outer.y-inner.y) || 1;
    const span=mix(13,36,ease(t))*(1+.11*Math.sin(t*21));
    return pt(center.x+(outer.y-inner.y)/length*off*span,center.y-(outer.x-inner.x)/length*off*span);
  }

  function fabric(ctx,axes,palette,seed,stripes=true) {
    const sections=[0,.06,.12,.19,.28,.36,.44,.53,.64,.73,.85,.96,1];
    function strip(lo,hi) {
      return sections.map(t=>band(axes,t,lo)).concat(sections.slice().reverse().map(t=>band(axes,t,hi)))
        .map(p=>[floor(p.x),floor(p.y)]);
    }
    polygon(ctx,palette[0],strip(-1.07,1.08));
    for (const [a,b,color] of [[-1,-.71,1],[-.71,-.34,2],[-.34,.14,4],[.14,.46,5],[.46,.65,4],[.65,.84,3],[.84,1,2]]) {
      polygon(ctx,palette[color],strip(a,b));
    }
    for (let i=0;i<6;i++) {
      const t=.15+i*.127;
      const a=band(axes,t,-.94), b=band(axes,t+.031,.22), c=band(axes,t+.043,.65), d=band(axes,t+.060,.94);
      ribbon(ctx,palette[i%3===0 ? 1 : 2],[a,b,c,d],i===2 ? 3 : 1.7);
      ribbon(ctx,palette[5],[band(axes,t+.05,-.27),band(axes,t+.072,.27),band(axes,t+.095,.75)],1);
    }
    for (let i=0;i<175;i++) {
      const t=((i*137+seed*19)%347)/347, e=((i*103+seed*11)%229)/229*1.85-.92;
      const at=band(axes,t,e);
      pixel(ctx,palette[2+i%4]+"70",at.x,at.y,1+(i%19===0));
    }
    if (stripes) {
      for (const offset of [-.61,-.39,-.17]) {
        const line=sections.map(t=>band(axes,Math.max(.115,t),offset));
        ribbon(ctx,palette[0],line,2.1);
        ribbon(ctx,palette[3],sections.map(t=>band(axes,Math.max(.115,t),offset+.051)),.88);
      }
      const cuff=sections.slice(0,4).map(t=>Math.min(.126,t));
      const base = cuff.map(t=>band(axes,t,-.98)).concat(cuff.slice().reverse().map(t=>band(axes,t,.98)));
      polygon(ctx,palette[1],base.map(p=>[floor(p.x),floor(p.y)]));
      for (let j=-.82;j<=.9;j+=.145) ribbon(ctx,palette[j>.35 ? 4 : 3],[band(axes,.02,j),band(axes,.118,j)],1.2);
      ribbon(ctx,palette[0],[band(axes,.014,-.94),band(axes,.014,.96)],1);
    }
  }

  function arm(hand,at,elbow,base,{scale=.83,flip=false,twist=0}={}) {
    const mirror=flip ? -1 : 1;
    const axis=pt((hand.grip.x-hand.wrist.x)*mirror,hand.grip.y-hand.wrist.y);
    const angle=Math.atan2(at.y-elbow.y,at.x-elbow.x)-Math.atan2(axis.y,axis.x)+twist;
    const c=Math.cos(angle), s=Math.sin(angle);
    const dx=-axis.x*scale,dy=-axis.y*scale;
    const wrist=pt(at.x+dx*c-dy*s,at.y+dx*s+dy*c);
    return {hand,at,axes:[wrist,lerp(wrist,elbow,.90),base],scale,mirror,angle};
  }

  function paintSleeve(ctx,pose) {
    const sections=[0,.18,.39,.61,.81,1];
    const edges=sections.map(t=>[band(pose.axes,t,-1),band(pose.axes,t,1)]);
    const outline=edges.map(edge=>edge[0]).concat(edges.map(edge=>edge[1]).reverse());
    polygon(ctx,"#101822",outline.map(({x,y})=>[Math.round(x),Math.round(y)]));

    // Bend the atlas cloth along the forearm in two affine triangles per section.
    function triangle(a,b,c,sy,ey,flipped) {
      const w=sleeveArt.width,h=ey-sy;
      const horizontal=flipped ? pt(b.x-c.x,b.y-c.y) : pt(b.x-a.x,b.y-a.y);
      const vertical=flipped ? pt(b.x-a.x,b.y-a.y) : pt(c.x-a.x,c.y-a.y);
      const origin=flipped ? pt(a.x-horizontal.x,a.y-horizontal.y) : a;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.lineTo(c.x,c.y);ctx.closePath();
      ctx.clip();
      ctx.transform(horizontal.x/w,horizontal.y/w,vertical.x/h,vertical.y/h,
        origin.x-vertical.x/h*sy,origin.y-vertical.y/h*sy);
      ctx.drawImage(sleeveArt,0,0);
      ctx.restore();
    }
    for (let i=1;i<edges.length;i++) {
      const [a,b]=edges[i-1],[c,d]=edges[i], sy=sections[i-1]*sleeveArt.height,ey=sections[i]*sleeveArt.height;
      triangle(a,b,c,sy,ey,false);
      triangle(b,d,c,sy,ey,true);
    }
  }

  function paintHand(ctx,pose) {
    const {hand,at,angle,scale,mirror}=pose;
    ctx.save();
    ctx.translate(floor(at.x),floor(at.y));
    ctx.rotate(angle);
    ctx.scale(scale*mirror,scale);
    ctx.drawImage(hand.image,-hand.grip.x,-hand.grip.y);
    ctx.restore();
  }

  function paintArm(ctx,pose,seed) {
    paintSleeve(ctx,pose,seed);
    paintHand(ctx,pose);
  }

  function localize(at,angle,scale,across=scale) {
    return (x,y)=>pt(at.x+x*Math.cos(angle)*scale-y*Math.sin(angle)*across,
      at.y+x*Math.sin(angle)*scale+y*Math.cos(angle)*across);
  }

  function transformSprite(ctx,image,at,angle,scale,px,py,across=scale) {
    ctx.save();
    ctx.translate(floor(at.x),floor(at.y));
    ctx.rotate(angle);
    ctx.scale(scale,across);
    ctx.drawImage(image,-px,-py);
    ctx.restore();
  }

  const leftBase=pt(-11,238), rightBase=pt(382,232);
  const rightElbow=pt(351,196);
  const actionIs=(s,pattern)=>pattern.test(s.action ?? "");
  const recent=(age,duration)=>Number.isFinite(age) && age>=0 && age<duration;
  const fistAction=/^(impact_fist|punch|fist|melee)$/;
  const barAction=/^(crowbar-hit|crowbar_spider_[12]|crowbar|swing|melee|hit_spider)$/;
  const ladderAction=/^(rope-grab|grab_ladder|ladder_grab)$/;
  const barPickup=/^(crowbar-pickup|pickup_crowbar|pickup)$/;
  const riflePickup=/^(rifle-pickup|pickup_rifle|pickup)$/;
  const boltAction=/rifle-bolt|reload|bolt/;

  function contactAge(s,pattern,lead,tail) {
    const cues=globalThis.ChumaKobaCues;
    const phase=cues?.phases.find(phase=>phase.id===s.id);
    const time=s.musicTime ?? (phase && Number.isFinite(s.time) ? cues.toMusic(s.time) : undefined);
    if (phase && Number.isFinite(time)) {
      for (const [markTime,,action] of phase.marks) {
        if (!pattern.test(action)) continue;
        const contact=s.id==="S06" && s.chapter?.riflePickupHit && action==="rifle-pickup"
          ? cues.branches.riflePickAt : cues.toMusic(markTime);
        const age=time-contact;
        if (age>=-lead && age<tail) return age;
      }
    }
    if (actionIs(s,pattern) && recent(s.actionAge,tail)) return s.actionAge;
    return Infinity;
  }

  function liftFromContact(s,pattern,duration) {
    const age=contactAge(s,pattern,0,duration);
    return recent(age,duration) ? age : s.equipAge;
  }

  const bobAt=(s,camera)=>{
    const time=s.musicTime ?? s.time ?? 0;
    const motion=clamp(camera.motion ?? .2,0,1.4);
    return pt(Math.sin(time*8.6)*2.65*motion,Math.abs(Math.cos(time*8.6))*3.8*motion);
  };

  function interactTarget(aim,defaultX,defaultY) {
    return pt(clamp(aim?.x ?? defaultX,83,327),clamp(aim?.y ?? defaultY,62,162));
  }

  function bare(ctx,hands,s,aim,camera) {
    const bob=bobAt(s,camera);
    const jumping=actionIs(s,/^jump/);
    const age=contactAge(s,fistAction,.55,.49);
    const wind=ease((age+.55)/.26)*(1-ease((age+.17)/.15));
    const hit=ease((age+.145)/.145)*(1-ease((age-.041)/.285));
    const jumpAge=s.actionAge ?? Infinity;
    const brace=Math.max(camera.openHands ?? 0,
      jumping ? ease(jumpAge/.13)*(1-ease((jumpAge-.29)/.28)) : 0);
    const legs=ease((camera.cabKick ?? 0)/.68);
    const target=interactTarget(aim,219,104);
    const left=pt(139-bob.x-46*brace-3*hit-32*legs,148+bob.y-19*brace+hit*6+104*legs);
    const rest=pt(244+bob.x+44*brace+19*wind+30*legs,161+bob.y+7*wind-24*brace+107*legs);
    const right=lerp(rest,target,hit);
    const leftHand=brace>.22 ? hands.open : hands.leftFist;
    paintArm(ctx,arm(leftHand,left,pt(91-33*brace,204),pt(39-32*brace,234),
      {scale:.96+.12*brace,twist:-.07+hit*.13}),3);
    const blood=s.chapter?.pilotDown;
    const throwsPunch=age>-.09 && age<.225;
    const openRight=brace>.31 && legs<.2 && wind<.20 && hit<.15 && !blood;
    const struck=throwsPunch ? (blood ? hands.bloodPunch : hands.punch)
      : openRight ? hands.open : (blood ? hands.bloodRightFist : hands.rightFist);
    paintArm(ctx,arm(struck,right,pt(307-26*hit,206-10*hit),pt(350,234),
      {scale:1.02-hit*.04,flip:openRight,twist:.04-hit*.17}),7);
  }

  function reaching(ctx,hands,s,aim,camera,age) {
    const reach=ease((age+.27)/.27);
    const target=interactTarget(camera.pickupGrip ?? aim,267,139);
    const bob=bobAt(s,camera);
    const right=lerp(pt(317+bob.x,186+bob.y),target,reach);
    const holdsRifle=s.id==="S06";
    const grip=holdsRifle ? hands.rifleGrip : hands.grip;
    const extended=holdsRifle ? hands.rifleReach : hands.reach;
    paintArm(ctx,arm(reach>.87 ? grip : extended,right,rightElbow,rightBase,
      {scale:mix(.73,.85,reach),flip:reach>.87,twist:.18*(1-reach)}),7);
  }

  function crowbar(ctx,s,aim,camera,putAway=0) {
    const age=contactAge(s,barAction,.42,.52);
    const wind=ease((age+.42)/.24)*(1-ease((age+.17)/.15));
    const strike=ease((age+.14)/.14)*(1-ease((age-.047)/.26));
    const recover=ease((age-.035)/.15)*(1-ease((age-.24)/.23));
    const bob=bobAt(s,camera);
    const equipAge=liftFromContact(s,barPickup,.49);
    const raising=recent(equipAge,.49);
    const lift=raising ? ease(equipAge/.49) : 1;
    const spin=mix(-.69,.55,lift)+wind*.94-strike*1.02-recover*.29;
    const size=mix(.65,1.14,lift)+strike*.04;
    const grip=pt(306+bob.x+wind*39-recover*24,158+bob.y+wind*4+putAway*97);
    const contact=interactTarget(aim,154,112);
    const [barX,barY]=barPoints.grip;
    const hookOffset=localize(pt(0,0),spin,size)(barPoints.hook[0]-barX,barPoints.hook[1]-barY);
    const hit=pt(contact.x-hookOffset.x,contact.y-hookOffset.y);
    const right=lerp(grip,hit,strike);
    if (raising) {
      const pickupAt=interactTarget(camera.pickupGrip ?? aim,267,139);
      const equipped=lerp(pickupAt,right,lift);
      right.x=equipped.x;
      right.y=equipped.y;
    }
    const local=localize(right,spin,size);
    const sleeve=([x,y])=>local(x-barX,y-barY);
    paintSleeve(ctx,{axes:[sleeve(barPoints.cuff),sleeve(barPoints.forearm),pt(395,245)]});
    transformSprite(ctx,barHeld,right,spin,size,barX,barY);
  }

  function heldCrowbar(source) {
    return canvas(188,199,ctx=>{
      ctx.imageSmoothingEnabled=true;
      ctx.imageSmoothingQuality="high";
      ctx.drawImage(source,0,0,188,188);
      polygon(ctx,"#3d3230",[[106,181],[119,181],[124,193],[114,198],[109,194]]);
      polygon(ctx,"#7f7068",[[112,183],[120,183],[124,193],[118,196]]);
      polygon(ctx,"#c6ad94",[[115,194],[124,191],[124,193],[118,197]]);
      const pixels=ctx.getImageData(0,0,188,199);
      const data=pixels.data;
      for (let i=0;i<data.length;i+=4) {
        const x=i/4%188,y=Math.floor(i/4/188);
        const blueCloth=data[i+2]>data[i]*1.17 && data[i+1]>data[i]*1.23;
        if (blueCloth && x+y>278) data[i+3]*=1-ease((x+y-278)/48);
      }
      ctx.putImageData(pixels,0,0);
    });
  }

  function muzzleFlash(ctx,at,age,frame) {
    const fade=1-ease(age/.091), size=(21+frame%3*3)*fade;
    if (size<2) return;
    ctx.save();
    ctx.translate(floor(at.x),floor(at.y));
    const points=[];
    for (let i=0;i<16;i++) {
      const a=i/16*Math.PI*2+.21*frame;
      const span=i%2 ? .18+(i*7%5)*.043 : .52+(i*7%9)*.055;
      points.push([floor(Math.cos(a)*size*span),floor(Math.sin(a)*size*span)]);
    }
    polygon(ctx,"#d74b1dbd",points);
    polygon(ctx,"#ff9927",points.map(([x,y])=>[floor(x*.73),floor(y*.73)]));
    polygon(ctx,"#ffda75",points.map(([x,y])=>[floor(x*.50),floor(y*.50)]));
    polygon(ctx,"#fff8c4",[[-4,0],[0,-4],[4,0],[0,5]]);
    ctx.restore();
  }

  function shell(ctx,at,age) {
    if (!recent(age,.28)) return;
    ctx.save();
    ctx.translate(floor(at.x-age*145),floor(at.y-age*113+age*age*230));
    ctx.rotate(-.64-age*13);
    polygon(ctx,"#644226",[[0,-2],[11,-2],[13,-1],[13,2],[11,3],[0,2]]);
    pixel(ctx,"#c89348",1,-1,12,3);
    pixel(ctx,"#eed28b",2,-1,8,1);
    pixel(ctx,"#493220",11,0,2,2);
    ctx.restore();
  }

  function glovedGrip(hand) {
    const image=canvas(hand.image.width,hand.image.height,ctx=>{
      ctx.drawImage(hand.image,0,0);
      const pixels=ctx.getImageData(0,0,hand.image.width,hand.image.height);
      for (let i=0;i<pixels.data.length;i+=4) {
        const [r,g,b]=pixels.data.subarray(i,i+3);
        if (r<=g*1.14 || r<=b*1.12) continue;
        const leather=7+(r*.35+g*.65)*.53;
        pixels.data[i]=leather*1.19;
        pixels.data[i+1]=leather;
        pixels.data[i+2]=leather*.76;
      }
      ctx.putImageData(pixels,0,0);
    });
    return {...hand,image};
  }

  const carbineCycleLead=.17, carbineCycleEnd=.49, carbineEquipTime=.32;

  function drawCarbinePickup(ctx,hand,pickup,readyGrip,age) {
    const turn=ease(age/carbineEquipTime);
    const grip=lerp(pickup.grip,readyGrip,turn);
    grip.y+=Math.sin(Math.PI*turn)*10;
    const length=Math.hypot(pickup.grip.x-pickup.muzzle.x,pickup.grip.y-pickup.muzzle.y);
    const [gx,gy]=riflePoints.grip, [mx,my]=riflePoints.muzzle;
    const sideBearing=Math.atan2(gy-my,gx-mx);
    const groundBearing=Math.atan2(pickup.grip.y-pickup.muzzle.y,pickup.grip.x-pickup.muzzle.x);
    const sweep=Math.atan2(Math.sin(Math.PI/2-.06-groundBearing),Math.cos(Math.PI/2-.06-groundBearing));
    const angle=groundBearing+sweep*turn-sideBearing;
    const scale=mix(clamp(length/Math.hypot(gx-mx,gy-my),.20,1.32),.62,turn);
    const forearm=arm(hand,grip,lerp(rightElbow,pt(250,203),turn),lerp(rightBase,pt(252,226),turn),
      {scale:.85,flip:true});
    paintSleeve(ctx,forearm);
    transformSprite(ctx,rifleGround,grip,angle,scale,gx,gy);
    paintHand(ctx,forearm);
  }

  function rifle(ctx,hands,s,aim,camera,lower=0) {
    const equipAge=liftFromContact(s,riflePickup,carbineEquipTime);
    const shot=s.shotAge;
    const recoil=recent(shot,.24) ? (1-ease(shot/.24))*(.78+.22*ease(shot/.036)) : 0;
    const bolt=contactAge(s,boltAction,carbineCycleLead,carbineCycleEnd);
    const lift=ease((bolt+carbineCycleLead)/.21)*(1-ease((bolt-.16)/.33));
    const raised=lift>.69;
    const worked=raised && bolt>=-.012 && bolt<.145;
    const pose=worked ? rifleWorked : raised ? rifleRaised : rifleReady;
    const [gx,gy]=pose.grip, [mx,my]=pose.muzzle;
    const bob=bobAt(s,camera);
    const target=interactTarget(aim,192,106);
    const raisedHeight=raised ? ease((lift-.65)/.35) : 0;
    const grip=pt(197+(target.x-192)*.21+bob.x+27*lift+7*recoil+48*lower,
      175+(target.y-106)*.085+bob.y-4*lift-11*raisedHeight-5*recoil+96*lower);
    const pickup=camera.riflePickup;
    if (recent(equipAge,carbineEquipTime) && pickup?.grip && pickup.muzzle) {
      drawCarbinePickup(ctx,hands.rifleGrip,pickup,grip,equipAge);
      return;
    }

    const angle=(raised ? .155 : -.15)*lift+.055*recoil;
    const scale=1+(raised ? mix(-.081,.068,raisedHeight) : .064*lift)+.038*recoil;
    const local=localize(grip,angle,scale);
    transformSprite(ctx,pose.image,grip,angle,scale,gx,gy);
    const muzzle=local(mx-gx,my-gy);
    if (recent(shot,.092)) muzzleFlash(ctx,muzzle,shot,Math.floor(shot*72));
    if (raised && recent(bolt,.23)) shell(ctx,local(-23,-53),bolt);
  }

  function boot(ctx,shoe,at,side,hook) {
    const knee=pt(at.x+side*23,mix(at.y+24,at.y+41,hook));
    fabric(ctx,[pt(at.x,at.y+9),knee,pt(at.x+side*32,248)],slate,side===1 ? 8 : 13);
    transformSprite(ctx,shoe,at,side*.19,.68,29,21);
  }

  function landingBoot(ctx,shoe,toe,side,drive) {
    if (!toe || toe.y>hudTop+8 || toe.x<0 || toe.x>width) return;
    const scale=.86+.23*drive;
    const ankle=pt(toe.x+side*3,toe.y+48*scale);
    fabric(ctx,[ankle,pt(ankle.x+side*11,ankle.y+35),pt(ankle.x+side*24,255)],
      denim,side<0 ? 2 : 5,false);
    transformSprite(ctx,shoe,toe,-side*(.09+.03*drive),scale,shoe.width*.5,2);
  }

  function harness(ctx,left,right) {
    const low=pt(mix(left.x,right.x,.5),222);
    const strap=[pt(left.x-25,left.y+31),pt(low.x-33,low.y-25),pt(low.x+34,low.y-25),pt(right.x+27,right.y+31)];
    ribbon(ctx,"#312927",strap,9);
    ribbon(ctx,"#9c7242",strap,6);
    ribbon(ctx,"#c79855",strap.map(p=>pt(p.x,p.y-2)),1);
    const x=low.x-7,y=low.y-34;
    pixel(ctx,steel[0],x,y,15,12);
    pixel(ctx,steel[5],x+1,y+1,13,2);
    pixel(ctx,steel[3],x+1,y+2,2,8);
    pixel(ctx,steel[4],x+12,y+2,2,8);
    pixel(ctx,steel[1],x+1,y+9,13,2);
    pixel(ctx,"#885f40",x+5,y+2,5,7);
  }

  function ladder(ctx,hands,shoe,s,camera,age) {
    const grip=camera.ladderGrip ?? {};
    const reach=ease((age+.29)/.29);
    const phase=s.musicTime ?? s.time ?? 0;
    const leftTarget=grip.left ?? pt(125,130+Math.sin(phase*3)*3);
    const rightTarget=grip.right ?? pt(259,130+Math.sin(phase*3)*3);
    const step=ease((age-.15)/.39);
    const leftFoot=grip.leftFoot ?? pt(150,160);
    const rightFoot=grip.rightFoot ?? pt(238,176);
    if (step>.03) {
      if (s.weapon==="rifle") {
        ribbon(ctx,"#715436",[pt(348,153),pt(371,172),pt(385,209)],5);
        transformSprite(ctx,rifleGround,pt(362,123),1.41,.63,...riflePoints.muzzle);
      }
      boot(ctx,shoe,lerp(pt(111,245),leftFoot,step),-1,step);
      boot(ctx,shoe,lerp(pt(286,263),rightFoot,step*.86),1,step);
      harness(ctx,leftFoot,rightFoot);
    }
    if (camera.kobaPose==="ladderFeet") return;
    const left=lerp(pt(67,193),leftTarget,reach);
    const right=lerp(pt(317,199),rightTarget,reach);
    const leftHand=reach>.84 ? hands.grip : hands.open;
    const rightHand=reach>.84 ? hands.grip : hands.reach;
    paintArm(ctx,arm(leftHand,left,pt(left.x-25,left.y+44),leftBase,{scale:reach>.84 ? 1.17 : .86,twist:.08}),3);
    paintArm(ctx,arm(rightHand,right,pt(right.x+26,right.y+40),rightBase,
      {scale:reach>.84 ? 1.17 : .86,flip:reach>.84,twist:-.08}),7);
  }

  function create() {
    let hands,shoe,landingBoots;
    const ready=Promise.all([
      sourceImage("assets/chuma-koba-hands.png"),
      sourceImage("assets/chuma-koba-poses.png"),
      sourceImage("assets/chuma-koba-carbine-ground.png"),
      sourceImage("assets/chuma-koba-bare-fists.png"),
      sourceImage("assets/chuma-koba-punch-away.png"),
      sourceImage("assets/chuma-koba-landing-boots.png"),
      sourceImage("assets/chuma-crowbar-ground.png"),
      sourceImage("assets/chuma-crowbar-held.png"),
      sourceImage("assets/chuma-koba-carbine-poses.png"),
      sourceImage("assets/chuma-koba-carbine-worked.png"),
    ]).then(([handSheet,koba,worldRifle,fists,punchSheet,boots,groundBar,heldBar,poses,worked])=>{
      const grip=[[651,78,217,282],[726,299],[793,197]];
      const left=[[206,171,397,385],[350,436],[447,282]];
      const right=[[880,181,445,407],[1134,424],[1011,294]];
      const punch=[[165,102,614,568],[574,464],[250,199]];
      hands={
        open:kobaHand(handSheet,[118,592,296,272],[190,803],[263,711]),
        reach:kobaHand(handSheet,[640,587,302,277],[715,801],[842,703]),
        leftFist:kobaHand(fists,...left,false,.147),
        rightFist:kobaHand(fists,...right,false,.147),
        punch:kobaHand(punchSheet,...punch,false,.097),
        bloodRightFist:kobaHand(fists,...right,true,.147),
        bloodPunch:kobaHand(punchSheet,...punch,true,.097),
        grip:kobaHand(handSheet,...grip),
        bloodGrip:kobaHand(handSheet,...grip,true),
      };
      sleeveArt=sleeveTexture(handSheet);
      hands.rifleGrip=glovedGrip(hands.grip);
      hands.rifleReach=glovedGrip(hands.reach);
      rifleGround=spriteTile(worldRifle,[126,64,1865,606],...rifleSize);
      rifleReady=carbinePose(poses,[0,253,872,588],[484,702],[459,308]);
      rifleRaised=carbinePose(poses,[936,0,934,841],[1480,627],[1329,81]);
      rifleWorked=carbinePose(worked,[936,0,934,841],[1480,627],[1329,81]);
      barGround=canvas(150,31,ctx=>{
        ctx.imageSmoothingEnabled=true;
        ctx.imageSmoothingQuality="high";
        ctx.drawImage(groundBar,34,186,2102,425,0,0,150,31);
      });
      barHeld=heldCrowbar(heldBar);
      rifleGrips={sleeve:sideSleeve(),
        support:glovedGrip(kobaHand(handSheet,[1174,112,239,195],[1265,302],[1317,188])).image,
        rear:glovedGrip(kobaHand(handSheet,[657,81,205,224],[726,299],[793,197])).image};
      shoe=canvas(59,47,ctx=>ctx.drawImage(koba,153,455,59,47,0,0,59,47));
      landingBoots=[311,1037].map(x=>canvas(34,66,ctx=>{
        ctx.imageSmoothingEnabled=true;
        ctx.drawImage(boots,x,100,410,787,0,0,34,66);
      }));
    });

    function draw(ctx,s,aim,camera={}) {
      const {weapon,chapter={}}=s;
      if (!["hands","crowbar","rifle"].includes(weapon)) return false;
      if (camera.external || camera.kobaPose==="hidden") return true;
      if (!hands) return false;
      const grabAge=contactAge(s,ladderAction,.29,.88);
      const operating=weapon==="rifle" && (recent(s.shotAge,.24)
        || Number.isFinite(contactAge(s,boltAction,carbineCycleLead,carbineCycleEnd)));
      const pickupAge=weapon==="hands" ? contactAge(s,barPickup,.32,.30)
        : weapon==="crowbar" ? contactAge(s,riflePickup,.44,.30) : Infinity;
      ctx.save();
      ctx.imageSmoothingEnabled=false;
      ctx.beginPath();
      ctx.rect(0,0,width,Math.min(height,hudTop));
      ctx.clip();
      camera.cabFeet?.forEach((toe,index)=>landingBoot(ctx,landingBoots[index],toe,index*2-1,camera.cabKick ?? 0));
      if (!operating && ["ladder","ladderFeet"].includes(camera.kobaPose)) {
        ladder(ctx,hands,shoe,s,camera,grabAge);
      } else if (Number.isFinite(pickupAge) && pickupAge>=-.29) {
        reaching(ctx,hands,s,aim,camera,pickupAge);
      } else if (weapon==="crowbar") {
        crowbar(ctx,s,aim,camera,Number.isFinite(pickupAge) ? ease((pickupAge+.44)/.15) : 0);
      } else if (weapon==="rifle") {
        const lower=camera.rifleRaise!==undefined ? .97*(1-camera.rifleRaise)
          : camera.kobaPose==="slung" ? 1.2 : camera.kobaPose==="lowered" ? .68 : 0;
        if (chapter.ladderGrabbed && lower>0) {
          const grip=camera.ladderGrip ?? {};
          const support=grip.leftFoot ?? pt(100,166);
          boot(ctx,shoe,support,-1,.86);
          harness(ctx,support,grip.rightFoot ?? pt(233,170));
        }
        rifle(ctx,hands,s,aim,camera,lower);
      } else {
        bare(ctx,hands,s,aim,camera);
      }
      ctx.restore();
      return true;
    }

    return {ready,draw,icon:weapon=>weapon==="hands" ? hands?.rightFist?.image : pickup(weapon)};
  }

  globalThis.ChumaKobaViewmodels=Object.freeze({
    create,pickup,crowbarGroundGrip,riflePoints,riflePickupUv,rifleSide,rifleGrips:()=>rifleGrips,
  });
})();
