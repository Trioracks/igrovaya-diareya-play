const { test } = require("node:test");
const assert = require("node:assert/strict");
require("./campaign-score.js");
const { create, phases, actionWindows, tacticalWindows, interactionTiming, doorTiming } = require("./chuma-perfect.js");
const { createRun, prologue } = require("./chuma-level.js");
const koba = require("./chuma-koba-cues.js");
globalThis.ChumaPerfect = {doorTiming};
require("./chuma-chapter-lift.js");

test("the six tactical taps each prevent a 25 HP hit", () => {
  assert.deepEqual(tacticalWindows.map(cue => cue.id), ["A601C","A601E","B04","B06","B09","S04"]);
  for (const cue of tacticalWindows) for (const pressed of [false, true]) {
    const game = create(1, 0, { interactive: true, tapRules: true });
    const press = (cue.open + cue.close) / 2;
    game.advance(press, { assist: true });
    game.takeEvents();
    assert.equal(game.snapshot().pending, true, cue.id);
    if (pressed) assert.ok(game.tap(press), cue.id);
    game.advance(cue.at + .005);
    const state = game.snapshot();
    assert.equal(state.health, pressed ? 100 : 75, cue.id);
    assert.equal(state.chapter[cue.tactic], pressed, cue.id);
    const outcome = game.takeEvents().find(event=>event.type==="tap-window");
    assert.deepEqual([outcome.id,outcome.cause,outcome.value],[cue.id,cue.tactic,Number(pressed)]);
  }
});

test("new street prompts open slightly later without moving their impact or changing legacy runs", () => {
  for (const [id, trim, impact] of [["blastMissed", .06, null], ["bladeHit", .04, koba.branches.bladeHitAt]]) {
    const cue = actionWindows.find(window => window.tapId === id);
    const oldOpening = koba.toMusic(cue.open);
    const previousWindow = koba.toStory(oldOpening + trim / 2);
    const newOpening = koba.toStory(oldOpening + trim + .005);
    for (const [streetTapRules, press, succeeds] of [[false, previousWindow, true],
      [true, previousWindow, false], [true, newOpening, true], [true, cue.close - .001, true],
      [true, cue.close, false]]) {
      const game = create(1, 0, { interactive: true, tapRules: true, streetTapRules });
      game.advance(press, { assist: true });
      game.takeEvents();
      assert.equal(game.snapshot().tapId === id, succeeds, id);
      if (succeeds) assert.ok(game.tap(press), id);
      game.advance(impact === null ? cue.at + .005 : koba.toStory(impact + .005));
      assert.equal(game.snapshot().health, succeeds ? 100 : 75, id);
      const events = game.takeEvents();
      assert.equal(events.find(event => event.type === "tap-window" && event.cause === id)?.value, Number(succeeds));
    }
  }
});

test("a mistap halves only the next TAP without moving its closing beat", () => {
  const cue = actionWindows.find(window => window.tapId === "blastMissed");
  const next = actionWindows.find(window => window.tapId === "bladeHit");
  const open = koba.toMusic(cue.streetOpen);
  const close = koba.toMusic(cue.close);
  const half = (open + close) / 2;
  for (const shortTapRules of [false, true]) {
    const game = create(1, 0, { interactive: true, tapRules: true, streetTapRules: true, shortTapRules });
    const strike = koba.toStory(open - .52);
    game.advance(strike, { assist: true });
    assert.equal(game.snapshot().pending, false);
    assert.ok(game.tap(strike));
    game.advance(koba.toStory(half - .006));
    assert.equal(game.snapshot().tapId === cue.tapId, !shortTapRules);
    const valid = koba.toStory(half + .006);
    game.advance(valid);
    assert.equal(game.snapshot().tapId, cue.tapId);
    if (shortTapRules) assert.ok(game.snapshot().tapRemaining > .97);
    assert.ok(game.tap(valid));
    game.advance(koba.toStory(koba.toMusic(next.streetOpen) + .008));
    assert.equal(game.snapshot().tapId, next.tapId);
    assert.equal(game.snapshot().health, 100);
  }
});

