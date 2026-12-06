import "../campaign-score.js";
import "../game-core.js";
import "../level.js";
import "../ranked-run.js";
import "../chuma-koba-cues.js";
import "../chuma-level.js";
import "../chuma-perfect.js";
import { legacyDungeon } from "./legacy-dungeon/model.mjs";
import "../level3/core.js";
import "../level3/chart.js";
import "../level4/ride.js";

const { RankedRun, ChumaLevel, ChumaPerfect, ChumaKobaCues, Level3Core, Level3Chart, Level4Ride, CampaignScore } = globalThis;
const chumaStart = ChumaPerfect.phases[0].start;
const chumaEnd = ChumaPerfect.phases.at(-1).end;
const maxAttempts = 32;
const maxInputs = 700;
const OPENING_TAP = 0, STORY_TAP = 1, ROTARY_START = 2, ROTARY_STOP = 3, RELOAD_TIME = 4, OPENING_RELOAD = 5;

const seconds = (value, limit) => Number.isFinite(value) && value >= 0 && value <= limit;
const finished = outcome => outcome === "failed" || outcome === "complete" || outcome === "exit";

export function replayChapter1(attempts, campaignScoring = false) {
  let score = 0;
  let cleared = false;
  let earnedCheckpoint;
  for (const [index, { end, taps, outcome, checkpoint }] of attempts.entries()) {
    if (checkpoint !== undefined && checkpoint !== earnedCheckpoint) return null;
    const run = RankedRun.create(undefined, checkpoint, campaignScoring);
    if (end < run.startTick || taps.some(tick => tick < run.startTick)) return null;
    for (const tick of taps) run.tap(tick);
    run.advance(end);
    const state = run.state;
    const actualEnd = state.time >= globalThis.FirstLevel.duration ? RankedRun.duration : Math.round(state.time * 120);
    const running = state.phase === "running" && state.lives > 0;
    if (end !== actualEnd || (outcome === "exit" ? !running || index !== attempts.length - 1 : running)) return null;
    if (campaignScoring && index < attempts.length - 1 && state.phase !== "lost" && state.lives > 0) return null;
    score = campaignScoring ? state.score : Math.max(score, state.score);
    cleared = state.phase === "finished" && Number.isFinite(state.finishContactAt);
    earnedCheckpoint = state.lives === 0 || state.phase === "lost" ? state.checkpoint : undefined;
  }
  return { score, cleared };
}

function replayAttempts(attempts, limit, replay, campaignScoring = false) {
  if (!Array.isArray(attempts) || attempts.length > maxAttempts) return null;
  let previous;
  let score = 0;
  for (const attempt of attempts) {
    if (!attempt || !seconds(attempt.end, limit) || !finished(attempt.outcome) ||
        "score" in attempt || "checkpoint" in attempt || (previous && previous.outcome !== "failed")) return null;
    const result = replay(attempt, previous?.checkpoint);
    if (!result || result.outcome !== attempt.outcome || result.time !== attempt.end) return null;
    score = campaignScoring ? result.score : Math.max(score, result.score);
    previous = result;
  }
  return { score, cleared: previous?.outcome === "complete" };
}

function replayChuma({ end, actions }, checkpoint, campaignScoring) {
  if (!Array.isArray(actions) || actions.length > maxInputs) return null;
  const opening = ChumaLevel.createRun(ChumaLevel.duration, { autoEntrance: true, campaignScoring });
  const restart = checkpoint && campaignScoring ? { ...checkpoint, score: 0 } : checkpoint;
  let story = restart ? ChumaPerfect.create(1, 0, { interactive: true, checkpoint: restart }) : null;
  let lastTime = story?.snapshot().time ?? 0;
  const timePoints = state => campaignScoring
    ? CampaignScore.time(ChumaKobaCues.toMusic(state.time) - (restart ? ChumaKobaCues.handover : 0)) : 0;

  function startStory() {
    opening.advance(chumaStart);
    if (opening.state.entrancePressedAt === null) return false;
    story = ChumaPerfect.create(1, opening.state.score, { interactive: true });
    return true;
  }

  for (const action of actions) {
    if (!Array.isArray(action) || action.length !== 2) return null;
    const [kind, value] = action;
    if (!Number.isInteger(kind) || kind < OPENING_TAP || kind > OPENING_RELOAD) return null;
    if (kind === RELOAD_TIME) {
      if (!story || !seconds(value, chumaEnd)) return null;
      story.advanceReload(value);
      continue;
    }
    if (!seconds(value, chumaEnd) || value < lastTime) return null;
    lastTime = value;
    if (kind === OPENING_TAP || kind === OPENING_RELOAD) {
      if (story || value > chumaStart) return null;
      if (kind === OPENING_TAP) opening.tap(value);
      else opening.reload(value);
      opening.takeEvents();
    } else {
      if (value < chumaStart || (!story && !startStory())) return null;
      if (kind === STORY_TAP) story.tap(value);
      else story.setRotaryHeld(kind === ROTARY_START, value);
      story.takeEvents();
    }
  }

  if (!story && end >= chumaStart && !startStory()) return null;
  if (!story) {
    opening.advance(end);
    return { time: opening.state.time, score: opening.state.score + timePoints(opening.state), outcome: "exit" };
  }
  story.advance(end);
  const state = story.snapshot();
  return {
    time: state.time,
    score: state.score + timePoints(state),
    outcome: state.failed ? "failed" : state.complete ? "complete" : "exit",
    checkpoint: state.hero === "koba" ? state.kobaCheckpoint : undefined,
  };
}

export function replayChapter2(attempts, campaignScoring = false) {
  return replayAttempts(attempts, chumaEnd, (attempt, checkpoint) => replayChuma(attempt, checkpoint, campaignScoring), campaignScoring);
}

function replayDungeon({ end, taps }, checkpoint, core, chart, campaignScoring) {
  if (!Array.isArray(taps) || taps.length > maxInputs) return null;
  const run = core.createRun(chart, { mode: "play", checkpoint, campaignScoring });
  let lastTime = run.frame().time;
  for (const tap of taps) {
    if (!seconds(tap, chart.duration) || tap < lastTime) return null;
    run.tap(tap);
    lastTime = tap;
    run.takeSignals();
  }
  run.advance(end);
  const state = run.frame();
  const failed = state.phase === "defeated" || state.knockout?.winner === "opponent";
  return {
    time: state.time,
    score: state.score,
    outcome: failed ? "failed" : state.phase === "complete" ? "complete" : "exit",
    checkpoint: run.checkpoint,
  };
}

export function replayChapter3(attempts, dungeon = 1, campaignScoring = false) {
  const { core, chart } = dungeon === 2 ? { core: Level3Core, chart: Level3Chart } : legacyDungeon;
  return replayAttempts(attempts, chart.duration,
    (attempt, checkpoint) => replayDungeon(attempt, checkpoint, core, chart, campaignScoring), campaignScoring);
}

export function replayChapter4(attempts) {
  return replayAttempts(attempts, Level4Ride.duration, ({ end, taps }) => {
    if (!Array.isArray(taps) || taps.length > maxInputs) return null;
    const ride = Level4Ride.createRide();
    let previous = -1;
    for (const tap of taps) {
      if (!seconds(tap, end) || tap <= previous || Level4Ride.terminalOutcome(tap, ride.at(tap)) || !ride.tap(tap)) return null;
      previous = tap;
    }
    return { time: end, outcome: Level4Ride.terminalOutcome(end, ride.at(end)) ?? "exit", score: CampaignScore.time(end) };
  }, true);
}
