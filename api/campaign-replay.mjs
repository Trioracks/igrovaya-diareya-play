import "../campaign-score.js";
import "../game-core.js";
import "../level.js";
import "../ranked-run.js";
import "../chuma-koba-cues.js";
import "../chuma-level.js";
import "../chuma-perfect.js";
import { legacyDungeon } from "./legacy-dungeon/model.mjs";
import { legacyEfim } from "./legacy-dungeon/efim-v3.mjs";
import "../level3/core.js";
import "../level3/chart.js";
import legacyGetaway from "./legacy-getaway.js";
import getaway from "../level4/ride-result.js";

const { RankedRun, ChumaLevel, ChumaPerfect, ChumaKobaCues, Level3Core, Level3Chart, CampaignScore } = globalThis;
const previousEvents = [...Level3Chart.events.filter(event => event.section !== "efim"), ...legacyEfim];
const previousDungeonChart = {
  ...Level3Chart, events: previousEvents.map(event => event.pursuitBurst ? Level3Chart.previousWall : event),
};
const singleJumpDungeonChart = { ...Level3Chart, events: previousEvents };
const { duelFinisher } = Level3Chart.duelVolley;
const longerFinisherDungeonChart = {
  ...Level3Chart,
  events: Level3Chart.events.map(event => event.id === duelFinisher.id ? { ...event, inputStart: event.start } : event),
};
const chumaStart = ChumaPerfect.phases[0].start;
const chumaEnd = ChumaPerfect.phases.at(-1).end;
const chumaOutro = ChumaKobaCues.toMusic(ChumaKobaCues.phases.at(-1).start);
const chumaBreaks = [[ChumaKobaCues.handover, ChumaKobaCues.start], [chumaOutro, ChumaKobaCues.end]];
const maxAttempts = 32;
const maxInputs = 700;
const OPENING_TAP = 0, STORY_TAP = 1, ROTARY_START = 2, ROTARY_STOP = 3, RELOAD_TIME = 4, OPENING_RELOAD = 5;

const seconds = (value, limit) => Number.isFinite(value) && value >= 0 && value <= limit;
const finished = outcome => outcome === "failed" || outcome === "complete" || outcome === "exit";

function playTime(from, to, cutscenes) {
  const excluded = cutscenes.reduce((total, [start, end]) =>
    total + Math.max(0, Math.min(end, to) - Math.max(start, from)), 0);
  return Math.max(0, to - from - excluded);
}

function progressAt(time, marks, cleared) {
  if (cleared) return 100;
  const next = marks.findIndex(mark => mark > time);
  if (next === -1) return 99;
  if (next === 0) return 0;
  const start = marks[next - 1];
  const segments = next - 1 + (time - start) / (marks[next] - start);
  return Math.min(99, Math.floor(100 * segments / (marks.length - 1) + 1e-8));
}

export function replayChapter1(attempts, campaignScoring = false, newBridge = false, legacyCheckpoints = true, bridgeContinue = false) {
  const previousChart = globalThis.FirstLevel.makeLevel(undefined, { legacyBridge: !newBridge, legacyCheckpoints: true });
  const checkpoints = legacyCheckpoints ? previousChart.checkpoints
    : previousChart.checkpoints.filter(mark => bridgeContinue && mark.id === "village");
  const chart = { ...previousChart, checkpoints };
  const { collapse, football, ending } = chart;
  const cutscenes = [[collapse.start, collapse.landing], [football.tackle + .12, football.end], [ending.portal, ending.protest]];
  const marks = [0, ...previousChart.checkpoints.map(mark => mark.time), chart.duration];
  let score = 0;
  let cleared = false;
  let played = 0;
  let progress = 0;
  let earnedCheckpoint;
  for (const [index, { end, taps, outcome, checkpoint }] of attempts.entries()) {
    if (checkpoint !== undefined && checkpoint !== earnedCheckpoint) return null;
    const run = RankedRun.create(chart, checkpoint, campaignScoring);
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
    if (campaignScoring) {
      played += playTime(run.startTick / 120, Math.min(state.time, state.finishContactAt), cutscenes);
      progress = progressAt(state.time, marks, cleared);
    }
    earnedCheckpoint = state.lives === 0 || state.phase === "lost" ? state.checkpoint : undefined;
  }
  return { score, cleared, ...(campaignScoring && { played, progress }) };
}

function replayAttempts(attempts, limit, replay, campaignScoring = false, marks) {
  if (!Array.isArray(attempts) || attempts.length > maxAttempts) return null;
  let previous;
  let score = 0;
  let played = 0;
  for (const attempt of attempts) {
    if (!attempt || !seconds(attempt.end, limit) || !finished(attempt.outcome) ||
        "score" in attempt || "checkpoint" in attempt || (previous && previous.outcome !== "failed")) return null;
    const result = replay(attempt, previous?.checkpoint);
    if (!result || result.outcome !== attempt.outcome || result.time !== attempt.end) return null;
    score = campaignScoring ? result.score : Math.max(score, result.score);
    if (campaignScoring) played += result.played;
    previous = result;
  }
  const cleared = previous?.outcome === "complete";
  return { score, cleared, ...(campaignScoring && {
    played, progress: progressAt(previous?.position ?? previous?.time ?? 0, marks, cleared),
  }) };
}

