const { test } = require("node:test");
const assert = require("node:assert/strict");
const { create, phases, interactionTiming, doorTiming } = require("./chuma-perfect.js");
const { createRun, prologue } = require("./chuma-level.js");
const koba = require("./chuma-koba-cues.js");
globalThis.ChumaPerfect = {doorTiming};
require("./chuma-chapter-lift.js");

const route = [
  "kick", "lift-check", "pistol", "shoot", "shoot", "shoot",
  "foyer-hurt", "shoot", "demon-death", "card-pickup", "card-use",
];

for (const scale of [1, .97]) {
  test(`foyer runs on rails at song scale ${scale}`, () => {
    const game = create(scale);
    const advance = time => game.advance(time * scale);
    const state = game.snapshot;
    for (const [time, id] of [[7.5,"foyerKick"], [11,"redLift"], [15.2,"pistol"], [17,"reform"],
      [18.4,"demonFight"], [22.1,"cardPickup"], [26.2,"cardReader"], [27.9,"enterLift"]]) {
      advance(time);
      assert.equal(state().id, id);
      assert.equal(state().scripted, true);
      assert.equal(state().pending, false);
      assert.equal(state().held, false);
      assert.equal(game.tap(time * scale), false);
      assert.equal(game.fire(time * scale), false);
      assert.equal(game.reload(time * scale), false);
    }
    assert.equal(state().rounds, 8);
    assert.equal(state().card, true);
    assert.equal(state().liftUnlocked, true);
    assert.deepEqual(game.takeEvents().map(event => event.type), route);
    const panel = phases.find(entry => entry.id === "L02");
    advance(panel.start + .50);
    assert.equal(state().id, "L02");
    assert.equal(state().pending, false);
  });
}

test("one large clock advance preserves the scripted event order", () => {
  const game = create();
  game.advance(28);
  assert.equal(game.snapshot().id, "enterLift");
  assert.deepEqual(game.takeEvents().map(event => event.type), route);
  game.advance(28.5);
  assert.deepEqual(game.takeEvents(), []);
});

test("the sixth floor call, breach, damage, fall and automatic door opening play in order", () => {
  const game = create();
  const collect = [];
  for (const id of ["L01","L02","L03","L04","L05","L06","L07"]) {
    const phase = phases.find(entry => entry.id === id);
    assert.ok(phase, id);
    for (let at=phase.start+.001; at<phase.end; at+=1/60) {
      game.advance(at);
      assert.equal(game.snapshot().id, id);
      assert.equal(game.snapshot().held || game.snapshot().pending, false, id);
      assert.equal(game.tap(at), false, id);
      assert.equal(game.fire(at), false, id);
    }
    game.advance(phase.end - .001);
    collect.push(...game.takeEvents());
  }
  const { chapter, health } = game.snapshot();
  assert.equal(chapter.selectedFloor, 6);
  assert.equal(chapter.floor, 3);
  assert.ok(chapter.liftRoofBroken && chapter.liftDemonDead && chapter.liftDoorsOpen);
  assert.equal(health, 3);
  const fight = collect.filter(event => event.id==="L05").map(event => event.type);
  assert.deepEqual(fight, ["demon-land","foyer-hurt","shoot","shoot","shoot","demon-death"]);
});

test("the doors hold at a narrow gap, finish opening automatically and allow the exit", () => {
  const game = create();
  const phase = phases.find(entry => entry.id==="L07");
  game.advance(phase.automatic + doorTiming.stall - .001);
  assert.equal(game.snapshot().chapter.liftDoorsOpen, false);
  assert.equal(game.snapshot().action,undefined);
  game.advance(phase.automatic + doorTiming.open - .001);
  assert.equal(game.snapshot().chapter.liftDoorsOpen, false);
  game.advance(phase.automatic + doorTiming.open + .001);
  assert.equal(game.snapshot().chapter.liftDoorsOpen, true);
  assert.equal(game.snapshot().armed,true);
});

