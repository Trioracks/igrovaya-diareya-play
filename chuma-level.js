(function (root) {
  "use strict";

  const duration = 139.25;
  const openingDuration = 20;
  const magazineSize = 8;
  const reloadDuration = .72;
  const prologue = Object.freeze({
    parkedAt: 1.20, taxiDoorAt: 1.34, taxiDoorCloseAt: 2.12, taxiDepartAt: 2.42,
    droneAt: 2.66, billboardHitAt: 3.34, billboardDownAt: 3.92,
    taxiCrashAt: 3.86, taxiBlastUntil: 4.28,
    waveAt: 4.30, waveUntil: 5.15, approachAt: 5.20,
    tapOpen: 5.63, tapClose: 5.93,
    doorKickAt: 6.40, forcedDoorAt: 6.52,
    ambushAt: 6.91, strikeAt: 7.65, counterAt: 8.10, corpseAt: 8.61,
    grannyKickAt: 7.63, grannyWallAt: 7.97,
    climbAt: 8.72, liftTryAt: 9.77, liftTryUntil: 10.27, liftPull: .32,
    keyAt: 13.18, keyWaitAt: 13.49, gunAt: 13.93, gunUntil: 14.34, neighborAt: 14.92, neighborShotAt: 15.43, neighborUntil: 16.07,
    elevatorOpenAt: 17.39, landAt: 18.06,
  });
  const prologueEvents = [
    [0, "taxi"], [prologue.taxiDoorAt, "taxi-door"],
    [prologue.taxiDepartAt, "taxi-door"], [prologue.taxiDepartAt, "taxi"],
    [prologue.billboardHitAt, "billboard-impact"], [prologue.taxiCrashAt, "taxi-blast"],
    [prologue.tapOpen + .11, "auto-intercom"],
    [prologue.doorKickAt, "kick", false], [prologue.forcedDoorAt, "entrance-break", false],
    [prologue.grannyKickAt, "kick", true], [prologue.strikeAt, "damage", false],
    [prologue.grannyWallAt, "granny-wall", true], [prologue.counterAt, "punch", false],
    [prologue.liftTryUntil, "elevator-try"],
    [prologue.elevatorOpenAt, "elevator-unlock"],
  ];
  const rows = [
    ["На заднем сиденье", "hands", "arrival", null],
    ["Домофон у подъезда", "hands", "entrance", "doorSwitch"],
    ["На лестничной площадке", "hands", "encounter", "granny"],
    ["Лифт и консьержка", "hands", "climb", null],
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
    0, prologue.approachAt, prologue.forcedDoorAt, prologue.climbAt,
    prologue.landAt, 18.80, 19.35, 19.90, 22.76, 25.52, 28.31, 31.32, 34.40,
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
    if (time < prologue.taxiDepartAt) return 4.7 * (1 - smooth(clamp(time / prologue.parkedAt)));
    const driving = Math.min(time, prologue.taxiCrashAt) - prologue.taxiDepartAt;
    const acceleration = .24;
    const ramp = Math.min(driving, acceleration);
    return -6.7 * (driving - ramp + ramp ** 2 / (2 * acceleration));
  }

  function droneFlight(time, billboard) {
    if (time < prologue.droneAt || time >= prologue.billboardHitAt) return null;
    const flight = (time - prologue.droneAt) / (prologue.billboardHitAt - prologue.droneAt);
    return {
      x: lerp(.85, billboard.x + .24, flight),
      y: lerp(5.32, billboard.y + billboard.height * .51, flight ** 2),
      z: billboard.z + .87 - .72 * flight,
      flight,
    };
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
      x: coordinate(1) + (time < prologue.parkedAt ? taxiOffset(time) : 0),
      y: coordinate(2) + 1.55 + (reducedMotion ? 0 : Math.sin(time * 16) * .018 * pace),
      z: coordinate(3), yaw: coordinate(4), pitch: coordinate(5),
      zone: from[6], motion: pace, dusk: 1 - smooth(clamp((time - 5.77) / .64)),
    };
  }

  function cameraAt(map, timeline, time, reducedMotion = false, opened = {}, entrancePressed = false) {
    if (map.introPath && time < timeline[4].start) {
      const path = entrancePressed ? map.introPathPressed ?? map.introPath : map.introPath;
      return introCamera(path, time * prologue.landAt / timeline[4].start, reducedMotion);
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

  function createRun(length = duration, { autoEntrance = false, campaignScoring = false } = {}) {
    const timeline = createTimeline(length);
    const scale = length / duration;
    const state = {
      time: 0, health: { goblin: 5, koba: 5 }, inventory: new Set(),
      bossHp: 10, combo: 0, score: 0, hits: 0, missed: 0, damageAt: -Infinity,
      result: null, opened: {}, outcomes: {}, lastAction: null,
      rounds: 0, lockedUntil: 0, reloadAt: Infinity, entrancePressedAt: null,
      liftTriedAt: null, liftRefused: false, neighborHitAt: null, foyerDamageAt: -Infinity,
    };
    let next = 0, nextIntro = 0;
    const queued = new Map(), events = [];
    const hasKey = () => state.inventory.has("elevator-key");
    const hasPistol = () => state.inventory.has("pistol");
    const keyWait = prologue.keyWaitAt * scale;
    const waitingForKey = () => !hasKey() && state.time === keyWait;
    const weaponAt = cue => {
      if (["shrinker", "shotgun", "pistol"].includes(cue.weapon) && !state.inventory.has(cue.weapon)) {
        return hasPistol() ? "pistol" : "hands";
      }
      return cue.weapon;
    };

    const during = (time, start, end) => time >= start * scale && time < end * scale;

    function promptAt(time) {
      if (!autoEntrance && state.entrancePressedAt === null && during(time, prologue.tapOpen, prologue.tapClose)) return "intercom";
      if (state.liftTriedAt === null && during(time, prologue.liftTryAt, prologue.liftTryUntil)) return "lift";
      if (!hasKey() && time >= prologue.keyAt * scale) return "key";
      if (!hasPistol() && during(time, prologue.gunAt, prologue.gunUntil)) return "pistol";
      if (state.neighborHitAt === null && state.rounds > 0 &&
          during(time, prologue.neighborShotAt, prologue.neighborUntil)) return "neighbor";
      return null;
    }

    function tryLift(at) {
      if (state.liftTriedAt !== null) return;
      state.liftTriedAt = at;
      events.push({ type: "elevator-pull", time: at });
    }

    function takeItem(item) {
      state.inventory.add(item);
      if (item === "pistol") state.rounds = magazineSize;
      const event = { type: "pickup", time: state.time, item, weapon: "hands" };
      state.lastAction = event;
      events.push(event);
    }

    function pressIntercom(at, cue) {
      state.entrancePressedAt = at;
      const event = { type: "intercom", time: at, weapon: "hands", cue: cue.index, timed: true };
      queued.set(cue.index, event);
      events.push(event, { type: "entrance-lift", time: at });
    }

    function advance(time) {
      if (!Number.isFinite(time) || time < state.time) return;
      state.time = Math.min(time, hasKey() ? length : keyWait);
      while (nextIntro < prologueEvents.length) {
        const [seconds, type, requiresPress] = prologueEvents[nextIntro];
        const at = seconds * scale;
        if (at > state.time) break;
        nextIntro++;
        if (type === "auto-intercom") {
          if (autoEntrance) pressIntercom(at, cueAt(timeline, at));
          continue;
        }
        const pressed = state.entrancePressedAt !== null;
        if (requiresPress !== undefined && requiresPress !== pressed) continue;
        if (type === "elevator-try") {
          tryLift(at);
          continue;
        }
        const event = { type, time: at, weapon: "hands" };
        if (type === "kick" || type === "punch") state.lastAction = event;
        if (type === "damage") {
          event.damage = state.health.goblin > 0 ? 20 : 0;
          event.cause = "foyer-strike";
          state.health.goblin = Math.max(0, state.health.goblin - 1);
          event.healthAfter = state.health.goblin * 20;
          state.damageAt = at;
          state.foyerDamageAt = at;
          event.type = "foyer-hurt";
        }
        events.push(event);
      }
      const refusalAt = (state.liftTriedAt ?? Infinity) + prologue.liftPull * scale;
      if (!state.liftRefused && state.time >= refusalAt) {
        state.liftRefused = true;
        events.push({ type: "elevator-locked", time: refusalAt });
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
          state.score += campaignScoring ? 100 : 100 + (state.combo - 1) * 15;
          if (cue.kind === "pickup") state.inventory.add(cue.sprite);
          if (cue.kind === "heal") state.health[cue.hero] = Math.min(5, state.health[cue.hero] + 1);
        } else {
          state.missed++;
          state.combo = 0;
          const damage = cue.kind === "boss" ? 2 : Number(cue.kind === "attack");
          if (damage) {
            const previous = state.health[cue.hero];
            state.health[cue.hero] = Math.max(0, state.health[cue.hero] - damage);
            state.damageAt = at;
            events.push({ type: "damage", time: at, id:cue.id, cause:cue.id ?? cue.kind,
              damage:(previous - state.health[cue.hero]) * 20, healthAfter:state.health[cue.hero] * 20 });
          }
        }
        if (cue.kind === "boss") state.bossHp = Math.max(0, state.bossHp - (hit ? 2 : 1));
      }
      if (state.time === length) state.result = state.bossHp === 0 ? "victory" : "retreat";
    }

    function tap(time) {
      const input = promptAt(time);
      advance(time);
      const cue = cueAt(timeline, state.time);
      const opening = state.time < openingDuration;
      const timed = cue.close !== null && state.time >= cue.open && state.time < cue.close && !queued.has(cue.index);
      if (state.time < timeline[4].start) {
        if (!input || input !== promptAt(state.time)) return false;
        events.push({type:"tap-window",id:"prologue",time:state.time,cause:"prologue."+input,value:1});
        if (input === "lift") {
          tryLift(state.time);
          return true;
        }
        if (input === "key" || input === "pistol") {
          takeItem(input === "key" ? "elevator-key" : "pistol");
          return true;
        }
        if (input === "neighbor") {
          state.neighborHitAt = state.time;
          state.rounds--;
          const event = { type: "shoot", time: state.time, weapon: "pistol", timed: true };
          state.lastAction = event;
          state.hits++;
          state.score += 100;
          events.push(event);
          return true;
        }
        pressIntercom(state.time, cue);
        return true;
      }
      if ((!timed && !opening) || (opening && state.time < state.lockedUntil)) return false;
      const weapon = timed ? weaponAt(cue) : hasPistol() ? "pistol" : "hands";
      let action = "shoot";
      if (cue.kind === "pickup" || cue.kind === "heal") action = "pickup";
      else if (weapon === "kick" || (weapon === "hands" && cue.kind === "door" && timed)) action = "kick";
      else if (weapon === "hands") action = "punch";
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
        : last?.type === "kick" ? (last.time < openingDuration ? .42 : .48)
          : last?.type === "punch" ? .35 : last?.type === "pickup" ? (last.item === "pistol" ? .64 : .43) : .52;
      const elapsed = last ? (state.time - last.time) / actionDuration : 1;
      const liftTryAge = (state.time - (state.liftTriedAt ?? -Infinity)) / scale;
      const intro = state.time < timeline[4].start ? {
        time: state.time / scale, pressed: state.entrancePressedAt !== null,
        pressTime: state.entrancePressedAt === null ? null : state.entrancePressedAt / scale,
        prompt: promptAt(state.time),
        liftStatus: state.time >= prologue.elevatorOpenAt * scale ? "open"
          : liftTryAge < prologue.liftPull ? "trying" : liftTryAge < 1.15 ? "closed" : null,
        liftTryAge,
        neighborHitAt: state.neighborHitAt === null ? null : state.neighborHitAt / scale,
        hasKey: hasKey(),
        armed: hasPistol(),
        injuryAge: (state.time - state.foyerDamageAt) / scale,
      } : null;
      return {
        cue, time: state.time, hero: cue.hero,
        weapon: last && elapsed < 1 ? last.weapon : intro?.armed ? "pistol" : weaponAt(cue),
        item: elapsed < 1 ? last.item ?? null : null,
        health: state.health, score: state.score, combo: state.combo,
        bossHp: cue.kind === "boss" ? state.bossHp : null,
        active: intro ? !!intro.prompt : cue.close !== null && state.time >= cue.open && state.time < cue.close && !queued.has(cue.index),
        action: elapsed < 1 ? last.type : null, progress: clamp(elapsed),
        flash: last?.type === "shoot" ? clamp(1 - elapsed * 4) : 0,
        damage: clamp(1 - (state.time - state.damageAt) / .44),
        grayscale: intro ? clamp((1.16 - intro.injuryAge) / .72) : 0,
        result: state.result, stomp, rounds: state.rounds, impact: last?.timed && elapsed < .48, intro,
      };
    }

    return { timeline, state, advance, tap, reload, snapshot, promptAt, waitingForKey, hit: index => queued.has(index), takeEvents: () => events.splice(0) };
  }

  const api = { duration, openingDuration, prologue, taxiOffset, droneFlight, createTimeline, createRun, cameraAt, cueAt };
  if (typeof module === "object") module.exports = api;
  root.ChumaLevel = api;
})(globalThis);
