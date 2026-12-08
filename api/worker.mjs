import { replayChapter1, replayChapter2, replayChapter3, replayChapter4 } from "./campaign-replay.mjs";
import { recordBridge } from "./record-bridge.mjs";
import { recordsPage } from "./records-page.mjs";
import { readPublicScoreRows } from "./public-score-cache.mjs";

const { version, duration } = globalThis.RankedRun;
const campaignScore = globalThis.CampaignScore;
const supportedVersions = [version, campaignScore.version, campaignScore.continueRulesVersion,
  campaignScore.tapRulesVersion, campaignScore.previousVersion];
const uuid = /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i;
const firstLevelEvents = new Set([
  "start", "zone", "damage", "fall", "death", "continue", "restart", "clear", "exit", "game_over", "quit",
]);
const secondLevelEvents = new Set(["stage2_start", "stage2_death", "stage2_continue", "stage2_exit", "stage2_clear"]);
const thirdLevelEvents = new Set(["stage3_start", "stage3_death", "stage3_continue", "stage3_exit", "stage3_clear", "campaign_clear"]);
const fourthLevelEvents = new Set(["stage4_start", "stage4_continue", "stage4_death", "stage4_exit", "stage4_clear", "stage4_campaign_clear"]);
const stageDetail = /^stage([2-4])_(zone|damage|fall)$/;
const stageTap = /^stage([1-4])_tap$/;
const runResult = /^stage([1-4])_result$/;
const healthLoss = /^(?:stage[2-4]_)?(?:damage|fall)$/;
const eventKey = /^[\w.-]{1,80}$/;
const testCohort = /^[a-z0-9][a-z0-9-]{0,23}$/;
const bodyLimit = 65_536;
const boardSize = 10;
const ranking = "score DESC, created_at, rowid";
const detailColumns = "duration_ms AS durationMs, finish_level AS level, finish_progress AS progress, campaign_round AS round";

function integer(value, min, max) {
  return Number.isInteger(value) && value >= min && value <= max;
}

async function readBody(request, type, limit) {
  if (!request.headers.get("content-type")?.startsWith(type) || !request.body) throw new Error("Unexpected body");
  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let length = 0;
  let contents = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > limit) {
      void reader.cancel();
      throw new Error("Request too large");
    }
    contents += decoder.decode(value, { stream: true });
  }
  return contents + decoder.decode();
}

function validAttempt(attempt) {
  if (!attempt || (attempt.outcome !== undefined && attempt.outcome !== "exit") ||
      !integer(attempt.end, attempt.outcome === "exit" ? 0 : 1, duration) ||
      !Array.isArray(attempt.taps) || attempt.taps.length > 700) return false;
  return attempt.taps.every((tick, index) =>
    integer(tick, 0, attempt.end) && (index === 0 || tick > attempt.taps[index - 1]));
}

function validEvent(event) {
  if (!event || !integer(event.seq, 1, 2000) || !integer(event.attempt, 1, 100) ||
      !integer(event.at, 0, 300_000) || typeof event.kind !== "string" ||
      (event.cause !== null && (typeof event.cause !== "string" || !eventKey.test(event.cause))) ||
      (event.zone != null && (typeof event.zone !== "string" || !eventKey.test(event.zone))) ||
      (event.round != null && !integer(event.round, 1, Number.MAX_SAFE_INTEGER))) return false;
  if (event.healthAfter != null || event.detail != null) {
    if (!healthLoss.test(event.kind) || !integer(event.value, 1, 100) ||
        event.healthAfter != null && !integer(event.healthAfter, 0, 100) ||
        event.detail != null && !["short", "long", "edge"].includes(event.detail)) return false;
  }
  if (runResult.test(event.kind)) {
    return Boolean(event.zone) && ["completed", "game_over", "exit"].includes(event.cause) &&
      integer(event.value, 0, 10_000_000);
  }
  if (stageTap.test(event.kind)) return Boolean(event.zone && event.cause) && integer(event.value, 0, 2);
  if (event.kind === "test_run" || event.kind === "visit") {
    return event.at === 0 && event.value === null &&
      (event.kind === "visit" && event.cause === null || typeof event.cause === "string" && testCohort.test(event.cause));
  }
  if (event.value !== null && !integer(event.value, 0, 100)) return false;
  const detail = stageDetail.exec(event.kind);
  if (detail) return Boolean(event.zone) && (detail[2] === "zone" || integer(event.value, 1, 100));
  if (firstLevelEvents.has(event.kind)) return event.at <= Math.ceil(globalThis.FirstLevel.duration * 1000);
  return (event.at === 0 || Boolean(event.zone)) &&
    (secondLevelEvents.has(event.kind) || thirdLevelEvents.has(event.kind) || fourthLevelEvents.has(event.kind));
}

