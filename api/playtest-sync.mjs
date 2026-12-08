import { execFile } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs, promisify } from "node:util";
import { prepareLocalDatabase } from "./local-db.mjs";

const streams = {
  events: {
    limit: 2000,
    columns: "run_id, seq, version, level, attempt, at_ms, kind, zone, cause, value, received_at, campaign_round, health_after, damage_detail",
    key: "run_id, seq",
  },
  scores: {
    limit: 100,
    columns: "run_id, version, name, score, created_at, duration_ms, finish_level, finish_progress, campaign_round, previous_run_id",
    key: "run_id",
  },
};

const getState = (db, table) => ({ throughRowId: 0, checkedAt: null, complete: false, generation: 0,
  ...db.prepare("SELECT through_rowid AS throughRowId, checked_at AS checkedAt, complete, generation FROM playtest_sync_state WHERE stream = ?").get(table),
});

function transaction(db, mode, action) {
  db.exec("BEGIN " + mode);
  try {
    const value = action();
    db.exec("COMMIT");
    return value;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function openPlaytestCache(filename, readOnly = false) {
  const db = new DatabaseSync(filename, { readOnly });
  try {
    db.exec("PRAGMA busy_timeout = 5000");
    if (!readOnly) {
      const existing = db.prepare("SELECT name FROM sqlite_schema WHERE name IN ('playtest_sync_state', 'events', 'scores')").all();
      if (!existing.some(table => table.name === "playtest_sync_state") &&
          existing.some(table => db.prepare("SELECT 1 FROM " + table.name + " LIMIT 1").get())) {
        throw new Error("Use a separate SQLite file for the playtest mirror");
      }
      prepareLocalDatabase(db);
      db.exec(`CREATE TABLE IF NOT EXISTS playtest_sync_state (
        stream TEXT PRIMARY KEY, through_rowid INTEGER NOT NULL, checked_at TEXT NOT NULL,
        complete INTEGER NOT NULL, generation INTEGER NOT NULL
      )`);
    }
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}

function publicState(state) {
  return { throughRowId: state.throughRowId, checkedAt: state.checkedAt, complete: Boolean(state.complete) };
}

async function syncStream(db, table, stream, fetchRows) {
  const initial = getState(db, table);
  if (!Number.isSafeInteger(initial.throughRowId) || initial.throughRowId < 0) {
    throw new Error("Invalid saved cursor for " + table);
  }
  // The cursor is local; table, columns and limits are fixed above. SQLite can seek on rowid.
  const query = `SELECT rowid, ${stream.columns} FROM ${table} WHERE rowid > ${initial.throughRowId} ORDER BY rowid LIMIT ${stream.limit}`;
  const checkedAt = new Date().toISOString();
  const { rows, rowsRead } = await fetchRows(query);
  if (!Array.isArray(rows) || rows.length > stream.limit) throw new Error("Invalid " + table + " response");
  let throughRowId = initial.throughRowId;
  for (const row of rows) {
    if (!Number.isSafeInteger(row?.rowid) || row.rowid <= throughRowId) throw new Error("Invalid " + table + " rowid order");
    throughRowId = row.rowid;
  }
  // A second process may have fetched this window while this request was in flight.
  return transaction(db, "IMMEDIATE", () => {
    const latest = getState(db, table);
    if (latest.generation !== initial.generation) return { ...publicState(latest), rows: 0, rowsRead, superseded: true };
    const columns = ["rowid", ...stream.columns.split(", ")];
    const placeholders = columns.map(() => "?").join(", ");
    const insert = db.prepare(`INSERT INTO ${table} (${columns.join(", ")}) VALUES (${placeholders}) ON CONFLICT(${stream.key}) DO NOTHING`);
    for (const row of rows) insert.run(...columns.map(column => row[column]));
    const complete = rows.length < stream.limit;
    db.prepare(`INSERT INTO playtest_sync_state (stream, through_rowid, checked_at, complete, generation)
      VALUES (?, ?, ?, ?, ?) ON CONFLICT(stream) DO UPDATE SET through_rowid = excluded.through_rowid,
      checked_at = excluded.checked_at, complete = excluded.complete, generation = excluded.generation`)
      .run(table, throughRowId, checkedAt, Number(complete), latest.generation + 1);
    return { throughRowId, checkedAt, complete, rows: rows.length, rowsRead };
  });
}

export async function syncPlaytest(db, fetchRows) {
  const events = await syncStream(db, "events", streams.events, fetchRows);
  const scores = await syncStream(db, "scores", streams.scores, fetchRows);
  return { events, scores };
}

function recentMetrics(db, since) {
  return db.prepare(`WITH testers AS (SELECT DISTINCT run_id FROM events WHERE kind = 'test_run'),
    activity AS (
      SELECT run_id, level, kind, CASE WHEN kind='start' AND attempt>1 AND at_ms>0 THEN 'checkpoint_restart'
             WHEN kind='start' AND attempt=1 THEN 'run_started' ELSE kind END AS metric
      FROM events WHERE received_at >= ? AND run_id NOT IN (SELECT run_id FROM testers)
      UNION ALL
      SELECT run_id, finish_level, 'score_saved', 'score_saved' FROM scores
      WHERE created_at >= ? AND run_id NOT IN (SELECT run_id FROM testers)
    )
    SELECT level, metric, COUNT(*) AS count, COUNT(DISTINCT run_id) AS runs FROM activity
    WHERE kind IN ('visit','start','clear','continue','death','score_saved')
       OR kind GLOB 'stage?_*' AND (kind GLOB '*_start' OR kind GLOB '*_clear' OR kind GLOB '*_continue' OR kind GLOB '*_death')
    GROUP BY level, metric ORDER BY level, metric`).all(since, since);
}

export function buildPlaytestReport(db, since) {
  return transaction(db, "DEFERRED", () => ({
    sync: Object.fromEntries(Object.keys(streams).map(table => [table, publicState(getState(db, table))])),
    ...(since === undefined
      ? { metrics: db.prepare(readFileSync(new URL("./playtest-report.sql", import.meta.url), "utf8")).all() }
      : { since: new Date(since * 1000).toISOString(), metrics: recentMetrics(db, since) }),
  }));
}

const run = promisify(execFile);

async function queryD1(wrangler, sql) {
  try {
    const { stdout } = await run(process.execPath, [wrangler, "d1", "execute", "igrovaya-leaderboard", "--remote",
      "--config", fileURLToPath(new URL("./wrangler.jsonc", import.meta.url)), "--command", sql, "--json"],
    { timeout: 45_000, maxBuffer: 8 * 1024 * 1024 });
    const [page] = JSON.parse(stdout);
    if (!page?.success || !Array.isArray(page.results)) throw new Error("D1 returned an incomplete response");
    return { rows: page.results, rowsRead: page.meta?.rows_read ?? null };
  } catch (error) {
    let detail;
    try { detail = JSON.parse(error.stdout).error?.notes?.[0]?.text; } catch { /* No structured Wrangler error. */ }
    throw new Error(detail || error.message);
  }
}

async function main() {
  const { positionals, values } = parseArgs({ allowPositionals: true,
    options: { db: { type: "string" }, wrangler: { type: "string" }, hours: { type: "string" } },
  });
  const [command] = positionals;
  const since = values.hours === undefined ? undefined : Math.floor(Date.now() / 1000) - Number(values.hours) * 3600;
  if (positionals.length !== 1 || !["sync", "report"].includes(command) || !values.db ||
      (command === "sync") !== Boolean(values.wrangler) ||
      values.hours !== undefined && (command !== "report" || !/^\d+$/.test(values.hours) ||
        !Number.isFinite(new Date(since * 1000).getTime()) || Number(values.hours) < 1)) {
    throw new Error("Usage: node api/playtest-sync.mjs sync --db <local SQLite file> --wrangler <wrangler.js>\n" +
      "       node api/playtest-sync.mjs report --db <local SQLite file> [--hours <positive integer>]");
  }
  const db = openPlaytestCache(resolve(values.db), command === "report");
  try {
    const result = command === "sync"
      ? await syncPlaytest(db, query => queryD1(resolve(values.wrangler), query))
      : buildPlaytestReport(db, since);
    console.log(JSON.stringify(result, null, 2));
  } finally {
    db.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
