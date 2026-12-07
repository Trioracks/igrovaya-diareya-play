(function () {
  "use strict";

  const {box,face,sprite,look,ease,mix} = globalThis.ChumaChapterLift;
  const floor = 15.7, ceiling = 18.29;
  const facade = 125.4, west = 131.32, east = 135.67;
  const hallCenter = (west+east)/2, hallEntry = 132.8;
  const kitchenNorth = 10.8, kitchenSouth = 13.65, hallEnd = 21.6;
  const door601 = Object.freeze({x:west,y:floor,z:7.7,width:1.28,height:2.13});
  const door603 = Object.freeze({x:west,y:floor,z:15.5,width:1.26,height:2.13});
  const breach = Object.freeze({x:west,y:16.85,z:12.25});
  const kitchenWindow = Object.freeze({x:facade,y:17.19,z:12.25,width:1.62,height:1.35});
  const kobaWindow = Object.freeze({x:facade,y:17.19,z:16.5,width:1.60,height:1.35});
  const extinguisher = {x:west+.10,y:16.87,z:12.25,width:.38,height:.63};
  const demon = {x:128.48,y:floor+.012,z:7.94};
  const gunner = {x:128.34,y:floor+.015,z:12.85};
  const rotary = Object.freeze({x:129.36,y:floor+.022,z:11.54,width:1.36,height:.84});
  const windowApproach = Object.freeze({x:127.05,y:17.25,z:12.25,yaw:-Math.PI/2,pitch:0,fov:64});
  const matte = "#211b1e", iron = "#4d4243", edging = "#98817a";
  const fixed = [], lamps = [], pictures = new Map(), walls = new Map();
  const phases = globalThis.ChumaPerfect?.phases ?? [];
  const hallDoors = [
    {x:east-.11,y:floor,z:8.95,width:1.18,height:2.13,number:"602"},
    {x:east-.11,y:floor,z:13.6,width:1.19,height:2.13,number:"604"},
    {x:east-.11,y:floor,z:17.87,width:1.16,height:2.13,number:"606"},
    {x:west,y:floor,z:19.1,width:1.18,height:2.13,number:"605"},
  ];

  function drawOnce(key,width,height,draw) {
    if (pictures.has(key)) return pictures.get(key);
    const image = document.createElement("canvas");
    image.width = width;
    image.height = height;
    const ctx = image.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    draw(ctx);
    pictures.set(key,image);
    return image;
  }

  function poly(ctx,color,points) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.closePath();
    ctx.fill();
  }

  function rects(ctx,color,rectangles) {
    ctx.fillStyle = color;
    for (const rect of rectangles) ctx.fillRect(...rect);
  }

  function flagAge(s,flag) {
    const phase=phases.find(phase=>phase.id===s.id);
    const event=phase?.marks?.find(([,delta])=>delta[flag]);
    if (!event) return Math.max(0,s.actionAge ?? Infinity);
    return Math.max(0,mix(phase.start,phase.end,s.progress ?? 0)-event[0]);
  }

  function wallX(out,x,start,end,lower="hallGreen",upper="hallOldPlaster",shade=1) {
    if (end<=start) return;
    box(out,x,floor,start,.115,1.10,end-start,lower,.81*shade);
    box(out,x,floor+1.10,start,.115,ceiling-floor-1.10,end-start,upper,shade);
  }

  function wallZ(out,z,start,end,lower="hallGreen",upper="hallOldPlaster",shade=1) {
    if (end<=start) return;
    box(out,start,floor,z,end-start,1.10,.115,lower,.79*shade);
    box(out,start,floor+1.10,z,end-start,ceiling-floor-1.10,.115,upper,shade);
  }

  function room(x1,x2,z1,z2,ground,shade=1) {
    box(fixed,x1,floor-.16,z1,x2-x1,.16,z2-z1,ground,shade);
    box(fixed,x1,ceiling,z1,x2-x1,.14,z2-z1,"hallCeiling",shade*.96);
  }

  function fluorescent(x,z) {
    box(fixed,x-.43,ceiling-.081,z-.31,.86,.081,.62,"dark",1.01);
    for (const dz of [-.187,.029]) {
      box(fixed,x-.365,ceiling-.102,z+dz,.73,.021,.153,"diffuser",1.27);
    }
    lamps.push({x,y:ceiling-.27,z,falloff:.073});
  }

  function pendent(x,z,drop) {
    box(fixed,x-.024,ceiling-drop,z-.022,.048,drop,.044,"metal",.92);
    box(fixed,x-.16,ceiling-drop-.13,z-.13,.32,.13,.26,"metal",1.08,{topInset:[.071,.071,.061,.061]});
    box(fixed,x-.092,ceiling-drop-.154,z-.076,.184,.023,.152,"diffuser",1.25);
    lamps.push({x,y:ceiling-drop-.29,z,falloff:.11});
  }

  function radiator(out,x,z,width) {
    box(out,x+.035,floor+.21,z-.045,.137,.50,width+.09,"dark",.95);
    box(out,x+.049,floor+.26,z-.12,.11,.08,width+.24,"metal",1.0);
    for (let at=0;at<width;at+=.11) {
      box(out,x+.135,floor+.23,z+at,.105,.474,.083,"metal",1.02+at%3*.045,{topInset:[.013,.018,.012,.014]});
    }
  }

  function frameX(out,x,start,end,height,base=floor,shade=1) {
    for (const z of [start-.072,end]) {
      box(out,x-.087,base,z,.252,height+.059,.072,"foyerWood",shade);
      box(out,x+.155,base+.01,z-.022,.025,height+.085,.115,"wood",.86*shade);
    }
    box(out,x-.087,base+height,start-.072,.252,.078,end-start+.144,"foyerWood",shade);
  }

  function doorHeader(out,door) {
    const start = door.z-door.width/2, end = door.z+door.width/2;
    box(out,door.x,floor+door.height,start,.115,ceiling-floor-door.height,end-start,"hallOldPlaster",1.05);
    frameX(out,door.x,start,end,door.height);
  }

  function buildHall() {
    room(west+.11,east,4.2,hallEnd,"hallFloor",.95);
    for (const z of [5.55,9.25,12.84,16.58,20.06]) fluorescent(hallCenter,z);
    wallZ(fixed,4.2,133.53,east,"hallGreen","hallOldPlaster",.91);
    for (const [x,shade] of [[west+.14,.86],[east-.11,.8]]) {
      box(fixed,x,ceiling-.18,4.2,.041,.045,hallEnd-4.2,"metal",shade);
      box(fixed,x+.036,ceiling-.24,4.2,.026,.026,hallEnd-4.2,"wood",shade);
      for (let z=4.8;z<hallEnd;z+=2.38) {
        box(fixed,x-.005,ceiling-.249,z,.084,.144,.04,"metal",.84);
      }
    }
    wallX(fixed,west,4.2,door601.z-door601.width/2);
    wallX(fixed,west,door601.z+door601.width/2,kitchenNorth);
    wallX(fixed,west,kitchenSouth,door603.z-door603.width/2);
    let z = door603.z+door603.width/2;
    for (const door of hallDoors) {
      if (door.x!==west) continue;
      wallX(fixed,west,z,door.z-door.width/2);
      doorHeader(fixed,door);
      z = door.z+door.width/2;
    }
    wallX(fixed,west,z,hallEnd);
    z = 4.2;
    for (const door of hallDoors) {
      if (door.x===west) continue;
      wallX(fixed,east-.11,z,door.z-door.width/2,"hallGreen","hallOldPlaster",.88);
      doorHeader(fixed,door);
      z = door.z+door.width/2;
    }
    wallX(fixed,east-.11,z,hallEnd,"hallGreen","hallOldPlaster",.87);
    doorHeader(fixed,door601);
    doorHeader(fixed,door603);
    for (const [a,b] of [[4.2,7.01],[8.46,10.8],[13.65,14.8],[16.19,18.43],[19.76,hallEnd]]) {
      box(fixed,west+.12,floor+.014,a,.039,.096,b-a,"wood",.77);
    }
    for (const [a,b] of [[4.2,8.29],[9.61,12.94],[14.27,17.22],[18.53,hallEnd]]) {
      box(fixed,east-.15,floor+.014,a,.04,.096,b-a,"wood",.73);
    }
    for (const zPatch of [6.16,9.24,10.45,14.36,17.31,20.55]) {
      const x = zPatch===9.24 || zPatch===17.31 ? west+.119 : east-.114;
      box(fixed,x-.03,floor+1.21,zPatch,.061,.21,.17,"crtPlastic",.70);
      box(fixed,x-.034,floor+1.27,zPatch+.035,.068,.084,.096,"metal",.76);
      box(fixed,x-.016,floor+1.42,zPatch+.077,.033,.96,.027,"wood",.76);
    }
    const a=hallCenter-.72,b=hallCenter+.72,low=floor+.91,high=floor+2.17;
    wallZ(fixed,hallEnd,west,a,"hallGreen","hallOldPlaster",.88);
    wallZ(fixed,hallEnd,b,east,"hallGreen","hallOldPlaster",.88);
    box(fixed,a,floor,hallEnd,b-a,low-floor,.115,"hallGreen",.81);
    box(fixed,a,high,hallEnd,b-a,ceiling-high,.115,"hallOldPlaster",.94);
    for (const x of [a-.062,b]) box(fixed,x,low-.056,hallEnd-.08,.066,high-low+.113,.19,"foyerWood",.91);
    for (const y of [low-.054,high]) box(fixed,a,y,hallEnd-.08,b-a,.055,.19,"foyerWood",.91);
    box(fixed,(a+b)/2-.024,low,hallEnd-.133,.058,high-low,.059,"foyerWood",.85);
    box(fixed,a,low+.55,hallEnd-.130,b-a,.046,.054,"foyerWood",.82);
    box(fixed,a-.10,low-.11,hallEnd-.25,b-a+.20,.074,.30,"hallRiser",1.04);
    fixed.push({points:[[a,low,hallEnd],[b,low,hallEnd],[b,high,hallEnd],[a,high,hallEnd]],
      material:"glass",glazing:true});
    for (let i=0;i<34;i++) {
      const z=4.83+(i*3.79)%16.18, x=i%2 ? east-.20-(i%4)*.085 : west+.20+(i%4)*.079;
      box(fixed,x,floor+.012,z,.04+i%4*.033,.024+i%3*.013,.10,"hallRiser",.70+i%4*.11,{yaw:i*.74});
    }
  }

  function facadeSection(out,a,b,low,high,material="hallOldPlaster",shade=1.02) {
    if (b>a && high>low) box(out,facade,low,a,.16,high-low,b-a,material,shade);
  }

  function outerWindow(out,config,start,end,{broken=false,glass=true,blasted=false}={}) {
    const left = config.z-config.width/2, right = config.z+config.width/2;
    const low = config.y-config.height*.47, high = low+config.height;
    if (blasted) {
      blastFacade(out,start,end,config.z);
      return;
    }
    facadeSection(out,start,left,floor,ceiling);
    facadeSection(out,right,end,floor,ceiling);
    facadeSection(out,left,right,floor,low);
    facadeSection(out,left,right,high,ceiling);
    for (const z of [left-.027,right-.043]) box(out,facade-.012,low-.028,z,.223,config.height+.062,.074,"foyerWood",1.04);
    for (const y of [low-.03,high-.037]) {
      box(out,facade-.014,y,left,.225,.070,config.width,"foyerWood",1.0);
      box(out,facade+.210,y+.009,left,.037,.039,config.width,"wood",1.24);
    }
    if (broken) {
      box(out,facade+.085,low+.469,left,.140,.049,.18,"wood",.98);
      box(out,facade+.085,low+.469,right-.16,.140,.050,.16,"wood",.98);
      box(out,facade+.085,low,config.z-.028,.14,.12,.056,"wood",1.06);
    } else {
      box(out,facade+.085,low+.469,left,.140,.054,config.width,"foyerWood",.98);
      box(out,facade+.085,low,config.z-.028,.140,config.height,.056,"foyerWood",.95);
    }
    box(out,facade-.032,low-.11,left-.094,.447,.085,config.width+.188,"hallRiser",1.18);
    radiator(out,facade+.172,left+.105,config.width-.21);
    if (glass && !broken) {
      const x=facade+.067;
      out.push({points:[[x,low,left],[x,low,right],[x,high,right],[x,high,left]],material:"glass",glazing:true});
    }
  }

  function blastFacade(out,start,end,z) {
    const top = ceiling;
    const span = Math.min(1.48,(end-start)*.46);
    const left = Math.max(start+.075,z-span), right = Math.min(end-.075,z+span);
    facadeSection(out,start,left,floor,top,"hallOldPlaster",.92);
    facadeSection(out,right,end,floor,top,"hallOldPlaster",.95);
    for (let i=0;i<11;i++) {
      const a=mix(left,right,i/11), b=mix(left,right,(i+1)/11);
      const sill = floor+.10+(i*7%5)*.045, lintel = top-.07-(i*11%5)*.055;
      facadeSection(out,a,b,floor,sill,"brick",.91+i%3*.08);
      facadeSection(out,a,b,lintel,top,"brick",.93+i%3*.072);
      if (i%2===0) box(out,facade+.15,floor+.014,a+.035,.20+i%3*.082,.075+(i%4)*.018,.113,"concrete",.9,{yaw:i*.37});
    }
  }

  function bedAndLamp() {
    const x=126.03,z=5.86;
    for (const dx of [.055,1.88]) for (const dz of [.063,1.13]) {
      box(fixed,x+dx,floor+.014,z+dz,.101,.329,.105,"foyerWood",1.03);
    }
    box(fixed,x,floor+.24,z,2.025,.128,1.32,"foyerWood",1.14);
    box(fixed,x-.025,floor+.254,z,.118,.63,1.32,"foyerWood",.98);
    box(fixed,x+.109,floor+.367,z+.028,1.87,.208,1.26,"crtPlastic",1.04,{topInset:[.041,.051,.035,.035]});
    box(fixed,x+.166,floor+.546,z+.19,.43,.105,.89,"plaster",1.18,{topInset:[.055,.046,.067,.067]});
    box(fixed,x+.64,floor+.553,z+.016,1.34,.073,1.29,"seat",.91);
    for (let i=0;i<9;i++) {
      const edgeX=x+.61+i*.149;
      box(fixed,edgeX,floor+.39-i%3*.039,z+1.261,.151,.22+i%3*.039,.071,
        i%3===0 ? "crtPlastic" : "carpet",.82+i%3*.107,{topInset:[.012,.011,-.014,0]});
      box(fixed,edgeX,floor+.621,z+.045,.142,.017,1.216,
        i%3===0 ? "plaster" : "carpet",.90+i%3*.13);
    }
    const tableX=126.12,tableZ=7.29;
    box(fixed,tableX,floor+.037,tableZ,.60,.57,.60,"foyerWood",1.07);
    box(fixed,tableX-.025,floor+.608,tableZ-.015,.658,.068,.633,"foyerWood",1.22);
    box(fixed,tableX+.595,floor+.42,tableZ+.13,.023,.13,.336,"wood",1.14);
    box(fixed,tableX+.620,floor+.46,tableZ+.237,.065,.027,.121,"metal",1.19);
    const lx=tableX+.23,lz=tableZ+.32;
    box(fixed,lx-.105,floor+.676,lz-.103,.211,.039,.205,"metal",1.16);
    box(fixed,lx-.022,floor+.714,lz-.022,.046,.231,.046,"metal",1.08);
    box(fixed,lx-.181,floor+.925,lz-.162,.362,.231,.326,"diffuser",1.03,{topInset:[.065,.063,.078,.073]});
    box(fixed,lx+.183,floor+.677,lz-.102,.117,.13,.121,"crtPlastic",1.0);
    lamps.push({x:lx,y:floor+1.10,z:lz,falloff:.23});
  }

  function shelf(x,z) {
    box(fixed,x,floor+.023,z,.31,1.87,1.05,"foyerWood",.9);
    for (let i=0;i<5;i++) {
      const y=floor+.083+i*.408;
      box(fixed,x+.22,y,z,.189,.043,1.05,"foyerWood",1.18);
      if (i===4) continue;
      for (let j=0;j<5;j++) {
        box(fixed,x+.293,y+.044,z+.095+j*.16,.08,.105+(i*3+j*5)%8*.028,.073+j%3*.021,
          ["crtPlastic","burgundy","green","wood"][(i+j)%4],.76+j*.075);
      }
    }
    for (const edge of [z,z+1.004]) box(fixed,x+.25,floor+.026,edge,.17,1.875,.045,"foyerWood",.97);
  }

  function curtains(z) {
    box(fixed,facade+.245,floor+2.29,z-.96,.037,.036,1.92,"metal",1.17);
    for (const side of [-.96,.68]) {
      for (let i=0;i<6;i++) {
        const x=facade+.231+Math.sin(i*1.1)*.025;
        const y=floor+.77+i%3*.045;
        box(fixed,x,y,z+side+i*.046,.054,floor+2.29-y,.049,
          i%2 ? "carpet" : "seat",.77+i%3*.114,{topInset:[.008,0,.005,.004]});
      }
    }
  }

  function buildRoom601() {
    room(facade,west+.114,5.50,kitchenNorth,"wood",1.05);
    wallZ(fixed,5.50,facade+.153,west,"wood","hallOldPlaster",.89);
    outerWindow(fixed,{x:facade,y:17.09,z:8.42,width:1.51,height:1.32},5.50,kitchenNorth);
    curtains(8.42);
    wallZ(fixed,kitchenNorth,facade+.154,127.20,"wood","hallOldPlaster",1.0);
    wallZ(fixed,kitchenNorth,130.97,west,"wood","hallOldPlaster",.96);
    box(fixed,126.73,floor+.006,7.02,2.67,.019,2.62,"carpet",.86);
    for (const [x,z,w,d] of [[126.81,7.10,2.50,.041],[126.81,9.51,2.50,.041],
      [126.82,7.13,.044,2.39],[129.24,7.13,.043,2.39]]) {
      box(fixed,x,floor+.025,z,w,.005,d,"box",.76);
    }
    bedAndLamp();
    pendent(128.29,8.28,.19);
    shelf(facade+.17,9.41);
    box(fixed,127.50,floor+.015,9.54,.56,.47,.48,"box",.94);
    box(fixed,127.46,floor+.485,9.51,.64,.06,.55,"crtPlastic",.94);
    box(fixed,128.05,floor+.017,6.99,.062,1.40,.065,"metal",.95);
    box(fixed,128.023,floor+.66,6.966,.113,.09,.11,"dark",1.08);
    for (const [x,z] of [[127.84,6.78],[127.94,7.30],[128.38,7.02]]) {
      const a=[128.08,floor+.41,7.024], b=[x,floor+.039,z];
      face(fixed,[a,[a[0]+.018,a[1],a[2]+.024],[b[0]+.023,b[1],b[2]+.024],b],"metal",.85);
      box(fixed,x-.032,floor+.013,z-.03,.068,.035,.063,"dark",1.02);
    }
  }

  function cabinet(a,b,z,stove=false) {
    for (let i=0;i<Math.round((b-a)/.68);i++) {
      const x = a+i*.68;
      const appliance = stove && i===2;
      box(fixed,x,floor+.06,z,.673,.764,.483,appliance ? "crtPlastic" : "foyerWood",.98);
      box(fixed,x+.04,floor+.24,z-.016,.585,.436,.018,appliance ? "dark" : "wood",appliance ? 1.04 : .85);
      box(fixed,x+.049,floor+.682,z-.032,.562,.126,.034,appliance ? "metal" : "foyerWood",1.15);
      for (const at of appliance ? [.12,.28,.44,.55] : [.28]) {
        box(fixed,x+at,floor+.72,z-.062,appliance ? .043 : .113,.034,.036,"metal",1.21);
      }
      if (appliance) {
        for (const [dx,dz] of [[.11,.07],[.39,.075],[.14,.28],[.43,.27]]) {
          box(fixed,x+dx,floor+.868,z+dz,.142,.032,.126,"dark",.94,{topInset:[.026,.028,.022,.021]});
        }
      }
      if (i!==2) {
        box(fixed,x,floor+1.53,z+.05,.673,.79,.445,"foyerWood",1.12);
        box(fixed,x+.040,floor+1.57,z+.024,.591,.70,.033,"wood",1.11);
        box(fixed,x+.508,floor+1.62,z+.003,.029,.125,.025,"metal",1.3);
      }
    }
    box(fixed,a-.046,floor+.824,z-.048,b-a+.092,.044,.533,"hallRiser",1.18);
  }

  function buildKitchen() {
    room(facade,west+.114,kitchenNorth,kitchenSouth,"hallFloor",.94);
    wallZ(fixed,kitchenSouth-.111,facade+.154,west,"tile","hallOldPlaster",1.05);
    box(fixed,facade+.16,floor+.87,kitchenSouth-.133,west-facade-.17,.66,.025,"tile",1.13);
    cabinet(126.07,129.47,13.07,true);
    box(fixed,125.82,floor+.041,10.98,.49,.79,1.10,"foyerWood",1.11);
    box(fixed,125.76,floor+.826,10.96,.591,.051,1.17,"hallRiser",1.19);
    for (const [x,z,h,w,m] of [[126.31,13.24,.104,.101,"crtPlastic"],[126.49,13.23,.158,.104,"metal"],
      [127.13,13.26,.185,.207,"metal"],[128.42,13.23,.247,.086,"green"],[129.17,13.25,.148,.118,"crtPlastic"]]) {
      box(fixed,x,floor+.870,z,w,h,w,m,1.03,{topInset:[.013,.013,.012,.012]});
    }
    box(fixed,127.13,floor+1.05,13.23,.214,.031,.239,"metal",1.28);
    box(fixed,127.21,floor+1.079,13.29,.073,.035,.107,"dark",1.08);
    box(fixed,128.34,floor+.876,13.21,.061,.178,.063,"metal",1.20);
    box(fixed,128.34,floor+1.033,13.094,.066,.043,.176,"metal",1.23);
    for (let i=0;i<4;i++) {
      box(fixed,129.78+i*.15,floor+1.07,13.495,.056,.429-i%2*.119,.039,"metal",1.15);
      box(fixed,129.79+i*.15,floor+1.40-i%2*.021,13.48,.040,.106,.039,"wood",.92);
    }
    pendent(128.74,11.98,.26);
    pendent(126.39,12.40,.12);
  }

  function buildRoom603() {
    room(facade,west+.114,14.80,18.30,"wood",1.03);
    wallZ(fixed,14.80,facade+.154,west,"wood","hallOldPlaster",.90);
    wallZ(fixed,18.19,facade+.154,west,"wood","hallOldPlaster",1.1);
    box(fixed,127.03,floor+.011,15.92,2.78,.013,1.45,"carpet",.81);
    box(fixed,127.78,floor+.055,17.64,1.80,.42,.49,"seat",.93);
    box(fixed,127.78,floor+.34,18.06,1.80,.48,.12,"seat",.91,{topInset:[.016,.031,0,.021]});
    box(fixed,129.88,floor+.065,17.55,.61,.654,.51,"foyerWood",.94);
    box(fixed,129.84,floor+.718,17.51,.68,.054,.57,"foyerWood",1.16);
    box(fixed,126.22,floor+.025,14.98,.64,.4,.44,"box",.98);
    pendent(128.96,16.31,.23);
  }

  function doorSigns(number) {
    return drawOnce("door"+number,33,16,ctx=>{
      const glyphs = {"0":["111","101","101","101","111"],"1":["010","110","010","010","111"],
        "2":["111","001","111","100","111"],"3":["111","001","111","001","111"],
        "4":["101","101","111","001","001"],"5":["111","100","111","001","111"],
        "6":["111","100","111","101","111"]};
      for (let i=0;i<number.length;i++) {
        glyphs[number[i]].forEach((row,y)=>[...row].forEach((pixel,x)=>{
          if (pixel==="1") {
            rects(ctx,"#3e2d28",[[6+i*8+x*2,4+y*2,2,2]]);
            rects(ctx,(i+x+y)%9 ? "#b49376" : "#8a6c58",[[5+i*8+x*2,3+y*2,2,2]]);
          }
        }));
      }
    });
  }

  function doorPanel(out,subjects,door,number,openAge=0,inward=false) {
    const x=door.x+.022, z=door.z-door.width/2+.033;
    const hinge = z+door.width-.066;
    const open = ease(openAge/.41);
    const yaw = open*(inward ? -1.41 : 1.41);
    const depth=door.width-.066, thickness=.070;
    const shape = {yaw,hingeX:x,hingeZ:hinge,ignoreDecals:true};
    box(out,x,floor+.028,z,thickness,door.height-.056,depth,"foyerWood",1.05,{
      yaw,hingeX:x,hingeZ:hinge,decal:{id:`apartment-${number}`,axis:"z"},
    });
    for (const h of [.129,.485,.974,1.903]) {
      box(out,x-.009,floor+h,z+.035,.084,.049,depth-.070,"wood",.91,shape);
    }
    for (const side of [x-.022,x+.077]) {
      box(out,side,floor+.91,z+.130,.036,.159,.079,"dark",1.04,shape);
      box(out,side-.014,floor+.991,z+.161,.063,.030,.12,"metal",1.29,shape);
    }
    const facingEast = door.x<east-.2;
    const dx = (facingEast ? thickness+.005 : -.014), dz = door.z-hinge;
    sprite(subjects,doorSigns(number),x+dx*Math.cos(yaw)-dz*Math.sin(yaw),floor+1.464,
      hinge+dx*Math.sin(yaw)+dz*Math.cos(yaw),.415,.182,
      {sideX:Math.sin(yaw)*(facingEast ? -1 : 1),sideZ:Math.cos(yaw)*(facingEast ? 1 : -1),shade:1.09});
  }

  function unevenEdge(out,x,start,end,divide) {
    const steps = 12;
    for (let i=0;i<steps;i++) {
      const bottom=floor+(ceiling-floor)*i/steps, h=(ceiling-floor)/steps;
      const shift=(i*17%7)*.043;
      const retreat=Math.max(0,Math.abs(i-5.3)-3.4)*.12;
      const a=start+shift+retreat, b=end-shift-retreat;
      box(out,x,bottom,a-.28,.19,h,.28,"brick",.89+i%4*.10,
        {topInset:[(i%3)*.016,0,0,(i%3)*.039]});
      box(out,x,bottom,b,.19,h,.27,"brick",.94+i%3*.11,
        {topInset:[0,(i%3)*.022,(i%3)*.031,0]});
      if (divide && (i<1 || i>=9)) {
        box(out,x-.025,bottom,a,.244,h,b-a,"brick",.92+i%3*.10);
      }
    }
  }

  function kitchenPartition(out,perforated) {
    const start=129.16,end=130.28;
    if (perforated) {
      wallZ(out,kitchenNorth,127.20,128.38,"wood","hallOldPlaster",.94);
      wallZ(out,kitchenNorth,130.70,130.97,"wood","hallOldPlaster",.94);
      for (let i=0;i<8;i++) {
        const x=128.38+i*.29, h=.21+(i*13%5)*.045;
        box(out,x,floor,kitchenNorth,.29,h,.115,"brick",.94+i%3*.093);
        box(out,x,ceiling-h-.17,kitchenNorth,.29,h+.17,.115,"brick",.99+i%3*.046);
      }
      return;
    }
    wallZ(out,kitchenNorth,127.20,start,"wood","hallOldPlaster",1.11);
    wallZ(out,kitchenNorth,end,130.97,"wood","hallOldPlaster",1.04);
    box(out,start,floor+2.04,kitchenNorth,end-start,ceiling-floor-2.04,.115,"hallOldPlaster",.94);
    for (const a of [start-.076,end]) box(out,a,floor,kitchenNorth-.044,.076,2.15,.202,"foyerWood",1.13);
    box(out,start-.077,floor+2.041,kitchenNorth-.048,end-start+.154,.095,.213,"foyerWood",1.07);
  }

  function damagedWorld(breached,glassBroken,facadeBroken,roomsPerforated) {
    const key=[breached,glassBroken,facadeBroken,roomsPerforated].join(",");
    if (walls.has(key)) return walls.get(key).slice();
    const out = fixed.slice();
    kitchenPartition(out,roomsPerforated);
    if (breached) {
      wallX(out,west,kitchenNorth,11.00,"hallGreen","hallOldPlaster",.95);
      wallX(out,west,13.47,kitchenSouth,"hallGreen","hallOldPlaster",1.02);
      unevenEdge(out,west-.05,11.10,13.48,true);
      for (let j=0;j<42;j++) {
        const x=west-.51+(j*17%31)*.045, z=11.15+(j*89%47)*.049;
        const size=.055+(j*7%13)*.011;
        box(out,x,floor+.009,z,size,.041+(j%8)*.020,size*(.71+j%3*.17),
          j%4===0 ? "hallOldPlaster" : "brick",.78+(j%6)*.084,{yaw:j*.71,topInset:[.012,.019,.016,0]});
      }
    } else {
      const panelStart=out.length;
      wallX(out,west,kitchenNorth,kitchenSouth,"hallGreen","hallOldPlaster",1.03);
      for (let i=panelStart;i<out.length;i++) {
        out[i].decal={id:"chuma-kitchen-wall-"+(i-panelStart),axis:"z"};
      }
      box(out,west+.12,floor+.014,kitchenNorth,.039,.096,kitchenSouth-kitchenNorth,"wood",.80);
    }
    outerWindow(out,kitchenWindow,kitchenNorth,kitchenSouth,{broken:glassBroken,blasted:facadeBroken});
    outerWindow(out,kobaWindow,14.80,18.30,{blasted:roomsPerforated});
    if (roomsPerforated) floorRubble(out);
    walls.set(key,out);
    return out.slice();
  }

  function floorRubble(out) {
    for (let i=0;i<25;i++) {
      const x=west+.23+(i*17%19)*.086;
      const z=13.36+(i*74%29)*.066;
      const size=.08+i%7*.031;
      box(out,x,floor+.016,z,size,.035+i%6*.032,size*1.41,
        i%3===0 ? "concrete" : "hallRiser",.83+i%5*.11,{yaw:i*.68,topInset:[.032,.011,.062,0]});
    }
  }

  buildHall();
  buildRoom601();
  buildKitchen();
  buildRoom603();

  function ringLight() {
    return drawOnce("ring",32,34,ctx=>{
      ctx.lineWidth=5;
      ctx.strokeStyle="#3b2923";
      ctx.beginPath();
      ctx.ellipse(16,16,11,12,0,0,Math.PI*2);
      ctx.stroke();
      ctx.lineWidth=3;
      ctx.strokeStyle="#e9b883";
      ctx.stroke();
      ctx.lineWidth=1;
      ctx.strokeStyle="#fff1d2";
      ctx.stroke();
      rects(ctx,"#3d3230",[[14,29,4,5],[13,30,6,2]]);
    });
  }

  function extinguisherSprite() {
    return drawOnce("extinguisher",30,57,ctx=>{
      poly(ctx,"#211714",[[9,13],[12,10],[13,7],[20,6],[24,12],[25,51],[21,55],[8,55],[5,51],[5,21]]);
      poly(ctx,"#75201a",[[8,16],[13,11],[21,12],[24,20],[23,49],[19,53],[9,53],[7,49]]);
      poly(ctx,"#b32c20",[[10,16],[15,13],[20,15],[22,20],[21,48],[17,51],[11,50],[10,44]]);
      poly(ctx,"#db4730",[[11,18],[16,15],[18,16],[16,21],[14,45],[11,46]]);
      rects(ctx,"#f97c50",[[12,21,2,12],[12,40,1,6],[14,16,4,2]]);
      rects(ctx,"#2b2423",[[7,7,5,4],[12,5,10,5],[18,3,7,2],[5,11,4,7],[2,17,3,30],[3,40,5,9]]);
      rects(ctx,"#94796a",[[12,5,7,1],[4,21,1,15],[21,7,2,1]]);
      rects(ctx,"#e0c49c",[[11,28,12,10],[12,38,10,1]]);
      rects(ctx,"#937a65",[[13,29,8,2],[13,33,7,1],[13,35,6,1],[20,32,1,4]]);
      rects(ctx,"#3e2524",[[7,46,16,3],[8,50,3,2]]);
      rects(ctx,"#392a28",[[17,11,5,3],[19,12,2,4]]);
      rects(ctx,"#d1a878",[[18,10,2,3],[20,11,1,1]]);
    });
  }

  function holeImage() {
    return drawOnce("perforation",22,20,ctx=>{
      poly(ctx,"#756154",[[0,8],[4,7],[4,4],[10,1],[13,3],[19,1],[18,7],[21,11],[15,13],[17,17],[12,16],[8,19],[6,15],[3,17],[4,11]]);
      poly(ctx,"#b09070",[[4,8],[8,6],[8,3],[15,4],[18,9],[17,12],[11,15],[10,18],[7,14],[4,15],[5,12]]);
      poly(ctx,"#554238",[[6,9],[8,6],[12,5],[16,8],[16,12],[12,15],[9,14],[7,12]]);
      poly(ctx,"#291f21",[[8,9],[11,7],[15,9],[15,12],[11,14],[8,12]]);
      rects(ctx,"#dab087",[[4,8,3,1],[6,13,2,1],[12,15,2,1]]);
    });
  }

  function gunnerFrame() {
    return drawOnce("gunner",81,86,ctx=>{
      poly(ctx,matte,[[29,25],[28,14],[33,7],[45,3],[53,6],[58,14],[57,27],[63,28],
        [72,32],[77,42],[74,53],[67,56],[63,64],[66,71],[67,82],[57,85],[47,83],[43,65],
        [37,65],[31,81],[20,85],[12,81],[16,67],[20,55],[10,55],[5,48],[6,38],[13,31]]);
      poly(ctx,"#4d4a36",[[23,53],[35,54],[41,61],[35,70],[29,82],[17,80],[18,72]]);
      poly(ctx,"#65583e",[[42,58],[56,54],[62,56],[60,68],[64,79],[56,81],[49,77]]);
      poly(ctx,"#32302b",[[25,66],[34,68],[29,74],[19,76],[19,71]]);
      poly(ctx,"#35322c",[[50,68],[60,66],[63,73],[54,76]]);
      poly(ctx,"#17171a",[[27,76],[32,77],[29,83],[18,86],[12,83],[14,78],[20,78]]);
      poly(ctx,"#201e20",[[53,76],[63,75],[66,81],[65,85],[53,85],[50,82]]);
      poly(ctx,"#a76d52",[[13,32],[24,30],[31,35],[27,44],[22,45],[19,50],[11,50],[8,44]]);
      poly(ctx,"#aa7253",[[58,28],[69,32],[73,39],[73,45],[69,54],[59,54],[54,49],[57,43],[55,36]]);
      poly(ctx,"#724938",[[61,34],[69,35],[72,41],[72,48],[67,54],[62,53],[66,45]]);
      poly(ctx,"#c58a63",[[10,38],[18,34],[25,36],[23,41],[17,42],[14,45],[10,44]]);
      poly(ctx,"#c38661",[[63,31],[68,33],[71,38],[69,41],[64,41],[60,37]]);
      poly(ctx,iron,[[22,29],[33,27],[45,29],[56,26],[63,34],[57,45],[56,56],[45,62],[29,59],[23,51],[25,41],[19,37]]);
      poly(ctx,"#69605c",[[21,30],[30,27],[36,30],[34,38],[29,43],[23,40],[19,37]]);
      poly(ctx,"#383237",[[34,41],[47,41],[54,45],[52,54],[40,58],[30,53]]);
      rects(ctx,"#bc8b47",[[29,31,3,4],[32,35,3,4],[34,39,3,4],[37,43,3,4],[40,47,3,4],
        [45,49,4,3],[50,50,3,4],[25,51,2,3],[55,34,3,4],[53,38,3,3]]);
      rects(ctx,"#e7b46b",[[28,31,2,2],[32,35,2,2],[36,43,2,2],[44,48,3,2],[49,50,2,2],[54,33,2,2]]);
      poly(ctx,"#59372e",[[31,23],[30,15],[36,9],[46,7],[54,11],[57,16],[55,26],[51,31],[37,29]]);
      poly(ctx,"#a56b53",[[32,15],[37,10],[46,8],[51,10],[54,15],[51,21],[49,26],[39,27],[33,23]]);
      poly(ctx,"#cf8e66",[[34,15],[38,11],[47,10],[51,13],[49,17],[39,18]]);
      poly(ctx,"#3a2926",[[31,16],[36,16],[39,18],[46,17],[51,15],[54,17],[53,21],[47,22],[43,20],[39,23],[34,21]]);
      rects(ctx,"#a78272",[[34,17,4,1],[47,17,3,1]]);
      rects(ctx,"#e4ab7b",[[42,20,2,4],[41,23,4,1]]);
      rects(ctx,"#302324",[[40,26,10,2]]);
      rects(ctx,"#cea087",[[43,26,5,1]]);
      poly(ctx,"#3a3434",[[9,43],[15,44],[21,49],[21,54],[16,57],[9,54],[6,49]]);
      poly(ctx,"#423b3c",[[61,44],[68,43],[75,46],[76,51],[70,55],[63,55],[60,51]]);
      rects(ctx,edging,[[13,46,4,1],[16,48,3,1],[65,46,5,1],[63,48,3,1],[24,32,2,2],[28,31,2,2],
        [55,31,2,2],[58,35,2,2],[18,79,7,1],[55,79,7,1]]);
    });
  }

  let gunnerCorpse;
  function drawGunner(subjects,sprites,dead) {
    if (!dead) {
      sprite(subjects,gunnerFrame(),gunner.x,gunner.y,gunner.z,1.66,1.79,
        {sideX:.98,sideZ:.18,shade:1.09});
      return;
    }
    if (sprites.stain) {
      sprite(subjects,sprites.stain,gunner.x-.57,floor+.015,gunner.z-.38,1.52,.83,
        {sideX:1,sideZ:0,rise:{x:0,y:0,z:1}});
      sprite(subjects,sprites.stain,gunner.x-.25,floor+.29,kitchenSouth-.154,1.29,.96,
        {sideX:1,sideZ:0,shade:.79});
    }
    if (globalThis.ChumaCorpse) {
      gunnerCorpse ??= globalThis.ChumaCorpse.create(gunnerFrame(),{thicknessScale:.66});
      gunnerCorpse.draw(subjects,{
        x:gunner.x+.67,y:gunner.y,z:gunner.z-.55,width:1.66,height:1.79,
        sideX:.10,sideZ:.995,rise:{x:-.995,y:0,z:.10},shade:1.19
      });
    } else {
      sprite(subjects,gunnerFrame(),gunner.x+.67,gunner.y,gunner.z-.55,1.66,1.79,
        {sideX:.10,sideZ:.995,rise:{x:-.995,y:0,z:.10},shade:1.13});
    }
  }

  function rotaryPickupPose(s) {
    const take=s.id==="A601G" ? ease((s.progress-.335)/.105) : 0;
    const turn=1.57+.35*Math.sin((s.time-80)*2.1)+.52*take;
    const x=-Math.cos(turn),z=-Math.sin(turn);
    const angle=-1.04*take,cos=Math.cos(angle),sin=Math.sin(angle);
    const upright={x:.80*z,y:.60,z:-.80*x};
    return {...rotary,y:rotary.y+.39*take,
      sideX:x*cos+upright.x*sin,sideY:upright.y*sin,sideZ:z*cos+upright.z*sin,
      rise:{x:upright.x*cos-x*sin,y:upright.y*cos,z:upright.z*cos-z*sin}};
  }

  function rotaryPickupPoint(pose,u,v) {
    const along=(u-.5)*pose.width, up=(1-v)*pose.height;
    return {x:pose.x+along*pose.sideX+up*pose.rise.x,
      y:pose.y+along*pose.sideY+up*pose.rise.y,z:pose.z+along*pose.sideZ+up*pose.rise.z};
  }

  function drawRotary(subjects,s) {
    if (s.chapter.minigunPicked) return;
    const weapon=globalThis.ChumaChapterWeapons.pickup("rotary");
    if (!weapon) return;
    if (s.chapter.gunnerDead || s.chapter.kitchenWallBroken) {
      const glowing=drawOnce("automaticPickup",weapon.width,weapon.height,ctx=>{
        ctx.shadowColor="#ffba45";
        ctx.shadowBlur=6;
        ctx.drawImage(weapon,0,0);
      });
      subjects.push({image:glowing,...rotaryPickupPose(s),shade:1.25});
      return;
    }
    const age = Math.max(0,Number.isFinite(s.actionAge) ? s.actionAge : 0);
    const kick = s.chapter.kitchenFiring ? .037*Math.cos(age*77) : 0;
    sprite(subjects,weapon,gunner.x+.12,floor+.63+kick,gunner.z-.32,1.25,.78,
      {sideX:.19,sideZ:.98,shade:1.14});
  }

  function apartmentDemonPosition(s,fall) {
    const fight=s.id==="A601B";
    const advance=fight ? .43*ease((s.progress-.11)/.34)*(1-fall*.55) : 0;
    const charge=s.activeGoblinFight ? 1-ease(s.demonAttackAge/.32) : 0;
    const retreat=s.chapter.passedApartmentDemon ? ease((s.encounterPassAge+.05)/.24) : 0;
    return {x:demon.x+advance+.46*charge-.25*fall,
      z:demon.z+.045*Math.sin(s.progress*15)*(advance/.47)-.93*retreat,charge};
  }

  function drawDemon(subjects,s,sprites) {
    const fight = s.id==="A601B";
    const dead = s.chapter.aptDemonDead;
    const p = s.progress || 0;
    const age = s.activeGoblinFight ? s.encounterDefeatAge : flagAge(s,"aptDemonDead");
    const hit = fight && (s.shotAge ?? Infinity)<.12;
    const fall = !dead ? 0 : fight ? ease((Number.isFinite(age) ? age : 1)/(s.activeGoblinFight ? .28 : .47)) : 1;
    const sideX=.18,sideZ=.984;
    const pose = {x:demon.x+.18,y:demon.y,z:demon.z-.18,...sprites.demonSize,sideX,sideZ,shade:1.12,
      rise:{x:-.984,y:0,z:.18}};
    if (fall>.77) {
      if (sprites.stain) {
        sprite(subjects,sprites.stain,pose.x-.43,floor+.019,pose.z-.56,1.67,.98,
          {sideX:1,sideZ:0,rise:{x:0,y:0,z:1}});
      }
      sprites.demonCorpse.draw(subjects,pose);
      return;
    }
    const {x,z,charge}=apartmentDemonPosition(s,fall);
    const frame = fall>.08 ? sprites.falling : hit ? sprites.hurt : charge>.52 ? sprites.swipe
      : s.activeAim ? sprites.windup
      : fight && p>.08 && p<.48 ? sprites.walk[Math.floor(p*14)%sprites.walk.length] : sprites.demon;
    sprite(subjects,frame,x,demon.y,z,
      sprites.demonSize.width,sprites.demonSize.height,
      {primary:!dead,shade:hit ? 1.24 : 1.08,rise:{x:-.984*fall,y:Math.sqrt(1-fall*fall),z:.18*fall}});
  }

  function effectsImage(kind) {
    return drawOnce(kind,51,44,ctx=>{
      if (kind==="smoke") {
        poly(ctx,"#65535269",[[3,28],[7,21],[14,20],[11,12],[19,9],[23,5],[32,6],[33,12],[43,15],
          [45,22],[49,27],[46,34],[38,36],[35,42],[23,41],[12,37],[7,32]]);
        poly(ctx,"#a087747d",[[9,28],[13,22],[18,23],[16,16],[23,10],[30,10],[32,16],[39,18],[43,24],
          [44,28],[36,31],[35,37],[22,36],[19,32],[14,34]]);
        poly(ctx,"#b9a58b5e",[[18,25],[20,20],[25,20],[25,15],[30,15],[32,23],[38,23],[39,28],[34,32],[27,30]]);
        return;
      }
      poly(ctx,"#bd4923c1",[[0,24],[19,18],[11,5],[23,13],[26,1],[31,15],[47,5],[39,18],[51,24],
        [37,28],[44,39],[32,33],[25,44],[22,33],[5,40],[17,29]]);
      poly(ctx,"#f78633",[[7,24],[20,19],[19,11],[25,17],[28,8],[31,17],[43,13],[37,21],
        [44,24],[34,27],[39,34],[29,31],[24,36],[22,28],[13,32],[18,26]]);
      poly(ctx,"#ffca65",[[12,24],[24,19],[25,13],[30,19],[37,17],[33,24],[37,27],
        [29,27],[25,32],[23,26]]);
      poly(ctx,"#fff0bd",[[20,23],[26,18],[31,22],[29,25],[25,27]]);
    });
  }

  const impacts = [
    [128.63,16.76,.18],[127.94,17.14,.24],[128.32,16.22,.19],[128.84,16.48,.13],
    [128.29,17.04,.10],[128.73,17.52,.21],[127.63,16.79,.15],[128.99,17.16,.19],
    [128.42,16.64,.10],[127.48,17.38,.14],[128.96,16.31,.16],
  ];

  function tracer(out,from,to,size,shade) {
    const a=[from.x,from.y,from.z], b=[to.x,to.y,to.z];
    face(out,[a,[a[0],a[1]+size,a[2]], [b[0],b[1]+size*.48,b[2]],b],"lamp",shade);
    face(out,[a,[a[0]+size*.68,a[1],a[2]], [b[0]+size*.38,b[1],b[2]],b],"lamp",shade);
  }

  function suppression(boxes,subjects,s,perforated) {
    const firing = s.chapter.kitchenFiring && !s.chapter.gunnerDead && !s.chapter.kitchenWallBroken;
    const age = Number.isFinite(s.actionAge) ? s.actionAge : (s.progress ?? 0)*.83;
    const count = s.chapter.kitchenWallBroken || s.id==="A601D" || s.id==="A601E" ? impacts.length
      : firing ? Math.min(impacts.length,3+Math.floor(age*18)) : 0;
    if (!perforated) {
      for (const [x,y,size] of impacts.slice(0,count)) {
        sprite(subjects,holeImage(),x,y-size*.5,kitchenNorth-.010,size,size*.94,{sideX:-1,sideZ:0,shade:.91});
      }
    }
    if (!firing || !(s.id==="A601C" || s.id==="A601D")) return;
    const pulse = age%.22;
    if (pulse<.063) {
      sprite(subjects,effectsImage("burst"),gunner.x-.38,floor+.84,gunner.z-.70,.53,.42,{shade:1.36});
    }
    for (let i=0;i<4;i++) {
      const [x,y] = impacts[(i*3+Math.floor(age*9))%impacts.length];
      const streak = (pulse+i*.038)%.22;
      if (streak>.131) continue;
      const at = streak*17.4;
      tracer(boxes,{x:x+.18-at*.31,y:y+.017-at*.12,z:kitchenNorth+.04-at},
        {x:x+.14-at*.34,y:y-.016-at*.14,z:kitchenNorth-.73-at},.025-i*.003,1.34);
      if (streak<.06) {
        sprite(subjects,effectsImage("burst"),x,y-.16,kitchenNorth-.022,.40,.32,{shade:1.3});
      }
      sprite(subjects,effectsImage("smoke"),x-.018-at*.14,y-.21+streak*.67,kitchenNorth-.10-at*.28,
        .30+streak*.9,.29+streak*.8,{shade:.92});
      for (let j=0;j<4;j++) {
        box(boxes,x-.09+j*.05-at*.15,Math.max(floor+.018,y-j*.11-streak*streak*9),
          kitchenNorth-.11-at*(.46+j*.05),.035+j*.011,.024,.027,"hallOldPlaster",.88+j*.13,{yaw:i*.74+streak*7});
      }
    }
  }

  function burstDebris(out,subjects,age) {
    if (!(age<1.38)) return;
    if (age<.27) {
      const size=.66+age*7;
      sprite(subjects,effectsImage("burst"),breach.x+.14,breach.y-size*.43,breach.z,size,size*.86,{shade:1.28});
    }
    for (let i=0;i<9;i++) {
      const spread=.48+age*.53,size=.47+age*.74+i%4*.12;
      sprite(subjects,effectsImage("smoke"),breach.x+.03+Math.sin(i*3.1)*spread,
        floor+.11+(i%5)*.28+age*(.13+i%4*.11),breach.z+Math.cos(i*2.7)*spread,
        size,size*.83,{shade:1.04-age*.32});
    }
    for (let i=0;i<32;i++) {
      const z=breach.z+Math.sin(i*2.399)*(.20+age*(.76+i%7*.19));
      const x=breach.x+Math.cos(i*.93)*(.12+age*(1.17+i%8*.16));
      const y=Math.max(floor+.011,breach.y+Math.cos(i*3.22)*.69+age*(.71+i%5*.43)-age*age*4.5);
      const size=.035+i%6*.026;
      box(out,x,y,z,size,size*.69,size*.93,i%3===0 ? "hallOldPlaster" : "brick",1.17-i%4*.12,
        {yaw:i*.6+age*7,tiltX:i*.41+age*9});
    }
  }

  function kickFragments(out,age) {
    if (!(age<.66)) return;
    for (let i=0;i<18;i++) {
      const d=Math.sin(i*3.1), x=door601.x-.01-age*(.3+i%5*.33);
      const y=Math.max(floor+.013,floor+.59+i%8*.14+age*(.5+i%3*.45)-age*age*5);
      const z=door601.z+d*(.26+age*.71);
      box(out,x,y,z,.043+i%4*.023,.029+i%3*.021,.055,"foyerWood",.92+i%4*.11,
        {yaw:i*.74+age*9,tiltX:i*.41+age*5});
    }
  }

  function geometry(s,sprites) {
    const {id="",chapter={},progress=0}=s;
    const breached = Boolean(chapter.kitchenWallBroken);
    const facadeBroken = Boolean(chapter.missileHitFacade || chapter.apartment601PartiallyDestroyed);
    const perforated = Boolean(chapter.apartment601PartiallyDestroyed &&
      (/^B(?:0[6-9]|1[01])$/.test(id) || id==="B05" && progress>.55));
    const boxes = damagedWorld(breached,Boolean(chapter.kitchenGlassBroken),facadeBroken,perforated);
    const subjects = [];
    for (const door of hallDoors) doorPanel(boxes,subjects,door,door.number);
    const opening = id==="A601A" ? flagAge(s,"apt601Open") : 1;
    const doorOpenAge = chapter.apt601Open ? opening : 0;
    doorPanel(boxes,subjects,door601,"601",doorOpenAge,true);
    doorPanel(boxes,subjects,door603,"603",
      chapter.apartment603Open ? id==="B06" ? flagAge(s,"apartment603Open") : 1 : 0,true);
    sprite(subjects,ringLight(),128.08,floor+1.338,7.02,.413,.439,{sideX:.26,sideZ:.966,shade:1.24});
    if (!breached) {
      box(boxes,west+.119,floor+.882,breach.z-.124,.038,.624,.247,"dark",.95,
        {decal:{id:"chuma-kitchen-extinguisher",axis:"z"}});
      sprite(subjects,extinguisherSprite(),west+.194,floor+.872,breach.z,.366,.689,{sideX:0,sideZ:1,shade:1.16});
    }
    if (sprites?.demonSize) drawDemon(subjects,{...s,chapter},sprites);
    drawGunner(subjects,sprites || {},breached || chapter.gunnerDead);
    drawRotary(subjects,{...s,chapter});
    suppression(boxes,subjects,{...s,chapter},perforated);
    if (id==="A601A" && chapter.apt601Open) kickFragments(boxes,opening);
    if (chapter.apt601Open) {
      for (let i=0;i<8;i++) {
        box(boxes,west-.31-i%4*.18,floor+.017,door601.z-.46+i*.131,.103+i%3*.065,.028,.049,
          "foyerWood",.85+i%3*.12,{yaw:i*.74});
      }
    }
    if (id==="A601E" && breached) burstDebris(boxes,subjects,flagAge(s,"kitchenWallBroken"));
    return {boxes,subjects};
  }

  const cameraPoint = (x,z,yaw,pitch=0,fov=64,y=17.25)=>({x,y,z,yaw,pitch,fov});
  const start = cameraPoint(hallEntry,4.95,0,-.03,47);
  const doorReveal = cameraPoint(133.10,7.56,-1.47,-.048);
  const doorFront = cameraPoint(132.28,7.70,-Math.PI/2,-.048);
  const entry = cameraPoint(130.94,7.70,-Math.PI/2,-.025);
  const fight = cameraPoint(130.77,7.76,-1.62,-.065);
  const danger = cameraPoint(129.57,8.36,-.51,-.008,66);
  const retreat = cameraPoint(133.57,8.70,-.82,-.036,64);
  const firingPoint = cameraPoint(134.34,10.90,-1.00,-.087,65);
  const breachFront = cameraPoint(133.73,11.50,-.93,-.07);
  const kitchenEntry = cameraPoint(130.49,12.24,-1.62,-.27);
  const pickup = cameraPoint(130.41,12.12,-2.06,-.66,64,17.02);

  function between(a,b,p) {
    return Object.fromEntries(Object.keys(a).map(key=>[key,mix(a[key],b[key],p)]));
  }

  function path(frames,p) {
    for (let i=1;i<frames.length;i++) {
      const [at,b]=frames[i];
      if (p>at) continue;
      const [from,a]=frames[i-1];
      return between(a,b,ease((p-from)/(at-from)));
    }
    return {...frames.at(-1)[1]};
  }

  function lights(camera) {
    const distance = lamp=>(lamp.x-camera.x)**2+(lamp.y-camera.y)**2+(lamp.z-camera.z)**2;
    return lamps.slice().sort((a,b)=>distance(a)-distance(b)).slice(0,4);
  }

  function scene(s,sprites,art) {
    const {id,chapter={}}=s;
    const p = Math.min(1,Math.max(0,s.progress ?? 0));
    let camera, aim, automaticPickup, screenBlood=0;
    if (id==="F06_HALL") {
      camera={...start};
    } else if (id==="A601A") {
      const endpoint=chapter.apt601Open ? entry : doorFront;
      camera=path([[0,start],[.27,cameraPoint(133.34,6.41,-.28,-.034)],[.43,doorReveal],
        [.57,doorFront],[.67,doorFront],[1,endpoint]],p);
      if (!chapter.apt601Open || p<.71) aim={x:west+.149,y:floor+.78,z:door601.z+.19,width:.34,height:.33};
      const age = flagAge(s,"apt601Open");
      if (chapter.apt601Open && age<.32) camera.roll=.064*Math.sin(age*12)*(1-age/.32);
    } else if (id==="A601B") {
      camera=path([[0,entry],[.31,fight],[1,fight]],p);
      const fall=chapter.aptDemonDead ? ease(s.activeGoblinFight ? s.encounterDefeatAge/.28 : flagAge(s,"aptDemonDead")/.45) : 0;
      const target=s.activeGoblinFight ? apartmentDemonPosition(s,fall)
        : {x:demon.x+mix(.34,-.16,fall),z:demon.z};
      aim={x:target.x,y:floor+mix(.84,.32,fall),z:target.z,width:.47,height:.49};
      look(camera,aim,ease(p/.25)*(1-ease((p-.72)/.28))*.61);
    } else if (id==="A601C") {
      camera=path([[0,fight],[.21,cameraPoint(130.2,7.98,-1.48,-.07)],
        [.57,cameraPoint(129.62,8.32,-1.11,-.028)],[1,danger]],p);
      if (chapter.kitchenFiring) {
        const shake=Math.sin(p*59)*Math.sin(Math.PI*p);
        camera.roll=.047*shake;
        camera.y+=.045*shake;
        camera.pitch+=.035*shake;
      }
      if (chapter.wallCover !== undefined) {
        const age = Math.max(0, p - chapter.wallCoverProgress);
        const reaction = ease(age / .10) * (1 - ease((age - .14) / .31));
        if (chapter.wallCover) {
          camera.y -= .21 * reaction;
          camera.z -= .23 * reaction;
        } else {
          look(camera, { x: 129.5, y: floor + 1.24, z: kitchenNorth }, .52 * reaction);
          camera.roll += .078 * reaction;
        }
      }
    } else if (id==="A601D") {
      camera=path([[0,danger],[.21,cameraPoint(130.18,7.89,-.69,-.042)],
        [.47,cameraPoint(130.93,7.76,-1.03,-.05)],[.68,cameraPoint(131.82,7.76,-1.19,-.03)],
        [.85,cameraPoint(133.29,8.04,-1.09,-.042)],[1,retreat]],p);
      if (chapter.kitchenFiring) camera.roll=.04*Math.sin(p*27)*Math.sin(Math.PI*p);
      screenBlood=chapter.wallCover === true ? 0 : .13*Math.sin(Math.PI*p);
    } else if (id==="A601E") {
      camera=path([[0,retreat],[.43,firingPoint],[.73,firingPoint],[1,breachFront]],p);
      if (chapter.extinguisherCover) {
        const age = Math.max(0, p - chapter.extinguisherCoverProgress);
        const stepBack = ease(age / .14) * (1 - ease((p - .55) / .42));
        camera.x = mix(camera.x, retreat.x, .44 * stepBack);
        camera.z = mix(camera.z, retreat.z, .44 * stepBack);
      }
      aim=chapter.kitchenWallBroken ? breach : {...extinguisher,y:extinguisher.y-.25,width:.23,height:.35};
      look(camera,{...extinguisher,y:extinguisher.y-.04},ease(p/.37)*(1-ease((p-.73)/.27))*.97);
      const age = flagAge(s,"kitchenWallBroken");
      if (chapter.kitchenWallBroken && age<.57) {
        const impulse= Math.sin(age*31)*(1-age/.57)**2;
        camera.pitch+=impulse*.093;
        camera.roll+=impulse*.108;
        screenBlood=(chapter.extinguisherCover ? .025 : .13)*(1-age/.57);
      }
    } else if (id==="A601F") {
      camera=path([[0,breachFront],[.46,cameraPoint(132.28,12.25,-1.56,-.11)],[1,kitchenEntry]],p);
      aim={...rotary,y:rotary.y+.084};
      look(camera,aim,ease((p-.35)/.48)*(1-ease((p-.83)/.17))*.58);
    } else if (id==="A601G") {
      camera=path([[0,kitchenEntry],[.32,pickup],[.51,pickup],
        [.74,cameraPoint(128.66,12.19,-1.64,-.10,63)],[1,windowApproach]],p);
      const pose=rotaryPickupPose(s);
      aim=rotaryPickupPoint(pose,.50,.51);
      automaticPickup={muzzle:rotaryPickupPoint(pose,.065,.30),receiver:rotaryPickupPoint(pose,.65,.36)};
      look(camera,aim,ease(p/.32)*(1-ease((p-.46)/.18))*.76);
    } else {
      return null;
    }
    camera.lamps=lights(camera);
    if (id==="A601E" && chapter.kitchenWallBroken) {
      const age = flagAge(s,"kitchenWallBroken");
      if (age<.32) {
        camera.lamps.unshift({x:breach.x+.33,y:breach.y,z:breach.z,falloff:.053+age*.55});
        camera.lamps.length=4;
      }
    }
    camera.dusk = id==="F06_HALL" ? .72 : id==="A601A" ? mix(.72,.91,ease(p/.60)) : .91;
    const world=geometry(s,sprites,art);
    if (id === "A601C" && chapter.wallCover === false && p - chapter.wallCoverProgress < .105) {
      const from = { x: 129.5, y: floor + 1.21, z: kitchenNorth - .04 };
      const stop = { x: camera.x - .10, y: camera.y - .16, z: camera.z + .45 };
      tracer(world.boxes, from, stop, .035, 1.50);
    }
    const city=globalThis.ChumaChapterBoss?.exterior?.(s.time ?? 0);
    if (city) {
      world.boxes.push(...city.boxes);
      world.subjects.push(...city.subjects);
    }
    return {camera,...world,aim,automaticPickup,screenBlood,
      shotThroughBreach:id==="A601E" && Boolean(chapter.kitchenWallBroken)};
  }

  globalThis.ChumaChapterApartments=Object.freeze({
    scene,geometry,lights,windowApproach,kitchenWindow,kobaWindow,door601,door603,breach,rotary
  });
})();
