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
  const walnut = ["#241b21","#382620","#523329","#694331","#8d5c3c","#ad7550","#d19c6e"];
  const teal = ["#0b1722","#0e2b3d","#104558","#125e77","#1c7997","#2f99b5","#51afbe"];
  const slate = ["#171521","#272631","#353741","#484b56","#525766","#646675","#757c86"];
  const props=new Map(), pickups=new Map();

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

  function texture(ctx,points,palette,area,count,seed) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.closePath();
    ctx.clip();
    let value=seed;
    const rand = ()=>{
      value=(Math.imul(value,1664525)+1013904223)|0;
      return (value>>>0)/4294967296;
    };
    const [x,y,w,h]=area;
    for (let i=0;i<count;i++) {
      const shade=rand();
      pixel(ctx,palette[Math.min(palette.length-1,Math.floor(shade*palette.length))],x+rand()*w,y+rand()*h,
        1+(i%7===0),1+(i%17===0));
    }
    ctx.restore();
  }

  function crowbarImage() {
    if (props.has("crowbar")) return props.get("crowbar");
    const tile=canvas(180,45,ctx=>{
      const edge=[[2,36],[6,24],[13,13],[25,8],[40,9],[51,15],[61,18],[164,24],[177,29],
        [178,36],[169,39],[51,33],[43,28],[35,22],[27,21],[20,25],[12,37],[7,40],[8,34]];
      const inner=[[6,32],[11,22],[18,14],[29,11],[43,13],[56,20],[166,27],
        [173,31],[170,35],[55,30],[45,26],[37,20],[27,18],[19,22]];
      polygon(ctx,steel[0],edge);
      polygon(ctx,steel[2],inner);
      polygon(ctx,"#684b43",[[17,15],[28,11],[41,12],[53,18],[66,20],[163,26],[173,30],
        [173,32],[61,25],[51,22],[40,17],[28,15],[18,18],[8,33],[11,23]]);
      polygon(ctx,steel[4],[[7,29],[12,19],[22,12],[30,11],[43,13],[55,18],[67,20],
        [164,26],[170,29],[158,28],[57,22],[45,18],[33,14],[23,14],[14,20]]);
      polygon(ctx,steel[5],[[3,35],[8,27],[14,20],[17,20],[11,30],[8,34],[8,30]]);
      polygon(ctx,"#a18c7c",[[154,27],[167,27],[175,31],[175,34],[165,34],[166,31]]);
      polygon(ctx,steel[1],[[52,27],[66,27],[129,30],[174,34],[170,37],[123,35],[56,32]]);
      texture(ctx,inner,["#3f3335","#825850","#63423c","#886959","#988175","#50424a"],[3,10,170,26],360,709);
      for (const [x,y,w,h] of [[15,18,4,1],[27,12,8,1],[44,15,4,1],[60,21,6,1],[85,22,10,1],
        [102,24,3,1],[131,26,6,1],[155,27,6,1],[170,31,5,1]]) {
        pixel(ctx,steel[6],x,y,w,h);
      }
    });
    props.set("crowbar",tile);
    return tile;
  }

  function rifleImage(stage=0) {
    const key="rifle"+stage;
    if (props.has(key)) return props.get(key);
    const tile=canvas(174,62,ctx=>{
      const stock=[[19,25],[37,22],[62,21],[90,18],[109,16],[124,19],[137,17],[171,14],[174,15],
        [174,50],[165,51],[144,47],[130,43],[120,44],[112,52],[98,49],[89,39],[63,36],[35,32],[18,30]];
      const woodFace=[[23,23],[63,21],[87,19],[108,17],[119,20],[137,18],[171,16],[173,34],
        [168,42],[145,40],[121,36],[105,37],[83,31],[43,29],[24,27]];
      polygon(ctx,walnut[0],stock);
      polygon(ctx,walnut[2],stock.slice(0,14).concat([[144,45],[117,41],[92,36],[31,30]]));
      polygon(ctx,walnut[4],woodFace);
      polygon(ctx,walnut[3],[[21,28],[46,27],[65,29],[85,28],[103,29],[123,28],[152,28],[173,30],
        [173,41],[163,44],[138,40],[111,37],[100,39],[81,33],[42,32],[22,30]]);
      polygon(ctx,walnut[5],[[22,24],[41,22],[64,22],[90,19],[108,17],[122,20],[147,18],[171,15],
        [173,21],[148,22],[124,24],[103,22],[87,23],[53,24],[29,26]]);
      texture(ctx,woodFace,[walnut[2],walnut[3],walnut[4],walnut[5],"#b87a50"],[18,16,155,28],870,6811);
      for (const [start,y,end] of [[28,27,64],[49,23,85],[61,29,116],[92,33,119],[133,35,162],[143,39,171],[130,26,164]]) {
        ribbon(ctx,"#4f2e2398",[pt(start,y),pt((start+end)/2,y-1),pt(end,y-1)],1);
        ribbon(ctx,"#d4a36a93",[pt(start+4,y+1),pt((start+end)/2,y),pt(end-2,y)],1);
      }
      polygon(ctx,steel[0],[[0,24],[36,21],[59,20],[78,17],[103,15],[121,11],[136,13],[144,21],[144,29],
        [136,36],[122,37],[115,32],[91,28],[62,27],[37,27],[0,28]]);
      polygon(ctx,steel[2],[[1,24],[31,22],[61,20],[79,17],[106,15],[122,12],[135,14],[142,21],
        [143,28],[135,33],[120,32],[114,29],[88,25],[63,25],[31,26],[1,27]]);
      polygon(ctx,steel[3],[[1,24],[56,20],[77,18],[97,15],[120,13],[130,14],[136,17],[120,18],
        [103,19],[89,20],[63,22],[30,24],[1,26]]);
      polygon(ctx,steel[5],[[2,24],[35,22],[60,20],[83,18],[88,18],[84,20],[69,22],[34,23],[2,25]]);
      polygon(ctx,steel[1],[[60,23],[89,21],[115,20],[133,18],[141,21],[142,25],[136,30],[120,29],[113,27],[92,24],[62,25]]);
      for (const [x,top,w] of [[3,21,4],[32,19,4],[60,17,5],[81,15,6],[114,11,5]]) {
        polygon(ctx,steel[2],[[x,top],[x+w,top-1],[x+w,top+9],[x,top+11]]);
        pixel(ctx,steel[5],x,top+1,w,1);
        pixel(ctx,steel[0],x+w-1,top+4,2,6);
      }
      polygon(ctx,steel[0],[[0,22],[2,20],[4,21],[5,26],[3,30],[0,28]]);
      polygon(ctx,steel[4],[[1,22],[2,21],[3,22],[3,27],[2,29],[1,28]]);
      pixel(ctx,steel[0],1,24,2,2);
      polygon(ctx,steel[0],[[5,23],[5,15],[7,13],[11,13],[13,17],[13,22],[11,22],[11,17],[8,16],[7,18],[7,23]]);
      pixel(ctx,steel[5],7,14,4,1);
      polygon(ctx,steel[4],[[75,18],[78,12],[84,12],[86,15],[92,15],[94,18],[92,20],[84,19],[82,16],[80,18]]);
      pixel(ctx,steel[0],82,13,3,4);
      pixel(ctx,steel[6],76,14,2,1);
      polygon(ctx,steel[0],[[112,36],[124,37],[132,40],[132,47],[128,52],[121,54],[114,51],[109,47],[109,41]]);
      polygon(ctx,steel[5],[[112,41],[115,38],[123,39],[129,42],[130,46],[127,49],[121,51],[115,49],[112,46]]);
      polygon(ctx,walnut[1],[[114,41],[122,40],[128,42],[128,46],[124,49],[118,49],[114,46]]);
      polygon(ctx,steel[4],[[123,40],[124,44],[119,47],[117,46],[121,44],[121,40]]);
      polygon(ctx,steel[3],[[168,14],[173,14],[174,16],[174,49],[170,50],[171,33]]);
      for (let i=0;i<8;i++) pixel(ctx,steel[1],172,18+i*4,2);
      const breech=[[86,17],[108,16],[122,14],[132,17],[133,24],[128,26],[110,26],[91,25]];
      polygon(ctx,steel[4],breech);
      texture(ctx,breech,[steel[1],steel[2],steel[3],steel[4],steel[5]],[86,14,48,13],160,1497);
      polygon(ctx,steel[0],[[95,18],[107,16],[123,16],[128,18],[128,23],[122,24],[106,23],[94,22]]);
      const travel=[0,5,13,10,3][stage] ?? 0;
      polygon(ctx,steel[3],[[94+travel,19],[116+travel*.65,17],[125+travel*.52,18],
        [125+travel*.52,22],[115+travel*.65,23],[94+travel,22]]);
      pixel(ctx,steel[5],98+travel,19,19-travel*.5,1);
      const bx=119+travel*.92, by=[30,34,41,38,33][stage] ?? 30;
      ribbon(ctx,steel[0],[pt(bx,24),pt(bx+1,by-3),pt(bx+7,by)],6);
      ribbon(ctx,steel[4],[pt(bx,24),pt(bx+1,by-3),pt(bx+7,by)],3);
      pixel(ctx,steel[1],bx+5,by-2,7,5);
      pixel(ctx,steel[5],bx+6,by-2,4,2);
      pixel(ctx,steel[6],bx+7,by-2,2);
    });
    props.set(key,tile);
    return tile;
  }

  function pickup(kind) {
    if (kind!=="crowbar" && kind!=="rifle") return null;
    if (pickups.has(kind)) return pickups.get(kind);
    const rifle=kind==="rifle";
    const source=rifle ? rifleImage() : crowbarImage();
    const tile=rifle ? canvas(96,30,ctx=>{
      ctx.shadowColor="#c9893e";
      ctx.shadowBlur=2;
      ctx.drawImage(source,0,9,174,48,3,2,90,25);
    }) : canvas(88,31,ctx=>{
      ctx.shadowColor="#e9a23c";
      ctx.shadowBlur=3;
      ctx.translate(4,21);
      ctx.rotate(-.15);
      const scale=79/source.width;
      ctx.drawImage(source,0,-12,79,floor(source.height*scale));
    });
    pickups.set(kind,tile);
    return tile;
  }

  function sourceImage(path) {
    const image=new Image();
    image.src=path;
    return image.decode().then(()=>image);
  }

  function bareHand(sheet,index,wrist,grip) {
    const w=210,h=176;
    const tile=canvas(w,h,ctx=>{
      ctx.drawImage(sheet,index%3*w,Math.floor(index/3)*h,w,h,0,0,w,h);
      const {data}=ctx.getImageData(0,0,w,h);
      const skin=ctx.createImageData(w,h);
      for (let i=0;i<data.length;i+=4) {
        const [r,g,b,a]=data.subarray(i,i+4);
        if (!a || !(g>r*1.075+2 && g>b*1.088+2)) continue;
        const light=g*.77+r*.16+b*.07;
        skin.data[i]=clamp(light*1.25+32,0,251);
        skin.data[i+1]=clamp(light*.92+12,0,221);
        skin.data[i+2]=clamp(light*.72+11,0,180);
        skin.data[i+3]=a;
      }
      ctx.putImageData(skin,0,0);
    });
    return {image:tile,wrist:pt(...wrist),grip:pt(...grip)};
  }

  function kobaHand(source,rect,wrist,grip,blood=false) {
    const [sx,sy,w,h]=rect;
    const tile=canvas(w,h,ctx=>{
      ctx.drawImage(source,sx,sy,w,h,0,0,w,h);
      const pixels=ctx.getImageData(0,0,w,h);
      for (let i=0;i<pixels.data.length;i+=4) {
        const [r,g,b,a]=pixels.data.subarray(i,i+4);
        const x=i/4%w,y=Math.floor(i/4/w);
        if (a<104 || r<g*1.055+3 || r<b*1.08+4) {
          pixels.data[i+3]=0;
        } else if (blood && Math.hypot(x-grip[0],y-grip[1]+4)<13 && (x*29+y*17)%47<6) {
          pixels.data[i]*=.72;
          pixels.data[i+1]*=.38;
          pixels.data[i+2]*=.48;
        }
      }
      ctx.putImageData(pixels,0,0);
    });
    return {image:tile,wrist:pt(...wrist),grip:pt(...grip)};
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

  function paintSleeve(ctx,pose,seed=5) {
    fabric(ctx,pose.axes,teal,seed);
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
  const leftElbow=pt(47,199), rightElbow=pt(351,196);
  const actionIs=(s,pattern)=>pattern.test(s.action ?? "");
  const recent=(age,duration)=>Number.isFinite(age) && age>=0 && age<duration;
  const fistAction=/^(cockpit-impact|impact_fist|punch|fist|melee)$/;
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
        const age=time-cues.toMusic(markTime);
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
    const hit=ease((age+.16)/.158)*(1-ease((age-.065)/.31));
    const jumpAge=s.actionAge ?? Infinity;
    const brace=jumping ? ease(jumpAge/.13)*(1-ease((jumpAge-.29)/.28)) : hit*.45;
    const target=interactTarget(aim,219,104);
    const left=pt(69-bob.x-12*brace,145+bob.y-15*brace);
    const rest=pt(318+bob.x+26*wind,149+bob.y+15*wind-21*brace);
    const right=lerp(rest,target,hit);
    const leftHand=brace>.11 ? hands.open : hands.fist;
    paintArm(ctx,arm(leftHand,left,leftElbow,leftBase,{scale:brace>.11 ? .80 : 1.05,twist:-.14,flip:brace<=.11}),3);
    const struck=s.chapter?.pilotDown ? hands.bloodFist : hands.fist;
    paintArm(ctx,arm(struck,right,pt(351-50*hit,198-20*hit),rightBase,
      {scale:1.04+hit*.32,flip:true,twist:.09-hit*.26}),7);
  }

  function reaching(ctx,hands,s,aim,camera,age) {
    const reach=ease((age+.27)/.27);
    const target=interactTarget(camera.pickupGrip ?? aim,267,139);
    const bob=bobAt(s,camera);
    const left=pt(70-bob.x,155+bob.y);
    const right=lerp(pt(317+bob.x,186+bob.y),target,reach);
    paintArm(ctx,arm(hands.open,left,leftElbow,leftBase,{scale:.71,twist:-.13}),3);
    paintArm(ctx,arm(reach>.87 ? hands.grip : hands.reach,right,rightElbow,rightBase,
      {scale:mix(.73,.85,reach),flip:reach>.87,twist:.18*(1-reach)}),7);
  }

  function crowbar(ctx,hands,s,aim,camera,putAway=0) {
    const age=contactAge(s,barAction,.35,.50);
    const wind=ease((age+.35)/.19)*(1-ease((age+.14)/.13));
    const strike=ease((age+.145)/.144)*(1-ease((age-.055)/.28));
    const recover=ease((age-.025)/.17)*(1-ease((age-.24)/.208));
    const bob=bobAt(s,camera);
    const equipAge=liftFromContact(s,barPickup,.44);
    const raising=recent(equipAge,.44);
    const lift=raising ? ease(equipAge/.44) : 1;
    const spin=mix(.47,.94,lift)+wind*.91-strike*.40-recover*.16;
    const size=mix(.70,.92,lift)+strike*.06;
    const grip=pt(322+bob.x+wind*29-recover*38,178+bob.y+wind*6+putAway*90);
    const contact=interactTarget(aim,154,112);
    const hookOffset=localize(pt(0,0),spin,size)(-98,-11);
    const hit=pt(contact.x-hookOffset.x,contact.y-hookOffset.y);
    const right=lerp(grip,hit,strike);
    if (raising) {
      const pickupAt=interactTarget(camera.pickupGrip ?? aim,267,139);
      const equipped=lerp(pickupAt,right,lift);
      right.x=equipped.x;
      right.y=equipped.y;
    }
    const left=pt(74-bob.x+wind*7,153+bob.y+putAway*42+strike*14);
    paintArm(ctx,arm(hands.open,left,leftElbow,leftBase,{scale:.77,twist:-.20}),3);
    const holding=arm(s.chapter?.pilotDown ? hands.bloodGrip : hands.grip,right,pt(361-strike*42,202-strike*4),rightBase,
      {scale:1.08+strike*.15,flip:true,twist:.13-strike*.34});
    paintSleeve(ctx,holding,7);
    transformSprite(ctx,crowbarImage(),right,spin,size,110,28);
    paintHand(ctx,holding);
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
    ctx.translate(floor(at.x+age*145),floor(at.y-age*113+age*age*230));
    ctx.rotate(-.64+age*13);
    polygon(ctx,"#644226",[[0,-2],[11,-2],[13,-1],[13,2],[11,3],[0,2]]);
    pixel(ctx,"#c89348",1,-1,12,3);
    pixel(ctx,"#eed28b",2,-1,8,1);
    pixel(ctx,"#493220",11,0,2,2);
    ctx.restore();
  }

  function rifle(ctx,hands,s,aim,camera,lower=0) {
    const bob=bobAt(s,camera);
    const shot=recent(s.shotAge,.81) ? s.shotAge : Infinity;
    const recoil=recent(shot,.22) ? (1-ease(shot/.22))*(.67+.33*ease(shot/.035)) : 0;
    const bolt=contactAge(s,boltAction,.075,.68);
    const cycle=Number.isFinite(bolt) ? bolt+.115 : /^S\d\d$/.test(s.id ?? "") ? Infinity : shot;
    const operating=recent(cycle,.67) && cycle>.105;
    const worked=operating ? ease((cycle-.105)/.128)*(1-ease((cycle-.45)/.17)) : 0;
    const stage=worked<.08 ? 0 : cycle<.192 ? 1 : cycle<.37 ? 2 : cycle<.48 ? 3 : 4;
    const traveling=[0,5,13,10,3][stage];
    const sights=camera.kobaPose==="sights" || s.id==="S07" && s.progress<.19;
    const rifleAim=interactTarget(aim,192,103);
    const equipAge=liftFromContact(s,riflePickup,.57);
    const rise=recent(equipAge,.57) ? 1-ease(equipAge/.57) : 0;
    const idle=sights ? pt(rifleAim.x,clamp(rifleAim.y+5,67,140)) : pt(214+(rifleAim.x-192)*.38,109+(rifleAim.y-103)*.28);
    const pickup=camera.riflePickup;
    let pickupAngle=.28,pickupSize=.70,pickupDepth=.68;
    if (rise && pickup?.muzzle && pickup.stock && pickup.grip) {
      const dx=pickup.stock.x-pickup.muzzle.x,dy=pickup.stock.y-pickup.muzzle.y;
      pickupAngle=Math.atan2(dy,dx);
      pickupSize=clamp(Math.hypot(dx,dy)/173,.57,1.42);
      const gx=pickup.grip.x-pickup.muzzle.x,gy=pickup.grip.y-pickup.muzzle.y;
      pickupDepth=clamp((gy*Math.cos(pickupAngle)-gx*Math.sin(pickupAngle))/16,.42,1.42);
    }
    let angle=mix(sights ? 1.47 : .59,pickupAngle,rise)-.12*recoil+.095*worked;
    const size=mix(sights ? .49 : .75,pickupSize,rise);
    const across=mix(sights ? 1.20 : 1.04,pickupDepth,rise);
    const target=interactTarget(camera.pickupGrip ?? aim,267,139);
    const offset=localize(pt(0,0),angle,size,across)(142,16);
    const muzzle=lerp(idle,pt(target.x-offset.x,target.y-offset.y),rise);
    muzzle.x+=bob.x+recoil*9-worked*18+lower*31;
    muzzle.y+=bob.y-recoil*11-worked*6+lower*84;
    angle-=.06*lower;
    const local=localize(muzzle,angle,size,across);
    const support=lerp(local(68,10),pt(70-bob.x,155+bob.y),rise), hold=local(142,16);
    const boltKnob=local(125+traveling*.93,[4,8,15,12,7][stage]);
    const right=lerp(hold,boltKnob,worked);
    const leftPose=arm(hands.support,support,pt(146,198),pt(104,238),{scale:.83,twist:-.26});
    const rightPose=arm(s.chapter?.pilotDown ? hands.bloodGrip : hands.grip,right,sights ? pt(247,192) : pt(352,205),
      sights ? pt(276,231) : rightBase,
      {scale:1.03,flip:true,twist:.25+worked*.18});
    paintSleeve(ctx,leftPose,3);
    paintSleeve(ctx,rightPose,7);
    transformSprite(ctx,rifleImage(stage),muzzle,angle,size,1,26,across);
    paintHand(ctx,leftPose);
    paintHand(ctx,rightPose);
    if (recent(shot,.092)) muzzleFlash(ctx,muzzle,shot,Math.round((s.musicTime??s.time??0)*60)%4);
    if (cycle>.224 && cycle<.52) shell(ctx,local(108,-4),cycle-.224);
  }

  function boot(ctx,shoe,at,side,hook) {
    const knee=pt(at.x+side*23,mix(at.y+24,at.y+41,hook));
    fabric(ctx,[pt(at.x,at.y+9),knee,pt(at.x+side*32,248)],slate,side===1 ? 8 : 13);
    transformSprite(ctx,shoe,at,side*.19,.68,29,21);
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
        transformSprite(ctx,rifleImage(),pt(362,123),1.41,.63,1,26);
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
    let hands,shoe;
    const ready=Promise.all([
      sourceImage("assets/chuma-opening-hands.png"),
      sourceImage("assets/chuma-koba-poses.png"),
      sourceImage("assets/chuma-koba-action-poses.png"),
    ]).then(([handSheet,koba,actions])=>{
      hands={
        open:bareHand(handSheet,3,[73,89],[82,63]),
        reach:bareHand(handSheet,5,[127,92],[128,67]),
        fist:kobaHand(actions,[183,515,45,47],[18,39],[22,21]),
        grip:kobaHand(actions,[345,621,42,49],[23,41],[20,23]),
        support:kobaHand(actions,[106,95,65,43],[55,26],[28,22]),
        bloodFist:kobaHand(actions,[183,515,45,47],[18,39],[22,21],true),
        bloodGrip:kobaHand(actions,[345,621,42,49],[23,41],[20,23],true),
      };
      shoe=canvas(59,47,ctx=>ctx.drawImage(koba,153,455,59,47,0,0,59,47));
    });

    function draw(ctx,s,aim,camera={}) {
      const {weapon,chapter={}}=s;
      if (!["hands","crowbar","rifle"].includes(weapon)) return false;
      if (camera.external || camera.kobaPose==="hidden") return true;
      if (!hands) return false;
      const grabAge=contactAge(s,ladderAction,.29,.88);
      const operating=weapon==="rifle" && (recent(s.shotAge,.24) || Number.isFinite(contactAge(s,boltAction,.075,.68)));
      const pickupAge=weapon==="hands" ? contactAge(s,barPickup,.32,.30)
        : weapon==="crowbar" ? contactAge(s,riflePickup,.44,.30) : Infinity;
      ctx.save();
      ctx.imageSmoothingEnabled=false;
      ctx.beginPath();
      ctx.rect(0,0,width,Math.min(height,hudTop));
      ctx.clip();
      if(camera.bladeFoot) boot(ctx,shoe,camera.bladeFoot,-1,.38);
      if (!operating && (Number.isFinite(grabAge) || ["ladder","ladderFeet"].includes(camera.kobaPose))) {
        ladder(ctx,hands,shoe,s,camera,grabAge);
      } else if (Number.isFinite(pickupAge) && pickupAge>=-.29) {
        reaching(ctx,hands,s,aim,camera,pickupAge);
      } else if (weapon==="crowbar") {
        crowbar(ctx,hands,s,aim,camera,Number.isFinite(pickupAge) ? ease((pickupAge+.44)/.15) : 0);
      } else if (weapon==="rifle") {
        const lower=camera.kobaPose==="slung" ? 1.2 : camera.kobaPose==="lowered" ? .68 : 0;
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

    return {ready,draw,icon:weapon=>weapon==="hands" ? hands?.fist?.image : pickup(weapon)};
  }

  globalThis.ChumaKobaViewmodels=Object.freeze({create,pickup});
})();
