(function (root) {
  "use strict";

  function cueKey(id, sound, weapon) {
    if (sound !== "shoot") return sound;
    if (weapon === "rifle") return id === "S08" ? "rifle-kamikaze" : "rifle";
    return weapon === "shotgun" || weapon === "rocket" || weapon === "rotary" ? weapon : sound;
  }

  // The audio clock keeps these fixed action cues on the track even if a frame runs long.
  function create(track, cues, fetchClip = root.fetch.bind(root)) {
    const loaded = new Map();
    const scheduled = new Map();
    const played = new Set();
    let mixer;
    let enabled = false;
    let audible = false;
    const cueId = (key, at) => key + ":" + Math.round(at * 1000);
    const cueTimes = new Map(cues.map(({key,at})=>[cueId(key,at),at]));

    function schedule() {
      if (!enabled || !audible || track.paused || track.seeking || mixer?.context.state !== "running") return;
      const { context, input } = mixer;
      const songTime = track.currentTime;
      const audioTime = context.currentTime;
      for (const {key,at,media,canSchedule} of cues) {
        if (canSchedule && !canSchedule()) continue;
        const id = cueId(key,at);
        const buffer = loaded.get(media.src);
        if (!buffer || at < songTime || scheduled.has(id) || played.has(id)) continue;
        const source = context.createBufferSource();
        const gain = context.createGain();
        source.buffer = buffer;
        gain.gain.value = media.volume;
        source.connect(gain);
        gain.connect(input);
        const when=audioTime+(at-songTime)/track.playbackRate;
        scheduled.set(id,{source,when});
        source.onended = () => {
          if (scheduled.get(id)?.source===source) {
            scheduled.delete(id);
            played.add(id);
          }
          source.disconnect();
          gain.disconnect();
        };
        source.start(when);
      }
    }

    function stop() {
      audible = false;
      for (const [id,{source,when}] of scheduled) {
        if (when<=mixer.context.currentTime) played.add(id);
        source.stop();
      }
      scheduled.clear();
    }

    function resume() {
      audible = true;
      schedule();
    }

    function reposition() {
      stop();
      if (!track.paused && track.readyState >= 3) resume();
    }

    track.addEventListener("playing",resume);
    for (const event of ["pause","waiting","seeking","ended"]) track.addEventListener(event,stop);
    track.addEventListener("seeked",() => {
      for (const id of played) {
        if (cueTimes.get(id)>=track.currentTime) played.delete(id);
      }
      reposition();
    });
    track.addEventListener("ratechange",reposition);

    async function prepare(output, waitForMedia) {
      if (mixer || !output) return;
      mixer = output;
      const clips = new Set(cues.map(({ media }) => media));
      const urls = new Set();
      await Promise.all([...clips].map(async media => {
        try {
          await waitForMedia?.(media);
          const url = media.src;
          if (!url || urls.has(url)) return;
          urls.add(url);
          const response = await fetchClip(url);
          if (!response.ok) return;
          const buffer = await mixer.context.decodeAudioData(await response.arrayBuffer());
          loaded.set(url, buffer);
          schedule();
        } catch { /* The media element remains available when a clip cannot be decoded. */ }
      }));
    }

    function enable() {
      enabled=true;
      schedule();
    }

    function disable() {
      enabled=false;
      stop();
    }

    function handles(key,at) {
      const id=cueId(key,at);
      return scheduled.has(id) || played.has(id);
    }

    function noteFallback(key,at) {
      const id=cueId(key,at);
      if (cueTimes.has(id)) played.add(id);
    }

    return {prepare,enable,disable,handles,noteFallback};
  }

  const api={create,cueKey};
  if (typeof module!=="undefined" && module.exports) module.exports=api;
  root.ChumaFlightAudio=api;
})(globalThis);
