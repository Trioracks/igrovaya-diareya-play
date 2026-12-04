(function (root) {
  'use strict';

  // Voices use a short chip envelope plus a low bit-depth noise layer for contact.
  const voices = {
    step: [ ['noise', 115, 64, .07, .27], ['triangle', 132, 71, .055, .23] ],
    splash: [ ['noise', 980, 380, .18, .32], ['triangle', 220, 95, .19, .23] ],
    jump: [ ['square', 163, 428, .15, .41], ['triangle', 330, 700, .10, .25, .043] ],
    dash: [ ['noise', 350, 2400, .13, .33], ['triangle', 185, 390, .11, .26] ],
    swing: [ ['noise', 650, 3100, .12, .38], ['triangle', 198, 104, .12, .22] ],
    wood: [ ['noise', 340, 80, .16, .55], ['triangle', 126, 62, .18, .52] ],
    clang: [ ['square', 570, 510, .24, .20], ['triangle', 1150, 960, .23, .32], ['noise', 2500, 740, .12, .25] ],
    stone: [ ['noise', 880, 78, .35, .50], ['triangle', 102, 39, .25, .48] ],
    television: [ ['noise', 2360, 920, .12, .28], ['square', 390, 520, .09, .27, .04] ],
    flame: [ ['noise', 1270, 300, .24, .40], ['triangle', 150, 100, .19, .28] ],
    hit: [ ['noise', 3400, 520, .10, .66], ['triangle', 142, 60, .15, .68] ],
    hurt: [ ['square', 165, 80, .17, .30], ['noise', 1200, 220, .16, .53], ['triangle', 120, 50, .26, .26] ],
    ko: [ ['noise', 1900, 180, .25, .59], ['triangle', 112, 42, .32, .67], ['triangle', 72, 39, .22, .39, .23] ],
    wall: [ ['noise', 2200, 160, .44, .54], ['triangle', 112, 35, .35, .52], ['noise', 990, 490, .21, .29, .20] ],
    bloom: [ ['noise', 810, 250, .36, .34], ['triangle', 407, 186, .40, .31] ],
    bell: [ ['triangle', 866, 846, .54, .39], ['triangle', 1314, 1293, .40, .27], ['triangle', 873, 864, .24, .25, .10] ],
    reward: [ ['square', 395, 400, .09, .27], ['square', 528, 531, .11, .30, .067], ['triangle', 790, 820, .19, .38, .13] ],
    victory: [ ['square', 262, 262, .11, .23], ['square', 330, 330, .11, .23, .10],
      ['square', 392, 392, .11, .23, .20], ['triangle', 524, 525, .45, .55, .30] ],
    fall: [ ['noise', 780, 110, .40, .40], ['triangle', 140, 42, .51, .42] ],
  };

  const entrySound = { guard: 'clang', turn: 'step', fire: 'flame', rock: 'stone',
    platform: 'stone', chase: 'bloom', intro: 'bell', bulldog: 'bell',
    doberman: 'bell', efim: 'bell', victory: 'victory' };
  const obstacles = { 'mine-log': 'wood', 'mine-spikes': 'clang', 'guard-hammer': 'clang', 'guard-sweep': 'clang',
    'guard-spear': 'clang', 'guard-arm': 'wood', flame: 'flame', rock: 'splash', gap: 'stone' };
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

  function create(track, moments) {
    const clips = new Map();
    const scripted = [
      [moments.spikesWarning, 'clang', .28], [moments.television, 'television', .47],
      [moments.surfLaunch, 'wood', .67], [moments.surfLaunch + .27, 'splash', .74],
      [moments.flowerBloom, 'bloom', .78], [moments.wallBreak, 'wall', .96],
    ];
    let context, output, effects, capture;
    let lastStep = -1;
    let lastSection = '';
    let soundedWindow = '';
    let lastTime = 0;
    let active = 0;

    async function unlock() {
      const Audio = root.AudioContext || root.webkitAudioContext;
      if (!Audio) return;
      if (!context) {
        context = new Audio();
        output = context.createGain();
        const music = context.createGain();
        effects = context.createGain();
        music.gain.value = .87;
        effects.gain.value = .24;
        if (root.location.protocol !== 'file:') context.createMediaElementSource(track).connect(music).connect(output);
        effects.connect(output);
        output.connect(context.destination);
      }
      if (context.state !== 'running') await context.resume();
    }

    function play(name, level = 1) {
      if (!context || context.state !== 'running' || active >= 5 || !voices[name]) return;
      if (!clips.has(name)) clips.set(name, makeClip(context, voices[name]));
      const source = context.createBufferSource();
      const gain = context.createGain();
      source.buffer = clips.get(name);
      gain.gain.value = level;
      source.connect(gain).connect(effects);
      active++;
      source.onended = () => { source.disconnect(); gain.disconnect(); active--; };
      source.start();
    }

    function reset(time) {
      lastStep = -1;
      lastSection = '';
      soundedWindow = '';
      lastTime = time;
    }

    function step(frame, signals) {
      const scene = frame.section.id;
      if (scene !== lastSection) {
        lastSection = scene;
        play(entrySound[scene], .56);
      }
      const inRunner = !['intro', 'bulldog', 'doberman', 'efim', 'victory'].includes(scene);
      const stride = Math.floor(frame.time * (scene === 'water' ? 3.2 : 4.1));
      const down = frame.hearts === 0 || !inRunner || frame.phase !== 'running';
      if (!down && stride !== lastStep) {
        lastStep = stride;
        play(scene === 'water' ? 'splash' : 'step', stride % 2 ? .33 : .41);
      }
      const event = frame.event;
      if (event && event.id !== soundedWindow && frame.time >= event.start - .09 && frame.time < event.hit) {
        soundedWindow = event.id;
        if (event.action === 'box') play('swing', .69);
        else if (modePerformsTap(frame)) play(event.action === 'dash' ? 'dash' : 'jump', .72);
        else if (obstacles[event.id]) play(obstacles[event.id], .34);
      }
      if (frame.hearts > 0) {
        for (const [at, sound, volume] of scripted) if (at > lastTime && at <= frame.time) play(sound, volume);
      }
      lastTime = frame.time;
      for (const signal of signals) {
        if (signal.type === 'tap' && signal.event.action !== 'box') {
          play(signal.event.action === 'dash' ? 'dash' : 'jump', .77);
        } else if (signal.type === 'reward') {
          play('reward', .70);
        } else if (signal.type === 'exchange') {
          const move = signal.event;
          if (isBoxing(move.section)) play(move.final ? 'ko' : 'hit', signal.result === 'miss' ? .85 : .73);
          else if (signal.result === 'miss') play('hurt', .96);
          else play(obstacles[move.id] || (move.action === 'dash' ? 'swing' : 'step'), .46);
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

    return { unlock, play, reset, step, getCaptureTrack };
  }

  function modePerformsTap(frame) {
    return frame.mode === 'watch' && frame.outcome !== 'miss';
  }

  root.Level3Audio = { create };
})(globalThis);
