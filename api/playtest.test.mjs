import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import worker from "./worker.mjs";
import { recordBridge } from "./record-bridge.mjs";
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

test("health-loss rows preserve the chapter, round and exact fall on the retry", async () => {
  const sql = new DatabaseSync(":memory:");
  prepareLocalDatabase(sql);
  const env = { DB: openDatabase(sql), ALLOWED_ORIGIN: origin };
  const runId = "18ead397-a91f-4d81-a2d9-95d8aa3bad4a";
  const send = events => worker.fetch(new Request(origin + "/api/events", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ runId, version: current, events }),
  }), env);
  const events = [
    { ...event(1, "start", 0), round: 2 },
    { ...event(2, "stage3_start", 0, "mine"), round: 2 },
    { ...event(3, "stage3_fall", 30320, "fire", "flame", 1), round: 2, healthAfter: 2, detail: "short" },
    { ...event(4, "stage3_fall", 57800, "wall", "wall", 2), round: 2, healthAfter: 0 },
    { ...event(5, "stage3_continue", 0, "mine"), round: 2, attempt: 2 },
    { ...event(6, "stage3_fall", 32400, "fire", "pyro", 1), round: 2, attempt: 2, healthAfter: 2, detail: "long" },
    { ...event(7, "stage3_damage", 81120, "bulldog", "bulldog-3", 25), round: 2, attempt: 2, healthAfter: 75 },
    { ...event(8, "stage3_clear", 118615, "victory"), round: 2, attempt: 2 },
    { ...event(9, "stage4_start", 0, "winter-street"), round: 2 },
    { ...event(10, "stage4_clear", 169000, "airbase-gate"), round: 2 },
    { ...event(11, "stage4_campaign_clear", 169000, "airbase-gate"), round: 2 },
  ];
  assert.equal((await send(events)).status, 201);
  assert.equal((await send(events)).status, 201);
  const rows = sql.prepare("SELECT level, zone, attempt, campaign_round, at_ms, cause, amount, unit, health_after, damage_detail, fatal FROM health_losses ORDER BY seq").all();
  assert.deepEqual(rows.map(row=>({ ...row })), [
    { level:3, zone:"fire", attempt:1, campaign_round:2, at_ms:30320, cause:"flame", amount:1, unit:"heart", health_after:2, damage_detail:"short", fatal:0 },
    { level:3, zone:"wall", attempt:1, campaign_round:2, at_ms:57800, cause:"wall", amount:2, unit:"heart", health_after:0, damage_detail:null, fatal:1 },
    { level:3, zone:"fire", attempt:2, campaign_round:2, at_ms:32400, cause:"pyro", amount:1, unit:"heart", health_after:2, damage_detail:"long", fatal:0 },
    { level:3, zone:"bulldog", attempt:2, campaign_round:2, at_ms:81120, cause:"bulldog-3", amount:25, unit:"hp", health_after:75, damage_detail:null, fatal:0 },
  ]);
  assert.equal(sql.prepare("SELECT level FROM events WHERE kind = 'stage4_campaign_clear'").get().level, 4);
  const summary = sql.prepare("SELECT * FROM run_summary").get();
  assert.equal(summary.level_three_clears, 1);
  assert.equal(summary.level_four_starts, 1);
  assert.equal(summary.level_four_clears, 1);
  assert.equal(summary.campaigns_completed, 1);
  assert.equal((await send([{ ...event(12, "stage3_fall", 32000, "fire", "pyro", 1), round:2, healthAfter:-1 }])).status, 400);
  const report = readFileSync(new URL("./playtest-report.sql", import.meta.url), "utf8");
  const reportRows = sql.prepare(report).all();
  assert.ok(reportRows.some(row=>row.cause==="bulldog-3" && row.total_lost===25 && row.health_unit==="hp"));
  assert.ok(reportRows.some(row=>row.cause==="wall" && row.total_lost===2 && row.fatal_losses===1));
});


test("the records relay reads rules from the verified game origin", async () => {
  const parent = { postMessage() {} };
  let handleMessage;
  const calls = [];
  const sent = [];
  const html = await recordBridge(origin).text();
  const [, script] = /<script[^>]*>([\s\S]+)<\/script>/.exec(html);
  runInNewContext(script, {
    window: { parent, addEventListener(name, listener) { handleMessage = listener; } },
    fetch: async path => {
      calls.push(path);
      if (path === "/api/events") return Response.json({ error: "Storage unavailable" }, { status: 503, headers: { "Retry-After": "3600" } });
      return Response.json({ healthTelemetry: true });
    },
  });
  const request = {
    origin, source: parent, ports: [{ postMessage: reply => sent.push(reply), close() {} }],
    data: { type: "leaderboard-request", id: 1, path: "scores?rules=1" },
  };
  await handleMessage({ ...request, origin: "http://localhost:9000" });
  await handleMessage({ ...request, data: { ...request.data, payload: { fake: 1 } } });
  assert.equal(calls.length, 0);
  await handleMessage(request);
  assert.deepEqual(calls, ["/api/scores?rules=1"]);
  assert.deepEqual({ ...sent[0] }, { id: 1, status: 200, body: { healthTelemetry: true } });
  await handleMessage({ ...request, data: { ...request.data, id: 2, path: "events", payload: {} } });
  assert.deepEqual({ ...sent[1] }, { id: 2, status: 503, retryAfter: "3600", body: { error: "Storage unavailable" } });
});
