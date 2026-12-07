const test = require('node:test');
const assert = require('node:assert/strict');
require('../campaign-score.js');
const { createRun, boxingDamage, boxingDefeat, boxingDefeatFor } = require('./core.js');

const sections = ['mine', 'turn', 'rot', 'intro', 'bulldog', 'doberman', 'efim', 'victory']
  .map((id, index) => ({ id, start: index * 10, end: (index + 1) * 10 }));
const runnerEvent = (id, section, start, action = 'jump') => ({ id, section, start, hit: start + .4, end: start + .8, action });
const runnerEvents = [runnerEvent('log', 'mine', 1), runnerEvent('spikes', 'mine', 3), runnerEvent('spikes-b', 'mine', 5),
  runnerEvent('dash', 'rot', 22, 'dash'), runnerEvent('dash-jump', 'rot', 23, 'dash-jump')];
const fightEvents = sections.slice(4, 7).flatMap(({ id, start }) => [1, 3, 5, 7].map((offset, index) => ({
  ...runnerEvent(`${id}-${index + 1}`, id, start + offset, 'box'), final: index === 3,
})));
const chart = { sections, events: [...runnerEvents, ...fightEvents], duration: 80 };
const defeatChart = { ...chart, events: [runnerEvents[0], runnerEvent('spikes', 'mine', 3.4),
  runnerEvent('spikes-b', 'mine', 6), ...chart.events.slice(3)] };

function hit(run, event) {
  assert.equal(run.tap(event.start + .1), true);
  run.advance(event.end + .01);
}

