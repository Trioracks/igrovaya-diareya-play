import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { prepareLocalDatabase } from "./local-db.mjs";
import { buildPlaytestReport, openPlaytestCache, syncPlaytest } from "./playtest-sync.mjs";

function fixture() {
  const source = new DatabaseSync(":memory:");
  prepareLocalDatabase(source);
  const local = openPlaytestCache(":memory:");
  const recent = source.prepare("INSERT INTO events (rowid,run_id,seq,version,level,attempt,at_ms,kind,zone,received_at) VALUES (?, ?, ?, 'runner-pilot-1', 1, 1, 0, ?, 'city', 1000)");
  const calls = [];
  async function fetchRows(query) {
    calls.push(query);
    const details = source.prepare("EXPLAIN QUERY PLAN " + query).all().map(row => row.detail).join(" ");
    assert.match(details, /SEARCH (events|scores) USING INTEGER PRIMARY KEY \(rowid>\?\)/);
    const rows = source.prepare(query).all();
    return { rows, rowsRead: rows.length };
  }
  return { source, local, recent, calls, fetchRows };
}

test("sync reads fixed rowid windows, persists cursors, and builds reports without further queries", async () => {
  const { source, local, recent, calls, fetchRows } = fixture();
  try {
    source.exec("BEGIN");
    for (let id = 1; id <= 2050; id++) recent.run(id, "run-" + id, 1, "start");
    source.exec("COMMIT");
    source.exec("INSERT INTO scores (rowid,run_id,version,name,score,created_at) VALUES (10,'run-1','runner-pilot-1','qa',52,999)");
    const first = await syncPlaytest(local, fetchRows);
    assert.equal(first.events.rows, 2000);
    assert.equal(first.events.rowsRead, 2000);
    assert.equal(first.events.throughRowId, 2000);
    assert.equal(first.events.complete, false);
    assert.equal(first.scores.throughRowId, 10);
    assert.equal(first.scores.complete, true);

    // A delayed event from an existing run, with an earlier seq and the same timestamp.
    recent.run(4096, "run-2050", 3, "clear");
    recent.run(5500, "run-2050", 2, "start");
    const second = await syncPlaytest(local, fetchRows);
    assert.equal(second.events.rows, 52);
    assert.equal(second.events.throughRowId, 5500);
    assert.equal(second.events.complete, true);
    assert.equal(second.scores.rows, 0);
    assert.equal(local.prepare("SELECT received_at FROM events WHERE rowid=4096").get().received_at, 1000);
    const report = buildPlaytestReport(local);
    assert.equal(report.sync.events.complete, true);
    assert.equal(report.metrics.find(metric => metric.metric === "runs_started").count, 2050);
    const hour = buildPlaytestReport(local, 1000);
    assert.equal(hour.since, "1970-01-01T00:16:40.000Z");
    assert.equal(hour.metrics.find(metric => metric.metric === "run_started").runs, 2050);
    assert.equal(hour.metrics.find(metric => metric.metric === "clear").runs, 1);
    assert.equal(hour.metrics.some(metric => metric.metric === "score_saved"), false);
    assert.equal(calls.length, 4);
    const third = await syncPlaytest(local, fetchRows);
    assert.equal(third.events.rows, 0);
    assert.equal(local.prepare("SELECT COUNT(*) AS count FROM events").get().count, 2052);
  } finally {
    local.close();
    source.close();
  }
});

test("safe retries retain a completed event pull when the scores pull fails", async () => {
  const { source, local, recent, fetchRows } = fixture();
  try {
    recent.run(15, "a-run", 1, "start");
    await assert.rejects(syncPlaytest(local, async query => {
      if (query.includes("FROM scores")) throw new Error("D1 unavailable");
      return fetchRows(query);
    }), /D1 unavailable/);
    const state = buildPlaytestReport(local).sync;
    assert.equal(state.events.throughRowId, 15);
    assert.equal(state.scores.checkedAt, null);
    const retry = await syncPlaytest(local, fetchRows);
    assert.equal(retry.events.rows, 0);
    assert.equal(retry.scores.complete, true);
  } finally {
    local.close();
    source.close();
  }
});

test("a slower concurrent sync cannot regress a cursor or overwrite its completion status", async () => {
  const { source, local, recent, fetchRows } = fixture();
  try {
    recent.run(15, "a-run", 1, "start");
    let releaseSlowPull;
    const gate = new Promise(resolve => { releaseSlowPull = resolve; });
    const slow = syncPlaytest(local, async query => {
      const page = await fetchRows(query);
      if (query.includes("FROM events")) await gate;
      return page;
    });
    recent.run(16, "second-run", 1, "start");
    const fast = await syncPlaytest(local, fetchRows);
    releaseSlowPull();
    const late = await slow;
    assert.equal(fast.events.throughRowId, 16);
    assert.equal(late.events.throughRowId, 16);
    assert.equal(late.events.rows, 0);
    assert.equal(buildPlaytestReport(local).sync.events.complete, true);
  } finally {
    local.close();
    source.close();
  }
});
