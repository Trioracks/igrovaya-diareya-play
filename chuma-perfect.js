
(function (root) {
  "use strict";

  const magazineSize = 12;
  const reloadDuration = .78;
  const pistolReloadDuration = .48;
  const pistolShotGap = .14;
  const shotgunTiming = Object.freeze({start:.12,lock:.28,end:.50});
  const automaticBarrels = 3;
  const automaticMagazine = 26;
  const automaticTiming = Object.freeze({interval:.114, flight:.065, lower:.34, sound:.38, load:.62, end:1.06});
  const koba = root.ChumaKobaCues ?? (typeof module!=="undefined" && module.exports
    ? require("./chuma-koba-cues.js") : null);
  const doorTiming = Object.freeze({ stall:.39, open:.91, startWalk:1.01, exit:1.89 });
  const stairFight = Object.freeze({windup:.30,strike:.43,firstShot:.53,secondShot:.64,death:.68,landed:.865});
  const interactionTiming = Object.freeze({
    pistol: { contact:.26, duration:.79 },
    "card-pickup": { contact:.24, duration:.58 },
    "card-use": { contact:.38, duration:.86, doorDelay:.07 },
  });

  const railScene=(id,start,end,{action,at,marks=[]}={}) => ({
    id,start,end,action,automatic:at===undefined ? undefined : start+(end-start)*at,
    marks:marks.map(([fraction,delta,sound])=>[start+(end-start)*fraction,delta,sound]),
  });

  function shotgunScene(id,start,end,options) {
    const phase=railScene(id,start,end,options);
    phase.marks=phase.marks.flatMap(mark=>mark[2]==="shoot"
      ? [mark,[mark[0]+shotgunTiming.start,{},"shotgun-pump"]] : [mark]);
    phase.marks.sort((a,b)=>a[0]-b[0]);
    return phase;
  }

  const phases = [
    { id: "foyerKick", start: 6.86, end: 9.76, scripted: [8.00], action: "kick" },
    { id: "redLift", start: 9.76, end: 12.70, scripted: [11.02], action: "lift-check" },
    { id: "pistol", start: 12.70, end: 16.20, scripted: [15.36], action: "pistol" },
    { id: "reform", start: 16.20, end: 17.84, scripted: [] },
    { id: "demonFight", start: 17.84, end: 21.34, scripted: [18.47,18.94,19.51,20.44], attackAt: 20.24, action: "shoot" },
    { id: "cardPickup", start: 21.34, end: 23.04, scripted: [21.97], action: "card-pickup" },
    { id: "cardReader", start: 23.04, end: 27.18, scripted: [26.18], action: "card-use" },
    { id: "enterLift", start: 27.18, end: 28.83, scripted: [] },
    { id: "L01", start: 28.83, end: 29.86, marks:[[29.08,{},"step"],[29.71,{},"elevator-pull"]] },
    { id: "L02", start: 29.86, end: 31.52, automatic:30.42, action:"panel",
      marks:[[30.72, {selectedFloor:6}, "panel"]] },
    { id: "L03", start: 31.52, end: 34.87, marks:[
      [31.74, {}, "lift-start"], [31.74, {}, "floor-tick"], [32.44, {floor:2}, "floor-tick"], [33.70, {floor:3}, "floor-tick"],
    ] },
    { id: "L04", start: 34.87, end: 35.72, marks:[
      [34.89, {floor:4}, "floor-tick"], [35.15, {liftRoofBroken:true}, "ceiling-impact"],
    ] },
    { id: "L05", start: 35.72, end: 37.85, action:"shoot", automatic:36.52, marks:[
      [36.13, {}, "demon-land"], [36.46, {}, "demon-strike"],
      [36.69, {}, "shoot"], [36.91, {}, "shoot"], [37.15, {}, "shoot"],
      [37.16, {liftDemonDead:true}, "demon-death"],
    ] },
    { id: "L06", start: 37.85, end: 38.84, marks:[
      [37.94, {}, "lift-fall"], [38.57, {floor:3, liftCrashed:true}, "ceiling-impact"],
    ] },
    { id: "L07", start: 38.84, end: 41.04, automatic:39.08, marks:[
      [39.08 + doorTiming.stall, {}, "lift-strain"],
      [39.08 + doorTiming.open, {liftDoorsOpen:true}, "elevator-pull"],
      [40.78, {}, "step"],
    ] },
    { id:"F03A", start:41.04, end:42.74, sound:[41.86,"step"] },
    { id:"F03B", start:42.74, end:45.62, automatic:44.07, action:"shoot", marks:[
      [43.35,{slabCollapsed:true},"ceiling-impact"], [44.07,{},"shoot"], [44.30,{},"shoot"],
      [44.50,{hallDemonDead:true},"demon-death"],
    ] },
    { id:"F03C", start:45.62, end:48.47, automatic:46.22, action:"climb", marks:[
      [46.35,{},"run"], [47.42,{floor:4},"step"],
    ] },
    { id:"F04A", start:48.47, end:50.11, sound:[49.72,"step"] },
    { id:"F04B", start:50.11, end:51.52, sound:[50.92,"step"] },
    { id:"F04C", start:51.52, end:52.77, automatic:51.74, action:"jump", marks:[
      [51.74,{},"jump"], [52.36,{floor4PitCrossed:true},"demon-land"],
    ] },
    { id:"F04D", start:52.77, end:54.47, marks:[
      [53.13,{floor4LiftBroken:true},"ceiling-impact"],
    ] },
    { id:"F04E", start:54.47, end:57.12, automatic:55.16, action:"shoot", marks:[
      [55.16,{},"shoot"],
      [55.24,{floor4ExtinguisherBlown:true,stairDoorOpen:true},"extinguisher-blast"],
    ] },
    railScene("F04F",57.12,60.16,{action:"reload",at:.40,marks:[
      [.15,{},"run"], [.56,{equip:"pistol",ammo:12},"reload"], [.95,{floor:5},"step"],
    ]}),
    railScene("F05A",60.16,62.98,{action:"shoot",at:stairFight.firstShot,marks:[
      [.11,{},"step"], [.24,{},"step"], [stairFight.strike,{},"demon-strike"],
      [stairFight.firstShot,{},"shoot"], [stairFight.secondShot,{},"shoot"],
      [stairFight.death,{floor5DemonDead:true},"demon-death"],
    ]}),
    railScene("F06A",62.98,66.71,{action:"shoot",at:.68,marks:[
      [.20,{},"run"], [.53,{floor:6},"step"], [.70,{},"shotgun-threat"], [.75,{},"shoot"], [.79,{},"shoot"],
      [.80,{floor6PigDead:true},"demon-death"],
    ]}),
    railScene("F06B",66.71,68.48,{action:"pickup",at:.20,marks:[
      [.45,{shotgunPicked:true,equip:"shotgun",ammo:8},"pickup"],
    ]}),
    railScene("F06C",68.48,70.24,{action:"kick",at:.25,marks:[
      [.34,{floor6CorridorOpen:true},"entrance-break"],
    ]}),
    railScene("A601A",70.24,72.51,{action:"kick",at:.48,marks:[
      [.57,{apt601Open:true},"entrance-break"],
    ]}),
    shotgunScene("A601B",72.51,75.03,{action:"shoot",at:.42,marks:[
      [.42,{aptDemonDead:true},"shoot"], [.42,{},"demon-death"],
    ]}),
    railScene("A601C",75.03,77.19,{marks:[
      [.12,{kitchenFiring:true},"burst"], [.40,{},"burst"], [.69,{},"burst"],
    ]}),
    railScene("A601D",77.19,78.65,{marks:[ [.24,{},"burst"], [.68,{},"burst"] ]}),
    shotgunScene("A601E",78.65,80.43,{action:"shoot",at:.37,marks:[
      [.37,{},"shoot"], [.43,{kitchenWallBroken:true,gunnerDead:true,kitchenFiring:false},"extinguisher-blast"],
      [.47,{},"demon-death"],
    ]}),
    railScene("A601F",80.43,82.08),
    railScene("A601G",82.08,83.96,{action:"pickup",at:.24,marks:[
      [.44,{minigunPicked:true,equip:"rotary",ammo:automaticMagazine},"pickup"],
    ]}),
    railScene("B01",83.96,86.55,{marks:[
      [.35,{helicopterEngaged:true},"rotor"],
    ]}),
    railScene("B02",86.55,87.99),
    railScene("B03",87.99,92.31),
    railScene("B04",92.31,95.03,{marks:[
      [.11,{},"rocket"], [.43,{missileImpactProgress:.43,missileHitFacade:true,apartment601PartiallyDestroyed:true},"stair-blast"],
    ]}),
    railScene("B05",95.03,99.51,{marks:[
      [.57,{},"door603-impact"],
    ]}),
    railScene("B06",99.51,102.10,{action:"kick",at:.65,marks:[
      [.18,{},"jump"], [.37,{},"heli-burst"], [.55,{},"step"], [.74,{apartment603Open:true},"entrance-break"],
    ]}),
    railScene("B07",102.10,104.91,{action:"catch",at:.38,marks:[
      [.02,{kobaMet:true}], [.63,{rpgCatchProgress:.63,rpgCaught:true,equip:"rocket",ammo:1},"pickup"],
    ]}),
    railScene("B08",104.91,107.07,{marks:[ [.38,{},"step"] ]}),
    railScene("B09",107.07,109.95,{action:"shoot",at:.19,marks:[
      [.19,{},"shoot"], [.32,{},"late-rocket"],
      [.47,{helicopterDeathProgress:.47,helicopterDead:true,bossHp:0},"stair-blast"],
      [.65,{helicopterDeathProgress:.65,helicopterDead:true,bossHp:0},"late-rocket-impact"],
    ]}),
    railScene("B10",109.95,112.34,{action:"high-five",at:.49,marks:[
      [.24,{},"step"], [.72,{highFiveProgress:.72,highFiveDone:true},"high-five"],
    ]}),
    railScene("B11",112.34,117.12,{marks:[
      [0,{controllingKoba:true,equip:"hands"}],
    ]}),
    ...koba.phases,
  ].map(phase => ({
    ...phase, rail: !phase.scripted, required:phase.scripted?.length ?? 0,
  }));

  const fight = phases.filter(phase => /^B0[1-5]$/.test(phase.id));
  const cover=fight.at(-1);
  const playerCounters=new Set([2,4,6,8,11,13]);
  const rotaryRailSounds=new Set(["rotary-rail-shot","heli-metal","rotary-lower","rotary-reload","rotary-loaded"]);
  const fightPhase = at => fight.find(entry=>entry.start<=at && at<entry.end);
  function combatMark(musicAt, type, delta={}) {
    const at=koba.toStory(musicAt);
    fightPhase(at)?.marks.push([at,delta,type]);
  }

  function helicopterInSight(at) {
    const facing=(at-cover.start)/(cover.end-cover.start);
    return facing<.43 || facing>.80;
  }

  for (const [index,at] of [52.39,52.96,53.42,53.90,54.38,54.87,55.38,55.94,56.52,57.73,58.17,58.70,59.22,59.69,60.18].entries()) {
    combatMark(at,"heli-counter",{index});
    combatMark(at+.11,index===0 ? "heli-window" : "heli-wall",{index});
  }
  const fightEnd=koba.toMusic(fight.at(-1).end);
  for (let at=52.53, left=automaticMagazine; at<fightEnd;) {
    const time=koba.toStory(at);
    const hit=helicopterInSight(time);
    combatMark(at,"rotary-rail-shot",{hit});
    if (hit) combatMark(at+automaticTiming.flight,"heli-metal");
    left--;
    if (left>0) {
      at+=automaticTiming.interval;
      continue;
    }
    combatMark(at,"rotary-lower");
    combatMark(at+automaticTiming.sound,"rotary-reload");
    combatMark(at+automaticTiming.load,"rotary-loaded");
    at+=automaticTiming.end;
    left=automaticMagazine;
  }
  fight.forEach(phase=>phase.marks.sort((a,b)=>a[0]-b[0]));
  const liveFightMarks=new Map(fight.map(phase=>
    [phase.id,phase.marks.filter(([, ,sound])=>!rotaryRailSounds.has(sound))]));
  for (let beat=52.53; beat<fightEnd; beat+=automaticTiming.interval) {
    const at=koba.toStory(beat);
    const phase=fightPhase(at);
    if (phase) liveFightMarks.get(phase.id).push([at,{hit:helicopterInSight(at)},"rotary-rail-shot"]);
  }
  for (const marks of liveFightMarks.values()) marks.sort((a,b)=>a[0]-b[0]);

  // The time of a missed attack is on the music clock. A shot interrupts the
  // current encounter, and its later attack window disappears.
  const goblinFights = {
    foyerKick: {windows:[[5.65,6.28,"kick"]], recover:6.49},
    demonFight: {windows:[[11.74,12.36,"shoot"],[12.38,13.09,"shoot"]], fireFrom:11.92, shots:4, stray:1},
    L05: {windows:[[22.68,23.20,"shoot"],[23.22,23.83,"shoot"]], fireFrom:22.95, shots:3,
      dead:"liftDemonDead", escaped:"passedLiftDemon"},
    F03B: {windows:[[27.88,28.37,"shoot"],[28.39,28.96,"shoot"]], fireFrom:28.05, shots:4, stray:1,
      dead:"hallDemonDead", escaped:"passedHallDemon"},
    F04E: {windows:[[34.51,35.04,"shoot"],[35.06,35.65,"shoot"]], dead:"floor4ExtinguisherBlown", escaped:"passedFloor4Demon"},
    F05A: {windows:[[37.98,38.55,"shoot"],[38.57,39.00,"shoot"]], fireFrom:38.13, shots:3,
      dead:"floor5DemonDead", escaped:"passedFloor5Demon"},
    F06A: {windows:[[40.18,40.71,"dodge"],[40.76,41.64,"shoot",41.54]], shots:2, dead:"floor6PigDead"},
    A601B: {windows:[[45.04,45.55,"shoot"],[45.57,46.13,"shoot"]], fireFrom:45.13,
      dead:"aptDemonDead", escaped:"passedApartmentDemon"},
  };
  const pistolReloadSpots={
    F04F:{open:36.23,close:37.59,needed:goblinFights.F05A.shots},
    F06A:{open:39.48,close:40.13,needed:goblinFights.F06A.shots},
  };
  const goblinWindows = Object.entries(goblinFights).flatMap(([id,fight])=>fight.windows.map(
    ([open,beat,kind,close=beat-.035],index)=>Object.freeze({id,kind,index,tapId:id+"."+kind+"."+(index+1),at:koba.toStory(beat),
      open:koba.toStory(open),close:koba.toStory(close),risk:true}),
  ));
  const controls = {
    S02: [["cockpit-impact","Ударить ногами","cockpitCut"]],
    S03: [["street-crater","Уклониться от взрыва","blastMissed"],["blade-step","Шагнуть на лопасть","bladeHit",0,.035,0,.445]],
    S04: [["jump","Прыгнуть в люк","hatchHit"]],
    S05: [["crowbar-hit","Ударить паука"],["crowbar-hit","Ударить второго паука",null,1]],
    S06: [["big-spider","Уклониться от паука","pursuitHit"],["rifle-pickup","Подобрать карабин","riflePickupHit",0,.035,-.005]],
    S07: [["shoot","Стрелять в глаз","spiderShotMissed",0,.26,-.245]],
    S08: [["shoot","Первая цепь",null,0,.035,.21],
      ["shoot","Вторая цепь",null,1,.035,.20],["shoot","Третья цепь",null,2,.035,.21]],
    S09: [["shoot","Перехватить ракету","rocketInterceptMissed",0,.035,-.005],
      ["shoot","Стрелять в волка","wolfShotMissed",1,.12,-.08]],
  };
  const streetTapTrim = {blastMissed:.06,bladeHit:.04};
  const actionWindows=Object.freeze([...goblinWindows,...phases.flatMap(phase=>(controls[phase.id] ?? []).map(
    ([event,label,outcome,occurrence=0,lead=.035,impactOffset=0,windowLength=.74])=>{
      const cue=event==="attack" ? phase.attackAt : event
        ? phase.marks?.filter(mark=>mark[2]===event)[occurrence]?.[0]
        : phase.scripted?.[0] ?? phase.automatic;
      if (!Number.isFinite(cue)) throw new Error("Missing action cue for "+phase.id+": "+label);
      const beat=koba.toMusic(cue);
      const at=impactOffset ? koba.toStory(beat+impactOffset) : cue;
      const close=beat-lead;
      const trim=streetTapTrim[outcome];
      return Object.freeze({id:phase.id,label,risk:true,outcome,tapId:outcome ?? phase.id+"."+event+"."+(occurrence+1),at,close:koba.toStory(close),
        open:koba.toStory(close-windowLength), ...(trim && {streetOpen:koba.toStory(close-windowLength+trim)})});
    },
  ))].sort((a,b)=>a.open-b.open));
  const windowsByScene=new Map();
  for (const window of actionWindows) {
    if (!windowsByScene.has(window.id)) windowsByScene.set(window.id,[]);
    windowsByScene.get(window.id).push(window);
  }
  const tacticalWindows = Object.freeze([ ...[
    ["A601C", "wallCover", .40, .40, .46, "Укрыться от огня"],
    ["A601E", "extinguisherCover", .43, .37, .44, "Отшагнуть и выстрелить"],
    ["B04", "facadeCover", .43, .43, .51, "Отскочить от ракеты"],
    ["B06", "corridorCover", .37, .37, .46, "Нырнуть вправо"],
    ["B09", "rpgAim", .17, .17, .49, "Выстрелить из RPG"],
  ].map(([id,tactic,impact,limit,width,label]) => {
    const phase = phases.find(entry => entry.id === id);
    const cue = fraction => phase.start + (phase.end - phase.start) * fraction;
    const close = koba.toMusic(cue(limit)) - .025;
    return Object.freeze({ id, tactic, tapId:tactic, label, risk: true, at: cue(impact),
      open: koba.toStory(close - width), close: koba.toStory(close) });
  }), Object.freeze({id:"S04",tactic:"sewerDodge",tapId:"sewerDodge",label:"Уклониться от шара",risk:true,
    at:koba.toStory(koba.sewerFireball.impact),open:koba.toStory(koba.sewerFireball.launch+.025),
    close:koba.toStory(koba.sewerFireball.impact-.025)}) ]);
  const rpgCue = tacticalWindows.find(cue=>cue.id==="B09");
  const strayWeapons = new Set(["pistol", "shotgun", "rifle"]);
  const {bladeHitAt,hatchHitAt,pursuitHitAt,rifleHitAt,riflePickAt,spiderHitAt,wolfHitAt}=koba.branches;
  const kobaContacts={
    S03:[[bladeHitAt,"bladeHit",25]],
    S04:[[hatchHitAt,"hatchHit",25]],
    S06:[[pursuitHitAt,"pursuitHit",25,"spider-strike"],
      [rifleHitAt,"riflePickupHit",20,"spider-strike"],[riflePickAt,"riflePickupHit",0,"rifle-pickup"]],
    S07:[[spiderHitAt,"spiderShotMissed",100,"spider-strike"]],
    S09:[[110.67,"wolfShotMissed",0,"rocket"],[wolfHitAt,"wolfShotMissed",100,"chain-blast"]],
  };
  const fightSounds=new Set(["shoot","demon-death","demon-strike","shotgun-threat","shotgun-pump","extinguisher-blast"]);

  function create(scale = 1, initialScore = 0, { interactive=false, checkpoint, tapRules=false, streetTapRules=false, shortTapRules=false } = {}) {
    const tapGate = interactive && tapRules ? root.CampaignScore.tapGate(.4, .25) : null;
    let index = 0, hits = 0, time = phases[0].start * scale, actionAt = -Infinity;
    let lastDamageAt = -Infinity, damageTaken = 0, foyerKickAt = Infinity, pistolAt = Infinity;
    let demonAttackAt = Infinity, demonDeathProgress = null;
    let activeGoblinFight=false, livePlayer=false, neighborStrikeAt=-Infinity, neighborShoveAt=-Infinity;
    let foyerDemonBurst=false, boarFireAt=-Infinity, boarDodgeAt=-Infinity, boarDefeatedAt=-Infinity;
    let encounterDefeatedAt=-Infinity, encounterPassedAt=-Infinity, hallDefeatedAt=-Infinity;
    let lastShotAt = -Infinity, shotSerial = 0, shotHits = 0, lastShotStrayed=false;
    let pistolReloadFrom=-Infinity, pistolReloadUntil=-Infinity;
    let emptyClicks = 0, reloadElapsed = null;
    let health = 100, rounds = 0, score = initialScore, armed = false, card = false;
    let lastTapAt=-Infinity, tapConfirmedRisk=false, tapCount=0, missedCount=0;
    let kobaCheckpoint;
    let weapon = "pistol", equippedAt = -Infinity;
    let pickupItem = null, pickupAt = -Infinity, barrel = null;
    let autoReloadAt=-Infinity, glassAt=-Infinity, airframeHits=0, automaticTarget=null;
    let rotaryHeld=false, rotaryReadyAt=-Infinity;
    const airframeTrail=[], counterTrail=[], rotaryEffects=[];
    const collect = (item,at) => { pickupItem=item; pickupAt=at; };
    const storedRounds = {};
    let liftUnlocked = false;
    const chapter = { selectedFloor:null, floor:1, liftRoofBroken:false, liftDemonDead:false,
      liftCrashed:false, liftDoorsOpen:false, slabCollapsed:false, hallDemonDead:false,
      floor4PitCrossed:false, floor4LiftBroken:false, floor4ExtinguisherBlown:false, stairDoorOpen:false,
      floor5DemonDead:false,floor6PigDead:false,shotgunPicked:false,floor6CorridorOpen:false,
      kitchenGlassBroken:false,helicopterEngaged:false,bossHp:100,helicopterDead:false,controllingKoba:false };
    const events = [], demonWounds = [];
    const current = () => phases[index];
    const progressAt = (phase,seconds) => (seconds - phase.start) / (phase.end - phase.start);
    const taps=new Set();
    const blockedWindows=new Set();
    let lastMistap = Infinity;
    const finishedFights=new Set();
    const followups=[];
    const failed=()=>health===0;
    function openAt(mark) {
      return streetTapRules ? mark.streetOpen ?? mark.open : mark.open;
    }

    function shortenedOpenAt(mark) {
      const open = openAt(mark);
      if (lastMistap >= mark.close * scale) return open;
      return koba.toStory((koba.toMusic(open) + koba.toMusic(mark.close)) / 2);
    }

    function inWindow(mark, open) {
      return time >= open * scale && time < mark.close * scale;
    }

    function promptFor(mark) {
      if (!mark) return;
      const open = shortenedOpenAt(mark);
      if (inWindow(mark, open)) return open === mark.open ? mark : { ...mark, open };
    }

    function inputWindow() {
      const {id,input}=current();
      if (!interactive) return input?.find(mark=>!taps.has(mark.at) && time<mark.at*scale && time>=(mark.at-.24)*scale);
      const tactic = tapGate && tacticalWindows.find(mark =>
        !taps.has(mark.at) && inWindow(mark, shortenedOpenAt(mark)));
      if (tactic) return promptFor(tactic);
      if (time<pistolReloadUntil) return;
      const offered=chapter.controllingKoba ? actionWindows : windowsByScene.get(id);
      const mark=offered?.find(mark=>!finishedFights.has(mark.id) && !taps.has(mark.at)
        && inWindow(mark, openAt(mark)));
      if (weapon==="pistol" && armed && !chapter.floor6PigDead) {
        if (mark?.kind==="shoot" && rounds<(goblinFights[id].shots ?? 1)) {
          return {...mark,kind:"reload"};
        }
        if (rounds===0 && !mark && time-lastShotAt>=.16*scale) {
          return {id,kind:"reload",open:current().start,close:current().end};
        }
        const spot=pistolReloadSpots[id];
        if (spot && rounds<spot.needed) {
          const open=koba.toStory(spot.open), close=koba.toStory(spot.close);
          if (time>=open*scale && time<close*scale) return {id,kind:"reload",open,close};
        }
      }
      return promptFor(mark);
    }
    const held = () => false;
    const reloadReady = () => false;
    const complete = () => time >= phases.at(-1).end * scale;
    const rotaryAvailable = () => interactive && !failed() && weapon==="rotary" &&
      chapter.helicopterEngaged && liveFightMarks.has(current().id);
    const emit = (type, at, id = current().id) => events.push({ type, time: at, id, weapon: type === "shoot" ? "pistol" : "hands" });

    function fireBoar(phase,at,dodged=false) {
      boarFireAt=at;
      const sceneState={...snapshot(),time:at,progress:progressAt(phase,at/scale),boarFireAge:0};
      events.push({type:"shotgun-threat",time:at,id:phase.id,weapon:"shotgun",dodged,sceneState});
    }

    function takeDamage(at,amount=25,cause=current().id) {
      lastDamageAt = at;
      const remaining=Math.max(interactive ? 0 : 25,health-amount);
      damageTaken=health-remaining;
      health=remaining;
      events.push({ type:"foyer-hurt", time:at, id:current().id, weapon:"hands", damage:damageTaken, cause, healthAfter:health });
    }

    function advanceTo(phase, to, branch=false) {
      const from = time;
      time = to;
      if (phase.rail) {
        advanceRail(phase, from, to, branch);
        return;
      }
      if (branch) return;
      const soundAt = phase.sound?.[0] * scale;
      if (from < soundAt && to >= soundAt) emit(phase.sound[1],soundAt,phase.id + "-ambience");
      const timing = interactionTiming[phase.action];
      if (timing && hits) {
        const contactAt = actionAt + timing.contact * scale;
        if (from < contactAt && to >= contactAt) {
          if (phase.action === "pistol") {
            pistolAt = contactAt;
            collect("pistol",contactAt);
            armed = true;
            rounds = magazineSize;
          } else if (phase.action === "card-pickup") {
            card = true;
            collect("card",contactAt);
          } else {
            liftUnlocked = card;
          }
          emit(phase.action === "card-use" && !liftUnlocked ? "elevator-locked" : phase.action,contactAt);
        }
      }
      const strikeAt = phase.attackAt * scale;
      if (hits < phase.required && from < strikeAt && to >= strikeAt) {
        demonAttackAt = strikeAt;
        if (!interactive) takeDamage(strikeAt);
      }
    }

    function applyWorldChange(phase, at, delta, sound) {
      if (sound==="sewer-fireball" && !tapGate) return;
      if (phase.id === "B09") {
        const late = livePlayer && tapGate && !taps.has(rpgCue.at);
        if (sound === "late-rocket" || sound === "late-rocket-impact") {
          if (!late) return;
          sound = sound === "late-rocket" ? "shoot" : "stair-blast";
        } else if (late && (sound === "shoot" || delta.helicopterDead)) return;
        if (sound === "shoot" && tapGate) chapter.rpgFireProgress = progressAt(phase, at / scale);
      }
      if (phase.id==="S06" && delta.riflePicked && chapter.riflePickupHit && at<koba.toStory(riflePickAt)*scale) return;
      if (phase.id==="S07" && chapter.spiderShotMissed && (delta.spiderCriticalFired || delta.bigSpiderDead)) return;
      if (phase.id==="S09") {
        if (chapter.wolfShotMissed && (delta.roofShots===2 || delta.roofWolfDown)) return;
        if (chapter.rocketInterceptMissed && delta.roofShots===1) return;
        if (chapter.rocketInterceptMissed && delta.roofRocketIntercepted) {
          emit(sound,at,phase.id);
          takeDamage(at,25,"roof-rocket");
          return;
        }
      }
      if (sound==="rotary-rail-shot") {
        if (livePlayer && (!rotaryHeld || !rounds || at<rotaryReadyAt)) return;
        fireRail(phase,at,delta.hit);
        automaticTarget=delta.hit ? airframeHits : null;
        if (livePlayer) queueRotaryEffects(at,delta.hit);
        return;
      }
      if (sound==="heli-metal") {
        airframeTrail.push({id:phase.id,p:progressAt(phase,at/scale),at,index:airframeHits++});
        chapter.bossHp=Math.max(22,100-airframeHits*1.52);
        emit("heli-metal",at,phase.id);
        return;
      }
      if (sound==="rotary-lower") { autoReloadAt=at; return; }
      if (sound==="rotary-loaded") { rounds=automaticMagazine; return; }
      if (sound==="heli-counter") {
        const targetsPlayer=livePlayer && rotaryAvailable() && !rotaryHeld && playerCounters.has(delta.index);
        counterTrail.push({id:phase.id,p:progressAt(phase,at/scale),at,index:delta.index,targetsPlayer});
        emit("heli-burst",at,phase.id);
        return;
      }
      if (sound==="heli-window" || sound==="heli-wall") {
        if (sound==="heli-window") { glassAt=at; chapter.kitchenGlassBroken=true; }
        emit(sound,at,phase.id);
        const counter=counterTrail.at(-1);
        if (livePlayer && counter?.index===delta.index && counter.targetsPlayer) takeDamage(at,16,"helicopter-fire");
        return;
      }
      const {equip,ammo,...world}=delta;
      if (world.controllingKoba && !chapter.controllingKoba) {
        health=100;
        lastDamageAt=-Infinity;
        damageTaken=0;
        kobaCheckpoint=Object.freeze({score,tapCount,missedCount});
      }
      Object.assign(chapter, world);
      if (equip) {
        if (weapon!==equip) {
          storedRounds[weapon]=rounds;
          equippedAt=at;
          barrel=null;
        }
        weapon=equip;
        rounds=ammo ?? storedRounds[equip] ?? 0;
        armed = equip!=="hands";
      }
      if (sound==="pickup" || sound==="rifle-pickup" || sound==="crowbar-pickup") {
        collect(equip ?? weapon,at);
      }
      if (sound === "shoot") fireRail(phase, at);
      else if (sound === "floor-tick") events.push({type:sound,time:at,id:phase.id,floor:chapter.floor});
      else if (sound === "demon-strike") {
        demonAttackAt = at;
        if (phase.id==="F05A" || interactive) emit(sound,at,phase.id);
        if (!interactive) takeDamage(at);
      } else if (sound==="shotgun-threat") {
        fireBoar(phase,at);
        if (!interactive) takeDamage(at);
      } else if (sound) emit(sound, at, phase.id);
    }

    function queueRotaryEffects(at,hit) {
      const beat=koba.toMusic(at/scale);
      const later=seconds=>koba.toStory(beat+seconds)*scale;
      if (hit) rotaryEffects.push({at:later(automaticTiming.flight),sound:"heli-metal"});
      if (rounds) return;
      autoReloadAt=at;
      rotaryEffects.push({at:later(automaticTiming.sound),sound:"rotary-reload"},
        {at:later(automaticTiming.load),sound:"rotary-loaded"});
      rotaryReadyAt=later(automaticTiming.end);
    }

    function playRotaryEffects(phase,to) {
      while (rotaryEffects[0]?.at<=to) {
        const {at,sound}=rotaryEffects.shift();
        applyWorldChange(phase,at,{},sound);
      }
    }

    function advanceRail(phase, from, to, branch) {
      const crossed = at => from < at && at <= to;
      const soundAt = phase.sound?.[0] * scale;
      if (crossed(soundAt)) emit(phase.sound[1],soundAt,phase.id);
      const start = phase.automatic * scale;
      const playerReload=livePlayer && phase.id==="F04F";
      if (!branch && !playerReload && crossed(start)) actionAt = start;
      const marks=livePlayer && liveFightMarks.get(phase.id) || phase.marks;
      for (const [seconds, delta, sound, action] of marks ?? []) {
        const at = seconds * scale;
        if (branch && fightSounds.has(sound)) continue;
        if (playerReload && sound==="reload") continue;
        if (crossed(at) || phase.id==="B11" && at===from && !chapter.controllingKoba) {
          if (livePlayer) playRotaryEffects(phase,at);
          if (action || phase.id.startsWith("S") && ["rifle-bolt","rope-grab","cockpit-impact"].includes(sound)) {
            actionAt=at;
            chapter.kobaAction=sound;
          }
          applyWorldChange(phase, at, delta, sound);
          if (failed()) {
            time=at;
            rotaryHeld=false;
            return;
          }
        }
      }
      if (livePlayer) playRotaryEffects(phase,to);
    }

    function fireRail(phase, at, hit=true, sceneState, stray=false) {
      if (rounds===0) {
        emit("dry-fire",at,phase.id);
        return;
      }
      rounds--;
      lastShotAt = at;
      lastShotStrayed=stray;
      if (hit) {
        shotHits++;
        score += 100;
      }
      const event={type:"shoot",time:at,id:phase.id,weapon,hit,serial:++shotSerial};
      if (sceneState) event.sceneState=sceneState;
      if (stray) event.stray=true;
      if (weapon==="rotary") {
        barrel=barrel===null ? 0 : (barrel+1)%automaticBarrels;
        event.barrel=barrel;
      }
      events.push(event);
    }

    function advancePhase(phase,to,branch=false) {
      while (!branch && phase.scripted && hits < phase.required && phase.scripted[hits] * scale <= to) {
        advanceTo(phase, phase.scripted[hits] * scale);
        if (phase.action === "shoot") shoot(phase, true);
        else applyAction(phase);
      }
      advanceTo(phase,to,branch);
    }

    function fireEncounterShot(phase,{at,stray,last}) {
      const {id}=phase;
      const progress=progressAt(phase,at/scale);
      const effectState=snapshot();
      actionAt=at;
      fireRail(phase,at,!stray,effectState,stray);
      if (id==="demonFight" && !stray) {
        hits++;
        demonWounds.push({at,progress});
      }
      if (!last) return;
      encounterDefeatedAt=at;
      if (id==="demonFight") {
        demonDeathProgress=progress;
      } else {
        chapter[goblinFights[id].dead]=true;
        if (id==="F05A") chapter.floor5DefeatProgress=progress;
      }
      if (id==="F06A") boarDefeatedAt=at;
      if (id==="F03B") hallDefeatedAt=at;
      if (id==="F04E") {
        chapter.stairDoorOpen=true;
        emit("extinguisher-blast",at);
      } else {
        emit("demon-death",at);
      }
    }

    function queueEncounterShots(phase,at) {
      const {id}=phase;
      const fight=goblinFights[id];
      const count=fight.shots ?? 1;
      const start=Math.max(koba.toMusic(at/scale),fight.fireFrom ?? -Infinity);
      const end=koba.toMusic(phase.end-(id==="demonFight" ? .62 : 0))-.025;
      const gap=count===1 ? 0 : Math.min(pistolShotGap,(end-start)/(count-1));
      finishedFights.add(id);
      for (let shot=0;shot<count;shot++) {
        const cue={id,at:shot===0 && start===koba.toMusic(at/scale) ? at : koba.toStory(start+gap*shot)*scale,
          type:"encounter-shot",stray:shot===fight.stray,last:shot===count-1};
        if (cue.at===at) fireEncounterShot(phase,cue);
        else followups.push(cue);
        if (weapon==="shotgun") followups.push({at:cue.at+shotgunTiming.start*scale,type:"shotgun-pump",id});
      }
    }

    function startPistolReload(at) {
      pistolReloadFrom=at;
      pistolReloadUntil=koba.toStory(koba.toMusic(at/scale)+pistolReloadDuration)*scale;
      emit("reload",at);
    }

    function resolveWindow(phase,mark,at) {
      const pressed=taps.has(mark.at);
      if (!pressed && lastMistap < mark.close * scale) lastMistap = Infinity;
      if (!pressed) events.push({type:"tap-window",id:mark.id,time:at,cause:mark.tapId,value:blockedWindows.has(mark.at) ? 2 : 0});
      if (mark.tactic) {
        if (!pressed) {
          chapter[mark.tactic] = false;
          chapter[mark.tactic + "Progress"] = progressAt(phase, at / scale);
          missedCount++;
          takeDamage(at, 25, mark.tactic);
        }
        return;
      }
      if (mark.outcome) {
        if (pressed) {
          if (mark.outcome==="blastMissed") chapter.blastDodged=true;
          return;
        }
        missedCount++;
        chapter[mark.outcome]=true;
        if (mark.outcome==="cockpitCut" || mark.outcome==="blastMissed") takeDamage(at,25,mark.outcome);
        if (mark.outcome==="bladeHit" || mark.outcome==="hatchHit") emit("heli-burst",at,phase.id);
        return;
      }
      if (mark.kind==="kick") {
        if (pressed) applyAction(phase);
        else {
          neighborStrikeAt=at;
          takeDamage(at,25,mark.tapId);
        }
      }
      if (mark.kind==="dodge") {
        fireBoar(phase,at,pressed);
        if (!pressed) takeDamage(at,50,mark.tapId);
      }
      if (pressed) return;
      missedCount++;
      if (!mark.kind) {
        if (mark.risk) takeDamage(at,25,mark.tapId);
        return;
      }
      if (mark.kind!=="shoot") return;
      if (phase.id==="F06A") {
        fireBoar(phase,at);
        takeDamage(at,health,mark.tapId);
        return;
      }
      demonAttackAt=at;
      const last=mark.index===goblinFights[phase.id].windows.length-1;
      if (phase.id==="demonFight" && last) {
        demonDeathProgress=progressAt(phase,at/scale);
        actionAt=at;
        foyerDemonBurst=true;
        emit("demon-burst",at);
      } else {
        emit("demon-strike",at);
        if (last) {
          chapter[goblinFights[phase.id].escaped]=true;
          encounterPassedAt=at;
          if (phase.id==="F04E") {
            chapter.stairDoorOpen=true;
            actionAt=at;
            emit("entrance-break",at);
          }
        }
      }
      takeDamage(at,25,mark.tapId);
    }

    function advanceWindows(phase,to,branch,assist) {
      const events=interactive && !assist
        ? (windowsByScene.get(phase.id) ?? []).map(mark=>({at:mark.at*scale,mark})) : [];
      if (interactive && !assist) {
        if (tapGate) for (const mark of tacticalWindows) {
          if (mark.id === phase.id) events.push({ at: mark.at * scale, mark });
        }
        for (const [beat,flag,damage,sound] of kobaContacts[phase.id] ?? []) {
          events.push({at:koba.toStory(beat)*scale,contact:{flag,damage,sound}});
        }
      }
      if (branch && phase.id==="foyerKick") {
        events.push({at:koba.toStory(goblinFights.foyerKick.recover)*scale,type:"shove"});
      }
      for (const cue of followups) if (cue.id===phase.id) events.push(cue);
      if (pistolReloadUntil>time && pistolReloadUntil<=to) events.push({at:pistolReloadUntil,type:"pistol-loaded"});
      events.sort((a,b)=>a.at-b.at);
      for (const cue of events) {
        if (cue.at<=time || cue.at>to) continue;
        advancePhase(phase,cue.at,branch);
        if (cue.mark && !finishedFights.has(phase.id)) resolveWindow(phase,cue.mark,cue.at);
        if (cue.contact && chapter[cue.contact.flag]) {
          const {damage,sound}=cue.contact;
          if (damage) {
            if (sound) emit(sound,cue.at,phase.id);
            takeDamage(cue.at,damage,cue.contact.flag);
          } else if (sound==="rifle-pickup") {
            applyWorldChange(phase,cue.at,{riflePicked:true,equip:"rifle",ammo:6},sound);
          } else {
            emit(sound,cue.at,phase.id);
          }
        }
        if (cue.type==="shove" && Number.isFinite(neighborStrikeAt) && !hits) {
          neighborShoveAt=cue.at;
          applyAction(phase,"shove");
        }
        if (cue.type==="shotgun-pump") emit(cue.type,cue.at);
        if (cue.type==="encounter-shot") fireEncounterShot(phase,cue);
        if (cue.type==="pistol-loaded" && weapon==="pistol") rounds=magazineSize;
        if (failed()) return;
      }
      advancePhase(phase,to,branch);
    }

    function advance(next, { assist=false } = {}) {
      if (!Number.isFinite(next) || next < time || failed()) return;
      livePlayer=interactive && !assist;
      while (true) {
        const phase = current();
        const to = Math.min(next, phase.end * scale);
        activeGoblinFight=livePlayer && Boolean(goblinFights[phase.id]);
        advanceWindows(phase,to,activeGoblinFight,assist);
        if (failed()) return;
        if (to < phase.end * scale || index === phases.length - 1) return;
        index++;
        if (rotaryHeld && !rotaryAvailable()) rotaryHeld=false;
        hits = 0;
        actionAt = -Infinity;
        encounterDefeatedAt=-Infinity;
        encounterPassedAt=-Infinity;
        chapter.kobaAction=null;
      }
    }

    function setRotaryHeld(held,at=time) {
      if (!interactive || failed()) return false;
      if (at>time) advance(at);
      if (held && !rotaryAvailable()) return false;
      rotaryHeld=held;
      return true;
    }

    function fire(at) {
      return false;
    }

    function shoot(phase, hit) {
      rounds--;
      lastShotAt = time;
      lastShotStrayed=false;
      if (hit) {
        hits++;
        shotHits++;
        actionAt = time;
        score += 100;
        if (phase.id === "demonFight") {
          const progress = progressAt(phase,time / scale);
          demonWounds.push({ at:time, progress });
          if (hits === phase.required) demonDeathProgress = progress;
        }
      }
      events.push({ type:"shoot", time, id:phase.id, weapon:"pistol", hit, serial:++shotSerial });
      if (hit && phase.id === "demonFight" && hits === phase.required) emit("demon-death",time);
    }

    function tap(at) {
      if (!Number.isFinite(at) || at<time || failed()) return false;
      advance(at);
      const mark=inputWindow();
      if (failed()) return false;
      if (tapGate) {
        if (!mark && (rotaryAvailable() || time < pistolReloadUntil)) return false;
        const result = tapGate.press(koba.toMusic(time / scale), Boolean(mark));
        if (result === "locked") {
          if (mark?.tapId && mark.kind!=="reload") blockedWindows.add(mark.at);
          return false;
        }
        if (result === "miss") {
          if (shortTapRules) lastMistap = time;
          const phase = current();
          const wallRound = weapon === "shotgun" && chapter.apt601Open && !chapter.kitchenWallBroken ? 1 : 0;
          const reserved = followups.filter(cue => cue.id === phase.id && cue.type === "encounter-shot" && cue.at > time).length + wallRound;
          if (armed && strayWeapons.has(weapon) && rounds > reserved) {
            fireRail(phase, time, false, snapshot(), true);
            if (weapon === "shotgun") {
              const at = time + shotgunTiming.start * scale;
              const pumpPhase = phases.find(entry => at < entry.end * scale);
              if (pumpPhase) followups.push({ at, id: pumpPhase.id, type: "shotgun-pump" });
            }
          } else if (weapon === "crowbar") {
            chapter.kobaAction = "crowbar-hit";
            actionAt = time;
            emit("crowbar-air", time);
          }
          return true;
        }
      }
      if (!mark) return false;
      if (mark.kind==="reload") {
        startPistolReload(time);
        return true;
      }
      lastMistap = Infinity;
      taps.add(mark.at);
      if (mark.tapId) events.push({type:"tap-window",id:mark.id,time,cause:mark.tapId,value:1});
      if (mark.tactic) {
        chapter[mark.tactic] = true;
        const target = phases.find(phase => phase.id === mark.id);
        chapter[mark.tactic + "Progress"] = progressAt(target, time / scale);
      }
      if (mark.kind==="dodge") boarDodgeAt=mark.at*scale;
      score+=25;
      tapCount++;
      lastTapAt=time;
      tapConfirmedRisk=Boolean(mark.risk);
      if (interactive) emit("tap-confirm",time);
      if (mark.kind==="shoot") queueEncounterShots(current(),time);
      return true;
    }

    function applyAction(phase,action=phase.action) {
      hits++;
      actionAt = time;
      if (phase.id === "foyerKick") foyerKickAt = time;
      if (!interactionTiming[action]) emit(action, actionAt);
    }

    function reload(at) {
      return false;
    }

    function advanceReload(seconds) {
      if (reloadElapsed === null || !Number.isFinite(seconds) || seconds <= 0) return;
      reloadElapsed += seconds;
      if (reloadElapsed >= reloadDuration) {
        rounds = magazineSize;
        reloadElapsed = null;
      }
    }

    function snapshot() {
      const phase = current();
      const musicTime=koba.toMusic(time/scale);
      const musicAge=at=>musicTime-koba.toMusic(at/scale);
      const reloadAge=musicAge(autoReloadAt);
      const pistolReloading=time<pistolReloadUntil;
      const prompt=inputWindow();
      const activeAim=activeGoblinFight && prompt?.id===phase.id && prompt.kind==="shoot";
      const recentTrail=(entries,max,limit)=>entries.slice(-limit).map(entry=>({...entry,age:musicAge(entry.at)}))
        .filter(entry=>entry.age<max);
      return {
        id: phase.id, time, musicTime:musicTime*scale, progress: progressAt(phase,time / scale),
        demonAttackAge: demonAttackAt === Infinity ? Infinity : (time - demonAttackAt) / scale,
        demonStrikeProgress: phase.attackAt === undefined ? null : progressAt(phase,phase.attackAt),
        demonDeathProgress,
        foyerDemonBurst,activeGoblinFight,activeAim,
        neighborStrikeAge:(time-neighborStrikeAt)/scale,neighborShoveAge:(time-neighborShoveAt)/scale,
        boarFireAge:musicAge(boarFireAt),boarDodgeAge:musicAge(boarDodgeAt),
        boarDefeatAge:musicAge(boarDefeatedAt),
        hallDefeatAge:musicAge(hallDefeatedAt),
        encounterDefeatAge:musicAge(encounterDefeatedAt),encounterPassAge:musicAge(encounterPassedAt),
        demonWounds: phase.id === "demonFight" ? demonWounds.map(wound => ({
          progress:wound.progress, age:(time-wound.at) / scale,
        })) : [],
        remaining: phase.end - time / scale,
        foyerKickAge: (time - foyerKickAt) / scale,
        pistolPickupAge: time < pistolAt ? Infinity : (time - pistolAt) / scale,
        shotAge: (time - lastShotAt) / scale, barrel, lastShotStrayed,
        automaticReload:weapon==="rotary" && reloadAge<automaticTiming.end ? reloadAge : null,
        automaticShotAge:weapon==="rotary" ? musicAge(lastShotAt) : Infinity,automaticTarget,
        airframeHits,airframeTrail:recentTrail(airframeTrail,1.10,11),counterTrail:recentTrail(counterTrail,.70,3),
        rotaryHeld,rotaryPrompt:rotaryAvailable(),
        bossGlassAge:musicAge(glassAt),
        pickupItem, pickupAge:(time-pickupAt)/scale,
        action: phase.id.startsWith("S") ? chapter.kobaAction
          : livePlayer && phase.id==="F04F" ? null
          : phase.id==="foyerKick" && Number.isFinite(neighborShoveAt) ? "shove"
          : phase.id==="F04E" && chapter.passedFloor4Demon ? "kick" : phase.action,
        actionAge: (time - actionAt) / scale,
        damageAge:musicAge(lastDamageAt), damageTaken, hits, required: phase.required,
        pending:Boolean(prompt), held:held(), complete:complete(), failed:failed(), scripted:Boolean(phase.scripted),
        label:prompt?.label ?? phase.label, tapId:prompt?.tapId,
        tacticalTap: Boolean(prompt?.tactic), timedTaps: Boolean(tapGate),
        tapFaultAge: tapGate ? tapGate.feedback(musicTime).age : Infinity,
        tapRemaining:prompt?.close===undefined ? 0
          : (koba.toMusic(prompt.close)-musicTime)/(koba.toMusic(prompt.close)-koba.toMusic(prompt.open)),
        tapRisk:Boolean(prompt?.risk),tapCount,missedCount,tapAge:musicAge(lastTapAt),tapConfirmedRisk,kobaCheckpoint,
        emptyClicks, reloadReady:prompt?.kind==="reload" || reloadReady(), reloading:pistolReloading || reloadElapsed !== null,
        reloadProgress:pistolReloading ? musicAge(pistolReloadFrom)/pistolReloadDuration
          : reloadElapsed === null ? 0 : reloadElapsed / reloadDuration,
        health, rounds, score, shotHits, armed, card, liftUnlocked,weapon,
        equipAge:(time-equippedAt)/scale,hero:chapter.controllingKoba ? "koba" : "goblin",
        chapter:phase.rail ? { ...chapter } : null,
      };
    }

    if (checkpoint) {
      advance(koba.toStory(koba.handover)*scale,{assist:true});
      ({score,tapCount,missedCount}=checkpoint);
      kobaCheckpoint=checkpoint;
    }
    return { advance, tap, fire, reload, advanceReload, setRotaryHeld, snapshot, takeEvents: () => events.splice(0) };
  }

  const api = { phases, actionWindows, tacticalWindows, create, reloadDuration, interactionTiming, doorTiming, stairFight, shotgunTiming, automaticTiming };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.ChumaPerfect = api;
})(globalThis);
