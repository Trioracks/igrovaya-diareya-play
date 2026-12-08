(function () {
  "use strict";
  const prefix = "igrovaya.leaderboard.";
  const pageSize = 10;
  const { toTick, version: legacyVersion } = window.RankedRun;
  const version = window.CampaignScore?.version ?? legacyVersion;
  const dungeonVersion = window.CampaignScore?.dungeonVersion ?? 6;
  const test = new URLSearchParams(location.search).get("test");
  const cohort = /^[a-z0-9][a-z0-9-]{0,23}$/.test(test ?? "") ? test : null;
  const origin = window.LeaderboardApiOrigin;
  const scoreLabel = document.querySelector("#submit-score");
  const personalLabel = document.querySelector("#personal-score-label");
  const personalName = document.querySelector("#personal-score-name");
  const placeLabel = document.querySelector("#player-place");
  const scoreValue = document.querySelector("#submit-score-value");
  const scoreDetails = document.querySelector("#submit-score-details");
  const { details, formatDuration, formatFinish } = window.CampaignScore;
  const board = document.querySelector("#leaderboard");
  const title = document.querySelector("#leaderboard-title");
  const form = document.querySelector("#score-form");
  const nameInput = document.querySelector("#score-name");
  const status = document.querySelector("#leaderboard-status");
  const formError = document.querySelector("#score-error");
  const message = document.querySelector("#leaderboard-message");
  const list = document.querySelector("#leaderboard-list");
  const saveButton = document.querySelector("#save-score");
  const skipButton = document.querySelector("#skip-score");
  const retryButton = document.querySelector("#retry-leaderboard");
  const recoverLink = document.querySelector("#recover-score");
  const moreButton = document.querySelector("#more-leaderboard");
  let session;
  let screen;
  let requestId = 0;
  let sendingScore = false;
  let sendingEvents = false;
  let scoreRetry;
  let eventRetry;
  let scoreDelay = 3000;
  let eventDelay = 3000;
  let deliveryError = "";
  let deliveryUnavailable = false;
  let relay;
  let relayPreferred = false;
  let relayRequestId = 0;
  let getawayVerified = false;
  let roundsVerified = false;
  let checkerJumpsVerified = false;
  let fireJumpsVerified = false;
  let breachStopVerified = false;
  let healthTelemetryVerified = false;
  let streetTapRulesVerified = false;
  let shortTapRulesVerified = false;
  let bridgeContinueVerified = false;
  let verifiedVersions = [];
  let verificationPending = false;
  let versionCheck;

  function read(key) {
    try { return JSON.parse(localStorage.getItem(prefix + key)); } catch { return null; }
  }

  function write(key, value) {
    try {
      localStorage.setItem(prefix + key, JSON.stringify(value));
      return true;
    } catch { return false; }
  }

  function entries(type) {
    try {
      return Object.keys(localStorage).filter(key => key.startsWith(prefix + type + "."))
        .map(key => key.slice(prefix.length));
    } catch { return []; }
  }

  function relayPage() {
    if (relay) return relay;
    const iframe = document.createElement("iframe");
    const relayOrigin = new URL(origin).origin;
    iframe.hidden = true;
    iframe.title = "Подключение к лидерборду";
    iframe.setAttribute("sandbox", "allow-scripts allow-same-origin");
    iframe.src = relayOrigin + "/api/record-bridge";
    relay = new Promise((resolve, reject) => {
      function ready(event) {
        if (event.origin !== relayOrigin || event.source !== iframe.contentWindow ||
            event.data?.type !== "leaderboard-ready") return;
        clearTimeout(timeout);
        window.removeEventListener("message", ready);
        resolve({ frame: iframe.contentWindow, relayOrigin });
      }
      const timeout = setTimeout(() => {
        window.removeEventListener("message", ready);
        iframe.remove();
        relay = undefined;
        reject(new Error("Leaderboard connection failed"));
      }, 9000);
      window.addEventListener("message", ready);
      document.body.append(iframe);
    });
    return relay;
  }

  async function sendThroughRelay(path, payload) {
    const { frame, relayOrigin } = await relayPage();
    const id = ++relayRequestId;
    return new Promise((resolve, reject) => {
      const channel = new MessageChannel();
      const timeout = setTimeout(() => {
        channel.port1.close();
        reject(new Error("Leaderboard response timed out"));
      }, 15_000);
      channel.port1.onmessage = event => {
        const { id: received, status, retryAfter, body } = event.data ?? {};
        if (received !== id || !Number.isInteger(status)) return;
        clearTimeout(timeout);
        channel.port1.close();
        relayPreferred = true;
        resolve({ status, ok: status >= 200 && status < 300, retryAfter, json: async () => body });
      };
      frame.postMessage({ type: "leaderboard-request", id, path, payload }, relayOrigin, [channel.port2]);
    });
  }

  async function send(path, payload) {
    if (path !== "scores" && relayPreferred && navigator.onLine) {
      try { return await sendThroughRelay(path, payload); }
      catch { relayPreferred = false; }
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);
    const options = { signal: controller.signal, credentials: "omit" };
    if (payload) {
      options.method = "POST";
      options.headers = { "Content-Type": "application/json" };
      options.body = JSON.stringify(payload);
    }
    try { return await fetch(origin + "/api/" + path, options); }
    catch (error) {
      if (!origin || !navigator.onLine) throw error;
      return await sendThroughRelay(path, payload);
    }
    finally { clearTimeout(timeout); }
  }

  function usesFireJumps(proof) {
    return proof.chapter3?.some(attempt => attempt.model === 'fire-jumps');
  }

  function usesBridgeContinue(proof) {
    return proof.version === version && proof.attempts?.some(attempt => attempt.checkpoint === "village");
  }

  function scoreQueueKey(proof) {
    if (usesBridgeContinue(proof)) return 'bridge-score.' + proof.runId;
    return (usesFireJumps(proof) ? 'fire-score.' : 'score.') + proof.runId;
  }

  function scoreQueueKeys() {
    return [...entries('score'), ...entries('fire-score'), ...entries('bridge-score')];
  }

  async function canVerify(proof) {
    const needsGetaway = proof.bridge || proof.chapter4?.some(attempt => attempt.model);
    const needsCheckerJumps = proof.chapter3?.some(attempt => attempt.model === 'checker-jumps');
    const needsFireJumps = usesFireJumps(proof);
    const needsBreachStop = proof.chapter3?.some(attempt => attempt.breachStop);
    const needsStreetTapRules = proof.chapter2?.some(attempt => attempt.streetTapRules);
    const needsShortTapRules = proof.chapter2?.some(attempt => attempt.shortTapRules);
    const needsBridgeContinue = usesBridgeContinue(proof);
    const needsVersion = proof.version &&
      ![legacyVersion, "runner-campaign-2", "runner-campaign-3"].includes(proof.version);
    const compatible = () => (!needsGetaway || getawayVerified) &&
      (!proof.previousRunId || roundsVerified) && (!needsCheckerJumps || checkerJumpsVerified) &&
      (!needsFireJumps || fireJumpsVerified) && (!needsBreachStop || breachStopVerified) &&
      (!needsStreetTapRules || streetTapRulesVerified) && (!needsShortTapRules || shortTapRulesVerified) &&
      (!needsBridgeContinue || bridgeContinueVerified) && (!proof.healthTelemetry || healthTelemetryVerified) &&
      (!needsVersion || verifiedVersions.includes(proof.version));
    if (compatible()) return true;
    versionCheck ??= send("scores?rules=1").then(response => response.json()).then(result => {
      getawayVerified = result.getaway === true;
      roundsVerified = result.rounds === true;
      checkerJumpsVerified = result.checkerJumps === true;
      fireJumpsVerified = result.fireJumps === true;
      breachStopVerified = result.breachStop === true;
      healthTelemetryVerified = result.healthTelemetry === true;
      streetTapRulesVerified = result.streetTapRules === true;
      shortTapRulesVerified = result.shortTapRules === true;
      bridgeContinueVerified = result.bridgeContinue === true;
      verifiedVersions = Array.isArray(result.versions) ? result.versions : [];
    }).finally(() => { versionCheck = undefined; });
    await versionCheck;
    return compatible();
  }

  function remove(key) {
    localStorage.removeItem(prefix + key);
  }

  function storageRetryDelay() {
    const until = read("storage-retry-at");
    return Number.isSafeInteger(until) ? Math.max(0, until - Date.now()) : 0;
  }

  function deferStorageRetry(response) {
    if (response.status !== 503) return;
    const seconds = Number(response.headers?.get("Retry-After") ?? response.retryAfter);
    if (!Number.isSafeInteger(seconds) || seconds < 1 || seconds > 86_460) return;
    const delay = Math.max(storageRetryDelay(), seconds * 1000 + Math.floor(Math.random() * 15_000));
    write("storage-retry-at", Date.now() + delay);
  }

  function resumeStorage() {
    if (!storageRetryDelay()) return;
    remove("storage-retry-at");
    flush();
  }

  function storageOutageMessage(retryDelay, outage) {
    const notice = outage ? "Сервер рекордов временно недоступен." : "Обновление рекордов на паузе.";
    if (!retryDelay) return notice;
    const retryTime = new Date(Date.now() + retryDelay).toLocaleTimeString("ru-RU", {
      timeZone: "Europe/Moscow", hour: "2-digit", minute: "2-digit",
    });
    return notice + " Попробуйте снова после " + retryTime + " МСК.";
  }

  function pendingDelivery() {
    if (!scoreQueueKeys().length) return "";
    if (sendingScore) return "Отправляем результат…";
    if (!navigator.onLine) return "Результат на устройстве. Отправим при подключении.";
    if (storageRetryDelay()) return "Результат сохранён на устройстве.";
    if (verificationPending) return "Результат сохранён на устройстве. Сервер рекордов ещё обновляется.";
    return deliveryError || "Результат на устройстве. Ждём подтверждения сервера.";
  }

  async function flushScores(force = false) {
    if (sendingScore || (!force && !navigator.onLine)) return;
    clearTimeout(scoreRetry);
    scoreRetry = undefined;
    const scores = scoreQueueKeys().map(key => [key, read(key)]).filter(([, score]) => score);
    if (!scores.length) return;
    const deferred = force ? 0 : storageRetryDelay();
    if (deferred) {
      scoreRetry = setTimeout(flushScores, deferred);
      if (screen) renderBoard();
      return;
    }
    scores.sort(([, a], [, b]) => (a.round ?? 1) - (b.round ?? 1));
    sendingScore = true;
    if (screen) renderBoard();
    let wait = 1500;
    verificationPending = false;
    try {
      for (const [key, score] of scores) {
        if (!await canVerify(score)) {
          verificationPending = true;
          wait = 60_000;
          break;
        }
        const response = await send("scores", score);
        const result = await response.json().catch(() => ({}));
        const saved = response.ok && result.saved === true;
        const rejected = response.status === 400 && typeof result.error === "string";
        if (!saved && !rejected) {
          deferStorageRetry(response);
          deliveryUnavailable = response.status === 503;
          deliveryError = deliveryUnavailable ? "Результат сохранён на устройстве."
            : response.status === 429 ? "Слишком много запросов. Результат на устройстве."
            : response.ok ? "Сервер прислал неполный ответ. Результат на устройстве."
            : "Ошибка сервера (" + response.status + "). Результат на устройстве.";
          throw new Error("Retry score");
        }
        const rejectKey = "rejected." + score.runId;
        if (rejected && !write(rejectKey, { ...score, checkedAfterUpdate: true })) throw new Error("Keep score");
        if (saved && read(rejectKey)) remove(rejectKey);
        remove(key);
        if (saved && force) resumeStorage();
        if (continuation()?.runId === score.runId) {
          if (saved) write("continuation", { runId: score.runId, score: result.score, round: result.round ?? 1, name: score.name });
          else if (rejected) {
            remove("continuation");
            window.dispatchEvent?.(new Event("campaign-continuation"));
          }
        }
        deliveryError = "";
        deliveryUnavailable = false;
        let personal;
        if (saved && Number.isSafeInteger(result.place)) {
          const candidate = { runId: score.runId, name: score.name, place: result.place, score: result.score, ...details(result) };
          personal = window.CampaignScore.best(read("personal"), candidate);
          write("personal", personal);
        }
        const resultText = saved ? "Результат сохранён" : "Сервер не смог подтвердить результат";
        status.textContent = resultText;
        if (screen) {
          if (screen.proposal?.proof.runId === score.runId) {
            screen.feedback = resultText;
            screen.submitted = saved;
            if (saved) {
              screen.place = result.place;
              screen.proposal.name = result.name ?? score.name;
              screen.proposal.score = result.score ?? screen.proposal.score;
              Object.assign(screen.proposal, details(result));
            }
          } else if (!screen.proposal) {
            screen.feedback = resultText;
            if (personal) {
              Object.assign(screen, { personal, place: personal.place });
              scoreLabel.hidden = false;
            }
          }
          renderBoard();
          void refreshScores();
        }
      }
      scoreDelay = 3000;
    } catch {
      deliveryError ||= "Связь с лидербордом прервалась. Результат на устройстве.";
      wait = Math.max(scoreDelay, storageRetryDelay());
      scoreDelay = Math.min(scoreDelay * 2, 60_000);
    } finally {
      sendingScore = false;
      if (screen) renderBoard();
      if (navigator.onLine && scoreQueueKeys().length) scoreRetry = setTimeout(flushScores, wait);
    }
  }

  function eventQueueKeys() {
    return [...entries('event'), ...entries('health-event')];
  }

  async function flushEvents() {
    if (sendingEvents || !navigator.onLine) return;
    clearTimeout(eventRetry);
    eventRetry = undefined;
    const keys = eventQueueKeys();
    if (!keys.length) return;
    const deferred = storageRetryDelay();
    if (deferred) {
      eventRetry = setTimeout(flushEvents, deferred);
      return;
    }
    sendingEvents = true;
    let wait = 1500;
    try {
      for (const key of keys) {
        const batch = read(key);
        if (!batch?.events.length) continue;
        if (!await canVerify(batch)) {
          wait = 60_000;
          continue;
        }
        const response = await send("events", { ...batch, events: batch.events.slice(0, 20) });
        if (!response.ok && response.status !== 400) {
          deferStorageRetry(response);
          throw new Error("Retry events");
        }
        const outstanding = read(key);
        if (!outstanding) continue;
        const confirmed = batch.events[Math.min(19, batch.events.length - 1)].seq;
        outstanding.events = outstanding.events.filter(event => event.seq > confirmed);
        if (outstanding.events.length) write(key, outstanding);
        else remove(key);
      }
      eventDelay = 3000;
    } catch {
      wait = Math.max(eventDelay, storageRetryDelay());
      eventDelay = Math.min(eventDelay * 2, 60_000);
    } finally {
      sendingEvents = false;
      if (navigator.onLine && eventQueueKeys().length) eventRetry = setTimeout(flushEvents, wait);
    }
  }

  function flush() {
    void flushScores();
    void flushEvents();
  }

  function queueEvent(runId, event) {
    const healthTelemetry = event.round !== undefined;
    const key = (healthTelemetry ? "health-event." : "event.") + runId;
    const batch = read(key) || { runId, version, events: [], ...(healthTelemetry && { healthTelemetry }) };
    batch.events.push(event);
    write(key, batch);
    const urgent = event.kind === "quit" || event.kind === "game_over" || event.kind === "campaign_clear" || event.kind.endsWith("_result");
    if (!sendingEvents && (!eventRetry || urgent)) {
      clearTimeout(eventRetry);
      eventRetry = setTimeout(flushEvents, Math.max(urgent ? 100 : 6000, storageRetryDelay()));
    }
  }

  function record(kind, time, cause = null, value = null, zone = null, attempt = session?.attempt, health = {}) {
    if (!session || attempt > 100 || session.seq >= 2000) return;
    queueEvent(session.runId, {
      seq: ++session.seq, attempt, round: session.round, at: Math.round(time * 1000), kind, cause, value,
      ...(zone && { zone }), ...(health.healthAfter != null && { healthAfter: health.healthAfter }),
      ...(health.detail && { detail: health.detail }),
    });
  }

  function chapterEvent(kind, { time = 0, zone, cause = null, value = null, healthAfter, detail } = {}) {
    if (!session) return;
    const match = /^stage([2-4])_(\w+)$/.exec(kind);
    if (!match) { record(kind, time, cause, value); return; }
    const [, number, action] = match;
    const level = Number(number);
    const chapter = session.telemetry[level] ??= { attempt: 1 };
    if (action === "continue") {
      chapter.attempt++;
      chapter.zone = null;
      chapter.lastHit = null;
    }
    if (action === "zone") {
      if (chapter.zone === zone) return;
      chapter.zone = zone;
    }
    if (action === "damage" || action === "fall") chapter.lastHit = { time, zone, cause };
    if (action === "clear" || action === "death" || action === "exit") {
      session.finish = { level, time, zone, attempt: chapter.attempt };
    }
    if (action === "death" && chapter.lastHit && !cause) ({ time, zone, cause } = chapter.lastHit);
    if (action === "result") session.resultRecorded = true;
    record(kind, time, cause, value, zone, chapter.attempt, { healthAfter, detail });
  }

  function startAttempt(checkpoint, time = 0) {
    if (!session) return;
    resetScores();
    session.attempt++;
    session.taps = [];
    session.obstacleOutcomes = new Set();
    session.checkpoint = checkpoint;
    session.zone = null;
    session.lastHit = null;
    session.finish = null;
    record("start", time);
  }

  function continuation() {
    const saved = read("continuation");
    return saved && typeof saved.runId === "string" && typeof saved.name === "string" &&
      Number.isSafeInteger(saved.score) && saved.score >= 0 && Number.isSafeInteger(saved.round) && saved.round > 0 ? saved : null;
  }

  function start(resume = false) {
    const prior = resume ? continuation() : null;
    session = { runId: crypto.randomUUID(), seq: 0, attempt: 0, attempts: [], chapter2: [], chapter3: [], chapter4: [], telemetry: {},
      prior, round: (prior?.round ?? 0) + 1 };
    startAttempt();
    if (cohort) record("test_run", 0, cohort);
  }

  function tap(tick) {
    if (!session) return true;
    if (session.taps.length >= 700 || tick <= (session.taps.at(-1) ?? -1)) return false;
    session.taps.push(tick);
    return true;
  }

  function trace(state, events) {
    if (!session) return;
    const zone = window.FirstLevel.stageAt(state.time);
    if (session.zone !== zone) {
      session.zone = zone;
      record("zone", state.time);
    }
    for (const event of events) {
      const obstacle = event.object?.id;
      if (obstacle && !session.obstacleOutcomes.has(obstacle) &&
          (event.lifeLost || ["clear","punch","shot","tap-clear"].includes(event.kind))) {
        session.obstacleOutcomes.add(obstacle);
        record("stage1_tap",event.time,obstacle,event.lifeLost ? 0 : 1,window.FirstLevel.stageAt(event.time));
      }
      if (!event.lifeLost) continue;
      const cause = obstacle ?? (event.kind === "fall" ? "gap" : null);
      session.lastHit = { time:event.time,cause };
      record(event.kind === "fall" ? "fall" : "damage", event.time, cause, 1, null, session.attempt,
        { healthAfter: event.healthAfter });
    }
  }

  function finishAttempt(state, reason, outcome) {
    if (!session) return;
    const end = state.time >= window.FirstLevel.duration ? window.RankedRun.duration
      : Math.round(state.time * 120);
    if (end > 0 || outcome === "exit") {
      const { checkpoint, taps } = session;
      session.attempts.push({ end, taps: taps.filter(tick => tick <= end),
        ...(checkpoint && { checkpoint }), ...(outcome && { outcome }) });
    }
    session.scores[1] = state.score;
    session.finish = { level: 1, time: state.time, zone: window.FirstLevel.stageAt(state.time), attempt: session.attempt };
    const fatal = reason === "death" ? session.lastHit : null;
    record(reason, fatal?.time ?? state.time, fatal?.cause);
  }

  function chapterAttempt(level, attempt, score) {
    if (!session || !Number.isSafeInteger(score) || score < 0) return;
    const attempts = session["chapter" + level];
    if (attempts && attempts.length < 4) {
      attempts.push(attempt);
      session.scores[level] = score;
    }
  }

  function resetScores() {
    if (session) session.scores = [0, 0, 0, 0, 0];
  }

  function currentScore(level, points) {
    return (session?.prior?.score ?? 0) + (session?.scores.slice(1, level).reduce((sum, score) => sum + score, 0) ?? 0) + points;
  }

  function renderBoard() {
    const canEnter = Boolean(screen.proposal && !screen.submitted);
    const personal = screen.proposal ?? screen.personal;
    const pending = pendingDelivery();
    list.replaceChildren();
    for (let index = 0; index < Math.max(pageSize, screen.scores.length); index++) {
      const entry = screen.scores[index];
      const row = list.insertRow();
      if (!screen.snapshot && (screen.submitted || screen.personal) && screen.place === index + 1 &&
          entry && personal && entry.name === personal.name && entry.score === personal.score &&
          entry.durationMs === personal.durationMs && entry.level === personal.level &&
          entry.progress === personal.progress && entry.round === personal.round) row.dataset.player = "";
      row.insertCell().textContent = String(index + 1).padStart(2, "0");
      row.insertCell().textContent = entry?.name ?? "—";
      row.insertCell().textContent = entry?.score ?? "—";
      row.insertCell().textContent = formatDuration(entry);
      row.insertCell().textContent = formatFinish(entry, "");
    }
    if (personal) {
      scoreValue.textContent = String(personal.score);
      const lastKnown = screen.personal && (!navigator.onLine || screen.placeFailed);
      placeLabel.textContent = Number.isSafeInteger(screen.place) ? String(screen.place) + (lastKnown ? " (последнее известное)" : "")
        : screen.checkingPlace ? "считаем…" : "уточнится онлайн";
    }
    const finish = formatFinish(personal);
    const duration = formatDuration(personal);
    scoreDetails.hidden = finish === "—";
    scoreDetails.textContent = scoreDetails.hidden ? "" : (duration === "—" ? "" : "Время " + duration + " · ") + finish;
    personalLabel.hidden = !screen.personal;
    personalName.textContent = screen.personal?.name ?? "";
    nameInput.hidden = nameInput.disabled = saveButton.hidden = !canEnter;
    skipButton.textContent = canEnter ? "Пропустить" : "В меню";
    retryButton.hidden = !screen.failed && !screen.placeFailed && !pending;
    retryButton.disabled = sendingScore;
    retryButton.textContent = pending ? "Повторить отправку" : "Повторить";
    if (recoverLink) recoverLink.hidden = !pending || !deliveryError || sendingScore || verificationPending;
    moreButton.hidden = !screen.more;
    moreButton.disabled = screen.loading && !screen.snapshot;
    const retryDelay = storageRetryDelay();
    const outage = screen.tableUnavailable || screen.placeUnavailable || (pending && deliveryUnavailable);
    const waiting = retryDelay && (screen.failed || screen.placeFailed || pending);
    if (outage || waiting) {
      const fallback = screen.scores.length && (screen.failed || screen.snapshot) ? "Показана последняя сохранённая таблица." : "";
      message.textContent = [storageOutageMessage(retryDelay, outage), pending || screen.feedback, fallback].filter(Boolean).join(" ");
    } else message.textContent = pending || screen.feedback || (screen.snapshot ? "Копия таблицы. Новые рекорды появятся с задержкой."
      : screen.loading ? "Загружаем топ-10…"
      : screen.failed ? (screen.scores.length ? "Последняя загруженная таблица. Связь с сервером недоступна."
        : "Связь с сервером недоступна. Можно повторить.")
      : screen.scores.length ? "" : "Пока нет записей.");
  }

  function showSnapshot(snapshot, count) {
    screen.snapshot = snapshot;
    screen.scores = snapshot.slice(0, count);
    screen.more = snapshot.length > count;
    renderBoard();
  }

  async function loadSnapshot(id, liveAvailable) {
    try {
      const response = await fetch("./leaderboard-snapshot.json", { cache: "no-cache" });
      if (!response.ok) return;
      const { scores, updatedAt } = await response.json();
      if (!Array.isArray(scores) || !screen || id !== requestId || liveAvailable()) return;
      const publishedAt = Date.parse(updatedAt);
      if (!Number.isFinite(publishedAt) || (screen.scores.length && publishedAt < (read("cached-at") || 0))) return;
      write("cached", scores.slice(0, pageSize));
      write("cached-at", publishedAt);
      showSnapshot(scores, pageSize);
    } catch { /* The live table and existing offline cache remain available. */ }
  }

  async function refreshScores(append = false, force = false) {
    if (!screen) return;
    if (append && screen.snapshot) {
      showSnapshot(screen.snapshot, screen.scores.length + pageSize);
      return;
    }
    const id = ++requestId;
    screen.loading = true;
    moreButton.disabled = true;
    const offset = append ? screen.scores.length : 0;
    let liveAvailable = false;
    if (!append && navigator.onLine) void loadSnapshot(id, () => liveAvailable);
    if (!force && storageRetryDelay()) {
      Object.assign(screen, { failed: true, loading: false });
      renderBoard();
      return;
    }
    let unavailable = false;
    try {
      const response = await send("scores?offset=" + offset);
      if (!response.ok) {
        unavailable = response.status === 503;
        deferStorageRetry(response);
        throw new Error("Leaderboard unavailable");
      }
      const { scores, more } = await response.json();
      if (!Array.isArray(scores)) throw new Error("Incomplete leaderboard");
      liveAvailable = true;
      if (screen && id === requestId) {
        if (!append) {
          write("cached", scores);
          write("cached-at", Date.now());
        }
        Object.assign(screen, {
          scores: append ? screen.scores.concat(scores) : scores, more, failed: false, loading: false,
          tableUnavailable: false, snapshot: undefined,
        });
        renderBoard();
      }
    } catch {
      if (screen && id === requestId) {
        Object.assign(screen, { failed: true, loading: false, tableUnavailable: unavailable });
        renderBoard();
      }
    }
  }

  async function refreshPlace(force = false) {
    const current = screen;
    if (!current || !(current.proposal || current.personal) ||
        current.checkingPlace || current.submitted || !navigator.onLine) return;
    if (!force && storageRetryDelay()) {
      current.placeFailed = true;
      renderBoard();
      return;
    }
    current.checkingPlace = true;
    let unavailable = false;
    const runId = current.personal?.runId;
    renderBoard();
    try {
      if (current.proposal && !await canVerify(current.proposal.proof)) return;
      const response = current.proposal ? await send("scores?preview=1", current.proposal.proof)
        : await send("scores?run=" + encodeURIComponent(runId));
      if (!response.ok) {
        unavailable = response.status === 503;
        deferStorageRetry(response);
        throw new Error("Place unavailable");
      }
      const result = await response.json();
      if (!Number.isSafeInteger(result.place) || !Number.isSafeInteger(result.score)) throw new Error("Incomplete rank");
      if (!current.submitted && (current.proposal || current.personal.runId === runId)) {
        current.place = result.place;
        if (current.proposal) Object.assign(current.proposal, { score: result.score, ...details(result) });
        else {
          Object.assign(current.personal, result);
          if (read("personal")?.runId === runId) write("personal", current.personal);
        }
      }
      current.placeFailed = false;
      if (force) resumeStorage();
    } catch { current.placeFailed = true; }
    finally {
      current.checkingPlace = false;
      current.placeUnavailable = unavailable;
      if (screen === current) renderBoard();
    }
  }

  function openBoard(heading, complete, proposal) {
    const cached = read("cached");
    const personal = proposal ? null : read("personal");
    screen = { complete, proposal, personal, place: personal?.place,
      scores: Array.isArray(cached) ? cached : [], loading: true };
    title.textContent = heading;
    scoreLabel.hidden = !proposal && !personal;
    formError.textContent = "";
    nameInput.value = proposal ? session?.prior?.name ?? "" : "";
    board.hidden = false;
    board.scrollTop = 0;
    renderBoard();
    (proposal ? nameInput : skipButton).focus({ preventScroll: true });
    void refreshScores();
    void refreshPlace();
  }

  function offer(heading, complete) {
    let proposal;
    if (session?.attempts.length) {
      const { runId, attempts, chapter2, chapter3, chapter4, prior, round } = session;
      const bridge = attempts.some(({ end }) => end / 120 >= (window.FirstLevel?.bridge?.start ?? Infinity));
      const cleared = heading === "Game Clear";
      if (!cleared && prior && continuation()?.runId === prior.runId) remove("continuation");
      proposal = { score: currentScore(5, 0), cleared, round, proof: {
        runId, version, dungeon: dungeonVersion, attempts, chapter2, chapter3, chapter4,
        ...(bridge && { bridge: "kamikaze" }), ...(prior && { previousRunId: prior.runId }),
      }, ...(cleared && { level: 4, progress: 100 }) };
      if (session.finish && !session.resultRecorded) {
        const { level, time, zone, attempt } = session.finish;
        const outcome = heading === "Game Clear" ? "completed" : heading === "Game Over" ? "game_over" : "exit";
        record("stage" + level + "_result", time, outcome, proposal.score, zone, attempt);
        session.resultRecorded = true;
      }
    }
    openBoard(proposal?.cleared ? formatFinish(proposal) : heading, complete, proposal);
  }

  function closeBoard() {
    if (!screen) return;
    const { complete, proposal } = screen;
    if (proposal) {
      if (session?.prior && continuation()?.runId === session.prior.runId) remove("continuation");
      session = undefined;
    }
    screen = undefined;
    requestId++;
    board.hidden = true;
    complete();
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
    if (nameInput.disabled || !session) return;
    const name = nameInput.value.normalize("NFC").trim();
    if (!/^[\p{L}\p{N}_-]{1,8}$/u.test(name)) {
      formError.textContent = "Имя до 8 букв или цифр. Можно добавить дефис или подчёркивание.";
      return;
    }
    const { proof, cleared, score, round } = screen.proposal;
    if (!write(scoreQueueKey(proof), { ...proof, name, round })) {
      formError.textContent = "Браузер не смог сохранить результат на устройстве.";
      return;
    }
    if (cleared) write("continuation", { runId: proof.runId, name, score, round });
    screen.submitted = true;
    screen.feedback = "";
    deliveryError = "";
    deliveryUnavailable = false;
    formError.textContent = "";
    if (cleared || round > 1) closeBoard();
    else {
      renderBoard();
      skipButton.focus({ preventScroll: true });
    }
    void flushScores();
  });
  nameInput.addEventListener("input", () => {
    const characters = Array.from(nameInput.value.normalize("NFC"));
    if (characters.length > 8) nameInput.value = characters.slice(0, 8).join("");
    formError.textContent = "";
  });
  skipButton.addEventListener("click", closeBoard);
  retryButton.addEventListener("click", () => {
    if (sendingScore) return;
    void flushScores(true);
    void refreshScores(false, true);
    void refreshPlace(true);
  });
  moreButton.addEventListener("click", () => { void refreshScores(true); });
  function reconnect() {
    void flush();
    if (screen) {
      void refreshScores();
      void refreshPlace();
    }
  }
  window.addEventListener("online", reconnect);
  window.addEventListener("pageshow", reconnect);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) reconnect();
  });
  // Earlier builds parked otherwise valid runs when the Worker lagged behind the client format.
  for (const key of entries("rejected")) {
    const record = read(key);
    if (record?.version !== version || record.checkedAfterUpdate || key !== "rejected." + record.runId) continue;
    const queued = scoreQueueKey(record);
    if (read(queued) || write(queued, record)) write(key, { ...record, checkedAfterUpdate: true });
  }
  if (scoreQueueKeys().length) status.textContent = "Есть рекорды, ожидающие отправки";
  window.GameLeaderboard = { start, continuation, startAttempt, tap, trace, finishAttempt, chapterAttempt, chapterEvent, resetScores, currentScore, offer, openBoard, closeBoard, record, toTick,
    get modalOpen() { return !board.hidden; } };
  queueEvent(crypto.randomUUID(), { seq: 1, attempt: 1, at: 0, kind: "visit", cause: cohort, value: null });
  void flush();
})();
