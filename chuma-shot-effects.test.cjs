const {test} = require("node:test");
const assert = require("node:assert/strict");
require("./chuma-shot-effects.js");
require("./chuma-defeat.js");

globalThis.document = {
  createElement:()=>({getContext:()=>({fillRect(){}})}),
};

const view = {project:()=>({x:192,y:108})};
const effects = () => globalThis.ChumaShotEffects.create({},view);
const camera = {x:.66,y:1,z:0};
const shot = {serial:3,time:2,hit:true,markOnly:true};
const tracked = (x=0,w=1,u0=0) => ({
  x,y:0,z:2,w,h:2,d:.10,material:"foyerWood",decal:{id:"leaf",axis:"x",u0},
});
const draw = (system,boxes,time=2,eye=camera) => {
  const drawn=[];
  system.subjects(eye,time,drawn,boxes);
  return drawn;
};
const close = (actual,expected) => assert.ok(Math.abs(actual-expected)<.025,
  `expected ${expected}, got ${actual}`);

test("the defeat camera reaches the visible landing surface and stays there", () => {
  const origin={x:1,y:5,z:1,pitch:0,yaw:0};
  const ground={x:0,y:-1,z:0,w:2,h:1,d:2,material:"tile"};
  const landing={...ground,y:1.75,h:.25};
  const floor=effects().groundBelow(origin,[ground,landing]);
  close(floor,2);
  const view={...origin};
  const fall=globalThis.ChumaDefeat.create(origin,floor,false);
  fall.move(view,fall.landAt/2);
  assert.ok(view.y<origin.y && view.y>floor+.14);
  fall.move(view,fall.end);
  close(view.y,floor+.14);
  assert.equal(view.x,origin.x);
  assert.equal(view.z,origin.z);
  assert.ok(view.roll>1);
});

test("a cropped sliding leaf carries the original paint coordinates into and out of the doorway", () => {
  const system=effects();
  system.shot(camera,null,[tracked()],shot);
  let marks=draw(system,[tracked(.40,.60,.40)]);
  assert.equal(marks.length,1);
  close(marks[0].x,.66);
  marks=draw(system,[tracked(.50,.75,.25)]);
  assert.equal(marks.length,1);
  close(marks[0].x,.91);
  assert.deepEqual(draw(system,[tracked(.50,.25,.75)]),[]);
  assert.deepEqual(draw(system,[]),[]);
});

test("a rotating and falling leaf keeps the mark on the same side of its surface", () => {
  const system=effects();
  system.shot(camera,null,[tracked()],shot);
  const turned={...tracked(),yaw:Math.PI/2,tiltX:Math.PI/4};
  const eye={x:1,y:.3,z:2.5};
  const marks=draw(system,[turned],2,eye);
  assert.equal(marks.length,1);
  close(marks[0].x,0);
  assert.ok(Math.abs(marks[0].sideY)>.65);
  assert.ok(Math.abs(marks[0].rise.z)>.65);
  assert.deepEqual(draw(system,[turned],2,{x:-1,y:.3,z:2.5}),[]);
});

test("a mark survives on the matching fragment of the parent door", () => {
  const system=effects();
  system.shot(camera,null,[tracked()],shot);
  const low={...tracked(3.2,.43,.48),y:4,h:.77,decal:{id:"leaf",axis:"x",u0:.48,v0:.79}};
  const wrong={...tracked(3,.43,.02),y:4,h:.77,decal:{id:"leaf",axis:"x",u0:.02,v0:.79}};
  const marks=draw(system,[wrong,low]);
  assert.equal(marks.length,1);
  close(marks[0].x,3.38);
  close(marks[0].y+marks[0].height/2,4.21);
  assert.deepEqual(draw(system,[wrong]),[]);
});

test("blood leaves multiple backstop marks, airborne drops, and longer drips on song time", () => {
  const system=effects(), actor={x:.66,y:1,z:1.04};
  const door=[tracked()];
  system.shot(camera,null,door,shot,{actor});
  const initial=draw(system,door,2.035);
  const settled=draw(system,door,4.4);
  assert.ok(initial.filter(s=>s.z<1.6).length>=8);
  assert.ok(settled.length>=4);
  assert.ok(settled.every(s=>s.z>1.8));
  assert.ok(settled.some(s=>s.height>.18));
  assert.ok(settled.every(s=>s.sideX!==undefined));
});

test("blood can span two leaves and only travels with the leaf that was hit", () => {
  const system=effects();
  const left=tracked(0,.66), right={...tracked(.66,.65),decal:{id:"other",axis:"x"}};
  system.shot(camera,null,[left,right],shot,{actor:{x:.66,y:1,z:1.04}});
  const original=draw(system,[left,right],4.3);
  assert.ok(original.some(s=>s.x<.66));
  assert.ok(original.some(s=>s.x>.66));
  const dragged=draw(system,[{...left,x:-1}],4.3);
  assert.ok(dragged.length>0);
  assert.ok(dragged.every(s=>s.x<-.339));
});

