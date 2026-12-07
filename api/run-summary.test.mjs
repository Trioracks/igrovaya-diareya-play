import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import worker from "./worker.mjs";
import { openDatabase, prepareLocalDatabase } from "./local-db.mjs";

const migration = readFileSync(new URL("./migrations/0001.sql", import.meta.url), "utf8");
const summaryMigration = readFileSync(new URL("./migrations/0002_run_summary.sql", import.meta.url), "utf8");
const thirdLevelMigration = readFileSync(new URL("./migrations/0003_run_summary_level_three.sql", import.meta.url), "utf8");
const summary = "SELECT * FROM run_summary";
const names = ["visit", "stage2_start", "stage2_death", "stage2_continue", "stage2_clear", "stage2_exit", "stage3_start",
  "stage3_death", "stage3_continue", "stage3_exit", "campaign_clear", "game_over", "quit"];

test("Worker accepts campaign and page outcomes and keeps them private", async () => {
  const sql = new DatabaseSync(":memory:");
  sql.exec(migration);
  sql.exec(summaryMigration);
  sql.exec(thirdLevelMigration);
  prepareLocalDatabase(sql);
  const runId = "07ead397-a91f-4d81-a2d9-95d8aa3bad4a";
  const env = { DB: openDatabase(sql), ALLOWED_ORIGIN: "http://localhost:8787" };
  const response = await worker.fetch(new Request("http://localhost:8787/api/events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      runId, version: "runner-pilot-1", events: names.map((kind, index) => ({
        seq: index + 1, attempt: 1, at: 0, kind, cause: null, value: null,
      })),
    }),
  }), env);
  assert.equal(response.status, 201);
  assert.deepEqual(sql.prepare("SELECT level FROM events ORDER BY seq").all().map(row => row.level), [0, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 1, 1]);
  assert.equal((await worker.fetch(new Request("http://localhost:8787/api/events"), env)).status, 404);
});

test("counts retries once and separates campaign wins, game overs, exits and missing results", () => {
  const sql = new DatabaseSync(":memory:");
  sql.exec(migration);
  sql.exec(summaryMigration);
  sql.exec(thirdLevelMigration);
  const event = sql.prepare(
    "INSERT INTO events (run_id, seq, version, level, attempt, at_ms, kind, zone, received_at) VALUES (?, ?, 'v1', 1, 1, 0, ?, 'city', unixepoch() - ?)",
  );
  const add = (id, kinds, age = 0) => kinds.forEach((kind, index) => event.run(id, index + 1, kind, age));
  add("page", ["visit"]);
  add("won", ["start", "continue", "start", "clear", "stage2_start", "stage2_clear", "stage3_start", "campaign_clear"]);
  add("over", ["start", "death", "game_over"]);
  add("left", ["start", "clear", "stage2_start", "stage2_clear", "stage3_start", "stage3_exit"]);
  add("unfinished", ["start", "clear"], 1900);
  add("recent", ["start", "death"]);
  add("legacy", ["start", "death", "continue", "start", "continue", "start", "continue", "start", "death", "exit"]);
  assert.deepEqual({ ...sql.prepare(summary).get() }, {
    page_opens: 1, runs_started: 6, level_one_clears: 3, level_two_starts: 2, level_two_clears: 2, level_three_starts: 2,
    campaigns_completed: 1, game_overs: 2, explicit_exits: 1, recent_runs_without_result: 1, inactive_runs_without_result: 1,
  });
  event.run("unfinished", 3, "campaign_clear", 0);
  const updated = sql.prepare(summary).get();
  assert.equal(updated.campaigns_completed, 2);
  assert.equal(updated.inactive_runs_without_result, 0);
});
