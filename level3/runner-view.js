(function () {
  "use strict";

  const { goblin, swampSwordswoman, pyromancer, pyromancerImpact, pyromancerBody, pyromancerSkeleton, fireSkull, shadow, stroke } = window.Level3RunnerSprites;
  const { guardDash, guardFlamePressure, guardBurnPose, guardRollMotion, stepPlatformPose, stepRoute, checkerGap, checkerTile, fireTravel, pyroWaterPose, skullDeck, skullRoute, skullTakeoffWindow, riverJump, riverWatchInput, swampBlade, swampStrikeOffsets, swampEvade, swampEvadeLead, swampDeck, swampBloomPose, swampPursuit } = window.Level3Chart;
  const { draw: drawGuard, drawHammer, drawHammerGlow, drawFirePlume, drawBurningGuard, drawRollingHit, drawRollingDebris, hammerPose } = window.Level3GuardSprites;
  const { project, fireProject, runnerFoot:FOOT, shape, plane, hash, rockFace, material, materialFacet, palettes, mineLens, mineHorizon, mineRidge, clipMineRidge, mineCorner, platformWellFloor, drawMineDoor, mineEntranceLamps, mineLightAt, drawMineLighting, mineWallLane, mineTexture, rollingLogMesh, draw: drawWorld } = window.Level3RunnerWorld;
  const SPEED = window.Level3Chart.runnerSpeed;
  const turnStart=window.Level3Chart.sections.find(section=>section.id==="turn").start;
  const fireStart=window.Level3Chart.moments.bloodVeil;
  const {bloodAbyss,pyroKick,pyroDrop,pyroSplash:waterStart,surfLaunch}=window.Level3Chart.moments;
  const checkerSteps=window.Level3Chart.events.filter(event=>event.platform);
  const skullAttacks=window.Level3Chart.events.filter(event=>event.skull);
  const waterHeartCue=window.Level3Chart.events.find(event=>event.river==="heart");
  const waterHeartBase=waterHeartCue.height-2;
  const waterfallCue=window.Level3Chart.events.find(event=>event.river==="waterfall");
  const swampCues=window.Level3Chart.events.filter(event=>event.blade && event.section!=="chase");
  const pursuitCues=window.Level3Chart.events.filter(event=>event.section==="chase" && event.blade && !event.pursuitBurst);
  const swampTrench=window.Level3Chart.events.find(event=>event.trench);
  const venomFlower=new Image();
  venomFlower.src="assets/swamp-venom-flower.png";
  const ready=venomFlower.decode().catch(()=>undefined).then(() => window.Level3BlastSprite.prepare());
  const solid = ["#543831","#745248","#996c50","#b28659"];
  const clamp = value => Math.max(0, Math.min(1, value));
  const smooth = value => { const p = clamp(value); return p * p * (3 - 2 * p); };

  function casterFlight(time) {
    const lastCast=skullAttacks.at(-1).skull.release;
    const approach=smooth((time-fireStart-.17)/(lastCast-fireStart-.17));
    const dive=smooth((time-lastCast)/(pyroKick-lastCast));
    const land=smooth((time-pyroKick+.36)/.36);
    const drift=-.23+.46*Math.sin((time-fireStart)*2.1-.55);
    const hover=91-39*approach+9*Math.sin((time-fireStart)*4.3);
    const brace=smooth((time-31.84)/.46);
    const align=smooth((time-pyroKick+.15)/.15);
    const lane=(drift*(1-brace)+.44*brace)*(1-align)+.19*align;
    return {z:FOOT+19-11.2*approach-7.8*dive,
      lane,height:hover*(1-land)+2*land};
  }

  function drawCaster(ctx,time,opacity,gap) {
    const {z,lane,height}=casterFlight(time);
    const [x,y,s]=fireProject(z,lane,height);
    ctx.save();
    ctx.globalAlpha*=opacity;
    if (z<Math.min(gap.near,mineRidge(lane))) {
      const [groundX,groundY]=fireProject(z,lane,0);
      shadow(ctx,groundX,groundY,21*s,4*s,.38);
    }
    const flare=smooth(height/22);
    if (flare>0) {
      const reach=(10+4*Math.sin(time*23))*s;
      fireHalo(ctx,x,y+4*s,31*s,.34*flare);
      shape(ctx,"#cb473a",[[x-9*s,y-1],[x+8*s,y-1],[x+4*s,y+reach*.75],
        [x-2*s,y+reach],[x-5*s,y+reach*.49]]);
      shape(ctx,"#ffaf55",[[x-6*s,y-1],[x+5*s,y],[x+s,y+reach*.56],[x-2*s,y+reach*.62]]);
      for (let i=0;i<5;i++) {
        const trail=(time*2.7+i*.22)%1;
        ctx.fillStyle=i%2 ? "#f38049" : "#ffd98a";
        ctx.fillRect(Math.round(x+(hash(i*33+12)-.5)*(8+19*trail)*s),
          Math.round(y+(3+trail*18)*s),Math.max(1,Math.round((1.8-trail)*s)),1);
      }
    }
    pyromancer(ctx,x,y,s*1.12,time,casterPose(time));
    ctx.restore();
  }

  function casterPose(time) {
    const attack=skullAttacks.find(event=>time<event.skull.release+.14) ?? skullAttacks.at(-1);
    const age=time-attack.skull.release;
    return {side:attack.skull.side,wind:smooth((age+.23)/.17)*(1-smooth((age+.045)/.055)),
      throwing:smooth((age+.04)/.05)*(1-smooth((age-.025)/.10)),recoil:smooth(age/.08)*(1-smooth((age-.08)/.12)),
      crouch:smooth((time-31.89)/.46)};
  }

  function skullFlight(time,event,sample,physical) {
    const {release,side,height}=event.skull;
    const u=clamp((sample-release)/(event.hit-release-.18));
    const merge=u*u*(3-2*u);
    const caster=casterFlight(release);
    const startZ=caster.z-.33+fireTravel(release)-fireTravel(time);
    const startLane=caster.lane+side*.24;
    const startHeight=caster.height+44;
    const deck=skullDeck(event,time,physical);
    const arc=Math.sin(Math.PI*u);
    return {z:startZ*(1-merge)+(FOOT+deck.near+.22)*merge,
      lane:startLane*(1-merge)+deck.lane*merge+side*.28*arc,
      height:startHeight*(1-merge)+(height-9)*merge+15*arc};
  }

  function fireHalo(ctx,x,y,radius,opacity) {
    const glow=ctx.createRadialGradient(x,y,0,x,y,radius);
    glow.addColorStop(0,"#ffdd8e");
    glow.addColorStop(.31,"#ff8b40ad");
    glow.addColorStop(.64,"#f0494c4a");
    glow.addColorStop(1,"#e33c4600");
    ctx.save();
    ctx.globalCompositeOperation="screen";
    ctx.globalAlpha*=opacity;
    ctx.fillStyle=glow;
    ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
    ctx.restore();
  }

  function drawSkullShot(ctx,time,event,physical) {
    const {release,side}=event.skull;
    const opacity=smooth((time-release)/.075)*(1-smooth((time-event.hit+.27)/.15));
    if (opacity<=0) return;
    const point=skullFlight(time,event,time,physical);
    ctx.save();
    ctx.globalAlpha*=opacity;
    for(let i=8;i>=1;i--) {
      const t=time-i*.019;
      if(t<release) continue;
      const sample=skullFlight(time,event,t,physical);
      const [x,y,s]=fireProject(sample.z,sample.lane,sample.height);
      const spark=hash(i*107+Math.floor(time*15)*71);
      const w=(2.7+spark*3.1)*s*(1-i*.064);
      ctx.fillStyle=i%3 ? "#dc4a36" : "#ffc166";
      ctx.fillRect(Math.round(x+(spark-.5)*12*s),Math.round(y-5*s+spark*8*s),Math.max(1,Math.round(w)),Math.max(1,Math.round(w*.48)));
    }
    const [x,y,s]=fireProject(point.z,point.lane,point.height);
    fireHalo(ctx,x,y,36*s,.65);
    fireSkull(ctx,x,y,s*1.20,time,side>0?1:0);
    ctx.restore();
  }

  function drawSkullDeck(ctx,time,event,miss,physical,next) {
    const deck=skullDeck(event,time,physical);
    const near=FOOT+deck.near, far=FOOT+deck.far;
    const age=time-event.end;
    if (miss && !physical && age>=0) {
      if (age<.24) {
        const [x,y,s]=fireProject(FOOT,deck.lane,event.skull.height-12);
        dust(ctx,x,y,age,1.3*s,["#bd3546","#ef7341","#ffe49e"]);
      }
      return;
    }
    if (far<-.4) return;
    const exitLight=physical ? smooth((far+.45)/.45) : 1-smooth((.5-far)/.9);
    const light=smooth((time-event.hit+.37)/.18)*exitLight;
    if (light<=0) return;
    const {height,side}=event.skull;
    const z=(a)=>Math.max(-2.6,near+(far-near)*a);
    const at=(u,lane,h=0)=>fireProject(z(u),deck.lane+lane,height+h);
    const rim=[at(0,-.18),at(.16,-.35),at(.62,-.34),at(.95,-.22),at(1,.02),
      at(.91,.25),at(.62,.34),at(.16,.35),at(0,.18)];
    const belly=[at(0,-.15,-16),at(.18,-.31,-12),at(.62,-.27,-9),at(.95,-.15,-6),at(1,.02,-5),
      at(.91,.18,-6),at(.62,.27,-9),at(.16,.31,-12),at(0,.15,-16)];
    ctx.save();
    ctx.globalAlpha*=light;
    const [glowX,glowY,scale]=at(.44,0);
    const phase=time*7+event.hit;
    fireHalo(ctx,glowX,glowY,54*scale,.39+.10*Math.sin(phase));
    for (const [index,direction] of [-1,1].entries()) {
      const start=index*4;
      shape(ctx,index ? "#761c33" : "#9c2938",[...rim.slice(start,start+5),...belly.slice(start,start+5).reverse()]);
      for (let i=0;i<5;i++) {
        const u=(i+.3)/5.5;
        const flare=2+5*(.5+.5*Math.sin(time*31+i*4+side));
        shape(ctx,i%2 ? "#ed5238" : "#c83135",[at(u,direction*.23,-5),
          at(u+.10,direction*.40,-6),at(u+.17,direction*.39,flare),at(u+.19,direction*.27,-3)]);
        stroke(ctx,i%2 ? "#ff974d" : "#e7603f",1.3,[at(u+.035,direction*.31,-4),
          at(u+.10,direction*.36,-1),at(u+.16,direction*.39,flare-1)]);
      }
    }
    const [x,y,s]=at(.085,0,-12);
    fireSkull(ctx,x,y,s*1.04,time,side>0?1:0);
    const hot=ctx.createRadialGradient(glowX,glowY,1,glowX,glowY,Math.max(3,37*scale));
    hot.addColorStop(0,"#ffdb85");
    hot.addColorStop(.34,"#ffae53");
    hot.addColorStop(.72,"#d85a37");
    hot.addColorStop(1,"#a83a37");
    shape(ctx,hot,rim);
    const flow=(u,lane)=>Math.sin(phase-u*10.4+lane*16)*.048;
    for (const [i,lane] of [-.20,-.11,-.01,.10,.20].entries()) {
      const center=lane+flow(.52,lane);
      const points=[at(.11,lane*.54),at(.31,lane+flow(.31,lane)),at(.52,center),
        at(.69,lane+flow(.69,lane)),at(.88,lane*.52)];
      stroke(ctx,i%2 ? "#fff0a5" : "#b84637",i%2 ? 1.65 : 1.1,points);
      if (i%2) stroke(ctx,"#fff9cb",1,[points[2],points[3]]);
    }
    for (let i=0;i<11;i++) {
      const u=.13+.70*hash(i*35+17);
      const lane=(hash(i*73+21)-.5)*.49;
      const flicker=.5+.5*Math.sin(phase*2.35+i*1.6);
      const [sx,sy,ss]=at(u,lane,-1+flicker*4);
      ctx.fillStyle=i%3===0 ? "#fff5bd" : "#b44b39";
      ctx.fillRect(Math.round(sx),Math.round(sy),i%4===0 ? Math.max(1,Math.round(ss*3)) : 1,1);
    }
    if (physical && next) {
      const {start,end}=skullTakeoffWindow(next);
      const lift=clamp((FOOT+(start-time)*SPEED-near)/(far-near));
      const limit=clamp((FOOT+(end-time)*SPEED-near)/(far-near));
      for (const side of [-1,1]) {
        const tip=at(lift,side*.17,1);
        const path=[tip,at(Math.min(lift+.09,limit),side*.255,1),at(Math.min(lift+.24,limit),side*.21,1)];
        stroke(ctx,"#622334",3,path);
        stroke(ctx,"#fff6b8",1,path);
      }
    }
    ctx.restore();
  }

  function pyroWaterSteam(ctx,x,y,s,age) {
    if(age<0 || age>1.55) return;
    ctx.save();
    const alpha=ctx.globalAlpha;
    for(let i=0;i<18;i++) {
      const delay=i*.034;
      if(age<delay) continue;
      const drift=age-delay;
      const opacity=(1-smooth(drift/(.69+hash(i*79)*.53)))*smooth(drift/.14);
      const xx=x+(hash(i*13+2)-.5)*(26+73*drift)*s;
      const yy=y-6*s-drift*(36+hash(i*227)*44)*s;
      const w=(7+20*drift)*s, h=(4+13*drift)*s;
      ctx.globalAlpha=alpha*opacity*(i%3 ? .61 : .39);
      shape(ctx,i%3 ? "#c2afbd" : "#e4d7d4",[[xx-w,yy],[xx-w*.52,yy-h*.8],[xx-w*.03,yy-h],
        [xx+w*.52,yy-h*.68],[xx+w,yy],[xx+w*.45,yy+h*.62],[xx-w*.50,yy+h*.48]]);
    }
    ctx.restore();
  }

  function pyroDescent(ctx,time,travel,lens,riding,showRunner) {
    const age=time-pyroKick;
    const fallAge=Math.max(0,time-pyroDrop);
    const fall=clamp(fallAge/(waterStart-pyroDrop));
    const plunge=fall*fall;
    if(fallAge<.25) drawWorld(ctx,"fire",time,travel,0,false,Infinity,lens,{near:FOOT+fireTravel(bloodAbyss)-fireTravel(time),far:Infinity});
    ctx.save();
    ctx.globalAlpha*=smooth(fallAge/.25);
    const well=ctx.createRadialGradient(192,190,7,192,185,194);
    well.addColorStop(0,"#a6334c");
    well.addColorStop(.53,"#571833");
    well.addColorStop(1,"#1b1124");
    ctx.fillStyle=well;
    ctx.fillRect(0,0,384,216);
    for(const side of [-1,1]) {
      for(let i=0;i<11;i++) {
        const n=i*719+side*13;
        const x=192+side*(104+hash(n+21)*94), y=218-(fallAge*(96+hash(n+27)*94)+i*31)%257;
        const w=17+hash(n+31)*67,h=13+hash(n+36)*49;
        shape(ctx,i%3 ? "#381329" : "#531b33",[[x-w,y+h],[x-w*.72,y],[x+w*.37,y-h*.51],[x+w,y+h*.94],[x+w*.26,y+h*1.33]]);
        if(i%2===0) stroke(ctx,"#9d2c4c",1.5,[[x-w*.7,y+h],[x-w*.4,y+h*.24],[x+w*.31,y-h*.42]]);
      }
    }
    for(let i=0;i<37;i++) {
      const n=i*457;
      const x=25+hash(n+16)*333, y=227-(fallAge*(121+hash(n+32)*207)+i*37)%244;
      ctx.fillStyle=i%4 ? "#ab3a53" : "#ef7577";
      ctx.fillRect(Math.floor(x),Math.floor(y),1+i%3,4+(i%5)*2);
    }
    ctx.restore();
    const water=smooth((fall-.52)/.48);
    if(water>0) {
      const tide=216-114*water;
      const surface=ctx.createLinearGradient(0,tide,0,216);
      surface.addColorStop(0,"#39294b");
      surface.addColorStop(1,"#15314d");
      ctx.fillStyle=surface;
      ctx.fillRect(0,tide,384,216-tide);
      for(let i=0;i<24;i++) {
        const x=hash(i*135+59)*384, y=tide+hash(i*731+37)*(216-tide);
        stroke(ctx,i%3 ? "#51648b" : "#927da0",1,[[x,y],[x+5+hash(i*116)*20,y-.5]]);
      }
    }
    const surfaceBlend=smooth((time-waterStart+.31)/.31);
    if(surfaceBlend>0) {
      if(!waterLandingLayer) {
        const canvas=document.createElement("canvas");
        canvas.width=384;
        canvas.height=216;
        waterLandingLayer=canvas.getContext("2d");
      }
      drawWorld(waterLandingLayer,"water",time,time*SPEED,0,false,Infinity,0);
      ctx.save();
      ctx.globalAlpha*=surfaceBlend;
      ctx.drawImage(waterLandingLayer.canvas,0,0);
      ctx.restore();
    }
    const surface=waterRaft(surfDepth(waterStart),0,time);
    const [impactX,impactY,impactScale]=fireProject(FOOT,.19,24);
    const s=(impactScale+.20*fall)*(1-surfaceBlend)+surface.s*surfaceBlend;
    const settle=smooth((age-.085)/(pyroDrop-pyroKick-.085));
    const fallingX=192+(impactX-192)*(1-smooth(fallAge/.31))+Math.sin(fallAge*12)*3*(1-fall);
    const x=fallingX*(1-surfaceBlend)+surface.x*surfaceBlend;
    const kneeBend=5*s*Math.sin(Math.PI*clamp(age/.23));
    const fallingY=(impactY+8*impactScale)*(1-plunge)+182*plunge+kneeBend+settle*4*(1-fall);
    const y=fallingY*(1-surfaceBlend)+surface.y*surfaceBlend;
    const angle=(-.16+.08*Math.sin(fallAge*8))*(1-surfaceBlend)+surface.angle*surfaceBlend;
    const roll=smooth(fallAge/.20);
    const riderScale=.90*((1-surfaceBlend)+surface.s/project(FOOT)[2]*surfaceBlend);
    if (!riding) {
      pyromancerBody(ctx,x+37*(1-surfaceBlend),y-13*(1-surfaceBlend),s,angle+.27*(1-fall));
      if (showRunner) goblin(ctx,x-31*(1-surfaceBlend),y-8-20*(1-surfaceBlend),riderScale,"back",time,"fall",.73);
      return;
    }
    const [riderX,riderY]=raftFoot({x,y,s,angle},0);
    if (roll<.72) {
      const recoil=.14*Math.sin(Math.PI*clamp(age/.23));
      pyromancerImpact(ctx,riderX,riderY+2*s,s*1.10,recoil+.12*settle+.64*roll);
    } else {
      pyromancerBody(ctx,x,y,s,angle+.34*(1-roll));
    }
    goblin(ctx,riderX,riderY,riderScale,"back",time,"stand");
    if(age<.21) {
      dust(ctx,riderX,riderY+2,age,1.05,["#a34657","#ed765f","#efa481"]);
      ctx.save();
      ctx.globalAlpha*=1-smooth(age/.13);
      for (const side of [-1,1]) stroke(ctx,"#ffc28a",1.5,[
        [riderX+side*7,riderY+2],[riderX+side*15,riderY-.5],[riderX+side*(17+age*38),riderY-5],
      ]);
      ctx.restore();
    }
  }

  function drawPyroSplash(ctx,raft,time) {
    const age=time-waterStart;
    if (age<0 || age>.61) return;
    const {x,y,s}=raft;
    const width=(25+115*age)*s;
    ctx.save();
    ctx.globalAlpha*=1-smooth((age-.23)/.38);
    for (let i=0;i<3;i++) {
      ctx.strokeStyle=["#4889bb","#80c4e7","#c9f1fb"][i];
      ctx.lineWidth=i===2 ? 1 : 2;
      ctx.beginPath();
      ctx.ellipse(x,y+3+i,width*(1-.12*i),Math.max(1,width*(.19-.034*i)),0,0,2*Math.PI);
      ctx.stroke();
    }
    for (const side of [-1,1]) {
      const step=side<0 ? age : Math.max(0,age-.019);
      const crest=smooth(step/.084)*(1-smooth((step-.083)/.23));
      if (crest<=.01) continue;
      const rise=(8+crest*(side<0 ? 57 : 47))*s;
      const spread=width*(side<0 ? 1.12 : 1);
      const at=(across,height)=>[x+side*across*spread,y-height*rise];
      liquidShape(ctx,"#519ccc",[at(.08,-.12),at(.28,.14),at(.36,.43),at(.60,.54),at(.78,1.08),
        at(.91,.83),at(.88,.52),at(1.13,.23),at(1.22,-.07),at(.63,-.17)]);
      liquidShape(ctx,"#a7def2",[at(.29,.15),at(.43,.48),at(.60,.58),at(.78,1.07),
        at(.90,.80),at(.73,.73),at(.58,.42),at(.53,.19),at(.69,.06)]);
      stroke(ctx,"#e3f7f6",1.3,[at(.43,.38),at(.59,.53),at(.77,.94),at(.84,.91)]);
    }
    for (let i=0;i<34;i++) {
      const n=hash(i*733+87), p=hash(i*391+32);
      const dx=(i%2 ? 1 : -1)*(12+age*(47+149*n))*s;
      const dy=(-age*(132+161*p)+age*age*(244+167*n))*s;
      if (dy>3) continue;
      const radius=(1.1+2.7*n)*s;
      const bx=x+dx, by=y+dy;
      shape(ctx,i%3 ? "#9cd7ec" : "#e0f6f7",
        [[bx-radius,by],[bx,by-radius*(1.9-p)],[bx+radius,by],[bx+.55*radius,by+radius]]);
    }
    ctx.restore();
  }

  function drawRaftHeat(ctx,raft,time) {
    const age=time-(surfLaunch-.05);
    if (age<0 || age>1.46) return;
    const {x,y,s}=raft;
    const warm=1-smooth(age/.61);
    if (warm>0) {
      fireHalo(ctx,x+21*s,y-5*s,24*s,.28*warm);
      ctx.save();
      ctx.globalAlpha*=warm*smooth(age/.08)*.42;
      for (let i=0;i<4;i++) {
        const rise=(age*(33+i*9)+i*4)*s;
        const xx=x+(8+i*5+Math.sin(age*20+i)*2)*s;
        const yy=y-6*s-rise;
        stroke(ctx,i%2 ? "#f5c5a5" : "#c4e7ee",1,[[xx-2*s,yy+7*s],[xx+s,yy+3*s],[xx,yy]]);
      }
      ctx.restore();
    }
    pyroWaterSteam(ctx,x+22*s,y-3*s,.80*s,age);
    pyroWaterSteam(ctx,x-8*s,y+2*s,.92*s,age-.095);
  }

  function pyroWaterEntry(ctx,time,turn,riding) {
    const phase=pyroWaterPose(time);
    const raft=waterRaft(surfDepth(time),turn,time);
    const {x,y,s,angle}=raft;
    const bodyY=y+29*phase.bodyDip;
    if (phase.bones<1) {
      ctx.save();
      ctx.globalAlpha*=(1-phase.bones)*(1-.83*phase.bodyDip);
      pyromancerBody(ctx,x,bodyY,s,angle);
      ctx.restore();
    }
    if (phase.bones>0) {
      ctx.save();
      ctx.globalAlpha*=phase.bones*(1-.72*phase.bodyDip);
      pyromancerSkeleton(ctx,x,bodyY,s,angle);
      ctx.restore();
    }
    const [riderX,riderY]=raftFoot(raft,phase.bones);
    ctx.save();
    ctx.globalAlpha*=1-.76*phase.riderDip;
    const drift=riding ? 0 : 1-smooth(phase.age/.26);
    goblin(ctx,riderX-drift*17,riderY+43*phase.riderDip,.90*s/project(FOOT)[2],"back",time,drift>.40 ? "fall" : "stand",drift*.7);
    ctx.restore();
    drawPyroSplash(ctx,raft,time);
    drawRaftHeat(ctx,raft,time);
  }

  let checkerExitLayer;
  let waterLandingLayer;
  function fireGlow(ctx,corner,time,opacity) {
    const [x,y]=corner.at(mineRidge(0)-.5,0,9);
    const glow=ctx.createRadialGradient(x,y,1,x,y,49);
    glow.addColorStop(0,"#ffa44c");
    glow.addColorStop(.37,"#b7492e");
    glow.addColorStop(1,"rgba(126,30,16,0)");
    ctx.save();
    ctx.globalCompositeOperation="screen";
    ctx.globalAlpha*=opacity*(.74+.12*Math.sin(time*23));
    ctx.fillStyle=glow;
    ctx.fillRect(x-49,y-49,98,98);
    ctx.restore();
  }

  const veilRows=Array.from({ length: 15 }, (_,i)=>i/14);

  function liquidShape(ctx, color, points) {
    ctx.beginPath();
    const last=points.at(-1);
    ctx.moveTo((last[0]+points[0][0])/2,(last[1]+points[0][1])/2);
    for (let i=0;i<points.length;i++) {
      const [x,y]=points[i], [nx,ny]=points[(i+1)%points.length];
      ctx.quadraticCurveTo(x,y,(x+nx)/2,(y+ny)/2);
    }
    ctx.closePath();
    ctx.fillStyle=color;
    ctx.fill();
  }

  function bloodVeil(ctx,corner,time,jumpAt) {
    const age=time-fireStart;
    if (age< -1.02 || age>=.47) return;
    const z=FOOT-age*SPEED;
    const reveal=smooth((age+1.02)/.28);
    const pressure=smooth((age+.17)/.17)*(1-smooth(age/.13));
    const recoil=smooth((age-.045)/.36);
    const jumpLead=fireStart-(jumpAt ?? -Infinity);
    const contact=jumpLead>=0 && jumpLead<.34 ? .38 : .24;
    const point=(side,v,u)=>{
      const zone=Math.max(0,1-Math.abs(v-contact)*2.3);
      const part=smooth((age-Math.abs(v-contact)*.16)/.27);
      const rim=2.02-.11*smooth((v-.89)/.11);
      const stretch=part*(1.08+.80*zone+.09*Math.sin(v*42+side*2));
      const lane=side*(stretch+(rim-stretch)*u);
      const ripple=Math.sin(v*17-u*6+time*8)*.16*Math.sin(u*Math.PI);
      const billow=(1-u)*(pressure*zone*1.14-recoil*zone*.75);
      return corner.at(z+billow+ripple,lane,
        v*212+Math.sin(v*Math.PI)*(5*Math.sin(u*2.7+side*.4)-recoil*(1-u)*26));
    };
    const bottom=corner.at(z,0,0);
    const top=corner.at(z,0,212);
    const glaze=ctx.createLinearGradient(bottom[0],bottom[1],top[0],top[1]+.01);
    glaze.addColorStop(0,"#350c20");
    glaze.addColorStop(.18,"#790b2d");
    glaze.addColorStop(.43,"#9f1236");
    glaze.addColorStop(.72,"#750b2c");
    glaze.addColorStop(1,"#480e27");
    ctx.save();
    ctx.globalAlpha*=reveal*(1-smooth((age-.28)/.19));
    const edge=side=>veilRows.map(v=>point(side,v,1));
    if (age<=.012) liquidShape(ctx,glaze,[...edge(-1),...edge(1).reverse()]);
    for (const side of [-1,1]) {
      if (age>.012) liquidShape(ctx,glaze,[...veilRows.map(v=>point(side,v,0)),...edge(side).reverse()]);
      const glints=[.16,.33,.51,.73];
      for (const [i,v] of glints.entries()) {
        const wobble=.04*Math.sin(v*13+side+time*4.3);
        liquidShape(ctx,i%2 ? "#a82446" : "#c23953",[
          point(side,v-wobble,.03),point(side,v-.05,.38),point(side,v-.01,.74),point(side,v+.015,.99),
          point(side,v+.035,.78),point(side,v+.014,.32),point(side,v-wobble+.014,.03),
        ]);
        if (i===1 || i===3) stroke(ctx,side<0 ? "#df6980" : "#d35369",1.3,[
          point(side,v-.024,.27),point(side,v-.028,.51),point(side,v-.005,.69),
        ]);
      }
      if (age>.025) {
        const lit=veilRows.filter(v=>age>Math.abs(v-contact)*.16);
        if (lit.length>1) stroke(ctx,"#f46b7b",2,lit.map(v=>point(side,v,.05)));
      }
    }
    ctx.restore();
  }

  function veilPaintOnRoad(ctx,time,camera,lens,jumpAt) {
    const age=time-fireStart;
    if (age<.13 || age>=1) return;
    const depth=FOOT-age*SPEED;
    ctx.save();
    for (let i=0;i<9;i++) {
      const side=i%2 ? 1 : -1;
      const spread=hash(i*131+3), travel=hash(i*89+42);
      const appear=smooth((age-.13-.13*travel)/.15);
      const lane=side*(.35+spread*.65);
      const z=depth+.19+travel*2.35;
      const width=(.08+spread*.16)*(.3+.7*appear);
      const length=(.30+travel*.95)*(.3+.7*appear);
      ctx.globalAlpha=appear*(1-smooth((age-.66)/.34));
      liquidShape(ctx,"#5b0b27",[
        project(z-length*.70,lane,.8,camera,lens),project(z-length*.18,lane-width,1,camera,lens),
        project(z+length,lane-width*.43,1,camera,lens),project(z+length*.74,lane+width*.73,1,camera,lens),
        project(z-length*.24,lane+width,1,camera,lens),
      ]);
      stroke(ctx,"#db384b",1,[
        project(z-length*.14,lane-width*.61,1,camera,lens),project(z+length*.35,lane-width*.43,1,camera,lens),
        project(z+length*.62,lane-width*.18,1,camera,lens),
      ]);
    }
    const airborne=fireStart-jumpAt>=0 && fireStart-jumpAt<.34;
    for (let i=0;i<8;i++) {
      const delay=.06*i;
      const life=age-delay;
      if (life<=0 || life>=.57) continue;
      const lane=(i%2 ? -.10 : .10)+.088*Math.sin(i*2.1);
      const h=airborne ? Math.max(1,21-delay*49-life*14) : Math.max(1,9-life*20-i);
      const [x,y,s]=project(depth+delay*SPEED+.4,lane,h,camera,lens);
      const width=(4+2*hash(i*8+27))*s;
      ctx.globalAlpha=(1-smooth(life/.57))*smooth(life/.085);
      liquidShape(ctx,i%2 ? "#df3048" : "#9a1036",[[x,y-2],[x+width,y],[x+width*.69,y+2],[x-width*.58,y+6],[x-width,y+4]]);
      ctx.fillStyle="#ff7580";
      ctx.fillRect(Math.round(x-width*.46),Math.round(y+1),Math.max(1,Math.round(width*.80)),1);
    }
    ctx.restore();
  }

  function veilSplash(ctx,time,jumpAt) {
    const age=time-fireStart;
    if (age<0 || age>=1.08) return;
    ctx.save();
    const burst=1-smooth((age-.10)/.39);
    const origin=fireStart-jumpAt>=0 && fireStart-jumpAt<.34 ? 106 : 139;
    for (let i=0;i<26 && burst>0;i++) {
      const side=i%2 ? 1 : -1;
      const speed=hash(i*243+16);
      const x=192+side*(7+speed*29+age*(100+286*speed));
      const y=origin+(hash(i*139+4)-.56)*(28+258*age)+420*age*age;
      const size=2+hash(i*97+4)*7.6;
      ctx.globalAlpha=burst*(.72+speed*.28);
      const tail=side*(size+age*29)*burst;
      liquidShape(ctx,i%3 ? "#9d1335" : "#d9324e",[
        [x-tail,y+size*.22],[x-side*size*.34,y-size*.61],[x+side*size*.83,y-size*.39],
        [x+side*size,y+size*.37],[x,y+size*.75],
      ]);
      ctx.fillStyle=i%3 ? "#df495d" : "#ff9a87";
      ctx.fillRect(Math.round(x+side*size*.09),Math.round(y-size*.26),Math.max(1,Math.round(size*.41)),size>7?2:1);
    }
    for (let i=0;i<11;i++) {
      const n=hash(i*119+41), side=i%2 ? 1 : -1;
      const appear=smooth((age-.025-n*.10)/.08);
      const opacity=appear*(1-smooth((age-.33-n*.12)/.51));
      const x=192+side*(92+91*n);
      const y=29+hash(i*227+71)*161+age*age*(11+n*25);
      const size=4+n*13;
      ctx.globalAlpha=opacity*.86;
      liquidShape(ctx,"#6b102a",[[x-size,y],[x-size*.31,y-size*.64],[x+size*.7,y-size*.47],[x+size,y+size*.28],
        [x+size*.20,y+size*(.54+age*.68)],[x-size*.53,y+size*.46]]);
      ctx.globalAlpha=opacity*.48;
      stroke(ctx,"#ed5a68",1.2,[[x-size*.72,y],[x-size*.24,y-size*.45],[x+size*.42,y-size*.33]]);
    }
    ctx.restore();
  }

  function boxPlatform(ctx, front, back, lane, width, height, turn, lens) {
    const surface=["#647648", "#4e6143", "#abbb69", "#344237"];
    const at=(depth,side,lift)=>project(depth,side,lift,turn,lens);
    const left = lane - width;
    const right = lane + width;
    const z=Math.max(-.8,front), far=Math.min(mineRidge(right),back);
    if (far<=z) return;
    if(z===front) {
      const face=[at(z,left,height),at(z,right,height),at(z,right,0),at(z,left,0)];
      shape(ctx,surface[3],face);
      materialFacet(ctx,4,face,.63,566);
    }
    for (let col=0;col<3;col++) {
      const a=left+(right-left)*col/3;
      const b=left+(right-left)*(col+1)/3;
      for (let row=0;row<3;row++) {
        const near=Math.max(z,front+(back-front)*row/3);
        const end=Math.min(far,front+(back-front)*(row+1)/3);
        if(end<=near) continue;
        plane(ctx,surface[(col+row)%2],near,end,a,b,turn,height,lens);
        materialFacet(ctx,4,[at(near,a,height),at(near,b,height),at(end,b,height),at(end,a,height)],.23,31+row*173+col*71);
        stroke(ctx,"#657450",.9,[at(end,a,height),at(end,b,height)]);
      }
    }
    for (let i=0;i<58;i++) {
      const depth=front+(back-front)*hash(i*79+14);
      if (depth<z || depth>far) continue;
      const side=left+(right-left)*hash(i*89+44);
      const [x,y,s]=at(depth,side,height+.2);
      ctx.fillStyle=i%4 ? "#78914b" : "#435843";
      ctx.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round((1+i%4)*s)),1);
    }
    if(z===front) stroke(ctx,surface[2],1.2,[at(z,left,height),at(z,lane,height),at(z,right,height)]);
    stroke(ctx,surface[2],1,[at(z,right,height),at(far,right,height),at(far,left,height),at(z,left,height)]);
  }


  function stonePlatform(ctx,front,{height,width,length},at,signal,seed) {
    const back=front+length;
    const thickness=17+(height-28)*.29;
    const underside=height-thickness;
    const floor=(z,x)=>at(z,x,underside);
    const top=(z,x)=>at(z,x,height);
    const polygon=(ink,z0,z1,a,b,h=height)=>shape(ctx,ink,[at(z0,a,h),at(z0,b,h),at(z1,b,h),at(z1,a,h)]);
    const foot=floor(front,0);
    const toe=.16;
    const stone=[top(front,-width),top(front,width),at(front,width-toe,underside),at(front,-width+toe,underside)];
    shape(ctx,"#3e373e",stone);
    const side=foot[0]<192 ? width : -width;
    shape(ctx,"#342b30",[top(front,side),top(back,side),floor(back,side*.77),floor(front,side*.77)]);

    for (let row=0;row<2;row++) {
      const high=height-4-row*(thickness-4)/2;
      const low=high-(thickness-4)/2;
      for (let col=0;col<4;col++) {
        const half=width-.04-toe*(row+.4)/2;
        const a=-half+2*half*col/4;
        const b=-half+2*half*(col+1)/4;
        const bevel=(b-a)*.10;
        const n=seed+row*389+col*119;
        const block=[at(front,a,low+1.6),at(front,a+bevel,high-1),at(front,b-bevel,high-1.6),
          at(front,b-.022,low+1),at(front,a+bevel,low+.2)];
        const colors=["#555055","#62585b","#736563","#4e4951"];
        shape(ctx,colors[Math.floor(hash(n)*colors.length)],block);
        materialFacet(ctx,0,block,.20,n);
        stroke(ctx,"#99877d",Math.max(.7,1.3*foot[2]),[block[1],block[2]]);
        for (let i=0;i<5;i++) {
          const [sx,sy,s]=at(front,a+bevel+(b-a-2*bevel)*hash(n+i*17),low+1.3+(high-low-2)*hash(n+i*33+12));
          ctx.fillStyle=i%2 ? "#887874" : "#413b43";
          ctx.fillRect(Math.round(sx),Math.round(sy),Math.ceil(s*(2+3*hash(n+i*11))),Math.ceil(s));
        }
      }
    }
    shape(ctx,"#50454a",[top(front,-width),top(front,width),at(front,width,height-5),at(front,-width,height-5)]);
    const border=.105;
    const left=-width+border, right=width-border;
    for (let row=0;row<2;row++) {
      const z=front+.15+row*(length-.30)*.5;
      const far=z+(length-.30)*.5;
      for (let col=0;col<3;col++) {
        const a=left+(right-left)*col/3;
        const b=left+(right-left)*(col+1)/3;
        const light=(row+col)%2===0;
        polygon(light ? "#b9b5b0" : "#302d31",z,far,a,b);
        polygon(light ? "#d9d3c7" : "#434047",z,z+.055,a,b);
        for (let i=0;i<14;i++) {
          const n=seed+row*725+col*131+i*117;
          const [sx,sy,s]=top(z+.09+(far-z-.13)*hash(n+63),a+.03+(b-a-.06)*hash(n+42));
          if (s<.23) continue;
          ctx.fillStyle=light ? (i%2 ? "#aba39e" : "#cec8bf") : (i%2 ? "#48444a" : "#38333a");
          ctx.fillRect(Math.round(sx),Math.round(sy),Math.ceil(s*(1.3+hash(n)*5)),Math.ceil(s));
        }
      }
    }
    for (const side of [-1,1]) {
      polygon("#5e514e",front,back,side*width,side*(width-border));
      stroke(ctx,"#ad9a85",Math.max(1,2*foot[2]),[top(front,side*width),top(back,side*width)]);
      for (const z of [front+.10,(front+back)*.5,back-.08]) {
        const [x,y,s]=top(z,side*(width-border*.42));
        ctx.fillStyle="#30272a";
        ctx.fillRect(Math.round(x-2.8*s),Math.round(y-2.8*s),Math.ceil(s*6),Math.ceil(s*6));
        ctx.fillStyle="#bbb1a2";
        ctx.fillRect(Math.round(x-1.6*s),Math.round(y-2*s),Math.ceil(s*3),Math.ceil(s*2));
      }
    }
    polygon("#685650",front,front+.16,-width,width);
    polygon("#504646",back-.13,back,-width,width);
    for (const side of [-1,1]) {
      const x=side*width, end=x-side*.19;
      const plate=[top(front,x),top(front,end),at(front,end-side*toe*.85,underside+1),at(front,x-side*toe*.85,underside+3)];
      shape(ctx,"#6c6163",plate);
      stroke(ctx,"#ad9c90",Math.max(1,2*foot[2]),[plate[3],plate[0],plate[1]]);
      for (const h of [height-5,underside+4]) {
        const [rx,ry,rs]=at(front,x-side*(.087+toe*(height-h)/thickness),h);
        ctx.fillStyle="#2e272e";
        ctx.fillRect(Math.round(rx-2.6*rs),Math.round(ry-2.3*rs),Math.ceil(rs*6),Math.ceil(rs*5));
        ctx.fillStyle="#d0b596";
        ctx.fillRect(Math.round(rx-rs),Math.round(ry-rs),Math.ceil(rs*2.7),Math.ceil(rs*2.7));
      }
    }
    const lip=[top(front,left),top(front,right)];
    stroke(ctx,"#baa997",Math.max(.9,2*foot[2]),lip);
    if (signal>.01) {
      ctx.save();
      ctx.globalAlpha*=signal;
      stroke(ctx,"#a96644",Math.max(2,7*foot[2]),lip);
      stroke(ctx,"#ffe7aa",Math.max(1,2.6*foot[2]),lip);
      ctx.restore();
    }
  }

  let logSprite;
  function makeLogSprite() {
    const sprite = document.createElement("canvas");
    sprite.width = 236;
    sprite.height = 46;
    const art = sprite.getContext("2d");
    art.imageSmoothingEnabled = false;
    const contour = [[4,13],[15,9],[13,7],[37,5],[63,6],[91,4],[131,5],
      [158,4],[188,6],[214,5],[231,10],[227,14],[235,18],[230,23],
      [235,29],[226,33],[231,37],[214,41],[188,40],[171,42],[144,41],
      [112,43],[85,41],[63,42],[41,39],[15,41],[17,37],[5,35],[0,30],[7,25],[1,21],[8,17]];
    art.beginPath();
    for (const [index,[x,y]] of contour.entries()) {
      if (index===0) art.moveTo(x,y);
      else art.lineTo(x,y);
    }
    art.closePath();
    art.save();
    art.clip();
    art.fillStyle = "#2b1615";
    art.fillRect(0,0,236,46);
    const bark = ["#774529","#a25d33","#ce8748","#b96c36","#964f2d","#713b26","#512921","#371d1a"];
    for (const [i,color] of bark.entries()) {
      const y = 5+i*4.6;
      shape(art,color,[[10,y+2],[46,y-1],[91,y],[134,y-1],[188,y+.4],[230,y-1],
        [232,y+4.9],[174,y+6],[119,y+4.8],[71,y+6],[25,y+6],[3,y+7]]);
    }
    material(art,1,1,5,234,37,.34,197);
    for (let i=0;i<176;i++) {
      const x=hash(i*147+17)*245-9;
      const y=7+hash(i*97+4)*34;
      const length=3+hash(i*91+5)*33;
      const ink = y<21 ? ["#f3bb6e","#e7944a","#774527","#59301b"] : ["#b66f42","#78412a","#50271f","#361c1b"];
      stroke(art,ink[i%4],i%9===0?2:1,[[x,y],[x+length*.62,y+(i%3-1)],[x+length,y+(i%3-1)*2]]);
    }
    for (const [x,y] of [[74,18],[143,27],[194,16]]) {
      shape(art,"#502720",[[x-11,y+1],[x-3,y-3],[x+6,y-2],[x+10,y],[x+2,y+3],[x-7,y+3]]);
      stroke(art,"#d28b4d",1,[[x-9,y+3],[x-4,y+1],[x+4,y+1],[x+9,y-1]]);
    }
    shape(art,"#b27043",[[4,14],[13,12],[19,19],[17,32],[10,36],[4,32],[7,25],[1,21]]);
    stroke(art,"#633824",1.3,[[9,16],[13,19],[14,26],[11,32],[7,32],[9,27],[8,21]]);
    stroke(art,"#e29a58",1,[[4,19],[8,17],[11,20],[11,24]]);
    stroke(art,"#351e1c",2,[[227,12],[222,18],[221,31],[227,35]]);
    art.restore();
    for (const x of [30,190]) {
      shape(art,"#221d20",[[x,9],[x+5,3],[x+18,2],[x+22,6],[x+24,36],[x+21,43],
        [x+6,44],[x+2,38]]);
      shape(art,"#4f4a4b",[[x+3,10],[x+7,5],[x+18,4],[x+20,7],[x+21,35],[x+18,41],
        [x+7,41],[x+5,36]]);
      shape(art,"#7f7975",[[x+4,10],[x+8,5],[x+13,5],[x+11,16],[x+12,32],[x+8,38],[x+6,34]]);
      stroke(art,"#b9a489",1.2,[[x+7,8],[x+6,14],[x+7,26],[x+9,37]]);
      stroke(art,"#302a2c",1.6,[[x+19,10],[x+19,27],[x+17,39]]);
      for (const y of [10,23,36]) {
        art.fillStyle="#31282a";
        art.fillRect(x+12,y-1,4,4);
        art.fillStyle="#c6a37b";
        art.fillRect(x+12,y-1,2,2);
        art.fillStyle="#7e6a56";
        art.fillRect(x+14,y,1,2);
      }
    }
    return sprite;
  }

  function logChain(ctx, start, end, scale, slack) {
    const length = Math.hypot(end[0]-start[0],end[1]-start[1]);
    const links = Math.max(1,Math.floor(length/Math.max(3,6*scale)));
    for (let i=0;i<=links;i++) {
      const t=i/links;
      const x=start[0]+(end[0]-start[0])*t+Math.sin(Math.PI*t)*slack;
      const y=start[1]+(end[1]-start[1])*t;
      const w=Math.max(.85,scale*(i%2===0 ? 2.8 : 1.65));
      const h=Math.max(1.45,3.8*scale);
      shape(ctx,"#291b1c",[[x-w,y-h*.5],[x,y-h],[x+w,y-h*.5],[x+w,y+h*.51],
        [x,y+h],[x-w,y+h*.51]]);
      stroke(ctx,i%2===0?"#bc8855":"#8a5b38",Math.max(.7,1.15*scale),
        [[x+w*.15,y+h*.7],[x-w*.69,y+h*.22],[x-w*.69,y-h*.23],[x,y-h*.68],[x+w*.51,y-h*.25]]);
    }
  }

  function timberPoint(shot,across,height,turn,lens,depthOffset=0) {
    const y=shot.leftHeight+(shot.rightHeight-shot.leftHeight)*(across+1)*.5;
    return project(shot.z+across*shot.skew+depthOffset,shot.lane+across*1.49,y+height,turn,lens);
  }

  function logMounts(ctx,shot,time,turn,lens) {
    const anchorZ=shot.mountZ;
    if (anchorZ<=.14 || anchorZ>27) return;
    ctx.save();
    clipMineRidge(ctx,anchorZ,turn,lens,-1.56,1.56);
    ctx.globalAlpha*=Math.min(1,(anchorZ-.14)/1.9)*(1-Math.min(.67,Math.max(0,anchorZ-4)*.03));
    const bar=[project(anchorZ,-1.56,165,turn,lens),project(anchorZ,1.56,165,turn,lens)];
    stroke(ctx,"#221417",Math.max(2,12*bar[0][2]),bar);
    stroke(ctx,"#654633",Math.max(1,5*bar[0][2]),bar);
    for (const side of [-1,1]) {
      const pin=project(anchorZ,side*1.02,156,turn,lens);
      const release=side<0 ? shot.beam.release : shot.beam.rightRelease;
      const age=time-release;
      const eye=timberPoint(shot,side*.73,26,turn,lens);
      const s=pin[2];
      ctx.fillStyle="#4a4144";
      ctx.fillRect(Math.round(pin[0]-6*s),Math.round(pin[1]-7*s),Math.ceil(12*s),Math.ceil(11*s));
      ctx.fillStyle="#b4987a";
      ctx.fillRect(Math.round(pin[0]-2*s),Math.round(pin[1]-4*s),Math.ceil(4*s),Math.ceil(4*s));
      if (age<0) {
        logChain(ctx,pin,eye,s,0);
        ctx.beginPath();
        ctx.ellipse(eye[0],eye[1]+1.5*eye[2],Math.max(1.6,4.4*eye[2]),Math.max(1.6,3.8*eye[2]),0,0,2*Math.PI);
        ctx.fillStyle="#30242a";
        ctx.fill();
        ctx.strokeStyle="#b4987a";
        ctx.lineWidth=Math.max(1,1.9*eye[2]);
        ctx.stroke();
        continue;
      }
      const recoil=smooth(age/.20);
      const arc=Math.sin(age*21)*(1-smooth(age/.48));
      const broken=project(anchorZ,side*(1.02+.15*recoil+.19*arc),95+41*recoil,turn,lens);
      logChain(ctx,pin,broken,s,side*4*s*arc);
      if (age<.22) {
        ctx.save();
        ctx.globalAlpha*=1-age/.22;
        const reach=12+age*117;
        for (let i=0;i<11;i++) {
          const x=eye[0]+(hash(i*79+68+side)-.5)*reach*eye[2];
          const y=eye[1]+(hash(i*43+31)-.6)*age*101*eye[2]+age*age*230*eye[2];
          if (i%4===0) {
            shape(ctx,"#dcc19c",[[x-2,y],[x,y-2],[x+2,y],[x+1,y+2]]);
          } else {
            ctx.fillStyle=i%2 ? "#ab7750" : "#e9c599";
            ctx.fillRect(Math.round(x),Math.round(y),2,1+i%2);
          }
        }
        ctx.restore();
      }
    }
    ctx.restore();
  }

  function logImpactDust(ctx,shot,turn,lens) {
    if (shot.impactAge<0 || shot.impactAge>=.31) return;
    for (const side of [-1,1]) {
      const [x,y,s]=project(shot.strikeZ,side*.96,0,turn,lens);
      dust(ctx,x,y,shot.impactAge,.75*s,["#5b3324","#9b6343","#dfaa69"]);
    }
  }


  let rollingBark;
  function makeRollingBark() {
    const ring=document.createElement("canvas");
    ring.width=224;
    ring.height=256;
    const art=ring.getContext("2d");
    art.fillStyle="#755034";
    art.fillRect(0,0,224,128);
    const bark=["#4b3027","#87552f","#a87846","#5e382d","#b28851","#92633a"];
    for (let i=0;i<38;i++) {
      const y=i*3.5-2;
      const cut=22+hash(i*79+14)*178;
      const ripple=(hash(i*31+77)-.5)*7;
      const track=[[0,y],[cut-13,y+ripple],[cut,y+ripple+2],[cut+11,y-1],[225,y+1]];
      stroke(art,bark[i%bark.length],2+hash(i*41)*4,track);
      if (i%2===0) stroke(art,"#372521",1,track.map(([x,py])=>[x,py+2]));
    }
    for (let i=0;i<230;i++) {
      const x=hash(i*147+17)*224;
      const y=hash(i*97+4)*128;
      const n=2+hash(i*91+5)*27;
      stroke(art,bark[(i+2)%bark.length],i%6===0?2:1,[[x,y],[x+n*.6,y-1],[x+n,y+1]]);
    }
    for (const [x,y,w] of [[74,17,14],[145,51,13],[89,104,15],[171,88,9]]) {
      shape(art,"#4a2d24",[[x-w,y+1],[x-3,y-5],[x+5,y-4],[x+w,y],[x+4,y+4],[x-6,y+3]]);
      stroke(art,"#c28f56",1,[[x-w,y+3],[x-5,y+5],[x+5,y+6],[x+w,y+2]]);
      stroke(art,"#2f2020",2,[[x-5,y],[x+3,y-1],[x+6,y]]);
    }
    for (const x of [38,174]) {
      art.fillStyle="#282329";
      art.fillRect(x-2,0,14,128);
      art.fillStyle="#736a61";
      art.fillRect(x,0,10,128);
      art.fillStyle="#b49d7f";
      art.fillRect(x,0,2,128);
      art.fillStyle="#45383b";
      art.fillRect(x+8,0,3,128);
      for (let y=5;y<128;y+=16) {
        art.fillStyle="#362829";
        art.fillRect(x+3,y,4,4);
        art.fillStyle="#c4a878";
        art.fillRect(x+3,y,2,2);
      }
    }
    art.drawImage(ring,0,0,224,128,0,128,224,128);
    return ring;
  }

  function paintLogEnd(ctx,face,spin) {
    const { points,ring,side }=face;
    shape(ctx,"#503324",points);
    stroke(ctx,"#382320",Math.max(1,2.4*face.depth),[...points,points[0]]);
    const rings=["#cf995a","#bd7b44","#d6a164","#b67643","#d19a61","#a96a41","#d59b5a"];
    const [ringCentre]=ring(0,0);
    for (let i=0;i<rings.length;i++) {
      const size=.79-i*.097;
      const loop=ring(size,.12*i).map(([x,y],j)=>{
        const pitch=.88+.16*hash(j*34+i*27+13);
        const [cx,cy]=ringCentre;
        return [cx+(x-cx)*pitch+(side*.5+i*.14)*face.depth,cy+(y-cy)*pitch];
      });
      shape(ctx,rings[i],loop);
    }
    const [x,y]=ringCentre;
    const crack=ring(.69,.17)[3];
    const split=ring(.54,.24)[3];
    const chip=ring(.70,.21)[3];
    shape(ctx,"#77482d",[[x,y],split,crack,chip]);
    const knot=ring(.23,-spin*.38)[1];
    stroke(ctx,"#825130",Math.max(1,1.4*face.depth),[[x,y],knot]);
  }

  function rollingLog(ctx,shot,turn,lens,time) {
    const { surfaces,caps }=rollingLogMesh(shot,turn,lens);
    const foot=project(shot.z,shot.lane,0,turn,lens);
    const height=(shot.leftHeight+shot.rightHeight)*.5;
    ctx.save();
    clipMineRidge(ctx,shot.z,turn,lens,-1.68,1.68);
    ctx.globalAlpha*=(1-Math.min(.6,Math.max(0,shot.z-4)*.027))*(1-smooth((-shot.z-1.10)/.76));
    shadow(ctx,foot[0],foot[1]+1,(101+height*.14)*foot[2],(8+height*.037)*foot[2],.70-height*.0047);
    rollingBark ??=makeRollingBark();
    const strips=[[0,13],[13,198],[211,13]];
    const faces=[...surfaces,...caps].sort((a,b)=>a.depth-b.depth);
    for (const face of faces) {
      if (face.ring) {
        paintLogEnd(ctx,face,shot.spin ?? 0);
        continue;
      }
      const [x,w]=strips[face.tier];
      shape(ctx,"#63432c",face.points);
      mineTexture(ctx,rollingBark,face.points,[x,Math.floor(face.grain*8),w,8]);
      shape(ctx,"rgba(33,16,24,"+(1-face.light)+")",face.points);
    }
    if (shot.spin===undefined) swingingLogLinks(ctx,shot,turn,lens,time);
    ctx.restore();
  }

  function rollingWake(ctx,shot,turn,lens) {
    if (shot.spin===undefined || shot.z<.4 || shot.z>19) return;
    for (let i=0;i<21;i++) {
      const speed=.77+hash(i*47)*.34;
      const age=(shot.impactAge*2.6*speed+i*.297)%1;
      const z=shot.z+.33+2.35*age;
      const lane=shot.lane+(i%2 ? 1 : -1)*(.38+hash(i*23+4)*.89+age*.39);
      const h=(3+hash(i*31+16)*32)*Math.sin(Math.PI*age);
      const [x,y,s]=project(z,lane,h,turn,lens);
      ctx.save();
      ctx.globalAlpha*=Math.sin(Math.PI*age)*.69*smooth(shot.impactAge/.09);
      ctx.fillStyle=["#f1bd76","#95533c","#d78f5a","#63332f"][i%4];
      const size=Math.max(1,Math.round((1+3*hash(i*7))*s));
      ctx.fillRect(Math.round(x),Math.round(y),size,Math.max(1,size-1));
      ctx.restore();
    }
  }

  function log(ctx,shot,turn,lens,time) {
    if (shot.z< -1.86 || shot.z>27) return;
    if (shot.rolling) {
      rollingLog(ctx,shot,turn,lens,time);
      return;
    }
    const point=(across,h,d=0)=>timberPoint(shot,across,h,turn,lens,d);
    const topLeft=point(-1,23), topRight=point(1,23);
    const foot=project(shot.z,shot.lane,0,turn,lens);
    const height=(shot.leftHeight+shot.rightHeight)*.5;
    ctx.save();
    clipMineRidge(ctx,shot.z,turn,lens,-1.62,1.62);
    ctx.globalAlpha*=1-Math.min(.67,Math.max(0,shot.z-4)*.03);
    ctx.globalAlpha*=1-smooth((-shot.z-1.10)/.76);
    shadow(ctx,foot[0],foot[1]+1,(101+height*.18)*foot[2],(5+height*.043)*foot[2],.70-height*.0054);
    logSprite ??= makeLogSprite();
    const lid=[point(-1,19,.49),point(1,19,.49),topRight,topLeft];
    if (shot.skew>.16 || time>=shot.beam.release) {
      shape(ctx,"#573325",lid);
      materialFacet(ctx,1,lid,.57,639);
      stroke(ctx,"#a97444",Math.max(1,1.5*foot[2]),[lid[0],lid[1]]);
    }
    mineTexture(ctx,logSprite,[topLeft,topRight,point(1,-23),point(-1,-23)]);
    swingingLogLinks(ctx,shot,turn,lens,time);
    ctx.restore();
  }

  function swingingLogLinks(ctx,shot,turn,lens,time) {
    const { rolling,beam }=shot;
    for (const side of [-1,1]) {
      const release=side<0 ? beam.release : beam.rightRelease;
      if (time<release) continue;
      const age=time-release;
      const eye=timberPoint(shot,side*.73,rolling ? 15 : 17,turn,lens,rolling ? -.45 : 0);
      const reach=rolling ? 9+7*Math.sin(age*17) : 11+8*Math.sin(age*17);
      const tip=[eye[0]+(side*4+Math.sin(age*26)*6)*eye[2],eye[1]-reach*eye[2]];
      logChain(ctx,eye,tip,eye[2]*(rolling ? .74 : .84),0);
    }
  }

  function spikeRow(ctx,z,turn,amount,lens,ceiling,age) {
    const rack=ceiling ? 155-49*amount : 0;
    const facing=ceiling ? -1 : 1;
    const pulse=.47+.21*Math.cos(age*10.4);
    ctx.save();
    if (lens) clipMineRidge(ctx,z,turn,lens,-1.43,1.43);
    plane(ctx,"#291f29",z-.26,z+.44,-1.38,1.38,turn,rack,lens);
    plane(ctx,"#645b5c",z-.18,z+.31,-1.34,1.34,turn,rack,lens);
    plane(ctx,"#a18a74",z-.20,z-.10,-1.37,1.37,turn,rack,lens);
    if (ceiling) {
      const corners=[project(z-.22,-1.39,rack,turn,lens),project(z-.22,1.39,rack,turn,lens),
        project(z-.22,1.39,rack+8,turn,lens),project(z-.22,-1.39,rack+8,turn,lens)];
      shape(ctx,"#433941",corners);
      stroke(ctx,"#73665e",Math.max(1,1.65*corners[0][2]),[corners[0],corners[1]]);
      for (const side of [-1,1]) {
        const guide=project(z,side*1.17,201,turn,lens);
        const carriage=project(z,side*1.17,rack+4,turn,lens);
        stroke(ctx,"#251b25",Math.max(1,7*carriage[2]),[guide,carriage]);
        stroke(ctx,"#8d7b6f",Math.max(1,2*carriage[2]),[guide,carriage]);
      }
    }
    for (let i=0;i<8;i++) {
      const lane=-1.16+i*.332;
      const [x,y,s]=project(z,lane,rack,turn,lens);
      shadow(ctx,x,y,7.3*s,Math.max(1.2,2.7*s),.91);
      if (age<.04 && (i===0 || i===7 || i===3)) {
        ctx.save();
        ctx.globalAlpha*=pulse+(amount>.75 ? .21 : 0);
        ctx.fillStyle="#e8a65c";
        ctx.fillRect(Math.round(x-2*s),Math.round(y+2*s),Math.max(1,Math.round(4*s)),Math.max(1,Math.round(2*s)));
        ctx.restore();
      }
      const length=(ceiling ? 34+i%3*3 : 26+i%2*4)*amount;
      if (length<.5) continue;
      const [,tip]=project(z,lane,rack+facing*length,turn,lens);
      shape(ctx,"#29252c",[[x-5.7*s,y],[x-2.7*s,tip+5*s*facing],[x+.8*s,tip],
        [x+3.1*s,tip+6*s*facing],[x+5.7*s,y]]);
      shape(ctx,ceiling ? "#968a89" : "#b3a78f",[[x-3.8*s,y],[x-1.6*s,tip+6*s*facing],[x+.7*s,tip+1.6*s*facing],[x+2.6*s,y]]);
      stroke(ctx,"#eee0c7",Math.max(1,1.25*s),[[x-2.5*s,y],[x-.4*s,tip+3.4*s*facing]]);
      if (age>=0 && age<.17 && i%3===0) {
        const side=i<4?-1:1;
        ctx.save();
        ctx.globalAlpha*=1-age/.17;
        ctx.fillStyle="#eaba78";
        ctx.fillRect(Math.round(x+side*age*60*s),Math.round(y+facing*(1+age*38)*s),
          Math.max(1,Math.round(2*s)),1);
        ctx.restore();
      }
    }
    ctx.restore();
  }

  const ARROW_HEIGHT=21;

  function drawWallFlame(ctx,port,time,turn,lens) {
    const { z,lane,height,event,jet,reveal }=port;
    if (jet<=0) return;
    const head=-1.05;
    const at=(u,depth=0,lift=0)=>project(z+depth,lane+(head-lane)*u,
      height+(event.wallFlame.clearanceHeight-height)*smooth(u)+lift,turn,lens);
    ctx.save();
    clipMineRidge(ctx,z,turn,lens,head-.22,lane+.25);
    const mouth=at(0);
    const tip=at(1,.17,7);
    const width=(19+17*jet)*mouth[2];
    const visible=jet*reveal;
    drawFirePlume(ctx,mouth,at(.83,.19,17),width*.77,time+.064,visible*.49);
    drawFirePlume(ctx,mouth,tip,width,time,visible*.98);
    drawFirePlume(ctx,at(.18,0,-2),at(.68,-.17,10),width*.51,time+.14,visible*.49);

    ctx.save();
    ctx.globalAlpha*=visible;
    for (let i=0;i<27;i++) {
      const grit=hash(i*79+14);
      const u=(time*(1.9+grit*.85)+i*.133)%1;
      const lift=grit*(8+39*u)-6;
      const [x,y,s]=at(u,hash(i*59)*.66-.33,lift);
      ctx.fillStyle=["#ffd676","#ff8c43","#f74e2d","#882a28"][i%4];
      const size=Math.max(1,Math.round((1+2.6*hash(i*11))*s));
      const px=Math.round(x), py=Math.round(y);
      ctx.fillRect(px,py,size+1,size);
      if (grit>.7) {
        ctx.fillStyle="#a3402d";
        ctx.fillRect(px+size,py+1,size+1,1);
      }
    }
    ctx.restore();
    ctx.restore();
  }

  function sideArrow(ctx,z,lane,turn,lens,progress,hit,arrowHeight) {
    const side=Math.sign(lane);
    const reach=Math.abs(lane);
    const travel=Math.min(progress,hit ? 1 : 2);
    const head=lane*(1-travel);
    const tail=side*Math.min(reach,reach*(1-travel)+.61);
    const at=(lane,height=arrowHeight)=>project(z,lane,height,turn,lens);
    const tip=at(head);
    if (progress>2 || (hit && progress>1.36)) return;
    if (hit && progress>1) {
      dust(ctx,tip[0],tip[1],(progress-1)*.25,.5,["#5c3229","#c27c53","#eabc87"]);
      return;
    }
    if (Math.abs(head-tail)<.025) return;
    const feather=at(tail);
    const shoulder=at(head+side*Math.min(.16,Math.abs(head-tail)));
    const s=tip[2];
    stroke(ctx,"#25181d",Math.max(1.6,4.2*s),[feather,shoulder]);
    stroke(ctx,"#b28358",Math.max(1,2.1*s),[feather,shoulder]);
    if (progress>.31) {
      const collar=tail-side*.18;
      shape(ctx,"#af5a41",[at(tail,arrowHeight+4.8),at(collar,arrowHeight+1.5),
        at(collar,arrowHeight-1),at(tail,arrowHeight-4.1)]);
      stroke(ctx,"#e79258",Math.max(1,1.1*s),[at(tail,arrowHeight+3),at(collar,arrowHeight+1)]);
    }
    shape(ctx,"#201c24",[at(head+side*.19,arrowHeight+4.8),tip,at(head+side*.19,arrowHeight-4.7)]);
    shape(ctx,"#c9b9a2",[at(head+side*.15,arrowHeight+3.2),tip,at(head+side*.15,arrowHeight-2.9)]);
    stroke(ctx,"#ffebc1",Math.max(.7,s),[at(head+side*.115,arrowHeight+2.8),tip]);
  }

  function fog(ctx, x, y, w, h, opacity, time) {
    if(opacity <= 0) return;
    ctx.save();
    ctx.globalAlpha=clamp(opacity);
    ctx.translate(x,y);
    ctx.scale(w,h);
    // The gradient is transparent beyond its radius. Leave a screen-space
    // margin so antialiasing the fill bounds cannot touch the visible fog.
    const padX=2/w, padY=2/h;
    for (let i=0;i<8;i++) {
      const ox=Math.sin(time*.85+i*2.7)*.53;
      const oy=Math.sin(time*.6+i*3.3)*.51;
      const radius=.54+hash(i+94)*.31;
      const glow=ctx.createRadialGradient(ox,oy,.01,ox,oy,radius);
      glow.addColorStop(0,"#a799a886");
      glow.addColorStop(.52,"#8e899f46");
      glow.addColorStop(1,"#b9a3a300");
      ctx.fillStyle=glow;
      ctx.fillRect(ox-radius-padX,oy-radius-padY,2*(radius+padX),2*(radius+padY));
    }
    ctx.restore();
  }

  function veil(ctx,density,time) {
    ctx.save();
    ctx.globalAlpha*=density;
    const curtain=ctx.createLinearGradient(0,0,0,216);
    curtain.addColorStop(0,"#a19ea755");
    curtain.addColorStop(.52,"#b8b1b8c2");
    curtain.addColorStop(1,"#877983a0");
    ctx.fillStyle=curtain;
    ctx.fillRect(0,0,384,216);
    ctx.restore();
    fog(ctx,192+19*Math.sin(time*1.6),135,202,99,.82*density,time);
    fog(ctx,189-12*Math.sin(time*1.3),174,234,50,.72*density,time+2.2);
  }

  function mineFog(ctx,{z,opacity},turn,lens,time) {
    const [farX,farY,farScale]=project(z+3.1,0,57,turn,lens);
    fog(ctx,farX,farY,150*farScale,69*farScale,opacity*.84,time);
    const [x,y,scale]=project(z,0,34,turn,lens);
    fog(ctx,x,y,153*scale,49*scale,opacity,time+.8);
  }

  function dashAfterimages(ctx,origin,y,scale,view,time,poseTime,hit,press,dash) {
    const tail=guardDash(time-.128,hit,press);
    const distance=dash.offset-tail.offset;
    if (Math.abs(distance)<2.5) return;
    const direction=Math.sign(-distance);
    const stretch=Math.abs(distance);
    const strength=smooth(stretch/35);
    let last;

    ctx.save();
    for (const [delay,opacity] of [[.113,.14],[.074,.25],[.038,.39]]) {
      const after=guardDash(time-delay,hit,press);
      if (Math.abs(after.offset-dash.offset)<7 || (last!==undefined && Math.abs(last-after.offset)<8)) continue;
      ctx.globalAlpha=opacity*strength;
      goblin(ctx,origin-after.offset,y+3*after.speed,scale,view,poseTime-delay,"dash",-direction*.91);
      last=after.offset;
    }

    ctx.restore();
    return {head:origin-dash.offset,start:origin-tail.offset,y,scale,stretch,direction,strength};
  }

  function dashStreaks(ctx,{head,start,y,scale,stretch,direction,strength}) {
    ctx.save();
    const strokes=[[-30,17,.83,1.1],[-23,10,1.02,2.3],[-17,14,.86,1.55],[-10,9,1.12,2],[-4,18,.84,1.3]];
    for (const [rise,inset,length,width] of strokes) {
      const x=head-direction*inset*scale;
      const row=y+rise*scale;
      const tip=x-direction*(stretch*length+10)*scale;
      ctx.globalAlpha=.66*strength;
      shape(ctx,"#b15b3c",[[tip,row+3*scale],[x,row-2*scale],[x+direction*9*scale,row+1*scale],
        [x,row+3*scale]]);
      ctx.globalAlpha=.84*strength;
      shape(ctx,width>1.8 ? "#ffe6b7" : "#e5a56d",[[tip,row+1],[x,row-width*scale],
        [x+direction*7*scale,row],[x,row+width*.47*scale]]);
    }
    ctx.globalAlpha=.78*strength;
    for (let i=0;i<5;i++) {
      const spread=6+hash(i*79+14)*16;
      const px=start-direction*spread*scale;
      const py=y-(2+hash(i*31+29)*12)*scale;
      ctx.fillStyle=i%2 ? "#a26648" : "#ffc479";
      ctx.fillRect(Math.round(px),Math.round(py),i%2 ? 3 : 2,1.3);
    }
    ctx.restore();
  }

  function hammerTarget(ctx,z,turn,lens,amount) {
    ctx.save();
    ctx.globalAlpha*=amount*.48;
    plane(ctx,"#d3442a",z-.78,z+.76,-.38,.38,turn,0,lens);
    ctx.globalAlpha=amount*.94;
    for (const side of [-1,1]) {
      for (const edge of [-1,1]) {
        const at=(lane,depth)=>project(z+depth*edge,lane*side,2,turn,lens);
        const corner=at(.38,.76);
        stroke(ctx,"#ffa65b",Math.max(1.3,2.4*corner[2]),[at(.23,.76),corner,at(.38,.48)]);
      }
    }
    ctx.restore();
  }

  function hammerShockwave(ctx,z,turn,lens,progress) {
    const points=[];
    for (let i=0;i<=12;i++) {
      const angle=Math.PI*i/6;
      points.push(project(z+Math.sin(angle)*(.20+.84*progress),
        Math.cos(angle)*(.12+.52*progress),2,turn,lens));
    }
    ctx.save();
    ctx.globalAlpha*=.92*(1-progress);
    stroke(ctx,"#ad4734",6,points);
    stroke(ctx,"#ffd190",2,points);
    ctx.restore();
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

  function swampWarning(ctx,cue,pose,at) {
    if (pose.windup<=.015 || pose.elapsed>0) return;
    const depth=FOOT-pose.elapsed*SPEED;
    const wide=!cue.side;
    const ledge=cue.deck && swampDeck(cue.hit+pose.elapsed,cue);
    const near=ledge ? FOOT+ledge.near : depth-(wide ? 1.22 : 1.48);
    const width=cue.deck?.halfWidth ?? (wide ? 1.48 : cue.blade==="storm" ? .74 : .52);
    const center=cue.blade==="lunge" ? 0 : (cue.side ?? 0)*-.52;
    const far=Math.min(ledge ? FOOT+ledge.far : depth+(wide ? 1.14 : 4.6),mineRidge(width));
    if (far<=near) return;
    const edge=(z,lane)=>at(z,lane+center,(cue.deck?.height ?? 0)+.8);
    const rim=[edge(near,-width),edge(near,0),edge(near,width),edge(far,width),edge(far,0),edge(far,-width)];
    const fire=cue.section==="chase";
    ctx.save();
    ctx.globalAlpha*=pose.windup*.51;
    shape(ctx,fire ? "#a64525" : "#b83b52",rim);
    ctx.globalAlpha=pose.windup*.48;
    stroke(ctx,fire ? "#ff742b" : "#ca4564",4,[...rim,rim[0]]);
    ctx.globalAlpha=pose.windup*.92;
    stroke(ctx,fire ? "#ffe58d" : "#ffc39a",1.2,[...rim,rim[0]]);
    for(let i=0;i<5;i++) {
      const z=near+.17+i*(far-near-.5)/5;
      stroke(ctx,"#ffb592",.8,[edge(z,-width*.88),edge(z+.32,-width*.53)]);
      stroke(ctx,"#ffb592",.8,[edge(z,width*.88),edge(z+.32,width*.53)]);
    }
    ctx.restore();
  }

  function swampCutStorm(ctx,cue,elapsed,at) {
    const slashes=swampStrikeOffsets(cue);
    if(elapsed<0 || elapsed>slashes.at(-1)+.14) return;
    const low=!cue.side;
    const fire=cue.section==="chase";
    const center=cue.blade==="lunge" ? 0 : (cue.side ?? 0)*-.49;
    for (const [index,offset] of slashes.entries()) {
      const age=elapsed-offset;
      if(age<0 || age>.14) continue;
      const sign=(index%2 ? -1 : 1)*(cue.side ?? 1);
      const progress=clamp(age/.14);
      const radius=(low ? .87 : .39)+smooth(age/.081)*(low ? .63 : .39)+(fire ? .075 : 0);
      const height=(low ? 4 : 7)+(index%4)*(low ? 2 : 12)+(cue.deck ? 8 : 0);
      const arc=[];
      for(let point=0;point<=10;point++) {
        const phase=point/10;
        const lane=center+sign*(1-2*phase)*radius;
        const z=FOOT+.19+(index%4)*.26+(low ? .30 : 1.04)*phase-1.27*Math.sin(phase*Math.PI);
        const tilt=low ? 4 : 17+(index%3)*16;
        arc.push(at(z,lane,height+tilt*phase+12*Math.sin(phase*Math.PI)));
      }
      const accent=index%4===0;
      const thickness=accent ? 1.63 : 1.04;
      ctx.save();
      ctx.globalAlpha*=(1-progress)**1.15;
      for(let i=1;i<arc.length-1;i++) {
        const [x,y]=arc[i];
        const [px,py]=arc[i+1];
        const taper=Math.sin(i*Math.PI/11)*thickness;
        shape(ctx,fire ? "#e4452f" : "#c23768",[[x,y-5.3*taper],[px,py-5.3*taper],[px,py+5.3*taper],[x,y+5.3*taper]]);
      }
      stroke(ctx,accent ? "#ffac6b" : fire ? "#ff9550" : "#ef7ba6",3.5*thickness,arc);
      stroke(ctx,accent ? "#ffffda" : fire ? "#fff0a7" : "#ffdee6",1.2*thickness,arc.slice(1,-1));
      if (accent && progress<.52) {
        const [tipX,tipY]=arc[8];
        swampBladeGlint(ctx,tipX,tipY,.63,1-progress);
      }
      for (let j=1;j<=3;j++) {
        const offset=j*(3+7*progress);
        stroke(ctx,j%2 ? "#ffb8a5" : fire ? "#ff723f" : "#dc6b9b",1.2,
          arc.slice(j*2-1,11-j).map(([x,y],i)=>[x-sign*offset,y+offset*(.54+i*.045)]));
      }
      for(let i=0;i<11;i++) {
        const [qx,qy]=arc[i];
        const drift=age*(18+hash(i*79+index*11)*74);
        ctx.fillStyle=i%3 ? "#f2a194" : "#fff3c1";
        ctx.fillRect(Math.round(qx+drift*sign),Math.round(qy+drift*(hash(i*73)-.64)),1+i%3,1);
      }
      ctx.restore();
    }
  }

  function swampBladeGlint(ctx,x,y,scale,amount) {
    if (amount<=0) return;
    ctx.save();
    ctx.globalAlpha*=amount;
    const glow=ctx.createRadialGradient(x,y,0,x,y,Math.max(1,18*scale));
    glow.addColorStop(0,"#fff1ae");
    glow.addColorStop(.28,"#ffa262a0");
    glow.addColorStop(1,"#e64a7800");
    ctx.fillStyle=glow;
    const radius=18*scale;
    ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
    stroke(ctx,"#fff4d2",Math.max(1,scale),[[x-9*scale,y+3*scale],[x+10*scale,y-3*scale]]);
    stroke(ctx,"#ffe5ac",1,[[x-2*scale,y-6*scale],[x+2*scale,y+6*scale]]);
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

  function airStepDust(ctx,x,y,scale,age) {
    if(age<0 || age>.23) return;
    const spread=scale*(7+97*age);
    const fall=age*17*scale;
    ctx.save();
    ctx.globalAlpha*=1-smooth(age/.23);
    for (const side of [-1,1]) {
      stroke(ctx,"#fff1c1",1.25,[[x+side*2*scale,y+fall],
        [x+side*spread*.53,y+fall+4*scale],[x+side*spread,y+fall+scale]]);
    }
    ctx.restore();
    dust(ctx,x,y+fall,age*2.6,.57,["#bd8e76","#e9ce9d","#fff0c8"]);
  }

  function television(ctx,z,corner,time) {
    const [x,y,s]=corner.at(z,-1.76,10);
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

  function drawCheckerSteps(ctx,steps,corner,time,outcome,collected,showCue) {
    const visibleAroundBend=smooth((corner.yaw-1.10)/.36);
    if (visibleAroundBend<=0) return;
    for(let i=steps.length-1;i>=0;i--) {
      const {ev,pose,front,back,platform}=steps[i];
      const {lane,height}=platform;
      const distance=corner.depth(front,lane);
      const reveal=visibleAroundBend*smooth((mineRidge(lane)+.4-distance)/2.4)*smooth((back+1.6)/.65);
      if (reveal<=0) continue;
      const at=(depth,across,lift)=>corner.at(depth,lane+across,lift);
      ctx.save();
      ctx.globalAlpha*=reveal;
      const result=outcome(ev);
      stonePlatform(ctx,front,platform,at,showCue && !result ? pose.vigil : 0,170+i*337);
      if (ev.reward==="heart" && (showCue || result!=="miss" && result!=="skipped")) {
        const depth=front+1.85;
        const age=time-(collected?.[ev.id] ?? Infinity);
        if (age<0) {
          const [sx,sy,scale]=at(depth,0,height);
          shadow(ctx,sx,sy,9*scale,3*scale,.42);
          heart(ctx,depth,0,time,true,at,height);
        } else if (age<.24) {
          const [x,y,scale]=at(depth,0,height+29);
          ctx.globalAlpha*=1-smooth(age/.24);
          for(let j=0;j<5;j++) {
            const angle=j*2*Math.PI/5;
            const radius=scale*(7+age*73);
            ctx.fillStyle=j%2 ? "#ed574c" : "#ffd5a0";
            ctx.fillRect(Math.round(x+Math.cos(angle)*radius),Math.round(y+Math.sin(angle)*radius),2,2);
          }
        }
      }
      ctx.restore();
    }
  }

  function surfDepth(time) {
    return FOOT+Math.max(0,surfLaunch+.1-time)*SPEED*.32;
  }

  function waterRaft(z,turn,time,tilt=0,lens=0) {
    const [x,y,s]=project(z,0,0,turn,lens);
    return {x,y:y+(5+Math.sin(time*8)*1.6)*s,s,angle:tilt+Math.sin(time*5)*.045};
  }

  function raftFoot({x,y,s,angle},bones=1) {
    const across=(-2+7*bones)*s, above=(-8+3*bones)*s;
    return [x+across*Math.cos(angle)-above*Math.sin(angle),
      y+across*Math.sin(angle)+above*Math.cos(angle),s];
  }

  function heart(ctx,z,turn,time,visible,at=(depth,lane,height)=>project(depth,lane,height,turn),base=0) {
    if (!visible) return;
    const [x,y,s]=at(z,0,base+29+Math.sin(time*7)*4);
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

  function flower(ctx,z,turn,open,time,lens=0) {
    const [x,y,s]=project(z,0,0,turn,lens);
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

  function venomBloom(ctx,time,pose,at,turn,lens) {
    if (pose.age<0) return;
    const z=FOOT+pose.z;
    const [x,y,s]=at(z,0,0);
    const size=Math.min(1.20,s)*(.88+.67*smooth(pose.bloom));
    const growth=pose.age<.045 ? .18+.82*smooth(pose.age/.045) : 1;
    ctx.save();
    shadow(ctx,x,y,56*size*growth,9*size*growth,.44);
    if (venomFlower.naturalWidth) {
      const step=pose.bloom>.56 ? 2 : pose.bloom>.20 ? 1 : 0;
      const width=Math.round(192*size*growth), height=Math.round(160*size*growth);
      ctx.drawImage(venomFlower,step*192,0,192,160,Math.round(x-width*.5),Math.round(y-height*.91),width,height);
    } else flower(ctx,z,turn,pose.bloom,time,lens);
    ctx.restore();
    const burst=pose.age;
    if (burst<.83) {
      ctx.save();
      const opacity=ctx.globalAlpha;
      if (burst<.31) {
        const ring=(radius)=>Array.from({length:25},(_,i)=>{
          const angle=i*Math.PI/12;
          return at(z+Math.sin(angle)*radius,Math.cos(angle)*radius*.48,.6);
        });
        ctx.globalAlpha=opacity*(1-burst/.31);
        stroke(ctx,"#b9d65b",2,ring(.30+burst*11));
        stroke(ctx,"#f6db86",1,ring(.17+burst*8.6));
      }
      for(let i=0;i<38;i++) {
        const angle=i*2.39996;
        const speed=.4+hash(i*79)*4.2;
        const spread=(.12+burst)*speed;
        const [px,py]=at(z+Math.sin(angle)*spread,Math.cos(angle)*spread*.55,
          4+burst*(41+hash(i*173)*108)-burst*burst*116);
        ctx.globalAlpha=opacity*(1-burst/.83);
        ctx.fillStyle=i%4 ? "#adba51" : "#ffe294";
        ctx.fillRect(Math.round(px),Math.round(py),2+i%3,1+i%2);
      }
      ctx.restore();
    }
  }

  function petalTurn(ctx,time,pose) {
    const {burstAge:age}=pose;
    const split=smooth(age/.205);
    const cover=pose.cover*(1-split);
    if (cover<=0) return;
    ctx.save();
    ctx.fillStyle=`rgba(33,8,26,${cover*.94})`;
    ctx.fillRect(0,0,384,216);
    if (venomFlower.naturalWidth) {
      ctx.globalAlpha=cover;
      const heldPulse=age<0 ? 1.5*Math.sin(time*22) : 0;
      const width=400+302*pose.cover;
      for (const side of [-1,1]) {
        ctx.save();
        ctx.translate(192+side*246*split,126-21*split+heldPulse);
        ctx.rotate(side*split*.24);
        ctx.drawImage(venomFlower,384+(side>0 ? 96 : 0),0,96,160,
          side<0 ? -width*.5 : 0,-width*.43,width*.5,width*160/192);
        ctx.restore();
      }
    }
    if (pose.inside) {
      ctx.globalAlpha=.42;
      for (let i=0;i<18;i++) {
        const x=145+94*hash(i*79+12);
        const y=108+((hash(i*83+11)*102-time*(8+i%6))%102+102)%102;
        ctx.fillStyle=i%4 ? "#d8874b" : "#ffd98a";
        ctx.fillRect(x|0,y|0,1+i%3,1+i%2);
      }
    }
    ctx.restore();
  }

  function flowerSpit(ctx,age,at) {
    if (age<0 || age>.43) return;
    const [x,y]=at(FOOT+.92,0,14);
    const decay=1-smooth(age/.43);
    const shock=1-smooth(age/.135);
    ctx.save();
    ctx.globalAlpha=shock*.67;
    const aura=ctx.createRadialGradient(x,y,0,x,y,61+200*age);
    aura.addColorStop(0,"#fff4b7");
    aura.addColorStop(.28,"#ffab5d");
    aura.addColorStop(1,"#f94d8c00");
    ctx.fillStyle=aura;
    ctx.fillRect(0,0,384,216);
    ctx.globalAlpha=decay*.76;
    const ring=Array.from({length:25},(_,i)=>{
      const angle=Math.PI*i/12;
      return [x+Math.cos(angle)*(9+270*age),y+Math.sin(angle)*(4+145*age)];
    });
    stroke(ctx,"#ffbc74",1+3*shock,ring);
    for(let i=0;i<32;i++) {
      const angle=i*2.39996, speed=hash(i*431+5);
      const dx=Math.cos(angle), dy=Math.sin(angle);
      const distance=7+age*(130+speed*270);
      const px=x+dx*distance, py=y+dy*distance*.65-53*age+95*age*age;
      const size=(2+speed*10)*decay;
      const color=["#ffd07e","#e96960","#ad365f","#ffedac"][i%4];
      shape(ctx,color,[[px,py],[px-size*dy,py+size*dx],[px+size*2.5*dx,py+size*1.6*dy],[px+size*dy,py-size*dx]]);
    }
    ctx.restore();
  }

  function pursuitFlames(ctx,x,y,s,time,heat,front=false) {
    ctx.save();
    const opacity=ctx.globalAlpha;
    const count=front ? 9 : 13;
    if (!front) {
      const centerY=y-44*s;
      const radius=36*s;
      const glow=ctx.createRadialGradient(x,centerY,0,x,centerY,radius);
      glow.addColorStop(0,"#ffbd4970");
      glow.addColorStop(.46,"#fb612832");
      glow.addColorStop(1,"#e9442200");
      ctx.fillStyle=glow;
      ctx.fillRect(x-radius,centerY-radius,radius*2,radius*2);
    }
    for(let i=0;i<count;i++) {
      const seed=i*157+(front ? 57 : 3);
      const life=(time*(1.36+hash(seed)*.82)+hash(seed*13))%1;
      const lift=life*(31+hash(seed*79)*58);
      const sway=9*Math.sin(time*8+i*1.3)*life;
      const px=x+((hash(seed*97)-.5)*(front ? 43 : 75)+sway)*s;
      const py=y-(10+hash(seed*331)*34+lift)*s;
      const size=(1-life)*(1+hash(seed*67)*3.2)*s*(1+.58*heat);
      ctx.globalAlpha=opacity*(1-life)*(.62+.32*heat);
      ctx.fillStyle=i%3 ? "#ff8032" : "#ffec9d";
      ctx.fillRect(Math.round(px),Math.round(py),Math.max(1,Math.round(size)),Math.max(1,Math.round(size*1.7)));
    }
    ctx.restore();
  }

  function pursuitCharge(ctx, x, y, scale, time, charge) {
    const centerY = y - 46 * scale;
    const radius = (20 + 30 * charge) * scale;
    fireHalo(ctx, x, centerY, radius * 1.65, .66 * charge);
    ctx.save();
    ctx.globalAlpha *= charge;
    for (let i = 0; i < 18; i++) {
      const angle = time * (i % 2 ? 5 : -3.2) + i * Math.PI / 9;
      const r = radius * (.57 + .52 * hash(i * 19 + 7));
      const px = x + Math.cos(angle) * r;
      const py = centerY + Math.sin(angle) * r * .75;
      const spark = Math.max(1, Math.round(scale * (i % 3 ? 2 : 4)));
      ctx.fillStyle = i % 3 ? "#ff8e47" : "#fff3ba";
      ctx.fillRect(Math.round(px), Math.round(py), spark + 1, spark);
      if (i % 3 === 0) stroke(ctx, "#ffbd69", 1, [[px, py],
        [px - Math.sin(angle) * 7 * scale, py + Math.cos(angle) * 4 * scale]]);
    }
    ctx.restore();
  }

  function chasingSwordswoman(ctx,time,at,outcome) {
    const cue=pursuitCues.findLast(attack=>time>=attack.start && time<attack.hit+swampStrikeOffsets(attack).at(-1)+.22);
    const pursuit=swampPursuit(time,cue,cue && outcome(cue)==="success");
    if (pursuit.opacity<=0) return;
    const {depth,lane,lift,lean,pose,attack,opacity,burst}=pursuit;
    const [x,y,s]=at(depth,lane,lift);
    const [,ground]=at(depth,lane,0);
    if (attack) swampWarning(ctx,cue,attack,at);
    if (burst?.charge > .05) pursuitCharge(ctx, x, y, s, time, burst.charge);
    ctx.save();
    ctx.globalAlpha*=opacity;
    shadow(ctx,x,ground,20*s,3.8*s,burst ? .68*(1-lift/120) : .68);
    const heat=Math.max(attack?.windup ?? 0,attack?.advance ?? 0,burst?.charge ?? 0);
    pursuitFlames(ctx,x,y,s,time,heat);
    if (attack?.cutting) {
      ctx.save();
      ctx.globalAlpha*=.40;
      const side=cue.side ?? 1;
      swampSwordswoman(ctx,x+side*13*s,y-9*s,s*1.25,pose,time,true);
      ctx.restore();
    }
    if (burst?.dive > 0 && burst.age < .03) {
      for (const delay of [.12, .06]) {
        const trail = swampPursuit(time - delay);
        const [tx, ty, ts] = at(trail.depth, trail.lane, trail.lift);
        ctx.save();
        ctx.globalAlpha *= delay > .1 ? .20 : .39;
        swampSwordswoman(ctx, tx, ty, ts * 1.25, 3, time - delay, true);
        ctx.restore();
      }
    }
    ctx.translate(x,y);
    ctx.rotate(lean);
    if (cue?.blade==="counter") ctx.scale(-1,1);
    swampSwordswoman(ctx,0,0,s*1.25,pose,time,true);
    if (attack && pose===7) swampBladeGlint(ctx,48*s,-64*s,s,attack.windup*.88);
    pursuitFlames(ctx,0,0,s,time,heat,true);
    ctx.restore();
    if (!burst) for (const strike of pursuitCues) swampCutStorm(ctx,strike,time-strike.hit,at);
  }

  const breachCenter=[143,104];
  const breachOutline=[
    [-62,-7],[-58,-31],[-47,-34],[-43,-48],[-29,-47],[-23,-60],[-4,-61],[4,-55],
    [20,-56],[29,-46],[43,-46],[47,-32],[60,-28],[62,-12],[69,-8],[66,11],
    [61,14],[57,33],[43,36],[40,48],[20,52],[9,58],[-23,58],[-34,54],[-52,53],[-54,40],[-65,32],[-63,15]
  ];
  let breachBackdrop;

  function breachOpening(ctx,time,age) {
    if (!breachBackdrop) {
      breachBackdrop=document.createElement("canvas");
      breachBackdrop.width=384;
      breachBackdrop.height=216;
      const ink=breachBackdrop.getContext("2d");
      ink.imageSmoothingEnabled=false;
      drawWorld(ink,"chase",time,time*SPEED,0,true);
    }
    const [cx,cy]=breachCenter;
    const spread=.24+.76*smooth(age/.128);
    const outer=breachOutline.map(([x,y])=>[cx+x*spread,cy+y*spread]);
    const inner=outer.map(([x,y])=>[cx+(x-cx)*.865-4*spread,cy+(y-cy)*.901-4*spread]);
    const rim=[...outer,outer[0]];
    const fracture=1-smooth(age/.145);
    if(fracture>0) {
      ctx.save();
      ctx.globalAlpha*=fracture;
      crack(ctx,cx,cy,1.52,false);
      ctx.restore();
    }
    shape(ctx,"#291b26",outer);
    for(let i=0;i<outer.length;i++) {
      const next=(i+1)%outer.length;
      const side=outer[i][0]+outer[next][0]>cx*2;
      shape(ctx,side ? ["#8b4e3b","#684035","#ae694c"][i%3] : ["#4c2b2c","#38242a","#593234"][i%3],
        [outer[i],outer[next],inner[next],inner[i]]);
    }
    ctx.save();
    ctx.beginPath();
    inner.forEach(([x,y],i)=>i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(breachBackdrop,72,37,144,131);
    ctx.restore();
    stroke(ctx,"#45262a",2,[...inner,inner[0]]);
    stroke(ctx,"#bd7951",1,rim);
    return inner;
  }

  function fallingBricks(ctx,age,foreground) {
    const [cx,cy]=breachCenter;
    for(let i=0;i<27;i++) {
      if((i%3===0)!==foreground) continue;
      const spin=hash(i*139+3)-.5;
      const seed=i*59+37;
      const [edgeX,edgeY]=breachOutline[i%breachOutline.length];
      const step=Math.max(0,age-hash(seed)*.035);
      const side=Math.sign(edgeX || 1);
      const x=cx+edgeX*.44+side*(28+hash(seed*37)*155)*step;
      const floor=163+hash(seed*107)*43;
      const flight=cy+edgeY*.42-(15+hash(seed*111)*175)*step+(546+hash(seed*73)*485)*step*step;
      const y=Math.min(floor,flight);
      const size=(4+hash(seed*13)*10)*(foreground ? 1+.93*step : .80+.58*step);
      if(flight>=floor) shadow(ctx,x,y+2,size*.62,2,.56);
      ctx.save();
      ctx.translate(x,y);
      ctx.rotate(spin*(.9+Math.min(step,.34)*11));
      const w=size*.56,h=size*.33,d=size*.25;
      shape(ctx,"#a66145",[[-w,-h],[-w+d,-h-d],[w+d,-h-d],[w,-h]]);
      shape(ctx,i%3 ? "#944530" : "#ac573c",[[-w,-h],[w,-h],[w,h],[-w,h]]);
      material(ctx,7,-w,-h,w*2,h*2,.41,seed);
      shape(ctx,"#572d31",[[w,-h],[w+d,-h-d],[w+d,h-d],[w,h]]);
      stroke(ctx,"#db976d",.75,[[-w+d,-h-d],[w+d,-h-d],[w,-h]]);
      ctx.restore();
    }
  }

  function breachBlast(ctx, age, reducedMotion) {
    if (age >= .94) return;
    const [x, y] = breachCenter;
    const wave = 1 - Math.exp(-age * 8);
    fireHalo(ctx, x, y + 11, 33 + 146 * wave, .82 * (1 - smooth(age / .43)));
    window.Level3BlastSprite.draw(ctx, x, y + 27, age);
    ctx.save();
    ctx.globalAlpha *= (reducedMotion ? .15 : .43) * (1 - smooth(age / .125));
    ctx.fillStyle = "#ffd1a0";
    ctx.fillRect(0, 0, 384, 216);
    ctx.restore();
    ctx.save();
    ctx.globalAlpha *= 1 - smooth(age / .94);
    for (let i = 0; i < 31; i++) {
      const seed = i * 67 + 41;
      const angle = hash(seed) * Math.PI * 2;
      const distance = (31 + hash(seed * 23) * 157) * wave;
      const px = x + Math.cos(angle) * distance;
      const py = y + Math.sin(angle) * distance * .62 + age * age * 45;
      const length = (2 + 11 * hash(seed * 19)) * (1 - .7 * wave);
      stroke(ctx, ["#fff6b8", "#ffb95f", "#e9633b", "#9f3f35"][i % 4], i % 4 === 0 ? 2 : 1,
        [[Math.round(px), Math.round(py)], [Math.round(px - Math.cos(angle) * length), Math.round(py - Math.sin(angle) * length)]]);
    }
    ctx.restore();
  }

  function drawArenaBreach(ctx,time,{wallBreak,wallLand},missed,fatal) {
    const age=time-wallBreak;
    const travel=clamp(age/(wallLand-wallBreak));
    const impact=1-smooth(age/.47);
    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const towardRing = fatal ? 0 : smooth((time - wallLand - (missed ? .26 : .09)) / 1.30);
    ctx.save();
    if(!reducedMotion) {
      const x = Math.round((6.3 * Math.sin(age * 76) + 1.6 * Math.sin(age * 129)) * impact - 11 * towardRing);
      const y = Math.round((6.9 * Math.cos(age * 94) + 1.1 * Math.sin(age * 57)) * impact);
      const zoom = 1 + .085 * impact + .067 * towardRing;
      ctx.translate(192 + x,108 + y);
      ctx.scale(zoom,zoom);
      ctx.translate(-192,-108);
    }
    window.Level3BoxingView.drawEntranceRoom(ctx);
    const opening=breachOpening(ctx,wallBreak,age);
    fallingBricks(ctx,age,false);
    dust(ctx,145,151,age*1.65,1.25,["#805047","#bb8868","#eec49a"]);
    breachBlast(ctx, age, reducedMotion);
    const x=150+(missed ? 28 : 47)*travel + 50 * towardRing;
    const floor=186+(missed ? 9 : 0);
    const y=missed ? 128+(floor-128)*smooth(travel) : 126+(floor-126)*travel-42*Math.sin(Math.PI*travel);
    const airborne=travel<1;
    shadow(ctx,x,floor+1,14+4*travel,3.8,.39+.26*travel);
    ctx.save();
    if (age<.045) {
      ctx.beginPath();
      opening.forEach(([px,py],i)=>i ? ctx.lineTo(px,py) : ctx.moveTo(px,py));
      ctx.closePath();
      ctx.clip();
    }
    if (fatal) {
      ctx.translate(x,y-2);
      ctx.rotate(-.8*smooth((travel-.35)/.65));
      ctx.translate(-x,-y+2);
    }
    const pose=missed && (fatal || airborne) ? 'fall' : airborne ? 'jump'
      : time<wallLand+.038 ? 'surf' : towardRing > 0 && towardRing < 1 ? 'run' : 'stand';
    if (airborne && !missed) {
      ctx.translate(x,y);
      ctx.rotate(-.13*(1-travel));
      ctx.translate(-x,-y);
    }
    goblin(ctx,x,y,1.04+travel*.13,"front",time,pose,missed ? .64 : .10);
    ctx.restore();
    fallingBricks(ctx,age,true);
    dust(ctx,x,floor+.5,time-wallLand,missed ? 1.08 : .79,["#765345","#ad8466","#e3bc94"]);
    ctx.restore();
  }

  function draw(ctx, frame) {
    const { section }=frame;
    const fatal=frame.recovery?.fatal ?? false;
    const time=fatal ? Math.min(frame.time,frame.recovery.at+.36) : frame.time;
    const id=section.id;
    const p=clamp((time-section.start)/(section.end-section.start));
    const event=frame.event ?? frame.current;
    const events=frame.events ?? (event?[event]:[]);
    const outcome=ev=>frame.results?.[ev.id] ?? (event?.id===ev.id?frame.outcome:null)
      ?? (frame.mode==="watch" && time>=ev.start ? "success" : null);
    const stage = name => events.find(ev=>ev.id===name);
    const mineBeams=id==="mine" ? events.filter(ev=>ev.beam) : [];
    const centreStrike=stage("guard-hammer");
    const beat = ev => ev.hit ?? (ev.start+ev.end)*.5;
    const motion=ev=>time-beat(ev);
    const zAt=ev=>FOOT-motion(ev)*SPEED;
    const visual=(ev,before=.57,after=.44)=>Math.sin(Math.PI*clamp((motion(ev)+before)/(before+after)));
    const inputEase=ev=>frame.inputs?.[ev.id] === undefined ? 1 : smooth((time-frame.inputs[ev.id])/.105);
    const {moments,mineEntrance,fogGate,fogTraversal}=window.Level3Chart;
    const inTunnel=id==="mine" || id==="guard" || id==="turn";
    const camera=0;
    const swamp=id==="rot" || id==="platform";
    const pursuing=(id==="platform" || id==="chase" || id==="wall") && time>=moments.flowerFlip;
    const front=pursuing;
    const lens=inTunnel ? Math.max(mineLens(time),smooth((time-moments.fogGateStart+.27)/.98))
      : id==="fire" || swamp || front ? 1
      : id==="rock" ? smooth((time-35.84)/1.32)
      : 0;
    const fireArrival=id==="fire" ? smooth((time-(frame.sectionEnteredAt ?? fireStart))/.48) : 1;
    const spacedChecker=frame.checkerJumps;
    const steps=id==="turn" || fireArrival<1 ? checkerSteps.map(ev=>{
      const pose=stepPlatformPose(time,ev);
      const tile=spacedChecker ? checkerTile(ev) : null;
      const platform=tile?.platform ?? ev.platform;
      const front=tile ? FOOT+(tile.front-time)*SPEED : zAt(ev)-pose.front;
      return {ev,pose,front,back:front+platform.length,platform};
    }) : [];
    const well=steps.length ? {near:steps[0].front-(spacedChecker ? checkerGap : .40),far:steps.at(-1).back+.37} : null;
    const poseLens=Math.max(lens,1-fireArrival);
    const actorAt=id==="fire" ? fireProject
      : (z,lane,height)=>project(z,lane,height,camera,poseLens);
    const corner=id==="guard" || id==="turn" || fireArrival<1
      ? mineCorner((time-turnStart)*SPEED,fogTraversal(turnStart).travelTime*SPEED,well) : null;
    const entrance=id==="mine" && time<moments.mineRunFull ? mineEntrance(time) : null;
    const passage=inTunnel ? fogTraversal(time) : null;
    const fogAge=time-moments.fogGateCrossing;
    const fogDepth=FOOT+(moments.fogGateCrossing-(passage?.travelTime ?? time))*SPEED;
    const exit=inTunnel && time>=moments.fogReveal && fogDepth>-.25 ? fogGate(time) : null;
    ctx.save();
    ctx.imageSmoothingEnabled=false;
    const floorStrike=mineBeams.find(({beam})=>time>=beam.impact && time<beam.impact+.16);
    const logShake=floorStrike ? 1-smooth((time-floorStrike.beam.impact)/.16) : 0;
    const hammerAge=centreStrike ? time-centreStrike.hit : -1;
    const sideStrike=stage("guard-side");
    const dashCue=events.find(ev=>ev.quickDodge && time>=ev.start && time<ev.hit+.46);
    const dashPress=dashCue && frame.inputs?.[dashCue.id];
    const dodge=dashCue && (dashPress!==undefined || frame.mode==="watch")
      ? guardDash(time,dashCue.hit,dashPress) : null;
    const hammerShake=hammerAge>=0 ? .9*(1-smooth(hammerAge/.19)) : 0;
    const veilImpact=id==="fire" ? .64*(1-smooth((time-fireStart)/.17)) : 0;
    const kickImpact=id==="fire" && time>=pyroKick ? .93*(1-smooth((time-pyroKick)/.16)) : 0;
    const waterImpact=id==="water" ? .70*(1-smooth((time-waterStart)/.20)) : 0;
    const rollHit=stage("guard-roll")?.rolling.victim ?? Infinity;
    const rollAge=time-rollHit;
    const rollShake=rollAge>=0 ? 1.24*(1-smooth(rollAge/.23)) : 0;
    const bloomScene=id==="platform" ? swampBloomPose(time) : null;
    const bloomImpact=bloomScene?.age>=0 ? 1.10*(1-smooth(bloomScene.age/.22)) : 0;
    const spitImpact=bloomScene?.burstAge>=0 ? 1.23*(1-smooth(bloomScene.burstAge/.25)) : 0;
    const shake=Math.max(entrance?.shake ?? 0,exit?.shake ?? 0,logShake,hammerShake,veilImpact,kickImpact,waterImpact,rollShake,bloomImpact,spitImpact);
    if (shake && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      const zoom=1+.036*shake;
      const jitterX=Math.round(2.1*shake*Math.sin(time*47));
      const jitterY=Math.round(2.8*shake*Math.sin(time*71+.6));
      ctx.fillStyle="#140e12";
      ctx.fillRect(0,0,384,216);
      ctx.translate(192+jitterX,108+jitterY);
      ctx.scale(zoom,zoom);
      ctx.translate(-192,-108);
    }
    if(fatal) {
      const drop=smooth((frame.time-frame.recovery.at-.18)/.56);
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
    if((id==="chase" || id==="wall") && time>=moments.wallBreak) {
      drawArenaBreach(ctx,time,moments,frame.results?.wall==="miss",fatal);
      ctx.restore();
      return;
    }
    const strideTime=entrance?.travelTime ?? passage?.travelTime ?? bloomScene?.travelTime ?? time;
    const travel=id==="fire" ? fireTravel(time) : (inTunnel ? corner?.travel : null) ?? strideTime*SPEED;
    const onRiver=id==="water" || id==="rock";
    let gap=null;
    if (inTunnel) {
      const horizon=mineHorizon(lens);
      for (const obstacle of events) {
        if (!obstacle.recoverFor) continue;
        const near=FOOT+(obstacle.end-time)*SPEED;
        const far=near+obstacle.width;
        if (near<horizon && far>-.1) {
          gap={near,far};
          break;
        }
      }
    }
    const arrowPorts=[];
    let flamePort;
    if (inTunnel) {
      for (const event of events) {
        const flame=event.wallFlame;
        if (!event.arrowSide && !flame) continue;
        const age=time-event.hit;
        const z=FOOT+((flame ? event.end : event.hit)-time)*SPEED;
        const reveal=smooth((25-z)/7);
        if (z< -1.5 || reveal<=0) continue;
        const side=event.arrowSide ?? 1;
        const height=flame?.height ?? ARROW_HEIGHT;
        const lane=mineWallLane(z,travel,side,height)-side*(flame ? .21 : .14);
        if (flame) {
          const jet=guardFlamePressure(time,event);
          const signal=jet;
          flamePort={z,lane,height,reveal,signal,jet,age,event,flame};
          arrowPorts.push(flamePort);
        } else {
          const signal=age<0 ? smooth((age+.77)/.59)*(.68+.32*smooth((age+.20)/.16))
            : 1-smooth(age/.18);
          arrowPorts.push({z,lane,height,reveal,signal,age,event});
        }
      }
    }
    const redFloorStart=moments.fogGateCrossing*SPEED+FOOT+3.0;
    if(id==="fire") {
      gap={near:FOOT+fireTravel(bloodAbyss)-travel,far:Infinity};
      if(time>=pyroKick && !fatal) {
        const waitingForWater=frame.recovery?.fireReturn && !frame.recovery.fireReturn.deck;
        pyroDescent(ctx,time,travel,lens,frame.results?.pyro==="success" || frame.pyroRecovered || frame.mode==="watch",!waitingForWater);
        ctx.restore();
        return;
      }
    }
    if (onRiver) {
      gap={near:zAt(waterfallCue),far:FOOT+(waterfallCue.landAt-time)*SPEED};
    }
    if(id==="platform" && !pursuing) {
      const near=zAt(swampTrench), far=near+swampTrench.trench;
      if (near<mineRidge(0) && far>-.18) gap={near,far};
    }
    drawWorld(ctx,id,time,travel,camera,front,Infinity,lens,gap,arrowPorts,redFloorStart,inTunnel ? corner : null);
    if (id==="water" && time<surfLaunch && !fatal) {
      pyroWaterEntry(ctx,time,camera,frame.results?.pyro==="success" || frame.pyroRecovered || frame.mode==="watch");
      ctx.restore();
      return;
    }
    if (fireArrival<1) {
      if (!checkerExitLayer) {
        const canvas=document.createElement("canvas");
        canvas.width=384;
        canvas.height=216;
        checkerExitLayer=canvas.getContext("2d");
      }
      drawWorld(checkerExitLayer,"turn",time,corner.travel,0,false,Infinity,1,null,[],Infinity,corner);
      drawCheckerSteps(checkerExitLayer,steps,corner,time,outcome,frame.collected,!spacedChecker);
      drawMineLighting(checkerExitLayer,corner.travel,0,1,.56,[],192,176,0,time,null,[],[],null,corner);
      fireGlow(checkerExitLayer,corner,time,.66);
      ctx.save();
      ctx.globalAlpha*=1-fireArrival;
      ctx.drawImage(checkerExitLayer.canvas,0,0);
      ctx.restore();
    }
    if (id==="turn") bloodVeil(ctx,corner,time,frame.jumpAt);
    const flameAhead=flamePort && flamePort.z>FOOT+.54;
    if (flameAhead) drawWallFlame(ctx,flamePort,time,camera,lens);
    const distantFog=exit ? {z:fogDepth+1.6,opacity:smooth((time-moments.fogReveal)/.86)} : null;
    if (distantFog) mineFog(ctx,distantFog,camera,lens,time);
    const gateDepth=entrance ? 3.05-entrance.distance*SPEED : fogDepth;
    const door=entrance ? {...entrance,opensAt:moments.mineDoorStart,stopsAt:moments.mineDoorOpen} : exit;
    const entryLamps=door && gateDepth<27 ? mineEntranceLamps(gateDepth,camera,lens) : [];
    if (exit) {
      const visibility=.62*smooth((27-gateDepth)/6);
      for (const lamp of entryLamps) lamp.strength*=visibility;
    }
    if (door && gateDepth>=0 && gateDepth<27) {
      drawMineDoor(ctx,gateDepth,door,time,camera,lens,entryLamps);
      if (exit) {
        const [x,y,s]=project(gateDepth-.42,0,9,camera,lens);
        fog(ctx,x,y,139*s,27*s,distantFog.opacity*(.43+.64*exit.open),time+.4);
      }
    }

    const [charX,charY,charScale]=corner && inTunnel ? corner.at(FOOT,0,0) : actorAt(FOOT,0,0);
    let vertical=0;
    let platformRun;
    let skullRun;
    let waterSupport;
    let riverMove;
    let swampMove;
    let swampLean=0;
    let swampPlatformMove;
    let trenchLandAge=-1;
    let surfRaft;
    let lateral=0;
    let move=entrance && entrance.pace<.035 ? "stand" : "run";
    let power=0;
    let flip=0;
    const heartsLost=ev=>outcome(ev)==="miss";
    for (const ev of events) {
      const age=motion(ev);
      if(age<-.42 || age>.68) continue;
      const result=outcome(ev);
      if(result==="success") {
        if (ev.skull || ev.river || ev.blade || ev.trench) continue;
        if (ev.platform || ev.quickDodge || ev.action==="run-under" || ((ev.spikes || ev.jumpClearance !== undefined) && frame.mode!=="watch")) continue;
        let strength=visual(ev,.32,.55)*inputEase(ev);
        let turn=clamp((age+.32)/.87);
        if (ev.spikes || ev.arrowSide) {
          turn=ev.arrowSide ? clamp((age+.06)/.32) : clamp((age+.14)/.34);
          strength=Math.sin(Math.PI*turn);
        }
        if (ev.beam) {
          const crest=ev.end;
          const lift=Math.max(beat(ev)-.36,frame.inputs?.[ev.id] ?? ev.start);
          strength=(time<crest ? smooth((time-lift)/(crest-lift)) : 1-smooth((time-crest)/.34))*inputEase(ev);
          turn=clamp((time-lift)/(crest+.34-lift));
        }
        const dash=ev.action==="dash";
        if(dash) lateral=Math.max(lateral,39*strength);
        if(!dash) vertical=Math.max(vertical,(ev.id==="gap"||ev.recoverFor?47:35)*strength);
        if(dash && strength>Math.max(.09,power)) move="dash";
        if(!dash && strength>Math.max(.09,power)) {
          move="jump";
          flip=frame.inputs?.[ev.id] === undefined ? turn : frame.jumpRotation ?? turn;
        }
        power=Math.max(power,strength);
      }
    }
    if (dodge?.offset>0) {
      lateral=dodge.offset;
      move="dash";
      power=.55+.45*dodge.speed;
      vertical=Math.max(vertical,dodge.speed*4);
    }
    if (swamp || pursuing) {
      const inputs=frame.inputs ?? {};
      for (const cue of events) {
        if (cue.deck || !(cue.blade || cue.trench)) continue;
        const press=inputs[cue.id] ?? (frame.mode==="watch" ? cue.hit-.19 : Infinity);
        const evade=swampEvade(time,cue,press,swampEvadeLead(cue,press,events,inputs,frame.mode==="watch"));
        if (!evade) continue;
        swampMove=evade;
        lateral=charX-actorAt(FOOT,evade.lane,0)[0];
        if (cue.side) {
          swampLean=cue.side;
        }
        const [,ground]=actorAt(FOOT,evade.lane,0);
        vertical=ground-actorAt(FOOT,evade.lane,evade.height)[1];
        move=evade.airborne ? "jump" : "dash";
        flip=evade.progress;
        power=evade.power;
      }
      if (id==="platform") {
        trenchLandAge=time-swampTrench.hit-swampTrench.trench/SPEED;
        if (time>=swampTrench.hit && trenchLandAge<0 && outcome(swampTrench)==="skipped") {
          const phase=(time-swampTrench.hit)*SPEED/swampTrench.trench;
          vertical=-31*Math.sin(Math.PI*phase);
          move="fall";
          power=.63;
        }
      }
    }
    let nearLog;
    let guardHammer;
    let crushedGuard,burningGuard;
    const nearSpikes=[];
    const trapLights=[];
    if(id==="mine") {
      for (const obstacle of mineBeams.toReversed()) {
        const travelToContact=FOOT+(obstacle.end-time)*SPEED;
        if (travelToContact< -4 || travelToContact>27) continue;
        const pose=window.Level3Chart.mineLogMotion(time,obstacle);
        const shot={...pose,beam:obstacle.beam,z:travelToContact+pose.lead,mountZ:travelToContact+pose.anchorLead,
          strikeZ:travelToContact+pose.impactLead};
        logMounts(ctx,shot,time,camera,lens);
        logImpactDust(ctx,shot,camera,lens);
        if (shot.z>FOOT+.02) log(ctx,shot,camera,lens,time);
        else if (shot.z>=-1.86) nearLog=shot;
      }
      for (const ev of events.toReversed()) {
        if (!ev.spikes) continue;
        const ceiling=ev.spikes==="ceiling";
        const z=FOOT+((ceiling ? ev.hit : ev.end)-time)*SPEED;
        if (z< -1.02 || z>20) continue;
        const age=time-ev.hit;
        const amount=age<0 ? .14*smooth((age+.77)/.49)+.86*smooth((age+.105)/.105)
          : 1-smooth((age-.098)/.17);
        if (z>0 && z<14.5) trapLights.push({z,height:ceiling ? 155-49*amount : 0,amount});
        if (z>FOOT) spikeRow(ctx,z,camera,amount,lens,ceiling,age);
        else nearSpikes.push({z,amount,ceiling,age});
      }
    }
    if(id==="guard") {
      const approach=smooth((time-section.start-.38)/.88);
      const wallFire=stage("guard-flame");
      const {burn,targetLane}=wallFire.wallFlame;
      const logBeat=stage("guard-roll");
      const sideAge=motion(sideStrike);
      const hammer=hammerPose(time,centreStrike.hit);
      const sideWind=smooth((sideAge+.60)/.31)*(1-smooth(sideAge/.24));
      const sideHit=smooth((sideAge+.153)/.153)*(1-smooth(sideAge/.19));
      const sidestep=smooth((time-centreStrike.end-.105)/.43);
      const lane=targetLane*sidestep-.42*sideHit;
      const brace=smooth((sideAge-.31)/.41);
      const z=FOOT+1.66-1.60*sidestep+16.7*(1-approach)-.54*hammer.drop+.50*brace;
      const [x,y,s]=project(z,lane,0,camera,lens);
      const scale=s*(1.60-.23*sidestep);
      const strikeZ=Math.max(-.35,zAt(centreStrike));
      const telegraph=smooth((hammerAge+.49)/.20)*(1-smooth((hammerAge+.021)/.021));
      const sideWarning=smooth((sideAge+.53)/.22)*(1-smooth((sideAge+.021)/.021));
      const heat=Math.max(.98*smooth((hammerAge+.56)/.24)*(1-smooth((hammerAge+.115)/.15)),
        .78*sideWind*(1-smooth((sideAge+.105)/.15)));
      if (telegraph>0) hammerTarget(ctx,strikeZ,camera,lens,telegraph);
      if (sideWarning>0) hammerTarget(ctx,zAt(sideStrike),camera,lens,sideWarning*.92);
      const reveal=smooth((time-moments.fogThins+.055)/.37);
      if (hammerAge<.32 && reveal>.15) trapLights.push({z,height:51,amount:reveal});
      const targets={
        centre:project(strikeZ,0,9,camera,lens),
        high:project(FOOT,0,35,camera,lens)
      };
      const local=([ax,ay])=>[(ax-x)/scale,(ay-y)/scale];
      if (time<burn) {
        ctx.save();
        clipMineRidge(ctx,z,camera,lens,lane-.69,lane+.69);
        ctx.globalAlpha=reveal;
        shadow(ctx,x,y,36*s,5.5*s,.68);
        guardHammer=drawGuard(ctx,x,y,scale,time,{...hammer,sideWind,sideHit,heat,
          centre:local(targets.centre),highStrike:local(targets.high),
          frontWeapon:hammer.drop>.62 || sideHit>.68});
        ctx.restore();
      } else {
        const burnPose=guardBurnPose(time-burn);
        if (!burnPose.ended) {
          const stagger=smooth(burnPose.age/.27);
          const settle=smooth(burnPose.crumbleAge/.53);
          const shoulder=smooth((burnPose.age-.25)/.43);
          const [bx,by,bs]=project(z+.32*stagger+.84*settle,lane+.12*stagger+.28*shoulder,0,camera,lens);
          shadow(ctx,bx,by,(36-13*settle)*bs,5.5*bs,.68*(1-settle));
          burningGuard=[bx,by,bs*1.37,time,burnPose];
          drawBurningGuard(ctx,...burningGuard,false);
        }
      }

      if (hammerAge>=0 && hammerAge<.31) {
        const [sx,sy,ss]=project(strikeZ,0,0,camera,lens);
        crack(ctx,sx,sy-2,smooth(hammerAge/.11),true);
        hammerShockwave(ctx,strikeZ,camera,lens,clamp(hammerAge/(centreStrike.end-centreStrike.hit)));
        dust(ctx,sx,sy,hammerAge,ss*1.07,["#784238","#c49569","#f3bb76"]);
      }
      if (sideAge>=-.08 && sideAge<.19) {
        const [sx,sy,ss]=targets.high;
        arc(ctx,sx,sy,ss,1-smooth(Math.abs(sideAge)/.19),true);
      }

      const rolling=logBeat.rolling;
      const roll=guardRollMotion(time,logBeat);
      const travelToContact=FOOT+(logBeat.end-time)*SPEED;
      const victimZ=travelToContact+rolling.victimLead;
      const impactAge=time-rolling.victim;
      const shot={...roll,beam:rolling,rolling:true,z:travelToContact+roll.lead,
        mountZ:travelToContact+roll.anchorLead,strikeZ:travelToContact+roll.impactLead};
      if (time>wallFire.hit+.08) {
        ctx.save();
        ctx.globalAlpha*=smooth((turnStart-time)/.23);
        logMounts(ctx,shot,time,camera,lens);
        ctx.restore();
        logImpactDust(ctx,shot,camera,lens);
        rollingWake(ctx,shot,camera,lens);
      }
      if (time>wallFire.wallFlame.off && impactAge<.12) {
        const [gx,gy,gs]=project(victimZ-Math.max(0,impactAge)*5,0,0,camera,lens);
        ctx.save();
        clipMineRidge(ctx,victimZ,camera,lens,-.73,.73);
        ctx.globalAlpha*=smooth((time-wallFire.wallFlame.off)/.42);
        shadow(ctx,gx,gy,35*gs,4*gs,.64);
        if (impactAge<0) drawGuard(ctx,gx,gy,gs*1.65,time*.83,{raise:0,drop:0,recover:0,centre:[0,0]});
        else drawRollingHit(ctx,gx,gy,gs*1.65,time*.83,impactAge);
        ctx.restore();
      }
      if (impactAge>=0 && impactAge<.71) {
        crushedGuard=[impactAge,victimZ,shot.z-.55,(z,lane,height)=>project(z,lane,height,camera,lens)];
        drawRollingDebris(ctx,...crushedGuard,false);
      }
      if (time>wallFire.hit+.08) {
        if (shot.z>FOOT+.02) log(ctx,shot,camera,lens,time);
        else if (shot.z>=-1.86) nearLog=shot;
      }
    }
    if(id==="turn") {
      const tv=corner.joint+6.6;
      const tvDepth=corner.depth(tv,-1.76);
      const tvReveal=smooth((corner.yaw-.83)/.31)*smooth((tvDepth-.3)/.65);
      if(tvReveal>0 && tv<20) {
        ctx.save();
        ctx.globalAlpha*=tvReveal;
        television(ctx,tv,corner,time);
        ctx.restore();
      }
      platformRun=frame.checker ?? stepRoute(time,checkerSteps,frame.inputs ?? {},frame.results,frame.mode==="watch");
      drawCheckerSteps(ctx,steps,corner,time,outcome,frame.collected,!frame.checker);
    }
    if(id==="fire") {
      drawCaster(ctx,time,fireArrival,gap);
      for(let i=skullAttacks.length-1;i>=0;i--) {
        const skull=skullAttacks[i];
        if(time<skull.skull.release) continue;
        drawSkullShot(ctx,time,skull,Boolean(frame.fire));
        drawSkullDeck(ctx,time,skull,outcome(skull)==="miss",Boolean(frame.fire),skullAttacks[i+1]);
      }
      skullRun=frame.fire;
      if(!skullRun && time>=skullAttacks[0].inputStart) {
        skullRun=skullRoute(time,skullAttacks,frame.inputs ?? {},frame.results,frame.mode==="watch");
      }
      if(fireArrival<1) bloodVeil(ctx,corner,time,frame.jumpAt);
      veilPaintOnRoad(ctx,time,camera,lens,frame.jumpAt);
    }
    if(onRiver) {
      const cue=id==="water" ? waterHeartCue : waterfallCue;
      const press=frame.inputs?.[cue.id] ?? (frame.mode==="watch" ? riverWatchInput(cue) : Infinity);
      riverMove=riverJump(time,cue,press);
      const age=time-waterfallCue.hit;
      if(age<0) {
        const waterline=actorAt(FOOT+.06,0,0)[1];
        wake(ctx,charX,charY+7,time,1,waterline);
        surfRaft=waterRaft(surfDepth(time),camera,time,0,lens);
        pyromancerSkeleton(ctx,surfRaft.x,surfRaft.y,surfRaft.s,surfRaft.angle);
        waterSupport=raftFoot(surfRaft);
        move="surf";
      } else if(age<.58) {
        const drop=smooth(age/.56);
        const rig=waterRaft(FOOT+Math.min(.62,age*2.9),camera,time,0,lens);
        ctx.save();
        ctx.globalAlpha*=1-smooth((age-.33)/.25);
        pyromancerSkeleton(ctx,rig.x-5*drop,rig.y+81*drop,rig.s*(1-.15*drop),rig.angle+.92*drop);
        wake(ctx,rig.x,rig.y+drop*68,time,.82*(1-drop));
        ctx.restore();
      }
      if (id==="water") {
        const heartDepth=FOOT+(waterHeartCue.rewardAt-time)*SPEED;
        const pickupAge=time-(frame.collected?.[waterHeartCue.id] ?? Infinity);
        if(heartDepth>-.58 && pickupAge<0) {
          ctx.save();
          ctx.globalAlpha*=smooth((heartDepth+.58)/.54);
          heart(ctx,heartDepth,camera,time,true,actorAt,waterHeartBase);
          ctx.restore();
        }
      }
      if (riverMove) {
        const ground=actorAt(FOOT,riverMove.lane,0);
        if(id==="water" && waterSupport) {
          const release=smooth(Math.min(time-press,cue.landAt-time)/.085);
          waterSupport=ground.map((at,index)=>waterSupport[index]+(at-waterSupport[index])*release);
        } else waterSupport=ground;
        vertical=ground[1]-actorAt(FOOT,riverMove.lane,riverMove.height)[1];
        move="jump";
        power=riverMove.power;
        flip=riverMove.progress;
      } else if (age>=0 && time<waterfallCue.landAt) {
        // The fall starts at the lip. Core applies the hit on the next beat.
        move="fall";
        vertical=-26*smooth(age/.19)*(1-smooth((age-.19)/.39));
        power=.65;
      }
    }
    if(id==="rot" || id==="platform" || id==="chase" || id==="wall") {
      const high=stage("warrior-platform");
      if(id==="platform" && !pursuing) {
        if(high) {
          const press=frame.inputs?.[high.id] ?? (frame.mode==="watch" ? high.hit-.24 : Infinity);
          swampPlatformMove=swampDeck(time,high,press);
          boxPlatform(ctx,FOOT+swampPlatformMove.near,FOOT+swampPlatformMove.far,0,high.deck.halfWidth,high.deck.height,camera,lens);
          if (swampPlatformMove.lift>0) vertical=charY-actorAt(FOOT,0,swampPlatformMove.lift)[1];
          if (swampPlatformMove.air) {
            move="jump";
            power=swampPlatformMove.power;
            flip=swampPlatformMove.progress;
          }
        }
      }
      if (swamp && !pursuing) {
        const blade=swampCues.findLast(cue=>cue.start<=time) ?? swampCues[0];
        const pose=swampBlade(time,blade);
        const bloom=bloomScene ?? swampBloomPose(time);
        const depart=smooth((time-44.94)/1.39);
        const retreat=4.65+9.1*smooth((39.41-time)/.99)+depart*2.8;
        const side=blade.blade==="counter" ? -1 : 1;
        const flick=pose.cutting ? .64*side*Math.sin((pose.index+.5)*2.4)*(1-smooth((pose.strokeAge+.022)/.10)) : 0;
        const align=smooth((bloom.push-.26)/.74);
        const depth=retreat-2.60*pose.advance+(FOOT+bloom.z-retreat)*align;
        const lane=(side*(.70-.22*pose.advance)+flick)*(1-align);
        const deckLift=swampPlatformMove ? high.deck.height*smooth((depth-FOOT-swampPlatformMove.near)/.66)
          *(1-smooth((depth-FOOT-swampPlatformMove.far)/.74)) : 0;
        const lift=bloom.flight ? bloom.height : deckLift+(blade.blade==="storm" ? 16*pose.advance : 0);
        const [x,y,s]=actorAt(depth,lane,lift);
        swampWarning(ctx,blade,pose,actorAt);
        if (bloom.age<.055) {
          const arrival=id==="rot" ? smooth((time-section.start)/.42) : 1;
          ctx.save();
          ctx.globalAlpha*=arrival*(1-smooth(bloom.age/.055));
          const groundY=actorAt(depth,lane,deckLift)[1];
          shadow(ctx,x,groundY,23*s,4*s,.69*(1-lift/250));
          const sprite=bloom.flight ? (bloom.drop>.02 ? 2 : 1) : pose.pose;
          if (pose.cutting || bloom.flight) {
            ctx.save();
            ctx.globalAlpha*=bloom.flight ? .28 : .38;
            swampSwordswoman(ctx,x-side*(8+13*pose.advance),y+(bloom.flight ? (bloom.drop>0 ? -18 : 19) : -4),s*1.22,sprite,time);
            ctx.restore();
          }
          ctx.translate(x,y);
          ctx.rotate(bloom.flight && bloom.drop>0 ? -.66*(1-bloom.drop) : (pose.cutting ? side*.12 : 0));
          ctx.scale(side,1);
          swampSwordswoman(ctx,0,0,s*1.22,sprite,time);
          if (!bloom.flight && sprite===1) swampBladeGlint(ctx,54*s,-96*s,s,pose.windup*.91);
          ctx.restore();
        }
        for(const attack of swampCues) swampCutStorm(ctx,attack,time-attack.hit,actorAt);
        if (bloomScene && bloom.z>=-.18) venomBloom(ctx,time,bloom,actorAt,camera,lens);
      } else if (pursuing) {
        chasingSwordswoman(ctx,time,actorAt,outcome);
      }
    }
    const onSkullCourse=skullRun && (skullRun.airborne || skullRun.onDeck || skullRun.falling || skullRun.returning || time>=bloodAbyss);
    const swampDodgeOverridesJump=swampMove && (frame.jumpAt ?? -Infinity)<=swampMove.launchAt;
    const jumpPower=onSkullCourse || onRiver || frame.checker || platformRun?.falling || swampDodgeOverridesJump || swampPlatformMove?.air ? 0 : frame.jumpPower ?? 0;
    if (jumpPower>0) vertical=Math.max(vertical,(swampPlatformMove?.ride ? vertical : 0)+jumpPower*35);
    if (jumpPower>.08 && (move==="stand" || move==="run" || move==="surf" || move==="jump" || swampMove && move==="dash")) {
      move="jump";
      power=Math.max(power,jumpPower);
      flip=frame.jumpRotation ?? 0;
    }
    if (wall && swampMove && swampMove.launchAt >= wall.inputStart) {
      const progress=smooth((time-swampMove.launchAt)/(moments.wallBreak-swampMove.launchAt));
      lateral=32*progress;
      vertical=Math.max(vertical,50*progress);
      move="jump";
      power=.43-.30*progress;
      flip=progress*.15;
    }
    if (platformRun?.falling) {
      move="fall";
      power=.25+.65*smooth(platformRun.fallAge/.24);
      vertical=0;
    } else if (platformRun?.returning) {
      move="fall";
      power=.24+.50*platformRun.progress;
      vertical=0;
    } else if (platformRun?.airborne) {
      move="jump";
      power=Math.sin(Math.PI*platformRun.progress);
      flip=platformRun.progress;
      vertical=0;
    } else if (platformRun?.footing>0 && (jumpPower<=.08 || frame.jumpAt===platformRun.press || frame.jumpAt===platformRun.queuedPress)) {
      move="run";
      vertical=0;
    }
    let skullFoot;
    if(onSkullCourse) {
      const depth=FOOT+skullRun.offset;
      skullFoot=actorAt(depth,skullRun.lane,skullRun.height);
      vertical=actorAt(depth,skullRun.lane,0)[1]-skullFoot[1];
      lateral=skullRun.finishing ? -17*smooth(skullRun.progress) : 0;
      move=skullRun.airborne ? "jump" : skullRun.onDeck ? "run" : "fall";
      power=skullRun.returning ? .54*(1-skullRun.progress) : skullRun.falling ? .24+.69*smooth(skullRun.fallAge/.24)
        : skullRun.finishing ? .07 : Math.sin(Math.PI*(skullRun.progress ?? 0));
      flip=skullRun.progress ?? 0;
    }
    const onFlower=bloomScene?.jumping && !frame.recovery;
    if (onFlower) {
      const depth=FOOT+bloomScene.heroDepth;
      vertical=actorAt(depth,0,0)[1]-actorAt(depth,0,bloomScene.heroHeight)[1];
      move="jump";
      power=pursuing ? .67 : .5;
    }
    const jumpDepth=onSkullCourse ? skullRun.offset : onFlower ? bloomScene.heroDepth
      : platformRun?.returning ? platformRun.offset
      : move==="jump" && !platformRun?.airborne && !swampMove ? .62*power*(front ? -1 : 1) : 0;
    const footDepth=FOOT+jumpDepth;
    const deck=platformRun && steps.find(({platform,front,back})=>footDepth>=front && footDepth<=back
      && Math.abs(platformRun.lane-platform.lane)<=platform.width);
    const trench=well && footDepth>well.near && footDepth<well.far;
    const groundLevel=trench ? platformWellFloor*smooth((footDepth-well.near)/.85)*smooth((well.far-footDepth)/.85) : 0;
    const cornerFeet=platformRun && (frame.checker || platformRun.falling ? platformRun.height
      : platformRun.height+groundLevel*(platformRun.airborne ? 1-platformRun.progress : 1-(platformRun.footing ?? 0)));
    const [baseX,baseY,baseScale]=onSkullCourse ? actorAt(footDepth,skullRun.lane,0)
      : platformRun ? corner.at(footDepth,platformRun.lane,cornerFeet)
      : waterSupport ?? (jumpDepth ? actorAt(FOOT+jumpDepth,0,0) : [charX,charY,charScale]);
    let x=(skullFoot?.[0] ?? baseX)-lateral;
    let y=baseY-vertical;
    const groundY=platformRun ? corner.at(footDepth,platformRun.lane,deck?.platform.height ?? groundLevel)[1] : baseY;
    const jumpLift=Math.max(0,groundY-baseY)+vertical;
    let shadowX=x,shadowY=groundY+1,shadowWidth=18-jumpLift*.13;
    const recovery=frame.recovery && (fatal || !frame.checker && !frame.recovery.fireReturn && frame.time<frame.recovery.until) ? frame.recovery : null;
    const supportDrop=platformRun?.falling ? platformRun : skullRun?.falling ? skullRun : null;
    let recoveryScale=1, reentry=0, falling=Boolean(supportDrop), hidden=supportDrop?.fallAge>.31;
    if (recovery) {
      const phase=clamp((frame.time-recovery.at)/(recovery.until-recovery.at));
      if (phase<.38) {
        const drop=phase/.38;
        move="fall";
        power=.24+.91*drop;
        recoveryScale=1-.23*drop;
        if (recovery.supportLoss && supportDrop) {
          hidden=supportDrop.fallAge>.31;
        } else if (recovery.kind==="pit") {
          x=charX+7*drop;
          y=charY+126*drop*drop;
          falling=true;
        } else {
          const offscreen=recovery.direction<0 ? -34 : 418;
          x=charX+(offscreen-charX)*(1-(1-drop)**2);
          y=charY-35*recovery.lift*(1-drop)-36*Math.sin(Math.PI*drop)+72*drop**2;
          power*=recovery.direction<0 ? 1 : -1;
        }
        dust(ctx,charX,charY,phase*.63,.68,["#3d2831","#83604e","#b08a69"]);
      } else if (phase<.44 || fatal) {
        hidden=true;
      } else {
        falling=false;
        hidden=false;
        reentry=(phase-.44)/.56;
        x=charX-(charX+27)*(1-reentry)**2;
        const returnY=platformRun ? corner.at(FOOT,0,groundLevel)[1] : charY;
        y=60+(returnY-60)*reentry**1.56-Math.sin(Math.PI*reentry)*14;
        move=reentry>.94 ? "run" : "fall";
        power=.68*(1-reentry);
        recoveryScale=.71+.29*smooth(reentry);
        shadowX=x;
        shadowY=returnY+1;
        if (reentry>.92) dust(ctx,x,charY,(reentry-.92)*1.8,.53,["#513a35","#986950","#c2956c"]);
      }
    }
    const footing=skullRun?.onDeck || !gap || FOOT+jumpDepth<gap.near || FOOT+jumpDepth>gap.far;
    const showShadow=!bloomScene?.inside && !falling && footing && (!trench || deck && cornerFeet>=deck.ev.platform.height-.5 || cornerFeet<=groundLevel+1)
      && (!recovery || reentry>.86);
    const light=inTunnel ? mineLightAt(travel,FOOT+jumpDepth,time) : null;
    if (light?.strength>.06 && showShadow && !fatal) {
      const [tipX,tipY]=project(FOOT+jumpDepth+light.shadowDepth,light.shadowLane,0,camera,lens);
      const width=shadowWidth*.54;
      const jointX=shadowX+(tipX-shadowX)*.66;
      const jointY=shadowY+(tipY-shadowY)*.66;
      ctx.save();
      ctx.globalAlpha=.54*light.strength*clamp(1-vertical*.016);
      shape(ctx,"#110912",[[shadowX-width,shadowY],[jointX-width*.79,jointY],
        [tipX-width*.44,tipY],[tipX+width*.39,tipY-1],
        [jointX+width*.69,jointY],[shadowX+width,shadowY]]);
      ctx.restore();
    }
    if (showShadow && swampPlatformMove?.ride && !recovery) {
      const [,deckY]=actorAt(FOOT,0,swampPlatformMove.lift);
      shadow(ctx,x,deckY+1,14*baseScale,2.4*baseScale,.70);
    }
    else if (showShadow && skullRun?.onDeck && !recovery) shadow(ctx,x,y+1,13*baseScale,2.7*baseScale,.70);
    else if (showShadow && waterSupport && !recovery) {
      if (vertical<2) shadow(ctx,x,baseY,9*baseScale,1.3*baseScale,.55);
    }
    else if (showShadow) shadow(ctx,shadowX,shadowY,shadowWidth,4,clamp(.62-vertical*.009));
    if (onSkullCourse && !recovery && skullRun.landAge<.12) {
      dust(ctx,x,y,skullRun.landAge,.62,["#a03546","#e96d56","#ffc179"]);
    }
    if (swampMove?.boosted && !recovery) {
      const [burstX,burstY,s]=actorAt(FOOT,swampMove.fromLane,swampMove.fromHeight);
      airStepDust(ctx,burstX,burstY,s,time-swampMove.launchAt);
    }
    const turnLean=corner && inTunnel ? -.08*Math.sin(2*corner.yaw) : 0;
    const heroScale=(front ? 1.13 : .90)*baseScale/charScale*recoveryScale;
    const plantAge=platformRun?.footing===1 ? platformRun.landAge : skullRun?.onDeck ? skullRun.landAge
      : swampPlatformMove?.ride ? time-swampPlatformMove.landAt
      : trenchLandAge>=0 && trenchLandAge<.20 && outcome(swampTrench)==="success" ? trenchLandAge : null;
    const planted=move==="run" && plantAge!==null;
    const poseTime=planted ? (Math.PI/2+(swampPlatformMove?.ride ? plantAge/.115 : Math.min(plantAge,.20)/.10)*Math.PI)/17
      : move==="stand" ? time : strideTime;
    const heroView=front ? "front" : "back";
    let streaks;
    if (!hidden && !bloomScene?.inside) {
      ctx.save();
      if (onFlower && !pursuing) ctx.globalAlpha*=1-bloomScene.cover;
      if (skullRun?.returning) ctx.globalAlpha*=smooth(skullRun.progress/.28);
      if (skullRun?.visibility!==undefined) ctx.globalAlpha*=skullRun.visibility;
      const fallLip=well?.near ?? gap?.near;
      if (falling && fallLip>-.1) {
        const [,rimY]=well ? corner.at(fallLip,platformRun?.lane ?? 0,0) : project(fallLip,0,0,camera,lens);
        ctx.beginPath();
        ctx.rect(0,0,384,rimY+1);
        ctx.clip();
      }
      if (frame.recovery && !frame.recovery.fireReturn && !fatal && (!recovery || reentry>0) && (!frame.checker || !falling && !platformRun?.returning)
        && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
        && Math.floor((frame.time-frame.recovery.at)/.075)%2===0) ctx.globalAlpha*=.26;
      if (dodge && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
        streaks=dashAfterimages(ctx,baseX,y,heroScale,heroView,time,poseTime,dashCue.hit,dashPress,dodge);
      }
      if (turnLean) {
        ctx.translate(x,y);
        ctx.rotate(turnLean);
        ctx.translate(-x,-y);
      }
      const lean=move==="dash" && (dodge?.direction===1 || swampLean===1) ? -power : power;
      goblin(ctx,x,y,heroScale,heroView,poseTime,move,lean,flip,planted ? 0 : passage?.pace ?? 1);
      ctx.restore();
    }
    if (bloomScene && !pursuing && bloomScene.z<-.18) venomBloom(ctx,time,bloomScene,actorAt,camera,lens);
    if (bloomScene) {
      petalTurn(ctx,time,bloomScene);
      flowerSpit(ctx,bloomScene.burstAge,actorAt);
      const landAge=time-moments.flowerLand;
      if (landAge>=0 && landAge<.12) dust(ctx,charX,charY,landAge,.5,["#3f5b39","#82a963","#cad185"]);
    }
    for (const {z,amount,ceiling,age} of nearSpikes) spikeRow(ctx,z,camera,amount,lens,ceiling,age);
    if(surfRaft) {
      drawPyroSplash(ctx,surfRaft,time);
      drawRaftHeat(ctx,surfRaft,time);
    }
    const pickupAge=time-(frame.collected?.[waterHeartCue.id] ?? Infinity);
    if (id==="water" && pickupAge>=0 && pickupAge<.20) {
      const height=waterHeartBase+29+Math.sin(waterHeartCue.rewardAt*7)*4;
      const [pickupX,pickupY]=actorAt(FOOT-pickupAge*SPEED,0,height);
      ctx.save();
      ctx.globalAlpha*=1-smooth(pickupAge/.20);
      for(let i=0;i<7;i++) {
        const angle=i*2*Math.PI/7;
        const radius=7+pickupAge*72;
        ctx.fillStyle=i%2 ? "#ffd391" : "#ff8667";
        ctx.fillRect(Math.round(pickupX+Math.cos(angle)*radius),Math.round(pickupY+Math.sin(angle)*radius),2,2);
      }
      ctx.restore();
    }
    if (nearLog) log(ctx,nearLog,camera,lens,time);
    if (guardHammer?.frontWeapon) drawHammer(ctx,...guardHammer.position);
    for(const ev of events) {
      const since=motion(ev);
      if (!ev.platform && !ev.river && !ev.deck && outcome(ev)==="success" && ev.action!=="dash" && since>.21 && since<.6) dust(ctx,x,charY,since-.21,.56);
    }
    if (swampPlatformMove?.ride && !recovery && time-swampPlatformMove.landAt<.15) {
      dust(ctx,x,y,time-swampPlatformMove.landAt,.48,["#475a43","#839654","#aab568"]);
    }
    if (trenchLandAge>=0 && trenchLandAge<.20 && outcome(swampTrench)==="success") {
      dust(ctx,x,y,trenchLandAge,.67,["#475a43","#839654","#aab568"]);
    }
    const bankAge=time-waterfallCue.landAt;
    if (id==="rock" && !recovery && outcome(waterfallCue)==="success" && bankAge>=0 && bankAge<.20) {
      dust(ctx,x,y,bankAge,.72,["#465a4a","#8a9b70","#c8d191"]);
    }
    if (!recovery && platformRun?.landAge>=0 && platformRun.landAge<.22) {
      dust(ctx,shadowX,shadowY,platformRun.landAge,.62,["#726d70","#9c999b","#d4cfc5"]);
    }
    if(light) {
      const ambient=.88-.24*smooth((time-16.05)/1.20)-.08*smooth((time-moments.fogGateCrossing)/.83);
      drawMineLighting(ctx,travel,camera,lens,ambient,entryLamps,x,y,light.strength,time,gap,trapLights,arrowPorts,distantFog,corner);
    }
    if(id==="turn" && time>fireStart-.43) fireGlow(ctx,corner,time,.66*smooth((time-fireStart+.43)/.43));
    if (passage?.density>0) {
      veil(ctx,passage.density,time);
    }
    if (guardHammer) drawHammerGlow(ctx,...guardHammer.position);
    if (burningGuard) drawBurningGuard(ctx,...burningGuard,true);
    if (flamePort && !flameAhead) drawWallFlame(ctx,flamePort,time,camera,lens);
    if (crushedGuard) drawRollingDebris(ctx,...crushedGuard,true);
    if (streaks) dashStreaks(ctx,streaks);
    for (const {lane,height,age,event} of arrowPorts) {
      if (!event.arrowSide || age<0 || age>=.24) continue;
      ctx.save();
      ctx.globalAlpha*=.74;
      sideArrow(ctx,FOOT,lane,camera,lens,age/(event.end-event.hit),heartsLost(event),height);
      ctx.restore();
    }
    if (id==="fire") veilSplash(ctx,time,frame.jumpAt);
    ctx.restore();
  }

  window.Level3RunnerView={ draw,ready,drawBreachOpening:breachOpening, drawArenaBreach };
})();
