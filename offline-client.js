(function () {
  "use strict";
  const label = document.querySelector("#offline-status");
  const worker = navigator.serviceWorker;
  const version = window.OFFLINE_BUNDLE?.version;
  if (!worker || !version) {
    label.textContent = "Для игры нужна связь";
    return;
  }

  let ready = false;
  let gameplayReady = false;
  let registration;
  let running = false;
  let timer;
  let delay = 5000;
  let installing;

  function show(text) {
    if (label.textContent !== text) label.textContent = text;
  }

  function waitForConnection() {
    if (!ready) show("Скачивание продолжится при подключении");
  }

  function retry() {
    clearTimeout(timer);
    if (ready) return;
    if (!navigator.onLine) {
      waitForConnection();
      return;
    }
    timer = setTimeout(register, delay);
    delay = Math.min(delay * 2, 60_000);
  }

  function askController() {
    worker.controller?.postMessage({ type: "offline-status" });
  }

  function watchInstall() {
    if (!registration?.installing || installing === registration.installing) return;
    installing = registration.installing;
    const current = installing;
    current.addEventListener("statechange", () => {
      if (current.state === "redundant") {
        if (navigator.onLine) show("Повторяем скачивание игры…");
        retry();
      }
    });
  }

  async function register() {
    if (!gameplayReady || ready || running || !navigator.onLine) return;
    running = true;
    try {
      if (!registration) {
        registration = await worker.register("./offline-worker.js", { updateViaCache: "none" });
        registration.addEventListener("updatefound", watchInstall);
      } else if (!registration.installing) {
        try { await registration.update(); }
        catch {
          registration = await worker.register("./offline-worker.js", { updateViaCache: "none" });
          registration.addEventListener("updatefound", watchInstall);
        }
      }
      watchInstall();
      askController();
      if (!registration.installing) retry();
    } catch { retry(); }
    finally { running = false; }
  }

  worker.addEventListener("message", event => {
    const { type, version: received, ready: complete, loaded, total } = event.data ?? {};
    if (type !== "offline-status" || received !== version || ready) return;
    if (complete) {
      ready = true;
      clearTimeout(timer);
      show("Доступно офлайн");
    } else if (navigator.onLine) {
      const percent = Math.min(99, Math.floor(loaded / total * 100));
      show("Скачиваем игру · " + percent + "% файлов");
    }
  });
  worker.addEventListener("controllerchange", askController);
  window.addEventListener("offline", waitForConnection);
  window.addEventListener("online", () => {
    clearTimeout(timer);
    delay = 5000;
    if (!ready) show("Продолжаем скачивание игры…");
    void register();
  });
  askController();
  window.addEventListener("gameplay-ready", () => {
    gameplayReady = true;
    if (navigator.onLine && !ready) {
      show("Скачиваем игру для офлайна…");
      void register();
    } else if (!navigator.onLine) waitForConnection();
  }, { once: true });
})();
