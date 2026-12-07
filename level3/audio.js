(function (root) {
  'use strict';

  // Voices use a short chip envelope plus a low bit-depth noise layer for contact.
  const voices = {
    step: [ ['noise', 115, 64, .07, .27], ['triangle', 132, 71, .055, .23] ],
    splash: [ ['noise', 980, 380, .18, .32], ['triangle', 220, 95, .19, .23] ],
    jump: [ ['square', 163, 428, .15, .41], ['triangle', 330, 700, .10, .25, .043] ],
    dash: [ ['noise', 350, 2400, .13, .33], ['triangle', 185, 390, .11, .26] ],
    dashBack: [ ['noise', 440, 2650, .10, .34], ['triangle', 245, 492, .083, .26], ['noise', 1180, 360, .06, .16, .055] ],
    swing: [ ['noise', 650, 3100, .12, .38], ['triangle', 198, 104, .12, .22] ],
    wood: [ ['noise', 340, 80, .16, .55], ['triangle', 126, 62, .18, .52] ],
    hingeSnap: [ ['noise', 3860, 340, .095, .48], ['square', 680, 247, .12, .17] ],
    spikeSnap: [ ['noise', 2820, 720, .080, .33], ['triangle', 485, 182, .09, .26] ],
    flameApproach: [ ['noise', 430, 1850, .45, .26], ['triangle', 84, 193, .39, .24] ],
    ashFall: [ ['noise', 2010, 410, .27, .33], ['noise', 960, 270, .16, .19, .095] ],
    flameBurst: [ ['noise', 3050, 360, .26, .55], ['triangle', 119, 56, .20, .52] ],
    arrowSnap: [ ['noise', 2680, 780, .102, .44], ['triangle', 510, 155, .083, .34] ],
    gateGrind: [ ['noise', 2280, 460, .46, .42], ['triangle', 126, 62, .40, .37], ['square', 388, 232, .13, .11, .13] ],
    gateStop: [ ['noise', 1800, 260, .29, .41], ['triangle', 171, 53, .33, .38], ['square', 240, 104, .12, .17] ],
    guardBreak: [ ['triangle', 119, 41, .18, .49], ['noise', 2880, 170, .22, .51],
      ['square', 453, 175, .073, .16], ['noise', 620, 150, .19, .23, .052] ],
    rollRumble: [ ['noise', 280, 91, .69, .35], ['triangle', 114, 55, .51, .28],
      ['noise', 1230, 350, .28, .17, .27] ],
    guardSmash: [ ['triangle', 146, 44, .23, .62], ['noise', 2300, 115, .23, .49],
      ['square', 432, 166, .11, .13], ['noise', 780, 260, .22, .21, .075] ],
    clang: [ ['square', 570, 510, .24, .20], ['triangle', 1150, 960, .23, .32], ['noise', 2500, 740, .12, .25] ],
    stone: [ ['noise', 880, 78, .35, .50], ['triangle', 102, 39, .25, .48] ],
    television: [ ['noise', 2360, 920, .12, .28], ['square', 390, 520, .09, .27, .04] ],
    flame: [ ['noise', 1270, 300, .24, .40], ['triangle', 150, 100, .19, .28] ],
    hit: [ ['noise', 3400, 520, .10, .66], ['triangle', 142, 60, .15, .68] ],
    ko: [ ['noise', 1900, 180, .25, .59], ['triangle', 112, 42, .32, .67], ['triangle', 72, 39, .22, .39, .23] ],
    wall: [ ['noise', 2200, 160, .44, .54], ['triangle', 112, 35, .35, .52], ['noise', 990, 490, .21, .29, .20] ],
    bloom: [ ['noise', 810, 250, .36, .34], ['triangle', 407, 186, .40, .31] ],
    bell: [ ['triangle', 866, 846, .54, .39], ['triangle', 1314, 1293, .40, .27], ['triangle', 873, 864, .24, .25, .10] ],
    reward: [ ['square', 395, 400, .09, .27], ['square', 528, 531, .11, .30, .067], ['triangle', 790, 820, .19, .38, .13] ],
    victory: [ ['square', 262, 262, .11, .23], ['square', 330, 330, .11, .23, .10],
      ['square', 392, 392, .11, .23, .20], ['triangle', 524, 525, .45, .55, .30] ],
    fall: [ ['noise', 780, 110, .40, .40], ['triangle', 140, 42, .51, .42] ],
  };

  const entrySound = { turn: 'step', fire: 'flame', rock: 'stone',
    platform: 'stone', chase: 'bloom', intro: 'bell', bulldog: 'bell',
    doberman: 'bell', efim: 'bell', victory: 'victory' };
  const obstacles = { flame: 'flame', rock: 'splash', gap: 'stone' };
  const isBoxing = id => id === 'bulldog' || id === 'doberman' || id === 'efim';

  function makeClip(context, parts) {
    const sampleRate = 24000;
    const seconds = Math.max(...parts.map(([, , , duration, , offset = 0]) => duration + offset));
    const clip = context.createBuffer(1, Math.ceil(seconds * sampleRate), sampleRate);
    const samples = clip.getChannelData(0);
    let random = 419931;

    for (const [wave, from, to, duration, level, offset = 0] of parts) {
      const start = Math.round(offset * sampleRate);
      const frames = Math.floor(duration * sampleRate);
      let phase = 0;
      let value = 0;
      for (let frame = 0; frame < frames; frame++) {
        const progress = frame / frames;
        phase = (phase + (from + (to - from) * progress) / sampleRate) % 1;
        if (wave === 'noise') {
          const hold = Math.max(2, Math.floor(sampleRate / Math.max(68, from + (to - from) * progress)));
          if (frame % hold === 0) {
            random = (Math.imul(random, 1664525) + 1013904223) >>> 0;
            value = (random >>> 27) / 16 - 1;
          }
        } else if (wave === 'square') value = phase < .32 ? 1 : -.77;
        else value = Math.round((1 - 4 * Math.abs(phase - .5)) * 14) / 14;
        const envelope = Math.min(1, frame / 64) * (1 - progress) ** 2;
        samples[start + frame] += value * envelope * level;
      }
    }
    return clip;
  }

  function create(track, { moments, events, mineEntrance, fogTraversal, guardDash }) {
    const clips = new Map();
    const dodges = events.filter(event => event.quickDodge);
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
        [wallFlame.burn+.22, 'clang', .31], [wallFlame.burn+.60, 'ashFall', .48],
      ]),
      ...events.filter(event => event.rolling).flatMap(({rolling,hit}) => [
        [rolling.release, 'hingeSnap', .52], [rolling.rightRelease, 'hingeSnap', .37],
        [rolling.ground, 'wood', .73], [rolling.ground, 'rollRumble', .63],
        [rolling.victim, 'guardBreak', .95], [hit, 'wood', .69],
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
      [moments.surfLaunch, 'wood', .67], [moments.surfLaunch + .27, 'splash', .74],
      [moments.flowerBloom, 'bloom', .78], [moments.wallBreak, 'wall', .96],
    ];
    let context, output, music, effects, capture, sharedEffects;
    let lastStep = -1;
    let lastSection = '';
    let soundedWindow = '';
    let lastTime = 0;
    let active = 0;

    function prepare(decoder) {
      const OfflineContext = root.OfflineAudioContext || root.webkitOfflineAudioContext;
      if (!decoder && (!OfflineContext || root.location.protocol === 'file:')) return;
      sharedEffects ??= root.fetch('../assets/life-lost.wav').then(response => {
        if (!response.ok) throw new Error('Unable to load life-lost.wav');
        return response.arrayBuffer();
      }).then(data => (decoder ?? new OfflineContext(1, 1, 44100)).decodeAudioData(data)).then(clip => {
        clips.set('life-lost', clip);
      }).catch(error => {
        if (root.location.protocol !== 'file:') throw error;
      });
      return sharedEffects;
    }

    async function unlock() {
      const Audio = root.AudioContext || root.webkitAudioContext;
      if (!Audio) return;
      if (!context) {
        context = new Audio();
        output = context.createGain();
        music = context.createGain();
        effects = context.createGain();
        music.gain.value = .87;
        effects.gain.value = .24;
        if (root.location.protocol !== 'file:') context.createMediaElementSource(track).connect(music).connect(output);
        effects.connect(output);
        output.connect(context.destination);
      }
      if (context.state !== 'running') await context.resume();
      await prepare(context);
    }

    function play(name, level = 1) {
      if (!context || context.state !== 'running' || active >= 5 || (!voices[name] && !clips.has(name))) return;
      if (!clips.has(name)) clips.set(name, makeClip(context, voices[name]));
      const source = context.createBufferSource();
      const gain = context.createGain();
      source.buffer = clips.get(name);
      gain.gain.value = level;
      source.connect(gain).connect(name === 'life-lost' ? output : effects);
      if (name === 'life-lost') {
        const now = context.currentTime;
        music.gain.cancelScheduledValues(now);
        music.gain.setTargetAtTime(.67, now, .025);
        music.gain.setTargetAtTime(.87, now + .40, .095);
      }
      active++;
      source.onended = () => { source.disconnect(); gain.disconnect(); active--; };
      source.start();
    }

    function reset(time) {
      lastStep = -1;
      lastSection = '';
      soundedWindow = '';
      lastTime = time;
      if (music) {
        music.gain.cancelScheduledValues(context.currentTime);
        music.gain.setValueAtTime(.87, context.currentTime);
      }
    }

    function step(frame, signals) {
      const scene = frame.section.id;
      if (scene !== lastSection) {
        lastSection = scene;
        play(entrySound[scene], .56);
      }
      const inRunner = !['intro', 'bulldog', 'doberman', 'efim', 'victory'].includes(scene);
      const entrance = scene === 'mine' && frame.time < moments.mineRunFull
        ? mineEntrance(frame.time) : null;
      const passage = scene === 'guard' ? fogTraversal(frame.time) : null;
      const stepTime = entrance?.travelTime ?? passage?.travelTime ?? frame.time;
      const stride = Math.floor(stepTime * (scene === 'water' ? 3.2 : 4.1));
      const down = frame.hearts === 0 || !inRunner || frame.phase !== 'running' || entrance?.pace === 0
        || frame.time < (frame.recovery?.until ?? -Infinity);
      if (!down && stride !== lastStep) {
        lastStep = stride;
        play(scene === 'water' ? 'splash' : 'step', (stride % 2 ? .33 : .41) * (.55 + .45 * (passage?.pace ?? 1)));
      }
      const event = frame.event;
      if (event && event.id !== soundedWindow && frame.time >= event.start - .09 && frame.time < event.hit) {
        soundedWindow = event.id;
        if (event.action === 'box') play('swing', .69);
        else if (!event.quickDodge && event.action !== 'run-under' && modePerformsTap(frame)) play(event.action === 'dash' ? 'dash' : 'jump', .72);
        else if (obstacles[event.id]) play(obstacles[event.id], .34);
      }
      if (frame.hearts > 0) {
        for (const [at, sound, volume] of scripted) if (at > lastTime && at <= frame.time) play(sound, volume);
        for (const move of dodges) {
          if (move.section !== scene) continue;
          const dashTap = frame.inputs?.[move.id];
          if (dashTap === undefined && frame.mode !== 'watch') continue;
          const { pressAt, returnAt } = guardDash(frame.time, move.hit, dashTap);
          if (frame.mode === 'watch' && lastTime < pressAt && frame.time >= pressAt) play('dash', .77);
          if (lastTime < returnAt && frame.time >= returnAt) play('dashBack', .74);
        }
      }
      lastTime = frame.time;
      for (const signal of signals) {
        if (signal.type === 'tap' && signal.event.action !== 'box') {
          play(signal.event.action === 'dash' ? 'dash' : 'jump', .77);
        } else if (signal.type === 'jump') {
          play('jump', .60);
        } else if (signal.type === 'reward') {
          play('reward', .70);
        } else if (signal.type === 'exchange') {
          const move = signal.event;
          if (isBoxing(move.section)) play(move.final ? 'ko' : 'hit', signal.result === 'miss' ? .85 : .73);
          else if (signal.result === 'miss') {
            if (clips.has('life-lost')) play('life-lost', .66);
            else play('fall', .88);
          }
          else if (!move.quickDodge && !move.beam && !move.spikes && move.jumpClearance === undefined) play(obstacles[move.id] || (move.action === 'dash' ? 'swing' : 'step'), .46);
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

    return { prepare, unlock, play, reset, step, getCaptureTrack };
  }

  function modePerformsTap(frame) {
    return frame.mode === 'watch' && frame.outcome !== 'miss';
  }

  root.Level3Audio = { create };
})(globalThis);
