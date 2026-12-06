(function (root) {
  "use strict";
  const ticksPerSecond = 120;
  const version = "runner-pilot-1";
  const songDuration = root.FirstLevel.duration;
  const duration = Math.ceil(songDuration * ticksPerSecond);

  function toTick(time) {
    return time >= songDuration ? duration : Math.floor(Math.max(0, time) * ticksPerSecond);
  }

  function create(chart = root.FirstLevel.makeLevel(), checkpoint, campaignScoring = false) {
    const mark = chart.checkpoints?.find(point => point.id === checkpoint && point.time < chart.duration);
    const startTick = mark ? Math.ceil(mark.time * ticksPerSecond) : 0;
    const simulation = root.RunnerCore.createRun(chart, { startTime: startTick / ticksPerSecond, campaignScoring });
    let tick = startTick;
    function advance(target) {
      while (tick < target && simulation.state.phase === "running" && simulation.state.lives > 0) {
        tick++;
        simulation.advance(Math.min(chart.duration, tick / ticksPerSecond));
      }
    }
    return {
      state: simulation.state,
      startTick,
      takeEvents: simulation.takeEvents,
      advance,
      tap(target) {
        advance(target);
        if (simulation.state.phase !== "running" || simulation.state.lives === 0) return null;
        return simulation.tap(simulation.state.time);
      },
    };
  }

  function replay(attempts) {
    let best = { score: 0, end: 0 };
    for (const { end, taps } of attempts) {
      const run = create();
      for (const tick of taps) run.tap(tick);
      run.advance(end);
      const actualEnd = run.state.time >= songDuration ? duration : Math.round(run.state.time * ticksPerSecond);
      if (end !== actualEnd || (run.state.phase === "running" && run.state.lives > 0)) return null;
      if (run.state.score >= best.score) {
        best = { score: run.state.score, end: actualEnd };
      }
    }
    return best;
  }

  root.RankedRun = { version, duration, toTick, create, replay };
})(globalThis);
