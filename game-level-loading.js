(function (root) {
  "use strict";

  function create() {
    let percent = 0;
    let pending = true;
    let started = false;
    let resolve, reject;
    const observers = new Set();
    const ready = new Promise((ok, error) => { resolve = ok; reject = error; });
    // A preloaded level may finish or fail before its title becomes visible.
    ready.catch(() => {});

    function report(value) {
      percent = value;
      for (const observer of observers) observer(percent);
    }

    function fail(error) {
      if (!pending) return;
      pending = false;
      reject(error);
    }

    function run(tasks, prepare) {
      if (started || !pending) return ready;
      started = true;
      let completed = 0;
      const resources = tasks.map(async task => {
        const value = await task();
        if (pending) report(Math.min(99, Math.round(++completed / tasks.length * 100)));
        return value;
      });
      Promise.all(resources).then(prepare).then(() => {
        if (!pending) return;
        pending = false;
        report(100);
        resolve();
      }, fail);
      return ready;
    }

    function watch(observer) {
      observers.add(observer);
      observer(percent);
      return () => observers.delete(observer);
    }

    return { ready, run, fail, watch, get started() { return started; }, get pending() { return pending; } };
  }

  function bind(status, load) {
    return load.watch(percent => {
      status.textContent = 'Загрузка уровня… ' + percent + '%';
    });
  }

  const api = { create, bind };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.GameLevelLoading = api;
})(globalThis);
