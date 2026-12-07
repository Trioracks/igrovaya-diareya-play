(() => {
  const fallKinds = new Set(['pothole', 'drift']);
  const getawayZones = {
    pursuit: 'rival-pursuit', rear: 'rival-rear', match: 'rival-charge',
    closing: 'rival-charge', braking: 'rival-charge', blast: 'breach',
    restart: 'breach-restart', 'run-up': 'breach', jump: 'breach',
    landing: 'metro-approach', city: 'metro-approach', ascent: 'metro-ascent',
  };

  function zoneAt(motion, roadZone) {
    const { getaway, busted } = motion;
    if (!getaway) return busted?.cause ?? roadZone;
    const finale = getaway.finale;
    if (getaway.caught) return 'police-backup';
    if (!finale) return getaway.age < 4 ? 'getaway-forest' : 'police-bike';
    if (finale.gate) return 'airbase-gate';
    if (finale.phase === 'surface') return finale.makarevich?.stage === 2 ? 'boss-airfield' : 'boss-street';
    if (finale.phase === 'metro') return finale.metro?.platform?.age >= 0 ? 'metro-platform' : 'metro-descent';
    if (finale.phase === 'caught') return finale.blast ? 'breach-restart' : 'rival-charge';
    return getawayZones[finale.phase] ?? roadZone;
  }

  function createTelemetry(send) {
    let opening = 0;
    let zone = 'winter-street';
    let visited = null;
    let active = false;
    let lastFailure = null;
    let seen = new Set();
    let pending = [];

    function emit(kind, time, section, cause = null, value = null, healthAfter) {
      send('stage4_' + kind, { time, zone: section, cause, value, ...(healthAfter != null && {healthAfter}) });
    }

    function begin(time, continued, section = 'winter-street') {
      opening = time;
      zone = section;
      visited = null;
      active = true;
      lastFailure = null;
      seen = new Set();
      pending = [];
      emit(continued ? 'continue' : 'start', time, section);
    }

    function encounter(hazard, cleared, damage = 0, section = zone, healthAfter) {
      const { telemetryId: id = hazard.id, contact, kind } = hazard;
      if (!active || !Number.isFinite(contact) || contact < opening) return;
      const key = id;
      if (!seen.has('tap:' + key)) {
        seen.add('tap:' + key);
        pending.push(['tap', contact, section, id, cleared ? 1 : 0]);
      }
      if (damage > 0 && !seen.has('damage:' + key)) {
        seen.add('damage:' + key);
        pending.push([fallKinds.has(kind) ? 'fall' : 'damage', contact, section, id, damage, healthAfter]);
      }
    }

    function flush() {
      pending.sort((a, b) => a[1] - b[1]);
      for (const event of pending) emit(...event);
      pending.length = 0;
    }

    function frame(time, motion, section = 'winter-street') {
      if (!active) return;
      flush();
      zone = zoneAt(motion, section);
      if (zone !== visited) {
        visited = zone;
        emit('zone', time, zone);
      }
    }

    function failed(time, reason, score, terminal) {
      if (!active || lastFailure) return;
      flush();
      lastFailure = reason;
      emit('death', time, zone, reason);
      if (terminal) finish('game_over', time, score);
    }

    function finish(outcome, time, score) {
      if (!active) return;
      flush();
      active = false;
      if (outcome === 'completed') {
        emit('clear', time, zone);
        emit('campaign_clear', time, zone);
      }
      if (outcome === 'exit' && !lastFailure) emit('exit', time, zone);
      emit('result', time, zone, outcome, score);
    }

    return { begin, encounter, frame, failed, finish };
  }

  const api = { createTelemetry, zoneAt };
  if (typeof module !== 'undefined') module.exports = api;
  if (typeof window !== 'undefined') window.Level4RideTelemetry = api;
})();
