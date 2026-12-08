(function (root) {
  'use strict';

  // Voices use a short chip envelope plus a low bit-depth noise layer for contact.
  const voices = {
    step: [ ['noise', 115, 64, .07, .27], ['triangle', 132, 71, .055, .23] ],
    slabLand: [ ['triangle', 158, 66, .13, .52], ['noise', 1710, 167, .15, .55],
      ['noise', 2790, 710, .07, .33, .036] ],
    splash: [ ['noise', 980, 380, .18, .32], ['triangle', 220, 95, .19, .23] ],
    waterImpact: [ ['triangle', 120, 44, .23, .74], ['noise', 2980, 490, .21, .68],
      ['noise', 1330, 188, .31, .55, .045], ['noise', 2300, 630, .27, .33, .17] ],
    waterfallRush: [ ['noise', 590, 1910, .72, .6], ['noise', 2200, 740, .65, .42, .16],
      ['triangle', 74, 48, .54, .24, .24] ],
    waterfallBones: [ ['triangle', 384, 150, .09, .42], ['triangle', 245, 120, .15, .41, .063],
      ['noise', 1480, 430, .34, .66, .065], ['noise', 2450, 650, .17, .30, .11] ],
    jump: [ ['noise', 1320, 155, .09, .48], ['triangle', 115, 63, .078, .38],
      ['noise', 590, 1900, .17, .27, .036] ],
    courseTap: [ ['triangle', 606, 842, .048, .45], ['noise', 1550, 430, .029, .21] ],
    runnerLand: [ ['triangle', 146, 54, .126, .55], ['noise', 1540, 185, .19, .58],
      ['noise', 2480, 610, .08, .27, .031] ],
    dash: [ ['noise', 470, 3460, .16, .62], ['noise', 3600, 820, .19, .52, .064],
      ['triangle', 153, 71, .095, .23, .052] ],
    dashBack: [ ['noise', 560, 3750, .12, .54], ['noise', 2300, 550, .12, .40, .044] ],
    swing: [ ['noise', 650, 3100, .12, .38], ['triangle', 198, 104, .12, .22] ],
    wood: [ ['noise', 340, 80, .16, .55], ['triangle', 126, 62, .18, .52] ],
    hingeSnap: [ ['noise', 3860, 340, .095, .48], ['square', 680, 247, .12, .17] ],
    spikeSnap: [ ['noise', 2820, 720, .080, .33], ['triangle', 485, 182, .09, .26] ],
    flameApproach: [ ['noise', 430, 1850, .45, .26], ['triangle', 84, 193, .39, .24] ],
    ashFall: [ ['noise', 2010, 410, .27, .33], ['noise', 960, 270, .16, .19, .095] ],
    flameBurst: [ ['noise', 3050, 360, .26, .55], ['triangle', 119, 56, .20, .52] ],
    skullCast: [ ['noise', 690, 3500, .17, .54], ['triangle', 203, 106, .20, .38],
      ['noise', 3460, 940, .18, .46, .10] ],
    skullLand: [ ['triangle', 173, 64, .13, .52], ['noise', 2370, 310, .15, .55] ],
    steam: [ ['noise', 1740, 4520, .39, .37], ['noise', 420, 1200, .44, .29, .12] ],
    arrowSnap: [ ['noise', 2680, 780, .102, .44], ['triangle', 510, 155, .083, .34] ],
    gateGrind: [ ['noise', 2280, 460, .46, .42], ['triangle', 126, 62, .40, .37], ['square', 388, 232, .13, .11, .13] ],
    gateStop: [ ['noise', 1800, 260, .29, .41], ['triangle', 171, 53, .33, .38], ['square', 240, 104, .12, .17] ],
    guardBreak: [ ['triangle', 119, 41, .18, .49], ['noise', 2880, 170, .22, .51],
      ['square', 453, 175, .073, .16], ['noise', 620, 150, .19, .23, .052] ],
    guardBurnCry: [ ['cry', 247, 185, .54, .77], ['noise', 970, 230, .32, .20, .09] ],
    guardHitCry: [ ['cry', 290, 146, .31, .75], ['noise', 1100, 420, .18, .19, .084] ],
    bodyThud: [ ['triangle', 144, 48, .16, .69], ['noise', 890, 146, .16, .73],
      ['noise', 2660, 620, .063, .37, .015] ],
    rollRumble: [ ['noise', 280, 91, .69, .35], ['triangle', 114, 55, .51, .28],
      ['noise', 1230, 350, .28, .17, .27] ],
    guardSmash: [ ['triangle', 146, 44, .23, .62], ['noise', 2300, 115, .23, .49],
      ['square', 432, 166, .11, .13], ['noise', 780, 260, .22, .21, .075] ],
    clang: [ ['square', 570, 510, .24, .20], ['triangle', 1150, 960, .23, .32], ['noise', 2500, 740, .12, .25] ],
    bladeReady: [ ['triangle', 572, 1160, .29, .38], ['noise', 980, 2540, .19, .24, .047] ],
    bladeLunge: [ ['noise', 5980, 560, .158, .97], ['metal', 958, 330, .097, .84],
      ['triangle', 214, 61, .113, .68, .019] ],
    bladeSweep: [ ['noise', 580, 3480, .135, .94], ['triangle', 189, 58, .139, .83],
      ['noise', 3070, 550, .121, .57, .051] ],
    bladeCounter: [ ['metal', 1530, 910, .141, 1.03], ['noise', 4750, 2220, .071, .79],
      ['metal', 791, 536, .076, .51, .027] ],
    bladeLedge: [ ['noise', 4590, 680, .131, .91], ['triangle', 187, 48, .185, .91],
      ['metal', 692, 420, .118, .61, .015] ],
    bladeStorm: [ ['noise', 6750, 880, .123, 1.02], ['metal', 1225, 632, .149, .83],
      ['noise', 2370, 435, .142, .61, .050], ['triangle', 135, 49, .149, .74] ],
    bladeNick: [ ['metal', 1715, 1120, .046, .82], ['noise', 6380, 2320, .037, .67] ],
    bladeBrush: [ ['noise', 1350, 4290, .076, .86], ['triangle', 258, 104, .055, .54] ],
    bladeRip: [ ['noise', 4790, 910, .088, .91], ['metal', 986, 502, .066, .69] ],
    bladeScrape: [ ['metal', 734, 348, .12, .81], ['noise', 2280, 3980, .087, .65, .025] ],
    bloomLaunch: [ ['noise', 500, 3720, .22, .58], ['triangle', 136, 615, .22, .32] ],
    bloomDive: [ ['noise', 4100, 390, .164, .69], ['triangle', 520, 96, .18, .45] ],
    bloomCrater: [ ['triangle', 131, 41, .28, .74], ['noise', 2000, 370, .26, .64],
      ['noise', 990, 1640, .36, .32, .078] ],
    flowerSubmerge: [ ['triangle', 364, 58, .195, .88], ['square', 681, 112, .076, .27],
      ['noise', 2480, 355, .159, .68], ['triangle', 112, 218, .118, .43, .129] ],
    flowerBurst: [ ['triangle', 129, 40, .245, .89], ['noise', 3920, 157, .261, .82],
      ['square', 228, 652, .106, .36, .028], ['noise', 1400, 392, .283, .56, .059] ],
    pursuitIgnite: [ ['noise', 540, 2910, .28, .69], ['triangle', 152, 338, .24, .52],
      ['noise', 1920, 545, .18, .45, .092] ],
    pursuitCharge: [ ['triangle', 112, 398, .72, .57], ['square', 228, 827, .53, .21, .12],
      ['noise', 420, 2900, .54, .38, .15] ],
    pursuitDive: [ ['noise', 4100, 390, .29, .72], ['triangle', 612, 106, .28, .53] ],
    pursuitImpact: [ ['triangle', 132, 32, .48, .98], ['noise', 4500, 160, .42, .94],
      ['noise', 1210, 315, .34, .57, .08] ],
    airStep: [ ['noise', 970, 3030, .11, .65], ['triangle', 182, 364, .14, .59],
      ['noise', 2310, 610, .085, .34, .034] ],
    pursuitStep: [ ['noise', 1150, 180, .083, .42], ['triangle', 199, 98, .061, .31] ],
    stone: [ ['noise', 880, 78, .35, .50], ['triangle', 102, 39, .25, .48] ],
    television: [ ['noise', 2360, 920, .12, .28], ['square', 390, 520, .09, .27, .04] ],
    veilGather: [ ['noise', 220, 560, .19, .28], ['triangle', 105, 163, .14, .22, .04] ],
    veilPlunge: [ ['triangle', 202, 63, .18, .80], ['noise', 1650, 420, .18, .83, .006],
      ['noise', 2590, 780, .16, .64, .038], ['triangle', 118, 195, .10, .45, .092],
      ['noise', 960, 270, .24, .45, .112], ['triangle', 184, 96, .07, .32, .19] ],
    hit: [ ['noise', 3400, 520, .10, .66], ['triangle', 142, 60, .15, .68] ],
    clubChair: [ ['noise', 4300, 360, .21, .53], ['triangle', 390, 172, .13, .52] ],
    tvBurst: [ ['noise', 8200, 740, .32, .82], ['square', 374, 101, .19, .22] ],
    tvBlast: [ ['triangle',105,34,.31,.89], ['noise',4210,172,.31,.85], ['noise',2590,494,.16,.56,.05] ],
    floorGive: [ ['noise',1310,175,.21,.56], ['triangle',87,46,.18,.61] ],
    rubbleTap: [ ['noise',2230,650,.073,.29], ['noise',1600,468,.089,.21,.063], ['triangle',168,62,.12,.17] ],
    forestCount: [ ['triangle',321,288,.13,.47], ['square',643,608,.055,.17] ],
    forestRound: [ ['square',297,301,.13,.24], ['triangle',447,441,.19,.53,.105] ],
    fatalityVoice: [ ['cry',68,49,.68,.57], ['cry',53,46,.45,.32,.12], ['triangle',82,43,.37,.54] ],
    fatalityNote1: [ ['square',147,146,.22,.46], ['triangle',73,53,.28,.59] ],
    fatalityNote2: [ ['square',110,109,.22,.42], ['triangle',63,44,.28,.57] ],
    fatalityNote3: [ ['square',74,73,.28,.55], ['triangle',56,39,.33,.72], ['metal',230,179,.21,.23] ],
    fatalityIgnite: [ ['square',310,810,.17,.23], ['metal',145,408,.18,.32] ],
    fatalityBeam: [ ['square',920,1110,.68,.23], ['noise',3250,1690,.67,.23], ['triangle',158,258,.69,.32] ],
    fatalityBodyBeam: [ ['square',730,599,.90,.25], ['noise',2770,1340,.88,.24], ['triangle',126,199,.91,.37] ],
    fatalityHeadBurst: [ ['noise',7200,1420,.080,.94], ['triangle',151,43,.41,.89], ['metal',311,170,.13,.43,.020],
      ['noise',3940,210,.43,.78,.012], ['noise',1160,280,.23,.32,.10] ],
    fatalityBodyBurst: [ ['noise',5360,190,.58,.82], ['triangle',122,33,.52,.79], ['noise',3110,447,.24,.68,.054],
      ['triangle',94,41,.37,.31,.16] ],
    drainWake: [ ['triangle',51,95,.47,.74], ['noise',305,1120,.42,.49], ['metal',104,377,.26,.35,.08] ],
    drainCast: [ ['triangle',81,315,.33,.79], ['noise',460,3800,.31,.57], ['square',113,191,.29,.26] ],
    drainGrip: [ ['triangle',142,44,.25,.81], ['metal',705,194,.21,.53], ['noise',1530,550,.34,.59] ],
    drainSiphon: [ ['cry',81,42,.53,.49], ['triangle',88,44,.54,.73], ['noise',1540,378,.54,.48],
      ['metal',430,137,.40,.32,.11] ],
    drainRelease: [ ['noise',863,136,.40,.57], ['triangle',132,42,.34,.59] ],
    drainDrip: [ ['noise',860,262,.21,.56], ['triangle',253,77,.20,.63], ['noise',650,190,.15,.37,.09] ],
    drainMelt: [ ['noise',1730,139,.44,.77], ['triangle',112,32,.31,.68],
      ['noise',965,251,.24,.61,.09], ['triangle',96,45,.28,.35,.15] ],
    drainLaugh: [ ['cry',132,82,.31,.69], ['cry',124,74,.32,.72,.24],
      ['cry',114,62,.36,.78,.50], ['cry',92,43,.43,.70,.79] ],
    boneHit: [ ['metal',1820,1090,.061,.55], ['noise',3900,1210,.058,.52], ['triangle',380,174,.09,.38] ],
    boneBounce: [ ['metal',1760,1140,.064,.49], ['noise',3480,1120,.069,.29,.020] ],
    efimCharge: [ ['square', 90, 233, .37, .26], ['triangle', 147, 355, .41, .40] ],
    gloveParry: [ ['noise', 2800, 690, .075, .58], ['triangle', 219, 120, .075, .42] ],
    boxJaw: [ ['noise', 3700, 1050, .057, .92], ['triangle', 187, 72, .092, .67] ],
    boxBody: [ ['triangle', 129, 49, .19, .79], ['noise', 950, 240, .095, .65] ],
    boxUpper: [ ['noise', 2170, 710, .096, .82], ['triangle', 172, 58, .14, .75],
      ['noise', 3450, 1030, .055, .39, .027] ],
    wetImpact: [ ['noise', 2080, 710, .043, .35, .038], ['noise', 886, 380, .11, .26, .07] ],
    ringDodge: [ ['noise', 610, 3890, .12, .56], ['noise', 2890, 670, .12, .34, .067] ],
    ringCrowd: [ ['cry', 169, 141, .27, .33, .045], ['cry', 240, 182, .23, .27, .091],
      ['noise', 1540, 730, .31, .48, .069], ['noise', 2950, 830, .084, .32, .127],
      ['noise', 2670, 680, .07, .27, .226] ],
    matDrop: [ ['triangle', 83, 43, .22, .71], ['noise', 690, 130, .17, .53] ],
    ko: [ ['noise', 1900, 180, .25, .59], ['triangle', 112, 42, .32, .67], ['triangle', 72, 39, .22, .39, .23] ],
    wall: [ ['noise', 2200, 160, .44, .54], ['triangle', 112, 35, .35, .52], ['noise', 990, 490, .21, .29, .20] ],
    bloom: [ ['noise', 810, 250, .36, .34], ['triangle', 407, 186, .40, .31] ],
    ringApplause: [
      ['noise', 810, 475, .43, .32], ['noise', 2730, 960, .58, .21, .075],
      ['noise', 3300, 1050, .053, .28, .035], ['noise', 2840, 710, .075, .32, .13],
      ['noise', 4310, 980, .049, .28, .225], ['noise', 2440, 690, .068, .27, .32],
      ['noise', 3910, 1100, .06, .20, .43], ['noise', 2450, 760, .08, .15, .55],
    ],
    ringGong: [
      ['noise', 2880, 280, .16, .40], ['triangle', 506, 492, .76, .60],
      ['metal', 735, 726, .52, .48], ['triangle', 1228, 1189, .37, .25],
    ],
    bell: [ ['triangle', 866, 846, .54, .39], ['triangle', 1314, 1293, .40, .27], ['triangle', 873, 864, .24, .25, .10] ],
    reward: [ ['square', 395, 400, .09, .27], ['square', 528, 531, .11, .30, .067], ['triangle', 790, 820, .19, .38, .13] ],
    victory: [ ['square', 262, 262, .11, .23], ['square', 330, 330, .11, .23, .10],
      ['square', 392, 392, .11, .23, .20], ['triangle', 524, 525, .45, .55, .30] ],
    fall: [ ['noise', 780, 110, .40, .40], ['triangle', 140, 42, .51, .42] ],
  };

  const entrySound = { turn: 'step',
    platform: 'stone',
    victory: 'victory' };
  const obstacles = { gap: 'stone' };
  const isBoxing = id => id === 'bulldog' || id === 'doberman' || id === 'efim';
  const bladePatterns={
    lunge:['bladeLunge','bladeNick','bladeRip','bladeNick','bladeScrape'],
    sweep:['bladeSweep','bladeBrush','bladeBrush','bladeRip'],
    counter:['bladeCounter','bladeNick','bladeScrape','bladeNick'],
    ledge:['bladeLedge','bladeRip','bladeBrush','bladeNick'],
    storm:['bladeStorm','bladeNick','bladeRip','bladeBrush','bladeScrape','bladeNick','bladeRip','bladeBrush']
  };

  function makeClip(context, parts) {
    const sampleRate = 24000;
    const seconds = Math.max(...parts.map(([, , , duration, , offset = 0]) => duration + offset));
    const clip = context.createBuffer(1, Math.ceil(seconds * sampleRate), sampleRate);
    const samples = clip.getChannelData(0);
    let random = 419931;

    for (const [wave, from, to, duration, level, offset = 0] of parts) {
      const start = Math.round(offset * sampleRate);
      const vocal=wave==='cry';
      const frames = Math.floor(duration * sampleRate);
      let phase = 0;
      let value = 0;
      for (let frame = 0; frame < frames; frame++) {
        const progress = frame / frames;
        const pitch=from+(to-from)*progress;
        const vibrato=vocal ? Math.sin(frame/sampleRate*43)*13 : 0;
        phase = (phase + (pitch+vibrato) / sampleRate) % 1;
        if (wave === 'noise') {
          const hold = Math.max(2, Math.floor(sampleRate / Math.max(68,pitch)));
          if (frame % hold === 0) {
            random = (Math.imul(random, 1664525) + 1013904223) >>> 0;
            value = (random >>> 27) / 16 - 1;
          }
        } else if (vocal) {
          if (frame%3===0) {
            const theta=phase*2*Math.PI;
            const ah=Math.sin(theta*3)*.51+Math.sin(theta*6)*.32+Math.sin(theta*8)*.16;
            const eh=Math.sin(theta*2)*.49+Math.sin(theta*7)*.25+Math.sin(theta*10)*.18;
            const bend=Math.max(0,Math.min(1,(progress-.22)/.46));
            value=Math.round((ah*(1-bend)+eh*bend+Math.sin(theta)*.22)*14)/14;
          }
        } else if (wave==='metal') {
          if (frame%2===0) {
            const theta=phase*2*Math.PI;
            value=Math.round((.53*Math.sin(theta)+.30*Math.sin(theta*3)+.15*Math.sin(theta*5))*13)/13;
          }
        } else if (wave === 'square') value = phase < .32 ? 1 : -.77;
        else value = Math.round((1 - 4 * Math.abs(phase - .5)) * 14) / 14;
        const decay=(1-progress)**(vocal ? .92 : 2);
        const envelope = Math.min(1, frame / (vocal ? 320 : 64)) * decay;
        samples[start + frame] += value * envelope * level;
      }
    }
    return clip;
  }

  function makeFatalityScream(context) {
    const rate=24000;
    const clip=context.createBuffer(1,Math.round(rate*.72),rate);
    const samples=clip.getChannelData(0);
    const tau=2*Math.PI;
    let phase=0, seed=76501, breath=0;
    for (let frame=0;frame<samples.length;frame+=4) {
      const time=frame/rate;
      const rise=1-Math.exp(-time/.023);
      const pitch=215+220*rise-131*Math.min(1,time/.44)**1.35
        +23*Math.sin(time*tau*27)+12*Math.sin(time*tau*61);
      phase+=pitch*tau*4/rate;
      const openVowel=750+330*rise-140*time;
      const tongue=1390+220*Math.sin(time*8);
      let voice=0;
      for (let harmonic=1;harmonic<=11;harmonic++) {
        const frequency=pitch*harmonic;
        const mouth=.75/(1+((frequency-openVowel)/270)**2)
          +.55/(1+((frequency-tongue)/340)**2)
          +.38/(1+((frequency-2850)/600)**2);
        voice+=Math.sin(phase*harmonic+harmonic*.54)*mouth/Math.sqrt(harmonic);
      }
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const air=seed/2147483648-1;
      breath+=(air-breath)*.42;
      const rasp=(air-breath)*(.38+.20*Math.sin(phase));
      const throat=voice*(.79+.24*Math.sin(phase*.5))+.24*Math.sin(phase*.5)+rasp;
      const amplitude=Math.min(1,time/.007)*(1-.24*Math.max(0,time-.24)/.28);
      const quantized=Math.round(Math.tanh(throat*1.95)*amplitude*23)/23;
      samples.fill(quantized,frame,frame+4);
    }
    return clip;
  }

  function prepareDuelVoice(context,clip) {
    const samples=clip.getChannelData(0);
    let peak=0;
    for (const sample of samples) peak=Math.max(peak,Math.abs(sample));
    const threshold=peak*.065;
    const block=Math.round(clip.sampleRate*.008);
    let first=-1,last=0;
    for (let index=0;index<samples.length;index+=block) {
      let sum=0;
      const end=Math.min(samples.length,index+block);
      for (let frame=index;frame<end;frame++) sum+=samples[frame]**2;
      if (Math.sqrt(sum/(end-index))<threshold) continue;
      if (first===-1) first=index;
      last=end;
    }
    if (first===-1 || peak===0) return clip;
    const start=Math.max(0,first-Math.round(clip.sampleRate*.024));
    const end=Math.min(samples.length,last+Math.round(clip.sampleRate*.050));
    const voice=context.createBuffer(1,end-start,clip.sampleRate);
    const output=voice.getChannelData(0);
    const gain=.91/peak;
    for (let index=0;index<output.length;index++) output[index]=samples[start+index]*gain;
    return crushDuelClip(context,voice);
  }

  function crushDuelClip(context,clip) {
    const heldRate=12500;
    const levels=127;
    const result=context.createBuffer(clip.numberOfChannels,clip.length,clip.sampleRate);
    for (let channel=0;channel<clip.numberOfChannels;channel++) {
      const source=clip.getChannelData(channel);
      const crushed=result.getChannelData(channel);
      for (let index=0;index<crushed.length;index++) {
        const hold=Math.floor(index*heldRate/clip.sampleRate);
        const read=Math.floor(hold*clip.sampleRate/heldRate);
        const sample=Math.max(-1,Math.min(1,source[read]));
        crushed[index]=Math.round(sample*levels)/levels;
      }
    }
    return result;
  }

  function makeFireBed(context) {
    const rate=24000;
    const clip=context.createBuffer(1,rate*4,rate);
    const samples=clip.getChannelData(0);
    let seed=54727, low=0, air=0, crackle=0;
    for(let i=0;i<samples.length;i++) {
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const noise=(seed>>>22)/512-1;
      low+=(noise-low)*.042;
      air+=(noise-air)*.24;
      if ((seed&8191)<3) crackle=.32+(seed>>>29)*.065;
      crackle*=.987;
      const breathing=.76+.13*Math.cos(i*.00041)+.11*Math.sin(i*.00069);
      const seam=Math.min(1,i/480,(samples.length-i-1)/480);
      samples[i]=seam*(breathing*(.89*low+.24*air)+crackle*noise);
    }
    return clip;
  }

  function create(track, { moments, events, ringIntro, bulldogVerdict, bulldogFeedback, bulldogFall, clubMoments, clubRoute, clubCounterHop, duelIntro, duelOpening, duelVolley, mineEntrance, fogTraversal, guardDash, stepRoute, skullRoute, riverTakeoff, riverWatchInput, swampStrikeOffsets, swampDeck, swampChaseStride, swampEvadeTiming, swampEvadeLead, pursuitBurst }, campaign) {
    const {boxingDefeat}=window.Level3Core;
    const openingKick=events.find(event=>event.response==='jump-kick');
    const openingSweep=events.find(event=>event.response==='sweep-hop');
    const clips = new Map();
    const crushedDuelClips = new WeakMap();
    let duelMix=false;
    const dodges = events.filter(event => event.quickDodge);
    const skulls=events.filter(event=>event.skull);
    const slabs=events.filter(event=>event.platform);
    const riverCues=events.filter(event=>event.river);
    const ledge=events.find(event=>event.deck);
    const evasions=events.filter(event=>(event.blade || event.trench) && !event.deck);
    const blades = events.filter(event => event.blade && !event.pursuitBurst);
    const bladeWindows=blades
      .map(event=>[event.hit-.055,event.hit+swampStrikeOffsets(event).at(-1)+.14]);
    const scripted = [
      [moments.mineDoorStart, 'gateGrind', .68],
      [moments.mineDoorStart + .43, 'gateGrind', .51],
      [moments.mineDoorStart + .86, 'gateGrind', .48],
      [moments.mineDoorStart + 1.29, 'gateGrind', .45],
      [moments.mineDoorOpen, 'gateStop', .68],
      [moments.fogGateStart, 'gateGrind', .53],
      [moments.fogGateStart + .43, 'gateGrind', .38],
      [moments.fogGateOpen, 'gateStop', .54],
      [moments.fogClears, 'clang', .53],
      ...dodges.map(event => [event.hit, 'guardSmash', event.id === 'guard-side' ? .74 : .88]),
      ...events.filter(event => event.wallFlame).flatMap(({start,hit,wallFlame}) => [
        [start-.36, 'flameApproach', .58], [hit, 'flameBurst', .90],
        [wallFlame.burn, 'guardBurnCry', .97],
        [wallFlame.burn+.22, 'clang', .31], [wallFlame.burn+.60, 'ashFall', .48],
      ]),
      ...events.filter(event => event.rolling).flatMap(({rolling,hit}) => [
        [rolling.release, 'hingeSnap', .52], [rolling.rightRelease, 'hingeSnap', .37],
        [rolling.ground, 'wood', .73], [rolling.ground, 'rollRumble', .63],
        [rolling.victim, 'bodyThud', 1], [rolling.victim+.027, 'guardHitCry', .95],
        [rolling.victim+.072, 'guardBreak', .85], [rolling.victim+.38, 'clang', .55], [hit, 'wood', .69],
      ]),
      ...events.filter(event => event.beam).flatMap(({ beam }) => [
        [beam.release, 'hingeSnap', .51],
        [beam.rightRelease, 'hingeSnap', .39],
        [beam.impact, 'wood', .92],
      ]),
      [moments.spikesWarning, 'clang', .28],
      ...moments.mineSpikeBeats.map((at, index) => [at, 'spikeSnap', index === 1 ? .54 : .45]),
      ...moments.mineArrowBeats.map(at => [at, 'arrowSnap', .63]),
      [moments.television, 'television', .47],
      [ringIntro.guk.salute, 'ringApplause', 1.15], [ringIntro.bulldog.salute, 'ringApplause', 1.05],
      [ringIntro.gong, 'ringGong', .94],
      [moments.bloodVeil-.15, 'veilGather', .67], [moments.bloodVeil, 'veilPlunge', 1],
      ...skulls.map(event=>[event.skull.release,'skullCast',.85]),
      ...blades.flatMap(event=>{
        const {start,hit,blade,section}=event;
        const pattern=bladePatterns[blade];
        return [
          [Math.max(start+.02,hit-.24),'bladeReady',section==='chase' ? .72 : .62],
          ...swampStrikeOffsets(event).map((offset,index)=>[
            hit+offset,pattern[index%pattern.length],
            index===0 ? 1.06 : index%4===0 ? .94 : index%2 ? .69 : .81,
          ]),
        ];
      }),
      [pursuitBurst.rise, 'pursuitCharge', .86],
      [pursuitBurst.dive, 'pursuitDive', .92],
      [moments.pyroDrop, 'fall', .71],
      [moments.pyroSplash, 'waterImpact', .98],
      [moments.surfLaunch-.05, 'steam', .91], [moments.surfLaunch+.24, 'splash', .55],
      ...riverCues.filter(event=>event.river==='waterfall').flatMap(({start,hit})=>[
        [start-.18,'waterfallRush',.57],[hit-.26,'waterfallRush',.73],[hit+.15,'waterfallBones',.88],
      ]),
      [moments.flowerLaunch,'bloomLaunch',.82], [moments.flowerDive,'bloomDive',.80],
      [moments.flowerBloom,'bloomCrater',1], [moments.flowerBloom+.14,'bloom',.81],
      [moments.flowerJump,'jump',.81], [moments.flowerCross,'flowerSubmerge',1.18],
      [moments.flowerFlip,'flowerBurst',1.15], [moments.flowerLand,'runnerLand',.89],
      [moments.flowerFlip+.45,'pursuitIgnite',.94],
    ];
    let context, output, music, effects, bladeBus, bladeMusic, capture, sharedEffects;
    let lastStep = -1;
    let lastSection = '';
    let soundedWindow = '';
    let lastTime = 0;
    let active = 0, activeBlades = 0;
    let bladeWindow = false, volume = 1, paused = false;
    let fireBed, fireClip;

    function setFireBed(enabled) {
      if (!context || enabled===Boolean(fireBed)) return;
      const now=context.currentTime;
      if (!enabled) {
        const { source, gain }=fireBed;
        fireBed=undefined;
        gain.gain.setTargetAtTime(0,now,.043);
        source.stop(now+.20);
        return;
      }
      const source=context.createBufferSource(), gain=context.createGain();
      source.buffer=fireClip ??=makeFireBed(context);
      source.loop=true;
      source.connect(gain).connect(effects);
      source.onended=()=>{source.disconnect();gain.disconnect();};
      gain.gain.setValueAtTime(0,now);
      gain.gain.setTargetAtTime(1.13,now,.24);
      source.start(0,track.currentTime%fireClip.duration);
      fireBed={source,gain};
    }

    track.addEventListener('pause',()=>{
      if (track.paused) {
        setFireBed(false);
        setBladeMusic(false);
      }
    });

    function setBladeMusic(enabled) {
      if (!context || enabled===bladeWindow) return;
      bladeWindow=enabled;
      const target=enabled ? .85 : 1;
      const ramp=enabled ? .022 : .065;
      syncVolume(ramp);
      bladeMusic.gain.setTargetAtTime(target,context.currentTime,ramp);
    }

    function syncVolume(ramp = 0) {
      const headroom = bladeWindow ? .78 : 1;
      if (output) {
        const gain = output.gain;
        const now = context.currentTime;
        const target = paused ? 0 : volume * headroom;
        gain.cancelScheduledValues(now);
        if (target && ramp) gain.setTargetAtTime(target, now, ramp);
        else gain.setValueAtTime(target, now);
      }
      if (!context || root.location.protocol === 'file:') setMusicVolume(bladeWindow ? .85 * headroom : 1);
    }

    function setMusicVolume(gain) {
      track.volume = gain * (!context || root.location.protocol === 'file:' ? volume : 1);
    }

    function setVolume(value) {
      volume = value;
      track.muted = value === 0;
      syncVolume();
    }

    function setPaused(value) {
      if (paused === value) return;
      paused = value;
      syncVolume();
    }

    async function unlock() {
      const Audio = root.AudioContext || root.webkitAudioContext;
      if (!Audio) return;
      if (!context) {
        context = campaign?.context ?? new Audio();
        output = context.createGain();
        music = context.createGain();
        bladeMusic = context.createGain();
        effects = context.createGain();
        bladeBus = context.createDynamicsCompressor();
        const bladeLevel = context.createGain();
        music.gain.value = .87;
        effects.gain.value = .24;
        bladeBus.threshold.value = -15;
        bladeBus.knee.value = 11;
        bladeBus.ratio.value = 3.2;
        bladeBus.attack.value = .004;
        bladeBus.release.value = .074;
        bladeLevel.gain.value = .61;
        if (root.location.protocol !== 'file:') {
          track.volume = 1;
          const source = campaign?.trackSource ?? context.createMediaElementSource(track);
          if (campaign?.trackSource) source.disconnect();
          source.connect(music).connect(bladeMusic).connect(output);
        }
        effects.connect(output);
        bladeBus.connect(bladeLevel).connect(output);
        output.gain.value = paused ? 0 : volume;
        output.connect(context.destination);
      }
      if (context.state !== 'running') await context.resume();
      void prepareEffects();
    }

    function prepareEffects() {
      if (sharedEffects) return sharedEffects;
      const decoder = context ?? campaign?.context;
      if (!decoder) return;
      const loadEffect=(name,path,processed=false)=>root.fetch(path).then(response => {
        if (!response.ok) return null;
        return response.arrayBuffer();
      }).then(data => data ? decoder.decodeAudioData(data) : null).then(clip => {
        if (!clip) return;
        clips.set(name,clip);
        if (processed) crushedDuelClips.set(clip,clip);
      }).catch(() => undefined);
      const defeat=loadEffect('life-lost','../assets/life-lost.wav');
      const laugh=loadEffect('drainLaugh','assets/duel-efim-laugh.wav',true);
      const slime=loadEffect('drainMelt','assets/duel-efim-slime.wav',true);
      const announcers=Object.entries(root.Level3DuelVoices ?? {}).map(async ([name,encoded])=>{
        try {
          const bytes=Uint8Array.from(root.atob(encoded),character=>character.charCodeAt(0));
          const clip=await decoder.decodeAudioData(bytes.buffer);
          const voice=name==='fatalityBass' ? crushDuelClip(decoder,clip) : prepareDuelVoice(decoder,clip);
          clips.set(name,voice);
          crushedDuelClips.set(voice,voice);
        } catch {
          // A missing recording leaves the local effects available.
        }
      });
      sharedEffects=Promise.all([defeat,laugh,slime,...announcers]);
      return sharedEffects;
    }

    function play(name, level = 1, duration, pan=0) {
      const flowerAccent=name==='flowerSubmerge' || name==='flowerBurst';
      const sword=name?.startsWith('blade') && name!=='bladeReady';
      const voiceLimit=flowerAccent || name==='boneHit' || name==='boneBounce' ? 8 : name === 'courseTap' ? 6 : 5;
      const scream=name==='fatalityScream';
      if (!context || context.state !== 'running' || (sword ? activeBlades>=8 : active>=voiceLimit)
        || (!scream && !voices[name] && !clips.has(name))) return;
      if (!clips.has(name)) clips.set(name,scream ? makeFatalityScream(context) : makeClip(context,voices[name]));
      const source = context.createBufferSource();
      const gain = context.createGain();
      const clip=clips.get(name);
      if (duelMix && !crushedDuelClips.has(clip)) crushedDuelClips.set(clip,crushDuelClip(context,clip));
      source.buffer = duelMix ? crushedDuelClips.get(clip) : clip;
      gain.gain.value = level;
      const spatial=pan===0 ? undefined : context.createStereoPanner?.();
      const destination=sword ? bladeBus : name==='life-lost' ? output : effects;
      source.connect(gain);
      if (spatial) {
        spatial.pan.value=pan;
        gain.connect(spatial).connect(destination);
      } else gain.connect(destination);
      if (name === 'life-lost' || name === 'veilPlunge' || name==='guardBurnCry' || name==='guardHitCry') {
        const now = context.currentTime;
        const plunge=name==='veilPlunge';
        music.gain.cancelScheduledValues(now);
        music.gain.setTargetAtTime(plunge ? .61 : .67, now, .025);
        music.gain.setTargetAtTime(.87, now + (plunge ? .22 : .40), .095);
      }
      if (flowerAccent) {
        const now=context.currentTime;
        const submerged=name==='flowerSubmerge';
        music.gain.cancelScheduledValues(now);
        music.gain.setTargetAtTime(submerged ? .68 : .81,now,.022);
        music.gain.setTargetAtTime(.87,now+(submerged ? .25 : .08),.09);
      }
      if (sword) activeBlades++;
      else active++;
      source.onended = () => {
        source.disconnect();
        gain.disconnect();
        spatial?.disconnect();
        if (sword) activeBlades--;
        else active--;
      };
      source.start();
      if (duration!==undefined) {
        const end=context.currentTime+duration;
        gain.gain.setValueAtTime(level,end-.006);
        gain.gain.linearRampToValueAtTime(0,end);
        source.stop(end);
      }
    }

    function reset(time) {
      setFireBed(false);
      setBladeMusic(false);
      lastStep = -1;
      lastSection = '';
      soundedWindow = '';
      lastTime = time;
      duelMix=false;
      if (music) {
        music.gain.cancelScheduledValues(context.currentTime);
        music.gain.setValueAtTime(.87, context.currentTime);
      }
    }

    const rearAttack=events.find(event=>event.clubFoe==='rear');

    function step(frame, signals) {
      const scene = frame.section.id;
      duelMix=scene==='efim' || scene==='victory';
      if (frame.knockout?.kind==='soul-drain') {
        const cue=window.Level3Core.boxingDefeatFor(frame);
        const crossed=offset=>lastTime<frame.knockout.at+offset && frame.time>=frame.knockout.at+offset;
        if (crossed(0) && context && music) {
          const now=context.currentTime;
          music.gain.cancelScheduledValues(now);
          music.gain.setTargetAtTime(.23,now,.09);
        }
        if (crossed(cue.rise-.28)) play('drainWake',1.37,undefined,.27);
        if (crossed(cue.cast)) play('drainCast',1.52,undefined,.40);
        if (crossed(cue.catch)) play('drainGrip',1.51);
        for (const [index,at] of [cue.catch+.11,...cue.ages].entries()) {
          if (crossed(at)) play('drainSiphon',1.22+index*.17,undefined,-.17);
        }
        if (crossed(cue.ages[2]+.12) || crossed(cue.release+.18)) play('drainDrip',1.24,undefined,-.24);
        if (crossed(cue.release)) play('drainRelease',1.29);
        if (crossed(cue.landAt)) play('drainMelt',1.95,undefined,-.15);
        if (crossed(cue.laugh)) play('drainLaugh',1.94,undefined,.34);
        if (crossed(cue.bloodAt)) play('veilPlunge',.54);
        lastTime=frame.time;
        return;
      }
      const {laserCues,laserFatality}=duelVolley;
      const lasering=laserFatality(frame);
      if (lasering) {
        const crossed=at=>lastTime<at && frame.time>=at;
        const hasBass=clips.has('fatalityBass');
        if (crossed(laserCues.start)) {
          if (hasBass) play('fatalityBass',.92);
          else play('fatalityVoice',1.14);
          if (context && music) {
            const now=context.currentTime;
            music.gain.cancelScheduledValues(now);
            music.gain.setTargetAtTime(.57,now,.035);
            music.gain.setTargetAtTime(.87,now+4.58,.22);
          }
        }
        if (!hasBass) for (const [index,at] of laserCues.notes.entries()) {
          if (crossed(at)) play('fatalityNote'+(index+1),.98);
        }
        if (crossed(laserCues.head-laserCues.eyeLead) || crossed(laserCues.body-laserCues.eyeLead)) play('fatalityIgnite',.84);
        if (crossed(laserCues.head)) {
          const duration=laserCues.headBurst-frame.time;
          if (duration>.012) {
            if (context && music) music.gain.setTargetAtTime(.32,context.currentTime,.012);
            play('fatalityScream',clips.has('fatalityScream') ? 1.94 : 1.17,duration);
            play('fatalityBeam',.57,duration);
          }
        }
        if (crossed(laserCues.headBurst)) {
          play('fatalityHeadBurst',1.54);
          if (context && music) music.gain.setTargetAtTime(.57,context.currentTime+.065,.06);
        }
        if (crossed(laserCues.body)) {
          const duration=laserCues.bodyBurst-frame.time;
          if (duration>.012) play('fatalityBodyBeam',1.04,duration);
        }
        if (crossed(laserCues.bodyBurst)) play('fatalityBodyBurst',1.23);
        for (const [index,bone] of laserCues.bones.entries()) {
          const land=laserCues.bodyBurst+bone.flight;
          const pan=Math.max(-.92,Math.min(.92,(laserCues.boneOrigin+bone.vx*bone.flight-192)/192));
          if (crossed(land)) play('boneHit',bone.kind==='spine' ? 1.08 : .70+index%4*.11,undefined,pan);
          if (crossed(land+bone.hop)) play('boneBounce',.57+index%3*.13,undefined,pan);
        }
      }
      if (scene==='doberman' && !bulldogVerdict(frame)) {
        const route=clubRoute(frame.time, frame.knockout?.winner==='guk');
        const stride=Math.floor(route.x/12);
        if (frame.knockout?.winner!=='opponent' && route.pace>.16 && stride!==lastStep) {
          play('step', stride%2 ? .59 : .48);
          lastStep=stride;
        }
        if (lastTime<clubMoments.jump && frame.time>=clubMoments.jump) play('dash',.79);
        if (lastTime<clubMoments.land && frame.time>=clubMoments.land) play('runnerLand',.81);
        if (rearAttack) {
          const press=frame.inputs[rearAttack.id] ?? (frame.mode==='watch' ? rearAttack.hit-.31 : Infinity);
          if (Number.isFinite(press)) {
            const hop=clubCounterHop(frame.time,rearAttack.hit,press);
            if (lastTime<hop.takeoff && frame.time>=hop.takeoff) play('jump',.73);
            if (lastTime<hop.land && frame.time>=hop.land) play('runnerLand',.69);
          }
        }
      }
      if (scene==='efim') {
        if(lastTime<duelIntro.land && frame.time>=duelIntro.land) play('matDrop',.81);
        if(lastTime<duelIntro.round && frame.time>=duelIntro.round) play('announcerRound',1.93);
        const roofFall=frame.section.start+.53;
        if(lastTime<roofFall && frame.time>=roofFall) play('rubbleTap',.72);
        if(lastTime<roofFall+.19 && frame.time>=roofFall+.19) play('rubbleTap',.55);
        for(const countAt of duelIntro.count) {
          if(lastTime<countAt && frame.time>=countAt) play('forestCount',.83);
        }
        if(lastTime<duelIntro.fight && frame.time>=duelIntro.fight) play(clips.has('announcerFight') ? 'announcerFight' : 'forestRound',clips.has('announcerFight') ? 1.93 : .93);
        if (lastTime<duelOpening.castAt && frame.time>=duelOpening.castAt) play('skullCast',.88);
        const kickAt=openingKick.hit;
        const launchAt=Math.max(frame.inputs[openingKick.id] ?? (frame.mode==='watch' ? kickAt-.31 : Infinity),kickAt-duelOpening.kickLead);
        if (!frame.knockout && lastTime<launchAt && frame.time>=launchAt) play('jump',.65);
        if (frame.results[openingKick.id]==='success' && lastTime<kickAt+duelOpening.kickLand && frame.time>=kickAt+duelOpening.kickLand) {
          play('runnerLand',.66);
        }
        if (frame.results[openingKick.id]==='skipped') {
          for (const step of duelOpening.stepPlants) {
            if (lastTime<kickAt+step && frame.time>=kickAt+step) play('step',.74);
          }
        }
        const sweepAt=openingSweep.hit;
        const sweepResult=frame.results[openingSweep.id];
        const hopAt=Math.max(frame.inputs[openingSweep.id] ?? (frame.mode==='watch' ? sweepAt-.31 : Infinity),sweepAt-duelOpening.sweepLead);
        if (!frame.knockout && lastTime<hopAt && frame.time>=hopAt) play('jump',.64);
        const landing=sweepAt+(sweepResult==='success' ? duelOpening.sweepLand : duelOpening.sweepFall);
        if (!frame.knockout && sweepResult && lastTime<landing && frame.time>=landing) {
          play(sweepResult==='success' ? 'runnerLand' : 'matDrop',.76);
        }
        if (!frame.knockout) {
          if (lastTime<duelVolley.chargeAt && frame.time>=duelVolley.chargeAt) play('efimCharge',.86);
          for (const [index,eruption] of duelVolley.eruptions.entries()) {
            const release=eruption.hit-duelVolley.ventLead;
            if (lastTime<release && frame.time>=release) play('flameBurst',.82+index*.07);
          }
          const last=duelVolley.eruptions[2];
          const punishJumpAt=duelVolley.punisher.hit-duelVolley.punisherLead;
          if (frame.results[last.id]==='miss' && lastTime<punishJumpAt && frame.time>=punishJumpAt) play('jump',.84);
          const rushAt=Math.max(frame.inputs[last.id] ?? (frame.mode==='watch' ? last.hit-.28 : Infinity),last.hit-duelVolley.shadowKickMotion.lead);
          if (lastTime<rushAt && frame.time>=rushAt) play('dash',.79);
          const wallAt=last.hit+duelVolley.shadowKickMotion.wall;
          if (frame.results[last.id]==='success' && lastTime<wallAt && frame.time>=wallAt) play('matDrop',.94);
          const {spinKick,duelFinisher}=duelVolley;
          const spinAt=Math.max(frame.inputs[spinKick.id] ?? (frame.mode==='watch' && frame.results[spinKick.afterDefense]==='success' ? spinKick.hit-.28 : Infinity),spinKick.hit-.24);
          if (lastTime<spinAt && frame.time>=spinAt) play('swing',.88);
          if (lastTime<duelFinisher.start && frame.time>=duelFinisher.start) {
            play(clips.has('announcerFinish') ? 'announcerFinish' : 'forestRound',clips.has('announcerFinish') ? 1.93 : .96);
          }
        }
      }
      setFireBed(scene==='fire' && !track.paused && frame.phase==='running' && frame.hearts>0);
      const swordsActive=scene==='rot' || scene==='platform' || scene==='chase';
      setBladeMusic(swordsActive && frame.hearts>0 && !track.paused
        && bladeWindows.some(([from,to])=>frame.time>=from && frame.time<to));
      if (scene !== lastSection) {
        lastSection = scene;
        if (scene!=='victory' || !lasering) play(entrySound[scene], .56);
      }
      const inRunner = !['intro', 'bulldog', 'doberman', 'efim', 'victory'].includes(scene);
      const entrance = scene === 'mine' && frame.time < moments.mineRunFull
        ? mineEntrance(frame.time) : null;
      const passage = scene === 'guard' ? fogTraversal(frame.time) : null;
      const stepTime = entrance?.travelTime ?? passage?.travelTime ?? frame.time;
      const currentRiver=riverCues.find(move=>move.section===scene);
      const riverPress=currentRiver && (frame.inputs[currentRiver.id] ?? (frame.mode==='watch' ? riverWatchInput(currentRiver) : Infinity));
      const riverLaunch=currentRiver && riverTakeoff(currentRiver,riverPress);
      const onRaft=scene==='water' || currentRiver?.river==='waterfall' && frame.time<currentRiver.hit;
      const riverAir=currentRiver && frame.time<currentRiver.landAt && (frame.time>=riverLaunch
        || currentRiver.river==='waterfall' && frame.time>=currentRiver.hit);
      const ledgePress=ledge && (frame.inputs[ledge.id] ?? (frame.mode==='watch' ? ledge.hit-.24 : Infinity));
      const ledgeRide=scene===ledge?.section && Number.isFinite(ledgePress) ? swampDeck(frame.time,ledge,ledgePress) : null;
      const stride = Math.floor(stepTime * (onRaft ? 3.2 : 4.1));
      const down = frame.hearts === 0 || !inRunner || frame.phase !== 'running' || entrance?.pace === 0
        || frame.time < (frame.recovery?.until ?? -Infinity);
      const overAbyss=scene==='fire' && frame.time>=moments.bloodAbyss;
      const inFlower=scene==='platform' && frame.time>=moments.flowerJump && frame.time<=moments.flowerLand;
      const stepPose=frame.checker ?? (scene==='turn' ? stepRoute(frame.time,slabs,frame.inputs,frame.results,frame.mode==='watch') : null);
      const wallArrival=(scene==='chase' || scene==='wall') && frame.time>=moments.wallBreak && frame.time<moments.wallLand+.10;
      if (signals.some(signal=>signal.type==='land')) lastStep=stride;
      if (!down && !overAbyss && !inFlower && !wallArrival && !riverAir && !ledgeRide?.air && !stepPose?.airborne && !stepPose?.falling && !stepPose?.returning
        && frame.jumpPower<.05 && stride !== lastStep) {
        lastStep = stride;
        play(onRaft ? 'splash' : 'step', (stride % 2 ? .33 : .41) * (.55 + .45 * (passage?.pace ?? 1)));
      }
      const event = frame.event;
      if (event && event.id !== soundedWindow && frame.time >= event.start - .09 && frame.time < event.hit) {
        soundedWindow = event.id;
        if (event.action === 'box') {
          if (!event.defenseOnly && !event.afterDefense && event.missResult!=='skipped' && !event.punishFailed && !event.requiresSuccess) play('swing', .69);
        }
        else if (!event.skull && !event.platform && !event.river && !event.blade && !event.trench && !event.quickDodge && !event.breach && event.action !== 'run-under' && modePerformsTap(frame)) play(event.action === 'dash' ? 'dash' : 'jump', .83);
        else if (obstacles[event.id]) play(obstacles[event.id], .34);
      }
      if (lastTime<moments.wallBreak && frame.time>=moments.wallBreak) {
        play('pursuitImpact', 1.05);
        play('wall', .84);
      }
      const verdict = bulldogVerdict(frame);
      if (verdict && lastTime < verdict.raised && frame.time >= verdict.raised) play('bell', .70);
      if (lastTime<moments.wallLand && frame.time>=moments.wallLand && !frame.recovery?.fatal) {
        play(frame.results.wall==='miss' ? 'bodyThud' : 'runnerLand',.89);
      }
      if (frame.hearts > 0) {
        for (const [at, sound, volume] of scripted) if (at > lastTime && at <= frame.time) play(sound, volume);
        if ((scene==='platform' || scene==='chase') && frame.time<moments.wallBreak
          && frame.time>moments.flowerFlip+.24) {
          const before=Math.floor(swampChaseStride(lastTime));
          const current=Math.floor(swampChaseStride(frame.time));
          if(current!==before && (current%2===0 || frame.event?.blade && Math.abs(frame.time-frame.event.hit)<.32)) {
            play('pursuitStep',current%2 ? .46 : .55);
          }
        }
        if (currentRiver && !down) {
          if (lastTime<riverLaunch && riverLaunch<=frame.time) play('jump',.88);
          if (frame.results[currentRiver.id]==='success' && lastTime<currentRiver.landAt && frame.time>=currentRiver.landAt) {
            play(scene==='water' ? 'splash' : 'runnerLand',.89);
          }
        }
        if (ledgeRide && !down) {
          if (lastTime<ledgeRide.launchAt && ledgeRide.launchAt<=frame.time) play('jump',.88);
          if (lastTime<ledgeRide.landAt && ledgeRide.landAt<=frame.time) play('slabLand',.89);
          if (lastTime<ledgeRide.groundAt && ledgeRide.groundAt<=frame.time) play('runnerLand',.67);
        }
        if (!down) for (const move of evasions) {
          if (move.section!==scene) continue;
          const press=frame.inputs[move.id] ?? (frame.mode==='watch' ? move.hit-.19 : Infinity);
          if (!Number.isFinite(press)) continue;
          const {launchAt,landAt}=swampEvadeTiming(move,press);
          const boosted=swampEvadeLead(move,press,events,frame.inputs,frame.mode==='watch')?.height>0;
          if (lastTime<launchAt && frame.time>=launchAt) play(boosted ? 'airStep' : move.side ? 'dash' : 'jump',.85);
          if ((!move.side || move.hopUntil || boosted) && lastTime<landAt && frame.time>=landAt) {
            const follow=evasions.find(event=>event.airFrom===move.id);
            const continues=follow && (frame.inputs[follow.id] ?? (frame.mode==='watch' ? follow.hit-.19 : Infinity))<landAt;
            if (!continues && !move.breach) play('runnerLand',move.trench ? .94 : .65);
          }
        }
        if (stepPose) {
          if (!down && lastTime<stepPose.launchAt && stepPose.launchAt<=frame.time) play('jump',.86);
          if (!down && frame.time-stepPose.landAge>lastTime+.00001) play(stepPose.footing ? 'slabLand' : 'runnerLand',.92);
          if (stepPose.falling && frame.time-stepPose.fallAge>lastTime+.00001) play('fall',.63);
        }
        if (scene==='fire') {
          const route=frame.fire ?? skullRoute(frame.time,skulls,frame.inputs,frame.results,frame.mode==='watch');
          if (route.falling && frame.time-route.fallAge>lastTime+.00001) play('fall',.73);
          if (lastTime<moments.pyroKick && frame.time>=moments.pyroKick && (frame.results.pyro==='success' || frame.pyroRecovered)) play('bodyThud',1);
          if(!down) {
            const landing=frame.time-route.landAge;
            if(!frame.fire && landing>lastTime+.00001) play('skullLand',.94);
            if(route.onDeck && lastTime<landing+.046 && landing+.046<=frame.time) play('step',.51);
            if((!frame.fire || route.finishing) && lastTime<route.launchAt && route.launchAt<=frame.time) play('jump',.86);
          }
          for (const skull of skulls) {
            const contact=frame.fire && frame.last?.event===skull ? frame.last.at : -Infinity;
            const burstAt=Math.max(skull.end,contact);
            if(lastTime<burstAt && frame.time>=burstAt && frame.results[skull.id]==='miss') play('flameBurst',.88);
          }
        }
        for (const move of dodges) {
          if (move.section !== scene) continue;
          const dashTap = frame.inputs?.[move.id];
          if (dashTap === undefined && frame.mode !== 'watch') continue;
          const { pressAt, returnAt } = guardDash(frame.time, move.hit, dashTap);
          if (frame.mode === 'watch' && lastTime < pressAt && frame.time >= pressAt) play('dash', .77);
          if (lastTime < returnAt && frame.time >= returnAt) play('dashBack', .74);
        }
      }
      if (event?.response === 'prop' && !frame.knockout && lastTime < event.hit-.40 && frame.time >= event.hit-.40) play('clubChair', .77);
      const streetHit=frame.last;
      if (streetHit?.event.clubFoe && streetHit.result==='success'
          && lastTime<streetHit.at+.40 && frame.time>=streetHit.at+.40) play('matDrop',.80);
      if (event?.response === 'parry' && (frame.mode === 'watch' || frame.inputs[event.id] !== undefined)
          && lastTime < event.hit - .061 && frame.time >= event.hit - .061) play('gloveParry', .86);
      if (frame.knockout && frame.knockout.event.section === scene) {
        const lost=frame.knockout.winner==='opponent';
        const fallStart = frame.knockout.at + .048;
        const floorAt = scene === 'bulldog'
          ? frame.knockout.at + bulldogFall.delay + bulldogFall.duration*bulldogFall.contact
          : lost ? frame.knockout.at+boxingDefeat.landAt
            : fallStart + Math.min(.65, Math.max(.22, (frame.section.end - fallStart) * .73)) * .90;
        const crashed = scene === 'doberman' && frame.knockout.winner === 'guk';
        if (crashed && lastTime < frame.knockout.at+clubMoments.tvImpact && frame.time >= frame.knockout.at+clubMoments.tvImpact) play('tvBurst', 1.1);
        if (crashed && lastTime < frame.knockout.at+clubMoments.tvBlast && frame.time >= frame.knockout.at+clubMoments.tvBlast) play('tvBlast', 1.2);
        if (crashed && lastTime < frame.knockout.at+clubMoments.floorBreak && frame.time >= frame.knockout.at+clubMoments.floorBreak) play('floorGive', .93);
        if (crashed && lastTime < clubMoments.drop && frame.time >= clubMoments.drop) play('jump', .72);
        const matAt = crashed ? frame.knockout.at + clubMoments.tvLanding : floorAt;
        if (lastTime < matAt && frame.time >= matAt) play('matDrop', 1);
        const bloodAt=frame.knockout.at+boxingDefeat.bloodAt;
        if (lost && lastTime<bloodAt && frame.time>=bloodAt) play('veilPlunge',.54);
      }
      lastTime = frame.time;
      for (const signal of signals) {
        if (signal.type === 'tap' && frame.fire && signal.event.skull) {
          play('jump', .86);
        } else if (signal.type === 'tap' && signal.event.action !== 'box' && !signal.event.skull && !signal.event.platform
          && !signal.event.river && !signal.event.blade && !signal.event.trench && !signal.event.breach) {
          play(signal.event.action === 'dash' ? 'dash' : 'jump', .91);
        } else if (signal.type === 'jump') {
          play('jump', .81);
        } else if (signal.type === 'land') {
          play(scene==='water' ? 'splash' : 'runnerLand',.90);
        } else if (signal.type === 'fire-return') {
          play('skullLand', .94);
        } else if (signal.type === 'reward') {
          play('reward', .70);
        } else if (signal.type === 'exchange') {
          const move = signal.event;
          if (frame.fire && move.skull && signal.result === 'success') play('skullLand', .94);
          const feedback = bulldogFeedback(signal);
          if (feedback) {
            const knockout = frame.knockout?.event === move;
            const sound = knockout ? 'ko' : !feedback.damage ? 'ringDodge'
              : feedback.kind === 'body' ? 'boxBody' : feedback.kind === 'uppercut' ? 'boxUpper' : 'boxJaw';
            play(sound, .98);
            if (feedback.damage && feedback.kind!=='body') play('wetImpact',knockout ? .89 : .48);
            play('ringCrowd', knockout ? 1.28 : feedback.damage ? 1 : .76);
          } else if (move.response==='skull-duck') {
            if (signal.result==='success') play('ringDodge',.73);
            else {
              play('flameBurst',.88);
              play(frame.knockout?.event===move ? 'ko' : 'hit',.83);
            }
          } else if (move.response==='sweep-hop') {
            play(signal.result==='success' ? 'ringDodge' : frame.knockout?.event===move ? 'ko' : 'boxBody',.81);
          } else if (isBoxing(move.section)) {
            if (move===duelVolley.duelFinisher && lasering) continue;
            const type = signal.result === 'miss' ? move.attack : move.counter;
            if (signal.result==='success' && (move.response==='duel-parry' || move.response==='duel-jab')) play('boxBody', .64);
            else if (signal.result === 'evaded' || (move.defenseOnly && signal.result === 'success')) play('swing', .88);
            else if (move.response==='throw' && signal.result==='success') play('swing',.91);
            else if (frame.knockout?.event === move) play('ko', .94);
            else if (type === 'body' || type === 'air-kick' || type === 'shadow-kick') play('boxBody', .94);
            else if (type === 'uppercut' || type==='heel') play('boxUpper',.91);
            else play('hit', .94);
            if (move.response!=='split-punch' && (signal.result==='miss' || signal.result==='success' && !move.defenseOnly && move.response!=='throw')) {
              play('wetImpact',frame.knockout?.event===move ? .86 : .43);
            }
          }
          else if (signal.result === 'miss') {
            if (move.optional) continue;
            if (clips.has('life-lost')) play('life-lost', .66);
            else play('fall', .88);
          }
          else if (!move.skull && !move.river && !move.platform && !move.blade && !move.trench && !move.quickDodge && !move.beam && !move.spikes && !move.breach && move.jumpClearance === undefined) play(obstacles[move.id] || (move.action === 'dash' ? 'swing' : 'step'), .46);
        }
      }
    }

    function getCaptureTrack() {
      if (!context) return null;
      if (!capture) {
        capture = context.createMediaStreamDestination();
        output.connect(capture);
      }
      return capture.stream.getAudioTracks()[0];
    }

    return { unlock, prepareEffects, play, reset, step, getCaptureTrack, setVolume, setPaused, setMusicVolume };
  }

  function modePerformsTap(frame) {
    return frame.mode === 'watch' && frame.outcome !== 'miss';
  }

  root.Level3Audio = { create };
})(globalThis);
