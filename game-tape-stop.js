(function (root) {
  "use strict";

  const duration = 1000;
  const turnAt = 560;
  const crossfadeMs = 72;
  const clamp = value => Math.max(0, Math.min(1, value));

  function create(song, {reverseSource="assets/track-tape-reverse.ogg"}={}) {
    // A native media element can read local audio when file:// blocks Web Audio capture.
    const reverse = reverseSource && typeof root.Audio === "function"
      ? root.GameAssets?.audio(reverseSource) ?? new root.Audio(reverseSource) : null;
    if (reverse) {
      reverse.preload = root.GameAssets ? "none" : "auto";
      reverse.preservesPitch = false;
    }
    let active = null;

    function cancel() {
      if (!active) return;
      const { timer, settings, resolve } = active;
      active = null;
      root.clearTimeout(timer);
      reverse?.pause();
      song.pause();
      Object.assign(song, settings);
      resolve();
    }

    function play() {
      if (active) return active.finished;
      const settings = { playbackRate: song.playbackRate, preservesPitch: song.preservesPitch, volume: song.volume };
      const task = { settings, startedAt: root.performance.now(), turnStarted: false, reversedAt: Infinity };
      task.finished = new Promise(resolve => { task.resolve = resolve; });
      active = task;
      song.preservesPitch = false;
      if (song.ended && Number.isFinite(song.duration)) song.currentTime = Math.max(0, song.duration - .48);
      if (song.paused) song.play().catch(() => {});

      function turn() {
        task.turnStarted = true;
        reverse.currentTime = Math.max(0, Math.min(reverse.duration - .04, reverse.duration - song.currentTime));
        reverse.volume = 0;
        reverse.playbackRate = .67;
        reverse.play().then(() => {
          if (active === task) task.reversedAt = root.performance.now();
        }, () => {});
      }

      function update() {
        const now = root.performance.now();
        const age = now - task.startedAt;
        if (age >= duration) {
          cancel();
          return;
        }
        if (!task.turnStarted && age >= turnAt && age < duration - 175 &&
            reverse?.readyState >= 2 && Number.isFinite(reverse.duration) && song.currentTime > .04) turn();

        const progress = age / duration;
        const drag = clamp(age / (turnAt + crossfadeMs));
        const fade = (1 - progress ** 1.65) ** 1.25;
        const flutter = Math.sin(progress * Math.PI * 12) * .035 * drag;
        const mix = clamp((now - task.reversedAt) / crossfadeMs);
        song.playbackRate = settings.playbackRate * (1 - .47 * drag ** .82 + flutter);
        song.volume = settings.volume * fade * (1 - mix);
        if (mix > 0) {
          reverse.playbackRate = .67 - .22 * clamp((age - turnAt) / (duration - turnAt));
          reverse.volume = settings.volume * fade * mix;
          if (mix === 1 && !song.paused) song.pause();
        }
        task.timer = root.setTimeout(update, Math.min(20, duration - age));
      }

      update();
      return task.finished;
    }

    return { play, cancel, reverse };
  }

  root.GameTapeStop = { create };
})(globalThis);
