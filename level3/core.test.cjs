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
  const fadeUntil = miss.frame().recovery.fadeUntil;
  assert.equal(miss.tap(shipping.events[1].hit), true);
  miss.advance(fadeUntil + .01);
  assert.equal(miss.frame().recovery, null);
  assert.equal(miss.tap(9.42), true);
});

test('the two mine gaps use alternate snares and each miss costs one heart', () => {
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
  miss.advance(second.end);
  assert.equal(miss.frame().hearts, 1);
  assert.equal(miss.frame().recovery.at, second.end);
  assert.equal(miss.tap(9.20), false);
  assert.equal(miss.frame().promptId, null);
  assert.equal(miss.tap(9.42), true);
  miss.advance(9.86);
  assert.equal(miss.frame().results['mine-log'], 'success');
  assert.equal(miss.frame().hearts, 1);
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
  assert.deepEqual([first, ceiling, last].map(event => grounded.frame().results[event.id]), ['miss', 'success', 'miss']);
  assert.equal(grounded.frame().hearts, 1);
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

test('the last heart triggers an ejection without a return to the track', () => {
  const run=createRun(chart);
  run.advance(5.801);
  assert.equal(run.frame().hearts,0);
  assert.equal(run.frame().recovery.kind,'hit');
  assert.equal(run.frame().recovery.fatal,true);
  assert.equal(run.frame().phase,'running');
  run.advance(7);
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
  assert.deepEqual(run.takeSignals().map(({ type }) => type), ['jump', 'jump']);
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
  assert.ok(steps[2].platform.height < steps[1].platform.height);
  for (const step of steps) {
    assert.equal(stepPlatformPose(step.start-.14,step).vigil,0);
    assert.ok(stepPlatformPose(step.start,step).vigil>0);
    assert.equal(stepPlatformPose(step.hit+.14,step).footing,1);
    assert.equal(stepPlatformPose(step.hit+.43,step).footing,0);
  }
});
