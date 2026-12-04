(() => {
  "use strict";

  const top=188, portraitWidth=24, portraitHeight=24;
  const directions=[0,1,-1];
  const healthRamp=[[0,0,0],[219,53,43],[232,128,49],[232,197,72],[110,183,80]];
  const atlas={
    goblin:{start:10,step:430,y:93,width:424,height:480,eyes:[[9,11],[16,11]],nose:[14,14],
      injured:0,sclera:"#eebe5d",glint:"#f8d683",shade:"#7d552a",pupil:"#34221b"},
    koba:{start:3,step:433,y:94,width:432,height:545,eyes:[[9,10],[16,10]],nose:[13,14],
      injured:1,sclera:"#d4a47d",glint:"#e8c5a9",shade:"#775040",pupil:"#382725"},
  };
  const portraitRows={};

  function tile(width,height) {
    const image=document.createElement("canvas");
    image.width=width;
    image.height=height;
    return image;
  }

  function rect(ctx,color,x,y,width,height) {
    ctx.fillStyle=color;
    ctx.fillRect(x,y,width,height);
  }

  function drawEyes(ctx,style,wound,direction) {
    style.eyes.forEach(([x,y],side)=>{
      if (wound===3 && side===style.injured) return;
      rect(ctx,style.shade,x-2,y,4,1);
      rect(ctx,style.sclera,x-1,y,3,1);
      rect(ctx,style.glint,x-direction,y,1,1);
      rect(ctx,style.pupil,x+direction,y,1,1);
      if (wound===0) rect(ctx,style.pupil,x+direction,y-1,1,1);
    });
  }

  function drawWoundDetails(ctx,hero,style,wound,healthy) {
    const [x,y]=style.nose;
    if (hero==="koba" && wound===2) {
      ctx.drawImage(healthy,10,14,2,3,10,14,2,3);
    }
    if (wound>0 && wound<4) {
      rect(ctx,"#712127",x,y,1,3);
      rect(ctx,"#d45741",x,y+1,1,1);
      if (wound>=2) {
        rect(ctx,"#8d2529",11,18,2,1);
        rect(ctx,"#b23835",12,19,1,2);
      }
      if (wound===3) {
        rect(ctx,"#81252b",x-3,y,1,3);
        rect(ctx,"#d4523b",x-3,y+1,1,1);
        rect(ctx,"#8d292a",14,18,1,3);
      }
    }
    if (wound===4) {
      for (const [eyeX,eyeY] of style.eyes) {
        rect(ctx,hero==="koba" ? "#a5745e" : "#997843",eyeX-1,eyeY,3,1);
        rect(ctx,"#472629",eyeX-2,eyeY,1,1);
        rect(ctx,"#3d2021",eyeX-1,eyeY+1,3,1);
        rect(ctx,"#472629",eyeX+2,eyeY,1,1);
      }
    }
  }

  function loadPortraits(hero,style) {
    const sheet=new Image();
    sheet.src="assets/chuma-hud-"+hero+".png";
    return sheet.decode().then(()=>{
      let healthy;
      portraitRows[hero]=Array.from({length:5},(_,wound)=>{
        const base=tile(portraitWidth,portraitHeight);
        const brush=base.getContext("2d",{willReadFrequently:true});
        brush.imageSmoothingQuality="high";
        brush.drawImage(sheet,style.start+style.step*wound,style.y,style.width,style.height,
          0,0,portraitWidth,portraitHeight);
        const pixels=brush.getImageData(0,0,portraitWidth,portraitHeight);
        for (let i=0;i<pixels.data.length;i+=4) {
          if (pixels.data[i+3]<210) pixels.data[i+3]=0;
        }
        brush.putImageData(pixels,0,0);
        if (wound===0) healthy=base;
        drawWoundDetails(brush,hero,style,wound,healthy);
        if (wound===4) return [base];
        return directions.map(direction=>{
          const pose=tile(portraitWidth,portraitHeight);
          const ctx=pose.getContext("2d");
          ctx.drawImage(base,0,0);
          drawEyes(ctx,style,wound,direction);
          return pose;
        });
      });
    });
  }

  const ready=Promise.all(Object.entries(atlas).map(([hero,style])=>loadPortraits(hero,style)));
  function portrait(hero,health,age) {
    const wound=4-Math.ceil(Math.max(0,Math.min(100,health))/25);
    const row=portraitRows[hero]?.[wound];
    return row?.[wound===4 ? 0 : Math.floor(Math.max(0,age))%directions.length];
  }

  function inset(ctx,x,y,width,height) {
    rect(ctx,"#171416",x,y,width,height);
    rect(ctx,"#69594a",x,y+height-1,width,1);
    rect(ctx,"#363031",x+1,y+1,width-2,height-2);
    rect(ctx,"#262123",x+1,y+2,width-2,height-3);
  }

  function healthBar(ctx,health,damageAge,damageTaken) {
    const time=Math.max(0,Math.min(1,damageAge/.46));
    const remaining=health+damageTaken*(1-time*time*(3-2*time));
    const level=remaining/25;
    const low=Math.floor(level);
    const ratio=level-low;
    const ink=healthRamp[low].map((value,index)=>
      Math.round(value+(healthRamp[Math.min(4,low+1)][index]-value)*ratio));
    const span=Math.round(144*remaining/100);
    rect(ctx,"#000",12,205,144,5);
    if (span>0) {
      rect(ctx,`rgb(${ink.join(",")})`,12,205,span,5);
      rect(ctx,"#fff2c040",12,205,span,1);
    }
  }

  const plate=tile(384,28);
  const plateBrush=plate.getContext("2d");
  rect(plateBrush,"#211c20",0,0,384,28);
  rect(plateBrush,"#a69074",2,0,380,1);
  rect(plateBrush,"#564a46",1,1,382,24);
  rect(plateBrush,"#3d3333",1,19,382,7);
  rect(plateBrush,"#130f12",1,26,382,2);
  inset(plateBrush,5,4,162,20);
  inset(plateBrush,174,3,36,23);
  inset(plateBrush,217,4,84,20);
  inset(plateBrush,305,4,29,20);
  inset(plateBrush,338,4,41,20);

  function draw(ctx,{hero="goblin",health,age,damageAge=Infinity,damageTaken=0,rounds,combo,armed,card,icon,fallback,tapAge,tapRisk}) {
    ctx.save();
    ctx.textBaseline="top";
    ctx.imageSmoothingEnabled=false;
    ctx.drawImage(plate,0,top);
    const hpShade=health<=25 ? "#ff8e74" : health<=50 ? "#f0ac72" : "#f2dbac";
    ctx.textAlign="left";
    ctx.font="bold 8px monospace";
    ctx.fillStyle="#e6c699";
    ctx.fillText("ЗДОРОВЬЕ",12,194);
    ctx.font="bold 12px monospace";
    ctx.textAlign="right";
    ctx.fillStyle=hpShade;
    ctx.fillText(health+"%",156,192);
    healthBar(ctx,health,damageAge,damageTaken);

    const face=portrait(hero,health,age) ?? fallback;
    if (face) ctx.drawImage(face,180,190,24,24);

    ctx.fillStyle="#e5c597";
    ctx.font="bold 8px monospace";
    ctx.textAlign="left";
    ctx.fillText("СЕРИЯ",223,198);
    ctx.font="bold 13px monospace";
    ctx.textAlign="right";
    ctx.fillText(String(combo).padStart(2,"0"),295,196);
    if (card) ctx.drawImage(card,308,196,23,14);
    if (icon) {
      const {image,x=0,y=0,width=image.width,height=image.height,drawWidth}=icon;
      ctx.drawImage(image,x,y,width,height,Math.round(359-drawWidth/2),194,drawWidth,17);
    } else if (armed) {
      ctx.textAlign="center";
      ctx.font="bold 14px monospace";
      ctx.fillStyle=rounds<3 ? "#eb8c69" : "#f3d37e";
      ctx.fillText(String(rounds).padStart(2,"0"),359,195);
    }
    if (tapAge>=0 && tapAge<.38) {
      ctx.globalAlpha=1-tapAge/.5;
      rect(ctx,tapRisk ? "#a5d080" : "#e6ce93",175,212,34,1);
    }
    ctx.restore();
  }

  globalThis.ChumaHud={ready,draw,portrait};
})();
