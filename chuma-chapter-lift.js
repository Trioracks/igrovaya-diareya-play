(function () {
  "use strict";

  const center=136, threshold=4.2, landing=6.4;
  const width=2.46, depth=2.24, ceiling=2.56;
  const clamp = value => Math.max(0, Math.min(1, value));
  const ease = value => {
    const t=clamp(value);
    return t*t*(3-2*t);
  };
  const mix = (a,b,t) => a+(b-a)*t;
  const glyphs = new Map();
  const maxOpening=.70, jamOpening=.118;
  const segments = [
    [1,0,4,1], [5,1,1,3], [5,5,1,3], [1,8,4,1], [0,5,1,3], [0,1,1,3], [1,4,4,1],
  ];
  const digits = ["012345","12","01346","01236","1256","02356","023456"];

  function doorTravel(age,side) {
    const {stall,open}=globalThis.ChumaPerfect.doorTiming;
    if (!Number.isFinite(age)) return jamOpening;
    const delay=side<0 ? 0 : .065;
    const first=ease((age-stall-delay)/.16);
    const release=ease((age-stall-.17-delay*.55)/(open-stall-.17-delay*.55));
    return jamOpening+.11*first+(maxOpening-jamOpening-.11)*release;
  }

  function exitTravel(age,open) {
    const timing=globalThis.ChumaPerfect.doorTiming;
    return open ? ease((age-timing.startWalk)/(timing.exit-timing.startWalk)) : 0;
  }

  function box(out,x,y,z,w,h,d,material,shade=1,shape={}) {
    out.push({x,y,z,w,h,d,material,shade,...shape});
  }

  function face(out,points,material,shade=1) {
    out.push({points,material,shade});
  }

  function sprite(out,image,x,y,z,width,height,options={}) {
    out.push({image,x,y,z,width,height,...options});
  }

  function look(camera, target, weight=1) {
    const dx = target.x-camera.x, dy = target.y-camera.y, dz = target.z-camera.z;
    const yaw = Math.atan2(dx,dz);
    const delta = Math.atan2(Math.sin(yaw-camera.yaw),Math.cos(yaw-camera.yaw));
    camera.yaw += delta*weight;
    camera.pitch = mix(camera.pitch,Math.atan2(dy,Math.hypot(dx,dz)),weight);
  }

  function numberImage(number,lit,alarm) {
    const key=number + (alarm ? ":alarm" : lit ? ":on" : "");
    if (glyphs.has(key)) return glyphs.get(key);
    const tile=document.createElement("canvas");
    tile.width=10; tile.height=13;
    const ctx=tile.getContext("2d");
    ctx.fillStyle=alarm ? "#ff5832" : lit ? "#84f942" : "#c6b197";
    for (const index of digits[number]) {
      const [x,y,w,h]=segments[Number(index)];
      ctx.fillRect(x+2,y+2,w,h);
    }
    glyphs.set(key,tile);
    return tile;
  }

  function buttonNumber(number,lit) {
    const key="button-"+number+(lit ? "-lit" : "");
    if (glyphs.has(key)) return glyphs.get(key);
    const tile=document.createElement("canvas");
    tile.width=3; tile.height=5;
    const ctx=tile.getContext("2d");
    const rows=[[2,6,2,2,7],[7,1,7,4,7],[7,1,7,1,7],[5,5,7,1,1],[7,4,7,1,7],[7,4,7,5,7]];
    ctx.fillStyle=lit ? "#241509" : "#f1d8b7";
    rows[number-1].forEach((bits,y)=>{
      for (let x=0;x<3;x++) if (bits & (4>>x)) ctx.fillRect(x,y,1,1);
    });
    glyphs.set(key,tile);
    return tile;
  }

  function panel(add, subjects, y, state, alert) {
    add(.767,.74,2.123,.356,.94,.055,"dark",.91);
    add(.782,.756,2.102,.326,.909,.033,"cabSteel",1.34);
    add(.804,1.47,2.095,.272,.151,.018,"dark",.58);
    for (let floor=1; floor<=6; floor++) {
      const col=(floor-1)%2, row=Math.floor((floor-1)/2);
      const x=.826+.143*col, h=.889+.165*row, lit=state.selectedFloor===floor;
      add(x-.013,h-.01,2.095,.115,.119,.024,"dark");
      add(x,h,2.081,.090,.096,.018,lit ? "liftLamp" : "cabSteel",lit ? 1.10 : 1.48);
      sprite(subjects,buttonNumber(floor,lit),center+x+.045,y+h+.017,threshold-depth+2.075,
        .050,.062,{sideX:1,sideZ:0,shade:1.15});
    }
    add(-.344,2.205,2.154,.688,.272,.089,"cabSteel",1.46);
    add(-.308,2.232,2.130,.616,.219,.034,"dark",.40);
    sprite(subjects,numberImage(state.floor,true,alert),center,y+2.239,threshold-depth+2.123,
      .189,.207,{sideX:1,sideZ:0,shade:alert ? 1.12 : 1.45});
  }

  const hole = [[-.62,1.34],[-.37,1.11],[.07,1.07],[.46,1.19],[.65,1.49],
    [.46,1.88],[.12,2.01],[-.43,1.93],[-.62,1.65]];
  const rim = [[-width/2,.9],[-width/2,0],[.12,0],[width/2,0],[width/2,.97],
    [width/2,depth],[.17,depth],[-width/2,depth],[-width/2,1.55]];

  function roof(boxes,add,y,broken,light) {
    if (!broken) {
      add(-width/2,ceiling,0,width,.08,depth,"hallCeiling",.94);
    } else {
      const p=([x,z],h) => [center+x,y+h,threshold-depth+z];
      for (let i=0; i<hole.length; i++) {
        const n=(i+1)%hole.length;
        face(boxes,[p(rim[i],ceiling),p(rim[n],ceiling),p(hole[n],ceiling),p(hole[i],ceiling)],
          "hallCeiling",.87+i%3*.065);
        face(boxes,[p(hole[i],ceiling),p(hole[n],ceiling),p(hole[n],ceiling+.24),p(hole[i],ceiling+.22)],
          "concrete",.92);
        const [x,z]=hole[i], [rx,rz]=rim[i];
        face(boxes,[p(hole[i],ceiling-.001),p([mix(x,rx,.84),mix(z,rz,.85)],ceiling-.001),
          p([mix(x,rx,.50)+.04,mix(z,rz,.49)],ceiling-.001)],"dark",.63);
      }
      add(-.73,3.075,1.08,1.48,.06,1.12,"dark",.30);
    }
    for (const z of [.69,1.81]) {
      add(-.335,ceiling-.055,z,.67,.063,.37,"cabSteel",1.20);
      for (let strip=0; strip<3; strip++) {
        const material=light ? "liftLamp" : broken && z>1 ? "cabSteel" : "diffuser";
        add(-.296,ceiling-.066,z+.032+strip*.10,.592,.030,.073,material,light ? .8 : 1.14);
      }
    }
    // Narrow panel seams continue along the roof on both sides of the break.
    for (const x of [-.79,.79]) add(x,ceiling-.007,0,.012,.007,depth,"dark",.72);
  }

  function cab(boxes,subjects,y,opening,state,alert=false) {
    const add=(x,h,z,w,t,d,material,shade,shape) => box(boxes,center+x,y+h,threshold-depth+z,w,t,d,material,shade,shape);
    add(-width/2,-.13,0,width,.13,depth,"hallFloor",.94);
    add(-width/2,0,-.08,width,ceiling,.092,"cabSteel",1.07);
    add(-width/2,0,0,.071,ceiling,depth,"cabSteel",1.06);
    add(width/2-.071,0,0,.071,ceiling,depth,"cabSteel",1.06);
    for (const side of [-1,1]) {
      const x=side<0 ? -width/2+.073 : width/2-.095;
      for (let i=0; i<3; i++) {
        const z=.059+i*.699;
        add(x,.127,z,.024,1.182,.665,"cabRed",1.36);
        add(x,1.347,z,.017,1.138,.665,"cabSide",1.19+i*.045);
        add(x,1.340,z,.026,1.143,.010,"dark",.75);
      }
      const railX=side<0 ? -width/2+.085 : width/2-.183;
      for (const z of [.34,1.01,1.77]) add(railX,1.234,z,.097,.083,.045,"cabSteel",.85);
      add(railX,1.309,.21,.104,.074,1.59,"foyerWood",1.27);
      add(railX+.01,1.373,.23,.092,.015,1.55,"cabSteel",1.63);
      add(side<0 ? -width/2 : .715,0,2.141,width/2-.715,2.26,.109,"cabSide",.86);
    }
    add(-width/2,2.161,2.179,width,.399,.073,"cabSteel",1.07);
    add(-.771,0,2.128,.068,2.17,.169,"dark",.8);
    add(.704,0,2.128,.068,2.17,.169,"dark",.8);
    add(-.714,-.023,2.177,1.428,.034,.110,"grate",1.32);
    for (const side of [-1,1]) {
      const gap=typeof opening==="number" ? opening : opening[side<0 ? 0 : 1];
      const x=side<0 ? -.710-gap : .010+gap;
      const leafWidth=Math.max(.004,.700-gap);
      const decal={id:side<0 ? "cabin-left" : "cabin-right",axis:"x",u0:side<0 ? gap : 0};
      add(side<0 ? -.710 : x,.014,2.181,leafWidth,2.150,.053,"cabSteel",side<0 ? 1.21 : 1.09,{decal});
      const edge=side<0 ? -.010-gap : .010+gap;
      if (gap<.69) add(edge+side*.002-.006,.018,2.169,.012,2.133,.018,"dark",.60,{ignoreDecals:true});
      if (state.liftCrashed && gap<.68) {
        add(edge+side*.046,.41,2.173,.017,1.57,.013,"cabSteel",1.61,{ignoreDecals:true});
        add(edge+side*.008-.009,1.092,2.167,.018,.34,.037,"cabSteel",1.63,{ignoreDecals:true});
      }
    }
    panel(add,subjects,y,state,alert);
    roof(boxes,add,y,state.liftRoofBroken,alert);
    if (state.liftRoofBroken && !state.liftCrashed) {
      add(-1.109,2.53,1.02,.52,.038,.049,"metal",1.3,{tiltX:-.2});
    }
  }

  function pieces(out,x,y,z,age,n,material="concrete") {
    for (let i=0; i<n; i++) {
      const direction=i*2.3999, size=.035+i%6*.021;
      const radius=.19+i%7*.07 + age*(.17+i%8*.054);
      const h=Math.max(.012,y+.25*Math.sin(i*2.1)-age*age*(1.9+i%3));
      box(out,x+Math.cos(direction)*radius,h,z+Math.sin(direction)*radius,size,size*.71,size*.81,
        material,.75+i%5*.10,{yaw:i*.7+age*3,tiltX:age*.5+i*.15});
    }
  }

  function landingPreview(out, y, ground) {
    box(out,center-1.35,y-.14,threshold,2.70,.14,9.40,ground ? "hallFloor" : "tile",.91);
    box(out,center-1.35,y+2.58,threshold,2.70,.12,9.40,"hallCeiling",.92);
    for (const x of [center-1.40,center+1.35]) {
      box(out,x,y,threshold,.05,.97,9.40,ground ? "hallPaint" : "paint",.85);
      box(out,x,y+.97,threshold,.05,1.61,9.40,"plaster",.96);
      for (let i=0;i<3;i++) box(out,x+(x<center ? .054 : -.058),y,threshold+.92+i*2.75,.057,2.02,.88,"apartmentDoor",.9);
    }
    for (let i=0;i<4;i++) box(out,center-.43,y+2.555,threshold+.99+i*2.42,.86,.036,.34,"diffuser",1.10);
    box(out,center-1.35,y,threshold+9.32,2.7,2.6,.09,"plaster",.78);
    box(out,center-.59,y+1.01,threshold+9.27,1.18,1.15,.06,"dark",.57);
    box(out,center-.559,y+1.04,threshold+9.241,1.12,1.08,.04,"screen",.71);
  }

  function lowerPosition(point,y,door) {
    return {...point,x:door.x+center-point.x,y:door.y+point.y-y,z:door.z+threshold-point.z};
  }

  function lowerBoxes(boxes,y,door) {
    return boxes.map(item => {
      if (item.points) {
        return {...item,points:item.points.map(([x,h,z]) => [door.x+center-x,door.y+h-y,door.z+threshold-z])};
      }
      const start=lowerPosition({x:item.x+item.w,y:item.y,z:item.z+item.d},y,door);
      return {...item,...start};
    });
  }

  function entranceShell(door) {
    const boxes=[];
    cab(boxes,[],door.y,maxOpening,{selectedFloor:null,floor:1},false);
    return lowerBoxes(boxes,door.y,door);
  }

  function liftBody(y,sprites) {
    const angle=-2.91;
    return {
      x:center+.86,y:y+.014,z:threshold-.76,...sprites.demonSize,
      sideX:Math.sin(angle),sideZ:-Math.cos(angle),
      rise:{x:Math.cos(angle),y:0,z:Math.sin(angle)},shade:1.04,
    };
  }

  function drawLiftBody(subjects,y,sprites) {
    const pose=liftBody(y,sprites);
    sprite(subjects,sprites.stain,center-.11,y+.005,threshold-1.05,1.56,1.27,{rise:{x:0,y:0,z:1}});
    sprites.demonCorpse.draw(subjects,pose);
  }

  function scene(s,sprites,map) {
    const {id,progress:p,actionAge,shotAge,chapter}=s;
    const boxes=[],subjects=[];
    const crash=id==="L06";
    const stop=crash ? ease((p-.11)/.66) : Number(chapter.liftCrashed);
    const y=landing+(1-stop)*2.1;
    const timing=globalThis.ChumaPerfect.doorTiming;
    const opening=id==="L01" ? maxOpening*(1-ease((p-.50)/.45))
      : id==="L07" ? [-1,1].map(side=>doorTravel(actionAge,side))
      : chapter.liftDoorsOpen ? maxOpening : jamOpening*ease((stop-.54)/.41);
    const alert=crash && Math.sin(p*53)>.1 || id==="L07" && p<.18;
    cab(boxes,subjects,y,opening,chapter,alert);
    if (id==="L07" || opening>.001) {
      if (id!=="L01" && globalThis.ChumaChapterHalls) {
        const beyond=globalThis.ChumaChapterHalls.scene({...s,id:"F03A",progress:0},sprites,{outsideCab:true});
        boxes.push(...beyond.boxes);
        subjects.push(...beyond.subjects);
      } else if (id!=="L01") {
        landingPreview(boxes,y,id==="L01");
      }
    }
    const camera={x:center,y:y+1.55,z:threshold-2.03,yaw:0,pitch:.091,fov:49,motion:0,
      roll:stop*.133,zone:"LIFT",alarm:alert ? .87 : crash ? .25 : 0,
      lamps:[{x:center-.11,y:y+2.38,z:threshold-.43,falloff:.29}]};
    const panelAim={x:center+1.014,y:y+1.263,z:threshold-depth+2.070,width:.09,height:.095};
    let aim,actor;

    if (id==="L01") {
      camera.z=mix(threshold-1.03,threshold-1.94,ease(p/.60));
      camera.yaw=Math.PI*(1-ease(p/.58));
      const rush=ease(p/.82);
      const step=Math.floor(p*10)%sprites.walk.length;
      const pose=p>.74 ? sprites.windup : sprites.walk[step];
      sprite(subjects,pose,center+.14-rush*.14,y,threshold+mix(3.43,.68,rush),
        sprites.demonSize.width,sprites.demonSize.height,{shade:1});
    } else if (id==="L02") {
      camera.z+=.51*ease(p/.30)*(1-ease((p-.76)/.24));
      look(camera,panelAim,ease(p/.32)*(1-ease((p-.77)/.23)));
      aim=panelAim;
    } else if (id==="L03") {
      camera.y+=Math.sin(s.time*32)*.009;
      camera.roll+=Math.sin(s.time*24)*.008;
      camera.pitch=.065;
      camera.fov=51;
    } else if (id==="L04") {
      const impact=ease((p-.27)/.49);
      camera.fov=mix(49,58,impact);
      camera.pitch+=impact*.53;
      camera.roll+=Math.sin(p*42)*.085*impact;
      if (chapter.liftRoofBroken) {
        const age=Math.max(0,(p-.33)*.85);
        pieces(boxes,center-.42,y+2.42,threshold-.81,age,8,"cabSteel");
        pieces(boxes,center+.42,y+2.39,threshold-.80,age+.027,7,"cabSteel");
        hangingClaws(subjects,sprites,y,age);
        tornMetal(boxes,y,age);
      }
    } else if (id==="L05") {
      const land=clamp(p/.193);
      const deathAge=chapter.liftDemonDead ? s.activeGoblinFight ? s.encounterDefeatAge*1.7+.05 : actionAge-.64 : -Infinity;
      const fall=ease((deathAge-.11)/.48);
      const strike=s.demonAttackAge;
      const lunge=s.activeGoblinFight ? 1-ease(strike/.29) : ease((p-.24)/.11)*(1-ease((p-.37)/.16));
      const sidestep=chapter.passedLiftDemon ? ease(s.encounterPassAge/.25) : 0;
      const x=center+mix(.06,.08,land)-.16*lunge-.68*sidestep;
      const z=threshold-.84+.64*land-.165*lunge-.22*sidestep;
      const h=y+2.42*(1-land**2);
      camera.fov=mix(49,62,ease(p/.24));
      camera.pitch=mix(.62,-.19,ease(p/.28))-.38*fall;
      const stomp=ease((p-.16)/.04)*(1-ease((p-.20)/.09));
      camera.y-=stomp*.083;
      camera.roll-=stomp*.064;
      camera.z-=.18*ease(s.demonAttackAge/.17)*(1-ease((s.demonAttackAge-.17)/.47));
      if (deathAge>=.59) {
        drawLiftBody(subjects,y,sprites);
      } else if (deathAge>=.11) {
        const body=liftBody(y,sprites);
        const turn=mix(0,Math.atan2(body.sideZ,body.sideX),fall);
        const tilt=mix(.07,Math.PI/2,fall);
        const sideX=Math.cos(turn), sideZ=Math.sin(turn);
        const pose={x:mix(x,body.x,fall),y:body.y,z:mix(z,body.z,fall),
          ...sprites.demonSize,sideX,sideZ,shade:body.shade,
          rise:{x:-sideZ*Math.sin(tilt),y:Math.cos(tilt),z:sideX*Math.sin(tilt)}};
        pose.z=Math.min(pose.z,threshold-.077-sprites.demonCorpse.forwardExtent(pose));
        if (fall>.22) sprites.demonCorpse.draw(subjects,{...pose,groundShadow:false});
        else subjects.push({...pose,image:fall>.28 ? sprites.falling : sprites.kneel});
      } else {
        const windup=s.activeGoblinFight ? s.activeAim : p>.19 && p<.38;
        const frame=shotAge<.14 ? sprites.hurt : lunge>.64 ? sprites.swipe : windup ? sprites.windup
          : land<.89 ? sprites.falling : sprites.demon;
        sprite(subjects,frame,x,h+.014,z,sprites.demonSize.width,sprites.demonSize.height,
          {shade:shotAge<.13 ? 1.16 : 1.05,primary:true,tiltX:shotAge<.14 ? -.12 : .12*lunge});
      }
      aim={x,y:h+.97,z,width:.36,height:.30};
      if (!chapter.liftDemonDead) actor={x,y:h+1.12,z};
      look(camera,aim,ease((p-.12)/.12)*.77*(1-fall));
      if (p<.78) {
        const age=.40+p*.90;
        pieces(boxes,center,y+2.37,threshold-.74,age,17,"cabSteel");
        tornMetal(boxes,y,age);
      }
      if (shotAge<.32) wounds(boxes,x,h+.97,z,shotAge);
    } else if (crash) {
      const shake=Math.sin(p*50)*Math.sin(Math.PI*p);
      const settle=ease((p-.51)/.49);
      camera.pitch=mix(-.57,.09,settle)+shake*.12;
      camera.fov=mix(59,50,settle);
      camera.roll+=shake*.074;
      camera.y+=shake*.077;
      camera.x+=shake*.052;
    } else if (id==="L07") {
      const release=ease((actionAge-timing.stall)/(timing.open-timing.stall));
      const step=exitTravel(actionAge,chapter.liftDoorsOpen);
      const rattle=Math.sin(actionAge*64)*release*(1-release);
      const settled=Number.isFinite(actionAge) ? rattle : 0;
      camera.z+=.47*release+2.07*step;
      if (chapter.passedLiftDemon) camera.x+=.51*Math.sin(Math.PI*step);
      camera.y+=.035*Math.sin(step*4*Math.PI)*Math.sin(step*Math.PI);
      camera.roll=stop*.133*(1-step)+.031*settled;
      camera.fov=52;
      camera.pitch=.112-.122*step;
      camera.motion=Math.sin(step*Math.PI)*.68;
    }
    if (chapter.liftDemonDead && id!=="L05") {
      drawLiftBody(subjects,y,sprites);
    }
    if (chapter.passedLiftDemon && id!=="L05") {
      sprite(subjects,crash ? sprites.kneel : sprites.demon,center-.60,y+.014,threshold-.42,
        sprites.demonSize.width,sprites.demonSize.height,{shade:1.04});
    }
    if (id==="L01" && map) {
      const door=map.foyer.liftDoor;
      const localCamera={...lowerPosition(camera,y,door),yaw:camera.yaw+Math.PI,dusk:1,
        lamps:camera.lamps.map(lamp=>lowerPosition(lamp,y,door))};
      const local=lowerBoxes(boxes,y,door);
      globalThis.ChumaPerfectLift.drawFoyerFacade(map,local,{opening:.617,signal:"green",cabin:false});
      return {camera:localCamera,boxes:local,subjects:subjects.map(subject => ({
        ...lowerPosition(subject,y,door),sideX:subject.sideX === undefined ? undefined : -subject.sideX,
      }))};
    }
    return {camera,boxes,subjects,aim,actor,screenBlood:id==="L05" && shotAge<.24 ? .22*ease(1-shotAge/.24) : 0};
  }

  function hangingClaws(subjects,sprites,y,age) {
    for (const side of [-1,1]) {
      const grip=ease((age-(side<0 ? 0 : .07))/.18);
      const spread=ease((age-.19)/.23);
      const x=center+side*(.29+spread*.15);
      const z=threshold-.71-side*.093;
      sprite(subjects,sprites.roofClaw,x,y+2.52-.26*grip-.13*spread,z,.35,.64,
        {sideX:1,sideZ:0,flip:side>0,shade:1.06,tiltX:side*.19});
    }
  }

  function tornMetal(out,y,age) {
    for (const [i,x,z,w] of [[0,-.52,-1.23,.27],[1,.54,-.84,.32],[2,-.49,-.98,.44],[3,.39,-.67,.17]]) {
      const fall=Math.min(age,.95);
      const h=Math.max(.046,2.53-fall*fall*(3.28+i*.84));
      box(out,center+x+age*.16*(i-1),y+h,threshold+z-age*.21,w*.71,.018,w*.39,"cabSteel",.96+i*.11,
        {yaw:age*(4-i*1.35)+i,tiltX:age*4.50-i*.24});
    }
  }

  function wounds(out,x,y,z,age) {
    for (let i=0; i<32; i++) {
      const angle=i*2.3999, step=age*(1.9+i%4*.55), size=.018+i%4*.009;
      box(out,x+Math.cos(angle)*step,y+Math.sin(angle)*step-age*age*4.2,z+step*.22,
        size,size*1.35,size,"cabRed",1.57+i%3*.145);
    }
  }

  globalThis.ChumaChapterLift={scene,center,threshold,landing,cab,drawLiftBody,entranceShell,box,face,sprite,look,ease,mix,pieces,doorTravel,exitTravel};
})();
