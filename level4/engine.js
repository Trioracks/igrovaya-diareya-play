(() => {
  function trainLoop(context) {
    const seconds = 2.8;
    const rate = 12000;
    const buffer = context.createBuffer(1, Math.round(rate * seconds), rate);
    const samples = buffer.getChannelData(0);
    const joints = [.06, .19, .45, .58, .85, .98, 1.25, 1.38, 1.65, 1.78, 2.05, 2.18, 2.45, 2.58];
    let seed = 41;
    let low = 0;
    let middle = 0;
    let hit = -1;
    const tau = Math.PI * 2;
    for (let i = 0; i < samples.length; i++) {
      const time = i / rate;
      if (hit + 1 < joints.length && time >= joints[hit + 1]) hit++;
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const white = seed / 2147483648 - 1;
      low += (white - low) * .17;
      middle += (white - middle) * .62;
      const axle = time - (joints[hit] ?? (joints.at(-1) - seconds));
      const strike = Math.min(1, axle * 1650) * Math.exp(-axle * 49);
      const thud = Math.sin(tau * (133 * axle - 130 * axle * axle));
      const chip = (axle * 511) % 1 < .29 ? .25 : -.10;
      const rail = (hit % 2 ? .77 : 1) * strike
        * (.36 * thud + chip + .12 * Math.sin(tau * 922 * axle) + .33 * (white - middle));
      const oscillation = .15 * Math.sin(tau * 45 * time) + .09 * Math.sin(tau * 70 * time + .8)
        + .045 * Math.sin(tau * 125 * time + .36);
      const rolling = .51 * low + .17 * (middle - low) + .04 * (white - middle);
      const drag = .032 * Math.sin(tau * 640 * time + .75 * Math.sin(tau * 5 * time));
      const seam = Math.min(1, time * 120, (seconds - time) * 120);
      const sample = Math.tanh((oscillation + rolling + rail + drag) * 1.21) * seam;
      samples[i] = Math.round(sample * 60) / 60;
    }
    return buffer;
  }

  function setupTrains(context, output) {
    const master = context.createGain();
    master.gain.value = 0;
    master.connect(output);
    const buffer = trainLoop(context);
    const voices = [-1, 1].map(side => {
      const loop = context.createBufferSource();
      loop.buffer = buffer;
      loop.loop = true;
      const color = context.createBiquadFilter();
      color.type = 'lowpass';
      color.frequency.value = 240;
      color.Q.value = .63;
      const level = context.createGain();
      level.gain.value = 0;
      const pan = context.createStereoPanner();
      pan.pan.value = side * .85;
      loop.connect(color).connect(level).connect(pan).connect(master);

      const delay = context.createDelay(.26);
      delay.delayTime.value = side < 0 ? .086 : .106;
      const walls = context.createBiquadFilter();
      walls.type = 'lowpass';
      walls.frequency.value = 1580;
      walls.Q.value = .53;
      const feedback = context.createGain();
      feedback.gain.value = .27;
      const wet = context.createGain();
      wet.gain.value = .29;
      const reflection = context.createStereoPanner();
      reflection.pan.value = -side * .26;
      level.connect(delay).connect(walls);
      walls.connect(feedback).connect(delay);
      walls.connect(wet).connect(reflection).connect(master);
      loop.start(0, side > 0 ? .53 : 0);
      return { loop, color, level, pan };
    });
    return { master, voices };
  }

  function create() {
    let graph;
    let trains;
    let muted = false;

    function setup(context) {
      const output = context.createGain();
      output.gain.value = 0;
      const pan = context.createStereoPanner();
      const master = context.createGain();
      master.gain.value = muted ? 0 : 1;
      output.connect(pan).connect(master).connect(context.destination);

      const body = context.createBiquadFilter();
      body.type = 'lowpass';
      body.frequency.value = 460;
      body.Q.value = .55;
      body.connect(output);
      const cylinders = context.createOscillator();
      cylinders.type = 'sawtooth';
      cylinders.frequency.value = 74;
      cylinders.connect(body);
      cylinders.start();

      const crank = context.createOscillator();
      crank.type = 'triangle';
      crank.frequency.value = 37;
      const rumble = context.createGain();
      rumble.gain.value = .32;
      crank.connect(rumble);
      rumble.connect(body);
      crank.start();

      const tape = context.createBuffer(1, context.sampleRate, context.sampleRate);
      const samples = tape.getChannelData(0);
      let seed = 19;
      for (let i = 0; i < samples.length; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        samples[i] = seed / 2147483648 - 1;
      }
      const tires = context.createBufferSource();
      tires.buffer = tape;
      tires.loop = true;
      const tread = context.createBiquadFilter();
      tread.type = 'bandpass';
      tread.frequency.value = 680;
      tread.Q.value = .65;
      const road = context.createGain();
      road.gain.value = .5;
      tires.connect(tread);
      tread.connect(road);
      road.connect(output);
      tires.start();
      return { context, master, output, pan, body, cylinders, crank, tread, road };
    }

    function resume() {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return Promise.resolve(false);
      graph ??= setup(new Context());
      return graph.context.resume().then(() => true);
    }

    function update({ gain, pitch, pan, skid = 0 }) {
      if (!graph) return;
      const { context, output, pan: stereo, body, cylinders, crank, tread, road } = graph;
      const now = context.currentTime;
      output.gain.setTargetAtTime(.64 * gain, now, .045);
      stereo.pan.setTargetAtTime(pan, now, .055);
      cylinders.frequency.setTargetAtTime(pitch, now, .038);
      crank.frequency.setTargetAtTime(pitch / 2, now, .038);
      body.frequency.setTargetAtTime(270 + gain * 380, now, .06);
      tread.frequency.setTargetAtTime(590 + gain * 340 + skid * 670, now, .07);
      road.gain.setTargetAtTime(.5 + skid * .85, now, .055);
    }

    function silence() {
      if (graph) graph.output.gain.setTargetAtTime(0, graph.context.currentTime, .036);
    }

    function setMuted(value) {
      muted = value;
      if (graph) graph.master.gain.value = muted ? 0 : 1;
    }

    function updateTrains(mix, audible) {
      if (!graph) return;
      if (!trains && !mix.some(voice => voice?.gain > .002)) return;
      trains ??= setupTrains(graph.context, graph.master);
      const now = graph.context.currentTime;
      trains.master.gain.setTargetAtTime(audible ? 1 : 0, now, .025);
      for (const [i, voice] of trains.voices.entries()) {
        const setting = audible ? mix[i] : null;
        voice.level.gain.setTargetAtTime((setting?.gain ?? 0) * .94, now, .050);
        if (!setting) continue;
        voice.pan.pan.setTargetAtTime(setting.pan, now, .035);
        voice.loop.playbackRate.setTargetAtTime(setting.pitch, now, .068);
        voice.color.frequency.setTargetAtTime(setting.tone, now, .055);
      }
    }

    return { resume, update, silence, setMuted, updateTrains };
  }

  function createRider(rumble, load, tires) {
    const loops = [rumble, load, tires];
    let running = false;
    for (const voice of loops) {
      voice.volume = 0;
      voice.preservesPitch = false;
    }

    function start() {
      if (running) return;
      running = true;
      for (const voice of loops) voice.play().catch(() => {});
    }

    function approach(voice, volume, pitch) {
      const current = voice.volume;
      const next = current + (volume - current) * .28;
      if (Math.abs(current - next) > .002) voice.volume = next;
      else if (volume === 0 && current !== 0) voice.volume = 0;
      if (Math.abs(voice.playbackRate - pitch) > .009) voice.playbackRate = pitch;
    }

    function update({ active, throttle, drift, braking, airborne, injured, presence = 1, volume = 1 }) {
      if (!active) {
        for (const voice of loops) approach(voice, 0, 1);
        return;
      }
      start();
      const rider = presence * (injured ? .68 : 1);
      approach(rumble, (.32 + .26 * throttle) * rider * volume, .78 + .78 * throttle);
      approach(load, (.06 + .30 * throttle) * rider * volume, .83 + .59 * throttle);
      const grip = drift * (airborne || injured ? 0 : .27 + .48 * braking);
      approach(tires, grip * volume, .80 + .16 * braking + .10 * drift);
    }

    function silence() {
      running = false;
      for (const voice of loops) {
        voice.volume = 0;
        voice.pause();
      }
    }

    return { start, update, silence };
  }

  window.Level4Engine = { create, createRider };
})();
