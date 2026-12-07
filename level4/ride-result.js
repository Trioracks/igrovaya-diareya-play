(() => {
  const rideModel = typeof module === 'undefined' ? window.Level4Ride : require('./ride.js');
  const scoreModel = typeof module === 'undefined' ? window.Level4RideScore : require('./ride-score.js');
  const comic = typeof module === 'undefined' ? window.Level4GetawayComic : require('./getaway-comic.js');
  const { departure } = rideModel;
  const trackEnd = 168.494716553288;
  const timeLimit = 240;
  const progressMarks = [0, 20.62, 47, departure.wipe, 115, 142, trackEnd];

  function prepareOpening(run, position) {
    let balanceTap = -1;
    for (let time = 0; time < position; time += .022) {
      const motion = run.at(time, false);
      const cue = motion.cue;
      if (cue && time >= (cue.beat ?? cue.opens) - .01) run.tap(time, 1, cue.id);
      else if ((motion.woodland.balance || motion.departure.escape?.active) && time - balanceTap > .19 && run.tap(time)) {
        balanceTap = time;
      }
    }
  }

  function outcomeAt(time, motion) {
    const finale = motion.getaway?.finale;
    if (!motion.defeat && comic.shouldStart(finale?.gate)) return 'complete';
    if (motion.defeat) return motion.defeat.finished ? 'failed' : null;
    if (motion.busted) return motion.busted.age >= 2.12 ? 'failed' : null;
    return finale?.finished || time >= trackEnd && !motion.getaway ? 'failed' : null;
  }

  function retryOpening(motion, opening = 0, startsAsGoblin = false) {
    return motion.busted || (motion.getaway && !startsAsGoblin) ? departure.wipe + .08 : opening;
  }

  function replay(attempt, checkpoint = 0) {
    const { end, opening, taps, model } = attempt;
    if (model !== 'getaway' || opening !== checkpoint || end < opening || !Array.isArray(taps) || taps.length > 700) return null;
    const score = scoreModel.createScore(opening);
    const ride = rideModel.createRide({ awardAction: score.action });
    prepareOpening(ride, opening);
    let last = opening;
    for (const tap of taps) {
      if (!Array.isArray(tap) || tap.length !== 3) return null;
      const [time, lane, cue] = tap;
      if (!Number.isFinite(time) || time < last || time > end || ![null, -1, 0, 1].includes(lane) ||
          !(cue === null || typeof cue === 'string' && /^[a-z0-9-]{1,80}$/.test(cue))) return null;
      const motion = ride.at(time);
      if (outcomeAt(time, motion)) return null;
      score.advance(time, motion, ride.at);
      if (!ride.tap(time, lane ?? undefined, cue ?? undefined)) return null;
      last = time;
    }
    const motion = ride.at(end);
    const points = score.advance(end, motion, ride.at);
    const outcome = outcomeAt(end, motion) ?? 'exit';
    const earlier = end - .25;
    if (outcome !== 'exit' && earlier > last && outcomeAt(earlier, ride.at(earlier))) return null;
    const retry = outcome === 'failed' ? retryOpening(motion) : undefined;
    return { time: end, played: end - opening, score: points, outcome, checkpoint: retry };
  }

  const api = { prepareOpening, retryOpening, replay, outcomeAt, timeLimit, progressMarks };
  if (typeof module !== 'undefined') module.exports = api;
  else window.Level4RideResult = api;
})();