(() => {
  const TICKS_PER_SECOND = 10;

  function meter(motion) {
    const { getaway, departure, woodland } = motion;
    const restart = getaway?.finale?.restart;
    if (restart || departure?.rescue?.phase === 'launch') {
      return { value: restart?.value ?? departure.rescue.meter, mode: 'launch' };
    }
    if (getaway) return null;
    const escape = departure?.escape;
    if (escape?.active) return { value: escape.value, mode: 'escape', unstable: escape.value <= .40 };
    return woodland?.balance ?? null;
  }

  function zoneBonus(gauge) {
    if (!gauge || gauge.recovering || gauge.value < .43) return 0;
    return gauge.value >= .56 ? 20 : 10;
  }

  function actionPoints(cue) {
    const seconds = cue.closes - cue.opens;
    if (seconds >= .85 || cue.kind === 'street-pass') return 50;
    return seconds > 0 && seconds < .30 ? 200 : 100;
  }

  function createScore(start) {
    const attempts = new Set();
    const accomplishments = new Set();
    let pending = [];
    let points = 0;
    let countedTicks = 0;
    let stopped = false;

    function action(cue, pressedAt, resolvesAt = pressedAt) {
      if (pressedAt < start || stopped || attempts.has(cue.id)) return;
      attempts.add(cue.id);
      pending.push({ cue, resolvesAt });
    }

    function award(id, at, now) {
      if (!Number.isFinite(at) || at < start || at > now || accomplishments.has(id)) return;
      accomplishments.add(id);
      points += 100;
    }

    function advance(time, motion, read) {
      if (stopped) return points;
      const elapsedTicks = Math.max(countedTicks, Math.floor(Math.max(0, time - start) * TICKS_PER_SECOND + 1e-8));
      const lastBonusSecond = Math.floor(countedTicks / TICKS_PER_SECOND);
      const elapsedSeconds = Math.floor(elapsedTicks / TICKS_PER_SECOND);
      for (let second = lastBonusSecond + 1; second <= elapsedSeconds; second++) {
        const sampleAt = start + second;
        const frame = sampleAt < time ? read(sampleAt, false) : motion;
        points += zoneBonus(meter(frame));
      }
      points += elapsedTicks - countedTicks;
      countedTicks = elapsedTicks;
      pending = pending.filter(({ cue, resolvesAt }) => {
        if (time < resolvesAt) return true;
        const frame = resolvesAt < time ? read(resolvesAt, false) : motion;
        if (frame.crash?.id !== cue.id && frame.getaway?.impact?.id !== cue.id) {
          points += actionPoints(cue);
        }
        return false;
      });

      const { getaway } = motion;
      if (getaway) {
        const startedAt = time - getaway.age;
        award('rescue-launch', motion.departure?.rescue?.launchTime, time);
        award('officer-hit', startedAt + getaway.officerImpactAt, time);
        const finale = getaway.finale;
        if (finale) {
          const finaleAt = time - finale.age;
          award('breach-blast', finaleAt + finale.blastAt, time);
          award('breach-jump', finaleAt + finale.jumpAt, time);
          if (finale.gate?.vaulted) award('gate-jump', finaleAt + finale.gate.takeoff, time);
          for (const hit of finale.bossHits ?? []) award(hit.id, finaleAt + hit.contact, time);
        }
      }

      stopped = Boolean(motion.defeat || motion.busted);
      return points;
    }

    return { action, advance };
  }

  const api = { createScore, meter };
  if (typeof module !== 'undefined') module.exports = api;
  if (typeof window !== 'undefined') window.Level4RideScore = api;
})();
