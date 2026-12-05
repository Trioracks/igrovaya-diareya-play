(() => {
  function create() {
    let graph;

    function setup(context) {
      const output = context.createGain();
      output.gain.value = 0;
      const pan = context.createStereoPanner();
      output.connect(pan);
      pan.connect(context.destination);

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
      return { context, output, pan, body, cylinders, crank, tread };
    }

    function resume() {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return Promise.resolve(false);
      graph ??= setup(new Context());
      return graph.context.resume().then(() => true);
    }

    function update({ gain, pitch, pan }) {
      if (!graph) return;
      const { context, output, pan: stereo, body, cylinders, crank, tread } = graph;
      const now = context.currentTime;
      output.gain.setTargetAtTime(.64 * gain, now, .045);
      stereo.pan.setTargetAtTime(pan, now, .055);
      cylinders.frequency.setTargetAtTime(pitch, now, .038);
      crank.frequency.setTargetAtTime(pitch / 2, now, .038);
      body.frequency.setTargetAtTime(270 + gain * 380, now, .06);
      tread.frequency.setTargetAtTime(590 + gain * 340, now, .07);
    }

    function silence() {
      if (graph) graph.output.gain.setTargetAtTime(0, graph.context.currentTime, .036);
    }

    return { resume, update, silence };
  }

  window.Level4Engine = { create };
})();