test("an untouched half-window expires, while a press after closing contracts the following TAP", () => {
  const cue = actionWindows.find(window => window.tapId === "blastMissed");
  const next = actionWindows.find(window => window.tapId === "bladeHit");
  const open = koba.toMusic(next.streetOpen);
  const close = koba.toMusic(next.close);
  for (const late of [false, true]) {
    const game = create(1, 0, { interactive: true, tapRules: true, streetTapRules: true, shortTapRules: true });
    const strike = late ? cue.close + .01 : koba.toStory(koba.toMusic(cue.streetOpen) - .52);
    game.advance(strike, { assist: true });
    assert.ok(game.tap(strike));
    game.advance(koba.toStory(open + .01));
    assert.equal(game.snapshot().tapId === next.tapId, !late);
    game.advance(koba.toStory((open + close) / 2 + .01));
    assert.equal(game.snapshot().tapId, next.tapId);
    game.advance(next.close);
    assert.equal(game.snapshot().tapId, undefined);
  }
});

test("the individual sewer TAP records when it was missed during the cooldown", () => {
  const cue=tacticalWindows.find(cue=>cue.id==="S04");
  const game=create(1,0,{interactive:true,tapRules:true});
  game.advance(cue.open-.06,{assist:true});
  game.takeEvents();
  assert.ok(game.tap(cue.open-.05));
  assert.equal(game.tap(cue.open+.02),false);
  game.advance(cue.at+.005);
  const events=game.takeEvents();
  const miss=events.find(event=>event.type==="tap-window");
  const hit=events.find(event=>event.damage>0);
  assert.equal(miss.value,2);
  assert.equal(miss.cause,"sewerDodge");
  assert.equal(hit.cause,miss.cause);
});

test("the sewer fireball comes after the turn and the crab still attacks the demon", () => {
  const { sewerFireball } = koba;
  for (const pressed of [false, true]) {
    const game = create(1, 0, { interactive: true, tapRules: true });
    game.advance(koba.toStory(84.5), { assist: true });
    game.takeEvents();
    const press = koba.toStory(sewerFireball.impact - .22);
    game.advance(press);
    assert.equal(game.snapshot().hero, "koba");
    assert.equal(game.snapshot().label, "Уклониться от шара");
    assert.ok(game.takeEvents().some(event => event.type === "sewer-fireball"));
    if (pressed) assert.ok(game.tap(press));
    game.advance(koba.toStory(86.21));
    const state = game.snapshot();
    assert.equal(state.health, pressed ? 100 : 75);
    assert.equal(state.id, "S05");
    assert.equal(state.chapter.sewerDemonDead, true);
    assert.ok(game.takeEvents().some(event => event.type === "spider-drop"));
  }
});

test("the RPG fires on the beat after a valid press and only fires late after a miss", () => {
  const cue = tacticalWindows.find(cue => cue.id === "B09");
  const phase = phases.find(phase => phase.id === "B09");
  for (const pressed of [true, false]) {
    const game = create(1, 0, { interactive: true, tapRules: true });
    const press = (cue.open + cue.close) / 2;
    game.advance(press, { assist: true });
    game.takeEvents();
    if (pressed) game.tap(press);
    game.advance(phase.end - .01);
    const shots = game.takeEvents().filter(event => event.id === "B09" && event.type === "shoot");
    assert.equal(shots.length, 1);
    assert.ok(pressed ? shots[0].time < phase.start + .25 * (phase.end - phase.start)
      : shots[0].time > phase.start + .25 * (phase.end - phase.start));
    assert.ok(game.snapshot().chapter.helicopterDead);
  }
});