test("each leaf stays jammed until its motor restarts and reaches a fully open position", () => {
  const {doorTravel,exitTravel} = globalThis.ChumaChapterLift;
  for (const side of [-1,1]) {
    const gap = doorTravel(-1,side);
    assert.ok(gap<=.13);
    assert.equal(doorTravel(doorTiming.stall,side),gap);
    let position=gap;
    for (let age=doorTiming.stall; age<doorTiming.open; age+=.01) {
      const step=doorTravel(age,side);
      assert.ok(step>=position);
      position=step;
    }
    assert.ok(doorTravel(doorTiming.open,side)>=.69);
  }
  assert.ok(doorTravel(doorTiming.stall+.1,-1)>doorTravel(doorTiming.stall+.1,1));
  assert.equal(exitTravel(doorTiming.open+.01,true),0);
  assert.equal(exitTravel(doorTiming.exit,false),0);
  assert.equal(exitTravel(doorTiming.exit,true),1);
});

test("the upper-floor route keeps doors, rubble and pickups in event order", () => {
  const game=create();
  const check=(id,fraction,flags)=>{
    const phase=phases.find(entry=>entry.id===id);
    game.advance(phase.start+(phase.end-phase.start)*fraction);
    const state=game.snapshot();
    assert.equal(state.id,id);
    assert.equal(state.pending,false);
    assert.equal(state.held,false);
    for (const [name,value] of Object.entries(flags)) assert.equal(Boolean(state.chapter[name]),value,name);
    return state;
  };
  check("F03B",.10,{slabCollapsed:false});
  check("F03C",.60,{slabCollapsed:true,hallDemonDead:true});
  check("F04B",.80,{floor4PitCrossed:false,stairDoorOpen:false});
  check("F04E",.20,{floor4LiftBroken:true,floor4PitCrossed:true,stairDoorOpen:false});
  check("F04F",.05,{floor4ExtinguisherBlown:true,stairDoorOpen:true});
  check("F06A",.10,{floor5DemonDead:true,floor6PigDead:false,shotgunPicked:false});
  assert.equal(check("F06B",.60,{floor6PigDead:true,shotgunPicked:true}).weapon,"shotgun");
  check("A601A",.20,{floor6CorridorOpen:true,apt601Open:false});
  check("A601D",.60,{apt601Open:true,aptDemonDead:true,kitchenFiring:true,kitchenWallBroken:false});
  check("A601F",.60,{gunnerDead:true,kitchenWallBroken:true,kitchenFiring:false});
  assert.equal(check("A601G",.80,{minigunPicked:true}).weapon,"rotary");
});

test("One shotgun blast kills the apartment demon and each blast is followed by a pump cycle", () => {
  const game=create();
  const advance=(id,fraction)=>{
    const phase=phases.find(entry=>entry.id===id);
    game.advance(phase.start+(phase.end-phase.start)*fraction);
    return game.snapshot();
  };
  assert.equal(advance("F06B",.46).pickupItem,"shotgun");
  assert.equal(advance("A601B",.419).chapter.aptDemonDead,undefined);
  const fight=advance("A601B",.421);
  assert.equal(fight.chapter.aptDemonDead,true);
  assert.equal(fight.rounds,7);
  const breach=advance("A601E",.8);
  assert.equal(breach.weapon,"shotgun");
  assert.equal(breach.rounds,6);
  assert.equal(breach.chapter.kitchenWallBroken,true);
  assert.equal(advance("A601G",.45).pickupItem,"rotary");
  const events=game.takeEvents();
  for (const id of ["A601B","A601E"]) {
    const relevant=events.filter(event=>event.id===id);
    const shots=relevant.filter(event=>event.type==="shoot");
    const pumps=relevant.filter(event=>event.type==="shotgun-pump");
    assert.equal(shots.length,1);
    assert.equal(shots[0].weapon,"shotgun");
    assert.equal(pumps.length,1);
    assert.ok(Math.abs(pumps[0].time-shots[0].time-.12)<1e-9);
  }
  assert.ok(events.some(event=>event.id==="A601B" && event.type==="demon-death"));
  assert.deepEqual(events.filter(event=>event.type==="extinguisher-blast").map(event=>event.id),["F04E","A601E"]);
});

