const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const { test } = require('node:test');
const assert = require('node:assert/strict');

const source = readFileSync(require.resolve('./game-interlude.js'), 'utf8');

function chapterFour(volume) {
  let time = 0;
  let frame;
  let completed = 0;
  const lines = [];
  const illustrations = [];
  const playedMedia = [];
  const synthesizedGains = [];
  const children = new Map();
  const art = {
    dataset: {},
    style: { setProperty() {} },
    setAttribute() {},
    querySelector(selector) {
      if (!children.has(selector)) children.set(selector, { getAttribute() { return this.src; }, style: {} });
      return children.get(selector);
    },
  };
  class Audio {
    play() { playedMedia.push(this.volume); return Promise.resolve(); }
    pause() {}
  }
  const globals = { Audio, Image: class {}, performance: { now: () => time },
    requestAnimationFrame: callback => { frame = callback; }, cancelAnimationFrame: () => { frame = null; } };
  if (volume !== undefined) globals.GamePause = { volume };
  globals.fetch = async () => ({ ok: false });
  runInNewContext(source, globals);
  const scene = globals.GameInterlude.create({
    art, afterLevel: 3, assetRoot: '../assets/', reducedMotion: { matches: true },
    showDialogue: (speaker, text) => { if (speaker) lines.push({ speaker, text: Array.from(text) }); }, setLetters() {}, setShade() {},
    playMusic() {}, setMusicVolume() {}, stopMusic() {},
    drawIllustration: (_, shot) => illustrations.push(shot),
  });
  if (volume !== undefined) scene.prepare({
    state: 'running',
    destination: {},
    createBuffer: (_, length) => ({ getChannelData: () => new Float32Array(length) }),
    createBufferSource: () => ({ connect: node => node, addEventListener() {}, start() {} }),
    createGain() {
      const gain = { value: 0 };
      return { gain, connect: () => synthesizedGains.push(gain.value) };
    },
  });
  scene.start(() => completed++);
  return { art, lines, illustrations, playedMedia, synthesizedGains, skip: scene.skip,
    advance(ms) { time += ms; frame?.(time); }, get completed() { return completed; } };
}

test('Filya calls Goblin after Makarevich orders the plane and before level four begins', () => {
  const view = chapterFour();
  assert.deepEqual(view.illustrations, ['aftermath']);
  view.advance(2100);
  assert.deepEqual(view.illustrations, ['aftermath', 'phone']);
  assert.match(view.lines.at(-1).text.join(' '), /Остался только ты/);
  assert.equal(view.art.querySelector('.interlude-right').src, '../assets/interlude/makarevich-listens.webp');
  view.advance(5300);
  assert.match(view.lines.at(-1).text.join(' '), /самолёт/i);
  view.advance(2800);
  assert.equal(view.art.dataset.layout, 'filya-dials');
  assert.equal(view.art.querySelector('.interlude-left').src, '../assets/interlude/filya-calls.png');
  view.advance(740);
  assert.equal(view.art.querySelector('.interlude-right').src, '../assets/interlude/goblin-answers-filya.png');
  assert.equal(view.lines.at(-1).speaker, 'Филя MC');
  assert.match(view.lines.at(-1).text.join(' '), /Макаревич хочет смотаться.*Догоняй.*у полосы/);
  view.advance(4000);
  assert.equal(view.lines.at(-1).speaker, 'Гоблин');
  assert.equal(view.completed, 0);
  view.advance(1800);
  assert.equal(view.completed, 1);
});

test('skipping the chapter-four call advances exactly once', () => {
  const view = chapterFour();
  view.advance(11000);
  view.skip();
  view.skip();
  view.advance(300);
  view.advance(16700);
  assert.equal(view.completed, 1);
});

test('the phone cutscene follows the shared volume for recorded sounds and generated tones', () => {
  const muted = chapterFour(0);
  muted.advance(1900);
  assert.deepEqual(muted.playedMedia, []);
  assert.deepEqual(muted.synthesizedGains, []);
  const audible = chapterFour(.5);
  audible.advance(1900);
  assert.equal(muted.art.dataset.layout, audible.art.dataset.layout);
  assert.deepEqual(audible.playedMedia, [.27]);
  assert.deepEqual(audible.synthesizedGains, [.07]);
});
