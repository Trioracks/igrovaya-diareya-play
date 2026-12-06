import { readFile, writeFile } from "node:fs/promises";
import "../campaign-score.js";

const target = new URL("../leaderboard-snapshot.json", import.meta.url);
const endpoint = "https://igrovaya-leaderboard.trioracks-games.workers.dev/api/scores";
const scores = [];
for (let offset = 0; offset < 100; offset += 10) {
  const response = await fetch(endpoint + "?offset=" + offset, { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error("Leaderboard returned " + response.status);
  const page = await response.json();
  if (!Array.isArray(page.scores) || typeof page.more !== "boolean" || page.scores.length > 10 ||
      page.scores.some(row => typeof row?.name !== "string" || !Number.isSafeInteger(row?.score) || row.score < 0)) {
    throw new Error("Unexpected leaderboard response");
  }
  scores.push(...page.scores.map(row => ({ name: row.name, score: row.score, ...globalThis.CampaignScore.details(row) })));
  if (!page.more) break;
}

const previous = await readFile(target, "utf8").then(JSON.parse, error => {
  if (error.code !== "ENOENT") throw error;
});
if (JSON.stringify(previous?.scores) !== JSON.stringify(scores)) {
  await writeFile(target, JSON.stringify({ updatedAt: new Date().toISOString(), scores }, null, 2) + "\n");
}
