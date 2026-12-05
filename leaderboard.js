(function () {
  "use strict";
  const prefix = "igrovaya.leaderboard.";
  const { version, toTick } = window.RankedRun;
  const origin = window.LeaderboardApiOrigin;
  const scoreLabel = document.querySelector("#submit-score");
  const placeLabel = document.querySelector("#player-place");
  const scoreValue = document.querySelector("#submit-score-value");
  const board = document.querySelector("#leaderboard");
  const title = document.querySelector("#leaderboard-title");
  const form = document.querySelector("#score-form");
  const nameInput = document.querySelector("#score-name");
  const status = document.querySelector("#leaderboard-status");
  const offlineStatus = document.querySelector("#offline-status");
  const formError = document.querySelector("#score-error");
  const message = document.querySelector("#leaderboard-message");
  const list = document.querySelector("#leaderboard-list");
  const saveButton = document.querySelector("#save-score");
  const skipButton = document.querySelector("#skip-score");
  const retryButton = document.querySelector("#retry-leaderboard");
  const moreButton = document.querySelector("#more-leaderboard");
  let session;
  let screen;
  let requestId = 0;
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
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
    const options = { signal: controller.signal };
    if (payload) {
      options.method = "POST";
      options.headers = { "Content-Type": "application/json" };
      options.body = JSON.stringify(payload);
    }
    try { return await fetch(origin + "/api/" + path, options); }
    finally { clearTimeout(timeout); }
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
        if (!response.ok && ![400, 409].includes(response.status)) throw new Error("Retry score");
        const result = await response.json().catch(() => ({}));
        remove(key);
        const saved = response.ok && result.saved !== false;
        if (saved && Number.isSafeInteger(result.place)) {
          write("personal", { runId: score.runId, place: result.place, score: result.score });
        }
        const resultText = saved ? "Результат сохранён" : "Сервер не смог подтвердить результат";
        status.textContent = resultText;
        if (screen) {
          if (screen.proposal?.proof.runId === score.runId) {
            screen.feedback = resultText;
            screen.submitted = saved;
            if (saved) {
              screen.place = result.place;
              screen.proposal.score = result.score ?? screen.proposal.score;
            }
          }
          void refreshScores();
        }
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
    session = { runId: crypto.randomUUID(), seq: 0, attempt: 0, score: 0, attempts: [], chapter2: [], chapter3: [] };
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

  function finishAttempt(state, reason, outcome) {
    if (!session) return;
    const end = state.time >= window.FirstLevel.duration ? window.RankedRun.duration
      : Math.round(state.time * 120);
    if (end > 0 || outcome === "exit") {
      session.attempts.push({ end, taps: session.taps.filter(tick => tick <= end), ...(outcome && { outcome }) });
    }
    session.score = Math.max(session.score, state.score);
    record(reason, state.time);
  }

  function chapterAttempt(level, attempt, score) {
    if (!session || !Number.isSafeInteger(score) || score < 0) return;
    const attempts = session["chapter" + level];
    if (attempts && attempts.length < 4) attempts.push({ attempt, score });
  }

  function totalScore() {
    return session ? session.score + Math.max(0, ...session.chapter2.map(item => item.score)) +
      Math.max(0, ...session.chapter3.map(item => item.score)) : 0;
  }

  function renderBoard() {
    const canEnter = Boolean(screen.proposal && !screen.submitted);
    const personal = screen.proposal ?? screen.personal;
    list.replaceChildren();
    for (let index = 0; index < Math.max(10, screen.scores.length); index++) {
      const entry = screen.scores[index];
      const row = list.insertRow();
      if ((screen.submitted || screen.personal) && screen.place === index + 1) row.dataset.player = "";
      row.insertCell().textContent = String(index + 1).padStart(2, "0");
      row.insertCell().textContent = entry?.name ?? "—";
      row.insertCell().textContent = entry?.score ?? "—";
    }
    if (personal) {
      scoreValue.textContent = String(personal.score);
      placeLabel.textContent = Number.isSafeInteger(screen.place) ? String(screen.place)
        : screen.checkingPlace ? "считаем…" : "уточнится онлайн";
    }
    nameInput.hidden = nameInput.disabled = saveButton.hidden = !canEnter;
    skipButton.textContent = canEnter ? "Пропустить" : "В меню";
    retryButton.hidden = !screen.failed && !screen.placeFailed;
    moreButton.hidden = !screen.more;
    moreButton.disabled = screen.loading;
    message.textContent = screen.feedback ?? (screen.loading ? "Загружаем топ-10…"
      : screen.failed ? (screen.scores.length ? "Последняя загруженная таблица. Связь с сервером недоступна."
        : "Связь с сервером недоступна. Можно повторить.")
      : screen.scores.length ? "" : "Пока нет записей.");
  }

  async function refreshScores(append = false) {
    if (!screen) return;
    const id = ++requestId;
    screen.loading = true;
    moreButton.disabled = true;
    const offset = append ? screen.scores.length : 0;
    try {
      const response = await send("scores?offset=" + offset);
      if (!response.ok) throw new Error("Leaderboard unavailable");
      const { scores, more } = await response.json();
      if (!Array.isArray(scores)) throw new Error("Incomplete leaderboard");
      if (screen && id === requestId) {
        if (!append) write("cached", scores);
        Object.assign(screen, { scores: append ? screen.scores.concat(scores) : scores, more, failed: false, loading: false });
        renderBoard();
      }
    } catch {
      if (screen && id === requestId) {
        Object.assign(screen, { failed: true, loading: false });
        renderBoard();
      }
    }
  }

  async function refreshPlace() {
    const current = screen;
    if (!current || !(current.proposal || current.personal) ||
        current.checkingPlace || current.submitted || !navigator.onLine) return;
    current.checkingPlace = true;
    renderBoard();
    try {
      const response = current.proposal ? await send("scores?preview=1", current.proposal.proof)
        : await send("scores?run=" + encodeURIComponent(current.personal.runId));
      if (!response.ok) throw new Error("Place unavailable");
      const result = await response.json();
      if (!Number.isSafeInteger(result.place) || !Number.isSafeInteger(result.score)) throw new Error("Incomplete rank");
      if (!current.submitted) {
        current.place = result.place;
        if (current.proposal) current.proposal.score = result.score;
        else Object.assign(current.personal, result);
      }
      current.placeFailed = false;
    } catch { current.placeFailed = true; }
    finally {
      current.checkingPlace = false;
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
    nameInput.value = "";
    board.hidden = false;
    renderBoard();
    skipButton.focus({ preventScroll: true });
    void refreshScores();
    void refreshPlace();
  }

  function offer(heading, complete) {
    let proposal;
    if (session?.attempts.length) {
      const { runId, attempts, chapter2, chapter3 } = session;
      proposal = { score: totalScore(), proof: { runId, version, dungeon: 2, attempts,
        chapter2: chapter2.map(item => item.attempt), chapter3: chapter3.map(item => item.attempt) } };
    }
    openBoard(heading, complete, proposal);
  }

  function closeBoard() {
    if (!screen) return;
    const { complete, proposal } = screen;
    if (proposal) session = undefined;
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
    const { proof } = screen.proposal;
    if (!write("score." + proof.runId, { ...proof, name })) {
      formError.textContent = "Браузер не смог сохранить результат на устройстве.";
      return;
    }
    screen.submitted = true;
    screen.feedback = "Результат сохранён на устройстве. Ждём подтверждения сервера.";
    formError.textContent = "";
    renderBoard();
    skipButton.focus({ preventScroll: true });
    void flush();
  });
  nameInput.addEventListener("input", () => {
    const characters = Array.from(nameInput.value.normalize("NFC"));
    if (characters.length > 8) nameInput.value = characters.slice(0, 8).join("");
    formError.textContent = "";
  });
  skipButton.addEventListener("click", closeBoard);
  retryButton.addEventListener("click", () => {
    void refreshScores();
    void refreshPlace();
  });
  moreButton.addEventListener("click", () => { void refreshScores(true); });
  window.addEventListener("online", () => {
    void flush();
    if (screen) {
      void refreshScores();
      void refreshPlace();
    }
  });
  window.addEventListener("pageshow", flush);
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
  window.GameLeaderboard = { start, startAttempt, tap, trace, finishAttempt, chapterAttempt, offer, openBoard, closeBoard, record, toTick,
    get modalOpen() { return !board.hidden; } };
  queueEvent(crypto.randomUUID(), { seq: 1, attempt: 1, at: 0, kind: "visit", cause: null, value: null });
  void flush();
})();
