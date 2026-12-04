(function () {
  "use strict";

  const { goblin, enemy, shadow, stroke } = window.Level3RunnerSprites;
  const { project, shape, plane, hash, rockFace, material, materialFacet, palettes, drawCorner, draw: drawWorld } = window.Level3RunnerWorld;
  const FOOT = 1.42;
  const SPEED = 8.6;
  const solid = ["#543831","#745248","#996c50","#b28659"];
  const clamp = value => Math.max(0, Math.min(1, value));
  const smooth = value => { const p = clamp(value); return p * p * (3 - 2 * p); };

  function boxPlatform(ctx, z, back, lane, width, height, turn, moss = false) {
    const surface = moss ? ["#736437", "#484735", "#938347", "#413a2a"] : ["#bb7435", "#643d2a", "#d3904c", "#523230"];
    const left = lane - width;
    const right = lane + width;
    shape(ctx, surface[3], [project(z,left,height,turn),project(z,right,height,turn),project(z,right,0,turn),project(z,left,0,turn)]);
    for (let col=0;col<3;col++) {
      const a=left+(right-left)*col/3;
      const b=left+(right-left)*(col+1)/3;
      const middle=(back+z)/2;
      plane(ctx,surface[col%2],z,middle,a,b,turn,height);
      plane(ctx,surface[(col+1)%2],middle,back,a,b,turn,height);
      stroke(ctx,solid[1],1.2,[project(z,a,height,turn),project(z,a,0,turn)]);
    }
    for (let i=0;i<42;i++) {
      const w=hash(i+44);
      const [x,y,s]=project(z,left+(right-left)*w,hash(i*79)*height,turn);
      ctx.fillStyle=solid[i%3];
      ctx.fillRect(x|0,y|0,Math.max(1,3*s),1);
    }
    stroke(ctx,surface[2],1.2,[project(z,left,height,turn),project(z,right,height,turn)]);
    stroke(ctx,solid[2],1.35,[project(z,right,height,turn),project(back,right,height,turn),project(back,left,height,turn),project(z,left,height,turn)]);
  }

  function log(ctx,z,turn,drop) {
    const [x,y,s]=project(z,0,10+drop,turn);
    const lx=x-110*s;
    const rx=x+110*s;
    const radius=13*s;
    shadow(ctx,x,project(z,0,0,turn)[1],111*s,6*s,.37);
    shape(ctx,"#2a181a",[[lx-5*s,y-radius],[rx-2*s,y-radius],[rx+6*s,y-7*s],[rx+5*s,y+9*s],[rx,y+radius],[lx-4*s,y+radius],[lx-9*s,y+7*s],[lx-9*s,y-7*s]]);
    for(let i=0;i<5;i++) {
      const stripe=y-radius+(i+.5)*radius*.35;
      stroke(ctx,["#a76338","#c47c41","#a76937","#73402b","#4f2c23"][i],radius*.38,[[lx-2*s,stripe],[x-8*s,stripe+(i%2)*2],[rx-2*s,stripe]]);
    }
    for (let i=0;i<22;i++) {
      const a=lx+hash(i*73)*190*s;
      const b=a+(hash(i*62)*16+3)*s;
      const oy=y+(hash(i*17)-.5)*radius*1.6;
      stroke(ctx,i%2?"#a5653d":"#513224",1,[[a,oy],[b,oy+1]]);
    }
    for(const ring of [lx+24*s,rx-23*s]) {
      stroke(ctx,"#342b30",10*s,[[ring,y-radius],[ring,y+radius]]);
      stroke(ctx,"#776160",4*s,[[ring-2*s,y-radius],[ring-2*s,y+radius]]);
      ctx.fillStyle="#cb9d71";
      ctx.fillRect((ring-2*s)|0,(y-6*s)|0,Math.ceil(2*s),Math.ceil(2*s));
    }
  }

  function spikes(ctx,z,turn,up) {
    plane(ctx,"#301f22",z-.25,z+.46,-1.34,1.34,turn);
    plane(ctx,"#6e5250",z-.18,z+.31,-1.32,1.32,turn);
    for(let i=0;i<8;i++) {
      const lane=-1.16+i*.332;
      const [x,y,s]=project(z,lane,0,turn);
      shadow(ctx,x,y,8*s,3*s,.79);
      if(up<.02) continue;
      const h=(24+i%2*4)*up*s;
      shape(ctx,"#292027",[[x-5*s,y],[x-2*s,y-h*.78],[x+2*s,y-h],[x+6*s,y]]);
      shape(ctx,"#a79991",[[x-4*s,y-1],[x-1*s,y-h*.78],[x+2*s,y-h],[x+1*s,y]]);
      stroke(ctx,"#eee2bf",1,[[x-1*s,y-h*.53],[x+1*s,y-h*.85]]);
    }
  }

  function fog(ctx, x, y, w, h, opacity, time) {
    if(opacity <= 0) return;
    ctx.save();
    ctx.globalAlpha=clamp(opacity);
    ctx.translate(x,y);
    ctx.scale(w,h);
    for (let i=0;i<8;i++) {
      const ox=Math.sin(time*.85+i*2.7)*.53;
      const oy=Math.sin(time*.6+i*3.3)*.51;
      const glow=ctx.createRadialGradient(ox,oy,.01,ox,oy,.54+hash(i+94)*.31);
      glow.addColorStop(0,"#a799a886");
      glow.addColorStop(.52,"#8e899f46");
      glow.addColorStop(1,"#b9a3a300");
      ctx.fillStyle=glow;
      ctx.fillRect(-1.6,-1.6,3.2,3.2);
    }
    ctx.restore();
  }

  function arch(ctx,z,turn,time,opacity) {
    const [x,y,s]=project(z,0,0,turn);
    ctx.save();
    ctx.globalAlpha=clamp(opacity);
    for(let i=0;i<=12;i++) {
      const a=Math.PI*(i/12);
      const ox=x+Math.sin(a-Math.PI/2)*139*s;
      const oy=y-Math.sin(a)*163*s;
      rockFace(ctx,ox,oy,31*s,30*s,palettes.mine,i*149);
    }
    ctx.restore();
    fog(ctx,x,y-65*s,143*s,106*s,opacity,time);
  }

  function crack(ctx,x,y,s,which) {
    const p=which?"#ffe1a0":"#e89963";
    for(let i=0;i<7;i++) {
      const angle=Math.PI*1.25+i*.61;
      const r=(17+hash(i*77)*36)*s;
      const a=[x+Math.cos(angle)*r*.39,y+Math.sin(angle)*r*.18];
      const b=[x+Math.cos(angle+.13)*r,y+Math.sin(angle+.13)*r*.56];
      stroke(ctx,"#261b24",2.45*s,[[x,y],a,b]);
      stroke(ctx,p,Math.max(.5,s),[[x,y-1],a,b]);
    }
  }

  function arc(ctx,x,y,s,a,strong = false) {
    if(a<.05) return;
    const radius=(45+65*a)*s;
    ctx.save();
    ctx.globalAlpha=clamp(1.65-a);
    const poses=[];
    for(let i=0;i<=12;i++) {
      const angle=-.2+i*.185;
      poses.push([x+Math.cos(angle)*radius,y+Math.sin(angle)*radius*.29]);
    }
    stroke(ctx,strong?"#ad3527":"#ac523d",8*s,poses);
    stroke(ctx,strong?"#ffb545":"#e3a057",4*s,poses);
    stroke(ctx,"#ffe6ad",1.1*s,poses);
    ctx.restore();
  }

  function dust(ctx,x,y,age,strength,tone=["#8a5033", "#c98e57", "#f0aa68"]) {
    if(age<0 || age>.72 || strength<=0) return;
    ctx.save();
    for(let i=0;i<24;i++) {
      const a=hash(i*73+17)*Math.PI*2;
      const v=(12+hash(i*11)*74)*strength;
      const oy=y-v*age*(1.2+Math.sin(a)) + 35*age*age;
      const ox=x+Math.cos(a)*age*v;
      const size=(1+Math.floor(hash(i*44)*4))*Math.min(1,(.75-age)*4);
      ctx.globalAlpha=clamp((.73-age)*2.1);
      ctx.fillStyle=tone[i%3];
      ctx.fillRect(ox|0,oy|0,size,Math.max(1,size*.7));
    }
    ctx.restore();
  }

  function armorArm(ctx,z,turn,spin,time=0) {
    const [x,y,s]=project(z,0,4,turn);
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(s,s);
    ctx.rotate(.1+spin);
    shape(ctx,"#251e23",[[-47,-9],[-30,-14],[-13,-11],[13,-9],[25,-10],[34,-3],[31,8],[-46,9]]);
    shape(ctx,"#7c523d",[[-45,-7],[-31,-12],[-14,-8],[13,-7],[25,-8],[32,-2],[28,6],[-42,7]]);
    stroke(ctx,"#bf8351",1.7,[[-45,-6],[-31,-11],[-15,-7],[11,-6],[26,-7]]);
    stroke(ctx,"#4a312a",4,[[-26,-10],[-24,7]]);
    stroke(ctx,"#4a312a",3,[[13,-7],[15,6]]);
    if (time) stroke(ctx,"#c56753",2,[[-45,-4],[-44,4]]);
    ctx.restore();
  }

  function spear(ctx,z,turn,flight) {
    const [x,y,s]=project(z,-.3+flight*.6,14,turn);
    stroke(ctx,"#4b3027",3*s,[[x-94*s,y+13*s],[x+62*s,y-4*s]]);
    stroke(ctx,"#a6764f",1*s,[[x-94*s,y+12*s],[x+62*s,y-5*s]]);
    shape(ctx,"#352a2a",[[x+57*s,y-11*s],[x+83*s,y-7*s],[x+62*s,y+6*s]]);
    shape(ctx,"#b6aca1",[[x+57*s,y-10*s],[x+80*s,y-7*s],[x+62*s,y+2*s]]);
  }

  function television(ctx,z,turn,time) {
    const [x,y,s]=project(z,-1.54,10,turn);
    const glow=ctx.createRadialGradient(x,y-25*s,1,x,y-25*s,29*s);
    glow.addColorStop(0,"#6ac0ffc9");
    glow.addColorStop(1,"#4a94dd00");
    ctx.fillStyle=glow;
    ctx.fillRect(x-31*s,y-56*s,62*s,60*s);
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(s,s);
    shape(ctx,"#412923",[[-24,-1],[22,-1],[27,9],[18,26],[14,26],[14,10],[-15,10],[-18,26],[-23,26]]);
    stroke(ctx,"#8f5c3c",3,[[-23,1],[23,1]]);
    stroke(ctx,"#948478",1.4,[[-7,-31],[2,-22],[11,-37]]);
    shape(ctx,"#242331",[[-24,-26],[-19,-31],[18,-31],[23,-27],[23,-4],[20,-1],[-22,-1],[-25,-6]]);
    shape(ctx,"#5b5772",[[-21,-24],[-17,-28],[15,-28],[18,-25],[18,-4],[-20,-4]]);
    shape(ctx,"#2e6a9c",[[-17,-22],[-13,-25],[11,-25],[15,-22],[14,-7],[-16,-7]]);
    for(let j=0;j<7;j++) {
      const scan=Math.sin(time*8+j);
      stroke(ctx,j%2?"#5499b6":"#6eafcc",.5,[[-15,-23+j*2],[13,-23+j*2+scan*.4]]);
    }
    const face=Math.sin(time*11)>.35;
    shape(ctx,face?"#cbe2af":"#d5e9fb",face?[[-10,-20],[-4,-23],[4,-23],[8,-19],[4,-13],[-4,-12]]:[[-6,-23],[8,-16],[-6,-10]]);
    ctx.fillStyle="#bb9070";
    ctx.fillRect(19,-22,2,2);
    ctx.fillRect(19,-16,2,2);
    ctx.restore();
  }

  function cereal(ctx,z,turn,height,time) {
    const [x,y,s]=project(z,0,height+8+Math.sin(time*11)*2,turn);
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(s,s);
    ctx.rotate(Math.sin(time*4)*.1);
    shape(ctx,"#371d26",[[-23,-8],[23,-8],[23,7],[-24,7]]);
    shape(ctx,"#783e72",[[-22,-6],[22,-6],[22,5],[-22,5]]);
    stroke(ctx,"#e9ad63",1,[[-21,-6],[21,-6]]);
    if (s>.38) {
      ctx.font="bold 7px monospace";
      ctx.fillStyle="#f3bb62";
      ctx.textAlign="center";
      ctx.fillText("ХРУТКА",0,2.7);
    }
    ctx.restore();
  }

  function woodenCross(ctx,z,turn,tilt,raise=0) {
    const [x,y,s]=project(z,0,raise,turn);
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(s,s);
    const up=1-clamp(tilt);
    shadow(ctx,0,6,36,up*3+4,.37);
    const head=-10-up*69;
    const leg=(1-up)*31;
    const beam=up?13:14;
    const bar=head*.6;
    shape(ctx,"#352029",[[-beam/2,leg],[-beam/2+tilt*7,head],[beam/2+tilt*7,head],[beam/2,leg+1]]);
    shape(ctx,"#905633",[[-beam/2+2,leg-1],[-beam/2+2+tilt*7,head+1],[beam/2+tilt*7-1,head+1],[beam/2-2,leg-1]]);
    stroke(ctx,"#ba7549",1.4,[[-3,leg-2],[2,head+3]]);
    shape(ctx,"#502d29",[[-34,bar-4],[34,bar-7],[36,bar+5],[-34,bar+7]]);
    shape(ctx,"#ac6842",[[-32,bar-3],[32,bar-6],[33,bar+2],[-32,bar+5]]);
    stroke(ctx,"#e3a071",1.4,[[-31,bar-3],[31,bar-5]]);
    stroke(ctx,"#55332b",1.1,[[-26,bar+1],[22,bar-1]]);
    stroke(ctx,"#e09a67",1,[[-3,bar-6],[2,bar+7]]);
    ctx.restore();
  }

  function waterMouth(ctx,z,turn,time,opacity) {
    const [x,y,s]=project(z,0,0,turn);
    ctx.save();
    ctx.globalAlpha=opacity;
    const blue=ctx.createRadialGradient(x,y-4*s,0,x,y,100*s);
    blue.addColorStop(0,"#78ceee99");
    blue.addColorStop(.4,"#4c91c575");
    blue.addColorStop(1,"#417ab100");
    ctx.fillStyle=blue;
    ctx.fillRect(x-100*s,y-100*s,200*s,106*s);
    plane(ctx,"#173d66",z,42,-1.55,1.55,turn);
    for(let i=0;i<36;i++) {
      const wave=project(z+hash(i*79)*(42-z),(hash(i*37)-.5)*2.9,0,turn);
      const width=(2+hash(i*31)*11)*wave[2];
      const ww=wave[0]+Math.sin(time*8+i)*wave[2]*2;
      stroke(ctx,i%2?"#387496":"#6fb3d5",1,[[ww-width,wave[1]],[ww,wave[1]-.5],[ww+width,wave[1]]]);
    }
    ctx.restore();
  }

  function ramp(ctx,z,turn) {
    const a=project(z,-.79,0,turn),b=project(z,.79,0,turn);
    const c=project(z+1.6,.79,15,turn),d=project(z+1.6,-.79,15,turn);
    shape(ctx,"#40303a",[a,b,c,d]);
    for(let i=0;i<7;i++) {
      const f=i/7;
      stroke(ctx,i%2?"#905b45":"#b17f53",2,[[a[0]+(d[0]-a[0])*f,a[1]+(d[1]-a[1])*f],[b[0]+(c[0]-b[0])*f,b[1]+(c[1]-b[1])*f]]);
    }
    stroke(ctx,"#b09a90",2,[a,d,c,b]);
  }

  function heart(ctx,z,turn,time,visible) {
    if (!visible) return;
    const [x,y,s]=project(z,0,29+Math.sin(time*7)*4,turn);
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(s,s);
    shape(ctx,"#381a25",[[-10,-1],[-10,-6],[-6,-9],[-2,-9],[0,-6],[2,-9],[6,-9],[10,-6],[10,-1],[0,9]]);
    shape(ctx,"#ef6046",[[-8,-2],[-8,-5],[-5,-7],[-2,-7],[0,-4],[2,-7],[5,-7],[8,-5],[8,-1],[0,7]]);
    stroke(ctx,"#ffd399",1.4,[[-6,-4],[-5,-5],[-3,-5]]);
    ctx.restore();
  }

  function wake(ctx,x,y,time,strength,waterline=216) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0,0,384,waterline);
    ctx.clip();
    ctx.globalAlpha=.59*strength;
    for (const direction of [-1,1]) for(let i=0;i<5;i++) {
      const bend=4*Math.sin(time*8+i*1.1);
      const points=[[x+direction*(9+i*2),y-i*2],[x+direction*(16+i*3),y+5-i+bend*.23],[x+direction*(26+i*5),y+9-i+bend],[x+direction*(37+i*6),y+18+bend*.66]];
      stroke(ctx,i%2?"#a3d8f6":"#75ade1",i<2?2:1,points);
    }
    for(let i=0;i<44;i++) {
      const phase=(time*(1.5+i%4*.42)+hash(i*37))%1;
      const sign=i%2?1:-1;
      const xx=x+sign*(10+phase*(23+hash(i*79)*30));
      const yy=y-6-phase*(12+hash(i*19)*12)+29*phase*phase;
      ctx.globalAlpha=(1-phase)*.75*strength;
      ctx.fillStyle=["#c8eef7","#8bc9e9","#63a9d8"][i%3];
      ctx.fillRect(xx|0,yy|0,i%9===0?3:2,i%5===0?2:1);
    }
    ctx.restore();
  }

  function pit(ctx,z,turn) {
    const left=project(z,-1.45,0,turn),right=project(z,1.45,0,turn);
    const far=project(z+2.8,1.45,0,turn),farLeft=project(z+2.8,-1.45,0,turn);
    shape(ctx,"#211b25",[left,right,far,farLeft]);
    const low=7+left[2]*8;
    shape(ctx,"#4d3e2d",[farLeft,far,[far[0],far[1]+low],[farLeft[0],farLeft[1]+low]]);
    stroke(ctx,"#b08e51",2,[farLeft,far]);
    for(let i=0;i<13;i++) {
      const x=left[0]+(right[0]-left[0])*i/13;
      const xf=farLeft[0]+(far[0]-farLeft[0])*i/13;
      shape(ctx,i%2?"#715941":"#897248",[[x-3,left[1]],[x-6,left[1]-2],[x+9,left[1]],[x+4,left[1]+5]]);
      stroke(ctx,i%2?"#3c322b":"#6e5337",1,[[xf,far[1]],[xf+3,far[1]+low*.71]]);
    }
  }

  function flower(ctx,z,turn,open,time) {
    const [x,y,s]=project(z,0,0,turn);
    const flare=smooth(open);
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(s,s);
    for(let i=0;i<13;i++) {
      const angle=-Math.PI*.99+i*(Math.PI*.98/12);
      const cx=Math.cos(angle),cy=Math.sin(angle);
      const length=86+hash(i*17)*37+flare*47;
      const width=28+hash(i*76)*13;
      const ox=cx*flare*54;
      const oy=-4+cy*flare*66;
      ctx.save();
      ctx.translate(ox,oy);
      ctx.rotate(angle+Math.PI*.5 + Math.sin(time*3+i)*.037);
      shape(ctx,"#451d26",[[-width*.57,6],[-width,-length*.48],[-width*.77,-length*.7],[-width*.24,-length*.77],[0,-length],[width*.13,-length*.74],[width*.63,-length*.66],[width,-length*.39],[width*.6,3]]);
      shape(ctx,i%2?"#9c382b":"#ad432e",[[-width*.51,3],[-width*.89,-length*.48],[-width*.61,-length*.69],[0,-length*.94],[width*.1,-length*.73],[width*.54,-length*.63],[width*.87,-length*.41],[width*.54,1]]);
      shape(ctx,"#d3653a",[[-width*.83,-length*.46],[-width*.58,-length*.69],[0,-length*.94],[-width*.1,-length*.7],[width*.3,-length*.55],[width*.63,-length*.38],[width*.01,-length*.48],[-width*.47,-length*.43]]);
      materialFacet(ctx,6,[[-width*.51,3],[-width*.89,-length*.48],[-width*.61,-length*.69],[0,-length*.94],[width*.1,-length*.73],[width*.54,-length*.63],[width*.87,-length*.41],[width*.54,1]],.68,i*72+11);
      stroke(ctx,"#f3924e",1.35,[[0,-length*.87],[-width*.14,-length*.57],[width*.04,-length*.33],[-width*.26,1]]);
      for(let j=0;j<16;j++) {
        const sx=(hash(i*177+j*379)-.5)*width*1.25;
        const sy=-length*(hash(i*73+j*83)*.55+.18);
        ctx.fillStyle=j%3===0?"#eca35a":"#74352b";
        ctx.fillRect(Math.round(sx),Math.round(sy),1+hash(j*53)*4,2);
      }
      ctx.restore();
    }
    ctx.restore();
  }

  function brick(ctx,warm,time) {
    ctx.fillStyle=warm?"#351f21":"#422426";
    ctx.fillRect(0,0,384,216);
    for(let j=0;j<14;j++) for(let i=-1;i<12;i++) {
      const n=j*53+i*219;
      const x=34*i-(j%2)*16;
      const y=j*15;
      const lum=hash(n);
      ctx.fillStyle=["#743c31","#8f442f","#9c4c34","#aa5737"][Math.floor(lum*4)];
      ctx.fillRect(x+1,y+1,32-hash(n+17)*2,13);
      stroke(ctx,lum>.4?"#bf7247":"#a3563c",1,[[x+2,y+2],[x+30,y+2],[x+32,y+4]]);
      for(let k=0;k<8;k++) {
        ctx.fillStyle=k%2?"#63312c":"#ad643e";
        ctx.fillRect(Math.floor(x+2+hash(n+k*23)*28),Math.floor(y+4+hash(n+k*43)*9),1+hash(n+k*71)*4,1);
      }
    }
    for(let row=0;row<3;row++) for(let col=0;col<4;col++) material(ctx,7,col*120-(row%2)*30,row*78,120,78,.62);
    const shadowing=ctx.createLinearGradient(0,0,0,216);
    shadowing.addColorStop(0,warm?"#2819216b":"#301e2350");
    shadowing.addColorStop(.49,"#4e2e2100");
    shadowing.addColorStop(1,"#291b26c9");
    ctx.fillStyle=shadowing;
    ctx.fillRect(0,0,384,216);
    if(warm) {
      const flicker=.88+Math.sin(time*11)*.03;
      for (const x of [70,334]) {
        const light=ctx.createRadialGradient(x,58,2,x,71,79);
        light.addColorStop(0,`rgba(255,179,73,${flicker*.44})`);
        light.addColorStop(1,"#e7a14b00");
        ctx.fillStyle=light;
        ctx.fillRect(x-82,0,164,168);
        stroke(ctx,"#211821",2,[[x,0],[x,24]]);
        shape(ctx,"#654438",[[x-13,33],[x-8,25],[x+8,25],[x+13,33]]);
        stroke(ctx,"#ffd498",2,[[x-13,33],[x+13,33]]);
      }
    }
  }

  let roomRoute;
  function room(ctx, time, p, outcome) {
    brick(ctx,true,time);
    shape(ctx,"#68412e",[[0,164],[384,164],[384,216],[0,216]]);
    for(let i=0;i<9;i++) {
      const y=165+i*i*.78;
      if (y>217) continue;
      stroke(ctx,i%2?"#a86d42":"#4a3228",1,[[0,y],[384,y]]);
    }
    const hole=clamp((p-.43)/.23);
    ctx.save();
    ctx.translate(122,112);
    ctx.scale(hole,hole);
    shape(ctx,"#311f22",[[-75,-8],[-65,-40],[-43,-52],[-31,-63],[8,-61],[22,-55],[39,-50],[64,-42],[66,-22],[80,-10],[71,7],[66,28],[38,41],[15,45],[-20,44],[-52,31],[-69,15]]);
    const holeEdge=[[-66,-5],[-57,-34],[-29,-49],[5,-53],[30,-45],[56,-34],[67,-11],[61,12],[32,31],[-18,34],[-47,25]];
    if(hole>.01) {
      if(!roomRoute) {
        roomRoute=document.createElement("canvas");
        roomRoute.width=384;
        roomRoute.height=216;
        const plate=roomRoute.getContext("2d");
        plate.imageSmoothingEnabled=false;
        drawWorld(plate,"chase",time,time*SPEED,0,true);
      }
      ctx.beginPath();
      holeEdge.forEach(([x,y],i)=>i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(roomRoute,-73,-58,150,108);
    }
    ctx.restore();
    if(p<.55) crack(ctx,122,105,.7+smooth((p-.23)/.25),false);
    const ringProgress=smooth((p-.5)/.5);
    const ring=235-ringProgress*28;
    shape(ctx,"#202842",[[ring,157],[384,157],[384,193],[ring,193]]);
    shape(ctx,"#253970",[[ring,156],[384,156],[384,174],[ring,179]]);
    stroke(ctx,"#52618c",2,[[ring,177],[384,173]]);
    for (let i=0;i<65;i++) {
      const x=ring+hash(i*97)*(384-ring);
      const y=157+hash(i*33)*17;
      ctx.fillStyle=i%2?"#334b85":"#516091";
      ctx.fillRect(x|0,y|0,1+hash(i)*4,1);
    }
    for (const y of [114,133,150]) {
      stroke(ctx,"#2e1a23",5,[[ring+8,y+5],[384,y]]);
      stroke(ctx,y===114?"#be443d":"#c4a49a",3,[[ring+8,y+5],[384,y]]);
      stroke(ctx,"#edc0a2",.7,[[ring+8,y+4],[384,y-1]]);
    }
    stroke(ctx,"#3e252a",13,[[ring+8,109],[ring+8,173]]);
    stroke(ctx,"#963f3e",8,[[ring+8,109],[ring+8,173]]);
    stroke(ctx,"#de8275",1.5,[[ring+6,108],[ring+6,172]]);
    stroke(ctx,"#30202b",3,[[30,39],[31,67]]);
    shape(ctx,"#552327",[[19,64],[37,62],[44,72],[45,128],[41,138],[25,140],[18,131],[16,74]]);
    shape(ctx,"#a54340",[[21,67],[35,66],[40,73],[41,127],[36,135],[25,136],[19,128],[20,75]]);
    stroke(ctx,"#db7059",2,[[22,75],[23,126],[28,131]]);
    ctx.fillStyle="#bf895b";
    ctx.fillRect(288,55,47,44);
    ctx.fillStyle="#6f352a";
    ctx.font="bold 10px sans-serif";
    ctx.fillText("БОКС",298,67);
    shape(ctx,"#934634",[[299,74],[307,71],[312,74],[312,83],[306,90],[298,85]]);
    shape(ctx,"#a84f38",[[313,73],[322,73],[326,78],[325,85],[319,89],[313,84]]);
    if(p<.44) return;
    const age=clamp((p-.44)/.56);
    dust(ctx,128,171,age*.71,1.35);
    for(let i=0;i<22;i++) {
      const x=122+(hash(i*83)-.5)*(55+age*211);
      const y=146-Math.sin(age*Math.PI)*(43+hash(i*183)*48)+age*(24+hash(i*175)*31);
      const size=2+hash(i*177)*11;
      ctx.save();
      ctx.translate(x,y);
      ctx.rotate((hash(i*139)-.5)*age*5);
      ctx.fillStyle=i%3?"#a65940":"#583431";
      ctx.fillRect(-size*.5,-size*.3,size,size*.6);
      ctx.fillStyle="#c3885e";
      ctx.fillRect(-size*.5,-size*.3,size,1);
      ctx.restore();
    }
    const roll=outcome === "miss";
    const x=101+age*36;
    const y=115+age*63-Math.sin(Math.PI*age)*19;
    shadow(ctx,x,178,15+age*5,4,.45);
    goblin(ctx,x,y,.85+age*.18,"front",time,age>.8?"run":roll?"fall":"jump",.72);
  }

  function draw(ctx, frame) {
    const { section }=frame;
    const fatal=frame.hearts===0 && frame.last?.result==="miss";
    const fallAge=fatal ? Math.max(0,frame.time-frame.last.at) : 0;
    const time=fatal ? Math.min(frame.time,frame.last.at+.36) : frame.time;
    const id=section.id;
    const p=clamp((time-section.start)/(section.end-section.start));
    const event=frame.event ?? frame.current;
    const events=frame.events ?? (event?[event]:[]);
    const outcome=ev=>frame.results?.[ev.id] ?? (event?.id===ev.id?frame.outcome:null)
      ?? (frame.mode==="watch" && time>=ev.start ? "success" : null);
    const stage = name => events.find(ev=>ev.id===name);
    const beat = ev => ev.hit ?? (ev.start+ev.end)*.5;
    const motion=ev=>time-beat(ev);
    const zAt=ev=>FOOT-motion(ev)*SPEED;
    const visual=(ev,before=.57,after=.44)=>Math.sin(Math.PI*clamp((motion(ev)+before)/(before+after)));
    const inputEase=ev=>frame.inputs?.[ev.id] === undefined ? 1 : smooth((time-frame.inputs[ev.id])/.105);
    const chase=id==="chase" || id==="wall";
    const preturn=id==="chase"?smooth(p/.18):1;
    const swerving=id==="chase"&&preturn<1;
    const camera=swerving ? Math.sin(Math.PI*preturn)*.93 : 0;
    const front=chase&&preturn>.57;
    const moments=window.Level3Chart?.moments ?? {};
    ctx.save();
    ctx.imageSmoothingEnabled=false;
    if(fatal) {
      const drop=smooth((fallAge-.18)/.56);
      const settle=smooth(frame.defeatAge ?? 0);
      const scale=1+drop*.11+settle*.045;
      ctx.fillStyle="#22171c";
      ctx.fillRect(0,0,384,216);
      ctx.translate(192+drop*7,108-drop*9-settle*7);
      ctx.rotate(drop*.14+settle*.045);
      ctx.scale(scale,scale);
      ctx.translate(-192,-108);
    }
    const wall=stage("wall");
    const breakAt=moments.wallBreak ?? (wall ? beat(wall)+.39 : section.start+(section.end-section.start)*.74);
    const wallClose=breakAt-.25;
    const wallReverse=breakAt-.14;
    if(id==="wall" && time>wallClose && !fatal) {
      if(time<wallReverse) {
        brick(ctx,false,time);
        crack(ctx,190,103,smooth((time-wallClose)/(wallReverse-wallClose)),false);
      } else {
        const roomProgress=time<breakAt ? .4+.04*clamp((time-wallReverse)/(breakAt-wallReverse))
          : .44+.56*clamp((time-breakAt)/(section.end-breakAt));
        room(ctx,time,roomProgress,wall?outcome(wall):null);
      }
      ctx.restore();
      return;
    }
    const travel=front ? section.start*SPEED-(time-section.start)*SPEED : time*SPEED;
    const launching=moments.surfLaunch ?? (section.start+.1);
    const landDepth=Math.max(.001,FOOT+(launching+.18-time)*SPEED);
    const shore=id==="rock" ? Math.max(0,39*(1-smooth((p-.28)/.46))-.35)
      : id==="water" ? -landDepth : Infinity;
    const corner=id==="turn" ? 1-smooth((p-.2)/.05) : 0;
    if(corner<1) drawWorld(ctx,id,time,travel,camera,front,shore);
    if(corner>0) drawCorner(ctx,time,p,corner,smooth);

    const charX=project(FOOT,0,0,camera)[0];
    const charY=project(FOOT,0,0,camera)[1];
    let vertical=0;
    let lateral=0;
    let move="run";
    let power=0;
    let falls=0;
    const heartsLost=ev=>outcome(ev)==="miss";
    for (const ev of events) {
      const age=motion(ev);
      if(age<-.42 || age>.68) continue;
      const result=outcome(ev);
      if(result==="success") {
        const strength=visual(ev,.32,.55)*inputEase(ev);
        const dash=ev.action==="dash";
        if(dash) lateral=Math.max(lateral,39*strength);
        if(!dash) vertical=Math.max(vertical,(ev.id==="gap"?47:35)*strength);
        if(dash && strength>Math.max(.09,power)) move="dash";
        if(!dash && strength>Math.max(.09,power)) move="jump";
        power=Math.max(power,strength);
      } else if (heartsLost(ev) && age>=0 && age<.52) {
        const hit=Math.sin(Math.PI*clamp(age/.49));
        falls=Math.max(falls,hit);
        if(ev.id==="rock" || ev.id==="gap") vertical=15*falls;
      }
    }
    if(falls>.1) {
      move="fall";
      power=falls;
    }
    if(id==="mine") {
      const logBeat=stage("mine-log");
      const spikeBeat=stage("mine-spikes");
      if(logBeat && zAt(logBeat)>-1) log(ctx,zAt(logBeat),camera,120*(1-smooth((motion(logBeat)+1)/.8)));
      if(spikeBeat && zAt(spikeBeat)>-1) {
        const a=motion(spikeBeat);
        const first=motion(spikeBeat)+beat(spikeBeat)-(moments.spikesWarning ?? beat(spikeBeat)-1.26);
        const up=Math.max(.85*Math.sin(Math.PI*clamp(first/.58)),Math.sin(Math.PI*clamp((a+.18)/.47)));
        spikes(ctx,zAt(spikeBeat),camera,up);
      }
      const reveal=moments.fogReveal ?? section.start+(section.end-section.start)*.76;
      if(time>reveal) {
        const approach=smooth((time-reveal)/(section.end-reveal));
        arch(ctx,3+22*(1-approach),camera,time,smooth((time-reveal)/.5));
      }
    }
    if(id==="guard") {
      const approach=smooth(p/.21);
      const spearBeat=stage("guard-spear");
      const armBeat=stage("guard-arm");
      const swingBeat=stage("guard-sweep");
      const hammerBeat=stage("guard-hammer");
      const hammer=hammerBeat ? visual(hammerBeat,.34,.29) : 0;
      const swing=swingBeat ? visual(swingBeat,.31,.38) : 0;
      const armless=spearBeat ? motion(spearBeat)>.08 : false;
      const [x,y,s]=project(FOOT+11*(1-approach)+12*smooth((p-.83)/.17),.57,0,camera);
      ctx.save();
      ctx.globalAlpha=approach*(1-smooth((p-.91)/.09));
      shadow(ctx,x,y,27*s,5*s,.65);
      const stuck=swingBeat && motion(swingBeat)>.2;
      enemy(ctx,"guard",x,y,s*1.39,time,hammer>swing?"hammer":"sweep",Math.max(hammer,swing),armless,stuck);
      if(hammerBeat && Math.abs(motion(hammerBeat))<.32) crack(ctx,charX,charY-5,smooth((motion(hammerBeat)+.05)/.12),true);
      if(swing>.08) arc(ctx,x-14*s,y-19*s,s,swing);
      if(stuck) {
        const [hx,hy,hs]=project(3,-1.52,17,camera);
        stroke(ctx,"#7e5140",3*hs,[[hx,hy],[hx+25*hs,hy+21*hs]]);
        stroke(ctx,"#42292b",11*hs,[[hx-7*hs,hy+5*hs],[hx+10*hs,hy-8*hs]]);
        stroke(ctx,"#a07557",3*hs,[[hx-8*hs,hy+2*hs],[hx+7*hs,hy-10*hs]]);
      }
      ctx.restore();
      if(spearBeat && Math.abs(motion(spearBeat))<.42) spear(ctx,Math.max(-.6,zAt(spearBeat)),camera,smooth((motion(spearBeat)+.35)/.7));
      if(armBeat && armless && zAt(armBeat)>-1) {
        const spin=spearBeat?Math.max(0,.27-motion(spearBeat))*6:0;
        armorArm(ctx,zAt(armBeat),camera,spin,time);
      }
      if(p<.23) fog(ctx,192,117,166,80,(1-smooth(p/.23))*.93,time);
    }
    if(id==="turn") {
      const cue=moments.television ?? section.start+(section.end-section.start)*.25;
      if(p>=.235 && Math.abs(time-cue)<.83) television(ctx,Math.max(-.8,4.5+(cue-time)*8),camera,time);
      const steps=p>.27?events.filter(ev=>ev.id.startsWith("step-")):[];
      for(let i=steps.length-1;i>=0;i--) {
        const ev=steps[i];
        const z=zAt(ev)-.84;
        const heights=[12,24,17];
        if(z>-.8 && z<39) {
          boxPlatform(ctx,z,z+2.2,0,1.24,heights[i],camera);
          if(i===2 && !outcome(ev)) cereal(ctx,z+1.05,camera,heights[i],time);
        }
        if(outcome(ev)==="success" && Math.abs(motion(ev))<.37) vertical+=heights[i]*.66*visual(ev,.27,.39)*inputEase(ev);
      }
    }
    if(id==="fire") {
      const sword=stage("swordsman");
      const flames=stage("flame");
      const caster=stage("pyro");
      if(p>.66) {
        const launch=moments.surfLaunch ?? (section.end+.1);
        const crossDepth=FOOT+Math.max(0,launch+.25-time)*SPEED;
        waterMouth(ctx,crossDepth+.64,camera,time,smooth((p-.66)/.33));
        woodenCross(ctx,crossDepth,camera,0);
      }
      if(caster && zAt(caster)>-1) {
        const [x,y,s]=project(Math.min(43,zAt(caster)),0,0,camera);
        shadow(ctx,x,y,19*s,4*s,.72);
        enemy(ctx,"pyro",x,y,s*(motion(caster)>.18?.7:.97),time,"throw",flames?visual(flames,.41,.3):.17);
      }
      if(sword && zAt(sword)>-1) {
        const [x,y,s]=project(zAt(sword),.72,0,camera);
        shadow(ctx,x,y,18*s,4*s,.63);
        enemy(ctx,"knight",x,y,s,time,"center",visual(sword));
        if(Math.abs(motion(sword))<.3) crack(ctx,charX,charY-3,smooth((motion(sword)+.1)/.2),true);
      }
      if(flames && zAt(flames)>-1 && motion(flames)>-.58) {
        const [x,y,s]=project(zAt(flames),0,1,camera);
        for(let i=0;i<32;i++) {
          const xx=x+(i-16)*5*s;
          const h=7+Math.sin(time*19+i*.6)*4+hash(i*79)*7;
          shape(ctx,i%3?"#f78336":"#fdbb65",[[xx-4*s,y],[xx-2*s,y-3*s],[xx+4*s,y-h*s],[xx+3*s,y-3*s],[xx+7*s,y]]);
        }
        stroke(ctx,"#ffeebc",1.5*s,[[x-79*s,y+1],[x+79*s,y+1]]);
      }
    }
    if(id==="water") {
      const launch=moments.surfLaunch ?? (section.start+.1);
      const reward=moments.surfHeart ?? (section.end-.65);
      const mounting=smooth((time-launch+.04)/.48);
      const rampIn=FOOT+(reward-.24-time)*SPEED;
      const jump=Math.max(0,Math.sin(Math.PI*clamp((time-reward+.33)/.65)));
      if(rampIn>-.8) ramp(ctx,rampIn,camera);
      if(time<reward) heart(ctx,FOOT+(reward-time)*SPEED,camera,time,true);
      vertical=jump*35;
      const crossDepth=FOOT+Math.max(0,launch+.25-time)*SPEED*(1-mounting*.3);
      woodenCross(ctx,crossDepth,camera,mounting,vertical);
      if(mounting>.29) {
        move=jump>.12?"jump":"surf";
        if(FOOT>=landDepth) {
          const waterline=project(landDepth,0,0,camera)[1];
          wake(ctx,charX,charY+7,time,(1-jump*.87)*mounting,waterline);
        }
      }
      if(p>.77){
        const [rx,ry,rs]=project(10+28*(1-p),0,0,camera);
        rockFace(ctx,rx,ry,31*rs,17*rs,palettes.water,197);
      }
    }
    if(id==="rock") {
      const obstacle=stage("rock");
      const age=obstacle?motion(obstacle):-1;
      const win=obstacle?outcome(obstacle)==="success":false;
      const [rx,ry,rs]=project(Math.max(-.8,obstacle?zAt(obstacle):5),0,0,camera);
      if(age<.4) rockFace(ctx,rx,ry,35*rs,21*rs,palettes.water,197);
      if(age<.1) {
        woodenCross(ctx,FOOT,camera,1);
        if(move==="run") move="surf";
      } else if(age<.75) {
        woodenCross(ctx,Math.max(-.8,FOOT-age*4.4),camera,.94+(win?.05:0),win?0:Math.sin(age*12)*13);
        if(!win) dust(ctx,rx,ry,age-.1,1.6,["#88cbf5","#c6e7ed","#4c94c8"]);
      }
      wake(ctx,charX,charY+7,time,clamp(1-age*4));
      if(p>.25) fog(ctx,192,camera+94,148+p*90,80+p*40,smooth((p-.25)/.75),time);
    }
    if(id==="rot" || id==="platform" || id==="chase") {
      const center=stage("warrior-center") ?? stage("chase-center") ?? stage("chase-dash");
      const low=stage("warrior-low") ?? stage("chase-low");
      const second=stage("chase-dash");
      const leap=stage("chase-jump");
      const high=stage("warrior-platform");
      const gap=stage("gap");
      const strike=ev=>ev?visual(ev,.32,.35):0;
      const central=Math.max(strike(center),strike(second));
      const sweep=Math.max(strike(low),strike(leap));
      if(id==="platform") {
        if(high && zAt(high)>-3) {
          const near=Math.max(-.8,zAt(high)-.9);
          boxPlatform(ctx,near,near+5.9,0,1.28,24,camera,true);
          if(outcome(high)==="success") vertical+=18*visual(high,.11,.7)*inputEase(high);
        }
        if(gap && zAt(gap)>-1.6) pit(ctx,Math.max(-.8,zAt(gap)-1),camera);
      }
      if(id==="chase" && leap && second && outcome(second)==="success" && motion(leap)<.6 && motion(leap)>-.5) {
        const hold=smooth((motion(second)+.17)/.29)*(1-smooth((motion(leap)-.19)/.39))*inputEase(second);
        lateral=Math.max(lateral,40*hold);
      }
      let woman=p<.28&&id==="rot" ? 16-9*smooth(p/.28):4.7;
      woman=woman-(central+sweep)*1.1+(id==="platform"?smooth((p-.39)/.27)*12:0);
      if(id!=="chase" || preturn>.42) {
        const [x,y,s]=project(woman,.53,0,camera);
        ctx.save();
        if(id==="chase") ctx.globalAlpha=smooth((preturn-.42)/.55)*.91;
        if(id==="platform") ctx.globalAlpha=1-smooth((p-.60)/.15);
        shadow(ctx,x,y,22*s,5*s,.61);
        enemy(ctx,id==="chase"?"ghost":"warrior",x,y,s*1.3,time,central>sweep?"center":"sweep",Math.max(central,sweep));
        if(sweep>.12) arc(ctx,x-19*s,y-12*s,s,sweep,id==="chase");
        if(central>.5) crack(ctx,charX,charY-11,(central-.47)*1.8,true);
        ctx.restore();
      }
      const bloom=moments.flowerBloom ?? (section.start+(section.end-section.start)*.65);
      if(id==="platform" && time>bloom-.13) {
        const approach=smooth((time-bloom+.13)/(section.end-bloom+.13));
        flower(ctx,FOOT+11*(1-approach),camera,smooth((approach-.3)/.7),time);
      }
      if(id==="chase" && preturn<.82) flower(ctx,FOOT+smooth(preturn)*9,camera,1-smooth(preturn/.45),time);
      if(id==="rot" && p<.13) fog(ctx,192,119,178,84,1-smooth(p/.13),time);
    }
    if(id==="wall") {
      const close=smooth((time-section.start)/(wallClose-section.start));
      const [x,y,s]=project(13*(1-close),0,0,camera);
      ctx.save();
      ctx.beginPath();
      ctx.rect(x-225*s,y-251*s,450*s,252*s);
      ctx.clip();
      ctx.translate(x-225*s,y-251*s);
      ctx.scale(Math.max(.25,s*1.48),Math.max(.25,s*1.32));
      brick(ctx,false,time);
      ctx.restore();
    }

    let x=charX-lateral+falls*17;
    let y=charY-vertical;
    let shadowX=x,shadowY=charY+1,shadowWidth=18-vertical*.13;
    if(fatal) {
      const collapse=smooth((fallAge-.026)/.49);
      const stumble=smooth(fallAge/.15);
      const lift=Math.sin(Math.PI*smooth(fallAge/.38))*7;
      x=charX+14*stumble+13*collapse;
      y=charY+7*collapse-lift;
      shadowX=x-17*collapse;
      shadowY=charY+1+3*collapse;
      shadowWidth=15+11*collapse;
      move="fall";
      power=.19*stumble+1.48*collapse;
      dust(ctx,shadowX,shadowY,fallAge-.36,.82);
    }
    shadow(ctx,shadowX,shadowY,shadowWidth,4,clamp(.62-vertical*.009));
    const turnSide=id==="turn" && p>.074 && p<.145;
    const heroScale=.90+(chase ? .32*smooth((preturn-.47)/.53) : 0);
    goblin(ctx,x,y,heroScale,turnSide||swerving&&preturn>.24&&preturn<.68?"side":front?"front":"back",time,move,power);
    for(const ev of events) {
      const since=motion(ev);
      if (outcome(ev)==="miss" && since<.51) dust(ctx,x,charY-10,since,.75,["#503133","#c16856","#de9369"]);
      if (outcome(ev)==="success" && ev.action!=="dash" && since>.21 && since<.6) dust(ctx,x,charY,since-.21,.56);
    }
    if(id==="rock" && p>.74) fog(ctx,192,111,225,129,.67*smooth((p-.74)/.26),time);
    ctx.restore();
  }

  window.Level3RunnerView={ draw };
})();