test("a stray pistol shot spends a round, and the helicopter hold bypasses the tap cooldown", () => {
  const game = create(1, 0, { interactive: true, tapRules: true });
  const pistol = koba.toStory(10.85);
  game.advance(pistol, { assist: true });
  const { rounds, score, health } = game.snapshot();
  assert.ok(rounds > 0);
  assert.ok(game.tap(pistol));
  assert.equal(game.snapshot().rounds, rounds - 1);
  assert.equal(game.snapshot().score, score);
  assert.equal(game.snapshot().health, health);
  assert.ok(game.takeEvents().some(event => event.type === "shoot" && event.stray));
  assert.equal(game.tap(koba.toStory(10.95)), false);
  assert.equal(game.snapshot().rounds, rounds - 1);

  const earlyHold = koba.toStory(51.50);
  game.advance(earlyHold, { assist: true });
  game.tap(earlyHold);
  const helicopter = koba.toStory(52.15);
  game.advance(helicopter, { assist: true });
  assert.ok(game.snapshot().rotaryPrompt);
  assert.ok(game.setRotaryHeld(true, helicopter));
  assert.ok(game.snapshot().rotaryHeld);
});

test("the shotgun can fire early before the apartment door has opened", () => {
  const game = create(1, 0, { interactive: true, tapRules: true });
  const phase = phases.find(entry => entry.id === "F06C");
  const press = phase.start + (phase.end - phase.start) * .77;
  game.advance(press, { assist: true });
  game.takeEvents();
  const { rounds, health } = game.snapshot();
  assert.ok(game.tap(press));
  assert.ok(game.takeEvents().some(event => event.stray && event.weapon === "shotgun"));
  assert.equal(game.snapshot().rounds, rounds - 1);
  assert.equal(game.snapshot().health, health);
});

const route = [
  "kick", "lift-check", "pistol", "shoot", "shoot", "shoot",
  "foyer-hurt", "shoot", "demon-death", "card-pickup", "card-use",
];

test("the card reader and the sixth-floor selector each trigger once before the floor chimes", () => {
  const game=create(1,0,{interactive:true});
  game.advance(34.95,{assist:true});
  const events=game.takeEvents();
  assert.equal(events.filter(event=>event.type==='card-use').length,1);
  assert.equal(events.filter(event=>event.type==='panel').length,1);
  assert.deepEqual(events.filter(event=>event.type==='floor-tick').map(event=>event.floor),[1,2,3,4]);
});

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

test("tap windows follow the song, accept one press and decide damage on contact", () => {
  for (const scale of [1,.97]) {
    const game=create(scale,0,{interactive:true});
    const hazard=actionWindows.find(mark=>mark.risk);
    game.advance(hazard.open*scale-.001);
    assert.equal(game.tap(hazard.open*scale-.001),false);
    assert.equal(game.tap(hazard.open*scale),true);
    assert.equal(game.tap(hazard.open*scale+.001),false);
    game.advance(hazard.at*scale);
    assert.equal(game.snapshot().health,100);
    assert.equal(game.snapshot().tapCount,1);
    assert.equal(game.takeEvents().filter(event=>event.type==="tap-confirm").length,1);

    const late=create(scale,0,{interactive:true});
    assert.equal(late.tap(hazard.close*scale),false);
    assert.equal(late.snapshot().health,100);
    late.advance(hazard.at*scale);
    assert.equal(late.snapshot().health,75);
  }
});

test("four missed attacks end the run at zero before the camera or song can advance", () => {
  const game=create(1,0,{interactive:true});
  const risks=actionWindows.filter(mark=>mark.risk).slice(0,4);
  risks.forEach((mark,index)=>{
    game.advance(mark.at);
    assert.equal(game.snapshot().health,75-index*25);
  });
  const final=game.snapshot();
  assert.equal(final.failed,true);
  assert.equal(final.complete,false);
  assert.equal(final.id,risks.at(-1).id);
  assert.equal(game.tap(risks.at(-1).at+.1),false);
  game.advance(koba.toStory(koba.end));
  assert.equal(game.snapshot().time,final.time);
  assert.equal(game.takeEvents().filter(event=>event.type==="foyer-hurt").length,4);
});

const midpoint=mark=>(mark.open+mark.close)/2;
function practice(id) {
  const game=create(1,0,{interactive:true});
  game.advance(phases.find(phase=>phase.id===id).start,{assist:true});
  game.takeEvents();
  return {game,windows:actionWindows.filter(mark=>mark.id===id)};
}

