(function () {
  "use strict";

  const duration = 118.615375;
  const runnerSpeed = 8.6;
  const pursuitBurst = { start: 58.96, rise: 59.24, charge: 59.62, dive: 60.04, hit: 60.41, recover: 61.04 };

  // Seconds in the shipped mix. Section boundaries are also outcome sync points.
  const sections = [
    { id: "mine", start: 0, end: 17.30 },
    { id: "guard", start: 17.30, end: 23.80 },
    { id: "turn", start: 23.80, end: 27.42 },
    { id: "fire", start: 27.42, end: 34.00 },
    { id: "water", start: 34.00, end: 35.78 },
    { id: "rock", start: 35.78, end: 38.45 },
    { id: "rot", start: 38.45, end: 42.39 },
    { id: "platform", start: 42.39, end: 49.70 },
    { id: "chase", start: 49.70, end: 60.74 },
    { id: "wall", start: 60.74, end: 62.56 },
    { id: "intro", start: 62.56, end: 69.05 },
    { id: "bulldog", start: 69.05, end: 81.76 },
    { id: "doberman", start: 81.76, end: 92.70 },
    { id: "efim", start: 92.70, end: 114.55 },
    { id: "victory", start: 114.55, end: duration }
  ];

  function movement(id, section, start, hit, end, action, options) {
    return { id, section, start, hit, end, action, ...options };
  }
  const previousWall = movement("wall", "wall", 61.06, 61.70, 62.19, "jump", { inputEnd: 61.85, breach: true });

  function swordMove(id,section,start,hit,end,action,options) {
    const inputEnd=Math.min(end-.012,hit+.115);
    return movement(id,section,start,hit,end,action,{...options,inputEnd});
  }

  function exchange(section, number, start, hit, end, attack, counter, response) {
    return {
      id: `${section}-${number}`, section, start, hit, end,
      action: "box", attack, counter, response, inputEnd: hit - .10, final: number === 4
    };
  }

  // Alternate a defensive kick with a separate attack. The final accent leaves room for the fall.
  const bulldogRounds = [
    [69.44, 70.30, 'cross'],
    [71.16, 72.01, 'cross', 'duck'],
    [72.87, 73.73, 'body'],
    [74.58, 75.44, 'uppercut'],
    [76.30, 77.16, 'body'],
    [78.01, 78.87, 'cross', 'pull'],
    [79.73, 80.99, 'uppercut'],
  ];
  const bulldogExchanges = bulldogRounds.flatMap(([incoming, answer, counter, opponentEvades], index) => {
    const number = index + 1;
    const defenseId = `bulldog-kick-${number}`;
    const duck = index % 2 === 0;
    return [
      movement(defenseId, 'bulldog', Math.max(69.09, incoming - .49), incoming, incoming + .27, 'box', {
        attack: duck ? 'hook' : 'cross', response: duck ? 'duck' : 'slip',
        inputEnd: incoming - .075, defenseOnly: true, damage: 8,
      }),
      movement(`bulldog-${number}`, 'bulldog', answer - .44, answer, answer + .27, 'box', {
        attack: 'cross', counter, response: 'strike', inputEnd: answer - .09,
        afterDefense: defenseId, opponentEvades, damage: 20, final: number === bulldogRounds.length,
      }),
    ];
  });
  const bulldogFinal = bulldogExchanges.at(-1);
  const bulldogDecision = { walk: 81.43, entrance: 81.57, grip: 81.80, raised: 82.11, end: 82.28 };
  const bulldogFall = { delay: .048, duration: .52, contact: .90 };

  function bulldogFeedback(exchange) {
    if (!exchange || exchange.event.section !== 'bulldog' || exchange.result === 'skipped') return null;
    const { event, result, at } = exchange;
    if (result === 'evaded') return { kind: event.opponentEvades, target: 'bulldog', damage: 0, at };
    if (result === 'success' && event.defenseOnly) return { kind: event.response, target: 'guk', damage: 0, at };
    const received = result === 'miss';
    return { kind: received ? event.attack : event.counter, target: received ? 'guk' : 'bulldog', damage: event.damage, at };
  }

  function bulldogVerdict(frame) {
    const { walk, entrance, grip, raised, end } = bulldogDecision;
    if (frame.time < entrance || frame.time >= end || frame.results[bulldogFinal.id] !== 'success') return null;
    const ease = value => { const p = Math.max(0, Math.min(1, value)); return p*p*(3-2*p); };
    return { arrival: ease((frame.time-walk)/(grip-walk)), lift: ease((frame.time-grip)/(raised-grip)), raised, event:bulldogFinal };
  }

  const mineGap = { width: 2.48, recoverFor: 1.07 };
  const mineSpikeBeats = [11.14, 11.57, 12.00];
  const floorSpikes = { spikes: 'floor', jumpArc: [.13, .19] };
  const mineArrowBeats = [13.28, 14.14];
  const arrowJump = [.13, .22];
  function mineArrow(side, hit) {
    return movement("mine-arrow-"+(side<0 ? "left" : "right"), "mine", hit-.25, hit, hit+.10,
      "jump", { arrowSide: side, inputEnd: hit+.05, jumpArc: arrowJump, jumpClearance: .56 });
  }
  const clubThrow = 91.27;
  const clubMoments = {
    jump:82.28, land:82.62, rearArrival:83.83, dobermanArrival:84.88,
    tvImpact:.23, tvLanding:.45, tvBlast:.71, floorBreak:.84, exit:92.15, lip:92.49, drop:92.51,
  };
  const duelIntro = { land:93.31, round:93.48, corners:93.96, count:[93.99,94.42,94.85], fight:95.28 };
  const duelOpening = { castAt:96, kickLead:.27, kickLand:.23, stepPlants:[.235,.47], sweepLead:.19, sweepFall:.26, sweepLand:.32, homeAt:99.20 };
  const uppercut = { ...exchange('efim',2,99.81,100.27,100.72,null,'uppercut','uppercut'), missResult:'skipped' };
  const pressure = [
    { ...exchange('efim','parry',100.73,101.13,101.44,'jab',null,'duel-parry'), defenseOnly:true, damage:10 },
    { ...exchange('efim','jab',101.59,101.99,102.30,null,'jab','duel-jab'), defenseOnly:true, missResult:'skipped' },
    { ...exchange('efim','slip',102.45,102.85,103.16,'sweep',null,'duel-slip'), defenseOnly:true, damage:10 },
    { ...exchange('efim','body-kick',103.31,103.71,104.02,null,'body','duel-body-kick'), missResult:'skipped', successDamage:5 },
    { ...exchange('efim','high-evade',104.17,104.57,104.88,'air-kick',null,'duel-high-evade'), defenseOnly:true, damage:8 },
  ];
  const eruptions = [105.41,106.27,107.13].map((hit,index)=>({
    ...exchange('efim',`eruption-${index+1}`,hit-.46,hit,hit+.38,'eruption',index===2 ? 'shadow-kick' : null,
      ['fire-retreat','fire-duck','fire-shadow-kick'][index]),
    defenseOnly:index<2, requiresSuccess:index ? `efim-eruption-${index}` : undefined, damage:18, successDamage:25, holdsForFinish:true,
  }));
  const punisher = { ...exchange('efim','punisher',107.68,107.99,108.47,'air-kick',null,'fire-punisher'),
    final:true, punishFailed:eruptions[2].id };
  const shadowKickMotion = { lead:.24, wall:.54, rebound:.92, rise:1.55 };
  const splitPunch = { ...exchange('efim','split-punch',eruptions[2].hit+shadowKickMotion.rise,109.28,109.61,null,'body','split-punch'),
    requiresSuccess:eruptions[2].id, missResult:'skipped', damage:15 };
  const spinKick = { ...exchange('efim','spin-kick',110.12,110.57,111.18,null,'heel','spin-kick'),
    afterDefense:splitPunch.id, successDamage:100 };
  const duelFinisher = { ...exchange('efim',4,112.36,113.56,113.71,'hook','uppercut','finish'),
    inputStart:112.66, fatality:true, legacyFatalityAfter:spinKick.id };
  const laserCues = { start:duelFinisher.hit, notes:[113.56,113.99,114.42], reveal:114.56,
    head:115.27, headBurst:115.91, body:116.76, bodyBurst:117.42, eyeLead:.22, boneOrigin:334,
    bones:[
      {kind:'spine',vx:-223,flight:.72,hop:.21,lift:57,depth:2,spin:-8,size:1.04},
      {kind:'ribs',vx:-288,flight:.69,hop:.24,lift:62,depth:-6,spin:11,size:.91},
      {kind:'ribs',vx:-150,flight:.51,hop:.19,lift:35,depth:3,spin:-10,size:.82},
      {kind:'ribs',vx:-58,flight:.78,hop:.18,lift:80,depth:-11,spin:7,size:.94},
      {kind:'long',vx:-339,flight:.75,hop:.23,lift:69,depth:4,spin:15,size:1.08},
      {kind:'long',vx:-269,flight:.55,hop:.23,lift:44,depth:-3,spin:-12,size:.92},
      {kind:'long',vx:-166,flight:.61,hop:.21,lift:48,depth:-8,spin:9,size:1.02},
      {kind:'long',vx:46,flight:.77,hop:.22,lift:76,depth:1,spin:12,size:.86},
      {kind:'long',vx:-44,flight:.64,hop:.26,lift:54,depth:5,spin:-9,size:1.13},
      {kind:'joint',vx:-236,flight:.59,hop:.22,lift:46,depth:6,spin:16,size:.87},
      {kind:'joint',vx:-100,flight:.48,hop:.21,lift:31,depth:-4,spin:-16,size:.92},
      {kind:'joint',vx:31,flight:.54,hop:.17,lift:42,depth:-7,spin:8,size:.94},
    ] };

  function laserFatality(frame) {
    return frame.knockout?.kind==='laser';
  }
  const unit = value => Math.max(0, Math.min(1, value));
  const ease = value => { const p=unit(value); return p*p*(3-2*p); };
  const fireVents = [217,170,121];
  const juggleContacts = [
    {x:fireVents[0],lift:0,arc:26},
    {x:fireVents[1],lift:27,arc:42},
    {x:fireVents[2],lift:62,arc:57},
    {x:99,lift:40,arc:0},
  ];
  const juggleBeats = [...eruptions,punisher];

  function duelJuggle(time,results,landAt) {
    const firstMiss=eruptions.findIndex(cue=>results[cue.id]==='miss');
    if (firstMiss<0 || time<eruptions[firstMiss].hit) return null;
    const segment=juggleBeats.findLastIndex(cue=>time>=cue.hit);
    const {x,lift,arc}=juggleContacts[segment];
    const age=time-juggleBeats[segment].hit;
    const next=juggleContacts[segment+1];
    if (!next) {
      const progress=unit(age/landAt);
      return {x:x-44*(1-(1-progress)**2),lift:lift*(1-progress**2),segment,age,landed:progress===1};
    }
    const startLift=segment===firstMiss ? 0 : lift;
    const progress=unit(age/(juggleBeats[segment+1].hit-juggleBeats[segment].hit));
    return {x:x+(next.x-x)*progress,lift:startLift+(next.lift-startLift)*progress+arc*4*progress*(1-progress),segment,age,landed:false};
  }

  const duelVolley = { uppercut, pressure, eruptions, punisher, splitPunch, spinKick, duelFinisher, laserCues, laserFatality,
    shadowKickMotion, chargeAt:104.82, ventLead:.25, punisherLead:.42, fireVents, juggle:duelJuggle };
  const clubWalks = [
    [82.64,83.06,112,132],
    [83.78,84.24,132,183],
    [84.72,85.50,183,297],
    [86.25,88.55,297,484],
    [89.17,91.16,484,685],
    [clubMoments.exit,clubMoments.lip,685,782],
  ];

  function clubExit(time, won=true) {
    const { tvImpact, tvLanding, tvBlast, floorBreak, drop } = clubMoments;
    const age=won ? time-clubThrow : -1;
    return {
      smoke: won ? time-(clubThrow+tvImpact) : -1,
      body: won && time>=clubThrow+tvLanding && time<clubThrow+tvBlast,
      blast: won ? time-(clubThrow+tvBlast) : -1,
      opening: ease((age-floorBreak)/.12),
      jump: won ? unit((time-drop)/.19) : 0,
    };
  }

  function clubRoute(time, leave=true) {
    const {jump,land,exit}=clubMoments;
    const flight=unit((time-jump)/(land-jump));
    const air=40*Math.sin(flight*Math.PI)*(flight<1 ? 1 : 0);
    let x=47+65*flight;
    let pace=0;
    for (const [from,to,start,end] of clubWalks) {
      if (time<from || from===exit && !leave) break;
      const p=unit((time-from)/(to-from));
      x=start+(end-start)*ease(p);
      pace=4*p*(1-p);
    }
    const { jump:leaving }=clubExit(time,leave);
    x+=30*ease(leaving);
    const fall=leaving<.43 ? -19*Math.sin(Math.PI*.5*leaving/.43) : -19+113*((leaving-.43)/.57)**1.55;
    return { x, air, pace, leaving, floor:173+19*flight+fall, camera:Math.max(0,x-127) };
  }

  function clubCounterHop(time,hit,press) {
    const takeoff=Math.max(press,hit-.24);
    const apex=hit-.04;
    const land=hit+.19;
    const smooth=value=>{ const p=Math.max(0,Math.min(1,value)); return p*p*(3-2*p); };
    const air=time<takeoff ? 0 : 34*(time<apex
      ? smooth((time-takeoff)/(apex-takeoff))
      : 1-smooth((time-apex)/(land-apex)));
    return { takeoff, land, air };
  }

  const events = [
    movement("mine-gap", "mine", 6.18, 6.42, 6.52, "jump", mineGap),
    movement("mine-gap-two", "mine", 7.90, 8.14, 8.24, "jump", mineGap),
    movement("mine-log", "mine", 9.18, 9.85, 9.94, "jump",
      { beam: { release: 9.42, rightRelease: 9.50, impact: 9.85 } }),
    movement("mine-spikes", "mine", 10.93, mineSpikeBeats[0], 11.23, "jump", floorSpikes),
    movement("mine-spikes-ceiling", "mine", 11.41, mineSpikeBeats[1], 11.66, "run-under", { spikes: 'ceiling' }),
    movement("mine-spikes-last", "mine", 11.79, mineSpikeBeats[2], 12.09, "jump", floorSpikes),
    mineArrow(-1, mineArrowBeats[0]),
    mineArrow(1, mineArrowBeats[1]),
    movement("mine-log-two", "mine", 15.18, 15.73, 15.82, "jump",
      { beam: { release: 15.43, rightRelease: 15.51, impact: 15.73 } }),
    movement("guard-hammer", "guard", 18.24, 18.86, 19.10, "dash", { quickDodge: true }),
    movement("guard-side", "guard", 19.93, 20.57, 20.57, "dash", { quickDodge: true }),
    movement("guard-flame", "guard", 21.22, 21.43, 21.56, "jump", {
      inputEnd: 21.495, jumpArc: [.15, .31], jumpClearance: .56,
      wallFlame: { on: 18.58, burn: 21.485, off: 21.72, targetLane: 1.05, height: 42, clearanceHeight: 24 }
    }),
    movement("guard-gap", "guard", 22.08, 22.29, 22.37, "jump", mineGap),
    movement("guard-roll", "guard", 22.93, 23.14, 23.23, "jump", {
      inputEnd: 23.167, jumpArc: [.14, .27], jumpClearance: .51,
      rolling: { release: 21.86, rightRelease: 21.94, ground: 22.29, victim: 22.71, victimLead: 4 }
    }),
    movement("step-one", "turn", 25.22, 25.70, 25.77, "jump",
      { platform: {lane:-.76,height:28,width:.62,length:2.86} }),
    movement("step-two", "turn", 25.82, 26.35, 26.42, "jump",
      { platform: {lane:.76,height:42,width:.62,length:2.83} }),
    movement("step-three", "turn", 26.47, 26.99, 27.06, "jump",
      { platform: {lane:0,height:56,width:.67,length:3.20}, reward: "heart" }),
    movement("flame", "fire", 29.79, 30.42, 30.59, "jump",
      { skull: { release:29.78, side:-1, height:23, deck:{near:-.35,far:2.00} } }),
    movement("skull-two", "fire", 30.62, 30.85, 30.95, "jump",
      { skull: { release:30.21, side:1, height:31, deck:{near:-.35,far:2.00} } }),
    movement("skull-three", "fire", 31.01, 31.28, 31.37, "jump",
      { skull: { release:30.64, side:-1, height:39, deck:{near:-.35,far:2.85} } }),
    movement("skull-four", "fire", 31.43, 31.71, 31.80, "jump",
      { skull: { release:31.07, side:1, height:47, deck:{near:-.35,far:1.55+runnerSpeed*.20} } }),
    movement("pyro", "fire", 31.85, 32.13, 32.25, "jump",
      { skull: { release:31.49, side:-1, height:56, deck:{near:-.35,far:1.70} } }),
    movement("water-heart", "water", 34.46, 35.13, 35.13, "jump", {
      inputEnd: 34.99, river: "heart", height: 50, reward: "heart", rewardAt: 35.13,
      landAt: 35.57, optional: true, score: 0
    }),
    movement("waterfall", "rock", 36.03, 36.84, 37.00, "jump", {
      inputEnd: 36.79, river: "waterfall", landAt: 37.46, recoverFor: .65
    }),
    swordMove("warrior-center", "rot", 39.42, 40.28, 40.42, "dash", { blade:"lunge", side:-1 }),
    swordMove("warrior-low", "rot", 40.68, 41.56, 41.72, "jump", { blade:"sweep", hopUntil:42.19 }),
    swordMove("warrior-counter", "rot", 41.75, 41.99, 42.12, "dash", { blade:"counter", side:1, airFrom:"warrior-low" }),
    swordMove("warrior-platform", "platform", 42.48, 43.27, 43.42, "jump", {
      blade:"ledge", deck:{lead:.90,length:5.9,height:24,halfWidth:1.28}
    }),
    swordMove("warrior-storm", "platform", 44.00, 44.55, 44.70, "dash", { blade:"storm", side:-1 }),
    movement("gap", "platform", 45.92, 46.27, 46.27, "jump", { trench: 3.28, recoverFor: .85, inputEnd: 46.20 }),
    swordMove("chase-ignition", "chase", 49.75, 50.13, 50.29, "jump", { blade:"sweep" }),
    swordMove("chase-center", "chase", 50.94, 51.42, 51.57, "dash", { blade:"lunge", side:-1 }),
    swordMove("chase-return", "chase", 51.91, 52.28, 52.43, "dash", { blade:"counter", side:1 }),
    swordMove("chase-low", "chase", 52.66, 53.13, 53.30, "jump", { blade:"sweep" }),
    swordMove("chase-cross", "chase", 54.41, 54.84, 55.00, "dash", { blade:"counter", side:1 }),
    swordMove("chase-ankles", "chase", 55.72, 56.13, 56.29, "jump", { blade:"sweep" }),
    swordMove("chase-backhand", "chase", 56.61, 56.99, 57.14, "dash", { blade:"lunge", side:-1 }),
    swordMove("chase-dash", "chase", 57.76, 58.26, 58.38, "dash", { blade:"storm", side:-1, hopUntil:58.92 }),
    swordMove("chase-jump", "chase", 58.41, 58.70, 58.86, "dash-jump", { blade:"sweep", airFrom:"chase-dash" }),
    movement("wall", "chase", pursuitBurst.start, pursuitBurst.hit, pursuitBurst.hit, "jump",
      { blade: "sweep", pursuitBurst: true, breach: true, inputStart: 59.91, inputEnd: 60.33, hopUntil: 60.92 }),

    ...bulldogExchanges,

    { ...exchange("doberman", 1, 82.67, 83.13, 83.28, "body", "body", "rush"), clubFoe:"rivet" },
    { ...exchange("doberman", 0, 83.96, 84.42, 84.61, "body", "body", "hop"),
      id:"club-rear", clubFoe:"rear", damage:12 },
    exchange("doberman", 2, 84.92, 85.70, 85.87, "hook", "jaw", "strike"),
    { ...exchange("doberman", 3, 87.76, 88.70, 88.82, "jab", "nose", "prop"), defenseOnly:true },
    exchange("doberman", 4, 90.50, clubThrow, 91.36, "cross", "cross", "throw"),

    { ...exchange("efim", 1, 95.56, 96.41, 96.57, "fire", null, "skull-duck"), defenseOnly:true },
    { ...exchange("efim", "kick", 96.85, 97.27, 97.74, null, "air-kick", "jump-kick"), missResult:'skipped' },
    { ...exchange("efim", "sweep", 98.12, 98.56, 99.15, "sweep", null, "sweep-hop"), defenseOnly:true, damage:12 },
    uppercut,...pressure,...eruptions,punisher,splitPunch,spinKick,duelFinisher
  ];

  const boxingEvents = new Map(['bulldog','doberman','efim'].map(section=>
    [section,events.filter(event=>event.section===section)]));

  function boxingContacts(frame,section=frame.section.id) {
    const contacts=[];
    for (const event of boxingEvents.get(section) ?? []) {
      const result=frame.results[event.id];
      if (result!=='miss' && (result!=='success' || event.defenseOnly)) continue;
      const offsets=result==='success' && event.response==='throw' ? [clubMoments.tvImpact] : [0];
      for (const offset of offsets) {
        const at=event.hit+offset;
        if (at<=frame.time) contacts.push({event,result,at,offset});
      }
    }
    return contacts;
  }

  const moments = {
    mineDoorStart: .42,
    mineDoorOpen: 2.14,
    mineRunStart: 2.18,
    mineRunFull: 4.29,
    mineSpikeBeats,
    mineArrowBeats,
    spikesWarning: 10.49,
    fogReveal: 14.26,
    fogGateStart: 16.11,
    fogGateOpen: 17.14,
    fogGateCrossing: 17.30,
    fogThins: 18.06,
    fogClears: 18.66,
    television: 24.70,
    bloodVeil: sections.find(section=>section.id==="fire").start,
    bloodAbyss: 30.27,
    pyroKick: 32.56,
    pyroDrop: 32.90,
    pyroSplash: sections.find(section=>section.id==="water").start,
    surfLaunch: 34.29,
    flowerLaunch: 46.63,
    flowerDive: 46.98,
    flowerBloom: 47.15,
    flowerJump: 47.84,
    flowerCross: 48.06,
    flowerFlip: 48.39,
    flowerLand: 48.77,
    wallLaunch: pursuitBurst.hit - .26,
    wallBreak: pursuitBurst.hit,
    wallLand: 61.04
  };

  const ringIntro = {
    pan: 62.61,
    push: 63.16,
    guk: { record: 63.91, salute: 64.56, lower: 65.15 },
    cross: 65.39,
    bulldog: { record: 65.96, salute: 66.61, lower: 67.20 },
    approach: 67.48,
    ready: 68.53,
    gong: 68.86,
  };

  function mineEntrance(time) {
    const { mineDoorStart, mineDoorOpen, mineRunStart, mineRunFull } = moments;
    const clampUnit = value => Math.max(0, Math.min(1, value));
    const smooth = value => { const p = clampUnit(value); return p * p * (3 - 2 * p); };
    const ramp = mineRunFull - mineRunStart;
    const progress = clampUnit((time - mineRunStart) / ramp);
    // Integrate the speed curve and meet the existing route at its original position.
    const distance = ramp * progress ** 3 * (1 - progress * .5) + Math.max(0, time - mineRunFull);
    return {
      distance,
      travelTime: time >= mineRunFull ? time : mineRunFull - ramp * .5 + distance,
      pace: smooth(progress),
      open: smooth((time - mineDoorStart) / (mineDoorOpen - mineDoorStart)),
      shake: smooth((time - mineDoorStart) / .16) * (1 - smooth((time - mineDoorOpen) / .24))
    };
  }

  function fogGate(time) {
    const { fogGateStart: opensAt, fogGateOpen: stopsAt } = moments;
    const p = Math.max(0, Math.min(1, (time - opensAt) / (stopsAt - opensAt)));
    return {
      open: .5 * p * p * (3 - 2 * p),
      opensAt, stopsAt, portal: true,
      shake: .3 * Math.sin(Math.PI * p)
    };
  }

  function fogTraversal(time) {
    const { fogGateCrossing, fogThins, fogClears } = moments;
    const brake = .22;
    const hold = .78;
    const accelerate = .53;
    const speedDrop = .69;
    const clampUnit = value => Math.max(0, Math.min(1, value));
    const ease = p => p * p * (3 - 2 * p);
    const integral = p => p ** 3 * (1 - p * .5);
    const elapsed = time - fogGateCrossing;
    const entering = clampUnit(elapsed / brake);
    const slow = Math.max(0, Math.min(hold, elapsed - brake));
    const leaving = clampUnit((elapsed - brake - hold) / accelerate);
    // Keep the music clock running. Integrate the pace for world movement and footsteps.
    const lag = speedDrop * (brake * integral(entering) + slow + accelerate * (leaving - integral(leaving)));
    return {
      travelTime: time - lag,
      pace: 1 - speedDrop * (ease(entering) - ease(leaving)),
      density: ease(clampUnit((elapsed + .14) / .40))
        * (1 - ease(clampUnit((time - fogThins) / (fogClears - fogThins))))
    };
  }

  function guardDash(time, hit, press = hit - .17) {
    const pressAt = press;
    const departure = pressAt < hit ? Math.min(.078, hit - pressAt) : .078;
    const returnAt = Math.max(hit + .165, pressAt + departure + .044);
    const clampUnit = value => Math.max(0, Math.min(1, value));
    const ease = p => p * p * (3 - 2 * p);
    const out = clampUnit((time - pressAt) / departure);
    const back = clampUnit((time - returnAt) / .085);
    return {
      pressAt, returnAt,
      offset: 78 * (ease(out) - ease(back)),
      direction: out > 0 && out < 1 ? -1 : back > 0 && back < 1 ? 1 : 0,
      speed: 4 * (out * (1 - out) + back * (1 - back))
    };
  }


  function guardFlamePressure(time,{start,hit,end,wallFlame:{on,off}}) {
    const ease=value=>{
      const p=Math.max(0,Math.min(1,value));
      return p*p*(3-2*p);
    };
    const arrival=ease((time-on)/.42);
    const accent=ease((time-start)/(hit-start));
    const retreat=1-ease((time-end-.012)/(off-end-.012));
    const pressure=.78+.055*Math.sin((time-hit)*39)+.16*accent;
    return arrival*retreat*pressure;
  }


  function stepPlatformPose(time,{start,hit,end,platform}) {
    const clampUnit=value=>Math.max(0,Math.min(1,value));
    const age=time-hit;
    const front=.70;
    const vigil=clampUnit((time-start+.13)/.16)*(1-clampUnit((time-end)/.12));
    const departure=clampUnit((age-(platform.length-front)/runnerSpeed)/.13);
    const footing=clampUnit((age+.035)/.15)
      *(1-departure*departure);
    return {front,footing,vigil};
  }


  function stepPlatformLanding(event, launch) {
    return Math.min(event.hit + .205, Math.max(event.hit + .12, launch + .24));
  }

  function unsupportedDrop(age,height,lane,offset=0) {
    const fallAge=Math.max(0,age);
    return {height:height-145*Math.min(1,(fallAge/.31)**2),lane,offset,fallAge,falling:age>=0};
  }

  function checkerEdge(event) {
    const {front}=stepPlatformPose(event.hit,event);
    return event.hit+(event.platform.length-front)/runnerSpeed;
  }

  function stepRoute(time,steps,inputs,results={},watching=false) {
    const unit=value=>Math.max(0,Math.min(1,value));
    const ease=value=>{
      const p=unit(value);
      return p*p*(3-2*p);
    };
    const footingAt=(event,at)=>{
      if (!event) {
        if (!steps.length) return {height:0,lane:0,footing:0,falling:false};
        const entry=steps[0].hit-(stepPlatformPose(at,steps[0]).front+.40)/runnerSpeed;
        return at<entry ? {height:0,lane:0,footing:0,falling:false} : unsupportedDrop(at-entry,0,0);
      }
      const {height,lane}=event.platform;
      const edge=checkerEdge(event);
      const age=at-edge;
      if (age<=0) return {height,lane,footing:1,falling:false};
      if(event===steps.at(-1)) {
        const stepDown=unit(age/.14);
        return {height:height*(1-stepDown**2),lane,footing:0,falling:false};
      }
      return unsupportedDrop(age,height,lane);
    };
    let previous,previousLanding=0,previousPress,queuedPress,failed=false,launchAt=-Infinity;
    for (const event of steps) {
      if ((results[event.id]==="miss" || results[event.id]==="skipped") && time>=event.end) {
        failed=true;
        continue;
      }
      const press=inputs[event.id] ?? (watching ? event.hit-.25 : Infinity);
      if (press>time) continue;
      const launch=Math.max(press,event.hit-.50,previous && !failed ? previousLanding+.055 : -Infinity);
      if (time<launch) {
        queuedPress=press;
        break;
      }
      launchAt=launch;
      const landing=stepPlatformLanding(event,launch);
      if (time+1e-8<landing) {
        const progress=unit((time-launch)/(landing-launch));
        const blend=ease(progress);
        const from=failed ? {lane:0,height:0} : footingAt(previous,launch);
        const startLane=from.lane;
        const startHeight=from.height;
        const height=startHeight+(event.platform.height-startHeight)*blend
          +Math.sin(Math.PI*progress)*(29+17*(landing-launch));
        return {lane:startLane+(event.platform.lane-startLane)*blend,height,airborne:true,progress,press,launchAt};
      }
      previous=event;
      previousLanding=landing;
      previousPress=press;
      failed=false;
    }
    const support=footingAt(previous,time);
    return {...support,airborne:false,progress:0,press:previousPress,queuedPress,launchAt,
      landAge:previous && support.footing ? Math.max(0,time-previousLanding) : Infinity};
  }

  function guardBurnPose(age) {
    const ease=value=>{
      const p=Math.max(0,Math.min(1,value));
      return p*p*(3-2*p);
    };
    const collapse=ease((age-.60)/.26);
    return {
      age,
      raise:ease(age/.19)*(1-collapse),
      bare:ease((age-.13)/.37),
      fire:ease(age/.10)*(1-ease((age-.335)/.27)),
      collapse,
      crumbleAge:Math.max(0,age-.60),
      ended:age>=1.13
    };
  }

  function guardRollMotion(time, { rolling, end }) {
    const {release,rightRelease,ground,victim,victimLead}=rolling;
    const clampUnit=value=>Math.max(0,Math.min(1,value));
    const anchorLead=6.9;
    const rollingStart=5.9;
    const falling=clampUnit((time-release)/(ground-release));
    const right=clampUnit((time-rightRelease)/(ground-rightRelease));
    const approach=clampUnit((time-ground)/(victim-ground));
    const closing=(time-victim)/(end-victim);
    const lead=time<ground ? anchorLead-(anchorLead-rollingStart)*falling**2
      : time<victim ? rollingStart-(rollingStart-victimLead)*approach**1.12
      : victimLead*(1-closing);
    const spin=Math.max(0,(rollingStart-lead)/.74);
    const wobble=Math.sin(spin*.63);
    const strike=clampUnit((time-victim)/.17);
    const recoil=Math.sin(Math.PI*strike);
    const bounce=time>=ground ? Math.abs(Math.sin(spin)) * 3 * Math.max(0,1-(time-ground)/.66) : 0;
    const corner=-.18-1.42*falling+.12*wobble;
    return {
      lead,anchorLead,impactLead:rollingStart,impactAge:time-ground,
      leftHeight:23+99*(1-falling**1.82)+bounce+5*recoil,
      rightHeight:23+99*(1-right**1.82)+bounce+2*recoil,
      lane:.11*wobble,skew:corner-.07*recoil,
      spin:time>=ground ? spin : undefined
    };
  }

  function mineLogMotion(time, { beam: { release, rightRelease, impact }, end }) {
    const clampUnit = p => Math.max(0, Math.min(1, p));
    const left = clampUnit((time - release) / (impact - release));
    const right = clampUnit((time - rightRelease) / (impact - rightRelease));
    const impactAge = time - impact;
    const anchorLead = 3.12;
    const impactLead = .95;
    const bounce = Math.sin(Math.PI * clampUnit(impactAge / .22));
    return {
      lead: time >= impact ? impactLead * (end - time) / (end - impact)
        : anchorLead - (anchorLead - impactLead) * right ** 2,
      anchorLead,
      impactLead,
      impactAge,
      leftHeight: 23 + 54 * (1 - left ** 1.72) - 9.5 * Math.sin(left * Math.PI) + 6 * bounce,
      rightHeight: 23 + 54 * (1 - right ** 2.18) + 16 * bounce,
      skew: 1.2 * Math.sin(right * Math.PI) + .66 * right + .54 * bounce,
      lane: .13 * left + .14 * bounce
    };
  }

  function fireTravel(time) {
    return time*runnerSpeed;
  }

  function pyroWaterPose(time) {
    const age=time-moments.pyroSplash;
    const ease=value=>{
      const progress=Math.max(0,Math.min(1,value));
      return progress*progress*(3-2*progress);
    };
    const dip=offset=>ease((age-offset)/.10)*(1-ease((age-offset-.11)/.16));
    return {age,bodyDip:dip(0),riderDip:dip(.018),bones:ease((age-.105)/.138)};
  }

  function riverTakeoff(event,input) {
    return event.river==="heart" ? input : Math.max(input,event.hit-.40);
  }

  function riverWatchInput(event) {
    return event.hit-(event.river==="heart" ? .26 : .30);
  }

  function swampBlade(time,event) {
    const elapsed=time-event.hit;
    const limit=value=>Math.max(0,Math.min(1,value));
    const smooth=value=>{const p=limit(value);return p*p*(3-2*p);};
    const windup=smooth((time-event.start)/.14)*(1-smooth((elapsed+.065)/.065));
    const slashes=swampStrikeOffsets(event);
    const index=slashes.findLastIndex(offset=>offset<=elapsed+.029);
    const strokeAge=elapsed-(slashes[index] ?? 0);
    const cutting=index>=0 && strokeAge<.105;
    const advance=smooth((elapsed+.11)/.11)*(1-smooth((elapsed-slashes.at(-1))/.21));
    const sweep=event.blade==="sweep" || (event.blade!=="lunge" && index%2===1);
    const pose=cutting ? (sweep ? 3 : 2) : windup>.27 ? 1 : 0;
    return {elapsed,windup,advance,pose,index,strokeAge,cutting};
  }

  const swampSlashes={
    lunge: [0,.054,.107,.161,.214,.321,.375],
    sweep: [0,.043,.089,.135,.181,.227],
    counter: [0,.045,.091,.143,.205,.251],
    ledge: [0,.047,.096,.144,.214,.261,.322,.371],
    storm: [0,.042,.084,.126,.214,.256,.298,.340,.428,.470,.512,.554]
  };

  // The return sequence subdivides the 140 BPM pulse into eighths of a beat.
  const fireSlashes=Object.fromEntries(Object.entries({
    lunge:[0,1,2,3,4,6,7,8,9,10],
    sweep:[0,1,2,3,4,5,6,7,8],
    counter:[0,1,2,3,5,6,7,8,9],
    storm:[0,.5,1,1.5,2,3,3.5,4,4.5,5,6,6.5,7,7.5,8,9]
  }).map(([pattern,counts])=>[pattern,counts.map(count=>count*60/(140*8))]));

  function swampStrikeOffsets(event) {
    return (event.section==="chase" ? fireSlashes : swampSlashes)[event.blade];
  }

  function swampEvadeTiming(event,input) {
    const launchAt=event.airFrom ? input : Math.max(input,event.hit-.26);
    const airborne=event.section==="chase" && event.blade && !event.side
      ? swampStrikeOffsets(event).at(-1)+.055 : .34;
    const end=event.hopUntil ?? (event.trench ? event.hit+event.trench/runnerSpeed : event.hit+(event.side ? .46 : airborne));
    const landAt=event.airFrom ? Math.max(end,launchAt+.38) : end;
    return {launchAt,landAt};
  }

  function swampEvade(time,event,input,previous) {
    const {launchAt,landAt}=swampEvadeTiming(event,input);
    if (time<launchAt || time>=landAt) return null;
    const progress=(time-launchAt)/(landAt-launchAt);
    const arch=Math.sin(progress*Math.PI);
    const boosted=Boolean(event.airFrom && previous?.height>0);
    const fromHeight=boosted ? previous.height : 0;
    const fromLane=boosted ? previous.lane : 0;
    const step=Math.min(1,(time-launchAt)/Math.max(.05,event.hit-launchAt));
    const exit=Math.max(0,(time-event.hit-.14)/(landAt-event.hit-.14));
    const lane=(event.side ?? 0)*.87*step*(1-exit*exit)+fromLane*(1-progress)**2;
    const lift=boosted ? 73 : event.side ? (event.hopUntil ? 27 : 0) : event.section==="chase" ? 66 : event.trench ? 60 : 56;
    return {lane,height:fromHeight*(1-progress)+lift*arch,progress,launchAt,landAt,
      power:event.side && !lift ? .65 : .09+.57*arch,airborne:lift>0,boosted,fromHeight,fromLane};
  }

  function swampEvadeLead(event,input,events,inputs,watch) {
    if (!event.airFrom) return null;
    const lead=events.find(cue=>cue.id===event.airFrom);
    if (!lead) return null;
    return swampEvade(input,lead,inputs[lead.id] ?? (watch ? lead.hit-.19 : Infinity));
  }

  function swampBloomPose(time) {
    const {flowerLaunch,flowerDive,flowerBloom,flowerJump,flowerCross,flowerFlip,flowerLand}=moments;
    const clamp=value=>Math.max(0,Math.min(1,value));
    const ease=value=>{ const p=clamp(value); return p*p*(3-2*p); };
    const climb=clamp((time-flowerLaunch)/.25);
    const fall=clamp((time-flowerDive)/(flowerBloom-flowerDive));
    const age=time-flowerBloom;
    const brake=.10;
    const stoppedAt=flowerCross+brake*.5;
    const burstAge=time-flowerFlip;
    const deceleration=clamp((time-flowerCross)/brake);
    // Integrate braking, hold position in the flower and recover the original track position before the chase.
    const travelTime=burstAge>=0 ? time-(flowerFlip-stoppedAt)*(1-ease(burstAge/.78))
      : time>=flowerCross ? flowerCross+brake*deceleration*(1-deceleration*.5) : time;
    const z=(stoppedAt-travelTime)*runnerSpeed;
    const entry=clamp((time-flowerJump)/(flowerCross-flowerJump));
    const cover=ease(deceleration);
    const spit=clamp(burstAge/(flowerLand-flowerFlip));
    const takeoff=burstAge<0 ? 50*Math.sin(Math.PI*entry)+24*entry-54*cover
      : 64*4*spit*(1-spit)+24*(1-spit)**2;
    return {age,z,flight:time>=flowerLaunch && age<.06, push:climb*(2-climb),drop:fall*fall,
      height:162*climb*(2-climb)*(1-fall*fall), bloom:clamp((age-.05)/.60),
      travelTime, burstAge, cover, heroHeight:takeoff,
      inside:deceleration===1 && burstAge<0, jumping:time>=flowerJump && time<flowerLand,
      heroDepth:burstAge>=0 ? 2.4*(1-spit)**2 : 0 };
  }

  function swampPursuit(time,event,countered) {
    const clamp=n=>Math.max(0,Math.min(1,n));
    const smooth=n=>{const p=clamp(n);return p*p*(3-2*p);};
    const emergence=smooth((time-moments.flowerFlip-.04)/.47);
    const baseline=5.2+3.8*(1-smooth((time-moments.flowerFlip)/1.43));
    const burst = pursuitBurst;
    if (time >= burst.recover) return { opacity: 0 };
    if (time >= burst.start) {
      const stepBack = smooth((time - burst.start) / (burst.rise - burst.start));
      const rise = smooth((time - burst.rise) / (burst.charge - burst.rise));
      const dive = clamp((time - burst.dive) / (burst.hit - burst.dive)) ** 2.3;
      const settle = smooth((time - burst.hit) / (burst.recover - burst.hit));
      const charge = rise * (1 - dive);
      return {
        depth: baseline + 3.15 * stepBack - 7.3 * dive + 3.4 * settle,
        lane: .59 + .54 * stepBack - 1.10 * dive - .50 * settle,
        lift: 68 * charge + 13 * Math.sin(Math.PI * stepBack) + 4 * dive * (1 - settle),
        lean: -.27 * (1 - rise) * stepBack + .58 * dive,
        opacity: emergence * (1 - settle),
        pose: time < burst.rise ? 6 : time < burst.charge ? 1 : time < burst.dive ? 7 : 3,
        burst: { charge, dive, age: time - burst.hit },
      };
    }
    const pace=swampChaseStride(time);
    const stride=pace-Math.floor(pace);
    const runPose=4+Math.floor(pace)%2;
    if (!event) return {depth:baseline,lane:.59,opacity:emergence,pose:runPose,lift:3.3*Math.sin(Math.PI*stride),lean:0};
    const attack=swampBlade(time,event);
    const age=attack.elapsed;
    const right=event.blade==="counter" ? -1 : 1;
    const charge=smooth((time-event.start)/.25)*(1-smooth((age-.12)/.49));
    const attackDuration=swampStrikeOffsets(event).at(-1);
    const lunge=smooth((age+.13)/.13)*(1-smooth((age-.085)/.26));
    const follow=(attack.cutting ? .25+.24*Math.cos((attack.index%3)*1.6) : 0)
      *smooth((age+.035)/.07)*(1-smooth((age-attackDuration)/.14));
    const recovery=smooth((age-.07)/.13)*(1-smooth((age-.29)/.29));
    const lane=.59+right*(.45*charge-.72*lunge-.32*follow);
    const pose=attack.cutting ? attack.pose : recovery>.33 ? 6 : attack.windup>.30 ? 7 : runPose;
    const lift=event.blade==="counter" ? 16*lunge : Math.max(0,3.3*(1-charge)*Math.sin(Math.PI*stride));
    return {depth:baseline-1.5*charge-1.45*lunge-.56*follow+(countered ? 1.34*recovery : 0),lane,opacity:emergence,pose,lift,lean:right*(.13*lunge+.08*follow-.095*recovery),attack};
  }

  function swampChaseStride(time) {
    return Math.max(0,time-moments.flowerFlip)*6.45;
  }

  function swampDeck(time,event,input=Infinity) {
    const {lead,length,height}=event.deck;
    const near=(event.hit-time)*runnerSpeed-lead;
    const launchAt=Math.max(input,event.hit-.33);
    const landAt=Math.max(event.hit+.105,Number.isFinite(launchAt) ? launchAt+.17 : 0);
    const leaveAt=event.hit+(length-lead)/runnerSpeed;
    const groundAt=leaveAt+.21;
    const deck={near,far:near+length,launchAt,landAt,leaveAt,groundAt,lift:0,ride:false,air:false,progress:0,power:0};
    if (time<launchAt || time>=groundAt) return deck;
    if (time<landAt) {
      const progress=(time-launchAt)/(landAt-launchAt);
      const arch=Math.sin(progress*Math.PI);
      return {...deck,air:true,progress,lift:height*progress+36*arch,power:.09+.59*arch};
    }
    if (time<leaveAt) return {...deck,lift:height,ride:true};
    return {...deck,lift:height*(1-((time-leaveAt)/(groundAt-leaveAt))**2)};
  }

  function riverJump(time,event,input) {
    const launch=riverTakeoff(event,input);
    if (time<launch || time>=event.landAt) return null;
    const limit=value=>Math.max(0,Math.min(1,value));
    const progress=limit((time-launch)/(event.landAt-launch));
    if (event.river==="waterfall") {
      return {lane:0,height:70*Math.sin(Math.PI*progress),progress,power:.19+.64*Math.sin(Math.PI*progress)};
    }
    const rise=limit((time-launch)/(event.rewardAt-launch));
    const drop=limit((time-event.rewardAt)/(event.landAt-event.rewardAt));
    const height=event.height*Math.sin(rise*Math.PI*.5)*(1-drop*drop);
    return {lane:0,height,progress,power:.21+.44*Math.sin(Math.PI*progress)};
  }

  function skullDeck(event,time,physical=false) {
    const contact=fireTravel(physical ? skullPlatformAt.get(event) : event.hit)-fireTravel(time);
    const {near,far}=physical ? event.skull.deck : legacySkullDeck;
    return {near:contact+near,far:contact+far,lane:event.skull.side*.30};
  }

  const skullEdgeMargin=.11;
  const skullSupportDrift=1.24;

  function limitCourseTap(steps,start,departure) {
    for (const [i,cue] of steps.entries()) {
      const previous=steps[i-1];
      const edge=previous ? departure(previous) : start;
      const sectionStart=sections.find(section=>section.id===cue.section).start;
      cue.inputStart=Math.max(sectionStart,cue.start-.24,previous ? previous.hit-.095 : -Infinity);
      cue.inputEnd=Math.min(cue.end,edge+.135);
      if(previous) cue.previousSupport=previous.id;
    }
  }
  const checkerCourse=events.filter(event=>event.platform);
  const firstTile=checkerCourse[0];
  const lastTile=checkerCourse.at(-1);
  const checkerEntry=firstTile.hit-(stepPlatformPose(firstTile.hit,firstTile).front+.40)/runnerSpeed;
  limitCourseTap(checkerCourse,checkerEntry,checkerEdge);

  const checkerGap=3.70;
  const checkerSpacing=.12;
  const checkerFlight=.635;
  const checkerRespawnInset=.045;
  const checkerMinimumFallTime=.48;
  const checkerDescent=.17;
  const checkerGround={height:0,lane:0};
  const checkerTiles=new Map(checkerCourse.map((event,index)=>{
    const extraLength=index===1 ? .26 : 0;
    const shift=index*checkerSpacing;
    const near=stepPlatformPose(event.hit,event).front+extraLength;
    return [event,{
      front:event.hit+shift-near/runnerSpeed,
      back:checkerEdge(event)+shift,
      platform:{...event.platform,length:event.platform.length+extraLength},
    }];
  }));
  const checkerTile=event=>checkerTiles.get(event);
  const checkerFront=event=>checkerTile(event).front;
  const checkerBack=event=>checkerTile(event).back;
  const checkerApproach=checkerFront(firstTile)-checkerGap/runnerSpeed;
  const checkerTakeoffStart=checkerApproach-checkerFlight;
  const checkerExit=checkerBack(lastTile)+.14;

  function checkerResolution(event,press) {
    if (press===undefined) {
      const previous=checkerCourse[checkerCourse.indexOf(event)-1];
      return {at:previous ? checkerBack(previous) : checkerApproach,result:"miss",fall:"edge"};
    }
    const at=press+checkerFlight;
    const fall=at<checkerFront(event) ? "short" : at>checkerBack(event) ? "long" : null;
    return {at,result:fall ? "miss" : "success",fall};
  }

  function checkerReturn(event,fallAt) {
    const support=checkerCourse[checkerCourse.indexOf(event)+1];
    const supportAt=support ? checkerFront(support)+checkerRespawnInset : checkerExit-.08;
    return {at:Math.max(fallAt+checkerMinimumFallTime,supportAt),support};
  }

  function checkerArc(time,press,source,target) {
    const progress=(time-press)/checkerFlight;
    const blend=progress*progress*(3-2*progress);
    return {
      position:time,launchAt:press,progress,airborne:true,landAge:Infinity,
      lane:source.lane+(target.lane-source.lane)*blend,
      height:source.height+(target.height-source.height)*progress+152*progress*(1-progress),
    };
  }

  function checkerJumpRoute(time,inputs,returns,approachPress,exitPress) {
    let source=checkerGround, landedAt=approachPress+checkerFlight, launchAt=approachPress;
    if (time<landedAt) return checkerArc(time,approachPress,source,source);
    for (let index=0;index<checkerCourse.length;index++) {
      const event=checkerCourse[index];
      const press=inputs[event.id];
      const contact=checkerResolution(event,press);
      if (press!==undefined && time>=press) {
        launchAt=press;
        if (time<contact.at) return checkerArc(time,press,source,event.platform);
      }
      if (time<contact.at) break;
      const respawn=returns[event.id];
      if (contact.fall && (!respawn || time<respawn.at)) {
        const {height,lane}=press===undefined ? source : event.platform;
        const age=time-contact.at;
        const returnStart=(respawn?.at ?? Infinity)-checkerDescent;
        if (time>=returnStart) {
          const descent=(time-returnStart)/checkerDescent;
          const target=respawn.support?.platform ?? checkerGround;
          return {
            position:time,offset:(respawn.at-time)*runnerSpeed,returning:true,progress:descent,landAge:Infinity,
            lane:target.lane,height:target.height+30*(1-descent**2),
          };
        }
        return {...unsupportedDrop(age,height,lane),position:time,fall:contact.fall,launchAt,landAge:Infinity};
      }
      if (respawn) {
        source=respawn.support?.platform ?? checkerGround;
        landedAt=respawn.at;
        if (respawn.support) index++;
      } else {
        source=event.platform;
        landedAt=contact.at;
      }
    }
    if (time>=exitPress) {
      const touch=exitPress+checkerFlight;
      if (time<touch) return checkerArc(time,exitPress,lastTile.platform,checkerGround);
      return {...checkerGround,position:time,footing:0,airborne:false,launchAt:exitPress,landAge:time-touch};
    }
    const stepDown=source===lastTile.platform ? Math.max(0,Math.min(1,(time-checkerBack(lastTile))/.14)) : 0;
    return {
      position:time,lane:source.lane,height:source.height*(1-stepDown**2),footing:stepDown===0 && source!==checkerGround ? 1 : 0,
      airborne:false,launchAt,landAge:time>=landedAt && stepDown===0 ? time-landedAt : Infinity,
    };
  }
  const skullCourse=events.filter(event=>event.skull);
  const legacySkullDeck={near:-.29,far:1.57};
  const firstSkull=skullCourse[0];
  const lastSkull=skullCourse.at(-1);
  const skullBeat=(lastSkull.hit-firstSkull.hit)/(skullCourse.length-1);
  const skullPlatformAt=new Map(skullCourse.map((event,index)=>[event,firstSkull.hit+index*skullBeat]));
  const skullFlightTime=.29;
  const skullTakeoffStart=firstSkull.skull.release;
  const skullLandingInset=.17;
  limitCourseTap(skullCourse,moments.bloodAbyss,cue=>
    cue.hit+(skullDeck(cue,cue.hit).far-skullEdgeMargin+skullSupportDrift)/runnerSpeed);

  function skullDeparture(support) {
    return support ? skullPlatformAt.get(support)+support.skull.deck.far/runnerSpeed : moments.bloodAbyss;
  }

  function skullTakeoffWindow(event) {
    const {near,far}=event.skull.deck;
    const position=skullPlatformAt.get(event);
    return {start:position+(near+skullLandingInset)/runnerSpeed-skullFlightTime,
      end:position+(far-skullLandingInset)/runnerSpeed-skullFlightTime};
  }

  function skullJumpResolution(event,press) {
    if (press===undefined) {
      const source=skullCourse[skullCourse.indexOf(event)-1];
      return {at:skullDeparture(source),result:'miss',fall:'edge'};
    }
    const {start,end}=skullTakeoffWindow(event);
    const fall=press<start ? 'short' : press>end ? 'long' : null;
    const touchAt=press+skullFlightTime;
    const approach=event===firstSkull && fall==='short' && touchAt<moments.bloodAbyss;
    return {at:approach ? moments.bloodAbyss : touchAt,touchAt,result:fall ? 'miss' : 'success',fall,approach};
  }

  function skullReturn(event) {
    const deck=skullCourse[skullCourse.indexOf(event)+1];
    return {deck,at:deck?.hit ?? moments.pyroSplash};
  }

  function skullSupport(event) {
    return {height:event.skull.height,lane:event.skull.side*.30};
  }

  function skullJumpRoute(time,inputs,returns={}) {
    let source={height:0,lane:0}, landedAt=Infinity, launchAt=-Infinity, onDeck;
    for (let index=0;index<skullCourse.length;index++) {
      const event=skullCourse[index];
      const press=inputs[event.id];
      const contact=skullJumpResolution(event,press);
      const target=skullSupport(event);
      if (press!==undefined && time>=press) {
        launchAt=press;
        if (time<contact.touchAt) return skullLeap(time,press,contact.touchAt,source,contact.approach ? source : target,34);
      }
      if (time<contact.at) break;
      if (contact.fall) {
        const respawn=returns[event.id];
        if (respawn?.deck && time>=respawn.at) {
          onDeck=respawn.deck;
          source=skullSupport(onDeck);
          landedAt=respawn.at;
          index++;
          continue;
        }
        const returnDuration=respawn?.deck ? Math.min(.145,(respawn.at-contact.at)*.45) : 0;
        const returnStart=(respawn?.at ?? Infinity)-returnDuration;
        if (respawn?.deck && time>=returnStart) {
          const {height,lane}=skullSupport(respawn.deck);
          const progress=(time-returnStart)/returnDuration;
          return {height:height+41*(1-progress**2),lane,offset:0,
            returning:true,progress,fall:contact.fall,landAge:Infinity};
        }
        const {height,lane}=press===undefined || contact.approach ? source : target;
        const fallAge=time-contact.at;
        const visibility=Math.max(0,Math.min(1,(returnStart-time-.018)/.06));
        return {...unsupportedDrop(fallAge,height,lane),visibility,fall:contact.fall,launchAt,landAge:Infinity};
      }
      source=target;
      onDeck=event;
      landedAt=contact.at;
    }
    if (onDeck===lastSkull) {
      const lift=Math.min(moments.pyroKick-.045,Math.max(lastSkull.hit+.18,landedAt+.105));
      if (time>=lift) return {...skullLeap(time,lift,moments.pyroKick,source,{height:24,lane:0},34),finishing:true};
    }
    return {...source,onDeck,offset:0,launchAt,landAge:onDeck ? time-landedAt : Infinity};
  }

  function skullLeap(time,start,end,from,to,arc) {
    const progress=Math.min(1,(time-start)/(end-start));
    const blend=progress*progress*(3-2*progress);
    return {height:from.height+(to.height-from.height)*blend+arc*Math.sin(Math.PI*progress),
      offset:0,lane:from.lane+(to.lane-from.lane)*blend,progress,airborne:true,landAge:Infinity,launchAt:start};
  }

  function skullRoute(time,steps,inputs,results,watching) {
    const unit=value=>Math.max(0,Math.min(1,value));
    const ease=value=>{const p=unit(value);return p*p*(3-2*p);};
    let previous,land=0,launchAt=-Infinity,failed=false;
    const support=at=>{
      if (!previous) return at<moments.bloodAbyss ? {height:0,offset:0,lane:0}
        : unsupportedDrop(at-moments.bloodAbyss,0,0);
      const {far,lane}=skullDeck(previous,at);
      const rear=far-skullEdgeMargin;
      const overrun=Math.max(0,-rear);
      if(overrun>skullSupportDrift) return unsupportedDrop((overrun-skullSupportDrift)/runnerSpeed,
        previous.skull.height,lane,-skullSupportDrift);
      return {height:previous.skull.height,offset:Math.min(0,rear),lane,onDeck:previous};
    };
    const flight=(at,start,end,from,to,launch,finishing=false)=>{
      const p=unit((at-start)/(end-start));
      const mix=ease(p);
      return {height:from.height+(to.height-from.height)*mix+34*Math.sin(Math.PI*p),
        offset:from.offset+(to.offset-from.offset)*mix,lane:from.lane+(to.lane-from.lane)*mix,
        progress:p,airborne:true,landAge:Infinity,launchAt:launch,finishing};
    };
    for (const step of steps) {
      if (results[step.id]==="miss" || results[step.id]==="skipped") {
        if (time>=step.end) failed=true;
        continue;
      }
      const input=inputs[step.id] ?? (watching ? step.hit-.29 : Infinity);
      const lead=step===steps[0] ? .41 : .34;
      const lift=Math.max(input,step.hit-lead,previous && !failed ? land+.065 : -Infinity);
      if (lift>time) break;
      launchAt=lift;
      const touch=Math.max(step.hit,lift+.135);
      const {far,lane}=skullDeck(step,touch);
      const target={height:step.skull.height,offset:Math.min(0,far-skullEdgeMargin),lane};
      if (time+1e-8<touch) {
        return flight(time,lift,touch,failed ? {height:0,offset:0,lane:0} : support(lift),target,launchAt);
      }
      previous=step;
      land=touch;
      failed=false;
    }
    if (previous && previous===steps.at(-1)) {
      const lift=Math.min(moments.pyroKick-.045,Math.max(previous.hit+.18,land+.105));
      if (time>=lift) return flight(time,lift,moments.pyroKick,support(lift),{height:24,offset:0,lane:0},lift,true);
    }
    const footing=support(time);
    return {...footing,progress:0,airborne:false,landAge:footing.onDeck ? Math.max(0,time-land) : Infinity,launchAt};
  }

  const chart = { duration, runnerSpeed, sections, events, moments, ringIntro, bulldogDecision, bulldogVerdict, bulldogFeedback, bulldogFall, clubMoments, clubRoute, clubExit, clubCounterHop, duelIntro, duelOpening, duelVolley, boxingContacts, mineEntrance, fogGate, fogTraversal, guardDash, guardFlamePressure, stepPlatformLanding, stepPlatformPose, stepRoute, checkerGap, checkerTile, checkerFlight, checkerTakeoffStart, checkerExit, checkerResolution, checkerReturn, checkerJumpRoute, guardBurnPose, guardRollMotion, mineLogMotion, fireTravel, pyroWaterPose, riverTakeoff, riverWatchInput, riverJump, swampBlade, swampSlashes, swampStrikeOffsets, swampEvade, swampEvadeTiming, swampEvadeLead, swampDeck, swampBloomPose, swampPursuit, swampChaseStride, pursuitBurst, skullDeck, skullRoute, skullJumpRoute, skullJumpResolution, skullTakeoffStart, skullTakeoffWindow, skullReturn };
  chart.previousWall = previousWall;
  if (typeof module !== "undefined" && module.exports) module.exports = chart;
  globalThis.Level3Chart = chart;
})();
