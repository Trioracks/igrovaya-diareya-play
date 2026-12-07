const test = require("node:test");
const assert = require("node:assert/strict");
const {create,cueKey} = require("./chuma-flight-audio.js");

test("the sampled explosion is the rifle report only in the headless runners' scene", () => {
  assert.equal(cueKey("S08", "shoot", "rifle"), "rifle-kamikaze");
  assert.equal(cueKey("S07", "shoot", "rifle"), "rifle");
  assert.equal(cueKey("S09", "shoot", "rifle"), "rifle");
  assert.equal(cueKey("S08", "chain-blast"), "chain-blast");
  assert.equal(cueKey("S08", "kamikaze-scream"), "kamikaze-scream");
  assert.equal(cueKey("B09", "shoot", "rocket"), "rocket");
  assert.equal(cueKey("A601B", "shoot", "shotgun"), "shotgun");
  assert.equal(cueKey("demonFight", "shoot", "pistol"), "shoot");
});

test("the flight clock preserves played cues and cancels future effects", async () => {
  const track = Object.assign(new EventTarget(), {
    currentTime: 90, playbackRate: 1, paused: true, readyState: 4,
  });
  const sources = [];
  const context = {
    currentTime: 10,
    state: "running",
    createGain() { return { gain: {value: 1}, connect() {}, disconnect() {} }; },
    createBufferSource() {
      return {
        connect() {}, disconnect() {},
        start(at) { this.at = at; sources.push(this); },
        stop() { this.stopped = true; },
      };
    },
    async decodeAudioData(data) { return data; },
  };
  const media = {src: "blast.wav", volume: .52};
  const flight = create(track, [
    {key: "chain-blast", at: 102.6, media},
    {key: "chain-blast", at: 104.03, media},
  ], async () => ({ok: true, arrayBuffer: async () => new ArrayBuffer(8)}));
  flight.enable();
  await flight.prepare({context, input: {}});
  assert.equal(sources.length, 0);

  track.paused = false;
  track.dispatchEvent(new Event("playing"));
  assert.deepEqual(sources.map(source => Number(source.at.toFixed(2))), [22.6, 24.03]);
  track.dispatchEvent(new Event("playing"));
  assert.equal(sources.length, 2);

  track.paused = true;
  track.dispatchEvent(new Event("pause"));
  assert(sources.every(source => source.stopped));
  assert.equal(flight.handles("chain-blast", 102.6), false);

  track.currentTime = 103;
  track.playbackRate = 2;
  track.paused = false;
  track.dispatchEvent(new Event("playing"));
  assert.equal(sources.length, 3);
  assert.equal(Number(sources[2].at.toFixed(3)), 10.515);
  context.currentTime = 10.77;
  track.currentTime = 104.54;
  sources[2].onended();
  track.dispatchEvent(new Event("ratechange"));
  assert.equal(flight.handles("chain-blast", 104.03), true);

  flight.disable();
  track.currentTime = 100;
  track.dispatchEvent(new Event("seeked"));
  assert.equal(flight.handles("chain-blast", 104.03), false);
  track.dispatchEvent(new Event("ratechange"));
  assert.equal(sources.length, 3);

  flight.noteFallback("chain-blast", 102.6);
  flight.enable();
  assert.equal(sources.length, 4);
  assert.equal(flight.handles("chain-blast", 102.6), true);
});

test("a slow media element does not delay decoding a ready flight cue", async () => {
  const track = Object.assign(new EventTarget(), { paused: true });
  const fast = {src: "ready.wav"};
  const slow = {src: ""};
  const pending = Promise.withResolvers();
  const fetched = [];
  const flight = create(track, [
    {key: "fast", at: 90, media: fast},
    {key: "slow", at: 92, media: slow},
  ], async (url) => {
    fetched.push(url);
    return {ok: true, arrayBuffer: async () => new ArrayBuffer(8)};
  });
  const context = { async decodeAudioData(data) { return data; } };
  const preparation = flight.prepare({context, input: {}}, media => media === slow ? pending.promise : undefined);
  await new Promise(setImmediate);
  assert.deepEqual(fetched, ["ready.wav"]);
  slow.src = "late.wav";
  pending.resolve();
  await preparation;
  assert.deepEqual(fetched, ["ready.wav", "late.wav"]);
});
