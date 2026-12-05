(function () {
  "use strict";
  const prefix = "igrovaya.leaderboard.";
  const { version, toTick } = window.RankedRun;
  const origin = window.LeaderboardApiOrigin;
  const scoreDialog = document.querySelector("#submit-score");
  const scoresDialog = document.querySelector("#leaderboard");
  const nameInput = document.querySelector("#score-name");
  const status = document.querySelector("#leaderboard-status");
  const offlineStatus = document.querySelector("#offline-status");
  const formError = document.querySelector("#score-error");
  const list = document.querySelector("#leaderboard-list");
  let session;
  let onClose;
  let flushing = false;
  let retry;
  let delay = 3000;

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

  async function send(path, payload) {
    const options = { signal: AbortSignal.timeout(6000) };
    if (payload) {
      options.method = "POST";
      options.headers = { "Content-Type": "application/json" };
      options.body = JSON.stringify(payload);
    }
    return fetch(origin + "/api/" + path, options);
  }

  function remove(key) {
    localStorage.removeItem(prefix + key);
  }

  async function flush() {
    clearTimeout(retry);
    retry = undefined;
    if (flushing || !navigator.onLine) return;
    flushing = true;
    try {
      for (const key of entries("score")) {
        const score = read(key);
        if (!score) continue;
        const response = await send("scores", score);
        if (!response.ok && response.status !== 400) throw new Error("Retry score");
        remove(key);
        status.textContent = response.ok ? "Рекорд опубликован" : "Рекорд отклонён сервером";
        if (response.ok && scoresDialog.open) void showScores();
      }
      for (const key of entries("event")) {
        const batch = read(key);
        if (!batch?.events.length) continue;
        const response = await send("events", { ...batch, events: batch.events.slice(0, 20) });
        if (!response.ok && response.status !== 400) throw new Error("Retry events");
        const outstanding = read(key);
        if (!outstanding) continue;
        const confirmed = batch.events[Math.min(19, batch.events.length - 1)].seq;
        outstanding.events = outstanding.events.filter(event => event.seq > confirmed);
        if (outstanding.events.length) write(key, outstanding);
        else remove(key);
      }
      delay = 3000;
      if (entries("event").length || entries("score").length) retry = setTimeout(flush, 1500);
    } catch {
      retry = setTimeout(flush, delay);
      delay = Math.min(delay * 2, 60_000);
    } finally { flushing = false; }
  }

  function queueEvent(runId, event) {
    const key = "event." + runId;
    const batch = read(key) || { runId, version, events: [] };
    batch.events.push(event);
    write(key, batch);
    if (!flushing && (!retry || event.kind === "exit" || event.kind === "clear" || event.kind === "campaign_clear")) {
      clearTimeout(retry);
      retry = setTimeout(flush, 1500);
    }
  }

  function record(kind, time, cause = null, value = null) {
    if (!session || session.attempt > 100 || session.seq >= 2000) return;
    queueEvent(session.runId, {
      seq: ++session.seq, attempt: session.attempt, at: Math.round(time * 1000), kind, cause, value,
    });
  }

  function startAttempt() {
    if (!session) return;
    session.attempt++;
    session.taps = [];
    session.zone = null;
    record("start", 0);
  }

  function start() {
    session = { runId: crypto.randomUUID(), seq: 0, attempt: 0, score: 0, attempts: [] };
    startAttempt();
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
      if (event.lifeLost) record(event.kind === "fall" ? "fall" : "damage", event.time,
        event.object?.id ?? (event.kind === "fall" ? "gap" : null), 1);
    }
  }

  function finishAttempt(state, reason) {
    if (!session) return;
    const end = state.time >= window.FirstLevel.duration ? window.RankedRun.duration
      : Math.round(state.time * 120);
    if (end > 0) session.attempts.push({ end, taps: session.taps.filter(tick => tick <= end) });
    session.score = Math.max(session.score, state.score);
    record(reason, state.time);
  }

  function offer(state, reason, complete, { retainSession = false } = {}) {
    if (!session?.attempts.length || scoreDialog.open) { complete(); return; }
    if (reason) record(reason, state.time);
    document.querySelector("#submit-score-value").textContent = String(session.score);
    formError.textContent = "";
    nameInput.value = "";
    onClose = () => {
      if (!retainSession) session = undefined;
      complete();
    };
    scoreDialog.showModal();
  }

  scoreDialog.addEventListener("close", () => {
    const complete = onClose;
    onClose = undefined;
    complete?.();
  });
  document.querySelector("#skip-score").addEventListener("click", () => scoreDialog.close());
  document.querySelector("#score-form").addEventListener("submit", event => {
    event.preventDefault();
    const name = nameInput.value.normalize("NFC").trim();
    if (!/^[\p{L}\p{N}_-]{1,8}$/u.test(name)) {
      formError.textContent = "Введите до 8 букв или цифр. Можно использовать дефис и подчёркивание.";
      return;
    }
    const { runId, attempts } = session;
    if (!write("score." + runId, { runId, version, name, attempts })) {
      formError.textContent = "Браузер не смог сохранить рекорд. Можно попробовать ещё раз или пропустить.";
      return;
    }
    status.textContent = "Рекорд сохранён, ждёт отправки";
    scoreDialog.close();
    void flush();
  });

  function renderScores(scores) {
    list.replaceChildren(...scores.map(({ name, score }) => {
      const row = document.createElement("li");
      row.textContent = name + " — " + score;
      return row;
    }));
  }

  async function showScores() {
    const message = document.querySelector("#leaderboard-message");
    const cached = read("cached");
    renderScores(cached || []);
    message.textContent = "Загружаем рекорды…";
    try {
      const response = await send("scores");
      if (!response.ok) throw new Error("Leaderboard unavailable");
      const { scores } = await response.json();
      write("cached", scores);
      renderScores(scores);
      message.textContent = scores.length ? "" : "Пока нет записей.";
    } catch {
      message.textContent = cached ? "Последняя загруженная таблица." : "Таблица недоступна.";
    }
  }

  document.querySelector("#open-leaderboard").addEventListener("click", () => {
    scoresDialog.showModal();
    void showScores();
  });
  document.querySelector("#close-leaderboard").addEventListener("click", () => scoresDialog.close());
  window.addEventListener("online", flush);
  window.addEventListener("pageshow", flush);
  window.addEventListener("offline", () => { if (scoresDialog.open) void showScores(); });
  if ("serviceWorker" in navigator) {
    offlineStatus.textContent = "Загружаем файлы для офлайн-игры…";
    navigator.serviceWorker.register("./offline-worker.js", { updateViaCache: "none" })
      .then(registration => {
        const worker = registration.installing;
        worker?.addEventListener("statechange", () => {
          if (worker.state === "redundant" && !registration.active) {
            offlineStatus.textContent = "Офлайн-копия пока недоступна";
          }
        });
        return navigator.serviceWorker.ready;
      })
      .then(() => { offlineStatus.textContent = "Доступно офлайн"; })
      .catch(() => { offlineStatus.textContent = "Офлайн-копия пока недоступна"; });
  }
  if (entries("score").length) status.textContent = "Есть рекорды, ожидающие отправки";
  window.GameLeaderboard = { start, startAttempt, tap, trace, finishAttempt, offer, record, toTick,
    get modalOpen() { return scoreDialog.open || scoresDialog.open; } };
  queueEvent(crypto.randomUUID(), { seq: 1, attempt: 1, at: 0, kind: "visit", cause: null, value: null });
  void flush();
})();
