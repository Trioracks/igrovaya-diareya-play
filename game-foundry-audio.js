(function (root) {
  "use strict";

  const partPitch = [1.18, .96, .85, .91, .77, 1.09, 1.28];

  function makeCues(scene) {
    // A falling obstacle and a robot part can share a landing. Give that beat one impact.
    const cues = new Map();
    for (const [i, object] of scene.encounters.entries()) {
      if (Number.isFinite(object.land)) {
        cues.set(object.land, { name: "clink", volume: .25, rate: partPitch[i % partPitch.length] });
      }
    }
    for (const [i, part] of scene.parts.entries()) {
      cues.set(part.land, { name: "clink", volume: .27, rate: partPitch[i % partPitch.length] });
    }
    cues.set(scene.robotLand, { name: "stomp", volume: .37, rate: 1 });
    cues.set(scene.city, { name: "stomp", volume: .32, rate: 1.62 });
    for (const bomb of scene.bombs) {
      // The one-second crescendo peaks at the flash, even if the chart moves it.
      const cue = bomb.giant
        ? { name: "blast", volume: .49, rate: 1 / (scene.end - bomb.time) }
        : { name: "pop", volume: .27, rate: 1 };
      cues.set(bomb.time, cue);
    }
    return cues;
  }

  function create(volume = () => 1) {
    const voices = new Map();
    let lastScene, cues, lastBlast;
    for (const name of ["clink", "stomp", "pop", "blast"]) {
      const voice = root.GameAssets.audio("assets/foundry-" + name + ".wav");
      voice.preservesPitch = false;
      voices.set(name, [voice]);
    }

    function prepare() {
      return Promise.all([...voices.values()].map(([voice]) => root.GameAssets.loadAudio(voice, { optionalOffline: true })));
    }

    function stop() {
      for (const pool of voices.values()) {
        for (const voice of pool) {
          if (!voice.paused) voice.pause();
        }
      }
    }

    function play(cue, elapsed) {
      const pool = voices.get(cue.name);
      if (!pool[0].readyState) return;
      let voice = pool.find(candidate => candidate.paused);
      if (!voice) {
        voice = pool[0].cloneNode();
        voice.preservesPitch = false;
        pool.push(voice);
      }
      voice.volume = cue.volume * volume();
      voice.playbackRate = cue.rate;
      // Keep the short transients intact. Align the longer blast with the song's ending beat.
      voice.currentTime = cue.name === "blast" ? elapsed * cue.rate : 0;
      voice.play().catch(() => {});
    }

    function advance(previous, time, chart, enabled) {
      const scene = chart.foundry;
      if (!enabled || time < previous || (previous < scene.end && time >= scene.end)) {
        stop();
        return;
      }
      if (previous === time || time < scene.start || time >= scene.end) return;
      if (scene !== lastScene) {
        cues = makeCues(scene);
        lastScene = scene;
      }

      // A delayed frame may join a fresh impact, but never replay a backlog after seeking.
      for (const [mark, cue] of cues) {
        if (previous < mark && mark <= time && time - mark < .10) {
          play(cue, time - mark);
          if (cue.name === "blast") lastBlast = { chart, mark, cue };
        }
      }
    }

    function resume(time, chart) {
      if (lastBlast?.chart !== chart || time < lastBlast.mark || time >= chart.foundry.end) return;
      if (voices.get("blast").every(voice => voice.paused)) play(lastBlast.cue, time - lastBlast.mark);
    }

    return { advance, stop, resume, prepare };
  }

  const api = { create };
  if (typeof module === "object") module.exports = api;
  else root.FoundryAudio = api;
})(globalThis);