function scorePosition(db, runId, withName = false) {
  return db.prepare(
    "SELECT " + (withName ? "own.name, " : "") + "own.score, " + detailColumns +
    ", 1 + (SELECT COUNT(*) FROM scores ahead WHERE ahead.score > own.score OR " +
    "(ahead.score = own.score AND (ahead.created_at, ahead.rowid) < (own.created_at, own.rowid))) AS place " +
    "FROM scores own WHERE own.run_id = ?",
  ).bind(runId);
}

function scoreEntry({ durationMs, level, progress, round, ...entry }) {
  return { ...entry, ...campaignScore.details({ durationMs, level, progress, round }) };
}

function recoveryLocation(env) {
  return new URL(env.RECOVERY_PATH || "/record-recovery.html", env.ALLOWED_ORIGIN);
}

async function submitFromPage(request, env, reply) {
  if (request.headers.get("origin") !== env.ALLOWED_ORIGIN) return reply(403, { error: "Origin not allowed" });
  let fields;
  try { fields = new URLSearchParams(await readBody(request, "application/x-www-form-urlencoded", bodyLimit * 3 + 300)); }
  catch { return reply(400, { error: "Invalid form" }); }
  const ticket = fields.get("ticket");
  if (!ticket || !uuid.test(ticket)) return reply(400, { error: "Invalid ticket" });
  const headers = new Headers(request.headers);
  headers.set("Content-Type", "application/json");
  headers.delete("Content-Length");
  const apiRequest = new Request(new URL("/api/scores", request.url), {
    method: "POST", headers, body: fields.get("proof") ?? "",
  });
  let response;
  try { response = await route(apiRequest, env, reply); }
  catch { response = reply(503, { error: "Storage unavailable" }); }
  const receipt = new URLSearchParams({ ticket, status: String(response.status) });
  if (response.status === 201) {
    const result = await response.json();
    const { runId } = JSON.parse(fields.get("proof"));
    receipt.set("run", runId);
    receipt.set("place", result.place);
    receipt.set("score", result.score);
    for (const [field, value] of Object.entries(campaignScore.details(result))) receipt.set(field, value);
  }
  const target = recoveryLocation(env);
  target.hash = receipt.toString();
  return new Response(null, { status: 303, headers: { Location: target.href, "Cache-Control": "no-store" } });
}

