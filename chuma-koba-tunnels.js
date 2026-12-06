(function () {
  "use strict";

  const PI=Math.PI, floor=-3.50, water=floor+.047, eye=floor+1.55, spring=-1.87;
  const entry={x:104.5,y:eye,z:18.85,yaw:.06,pitch:-.02};
  const exit={x:118.44,y:-.68,z:37.50,yaw:-PI/2,pitch:.70};
  const opening={x:117.8,y:.04,z:37.50,halfWidth:1.29,halfDepth:1.41};
  const shaft={x:104.50,y:.04,z:18.20,halfWidth:1.19,halfDepth:1.23};
  const demon={x:104.57,z:24.08};
  const rifleDrop={x:123.63,y:water+.044,z:37.51};
  const blocked={x:122.66,y:eye,z:37.44,yaw:-PI/2,pitch:-.012};
  const giantAtGate={x:118.70,y:water,z:37.51,yaw:PI/2};
  const gateEye={x:119.23,y:water+1.165,z:37.445};
  const giantBody={x:119.68,y:water,z:37.52};
  const muzzle={x:121.94,y:-2.09,z:37.44};
  const boxes=[], fixtures=[], lamps=[];
  const clamp=n=>Math.min(1,Math.max(0,n));
  const mix=(a,b,t)=>a+(b-a)*t;
  const smooth=n=>{const t=clamp(n);return t*t*(3-2*t);};
  const fract=n=>n-Math.floor(n);
  const noise=n=>fract(Math.sin(n*127.1+311.7)*43758.5453);

  function box(out,x,y,z,w,h,d,material,shade=1,extra={}) {
    out.push({x,y,z,w,h,d,material,shade,...extra});
  }

  function face(out,points,material,shade=1) {
    out.push({points,material,shade});
  }

  function sprite(out,image,x,y,z,width,height,extra={}) {
    if (image) out.push({image,x,y,z,width,height,...extra});
  }

  function join(a,b,t) {
    const result={};
    for (const key of Object.keys(a)) result[key]=mix(a[key],b[key]??a[key],t);
    return result;
  }

  function aimAt(camera,target,t=1) {
    const x=target.x-camera.x,y=target.y-camera.y,z=target.z-camera.z;
    const angle=Math.atan2(x,z)-camera.yaw;
    camera.yaw+=Math.atan2(Math.sin(angle),Math.cos(angle))*t;
    camera.pitch=mix(camera.pitch,Math.atan2(y,Math.hypot(x,z)),t);
  }

  function prism(out,a,b,radius,material,shade=.94,sides=8) {
    const vec=b.map((value,i)=>value-a[i]), length=Math.hypot(...vec);
    if (length<.0005) return;
    const [dx,dy,dz]=vec.map(value=>value/length);
    const nearY=Math.abs(dy)>.92;
    const m=Math.hypot(dx,dz);
    const u=nearY ? [0,dz,-dy] : [-dz/m,0,dx/m];
    const v=[dy*u[2]-dz*u[1],dz*u[0]-dx*u[2],dx*u[1]-dy*u[0]];
    function ring(point) {
      return Array.from({length:sides},(_,i)=>{
        const theta=i*2*PI/sides;
        return point.map((n,k)=>n+radius*(u[k]*Math.cos(theta)+v[k]*Math.sin(theta)));
      });
    }
    const lo=ring(a),hi=ring(b);
    face(out,lo,material,shade*.82);
    face(out,hi,material,shade*1.04);
    for (let i=0;i<sides;i++) {
      const j=(i+1)%sides;
      face(out,[lo[i],lo[j],hi[j],hi[i]],material,shade*(.79+.31*Math.sin((i+.5)*PI/sides)));
    }
  }

  const stones=["hallGreen","paint","hallRiser","hallGreen","paint","hallRiser","hallGreen"];

  function masonry(map,u,from,to,seed) {
    const inside=-Math.sign(u)*.004;
    const q=(v,y,cut=0)=>map(u+inside+cut,y,v);
    face(boxes,[q(from,floor,-inside),q(to,floor,-inside),q(to,spring,-inside),q(from,spring,-inside)],"dark",.76);
    for (let row=0;row<7;row++) {
      const y=floor+row*(spring-floor)/7;
      const h=(spring-floor)/7;
      for (let v=from-(row%2)*.24,i=0;v<to;v+=.48,i++) {
        const a=Math.max(v+.008,from),b=Math.min(to,v+.472),n=seed+row*79+i*7;
        if (b<=a+.01) continue;
        const shade=.72+.36*noise(n), stone=stones[Math.floor(noise(n+2)*stones.length)];
        const y0=y+.014,y1=y+h-.014;
        face(boxes,[q(a,y0),q(b,y0),q(b,y1),q(a,y1)],stone,shade);
        if (row!==6 && noise(n+4)>.40) {
          const height=.015+noise(n+3)*.016;
          face(boxes,[q(a,y1,inside),q(b,y1,inside),q(b-.02,y1-height,inside),q(a+.025,y1-height,inside)],
            "hallGreen",shade*1.28);
        }
        if (v>from && noise(n+6)>.82) {
          const h2=.10+noise(n+9)*.26;
          const x=mix(a,b,noise(n+8));
          face(boxes,[q(x-.026,y1,inside*2),q(x+.051,y1-.01,inside*2),q(x+.008,y1-h2,inside*2),q(x-.021,y1-h2*.53,inside*2)],
            "green",.70+noise(n+11)*.40);
        }
      }
    }
  }

  function vault(map,r,from,to,seed,cutout,entrance) {
    const height=1.38, count=18;
    function section(a,b,v0,v1,material,shade,lift=0) {
      const p=(angle,v)=>map(-(r+lift)*Math.cos(angle),spring+Math.sin(angle)*(height+lift),v);
      face(boxes,[p(a,v0),p(b,v0),p(b,v1),p(a,v1)],material,shade);
    }
    for (let i=0;i<count;i++) {
      const a=i*PI/count,b=(i+1)*PI/count;
      const u=-r*Math.cos((a+b)/2);
      let spans=[[from,to]];
      if (cutout && Math.abs(u-cutout.u)<cutout.halfWidth) {
        const reach=cutout.halfDepth*Math.sqrt(1-((u-cutout.u)/cutout.halfWidth)**4);
        spans=[[from,cutout.v-reach],[cutout.v+reach,to]];
      }
      if (entrance && u>entrance.minU) spans=[[from,entrance.start],[entrance.end,to]];
      for (const [start,end] of spans) {
        if (end<=start) continue;
        section(a,b,start,end,"hallGreen",.60,.028);
        for (let v=start-.22*(i%2),j=0;v<end;v+=.55,j++) {
          const n=seed+i*41+j*7;
          const v0=Math.max(start,v+.009),v1=Math.min(end,v+.536);
          if (v1<=v0) continue;
          const shade=.63+noise(n)*.37;
          section(a+.006,b-.006,v0,v1,stones[Math.floor(noise(n+2)*stones.length)],shade);
        }
        for (let v=from+.68;v<end;v+=3.14) {
          if (v-.14<start || v+.14>end) continue;
          section(a+.009,b-.009,v-.14,v+.14,i%3 ? "hallRiser" : "hallGreen",.89+noise(i+v)*.19,-.022);
        }
      }
    }
  }

  function paving(map,r,from,to,seed) {
    const p=(u,v,h)=>map(u,floor+h,v);
    face(boxes,[p(-r,from,0),p(r,from,0),p(r,to,0),p(-r,to,0)],"hallRiser",.73);
    face(boxes,[p(-r+.30,from,.047),p(r-.30,from,.047),p(r-.30,to,.047),p(-r+.30,to,.047)],"hallGreen",.75);
    for (const sign of [-1,1]) {
      for (let v=from,j=0;v<to;v+=.44,j++) {
        const a=sign*(r-.008),b=sign*(r-.33-noise(j+seed)*.09);
        const end=Math.min(to,v+.427), h=.11+noise(j+seed+8)*.086;
        face(boxes,[p(a,v,h),p(b,v,h),p(b,end,h),p(a,end,h)],j%5 ? "hallRiser" : "hallGreen",.72+noise(j+7)*.34);
        face(boxes,[p(b,v,.007),p(b,end,.007),p(b,end,h),p(b,v,h)],"brick",.64+noise(j+3)*.24);
      }
    }
    for (let i=0;i<Math.round((to-from)*13);i++) {
      const n=seed+i*7, u=(noise(n)-.5)*(2*r-.86),v=from+.03+noise(n+1)*(to-from-.13);
      const length=.024+noise(n+2)**2*.38,w=.011+noise(n+4)*.044;
      const color=noise(n+5)>.96 && Math.abs(u)<r*.40 ? "screen" : noise(n+3)>.62 ? "green" : "dark";
      face(boxes,[p(u,v,.050),p(u+length,v+.002,.050),p(u+length*.79,v+w,.050),p(u+.012,v+w,.050)],
        color,.40+noise(n+7)*.36);
    }
  }

  function closeEnd(map,r,v) {
    face(boxes,[map(-r,floor,v),map(r,floor,v),map(r,.07,v),map(-r,.07,v)],"brick",.68);
    for (let j=0;j<12;j++) for (let i=0;i<Math.ceil(r*4.4);i++) {
      const y=floor+j*.22+.001, u=-r+.014+(i-(j%2)*.5)*.49;
      const a=Math.max(-r+.01,u),b=Math.min(r-.01,u+.46);
      if (b<=a) continue;
      const z=v-.004;
      const n=i*17+j*57;
      face(boxes,[map(a,y,z),map(b,y,z),map(b,y+.18,z),map(a,y+.18,z)],stones[(i*3+j*2)%stones.length],.62+noise(n)*.29);
    }
  }

  function archLip(map,r,v) {
    for (let i=0;i<16;i++) {
      const a=i*PI/16,b=(i+1)*PI/16;
      const curve=(angle,w,up,span)=>map(-w*Math.cos(angle),spring+up*Math.sin(angle),span);
      const p=curve(a,r,1.38,v),q=curve(b,r,1.38,v);
      face(boxes,[p,q,curve(b,r+.16,1.53,v),curve(a,r+.16,1.53,v)],i%4 ? "hallRiser" : "hallGreen",.90);
      face(boxes,[p,q,curve(b,r,1.38,v-.16),curve(a,r,1.38,v-.16)],"hallGreen",.95);
    }
  }

  function pocketCrown(map) {
    const r=1.55, front=119.45;
    for (let i=0;i<16;i++) {
      const a=i*PI/16,b=(i+1)*PI/16;
      const low=(angle,x)=>map(-r*Math.cos(angle),spring+.945*Math.sin(angle),x);
      const high=angle=>map(-r*Math.cos(angle),spring+1.46*Math.sin(angle)+.035,front);
      face(boxes,[low(a,front),low(b,front),high(b),high(a)],i%4 ? "hallRiser" : "hallGreen",.89);
      face(boxes,[low(a,front),low(b,front),low(b,front-.18),low(a,front-.18)],"hallGreen",.83);
    }
  }

  function conduit(map,u,start,end,y,radius,valve) {
    const p=(v,h,l=0)=>map(u+l,h,v);
    prism(boxes,p(start,y),p(end,y),radius,"cabSteel",1.32);
    for (let v=start+.33;v<end;v+=1.46) {
      prism(boxes,p(v,y),p(v+.074,y),radius*1.23,"metal",1.26);
      prism(boxes,p(v+.019,y),p(v+.056,y),radius*1.30,"foyerWood",1.09);
    }
    if (valve!==undefined) {
      const n=-Math.sign(u)*.23;
      const c=p(valve,y-.15,n);
      prism(boxes,p(valve,y-.15),c,.068,"metal",1.13);
      for (let i=0;i<10;i++) {
        const spoke=a=>p(valve+Math.cos(a)*.23,y-.15+Math.sin(a)*.23,n*1.16);
        prism(boxes,spoke(i*2*PI/10),spoke((i+1)*2*PI/10),.026,"foyerWood",1.29,5);
        if (i%2===0) prism(boxes,c,spoke(i*2*PI/10),.017,"foyerWood",1.28,5);
      }
    }
  }

  function cage(map,v,seed) {
    const point=(u,y,l)=>map(u,y,v+l);
    const [x,y,z]=point(0,-.84,0);
    fixtures.push({x,y,z,seed});
    lamps.push({x,y:y-.21,z,falloff:.035});
    prism(boxes,point(0,-.56,0),point(0,-.82,0),.044,"metal",.90,6);
    prism(boxes,point(0,-.84,0),point(0,-.918,0),.174,"metal",1.25,8);
    prism(boxes,point(0,-1.07,0),point(0,-.90,0),.122,"diffuser",1.00,8);
    prism(boxes,point(0,-1.103,0),point(0,-1.081,0),.111,"metal",1.13,8);
    for (let i=0;i<8;i++) {
      const a=i*PI/4, dx=Math.cos(a), dz=Math.sin(a);
      prism(boxes,point(.144*dx,-.897,.144*dz),point(.108*dx,-1.097,.108*dz),.011,"metal",.98,5);
    }
  }

  function manhole(hole,seed) {
    const p=(a,r,y)=>[hole.x+Math.cos(a)*hole.halfWidth*r,y,hole.z+Math.sin(a)*hole.halfDepth*r];
    for (let i=0;i<20;i++) {
      const a=i*PI/10,b=(i+1)*PI/10,r=.94+noise(seed+i)*.15;
      const y=hole.y-noise(i+seed+3)*.17, base=-.52-noise(i+seed+5)*.24;
      face(boxes,[p(a,r,base),p(b,r,base+.05),p(b,r,y),p(a,r,y)],i%5 ? "brick" : "concrete",.73+noise(i)*.27);
      face(boxes,[p(a,r,y),p(b,r,y),p(b,r+.18,y+.012),p(a,r+.17,y+.009)],"road",.89+noise(i+4)*.24);
      if (i%3===0) prism(boxes,p(a,r+.08,y-.04),p(a,r-.27,y-.18),.019,"metal",1.14,5);
      if (i%5===1) prism(boxes,p(a,r+.026,base+.08),p(a+.059,r-.067,base-.17),.014,"cabSteel",1.13,5);
    }
  }

  function oldLadder() {
    const x=shaft.x,z=shaft.z-.91;
    for (const side of [-1,1]) {
      prism(boxes,[x+side*.31,.038,z],[x+side*.34,-2.14+(side*.16),z+.04*side],.043,"cabSteel",1.31,6);
      prism(boxes,[x+side*.278,water+.025,z+.06],[x+side*.322,water+.38,z+.64],.041,"cabSteel",1.17,6);
    }
    for (let i=0;i<7;i++) {
      const y=-.13-i*.282;
      prism(boxes,[x-.31,y,z],[x+.31-(i===6 ? .14 : 0),y-(i===6 ? .11 : 0),z],.030,"foyerWood",1.31,6);
    }
    for (let i=0;i<3;i++) prism(boxes,[x-.30,water+.04+i*.12,z+i*.23],[x+.31,water+.04+i*.12,z+i*.23],.032,"cabSteel",1.18,6);
  }

  function buildSewer() {
    const a=(u,y,v)=>[104.50+u,y,v], b=(u,y,v)=>[v,y,28.40-u];
    const c=(u,y,v)=>[116.95+u,y,v], pocket=(u,y,v)=>[v,y,37.50-u];
    paving(a,2.4,16.0,30.80,18); paving(b,2.4,106.90,114.55,51);
    paving(c,2.4,26.0,49.16,91); paving(pocket,1.55,119.35,125.0,225);
    masonry(a,-2.4,16.0,30.80,124); masonry(a,2.4,16.0,26.0,229);
    masonry(b,-2.4,106.90,114.55,378); masonry(b,2.4,106.90,114.55,173);
    masonry(c,-2.4,30.80,49.16,847); masonry(c,2.4,26.0,35.95,412); masonry(c,2.4,39.05,49.16,932);
    masonry(pocket,-1.55,119.35,125.00,678); masonry(pocket,1.55,119.35,125.00,228);
    vault(a,2.4,16.0,30.80,517,{u:0,v:shaft.z,halfWidth:shaft.halfWidth+.06,halfDepth:shaft.halfDepth});
    vault(b,2.4,106.90,114.55,828);
    vault(c,2.4,26.0,49.16,381,{u:opening.x-116.95,v:opening.z,halfWidth:opening.halfWidth,halfDepth:opening.halfDepth},
      {minU:1.75,start:35.95,end:39.05});
    vault(pocket,1.55,118.75,125.00,567);
    // Both bends have a masonry backing behind the intersecting barrel vaults.
    // The upper collars in A and C remain the only openings to the street.
    box(boxes,101.96,-.38,25.89,5.08,.32,5.04,"hallRiser",.65);
    box(boxes,114.43,-.38,25.89,5.08,.32,5.04,"hallRiser",.65);
    closeEnd(a,2.4,30.80); closeEnd((u,y,v)=>a(-u,y,-v),2.4,-16.0);
    closeEnd(c,2.4,49.16); closeEnd((u,y,v)=>c(-u,y,-v),2.4,-26.0); closeEnd(pocket,1.55,125.00);
    archLip(b,2.4,106.90); archLip(b,2.4,114.55); archLip(pocket,1.55,119.35); pocketCrown(pocket);
    for (const z of [20.44,23.18,27.28]) cage(a,z,z);
    for (const x of [109.35,112.85]) cage(b,x,x);
    for (const z of [28.65,33.42,39.72,44.82,47.78]) cage(c,z,z);
    cage(pocket,123.78,54);
    conduit(a,-2.23,18.86,25.64,-2.43,.094,22.07);
    conduit(a,-2.22,18.94,25.59,-2.70,.052);
    conduit(b,-2.19,107.25,114.35,-2.02,.198,110.53);
    conduit(c,-2.19,30.93,47.6,-2.13,.205,41.41);
    conduit(c,2.25,40.31,48.55,-2.68,.083);
    conduit(pocket,-1.39,120.23,124.83,-2.45,.132);
    prism(boxes,[106.64,floor+.12,20.72],[106.65,-1.63,20.71],.235,"cabSteel",1.29,10);
    prism(boxes,[106.65,-1.63,20.71],[106.57,-1.45,20.70],.235,"cabSteel",1.20,10);
    prism(boxes,[106.51,-1.42,20.70],[106.35,-1.29,20.70],.229,"cabSteel",1.26,10);
    for (const y of [-2.84,-2.02]) prism(boxes,[106.65,y,20.72],[106.65,y+.09,20.72],.277,"foyerWood",1.28,10);
    manhole(shaft,77); manhole(opening,125); oldLadder();
  }

  buildSewer();

  function staticLayer(after=0) {
    return {shapes:boxes,after};
  }

  function collisionBoxes({boxes,staticLayers}) {
    const geometry=[];
    let start=0;
    for (const {shapes,after} of staticLayers) {
      geometry.push(...boxes.slice(start,after),...shapes);
      start=after;
    }
    return geometry.concat(boxes.slice(start));
  }

  function prepare(view) {
    view.prepareStaticGeometry(boxes);
  }

  const imageCache=new Map();
  let spiders=[], koba=[], giantCorpse, smallCorpse, soldierCorpse;

  function picture(key,width,height,draw) {
    if (typeof document==="undefined") return null;
    if (!imageCache.has(key)) {
      const tile=document.createElement("canvas");
      tile.width=width;
      tile.height=height;
      const brush=tile.getContext("2d");
      brush.imageSmoothingEnabled=false;
      draw(brush);
      imageCache.set(key,tile);
    }
    return imageCache.get(key);
  }

  function readPoses(url) {
    if (typeof Image==="undefined") return Promise.resolve([]);
    return globalThis.ChumaImages.load(url).then(source=>{
      if (source.naturalWidth!==1536 || source.naturalHeight!==1024) throw new Error(`Invalid atlas ${url}`);
      const sheet=document.createElement("canvas");
      sheet.width=1536; sheet.height=1024;
      const context=sheet.getContext("2d",{willReadFrequently:true});
      context.drawImage(source,0,0);
      return Array.from({length:6},(_,i)=>{
        const x=i%3*512,z=Math.floor(i/3)*512;
        const {data}=context.getImageData(x,z,512,512);
        let left=512,right=0,top=512,bottom=0;
        for (let y=0;y<512;y++) for (let at=0;at<512;at++) {
          if (data[(y*512+at)*4+3]<102) continue;
          left=Math.min(left,at); right=Math.max(right,at);
          top=Math.min(top,y); bottom=Math.max(bottom,y);
        }
        if (right<=left || bottom<=top) throw new Error(`Empty frame ${i} in ${url}`);
        const w=right-left+1,h=bottom-top+1;
        const scale=Math.min(1,182/w,157/h);
        return {image:picture(url+i,Math.ceil(w*scale),Math.ceil(h*scale),brush=>{
          brush.drawImage(sheet,x+left,z+top,w,h,0,0,Math.ceil(w*scale),Math.ceil(h*scale));
        }),width:w,height:h};
      });
    });
  }

  function corpseSurface(image) {
    const columns=88, rows=61;
    const heightmap=new Float32Array(columns*rows);
    const pixels=image.getContext("2d").getImageData(0,0,image.width,image.height).data;
    function opaque(x,y) {
      return x>=0 && x<image.width && y>=0 && y<image.height && pixels[(y*image.width+x)*4+3]>99;
    }
    const masses=[
      [.50,.45,.224,.266,1.20],[.50,.69,.166,.183,.81],[.52,.83,.117,.137,.62],
      [.21,.59,.109,.258,.28],[.79,.59,.109,.258,.29],[.33,.68,.094,.171,.36],[.66,.68,.094,.179,.35],
    ];
    for (let row=0;row<rows;row++) for (let col=0;col<columns;col++) {
      const u=col/(columns-1),v=row/(rows-1);
      const x=Math.floor(u*(image.width-1)),y=Math.floor(v*(image.height-1));
      if (!opaque(x,y)) continue;
      let interior=1;
      for (let d=2;d<=10;d+=2) {
        if (!opaque(x+d,y) || !opaque(x-d,y) || !opaque(x,y+d) || !opaque(x,y-d)) break;
        interior=d;
      }
      let h=.018+interior*.019;
      for (const [cx,cy,rx,ry,rise] of masses) {
        const radius=((u-cx)/rx)**2+((v-cy)/ry)**2;
        if (radius<1) h=Math.max(h,rise*Math.sqrt(1-radius)*(.34+.66*smooth(interior/7)));
      }
      heightmap[row*columns+col]=h;
    }
    const vertices=[], indices=[];
    for (let row=0;row<rows;row++) for (let col=0;col<columns;col++) {
      const index=row*columns+col, h=heightmap[index];
      const slopeX=heightmap[row*columns+Math.min(columns-1,col+1)]-heightmap[row*columns+Math.max(0,col-1)];
      const slopeY=heightmap[Math.min(rows-1,row+1)*columns+col]-heightmap[Math.max(0,row-1)*columns+col];
      const shade=.66+.24/(1+Math.hypot(slopeX,slopeY)*4)+.09*Math.tanh(-3*slopeX-1.6*slopeY);
      vertices.push(col/(columns-1),row/(rows-1),h,shade);
      if (row===rows-1 || col===columns-1) continue;
      const across=index+1, down=index+columns, diagonal=down+1;
      if (h || heightmap[across] || heightmap[down] || heightmap[diagonal]) {
        indices.push(index,across,down,across,diagonal,down);
      }
    }
    return {vertices:new Float32Array(vertices),indices:new Uint16Array(indices)};
  }

  function makeCorpseSurface(image) {
    const panel=document.createElement("canvas");
    panel.width=384; panel.height=216;
    // Render one continuous mesh using the original pose as its skin. The main
    // renderer receives the transparent actor layer in its normal sprite pass.
    const gl=panel.getContext("webgl",{alpha:true,antialias:false,preserveDrawingBuffer:true});
    if (!gl) return null;
    const shader=(type,source)=>{
      const value=gl.createShader(type);
      gl.shaderSource(value,source);
      gl.compileShader(value);
      if (!gl.getShaderParameter(value,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(value));
      return value;
    };
    const vertex=shader(gl.VERTEX_SHADER,`
      attribute vec4 a_surface;
      uniform vec3 u_eye;
      uniform vec4 u_angles;
      uniform vec2 u_scale;
      uniform vec4 u_body;
      varying vec2 v_texel;
      varying vec3 v_world;
      varying float v_shade;
      void main() {
        v_texel=a_surface.xy;
        float ripple=sin(14.0*a_surface.x+6.0*a_surface.y)*a_surface.z;
        v_world=u_body.xyz+vec3((a_surface.y-1.0)*3.47, a_surface.z*(1.0+u_body.w*(0.40+ripple*0.15)),
          (a_surface.x-0.5)*4.06);
        vec3 delta=v_world-u_eye;
        float along=delta.x*u_angles.y+delta.z*u_angles.x;
        float depth=delta.y*u_angles.w+along*u_angles.z;
        gl_Position=vec4((delta.x*u_angles.x-delta.z*u_angles.y)*u_scale.x,
          (delta.y*u_angles.z-along*u_angles.w)*u_scale.y, depth*1.004-.090, depth);
        v_shade=a_surface.w;
      }
    `);
    const fragment=shader(gl.FRAGMENT_SHADER,`
      precision mediump float;
      uniform sampler2D u_skin;
      varying vec2 v_texel;
      varying vec3 v_world;
      varying float v_shade;
      void main() {
        vec4 texel=texture2D(u_skin,v_texel);
        if (texel.a<0.44 || (v_world.x>119.30 && abs(v_world.z-37.50)>1.48)) discard;
        gl_FragColor=vec4(texel.rgb*v_shade,1.0);
      }
    `);
    const program=gl.createProgram();
    gl.attachShader(program,vertex); gl.attachShader(program,fragment); gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.deleteShader(vertex); gl.deleteShader(fragment); gl.useProgram(program);
    const {vertices,indices}=corpseSurface(image);
    const points=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,points);
    gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
    const input=gl.getAttribLocation(program,"a_surface");
    gl.enableVertexAttribArray(input); gl.vertexAttribPointer(input,4,gl.FLOAT,false,0,0);
    const topology=gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,topology);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    const uniforms=Object.fromEntries(["eye","angles","scale","body"].map(name=>[name,gl.getUniformLocation(program,`u_${name}`)]));
    gl.viewport(0,0,panel.width,panel.height);
    gl.enable(gl.DEPTH_TEST);
    const aspect=panel.width/panel.height;
    return (out,camera,phase)=>{
      const cy=Math.cos(camera.yaw),sy=Math.sin(camera.yaw),cp=Math.cos(camera.pitch),sp=Math.sin(camera.pitch);
      const referenceX=Math.min(camera.x-.12,giantBody.x-.05);
      const depth=Math.max(.083,((referenceX-camera.x)*sy+(giantBody.z-camera.z)*cy)*cp+(water-camera.y)*sp);
      const halfHeight=Math.tan((camera.fov ?? 55)*PI/360);
      gl.uniform3f(uniforms.eye,camera.x,camera.y,camera.z);
      gl.uniform4f(uniforms.angles,cy,sy,cp,sp);
      gl.uniform2f(uniforms.scale,1/(halfHeight*aspect),1/halfHeight);
      gl.uniform4f(uniforms.body,giantBody.x,giantBody.y+.020,giantBody.z,1-clamp(phase));
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
      const rise={x:-sy*sp,y:cp,z:-cy*sp}, base=-halfHeight*depth;
      sprite(out,panel,camera.x+sy*cp*depth+rise.x*base,camera.y+sp*depth+rise.y*base,
        camera.z+cy*cp*depth+rise.z*base,halfHeight*depth*aspect*2,halfHeight*depth*2,
        {sideX:cy,sideZ:-sy,rise,dynamic:true});
    };
  }

  const ready=Promise.all([
    readPoses("assets/chuma-spider-poses.png"), readPoses("assets/chuma-koba-action-poses.png"),
  ]).then(([spiderFrames,kobaFrames])=>{
    spiders=spiderFrames; koba=kobaFrames;
    if (spiders[4]) {
      giantCorpse=makeCorpseSurface(spiders[4].image);
      if (!globalThis.ChumaCorpse) return;
      smallCorpse=globalThis.ChumaCorpse.create(spiders[4].image,{thicknessScale:.665});
    }
  });

  const waypoint=(x,z,yaw,pitch=0,y=eye)=>({x,y,z,yaw,pitch});
  const turnB=PI/2;
  const reveal=waypoint(116.93,42.10,.01,-.014);
  const sewersRun=[
    [0,entry],[.082,waypoint(104.53,20.44,.015,.022)],[.153,waypoint(104.38,21.21,.06,-.045)],
    [.242,waypoint(104.49,21.60,.013,-.106)],[.267,waypoint(104.54,21.79,-.08,-.015)],
    [.307,waypoint(104.52,22.09,-.41,-.09)],[.370,waypoint(104.72,24.09,.12,-.072)],
    [.420,waypoint(104.65,26.35,.24,-.034)],
    [.496,waypoint(107.38,28.39,turnB,-.018)],[.555,waypoint(108.51,28.41,turnB,.085)],
    [.60,waypoint(109.40,28.42,turnB-.09,.026)],[.655,waypoint(111.35,28.48,turnB+.05,-.06)],
    [.735,waypoint(114.24,28.46,turnB-.27,-.015)],[.810,waypoint(116.90,30.19,.07,-.012)],
    [.928,waypoint(116.94,39.18,.01,-.022)],[1,reveal],
  ];
  const returnRun=[
    [0,reveal],[.085,waypoint(116.92,42.24,PI,.012)],[.155,waypoint(116.72,41.19,PI,-.064)],
    [.228,waypoint(116.75,40.46,2*PI,-.019)],[.278,waypoint(116.81,39.93,2*PI,.018)],
    [.351,waypoint(117.04,39.39,PI,-.041)],[.413,waypoint(117.12,38.91,PI,-.056)],
    [.470,waypoint(117.26,38.53,2*PI,-.01)],[.513,waypoint(117.52,37.74,2*PI+.93,-.02)],
    [.584,waypoint(120.54,37.43,2*PI+turnB,-.116)],
    [.642,waypoint(122.56,37.48,2*PI+turnB,-.67,eye-.35)],
    [.709,waypoint(123.14,37.46,2*PI+turnB,-.38,eye-.16)],
    [.848,waypoint(122.97,37.40,2*PI,0)],[1,{...blocked,yaw:blocked.yaw+2*PI}],
  ];

  function route(keys,t) {
    for (let i=1;i<keys.length;i++) if (t<=keys[i][0]) {
      const [from,a]=keys[i-1],[to,b]=keys[i];
      const q=clamp((t-from)/(to-from));
      const result=join(a,b,q);
      result.yaw=mix(a.yaw,b.yaw,smooth(q));
      result.pitch=mix(a.pitch,b.pitch,smooth(q));
      return result;
    }
    return {...keys.at(-1)[1]};
  }

  function spiderImage(subjects,out,pose,camera,weight,index=0,hit=false) {
    const frame=spiders[index], scale=weight*.0085;
    if (frame) {
      sprite(subjects,frame.image,pose.x,pose.y,pose.z,frame.width*scale,frame.height*scale,
        {shade:hit ? 1.18 : .95,flip:pose.flip});
      return;
    }
    const size=.40*weight;
    const p=(u,v,h)=>[pose.x+u*weight,pose.y+h*weight,pose.z+v*weight];
    prism(out,p(0,-.17,.23),p(0,.15,.23),size*.55,"cabSteel",1.09);
    prism(out,p(0,.08,.19),p(0,.23,.19),size*.37,"foyerWood",1.12);
    for (const sign of [-1,1]) for (let i=0;i<4;i++) {
      const v=-.16+i*.106, sway=Math.sin(index*2.7+i*.93)*.07;
      const joint=p(sign*(.31+i*.014),v+sway,.30+noise(i)*.08);
      prism(out,p(sign*.095,v,.19),joint,size*.089,"cabSteel",1.06,5);
      prism(out,joint,p(sign*(.44+i*.019),v-.19+sway,.024),size*.066,"foyerWood",.97,5);
    }
  }

  function spiderBody(subjects,out,pose,weight,phase,side=1) {
    const t=smooth(phase);
    if (!smallCorpse) {
      spiderImage(subjects,out,{...pose,y:pose.y+.15*(1-t)},null,weight,phase>.5 ? 4 : 3);
      return;
    }
    const angle=mix(.16,PI/2,t), across={sideX:0,sideZ:side};
    const vector={x:Math.sin(angle),y:Math.cos(angle),z:0};
    smallCorpse.draw(subjects,{
      ...pose,...across,width:weight*4.06,height:weight*3.47,groundY:pose.y,rise:vector,shade:.92,
      groundShadow:t>.30,
    });
  }

  function aliveDemon(subjects,sprites,fall) {
    const size=sprites.demonSize;
    if (fall<=.24) {
      const image=fall>0 ? sprites.hurt : sprites.demon;
      sprite(subjects,image,demon.x,water,demon.z,size.width,size.height,{shade:.92,sideX:1,sideZ:0});
      return;
    }
    const angle=smooth((fall-.20)/.80)*PI/2;
    sprites.demonCorpse?.draw(subjects,{x:demon.x,y:water,z:demon.z,...size,shade:.93,
      sideX:1,sideZ:0,rise:{x:0,y:Math.cos(angle),z:Math.sin(angle)},groundY:water});
    if (fall>.81) sprite(subjects,sprites.stain,demon.x,water+.007,demon.z+.62,1.27,1.48,
      {sideX:1,sideZ:0,rise:{x:0,y:0,z:1},shade:.78});
  }

  function firstSpider(p) {
    const hang={x:demon.x,y:-.88,z:demon.z-.08}, latch={x:demon.x,y:water+1.45,z:demon.z-.24};
    const floorPose={x:104.44,y:water,z:23.38};
    const strike={x:104.38,y:eye-.30,z:23.07}, wall={x:102.49,y:-2.34,z:23.25};
    const dead={x:102.63,y:water,z:23.20};
    if (p<.081) return {pose:join(hang,latch,smooth((p-.026)/.055)),index:2,thread:p>.035,fall:0};
    if (p<.141) return {pose:join(latch,floorPose,smooth((p-.098)/.043)),index:p<.105 ? 3 : 2,fall:0};
    if (p<.267) return {pose:join(floorPose,strike,smooth((p-.159)/.108)),index:p>.186 ? 1 : 0,fall:0};
    if (p<.301) return {pose:join(strike,wall,smooth((p-.267)/.034)),index:3,fall:0};
    return {pose:join(wall,dead,smooth((p-.301)/.035)),index:4,fall:smooth((p-.302)/.042)};
  }

  function secondSpider(p) {
    const hang={x:110.57,y:-.83,z:28.30}, strike={x:110.36,y:eye-.18,z:28.41};
    const wall={x:110.86,y:-2.22,z:30.44}, dead={x:111.29,y:water,z:30.20};
    if (p<.60) return {pose:join(hang,strike,smooth((p-.536)/.064)),index:2,thread:true,fall:0};
    if (p<.634) return {pose:join(strike,wall,smooth((p-.60)/.034)),index:3,fall:0};
    return {pose:join(wall,dead,smooth((p-.634)/.042)),index:4,fall:smooth((p-.634)/.050)};
  }

  function attackSpider(out,subjects,camera,data,threadX,threadZ,side) {
    const {pose,index,thread,fall}=data;
    if (thread) prism(out,[threadX,-.51,threadZ],[pose.x,pose.y+.36,pose.z],.008,"plaster",1.17,4);
    if (fall>.74) spiderBody(subjects,out,pose,.247,1,side);
    else spiderImage(subjects,out,pose,camera,.247,index,index===3);
  }

  function pursuit(p) {
    return route([
      [0,{x:117.02,y:water,z:47.08,yaw:PI}],
      [.17,{x:117.08,y:water,z:45.17,yaw:PI}],
      [.28,{x:117.03,y:water,z:43.49,yaw:PI}],
      [.47,{x:117.21,y:water,z:40.88,yaw:PI}],
      [.643,{x:117.40,y:water,z:39.10,yaw:PI}],
      [.84,{x:117.76,y:water,z:37.62,yaw:1.75}],[1,giantAtGate],
    ],p);
  }

  function gun(out,stock,heading,tip=stock[1],size=1) {
    const vector=[Math.sin(heading),0,Math.cos(heading)];
    const p=(length,offset=0,y=0)=>[stock[0]+size*(vector[0]*length+vector[2]*offset),
      mix(stock[1],tip,length)+size*y,stock[2]+size*(vector[2]*length-vector[0]*offset)];
    prism(out,p(0,0,-.032),p(.21,0,-.016),.058*size,"wood",1.28,7);
    prism(out,p(0,0,-.032),p(.023,0,-.030),.060*size,"metal",1.11,7);
    prism(out,p(.19,0,-.014),p(.35),.032*size,"foyerWood",1.32);
    prism(out,p(.33),p(.68),.040*size,"foyerWood",1.32);
    prism(out,p(.25,0,.033),p(1.11,0,.033),.021*size,"cabSteel",1.34);
    prism(out,p(1.09,0,.033),p(1.145,0,.033),.028*size,"metal",1.28);
    prism(out,p(.31,0,.039),p(.53,0,.039),.037*size,"metal",1.29);
    prism(out,p(.38,0,.026),p(.38,.090,.034),.013*size,"metal",1.18,6);
    for (const [a,h,b,k] of [[.33,-.029,.37,-.102],[.37,-.102,.47,-.103],[.47,-.103,.50,-.024],
      [.35,-.026,.39,-.061],[1.055,.046,1.055,.077],[.505,.05,.505,.084]]) {
      prism(out,p(a,0,h),p(b,0,k),.010*size,"metal",1.25,5);
    }
  }

  function soldier(out,subjects,sprites,art) {
    if (!soldierCorpse && art?.actor && globalThis.ChumaCorpse) {
      const uniform=art.actor("guard",.30)?.image;
      if (uniform?.getContext) soldierCorpse=globalThis.ChumaCorpse.create(uniform,{neighbor:true,thicknessScale:.83});
    }
    if (soldierCorpse) {
      soldierCorpse.draw(subjects,{x:123.30,y:water,z:38.57,width:1.04,height:1.79,
        sideX:.22,sideZ:.976,rise:{x:.976,y:0,z:-.22},groundY:water,shade:.85});
      return;
    }
    const leg=(z)=>{prism(out,[123.14,water+.125,z],[124.06,water+.15,z-.12],.126,"hallGreen",.93,7);
      prism(out,[123.03,water+.105,z],[123.35,water+.105,z],.086,"cabSteel",.87,7);};
    leg(38.46); leg(38.75);
    prism(out,[123.95,water+.20,38.58],[124.56,water+.22,38.46],.217,"paint",.92,8);
    prism(out,[124.48,water+.19,38.49],[124.78,water+.17,38.47],.112,"cabSteel",1.15,7);
    prism(out,[124.42,water+.21,38.71],[124.24,water+.10,38.94],.083,"green",.86,7);
    prism(out,[124.24,water+.10,38.94],[123.97,water+.095,38.85],.072,"paint",.94,7);
  }

  function stain(out,subjects,sprites,x,y,z,width,height,vertical=false,sideX=1) {
    sprite(subjects,sprites.stain,x,y,z,width,height,{sideX,sideZ:vertical && !sideX ? 1 : 0,
      rise:vertical ? undefined : {x:0,y:0,z:1},shade:.78});
  }

  function splash(out,x,z,scale,t,blood=false) {
    for (let i=0;i<15;i++) {
      const a=i*2.3999, motion=scale*(.15+.46*noise(i+9))*t;
      const h=scale*(.08+noise(i+1)*.34)*Math.sin(PI*t);
      const p=[x+Math.cos(a)*motion,water+.013+h,z+Math.sin(a)*motion];
      prism(out,p,[p[0]-.028*t,p[1]-.038*(1-t),p[2]+.025*t],(blood ? .020 : .013)*scale,
        blood ? "burgundy" : i%3===0 ? "screen" : "paint",.92,4);
    }
  }

  function flame() {
    return picture("muzzle",43,39,ctx=>{
      const rays=[[4,18],[13,17],[12,11],[19,15],[22,3],[24,13],[37,8],[30,15],
        [42,21],[31,23],[37,32],[25,28],[22,38],[18,26],[4,32],[12,24],[0,20]];
      for (const [factor,color] of [[1,"#bd4a18"],[.72,"#ff9b37"],[.40,"#fef19b"],[.21,"#fffce2"]]) {
        ctx.fillStyle=color; ctx.beginPath();
        rays.forEach(([x,y],i)=>{if (!i) ctx.moveTo(20+(x-20)*factor,20+(y-20)*factor);
          else ctx.lineTo(20+(x-20)*factor,20+(y-20)*factor);});
        ctx.closePath();ctx.fill();
      }
    });
  }

  function fireballImage() {
    return picture("sewer-fireball",24,24,ctx=>{
      for (let y=0;y<24;y++) for (let x=0;x<24;x++) {
        const radius=Math.hypot(x-11.5,y-11.5)+(noise(x+y*24)-.5)*3;
        if (radius>11.5) continue;
        ctx.fillStyle=radius<3.6 ? "#fff1c0" : radius<6.2 ? "#ffb05a"
          : radius<8 ? "#ff5838" : radius<9.5 ? "#dc252f" : "#8e1730";
        ctx.fillRect(x,y,1,1);
      }
    });
  }

  function sewerAmbush(s,camera,subjects) {
    const time=s.musicTime;
    const {launch,impact,end}=globalThis.ChumaKobaCues.sewerFireball;
    if (time<launch || time>=end) return;
    const dodge=s.chapter.sewerDodge;
    if (dodge) {
      const stepTime=Math.min(.155,Math.max(.038,impact-time+s.tapAge));
      const shift=smooth(s.tapAge/stepTime)*(1-smooth((time-impact-.055)/(end-impact-.055)));
      camera.x-=.59*shift;
      camera.y-=.11*shift;
      camera.roll-=.113*shift;
    }
    const origin={x:demon.x-.12,y:water+1.19,z:demon.z-.32};
    const contact={x:entry.x+.10,y:eye-.11,z:entry.z+.27};
    const image=fireballImage();
    if (time < impact || dodge) {
      const travel=(time-launch)/(impact-launch);
      for (let i=4;i>=0;i--) {
        const age=travel-i*.049;
        if (age<0) continue;
        const at=join(origin,contact,age);
        const size=.49*(1-i*.17)*(.94+.09*Math.sin(time*71+i));
        sprite(subjects,image,at.x+Math.sin(time*23+i)*i*.021,at.y-size/2,at.z,size,size,{shade:1.75});
      }
    } else {
      const age=(time-impact)/.14;
      if (age>=1) return;
      for (let i=0;i<8;i++) {
        const angle=i*2.39996;
        const radius=.07+age*(.13+.14*noise(i));
        const size=.12*(1-age);
        sprite(subjects,image,contact.x+Math.cos(angle)*radius,contact.y+Math.sin(angle)*radius,
          contact.z+.27,size,size,{shade:1.63});
      }
    }
  }

  function impactStain() {
    return picture("spider-impact",48,42,ctx=>{
      for (let i=0;i<110;i++) {
        const n=i*13, a=i*2.3999,r=noise(n)**1.37*24;
        const x=22+Math.cos(a)*r,y=19+Math.sin(a)*r*.77;
        const w=Math.max(1,Math.floor((1-r/25)*(1+noise(n+9)*6)));
        ctx.fillStyle=["#331019","#501420","#791f27","#ac443a"][Math.floor(noise(n+3)*4)];
        ctx.fillRect(Math.floor(x),Math.floor(y),w,w===1 ? 1 : w-1);
      }
    });
  }

  function patchOfSky() {
    return picture("sky-clouds",143,108,ctx=>{
      const sample=(x,y,n)=>{
        const ix=Math.floor(x),iy=Math.floor(y),tx=smooth(x-ix),ty=smooth(y-iy);
        const at=(a,b)=>noise(n+ix+a+(iy+b)*19);
        return mix(mix(at(0,0),at(1,0),tx),mix(at(0,1),at(1,1),tx),ty);
      };
      for (let y=0;y<108;y++) for (let x=0;x<143;x++) {
        const density=sample(x/24,y/9,71)*.55+sample(x/11,y/4,137)*.30+sample(x/4,y/2,179)*.15;
        const ridge=.43+.075*Math.sin(y*.19+x*.037);
        if (density<ridge) continue;
        const edge=clamp((density-ridge)*5);
        ctx.globalAlpha=.16+edge*.51;
        ctx.fillStyle=edge>.73 ? "#9b6681" : edge>.44 ? "#c3898c" : "#d8a19a";
        ctx.fillRect(x,y,1,1);
      }
    });
  }

  function waterGlints(out,p) {
    for (let i=0;i<fixtures.length;i++) {
      const {x,z,seed}=fixtures[i];
      for (let j=0;j<22;j++) {
        const n=seed+j*6, xx=x+(noise(n)-.5)*.70, zz=z+1.87*(noise(n+1)-.5);
        const on=.5+.5*Math.sin(p*8+j*2.8+seed);
        const len=.029+noise(n+2)**2*.15;
        if (on<.24) continue;
        face(out,[[xx,water+.004,zz],[xx+len,water+.004,zz-.003],[xx+len*.70,water+.004,zz+.013],
          [xx-.015,water+.004,zz+.016]],j%3 ? "screen" : "diffuser",.62+on*.30);
      }
    }
  }

  function spiderRecoil(p) {return smooth((p-.393)/.058);}

  function spiderEye(p) {
    const recoil=spiderRecoil(p);
    if (p<.423) return {x:gateEye.x-.22*recoil,y:gateEye.y-.23*recoil,z:gateEye.z};
    return {x:gateEye.x-.22*recoil,y:water+2.01-.23*recoil,z:gateEye.z+.55};
  }

  function giant(out,subjects,sprites,camera,state,p,death=0) {
    const facingGate=state==="S07" || state==="S06"&&p>.83;
    const hunter=state==="S06" ? pursuit(p) : state==="S07" ? giantAtGate : pursuit(0);
    const turn=Math.sin(hunter.yaw), direction=Math.cos(hunter.yaw);
    const frame=state==="S07"&&p>=.423 ? 3 : state==="S06"&&p>.10&&p<.91
      ? p>.70 ? 5 : Math.floor(p*81)%3===0 ? 0 : 1 : 0;
    if (state==="S07" && p>=.451) {
      if (giantCorpse) giantCorpse(subjects,camera,smooth((p-.451)/.098));
      else sprite(subjects,spiders[4]?.image,giantBody.x,giantBody.y+.04,giantBody.z,4.06,1.34,
        {sideX:0,sideZ:1,shade:.95});
      if (death>.62) stain(out,subjects,sprites,119.54,water+.006,37.41,2.38,1.69);
      if (death<.96) splash(out,119.22,37.40,1.54,death,true);
      return;
    }
    const step=p>.13&&p<.86&&state==="S06";
    const lift=step ? .048*Math.sin(p*180)**2 : 0;
    const recoil=state==="S07" ? spiderRecoil(p) : 0;
    const pose={x:hunter.x+.49*turn-.22*recoil,y:water+lift-.23*recoil,z:hunter.z+.43*direction,
      flip:step&&Math.floor(p*60)%2===1};
    spiderImage(subjects,out,pose,camera,1,frame,frame===3);
    if (step) splash(out,hunter.x,hunter.z,1.31,fract(p*43));
    if (facingGate && p>.31 && state==="S07") {
      const target=spiderEye(p);
      sprite(subjects,impactStain(),target.x+.072,target.y-.18,target.z,.43,.37,
        {sideX:0,sideZ:1,shade:.97});
    }
  }

  function lungeFrame(strike) {
    if (strike>.89) return 3;
    if (strike>.46) return 2;
    return strike>.14 ? 1 : 0;
  }

  function chaseAttack(s,camera) {
    const {pursuitHit,riflePickupHit}=s.chapter ?? {};
    if (!pursuitHit && !riflePickupHit) return null;
    const {pursuitHitAt,rifleHitAt}=globalThis.ChumaKobaCues.branches;
    const time=s.musicTime;
    const atPickup=riflePickupHit && time>=rifleHitAt-.30;
    const age=time-(atPickup ? rifleHitAt : pursuitHitAt);
    const lead=atPickup ? .295 : .25, tail=atPickup ? .29 : .34;
    if (age<-lead-.00001 || age>=tail) return null;
    const rearTurn=smooth((age+lead)/lead)*(1-smooth(age/tail));
    const strike=smooth((age+lead*.73)/(lead*.73))*(1-smooth(age/(tail*.82)));
    const source=atPickup ? {x:119.58,y:water,z:37.69} : pursuit(s.progress);
    const contact=atPickup ? {x:121.28,y:water+.16,z:37.68}
      : {x:camera.x+.13,y:water+.16,z:camera.z+1.58};
    const pose=join(source,contact,strike);
    pose.y+=.19*Math.sin(Math.PI*strike);
    // Look back at the attacker, then regain the existing run or pickup camera.
    aimAt(camera,{...pose,y:pose.y+1.16},rearTurn*.98);
    camera.y+=rearTurn*(atPickup ? .22 : -.09);
    camera.roll=(camera.roll ?? 0)+rearTurn*(atPickup ? -.13 : .09);
    camera.fov=mix(camera.fov ?? 55,61,rearTurn);
    return {pose,index:lungeFrame(strike)};
  }

  function missedEyeShot(s,out,subjects) {
    const {spiderHitAt}=globalThis.ChumaKobaCues.branches;
    const age=clamp((s.musicTime-spiderHitAt+.925)/.925);
    const charge=smooth((age-.04)/.73), strike=smooth((age-.55)/.45);
    const bite=s.failed ? smooth((s.damageAge ?? 0)/.24) : 0;
    const pose={x:119.19+1.53*charge+.78*strike+.18*bite,
      y:water+.10*charge+.48*Math.sin(Math.PI*strike*.79),z:mix(37.51,37.50,strike)};
    const camera={...blocked,x:blocked.x+.34*charge,y:eye-.27*strike,z:blocked.z-.12*charge,
      fov:mix(55,63,charge),roll:.086*strike};
    aimAt(camera,{...pose,y:pose.y+mix(1.16,1.52,strike)},.90);
    camera.kobaPose="lowered";
    const frame=bite>.42 && bite<.88 ? 2 : lungeFrame(.61*charge+.39*strike);
    spiderImage(subjects,out,pose,camera,1,frame);
    if (age>.37 && age<.91) splash(out,pose.x-.23,pose.z,1.12,fract(age*4.4));
    return {camera};
  }

  function aimRifle(at,extra={}) {return {...at,width:.14,height:.12,...extra};}

  function critCamera(p,out,subjects,art) {
    if (p>=2/3) {
      const t=clamp((p-2/3)/(1/3));
      const run=smooth(t/.84);
      const camera=join(blocked,exit,run);
      camera.y=eye+(exit.y-eye)*smooth((t-.30)/.54)+Math.sin(PI*smooth((t-.26)/.64))*.19;
      camera.pitch=mix(blocked.pitch,exit.pitch,smooth((t-.48)/.49))-.15*Math.sin(PI*smooth(t/.56));
      camera.fov=mix(55,61,smooth((t-.55)/.44));
      return {camera,aim:t>.42 ? aimRifle(opening,{width:.42,height:0}) : undefined};
    }
    if (p<1/9) {
      const camera={...blocked};
      aimAt(camera,gateEye,smooth(p/(1/9))*.91);
      return {camera,aim:aimRifle(gateEye)};
    }
    const hero={x:122.99,y:water,z:37.46};
    const pose=koba[p>.170&&p<.218 ? 2 : 0];
    const fallingPose=p>.42;
    if (!fallingPose && p<.22) {
      const h=1.84;
      sprite(subjects,pose?.image ?? art?.actor?.("koba",0)?.image,hero.x,hero.y,hero.z,
        pose ? h*pose.width/pose.height : .99,h,{sideX:1,sideZ:0,shade:1.12});
      const carbine=globalThis.ChumaKobaViewmodels?.rifleSide();
      if (carbine) {
        sprite(subjects,carbine,122.52,-2.24,37.365,1.17,.32,
          {sideX:1,sideY:.056,sideZ:0,shade:1.14});
        const grips=globalThis.ChumaKobaViewmodels.rifleGrips();
        if (grips) {
          sprite(subjects,grips.sleeve,122.51,-2.261,37.315,.46,.12,{sideX:1,sideY:.05,sideZ:0,shade:1.04});
          sprite(subjects,grips.support,122.24,-2.215,37.30,.18,.144,{sideX:1,sideZ:0,shade:1.09});
          sprite(subjects,grips.sleeve,122.66,-2.253,37.306,.37,.10,{sideX:1,sideY:.075,sideZ:0,shade:.91});
          sprite(subjects,grips.rear,122.46,-2.218,37.285,.147,.148,{sideX:1,sideZ:0,shade:1.04});
        }
      } else gun(out,[123.085,-2.047,37.428],-PI/2,-2.12);
    }
    if (p<.167) {
      const camera=join(waypoint(121.99,36.03,.82,-.07),waypoint(121.72,36.10,.91,-.06),smooth((p-1/9)/.055));
      camera.y=-2.06; aimAt(camera,{x:122.63,y:-2.44,z:37.47},.83);
      return {camera,external:true};
    }
    if (p<.32) {
      const flight=smooth((p-.167)/.144),bullet=join(muzzle,gateEye,flight);
      const pos=[bullet.x,bullet.y,bullet.z];
      prism(out,pos,[pos[0]-.051,pos[1]-.005,pos[2]-.002],.013,"foyerWood",1.32,8);
      prism(out,[pos[0]-.051,pos[1]-.005,pos[2]-.002],[pos[0]-.078,pos[1]-.010,pos[2]-.002],.008,"windowGlow",1.26,7);
      if (p<.19) sprite(subjects,flame(),muzzle.x-.04,muzzle.y-.23,muzzle.z,.42,.45,{shade:1.2});
      if (flight>.15) prism(out,[pos[0]+.30,pos[1]+.027,pos[2]+.01],pos,.0025,"diffuser",.79,4);
      const camera={x:bullet.x+mix(.15,.55,flight),y:bullet.y+.12,z:bullet.z-mix(.46,.20,flight),yaw:-PI/2,pitch:0,
        fov:mix(51,48,flight)};
      aimAt(camera,flight<.24 ? bullet : gateEye);
      return {camera,external:true};
    }
    const recoil=smooth((p-.364)/.15), settle=smooth((p-.416)/.235);
    const camera={x:mix(120.39,121.79,recoil),y:mix(gateEye.y+.07,eye-.13,settle),
      z:mix(37.30,37.44,settle),yaw:-PI/2,pitch:0,fov:mix(46,54,settle)};
    const focus=p<.423 ? spiderEye(p) : join(spiderEye(p),{x:119.29,y:water+.59,z:37.47},smooth((p-.426)/.098));
    aimAt(camera,focus);
    return {camera,external:true};
  }

  function nearLights(camera) {
    const distance=point=>Math.hypot(point.x-camera.x,point.z-camera.z,(point.y-camera.y)*1.6);
    return lamps.slice().sort((a,b)=>distance(a)-distance(b)).slice(0,4);
  }

  function scene(s,sprites,art) {
    const {id}=s, p=clamp(s.progress);
    const cachedBase=id==="S04" || id==="S05";
    const out=cachedBase ? [] : boxes.slice(), subjects=[];
    const missedShot=id==="S07" && s.chapter?.spiderShotMissed;
    const delayedPickup=id==="S06" && s.chapter?.riflePickupHit;
    const pickupAge=delayedPickup ? s.musicTime-globalThis.ChumaKobaCues.branches.riflePickAt : null;
    let view;
    switch (id) {
      case "S05": view={camera:route(sewersRun,p)}; break;
      case "S06": view={camera:route(returnRun,p)}; break;
      case "S07": view=missedShot ? missedEyeShot(s,out,subjects) : critCamera(p,out,subjects,art); break;
      default: view={camera:{...entry}};
    }
    const {camera}=view;
    const combat=id==="S05", shot=id==="S07";
    const step=combat ? .68 : id==="S06" && p<.61 ? .95 : 0;
    camera.y+=Math.sin(p*PI)*step*.035*Math.sin(p*PI*48);
    camera.roll=(camera.roll ?? 0)+(id==="S06" ? .046 : .019)*Math.sin(p*PI)*Math.sin(p*26);
    const attack=id==="S06" ? chaseAttack(s,camera) : null;
    if (delayedPickup && pickupAge>=-.24 && pickupAge<.38) {
      const bend=smooth((pickupAge+.24)/.18)*(1-smooth((pickupAge-.03)/.35));
      camera.y-=.24*bend;
      aimAt(camera,{...rifleDrop,y:rifleDrop.y+.18},.98*bend);
    }
    camera.fov??=55;
    camera.motion=step;
    camera.dusk=.91;
    camera.zone="KOBA_SEWER";
    camera.lamps=nearLights(camera);
    aliveDemon(subjects,sprites,combat ? smooth((p-.072)/.090) : id==="S04" ? 0 : 1);
    if (combat && p>.027 || id==="S06" || shot) {
      const life=combat ? p : 1;
      attackSpider(out,subjects,camera,firstSpider(life),demon.x,demon.z,-1);
      if (life>.536) attackSpider(out,subjects,camera,secondSpider(life),110.57,28.30,1);
      if (life>.285) stain(out,subjects,sprites,102.107,-2.77,22.94,.76,.81,true,0);
      if (life>.622) stain(out,subjects,sprites,110.81,-2.68,30.791,.93,.97,true,1);
      if (!shot && combat && life>.224 && life<.303) {
        const spot=firstSpider(Math.min(life,.267)).pose;
        view.aim=aimRifle(spot,{height:.30});
      } else if (combat && life>.565 && life<.625) {
        const spot=secondSpider(Math.min(life,.60)).pose;
        view.aim=aimRifle(spot,{height:.30});
      }
    }
    if (attack) spiderImage(subjects,out,attack.pose,camera,1,attack.index);
    else if (!missedShot && (combat && p>.74 || id==="S06" || shot)) {
      giant(out,subjects,sprites,camera,id,p,shot ? smooth((p-.333)/.254) : 0);
    }
    if (id==="S06" || shot) {
      soldier(out,subjects,sprites,art);
      if (id==="S06" && (delayedPickup ? pickupAge>-.49 && pickupAge<.36 : p>.55 && p<.75)) {
        const held=delayedPickup ? smooth((pickupAge+.10)/.10) : smooth((p-.616)/.026);
        const pickup=globalThis.ChumaKobaViewmodels?.pickup("rifle");
        const sway=.13*Math.sin(p*15)*(1-held);
        const lean=.18+.49*held;
        const along=Math.sqrt(1-lean*lean);
        const side={x:Math.sin(sway),z:-Math.cos(sway)};
        const rise={x:Math.cos(sway)*along,y:lean,z:Math.sin(sway)*along};
        const item={...rifleDrop,y:rifleDrop.y+.19*held};
        const width=1.58,height=.48;
        const viewmodels=globalThis.ChumaKobaViewmodels;
        const atTexel=(x,y)=>{
          const [u,v]=viewmodels.riflePickupUv(x,y);
          const across=width*(u-.5);
          const up=height*(1-v);
          return {x:item.x+across*side.x+up*rise.x,y:item.y+up*rise.y,z:item.z+across*side.z+up*rise.z};
        };
        if (s.weapon!=="rifle") {
          if (pickup) sprite(subjects,pickup,item.x,item.y,item.z,width,height,
            {sideX:side.x,sideZ:side.z,rise,shade:1.52});
          else gun(out,[item.x+.18,item.y,item.z-.64],sway,undefined,1.27);
        }
        const points=viewmodels?.riflePoints;
        if ((delayedPickup ? pickupAge>-.25 : p>.585) && points) {
          view.pickup={muzzle:atTexel(...points.muzzle),grip:atTexel(...points.grip)};
          view.aim=view.pickup.grip;
        }
      }
    }
    if (shot && !missedShot) sprite(subjects,patchOfSky(),111.6,11.50,18.55,38,35,
      {sideX:1,sideZ:0,rise:{x:0,y:0,z:1},shade:1.04});
    waterGlints(out,Number.isFinite(s.musicTime) ? s.musicTime : 0);
    const result={camera,boxes:out,subjects,aim:view.aim,pickup:view.pickup,external:Boolean(view.external)};
    if (cachedBase) {
      result.staticLayers=[staticLayer()];
      result.collisionBoxes=collisionBoxes;
    }
    return result;
  }

  globalThis.ChumaKobaTunnels={scene,sewerAmbush,staticLayer,collisionBoxes,prepare,entry,exit,opening,shaft,ready};
})();
