const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const { test } = require('node:test');
const assert = require('node:assert/strict');

const source = readFileSync(require.resolve('./game-interlude.js'), 'utf8');

function chapterFour() {
  let time = 0;
  let frame;
  let completed = 0;
  const lines = [];
  const illustrations = [];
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
    play() { return Promise.resolve(); }
    pause() {}
  }
  const globals = { Audio, Image: class {}, performance: { now: () => time },
    requestAnimationFrame: callback => { frame = callback; }, cancelAnimationFrame: () => { frame = null; } };
  runInNewContext(source, globals);
  const scene = globals.GameInterlude.create({
    art, afterLevel: 3, assetRoot: '../assets/', reducedMotion: { matches: true },
    showDialogue: (speaker, text) => { if (speaker) lines.push({ speaker, text: Array.from(text) }); }, setLetters() {}, setShade() {},
    playMusic() {}, setMusicVolume() {}, stopMusic() {},
    drawIllustration: (_, shot) => illustrations.push(shot),
  });
  scene.start(() => completed++);
  return { art, lines, illustrations, skip: scene.skip,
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
