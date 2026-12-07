(function (root) {
  "use strict";

  function time(seconds) {
    return Math.floor(Math.max(0, seconds) * 10 + 1e-8);
  }

  function action(kind, base, precise) {
    return kind === "coin" ? 100 : base + (precise ? 10 : 0);
  }

  function tapGate(cooldown, quiet = 0) {
    let until = -Infinity;
    let missedAt = -Infinity;
    return {
      press(at, valid) {
        if (at + 1e-8 < until) {
          until = Math.max(until, at + quiet);
          return "locked";
        }
        if (valid) return "hit";
        missedAt = at;
        until = at + cooldown;
        return "miss";
      },
      feedback(at) {
        return { age: at - missedAt, remaining: Math.max(0, until - at) };
      },
    };
  }

  function total(chapters) {
    let score = 0;
    for (const chapter of chapters) {
      if (chapter.attempts > 1) score = 0;
      if (chapter.attempts) score += chapter.score;
    }
    return score;
  }

  function best(previous, candidate) {
    if (previous?.runId === candidate.runId) return { ...previous, ...candidate };
    return previous?.score >= candidate.score ? previous : candidate;
  }

  function details(record) {
    const { durationMs, level, progress, round } = record ?? {};
    if (!Number.isSafeInteger(durationMs) || durationMs < 0 ||
        !Number.isInteger(level) || level < 1 || level > 4 ||
        !Number.isInteger(progress) || progress < 0 || progress > 100) return {};
    return { durationMs, level, progress, ...(Number.isSafeInteger(round) && round > 1 && { round }) };
  }

  function formatDuration(record) {
    const { durationMs } = details(record);
    if (durationMs === undefined) return "—";
    const seconds = Math.floor(durationMs / 1000);
    const minutes = String(Math.floor(seconds / 60)).padStart(2, "0");
    const remainder = String(seconds % 60).padStart(2, "0");
    return minutes + ":" + remainder + "," + Math.floor(durationMs / 100) % 10;
  }

  function formatFinish(record, prefix = "Уровень ") {
    const { level, progress, round } = record ?? {};
    if (!Number.isInteger(level) || level < 1 || level > 4 ||
        !Number.isInteger(progress) || progress < 0 || progress > 100) return "—";
    const result = level === 4 && progress === 100 ? "Полное прохождение" : prefix + level + " (" + progress + "%)";
    return Number.isSafeInteger(round) && round > 1 ? result + " (" + round + ")" : result;
  }

  const score = { version: "runner-campaign-5", continueRulesVersion: "runner-campaign-4",
    tapRulesVersion: "runner-campaign-3", previousVersion: "runner-campaign-2",
    continueFromGuk: true, dungeonVersion: 7,
    time, action, tapGate, total, best, details, formatDuration, formatFinish };
  if (typeof module !== "undefined" && module.exports) module.exports = score;
  root.CampaignScore = score;
})(globalThis);
