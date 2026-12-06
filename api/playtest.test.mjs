import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import worker from "./worker.mjs";
import { openDatabase, prepareLocalDatabase } from "./local-db.mjs";

const origin = "http://localhost:8787";
const current = globalThis.CampaignScore.version;
const event = (seq, kind, at, zone, cause = null, value = null) => ({
  seq, kind, at, ...(zone && { zone }), cause, value, attempt: 1,
});

test("accepts detailed campaign events and automatic scores with repeat-safe delivery", async () => {
  const sql = new DatabaseSync(":memory:");
  prepareLocalDatabase(sql);
  const env = { DB: openDatabase(sql), ALLOWED_ORIGIN: origin };
  const send = (runId, events) => worker.fetch(new Request(origin + "/api/events", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ runId, version: current, events }),
  }), env);
  const runId = "08ead397-a91f-4d81-a2d9-95d8aa3bad4a";
  const events = [event(1,"test_run",0,null,"qa-tester"), event(2,"start",0), event(3,"clear",50000),
    event(4,"stage2_start",0,"intro"),event(5,"stage2_zone",84580,"S04"),
    event(6,"stage2_damage",85200,"S04","sewerDodge",25),
    event(7,"stage2_death",85200,"S04","sewerDodge"),
    event(8,"stage2_result",85200,"S04","game_over",27750)];
  assert.equal((await send(runId, events)).status,201);
  assert.equal((await send(runId, events)).status,201);
  const result = sql.prepare("SELECT level, zone, kind, cause, value FROM events ORDER BY seq").all();
  assert.equal(result.length,8);
  assert.deepEqual({ ...result[5] }, { level:2,zone:"S04",kind:"stage2_damage",cause:"sewerDodge",value:25 });
  assert.equal(result[7].value,27750);
  assert.equal(sql.prepare("SELECT count(*) AS count FROM scores").get().count,0);
  assert.equal((await send(runId,[event(9,"stage3_death",42000,"invalid zone;")])).status,400);
  assert.equal((await send(runId,[event(9,"stage4_damage",4500,"potholes","pothole-1",101)])).status,400);
  assert.equal((await send(runId,[event(9,"stage2_result",4500,"S04","sewerDodge",34)])).status,400);
  assert.equal((await send(runId,[event(9,"stage3_damage",68900,"doberman","doberman-3",25),
    event(10,"stage4_fall",12300,"traffic","traffic-1",1),
    event(11,"stage2_tap",85200,"S04","sewerDodge",2),
    event(12,"stage1_tap",54160,"bridge","bridge-gap",0)])).status,201);
  assert.equal((await send(runId,[event(13,"stage2_tap",85200,"S04",null,2)])).status,400);
  assert.equal((await worker.fetch(new Request(origin + "/api/events"), env)).status,404);

  const report = readFileSync(new URL("./playtest-report.sql",import.meta.url),"utf8");
  const rows = sql.prepare(report).all();
  assert.ok(rows.some(row=>row.metric==="runs_started" && row.cohort==="qa-tester" && row.count===1));
  assert.ok(rows.some(row=>row.metric==="average_score" && row.value===27750));
  assert.ok(rows.some(row=>row.metric==="deaths" && row.section==="S04" && row.cause==="sewerDodge" && row.count===1));
  assert.ok(rows.some(row=>row.metric==="tap_cooldown" && row.cause==="sewerDodge" && row.count===1));
});