test('cues only accept one tap within their input window', () => {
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

test('campaign scoring resets checkpoint points, keeps health and scores active time in every section', () => {
  const boxing = createRun(chart, {
    checkpoint: { section: 'bulldog', score: 420, gukHP: 75 },
    campaignScoring: true,
  });
  assert.equal(boxing.frame().score, 0);
  assert.equal(boxing.frame().gukHP, 75);
  boxing.advance(41.25);
  assert.equal(boxing.frame().score, 10);

  const runner = createRun(chart, {
    checkpoint: { section: 'rot', score: 420, gukHP: 75 },
    campaignScoring: true,
  });
  hit(runner, runnerEvents[3]);
  assert.equal(runner.frame().score, 120);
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
  const run = createRun(defeatChart);
  run.advance(20);
  assert.equal(run.phase, 'defeated');
  assert.equal(run.frame().hearts, 0);
  const retry = createRun(chart, { checkpoint: run.checkpoint });
  assert.equal(retry.frame().section.id, 'mine');
  assert.equal(retry.frame().hearts, 3);
});

test('the normal Dungeon Rap run first saves at the entrance to Guk’s part', () => {
  const shipping = require('./chart.js');
  const run = createRun(shipping, { mode: 'watch' });
  for (const section of ['turn', 'rot', 'wall']) {
    run.advance(shipping.sections.find(item => item.id === section).start + .001);
    assert.equal(run.frame().section.id, section);
    assert.equal(run.checkpoint.section, 'mine');
  }

  const intro = shipping.sections.find(item => item.id === 'intro');
  run.advance(intro.start + .001);
  const checkpoint = run.checkpoint;
  assert.equal(checkpoint.section, 'intro');
  assert.equal(checkpoint.gukHP, 100);

  for (const section of ['bulldog', 'doberman', 'efim']) {
    run.advance(shipping.sections.find(item => item.id === section).start + .001);
    assert.equal(run.frame().section.id, section);
    assert.deepEqual(run.checkpoint, checkpoint);
  }

  const lost = createRun(shipping, { checkpoint, tapRules: true });
  lost.advance(shipping.duration);
  assert.equal(lost.phase, 'defeated');
  const retry = createRun(shipping, { checkpoint: lost.checkpoint, tapRules: true });
  assert.equal(retry.frame().section.id, 'intro');
  assert.equal(retry.frame().time, intro.start);
  assert.equal(retry.frame().gukHP, 100);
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

test('a boxing hit briefly desaturates the scene and a successful counter keeps the color', () => {
  const shipping=require('./chart.js');
  const checkpoint={section:'doberman',score:0,gukHP:100};
  const jab=shipping.events.find(event=>event.id==='doberman-1');
  const missed=createRun(shipping,{checkpoint});
  missed.advance(jab.hit);
  assert.deepEqual(boxingDamage(missed.frame()),{age:0,fatal:false,grayscale:1});
  missed.advance(jab.hit+.38);
  assert.ok(boxingDamage(missed.frame()).grayscale<1 && boxingDamage(missed.frame()).grayscale>0);
  missed.advance(jab.hit+.84);
  assert.equal(boxingDamage(missed.frame()),null);
  const blocked=createRun(shipping,{checkpoint});
  hit(blocked,jab);
  assert.equal(boxingDamage(blocked.frame()),null);
});

test('a knockout keeps the loss active through the blood wash after the color returns', () => {
  const shipping=require('./chart.js');
  const jab=shipping.events.find(event=>event.id==='doberman-1');
  const run=createRun(shipping,{checkpoint:{section:'doberman',score:0,gukHP:25}});
  run.advance(jab.hit);
  const contact=run.frame();
  assert.deepEqual(boxingDamage(contact),{age:0,fatal:true,grayscale:1});
  assert.equal(contact.promptId,null);
  const covered={...contact,time:jab.hit+boxingDefeat.bloodAt+.02};
  assert.equal(boxingDamage(covered).grayscale,0);
  assert.equal(boxingDamage(covered).fatal,true);
  assert.equal(createRun(shipping,{checkpoint:run.checkpoint}).frame().gukHP,25);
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
  const shortSection = { ...sections[0], end: 6.85 };
  const earlyDeath = createRun({ ...defeatChart, sections: [shortSection, { ...sections[1], start: shortSection.end }, ...sections.slice(2)] });
  earlyDeath.advance(20);
  assert.equal(earlyDeath.phase, 'defeated');
  assert.equal(earlyDeath.frame().section.id, 'mine');
  assert.ok(earlyDeath.frame().time > shortSection.end);
});

test('the mine entrance accelerates into the original route without a speed jump', () => {
  const { mineEntrance, moments } = require('./chart.js');
  const { mineDoorStart, mineDoorOpen, mineRunStart, mineRunFull } = moments;
  assert.equal(mineEntrance(0).pace, 0);
  assert.equal(mineEntrance(0).open, 0);
  assert.ok(mineRunStart >= mineDoorOpen);
  assert.equal(mineEntrance(mineDoorStart).open, 0);
  assert.ok(mineEntrance((mineDoorStart + mineDoorOpen) * .5).shake > .8);
  assert.equal(mineEntrance(mineDoorOpen).open, 1);
  assert.equal(mineEntrance(mineRunFull).shake, 0);
  assert.equal(mineEntrance(mineRunStart).travelTime, mineEntrance(0).travelTime);
  assert.equal(mineEntrance(mineRunFull).travelTime, mineRunFull);
  const mid = mineEntrance((mineRunStart + mineRunFull) * .5);
  assert.ok(Math.abs(mid.pace - .5) < 1e-8);
  const step = .001;
  const last = mineEntrance(mineRunFull - step).travelTime;
  assert.ok(Math.abs((mineRunFull - last) / step - 1) < .001);
  assert.equal(mineEntrance(9.18).travelTime, 9.18);
});

test('the goblin starts accepting jumps as soon as the mine run begins', () => {
  const shipping = require('./chart.js');
  const { mineDoorStart, mineRunStart } = shipping.moments;
  const run = createRun(shipping);
  run.tap(mineDoorStart);
  run.advance(mineDoorStart + .1);
  assert.equal(run.frame().jumpPower, 0);
  run.tap(mineRunStart + .05);
  run.advance(mineRunStart + .15);
  assert.ok(run.frame().jumpPower > .5);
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
    assert.ok(section.start <= event.start && (event.inputEnd ?? event.end) < section.end);
    assert.ok(event.end <= section.end);
    assert.ok(event.start <= event.hit && event.hit <= event.end);
    assert.ok(event.start > (shipping.events[index - 1]?.end ?? -1));
  }
});

test('the first snare accepts a jump and a missed pit only costs one heart', () => {
  const shipping = require('./chart.js');
  const gap = shipping.events[0];
  assert.equal(gap.id, 'mine-gap');
  assert.equal(gap.hit, 6.42);
  const clear = createRun(shipping);
  assert.equal(clear.tap(gap.hit), true);
  clear.advance(gap.end + .1);
  assert.equal(clear.frame().results[gap.id], 'success');
  assert.equal(clear.frame().hearts, 3);

  const miss = createRun(shipping);
  miss.advance(gap.end - .001);
  assert.equal(miss.frame().hearts, 3);
  assert.equal(miss.frame().promptId, gap.id);
  miss.advance(gap.end);
  assert.equal(miss.frame().hearts, 2);
  assert.equal(miss.frame().recovery.at, gap.end);
  assert.equal(miss.tap(gap.end + .25), false);
  assert.equal(miss.frame().jumpPower, 0);
  miss.advance(gap.end + gap.recoverFor + .02);
  assert.equal(miss.frame().phase, 'running');
  assert.equal(miss.frame().hearts, 2);
  const protectedUntil = miss.frame().recovery.protectedUntil;
  assert.equal(miss.tap(shipping.events[1].hit), true);
  assert.equal(miss.tap(9.42), true);
  miss.advance(protectedUntil + .01);
  assert.equal(miss.frame().recovery, null);
});

test('the two mine gaps use alternate snares and a separate miss costs one heart', () => {
  const shipping = require('./chart.js');
  const [first, second] = shipping.events;
  assert.equal(second.id, 'mine-gap-two');
  assert.equal(second.hit, 8.14);
  assert.equal(second.width, first.width);
  assert.equal(second.recoverFor, first.recoverFor);
  const clear = createRun(shipping);
  assert.equal(clear.tap(first.hit), true);
  clear.advance(7.28);
  assert.equal(clear.frame().promptId, null);
  assert.equal(clear.tap(second.hit), true);
  clear.advance(second.end + .1);
  assert.equal(clear.frame().results[second.id], 'success');
  assert.equal(clear.frame().hearts, 3);

  const miss = createRun(shipping);
  assert.equal(miss.tap(first.hit),true);
  miss.advance(second.end);
  assert.equal(miss.frame().hearts, 2);
  assert.equal(miss.frame().recovery.at, second.end);
  assert.equal(miss.tap(9.20), false);
  assert.equal(miss.frame().promptId, null);
  assert.equal(miss.tap(9.42), true);
  miss.advance(9.86);
  assert.equal(miss.frame().results['mine-log'], 'success');
  assert.equal(miss.frame().hearts, 2);
});

test('the beam strikes on the snare and closes input when it reaches the runner', () => {
  const shipping = require('./chart.js');
  const log = shipping.events.find(event => event.id === 'mine-log');
  const start = () => {
    const run = createRun(shipping);
    for (const gap of shipping.events.slice(0, 2)) assert.equal(run.tap(gap.hit), true);
    return run;
  };
  const miss = start();
  assert.equal(log.beam.impact, log.hit);
  assert.equal(log.hit, 9.85);
  miss.advance(log.end - .001);
  assert.equal(miss.frame().promptId, log.id);
  assert.equal(miss.frame().hearts, 3);

  miss.advance(log.end + .001);
  assert.equal(miss.frame().promptId, null);
  assert.equal(miss.frame().hearts, 2);
  assert.equal(miss.frame().last.at, log.end);
  assert.equal(miss.frame().last.result, 'miss');
  assert.equal(miss.tap(log.end + .03), false);

  const late = start();
  assert.equal(late.tap(log.end + .001), false);
  assert.equal(late.frame().hearts, 2);

  const jump = start();
  assert.equal(jump.tap(log.hit), true);
  jump.advance(log.end + .001);
  assert.equal(jump.frame().hearts, 3);
  assert.equal(jump.frame().last.at, log.hit);
  assert.equal(jump.frame().last.result, 'success');
  assert.ok(log.start < log.beam.release
    && log.beam.release < log.beam.rightRelease
    && log.beam.rightRelease < log.hit && log.hit < log.end);
  const approach = shipping.mineLogMotion(9.67, log);
  assert.ok(approach.leftHeight < approach.rightHeight);
  assert.ok(approach.lead < shipping.mineLogMotion(9.30, log).lead);
  assert.equal(shipping.mineLogMotion(log.end, log).lead, 0);
  assert.ok(shipping.mineLogMotion(log.end + .12, log).lead < -1);

});

test('floor, ceiling, floor follows the three accents in dark flow under', () => {
  const shipping = require('./chart.js');
  const [first, ceiling, last] = shipping.events.filter(event => event.spikes);
  assert.deepEqual([first.hit, ceiling.hit, last.hit], [11.14, 11.57, 12.00]);
  const start = () => {
    const run = createRun(shipping);
    for (const cue of shipping.events.filter(event => event.end < first.start)) assert.ok(run.tap(cue.hit));
    return run;
  };

  const clear = start();
  assert.ok(clear.tap(first.hit));
  clear.advance(ceiling.hit);
  assert.equal(clear.frame().promptId, null);
  clear.advance(ceiling.end);
  assert.equal(clear.frame().results[ceiling.id], 'success');
  assert.ok(clear.tap(last.hit));
  clear.advance(last.end + .01);
  assert.equal(clear.frame().hearts, 3);

  const high = start();
  assert.ok(high.tap(first.hit));
  assert.equal(high.tap(ceiling.hit), false);
  high.advance(ceiling.end);
  assert.equal(high.frame().results[ceiling.id], 'miss');
  assert.equal(high.frame().hearts, 2);
  assert.ok(high.tap(last.hit));
  high.advance(last.end + .01);
  assert.equal(high.frame().results[last.id], 'success');
  assert.equal(high.frame().hearts, 2);

  const grounded = start();
  grounded.advance(last.end + .01);
  assert.deepEqual([first, ceiling, last].map(event => grounded.frame().results[event.id]), ['miss', 'success', 'skipped']);
  assert.equal(grounded.frame().hearts, 2);
});

test('side arrows fire on consecutive snares and require height when they reach the runner', () => {
  const shipping = require('./chart.js');
  const [left, right] = shipping.events.filter(event => event.arrowSide);
  assert.deepEqual([left.arrowSide, right.arrowSide], [-1, 1]);
  assert.deepEqual([left.hit, right.hit], [13.28, 14.14]);
  const start = () => {
    const run = createRun(shipping);
    for (const cue of shipping.events.filter(event => event.end < left.start && event.action !== 'run-under')) assert.ok(run.tap(cue.hit));
    return run;
  };

  const clear = start();
  clear.advance(12.42);
  assert.equal(clear.frame().promptId, null);
  assert.equal(clear.frame().hearts, 3);
  for (const arrow of [left, right]) {
    assert.ok(clear.tap(arrow.hit));
    clear.advance(arrow.end + .001);
    assert.equal(clear.frame().results[arrow.id], 'success');
  }
  assert.equal(clear.frame().hearts, 3);

  const miss = start();
  miss.advance(left.end - .005);
  assert.equal(miss.frame().hearts, 3);
  assert.equal(miss.tap(left.end - .003), false);
  miss.advance(left.end + .001);
  assert.equal(miss.frame().results[left.id], 'miss');
  assert.equal(miss.frame().hearts, 2);
  assert.ok(miss.tap(right.hit));
  miss.advance(right.end + .001);
  assert.equal(miss.frame().results[right.id], 'success');
  assert.equal(miss.frame().hearts, 2);
});

test('the second beam breaks on the kick after both arrows and costs one heart on contact', () => {
  const shipping = require('./chart.js');
  const log = shipping.events.find(event => event.id === 'mine-log-two');
  assert.ok(log, 'a second beam is charted');
  const lastArrow = shipping.events.find(event => event.id === 'mine-arrow-right');
  assert.ok(lastArrow.end < log.start);
  assert.ok(shipping.moments.fogReveal < log.beam.release);
  assert.equal(log.beam.release, 15.43);
  const hanging = shipping.mineLogMotion(15.42, log);
  const breaking = shipping.mineLogMotion(15.49, log);
  assert.equal(hanging.leftHeight, hanging.rightHeight);
  assert.ok(breaking.leftHeight < breaking.rightHeight);
  assert.equal(shipping.mineLogMotion(log.end, log).lead, 0);
  assert.ok(shipping.mineLogMotion(log.end + .12, log).lead < -1);

  const start = () => {
    const run = createRun(shipping);
    for (const cue of shipping.events.filter(event => event.end < log.start && event.action !== 'run-under')) assert.ok(run.tap(cue.hit));
    return run;
  };
  const clear = start();
  assert.ok(clear.tap(log.beam.release));
  clear.advance(log.end + .001);
  assert.equal(clear.frame().results[log.id], 'success');
  assert.equal(clear.frame().hearts, 3);

  const miss = start();
  miss.advance(log.end - .001);
  assert.equal(miss.frame().hearts, 3);
  miss.advance(log.end + .001);
  assert.equal(miss.frame().results[log.id], 'miss');
  assert.equal(miss.frame().last.at, log.end);
  assert.equal(miss.frame().hearts, 2);
});

test('the fog gate opens halfway and the run enters it without a tap or damage', () => {
  const shipping = require('./chart.js');
  const crossing = shipping.moments.fogGateCrossing;
  assert.equal(crossing, shipping.sections.find(section => section.id === 'guard').start);
  assert.equal(shipping.fogGate(shipping.moments.fogGateStart).open, 0);
  assert.ok(shipping.fogGate(16.55).open > 0 && shipping.fogGate(16.55).open < .5);
  assert.equal(shipping.fogGate(crossing).open, .5);

  const run = createRun(shipping);
  for (const cue of shipping.events.filter(event => event.end < 16 && event.action !== 'run-under')) assert.ok(run.tap(cue.hit));
  run.advance(crossing - .08);
  assert.equal(run.frame().promptId, null);
  run.advance(crossing + .02);
  assert.equal(run.frame().section.id, 'guard');
  assert.equal(run.frame().jumpPower, 0);
  assert.equal(run.frame().hearts, 3);

  const guard = shipping.events.filter(event => event.section === 'guard');
  for (const cue of guard) assert.ok(run.tap(Math.min(cue.hit, cue.inputEnd ?? Infinity)));
  run.advance(23.81);
  assert.equal(run.frame().section.id, 'turn');
  assert.equal(run.frame().hearts, 3);
});

test('travel slows inside the fog and returns to running speed ahead of the guardian', () => {
  const { fogTraversal, moments, events } = require('./chart.js');
  assert.equal(typeof fogTraversal, 'function');
  const crossing = moments.fogGateCrossing;
  assert.equal(fogTraversal(crossing - .1).travelTime, crossing - .1);
  assert.equal(fogTraversal(crossing).travelTime, crossing);
  assert.equal(fogTraversal(crossing).pace, 1);

  const firstStep = fogTraversal(17.68);
  const secondStep = fogTraversal(18.08);
  assert.ok(firstStep.pace < .4);
  assert.ok(secondStep.travelTime - firstStep.travelTime < .16);
  assert.ok(firstStep.density > .9 && secondStep.density > .9);

  const exit = fogTraversal(18.96);
  assert.equal(exit.density, 0);
  assert.equal(exit.pace, 1);
  assert.ok(exit.travelTime > secondStep.travelTime);
  assert.ok(Math.abs(fogTraversal(19.06).travelTime - exit.travelTime - .1) < .00001);
  const hammer = events.find(event => event.id === 'guard-hammer');
  assert.equal(fogTraversal(hammer.hit).pace, 1);
  assert.equal(fogTraversal(hammer.hit).density, 0);

  for (let at = crossing; at < 18.96; at += .025) {
    const { travelTime, pace } = fogTraversal(at);
    const derivative = (fogTraversal(at+.00001).travelTime - travelTime) / .00001;
    assert.ok(derivative > 0 && Math.abs(derivative - pace) < .001);
  }
});

test('the guardian hammer accepts an early tap and a late tap on the end of the word', () => {
  const shipping = require('./chart.js');
  const hammer = shipping.events.find(event => event.id === 'guard-hammer');
  assert.equal(hammer.hit,18.86);
  const start = () => createRun(shipping, {checkpoint:{section:'guard'}});

  for (const tap of [18.26,18.86,19.07]) {
    const run = start();
    assert.ok(run.tap(tap));
    run.advance(19.14);
    assert.equal(run.frame().results[hammer.id],'success');
    assert.equal(run.frame().hearts,3);
  }

  const miss = start();
  miss.advance(19.08);
  assert.equal(miss.frame().hearts,3);
  assert.equal(miss.frame().promptId,hammer.id);
  miss.advance(19.10);
  assert.equal(miss.frame().hearts,2);
  assert.equal(miss.frame().last.at,19.10);
  assert.equal(miss.tap(19.12),false);
});

test('the guardian dodge bursts left at the tap and bursts back only after the blow', () => {
  const { guardDash } = require('./chart.js');
  const hit = 18.86;
  const press = 18.47;
  assert.equal(typeof guardDash, 'function');
  assert.equal(guardDash(press - .001, hit, press).offset, 0);
  assert.equal(guardDash(press, hit, press).offset, 0);
  assert.equal(guardDash(press + .04, hit, press).direction, -1);
  assert.ok(guardDash(press + .04, hit, press).offset > 30);
  const safe = guardDash(press + .09, hit, press);
  assert.ok(safe.offset >= 70);
  assert.equal(guardDash(hit, hit, press).offset, safe.offset);
  assert.equal(guardDash(hit + .11, hit, press).offset, safe.offset);
  const returnStart = guardDash(hit, hit, press).returnAt;
  assert.equal(guardDash(returnStart + .04, hit, press).direction, 1);
  assert.ok(guardDash(returnStart + .04, hit, press).offset < safe.offset * .64);
  assert.equal(guardDash(returnStart + .10, hit, press).offset, 0);
  assert.equal(guardDash(19.05,hit,19.05).offset,0);
  assert.equal(guardDash(19.09,hit,19.05).direction,-1);
  assert.ok(guardDash(19.11,hit,19.05).offset>60);
  assert.ok(guardDash(19.11,hit,19.05).returnAt>19.12);
});

test('the wall flame gives the side dodge and delayed gap separate input beats', () => {
  const shipping = require('./chart.js');
  const arena = shipping.events.filter(event => event.section === 'guard');
  assert.deepEqual(arena.map(event => [event.id,event.hit]), [
    ['guard-hammer',18.86], ['guard-side',20.57],
    ['guard-flame',21.43], ['guard-gap',22.29], ['guard-roll',23.14],
  ]);
  const [centre,side,flame,gap,roll] = arena;
  const {on,burn,off}=flame.wallFlame;
  const {guardFlamePressure}=shipping;
  assert.ok(on < centre.hit && side.end+.26 < flame.start);
  assert.equal(guardFlamePressure(on-.001,flame),0);
  assert.ok(guardFlamePressure(19.34,flame)>.5,'the approaching flame is already lit');
  assert.ok(guardFlamePressure(side.hit,flame)>.5,'the flame stays lit through the side attack');
  assert.ok(guardFlamePressure(flame.start,flame)>.5);
  assert.ok(guardFlamePressure(burn,flame)>.8);
  assert.equal(guardFlamePressure(off,flame),0);
  assert.ok(flame.hit < burn && burn < flame.end && flame.end < off && off < gap.start);
  assert.ok(flame.start + (flame.hit-flame.start) + flame.jumpArc[1] > off);
  assert.equal(roll.rolling.release, 21.86);
  assert.equal(roll.rolling.victim, 22.71);
  const hanging = shipping.guardRollMotion(21.86,roll);
  const rolling = shipping.guardRollMotion(22.40,roll);
  const victim = shipping.guardRollMotion(22.71,roll);
  assert.ok(hanging.lead > rolling.lead && rolling.lead > victim.lead);
  assert.ok(hanging.leftHeight > rolling.leftHeight);
  assert.equal(victim.lead,roll.rolling.victimLead);
  assert.equal(shipping.guardRollMotion(roll.end,roll).lead,0);

  const start = () => createRun(shipping, {checkpoint:{section:'guard'}});
  for (const flameTap of [flame.start+.001,flame.hit,flame.inputEnd-.001]) {
    const clear = start();
    for (const cue of [centre,side]) assert.ok(clear.tap(cue.hit-.04));
    clear.advance(flame.start-.001);
    assert.equal(clear.frame().promptId,null,'the wall heats up before the jump prompt');
    assert.ok(clear.tap(flameTap));
    clear.advance(flame.end+.001);
    assert.equal(clear.frame().results[flame.id],'success');
    for (const cue of [gap,roll]) assert.ok(clear.tap(cue.hit-.04));
    clear.advance(23.81);
    assert.equal(clear.frame().section.id,'turn');
    assert.equal(clear.frame().hearts,3);
  }

  const miss = start();
  for (const cue of [centre,side]) assert.ok(miss.tap(cue.hit-.06));
  miss.advance(burn+.004);
  assert.equal(miss.frame().hearts,3,'the first target burns before the player');
  miss.advance(flame.end+.001);
  assert.equal(miss.frame().hearts,2);
  assert.equal(miss.frame().recovery.kind,'hit');
  assert.ok(miss.frame().recovery.until < gap.start);
  assert.ok(miss.tap(gap.hit));
  assert.ok(miss.tap(roll.hit));
  miss.advance(23.81);
  assert.equal(miss.frame().results[gap.id],'success');
  assert.equal(miss.frame().hearts,2);

  const fall = start();
  for (const cue of [centre,side,flame]) assert.ok(fall.tap(cue.hit-.06));
  fall.advance(gap.end+.001);
  assert.equal(fall.frame().hearts,2);
  assert.equal(fall.frame().recovery.kind,'pit');
  fall.advance(23.81);
  assert.equal(fall.frame().results[roll.id],'skipped','the usual pit recovery covers the rolling log');
});

test('the first guardian stays ablaze through landing before the bones crumble', () => {
  const {events,guardBurnPose}=require('./chart.js');
  const flame=events.find(event=>event.id==='guard-flame');
  const log=events.find(event=>event.id==='guard-roll');
  const {burn}=flame.wallFlame;
  const pose=at=>guardBurnPose(at-burn);

  const first=pose(burn);
  assert.equal(first.raise,0);
  assert.equal(first.bare,0);
  const handsUp=pose(21.70);
  assert.equal(handsUp.raise,1);
  assert.ok(handsUp.bare<.25 && handsUp.fire>.8);
  const onFireAfterLanding=pose(21.88);
  assert.equal(onFireAfterLanding.raise,1);
  assert.ok(onFireAfterLanding.bare>handsUp.bare && onFireAfterLanding.bare<1);
  assert.ok(onFireAfterLanding.fire>.6);
  const skeleton=pose(22.045);
  assert.equal(skeleton.bare,1);
  assert.equal(skeleton.crumbleAge,0);
  const falling=pose(22.28);
  assert.ok(falling.collapse>0 && falling.crumbleAge>0);
  assert.ok(pose(log.rolling.victim).ended);
});

test('an ordinary hit ejects the runner, skips contacts during the return and restores control', () => {
  const nearby={id:'nearby',section:'mine',start:1.88,hit:1.97,end:2.05,action:'jump'};
  const run = createRun({...chart,events:[runnerEvents[0],nearby,...chart.events.slice(1)]});
  run.advance(1.801);
  const exit=run.frame().recovery;
  assert.equal(exit.kind,'hit');
  assert.equal(exit.at,1.8);
  assert.ok(exit.until>nearby.end);
  assert.equal(run.frame().hearts,2);
  assert.equal(run.tap(1.99),false);
  run.advance(2.06);
  assert.equal(run.frame().results.nearby,'skipped');
  assert.equal(run.frame().last.event.id,'log');
  assert.equal(run.frame().hearts,2);
  assert.ok(run.tap(3.1));
});

test('runner protection outlasts the return without blocking successful taps', () => {
  const shipping=require('./chart.js');
  const [first,second,log]=shipping.events;
  const run=createRun(shipping);
  run.advance(first.end);
  const recovery=run.frame().recovery;
  assert.equal(recovery.until,first.end+first.recoverFor);
  run.advance(second.end);
  assert.equal(run.frame().results[second.id],'skipped');
  assert.equal(run.frame().hearts,2);
  assert.equal(run.frame().recovery.protectedUntil,recovery.fadeUntil+1);
  run.advance(recovery.protectedUntil+.01);
  assert.equal(run.frame().recovery,null);
  run.advance(log.end);
  assert.equal(run.frame().results[log.id],'miss');
  assert.equal(run.frame().hearts,1);

  const controlled=createRun(shipping);
  controlled.advance(first.end);
  assert.equal(controlled.tap(second.hit),true);
  controlled.advance(second.end);
  assert.equal(controlled.frame().results[second.id],'success');
  assert.equal(controlled.frame().hearts,2);

  const extended=createRun(chart);
  extended.advance(runnerEvents[1].end);
  assert.ok(extended.frame().time>extended.frame().recovery.fadeUntil);
  assert.equal(extended.frame().results.spikes,'skipped');
  assert.equal(extended.frame().hearts,2);
});

test('the last heart triggers an ejection without a return to the track', () => {
  const run=createRun(defeatChart);
  run.advance(6.801);
  assert.equal(run.frame().hearts,0);
  assert.equal(run.frame().recovery.kind,'hit');
  assert.equal(run.frame().recovery.fatal,true);
  assert.equal(run.frame().phase,'running');
  run.advance(8);
  assert.equal(run.phase,'defeated');
  assert.equal(run.frame().section.id,'mine');
});

test('presses between cues jump immediately and retrigger in the air', () => {
  const run = createRun(chart);
  assert.equal(run.tap(.25), false);
  run.advance(.34);
  assert.ok(run.frame().jumpPower > .5);
  const height = run.frame().jumpPower;
  assert.equal(run.tap(.34), false);
  assert.equal(run.frame().jumpPower, height);
  run.advance(.43);
  assert.ok(run.frame().jumpPower > height);
  run.advance(.99);
  assert.equal(run.frame().jumpPower, 0);
  assert.deepEqual(run.takeSignals().map(({ type }) => type), ['jump', 'jump', 'land']);
  run.advance(1.02);
  assert.deepEqual(run.takeSignals(), []);
});

test('runner mis-taps block a cue until the player stops pressing', () => {
  const run = createRun(chart, { runnerTapRules: true });
  assert.equal(run.tap(.82), false);
  for (const at of [1.01, 1.3, 1.54, 1.78]) assert.equal(run.tap(at), false);
  run.advance(1.81);
  assert.equal(run.frame().results.log, 'miss');
  assert.equal(run.frame().hearts, 2);
  assert.equal(run.takeSignals().find(signal => signal.event?.id === 'log').tapResult, 2);

  const retry = createRun(chart, { runnerTapRules: true });
  retry.tap(.6);
  assert.equal(retry.tap(1.25), true);
  retry.advance(1.81);
  assert.equal(retry.frame().results.log, 'success');
});

test('a running jump keeps its original trajectory until landing', () => {
  const run = createRun(chart, { runnerTapRules: true });
  const reference = createRun(chart, { runnerTapRules: true });
  run.tap(.25);
  reference.tap(.25);
  run.tap(.34);
  run.advance(.43);
  reference.advance(.43);
  assert.equal(run.frame().jumpAt, .25);
  assert.equal(run.frame().jumpPower, reference.frame().jumpPower);
  run.advance(.84);
  assert.equal(run.frame().jumpPower, 0);
  assert.deepEqual(run.takeSignals().map(({type}) => type), ['jump', 'land']);
  assert.equal(run.tap(1.1), true);
  assert.equal(run.tap(1.22), false, 'a successful cue also spends the jump until landing');
  assert.equal(run.frame().jumpAt, 1.1);
});

test('a runner dropping from the swamp ledge cannot hop again before the floor', () => {
  const shipping = require('./chart.js');
  const ledge = shipping.events.find(event => event.id === 'warrior-platform');
  const storm = shipping.events.find(event => event.id === 'warrior-storm');
  const enter = at => {
    const run = createRun(shipping, { checkpoint: { section: 'platform' }, runnerTapRules: true });
    assert.equal(run.tap(at), true);
    return run;
  };
  const tap = 42.94;
  const run = enter(tap);
  const deck = shipping.swampDeck(43.95, ledge, tap);
  assert.ok(deck.leaveAt < 43.95 && 43.95 < deck.groundAt);
  assert.equal(run.tap(43.95), false);
  assert.equal(run.frame().jumpAt, undefined);
  run.advance(44.05);
  assert.equal(run.frame().jumpPower, 0);

  const clean = enter(tap);
  assert.equal(clean.tap(storm.start + .03), true);
  assert.equal(clean.frame().inputs[storm.id], storm.start + .03);
});

test('the flower launch keeps its scripted arc despite an extra jump input', () => {
  const shipping = require('./chart.js');
  const run = createRun(shipping, { checkpoint: { section: 'platform' }, runnerTapRules: true });
  for (const cue of shipping.events.filter(event => event.section === 'platform')) {
    assert.equal(run.tap((cue.inputStart ?? cue.start) + .08), true);
  }
  const inFlight = (shipping.moments.flowerJump + shipping.moments.flowerLand) / 2;
  assert.equal(shipping.swampBloomPose(inFlight).jumping, true);
  assert.equal(run.tap(inFlight), false);
  assert.equal(run.frame().jumpAt, undefined);
  run.advance(shipping.moments.flowerLand);
  assert.equal(run.frame().jumpPower, 0);
});

test('the rolling log accepts a timely cue before the previous jump lands', () => {
  const shipping = require('./chart.js');
  const [hammer, side, flame, gap, roll] = shipping.events.filter(event => event.section === 'guard');
  const run = createRun(shipping, { checkpoint: { section: 'guard' }, runnerTapRules: true });
  for (const cue of [hammer, side, flame]) assert.equal(run.tap(cue.hit - .06), true);
  const gapTap = gap.end - .003;
  const rollTap = roll.start + .006;
  assert.equal(run.tap(gapTap), true);
  assert.equal(run.tap(rollTap), true);
  assert.equal(run.frame().jumpAt, gapTap, 'the second input waits for the landing');
  run.advance(rollTap + .1);
  assert.ok(run.frame().jumpAt > rollTap, 'the second jump starts after the shown tap');
  run.advance(roll.end);
  assert.equal(run.frame().results[roll.id], 'success');
  assert.equal(run.frame().hearts, 3);
});

test('the shipping runner rejects sustained spam but clears each authored timing window', () => {
  const shipping = require('./chart.js');
  const intro = shipping.sections.find(section => section.id === 'intro').start;
  for (const interval of [.05, .1, .2, .35, .45]) {
    const spam = createRun(shipping, { runnerTapRules: true });
    for (let at=0; at<intro && spam.phase==='running'; at+=interval) spam.tap(at);
    assert.equal(spam.phase, 'defeated', 'spam interval ' + interval);
    assert.equal(spam.frame().hearts, 0);
  }
  const clean = createRun(shipping, { runnerTapRules: true, tapRules: true, campaignScoring: true });
  for (const event of shipping.events) {
    const from = event.inputStart ?? event.start;
    const until = event.inputEnd ?? event.end;
    const at = from + (until - from) * .26;
    clean.advance(at);
    if (clean.frame().promptId === event.id) assert.equal(clean.tap(at), true, event.id);
  }
  clean.advance(shipping.duration);
  assert.equal(clean.phase, 'complete');
  assert.equal(clean.frame().hearts, 3);
  assert.equal(clean.frame().gukHP, 100);
  assert.equal(clean.frame().score, 7980);
});

test('five fire skulls keep the musical contact and each missed skull can cost a heart', () => {
  const shipping=require('./chart.js');
  const skulls=shipping.events.filter(cue=>cue.section==='fire');
  assert.deepEqual(skulls.map(({hit})=>hit),[30.42,30.85,31.28,31.71,32.13]);
  assert.ok(skulls.every(cue=>cue.skull.release<cue.hit));
  for (const [index,cue] of skulls.entries()) {
    const contact=shipping.skullRoute(cue.hit,skulls,{},{},true);
    assert.equal(contact.height,cue.skull.height);
    assert.equal(contact.landAge,0);
    if(index) {
      assert.ok(contact.height>skulls[index-1].skull.height);
      assert.ok(shipping.skullRoute(cue.hit-.12,skulls,{},{},true).airborne);
    }
  }
  assert.ok(skulls.at(-1).end<shipping.moments.pyroKick);
  assert.equal(shipping.sections.find(section=>section.id==='water').start,34);
  for (const missed of skulls) {
    const run=createRun(shipping,{checkpoint:{section:'fire'}});
    for (const cue of skulls) {
      if (cue===missed) break;
      assert.ok(run.tap(cue.inputEnd - .027));
    }
    run.advance(missed.end-.01);
    assert.equal(run.frame().hearts,3);
    run.advance(missed.end);
    assert.equal(run.frame().hearts,2);
    assert.equal(run.frame().recovery.at,missed.end);
  }
});

test('the fire approach and skull course move at the normal runner speed', () => {
  const { fireTravel, events, skullDeck } = require('./chart.js');
  const baseSpeed = (fireTravel(29) - fireTravel(28)) / 1;
  assert.ok(Math.abs(baseSpeed - 8.6) < 1e-8);
  const first = events.find(cue => cue.skull);
  for (const time of [29.3, 29.76, 30.22, 30.42, 30.85, 31.28, 31.71, 32.13, 32.48]) {
    const interval = .04;
    const distance = fireTravel(time + interval) - fireTravel(time);
    const deckMovement = skullDeck(first, time).near - skullDeck(first, time + interval).near;
    assert.ok(Math.abs(distance - baseSpeed * interval) < 1e-8, `camera speed at ${time}`);
    assert.ok(Math.abs(deckMovement - distance) < 1e-8, `deck speed at ${time}`);
  }
});

test('the fire platforms provide a grounded step and a full jump across each world-space gap', () => {
  const shipping = require('./chart.js');
  const skulls = shipping.events.filter(cue => cue.section === 'fire');
  const at = time => shipping.skullRoute(time, skulls, {}, {}, true);
  for (const [index, cue] of skulls.entries()) {
    const deck = shipping.skullDeck(cue, cue.hit);
    assert.ok(deck.far - deck.near >= 1.6);
    assert.equal(at(cue.hit + .11).onDeck, cue);
    assert.equal(at(cue.hit + .11).lane, deck.lane);
    assert.equal(at(cue.hit + .11).height, cue.skull.height);
    assert.equal(at(cue.hit + .11).airborne, false);
    const next = skulls[index + 1];
    if (!next) continue;
    const gap = shipping.skullDeck(next, cue.hit).near - deck.far;
    assert.ok(gap >= 1.6 && gap < 2.4);
    assert.notEqual(shipping.skullDeck(next, cue.hit).lane, deck.lane);
    assert.ok(at(cue.hit + .24).airborne);
    assert.ok(at(cue.hit + .24).height >= next.skull.height + 16);
  }
  const settled = at(skulls.at(-1).hit + .17);
  assert.equal(settled.onDeck, skulls.at(-1));
  assert.ok(at(shipping.moments.pyroKick - .10).finishing);
  const first = skulls[0];
  const finalTap = first.inputEnd - .01;
  const lateLanding = Math.max(first.hit, finalTap + .135);
  const late = shipping.skullRoute(lateLanding, skulls, { [first.id]: finalTap }, {}, false);
  const lateDeck = shipping.skullDeck(first, lateLanding);
  assert.equal(late.onDeck, first);
  assert.ok(late.offset > lateDeck.near && late.offset < lateDeck.far);
});

test('the pyromancer impact has a hold, then submersion precedes the skeleton', () => {
  const { moments, pyroWaterPose } = require('./chart.js');
  assert.equal(moments.pyroKick, 32.56);
  assert.ok(moments.pyroDrop - moments.pyroKick >= .30);
  assert.ok(moments.pyroSplash - moments.pyroDrop >= 1);
  assert.deepEqual(pyroWaterPose(moments.pyroSplash), { age: 0, bodyDip: 0, riderDip: 0, bones: 0 });
  const firstContact = pyroWaterPose(moments.pyroSplash + .08);
  assert.ok(firstContact.bodyDip > firstContact.riderDip);
  assert.equal(firstContact.bones, 0);
  const underwater = pyroWaterPose(moments.pyroSplash + .14);
  assert.ok(underwater.bodyDip > .8 && underwater.riderDip > .8);
  assert.ok(underwater.bones > 0 && underwater.bones < 1);
  assert.deepEqual([pyroWaterPose(moments.surfLaunch).bodyDip,pyroWaterPose(moments.surfLaunch).bones],[0,1]);
});

test('a jump cue responds at the press and still resolves on its original beat', () => {
  const run = createRun(chart);
  assert.equal(run.tap(1.05), true);
  run.advance(1.15);
  assert.ok(run.frame().jumpPower > .4);
  assert.equal(run.frame().results.log, undefined);
  assert.equal(run.tap(1.15), false);
  run.advance(1.4);
  assert.equal(run.frame().results.log, 'success');
});

test('dash, boxing and watch controls do not trigger free jumps', () => {
  const dash = createRun(chart, { checkpoint: { section: 'rot' } });
  assert.equal(dash.tap(22.1), true);
  dash.advance(22.2);
  assert.equal(dash.frame().jumpPower, 0);
  const box = createRun(chart, { checkpoint: { section: 'bulldog' } });
  assert.equal(box.tap(fightEvents[0].start + .1), true);
  box.advance(fightEvents[0].start + .2);
  assert.equal(box.frame().jumpPower, 0);
  const watch = createRun(chart, { mode: 'watch' });
  assert.equal(watch.tap(.25), false);
  watch.advance(.34);
  assert.equal(watch.frame().jumpPower, 0);
});


function checkerRun(options = {}) {
  const chart = require('./chart.js');
  return createRun(chart, {
    checkpoint: { section: 'turn' }, checkerJumps: true, tapRules: true, ...options,
  });
}


test('checker jumps respond on the turn and reach every slab from the outgoing edge', () => {
  const run = checkerRun({ runnerTapRules: true });
  assert.equal(run.tap(24.10), true);
  assert.equal(run.frame().checker.airborne, true);
  assert.equal(run.tap(24.30), false);
  run.advance(24.76);
  assert.equal(run.frame().checker.airborne, false);
  assert.deepEqual({ ...run.frame().inputs }, {});
  assert.equal(run.frame().promptId, null);

  assert.equal(run.tap(25.16), true);
  assert.equal(run.frame().checker.launchAt, 25.16);
  assert.equal(run.tap(25.60), false);
  assert.equal(run.frame().results['step-one'], undefined);
  run.advance(25.80);
  assert.equal(run.frame().results['step-one'], 'success');
  assert.equal(run.frame().checker.lane, -.76);
  assert.equal(run.tap(25.93), true);
  assert.equal(run.tap(26.04), false);
  run.advance(26.60);
  assert.equal(run.frame().checker.lane, .76);
  assert.equal(run.frame().results['step-two'], 'success');
  assert.equal(run.tap(26.70), true);
  run.advance(27.36);
  const frame = run.frame();
  assert.equal(frame.results['step-three'], 'success');
  assert.equal(frame.checker.lane, 0);
  assert.ok(frame.collected['step-three'] >= 27.3);
  assert.equal(frame.hearts, 3);
  assert.equal(run.takeSignals().filter(signal => signal.type === 'reward').length, 1);
  run.advance(27.70);
  assert.equal(run.frame().section.id, 'fire');
});

test('the middle of the left slab reaches the visible leading edge of the right slab', () => {
  const run = checkerRun();
  const { events, runnerSpeed } = require('./chart.js');
  const left = events.find(event => event.id === 'step-one');
  const center = left.hit + (left.platform.length / 2 - .70) / runnerSpeed;
  assert.equal(run.tap(25.10), true);
  assert.equal(run.tap(center), true);
  run.advance(center + .64);
  assert.equal(run.frame().results['step-two'], 'success');
  assert.equal(run.frame().checker.footing, 1);
  assert.equal(run.frame().checker.lane, .76);
});

test('a short jump to the left slab skips it and gives a new takeoff from the right slab', () => {
  const run = checkerRun();
  assert.equal(run.tap(24.70), true);
  run.advance(25.36);
  assert.equal(run.frame().checker.fall, 'short');
  assert.equal(run.frame().hearts, 2);
  assert.equal(run.tap(25.60), false);
  run.advance(25.83);
  const waiting = run.frame();
  assert.equal(waiting.checker.fall, 'short');
  assert.equal(waiting.checker.position, waiting.time);
  assert.equal(run.tap(25.90), false);
  run.advance(26.42);
  const landed = run.frame().checker;
  assert.equal(landed.footing, 1);
  assert.equal(landed.lane, .76);
  assert.ok(landed.position < 26.44);
  assert.equal(run.frame().results['step-one'], 'miss');
  assert.equal(run.frame().results['step-two'], 'skipped');
  assert.equal(run.tap(26.65), true);
  run.advance(27.30);
  assert.equal(run.frame().results['step-three'], 'success');
  assert.equal(run.frame().checker.lane, 0);
  assert.deepEqual(run.takeSignals().filter(signal => signal.fall).map(signal => signal.damage), [1]);

  const clean = checkerRun();
  for (const press of [25.10, 25.785, 26.65]) assert.equal(clean.tap(press), true);
  clean.advance(27.30);
  assert.equal(clean.frame().results['step-three'], 'success');
  assert.equal(run.frame().last.at, clean.frame().last.at);
  run.advance(27.90);
  clean.advance(27.90);
  assert.equal(run.frame().section.id, 'fire');
  assert.equal(run.frame().sectionEnteredAt, clean.frame().sectionEnteredAt);
});

test('missing the right slab skips its landing and returns at the start of the center slab', () => {
  const run = checkerRun();
  assert.equal(run.tap(25.045), true);
  assert.equal(run.tap(25.70), true);
  run.advance(26.37);
  assert.equal(run.frame().checker.fall, 'short');
  assert.equal(run.frame().results['step-two'], 'miss');
  assert.equal(run.frame().hearts, 2);
  assert.equal(run.tap(26.60), false);
  run.advance(26.95);
  assert.equal(run.frame().checker.position, run.frame().time);
  assert.equal(run.frame().checker.fall, 'short');
  run.advance(27.21);
  assert.equal(run.frame().checker.footing, 1);
  assert.equal(run.frame().checker.lane, 0);
  assert.equal(run.frame().results['step-three'], 'skipped');
  assert.equal(run.frame().collected['step-three'], undefined);
  assert.equal(run.tap(27.28), true);
  run.advance(28.10);
  assert.equal(run.frame().section.id, 'fire');
  assert.equal(run.frame().hearts, 2);
});

test('a missed jump toward the final slab returns the runner onto the exit floor', () => {
  const run = checkerRun();
  assert.equal(run.tap(25.10), true);
  assert.equal(run.tap(25.785), true);
  assert.equal(run.tap(26.43), true);
  run.advance(27.08);
  const fall = run.frame().checker;
  assert.equal(fall.fall, 'short');
  assert.equal(run.frame().hearts, 2);
  run.advance(27.43);
  const returnPose = run.frame().checker;
  assert.equal(returnPose.returning, true);
  assert.equal(returnPose.lane, 0);
  assert.ok(returnPose.height > 0 && returnPose.height < 30);
  assert.ok(returnPose.position > fall.position + .10);
  run.advance(27.60);
  assert.equal(run.frame().checker.height, 0);
  assert.equal(run.frame().checker.airborne, false);
  run.advance(27.80);
  assert.equal(run.frame().section.id, 'fire');
  assert.equal(run.frame().results['step-three'], 'miss');
  assert.deepEqual(run.takeSignals().filter(signal => signal.fall).map(signal => signal.damage), [1]);
});

test('walking off twice skips the missed slab without charging another heart for the assisted landing', () => {
  const run = checkerRun();
  run.advance(26.42);
  assert.equal(run.frame().results['step-one'], 'miss');
  assert.equal(run.frame().checker.lane, .76);
  assert.equal(run.frame().hearts, 2);
  run.advance(27.80);
  assert.equal(run.phase, 'running');
  assert.equal(run.frame().section.id, 'fire');
  assert.equal(run.frame().hearts, 1);
  assert.deepEqual({ ...run.frame().results }, {
    'step-one': 'miss', 'step-two': 'skipped', 'step-three': 'miss',
  });
});

test('the chess-floor platforms keep their three cues and expose a landing long enough to read', () => {
  const {events,stepPlatformPose,stepRoute}=require('./chart.js');
  const steps=events.filter(event=>event.section==='turn');
  assert.deepEqual(steps.map(event=>event.hit),[25.70,26.35,26.99]);
  assert.ok(steps[0].platform.lane<0 && steps[1].platform.lane>0);
  assert.equal(steps[2].platform.lane,0);
  const input=Object.fromEntries(steps.map(event=>[event.id,event.hit-.33]));
  assert.equal(stepRoute(25.1,steps,{}).lane,0);
  const flight=stepRoute(25.54,steps,input);
  assert.ok(flight.airborne && steps[0].platform.lane<flight.lane && flight.lane<0);
  for (const step of steps) {
    const land=stepRoute(step.hit+.16,steps,input);
    assert.equal(land.lane,step.platform.lane);
    assert.equal(land.height,step.platform.height);
    assert.equal(land.airborne,false);
  }
  assert.ok(stepRoute(26.56,steps,{'step-one':input['step-one']}).lane<0);
  const afterMiss=stepRoute(26.95,steps,{'step-one':input['step-one'],'step-three':26.90},{'step-two':'miss'});
  assert.equal(afterMiss.lane,0);
  assert.ok(steps[0].platform.height < steps[1].platform.height);
  assert.ok(steps[0].platform.height>=26);
  assert.ok(steps[2].platform.height > steps[1].platform.height);
  for (let index=1;index<steps.length;index++) {
    const previous=steps[index-1], next=steps[index];
    assert.ok((next.hit-previous.hit)*8.6-previous.platform.length>=2.6);
  }
  const early=Object.fromEntries(steps.map(event=>[event.id,event.start+.035]));
  for (const step of steps.slice(0,2)) {
    const planted=stepRoute(step.hit+.155,steps,early);
    assert.equal(planted.airborne,false);
    assert.equal(planted.height,step.platform.height);
    assert.equal(planted.lane,step.platform.lane);
  }
  for (const step of steps) {
    assert.equal(stepPlatformPose(step.start-.14,step).vigil,0);
    assert.ok(stepPlatformPose(step.start,step).vigil>0);
    assert.equal(stepPlatformPose(step.hit+.14,step).footing,1);
    const edge=(step.platform.length-stepPlatformPose(step.hit,step).front)/8.6;
    assert.equal(stepPlatformPose(step.hit+edge-.005,step).footing,1);
    assert.equal(stepPlatformPose(step.hit+.43,step).footing,0);
  }
});

test('the third checker platform heals once on landing, including a late tap', () => {
  const shipping = require('./chart.js');
  const third = shipping.events.find(event => event.id === 'step-three');
  assert.equal(third.reward, 'heart');
  for (const press of [third.start + .035, third.inputEnd - .01]) {
    const run = createRun(shipping, { checkpoint: { section: 'guard' } });
    for (const cue of shipping.events.filter(event => event.section === 'guard').slice(1)) assert.ok(run.tap(cue.start + .035));
    for (const cue of shipping.events.filter(event => event.platform).slice(0,2)) assert.ok(run.tap(cue.start + .035));
    assert.ok(run.tap(press));
    const landing = shipping.stepPlatformLanding(third, press);
    run.advance(landing - .002);
    assert.equal(run.frame().hearts, 2);
    assert.ok(!run.frame().collected[third.id]);
    run.advance(landing);
    assert.equal(run.frame().hearts, 3);
    assert.equal(run.frame().collected[third.id], landing);
    run.advance(27.5);
    assert.deepEqual(run.takeSignals().filter(signal => signal.type === 'reward'),
      [{ type: 'reward', reward: 'heart', at: landing }]);
  }
  const miss = createRun(shipping, { checkpoint: { section: 'turn' } });
  miss.advance(27.4);
  assert.ok(!miss.frame().collected[third.id]);
  assert.ok(!miss.takeSignals().some(signal => signal.type === 'reward'));
});

test('the blood veil is an automatic transition between the last platform and the fire cues', () => {
  const shipping=require('./chart.js');
  const fire=shipping.sections.find(section=>section.id==='fire');
  const last=shipping.events.find(event=>event.id==='step-three');
  assert.equal(shipping.moments.bloodVeil,fire.start);
  assert.ok(last.end<fire.start);
  assert.equal(shipping.events.some(event=>event.start<=fire.start && fire.start<=event.end),false);
  const run=createRun(shipping,{checkpoint:{section:'turn'}});
  for(const cue of shipping.events.filter(event=>event.section==='turn')) assert.ok(run.tap(cue.inputEnd-.025));
  run.advance(fire.start+.25);
  assert.equal(run.frame().section.id,'fire');
  assert.equal(run.frame().hearts,3);
  assert.equal(run.frame().promptId,null);
});

test('missed checker and skull takeoffs fall from the previous support and reject very late taps', () => {
  const shipping=require('./chart.js');
  for (const [section,route,cues] of [
    ['turn',shipping.stepRoute,shipping.events.filter(cue=>cue.platform)],
    ['fire',shipping.skullRoute,shipping.events.filter(cue=>cue.skull)],
  ]) {
    for (const index of [0,1]) {
      const run=createRun(shipping,{checkpoint:{section}});
      const cue=cues[index];
      if(index) assert.ok(run.tap(cues[0].start+.04));
      assert.equal(run.tap(cue.inputEnd+.01),false);
      assert.equal(run.frame().jumpPower,0);
      const inputs=run.frame().inputs;
      const began=route(cue.inputEnd+.011,cues,inputs,{});
      const deeper=route(cue.inputEnd+.15,cues,inputs,{});
      assert.equal(began.falling,true);
      assert.equal(deeper.airborne,false);
      assert.ok(deeper.height < began.height - 18);
      assert.equal(deeper.lane,began.lane);
      run.advance(cue.end);
      assert.equal(run.frame().hearts,2);
      assert.equal(run.frame().recovery.kind,'pit');
      assert.equal(run.frame().recovery.supportLoss,true);
      const skipped=route(cue.end+.12,cues,inputs,{[cue.id]:'skipped'});
      assert.equal(skipped.falling,true);
    }
  }
});

test('a tap before landing queues exactly one jump and leaves a short grounded step', () => {
  const shipping=require('./chart.js');
  for (const [section,route,cues] of [
    ['turn',shipping.stepRoute,shipping.events.filter(cue=>cue.platform)],
    ['fire',shipping.skullRoute,shipping.events.filter(cue=>cue.skull)],
  ]) {
    const [first,second]=cues;
    const run=createRun(shipping,{checkpoint:{section}});
    const firstPress=first.inputStart+.023;
    const buffered=second.inputStart+.012;
    assert.ok(firstPress<first.start && buffered<second.start);
    assert.ok(run.tap(firstPress));
    assert.ok(run.tap(buffered));
    assert.equal(run.frame().inputs[second.id],buffered);
    assert.equal(run.tap(buffered+.013),false);
    const inputs=run.frame().inputs;
    const firstLanding=first.platform ? first.hit+.12 : first.hit;
    assert.ok(buffered<firstLanding);
    const grounded=route(firstLanding+.034,cues,inputs,{});
    assert.equal(grounded.airborne,false);
    assert.ok(grounded.onDeck===first || grounded.footing===1);
    const takeoff=route(firstLanding+.105,cues,inputs,{});
    assert.ok(takeoff.airborne && takeoff.launchAt<firstLanding+.10);
    assert.ok(takeoff.launchAt>firstLanding);
    run.advance(second.end);
    assert.equal(run.frame().results[second.id],'success');
    assert.equal(run.frame().hearts,3);

    const missing=createRun(shipping,{checkpoint:{section}});
    const afterMissDeadline=first.inputEnd+.017;
    assert.ok(afterMissDeadline>second.inputStart && afterMissDeadline<first.end);
    assert.equal(missing.tap(afterMissDeadline),false);
    assert.equal(missing.frame().inputs[second.id],undefined);
  }
});

test('one jump collects the center river heart, and staying on the raft costs nothing', () => {
  const shipping = require('./chart.js');
  const heart = shipping.events.find(event => event.id === 'water-heart');
  assert.ok(heart);
  for (const press of [heart.start, heart.start+.3, heart.inputEnd]) {
    const run = createRun(shipping, { checkpoint: { section: 'water' } });
    assert.equal(run.frame().promptId, null);
    assert.ok(run.tap(press));
    assert.equal(shipping.riverTakeoff(heart,press),press);
    const takeoff=shipping.riverJump(press+.03,heart,press);
    assert.ok(takeoff.height>2);
    assert.equal(takeoff.lane,0);
    const apex = shipping.riverJump(heart.rewardAt,heart,press);
    assert.equal(apex.height,heart.height);
    assert.equal(apex.lane,0);
    run.advance(heart.rewardAt - .001);
    assert.equal(run.frame().collected[heart.id],undefined);
    run.advance(heart.rewardAt);
    assert.equal(run.frame().collected[heart.id],heart.rewardAt);
    run.advance(heart.landAt);
    assert.equal(shipping.riverJump(heart.landAt,heart,press),null);
    assert.equal(run.frame().hearts, 3);
    assert.deepEqual(run.takeSignals().filter(signal => signal.type === 'reward'),
      [{ type: 'reward', reward: 'heart', at: heart.rewardAt }]);
  }
  const miss = createRun(shipping, { checkpoint: { section: 'water' } });
  assert.equal(miss.tap(heart.start - .05),false);
  assert.equal(miss.tap(heart.inputEnd + .05),false);
  miss.advance(heart.landAt);
  assert.equal(miss.frame().jumpPower, 0);
  assert.equal(miss.frame().results[heart.id],'miss');
  assert.equal(miss.frame().collected[heart.id],undefined);
  assert.equal(miss.frame().hearts, 3);
  assert.equal(miss.frame().recovery, null);
  assert.ok(!miss.takeSignals().some(signal => signal.type === 'reward'));

  const hurt = createRun(shipping, { checkpoint: { section: 'fire' } });
  for (const cue of shipping.events.filter(event => event.skull).slice(0, -1)) assert.ok(hurt.tap(cue.start));
  assert.ok(hurt.tap(heart.start));
  hurt.advance(heart.rewardAt - .001);
  assert.equal(hurt.frame().hearts, 2);
  hurt.advance(heart.rewardAt);
  assert.equal(hurt.frame().hearts, 3);
});

test('the waterfall needs a separate tap and a late missed tap costs one heart', () => {
  const shipping = require('./chart.js');
  const waterfall = shipping.events.find(event => event.river === 'waterfall');
  const checkpoint = { section: 'rock' };
  const miss = createRun(shipping, { checkpoint });
  assert.equal(miss.tap(waterfall.inputEnd + .01), false);
  miss.advance(waterfall.end);
  assert.equal(miss.frame().results[waterfall.id], 'miss');
  assert.equal(miss.frame().recovery.kind, 'pit');
  assert.equal(miss.frame().hearts, 2);
  const run = createRun(shipping, { checkpoint });
  assert.ok(run.tap(waterfall.inputEnd - .02));
  run.advance(waterfall.end);
  assert.ok(shipping.riverJump(waterfall.hit, waterfall, run.frame().inputs[waterfall.id]).height > 0);
  assert.equal(run.frame().results[waterfall.id], 'success');
  assert.equal(run.frame().hearts, 3);
  assert.equal(run.frame().recovery, null);
  run.advance(38.45);
  assert.equal(run.frame().section.id, 'rot');
  const watch = createRun(shipping, { mode: 'watch', checkpoint: { section: 'water' } });
  watch.advance(38.45);
  assert.equal(watch.frame().collected['water-heart'],35.13);
  assert.equal(watch.frame().results[waterfall.id], 'success');
});

test('each sword sequence has one cue and poses windup, strike and recovery around its beat', () => {
  const shipping = require('./chart.js');
  const blades = shipping.events.filter(event => event.blade && event.section !== 'chase');
  assert.deepEqual(blades.map(cue => [cue.hit, cue.action]), [[40.28, 'dash'], [41.56, 'jump'], [41.99,'dash'], [43.27, 'jump'], [44.55,'dash']]);
  assert.deepEqual(blades.map(cue => shipping.swampSlashes[cue.blade].length), [7,6,6,8,12]);
  for (const cue of blades) {
    assert.equal(shipping.swampBlade(cue.hit - .10, cue).pose, 1);
    assert.equal(shipping.swampBlade(cue.hit, cue).pose, cue.blade === 'sweep' ? 3 : 2);
    assert.equal(shipping.swampBlade(cue.hit + .80, cue).pose, 0);
  }
  const run = createRun(shipping, { checkpoint: { section: 'rot' } });
  const [lunge, sweep] = blades;
  run.advance(lunge.hit + .37);
  assert.equal(run.frame().hearts, 2);
  assert.ok(run.tap(sweep.hit - .24));
  run.advance(sweep.hit + .55);
  assert.equal(run.frame().results[sweep.id], 'success');
  assert.equal(run.frame().hearts, 2);
});

test('the pursuit starts inside the petals and has distinct counters and a linked finish', () => {
  const shipping = require('./chart.js');
  const {flowerCross,flowerFlip}=shipping.moments;
  const chase=shipping.sections.find(section=>section.id==='chase');
  assert.ok(flowerCross<flowerFlip && flowerFlip<chase.start);
  assert.equal(shipping.swampPursuit(flowerFlip).opacity,0);
  assert.ok(shipping.swampPursuit(flowerFlip+.65).opacity>.99);
  const cues=shipping.events.filter(cue=>cue.section==='chase' && !cue.pursuitBurst);
  assert.deepEqual(cues.map(cue=>cue.action),['jump','dash','dash','jump','dash','jump','dash','dash','dash-jump']);
  const first=cues.find(cue=>cue.id==='chase-center');
  const low=cues.find(cue=>cue.id==='chase-low');
  const cross=cues.find(cue=>cue.id==='chase-cross');
  for (const [index,cue] of cues.entries()) {
    const beat=(cue.hit-50.13)*140/60;
    assert.ok(Math.abs(beat-Math.round(beat))<.035);
    assert.ok(cue.start>(cues[index-1]?.end ?? chase.start));
    const strokes=shipping.swampStrikeOffsets(cue);
    assert.equal(strokes[0],0);
    assert.ok(strokes.length>=shipping.swampSlashes[cue.blade].length);
  }
  assert.ok(shipping.swampEvade(first.hit,first,first.hit-.18).lane<0);
  assert.ok(shipping.swampEvade(low.hit,low,low.hit-.18).height>35);
  assert.ok(shipping.swampEvade(cross.hit,cross,cross.hit-.18).lane>0);
  assert.ok(shipping.swampPursuit(first.hit,first,false).depth < shipping.swampPursuit(first.start,first,false).depth);
  assert.ok(shipping.swampPursuit(first.hit+.27,first,true).depth > shipping.swampPursuit(first.hit+.27,first,false).depth);
  const run=createRun(shipping,{checkpoint:{section:'chase'}});
  for(const cue of cues.filter(cue=>cue!==first)) assert.ok(run.tap(cue.hit-.12));
  assert.ok(run.tap(shipping.pursuitBurst.hit-.15));
  run.advance(chase.end);
  assert.equal(run.frame().hearts,2);
  assert.equal(run.frame().results[first.id],'miss');
  assert.ok(cues.filter(cue=>cue!==first).every(cue=>run.frame().results[cue.id]==='success'));
});

test('both sword combos accept a tap 300 ms into each prompt and boost the runner from the first jump', () => {
  const shipping = require('./chart.js');
  for (const [firstId, secondId] of [['warrior-low', 'warrior-counter'], ['chase-dash', 'chase-jump']]) {
    const first = shipping.events.find(event => event.id === firstId);
    const second = shipping.events.find(event => event.id === secondId);
    const run = createRun(shipping, {checkpoint:{section:first.section}});
    for (const cue of shipping.events.filter(event => event.section === first.section && event.start < first.start)) {
      assert.equal(run.tap(cue.hit - .12),true);
    }
    assert.equal(run.tap(first.start + .30),true);
    const press=second.start+.30;
    run.advance(press);
    assert.equal(run.frame().promptId,second.id);
    assert.equal(run.tap(press),true);
    const previous=shipping.swampEvade(press,first,run.frame().inputs[first.id]);
    const launch=shipping.swampEvade(press,second,press,previous);
    const rise=shipping.swampEvade(press+.095,second,press,previous);
    assert.ok(launch.boosted);
    assert.equal(launch.height,previous.height);
    assert.ok(rise.height>launch.height+20);
    run.advance(second.end+.001);
    assert.equal(run.frame().hearts,3);
    assert.equal(run.frame().results[second.id],'success');
  }
});

test('a late tap and a high free jump each clear a low sword, while a grounded miss costs one heart', () => {
  const shipping = require('./chart.js');
  const second=shipping.events.find(cue=>cue.id==='chase-jump');
  function prepare() {
    const run=createRun(shipping,{checkpoint:{section:'chase'}});
    for (const cue of shipping.events.filter(event=>event.section==='chase' && event.start<second.start)) {
      assert.equal(run.tap(cue.hit-.19),true);
    }
    return run;
  }
  const late=prepare();
  assert.equal(late.tap(second.hit+.08),true);
  late.advance(second.end);
  assert.equal(late.frame().hearts,3);
  const airborne=prepare();
  const early=second.start-.023;
  assert.equal(airborne.tap(early),false);
  assert.equal(airborne.frame().jumpAt,early);
  airborne.advance(second.end);
  assert.equal(airborne.frame().inputs[second.id],undefined);
  assert.equal(airborne.frame().results[second.id],'success');
  assert.equal(airborne.frame().hearts,3);
  const grounded=prepare();
  assert.equal(grounded.tap(second.end+.025),false);
  assert.equal(grounded.frame().hearts,2);
  assert.equal(grounded.frame().results[second.id],'miss');
});

test('one jump clears the charged dive and breaks the wall on the impact beat', () => {
  const chart = require('./chart.js');
  const { start, charge, dive, hit } = chart.pursuitBurst;
  const burst = chart.events.find(event => event.pursuitBurst);
  const running = chart.swampPursuit(start);
  const rising = chart.swampPursuit(charge);
  const charged = chart.swampPursuit(dive - .015);
  const strike = chart.swampPursuit(hit);
  assert.ok(rising.depth > running.depth + 2 && rising.lift > 45);
  assert.ok(charged.burst.charge > .85);
  assert.ok(strike.depth < running.depth - 2 && strike.lift < 12);
  assert.ok(Math.abs((hit - 50.13) * 140 / 60 - 24) < .035);
  assert.ok(burst.inputStart < dive && burst.inputEnd < hit);
  assert.ok(chart.swampEvade(hit, burst, burst.inputEnd).height > 25);
  assert.equal(burst.breach, true);
  assert.equal(chart.moments.wallBreak, hit);
  assert.equal(chart.events.filter(event => event.breach).length, 1);

  function approach(options = {}) {
    const run = createRun(chart, { checkpoint: { section: 'chase' }, ...options });
    for (const event of chart.events.filter(item => item.section === 'chase' && item.start < burst.start)) {
      assert.equal(run.tap(event.hit - .12), true);
    }
    return run;
  }

  const dodged = approach({ stopOnMissedBreach: true });
  dodged.advance(burst.inputStart + .01);
  assert.equal(dodged.frame().promptId, burst.id);
  assert.equal(dodged.tap(hit - .15), true);
  dodged.advance(hit - .005);
  assert.equal(dodged.frame().results.wall, undefined);
  dodged.advance(hit);
  assert.equal(dodged.frame().results.wall, 'success');
  assert.equal(dodged.frame().last.at, hit);
  assert.equal(dodged.frame().promptId, null);
  assert.equal(dodged.tap(chart.moments.wallLand), false);
  assert.equal(dodged.frame().jumpAt, undefined);
  dodged.advance(62.57);
  assert.equal(dodged.frame().section.id, 'intro');
  assert.equal(dodged.frame().hearts, 3);

  const missed = approach();
  missed.advance(hit);
  assert.equal(missed.frame().results.wall, 'miss');
  assert.equal(missed.frame().hearts, 2);
  missed.advance(62.57);
  assert.equal(missed.frame().section.id, 'intro');
  assert.equal(missed.frame().hearts, 2);

  const stopped = approach({ stopOnMissedBreach: true });
  stopped.advance(hit - .001);
  assert.equal(stopped.frame().phase, 'running');
  stopped.advance(hit);
  assert.equal(stopped.frame().phase, 'defeated');
  assert.equal(stopped.frame().hearts, 0);
  assert.equal(stopped.frame().results.wall, 'miss');
  assert.equal(stopped.frame().recovery.fatal, true);
  stopped.advance(62.57);
  assert.equal(stopped.frame().section.id, 'chase');
  assert.equal(stopped.frame().time, hit);
  assert.notEqual(stopped.checkpoint.section, 'intro');

  const watch = createRun(chart, { mode: 'watch', checkpoint: { section: 'chase' } });
  watch.advance(hit);
  assert.equal(watch.frame().results.wall, 'success');
});

test('a missed Malenia blast takes exactly one heart and survivors cross the wall', () => {
  const chart = require('./chart.js');
  const cues = chart.events.filter(event => event.section === 'chase' && !event.pursuitBurst);
  for (const before of [3, 2, 1]) {
    const run = createRun(chart, { checkpoint: { section: 'chase' }, runnerTapRules: true });
    const missed = ['chase-ignition', 'chase-cross'].slice(0, 3 - before);
    for (const cue of cues) {
      if (missed.includes(cue.id)) continue;
      run.tap(((cue.inputStart ?? cue.start) + (cue.inputEnd ?? cue.end)) / 2);
    }
    run.advance(chart.pursuitBurst.hit - .001);
    assert.equal(run.frame().hearts, before);
    run.takeSignals();
    run.advance(chart.pursuitBurst.hit);
    assert.equal(run.frame().hearts, before - 1);
    const [hit] = run.takeSignals().filter(signal => signal.event?.pursuitBurst);
    assert.equal(hit.damage, 1);
    assert.equal(hit.at, chart.moments.wallBreak);
    run.advance(62.65);
    assert.equal(run.frame().section.id, before > 1 ? 'intro' : 'chase');
    assert.equal(run.frame().phase, before > 1 ? 'running' : 'defeated');
  }
});

test('the previous route preserves the wall input window for old score replays', () => {
  const shipping = require('./chart.js');
  const wall = shipping.previousWall;
  const wallBreak = wall.end;
  const previous = { ...shipping, events: shipping.events.map(event => event.pursuitBurst ? wall : event) };
  assert.equal(wallBreak, 62.19);
  const play=createRun(previous,{checkpoint:{section:'wall'}});
  assert.ok(play.tap(wall.inputEnd-.007));
  assert.equal(play.frame().jumpAt,undefined);
  play.advance(wallBreak-.005);
  assert.equal(play.frame().results.wall,undefined);
  play.advance(wallBreak+.02);
  assert.equal(play.frame().last.at,wallBreak);
  assert.equal(play.frame().results.wall,'success');
  assert.equal(play.frame().hearts,3);
  const miss=createRun(previous,{checkpoint:{section:'wall'}});
  miss.advance(wallBreak-.005);
  assert.equal(miss.frame().hearts,3);
  assert.equal(miss.frame().results.wall,undefined);
  miss.advance(wallBreak);
  assert.equal(miss.frame().last.at,wallBreak);
  assert.equal(miss.frame().hearts,2);
  miss.advance(62.57);
  assert.equal(miss.frame().section.id,'intro');
  const watch=createRun(previous,{mode:'watch',checkpoint:{section:'wall'}});
  watch.advance(wallBreak);
  assert.equal(watch.frame().results.wall,'success');
});

test('MF Guk recovers after an early tap and can still use the end of the window', () => {
  require('../campaign-score.js');
  const chart = require('./chart.js');
  const first = chart.events.find(event => event.id === 'bulldog-kick-2');
  const counter = chart.events.find(event => event.id === 'bulldog-2');
  const run = createRun(chart, { checkpoint: { section: 'intro' }, tapRules: true });
  assert.ok(run.tap(69.19));
  assert.ok(run.tap(70));
  assert.equal(run.tap(first.start - .27), false);
  assert.equal(run.frame().gukHP, 100);
  assert.equal(run.tap(first.start + .05), false);
  assert.equal(run.tap(first.inputEnd - .007), true);
  assert.equal(run.tap(counter.start + .035), true);
});

test('the flower stops the runner and the camera while the track advances, then ejects him toward the chase', () => {
  const { moments, swampBloomPose } = require('./chart.js');
  const { flowerJump, flowerCross, flowerFlip, flowerLand } = moments;
  assert.ok(swampBloomPose((flowerJump + flowerCross) / 2).heroHeight > 20);
  const immersed = swampBloomPose(flowerCross + .13);
  const beforeBurst = swampBloomPose(flowerFlip - .01);
  assert.equal(immersed.inside, true);
  assert.equal(beforeBurst.inside, true);
  assert.equal(immersed.travelTime, beforeBurst.travelTime);
  assert.equal(immersed.z, 0);
  const ejected = swampBloomPose(flowerFlip + .09);
  assert.equal(ejected.inside, false);
  assert.ok(ejected.travelTime > beforeBurst.travelTime);
  assert.ok(ejected.heroHeight > 20);
  assert.equal(swampBloomPose(flowerLand).heroHeight, 0);
  assert.equal(swampBloomPose(flowerFlip + .8).travelTime, flowerFlip + .8);
});

test('both early and late swamp platform jumps land and take an actual step along the deck', () => {
  const shipping = require('./chart.js');
  const cue = shipping.events.find(event => event.deck);
  for (const press of [cue.start, cue.inputEnd - .01]) {
    const run = createRun(shipping, { checkpoint: { section: 'platform' } });
    assert.ok(run.tap(press));
    const { launchAt, landAt, leaveAt, groundAt } = shipping.swampDeck(press, cue, press);
    assert.ok(shipping.swampDeck((launchAt + landAt)/2, cue, press).air);
    for (const at of [landAt, landAt + .12, leaveAt - .01]) {
      const step = shipping.swampDeck(at, cue, press);
      assert.equal(step.ride, true);
      assert.equal(step.lift, cue.deck.height);
      assert.ok(step.near < 0 && step.far > 0);
    }
    const off = shipping.swampDeck(leaveAt + .12, cue, press);
    assert.ok(!off.ride && off.lift < cue.deck.height && off.lift > 0);
    assert.equal(shipping.swampDeck(groundAt, cue, press).lift, 0);
    run.advance(leaveAt);
    assert.equal(run.frame().results[cue.id], 'success');
    assert.equal(run.frame().jumpPower, 0);
  }
  assert.equal(shipping.swampDeck(cue.hit + .15, cue).ride, false);
});

test('the swamp trench requires its own jump and joins the bloom on the far bank', () => {
  const shipping = require('./chart.js');
  const cue = shipping.events.find(event => event.trench);
  const storm = shipping.events.find(event => event.blade === 'storm');
  const ledge = shipping.events.find(event => event.deck);
  for (const hit of [true,false]) {
    const run = createRun(shipping,{checkpoint:{ section:'platform' }});
    assert.ok(run.tap(ledge.hit-.21));
    assert.ok(run.tap(storm.hit-.18));
    assert.equal(run.tap(hit ? cue.inputEnd-.02 : cue.inputEnd+.01),hit);
    run.advance(cue.hit);
    assert.equal(run.frame().results[cue.id],hit ? 'success' : 'miss');
    assert.equal(run.frame().hearts,hit ? 3 : 2);
    assert.equal(run.frame().recovery?.kind,hit ? undefined : 'pit');
  }
  const posed=shipping.swampEvade(cue.hit,cue,cue.inputEnd);
  assert.ok(posed.height>0);
  assert.equal(posed.landAt,cue.hit+cue.trench/shipping.runnerSpeed);
  assert.equal(shipping.swampEvade(posed.landAt,cue,cue.inputEnd),null);
  const {flowerLaunch,flowerDive,flowerBloom}=shipping.moments;
  assert.equal(shipping.swampBloomPose(flowerLaunch).height,0);
  assert.ok(shipping.swampBloomPose(flowerDive).height>150);
  assert.equal(shipping.swampBloomPose(flowerBloom).height,0);
  assert.ok(shipping.swampBloomPose(flowerBloom+.45).bloom>.5);
});

test('ring exchanges accept the whole visible window and resolve both branches on the contact beat', () => {
  const shipping = require('./chart.js');
  const event = shipping.events.find(cue => cue.id === 'bulldog-kick-1');
  assert.equal(event.response, 'duck');
  assert.ok(event.inputEnd < event.hit);
  const checkpoint = { section: 'bulldog', score: 0, gukHP: 100 };
  for (const press of [event.start, event.inputEnd - .001, event.inputEnd + .01, null]) {
    const run = createRun(shipping, { checkpoint });
    for (const cue of shipping.events.filter(cue => cue.section === 'bulldog' && cue.hit < event.hit)) {
      assert.equal(run.tap(cue.start), true);
    }
    const success = press !== null && press <= event.inputEnd;
    assert.equal(run.tap(event.start - .03), false);
    if (press !== null) {
      assert.equal(run.tap(press), success);
      if (success) assert.equal(run.frame().inputs[event.id], press);
    }
    run.advance(event.hit - .001);
    assert.equal(run.frame().opponentHP, 100);
    assert.equal(run.frame().gukHP, 100);
    run.advance(event.hit);
    assert.equal(run.frame().last.at, event.hit);
    assert.equal(run.frame().last.result, success ? 'success' : 'miss');
  }
});

test('Bulldog attacks on the kick and TAP only evades this exchange', () => {
  const shipping = require('./chart.js');
  const kicks = shipping.events.filter(cue => cue.section === 'bulldog' && cue.defenseOnly);
  assert.ok(kicks.length >= 6);
  assert.ok(kicks.every(cue => Math.abs((cue.hit - 69.44) * 140 / 60 / 2 - Math.round((cue.hit - 69.44) * 140 / 60 / 2)) < .02));
  assert.deepEqual(new Set(kicks.map(cue => cue.response)), new Set(['duck', 'slip']));
  const [kick, next] = kicks;
  const checkpoint = { section: 'bulldog', score: 0, gukHP: 100 };
  const play = createRun(shipping, { checkpoint });
  const miss = createRun(shipping, { checkpoint });
  const watch = createRun(shipping, { checkpoint, mode: 'watch' });
  assert.equal(play.tap(kick.start), true);
  assert.equal(play.tap(kick.start + .04), false);
  for (const run of [play, miss, watch]) {
    run.advance(kick.hit-.001);
    assert.equal(run.frame().gukHP, 100);
    run.advance(kick.hit);
    assert.equal(run.frame().last.at, kick.hit);
    assert.equal(run.frame().opponentHP, 100);
  }
  assert.equal(play.frame().results[kick.id], 'success');
  assert.equal(watch.frame().gukHP, 100);
  assert.equal(miss.frame().results[kick.id], 'miss');
  assert.equal(miss.frame().gukHP, 100 - kick.damage);
  assert.equal(miss.tap(next.inputEnd + .01), false);
  assert.equal(play.tap(next.inputEnd - .001), true);
});

test('a successful Bulldog defense enables a separate on-beat strike, and Bulldog evades two strikes', () => {
  const shipping = require('./chart.js');
  const cues = shipping.events.filter(cue => cue.section === 'bulldog');
  const strikes = cues.filter(cue => cue.afterDefense);
  const [first, second] = strikes;
  const checkpoint = { section: 'bulldog', score: 0, gukHP: 100 };
  assert.deepEqual(strikes.filter(cue => cue.opponentEvades).map(cue => cue.id), ['bulldog-2', 'bulldog-6']);
  const run = createRun(shipping,{checkpoint});
  const firstDefense = cues.find(cue => cue.id === first.afterDefense);
  assert.ok(first.hit - firstDefense.hit >= .8);
  assert.equal(run.tap(firstDefense.start), true);
  run.advance(firstDefense.hit);
  assert.equal(run.frame().opponentHP, 100);
  assert.equal(run.tap(first.start - .01), false);
  assert.equal(run.tap(first.start), true);
  run.advance(first.hit - .001);
  assert.equal(run.frame().opponentHP, 100);
  run.advance(first.hit);
  assert.equal(run.frame().opponentHP, 100 - first.damage);
  const secondDefense = cues.find(cue => cue.id === second.afterDefense);
  assert.equal(run.tap(secondDefense.start), true);
  assert.equal(run.tap(second.start), true);
  run.advance(second.hit);
  assert.equal(run.frame().results[second.id], 'evaded');
  assert.equal(run.frame().opponentHP, 100 - first.damage);
  assert.equal(run.frame().gukHP, 100);

  const missed = createRun(shipping,{checkpoint});
  missed.advance(first.start);
  assert.equal(missed.frame().gukHP, 100 - firstDefense.damage);
  assert.equal(missed.tap(first.start), false);
  missed.advance(first.hit);
  assert.equal(missed.frame().results[first.id], 'skipped');
  assert.equal(missed.frame().opponentHP, 100);
});

test('a TAP visible in the last rendered boxing frame survives the clock crossing its cutoff', () => {
  const shipping = require('./chart.js');
  const kick = shipping.events.find(cue => cue.id === 'bulldog-kick-1');
  const counter = shipping.events.find(cue => cue.afterDefense === kick.id);
  const checkpoint = { section: 'bulldog', score: 0, gukHP: 100 };
  const run = createRun(shipping, { checkpoint });
  run.advance(kick.inputEnd - .001);
  assert.equal(run.frame().promptId, kick.id);
  assert.equal(run.tap(kick.inputEnd + .023, kick.id), true);
  run.advance(kick.hit);
  assert.equal(run.frame().results[kick.id], 'success');

  run.advance(counter.inputEnd - .001);
  assert.equal(run.frame().promptId, counter.id);
  assert.equal(run.tap(counter.inputEnd + .023, counter.id), true);
  assert.equal(run.tap(counter.inputEnd + .024, counter.id), false);
  run.advance(counter.hit);
  assert.equal(run.frame().results[counter.id], 'success');

  const unshown = createRun(shipping, { checkpoint });
  unshown.advance(kick.inputEnd - .001);
  assert.equal(unshown.tap(kick.inputEnd + .023), false);
});

test('the referee raises Guk’s glove after a won Bulldog bout and clears the ring before the next cue', () => {
  const shipping = require('./chart.js');
  const checkpoint = { section: 'bulldog', score: 0, gukHP: 100 };
  const watch = createRun(shipping, { checkpoint, mode: 'watch' });
  const loss = createRun(shipping, { checkpoint });
  const final = shipping.events.find(cue => cue.section === 'bulldog' && cue.final);
  const firstClubCue = shipping.events.find(cue => cue.section === 'doberman');
  watch.advance(final.hit + .10);
  assert.equal(shipping.bulldogVerdict(watch.frame()), null);
  watch.advance(81.67);
  assert.equal(shipping.bulldogVerdict(watch.frame()).lift, 0);
  watch.advance(82.01);
  assert.ok(shipping.bulldogVerdict(watch.frame()).lift > 0);
  watch.advance(82.18);
  assert.equal(shipping.bulldogVerdict(watch.frame()).lift, 1);
  watch.advance(firstClubCue.start);
  assert.equal(shipping.bulldogVerdict(watch.frame()), null);
  loss.advance(82.01);
  assert.equal(shipping.bulldogVerdict(loss.frame()), null);
});

test('a lethal hit before the final exchange keeps its contact beat and the fight checkpoint', () => {
  const shipping = require('./chart.js');
  const checkpoint = { section: 'doberman', score: 1440, gukHP: 25 };
  const run = createRun(shipping, { checkpoint });
  const cues = shipping.events.filter(event => event.section === checkpoint.section);
  assert.deepEqual(cues.map(event => event.response), ['rush', 'hop', 'strike', 'prop', 'throw']);
  run.advance(cues[0].hit);
  assert.equal(run.frame().knockout?.at, cues[0].hit);
  assert.equal(run.frame().knockout?.winner, 'opponent');
  run.advance(cues.at(-1).hit);
  assert.equal(run.frame().knockout.event.id, cues[0].id);
  assert.equal(run.phase, 'running');
  run.advance(92.70);
  assert.equal(run.phase, 'defeated');
  assert.deepEqual(run.checkpoint, checkpoint);
});

test('the ring introduction orders both salutes, the approach and the gong before the first TAP', () => {
  const { ringIntro, moments, events, sections } = require('./chart.js');
  const firstTap = events.find(event => event.section === 'bulldog');
  const ring = sections.find(section => section.id === 'bulldog');
  assert.ok(moments.wallLand < ringIntro.pan);
  assert.ok(ringIntro.pan < ringIntro.push && ringIntro.push < ringIntro.guk.record);
  for (const fighter of [ringIntro.guk, ringIntro.bulldog]) {
    assert.ok(fighter.record < fighter.salute && fighter.salute < fighter.lower);
  }
  assert.ok(ringIntro.guk.lower < ringIntro.bulldog.record);
  assert.ok(ringIntro.bulldog.lower < ringIntro.approach);
  assert.ok(ringIntro.approach < ringIntro.ready && ringIntro.ready < ringIntro.gong);
  assert.ok(ringIntro.gong < ring.start && ring.start < firstTap.start);
  assert.equal(firstTap.hit, 69.44);
});

test('Bulldog feedback identifies each dodge, punch location and skipped opening from its resolution', () => {
  const { events, bulldogFeedback } = require('./chart.js');
  const exchange = (id, result) => ({ event: events.find(event => event.id === id), result, at: 1 });
  assert.equal(bulldogFeedback(exchange('bulldog-kick-1', 'success')).kind, 'duck');
  assert.equal(bulldogFeedback(exchange('bulldog-kick-2', 'success')).kind, 'slip');
  assert.equal(bulldogFeedback(exchange('bulldog-2', 'evaded')).kind, 'duck');
  assert.equal(bulldogFeedback(exchange('bulldog-6', 'evaded')).kind, 'pull');
  assert.deepEqual(bulldogFeedback(exchange('bulldog-3', 'success')), {
    kind: 'body', target: 'bulldog', damage: 20, at: 1,
  });
  assert.deepEqual(bulldogFeedback(exchange('bulldog-kick-1', 'miss')), {
    kind: 'hook', target: 'guk', damage: 8, at: 1,
  });
  assert.equal(bulldogFeedback(exchange('bulldog-3', 'skipped')), null);
});

test('the club route lands before the first TAP and tracks forward to Efim', () => {
  const { events, clubRoute, clubMoments } = require('./chart.js');
  const first = events.find(event => event.section === 'doberman');
  assert.ok(clubMoments.land < first.start);
  assert.equal(clubRoute(clubMoments.jump).x, 47);
  assert.ok(clubRoute(clubMoments.jump + .17).air > 25);
  assert.equal(clubRoute(clubMoments.land).air, 0);
  let previous = clubRoute(clubMoments.land);
  for (let at=clubMoments.land+.02;at<92.70;at+=.02) {
    const next=clubRoute(at);
    assert.ok(next.x >= previous.x);
    assert.ok(next.camera >= previous.camera);
    previous=next;
  }
  assert.ok(clubRoute(92.69).x > 765);
});

test('the first club attacker can be cleared without damaging Doberman', () => {
  const chart = require('./chart.js');
  const first = chart.events.find(event => event.section === 'doberman');
  const run = createRun(chart, { checkpoint:{ section:'doberman', score:0, gukHP:72 } });
  assert.equal(run.tap(first.start + .05), true);
  run.advance(first.hit + .02);
  assert.equal(run.frame().results[first.id], 'success');
  assert.equal(run.frame().opponentHP, 100);
  assert.equal(run.frame().gukHP, 72);
  const missed = createRun(chart, { checkpoint:{ section:'doberman', score:0, gukHP:72 } });
  missed.advance(first.hit + .02);
  assert.equal(missed.frame().results[first.id], 'miss');
  assert.equal(missed.frame().gukHP, 47);
});

test('the rear club rush fits between the first attack and Doberman and accepts early or late TAP', () => {
  const chart = require('./chart.js');
  const first = chart.events.find(event => event.id === 'doberman-1');
  const rear = chart.events.find(event => event.id === 'club-rear');
  const doberman = chart.events.find(event => event.id === 'doberman-2');
  const start = { section:'doberman', score:0, gukHP:72 };
  assert.ok(first.end < rear.start && rear.end < doberman.start);
  for (const press of [rear.start+.025,rear.inputEnd-.012]) {
    const run = createRun(chart, { checkpoint:start });
    assert.equal(run.tap(first.start + .075), true);
    assert.equal(run.tap(press), true);
    run.advance(rear.hit + .02);
    assert.equal(run.frame().results[rear.id], 'success');
    assert.equal(run.frame().gukHP, 72);
    assert.equal(run.frame().opponentHP, 100);
    assert.ok(chart.clubCounterHop(rear.hit,rear.hit,press).air > 27);
  }
  const missed = createRun(chart, { checkpoint:start });
  missed.tap(first.start + .075);
  missed.advance(rear.hit + .02);
  assert.equal(missed.frame().results[rear.id], 'miss');
  assert.equal(missed.frame().gukHP, 60);
  assert.equal(chart.clubCounterHop(rear.hit,rear.hit,Infinity).air, 0);
});

test('the first Doberman exchange does damage and the second encounter ends in the TV throw', () => {
  const chart = require('./chart.js');
  const run = createRun(chart, { mode:'watch', checkpoint:{ section:'doberman', score:0, gukHP:78 } });
  run.advance(85.71);
  assert.equal(run.frame().last.event.response, 'strike');
  assert.equal(run.frame().opponentHP,75);
  run.advance(88.71);
  assert.equal(run.frame().last.event.response, 'prop');
  assert.equal(run.frame().opponentHP,75);
  assert.equal(run.frame().gukHP,78);
  run.advance(92.14);
  assert.equal(run.frame().knockout.event.response,'throw');
  assert.equal(run.frame().knockout.winner,'guk');
  assert.ok(run.frame().knockout.at+chart.clubMoments.tvImpact<92.70);
});

test('the forest round starts with the Guk health left after the ring and missed street taps', () => {
  const chart=require('./chart.js');
  const run=createRun(chart,{checkpoint:{section:'bulldog',score:0,gukHP:85}});
  const cues=chart.events.filter(event=>['bulldog','doberman'].includes(event.section));
  const misses=new Set(['bulldog-kick-1','club-rear']);
  for (const cue of cues) if (!misses.has(cue.id)) run.tap(cue.start+.02);
  run.advance(92.70);
  const frame=run.frame();
  assert.equal(frame.section.id,'efim');
  assert.equal(frame.gukHP,65);
  assert.equal(frame.opponentHP,100);
  assert.equal(run.checkpoint.gukHP,85);
  assert.equal(frame.results['club-rear'],'miss');
  assert.equal(frame.results['doberman-4'],'success');
});

test('the TV crash holds the body before the blast, then opens the floor before Guk walks and jumps', () => {
  const { events, clubMoments, clubExit, clubRoute, sections } = require('./chart.js');
  const hit = events.find(event => event.id === 'doberman-4').hit;
  const { tvImpact, tvLanding, tvBlast, floorBreak, exit, drop } = clubMoments;
  assert.ok(tvImpact < tvLanding && tvLanding + .20 <= tvBlast);
  assert.ok(hit + tvBlast < hit + floorBreak && hit + floorBreak <= exit && exit < drop);
  assert.equal(clubExit(hit + tvLanding).body, true);
  assert.equal(clubExit(hit + tvBlast + .01).body, false);
  assert.equal(clubExit(hit + tvBlast + .01).opening, 0);
  assert.equal(clubExit(exit + .05).jump, 0);
  assert.ok(clubRoute(drop).x > clubRoute(exit).x + 60);
  assert.ok(clubExit(drop + .07).jump > 0);
  assert.ok(clubExit(sections.find(section => section.id === 'efim').start, false).opening === 0);
});

test('Efim gives both fighters time to land and take corners before a three-count and the first TAP', () => {
  const chart = require('./chart.js');
  const { land, corners, count, fight } = chart.duelIntro;
  const [first, kick] = chart.events.filter(event => event.section === 'efim');
  const entrance = chart.sections.find(section => section.id === 'efim');
  assert.ok(entrance.start + .55 <= land && land + .50 <= corners);
  assert.equal(count.length, 3);
  assert.ok(corners <= count[0] && count[0] < count[1] && count[1] < count[2] && count[2] < fight);
  assert.ok(fight + .20 < first.start && first.hit < kick.start);
  const run = createRun(chart, { checkpoint: { section: 'efim', score: 0, gukHP: 60 } });
  run.advance(fight);
  assert.equal(run.frame().promptId, null);
  run.advance(first.start);
  assert.equal(run.frame().promptId, first.id);
  assert.equal(run.tap(first.start + .02), true);
  run.advance(first.hit + .02);
  assert.equal(run.frame().results[first.id], 'success');
});

test('settled blood tracks resolved hits through the scene and drops misses of the target and successful dodges', () => {
  const chart = require('./chart.js');
  const run = createRun(chart, { checkpoint: { section:'bulldog', score:0, gukHP:100 } });
  const ring = chart.events.filter(event => event.section==='bulldog');
  const [firstKick, firstPunch, secondKick, evadedPunch, thirdKick] = ring;
  run.tap(firstKick.start+.02);
  run.tap(firstPunch.start+.02);
  run.tap(secondKick.start+.02);
  run.tap(evadedPunch.start+.02);
  run.advance(thirdKick.hit+.12);
  assert.deepEqual(chart.boxingContacts(run.frame()).map(({ event,result })=>[event.id,result]),
    [[firstPunch.id,'success'],[thirdKick.id,'miss']]);
  assert.deepEqual(chart.boxingContacts(run.frame(),'doberman'),[]);
});

test('five exchanges stay on the two-beat rhythm before the fire charge', () => {
  const chart=require('./chart.js');
  const {uppercut,pressure,eruptions}=chart.duelVolley;
  const contacts=[uppercut,...pressure,eruptions[0]];
  assert.equal(pressure.length,5);
  assert.ok(contacts.slice(1).every((cue,i)=>Math.abs(cue.hit-contacts[i].hit-2*60/140)<.025 && cue.start>contacts[i].inputEnd));
  for (const useTap of [true,false]) {
    const run=createRun(chart,{checkpoint:{section:'efim',score:0,gukHP:100}});
    for (const event of chart.events.filter(event=>event.section==='efim' && event.hit<=uppercut.hit)) hit(run,event);
    for (const cue of pressure) {
      run.advance(cue.start+.01);
      assert.equal(run.frame().promptId,cue.id);
      if (useTap) hit(run,cue);
      run.advance(cue.hit+.02);
      assert.equal(run.frame().results[cue.id],useTap ? 'success' : cue.missResult ?? 'miss');
    }
    assert.equal(run.frame().gukHP,useTap ? 100 : 72);
    assert.equal(run.frame().opponentHP,useTap ? 45 : 50);
  }
});

test('three separate taps answer the eruptions and the last one lands a grounded shadow kick', () => {
  const chart = require('./chart.js');
  const {uppercut,eruptions,punisher}=chart.duelVolley;
  const checkpoint={section:'efim',score:0,gukHP:100};
  const run=createRun(chart,{checkpoint});
  for (const event of chart.events.filter(event=>event.section==='efim' && event.hit<=eruptions[2].hit)) hit(run,event);
  run.advance(punisher.hit+.02);
  const frame=run.frame();
  assert.equal(frame.results[uppercut.id],'success');
  assert.ok(eruptions.every(event=>frame.results[event.id]==='success'));
  assert.equal(eruptions[2].counter,'shadow-kick');
  assert.equal(frame.results[punisher.id],'skipped');
  assert.equal(frame.gukHP,100);
  assert.equal(frame.opponentHP,20);
  assert.equal(frame.knockout,null);
  assert.deepEqual(chart.boxingContacts(createRun(chart,{ checkpoint }).frame()),[]);
});

test('a missed charge or a later missed dodge leaves the rest of the eruption chain to Efim', () => {
  const chart=require('./chart.js');
  const {uppercut,pressure,eruptions,punisher}=chart.duelVolley;
  for(const missed of [0,1,2]) {
    const missedRun=createRun(chart,{checkpoint:{section:'efim',score:0,gukHP:30}});
    for (const cue of chart.events.filter(event=>event.section==='efim' && event.hit<uppercut.hit)) hit(missedRun,cue);
    for (const cue of pressure) hit(missedRun,cue);
    for (const [index,cue] of eruptions.entries()) {
      if (index<missed) assert.equal(missedRun.tap(cue.start+.025),true);
      if (index>missed) assert.equal(missedRun.tap(cue.start+.025),false);
      missedRun.advance(cue.hit+.02);
      assert.equal(missedRun.frame().results[cue.id],index<missed?'success':'miss');
      assert.equal(missedRun.frame().knockout,null);
    }
    assert.equal(missedRun.frame().results[uppercut.id],'skipped');
    assert.equal(missedRun.frame().gukHP,Math.max(1,30-(3-missed)*18));
    assert.equal(missedRun.tap(punisher.start+.025),false);
    missedRun.advance(punisher.hit+.02);
    assert.equal(missedRun.frame().gukHP,0);
    assert.equal(missedRun.frame().knockout.event,punisher);
  }
});

test('a missed eruption carries Guk through rising relaunches into a kick on descent', () => {
  const {eruptions,punisher,juggle}=require('./chart.js').duelVolley;
  for (const [firstMiss, first] of eruptions.entries()) {
    const results=Object.fromEntries(eruptions.slice(0,firstMiss).map(cue=>[cue.id,'success']));
    assert.equal(juggle(first.hit-.001,results,boxingDefeat.landAt),null);
    results[first.id]='miss';
    const sample=time=>juggle(time,results,boxingDefeat.landAt);
    assert.equal(sample(first.hit).lift,0);
    const beats=[...eruptions.slice(firstMiss),punisher];
    const peaks=[];
    for (const [index,cue] of beats.slice(0,-1).entries()) {
      const next=beats[index+1];
      const points=Array.from({length:39},(_,i)=>sample(cue.hit+(next.hit-cue.hit)*(i+1)/40));
      assert.ok(points.every(point=>point.lift>0));
      assert.ok(points.every((point,i)=>!i || point.x<points[i-1].x));
      peaks.push(Math.max(...points.map(point=>point.lift)));
      assert.ok(Math.abs(sample(next.hit-.001).lift-sample(next.hit+.001).lift)<2);
      assert.ok(Math.abs(sample(next.hit-.001).x-sample(next.hit+.001).x)<1);
    }
    assert.ok(peaks.every((peak,index)=>!index || peak>peaks[index-1]));
    const caught=sample(punisher.hit);
    assert.ok(caught.lift>20);
    assert.ok(caught.lift<sample(punisher.hit-.15).lift);
    assert.ok(sample(punisher.hit+.24).lift>0);
    assert.equal(sample(punisher.hit+boxingDefeat.landAt+.001).lift,0);
  }
});

test('the split punch has a separate TAP after the kick and preserves the duel finisher', () => {
  const chart=require('./chart.js');
  const run=createRun(chart,{mode:'watch',checkpoint:{section:'efim',score:0,gukHP:100}});
  const {splitPunch,eruptions,shadowKickMotion}=chart.duelVolley;
  assert.equal(splitPunch.start,eruptions[2].hit+shadowKickMotion.rise);
  assert.ok(splitPunch.hit-splitPunch.start<.70);
  run.advance(splitPunch.hit+.02);
  const punch=run.frame();
  assert.equal(punch.results[splitPunch.id],'success');
  assert.equal(punch.opponentHP,5);
  assert.equal(punch.knockout,null);
  run.advance(chart.duration);
  assert.equal(run.frame().phase,'complete');
  const missed=createRun(chart,{checkpoint:{section:'efim',score:0,gukHP:100}});
  for (const event of chart.events.filter(event=>event.section==='efim' && event.hit<splitPunch.hit)) {
    if (!event.punishFailed) hit(missed,event);
  }
  missed.advance(splitPunch.start-.001);
  assert.notEqual(missed.frame().promptId,splitPunch.id);
  missed.advance(splitPunch.start+.001);
  assert.equal(missed.frame().promptId,splitPunch.id);
  missed.advance(splitPunch.hit+.02);
  assert.equal(missed.frame().results[splitPunch.id],'skipped');
  assert.equal(missed.frame().opponentHP,20);
});

test('the final Efim TAP chooses one of two fatalities regardless of the previous attacks', () => {
  const chart=require('./chart.js');
  const {splitPunch,spinKick,duelFinisher,laserFatality,laserCues}=chart.duelVolley;
  assert.equal(duelFinisher.inputStart,112.66);
  assert.ok(Math.abs(duelFinisher.inputEnd-duelFinisher.inputStart-.8)<1e-8);
  assert.ok(laserCues.head>=duelFinisher.hit+1);
  assert.ok(laserCues.headBurst-laserCues.head>=.60);
  assert.ok(Math.abs(laserCues.body-laserCues.headBurst-1)<.16);
  assert.ok(laserCues.bodyBurst-laserCues.body>=.65);
  assert.ok(laserCues.bones.every(bone=>laserCues.bodyBurst+bone.flight+bone.hop<chart.duration));
  for (const leadIn of ['spin','no-spin','no-split']) for (const pressed of [true,false]) {
    const spun=leadIn==='spin';
    const run=createRun(chart,{checkpoint:{section:'efim',score:0,gukHP:100}});
    for (const event of chart.events.filter(event=>event.section==='efim' && event.hit<=splitPunch.hit)) {
      if (!event.punishFailed && (leadIn!=='no-split' || event!==splitPunch)) hit(run,event);
    }
    if (spun) hit(run,spinKick);
    run.advance(duelFinisher.start+.01);
    assert.equal(run.frame().promptId,null);
    run.advance(duelFinisher.inputStart);
    assert.equal(run.frame().promptId,duelFinisher.id);
    assert.equal(run.frame().opponentHP,spun ? 0 : leadIn==='no-split' ? 20 : 5);
    assert.equal(run.frame().knockout,null);
    if (pressed) assert.equal(run.tap(duelFinisher.inputEnd),true);
    else assert.equal(run.tap(duelFinisher.inputEnd+.01),false);
    run.advance(duelFinisher.hit+.02);
    assert.equal(run.frame().results[duelFinisher.id],pressed ? 'success' : 'miss');
    assert.equal(run.frame().knockout.winner,pressed ? 'guk' : 'opponent');
    assert.equal(run.frame().knockout.kind,pressed ? 'laser' : 'soul-drain');
    if (!pressed) {
      const loss = run.frame();
      assert.equal(loss.gukHP,0);
      assert.ok(loss.opponentHP>0);
      assert.equal(run.tap(duelFinisher.hit+.04),false);
      assert.ok(boxingDefeatFor(loss).end>boxingDefeat.end);
    }
    assert.equal(laserFatality(run.frame()),pressed);
    run.advance(chart.duration);
    assert.equal(run.frame().phase,pressed ? 'complete' : 'defeated');
    assert.equal(laserFatality(run.frame()),pressed);
  }
});

test('the forest opener resolves the skull and the independent jump kick on separate beats', () => {
  const chart=require('./chart.js');
  const [skull,kick]=chart.events.filter(event=>event.section==='efim');
  assert.equal(skull.response,'skull-duck');
  assert.equal(kick.response,'jump-kick');
  assert.ok(Math.abs(kick.hit-skull.hit-2*60/140)<.006);
  const checkpoint={section:'efim',score:0,gukHP:100};
  for(const dodge of [false,true]) for(const attack of [false,true]) {
    const run=createRun(chart,{checkpoint});
    if(dodge) assert.equal(run.tap(skull.start+.02),true);
    run.advance(skull.hit+.01);
    assert.equal(run.frame().gukHP,dodge ? 100 : 75);
    assert.equal(run.frame().opponentHP,100);
    if(attack) assert.equal(run.tap(kick.start+.02),true);
    run.advance(kick.hit+.01);
    const frame=run.frame();
    assert.equal(frame.results[skull.id],dodge ? 'success' : 'miss');
    assert.equal(frame.results[kick.id],attack ? 'success' : 'skipped');
    assert.equal(frame.gukHP,dodge ? 100 : 75);
    assert.equal(frame.opponentHP,attack ? 75 : 100);
    assert.deepEqual(chart.boxingContacts(frame).map(contact=>contact.event.id),
      [...(dodge ? [] : [skull.id]),...(attack ? [kick.id] : [])]);
  }
});

test('the forest sweep is independently dodgeable and its miss deals light damage', () => {
  const chart=require('./chart.js');
  const [,kick,sweep]=chart.events.filter(event=>event.section==='efim');
  assert.equal(sweep.response,'sweep-hop');
  assert.ok(Math.abs(sweep.hit-kick.hit-3*60/140)<.006);
  for (const jumped of [false,true]) {
    const run=createRun(chart,{checkpoint:{section:'efim',score:0,gukHP:100}});
    if (jumped) assert.equal(run.tap(sweep.start+.02),true);
    run.advance(sweep.hit+.02);
    assert.equal(run.frame().results[kick.id],'skipped');
    assert.equal(run.frame().results[sweep.id],jumped?'success':'miss');
    assert.equal(run.frame().gukHP,jumped?75:63);
    assert.equal(run.frame().opponentHP,100);
  }
});
test('score adds ten per whole track second in the runner and in fights, plus action rewards', () => {
  const chart = require('./chart.js');
  const run = createRun(chart, { mode: 'watch' });
  run.advance(.99);
  assert.equal(run.frame().score, 0);
  run.advance(1);
  assert.equal(run.frame().score, 10);
  run.advance(6);
  assert.equal(run.frame().score, 60);
  run.advance(6.7);
  assert.equal(run.frame().score, 160);
  const ring = chart.sections.find(section => section.id === 'bulldog');
  run.advance(ring.start);
  const entryScore = run.frame().score;
  const retry = createRun(chart, { mode: 'watch', checkpoint: run.checkpoint });
  retry.advance(70);
  run.advance(70);
  assert.equal(run.frame().score, entryScore + 10);
  assert.equal(retry.frame().score, run.frame().score);
});

function fireRun(options = {}) {
  const chart = require('./chart.js');
  return createRun(chart, {
    checkpoint: { section: 'fire' }, fireJumps: true, tapRules: true, runnerTapRules: true, ...options,
  });
}

test('evenly spaced fireball jumps still fit the original score and attack beats', () => {
  const {events,moments,runnerSpeed,skullDeck,skullJumpResolution,skullRoute}=require('./chart.js');
  const shots=events.filter(event=>event.skull);
  const tolerance=1e-8;
  assert.deepEqual(shots.map(event=>event.skull.release),[29.78,30.21,30.64,31.07,31.49]);
  assert.deepEqual(shots.map(event=>event.hit),[30.42,30.85,31.28,31.71,32.13]);
  assert.equal(moments.pyroKick,32.56);
  assert.equal(moments.pyroDrop,32.90);
  assert.equal(moments.pyroSplash,34);
  assert.equal(moments.surfLaunch,34.29);
  const previousStep=(shots.at(-1).hit-shots[0].hit)*runnerSpeed/4;
  const depths=shots.map(event=>skullDeck(event,shots[0].hit,true).near);
  for (const [i,event] of shots.entries()) {
    const press=event.hit-.29;
    const landing=skullJumpResolution(event,press);
    assert.equal(landing.result,'success');
    assert.ok(Math.abs(landing.at-event.hit)<tolerance);
    assert.ok(skullRoute(event.hit,shots,{},Object.create(null),true).landAge<tolerance);
    if (i) assert.ok(Math.abs(depths[i]-depths[i-1]-previousStep)<tolerance);
  }
});

test('fireball jumps only score on landing and require all five physical supports before the kick', () => {
  const run = fireRun();
  run.advance(29.95);
  assert.equal(run.frame().promptId, null);
  const steps = ['flame', 'skull-two', 'skull-three', 'skull-four', 'pyro'];
  for (const [i, press] of [30.13, 30.56, 30.99, 31.42, 31.84].entries()) {
    const id = steps[i];
    assert.equal(run.tap(press), true, id);
    assert.equal(run.frame().fire.airborne, true, id);
    assert.equal(run.frame().fire.launchAt, press, id);
    assert.equal(run.frame().results[id], undefined, id);
    assert.equal(run.tap(press + .065), false, id);
    run.advance(press + .291);
    assert.equal(run.frame().results[id], 'success', id);
    assert.equal(run.frame().fire.onDeck?.id, id);
  }
  run.advance(32.49);
  assert.equal(run.frame().fire.finishing, true);
  run.advance(34.15);
  assert.equal(run.frame().section.id, 'water');
  assert.equal(run.frame().hearts, 3);
});

test('fireball jumps from a deck can fall short, overshoot, or run off the edge', () => {
  for (const [press, reason] of [[30.45, 'short'], [30.615, null], [30.68, 'edge']]) {
    const run = fireRun();
    assert.equal(run.tap(30.12), true);
    run.advance(30.44);
    assert.equal(run.frame().fire.onDeck?.id, 'flame');
    assert.equal(run.tap(press), reason !== 'edge');
    run.advance(30.97);
    if (reason === null) {
      assert.equal(run.frame().results['skull-two'], 'success');
      assert.equal(run.frame().hearts, 3);
      continue;
    }
    assert.equal(run.frame().fire.fall, reason);
    assert.equal(run.frame().results['skull-two'], 'miss');
    assert.equal(run.frame().hearts, 2);
    assert.equal(run.tap(31.08), false);
    assert.equal(run.frame().inputs['skull-three'], undefined);
  }

  const long = fireRun();
  for (const press of [30.13, 30.56, 30.99, 31.42, 32.055]) {
    assert.equal(long.tap(press), true, press);
  }
  long.advance(32.37);
  assert.equal(long.frame().fire.fall, 'long');
  assert.equal(long.frame().results.pyro, 'miss');
  assert.equal(long.frame().pyroRecovered, false);
  long.advance(34.15);
  assert.equal(long.frame().section.id, 'water');
  assert.equal(long.frame().hearts, 2);
});

test('the fourth fireball extends the run-up and leaves the fifth landing at its own position', () => {
  const {events,moments,runnerSpeed,skullDeck,skullJumpResolution}=require('./chart.js');
  const fourth=events.find(event=>event.id==='skull-four');
  const fifth=events.find(event=>event.id==='pyro');
  const fourthDeck=skullDeck(fourth,fourth.hit,true);
  const fifthDeck=skullDeck(fifth,fourth.hit,true);
  assert.ok(Math.abs((fourth.skull.deck.far-1.55)/runnerSpeed-.20)<1e-8);
  assert.ok(fourthDeck.far<fifthDeck.near);
  assert.equal(skullJumpResolution(fifth,32.055).fall,'long');

  const run = fireRun();
  for (const press of [30.13, 30.56, 30.99, 31.42, 31.985]) assert.equal(run.tap(press), true);
  run.advance(32.29);
  assert.equal(run.frame().hearts, 3);
  assert.equal(run.frame().results.pyro, 'success');
  assert.equal(run.frame().fire.onDeck?.id, 'pyro');
  run.advance(moments.pyroSplash);
  assert.equal(run.frame().section.id, 'water');
});

test('a fall skips the missed fireball and returns the runner onto the following support', () => {
  const run = fireRun({ campaignScoring: true });
  assert.equal(run.tap(29.89), true);
  run.advance(30.28);
  assert.equal(run.frame().hearts, 2);
  assert.equal(run.frame().results.flame, 'miss');
  run.advance(30.66);
  assert.equal(run.frame().fire.returning, undefined);
  assert.equal(run.frame().fire.onDeck, undefined);
  run.advance(30.77);
  assert.equal(run.frame().fire.returning, true);
  assert.equal(run.frame().fire.offset, 0);
  assert.equal(run.tap(30.79), false);
  assert.equal(run.frame().results['skull-two'], undefined);
  run.advance(30.85);
  assert.equal(run.frame().fire.onDeck?.id, 'skull-two');
  assert.equal(run.frame().results['skull-two'], 'skipped');
  assert.ok(run.frame().score < 100);
  for (const press of [30.99, 31.42, 31.84]) assert.equal(run.tap(press), true);
  run.advance(34.15);
  assert.equal(run.frame().hearts, 2);
  assert.equal(run.frame().section.id, 'water');
  assert.equal(run.frame().results.pyro, 'success');
});

test('the last fireball fall returns at the water transition if a heart remains', () => {
  const run = fireRun();
  for (const press of [30.13, 30.56, 30.99, 31.42]) assert.equal(run.tap(press), true);
  run.advance(32.4);
  assert.equal(run.frame().hearts, 2);
  assert.equal(run.frame().results.pyro, 'miss');
  assert.equal(run.frame().fire.finishing, undefined);
  run.advance(34);
  assert.equal(run.frame().phase, 'running');
  assert.equal(run.frame().section.id, 'water');
  assert.equal(run.frame().hearts, 2);
});

test('an immediate tap on the blood approach falls short and sustained spam cannot cross', () => {
  const run = fireRun();
  assert.equal(run.tap(29.83), true);
  run.advance(30.24);
  assert.equal(run.frame().hearts, 3);
  assert.equal(run.frame().fire.height, 0);
  assert.equal(run.tap(30.25), false);
  run.advance(30.28);
  assert.equal(run.frame().fire.fall, 'short');
  assert.equal(run.frame().hearts, 2);

  const spam = fireRun();
  for (let i = 0; i < 50; i++) spam.tap(29.81 + i / 10);
  assert.equal(spam.phase, 'defeated');
  assert.equal(spam.frame().results.pyro, 'miss');

  const repeated = fireRun();
  assert.equal(repeated.tap(30.158), true);
  for (let i = 1; i < 50; i++) repeated.tap(30.158 + i / 10);
  assert.equal(repeated.frame().hearts, 1);
  assert.equal(repeated.frame().results.flame, 'success');
  assert.equal(repeated.frame().results['skull-two'], 'miss');
  assert.equal(repeated.frame().results['skull-four'], 'miss');
  assert.equal(repeated.frame().results.pyro, 'skipped');

  const watch = fireRun({ mode: 'watch' });
  watch.advance(32.3);
  assert.equal(watch.frame().results.pyro, 'success');
  assert.equal(watch.frame().fire, null);
});
