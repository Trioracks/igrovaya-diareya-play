(function () {
  "use strict";

  const {center,threshold,landing,cab,drawLiftBody,box,face,sprite,look,ease,mix} = globalThis.ChumaChapterLift;
  const floor4=9.5;
  const ceiling=2.61;
  const farWindow=14.16;
  const hallLeft=center-1.97, hallRight=center+1.97, landingLeft=131.52;
  const upperLeft=134.08;
  const rampLeft=135.83, rampRight=137.16, rampStart=9.48, rampEnd=11.71;
  const stairX=132.8, stairWidth=1.24;
  const clamp = n => Math.max(0, Math.min(1, n));
  const noise = n => {
    const value = Math.sin(n*127.1+311.7)*43758.5453;
    return value-Math.floor(value);
  };
  const marks = new Map();
  const digits = [
    [7,5,5,5,7], [2,6,2,2,7], [7,1,7,4,7], [7,1,7,1,7], [5,5,7,1,1],
    [7,4,7,1,7], [7,4,7,5,7], [7,1,2,2,2], [7,5,7,5,7], [7,5,7,1,7],
  ];
  const extinguish = {x:134.51,y:floor4+1.25,z:threshold+.28,width:.18,height:.24};

  function image(key, width, height, paint) {
    if (!marks.has(key)) {
      const tile=document.createElement("canvas");
      tile.width=width;
      tile.height=height;
      paint(tile.getContext("2d"));
      marks.set(key,tile);
    }
    return marks.get(key);
  }

  function number(value,color) {
    const text=String(value);
    return image(text+color,text.length*12+4,20,ctx => {
      ctx.fillStyle=color;
      for (let i=0;i<text.length;i++) {
        for (const [y,bits] of digits[Number(text[i])].entries()) {
          for (let x=0;x<3;x++) if (bits & (4>>x)) ctx.fillRect(3+i*12+x*3,2+y*3,3,3);
        }
      }
    });
  }

  function stairSign() {
    return image("stairs",29,24,ctx => {
      ctx.fillStyle="#705b4d";
      ctx.fillRect(0,0,29,24);
      ctx.fillStyle="#c2b19a";
      ctx.fillRect(1,1,27,22);
      ctx.fillStyle="#322b2a";
      for (let i=0;i<5;i++) {
        ctx.fillRect(4+i*4,17-i*3,6,3);
        ctx.fillRect(7+i*4,15-i*3,3,5);
      }
      ctx.fillRect(22,4,4,3);
      ctx.fillRect(23,5,3,5);
    });
  }

  function pavement(out,x,y,z,w,d,material="hallFloor",shade=.94) {
    box(out,x,y-.18,z,w,.18,d,material,shade);
  }

  function wallX(out,x,y,z,d,shade=1) {
    box(out,x,y,z,.12,1.055,d,"hallGreen",shade*1.12);
    box(out,x,y+1.055,z,.12,ceiling-1.055,d,"hallOldPlaster",shade*1.17);
    box(out,x-.013,y,z,.146,.114,d,"foyerWood",shade*.9);
  }

  function wallZ(out,x,y,z,w,shade=1) {
    box(out,x,y,z,w,1.055,.16,"hallGreen",shade*1.12);
    box(out,x,y+1.055,z,w,ceiling-1.055,.16,"hallOldPlaster",shade*1.17);
    box(out,x,y,z-.012,w,.114,.184,"foyerWood",shade*.9);
  }

  function lamp(out,x,y,z,width=.79) {
    box(out,x-width/2-.055,y-.067,z-.040,width+.110,.069,.285,"metal",.90);
    box(out,x-width/2,y-.086,z,width,.021,.206,"diffuser",1.15);
    box(out,x-width/2,y-.091,z+.096,width,.009,.014,"metal",1.30);
  }

  function grime(out,y,x,side,z,length,seed) {
    for (let i=0;i<31;i++) {
      const n=seed+i*3;
      const h=y+.13+noise(n+1)*2.22;
      const depth=z+noise(n+2)*length;
      const extent=.027+noise(n+3)*.17, height=.022+noise(n+5)*.24;
      const surface=h<y+1.05 ? "hallOldPlaster" : i%2 ? "concrete" : "paint";
      const shade=h<y+1.05 ? .79+noise(n)*.37 : .66+noise(n)*.37;
      const edge=x+side*.0021;
      face(out,[[edge,h,depth],[edge,h-height*.3,depth+extent*.54],[edge,h+height*.31,depth+extent],
        [edge,h+height*.69,depth+extent*.36],[edge,h+height,depth+extent*.11]],surface,shade);
    }
  }

  function aptDoor(out,subjects,y,side,z,n) {
    const inner=side<0 ? hallLeft : hallRight;
    const front=inner-side*.051;
    const leafX=side<0 ? inner-.013 : inner-.052;
    for (const post of [z-.041,z+.826]) box(out,inner-.068,y,post,.136,2.14,.057,"foyerWood",.99);
    box(out,inner-.068,y+2.10,z-.041,.136,.071,.924,"foyerWood",.98);
    box(out,leafX,y+.013,z+.017,.065,2.093,.816,"foyerWood",1.15+side*.08);
    box(out,front-side*.010,y+.181,z+.117,.018,1.644,.610,"wood",.89);
    const hardware=side<0 ? front+.025 : front-.035;
    box(out,hardware,y+.886,z+.704,.018,.119,.047,"metal",1.19);
    box(out,hardware-side*.006,y+.954,z+.665,.024,.021,.081,"metal",1.34);
    box(out,hardware,y+1.615,z+.374,.020,.030,.025,"metal",1.14);
    sprite(subjects,number(n,"#d2bca4"),front-side*.027,y+1.695,z+.436,.224,.103,
      {sideX:0,sideZ:-side,shade:.93});
    if (side<0) pavement(out,inner+.077,y+.009,z+.075,.43,.70,"carpet",.66);
  }

  function window(out,y,leftWall=hallLeft) {
    const left=center-.84, right=center+.84;
    const z=farWindow-.07;
    wallZ(out,leftWall,y,z,left-leftWall,.87);
    wallZ(out,right,y,z,hallRight-right,.87);
    box(out,left,y,z,right-left,.87,.16,"hallGreen",1.14);
    box(out,left,y+2.31,z,right-left,ceiling-2.31,.16,"hallOldPlaster",1.10);
    box(out,left-.09,y+.854,z-.195,right-left+.18,.083,.32,"concrete",1.12);
    for (const dx of [0,.82,1.625]) box(out,left+dx,y+.902,z-.06,.055,1.404,.095,"wood",1.03);
    for (const h of [.90,1.79,2.27]) box(out,left,y+h,z-.06,1.68,.041,.093,"wood",1.18);
    out.push({points:[[left+.058,y+.944,z+.004],[right-.062,y+.944,z+.004],
      [right-.062,y+2.254,z+.004],[left+.058,y+2.254,z+.004]],material:"glass",glazing:true});
    box(out,center-.641,y+.20,z-.222,1.282,.445,.11,"dark",.75);
    for (let i=0;i<12;i++) {
      const x=center-.69+i*.119;
      box(out,x,y+.186,z-.282,.076,.49,.158,"hallRiser",.94+noise(i)*.27);
      box(out,x+.012,y+.219,z-.29,.028,.429,.016,"metal",1.16);
    }
    for (const h of [.241,.606]) box(out,center-.715,y+h,z-.242,1.43,.052,.10,"metal",1.03);
    box(out,center-.848,y+.095,z-.205,.034,.57,.031,"metal",.93);
    box(out,center-.848,y+.606,z-.205,.165,.029,.031,"metal",1.05);
  }

  function skyline(out) {
    for (const [x,z,w,rows,cols] of [[121.6,29.3,10.7,5,4],[131.8,21.8,8.0,6,4],[143.7,26.8,12.1,7,5],[153.5,35.9,12.2,8,5],[111.7,38.2,12.7,7,6]]) {
      const h=rows*2.50;
      box(out,x,0,z,w,h,7.3,"concrete",.84);
      box(out,x-.08,h-.13,z-.13,w+.16,.20,7.52,"metal",.84);
      box(out,x+.42,h,z+1.13,w*.53,.49,4.7,"plaster",.89);
      for (let row=0;row<rows;row++) {
        const y=.70+row*2.50;
        box(out,x,y-.42,z-.103,w,.084,.11,"hallRiser",1.11);
        for (let col=0;col<cols;col++) {
          const wx=x+.50+col*(w-.61)/cols;
          const lit=(row*13+col*5+rows)%14===8;
          box(out,wx,y,z-.071,1.07,1.34,.08,"dark",.88);
          box(out,wx+.065,y+.07,z-.087,.94,1.20,.02,lit ? "windowGlow" : "puddle",.84+noise(row*11+col)*.48);
          box(out,wx+.509,y+.08,z-.118,.045,1.18,.03,"metal",.83);
        }
      }
    }
  }

  const backEdge = [[upperLeft,9.34],[134.66,9.38],[135.01,9.45],[135.29,9.36],[135.55,9.46],[135.86,9.39],
    [136.17,9.43],[136.43,9.31],[136.76,9.38],[137.01,9.34],[hallRight,9.45]];
  const windowEdge = [[upperLeft,11.59],[134.58,11.65],[134.96,11.69],[135.25,11.64],[135.41,11.75],[135.80,11.66],
    [136.10,11.63],[136.42,11.70],[136.69,11.64],[137.06,11.69],[hallRight,11.60]];

  function crackedLip(out,edge,start) {
    for (let i=0;i<edge.length-1;i++) {
      const [x0,z0]=edge[i], [x1,z1]=edge[i+1];
      const bottom=floor4-.39-noise(i+1)*.12;
      const a=[x0,floor4,z0], b=[x1,floor4,z1];
      face(out,[[x0,floor4,start],[x1,floor4,start],b,a],"hallFloor",.95);
      face(out,[a,b,[x1-.035,bottom,z1+(start-z1)*.094],[x0+.025,bottom,z0+(start-z0)*.09]],"concrete",.75+noise(i)*.41);
      face(out,[[x0,floor4-.51,start],[x1,floor4-.51,start],
        [x1-.035,bottom,z1+(start-z1)*.094],[x0+.025,bottom,z0+(start-z0)*.09]],"hallCeiling",.85);
      if (i%2===0) {
        const tip=mix(x0,x1,.47);
        box(out,tip,bottom-.19,z0,.020,.29,.020,"metal",1.07,{tiltX:(i%4-.8)*.21,pivotZ:z0,pivotY:bottom});
      }
    }
  }

  function slab(out,heightFactor=1) {
    const high=mix(floor4,floor4+.11,1-heightFactor);
    const low=mix(floor4-.47,landing,heightFactor);
    const stations=10;
    const at=(x,t,offset=0)=>[x,mix(low,high,t)+offset,mix(rampStart,rampEnd,t)];
    const rim=(side,i)=>at(side+(side===rampLeft ? 1 : -1)*.14*noise(i*11+side),i/stations);
    const bottom=(point,i)=>[point[0],point[1]-.17-.10*noise(i*7+4),point[2]];
    for (let i=0;i<stations;i++) {
      const a=rim(rampLeft,i),b=rim(rampRight,i),c=rim(rampRight,i+1),d=rim(rampLeft,i+1);
      face(out,[a,b,c,d],"hallRiser",1.10+noise(i*3)*.10);
      face(out,[a,d,bottom(d,i+1),bottom(a,i)],"concrete",.83);
      face(out,[b,c,bottom(c,i+1),bottom(b,i)],"concrete",.89);
      if (i===0) face(out,[a,b,bottom(b,i),bottom(a,i)],"hallRiser",.90);
    }
    for (const [i,t] of [.16,.34,.48,.72,.90].entries()) {
      const start=mix(rampLeft+.10,rampRight-.64,noise(i+9));
      const span=.24+.37*noise(i+28);
      for (let j=0;j<4;j++) {
        const x=start+span*j/4,n=start+span*(j+1)/4;
        const bend=t+(noise(i*14+j)-.5)*.045,next=t+(noise(i*14+j+1)-.5)*.045;
        face(out,[at(x,bend,.006),at(n,next,.006),at(n,next+.004,.006),at(x,bend+.007,.006)],
          "hallRiser",.58+i%3*.065);
      }
    }
  }

  function rubble(out, x, y, z, count, radius, seed=0, type="concrete") {
    for (let i=0;i<count;i++) {
      const n=seed+i*7, angle=noise(n+.81)*Math.PI*2;
      const r=radius*(.21+noise(n+4)*.79), size=.029+noise(n+7)**2*.23;
      box(out,x+Math.cos(angle)*r,y+.005,z+Math.sin(angle)*r,size,size*(.35+noise(n+2)*.34),size*.74,
        i%9===8 ? "metal" : type,.79+noise(n+3)*.47,{yaw:angle});
    }
  }

  function hall3(out,subjects) {
    pavement(out,hallLeft,landing,threshold,hallRight-hallLeft,farWindow-threshold);
    wallX(out,hallLeft-.12,landing,threshold,farWindow-threshold);
    wallX(out,hallRight,landing,threshold,farWindow-threshold,.96);
    box(out,hallLeft,landing+ceiling,threshold,hallRight-hallLeft,.18,4.98,"hallCeiling",1.18);
    box(out,hallLeft,landing+ceiling,11.85,hallRight-hallLeft,.18,farWindow-11.85,"hallCeiling",1.03);
    window(out,landing);
    for (const [i,z] of [5.02,6.99,9.34,11.81].entries()) {
      aptDoor(out,subjects,landing,i%2 ? 1 : -1,z,301+i);
    }
    grime(out,landing,hallLeft,1,threshold,9.21,17);
    grime(out,landing,hallRight,-1,threshold,9.21,127);
    for (const z of [5.54,8.04,12.38]) lamp(out,center,landing+ceiling,z);
    sprite(subjects,number(3,"#4d6b46"),hallLeft+.013,landing+1.81,4.58,.22,.33,{sideX:0,sideZ:1,shade:.95});
    box(out,hallRight-.139,landing+1.31,7.99,.138,.26,.25,"metal",1.08);
    box(out,hallRight-.146,landing+1.51,8.07,.008,.035,.092,"diffuser",.63);
    box(out,hallRight-.099,landing,8.106,.094,1.411,.024,"rail",.89);
    rubble(out,hallLeft+.26,landing,6.16,12,.23,18);
    rubble(out,hallRight-.27,landing,12.43,16,.21,61);
  }

  function hall4(out,subjects,broken) {
    pavement(out,landingLeft,floor4,threshold,hallRight-landingLeft,4.77);
    pavement(out,upperLeft,floor4,8.97,hallRight-upperLeft,.11);
    pavement(out,upperLeft,floor4,11.91,hallRight-upperLeft,farWindow-11.91);
    box(out,landingLeft,floor4+ceiling,threshold,hallRight-landingLeft,.18,4.77,"hallCeiling",1.19);
    box(out,upperLeft,floor4+ceiling,8.97,hallRight-upperLeft,.18,farWindow-8.97,"hallCeiling",1.13);
    wallX(out,landingLeft-.12,floor4,threshold,4.77);
    wallX(out,upperLeft-.12,floor4,8.97,farWindow-8.97);
    wallX(out,hallRight,floor4,threshold,farWindow-threshold);
    wallZ(out,landingLeft,floor4,8.81,upperLeft-landingLeft);
    box(out,upperLeft-.12,landing+ceiling,8.97,hallLeft-upperLeft+.12,.49,farWindow-8.97,"hallRiser",1.02);
    box(out,hallRight,landing+ceiling,8.97,.12,.49,farWindow-8.97,"hallRiser",1.02);
    window(out,floor4,upperLeft);
    aptDoor(out,subjects,floor4,1,5.93,401);
    for (const z of [5.69,8.61,12.31]) lamp(out,center,floor4+ceiling,z);
    lamp(out,133.10,floor4+ceiling,5.53,.61);
    sprite(subjects,number(4,"#4c6c47"),center+1.13,floor4+1.44,farWindow-.092,.55,.72,
      {sideX:1,sideZ:0,shade:1.04});
    grime(out,floor4,hallRight,-1,5.11,8.20,75);
    grime(out,floor4,upperLeft,1,9.01,4.26,311);
    grime(out,floor4,landingLeft,1,4.58,4.05,19);
    if (broken) {
      crackedLip(out,backEdge,9.08);
      crackedLip(out,windowEdge,11.91);
      rubble(out,136.90,floor4,12.03,14,.35,22);
      rubble(out,134.92,floor4,8.83,14,.25,28);
    } else {
      pavement(out,upperLeft,floor4,9.08,hallRight-upperLeft,2.83);
      box(out,hallLeft,landing+ceiling,9.18,hallRight-hallLeft,.16,2.67,"hallCeiling",1.18);
    }
  }

  function extinguisher(out,subjects) {
    const {x,z}=extinguish;
    const y=floor4+1.05;
    const bands=[[0,.068],[.053,.093],[.316,.093],[.382,.063],[.41,.039]];
    const point=(side,[h,r]) => [x+Math.cos(side*Math.PI/4)*r,y+h,z+Math.sin(side*Math.PI/4)*r];
    for (let side=0;side<8;side++) {
      for (let row=0;row<bands.length-1;row++) {
        face(out,[point(side,bands[row]),point(side+1,bands[row]),point(side+1,bands[row+1]),point(side,bands[row+1])],
          "liftRed",1.09+.25*Math.sin((side+.5)*Math.PI/4));
      }
    }
    box(out,x-.062,y-.025,z-.053,.124,.038,.108,"dark",.93);
    box(out,x-.031,y+.392,z-.027,.062,.060,.051,"metal",1.30);
    box(out,x-.084,y+.445,z-.021,.154,.023,.042,"dark",1.20,{yaw:.14});
    box(out,x+.038,y+.369,z-.032,.099,.030,.041,"dark",1.04,{yaw:-.32});
    box(out,x+.118,y+.201,z+.011,.028,.181,.030,"dark",.99);
    box(out,x+.078,y+.163,z+.011,.074,.050,.042,"dark",1.02,{yaw:.18});
    const label=image("ext-label",13,17,ctx => {
      ctx.fillStyle="#cfbea0";
      ctx.fillRect(0,0,13,17);
      ctx.fillStyle="#9f2920";
      ctx.fillRect(0,0,13,4);
      ctx.fillRect(2,7,9,1);
      ctx.fillRect(2,10,7,1);
      ctx.fillRect(2,13,9,1);
    });
    sprite(subjects,label,x,y+.108,z+.091,.092,.116,{sideX:-1,sideZ:0,shade:.99});
  }

  function liftFront(out,subjects,broken,afterBlast,breakAge) {
    const left=center-.86, right=center+.86;
    const z=threshold+.025;
    box(out,left-.093,floor4,z,.162,2.23,.20,"cabSteel",1.16);
    box(out,right-.072,floor4,z,.166,2.23,.20,"cabSteel",1.16);
    box(out,left-.093,floor4+2.151,z,1.906,.160,.20,"cabSteel",1.24);
    box(out,left-.065,floor4-.025,z,1.85,.044,.28,"grate",1.28);
    box(out,center-.286,floor4+2.334,z-.025,.572,.183,.105,"metal",1.26);
    box(out,center-.245,floor4+2.360,z+.078,.490,.127,.040,"dark",.53);
    const display=afterBlast ? image("fault",28,12,ctx => {
      ctx.fillStyle="#ed653d";
      for (let i=0;i<5;i++) {
        ctx.fillRect(8+i,i+3,1,1);
        ctx.fillRect(8+i,7-i,1,1);
        ctx.fillRect(18+i,i+3,1,1);
        ctx.fillRect(18+i,7-i,1,1);
      }
    }) : number(4,broken ? "#9a2c25" : "#92644a");
    sprite(subjects,display,center,floor4+2.374,z+.123,afterBlast ? .37 : .075,.102,
      {sideX:-1,sideZ:0,shade:1.17});
    box(out,center-.999,floor4+1.014,z+.073,.101,.208,.060,"metal",1.22);
    box(out,center-.969,floor4+1.087,z+.137,.036,.038,.010,"liftLamp",.65);
    if (!broken) {
      box(out,left+.058,floor4+.018,z+.035,.798,2.127,.076,"cabSteel",1.23,{decal:{id:"fourth-lift-left",axis:"x"}});
      box(out,center+.010,floor4+.018,z+.033,.794,2.127,.076,"cabSteel",1.12,{decal:{id:"fourth-lift-right",axis:"x"}});
      box(out,center-.009,floor4+.015,z+.112,.019,2.131,.013,"dark",.65,{ignoreDecals:true});
      return;
    }
    box(out,left+.063,floor4-.12,threshold-1.10,1.60,.12,1.39,"grate",.67);
    box(out,left+.047,floor4-.16,threshold-1.17,1.64,2.76,.11,"dark",.51);
    box(out,left-.19,floor4,threshold-1.18,.24,2.40,1.18,"hallRiser",.73);
    box(out,right-.05,floor4,threshold-1.18,.21,2.40,1.18,"hallRiser",.73);
    box(out,left-.03,floor4+2.22,threshold-1.18,1.8,.22,1.18,"dark",.76);
    const spread=ease(breakAge/.28);
    for (const side of [-1,1]) {
      const x=(side<0 ? left+.058 : center+.010)+side*.32*spread;
      const zLeaf=z+.04+.06*spread;
      const sideId=side<0 ? "fourth-lift-left" : "fourth-lift-right";
      const yaw=side*.99*spread;
      const hingeX=side<0 ? x : x+.796;
      box(out,x,floor4+.015,zLeaf,.796,2.127,.075,"cabSteel",1.21,{
        yaw,hingeX,hingeZ:zLeaf,tiltX:side*.13*spread,topInset:[.041,.027,.012,-.018],
        decal:{id:sideId,axis:"x"},
      });
    }
    rubble(out,center+.84,floor4,z+.51,16,.47,221,"hallRiser");
    rubble(out,center-.84,floor4,z+.41,19,.49,91,"hallRiser");
  }

  function stairFront(out,subjects,open,age) {
    const left=stairX-stairWidth/2, right=stairX+stairWidth/2;
    const z=threshold-.018;
    for (const x of [left-.063,right-.014]) box(out,x,floor4,z,.078,2.233,.261,"foyerWood",1.18);
    box(out,left-.063,floor4+2.18,z,stairWidth+.127,.084,.257,"foyerWood",1.14);
    box(out,left+.008,floor4-.019,z,stairWidth-.016,.028,.274,"metal",.83);
    if (!open) {
      box(out,left+.010,floor4+.020,z+.088,stairWidth-.020,2.161,.079,"foyerWood",1.15,{decal:{id:"stair-four",axis:"x"}});
      box(out,left+.113,floor4+.156,z+.169,stairWidth-.226,1.866,.018,"wood",.82,{ignoreDecals:true});
      for (const x of [left+.05,right-.068]) box(out,x,floor4+.067,z+.172,.024,2.044,.013,"foyerWood",1.18,{ignoreDecals:true});
      box(out,left+.134,floor4+.88,z+.177,.051,.157,.021,"metal",1.28,{ignoreDecals:true});
      box(out,left+.117,floor4+.975,z+.189,.094,.031,.029,"metal",1.33,{ignoreDecals:true});
      sprite(subjects,stairSign(),stairX,floor4+1.39,z+.191,.34,.28,{sideX:-1,sideZ:0,shade:1.02});
      return;
    }
    const settle=ease(age/.45);
    for (let i=0;i<3;i++) {
      const width=(stairWidth-.02)/3;
      const shift=(i-1)*settle*.19;
      const y=floor4+.042+Math.sin(settle*Math.PI)*(.38+i*.09);
      const depth=z+.084-settle*(.64+.24*i);
      box(out,left+.01+i*width+shift,y,depth,width,2.161,.077,"foyerWood",1.04-i*.057,{
        tiltX:-1.51*settle,pivotY:y,pivotZ:depth,yaw:(i-1)*.43*settle,
        decal:{id:"stair-four",axis:"x",u0:i*width},
      });
    }
    rubble(out,stairX-.24,floor4,z+.18,12,.44,41,"wood");
  }

  function fourthFacade(out,subjects,state,breakAge,blastAge) {
    const liftLeft=center-.95, liftRight=center+.95;
    const stairLeft=stairX-stairWidth/2, stairRight=stairX+stairWidth/2;
    wallZ(out,landingLeft,floor4,threshold-.10,stairLeft-landingLeft);
    wallZ(out,stairRight,floor4,threshold-.10,liftLeft-stairRight);
    wallZ(out,liftRight,floor4,threshold-.10,hallRight-liftRight);
    box(out,stairLeft,floor4+2.189,threshold-.10,stairWidth,ceiling-2.189,.16,"hallOldPlaster",1.12);
    box(out,liftLeft,floor4+2.249,threshold-.10,liftRight-liftLeft,ceiling-2.249,.16,"hallOldPlaster",1.12);
    liftFront(out,subjects,state.floor4LiftBroken,state.floor4ExtinguisherBlown,breakAge);
    stairFront(out,subjects,state.stairDoorOpen,blastAge);
    if (!state.floor4ExtinguisherBlown) extinguisher(out,subjects);
    else {
      face(out,[[134.27,floor4+.90,threshold+.064],[134.71,floor4+.90,threshold+.065],
        [134.77,floor4+1.55,threshold+.067],[134.40,floor4+1.63,threshold+.064]],"dark",.55);
      box(out,134.25,floor4+.013,threshold+.48,.19,.076,.085,"liftRed",.90,{yaw:-.25});
      rubble(out,134.40,floor4,threshold+.47,11,.40,125);
    }
    const stairs=globalThis.ChumaChapterStairs;
    if (state.stairDoorOpen && stairs) out.push(...stairs.geometry());
  }

  function airborne(out,x,y,z,floor,age,n,type) {
    for (let i=0;i<n;i++) {
      const a=i*2.3999, speed=.33+noise(i)*1.79;
      const s=.016+noise(i+9)**2*(type==="liftRed" ? .100 : .23);
      const h=y+noise(i+6)*.67+(noise(i+2)-.18)*age*2.4-5.3*age*age;
      const drift=Math.min(age,.84);
      box(out,x+Math.cos(a)*drift*speed,Math.max(floor+.018,h),z+Math.sin(a)*drift*speed,s,s*.66,s*.83,
        type,.83+noise(i+17)*.40,{yaw:Math.min(age,1)*3+i,tiltX:Math.min(age,1)*(i%3+1)*.7});
    }
  }

  function plume(age,blast) {
    const step=Math.floor(clamp(age/(blast ? .93 : 1.12))*13);
    const t=step/13;
    return image(`plume${blast ? "blast" : "dust"}${step}`,63,63,ctx => {
      const colors=blast && t<.34 ? ["#fdf6af","#fee16c","#ffa138","#cb4e16","#9d5736"]
        : ["#a79176","#806b58","#8a6c58","#624e43","#51453e"];
      for (let i=0;i<168;i++) {
        const n=i*6;
        const angle=i*2.3999, r=Math.sqrt(noise(n))*mix(17,30,t);
        const lift=noise(n+.81)*t*9, size=1+Math.floor((1-r/34)*noise(n+4)*13);
        const opacity=(1-t)*(.26+noise(n+3)*.51);
        ctx.globalAlpha=opacity;
        ctx.fillStyle=colors[Math.min(4,Math.floor(r/(blast && t<.34 ? 5 : 6)))];
        ctx.fillRect(Math.floor(31+Math.cos(angle)*r),Math.floor(34+Math.sin(angle)*r-lift),size,size);
      }
    });
  }

  function fallen(subjects,sprites,x,y,z,fall,sideX=.91,sideZ=.41) {
    const yaw=Math.atan2(sideZ,sideX)*ease((fall-.44)/.56);
    const side={sideX:Math.cos(yaw),sideZ:Math.sin(yaw)};
    if (fall>.30) {
      const tilt=(Math.PI/2)*ease((fall-.25)/.75);
      if (fall>.76) sprite(subjects,sprites.stain,x-side.sideZ*.57,y+.004,z+side.sideX*.57,1.76,.98,
        {rise:{x:0,y:0,z:1},shade:1.04});
      sprites.demonCorpse.draw(subjects,{
        x,y:y+.014,z,...sprites.demonSize,...side,shade:1.04,
        rise:{x:-side.sideZ*Math.sin(tilt),y:Math.cos(tilt),z:side.sideX*Math.sin(tilt)},groundY:y,
      });
    } else {
      sprite(subjects,fall>.21 ? sprites.falling : fall>.12 ? sprites.kneel : sprites.hurt,x,y,z,sprites.demonSize.width,sprites.demonSize.height,
        {shade:1.07,tiltX:fall*.75});
    }
  }

  function hallDemonPosition(s) {
    const advance=s.activeGoblinFight ? 1-ease(s.demonAttackAge/.37) : 0;
    const shift=s.chapter.passedHallDemon ? ease((s.encounterPassAge+.05)/.24) : 0;
    const drop=s.id==="F03B" ? ease(Math.max(0,(s.progress-.22)*2.5)/.62) : 1;
    return {x:135.68-.80*shift,y:landing+2.66*(1-drop),z:9.30-.36*advance,drop};
  }

  function collapse(out,subjects,s,sprites) {
    const {id,progress:p,chapter,actionAge,shotAge}=s;
    if (!chapter.slabCollapsed) return;
    const age=id==="F03B" ? Math.max(0,(p-.22)*2.5) : 2;
    const {x,y,z,drop}=hallDemonPosition(s);
    slab(out,drop);
    rubble(out,135.02,landing,9.43,27,.41,73);
    rubble(out,137.01,landing,9.75,16,.27,44);
    if (age<1.10) {
      airborne(out,center+.21,floor4-.45,10.38,landing,age,22,"concrete");
      sprite(subjects,plume(age,false),135.48,landing+.039,10.35,2.10,1.74,{shade:.99});
    }
    if (chapter.hallDemonDead) {
      const liveFall=Number.isFinite(s.hallDefeatAge);
      const fall=liveFall ? ease(s.hallDefeatAge/.26) : id==="F03B" ? ease((actionAge-.42)/.34) : 1;
      const slide=liveFall ? fall : 1;
      fallen(subjects,sprites,x-.62*slide,landing,z-.14*slide,fall,.94,.342);
      if (fall>.51) sprite(subjects,sprites.stain,hallLeft+.006,landing+.15,z-.42,1.02,1.59,
        {sideX:0,sideZ:1,shade:.81});
    } else {
      const image=shotAge<.12 ? sprites.hurt
        : drop<.9 || s.activeGoblinFight && s.demonAttackAge<.17 ? sprites.swipe
        : s.activeAim ? sprites.windup : sprites.demon;
      sprite(subjects,image,x,y,z,sprites.demonSize.width,sprites.demonSize.height,{primary:true,shade:1.04});
    }
  }

  function fourthDemon(out,subjects,s,sprites,breakAge,blastAge) {
    if (!s.chapter.floor4LiftBroken) return;
    const step=ease(breakAge/.53);
    const x=center+.06, z=threshold+mix(-.43,.68,step);
    if (s.chapter.floor4ExtinguisherBlown) {
      const fall=ease(blastAge/.34);
      fallen(subjects,sprites,x+.56*fall,floor4,z+.19*fall,fall,.78,.626);
      if (blastAge<.93) {
        const scale=mix(.66,1.92,ease(blastAge/.33));
        sprite(subjects,plume(blastAge,true),extinguish.x,floor4+.71+blastAge*.28,extinguish.z+.11,
          scale,scale*1.12,{shade:blastAge<.26 ? 1.34 : .93});
        airborne(out,extinguish.x,floor4+1.04,extinguish.z+.16,floor4,blastAge,21,"liftRed");
      }
    } else {
      const charge=s.activeGoblinFight ? 1-ease(s.demonAttackAge/.32) : 0;
      const retreat=s.chapter.passedFloor4Demon ? ease((s.encounterPassAge+.03)/.25) : 0;
      const frame=charge>.62 || breakAge<.15 ? sprites.swipe
        : s.activeAim ? sprites.windup : step>.85 ? sprites.demon : sprites.walk[Math.floor(step*9)%4];
      sprite(subjects,frame,x+.57*retreat-.34*charge,floor4,z+.44*charge,
        sprites.demonSize.width,sprites.demonSize.height,{shade:1.07});
      if (breakAge<.68) airborne(out,center,floor4+1.25,threshold+.15,floor4,breakAge,18,"metal");
    }
  }

  const corridorLight = [5.67,8.17,12.51].map(z => ({x:center,y:landing+2.32,z,falloff:.11}));
  const landingLights = [5.79,8.73,12.43].map(z => ({x:center,y:floor4+2.32,z,falloff:.11}));
  landingLights.push({x:133.1,y:floor4+2.43,z:5.63});

  const points = {
    lift:{x:center,y:landing+1.55,z:threshold+.51,yaw:0,pitch:-.01,roll:0},
    hall:{x:135.86,y:landing+1.55,z:7.35,yaw:.026,pitch:-.015,roll:0},
    rubble:{x:135.57,y:landing+1.55,z:7.52,yaw:-.082,pitch:-.39,roll:0},
    window:{x:136.35,y:floor4+1.55,z:11.98,yaw:-.079,pitch:-.134,roll:0},
    turn:{x:136.02,y:floor4+1.55,z:12.19,yaw:Math.PI,pitch:-.167,roll:0},
    edge:{x:135.82,y:floor4+1.52,z:13.21,yaw:Math.PI,pitch:-.43,roll:0},
    takeoff:{x:135.78,y:floor4+1.53,z:11.96,yaw:Math.PI,pitch:-.46,roll:0},
    land:{x:135.72,y:floor4+1.55,z:8.76,yaw:Math.PI,pitch:-.082,roll:0},
    sight:{x:135.77,y:floor4+1.55,z:7.43,yaw:3.37,pitch:-.051,roll:0},
    blast:{x:135.61,y:floor4+1.55,z:7.52,yaw:3.27,pitch:-.32,roll:0},
    stair:{x:stairX-.70,y:floor4+1.55,z:2.79,yaw:Math.PI+.12,pitch:-.53,roll:0},
  };

  function between(a,b,t) {
    return {
      x:mix(a.x,b.x,t), y:mix(a.y,b.y,t), z:mix(a.z,b.z,t), yaw:mix(a.yaw,b.yaw,t),
      pitch:mix(a.pitch,b.pitch,t), roll:mix(a.roll,b.roll,t),
    };
  }

  function curve(age,p,duration,scheduled) {
    const t=Number.isFinite(age) ? age/duration : 0;
    return Math.max(clamp(t),clamp((p-scheduled)/(1-scheduled)));
  }

  function sway(camera,p,amplitude,steps) {
    const amount=Math.sin(Math.PI*p)*amplitude;
    camera.y+=Math.sin(p*Math.PI*steps*2)*amount;
    camera.roll+=Math.sin(p*Math.PI*steps)*amount*.49;
    return camera;
  }

  function stairsApproach(p) {
    const camera=between(points.blast,points.stair,ease(p));
    camera.yaw+=.34*Math.sin(Math.PI*p);
    return sway(camera,p,.034,3);
  }

  function railCamera(s) {
    const p=clamp(s.progress), a=s.actionAge;
    let camera, aim;
    switch (s.id) {
      case "F03A":
        camera=sway(between(points.lift,points.hall,p*.77+ease(p)*.23),p,.047,6);
        camera.roll=.133*(1-ease(p/.35));
        break;
      case "F03B": {
        camera=between(points.hall,{...points.rubble,pitch:mix(-.02,points.rubble.pitch,ease((p-.64)/.31))},ease(p));
        const onset=ease((p-.11)/.11)*(1-ease((p-.26)/.25));
        camera.pitch+=.39*onset;
        camera.roll+=.040*Math.sin(p*53)*onset;
        if (p>(s.activeGoblinFight ? .24 : .42) && s.chapter.slabCollapsed && !s.chapter.hallDemonDead) {
          const {x,y,z}=hallDemonPosition(s);
          aim={x,y:(s.activeGoblinFight ? y : landing)+.97,z,width:.28,height:.31};
          look(camera,aim,ease((p-.39)/.17)*(1-ease((p-.84)/.16))*.81);
        }
        break;
      }
      case "F03C": {
        const t=curve(a,p,1.53,.56);
        const approach=ease(t/.36), ascend=ease((t-.29)/.66), step=ease((t-.93)/.07);
        const leg=p=>Math.sin(p*Math.PI)*Math.sin(p*32)*.055;
        camera=between(points.rubble,points.window,ascend);
        camera.x=mix(points.rubble.x,136.47,approach)-.03*step;
        camera.z=mix(points.rubble.z,rampStart,approach)+(rampEnd-rampStart)*ascend+(points.window.z-rampEnd)*step;
        camera.y=landing+1.55+(floor4-landing)*ascend+leg(ascend);
        camera.pitch+=.36*Math.sin(ascend*Math.PI)-.11*Math.sin(approach*Math.PI)
          +.28*ease(p/.25)*(1-ease(t/.43));
        camera.roll=-.034*Math.sin(ascend*Math.PI);
        if (Number.isFinite(a) && a<.44) {
          aim={x:rampLeft+.087,y:mix(landing,floor4,.46),z:mix(rampStart,rampEnd,.46),width:.22,height:.08};
          look(camera,aim,ease(a/.12)*(1-ease((a-.29)/.15))*.88);
        }
        break;
      }
      case "F04A": {
        const t=ease((p-.32)/.64);
        camera=between(points.window,points.turn,ease(p/.42));
        camera.yaw=points.window.yaw*(1-ease(p/.32))+(Math.PI+.09*Math.sin(Math.PI*t))*t;
        camera.pitch=mix(points.window.pitch,points.turn.pitch,t);
        break;
      }
      case "F04B":
        camera=between(points.turn,points.edge,ease(p/.75));
        aim={x:135.76,y:floor4+.011,z:8.81,width:.65,height:.05};
        break;
      case "F04C": {
        const t=curve(a,p,.69,.65);
        const fly=clamp((t-.24)/.76);
        camera=t<.24 ? between(points.edge,points.takeoff,ease(t/.24)) : between(points.takeoff,points.land,fly);
        camera.y+=.51*4*fly*(1-fly)-.112*Math.sin(Math.PI*ease((fly-.81)/.19));
        camera.pitch-=.245*Math.sin(Math.PI*fly);
        camera.roll=.049*Math.sin(Math.PI*fly);
        if (fly<.15) aim={x:135.76,y:floor4+.011,z:8.61,width:.61,height:.05};
        break;
      }
      case "F04D":
        camera=sway(between(points.land,points.sight,ease(p)),p,.027,3);
        aim=extinguish;
        camera.pitch+=.08*Math.sin(p*55)*Math.sin(p*Math.PI)*(1-ease(p/.52));
        break;
      case "F04E":
        camera=between(points.sight,points.blast,ease(p/.60));
        if (p<.40 || s.activeGoblinFight && !s.chapter.stairDoorOpen) aim=extinguish;
        if (s.chapter.floor4ExtinguisherBlown && Number.isFinite(a)) {
          const age=Math.max(0,a-.08);
          const impulse=1-ease(age/.45);
          camera.pitch-=.15*ease(age/.26)*(1-ease((p-.64)/.14));
          camera.x+=.048*Math.sin(age*39)*impulse;
          camera.y+=.049*Math.sin(age*57)*impulse;
          camera.roll+=.063*Math.sin(age*47)*impulse;
        }
        if (s.chapter.stairDoorOpen && p>.68) camera=between(camera,points.stair,ease((p-.68)/.32));
        break;
      default:
        camera=stairsApproach(p);
        break;
    }
    const upper=s.id.startsWith("F04");
    const climbing=s.id==="F03C";
    const above=upper || (climbing && camera.y>floor4+.51);
    const motion=s.id==="F03A" ? .76 : s.id==="F04D" ? .53 : climbing ? .25 : 0;
    const fov=s.id==="F04A" ? 57+7*(1-ease((p-.32)/.64)) : s.id==="F03A" ? mix(49,54,ease(p/.32))
      : s.id==="F04B" || s.id==="F04C" ? 64 : s.id==="F04E" ? mix(54,76,ease((p-.72)/.28)) : 54;
    return {camera:{...camera,fov,motion,zone:above ? "F04_HALL" : climbing ? "F03_F04_SLAB" : "F03_HALL",
      lamps:above ? landingLights.slice() : corridorLight.slice()},aim};
  }

  const architecture=new Map();
  const city=[];
  skyline(city);
  function rooms(collapsed) {
    const key=Boolean(collapsed);
    if (!architecture.has(key)) {
      const boxes=[],subjects=[];
      hall3(boxes,subjects);
      hall4(boxes,subjects,key);
      architecture.set(key,{boxes,subjects});
    }
    return architecture.get(key);
  }

  function scene(s,sprites,{outsideCab=false}={}) {
    const {id,progress,chapter,actionAge}=s;
    const room=rooms(chapter.slabCollapsed);
    const boxes=room.boxes.slice(), subjects=room.subjects.slice();
    const {camera,aim}=railCamera(s);
    if (Math.cos(camera.yaw)>-.24) boxes.push(...city);
    if (id.startsWith("F03") && !outsideCab) {
      cab(boxes,subjects,landing,.7,chapter);
      if (chapter.liftDemonDead) drawLiftBody(subjects,landing,sprites);
    }
    collapse(boxes,subjects,s,sprites);
    const breakAge=id==="F04D" ? Math.max(0,(progress-.21)*1.37) : 1;
    const blastAge=id==="F04E" ? Math.max(0,actionAge-.08) : 2;
    fourthFacade(boxes,subjects,chapter,breakAge,blastAge);
    fourthDemon(boxes,subjects,s,sprites,breakAge,blastAge);
    if (chapter.floor4ExtinguisherBlown && blastAge<.42) {
      camera.lamps.splice(0,1,{x:extinguish.x,y:extinguish.y,z:extinguish.z+.21});
    }
    const screenBlood=id==="F03B" && Number.isFinite(actionAge) ? .12*ease(1-actionAge/.55) : 0;
    return {camera,boxes,subjects,aim,screenBlood};
  }

  globalThis.ChumaChapterHalls={scene,floor4,stairX,stairsApproach};
})();
