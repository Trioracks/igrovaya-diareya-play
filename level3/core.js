(function (root) {
  'use strict';

  const BOXING = new Set(['bulldog', 'doberman', 'efim']);
  const CHECKPOINTS = new Set(['mine', 'turn', 'rot', ...BOXING]);
  const FULL_HEARTS = 3;
  const FULL_HEALTH = 100;
  const TIME_EPSILON = .00001;
  const clamp = (value, lower, upper) => Math.max(lower, Math.min(upper, value));

  function createRun(chart, options = {}) {
    const { sections, events, duration } = chart;
    const mode = options.mode === 'watch' ? 'watch' : 'play';
    const opening = sections.findIndex(section => section.id === options.checkpoint?.section);
    let sectionIndex = Math.max(0, opening);
    let section = sections[sectionIndex];
    let time = section.start;
    let phase = 'running';
    let hearts = FULL_HEARTS;
    let gukHP = options.checkpoint?.gukHP ?? FULL_HEALTH;
    let opponentHP = FULL_HEALTH;
    let bonusScore = options.checkpoint?.score ?? 0;
    const startTime = time;
    const introStart = sections.find(item => item.id === 'intro')?.start ?? duration;
    const water = sections.find(item => item.id === 'water');
    let rampAt = chart.moments?.surfHeart
      ?? (water ? water.start + (water.end - water.start) * .63 : Infinity);
    if (rampAt < time) rampAt = Infinity;

    const sectionEvents = new Map(sections.map(item => [item.id, []]));
    for (const event of events) sectionEvents.get(event.section).push(event);
    let eventIndex = events.findIndex(event => event.start + TIME_EPSILON >= time);
    if (eventIndex === -1) eventIndex = events.length;
    const inputs = Object.create(null);
    const results = Object.create(null);
    let last = null;
    let knockout = null;
    let runnerLossAt = Infinity;
    let checkpoint = { section: section.id, score: bonusScore, gukHP };
    let queuedSignals = [];

    function totalScore() {
      const travelled = Math.max(0, Math.min(introStart, time) - startTime);
      return bonusScore + Math.floor(travelled * 12 + TIME_EPSILON);
    }

    function heal(reward) {
      if (hearts < FULL_HEARTS) hearts += 1;
      else bonusScore += 200;
      queuedSignals.push({ type: 'reward', reward, at: time });
    }

    function resolve(event, result) {
      results[event.id] = result;
      last = { event, result, at: time };
      queuedSignals.push({ type: 'exchange', ...last });

      if (event.action === 'box') {
        if (event.final) {
          const won = result === 'success' && gukHP > 0;
          if (won) opponentHP = 0;
          else gukHP = 0;
          knockout = { winner: won ? 'guk' : 'opponent', event, at: time };
          if (won) bonusScore += event.score ?? 400;
          return;
        }
        if (result === 'success') {
          opponentHP = Math.max(0, opponentHP - (event.damage ?? 25));
          bonusScore += event.score ?? 100;
        } else {
          gukHP = Math.max(0, gukHP - (event.damage ?? 25));
        }
        return;
      }

      if (result === 'success') {
        bonusScore += event.score ?? 100;
        if (event.reward) heal(event.reward);
      } else {
        hearts = Math.max(0, hearts - (event.damage ?? 1));
        if (hearts === 0) runnerLossAt = Math.min(duration, time + .88);
      }
    }

    function stepSection() {
      if (BOXING.has(section.id) && knockout?.winner === 'opponent') {
        phase = 'defeated';
        return;
      }
      if (sectionIndex === sections.length - 1) {
        phase = runnerLossAt < Infinity ? 'defeated' : 'complete';
        return;
      }
      sectionIndex += 1;
      section = sections[sectionIndex];
      if (BOXING.has(section.id)) {
        opponentHP = FULL_HEALTH;
        knockout = null;
      }
      if (CHECKPOINTS.has(section.id) && runnerLossAt === Infinity) {
        checkpoint = { section: section.id, score: totalScore(), gukHP };
      }
      queuedSignals.push({ type: 'scene', section: section.id, at: time });
    }

    function resolutionFor(event) {
      if (!event || runnerLossAt < Infinity) return { at: Infinity };
      if (mode === 'watch') return { at: event.hit, result: 'success' };
      if (inputs[event.id] !== undefined) return { at: Math.max(event.hit, inputs[event.id]), result: 'success' };
      return { at: event.end, result: 'miss' };
    }

    function advance(sample, includeBoundary = true) {
      if (!Number.isFinite(sample) || phase !== 'running') return;
      const limit = clamp(sample, time, duration);
      while (phase === 'running') {
        const event = events[eventIndex];
        const resolution = resolutionFor(event);
        const sectionEnd = runnerLossAt < Infinity ? Infinity : section.end;
        const rewardAt = runnerLossAt < Infinity ? Infinity : rampAt;
        const nextAt = Math.min(resolution.at, sectionEnd, rewardAt, runnerLossAt);
        if (nextAt > limit + TIME_EPSILON || (!includeBoundary && nextAt >= limit - TIME_EPSILON)) break;
        time = Math.max(time, nextAt);
        if (nextAt === runnerLossAt) phase = 'defeated';
        else if (nextAt === resolution.at) {
          eventIndex += 1;
          resolve(event, resolution.result);
        } else if (nextAt === rewardAt) {
          rampAt = Infinity;
          heal('heart');
        } else stepSection();
      }
      if (phase === 'running') time = limit;
    }

    function prompt() {
      if (mode === 'watch' || phase !== 'running' || runnerLossAt < Infinity || gukHP === 0) return null;
      return sectionEvents.get(section.id).find(event => time + TIME_EPSILON >= event.start
        && time <= event.end + TIME_EPSILON && inputs[event.id] === undefined && !results[event.id]) ?? null;
    }

    function tap(sample) {
      advance(sample, false);
      const event = prompt();
      if (!event) return false;
      inputs[event.id] = time;
      queuedSignals.push({ type: 'tap', event, at: time });
      advance(time);
      return true;
    }

    function frame() {
      const activePrompt = prompt();
      const activity = sectionEvents.get(section.id);
      const event = activePrompt || activity.find(item => time >= item.start && time <= item.end)
        || (last?.event.section === section.id && time - last.at < .64 ? last.event : null)
        || activity.reduce((near, item) => !near || Math.abs(item.hit - time) < Math.abs(near.hit - time) ? item : near, null);
      const outcome = event && (results[event.id] || (inputs[event.id] === undefined ? null : 'success'));
      return {
        time, phase, mode, section, progress: clamp((time - section.start) / (section.end - section.start), 0, 1),
        event, current: event, events: activity, outcome, last, results, inputs, hearts, score: totalScore(), gukHP, opponentHP,
        knockout, promptId: activePrompt?.id ?? null,
      };
    }

    function takeSignals() {
      const signals = queuedSignals;
      queuedSignals = [];
      return signals;
    }

    return { advance, tap, frame, takeSignals, get phase() { return phase; }, get checkpoint() { return { ...checkpoint }; } };
  }

  const exported = { createRun };
  if (typeof module !== 'undefined') module.exports = exported;
  else root.Level3Core = exported;
})(globalThis);
