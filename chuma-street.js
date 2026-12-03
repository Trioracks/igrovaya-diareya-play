
(function (root) {
  "use strict";

  const windowBreakAge = .62;
  const truckWidth = 7.6;
  const laneZ = -6.68;
  const truckStart = 16.8;
  const cruiseTime = 1.24;
  const brakeTime = .75;
  const clamp = value => Math.max(0, Math.min(1, value));
  const sweep = value => {
    const p = clamp(value);
    return p * p * (3 - 2 * p);
  };

  function layout(time, kickAge, level) {
    const fireAge = time - level.prologue.taxiCrashAt;
    const wreckX = level.taxiOffset(level.prologue.taxiCrashAt);
    const fire = fireAge < 0 ? null : {
      x:wreckX + .15, y:.55, z:-6.53, age:fireAge,
      fade:sweep(fireAge / .22) * (1 - .68*sweep((fireAge-1.6)/3.7)) * (1-sweep((fireAge-10)/3.4)),
    };
    const arrival = kickAge - windowBreakAge;
    if (!Number.isFinite(arrival) || arrival < 0) return { fire, truck:null };
    const stop = wreckX + 6.40;
    const speed = (truckStart-stop) / (cruiseTime+brakeTime/2);
    const brake = brakeTime * clamp((arrival-cruiseTime)/brakeTime);
    const distance = speed * (Math.min(arrival,cruiseTime) + brake - brake*brake/(2*brakeTime));
    return {
      fire, truck:{
        x:truckStart-distance, y:.025, z:laneZ, age:arrival, parked:arrival>=cruiseTime+brakeTime,
        siren:(.70+.30*sweep(arrival/.22)) * (1-sweep((arrival-cruiseTime+.14)/(brakeTime+.29))),
      },
    };
  }

  function picture(width,height,paint) {
    const canvas = document.createElement("canvas");
    canvas.width=width;
    canvas.height=height;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled=false;
    paint(ctx);
    return canvas;
  }

  async function load(name) {
    const image = new Image();
    image.src = "assets/" + name;
    await image.decode();
    return image;
  }

  function create(level) {
    let flameFrames, smokeFrames, truckFrames;
    const ready = Promise.all([load("pumpkin-flames.png"),load("pumpkin-smoke.png"),load("traffic-firetruck.png")])
      .then(([flames,smoke,truck]) => {
        flameFrames = Array.from({length:flames.width/flames.height},(_,i) =>
          picture(flames.height,flames.height,ctx => ctx.drawImage(flames,i*flames.height,0,flames.height,flames.height,
            0,0,flames.height,flames.height)));
        const cloudWidth = smoke.width/3;
        smokeFrames = Array.from({length:6},(_,i) => picture(cloudWidth,smoke.height,ctx => {
          ctx.globalAlpha=.72-i*.096;
          ctx.drawImage(smoke,0,0,cloudWidth,smoke.height,0,0,cloudWidth,smoke.height);
        }));
        truckFrames = ["#ffd7bc","#e83530","#e19882","#bee9ff"].map((light,i) =>
          picture(truck.width,truck.height+3,ctx => {
            ctx.drawImage(truck,0,3);
            ctx.fillStyle=i===3 ? "#3586ef" : "#c63b32";
            ctx.fillRect(27,1,7,2);
            ctx.fillStyle=light;
            ctx.fillRect(28+(i%2)*3,0,3,2);
            if (i===0 || i===3) {
              ctx.globalAlpha=.25;
              ctx.fillRect(25,1,11,4);
            }
          }));
      });
    const flameSources = [[-.95,-.29,1.4],[.04,.22,1.63],[1.10,-.18,1.28],[-.37,.41,1.10]];

    function subjects(street, drawn, reducedMotion) {
      if (!flameFrames) return;
      const { fire,truck } = street;
      if (fire && fire.age>=.13) {
        const {x,y,z,age} = fire;
        const build = .55+.45*sweep((age-.12)/.51);
        for (const [i,[ox,oz,size]] of flameSources.entries()) {
          const index = (Math.floor(age*13)+2*i)%flameFrames.length;
          const motion = reducedMotion ? 0 : Math.sin(age*7+i*2.7)*.09;
          drawn.push({ x:x+ox+motion, y:y-.17+i*.035, z:z+oz, image:flameFrames[index],
            width:size*build, height:(size+motion)*1.31*build, shade:1.04 });
        }
        for (let i=0;i<8;i++) {
          const drift = ((age-.10+i*.271)%2.18)/2.18;
          const size = .8+drift*2.16;
          drawn.push({ x:x+(i%3-1)*.84+drift*.88, y:y+.52+drift*3.48,
            z:z-.28-drift*.73, image:smokeFrames[Math.min(5,Math.floor(drift*6))],
            width:size, height:size*.76, shade:.90 });
        }
      }
      if (truck) {
        const phase = reducedMotion ? 1 : Math.floor(truck.age*11.4)%truckFrames.length;
        const width = truck.width ?? truckWidth;
        drawn.push({ ...truck, image:truckFrames[phase], width, height:width*24/44,
          sideX:truck.sideX ?? -1, sideZ:truck.sideZ ?? 0, shade:truck.shade ?? .98 });
      }
    }

    return { ready, subjects, layout:(time,kickAge)=>layout(time,kickAge,level) };
  }

  const api = { layout, create, truckWidth, windowBreakAge };
  if (typeof module !== "undefined" && module.exports) module.exports=api;
  else root.ChumaStreet=api;
})(globalThis);
