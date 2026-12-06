const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const { test } = require('node:test');
const assert = require('node:assert/strict');

const source = readFileSync(require.resolve('./game-viewport.js'), 'utf8');

function viewport(fullscreenEnabled = true) {
  let time = 0;
  const fire = (target, type) => target.dispatchEvent(new Event(type));
  const window = new EventTarget();
  const root = { toggleAttribute() {} };
  const prompt = Object.assign(new EventTarget(), { hidden: true });
  const yes = new EventTarget();
  const no = new EventTarget();
  const menuLink = new EventTarget();
  const document = Object.assign(new EventTarget(), {
    hidden: false, fullscreenEnabled, fullscreenElement: null, documentElement: root,
    querySelector(selector) {
      return { '#restore-fullscreen': prompt, '#restore-fullscreen-yes': yes, '#restore-fullscreen-no': no }[selector];
    },
    querySelectorAll: () => [menuLink],
  });
  function fullscreen(active) {
    document.fullscreenElement = active ? root : null;
    fire(document, 'fullscreenchange');
  }
  root.requestFullscreen = () => fullscreen(true);
  function hide(hidden) {
    document.hidden = hidden;
    fire(document, 'visibilitychange');
  }
  runInNewContext(source, { window, document, screen: {}, performance: { now: () => time },
    matchMedia: () => ({ matches: true }) });
  return { prompt, fullscreen, hide, advance: ms => { time += ms; },
    yes: () => fire(yes, 'click'), no: () => fire(no, 'click'),
    link: () => fire(menuLink, 'click'), focus: () => fire(window, 'focus') };
}

test('phone unlock offers to restore fullscreen for a previously fullscreen session', () => {
  const view = viewport();
  assert.equal(view.prompt.hidden, true);
  view.fullscreen(true);
  view.hide(true);
  view.fullscreen(false);
  view.advance(30_000);
  assert.equal(view.prompt.hidden, true);
  view.hide(false);
  assert.equal(view.prompt.hidden, false);
  view.yes();
  assert.equal(view.prompt.hidden, true);
});

test('the prompt handles early and delayed fullscreen exit without reopening after No', () => {
  for (const delayed of [false, true]) {
    const view = viewport();
    view.fullscreen(true);
    if (!delayed) view.fullscreen(false);
    view.hide(true);
    view.advance(10_000);
    view.hide(false);
    if (delayed) view.fullscreen(false);
    assert.equal(view.prompt.hidden, false);
    view.no();
    view.focus();
    assert.equal(view.prompt.hidden, true);
  }
});

test('an ordinary tab return stays quiet and returning from a menu link still offers fullscreen', () => {
  const view = viewport();
  view.hide(true);
  view.hide(false);
  assert.equal(view.prompt.hidden, true);
  view.link();
  view.hide(true);
  view.hide(false);
  assert.equal(view.prompt.hidden, false);

  const unsupported = viewport(false);
  unsupported.link();
  unsupported.hide(true);
  unsupported.hide(false);
  assert.equal(unsupported.prompt.hidden, true);
});
