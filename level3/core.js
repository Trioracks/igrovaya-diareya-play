(function (root) {
  'use strict';

  const BOXING = new Set(['bulldog', 'doberman', 'efim']);
  const CHECKPOINTS = new Set(['mine', 'turn', 'rot', ...BOXING]);
  const FULL_HEARTS = 3;
  const FULL_HEALTH = 100;
  const TIME_EPSILON = .00001;
  const QUICK_RISE = .18;
  const JUMP_DESCENT = .41;
  const CEILING_CLEARANCE = .24;
  const HIT_RECOVERY = .40;
  const RUNNER_DEFEAT_HOLD = .88;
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
    let jump = null;
    let recovery = null;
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
      if (result === 'skipped') return;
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
        const lift = jumpPower(time);
        jump = null;
        const fatal = hearts === 0;
        if (fatal) runnerLossAt = Math.min(duration, time + RUNNER_DEFEAT_HOLD);
        const until = fatal ? runnerLossAt : time + (event.recoverFor ?? HIT_RECOVERY);
        recovery = {
          at: time, until, fadeUntil: until + .84, fatal, lift,
          kind: event.recoverFor ? 'pit' : 'hit',
          direction: -(event.arrowSide ?? 1)
        };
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

    function ceilingContact(event) {
      if (!jump || jump.at > event.end) return { at: event.end, result: 'success' };
      const highest = clamp(jump.at + jump.rise, event.hit, event.end);
      if (jumpPower(highest) < CEILING_CLEARANCE) return { at: event.end, result: 'success' };
      const liftTime = jump.from >= CEILING_CLEARANCE ? jump.at
        : jump.at + jump.rise * (1 - Math.sqrt((1 - CEILING_CLEARANCE) / (1 - jump.from)));
      return { at: Math.max(event.hit, liftTime), result: 'miss' };
    }

    function resolutionFor(event) {
      if (!event || runnerLossAt < Infinity) return { at: Infinity };
      if (mode === 'watch') return { at: event.hit, result: 'success' };
      if (event.action !== 'box' && recovery && (event.inputEnd ?? event.end) + TIME_EPSILON < recovery.until) {
        return { at: event.end, result: 'skipped' };
      }
      if (event.action === 'run-under') return ceilingContact(event);
      if (event.jumpClearance !== undefined) {
        return { at: event.end, result: jumpPower(event.end) >= event.jumpClearance ? 'success' : 'miss' };
      }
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
      if (mode === 'watch' || phase !== 'running' || runnerLossAt < Infinity || gukHP === 0
          || time < (recovery?.until ?? -Infinity)) return null;
      return sectionEvents.get(section.id).find(event => {
        if (event.action === 'run-under') return false;
        const close = event.inputEnd ?? event.end;
        const beforeClose = event.inputEnd === event.hit ? time < close - TIME_EPSILON : time <= close + TIME_EPSILON;
        return time + TIME_EPSILON >= event.start && beforeClose && inputs[event.id] === undefined && !results[event.id];
      }) ?? null;
    }

    function jumpPower(sample = time) {
      if (!jump || sample < jump.at) return 0;
      const age = sample - jump.at;
      if (age < jump.rise) return 1 - (1 - jump.from) * (1 - age / jump.rise) ** 2;
      const descent = Math.min(1, (age - jump.rise) / jump.descent);
      return 1 - descent ** 2;
    }

    function jumpRotation() {
      if (!jump) return 0;
      const progress = clamp((time - jump.at) / (jump.rise + jump.descent), 0, 1);
      return jump.turn + (jump.finish - jump.turn) * progress;
    }

    function tap(sample) {
      advance(sample, false);
      const event = prompt();
      if (event) {
        inputs[event.id] = time;
        queuedSignals.push({ type: 'tap', event, at: time });
      }
      advance(time);
      const openingDoor = section.id === 'mine' && time < (chart.moments?.mineRunStart ?? 0);
      const falling = time < (recovery?.until ?? -Infinity);
      if (mode === 'play' && phase === 'running' && section.start < introStart && runnerLossAt === Infinity
          && !openingDoor && !falling && event?.action !== 'dash' && event?.action !== 'box') {
        const [quickRise, descent] = event?.jumpArc ?? [QUICK_RISE, JUMP_DESCENT];
        const rise = event ? Math.max(quickRise, event.hit - time) : quickRise;
        const from = jumpPower();
        const turn = from > 0 ? jumpRotation() : 0;
        jump = { at: time, rise, descent, from, turn, finish: Math.floor(turn + .5) + 1 };
        if (!event) queuedSignals.push({ type: 'jump', at: time });
      }
      return Boolean(event);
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
        recovery: time < (recovery?.fadeUntil ?? -Infinity) ? recovery : null,
        knockout, jumpPower: jumpPower(), jumpRotation: jumpRotation(), jumpAt: jump?.at, promptId: activePrompt?.id ?? null,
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
