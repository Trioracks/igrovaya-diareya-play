(function () {
  "use strict";

  const width=246, height=152, screenBase={x:134,y:81};
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  const mix=(a,b,t)=>a+(b-a)*t;
  const ease=n=>{const t=clamp(n,0,1);return t*t*(3-2*t);};
  const point=(x,y)=>({x,y});
  const steel=["#211e25","#30313b","#444751","#575962","#70747a","#93999a","#b4b6ae"];
  const darkSteel=["#201e26","#292932","#353640","#484952","#575a63","#73747a","#949894"];
  const bronze=["#292026","#3d2c26","#584332","#7a5a3c","#a37647","#c79458","#ddbc7f"];
  const wood=["#2a1c21","#3d2628","#583530","#784b3c","#955f48","#ab7659","#b98365"];
  const olive=["#252126","#303027","#474438","#625943","#78694b","#918060","#bc9b66"];
  const inks=["#17151e","#1d1b23","#292831"];
  const view={
    shotgun:{muzzle:point(61,33),breech:point(117,67),kick:15,bob:1.0,frames:4},
    rotary:{muzzle:point(61,26),breech:point(155,84),kick:5,bob:.7,frames:6},
    rocket:{muzzle:point(72,34),breech:point(146,82),kick:20,bob:.8,frames:2},
  };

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

  function paint(ctx,parts) {
    for (const [color,shape,...size] of parts) {
      if (typeof shape!=="number") polygon(ctx,color,shape);
      else pixel(ctx,color,shape,...size);
    }
  }

  function randomFrom(seed) {
    return () => {
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      return seed/4294967296;
    };
  }

  function axis(a,b) {
    const length=Math.hypot(b.x-a.x,b.y-a.y);
    return {a,b,length,x:(b.x-a.x)/length,y:(b.y-a.y)/length};
  }

  function surface(line,along,across) {
    return [line.a.x+line.x*along-line.y*across,line.a.y+line.y*along+line.x*across];
  }

  function arc(ctx,color,line,station,radius,depth,shift=0) {
    polygon(ctx,color,Array.from({length:16},(_,i)=>{
      const a=i/16*Math.PI*2;
      return surface(line,station+Math.cos(a)*depth,shift+Math.sin(a)*radius);
    }));
  }

  function tube(ctx,a,b,r0,r1,colors,seed=1) {
    const line=axis(a,b);
    const {length}=line;
    polygon(ctx,inks[0],[surface(line,-.8,-r0-1),surface(line,length,-r1-1),
      surface(line,length+1,r1+1),surface(line,-.8,r0+1)]);
    const bands=[[-1,-.77,3],[-.77,-.60,5],[-.60,-.37,4],[-.37,-.10,3],[-.10,.24,2],[.24,.75,1],[.75,1,0]];
    for (const [start,end,shade] of bands) {
      polygon(ctx,colors[shade],[surface(line,0,start*r0),surface(line,length,start*r1),
        surface(line,length,end*r1),surface(line,0,end*r0)]);
    }
    const rand=randomFrom(seed);
    for (let i=0;i<length*Math.max(r0,r1)*.067;i++) {
      const along=rand()*length, offset=rand()*1.62-.82;
      const [x,y]=surface(line,along,mix(r0,r1,along/length)*offset);
      const value=offset<-.35 ? 4 : offset<.13 ? 3 : 1;
      pixel(ctx,colors[clamp(value+(rand()>.59 ? 1 : -1),0,6)],x,y,1+(i%11===0),1);
    }
    for (const t of [.18,.52,.78]) {
      const offset=-.67*mix(r0,r1,t);
      polygon(ctx,colors[6],[surface(line,length*t,offset),surface(line,length*t+length*.10,offset-.3),
        surface(line,length*t+length*.083,offset+.48),surface(line,length*t,offset+.64)]);
    }
    return line;
  }

  function collar(ctx,line,station,radius,length,colors) {
    const left=surface(line,station,0),right=surface(line,station+length,0);
    const segment=tube(ctx,point(...left),point(...right),radius,radius+.27,colors,Math.round(station));
    arc(ctx,colors[0],segment,0,radius,Math.max(1.05,radius*.27));
    arc(ctx,colors[2],segment,.3,radius-.77,Math.max(.7,radius*.22));
    arc(ctx,colors[1],segment,.6,radius-1.6,Math.max(.44,radius*.14));
  }

  function bore(ctx,line,station,radius,colors) {
    arc(ctx,inks[0],line,station,radius+1.3,radius*.59);
    arc(ctx,colors[4],line,station+.3,radius+.25,radius*.49);
    arc(ctx,colors[1],line,station-.31,radius-.8,radius*.40);
    arc(ctx,inks[0],line,station-.67,radius-1.72,radius*.31);
    if (radius>5) {
      const arcLine=surface(line,station,radius-.75);
      pixel(ctx,colors[3],arcLine[0],arcLine[1],2);
    }
  }

  function bolts(ctx,coords,palette=steel) {
    for (const [x,y] of coords) {
      pixel(ctx,palette[0],x-1,y,4,3);
      pixel(ctx,palette[4],x,y-1,2,2);
      pixel(ctx,palette[2],x+1,y+1,2,1);
      pixel(ctx,palette[6],x,y-1);
    }
  }

  function metalWear(ctx,points,palette,seed,count) {
    const rand=randomFrom(seed);
    for (let i=0;i<count;i++) {
      const [x,y,w,h]=points[i%points.length];
      const ox=Math.floor(rand()*w),oy=Math.floor(rand()*h);
      pixel(ctx,palette[clamp(2+Math.floor(rand()*4),0,6)],x+ox,y+oy,1+(i%5===0),1);
    }
  }

  function crop(source,x,y,w,h) {
    const tile=canvas(w,h);
    tile.getContext("2d").drawImage(source,x,y,w,h,0,0,w,h);
    return tile;
  }

  function supportedHands(hands,weapons) {
    const left=crop(hands,210,176,210,176);
    const right=crop(weapons,142,107,91,58);
    const brush=right.getContext("2d",{willReadFrequently:true});
    const pixels=brush.getImageData(0,0,right.width,right.height);
    for (let i=0;i<pixels.data.length;i+=4) {
      const [r,g,b]=pixels.data.subarray(i,i+3);
      if (g>r*1.12 && g>b*1.18 || r>g*1.09 && r>b*.93) continue;
      pixels.data[i+3]=0;
    }
    brush.putImageData(pixels,0,0);
    return {goblin:{left,right},koba:{left:recolorArm(left),right:recolorArm(right)}};
  }

  function recolorArm(original) {
    const tile=crop(original,0,0,original.width,original.height);
    const ctx=tile.getContext("2d",{willReadFrequently:true});
    const pixels=ctx.getImageData(0,0,tile.width,tile.height);
    for (let y=0;y<tile.height;y++) {
      const cloth=[];
      for (let x=0;x<tile.width;x++) {
        const i=(y*tile.width+x)*4;
        const [r,g,b,a]=pixels.data.subarray(i,i+4);
        if (!a) continue;
        if (g>r*1.10 && g>b*1.20) {
          pixels.data[i]=clamp(Math.round(g*1.36+30),0,246);
          pixels.data[i+1]=Math.round(g*.94+15);
          pixels.data[i+2]=Math.round(g*.66+16);
        } else if (r>g*1.08) {
          const light=r*.72+g*.28;
          pixels.data[i]=Math.round(light*.31+7);
          pixels.data[i+1]=Math.round(light*1.09+20);
          pixels.data[i+2]=Math.round(light*1.31+23);
          cloth.push(i);
        }
      }
      if (cloth.length>17) {
        for (const offset of [.28,.38,.48]) {
          const stripeIndex=Math.floor(cloth.length*offset);
          for (let x=0;x<Math.max(1,Math.floor(cloth.length*.055));x++) {
            const index=cloth[stripeIndex+x];
            const level=pixels.data[index+2];
            pixels.data[index]=level*.27;
            pixels.data[index+1]=level*.42;
            pixels.data[index+2]=level*.53;
          }
        }
      }
    }
    ctx.putImageData(pixels,0,0);
    return tile;
  }

  function drawSupport(ctx,image,grip,scale,front=false) {
    const left=grip.x-105*scale,top=grip.y-85*scale;
    if (front) {
      const sx=87,sy=65,w=36,h=32;
      ctx.drawImage(image,sx,sy,w,h,Math.round(left+sx*scale),Math.round(top+sy*scale),Math.round(w*scale),Math.round(h*scale));
    } else {
      ctx.drawImage(image,Math.round(left),Math.round(top),Math.round(image.width*scale),Math.round(image.height*scale));
    }
  }

  function drawTrigger(ctx,image,x,y,scale,front=false) {
    const left=x-28*scale,top=y-17*scale;
    if (front) {
      ctx.drawImage(image,0,0,59,31,Math.round(left),Math.round(top),Math.round(59*scale),Math.round(31*scale));
    } else {
      ctx.drawImage(image,Math.round(left),Math.round(top),Math.round(image.width*scale),Math.round(image.height*scale));
    }
  }

  function shotgun(ctx,arms,frame) {
    const slide=[0,5,10,5][frame];
    const front=point(61-slide,33+slide*.22);
    const hand=point(105-slide*.56,63+slide*.42);
    drawSupport(ctx,arms.left,hand,.76);
    drawTrigger(ctx,arms.right,150,106,.93);
    for (const offset of [1,-7]) {
      const a=point(front.x+(offset===1 ? -5 : 6),front.y+offset);
      const b=point(131,74+offset);
      const line=tube(ctx,a,b,4.7,9.85,offset===1 ? darkSteel : steel,51+offset);
      collar(ctx,line,line.length*.52,7,3,darkSteel);
      bore(ctx,line,0,4.7,steel);
    }
    const pumpLine=tube(ctx,point(88-slide,54+slide*.22),point(130-slide,79+slide*.39),10,14,wood,33);
    for (let i=0;i<7;i++) collar(ctx,pumpLine,6+i*5,mix(9.8,13.7,i/6),1.6,wood);
    paint(ctx,[
      [inks[0],"119,58 132,59 161,73 178,92 182,103 174,115 156,114 148,105 138,101 116,81"],
      [steel[1],"117,63 128,61 148,69 167,83 178,99 173,111 157,111 148,102 130,94 117,81"],
      [steel[4],"118,65 129,61 144,68 161,79 170,90 160,88 143,79 128,71"],
      [steel[2],"118,70 130,73 150,87 162,94 156,106 141,100 123,86 118,79"],
      [darkSteel[1],"130,75 153,90 159,94 155,101 146,99 130,86"],
      [steel[5],"119,64 127,61 147,72 145,73 128,64"],
      [steel[3],"144,95 155,100 153,103 142,98"],
      [inks[0],"156,103 163,97 170,97 178,104 198,117 215,133 230,152 193,152 170,137 157,121"],
      [wood[1],"159,105 167,101 175,105 194,117 216,136 226,152 197,151 173,135 162,119"],
      [wood[3],"162,105 167,102 176,107 195,120 215,137 221,149 209,146 192,132 176,121"],
      [wood[4],"168,105 174,108 188,118 198,129 192,126 179,118 165,110"],
      [wood[2],"176,119 188,128 208,141 220,152 209,151 185,136 170,123"],
      [steel[4],"155,102 161,104 159,115 155,118 153,110"],
      [inks[1],"149,102 151,108 159,115 159,121 154,122 146,115 144,106"],
    ]);
    metalWear(ctx,[[121,70,7,9],[130,77,13,7],[147,91,9,6],[159,97,8,7]],steel,91,26);
    bolts(ctx,[[121,75],[135,86],[158,97],[168,102]]);
    if (frame>=2) {
      paint(ctx,[[inks[0],"140,84 154,92 159,98 148,96 136,90"],[bronze[4],"143,86 148,88 149,91 145,91 141,88"],
        [bronze[6],143,87,4,1]]);
    }
    drawSupport(ctx,arms.left,hand,.76,true);
    drawTrigger(ctx,arms.right,150,106,.93,true);
  }

  function belt(ctx) {
    for (let i=0;i<7;i++) {
      const x=159+i*7,y=102+i*i*.49;
      paint(ctx,[
        [inks[0],[[x-5,y+2],[x+2,y-3],[x+8,y-1],[x+19,y+6],[x+23,y+12],[x+20,y+18],[x+16,y+18],[x+4,y+11]]],
        [bronze[2],[[x+2,y-1],[x+8,y],[x+21,y+9],[x+22,y+12],[x+18,y+15],[x+12,y+11],[x+2,y+5]]],
        [bronze[4],[[x+5,y],[x+9,y+1],[x+20,y+8],[x+18,y+11],[x+12,y+8],[x+3,y+3]]],
        [bronze[6],[[x+5,y],[x+9,y+1],[x+16,y+6],[x+13,y+6],[x+5,y+2]]],
        [bronze[0],x+16,y+11,4,2],[bronze[5],x+18,y+12,3,1],
      ]);
    }
  }

  function rotary(ctx,arms,frame) {
    const hand=point(103,59);
    drawSupport(ctx,arms.left,hand,.85);
    drawTrigger(ctx,arms.right,170,113,1.02);
    const start=point(61,26), die=point(152,85);
    const line=axis(start,die);
    const rods=[];
    for (let i=0;i<6;i++) {
      const angle=(i/6+frame/36)*Math.PI*2;
      rods.push({near:Math.sin(angle),across:Math.cos(angle)});
    }
    rods.sort((a,b)=>a.near-b.near);
    tube(ctx,start,die,7,12,darkSteel,12);
    for (const {near,across} of rods) {
      const a=surface(line,near*3.5,across*9.7);
      const b=surface(line,line.length+near*4.8,across*17.8);
      tube(ctx,point(...a),point(...b),3.7,6.35,near>0 ? steel : darkSteel,19+Math.round(across*17));
    }
    for (const [at,r,w] of [[6,13.2,5],[42,17.1,8],[88,21.7,11]]) {
      collar(ctx,line,at,r,w,darkSteel);
      const segment=surface(line,at+1,-r*.68);
      pixel(ctx,steel[6],segment[0],segment[1],4,1);
      for (let i=0;i<4;i++) {
        const rim=surface(line,at+2,(i-1.5)*r*.36);
        pixel(ctx,steel[0],rim[0],rim[1],2,2);
      }
    }
    arc(ctx,steel[0],line,0,15.7,7.3);
    arc(ctx,steel[3],line,-.13,14.4,6.6);
    arc(ctx,steel[1],line,-.42,12.5,6.1);
    for (const {near,across} of rods) {
      const mouth=point(...surface(line,near*4.2-1,across*9.12));
      bore(ctx,axis(mouth,die),0,2.4,steel);
    }
    paint(ctx,[
      [inks[0],"137,72 151,65 169,68 191,79 215,101 214,125 203,145 184,152 162,144 146,126 132,107 132,88"],
      [darkSteel[2],"136,79 151,70 167,72 189,83 210,102 213,120 202,139 186,149 165,142 148,124 135,108"],
      [steel[3],"138,80 150,71 165,72 187,82 197,94 183,93 155,81 142,86"],
      [steel[4],"143,78 153,71 166,75 188,87 187,90 166,83 154,79"],
      [darkSteel[0],"142,89 156,81 176,91 196,108 190,124 176,124 155,114 142,105"],
      [steel[2],"145,90 157,84 173,93 190,108 186,119 174,120 155,112 145,103"],
      [darkSteel[1],"156,91 163,92 181,103 185,111 180,115 166,108 156,103"],
      [steel[5],"160,94 163,93 181,104 178,105 167,100"],
      [steel[5],"190,107 197,107 208,117 208,122 198,117"],
      [steel[1],"204,122 207,126 198,137 186,145 180,143 191,137"],
      [inks[0],"172,118 185,115 205,128 214,143 211,152 183,152 172,140"],
      [darkSteel[2],"175,121 186,119 204,130 213,145 211,152 185,150 175,138"],
      [steel[4],"180,123 186,120 203,132 205,138 194,132 181,129"],
    ]);
    bolts(ctx,[[146,89],[157,98],[170,110],[186,113],[199,124],[205,135],[180,132]]);
    metalWear(ctx,[[143,74,13,6],[149,89,13,12],[162,104,15,7],[188,124,13,7]],steel,64,43);
    belt(ctx);
    drawSupport(ctx,arms.left,hand,.85,true);
    drawTrigger(ctx,arms.right,170,113,1.02,true);
  }

  function rocket(ctx,arms,empty) {
    const hand=point(113,64);
    drawSupport(ctx,arms.left,hand,.83);
    drawTrigger(ctx,arms.right,161,110,1.05);
    const start=point(70,35),end=point(205,121);
    const line=tube(ctx,start,end,13.2,22,olive,802);
    for (const [at,r,w,colors] of [[4,15,9,darkSteel],[36,16.9,5,bronze],[76,19,7,darkSteel],
      [84,20,13,wood],[116,21,6,darkSteel],[146,23.2,10,bronze]]) {
      collar(ctx,line,at,r,w,colors);
    }
    const stock=tube(ctx,point(158,90),point(230,136),17,23,wood,301);
    collar(ctx,stock,58,22,11,darkSteel);
    bore(ctx,line,.5,12,olive);
    paint(ctx,[
      [inks[0],"102,51 107,28 111,23 123,24 132,30 131,50 126,57 117,57"],
      [steel[3],"105,49 109,28 112,26 122,27 129,31 128,48 125,55 118,54"],
      [steel[0],"111,33 115,30 125,34 124,46 121,49 113,47 110,44"],
      [steel[5],"109,29 112,26 124,28 126,29 116,29 112,30"],
      [steel[4],"113,47 125,49 123,53 116,52"],
      [inks[0],"135,87 144,84 155,91 162,101 154,118 149,124 138,116 136,106"],
      [wood[2],"139,88 144,88 153,93 159,101 150,121 141,115 141,105"],
      [bronze[3],"142,91 149,94 155,101 152,106 146,102 141,102"],
    ]);
    bolts(ctx,[[115,49],[130,58],[139,76],[154,96]]);
    if (!empty) {
      const shell=tube(ctx,point(37,13),point(73,35),.9,15.8,bronze,98);
      collar(ctx,shell,31,15.5,4,olive);
      collar(ctx,shell,36,16.3,4,darkSteel);
      paint(ctx,[
        [bronze[5],"37,13 47,14 59,16 69,21 65,21 54,18 42,15"],
        [bronze[6],41,15,4,1],[bronze[6],49,17,5,1],
      ]);
    }
    drawSupport(ctx,arms.left,hand,.83,true);
    drawTrigger(ctx,arms.right,161,110,1.05,true);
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
  const launcherMaterials={
    brass:{base:[155,105,52],shine:[70,70,53],grain:1.04},
    collar:{base:[95,75,56],shine:[61,63,59],grain:.84},
    steel:{base:[70,72,76],shine:[101,104,101],grain:.78},
    blued:{base:[43,47,51],shine:[69,79,80],grain:.80},
    olive:{base:[70,73,53],shine:[68,71,53],grain:1.05},
    wood:{base:[98,54,34],shine:[64,47,32],grain:1.18},
  };

  function launcherProfile(ctx,line,sections,seed) {
    const {width,height}=ctx.canvas;
    const image=ctx.getImageData(0,0,width,height);
    const random=randomFrom(seed);
    for (let y=0;y<height;y++) for (let x=0;x<width;x++) {
      const ox=x+.5-line.a.x,oy=y+.5-line.a.y;
      const along=ox*line.x+oy*line.y;
      const across=oy*line.x-ox*line.y;
      const profile=sections.find(([left,right])=>along>=left && along<right);
      if (!profile) continue;
      const [left,right,r0,r1,kind]=profile;
      const radius=mix(r0,r1,(along-left)/(right-left));
      const flank=across/radius;
      if (Math.abs(flank)>1.04) continue;
      const i=(y*width+x)*4;
      if (Math.abs(across)>radius-.55) {
        image.data.set([31,27,29,255],i);
        continue;
      }
      const material=launcherMaterials[kind];
      const exposed=Math.sqrt(Math.max(0,1-flank*flank));
      const lambert=clamp(.65*exposed-.62*flank,.02,1);
      const glare=Math.exp(-((flank+.58)**2)/(kind==="steel" ? .017 : .036));
      const edge=clamp(Math.min(along-left,right-along),0,1);
      const rawFiber=Math.sin(across*2.7+Math.sin(along*.30)*.68);
      const materialFiber=kind==="wood" ? rawFiber*8 : Math.sin(across*2.1+along*.18)*2.1;
      const grain=(random()-.48)*13*material.grain+materialFiber;
      const scrape=(x*17+y*41)%73===0 ? 13 : 0;
      for (let c=0;c<3;c++) {
        image.data[i+c]=material.base[c]*(.45+.84*lambert)*(.87+edge*.13)
          +material.shine[c]*glare*.42+grain+scrape;
      }
      image.data[i+3]=255;
    }
    ctx.putImageData(image,0,0);
  }

  function launcherPickup() {
    const tile=canvas(152,68);
    const ctx=tile.getContext("2d",{willReadFrequently:true});
    const line=axis(point(5.5,35.8),point(146.5,24.5));
    launcherProfile(ctx,line,[
      [0,2,.66,1.9,"steel"],[2,12,1.9,5.6,"brass"],[12,23,5.6,9.1,"brass"],
      [23,31,9.1,11.0,"brass"],[31,36,11.0,11.4,"brass"],[36,37.5,11.5,11.6,"collar"],
      [37.5,40,11.5,11.2,"brass"],[40,44,11.1,9.6,"olive"],[44,48,9.6,8.0,"olive"],
      [48,51,8.6,9.0,"blued"],[51,53,9.2,9.3,"steel"],[53,57,9.2,9.2,"blued"],
      [57,60,8.4,8.0,"olive"],[60,75,8.0,8.1,"olive"],[75,78,8.6,8.7,"collar"],
      [78,81,8.8,8.7,"steel"],[81,104,8.0,8.7,"olive"],[104,107,9.7,9.5,"blued"],
      [107,110,9.5,9.5,"collar"],[110,126,9.6,10.0,"wood"],[126,129,10.1,10.0,"blued"],
      [129,132,9.3,9.4,"steel"],[132,138,9.1,10.1,"olive"],[138,141,10.2,11.0,"blued"],
    ],5781);
    paint(ctx,[
      [inks[0],"66,26 68,16 71,11 76,11 76,6 78,4 84,4 89,8 89,17 92,19 94,26 87,29 77,27"],
      [steel[2],"68,25 70,16 73,12 79,12 78,7 79,6 84,5 88,9 88,18 91,19 92,24 87,27 77,27"],
      [steel[4],"71,16 74,12 79,12 79,14 75,14 74,18 70,22"],
      [steel[5],"78,7 79,5 84,5 87,7 83,7 80,8"],
      [steel[1],"79,8 84,7 86,10 85,16 81,17 78,14"],
      [steel[4],"81,8 84,8 85,10 84,11 82,9"],
      [steel[3],"79,16 84,16 85,17 84,20 78,20 77,18"],
      [steel[1],"72,20 75,17 76,18 75,24 72,25"],
      [steel[4],"88,19 90,20 91,24 89,25 86,24 86,22"],
      [inks[0],"77,32 85,31 93,35 98,38 94,44 86,51 87,56 82,61 76,58 75,52 78,46 74,41"],
      [steel[3],"77,35 85,33 92,34 97,38 93,41 85,41 79,44 77,41"],
      [steel[1],"89,38 93,39 93,44 89,48 86,49 86,47 89,45"],
      [steel[4],"89,39 92,40 91,44 88,47 87,46 89,44"],
      [steel[2],"78,41 86,39 85,43 81,44 77,48"],
      [steel[4],78,45,2,2],[steel[1],87,46,3,2],
      [olive[4],"60,26 66,26 65,27 61,27"],[olive[5],65,25,2,1],
      [olive[3],"98,29 104,28 103,30 98,30"],[olive[5],103,26,2,1],
      [wood[5],"116,21 120,20 125,21 125,22 120,21 116,22"],
      [steel[4],130,20,2,1],[olive[5],135,18,3,1],
    ]);
    ctx.clearRect(81,10,3,4);
    ctx.clearRect(80,11,5,2);
    launcherProfile(ctx,axis(point(82,40),point(79,57)),[
      [0,3,4.0,4.4,"steel"],[3,5,4.2,4.05,"collar"],[5,15,4.1,4.8,"wood"],
      [15,17,5.0,4.7,"blued"],
    ],8377);
    bolts(ctx,[[71,21],[85,14],[91,35],[96,28],[129,21]]);
    for (const [x,y] of [[23,29],[27,27],[33,27],[42,27],[58,26],[63,25],[99,20],[121,21],[131,17]]) {
      pixel(ctx,"#c0a789",x,y,1,1);
    }
    return tile;
  }

  function finishPickup(source,seed) {
    const tile=canvas(source.width*2,source.height*2);
    const ctx=tile.getContext("2d",{willReadFrequently:true});
    ctx.imageSmoothingEnabled=true;
    ctx.drawImage(source,0,0,tile.width,tile.height);
    const pixels=ctx.getImageData(0,0,tile.width,tile.height);
    const {data}=pixels, random=randomFrom(seed);
    for (let y=1;y<tile.height-1;y++) for (let x=1;x<tile.width-1;x++) {
      const i=(y*tile.width+x)*4;
      if (data[i+3]<228) continue;
      const light=(data[i]*.35+data[i+1]*.5+data[i+2]*.15)/255;
      const grain=(random()-.48)*(9+24*light);
      const streak=(Math.sin(x*.51+y*2.7)+Math.sin(y*.8))*3.8*light;
      for (let c=0;c<3;c++) data[i+c]+=grain+streak;
    }
    ctx.putImageData(pixels,0,0);
    return tile;
  }

  function pickup(kind) {
    if (!view[kind]) return null;
    if (pickups.has(kind)) return pickups.get(kind);
    if (kind==="rocket") {
      const material=launcherPickup();
      pickups.set(kind,material);
      return material;
    }
    const tile=canvas(76,34);
    const ctx=tile.getContext("2d");
    if (kind==="shotgun") {
      for (const [offset,colors] of [[4,darkSteel],[0,steel]]) {
        const barrels=tube(ctx,point(5,14+offset),point(50,9+offset),2.1,2.7,colors,81+offset);
        bore(ctx,barrels,0,2.3,steel);
      }
      const pump=tube(ctx,point(24,18),point(44,14),3,4,wood,79);
      for (const at of [3,7,11,15]) collar(ctx,pump,at,3.8,1.5,wood);
      paint(ctx,[
        [inks[0],"45,7 55,8 58,11 66,11 70,12 75,13 73,22 63,25 61,19 57,17 49,18 44,15"],
        [steel[2],"45,9 52,8 56,10 57,15 49,17 45,14"],
        [steel[5],"45,9 52,8 56,10 51,10 46,11"],
        [wood[2],"56,12 64,12 72,13 70,20 63,23 62,18 57,16"],
        [wood[4],"57,12 69,13 72,14 63,15 58,15"],
        [steel[4],52,14,2,1],[bronze[4],53,18,3,1],
      ]);
    } else if (kind==="rotary") {
      const barrels=axis(point(5,18),point(48,12));
      for (const [offset,colors] of [[4,darkSteel],[0,steel],[-4,steel]]) {
        const tubeLine=tube(ctx,point(...surface(barrels,0,offset)),point(...surface(barrels,43,offset*1.35)),1.7,2.4,colors,61+offset);
        bore(ctx,tubeLine,0,1.7,colors);
      }
      for (const [at,r,w] of [[3,5.6,3],[16,6.3,4],[32,7.0,4]]) collar(ctx,barrels,at,r,w,darkSteel);
      const caseLine=tube(ctx,point(45,12),point(66,14),7.8,9.3,darkSteel,917);
      collar(ctx,caseLine,4,8.7,5,steel);
      paint(ctx,[
        [inks[0],"52,5 55,1 63,1 67,5 67,9 62,9 62,5 57,5 55,9"],
        [steel[4],"53,5 56,2 62,2 66,5 65,7 62,4 57,4 55,7"],
        [steel[4],57,10,7,1],[steel[1],56,13,9,3],
        [inks[0],"51,20 66,18 69,20 67,30 60,31 54,26"],
      ]);
      for (let i=0;i<5;i++) {
        pixel(ctx,bronze[2],51+i*3,20-i*.34,3,8+i%2);
        pixel(ctx,bronze[4],51+i*3,21-i*.34,2,6+i%2);
        pixel(ctx,bronze[6],51+i*3,21-i*.34,1,1);
      }
      bolts(ctx,[[51,11],[61,12]]);
    }
    const material=finishPickup(tile,kind.length*499);
    pickups.set(kind,material);
    return material;
  }

  const drawings={shotgun,rotary,rocket};
  function create() {
    let atlas;
    const image=src=>{
      const asset=new Image();
      asset.src=src;
      return asset.decode().then(()=>asset);
    };
    const ready=Promise.all([image("assets/chuma-opening-hands.png"),image("assets/chuma-opening-weapons.png")])
      .then(([hands,weapons])=>{
        const arms=supportedHands(hands,weapons);
        atlas={goblin:{},koba:{}};
        for (const hero of Object.keys(arms)) {
          for (const [weapon,info] of Object.entries(view)) {
            const sheet=canvas(info.frames*width,height);
            const ctx=sheet.getContext("2d");
            ctx.imageSmoothingEnabled=false;
            for (let frame=0;frame<info.frames;frame++) {
              const tile=canvas(width,height);
              const brush=tile.getContext("2d");
              brush.imageSmoothingEnabled=false;
              drawings[weapon](brush,arms[hero],frame);
              ctx.drawImage(tile,frame*width,0);
            }
            atlas[hero][weapon]=sheet;
          }
        }
      });

    function draw(ctx,s,aim,camera) {
      const kind=s.weapon,info=view[kind];
      if (!atlas || !info) return false;
      const hero=s.hero==="koba" ? "koba" : "goblin";
      const recent=s.shotAge>=0 && s.shotAge<.44;
      const time=s.time ?? 0;
      const moving=camera?.motion ?? 0;
      const age=recent?s.shotAge:1;
      const impulse=(1-ease(age/.17))*info.kick;
      const dip=kind==="shotgun" ? 9*ease((age-.094)/.145)*(1-ease((age-.23)/.17)) : 0;
      const rise=Number.isFinite(s.equipAge) ? (1-ease(s.equipAge/.42))*91 : 0;
      const aimX=aim ? clamp((aim.x-194)*.42,-27,34) : 0;
      const aimY=aim ? clamp((aim.y-111)*.22,-12,9) : 0;
      const x=Math.round(screenBase.x+aimX+Math.sin(time*10.2)*moving*3*info.bob+impulse*.49);
      const y=Math.round(screenBase.y+aimY+Math.abs(Math.cos(time*10.2))*moving*3*info.bob+dip+rise-impulse*.45);
      let frame=0;
      if (kind==="rotary" && (recent || s.equipAge<.56)) frame=Math.floor(time*(recent?45:20))%6;
      else if (kind==="shotgun" && age>.11 && age<.36) frame=age<.17?1:age<.27?2:3;
      else if (kind==="rocket" && s.rounds===0) frame=1;
      ctx.save();
      ctx.imageSmoothingEnabled=false;
      ctx.drawImage(atlas[hero][kind],frame*width,0,width,height,x,y,width,height);
      const mx=x+info.muzzle.x,my=y+info.muzzle.y;
      if (age<.095) flash(ctx,mx,my,clamp(1-age*7.7,.35,1),kind,Math.floor(time*45)%4);
      if (age>.058 && age<.32) {
        ctx.save();
        ctx.globalAlpha*=.45*(1-ease(age/.34));
        dust(ctx,mx,my,age,kind);
        ctx.restore();
      }
      const ejection=age-(kind==="shotgun"?.14:.022);
      if (recent && kind!=="rocket" && ejection>0 && ejection<.24) {
        shell(ctx,x+info.breech.x+ejection*177,y+info.breech.y-ejection*137+ejection*ejection*460,ejection,kind);
      }
      ctx.restore();
      return true;
    }

    return {ready,draw};
  }

  globalThis.ChumaChapterWeapons={create,pickup};
})();
