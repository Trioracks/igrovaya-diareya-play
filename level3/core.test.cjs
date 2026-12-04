const test = require('node:test');
const assert = require('node:assert/strict');
const { createRun } = require('./core.js');

const sections = ['mine', 'turn', 'rot', 'intro', 'bulldog', 'doberman', 'efim', 'victory']
  .map((id, index) => ({ id, start: index * 10, end: (index + 1) * 10 }));
const runnerEvent = (id, section, start, action = 'jump') => ({ id, section, start, hit: start + .4, end: start + .8, action });
const runnerEvents = [runnerEvent('log', 'mine', 1), runnerEvent('spikes', 'mine', 3), runnerEvent('spikes-b', 'mine', 5),
  runnerEvent('dash', 'rot', 22, 'dash'), runnerEvent('dash-jump', 'rot', 23, 'dash-jump')];
const fightEvents = sections.slice(4, 7).flatMap(({ id, start }) => [1, 3, 5, 7].map((offset, index) => ({
  ...runnerEvent(`${id}-${index + 1}`, id, start + offset, 'box'), final: index === 3,
})));
const chart = { sections, events: [...runnerEvents, ...fightEvents], duration: 80 };

function hit(run, event) {
  assert.equal(run.tap(event.start + .1), true);
  run.advance(event.end + .01);
}

test('one tap per prompt and no tap outside an input window', () => {
  const run = createRun(chart);
  assert.equal(run.tap(.5), false);
  assert.equal(run.tap(1.1), true);
  assert.equal(run.tap(1.2), false);
  assert.equal(run.frame().outcome, 'success');
  run.advance(4);
  assert.equal(run.frame().hearts, 2);
  assert.equal(run.frame().results.log, 'success');
  assert.equal(run.frame().results.spikes, 'miss');
});

test('the dash and jump are independent windows', () => {
  const run = createRun(chart, { checkpoint: { section: 'rot', score: 0, gukHP: 100 } });
  hit(run, runnerEvents[3]);
  hit(run, runnerEvents[4]);
  assert.equal(run.frame().results.dash, 'success');
  assert.equal(run.frame().results['dash-jump'], 'success');
});

test('a late valid input retains the real input time for animation after it resolves', () => {
  const run = createRun(chart);
  assert.equal(run.tap(1.76), true);
  assert.equal(run.frame().last.at, 1.76);
  assert.equal(run.frame().results.log, 'success');
  assert.equal(run.frame().inputs.log, 1.76);
  run.advance(2);
  assert.equal(run.frame().inputs.log, 1.76);
});

test('three missed traps lose the run and Continue restores the runner checkpoint', () => {
  const run = createRun(chart);
  run.advance(20);
  assert.equal(run.phase, 'defeated');
  assert.equal(run.frame().hearts, 0);
  const retry = createRun(chart, { checkpoint: run.checkpoint });
  assert.equal(retry.frame().section.id, 'mine');
  assert.equal(retry.frame().hearts, 3);
});

test('the fourth tap can win after three misses and Guk keeps the remaining health for the trilogy', () => {
  const run = createRun(chart, { checkpoint: { section: 'bulldog', score: 0, gukHP: 100 } });
  hit(run, fightEvents[3]);
  assert.equal(run.frame().gukHP, 25);
  assert.equal(run.frame().opponentHP, 0);
  assert.equal(run.frame().knockout.winner, 'guk');
  run.advance(50);
  assert.equal(run.frame().section.id, 'doberman');
  assert.equal(run.frame().gukHP, 25);
  assert.equal(run.frame().opponentHP, 100);
  fightEvents.slice(4).forEach(event => hit(run, event));
  run.advance(80);
  assert.equal(run.phase, 'complete');
  assert.equal(run.frame().gukHP, 25);
});

test('a missed last tap is a loss even after three perfect counters', () => {
  const run = createRun(chart, { checkpoint: { section: 'bulldog', score: 0, gukHP: 100 } });
  fightEvents.slice(0, 3).forEach(event => hit(run, event));
  run.advance(50);
  assert.equal(run.phase, 'defeated');
  assert.equal(run.frame().gukHP, 0);
  assert.equal(run.frame().opponentHP, 25);
  assert.equal(run.checkpoint.section, 'bulldog');
  assert.equal(run.checkpoint.gukHP, 100);
});

test('losing the final reserve prevents a counter and keeps the original fight boundary', () => {
  const run = createRun(chart, { checkpoint: { section: 'doberman', score: 0, gukHP: 25 } });
  assert.equal(run.tap(57.1), false);
  assert.equal(run.phase, 'running');
  assert.equal(run.frame().gukHP, 0);
  run.advance(60);
  assert.equal(run.phase, 'defeated');
  assert.equal(run.frame().section.id, 'doberman');
  assert.equal(run.checkpoint.gukHP, 25);
});

test('watch mode and fully successful play finish with identical outcomes at song end', () => {
  const watch = createRun(chart, { mode: 'watch' });
  watch.advance(80);
  const play = createRun(chart);
  chart.events.forEach(event => hit(play, event));
  play.advance(80);
  for (const key of ['hearts', 'gukHP', 'opponentHP', 'score', 'phase']) assert.equal(play.frame()[key], watch.frame()[key]);
  assert.equal(watch.phase, 'complete');
  assert.equal(watch.frame().time, chart.duration);
});

test('a fatal runner miss holds the current scene through its falling animation', () => {
  const shortSection = { ...sections[0], end: 5.85 };
  const earlyDeath = createRun({ ...chart, sections: [shortSection, { ...sections[1], start: 5.85 }, ...sections.slice(2)] });
  earlyDeath.advance(20);
  assert.equal(earlyDeath.phase, 'defeated');
  assert.equal(earlyDeath.frame().section.id, 'mine');
  assert.ok(earlyDeath.frame().time > shortSection.end);
});

test('shipping chart keeps all input windows within their scripted sections', () => {
  const shipping = require('./chart.js');
  assert.equal(shipping.sections.at(-1).end, shipping.duration);
  for (const [index, section] of shipping.sections.entries()) {
    assert.equal(section.start, shipping.sections[index - 1]?.end ?? 0);
    assert.ok(section.start < section.end);
  }
  for (const [index, event] of shipping.events.entries()) {
    const section = shipping.sections.find(item => item.id === event.section);
    assert.ok(section.start <= event.start && event.end < section.end);
    assert.ok(event.start <= event.hit && event.hit <= event.end);
    assert.ok(event.start > (shipping.events[index - 1]?.end ?? -1));
  }
});
