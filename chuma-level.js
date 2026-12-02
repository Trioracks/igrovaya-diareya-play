(function (root) {
  "use strict";

  const duration = 139.25;
  const openingDuration = 20;
  const magazineSize = 8;
  const reloadDuration = .72;
  const prologue = Object.freeze({
    parkedAt: 1.20, taxiDoorAt: 1.34, tapOpen: 3.53, tapClose: 4.70,
    doorKickAt: 5.09, forcedDoorAt: 5.25, ambushAt: 6.58, burstAt: 6.75,
    strikeAt: 6.75, landAt: 10.84,
  });
  const prologueEvents = [
    [0, "taxi"], [prologue.taxiDoorAt, "taxi-door"],
    [prologue.doorKickAt, "kick", false], [prologue.forcedDoorAt, "door", false],
    [prologue.ambushAt, "kick", true], [prologue.burstAt, "burst", true],
    [prologue.strikeAt, "damage", false], [prologue.landAt, "equip"],
  ];
  const rows = [
    ["На заднем сиденье", "hands", "arrival", null],
    ["Домофон у подъезда", "hands", "entrance", "doorSwitch"],
    ["На лестничной площадке", "hands", "encounter", "granny"],
    ["Подъём на первый этаж", "hands", "climb", null],
    ["Квартира 18", "pistol", "door", "doorSwitch"],
    ["Четыре бутылки", "pistol", "bonus", "bottle"],
    ["Застройщик", "kick", "attack", "builder"],
    ["Будильник", "pistol", "bonus", "clock"],
    ["У холодильника", "kick", "attack", "skeleton"],
    ["Доставка", "pistol", "heal", "package"],
    ["Банковская метка", "pistol", "attack", "collector"],
    ["Дробовик в студии", "pistol", "pickup", "shotgun"],
    ["Чумное застолье", "shotgun", "attack", "plague"],
    ["Улетающие годы", "pistol", "bonus", "paper"],
    ["Бутылка у бильярда", "pistol", "attack", "bottle"],
    ["Страж очага", "shotgun", "attack", "guard"],
    ["Летящая тарелка", "kick", "attack", "plate"],
    ["Последний шар", "pistol", "bonus", "ball"],
    ["Выход из квартиры", "pistol", "door", "doorSwitch"],
    ["Лестничная площадка", "kick", "attack", "neighbor"],
    ["Решётка на лестнице", "pistol", "door", "doorSwitch"],
    ["Последний пролёт", "shotgun", "attack", "mutant"],
    ["Выход на крышу", "pistol", "door", "doorSwitch"],
    ["Находка в ящике", "pistol", "pickup", "shrinker"],
    ["Поворот шахты", "shrinker", "attack", "asphalt"],
    ["Выход на улицу", "kick", "stomp", "asphalt"],
    ["Тротуар", "rotary", "attack", "asphalt"],
    ["Каменный жук", "shrinker", "attack", "beetle"],
    ["Базальт под ботинком", "kick", "stomp", "beetle"],
    ["Скамейка", "pistol", "heal", "package"],
    ["Биржевой щит", "rocket", "bonus", "board"],
    ["Аптекарь в фойе", "shrinker", "attack", "apothecary"],
    ["Проход в кинозал", "rotary", "attack", "audience"],
    ["Разбитая квартира на экране", "shotgun", "attack", "can"],
    ["Боковой выход", "shotgun", "door", "doorSwitch"],
    ["Дом без стен", "rocket", "boss", "boss"],
    ["Голодный силуэт", "rocket", "boss", "boss"],
    ["Залп тарелок", "shotgun", "boss", "boss"],
    ["Опора стола", "rotary", "boss", "boss"],
    ["Последний тост", "rocket", "boss", "boss"],
  ];

  // Vocal anchors use the project mix. The last seven cues use the preview's instrumental coda.
  const cueStarts = [
    0, 2.48, 5.30, 8.12,
    prologue.landAt, 14.08, 17.06, 19.90, 22.76, 25.52, 28.31, 31.32, 34.40,
    37.08, 39.96, 42.74, 57.32, 60.16, 62.98,
    68.66, 71.74, 74.80, 77.70, 81.08, 83.64, 85.04, 86.42, 88.34,
    90.46, 92.30, 97.36, 103.00, 109.82, 116.63, 119.47,
    122.32, 125.17, 128.02, 130.87, 133.72,
  ];
  const automatic = new Set(["reaction", "grant", "stomp", "arrival", "encounter", "climb"]);
  const clamp = value => Math.max(0, Math.min(1, value));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = t => t * t * (3 - 2 * t);
  const cachedRoutes = new WeakMap();

  function createTimeline(length = duration) {
    const scale = length / duration;
    return rows.map(([title, weapon, kind, sprite], index) => {
      const start = cueStarts[index] * scale;
      const end = index === rows.length - 1 ? length : cueStarts[index + 1] * scale;
      const input = !automatic.has(kind);
      const span = Math.min(end - start, 3.8);
      const opening = end <= openingDuration;
      return {
        index, title, weapon, kind, sprite, start, end, hero: index < 19 ? "goblin" : "koba",
        open: kind === "entrance" ? prologue.tapOpen * scale : input ? start + span * (opening ? 0 : .08) : null,
        close: kind === "entrance" ? prologue.tapClose * scale : input ? start + span * .48 : null,
      };
    });
  }

  function cueAt(timeline, time) {
    let low = 0, high = timeline.length - 1;
    while (low < high) {
      const middle = Math.ceil((low + high) / 2);
      if (timeline[middle].start <= time) low = middle;
      else high = middle - 1;
    }
    return timeline[low];
  }

  function taxiOffset(time) {
    return 4.7 * (1 - smooth(clamp(time / prologue.parkedAt)));
  }

  function introCamera(path, time, reducedMotion) {
    const index = path.findIndex(point => point[0] > time);
    const before = index < 0 ? path.length - 2 : Math.max(0, index - 1);
    const from = path[before], to = path[before + 1];
    const previous = path[before - 1], following = path[before + 2];
    const span = to[0] - from[0];
    const t = clamp((time - from[0]) / span);
    const edge = (a, b) => a * b <= 0 ? 0 : 2 * a * b / (a + b);
    const coordinate = field => {
      const speed = (to[field] - from[field]) / span;
      const left = previous ? edge((from[field] - previous[field]) / (from[0] - previous[0]), speed) : 0;
      const right = following ? edge(speed, (following[field] - to[field]) / (following[0] - to[0])) : 0;
      return lerp(from[field], to[field], smooth(t)) + span * t * (1 - t) * (left * (1 - t) - right * t);
    };
    const pace = time < 1.75 ? .22 : from[3] === to[3] && from[1] === to[1] ? 0 : .7;
    return {
      x: coordinate(1) + taxiOffset(time),
      y: coordinate(2) + 1.55 + (reducedMotion ? 0 : Math.sin(time * 16) * .018 * pace),
      z: coordinate(3), yaw: coordinate(4), pitch: coordinate(5),
      zone: from[6], motion: pace, dusk: 1 - smooth(clamp((time - 5.77) / .64)),
    };
  }

  function cameraAt(map, timeline, time, reducedMotion = false, opened = {}) {
    if (map.introPath && time < timeline[4].start) {
      return introCamera(map.introPath, time * prologue.landAt / timeline[4].start, reducedMotion);
    }
    const cue = cueAt(timeline, time);
    const start = map.waypoints[cue.index];
    const end = map.waypoints[cue.index + 1];
    const progress = clamp((time - cue.start) / (cue.end - cue.start));
    let departure = cue.kind === "door" ? .55 : automatic.has(cue.kind) ? .22 : .39;
    if (cue.end <= openingDuration) {
      const release = opened[cue.index];
      const afterShot = Number.isFinite(release) ? (release + .19 - cue.start) / (cue.end - cue.start) : .42;
      departure = cue.kind === "door" ? Math.max(.11, Math.min(.42, afterShot)) : .12;
    }
    const movement = clamp((progress - departure) / (1 - departure));
    if (!cachedRoutes.has(map)) cachedRoutes.set(map, []);
    const routes = cachedRoutes.get(map);
    if (!routes[cue.index]) {
      const points = [start, ...(start.via ?? []), end];
      let total = 0;
      const segments = points.slice(1).map((to, i) => {
        const from = points[i];
        const first = total;
        // A rotation on the spot needs time even if it covers no ground.
        total += Math.max(.45, Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z));
        return { from, to, first, last: total };
      });
      routes[cue.index] = { total, segments };
    }
    const { total, segments } = routes[cue.index];
    const progressOnRoute = smooth(movement) * total;
    const { from, to, first, last } = segments.find(segment => segment.last > progressOnRoute) ?? segments.at(-1);
    const local = clamp((progressOnRoute - first) / (last - first));
    const angle = Math.atan2(Math.sin(to.yaw - from.yaw), Math.cos(to.yaw - from.yaw));
    const pace = Math.sin(movement * Math.PI);
    return {
      x: lerp(from.x, to.x, local),
      y: lerp(from.y, to.y, local) + 1.55 + (reducedMotion ? 0 : Math.sin(time * 17) * .026 * pace),
      z: lerp(from.z, to.z, local),
      yaw: from.yaw + angle * local,
      pitch: lerp(from.pitch ?? 0, to.pitch ?? 0, local),
      zone: movement < .62 ? start.zone : end.zone,
      motion: pace,
    };
  }

  function createRun(length = duration) {
    const timeline = createTimeline(length);
    const scale = length / duration;
    const state = {
      time: 0, health: { goblin: 5, koba: 5 }, inventory: new Set(),
      bossHp: 10, combo: 0, score: 0, hits: 0, missed: 0, damageAt: -Infinity,
      result: null, opened: {}, outcomes: {}, lastAction: null,
      rounds: 0, lockedUntil: 0, reloadAt: Infinity, entrancePressedAt: null,
    };
    let next = 0, nextIntro = 0;
    const queued = new Map(), events = [];
    const weaponAt = cue => ["shrinker", "shotgun"].includes(cue.weapon) && !state.inventory.has(cue.weapon)
      ? "pistol" : cue.weapon;

    function advance(time) {
      if (!Number.isFinite(time) || time < state.time) return;
      state.time = Math.min(time, length);
      while (nextIntro < prologueEvents.length) {
        const [seconds, type, requiresPress] = prologueEvents[nextIntro];
        const at = seconds * scale;
        if (at > state.time) break;
        nextIntro++;
        const pressed = state.entrancePressedAt !== null;
        if (requiresPress !== undefined && requiresPress !== pressed) continue;
        if (type === "equip") {
          state.inventory.add("pistol");
          state.rounds = magazineSize;
          events.push({ type: "pickup", time: at });
          continue;
        }
        const event = { type, time: at, weapon: "hands" };
        if (type === "kick") state.lastAction = event;
        if (type === "damage") {
          state.health.goblin--;
          state.damageAt = at;
        }
        events.push(event);
      }
      if (state.time >= state.reloadAt) {
        state.rounds = magazineSize;
        state.reloadAt = Infinity;
      }
      while (next < timeline.length) {
        const cue = timeline[next];
        const at = cue.close ?? cue.start;
        if (at > state.time) break;
        next++;
        if (automatic.has(cue.kind)) continue;
        const hit = queued.has(cue.index);
        const weapon = queued.get(cue.index)?.weapon ?? weaponAt(cue);
        state.outcomes[cue.index] = { hit, weapon };
        if (cue.kind === "door" && !Object.hasOwn(state.opened, cue.index)) {
          state.opened[cue.index] = at;
          events.push({ type: "door", time: at });
        }
        if (hit) {
          state.hits++;
          state.combo++;
          state.score += 100 + (state.combo - 1) * 15;
          if (cue.kind === "pickup") state.inventory.add(cue.sprite);
          if (cue.kind === "heal") state.health[cue.hero] = Math.min(5, state.health[cue.hero] + 1);
        } else {
          state.missed++;
          state.combo = 0;
          const damage = cue.kind === "boss" ? 2 : Number(cue.kind === "attack");
          if (damage) {
            state.health[cue.hero] = Math.max(0, state.health[cue.hero] - damage);
            state.damageAt = at;
            events.push({ type: "damage", time: at });
          }
        }
        if (cue.kind === "boss") state.bossHp = Math.max(0, state.bossHp - (hit ? 2 : 1));
      }
      if (state.time === length) state.result = state.bossHp === 0 ? "victory" : "retreat";
    }

    function tap(time) {
      advance(time);
      const cue = cueAt(timeline, state.time);
      const opening = state.time < openingDuration;
      const timed = cue.close !== null && state.time >= cue.open && state.time < cue.close && !queued.has(cue.index);
      if (state.time < timeline[4].start) {
        if (cue.kind !== "entrance" || !timed) return false;
        state.entrancePressedAt = state.time;
        const event = { type: "intercom", time: state.time, weapon: "hands", cue: cue.index, timed: true };
        queued.set(cue.index, event);
        events.push(event, { type: "door", time: state.time });
        return true;
      }
      if ((!timed && !opening) || (opening && state.time < state.lockedUntil)) return false;
      const weapon = timed ? weaponAt(cue) : "pistol";
      const action = cue.kind === "pickup" || cue.kind === "heal" ? "pickup" : weapon === "kick" ? "kick" : "shoot";
      if (opening && action === "shoot") {
        if (!state.rounds) return reload(state.time);
        state.rounds--;
      }
      const event = { type: action, time: state.time, weapon, cue: cue.index, timed };
      if (opening) state.lockedUntil = state.time + (action === "kick" ? .41 : .24);
      if (timed) {
        queued.set(cue.index, event);
        if (opening && cue.kind === "door") {
          state.opened[cue.index] = state.time;
          events.push({ type: "door", time: state.time });
        }
      }
      state.lastAction = event;
      events.push(event);
      return true;
    }

    function reload(time) {
      advance(time);
      if (!state.inventory.has("pistol") || state.time >= openingDuration || state.time < state.lockedUntil || state.rounds === magazineSize) return false;
      state.reloadAt = state.time + reloadDuration;
      state.lockedUntil = state.reloadAt;
      const event = { type: "reload", time: state.time, weapon: "pistol" };
      state.lastAction = event;
      events.push(event);
      return true;
    }

    function snapshot() {
      const cue = cueAt(timeline, state.time);
      const previous = state.outcomes[cue.index - 1];
      const stomp = cue.kind === "stomp" && previous?.hit && previous.weapon === "shrinker";
      const reaction = state.time >= openingDuration && cue.kind === "reaction" && previous?.hit;
      const last = stomp || reaction ? { type: "kick", time: cue.start, weapon: "kick" } : state.lastAction;
      const actionDuration = last?.type === "reload" ? reloadDuration
        : last?.type === "kick" ? (last.time < openingDuration ? .42 : .48) : last?.type === "pickup" ? .44 : .52;
      const elapsed = last ? (state.time - last.time) / actionDuration : 1;
      const intro = state.time < timeline[4].start ? {
        time: state.time / scale, pressed: state.entrancePressedAt !== null,
        pressTime: state.entrancePressedAt === null ? null : state.entrancePressedAt / scale,
      } : null;
      return {
        cue, time: state.time, hero: cue.hero, weapon: last && elapsed < 1 ? last.weapon : weaponAt(cue),
        health: state.health, score: state.score, combo: state.combo,
        bossHp: cue.kind === "boss" ? state.bossHp : null,
        active: cue.close !== null && state.time >= cue.open && state.time < cue.close && !queued.has(cue.index),
        action: elapsed < 1 ? last.type : null, progress: clamp(elapsed),
        flash: last?.type === "shoot" ? clamp(1 - elapsed * 4) : 0,
        damage: clamp(1 - (state.time - state.damageAt) / .44),
        result: state.result, stomp, rounds: state.rounds, impact: last?.timed && elapsed < .48, intro,
      };
    }

    return { timeline, state, advance, tap, reload, snapshot, hit: index => queued.has(index), takeEvents: () => events.splice(0) };
  }

  const api = { duration, openingDuration, prologue, taxiOffset, createTimeline, createRun, cameraAt, cueAt };
  if (typeof module === "object") module.exports = api;
  else root.ChumaLevel = api;
})(globalThis);
