(function (root) {
  "use strict";

  function time(seconds) {
    return Math.floor(Math.max(0, seconds) * 10 + 1e-8);
  }

  function action(kind, base, precise) {
    return kind === "coin" ? 100 : base + (precise ? 10 : 0);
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

  const score = { version: "runner-campaign-2", time, action, total, best };
  if (typeof module !== "undefined" && module.exports) module.exports = score;
  root.CampaignScore = score;
})(globalThis);