test("an ordinary wall chip stays in world space and starts at the shot time", () => {
  const system=effects();
  const wall={...tracked(),decal:undefined};
  system.shot(camera,null,[wall],shot);
  assert.deepEqual(draw(system,[],1.999),[]);
  const [mark] = draw(system,[],4);
  close(mark.x,.66);
  close(mark.z,2);
});

test("a mistimed shotgun blast leaves a cluster of distinct pellet marks", () => {
  const wall={...tracked(-2,4),y:-1,h:4,decal:undefined};
  const blast=effects();
  blast.shot(camera,null,[wall],{...shot,weapon:"shotgun",stray:true,hit:false});
  const marks=draw(blast,[],4);
  assert.ok(marks.length>=6);
  assert.ok(Math.max(...marks.map(mark=>mark.x))-Math.min(...marks.map(mark=>mark.x))>.14);
  assert.ok(new Set(marks.map(mark=>`${mark.x},${mark.y}`)).size===marks.length);
  assert.ok(marks.every(mark=>mark.width<.105));
});

test("a shotgun blast through an opening flies to the back wall before leaving marks", () => {
  const panel={...tracked(-2,4),y:-1,h:4};
  const backstop={...panel,z:4,decal:undefined};
  const blast={...shot,weapon:"shotgun",stray:true,hit:false};
  const system=effects();
  system.shot(camera,null,[panel,backstop],{...blast,time:1});
  assert.ok(draw(system,[panel,backstop],1.1).length>=6);
  assert.deepEqual(draw(system,[backstop],1.9),[]);
  system.shot(camera,null,[backstop],blast,{showFlight:true});
  const flying=draw(system,[backstop],2.055,{x:1.26,y:1.2,z:0});
  assert.equal(flying.length,8);
  assert.ok(flying.every(subject=>subject.z<2 && subject.width>subject.height*4));
  const settled=draw(system,[backstop],2.5);
  assert.equal(settled.length,8);
  assert.ok(settled.every(subject=>Math.abs(subject.z-4)<.025));
});

test("replaying a mark skips the shell while an ordinary shot still ejects one", () => {
  const system=effects();
  const ctx={canvas:{width:384,height:216},fillRect(){ this.count++; },count:0};
  system.shot(camera,null,[tracked()],shot);
  system.drawShells(ctx,2);
  assert.equal(ctx.count,0);
  system.shot(camera,null,[tracked()],{...shot,weapon:"shotgun",markOnly:false});
  system.drawShells(ctx,2);
  assert.equal(ctx.count,0,"the shotgun animation owns its shell");
  system.shot(camera,null,[tracked()],{...shot,weapon:"rotary",markOnly:false});
  system.drawShells(ctx,2);
  assert.equal(ctx.count,0,"the automatic animation owns its shell");
  system.shot(camera,null,[tracked()],{...shot,markOnly:false});
  system.drawShells(ctx,2);
  assert.ok(ctx.count>0);
});


test("an enemy blast shows airborne streaks before leaving persistent pellet marks", () => {
  const wall={...tracked(-2,4),y:-1,h:4,decal:undefined};
  const system=effects();
  system.blast({x:.66,y:1,z:0},{x:.66,y:1,z:1},[wall],{...shot,markOnly:false});
  assert.deepEqual(draw(system,[],1.999),[]);
  const active=draw(system,[],2.03,{x:1.26,y:1.2,z:1.6});
  assert.ok(active.some(subject=>subject.z<1.6 && subject.width>subject.height*4));
  assert.ok(active.some(subject=>subject.width>.15 && subject.height>.15));
  const settled=draw(system,[],3);
  assert.ok(settled.length>=6);
  assert.ok(settled.every(subject=>subject.z>1.8 && subject.width<.15));
  assert.ok(Math.max(...settled.map(subject=>subject.x))-Math.min(...settled.map(subject=>subject.x))>.45);
  system.reset();
  assert.deepEqual(draw(system,[],3),[]);
});

test("a broad wound spray brings blood out in front of the boar sprite", () => {
  const system=effects(),actor={x:.66,y:1,z:1.04,sprayScale:1.8,wallChip:true};
  system.shot(camera,null,[tracked()],shot,{actor});
  const foreground=draw(system,[],2.09).filter(subject=>subject.z<actor.z-.18 && subject.sideX===undefined);
  assert.ok(foreground.length>=4);
  assert.ok(foreground.some(subject=>subject.width>.05));
  assert.ok(draw(system,[tracked()],3).some(subject=>subject.shade===.82));
});