test("the missed kick triggers a rolling pin and a shove, with automatic pistol and card", () => {
  const {game,windows}=practice("foyerKick");
  game.advance(windows[0].at);
  assert.equal(game.snapshot().health,75);
  game.advance(phases.find(phase=>phase.id==="demonFight").start);
  assert.equal(game.snapshot().weapon,"pistol");
  assert.equal(game.snapshot().armed,true);
  assert.ok(game.takeEvents().some(event=>event.type==="shove"));
  const first=actionWindows.find(mark=>mark.id==="demonFight");
  assert.equal(game.tap(midpoint(first)),true);
  game.advance(phases.find(phase=>phase.id==="enterLift").start);
  assert.equal(game.snapshot().card,true);
  assert.equal(game.snapshot().liftUnlocked,true);
  assert.equal(game.snapshot().health,75);
});

test("the foyer demon bursts and yields the card after both shots are missed", () => {
  const {game,windows:[first,second]}=practice("demonFight");
  game.advance(first.at);
  assert.equal(game.snapshot().health,75);
  game.advance(second.at);
  assert.equal(game.snapshot().health,50);
  assert.equal(game.snapshot().foyerDemonBurst,true);
  game.advance(phases.find(phase=>phase.id==="enterLift").start);
  assert.equal(game.snapshot().liftUnlocked,true);
  const events = game.takeEvents().filter(event=>event.id==="demonFight");
  assert.deepEqual(events.filter(event=>event.type!=="tap-window").map(event=>event.type),
    ["demon-strike","foyer-hurt","demon-burst","foyer-hurt"]);
  assert.deepEqual(events.filter(event=>event.type==="tap-window").map(event=>[event.cause,event.value]),
    [["demonFight.shoot.1",0],["demonFight.shoot.2",0]]);
});

for (const [id,dead,passed,shotCount] of [
  ["L05","liftDemonDead","passedLiftDemon",3],
  ["F03B","hallDemonDead","passedHallDemon",4],
  ["F04E","floor4ExtinguisherBlown","passedFloor4Demon",1],
  ["F05A","floor5DemonDead","passedFloor5Demon",3],
  ["A601B","aptDemonDead","passedApartmentDemon",1],
]) {
  test(`${id} plays the entire burst after either tap and passes a living demon on two misses`, () => {
    for (const hitsAt of [0,1,-1]) {
      const {game,windows}=practice(id);
      if (hitsAt>=0) assert.equal(game.tap(windows[hitsAt].close-.001),true);
      if (hitsAt===0) assert.equal(game.tap(midpoint(windows[1])),false);
      const end=phases.find(phase=>phase.id===id).end;
      game.advance(end-.001);
      const state=game.snapshot();
      assert.equal(state.health,hitsAt===0 ? 100 : hitsAt===1 ? 75 : 50);
      assert.equal(Boolean(state.chapter[dead]),hitsAt>=0);
      assert.equal(Boolean(state.chapter[passed]),hitsAt<0);
      if (id==="F04E") assert.equal(state.chapter.stairDoorOpen,true);
      const events=game.takeEvents();
      assert.equal(events.filter(event=>event.type==="demon-strike").length,hitsAt===0 ? 0 : hitsAt===1 ? 1 : 2);
      const shots=events.filter(event=>event.type==="shoot");
      assert.equal(shots.length,hitsAt>=0 ? shotCount : 0);
      assert.equal(shots.filter(event=>event.stray && !event.hit).length,hitsAt>=0 && shotCount===4 ? 1 : 0);
      if (hitsAt>=0 && shotCount>1) {
        assert.ok(shots.every((shot,index)=>!index || koba.toMusic(shot.time)-koba.toMusic(shots[index-1].time)>.08));
        assert.equal(events.find(event=>event.type==="demon-death")?.time,shots.at(-1).time);
      }
    }
  });
}

