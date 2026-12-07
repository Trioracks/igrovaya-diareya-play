(function (root) {
  "use strict";

  const imageFiles = {
    gorillaPoses: "gorilla-poses.png", gorillaVehicles: "gorilla-vehicles.png", rocketImpact: "gorilla-rocket-impact.png",
  };
  const { SPEED, objectDistance, streetHeight } = root.RunnerCore;
  const { sin, cos, floor, round, PI } = Math;
  const clamp = n => Math.min(1, Math.max(0, n));
  const phase = (t, a, b) => clamp((t - a) / (b - a));
  const mix = (a, b, u) => a + (b - a) * u;
  const mod = (a, b) => (a % b + b) % b;
  const W = 194, H = 158;
  const INK = "#322d3a", STONE = "#73656b", LIGHT = "#ac8b7b";
  const walkA = 0, walkB = 1, roar = 2, wind = 3, slam = 4;
  const chestL = 5, chestR = 6, snatch = 7, hoist = 8, throwCar = 9, fall = 10, lifting = 11;
  const rocketBlastDuration = .60;
  const defeatAt = scene => scene.rockets?.at(-1)?.impact ?? scene.fracture.start;
  const rockLiftAt = scene => Math.max(scene.courthouse.impact + .045, scene.police.throwAt - .30);

  // Only set dressing runs backwards. Keeping this clock continuous at both cuts
  // lets people, smoke and traffic retrace the same path in the opposite direction.
  function decorTime(t, scene) {
    return t - scene.chaos - 2 * Math.min(1.25, Math.max(0, t - scene.rewind));
  }

  const crowdCount = 9;
  const crowdLoop = 462;

  function runnerAt(time, scene, id) {
    const clock = decorTime(time, scene) - ((scene.police?.cut ?? scene.courthouse.clear) - scene.chaos);
    const speed = 77 + id % 4 * 19;
    const travel = (clock - id * .12) * speed;
    if (travel < 0) return null;
    const facing = id % 3 === 0 ? 1 : -1;
    const lane = 146 + id % 3 * 7;
    const distance = mod(travel, crowdLoop);
    const x = (facing > 0 ? -39 : 423) + facing * distance;
    return { x, y: lane, lane, clock, facing, speed, lap: floor(travel / crowdLoop), lapAge: distance / speed };
  }

  function createCrowd(scene, boundsAt) {
    const open = scene.fracture.openAt ?? scene.fracture.start;
    const steps = Math.ceil((scene.finish - open) * 120);
    const falls = Array.from({ length: crowdCount }, (_, id) => {
      const byLap = new Map();
      let previous;
      for (let tick = 0; tick <= steps; tick++) {
        const time = Math.min(scene.finish, open + tick / 120);
        const runner = runnerAt(time, scene, id);
        if (!runner) continue;
        const { x, lane, lap } = runner;
        const [left, right] = boundsAt(time, lane);
        const fraction = (x - left) / (right - left);
        if (fraction >= 0 && fraction <= 1 && !byLap.has(lap)) {
          let entry = previous;
          if (entry?.lap !== lap) {
            const first = Math.max(open, time - runner.lapAge);
            const firstX = x - runner.facing * runner.speed * (time - first);
            const [firstLeft, firstRight] = boundsAt(first, lane);
            entry = { time: first, fraction: (firstX - firstLeft) / (firstRight - firstLeft) };
          }
          const edge = clamp(entry.fraction);
          const crossing = entry.fraction === edge ? entry.time
            : mix(entry.time, time, (edge - entry.fraction) / (fraction - entry.fraction));
          byLap.set(lap, { time: crossing, fraction: edge });
        }
        previous = { time, lap, fraction };
      }
      return byLap;
    });

    return (time, id) => {
      const worldTime = Math.min(time, scene.finish);
      const runner = runnerAt(worldTime, scene, id);
      if (!runner) return null;
      const fall = falls[id].get(runner.lap);
      const drop = time - (fall?.time ?? Infinity);
      if (drop < 0) return time < scene.finish ? runner : null;
      if (drop >= .67) return null;
      const { lane } = runner;
      const [left, right] = boundsAt(worldTime, lane);
      const inward = fall.fraction < .5 ? .62 : .38;
      const fraction = mix(fall.fraction, inward, 1 - (1 - clamp(drop / .28)) ** 2);
      return { ...runner, x: mix(left, right, fraction), y: lane + 9 * drop + 240 * drop ** 2, drop };
    };
  }

  function gorillaAt(t, scene) {
    const rise = phase(t, scene.chaos, scene.chaos + .82);
    const close = phase(t, scene.close - .48, scene.close + .15);
    const retreat = phase(t, scene.escape, scene.finish - .45);
    const defeat = defeatAt(scene);
    const topple = phase(t, defeat, Math.max(defeat + .70, (scene.fracture.openAt ?? scene.fracture.start) + .42));
    const size = .84 + .16 * close - .22 * retreat;
    const recentHit = scene.rockets?.find(cue => t >= cue.impact && t < cue.impact + .28);
    const recoil = recentHit ? sin(PI * (t - recentHit.impact) / .28) : 0;
    const x = 119 + 13 * sin((t - scene.chaos) * .61) - 34 * close - 34 * retreat + 8 * recoil + 20 * topple;
    const y = 5 + 56 * (1 - rise) - 3 * close + 20 * retreat - 4 * recoil + 140 * topple * topple;
    let pose = floor((t - scene.chaos) * 3) % 2 ? walkA : walkB;
    if (t < scene.chaos + 1.32 || (t >= scene.collapse && t < scene.collapse + .58)) pose = roar;
    if (t >= scene.collapse + .58 && t < scene.close) pose = floor(t * 4) % 3 === 0 ? wind : (floor(t * 4) % 2 ? chestL : chestR);
    for (const object of scene.encounters) {
      const ahead = object.time - t;
      if (object.variant === "wave" || object.variant === "masonry") {
        const impact = object.variant === "masonry" ? fallWindow.masonry[0] : .39;
        if (ahead > impact && ahead < 1.06) pose = wind;
        if (ahead <= impact && ahead > -.17) pose = slam;
      }
    }
    const car = scene.encounters.find(o => o.variant === "thrownCar");
    if (car) {
      const ahead = car.time - t;
      if (ahead >= .72 && ahead < .84) pose = roar;
      if (ahead >= .63 && ahead < .72) pose = chestL;
      if (ahead >= .57 && ahead < .63) pose = snatch;
      if (ahead >= .515 && ahead < .57) pose = lifting;
      if (ahead >= .43 && ahead < .515) pose = hoist;
      if (ahead >= .08 && ahead < .43) pose = throwCar;
    }
    if (t >= scene.escape - .88 && t < scene.escape + .22) pose = floor(t * 5) % 2 ? chestL : chestR;
    if (recoil > .3 && (!car || Math.abs(car.time - .47 - t) > .3)) pose = roar;
    if (t >= defeat) pose = fall;
    return { x, y, size, pose, topple };
  }

  function courthouseAt(t, scene, hallX) {
    const { rise, windup, impact, clear } = scene.courthouse;
    const up = phase(t, rise, windup);
    const strike = phase(t, impact - .12, impact);
    const resume = phase(t, impact + .26, clear);
    const regular = gorillaAt(t, scene);
    const police = scene.police;
    let pose = t < windup ? walkA : t < impact ? wind :
      t < impact + .25 ? slam : regular.pose;
    if (police && t >= rockLiftAt(scene) && t < police.throwAt) pose = hoist;
    if (police && t >= police.throwAt && t < police.impact + .06) pose = throwCar;
    return {
      x: mix(hallX + 47 + 6 * strike, regular.x, resume),
      y: mix(91 - 87 * (1 - (1 - up) ** 2) - 13 * strike, regular.y, resume),
      size: mix(1.02, regular.size, resume),
      topple: 0,
      pose,
    };
  }

  function rocketTarget(t, scene) {
    const ape = gorillaAt(t, scene);
    return { x: ape.x + ape.size * 84, y: ape.y + ape.size * 62 };
  }

  const fallWindow = {
    masonry: [.43, .11, 107], brick: [.87, .22, 102], ember: [1.08, .30, 131],
  };

  function debrisHeight(object, t) {
    const [start, landing, height] = fallWindow[object.variant];
    const u = phase(t, object.time - start, object.time - landing);
    return (1 - u * u) * height;
  }

  function create(ctx, art) {
    function rect(x, y, w, h, color) {
      ctx.fillStyle = color;
      ctx.fillRect(round(x), round(y), round(w), round(h));
    }
    function polygon(points, color) {
      ctx.fillStyle = color;
      ctx.beginPath();
      for (const [i, [x, y]] of points.entries()) {
        if (i === 0) ctx.moveTo(round(x), round(y)); else ctx.lineTo(round(x), round(y));
      }
      ctx.closePath();
      ctx.fill();
    }
    function line(x0, y0, x1, y1, width, color) {
      const n = Math.max(1, Math.ceil(Math.hypot(x1-x0, y1-y0)/width));
      ctx.fillStyle = color;
      for (let i = 0; i <= n; i++)
        ctx.fillRect(round(mix(x0, x1, i / n)), round(mix(y0, y1, i / n)), width, width);
    }
    function flames(x, bottom, w, h, t, seed = 0) {
      const frame = mod(floor(t * 10) + seed, 6);
      ctx.drawImage(art.pumpkinFlames, frame*32,0,32,32,round(x-w/2),round(bottom-h),round(w),round(h));
    }
    function smoke(x, y, w, h, hot) {
      ctx.drawImage(art.pumpkinSmoke,hot?36:0,0,36,28,round(x-w/2),round(y-h),round(w),round(h));
    }
    function roofFire(x, y, size, t, seed) {
      flames(x,y,size,size*1.24,t,seed);
      for (let i=0; i<3; i++) {
        const u = mod(t * .39 + (i+seed*.37)/3,1);
        const r = size * (.41 + u*.88);
        smoke(x+u*u*25,y-size*.74-u*34,r,r*.70,i===0);
      }
    }
    function tower(x, y, w, height, seed, fiery, clock) {
      if (x < -w || x > 384) return;
      const main = "#51404c", trim = "#775463";
      rect(x,y,w,height,main);
      rect(x-1,y,w+2,2,trim);
      for(let i=0;i<4;i++) {
        if ((seed+i)%3===0) continue;
        rect(x+4+i*(w-7)/4,y-3-i%2,3,5,main);
      }
      for(let row=0;row<4;row++)
        for(let col=0;col<4;col++) {
          if ((col+row+seed)%7===0) continue;
          const color = (col*3+row+seed)%4===0 ? "#b17668" : "#3f3544";
          rect(x+4+col*(w-7)/4,y+7+row*7,3,4,color);
        }
      if (fiery) roofFire(x+w*.73,y+1,13+seed%7,clock,seed);
    }
    function towerStrike(t, scene, actorX) {
      const mark = scene.encounters.find(o=>o.variant==="masonry").time - fallWindow.masonry[0];
      const local=t-mark;
      if(local < -2.15 || local > 1.3) return;
      const x=actorX+187-local*48;
      const y=82;
      tower(x,y,33,88,2,false,t);
      const drop=phase(t,mark,mark+.44);
      ctx.save();
      ctx.translate(round(x+6),round(y+drop*18));
      ctx.rotate(drop*.62);
      tower(-6,-24,33,24,1,false,t);
      ctx.restore();
      if(local>=0){
        for(let i=0;i<9;i++){
          const px=x+15+local*(i-4)*18;
          const py=y-17-22*sin(local*4+i*.13)+local*local*59;
          rect(px,py,3+i%3,2+i%2,i%2?LIGHT:STONE);
        }
        smoke(x+9,y+2+12*drop,20+drop*27,15+drop*18,false);
      }
    }
    function crane(t,scene) {
      const age=t-defeatAt(scene);
      if(age < -2.8) return;
      const p=phase(t,defeatAt(scene),scene.finish-.03);
      const x=214-Math.min(4,age+2.8)*16;
      const y=144;
      ctx.save();
      ctx.translate(round(x),y);
      ctx.rotate(-p*.91);
      rect(0,-107,3,107,"#513b45");rect(12,-107,3,107,"#513b45");
      for(let j=0;j<7;j++){
        rect(1,-107+j*15,12,2,"#89635e"); line(1,-106+j*15,12,-93+j*15,1,"#785658");
      }
      rect(-19,-106,73,3,"#493945");rect(-19,-100,73,2,"#6e4e52");
      for(let j=0;j<7;j++) line(-18+j*10,-105,-10+j*10,-101,1,"#8b615b");
      rect(50,-99,1,17,"#503e48");rect(49,-82,3,3,"#b48c77");
      ctx.restore();
      if(age>=0 && age<1.65)smoke(x-43,141,52+age*45,31+age*26,false);
    }
    function stampGorilla(g) {
      ctx.save();
      ctx.translate(round(g.x + W * g.size * .5), round(g.y + H * g.size * .8));
      ctx.rotate(-g.topple * .57);
      ctx.drawImage(art.gorillaPoses, g.pose % 4 * W, floor(g.pose / 4) * H, W, H,
        -round(W * g.size * .5), -round(H * g.size * .8), round(W * g.size), round(H * g.size));
      ctx.restore();
    }

    function courthouseAttack(time, ending, hallX) {
      if (time < ending.courthouse.rise || time >= (ending.police?.cut ?? ending.courthouse.clear)) return;
      stampGorilla(courthouseAt(time, ending, hallX));
    }

    function distant(state,chart,actorX){
      const t=state.time, scene=chart.ending, clock=decorTime(t,scene);
      const quiet=phase(t,scene.finish,scene.end);
      ctx.save();
      rect(0,0,384,160,"rgba(147,65,64,.43)");
      rect(0,26,384,127,"rgba(203,109,91,.12)");
      rect(0,47,384,106,"rgba(218,115,81,.16)");
      rect(0,72,384,81,"rgba(231,138,88,.13)");
      for(let i=0;i<5;i++) {
        const x=mod(i*113-clock*6,477)-53, y=18+i%3*13;
        rect(x+3,y,17,1,"#865961");rect(x-9,y+1,19,1,"#875a62");
        rect(x+38,y+3,12,1,"#73505b");
      }
      const d=(t-scene.chaos)*15;
      const first=floor(d/73);
      for(let i=first-1;i<=first+5;i++){
        const x=i*73-d+5, y=89-mod(i*23,27);
        tower(x,y,38+mod(i*11,21),92,mod(i,15),i%2===0 || t>=scene.collapse,clock);
      }
      const car = scene.encounters.find(o=>o.variant==="thrownCar");
      if (car && t >= car.time-1.42 && t < car.time+.66) {
        const pickup = car.time-.63;
        const g = gorillaAt(pickup,scene);
        const deckX = g.x+157*g.size-(t-pickup)*51, deckY = g.y+98*g.size;
        // The small vehicle is parked on the top deck of a broken garage.
        // Its last position on the ledge meets the first exposed knuckle.
        rect(deckX-26,deckY,53,4,"#715962");
        rect(deckX-26,deckY,52,1,"#b48973");
        rect(deckX-23,deckY+4,4,50,"#55434e");
        rect(deckX+17,deckY+4,4,50,"#594851");
        rect(deckX-22,deckY+14,43,3,"#69525a");
        line(deckX-22,deckY+14,deckX+16,deckY+5,1,"#8a685f");
        if(t<pickup)stampCar(deckX,deckY,28,12);
      }
      if(t<scene.finish){
        const g=gorillaAt(t,scene);
        if (g.topple < 1) stampGorilla(g);
        if (car && t >= car.time-.63 && t < car.time-.43) {
          const hand=carInHand(t,scene,car);
          stampCar(hand.x,hand.y,hand.w,hand.h);
        }
      }
      towerStrike(t,scene,actorX);
      crane(t,scene);
      if(t>=scene.collapse && t<scene.escape){
        for(let i=0;i<5;i++){
          const u=mod(t*.52+i*.21,1);
          const x=mod(i*111+u*68-t*9,435)-24;
          const y=-13+u*u*123;
          line(x-6,y-9,x-1,y-1,2,"#b17464");
          rect(x,y,3,2,"#edac70");
        }
      }
      if(quiet>0)rect(0,0,384,146,"rgba(35,34,51,"+quiet*.28+")");
      ctx.restore();
    }
    function crowdFigure({ x, y, clock, facing, drop }, id) {
      const falling = drop !== undefined;
      const stride = falling ? 0 : sin(clock * 33 + id);
      const lift = Math.abs(stride) * 2;
      const coat = ["#6e5362", "#665e73", "#615a54", "#775c54"][id % 4];
      ctx.save();
      ctx.translate(round(x), round(y - lift));
      ctx.scale(facing, 1);
      rect(-3, -18, 8, 3, "#41343e");
      rect(0, -16, 5, 5, "#b79076");
      rect(4, -15, 2, 1, "#d5a78b");
      polygon([[-3,-12],[4,-12],[2,-6],[-5,-6]], coat);
      if (falling) {
        const raise = clamp((drop + .025) / .10);
        const sway = sin(drop * 23 + id) * 2;
        line(-3, -11, -7, -13 - raise * 4, 2, coat);
        line(-7, -13 - raise * 4, -7 - sway, -15 - raise * 8, 2, "#c79f81");
        line(3, -11, 6, -13 - raise * 5, 2, coat);
        line(6, -13 - raise * 5, 7 + sway, -16 - raise * 8, 2, "#d5a78b");
        line(-2, -7, 2 + sway, -3, 2, "#423c49");
        line(2 + sway, -3, 1 + sway, 0, 2, "#423c49");
        line(-4, -7, -5 - sway, -2, 2, "#494050");
      } else {
        line(-1,-10,5+stride*3,-14,2,coat);
        line(5+stride*3,-14,8+stride*3,-16,2,"#b79076");
        line(-2,-7,4+stride*4,-1-lift,2,"#423c49");
        line(-3,-7,-3-stride*5,-1,2,"#494050");
      }
      ctx.restore();
    }
    const crowds = new WeakMap();
    function crowdFrame(state, chart, boundsAt) {
      let runner = crowds.get(chart);
      if (!runner) {
        runner = createCrowd(chart.ending, boundsAt);
        crowds.set(chart, runner);
      }
      return Array.from({ length: crowdCount }, (_, id) => runner(state.time, id));
    }

    function drawCrowd(people, falling) {
      for (const [id, pose] of people.entries()) {
        if (!pose || pose.x <= -20 || pose.x >= 403 ||
            falling !== (pose.drop !== undefined)) continue;
        if (falling) {
          ctx.save();
          ctx.globalAlpha *= 1 - .50 * clamp(pose.drop / .55);
          crowdFigure(pose, id);
          ctx.restore();
        } else {
          crowdFigure(pose, id);
        }
      }
    }

    function helicopter(t, scene){
      if(t>=scene.collapse && t<scene.close){
        const u=phase(t,scene.collapse,scene.close);
        const hx=419-u*484,hy=6+sin(u*PI)*5;
        ctx.drawImage(art.gorillaVehicles,0,0,32,16,round(hx-22),round(hy),44,22);
        rect(hx-17+floor(t*23)%2*3,hy+1,31,1,"#b1a297");
        rect(hx-16,hy+14,2,1,"#ffdc99");
      }
    }
    function streetBackdrop(state,chart) {
      const t=state.time, s=chart.ending, clock=decorTime(t,s);
      helicopter(t,s);
      if(t>=s.collapse && t<s.escape){
        // A few short window bursts advance one atlas column every .07 song seconds.
        const cue=floor((t-s.collapse)/1.35);
        const age=t-(s.collapse+cue*1.35);
        if(age<.36){
          const frame=Math.min(4,floor(age/.07)), x=mod(267+cue*89,346)-age*53;
          ctx.drawImage(art.jungleExplosion,frame*128,0,128,80,round(x),82+cue%2*17,37,24);
        }
      }
      const count=t>=s.finish?5:14;
      for(let i=0;i<count;i++){
        const x=mod(i*83-clock*(8+i%4),401)-8;
        const y=mod(155-i*17-clock*(3+i%3),135);
        rect(x,y,i%4===0?2:1,1,i%3===0?"#e9b777":"#b5816a");
      }
    }
    function shadow(x,y,wide,warn) {
      const w=round(wide);
      rect(x-w/2,y-1,w,2,"#453b45");
      if(warn){
        rect(x-w/2-3,y-2,4,1,"#f1ba77");
        rect(x+w/2-1,y-2,4,1,"#f1ba77");
      }
    }
    function dust(x,y,age) {
      if(age<0 || age>.28)return;
      const u=age/.28;
      for(let i=0;i<7;i++){
        const dx=(i-3)*8*u;
        const dy=(5+i%3*4)*sin(u*PI);
        rect(x+dx,y-dy-2,3+(i%3),2,i%2?"#a88b7b":"#b99b82");
      }
    }
    function stone(x,y,size,heated) {
      ctx.save();ctx.translate(round(x),round(y));ctx.scale(size,size);
      polygon([[-11,-2],[-9,-10],[-4,-15],[3,-14],[9,-10],[12,-4],[7,0],[-8,0]],INK);
      polygon([[-9,-3],[-7,-9],[-3,-13],[3,-12],[8,-9],[9,-5],[5,-2]],heated?"#9d6156":"#81747a");
      polygon([[-7,-9],[-2,-13],[3,-12],[5,-10],[-2,-8],[-5,-6]],heated?"#e59661":"#af9890");
      polygon([[6,-10],[9,-7],[10,-4],[6,-2],[0,-2],[4,-6]],"#584a55");
      rect(-7,-3,4,1,STONE);rect(2,-8,2,1,heated?"#f3b673":LIGHT);
      ctx.restore();
    }
    function explosion(x, y, width, time, duration) {
      if (time < 0 || time >= duration) return;
      const frame = floor(time / duration * 9);
      const height = width * .625;
      ctx.drawImage(art.jungleExplosion, frame * 128, 0, 128, 80,
        round(x - width / 2), round(y - height * .64), round(width), round(height));
    }

    function rocketBlast(x, y, age, finisher) {
      const diameter = finisher ? 124 : 96;
      const frame = floor(age / rocketBlastDuration * 8);
      ctx.drawImage(art.rocketImpact, frame * 48, 0, 48, 48,
        round(x - diameter / 2), round(y - diameter / 2), diameter, diameter);

      const progress = age / .43;
      if (progress >= 1) return;
      const rays = finisher ? 12 : 8;
      ctx.save();
      ctx.globalAlpha = 1 - progress;
      for (let i = 0; i < rays; i++) {
        const angle = (i + .34) / rays * 2 * PI;
        const reach = diameter * (.46 + i % 3 * .025) * (1 - (1 - progress) ** 2);
        const tail = Math.max(0, reach - 8 * (1 - progress));
        const dx = cos(angle), dy = sin(angle);
        line(x + dx * tail, y + dy * tail, x + dx * reach, y + dy * reach, 2, "#ed7544");
        rect(x + dx * reach, y + dy * reach, 2, 2, "#ffe6a1");
      }
      ctx.restore();
    }

    function launcher(x, y, angle, recoil = 0) {
      ctx.save();
      ctx.translate(round(x - recoil), round(y));
      ctx.rotate(angle);
      rect(-13, -5, 28, 8, "#302d39");
      rect(-12, -4, 25, 6, "#788372");
      rect(-10, -3, 21, 2, "#b0b191");
      rect(-13, -5, 4, 8, "#50575a");
      rect(10, -6, 6, 10, "#54535d");
      rect(14, -4, 2, 6, "#282934");
      rect(-3, -7, 7, 2, "#a9a588");
      rect(-1, 2, 4, 5, "#3d3b43");
      rect(5, 1, 2, 4, "#a87661");
      ctx.restore();
    }

    function policeAction(state, chart, actorX, hallX) {
      const t = state.time, scene = chart.ending, cue = scene.police;
      if (!cue || t < cue.arrival || t >= cue.pickup + .36) return;
      const hitX = 247;
      const roadY = streetHeight(chart.terrain, cue.impact) - 13;
      if (t < cue.impact) {
        const entry = Math.max(cue.arrival, scene.courthouse.impact);
        if (t < entry) return;
        const arrive = phase(t, entry, cue.impact);
        const x = mix(428, hitX, 1 - (1 - arrive) ** 1.32);
        const policeCar = art.police;
        const w = policeCar.width * 2, h = policeCar.height * 2;
        const light = floor((t - cue.arrival) * 13) % 2 ? "#ea766a" : "#b2cbff";
        shadow(x, roadY, w * .74, false);
        ctx.save();
        ctx.translate(round(x), round(roadY));
        ctx.scale(-1, 1);
        ctx.drawImage(policeCar, -round(w / 2), -h, w, h);
        ctx.restore();
        rect(x + 1, roadY - h, 5, 2, light);
        rect(x + 2, roadY - h - 2, 2, 2, light);
        rect(x - w * .61, roadY - 5, 10, 1, "#e1c59c");

        if (hallX === undefined || t < rockLiftAt(scene)) return;
        const g = courthouseAt(t, scene, hallX);
        const u = phase(t, cue.throwAt, cue.impact);
        const release = Math.min(1, u * 7);
        const ux = g.x + (151 + 25 * release) * g.size;
        const uy = g.y + (13 + 19 * release) * g.size;
        const rx = mix(ux, hitX, u);
        const ry = mix(uy, roadY - h * .54, u ** 1.25) - sin(PI * u) * 24;
        if (u > 0) rect(rx + 3, ry - 8, 8, 2, "#9d8888");
        stone(rx, ry, mix(1.13, .78, u), false);
        return;
      }
      const age = t - cue.impact;
      const wreckX = hitX - age * 64;
      if (age < .91) {
        const emberY = roadY - 7;
        rect(wreckX - 18, roadY - 5, 37, 5, "#322e38");
        rect(wreckX - 12, roadY - 9, 22, 4, "#54404a");
        rect(wreckX - 15, roadY - 3, 5, 3, "#817076");
        rect(wreckX + 9, roadY - 3, 6, 3, "#817076");
        smoke(wreckX + age * 23, emberY - age * 54, 18 + age * 42, 15 + age * 38, true);
        flames(wreckX, emberY, 35, 29, t, 3);
        explosion(hitX, roadY - 14, 110, age, .58);
        for (let i = 0; i < 8; i++) {
          const x = hitX + (i - 3.5) * 39 * age;
          const y = roadY - 10 - (49 + i % 4 * 18) * age + 97 * age * age;
          rect(x, y, 3 + i % 3, 2, i % 2 ? "#e5a56e" : "#6f606c");
        }
      }
      if (t < cue.pickup) {
        const u = phase(t, cue.impact, cue.pickup);
        const x = mix(hitX - 2, actorX + 8, u);
        const y = mix(roadY - 21, state.y - 17, u) - sin(PI * u) * 66;
        launcher(x, y, PI * 2 * (1 - (1 - u) ** 2));
      }
    }

    function rocketPosition(t, shot, chart, muzzleX, muzzleY) {
      const u = phase(t, shot.launch, shot.impact);
      const target = rocketTarget(t, chart.ending);
      const lift = sin(PI * u);
      const side = floor((shot.launch - chart.ending.rockets[0].launch + .01) / 2) % 2 ? -1 : 1;
      const weave = sin(2 * PI * u) * lift * side;
      return {
        x: mix(muzzleX, target.x, u) + 22 * weave,
        y: mix(muzzleY, target.y, u) - lift * (31 + shot.launch % 4 * 5) + 11 * sin(3 * PI * u) * lift,
      };
    }

    function heroWeapons(state, chart, actorX) {
      const t = state.time, scene = chart.ending, pickup = scene.police?.pickup;
      const shots = scene.rockets;
      if (pickup === undefined || t < pickup || !shots?.length) return;
      const last = shots.at(-1);
      const recent = shots.find(shot => t >= shot.launch && t < shot.launch + .15);
      const ready = state.lives > 0 && (state.recoverAt ?? Infinity) === Infinity;
      if (ready && t < defeatAt(scene) + .36) {
        const recoil = recent ? 6 * (1 - phase(t, recent.launch, recent.launch + .15)) : 0;
        launcher(actorX + 8, state.y - 17, -.08, recoil);
        if (recent) {
          rect(actorX + 23 - recoil, state.y - 20, 7, 4, "#edac60");
          rect(actorX + 24 - recoil, state.y - 19, 9, 2, "#fff1ab");
        }
      }
      for (const shot of shots) {
        const age = t - shot.impact;
        if (t < shot.launch || age >= rocketBlastDuration || (shot !== last && t >= last.impact)) continue;
        const muzzleX = actorX + 23;
        const muzzleY = (state.rocketOrigins?.get(shot.launch) ?? streetHeight(chart.terrain, shot.launch)) - 19;
        const at = when => rocketPosition(when, shot, chart, muzzleX, muzzleY);
        for (let i = 8; i >= 1; i--) {
          const stamp = t - i * .032;
          if (stamp < shot.launch || stamp >= shot.impact) continue;
          const trail = at(stamp);
          const spread = 5 + i * 1.9;
          ctx.save();
          ctx.globalAlpha = .85 - i * .078;
          smoke(trail.x - 3, trail.y + spread / 2, spread, spread * .72, false);
          ctx.restore();
        }
        if (age >= 0) {
          const target = rocketTarget(shot.impact, scene);
          rocketBlast(target.x, target.y, age, shot === last);
          continue;
        }
        if (t < shot.launch + .02) continue;
        const head = at(t), tail = at(t - .018);
        ctx.save();
        ctx.translate(round(head.x), round(head.y));
        ctx.rotate(Math.atan2(head.y - tail.y, head.x - tail.x));
        rect(-15, -1, 7, 3, "#d69566");
        rect(-10, -2, 5, 4, "#ffda85");
        rect(-7, -3, 12, 6, "#393141");
        rect(-6, -2, 10, 4, "#b4b1a3");
        rect(1, -2, 6, 4, "#d96d59");
        rect(5, -1, 4, 2, "#ffb077");
        ctx.restore();
      }
    }

    function fallingFacade(t, scene, lip, far) {
      const defeat = defeatAt(scene);
      const open = scene.fracture.openAt ?? scene.fracture.start;
      if (!scene.rockets?.length || t < defeat || t > open + .62 || far < -45) return;
      // The slab leaves frame toward the real gap. Its dust breaks into
      // view at the right edge even if the damaged lane is still offscreen.
      const impactX = Math.min(367, (lip + far) / 2);
      const start = rocketTarget(defeat, scene);
      const age = t - open;
      const u = phase(t, defeat, open);
      if (t < open) {
        ctx.save();
        ctx.translate(round(mix(start.x + 19, impactX, u)), round(mix(start.y + 13, 167, u * u)));
        ctx.rotate(.12 + u * 1.13);
        tower(-19, -36, 39, 43, 3, false, t);
        rect(-20, 6, 42, 2, "#a47c71");
        ctx.restore();
        return;
      }
      explosion(impactX, 177, 78, age, .31);
      ctx.save();
      ctx.globalAlpha = 1 - age / .62;
      smoke(impactX, 178 - age * 23, 24 + age * 90, 12 + age * 42, false);
      ctx.restore();
      for (let i = 0; i < 10; i++) {
        const x = impactX + (i - 4.5) * (2 + 19 * age);
        const y = 176 - (45 + i % 4 * 21) * age + age * age * 230;
        stone(x, y, .22 + i % 3 * .13, false);
      }
    }

    function fracturedApproach(t, scene, lip, far) {
      const age = t - (scene.fracture.openAt ?? scene.fracture.start);
      if (age < 0 || lip > 532 || far < -14) return;
      const reach = 128 + Math.min(36, age * 160);
      const crack = [[0, 175], [-.17, 166], [-.33, 169], [-.51, 160], [-.69, 164], [-.84, 159], [-1, 161]];
      for (let i = 1; i < crack.length; i++) {
        const [from, y] = crack[i - 1], [to, nextY] = crack[i];
        const x = lip + from * reach, next = lip + to * reach;
        if (next > 384 || x < -5) continue;
        line(x, y, next, nextY, 2, "#3f2930");
        line(x - 1, y + 2, next - 1, nextY + 2, 1, age < .40 ? "#c98666" : "#78636a");
      }
      for (const [offset, y, piece] of [[15, 173, 4], [28, 166, 3], [52, 164, 3], [76, 158, 2], [99, 164, 2], [119, 160, 2]]) {
        const x = lip - offset;
        if (x < -6 || x > 386) continue;
        rect(x, y, piece + 2, 2, "#443239");
        rect(x + 1, y - 1, piece, 2, offset < 53 ? "#ae8c7a" : "#836f6c");
      }
    }

    function fallingDebris(o,t,x,y) {
      const [start,landing] = fallWindow[o.variant];
      const ahead=o.time-t;
      if(ahead>start+(o.variant==="masonry"?.54:.26)) return;
      const height=debrisHeight(o,t);
      const hot=o.variant==="ember";
      shadow(x,y,20-height*.075,ahead>landing-.04);
      if(ahead>start){
        const beat=floor(t*12)%2;
        for(let i=0;i<2;i++) {
          line(x-3,y-13-i*5+beat,x,y-10-i*5+beat,1,"#d9a16e");
          line(x,y-10-i*5+beat,x+3,y-13-i*5+beat,1,"#d9a16e");
        }
        return;
      }
      const py=y-height;
      // The first slab leaves the struck cornice; its warning remains on the pavement.
      if(o.variant==="masonry") x+=(187-start*SPEED)*(1-phase(t,o.time-start,o.time-landing));
      if(height>3){
        rect(x-4,py-23,1,7,hot?"#d38355":"#ae9390");
        rect(x+3,py-27,1,8,"#93756d");
      }
      if(hot)flames(x,py-5,18,20,t,3);
      stone(x,py,o.variant==="masonry"?1.03:.83,hot);
      dust(x,y,t-(o.time-landing));
    }
    function tire(x,y,t){
      shadow(x,y,24,false);
      flames(x+2,y-8,20,23,t,1);
      const profile=[[-11,-10],[-10,-16],[-6,-20],[2,-21],[8,-18],[11,-13],[11,-7],[6,-2],[1,0],[-6,-1],[-10,-5]];
      ctx.save();ctx.translate(round(x),round(y));
      polygon(profile,INK);
      polygon([[-9,-13],[-7,-17],[-2,-19],[4,-19],[9,-14],[5,-15],[0,-15],[-6,-12]],"#806b69");
      polygon([[-5,-12],[-2,-15],[3,-15],[6,-12],[6,-8],[3,-5],[-2,-5],[-5,-8]],"#aa775a");
      rect(-2,-12,5,5,"#3f3541");
      const phase=t*6;
      for(let i=0;i<5;i++){
        const a=phase+i*PI*2/5;
        rect(cos(a)*8-1,-10+sin(a)*8,3,2,i%2?STONE:"#9a827a");
      }
      ctx.restore();
    }
    function warningSign(x,y,fallen) {
      shadow(x,y,25,false);
      ctx.save();ctx.translate(round(x),round(y));
      // A kink in the post keeps the collision height below the jump apex.
      line(-2,-1,2,-6,3,"#6a6871");
      line(2,-6,fallen?-4:4,-12,2,"#aaa09a");
      const ry=fallen?-9:-16;
      const points=fallen?[[-12,ry-2],[8,ry-9],[12,ry+1],[-8,ry+7]]:[[-9,ry+2],[2,ry-10],[12,ry+4]];
      polygon(points,"#493942");
      polygon(fallen?[[-9,ry-2],[7,ry-7],[9,ry],[-7,ry+5]]:[[-6,ry+1],[2,ry-7],[9,ry+2]],"#da9768");
      if(fallen)line(-5,ry+1,5,ry-3,2,"#7c4b4c");
      else {rect(1,ry-4,2,4,"#523b45");rect(1,ry+1,2,1,"#523b45");}
      ctx.restore();
    }
    function wave(o,t,x,y,scene){
      const ahead=o.time-t;
      if(ahead>.94)return;
      // The knuckles brace .39s before contact, then the front races along the pavement.
      const hit=o.time-.39;
      if(t<hit) {
        const u=phase(t,hit-.55,hit),impactX=x-((ahead-.39)*SPEED);
        shadow(impactX,y,8+u*23,true);
        rect(impactX-14,y-3,5,1,"#b27861");rect(impactX+8,y-3,6,1,"#b27861");
        return;
      }
      const age=t-hit;
      const front=x+Math.max(0,.39-age)*95;
      if(age<.39){
        const g=gorillaAt(hit,scene);
        const strikeX=g.x+g.size*174-age*49;
        const span=Math.max(0,strikeX-front);
        for(let i=0;i<6;i++) {
          const k=i/6, py=y-2-(1-k)*1.5;
          rect(front+k*span,py,span/14+2,1,i%2?"#cb8e68":"#f2ba79");
        }
        dust(strikeX,y,age);
      }
      shadow(front,y,23,false);
      for(let i=4;i>=0;i--){
        const k=i*6;
        const h=5+floor(Math.abs(sin(age*14-i*.61))*(11-i));
        polygon([[front+k-7,y-1],[front+k-4,y-4],[front+k+2,y-h],[front+k+5,y-h+1],[front+k+4,y-4],[front+k+9,y-1]],i%2?"#76626a":"#a77762");
        line(front+k-4,y-4,front+k+2,y-h,2,i<2?"#ffd48a":"#c49270");
        rect(front+k-2,y-h-4,2,2,"#ba937d");
      }
      rect(front-8,y,37,1,"#e6ad6c");
    }
    function stampCar(x,y,width,height,angle=0){
      ctx.save();ctx.translate(round(x),round(y-height/2));
      ctx.rotate(angle);
      ctx.drawImage(art.gorillaVehicles,36,1,36,13,-round(width/2),-round(height/2),width,height);
      ctx.restore();
    }
    function carInHand(t,scene,car) {
      const g=gorillaAt(t,scene);
      const ahead=car.time-t;
      const arm=ahead>=.57?[157,97,28,12]:ahead>=.515?[155,64,30,13]:[152,18,31,14];
      return { x:g.x+arm[0]*g.size, y:g.y+arm[1]*g.size, w:arm[2], h:arm[3] };
    }
    function thrown(o,t,x,y,scene,actorX) {
      const release=o.time-.43, land=o.time-.10;
      if(t<o.time-.88)return;
      shadow(x,y,22+16*phase(t,release,land),t<land);
      if(t<release)return;
      if(t>=land) {
        stampCar(x,y,39,14,PI);
        rect(x-17,y-5,7,2,"#d59e74");
        dust(x,y,t-land);
        return;
      }
      const u=phase(t,release,land);
      const hand=carInHand(release,scene,o);
      // The car leaves the raised hand, then is crushed at the landing.
      const dx=mix(hand.x,actorX+objectDistance(o,land),u)+sin(u*PI)*18;
      const dy=mix(hand.y,y,u)-sin(PI*u)*31;
      for(let i=1;i<=3;i++) {
        const back=Math.max(0,u-i*.043);
        const tx=mix(hand.x,actorX+objectDistance(o,land),back)+sin(back*PI)*18;
        const ty=mix(hand.y,y,back)-sin(PI*back)*31;
        rect(tx+4,ty-6,5-i,1,i===1?"#dfa777":"#ad7767");
      }
      stampCar(dx,dy,round(mix(hand.w,39,u)),round(mix(hand.h,14,u)),round(u*10)*PI/10);
    }
    function actors(state,chart,actorX,drawEnemy,drawBarrier) {
      const t=state.time, scene=chart.ending;
      for(const o of scene.encounters){
        if(o.look!=="chaos" || (t<scene.chaos && o.variant!=="tire"))continue;
        const x=actorX+objectDistance(o,t);
        if(x< -54 || x>440)continue;
        const y=o.y;
        if(o.variant==="thug") {
          const out=state.outcomes.get(o.id);
          if(out?.kind==="punch") {
            const age=t-out.time;
            if(age>=.40)continue;
            const u=clamp(age/.40);
            ctx.save();
            const origin=actorX+objectDistance(o,out.time);
            ctx.translate(round(origin+u*54),round(y-15-sin(PI*u)*23+u*u*31));
            ctx.rotate(round(u*6)*PI/10);
            drawEnemy(0,15,t,o.time);ctx.restore();
            dust(origin,y-15,age);
          } else drawEnemy(x,y,t,o.time);
        } else if(fallWindow[o.variant]) fallingDebris(o,t,x,y);
        else if(o.variant==="tire")tire(x,y,t);
        else if(o.variant==="wave")wave(o,t,x,y,scene);
        else if(o.variant==="thrownCar")thrown(o,t,x,y,scene,actorX);
        else if(o.variant==="roadSign" || o.variant==="fallenSign")warningSign(x,y,o.variant==="fallenSign");
        else if(o.variant==="rubbish"){
          shadow(x,y,28,false);
          stone(x-7,y,.67,false);stone(x+6,y,.76,true);
          flames(x-7,y,14,12,t,4);flames(x+6,y,14,18,t,1);
        } else if(drawBarrier){
          drawBarrier(x,y);
          if(o.variant==="bentBarrier"){
            line(x-8,y-13,x+1,y-8,3,"#bc8e73");line(x+1,y-8,x+5,y-4,2,"#725b59");
          }
        }
      }
      // Exposed aggregate at the lip belongs to the same world coordinates as the gap.
      const lip=actorX+(scene.fracture.start-t)*SPEED, far=actorX+(scene.fracture.end-t)*SPEED;
      fracturedApproach(t, scene, lip, far);
      fallingFacade(t, scene, lip, far);
      if(lip<398 && far>-4 && t >= (scene.fracture.openAt ?? -Infinity)){
        for(let i=0;i<4;i++){
          rect(lip-15+i*3,175-i%2,3,2,"#ae8c7a");
          rect(far+i*4,175,3,2,"#836f6c");
        }
      }
    }
    return {distant,streetBackdrop,actors,courthouseAttack,crowdFrame,drawCrowd,policeAction,heroWeapons};
  }
  root.GorillaFinale = {create,imageFiles,createCrowd};
})(globalThis);