async function route(request, env, reply) {
  const { pathname: path, searchParams } = new URL(request.url);
  if (path === "/api/record-bridge" && request.method === "GET") return recordBridge(env.ALLOWED_ORIGIN);
  if (path === "/records/submit" && request.method === "POST") return submitFromPage(request, env, reply);
  const scores = path === "/api/scores";
  if (request.method === "GET" && (scores || path === "/records")) {
    if (scores && searchParams.get("rules") === "1") return reply(200, { getaway: true, rounds: true, checkerJumps: true, fireJumps: true, breachStop: true, healthTelemetry: true, streetTapRules: true, shortTapRules: true, bridgeContinue: true, versions: supportedVersions });
    const runId = scores && searchParams.get("run");
    if (runId) {
      if (!uuid.test(runId)) return reply(400, { error: "Invalid run" });
      const { results: [position] } = await scorePosition(env.DB, runId, true).all();
      return position ? reply(200, scoreEntry(position)) : reply(404, { error: "Run not found" });
    }
    const paged = !scores || searchParams.has("offset");
    const offset = Number(searchParams.get("offset") ?? 0);
    if (!integer(offset, 0, 2_147_483_647)) return reply(400, { error: "Invalid offset" });
    const results = await readPublicScoreRows(new URL(request.url).origin, offset, boardSize, async () => {
      const { results } = await env.DB.prepare(
        `SELECT name, score, ${detailColumns} FROM scores ORDER BY ${ranking} LIMIT ? OFFSET ?`,
      ).bind(boardSize + 1, offset).all();
      return results;
    });
    const page = { scores: results.slice(0, boardSize).map(scoreEntry), more: results.length > boardSize };
    if (!scores) return recordsPage(page, offset, recoveryLocation(env).href);
    return reply(200, paged ? page : { scores: page.scores });
  }
  if (!scores && path !== "/api/events") return reply(404, { error: "Not found" });
  if (request.method === "OPTIONS") return reply(204);
  if (request.method !== "POST") return reply(404, { error: "Not found" });
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  if (env.WRITE_LIMIT && !(await env.WRITE_LIMIT.limit({ key: ip })).success) {
    return reply(429, { error: "Too many requests" });
  }
  let body;
  try { body = JSON.parse(await readBody(request, "application/json", bodyLimit)); }
  catch { return reply(400, { error: "Invalid request body" }); }
  if (!body || typeof body.runId !== "string" || !uuid.test(body.runId) || !supportedVersions.includes(body.version)) {
    return reply(400, { error: "Invalid run" });
  }
  if (scores) {
    const currentCampaign = body.version === campaignScore.version;
    const legacyCheckpoints = !currentCampaign && body.version !== campaignScore.continueRulesVersion;
    const tapRules = !legacyCheckpoints || body.version === campaignScore.tapRulesVersion;
    const campaign = tapRules || body.version === campaignScore.previousVersion;
    const preview = searchParams.get("preview") === "1";
    const name = typeof body.name === "string" ? body.name.normalize("NFC").trim() : "";
    if ((!preview && !/^[\p{L}\p{N}_-]{1,8}$/u.test(name)) || "score" in body ||
        (currentCampaign ? body.dungeon !== campaignScore.dungeonVersion
          : tapRules ? ![4, 5, 6].includes(body.dungeon) : campaign ? ![2, 3, 4, 5, 6].includes(body.dungeon)
          : body.dungeon !== undefined && body.dungeon !== 2) ||
        !Array.isArray(body.attempts) || body.attempts.length < 1 || body.attempts.length > 4 ||
        !body.attempts.every(validAttempt)) return reply(400, { error: "Invalid result" });
    if (body.bridge !== undefined && body.bridge !== "kamikaze") return reply(400, { error: "Invalid bridge version" });
    const newBridge = body.bridge === "kamikaze";
    const first = replayChapter1(body.attempts, campaign, newBridge, legacyCheckpoints, currentCampaign && newBridge);
    const second = replayChapter2(body.chapter2 === undefined ? [] : body.chapter2, campaign, tapRules);
    const third = replayChapter3(body.chapter3 === undefined ? [] : body.chapter3,
      body.dungeon, campaign, tapRules, legacyCheckpoints);
    const fourth = campaign ? replayChapter4(body.chapter4 === undefined ? [] : body.chapter4) : { score: 0 };
    if (!first || !second || !third || !fourth || (body.chapter2?.length && !first.cleared) ||
        (body.chapter3?.length && !second.cleared) || (body.chapter4?.length && (!campaign || !third.cleared))) {
      return reply(400, { error: "Run did not reach its recorded end" });
    }
    const { previousRunId } = body;
    let previous;
    if (previousRunId !== undefined) {
      if (legacyCheckpoints || typeof previousRunId !== "string" ||
          previousRunId === body.runId || !uuid.test(previousRunId)) return reply(400, { error: "Invalid previous run" });
      const { results } = await env.DB.prepare(
        "SELECT score, duration_ms AS durationMs, campaign_round AS round FROM scores WHERE run_id = ? AND finish_level = 4 AND finish_progress = 100",
      ).bind(previousRunId).all();
      [previous] = results;
      if (!previous) return reply(400, { error: "Previous run did not clear the campaign" });
    }
    const chapters = [body.attempts, body.chapter2, body.chapter3, body.chapter4];
    if (campaign && chapters.reduce((count, attempts) => count + Math.max(0, (attempts?.length ?? 0) - 1), 0) > 3) {
      return reply(400, { error: "Too many continues" });
    }
    const replays = [first, second, third, fourth];
    const current = campaign ? campaignScore.total(replays.map(({ score }, index) =>
      ({ score, attempts: chapters[index]?.length ?? 0 }))) : first.score + second.score + third.score;
    const total = (previous?.score ?? 0) + current;
    const last = chapters.findLastIndex(attempts => attempts?.length);
    const details = campaign ? {
      durationMs: (previous?.durationMs ?? 0) + Math.round(replays.reduce((sum, chapter) => sum + chapter.played, 0) * 1000),
      level: last + 1,
      progress: replays[last].progress,
      ...(previous && { round: previous.round + 1 }),
    } : {};
    if (preview) {
      const { results } = await env.DB.prepare("SELECT COUNT(*) + 1 AS place FROM scores WHERE score >= ?").bind(total).all();
      return reply(200, { place: results[0].place, score: total, ...details });
    }
    const [, position] = await env.DB.batch([
      env.DB.prepare(
        "INSERT INTO scores (run_id, version, name, score, duration_ms, finish_level, finish_progress, campaign_round, previous_run_id) " +
        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING",
      ).bind(body.runId, body.version, name, total, details.durationMs ?? null, details.level ?? null, details.progress ?? null,
        details.round ?? 1, previousRunId ?? null),
      scorePosition(env.DB, body.runId),
    ]);
    const [saved] = position.results;
    return saved ? reply(201, { saved: true, ...scoreEntry(saved) }) : reply(400, { error: "Previous run already continued" });
  }
  if (!Array.isArray(body.events) || body.events.length < 1 || body.events.length > 20 ||
      !body.events.every(validEvent)) return reply(400, { error: "Invalid events" });
  const insert = env.DB.prepare(
    "INSERT INTO events (run_id, seq, version, level, attempt, at_ms, kind, zone, cause, value, campaign_round, health_after, damage_detail) " +
    "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(run_id, seq) DO NOTHING",
  );
  await env.DB.batch(body.events.map(event => {
    const level = Number((runResult.exec(event.kind) ?? stageDetail.exec(event.kind) ?? stageTap.exec(event.kind))?.[1] ??
      (fourthLevelEvents.has(event.kind) ? 4 : thirdLevelEvents.has(event.kind) ? 3 : secondLevelEvents.has(event.kind) ? 2
        : ["visit", "test_run"].includes(event.kind) ? 0 : 1));
    const zone = event.zone ?? (level === 1 ? globalThis.FirstLevel.stageAt(event.at / 1000) : ["menu", "", "chuma", "dungeon", "ride"][level]);
    return insert.bind(body.runId, event.seq, body.version, level, event.attempt, event.at, event.kind, zone, event.cause, event.value,
      event.round ?? null, event.healthAfter ?? null, event.detail ?? null);
  }));
  return reply(201, { saved: true });
}

function storageUnavailable(error, reply) {
  const response = reply(503, { error: "Storage unavailable" });
  if (/daily row (?:read|write) limit/i.test(error?.message ?? "")) {
    const day = 86_400_000;
    const seconds = Math.ceil((day - Date.now() % day) / 1000) + 5;
    response.headers.set("Retry-After", String(seconds));
    response.headers.set("Access-Control-Expose-Headers", "Retry-After");
  }
  return response;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("origin");
    const sameOrigin = origin === new URL(request.url).origin;
    const headers = { "Cache-Control": "no-store", Vary: "Origin" };
    if (origin && origin === env.ALLOWED_ORIGIN) {
      headers["Access-Control-Allow-Origin"] = origin;
      headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS";
      headers["Access-Control-Allow-Headers"] = "Content-Type";
    }
    const reply = (status, data) => data === undefined ? new Response(null, { status, headers })
      : Response.json(data, { status, headers });
    if (origin && origin !== env.ALLOWED_ORIGIN && !sameOrigin) return reply(403, { error: "Origin not allowed" });
    try { return await route(request, env, reply); }
    catch (error) {
      console.error("Leaderboard request failed", error.message);
      return storageUnavailable(error, reply);
    }
  },
};