test("the boar's opening shot deals 50, and a return shot unlocks automatic pickup", () => {
  for (const dodge of [true,false]) {
    const {game,windows:[first,second]}=practice("F06A");
    if (dodge) assert.equal(game.tap(midpoint(first)),true);
    game.advance(first.at);
    assert.equal(game.snapshot().health,dodge ? 100 : 50);
    assert.equal(game.snapshot().damageTaken,dodge ? 0 : 50);
    assert.equal(game.tap(second.close-.001),true);
    game.advance(phases.find(phase=>phase.id==="F06C").start);
    assert.equal(game.snapshot().chapter.floor6PigDead,true);
    assert.equal(game.snapshot().chapter.shotgunPicked,true);
    assert.equal(game.snapshot().weapon,"shotgun");
    const events=game.takeEvents();
    const blasts=events.filter(event=>event.type==="shotgun-threat");
    assert.deepEqual(blasts.map(event=>event.dodged),[dodge]);
    assert.equal(blasts[0].sceneState.id,"F06A");
    assert.equal(blasts[0].sceneState.boarFireAge,0);
    assert.equal(events.filter(event=>event.type==="shoot" && event.id==="F06A").length,2);
  }
});

test("the boar's second shot is fatal about a second later even after dodging", () => {
  for (const dodge of [true,false]) {
    const {game,windows:[first,second]}=practice("F06A");
    if (dodge) assert.equal(game.tap(midpoint(first)),true);
    game.advance(second.at-.001);
    assert.equal(game.snapshot().failed,false);
    assert.equal(game.tap(second.close),false);
    game.advance(phases.find(phase=>phase.id==="F06C").start);
    const state=game.snapshot();
    assert.equal(state.time,second.at);
    assert.equal(state.id,"F06A");
    assert.equal(state.failed,true);
    assert.equal(state.chapter.shotgunPicked,false);
    const blasts=game.takeEvents().filter(event=>event.type==="shotgun-threat");
    assert.deepEqual(blasts.map(event=>[event.time,event.dodged]),[[first.at,dodge],[second.at,false]]);
    assert.ok(Math.abs(koba.toMusic(second.at)-koba.toMusic(first.at)-1)<.1);
  }
});

test("assist reaches the requested camera without awarding taps and Koba has his own health", () => {
  const game=create(1,0,{interactive:true});
  const goblinRisk=actionWindows.find(mark=>mark.risk);
  game.advance(goblinRisk.at);
  assert.equal(game.snapshot().health,75);
  game.advance(koba.toStory(koba.handover),{assist:true});
  assert.equal(game.snapshot().hero,"koba");
  assert.equal(game.snapshot().health,100);
  assert.equal(game.snapshot().tapCount,0);
  const kobaRisk=actionWindows.find(mark=>mark.id==="S03" && mark.risk);
  game.advance(kobaRisk.open,{assist:true});
  game.advance(kobaRisk.at);
  assert.equal(game.snapshot().health,75);
});

test("a Koba continue starts at the vocal handover with the Goblin's completed progress", () => {
  const game=create(1,0,{interactive:true});
  const first=actionWindows[0];
  assert.equal(game.tap((first.open+first.close)/2),true);
  const handover=koba.toStory(koba.handover);
  game.advance(handover,{assist:true});
  const checkpoint=game.snapshot().kobaCheckpoint;
  game.advance(koba.toStory(100));
  assert.equal(game.snapshot().failed,true);

  const retried=create(1,0,{interactive:true,checkpoint});
  const state=retried.snapshot();
  assert.equal(state.time,handover);
  assert.equal(state.hero,"koba");
  assert.equal(state.health,100);
  assert.equal(state.weapon,"hands");
  assert.equal(state.rounds,0);
  assert.equal(state.score,checkpoint.score);
  assert.equal(state.tapCount,1);
  assert.equal(state.chapter.apartment601PartiallyDestroyed,true);
  assert.equal(state.chapter.helicopterDead,true);
  assert.equal(state.chapter.riflePicked,undefined);
  assert.equal(state.failed,false);
});