test("The heavy automatic fires its three fixed barrels in order against the helicopter", () => {
  const game=create();
  const phase=phases.find(entry=>entry.id==="B05");
  game.advance(phase.end-.01);
  const shots=game.takeEvents().filter(event=>event.type==="shoot" && event.weapon==="rotary");
  assert.equal(shots.length,18);
  assert.deepEqual(shots.map(shot=>shot.barrel),shots.map((_,index)=>index%3));
  assert.equal(game.snapshot().barrel,shots.at(-1).barrel);
  for (let index=1;index<shots.length;index++) {
    assert.ok(koba.toMusic(shots[index].time)-koba.toMusic(shots[index-1].time)>=.10);
  }
});

test("one continuous transport reaches Koba and cannot destroy the boss before the rocket", () => {
  const game=create();
  const check=(id,fraction)=>{
    const phase=phases.find(entry=>entry.id===id);
    game.advance(phase.start+(phase.end-phase.start)*fraction);
    return game.snapshot();
  };
  assert.equal(check("B01",.6).chapter.kitchenGlassBroken,false);
  assert.equal(check("B02",.5).chapter.kitchenGlassBroken,true);
  assert.equal(Boolean(check("B04",.3).chapter.missileHitFacade),false);
  assert.equal(check("B04",.6).chapter.missileHitFacade,true);
  const corridor=check("B05",.95);
  const boss=corridor.chapter;
  assert.ok(boss.bossHp>0 && boss.bossHp<100 && !boss.helicopterDead);
  assert.equal(check("B07",.8).weapon,"rocket");
  const flight=check("B09",.35);
  assert.equal(flight.rounds,0);
  assert.equal(flight.chapter.helicopterDead,false);
  assert.equal(check("B09",.8).chapter.bossHp,0);
  assert.equal(check("B10",.8).chapter.highFiveDone,true);
  const successor=check("B11",.8);
  assert.equal(successor.hero,"koba");
  assert.equal(successor.weapon,"hands");
  assert.equal(successor.rounds,0);
  const events=game.takeEvents();
  assert.equal(events.filter(event=>event.type==="shoot" && event.weapon==="rocket").length,1);
  const chip=events.find(event=>event.type==="door603-impact");
  assert.ok(chip.time < phases.find(phase=>phase.id==="B06").start);
});

test("the music clock hands off at the vocal cue and preserves the exact Koba shot schedule", () => {
  const game=create();
  game.advance(koba.toStory(koba.handover-.001));
  assert.equal(game.snapshot().hero,"goblin");
  game.advance(koba.toStory(koba.handover));
  const handover=game.snapshot();
  assert.equal(handover.hero,"koba");
  assert.equal(handover.weapon,"hands");
  assert.equal(handover.rounds,0);
  assert.equal(handover.chapter.apartment603Open,true);
  assert.equal(handover.chapter.apartment601PartiallyDestroyed,true);
  assert.equal(handover.chapter.helicopterDead,true);

  game.advance(koba.toStory(96.52));
  assert.equal(game.snapshot().pending,true);
  assert.equal(game.tap(koba.toStory(96.53)),true);
  assert.equal(game.tap(koba.toStory(96.54)),false);
  game.advance(koba.toStory(koba.end));

  const events=game.takeEvents();
  const kobaShots=events.filter(event=>event.weapon==="rifle");
  assert.deepEqual(kobaShots.map(event=>event.id),["S07","S08","S08","S08","S09","S09"]);
  assert.deepEqual(kobaShots.map(event=>Math.round(koba.toMusic(event.time)*100)),
    [9663,10239,10383,10527,10851,11067]);
  assert.equal(events.filter(event=>event.id==="S09" && event.type==="rocket").length,2);
  const final=game.snapshot();
  assert.equal(final.chapter.chainsDetonated,3);
  assert.equal(final.chapter.roofRocketIntercepted,true);
  assert.equal(final.chapter.roofWolfDown,true);
  assert.equal(final.chapter.escaped,true);
  assert.equal(final.rounds,0);
  assert.equal(final.complete,true);
});

