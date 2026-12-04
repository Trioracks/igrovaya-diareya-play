(function () {
  "use strict";

  const { poly, stroke } = window.Level3RunnerSprites;
  const palettes = {
    mine: { sky:["#100e17","#2a181e","#120e17"],floor:["#9c531f","#53291f","#bd722e","#633820"], stone:["#271e25","#3a2a2c","#4d3534","#644738","#795846","#ad7549"], light:"#ffa44c" },
    fire: { sky:["#210e19","#751c21","#310d17"],floor:["#932c25","#431721","#c5472a","#692324"],stone:["#341522","#502028","#69272b","#87372d","#b34e32","#e57139"],light:"#ff7540" },
    water: { sky:["#0d1022","#143658","#0c182d"],floor:["#23658e","#153959","#377ca4","#1f4a66"],stone:["#182135","#232b42","#263951","#314762","#425775","#6c83a0"],light:"#57c6f6" },
    rot: { sky:["#2c2828","#726d4c","#786743"],floor:["#736437","#3c3a2a","#92743c","#484735"],stone:["#262622","#36382a","#494534","#635538","#786447","#9e7a4c"],light:"#e67737" },
    chase: { sky:["#322826","#605642","#5f4933"],floor:["#8d6338","#483427","#aa8340","#654d31"],stone:["#322526","#463228","#5e4230","#7b5835","#95643e","#b77a48"],light:"#ffd078" }
  };
  const atlas=typeof Image==="function" ? new Image() : null;
  const materialThemes={ mine:0, fire:2, water:3, rot:4, chase:4 };

  function hash(seed) {
    const n = Math.imul((seed | 0) ^ 0x9e3779b9, 0x85ebca6b);
    return ((n ^ n >>> 13) >>> 0) / 4294967296;
  }

  function shape(ctx, color, pts) {
    poly(ctx,color,pts.map(([x,y])=>[Math.round(x),Math.round(y)]));
  }

  function material(ctx,tile,x,y,w,h,opacity=1,seed=0) {
    if (!atlas?.complete || !atlas.naturalWidth || w<1 || h<1) return;
    const u=(tile%4)*128;
    const v=Math.floor(tile/4)*128;
    const margin=seed?14:0;
    const a=seed ? Math.floor(hash(seed)*margin) : 0;
    const b=seed ? Math.floor(hash(seed*67)*margin) : 0;
    ctx.save();
    ctx.globalAlpha*=opacity;
    ctx.drawImage(atlas,u+a,v+b,128-margin,128-margin,Math.round(x),Math.round(y),Math.ceil(w),Math.ceil(h));
    ctx.restore();
  }

  function materialFacet(ctx,tile,points,opacity,seed) {
    if (!atlas?.naturalWidth) return;
    const xs=points.map(point=>point[0]);
    const ys=points.map(point=>point[1]);
    const x=Math.min(...xs);
    const y=Math.min(...ys);
    ctx.save();
    ctx.beginPath();
    points.forEach(([px,py],i)=>i ? ctx.lineTo(px,py) :ctx.moveTo(px,py));
    ctx.closePath();
    ctx.clip();
    material(ctx,tile,x,y,Math.max(...xs)-x,Math.max(...ys)-y,opacity,seed);
    ctx.restore();
  }

  function project(z, lane = 0, height = 0, turn = 0) {
    const p = 1 / (1 + Math.max(-1,z) * .158);
    const vanishing = (1 - Math.min(1,p));
    const x = 192 + turn * 104 * vanishing ** .7 + lane * 113 * p;
    const edgeSlope=Math.min(3.2,lane*lane)*Math.sin(Math.PI*vanishing)*5.5;
    const y = 221 - 160 * vanishing ** .75 + edgeSlope - height * p;
    return [x,y,p];
  }

  function plane(ctx, color, z0, z1, a, b, turn, height=0) {
    shape(ctx,color,[project(z0,a,height,turn),project(z0,b,height,turn),project(z1,b,height,turn),project(z1,a,height,turn)]);
  }

  const skyCache = new Map();
  function base(ctx, key, time, turn) {
    let cached = skyCache.get(key);
    if (!cached) {
      cached = document.createElement("canvas");
      cached.width=384;
      cached.height=216;
      const ink=cached.getContext("2d");
      const p=palettes[key];
      const out=key === "rot" || key === "chase";
      const g=ink.createRadialGradient(195,90,8,194,81,216);
      g.addColorStop(0,p.sky[2]);
      g.addColorStop(.4,p.sky[1]);
      g.addColorStop(1,p.sky[0]);
      ink.fillStyle=g;
      ink.fillRect(0,0,384,216);
      if (out) {
        // Ruined towers and trunks in the mist separate the horizon from the near geometry.
        for(let i=0;i<36;i++) {
          const x=i*12+Math.round(hash(i*198)*10)-25;
          const h=21+hash(i*79)*78;
          const lean=(hash(i+33)-.5)*28;
          const b=113+hash(i+51)*13;
          ink.globalAlpha=.25+hash(i*34)*.32;
          shape(ink,p.stone[hash(i*12)>.6?0:1],[[x-5,b],[x+lean-2,b-h],[x+lean+4,b-h-6],[x+lean+10,b-h],[x+6,b]]);
          if (i%3===0) stroke(ink,p.stone[2],2,[[x+lean,b-h+21],[x+lean-11,b-h+12],[x+lean-19,b-h+7]]);
        }
        ink.globalAlpha=1;
      }
      for (let i=0;i<780;i++) {
        const x=hash(i+11)*384;
        const y=hash(i+314)*149;
        const center=Math.abs(x-192) + Math.abs(y-80)*.8;
        if (center < 43 || hash(i*53) > .3) continue;
        ink.fillStyle=p.stone[i%4];
        ink.globalAlpha=.16+hash(i*44)*.17;
        ink.fillRect(Math.floor(x),Math.floor(y),1+Math.floor(hash(i*61)*3),1);
      }
      skyCache.set(key,cached);
    }
    ctx.drawImage(cached,Math.round(turn*31),0);
    if (turn) {
      ctx.fillStyle=palettes[key].sky[0];
      const x=Math.round(turn*31);
      if (x>0) ctx.fillRect(0,0,x,216);
      else ctx.fillRect(x+384,0,-x,216);
    }
    if (key === "fire" || key === "chase") {
      for(let i=0;i<30;i++) {
        const x=(hash(i*37)*384+(time*(i%3+4)))%384;
        const y=164-(hash(i*57)*165+time*(11+i%6)*3)%168;
        ctx.fillStyle=i%4===0 ? "#ffd07c" : i%2 ? "#a54639" : "#e57742";
        ctx.globalAlpha=.25+hash(i*61)*.52;
        ctx.fillRect(Math.round(x),Math.round(y),i%4===0?2:1,1);
      }
      ctx.globalAlpha=1;
    }
  }

  function floor(ctx, theme, distance, turn, watery, direction, time, shore) {
    const p=palettes[theme];
    const tile=2.35;
    const phase=((distance%tile)+tile)%tile;
    const offset=Math.floor(distance/tile);
    for(let i=18;i>=0;i--) {
      const tileBack=Math.min(38,(i+1)*tile-phase);
      const tileFront=Math.max(-.1,i*tile-phase);
      if (tileFront>=38) continue;
      const leavingBank=shore<0;
      const waterEdge=Math.abs(shore);
      const split=watery && tileFront<waterEdge && tileBack>waterEdge;
      const spans=split ? [[waterEdge,tileBack],[tileFront,waterEdge]] : [[tileFront,tileBack]];
      for (const [near,far] of spans) {
      const wet=watery && (leavingBank ? near>=waterEdge : far<=waterEdge);
      const tiles=watery && !wet ? palettes[leavingBank?"fire":"rot"] : p;
      if (wet) {
        plane(ctx,i>8 ? "#194b79" : "#205886",near,far,-1.7,1.7,turn);
        for(let j=0;j<34;j++) {
          const seed=(i+offset)*1329+j*49;
          const z=near+(far-near)*hash(seed+33);
          const x=(hash(seed+174)-.5)*3.2;
          const [sx,sy,scale]=project(z,x,0,turn);
          const ripple=Math.sin(time*8+j*.9+i)*scale*4;
          const w=(3+hash(seed)*24)*scale;
          const crest=sx+ripple;
          ctx.globalAlpha=.22+hash(seed+68)*.56;
          stroke(ctx,j%3===0 ? "#a4d5fb" : j%3===1 ? "#3e94d0" : "#163e74",scale>.6?1.5:1,
            [[crest-w,sy+scale*1.1],[crest-w*.4,sy-scale],[crest+w*.43,sy+.6],[crest+w,sy+.32]]);
        }
        ctx.globalAlpha=1;
      } else {
        for(let lane=0;lane<3;lane++) {
          const row=(i+offset)*direction;
          const color=(lane+Math.abs(row))%2;
          const x=-1.52+lane*1.013;
          plane(ctx,tiles.floor[color],near,far,x,x+1.013,turn);
          if (near<15 && (tiles===palettes.rot || tiles===palettes.chase)) {
            const corners=[project(near,x,0,turn),project(near,x+1.013,0,turn),project(far,x+1.013,0,turn),project(far,x,0,turn)];
            materialFacet(ctx,4,corners,color?.42:.67,row*71+lane*397+1);
          }
          plane(ctx,tiles.floor[color+2],near,Math.min(far,near+.07),x,x+1.013,turn);
          for(let j=0;j<24;j++) {
            const seed=(row*467)+(lane*33)+(j*61);
            const [sx,sy,scale]=project(near+(far-near)*hash(seed+159),x+.03+hash(seed+63)*.9,0,turn);
            if (scale < .19) continue;
            ctx.globalAlpha=.18+hash(seed)*.32;
            ctx.fillStyle=hash(seed+11)>.5 ? tiles.floor[color+2] : tiles.stone[1];
            ctx.fillRect(Math.round(sx),Math.round(sy),Math.ceil(scale*(1+hash(seed+12)*7)),Math.ceil(scale));
          }
          ctx.globalAlpha=1;
        }
      }
      if (wet) continue;
      for(const side of [-1,1]) {
        const z=project(near,1.52*side,2.1,turn);
        const f=project(far,1.52*side,2.1,turn);
        shape(ctx,tiles.stone[0],[z,f,project(far,1.52*side,0,turn),project(near,1.52*side,0,turn)]);
        plane(ctx,tiles.stone[3+Math.floor(hash((i+offset)*17+side)*2)],near+.055,far,1.52*side,1.77*side,turn,2.1);
        stroke(ctx,tiles.stone[5],.65,[z,f]);
      }
      }
    }
  }

  function rawRock(ctx, x, y, w, h, p, seed) {
    const bump=hash(seed)*.17;
    shape(ctx,p.stone[1],[[x-w,y-h*.25],[x-w*.76,y-h*(.7+bump)],[x-w*.26,y-h],[x+w*.48,y-h*.91],[x+w*.79,y-h*.58],[x+w,y-h*.26],[x+w*.48,y],[x-w*.53,y]]);
    shape(ctx,p.stone[2+Math.floor(hash(seed+71)*2)],[[x-w*.86,y-h*.34],[x-w*.75,y-h*.71],[x-w*.23,y-h*.97],[x+w*.46,y-h*.88],[x+w*.4,y-h*.61],[x-w*.22,y-h*.4]]);
    shape(ctx,p.stone[3+Math.floor(hash(seed+97)*2)],[[x-w*.71,y-h*.72],[x-w*.23,y-h*.96],[x+w*.43,y-h*.87],[x+w*.21,y-h*.77],[x-w*.21,y-h*.85]]);
    shape(ctx,p.stone[0],[[x+w*.37,y-h*.61],[x+w*.77,y-h*.57],[x+w*.93,y-h*.25],[x+w*.46,y-1],[x+w*.09,y-h*.29]]);
    ctx.save();
    ctx.beginPath();
    const outline=[[x-w*.92,y-h*.26],[x-w*.74,y-h*(.7+bump)],[x-w*.26,y-h*.97],[x+w*.45,y-h*.89],[x+w*.75,y-h*.57],[x+w*.94,y-h*.3],[x+w*.48,y-1],[x-w*.54,y-1]];
    outline.forEach(([px,py],i)=>i ? ctx.lineTo(px,py) :ctx.moveTo(px,py));
    ctx.closePath();
    ctx.clip();
    const theme=Object.keys(palettes).find(k=>palettes[k]===p);
    material(ctx,materialThemes[theme],x-w,y-h,w*2,h,.79,seed);
    const light=ctx.createLinearGradient(x-w,y-h,x+w*.5,y);
    light.addColorStop(0,"#f4946216");
    light.addColorStop(.45,"#29253421");
    light.addColorStop(1,"#1718207a");
    ctx.fillStyle=light;
    ctx.fillRect(x-w,y-h,w*2,h);
    for(let j=0;j<(atlas?.naturalWidth?35:210);j++) {
      const sx=x-w*.46+hash(seed+j*417)*w*.77;
      const sy=y-h*.84+hash(seed+j*199)*h*.55;
      const step=hash(seed+j*139);
      const l=hash(seed+j*273);
      ctx.globalAlpha=.16+step*.34;
      ctx.fillStyle=p.stone[(step>.86?5:step>.63?4:step>.41?3:1)];
      ctx.fillRect(Math.round(sx+(l-.5)*w),Math.round(sy+(step-.5)*h*.47),1+Math.round(hash(seed+j)*w*.10),1+Math.round(l*2));
    }
    ctx.globalAlpha=.45;
    for(let i=0;i<5;i++) {
      const ax=x+(hash(seed+i*77)-.5)*w*1.7;
      const ay=y-h*(.2+hash(seed+i*113)*.63);
      const cx=ax+(hash(seed+i*173)-.5)*w*.8;
      const cy=ay+(hash(seed+i*192)-.5)*h*.73;
      const seam=[[ax,ay],[ax+(cx-ax)*.6,ay+(cy-ay)*.38],[cx,cy]];
      stroke(ctx,p.stone[0],1.3,seam);
      stroke(ctx,p.stone[4],.81,seam.map(([px,py])=>[px-1,py+1]));
    }
    ctx.restore();
  }

  let rockCache = new WeakMap();
  function rockSample(p,id) {
    let variations=rockCache.get(p);
    if (!variations) {
      variations=new Map();
      rockCache.set(p,variations);
    }
    let sample=variations.get(id);
    if (!sample) {
      sample=document.createElement("canvas");
      sample.width=110;
      sample.height=88;
      rawRock(sample.getContext("2d"),55,86,54,85,p,id*277);
      variations.set(id,sample);
    }
    return sample;
  }

  function rockFace(ctx,x,y,w,h,p,seed) {
    if(w<.6||h<1) return;
    const sample=rockSample(p,Math.floor(hash(seed)*16));
    ctx.drawImage(sample,Math.round(x-w),Math.round(y-h),Math.ceil(2*w),Math.ceil(h));
  }

  function timber(ctx, a, b, thickness, seed) {
    stroke(ctx,"#201416",thickness+4,[a,b]);
    stroke(ctx,"#482820",thickness,[a,b]);
    stroke(ctx,"#835133",thickness*.63,[a,b]);
    grain(ctx,1,a,b,thickness*.77,.78,seed);
    stroke(ctx,"#b47949",Math.max(.7,thickness*.12),[[a[0]-thickness*.27,a[1]],[b[0]-thickness*.27,b[1]]]);
    for(let j=0;j<5;j++) {
      const f=hash(seed+137*j),g=Math.min(.99,f+.1+hash(seed+491*j)*.22),side=(hash(seed+71*j)-.5)*thickness*.75;
      stroke(ctx,j%2 ? "#4b2b24" : "#b67b50",.75,[[a[0]+(b[0]-a[0])*f+side,a[1]+(b[1]-a[1])*f],[a[0]+(b[0]-a[0])*g+side,a[1]+(b[1]-a[1])*g]]);
    }
  }

  function grain(ctx,tile,a,b,width,opacity,seed) {
    if (!atlas?.naturalWidth || width<1.6) return;
    ctx.save();
    ctx.translate(a[0],a[1]);
    ctx.rotate(Math.atan2(b[1]-a[1],b[0]-a[0])-Math.PI/2);
    material(ctx,tile,-width/2,0,width,Math.hypot(b[1]-a[1],b[0]-a[0]),opacity,seed);
    ctx.restore();
  }

  function lantern(ctx, x, y, scale, time, theme) {
    const w=4.5*scale;
    const h=7*scale;
    const glow=ctx.createRadialGradient(x,y,0,x,y,18*scale);
    glow.addColorStop(0,"#ffa345ad");
    glow.addColorStop(.43,"#cc612839");
    glow.addColorStop(1,"#bd502600");
    ctx.fillStyle=glow;
    ctx.fillRect(x-h*3,y-h*3,h*6,h*6);
    const wave=Math.sin(time*13+x)*.5;
    stroke(ctx,"#2d1c1c",1.6*scale,[[x,y-h*3],[x,y-h]]);
    shape(ctx,"#442627",[[x-w,y-h],[x-w*.46,y-h*1.3],[x+w*.43,y-h*1.3],[x+w,y-h],[x+w,y+h],[x-w,y+h]]);
    ctx.fillStyle=theme==="fire"?"#ff6b41":"#ebb267";
    ctx.fillRect(Math.round(x-w*.64),Math.round(y-h*.72),Math.max(1,w*1.28),h*1.38);
    ctx.fillStyle="#ffecab";
    ctx.fillRect(Math.round(x-w*.29+(wave|0)),Math.round(y-h*.7),Math.max(1,w*.62),h*1.41);
    stroke(ctx,"#6f3f2a",Math.max(.5,scale),[[x-w,y+h*.35],[x+w,y+h*.35]]);
  }

  function fungus(ctx,x,y,s,seed,theme) {
    const tint=theme==="chase" ? "#e2753f" : "#ad5739";
    const r=(.8+hash(seed+73)*.35)*s;
    stroke(ctx,"#362c25",r*1.35,[[x-r*.45,y],[x+r*.18,y-r*2.7]]);
    stroke(ctx,"#966942",r*.56,[[x-r*.52,y-1],[x,y-r*2.65]]);
    shape(ctx,"#49252a",[[x-r*2.45,y-r*2.36],[x-r*1.42,y-r*3.23],[x,y-r*4],[x+r*1.75,y-r*3.6],[x+r*2.28,y-r*2.42],[x+r*1.7,y-r*2.09],[x-r*2.05,y-r*2.1]]);
    shape(ctx,tint,[[x-r*2.13,y-r*2.47],[x-r*1.24,y-r*3.2],[x,y-r*3.76],[x+r*1.6,y-r*3.38],[x+r*1.98,y-r*2.45],[x+r*.55,y-r*2.6],[x-r*.84,y-r*2.59]]);
    shape(ctx,"#cf9758",[[x-r*2.12,y-r*2.45],[x-r*1.34,y-r*3.01],[x-r*.1,y-r*3.48],[x-r*.14,y-r*3.27],[x-r*1.32,y-r*2.67]]);
    for(let i=0;i<4;i++) {
      ctx.fillStyle="#e3ae72";
      ctx.fillRect(Math.round(x+(hash(seed+151*i)-.5)*r*3),Math.round(y-r*(2.62+hash(seed+79*i)*.6)),Math.ceil(r*.24),1);
    }
  }

  function rottenTree(ctx,x,y,s,seed,side,p) {
    const tall=(124+hash(seed*121)*34)*s;
    const lean = (hash(seed*272)-.31)*s*64;
    const w=17*s;
    const tip=[x+lean,y-tall];
    const base=[x,y];
    const spine=[[x,y],[x+lean*.3,y-tall*.3],[x+lean*.85,y-tall*.72],tip];
    stroke(ctx,p.stone[0],w,spine);
    stroke(ctx,p.stone[2],w*.68,spine.map(([px,py])=>[px-w*.09,py]));
    stroke(ctx,p.stone[3],w*.24,spine.map(([px,py])=>[px-w*.24,py]));
    for(let i=1;i<spine.length;i++) grain(ctx,5,spine[i-1],spine[i],w*(.76-.13*i),.71,seed+i*971);
    for(let i=0;i<5;i++) {
      const rx=tip[0]+(hash(seed+i*77)-.5)*s*93;
      const ry=tip[1]+(hash(seed+i*46)-.42)*s*37;
      rockFace(ctx,rx,ry,s*(19+hash(seed+i*87)*27),s*(9+hash(seed+i*54)*17),p,seed+i*67);
    }
    for(let i=0;i<3;i++) {
      const oy=y-tall*(.35+i*.21);
      const ox=x+lean*(.4+i*.21);
      const branch=(.7+hash(seed+i*135)*.4)*side*s;
      const points=[[ox,oy],[ox+branch*(16+5*i),oy-s*5],[ox+branch*(25+9*i),oy-s*(12+6*i)],[ox+branch*(34+7*i),oy-s*(20+9*i)]];
      stroke(ctx,p.stone[0],w*(.55-i*.1),points);
      stroke(ctx,p.stone[3],w*(.22-i*.04),points);
      grain(ctx,5,points[0],points[2],w*(.29-i*.05),.59,seed+i*327);
      const root=[[...base],[x-side*(11+i*5)*s,y-s*(2+i)],[x-side*(18+i*11)*s,y+s*(3+i)]];
      stroke(ctx,p.stone[0],w*(.28-i*.05),root);
      stroke(ctx,p.stone[3],w*.13,root);
    }
  }

  function scenery(ctx, theme, travel, turn, time) {
    const p=palettes[theme];
    const outdoors=theme==="rot" || theme==="chase";
    const phase=((travel%3.8)+3.8)%3.8;
    const n=Math.floor(travel/3.8);
    for(let i=12;i>=0;i--) {
      const z=1+i*3.8-phase;
      if (z<-.5) continue;
      const seed=n+i;
      for (const side of [-1,1]) {
        const [x,y,s]=project(z,side*(outdoors?1.84:1.88),0,turn);
        const dist=outdoors?57:114;
        rockFace(ctx,x+side*25*s,y,55*s,28*s,p,seed*29+side*61);
        if (outdoors) {
          rockFace(ctx,x+side*dist*s,y-s*6,39*s,47*s,p,seed*127+side*47);
          for(let j=0;j<3;j++) fungus(ctx,x+side*(4+j*15)*s,y-j*4*s,(4+j*1.4)*s,seed*979+j*173+side,theme);
          if (Math.abs(seed+side)%3!==0) rottenTree(ctx,x+side*(29+hash(seed*416+side)*43)*s,y-2*s,s,seed*171+side,side,p);
        } else {
          for(let j=0;j<5;j++) {
            const w=(50+hash(seed*37+j*76)*31)*s;
            const oy=y+(5-j*38)*s;
            const ox=x+side*(27+j*7+hash(seed*37+j*73)*10)*s;
            rockFace(ctx,ox,oy,w,(54+hash(seed*113+j*24)*23)*s,p,seed*961+j*175+side);
          }
          if (theme==="fire") {
            const fx=x+side*31*s;
            const fy=y-5*s;
            for(let j=0;j<5;j++) {
              const v=(Math.sin(time*14+seed+j)*.5+.5);
              shape(ctx,j%2?"#e44a2b":"#92252c",[[fx+side*j*9*s,fy],[fx+side*(j*9-5)*s,fy-12*s],[fx+side*(j*9+4)*s,fy-(23+v*25)*s],[fx+side*(j*9+11)*s,fy-17*s],[fx+side*(j*9+15)*s,fy]]);
              shape(ctx,"#ffd073",[[fx+side*j*9*s,fy-1],[fx+side*(j*9+5)*s,fy-(12+v*12)*s],[fx+side*(j*9+9)*s,fy-1]]);
            }
          }
          if(theme==="mine" && seed%2===0) {
            const foot=[x+side*13*s,y-1*s];
            const crown=[x+side*26*s,y-119*s];
            timber(ctx,foot,crown,16*s,seed*78+side);
            const roof=[[crown[0],crown[1]],[192+turn*72+side*68*s,y-149*s],[192+turn*72,y-156*s]];
            timber(ctx,roof[0],roof[1],14*s,seed*18+side);
            timber(ctx,roof[1],roof[2],14*s,seed*118+side);
            stroke(ctx,"#483a37",5*s,[[foot[0]-8*s,foot[1]-19*s],[foot[0]+8*s,foot[1]-19*s]]);
            if ((seed/2)%2=== (side>0?1:0)) lantern(ctx,foot[0]-side*5*s,y-86*s,Math.max(.25,s),time,theme);
          }
        }
      }
    }
  }

  function drawCorner(ctx,time,p,opacity,smooth) {
    const stones=palettes.mine;
    const yaw=smooth((p-.025)/.17)*Math.PI/2;
    const sine=Math.sin(yaw), cosine=Math.cos(yaw);
    const cameraZ=3.3*smooth(p/.085)+4.7*sine;
    const cameraX=-2.8*(1-cosine)-2.4*smooth((p-.17)/.09);
    const near=-.1;
    const records=[];
    const rotate=([worldX,worldZ,h])=>{
      const x=worldX-cameraX,z=worldZ-cameraZ;
      return [cosine*x+sine*z,-sine*x+cosine*z,h];
    };
    const toScreen=([x,z,h])=>project(z,x,h);
    const polygon=(points,color,tile=-1,grain=.68)=>{
      const view=points.map(rotate);
      const visible=[];
      for(let i=0;i<view.length;i++) {
        const a=view[i],b=view[(i+1)%view.length];
        if(a[1]>=near) visible.push(a);
        if((a[1]>=near)!==(b[1]>=near)) {
          const mix=(near-a[1])/(b[1]-a[1]);
          visible.push([a[0]+(b[0]-a[0])*mix,near,a[2]+(b[2]-a[2])*mix]);
        }
      }
      if(visible.length<3) return;
      records.push({depth:view.reduce((total,point)=>total+point[1],0)/view.length,draw(){
        const surface=visible.map(toScreen);
        shape(ctx,color,surface);
        if(tile>=0) materialFacet(ctx,tile,surface,grain);
      }});
    };
    const ground=(x,z,x2,z2,color)=>polygon([[x,z,0],[x2,z,0],[x2,z2,0],[x,z2,0]],color);
    const wall=(x,z,x2,z2,tile,base)=>polygon([[x,z,0],[x2,z2,0],[x2,z2,138],[x,z,138]],base,tile,.83);
    const support=(x,z,x2,z2,seed)=>{
      const a=rotate([x,z,0]),b=rotate([x2,z2,0]);
      if(a[1]<near || b[1]<near) return;
      records.push({depth:(a[1]+b[1])/2-.08,draw(){
        const left=toScreen(a),right=toScreen(b);
        const leftTop=toScreen([a[0],a[1],114]),rightTop=toScreen([b[0],b[1],114]);
        const ridge=toScreen([(a[0]+b[0])/2,(a[1]+b[1])/2,145]);
        timber(ctx,left,leftTop,13*left[2],seed);
        timber(ctx,right,rightTop,13*right[2],seed+5);
        timber(ctx,leftTop,ridge,11*left[2],seed+7);
        timber(ctx,ridge,rightTop,11*right[2],seed+17);
        const light=toScreen([a[0]*.91+b[0]*.09,a[1]*.91+b[1]*.09,75]);
        lantern(ctx,light[0],light[1],light[2],time,"mine");
      }});
    };
    for(let i=-5;i<5;i++) {
      const z=2.15*i;
      const front=Math.min(9.55,z+2.15);
      for(let j=0;j<3;j++) ground(-1.52+j*1.013,z,-1.52+(j+1)*1.013,front,stones.floor[Math.abs(i+j)%2]);
      if(z<6.45) wall(-1.57,z,-1.57,Math.min(6.45,front),0,stones.stone[1]);
      wall(1.57,z,1.57,front,0,stones.stone[2]);
      if(i%2===0 && z<4) support(-1.45,z,1.45,z,111+i*991);
    }
    for(let i=0;i<16;i++) {
      const x=-1.52-i*2.15;
      for(let j=0;j<3;j++) ground(x-2.15,6.45+j*1.033,x,6.45+(j+1)*1.033,stones.floor[(i+j)%2]);
      wall(x-2.15,6.43,x,6.43,0,stones.stone[1]);
      wall(x-2.15,9.56,x,9.56,0,stones.stone[2]);
      if(i%2===0) support(x-.35,6.52,x-.35,9.49,423+i*71);
    }
    wall(-1.57,9.56,1.57,9.56,0,stones.stone[1]);
    polygon([[.22,9.48,0],[1.39,9.48,0],[1.39,9.48,105],[.22,9.48,105]],"#695048",4,.24);
    ctx.save();
    ctx.globalAlpha*=opacity;
    base(ctx,"mine",time,0);
    records.sort((a,b)=>b.depth-a.depth).forEach(item=>item.draw());
    ctx.restore();
  }

  function draw(ctx, section, time, travel, turn=0, reverse=false, shore=Infinity) {
    const theme=section==="fire" ? "fire" : section==="water" || section==="rock" ? "water" : section==="chase" || section==="wall" ? "chase" : section==="rot" || section==="platform" ? "rot" : "mine";
    const watery=section==="rock" || section==="water";
    const bank=section==="rock" && shore<1 ? "rot" : theme;
    base(ctx,bank,time,turn);
    if (!watery && theme!=="rot" && theme!=="chase") {
      const p=palettes[theme];
      for (let i=0;i<16;i++) {
        const side=i%2?1:-1;
        const x=192+turn*24+side*(i*13+11);
        rockFace(ctx,x,30+hash(i*15)*15,38+hash(i*36)*18,55,p,i*49+12);
      }
    }
    floor(ctx,theme,travel,turn,watery,reverse?-1:1,time,shore);
    scenery(ctx,bank,travel,turn,time);
  }

  if(atlas) {
    atlas.addEventListener("load",()=>{ rockCache=new WeakMap(); });
    atlas.src="assets/materials.png";
  }
  const ready=atlas ? atlas.decode().catch(()=>undefined) : Promise.resolve();
  window.Level3RunnerWorld={ draw, drawCorner, project, rockFace, hash, plane, shape, material, materialFacet, palettes, ready };
  if (typeof window.requestIdleCallback === "function") {
    const themes=Object.values(palettes);
    let remaining=themes.length*16;
    const warmRocks=deadline=>{
      while(remaining>0 && deadline.timeRemaining()>1) {
        remaining--;
        rockSample(themes[Math.floor(remaining/16)],remaining%16);
      }
      if(remaining>0) window.requestIdleCallback(warmRocks);
    };
    window.requestIdleCallback(warmRocks);
  }
})();
