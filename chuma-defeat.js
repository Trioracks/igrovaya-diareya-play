(() => {
  "use strict";

  const clamp=value=>Math.max(0,Math.min(1,value));
  const smooth=value=>{
    const t=clamp(value);
    return t*t*(3-2*t);
  };
  const mix=(a,b,t)=>a+(b-a)*t;

  function create(camera,floor,reducedMotion) {
    const origin={...camera};
    const ground=Number.isFinite(floor) ? Math.min(floor,origin.y-.09) : origin.y-1.42;
    const rest=Math.min(origin.y,ground+.14);
    const landAt=Math.max(.56,Math.min(1.38,Math.sqrt((origin.y-rest)*.188)));
    const bloodAt=landAt*.55;
    const end=landAt+.62;
    const spin=reducedMotion ? .10 : 1.13;
    function move(camera,age) {
      const fall=clamp(age/landAt);
      const touchdown=Math.max(0,1-Math.abs(age-landAt-.055)/.055);
      camera.y=mix(origin.y,rest,fall**2.05)+touchdown*.035;
      camera.pitch=mix(origin.pitch,-.39,smooth(fall));
      camera.roll=(origin.roll ?? 0)+spin*smooth(fall)-touchdown*.05;
      camera.yaw=origin.yaw+.13*smooth(fall);
    }
    return {landAt,bloodAt,end,move};
  }

  function paintHitGlitch(ctx,world,age) {
    if (!(age>=0 && age<.19)) return;
    const step=Math.floor(age*39);
    const intensity=(1-age/.19)**1.35;
    const shift=Math.ceil(intensity*5);
    const {width}=world;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0,0,width,188);
    ctx.clip();
    for (let i=0;i<5;i++) {
      const y=11+(i*61+step*23)%159;
      const height=2+(i*7+step)%5;
      const offset=(i%2 ? 1 : -1)*shift;
      ctx.globalAlpha=.72;
      ctx.drawImage(world,0,y,width,height,offset,y,width,height);
      ctx.globalAlpha=.30*intensity;
      ctx.fillStyle=i%2 ? "#731b38" : "#cc463c";
      ctx.fillRect(0,y,width,1);
    }
    ctx.restore();
  }

  function paintBlood(ctx,age,landAt) {
    const flow=smooth((age-landAt*.55)/(landAt*.45+.56));
    if (!flow) return;
    const {width,height}=ctx.canvas;
    const film=ctx.createLinearGradient(0,0,0,height);
    film.addColorStop(0,"#430d16f5");
    film.addColorStop(.54,"#791924f2");
    film.addColorStop(1,"#91212af2");
    ctx.fillStyle=film;
    const edges=[];
    for (let x=0;x<width;x+=3) {
      const tongue=(Math.sin(x*.045)+Math.sin(x*.089+1.6)*.53)*18;
      const drip=(x*113%97)/97*16;
      const edge=Math.min(height,Math.max(0,Math.floor(flow*(height+54)+(tongue+drip-20)*Math.min(flow*4,1))));
      edges.push(edge);
      if (edge) ctx.fillRect(x,0,3,edge);
    }
    for (let i=0;i<54;i++) {
      const column=i*47%edges.length, x=column*3, edge=edges[column];
      const y=Math.floor(edge*(i*31%89)/89);
      if (y<3 || y+8>=edge) continue;
      ctx.fillStyle=i%4 ? "#5d12233b" : "#b7353d40";
      ctx.fillRect(x,y,3+i%3,6+i%9);
    }
    for (let column=4;column<edges.length;column+=11) {
      const edge=edges[column];
      if (!edge || edge>=height-9) continue;
      ctx.fillStyle="#a12834d4";
      ctx.fillRect(column*3,edge-1,3,4+column%7);
      ctx.fillRect(column*3+1,edge+8+column%7,2,3);
    }
    ctx.fillStyle=`rgba(18,3,6,${smooth((flow-.67)/.33)*.64})`;
    ctx.fillRect(0,0,width,height);
  }

  globalThis.ChumaDefeat={create,paintBlood,paintHitGlitch};
})();