test("automatic intercom hands off the pressed entrance route", () => {
  const intro = createRun(undefined, { autoEntrance:true });
  assert.equal(intro.promptAt(prologue.tapOpen), null);
  assert.equal(intro.tap(prologue.tapOpen), false);
  intro.advance(6.86);
  assert.equal(intro.snapshot().intro.pressed, true);
  const entranceEvents = intro.takeEvents().filter(event => event.type === "intercom" || event.type === "entrance-lift");
  assert.deepEqual(entranceEvents.map(event => event.type), ["intercom", "entrance-lift"]);
  assert.ok(entranceEvents.every(event => event.time > prologue.tapOpen && event.time < prologue.tapClose));
  assert.equal(intro.waitingForKey(), false);
});

test("objects change hands, and the lift unlocks, at the animated contact frame", () => {
  const scale = .97;
  const game = create(scale);
  for (const [phase, action, field] of [
    ["pistol", "pistol", "armed"],
    ["cardPickup", "card-pickup", "card"],
    ["cardReader", "card-use", "liftUnlocked"],
  ]) {
    const reachStart = phases.find(entry => entry.id === phase).scripted[0];
    const contact = reachStart + interactionTiming[action].contact;
    game.advance((contact - .015) * scale);
    assert.equal(game.snapshot().id, phase);
    assert.equal(game.snapshot()[field], false);
    assert.equal(game.takeEvents().some(event => event.type === action), false);
    game.advance((contact + .015) * scale);
    assert.equal(game.snapshot()[field], true);
    const events = game.takeEvents().filter(event => event.type === action);
    assert.equal(events.length, 1);
    assert.ok(Math.abs(events[0].time - contact*scale) < .000001);
  }
});

test("the faster foyer and slower lift share the Goblin route without a jump in pace", () => {
  const phase = id => phases.find(entry => entry.id === id);
  const at = id => koba.toMusic(phase(id).start);
  const duration = id => koba.toMusic(phase(id).end) - at(id);
  const taxiExit = prologue.taxiDepartAt;
  assert.equal(koba.toMusic(taxiExit), taxiExit);
  assert.ok(at("foyerKick") < 5.85, "the route accelerates after the taxi exit");
  for (const [id,max] of [["foyerKick",1.75],["redLift",1.80],["pistol",2.0],["reform",1.0],["demonFight",2.1],["cardPickup",1.05]]) {
    assert.ok(duration(id) <= max, `${id} still lasts ${duration(id).toFixed(2)} s`);
  }
  assert.ok(at("L01") - at("cardReader") < 3.25, "approach, card and entry form one short sequence");
  assert.ok(at("L01") < 18.2);
  assert.ok(at("B11") - at("L01") > 50);
  const foyerRate = (phase("L01").start - phase("foyerKick").start) / (at("L01") - at("foyerKick"));
  const upperRate = (phase("B11").start - phase("L01").start) / (at("B11") - at("L01"));
  assert.ok(Math.abs(foyerRate - upperRate) < .25, "average motion before and after the lift is comparable");
  for (const [id,min] of [["L03",2.3],["L05",1.5],["F04E",1.6],["A601E",1.15],["B04",1.7],["B09",1.95],["B10",1.6]]) {
    assert.ok(duration(id) >= min, `${id} only lasts ${duration(id).toFixed(2)} s`);
  }
  for (let time = taxiExit; time <= koba.handover; time += .05) {
    assert.ok(Math.abs(koba.toMusic(koba.toStory(time)) - time) < 1e-8);
  }
  assert.equal(at("B11"), 68.66);
});
