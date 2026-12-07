(function () {
  "use strict";

  const NEAR = .045;
  const FAR = 180;
  const EPSILON = 1e-8;
  const SHELL_LIFE = .73;
  const HUD_HEIGHT = 28;
  const BLAST_SPEED = 32;
  const FLASH_LIFE = .105;
  const FLASH = ["....a....","a...b..a.",".a.bbcba.","..bcccb..","abccdcbba","..bcccb..",".a.bbcba.","a...ba.a.","....a...."];
  const TRACE = [".aaaabbbaaaa.","abbbbbccccbba",".aaaabbbbaaa."];
  const flashColors = {a:"#e38a35",b:"#ffbe5e",c:"#fff4a8",d:"#fff8d8"};
  const AXES = [0, 1, 2];
  const TRANSPARENT = new Set(["grate", "rail"]);
  const CHIP = [
    ".........",
    "....a....",
    "..aabb...",
    "..bccb.a.",
    ".abcddba.",
    "..cddcb..",
    "...bbca..",
    "..a......",
    ".........",
  ];
  const PELLET = ["..aa.",".abca","acdb.",".baa.",".a..."];
  const BRASS = [
    ".oooo.",
    "ohhhoo",
    "olllbo",
    ".oooo.",
  ];
  const SPLASH = [
    ".........a...",
    ".b......b....",
    "...a..bbc..b.",
    "...b.acdcc...",
    "....bcddcba..",
    "...bcdddca.a.",
    "..a.cddccb...",
    "....bcccc....",
    "...a.bcc..b..",
    "......b......",
    ".......a.....",
  ];
  const DRIP = [".acb.","..cb.","..cb.","..ca.","..cb.","..c..","..b..","..b..","..a.."];
  const DROP = [".ab.","bcc.","bcca",".cb."];
  const bloodColors = {a:"#7f2524c2",b:"#9f2926",c:"#651820",d:"#431218"};
  const chipColors = { a:"#9f856e", b:"#635044", c:"#302624", d:"#130f11" };
  const brassColors = { o:"#4b3324", h:"#eac16e", l:"#b9803d", b:"#785027" };

  const subtract = (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]];
  const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
  const along = (a,b,t) => a.map((value,axis)=>value+b[axis]*t);
  const unit = vector => {
    const length = Math.hypot(...vector);
    return length>EPSILON ? vector.map(value=>value/length) : [0,0,0];
  };
  const cross = (a, b) => [
    a[1]*b[2] - a[2]*b[1], a[2]*b[0] - a[0]*b[2], a[0]*b[1] - a[1]*b[0],
  ];

  function paintPixels(ctx, pattern, palette, pixel) {
    for (let y = 0; y < pattern.length; y++) {
      for (let x = 0; x < pattern[y].length; x++) {
        const color = palette[pattern[y][x]];
        if (color) {
          ctx.fillStyle = color;
          pixel(x, y);
        }
      }
    }
  }

  function bitmap(pattern,palette) {
    const image = document.createElement("canvas");
    image.width = pattern[0].length;
    image.height = pattern.length;
    const ctx = image.getContext("2d");
    paintPixels(ctx, pattern, palette, (x, y) => ctx.fillRect(x, y, 1, 1));
    return image;
  }

  function aimRay(camera, aim, view) {
    const {x, y, z, yaw = 0, pitch = 0, roll = 0} = camera;
    const sinYaw = Math.sin(yaw), cosYaw = Math.cos(yaw);
    const sinPitch = Math.sin(pitch), cosPitch = Math.cos(pitch);
    const forward = [sinYaw*cosPitch, sinPitch, cosYaw*cosPitch];
    if (!aim) return forward;

    // Project the forward vector to read the viewport center in canvas pixels.
    const center = view.project(x + forward[0], y + forward[1], z + forward[2], camera);
    const fov = Math.max(25, Math.min(120, camera.fov || 64));
    const focal = center.y / Math.tan(fov * Math.PI / 360);
    const right = (aim.x - center.x) / focal;
    const up = (center.y - aim.y) / focal;
    const horizontal = right*Math.cos(roll) + up*Math.sin(roll);
    const vertical = up*Math.cos(roll) - right*Math.sin(roll);
    const along = cosPitch - vertical*sinPitch;
    return [
      along*sinYaw + horizontal*cosYaw,
      sinPitch + vertical*cosPitch,
      along*cosYaw - horizontal*sinYaw,
    ];
  }

  function triangles(points) {
    const result = [];
    const origin = points[0];
    for (let i = 1; i < points.length - 1; i++) {
      const along = subtract(points[i], origin);
      const across = subtract(points[i + 1], origin);
      const perpendicular = cross(along, across);
      const length = Math.hypot(...perpendicular);
      if (length > EPSILON) {
        result.push({ origin, along, across, normal:perpendicular.map(value => value / length) });
      }
    }
    return result;
  }

  function triangleHit(eye, ray, triangle, limit) {
    const {origin, along, across, normal} = triangle;
    const h = cross(ray, across);
    const determinant = dot(along, h);
    if (Math.abs(determinant) < EPSILON) return null;
    const offset = subtract(eye, origin);
    const u = dot(offset, h) / determinant;
    if (u < -EPSILON || u > 1 + EPSILON) return null;
    const q = cross(offset, along);
    const v = dot(ray, q) / determinant;
    if (v < -EPSILON || u + v > 1 + EPSILON) return null;
    const depth = dot(across, q) / determinant;
    if (depth < NEAR || depth >= limit) return null;
    return { depth, normal: determinant > 0 ? normal : normal.map(value => -value) };
  }

  function bounds(box) {
    return { min:[box.x,box.y,box.z], max:[box.x+box.w,box.y+box.h,box.z+box.d] };
  }

  function boundsHit(eye, ray, {min, max}, limit) {
    let entry = -Infinity, exit = Infinity;
    let entryAxis, exitAxis;
    for (const axis of AXES) {
      if (Math.abs(ray[axis]) < EPSILON) {
        if (eye[axis] < min[axis] || eye[axis] > max[axis]) return null;
        continue;
      }
      const a = (min[axis] - eye[axis]) / ray[axis];
      const b = (max[axis] - eye[axis]) / ray[axis];
      const first = Math.min(a, b), last = Math.max(a, b);
      if (first > entry) { entry = first; entryAxis = axis; }
      if (last < exit) { exit = last; exitAxis = axis; }
      if (entry > exit || exit < NEAR || entry >= limit) return null;
    }
    const fromOutside = entry >= NEAR;
    const depth = fromOutside ? entry : exit;
    if (depth >= limit) return null;
    const axis = fromOutside ? entryAxis : exitAxis;
    const normal = [0, 0, 0];
    normal[axis] = -Math.sign(ray[axis]);
    return { depth, normal };
  }

  function placement(box) {
    const {x,y,z,yaw=0,tiltX=0,hingeX=x,hingeZ=z,pivotY=y,pivotZ=z} = box;
    const sinYaw = Math.sin(yaw), cosYaw = Math.cos(yaw);
    const sinTilt = Math.sin(tiltX), cosTilt = Math.cos(tiltX);
    const point = ([px,py,pz]) => {
      const dx = px - hingeX, dz = pz - hingeZ;
      const rx = hingeX + dx*cosYaw - dz*sinYaw;
      const rz = hingeZ + dx*sinYaw + dz*cosYaw;
      const dy = py - pivotY, nearZ = rz - pivotZ;
      return [rx, pivotY + dy*cosTilt - nearZ*sinTilt, pivotZ + dy*sinTilt + nearZ*cosTilt];
    };
    const inverse = ([px,py,pz]) => {
      const dy = py-pivotY, dz = pz-pivotZ;
      const rz = pivotZ-dy*sinTilt+dz*cosTilt;
      const dx = px-hingeX, relZ = rz-hingeZ;
      return [hingeX+dx*cosYaw+relZ*sinYaw,pivotY+dy*cosTilt+dz*sinTilt,hingeZ-dx*sinYaw+relZ*cosYaw];
    };
    return {point,inverse};
  }

  function transformedBox(box, {point}) {
    const {x,y,z,w,h,d,topInset:[left,right,near,far]=[0,0,0,0]} = box;
    const [a,b,c,e,f,g,j,k] = [
      [x,y,z], [x+w,y,z], [x+w-right,y+h,z+near], [x+left,y+h,z+near],
      [x,y,z+d], [x+w,y,z+d], [x+w-right,y+h,z+d-far], [x+left,y+h,z+d-far],
    ].map(point);
    return [[a,b,c,e], [f,g,j,k], [a,f,k,e], [b,g,j,c], [e,c,j,k], [a,b,g,f]].flatMap(triangles);
  }

  function opaqueBox(box) {
    return !box.glazing && !TRANSPARENT.has(box.material) && box.w > 0 && box.h > 0 && box.d > 0;
  }

  function cast(eye,ray,faces,solids,limit=FAR) {
    let nearest = null, depth = limit;
    for (const {shape,owner} of faces) {
      const hit = triangleHit(eye,ray,shape,depth);
      if (hit) {
        depth = hit.depth;
        nearest = {...hit,owner};
      }
    }
    for (const {shape,owner} of solids) {
      const hit = boundsHit(eye,ray,shape,depth);
      if (hit) {
        depth = hit.depth;
        nearest = {...hit,owner};
      }
    }
    return nearest && {...nearest,point:along(eye,ray,depth)};
  }

  function materialHit({owner,point,normal}) {
    const {x,y,z,decal} = owner;
    const {inverse} = placement(owner);
    const [u,v,w] = inverse(point);
    const localNormal = subtract(inverse(along(point,normal,1)),[u,v,w]);
    const localAxis = decal.axis==="x" ? 0 : 2;
    const face = localNormal[2-localAxis];
    if (Math.abs(face)<.50) return null;
    return {
      id:decal.id,axis:decal.axis,u:(decal.u0??0)+(localAxis===0 ? u-x : w-z),
      v:(decal.v0??0)+v-y,faceSign:Math.sign(face),
    };
  }

  function markFrame(box, mark) {
    const {decal,x,y,z,w,h,d,topInset:[left,right,near,far]=[0,0,0,0]} = box;
    const vx = mark.axis==="x";
    const u = mark.u-(decal.u0??0), v = mark.v-(decal.v0??0);
    const fraction = v/h, span = vx ? w : d;
    const low = (vx ? left : near)*fraction, high = span-(vx ? right : far)*fraction;
    if (v<0 || v>h || u<low || u>high) return null;
    const slope = mark.faceSign<0 ? (vx ? near : left)/h : -(vx ? far : right)/h;
    const depth = (mark.faceSign<0 ? 0 : vx ? d : w)+slope*v;
    const local = [x+(vx ? u : depth),y+v,z+(vx ? depth : u)];
    const {point} = placement(box);
    const center = point(local);
    const side = subtract(point(along(local,vx ? [1,0,0] : [0,0,1],1)),center);
    const rise = unit(subtract(point(along(local,vx ? [0,1,slope] : [slope,1,0],1)),center));
    const normal = cross(side,rise).map(value=>value*mark.faceSign*(vx ? 1 : -1));
    return {center,normal,side,rise,alongClear:Math.min(u-low,high-u),below:v,above:h-v};
  }

  function worldFrame(mark) {
    const side = unit(cross([0,1,0],mark.normal));
    return {
      center:mark.point,normal:mark.normal,side,rise:cross(mark.normal,side),
      alongClear:Infinity,below:Infinity,above:Infinity,
    };
  }

  function drawMark(drawn,eye,mark,frame,time,drip) {
    const {normal,side,rise} = frame;
    if (dot(normal,subtract(eye,frame.center))<=0) return;
    const center = along(frame.center,normal,mark.id===undefined ? .022 : .0065);
    const width = Math.min(mark.width,frame.alongClear*2);
    const height = Math.min(mark.width*(mark.blood ? .90 : 1),2*frame.below,2*frame.above);
    const basis = {sideX:side[0],sideY:side[1],sideZ:side[2],rise:{x:rise[0],y:rise[1],z:rise[2]}};
    if (width>.012 && height>.012) {
      const [x,y,z] = along(center,rise,-height/2);
      drawn.push({x,y,z,width,height,image:mark.image,flip:mark.flip,shade:mark.blood ? .95 : .82,...basis});
    }
    if (!mark.drip) return;
    const age = Math.max(0,time-mark.time-mark.delay);
    const length = Math.min(frame.below,mark.drip*Math.sqrt(Math.min(1,age/2.35)));
    const dripWidth = Math.min(mark.width*.29,frame.alongClear*2);
    if (length<.017 || dripWidth<.012) return;
    const [x,y,z] = along(along(center,rise,-length),normal,.002);
    drawn.push({x,y,z,width:dripWidth,height:length,image:drip,shade:.86,...basis});
  }

  function create(map, view) {
    const walls = (map.faces || []).filter(face => !face.glazing && !TRANSPARENT.has(face.material))
      .flatMap(face => triangles(face.points).map(shape=>({shape})));
    const solids = (map.boxes || []).filter(opaqueBox).map(box=>({shape:bounds(box)}));
    const chip = bitmap(CHIP,chipColors);
    const pellet = bitmap(PELLET,{...chipColors,a:"#e2c29c"});
    const splash = bitmap(SPLASH,bloodColors);
    const drip = bitmap(DRIP,bloodColors);
    const drop = bitmap(DROP,bloodColors);
    const marks = [];
    const shells = [];
    const airborne = [];
    const blasts = [];
    const flash = bitmap(FLASH,flashColors);
    const trace = bitmap(TRACE,flashColors);

    function surfaces(boxes) {
      const faces = walls.slice(), volumes = solids.slice();
      for (const box of boxes || []) {
        if (box.ignoreDecals || box.glazing || TRANSPARENT.has(box.material)) continue;
        if (box.points) {
          for (const shape of triangles(box.points)) faces.push({shape});
          continue;
        }
        if (!opaqueBox(box)) continue;
        if (box.yaw || box.tiltX || box.topInset) {
          for (const shape of transformedBox(box,placement(box))) faces.push({shape,owner:box});
        } else {
          volumes.push({shape:bounds(box),owner:box});
        }
      }
      return {faces,volumes};
    }

    function groundBelow(camera,boxes) {
      const {faces,volumes}=surfaces(boxes);
      return cast([camera.x,camera.y,camera.z],[0,-1,0],faces,volumes)?.point[1];
    }

    function leaveMark(hit,details) {
      if (!hit) return;
      const anchored = hit.owner?.decal;
      const frame = anchored ? materialHit(hit)
        : Math.abs(hit.normal[1])<=.32 ? {point:hit.point,normal:hit.normal} : null;
      if (frame) marks.push({...details,...frame});
    }

    function wound(eye,actor,event,faces,volumes) {
      const origin = [actor.x,actor.y,actor.z];
      const forward = unit(subtract(origin,eye));
      const side = unit(cross([0,1,0],forward));
      const up = unit(cross(forward,side));
      if (Math.hypot(...side)<EPSILON) return;
      const serial = event.serial ?? 0, time = event.time ?? 0;
      const scale=actor.sprayScale ?? 1;
      const spray = [
        [0,0,.19],[-.17,.08,.113],[.17,.10,.138],[-.31,-.082,.071],[.31,-.061,.079],
        [-.08,-.24,.104],[.11,-.23,.085],[-.38,.29,.068],[.41,.24,.065],[-.16,.33,.079],[.20,.32,.073],
      ];
      for (let i=0;i<spray.length;i++) {
        const [u,v,size] = spray[i];
        const ray = unit(along(along(forward,side,u*scale),up,v*scale+.013*Math.sin(serial+i)));
        const hit = cast(along(origin,forward,.07),ray,faces,volumes,5.6);
        leaveMark(hit,{
          image:splash,blood:true,time,width:size*Math.sqrt(scale),flip:(i+serial)%2===0,
          drip:i%3===0 ? .19+(serial+i)%4*.095 : 0,delay:.13+i*.023,
        });
      }
      if (actor.wallChip) {
        const exit=unit(along(along(forward,side,serial%2 ? -.43 : .43),up,.22));
        const hit=cast(along(origin,forward,.07),exit,faces,volumes,3.8);
        leaveMark(hit,{image:chip,time,width:.15,flip:Boolean(serial%2)});
      }
      const closeSpray=scale>1;
      const start=along(origin,forward,closeSpray ? -.16 : 0);
      const direction=closeSpray ? along([0,0,0],forward,-.85) : forward;
      for (let i=0;i<24;i++) {
        const angle = i*2.39996+serial, spread=(.42+(i%7)*.183)*Math.sqrt(scale);
        const travel = along(along(direction,side,Math.cos(angle)*spread),up,Math.sin(angle)*spread);
        airborne.push({
          point:along(start,side,Math.cos(angle)*.033),velocity:along([0,0,0],travel,i%7===0 ? -.67 : .82+(i%5)*.24),
          time,life:.17+i%8*.031,width:(.019+i%5*.011)*Math.sqrt(scale),flip:i%2===0,
        });
      }
    }

    function shot(camera,aim,boxes,event,{actor,showFlight=false}={}) {
      const serial = event.serial ?? 0;
      if (!event.markOnly && !["shotgun","rotary"].includes(event.weapon)) {
        shells.push({started:performance.now(),variation:(serial*37%11)/10});
      }
      if (actor && event.blood===false) return;
      const eye = [camera.x,camera.y,camera.z];
      const {faces,volumes} = surfaces(boxes);
      if (actor) {
        wound(eye,actor,event,faces,volumes);
        return;
      }
      const shotgun = event.weapon === "shotgun";
      const spread = shotgun ? [[0,0],[-7,-6],[5,-8],[11,-2],[7,7],[-2,10],[-11,4],[-5,1]] : [[0,0]];
      const center = aim ?? (shotgun ? view.project(...along(eye,aimRay(camera,null,view),1),camera) : null);
      const direction = serial%2 ? 1 : -1;
      const paths = showFlight ? [] : null;
      const time = event.time ?? 0;
      for (const [x,y] of spread) {
        const target = shotgun ? { x: center.x + x*direction, y: center.y + y } : aim;
        const ray = unit(aimRay(camera,target,view));
        const hit = cast(eye,ray,faces,volumes);
        if (paths) paths.push({direction:ray,depth:Math.min(hit?.depth ?? 12,12)});
        if (!hit) continue;
        const width = shotgun ? Math.min(.145,Math.max(.076,hit.depth*.029))
          : Math.min(.23,Math.max(.105,hit.depth*.039));
        const impactTime = time+(showFlight ? hit.depth/BLAST_SPEED : 0);
        leaveMark(hit,{image:shotgun ? pellet : chip,time:impactTime,width,flip:Boolean(serial%2)});
      }
      if (paths) blasts.push({origin:eye,time,paths});
    }

    function blast(muzzle,target,boxes,event) {
      const origin=[muzzle.x,muzzle.y,muzzle.z];
      const flight=subtract([target.x,target.y,target.z],origin);
      const forward=unit(flight);
      const visibleRange=Math.hypot(...flight)-.32;
      const side=unit(cross([0,1,0],forward));
      const up=cross(forward,side);
      const {faces,volumes}=surfaces(boxes);
      const time=event.time;
      const spread=[[0,0],[-.17,.063],[.16,.071],[.255,-.043],[.085,-.094],[-.079,.106],[-.27,-.052],[-.075,-.11]];
      const paths=spread.map(([x,y],index)=>{
        const direction=unit(along(along(forward,side,x),up,y));
        const hit=cast(origin,direction,faces,volumes,12);
        leaveMark(hit,{
          image:pellet,time:time+(hit?.depth ?? 0)/BLAST_SPEED,width:.10+index%3*.013,flip:index%2===0,
        });
        return {direction,depth:Math.min(visibleRange,hit?.depth ?? 12)};
      });
      blasts.push({origin,forward,time,paths});
    }

    function drawBlasts(drawn,eye,time) {
      for (let i=blasts.length-1;i>=0;i--) {
        const {origin,forward,time:start,paths}=blasts[i];
        const age=time-start;
        if (age<0) continue;
        if (age>.40) {
          blasts.splice(i,1);
          continue;
        }
        if (forward && age<FLASH_LIFE) {
          const size=.49-.23*age/FLASH_LIFE;
          const [x,y,z]=along(origin,forward,.13);
          drawn.push({x,y:y-size/2,z,width:size,height:size,image:flash,shade:1.65});
        }
        const head=.26+age*BLAST_SPEED;
        for (const {direction,depth} of paths) {
          const tail=Math.max(.10,head-.71), end=Math.min(depth,head);
          if (end-tail<.035) continue;
          const center=along(origin,direction,(tail+end)/2);
          const up=unit(cross(direction,subtract(eye,center)));
          const height=.017;
          const [x,y,z]=along(center,up,-height/2);
          drawn.push({x,y,z,width:end-tail,height,image:trace,shade:1.55,
            sideX:direction[0],sideY:direction[1],sideZ:direction[2],rise:{x:up[0],y:up[1],z:up[2]}});
        }
      }
    }

    function subjects(camera,time,drawn,boxes=[]) {
      const eye = [camera.x,camera.y,camera.z], frames = new Map();
      for (const box of boxes) {
        if (!box.decal || !opaqueBox(box)) continue;
        const family = frames.get(box.decal.id) ?? [];
        family.push(box);
        frames.set(box.decal.id,family);
      }
      for (const mark of marks) {
        if (mark.time>time) continue;
        if (mark.id===undefined) {
          drawMark(drawn,eye,mark,worldFrame(mark),time,drip);
        } else {
          const family = frames.get(mark.id) ?? [];
          for (const box of family) {
            if (box.decal.axis!==mark.axis) continue;
            const frame = markFrame(box,mark);
            if (frame) {
              drawMark(drawn,eye,mark,frame,time,drip);
              break;
            }
          }
        }
      }
      drawBlasts(drawn,eye,time);
      for (let i=airborne.length-1;i>=0;i--) {
        const particle = airborne[i], age = time-particle.time;
        if (age<0) continue;
        if (age>=particle.life) {
          airborne.splice(i,1);
          continue;
        }
        const [x,y,z] = along(particle.point,particle.velocity,age);
        const width = particle.width*(1-.45*age/particle.life);
        drawn.push({x,y:y-age*age*2.95,z,width,height:width*.87,image:drop,flip:particle.flip,shade:1.12});
      }
    }

    function drawShells(ctx, _time) {
      const now = performance.now();
      const { width, height } = ctx.canvas;
      const previousFill = ctx.fillStyle;
      for (let i = shells.length - 1; i >= 0; i--) {
        const {started, variation} = shells[i];
        const age = Math.max(0, (now-started)/1000);
        if (age >= SHELL_LIFE) {
          shells.splice(i, 1);
          continue;
        }
        const x = width * (.565 + (.29 + .09*variation) * age);
        const y = height * (.59 - (.25 + .09*variation)*age + .93*age*age);
        const angle = (1 + variation*1.35) + age * (17 + 6*variation);
        const cosine = Math.cos(angle), sine = Math.sin(angle);
        paintPixels(ctx, BRASS, brassColors, (column, row) => {
          const u = column - 2.5, v = row - 1.5;
          const px = Math.round(x + u*cosine - v*sine);
          const py = Math.round(y + u*sine + v*cosine);
          if (py < height - HUD_HEIGHT) ctx.fillRect(px, py, 1, 1);
        });
      }
      ctx.fillStyle = previousFill;
    }

    function reset() {
      marks.length = 0;
      shells.length = 0;
      airborne.length = 0;
      blasts.length = 0;
    }

    return { shot, blast, subjects, drawShells, groundBelow, reset };
  }

  globalThis.ChumaShotEffects = { create };
})();