test("the interactive route accepts every offered cue without shifting scripted rifle shots", () => {
  const game=create(1,0,{interactive:true});
  let accepted=0;
  actionWindows.forEach((mark,index)=>{
    assert.ok(mark.open<mark.close && mark.close<mark.at);
    if(index) assert.ok(actionWindows[index-1].close<=mark.open);
    if (mark.id==="F05A" && mark.index===0) {
      const landing=koba.toStory(36.60);
      game.advance(landing);
      assert.equal(game.snapshot().rounds,0);
      assert.equal(game.snapshot().reloadReady,true);
      assert.equal(game.tap(landing),true);
      assert.equal(game.snapshot().reloading,true);
      assert.equal(game.snapshot().rounds,0);
      game.advance(koba.toStory(37.09));
      assert.equal(game.snapshot().rounds,12);
      assert.equal(game.snapshot().reloading,false);
    }
    game.advance(midpoint(mark));
    if (game.snapshot().pending && !game.snapshot().reloadReady) {
      assert.equal(game.tap(midpoint(mark)),true,mark.id);
      accepted++;
    }
  });
  game.advance(koba.toStory(koba.end));
  assert.equal(game.snapshot().complete,true);
  assert.equal(game.snapshot().health,100);
  assert.equal(game.snapshot().tapCount,accepted);
  assert.equal(game.snapshot().missedCount,0);
  const events=game.takeEvents();
  assert.deepEqual(events.filter(event=>event.type==="shoot" && event.weapon==="rifle")
    .map(event=>Math.round(koba.toMusic(event.time)*100)),[9663,10239,10383,10527,10851,11067]);
  assert.deepEqual(events.filter(event=>event.type==="shoot" && event.id==="demonFight").map(event=>event.hit),
    [true,false,true,true]);
  assert.equal(events.filter(event=>event.type==="reload" && event.id==="F04F").length,1);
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
  assert.equal(health, 50);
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

test("The heavy automatic fires continuously across helicopter phases and reloads only when empty", () => {
  const game=create();
  const stop=phases.find(entry=>entry.id==="B06").start;
  game.advance(stop-.001);
  const events=game.takeEvents();
  const shots=events.filter(event=>event.type==="shoot" && event.weapon==="rotary");
  const reloads=events.filter(event=>event.type==="rotary-reload");
  assert.ok(reloads.length>=2);
  assert.deepEqual([...new Set(shots.map(shot=>shot.id))],["B01","B02","B03","B04","B05"]);
  assert.deepEqual(shots.map(shot=>shot.barrel),shots.map((_,index)=>index%3));
  assert.equal(game.snapshot().barrel,shots.at(-1).barrel);
  for (let index=1;index<shots.length;index++) {
    const before=shots[index-1],after=shots[index];
    const gap=koba.toMusic(after.time)-koba.toMusic(before.time);
    assert.ok(gap>=.10);
    if (gap>.16) assert.ok(reloads.some(reload=>reload.time>before.time && reload.time<after.time));
  }
  for (const reload of reloads) {
    const checking=create();
    checking.advance(reload.time);
    assert.equal(checking.snapshot().rounds,0);
    assert.ok(checking.snapshot().automaticReload>0);
  }
  const hitSounds=events.filter(event=>event.type==="heli-metal");
  assert.equal(hitSounds.length,shots.filter(shot=>shot.hit).length);
  assert.ok(events.some(event=>event.type==="heli-window"));
  assert.ok(events.some(event=>event.type==="heli-wall"));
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

test("the two-foot entry breaks the windshield before taking down the pilot", () => {
  const game=create();
  const advance=seconds=>game.advance(koba.toStory(seconds));
  const {glass,pilot}=koba.cockpit;
  advance(glass-.001);
  assert.ok(!game.snapshot().chapter.firstWreckGlassBroken);
  assert.ok(!game.snapshot().chapter.pilotDown);
  advance((glass+pilot)/2);
  assert.equal(game.snapshot().chapter.firstWreckGlassBroken,true);
  assert.ok(!game.snapshot().chapter.pilotDown);
  advance(pilot+.001);
  assert.equal(game.snapshot().chapter.pilotDown,true);
  advance(75.40);
  assert.equal(game.snapshot().weapon,"crowbar");
  assert.deepEqual(game.takeEvents()
    .filter(event=>event.id==="S02" && ["glass-break","cockpit-impact","crowbar-pickup"].includes(event.type))
    .map(event=>event.type),["glass-break","cockpit-impact","crowbar-pickup"]);
});

test("the downed helicopter lands before the crossing and the hatch blasts during the run", () => {
  const game=create();
  const {hit,touchdown,board,farSide,drainBlast,drainJump}=koba.street;
  const advance=seconds=>game.advance(koba.toStory(seconds));
  assert.ok(hit < touchdown && touchdown < board && board < farSide);
  advance(farSide+.003);
  const crossing=game.snapshot().chapter;
  assert.equal(crossing.secondWreck,true);
  assert.equal(crossing.bladeCrossed,true);
  assert.equal(crossing.farSideReached,true);
  assert.ok(!crossing.manholeOpen);
  advance(drainBlast+.003);
  assert.equal(game.snapshot().chapter.manholeOpen,true);
  assert.ok(!game.snapshot().chapter.sewerEntered);
  advance(drainJump+.003);
  assert.equal(game.snapshot().chapter.sewerEntered,true);
  assert.ok(drainBlast-farSide<.30 && drainJump-drainBlast<.55);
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

function liveHelicopterFight(scale=1) {
  const game=create(scale,0,{interactive:true});
  const time=music=>koba.toStory(music)*scale;
  const advance=music=>game.advance(time(music));
  game.advance(time(51.9),{assist:true});
  game.takeEvents();
  return {game,time,advance};
}

test("Interactive minigun stays quiet until held and the first exposed hit costs health on contact", () => {
  const {game,advance}=liveHelicopterFight();
  advance(53.41);
  assert.equal(game.takeEvents().some(event=>event.weapon==="rotary"),false);
  assert.equal(game.snapshot().rotaryPrompt,true);
  assert.equal(game.snapshot().rounds,26);
  assert.equal(game.snapshot().airframeHits,0);
  advance(53.48);
  assert.equal(game.snapshot().counterTrail.at(-1).targetsPlayer,true);
  assert.equal(game.snapshot().health,100);
  advance(53.54);
  assert.equal(game.snapshot().health,84);
  assert.equal(game.snapshot().damageTaken,16);
});

test("The held minigun suppresses counterfire, stops on release and automatically reloads on empty", () => {
  const {game,time,advance}=liveHelicopterFight(.97);
  assert.equal(game.setRotaryHeld(true,time(52.22)),true);
  advance(53.62);
  assert.equal(game.snapshot().rotaryHeld,true);
  assert.equal(game.snapshot().held,false);
  assert.equal(game.snapshot().health,100);
  assert.ok(game.snapshot().airframeHits>0);
  assert.ok(game.snapshot().rounds<26);
  assert.equal(game.setRotaryHeld(false,time(53.62)),true);
  game.takeEvents();
  const remaining=game.snapshot().rounds;
  advance(54.55);
  assert.equal(game.snapshot().rotaryHeld,false);
  assert.equal(game.snapshot().rounds,remaining);
  assert.equal(game.takeEvents().some(event=>event.weapon==="rotary"),false);
  assert.equal(game.snapshot().health,84);
  assert.equal(game.setRotaryHeld(true,time(54.56)),true);
  advance(58.07);
  const events=game.takeEvents();
  assert.ok(events.some(event=>event.type==="rotary-reload"));
  assert.ok(events.some(event=>event.weapon==="rotary" &&
    event.time>events.find(cue=>cue.type==="rotary-reload").time));
  assert.equal(game.snapshot().health,84);
  advance(60.66);
  assert.equal(game.snapshot().rotaryPrompt,false);
  assert.equal(game.snapshot().rotaryHeld,false);
  assert.equal(game.setRotaryHeld(true,time(60.66)),false);
  advance(66.80);
  assert.equal(game.snapshot().chapter.helicopterDead,true);
  assert.equal(game.snapshot().chapter.bossHp,0);
});