function replayChuma({ end, actions, streetTapRules, shortTapRules }, checkpoint, campaignScoring, tapRules) {
  if (!Array.isArray(actions) || actions.length > maxInputs) return null;
  if ([streetTapRules, shortTapRules].some(rule => rule !== undefined && (rule !== true || !tapRules))) return null;
  const opening = ChumaLevel.createRun(ChumaLevel.duration, { autoEntrance: true, campaignScoring });
  const restart = checkpoint && campaignScoring ? { ...checkpoint, score: 0 } : checkpoint;
  let story = restart ? ChumaPerfect.create(1, 0, { interactive: true, checkpoint: restart, tapRules, streetTapRules, shortTapRules }) : null;
  let lastTime = story?.snapshot().time ?? 0;
  const start = restart ? ChumaKobaCues.handover : 0;
  function resultAt(state, outcome) {
    const position = ChumaKobaCues.toMusic(state.time);
    const timePoints = campaignScoring ? CampaignScore.time(position - start) : 0;
    return {
      time: state.time, score: state.score + timePoints, outcome,
      played: playTime(start, position, chumaBreaks), position,
    };
  }

  function startStory() {
    opening.advance(chumaStart);
    if (opening.state.entrancePressedAt === null) return false;
    story = ChumaPerfect.create(1, opening.state.score, { interactive: true, tapRules, streetTapRules, shortTapRules });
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
    return resultAt(opening.state, "exit");
  }
  story.advance(end);
  const state = story.snapshot();
  return {
    ...resultAt(state, state.failed ? "failed" : state.complete ? "complete" : "exit"),
    checkpoint: state.hero === "koba" ? state.kobaCheckpoint : undefined,
  };
}

export function replayChapter2(attempts, campaignScoring = false, tapRules = false) {
  return replayAttempts(attempts, chumaEnd, (attempt, checkpoint) => replayChuma(attempt, checkpoint, campaignScoring, tapRules),
    campaignScoring, [0, ChumaKobaCues.highFive, ChumaKobaCues.end]);
}

function replayDungeon({ end, taps, model, breachStop }, checkpoint, core, chart, { campaignScoring, cutscenes, dungeon, tapRules, legacyCheckpoints }) {
  const fireJumps = model === 'fire-jumps';
  const checkerJumps = fireJumps || model === 'checker-jumps';
  if (model !== undefined && (!checkerJumps || dungeon < 7 || !tapRules)) return null;
  if (breachStop !== undefined && (breachStop !== true || !checkerJumps)) return null;
  if (!Array.isArray(taps) || taps.length > maxInputs) return null;
  const run = core.createRun(chart, { mode: "play", checkpoint, campaignScoring, legacyScoring: dungeon < 4,
    legacyFatality: dungeon === 4, tapRules, runnerTapRules: dungeon >= 7, legacyCheckpoints, checkerJumps, fireJumps, stopOnMissedBreach: breachStop });
  const start = run.frame().time;
  let lastTime = start;
  for (const tap of taps) {
    if (!seconds(tap, chart.duration) || tap < lastTime) return null;
    run.tap(tap);
    lastTime = tap;
    run.takeSignals();
  }
  run.advance(end);
  const state = run.frame();
  const failed = state.phase === "defeated" || state.knockout?.winner === "opponent";
  if (breachStop && (!failed || state.last?.result !== "miss" || !state.last.event.pursuitBurst)) return null;
  return {
    time: state.time,
    played: playTime(start, state.time, cutscenes),
    score: state.score,
    outcome: failed ? "failed" : state.phase === "complete" ? "complete" : "exit",
    checkpoint: run.checkpoint,
  };
}

export function replayChapter3(attempts, dungeon = 1, campaignScoring = false, tapRules = false, legacyCheckpoints = true) {
  const { core, chart } = dungeon === 1 ? legacyDungeon
    : { core: Level3Core, chart: dungeon === 2 ? previousDungeonChart
      : dungeon === 3 ? singleJumpDungeonChart : dungeon < 6 ? longerFinisherDungeonChart : Level3Chart };
  const cutscenes = chart.sections.filter(section => section.id === "intro" || section.id === "victory")
    .map(({ start, end }) => [start, end]);
  const intro = chart.sections.find(section => section.id === "intro");
  if (dungeon >= 3 && intro) cutscenes.push([chart.moments.wallBreak, intro.start]);
  if (dungeon >= 4) cutscenes.push([0, 2.50]);
  const rules = { campaignScoring, cutscenes, dungeon, tapRules, legacyCheckpoints };
  return replayAttempts(attempts, chart.duration,
    (attempt, checkpoint) => replayDungeon(attempt, checkpoint, core, chart, rules),
    campaignScoring, intro ? [0, intro.start, chart.duration] : [0, chart.duration]);
}

export function replayChapter4(attempts) {
  if (Array.isArray(attempts) && attempts.some(attempt => attempt?.model !== undefined)) {
    return replayAttempts(attempts, getaway.timeLimit, getaway.replay, true, getaway.progressMarks);
  }
  return replayAttempts(attempts, legacyGetaway.duration, ({ end, taps }) => {
    if (!Array.isArray(taps) || taps.length > maxInputs) return null;
    const ride = legacyGetaway.createRide();
    let previous = -1;
    for (const tap of taps) {
      if (!seconds(tap, end) || tap <= previous || legacyGetaway.terminalOutcome(tap, ride.at(tap)) || !ride.tap(tap)) return null;
      previous = tap;
    }
    return { time: end, played: end, outcome: legacyGetaway.terminalOutcome(end, ride.at(end)) ?? "exit", score: CampaignScore.time(end) };
  }, true, [0, legacyGetaway.duration]);
}
