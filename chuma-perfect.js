
(function (root) {
  "use strict";

  const magazineSize = 12;
  const reloadDuration = .78;
  const shotgunTiming = Object.freeze({start:.12,lock:.28,end:.50});
  const automaticBarrels = 3;
  const koba = root.ChumaKobaCues ?? (typeof module!=="undefined" && module.exports
    ? require("./chuma-koba-cues.js") : null);
  const doorTiming = Object.freeze({ stall:.39, open:.91, startWalk:1.01, exit:1.89 });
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
      [31.74, {}, "lift-start"], [32.44, {floor:2}, "floor-tick"], [33.70, {floor:3}, "floor-tick"],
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
    railScene("F05A",60.16,62.98,{action:"shoot",at:.33,marks:[
      [.33,{},"shoot"], [.42,{},"shoot"], [.51,{floor5DemonDead:true},"demon-death"],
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
      [.44,{minigunPicked:true,equip:"rotary",ammo:70},"pickup"],
    ]}),
    railScene("B01",83.96,86.55,{marks:[
      [.35,{helicopterEngaged:true},"rotor"], [.73,{},"heli-burst"],
    ]}),
    railScene("B02",86.55,87.99,{action:"shoot",at:.23,marks:[
      [.23,{glassBreakProgress:.23,kitchenGlassBroken:true,bossHp:93},"glass-break"],
      [.23,{},"shoot"], [.355,{},"shoot"], [.49,{},"shoot"],
    ]}),
    railScene("B03",87.99,92.31,{action:"shoot",at:.18,marks:[
      [.18,{bossHp:81},"shoot"], [.235,{},"shoot"], [.29,{},"shoot"], [.30,{},"heli-burst"],
      [.49,{bossHp:68},"shoot"], [.545,{},"shoot"], [.59,{},"shoot"], [.61,{},"heli-burst"],
      [.75,{bossHp:53},"shoot"], [.805,{},"shoot"], [.85,{},"shoot"], [.88,{},"heli-burst"],
    ]}),
    railScene("B04",92.31,95.03,{marks:[
      [.11,{},"rocket"], [.43,{missileImpactProgress:.43,missileHitFacade:true,apartment601PartiallyDestroyed:true},"stair-blast"],
    ]}),
    railScene("B05",95.03,99.51,{action:"shoot",at:.17,marks:[
      [.17,{bossHp:48},"shoot"], [.218,{},"shoot"], [.39,{bossHp:38},"shoot"], [.438,{},"shoot"],
      [.54,{},"heli-burst"], [.57,{},"door603-impact"], [.69,{},"heli-burst"],
      [.79,{bossHp:26},"shoot"], [.838,{},"shoot"], [.89,{},"heli-burst"],
    ]}),
    railScene("B06",99.51,102.10,{action:"kick",at:.65,marks:[
      [.18,{},"jump"], [.37,{},"heli-burst"], [.55,{},"step"], [.74,{apartment603Open:true},"entrance-break"],
    ]}),
    railScene("B07",102.10,104.91,{action:"catch",at:.38,marks:[
      [.02,{kobaMet:true}], [.63,{rpgCatchProgress:.63,rpgCaught:true,equip:"rocket",ammo:1},"pickup"],
    ]}),
    railScene("B08",104.91,107.07,{marks:[ [.38,{},"step"] ]}),
    railScene("B09",107.07,109.95,{action:"shoot",at:.19,marks:[
      [.19,{},"shoot"], [.47,{helicopterDeathProgress:.47,helicopterDead:true,bossHp:0},"stair-blast"],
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

  function create(scale = 1, initialScore = 0) {
    let index = 0, hits = 0, time = phases[0].start * scale, actionAt = -Infinity;
    let lastDamageAt = -Infinity, foyerKickAt = Infinity, pistolAt = Infinity;
    let demonAttackAt = Infinity, demonDeathProgress = null;
    let lastShotAt = -Infinity, shotSerial = 0, shotHits = 0;
    let emptyClicks = 0, reloadElapsed = null;
    let health = 5, rounds = 0, score = initialScore, armed = false, card = false;
    let weapon = "pistol", equippedAt = -Infinity;
    let pickupItem = null, pickupAt = -Infinity, barrel = null;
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
    const inputWindow=() => current().input?.find(mark => !taps.has(mark.at) && time < mark.at*scale && time >= (mark.at-.24)*scale);
    const held = () => false;
    const pending = () => Boolean(inputWindow());
    const reloadReady = () => false;
    const complete = () => time >= phases.at(-1).end * scale;
    const emit = (type, at, id = current().id) => events.push({ type, time: at, id, weapon: type === "shoot" ? "pistol" : "hands" });

    function takeDamage(at) {
      lastDamageAt = at;
      health = Math.max(1, health-1);
      emit("foyer-hurt", at);
    }

    function advanceTo(phase, to) {
      const from = time;
      time = to;
      if (phase.rail) {
        advanceRail(phase, from, to);
        return;
      }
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
          emit(phase.action,contactAt);
        }
      }
      const strikeAt = phase.attackAt * scale;
      if (hits < phase.required && from < strikeAt && to >= strikeAt) {
        demonAttackAt = strikeAt;
        takeDamage(strikeAt);
      }
    }

    function applyWorldChange(phase, at, delta, sound) {
      const {equip,ammo,...world}=delta;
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
      else if (sound === "demon-strike") {
        demonAttackAt = at;
        takeDamage(at);
      } else if (sound==="shotgun-threat") {
        emit(sound,at,phase.id);
        takeDamage(at);
      } else if (sound) emit(sound, at, phase.id);
    }

    function advanceRail(phase, from, to) {
      const crossed = at => from < at && at <= to;
      const soundAt = phase.sound?.[0] * scale;
      if (crossed(soundAt)) emit(phase.sound[1],soundAt,phase.id);
      const start = phase.automatic * scale;
      if (crossed(start)) actionAt = start;
      for (const [seconds, delta, sound, action] of phase.marks ?? []) {
        const at = seconds * scale;
        if (crossed(at) || phase.id==="B11" && at===from && !chapter.controllingKoba) {
          if (action || phase.id.startsWith("S") && ["rifle-bolt","rope-grab","cockpit-impact"].includes(sound)) {
            actionAt=at;
            chapter.kobaAction=sound;
          }
          applyWorldChange(phase, at, delta, sound);
        }
      }
    }

    function fireRail(phase, at) {
      if (rounds===0) {
        emit("dry-fire",at,phase.id);
        return;
      }
      rounds--;
      lastShotAt = at;
      shotHits++;
      score += 100;
      const event={type:"shoot",time:at,id:phase.id,weapon,hit:true,serial:++shotSerial};
      if (weapon==="rotary") {
        barrel=barrel===null ? 0 : (barrel+1)%automaticBarrels;
        event.barrel=barrel;
      }
      events.push(event);
    }

    function advance(next) {
      if (!Number.isFinite(next) || next < time) return;
      while (true) {
        const phase = current();
        const to = Math.min(next, phase.end * scale);
        while (phase.scripted && hits < phase.required && phase.scripted[hits] * scale <= to) {
          advanceTo(phase, phase.scripted[hits] * scale);
          if (phase.action === "shoot") shoot(phase, true);
          else applyAction(phase);
        }
        advanceTo(phase, to);
        if (to < phase.end * scale || index === phases.length - 1) return;
        index++;
        hits = 0;
        actionAt = -Infinity;
        chapter.kobaAction=null;
      }
    }

    function fire(at) {
      return false;
    }

    function shoot(phase, hit) {
      rounds--;
      lastShotAt = time;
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
      if (!Number.isFinite(at) || at<time) return false;
      advance(at);
      const mark=inputWindow();
      if (!mark) return false;
      taps.add(mark.at);
      score+=25;
      return true;
    }

    function applyAction(phase) {
      hits++;
      actionAt = time;
      if (phase.id === "foyerKick") foyerKickAt = time;
      if (!interactionTiming[phase.action]) emit(phase.action, actionAt);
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
      return {
        id: phase.id, time, musicTime:koba.toMusic(time/scale)*scale, progress: progressAt(phase,time / scale),
        demonAttackAge: demonAttackAt === Infinity ? Infinity : (time - demonAttackAt) / scale,
        demonStrikeProgress: phase.attackAt === undefined ? null : progressAt(phase,phase.attackAt),
        demonDeathProgress,
        demonWounds: phase.id === "demonFight" ? demonWounds.map(wound => ({
          progress:wound.progress, age:(time-wound.at) / scale,
        })) : [],
        remaining: phase.end - time / scale,
        foyerKickAge: (time - foyerKickAt) / scale,
        pistolPickupAge: time < pistolAt ? Infinity : (time - pistolAt) / scale,
        shotAge: (time - lastShotAt) / scale, barrel,
        pickupItem, pickupAge:(time-pickupAt)/scale,
        action: phase.id.startsWith("S") ? chapter.kobaAction : phase.action, actionAge: (time - actionAt) / scale,
        damageAge: (time - lastDamageAt) / scale, hits, required: phase.required,
        pending: pending(), held: held(), complete: complete(), label:inputWindow()?.label ?? phase.label, scripted:Boolean(phase.scripted),
        emptyClicks, reloadReady:reloadReady(), reloading:reloadElapsed !== null,
        reloadProgress:reloadElapsed === null ? 0 : reloadElapsed / reloadDuration,
        health, rounds, score, shotHits, armed, card, liftUnlocked,weapon,
        equipAge:(time-equippedAt)/scale,hero:chapter.controllingKoba ? "koba" : "goblin",
        chapter:phase.rail ? { ...chapter } : null,
      };
    }

    return { advance, tap, fire, reload, advanceReload, snapshot, takeEvents: () => events.splice(0) };
  }

  const api = { phases, create, reloadDuration, interactionTiming, doorTiming, shotgunTiming };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.ChumaPerfect = api;
})(globalThis);
