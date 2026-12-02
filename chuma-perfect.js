
(function (root) {
  "use strict";

  const magazineSize = 12;
  const reloadDuration = .78;

  const phases = [
    { id: "foyerKick", start: 6.86, end: 9.55, open: 7.30, hold: 7.78, action: "kick", label: "Удар ногой" },
    { id: "redLift", start: 9.55, end: 12.70, autoAt: 10.80, action: "lift-check" },
    { id: "pistol", start: 12.70, end: 16.20, autoAt: 15.18, action: "pistol" },
    { id: "reform", start: 16.20, end: 17.84 },
    { id: "demonFight", start: 17.84, end: 21.34, open: 18.04, attackAt: 20.24, hold: 20.90, action: "shoot", count: 4 },
    { id: "cardPickup", start: 21.34, end: 23.04, open: 21.94, hold: 22.46, action: "card-pickup", label: "Взять красную карту" },
    { id: "cardReader", start: 23.04, end: 27.18, open: 26.18, hold: 26.63, action: "card-use", label: "Приложить карту" },
    { id: "enterLift", start: 27.18, end: 28.83 },
    { id: "selectEight", start: 28.83, end: 30.65, open: 29.35, hold: 29.94, action: "panel", label: "8 этаж" },
    { id: "ride", start: 30.65, end: 34.87 },
    { id: "roofFight", start: 34.87, end: 37.27, sound: [35.16,"door"], open: 35.65, hold: 36.72, action: "shoot", count: 2 },
    { id: "crash", start: 37.27, end: 38.55, sound: [37.34,"billboard-impact"] },
    { id: "pry", start: 38.55, end: 40.03, open: 38.85, hold: 39.37, action: "pry", label: "Раздвинуть створки" },
    { id: "exitLift", start: 40.03, end: 41.28 },
    { id: "thirdDoor", start: 41.28, end: 44.03, open: 42.57, hold: 43.17, action: "door", label: "Открыть жёлтую дверь" },
    { id: "stairsFour", start: 44.03, end: 47.00 },
    { id: "smoker", start: 47.00, end: 48.64, open: 47.34, hold: 48.15, action: "shoot" },
    { id: "stairsSix", start: 48.64, end: 52.28 },
    { id: "sixDoor", start: 52.28, end: 55.03, open: 53.21, hold: 53.97, action: "kick", label: "Выбить дверь" },
    { id: "shaft", start: 55.03, end: 56.54, open: 55.55, hold: 56.10, action: "shoot" },
    { id: "ceilingFight", start: 56.54, end: 58.37, sound: [56.85,"entrance-break"], open: 57.28, hold: 58.03, action: "shoot" },
    { id: "crawler", start: 58.37, end: 60.34, open: 58.89, hold: 59.69, cutoff: 59.69, action: "shoot" },
    { id: "stairsSeven", start: 60.34, end: 63.33 },
    { id: "bedroom", start: 63.33, end: 66.23, open: 64.94, hold: 65.59, action: "shoot" },
    { id: "checkWoman", start: 66.23, end: 67.54 },
    { id: "kitchen", start: 67.54, end: 69.34 },
    { id: "ladder", start: 69.34, end: 73.43 },
    { id: "koba", start: 73.43, end: 76.25 },
  ].map(phase => ({ ...phase, required: phase.open === undefined ? 0 : phase.count ?? 1 }));

  function create(scale = 1, initialScore = 0) {
    let index = 0, hits = 0, time = phases[0].start * scale, actionAt = -Infinity;
    let lastDamageAt = -Infinity, foyerKickAt = Infinity, pistolAt = Infinity;
    let demonAttackAt = Infinity, demonDeathProgress = null;
    let lastShotAt = -Infinity, shotSerial = 0, shotHits = 0;
    let emptyClicks = 0, reloadElapsed = null;
    let health = 5, rounds = 0, score = initialScore, armed = false, card = false;
    const events = [], demonWounds = [];
    const current = () => phases[index];
    const progressAt = (phase,seconds) => (seconds - phase.start) / (phase.end - phase.start);
    const held = () => current().required > hits && !current().cutoff && time >= current().hold * scale;
    const pending = () => current().required > hits && time >= current().open * scale
      && (!current().cutoff || time < current().cutoff * scale)
      && reloadElapsed === null;
    const reloadReady = () => rounds === 0 && emptyClicks > 0 && reloadElapsed === null;
    const complete = () => time >= phases.at(-1).end * scale;
    const emit = (type, at, id = current().id) => events.push({ type, time: at, id, weapon: type === "shoot" ? "pistol" : "hands" });

    function takeDamage(at) {
      lastDamageAt = at;
      health--;
      emit("foyer-hurt", at);
    }

    function advance(next) {
      if (!Number.isFinite(next) || next < time) return;
      while (true) {
        const phase = current();
        const from = time;
        const blocked = phase.required > hits && !phase.cutoff;
        const to = Math.min(next, (blocked ? phase.hold : phase.end) * scale);
        const soundAt = phase.sound?.[0] * scale;
        if (time < soundAt && to >= soundAt) emit(phase.sound[1],soundAt,phase.id + "-ambience");
        time = to;
        if (phase.autoAt !== undefined && hits === 0 && to >= phase.autoAt * scale) {
          actionAt = phase.autoAt * scale;
          hits = 1;
          if (phase.action === "pistol") {
            pistolAt = actionAt;
            armed = true;
            rounds = magazineSize;
          } else {
            emit(phase.action, actionAt);
          }
        }
        const pickupCue = pistolAt + .24 * scale;
        if (from < pickupCue && to >= pickupCue) emit("pistol", pickupCue, "pistol");
        const strikeAt = phase.attackAt * scale;
        if (hits < phase.required && from < strikeAt && to >= strikeAt) {
          demonAttackAt = strikeAt;
          takeDamage(strikeAt);
        }
        const cutoff = phase.cutoff * scale;
        if (hits === 0 && from < cutoff && to >= cutoff) takeDamage(cutoff);
        if (to < phase.end * scale || index === phases.length - 1) return;
        index++;
        hits = 0;
        actionAt = -Infinity;
      }
    }

    function fire(at) {
      if (!Number.isFinite(at)) return false;
      advance(at);
      if (!armed || time < pistolAt + .55 * scale || reloadElapsed !== null || complete()) return false;
      if (rounds === 0) {
        emptyClicks++;
        emit("dry-fire",time);
        return true;
      }
      const phase = current();
      const hit = phase.action === "shoot" && pending();
      rounds--;
      lastShotAt = time;
      if (hit) {
        hits++;
        shotHits++;
        actionAt = time;
        score += 100;
        if (phase.id === "demonFight") {
          const progress = progressAt(phase,time / scale);
          demonWounds.push({ at:time, progress });
          if (hits === phase.required) demonDeathProgress = progress;
        }
      }
      events.push({ type:"shoot", time, id:phase.id, weapon:"pistol", hit, serial:++shotSerial });
      if (hit && phase.id === "demonFight" && hits === phase.required) emit("demon-death",time);
      return true;
    }

    function tap(at) {
      if (!Number.isFinite(at)) return false;
      advance(at);
      if (!pending()) return false;
      const phase = current();
      if (phase.action === "shoot") return reloadReady() ? reload(at) : fire(at);
      hits++;
      actionAt = time;
      if (phase.id === "foyerKick") foyerKickAt = time;
      if (phase.action === "card-pickup") card = true;
      emit(phase.action, actionAt);
      return true;
    }

    function reload(at) {
      if (!Number.isFinite(at)) return false;
      advance(at);
      if (!armed || rounds >= magazineSize || reloadElapsed !== null || complete()) return false;
      emptyClicks = 0;
      reloadElapsed = 0;
      emit("reload",time);
      return true;
    }

    function advanceReload(seconds) {
      if (reloadElapsed === null || !Number.isFinite(seconds) || seconds <= 0) return;
      reloadElapsed += seconds;
      if (reloadElapsed >= reloadDuration) {
        rounds = magazineSize;
        reloadElapsed = null;
      }
    }

    function snapshot() {
      const phase = current();
      return {
        id: phase.id, time, progress: progressAt(phase,time / scale),
        demonAttackAge: demonAttackAt === Infinity ? Infinity : (time - demonAttackAt) / scale,
        demonStrikeProgress: phase.attackAt === undefined ? null : progressAt(phase,phase.attackAt),
        demonDeathProgress,
        demonWounds: phase.id === "demonFight" ? demonWounds.map(wound => ({
          progress:wound.progress, age:(time-wound.at) / scale,
        })) : [],
        remaining: phase.end - time / scale,
        foyerKickAge: (time - foyerKickAt) / scale,
        pistolPickupAge: time < pistolAt ? Infinity : (time - pistolAt) / scale,
        shotAge: (time - lastShotAt) / scale,
        action: phase.action, actionAge: (time - actionAt) / scale,
        damageAge: (time - lastDamageAt) / scale, hits, required: phase.required,
        pending: pending(), held: held(), complete: complete(), label: phase.label,
        emptyClicks, reloadReady:reloadReady(), reloading:reloadElapsed !== null,
        reloadProgress:reloadElapsed === null ? 0 : reloadElapsed / reloadDuration,
        health, rounds, score, shotHits, armed, card,
      };
    }

    return { advance, tap, fire, reload, advanceReload, snapshot, takeEvents: () => events.splice(0) };
  }

  const api = { phases, create, reloadDuration };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.ChumaPerfect = api;
})(globalThis);
