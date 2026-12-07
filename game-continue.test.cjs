const assert = require('node:assert/strict');
const fs = require('node:fs');
const { test } = require('node:test');
const vm = require('node:vm');

test('the shared defeat menu focuses Continue when available and only offers Exit at zero', () => {
  const window = {};
  vm.runInNewContext(fs.readFileSync(require.resolve('./game-continue.js'), 'utf8'), { window });
  let focused;
  let exited = 0;
  function option() {
    const button = Object.assign(new EventTarget(), { dataset: {}, hidden: false });
    button.focus = () => { focused = button; button.dispatchEvent(new Event('focus')); };
    return button;
  }
  const retry = option();
  const exit = option();
  exit.click = () => { exited++; };
  const heading = {};
  const score = {};
  const counter = { parentElement: {} };
  const menu = {
    querySelector: () => heading,
    querySelectorAll: selector => selector === '.continue-stats strong' ? [score, counter] : [retry, exit],
  };
  const screen = Object.assign(new EventTarget(), { querySelector: () => menu });
  const defeat = window.GameContinue.create(screen);
  function key(code) {
    const event = Object.assign(new Event('keydown', { cancelable: true }), { code });
    screen.dispatchEvent(event);
    assert.ok(event.defaultPrevented);
    assert.equal(event.cancelBubble, true);
  }

  defeat.show(725, 2, 'Нокаут');
  assert.equal(heading.textContent, 'Нокаут');
  assert.equal(score.textContent, '0725');
  assert.equal(counter.textContent, '02');
  assert.equal(retry.hidden, false);
  assert.equal(focused, retry);
  key('ArrowDown');
  assert.equal(focused, exit);
  assert.equal(exit.dataset.selected, 'true');

  defeat.show(725, 0);
  assert.equal(counter.textContent, '00');
  assert.ok(retry.hidden && retry.disabled);
  key('ArrowUp');
  assert.equal(focused, exit);
  key('Escape');
  assert.equal(exited, 1);
  defeat.show(0);
  assert.equal(counter.parentElement.hidden, true);
  assert.equal(focused, retry);
});
