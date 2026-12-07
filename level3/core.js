(function (root) {
  'use strict';

  const BOXING = new Set(['bulldog', 'doberman', 'efim']);
  const GUK_START = 'intro';
  const LEGACY_CHECKPOINTS = ['mine', 'turn', 'rot', ...BOXING];
  const FULL_HEARTS = 3;
  const FULL_HEALTH = 100;
  const TIME_EPSILON = .00001;
  const QUICK_RISE = .18;
  const JUMP_DESCENT = .41;
  const CEILING_CLEARANCE = .24;
  const LOW_SWORD_CLEARANCE = .44;
  const HIT_RECOVERY = .40;
  const FIRE_MISTAP_RECOVERY = .24;
  const HIT_FADE = .84;
  const EXTRA_RUNNER_PROTECTION = 1;
  const RUNNER_DEFEAT_HOLD = .88;
  const boxingDefeat = { landAt:.48, bloodAt:.55, end:1.55 };
  const soulDrainDefeat = {
    rise:.57, cast:.72, catch:1.06, ages:[1.46,2.01,2.58], release:3.15,
    landAt:3.63, laugh:3.75, bloodAt:4.30, end:5.48,
  };
  const boxingDefeatFor = frame => frame.knockout?.kind === 'soul-drain' ? soulDrainDefeat : boxingDefeat;
  const clamp = (value, lower, upper) => Math.max(lower, Math.min(upper, value));

  function boxingDamage(frame) {
    const fatal=frame.knockout?.winner==='opponent';
    const last=frame.last;
    if (!fatal && (last?.event.action!=='box' || last.event.section!==frame.section.id || last.result!=='miss')) return null;
    const age=frame.time-(fatal ? frame.knockout.at : last.at);
    const fade=fatal ? boxingDefeatFor(frame).bloodAt : .78;
    if (age<0 || !fatal && age>=fade) return null;
    if (frame.knockout?.kind === 'soul-drain') return {age, fatal, grayscale:0};
    return {age, fatal, grayscale:1-clamp((age-.06)/(fade-.06),0,1)};
  }

  function createRun(chart, options = {}) {
    const { sections, events, duration } = chart;
    const checkpointSections = options.legacyCheckpoints ? LEGACY_CHECKPOINTS : [GUK_START];
    const pursuitBreach = events.find(event => event.pursuitBurst && event.breach);
    const tapGate = options.tapRules && root.CampaignScore.tapGate(.5);
    const runnerGate = options.runnerTapRules && root.CampaignScore.tapGate(.5, .5);
    const blockedWindows = new Set();
    const mode = options.mode === 'watch' ? 'watch' : 'play';
    const checkerJumps = mode === 'play' && options.checkerJumps === true && Boolean(chart.checkerJumpRoute);
    const fireJumps = mode === 'play' && options.fireJumps === true && Boolean(chart.skullJumpRoute);
    const opening = sections.findIndex(section => section.id === options.checkpoint?.section);
    let sectionIndex = Math.max(0, opening);
    let section = sections[sectionIndex];
    let time = section.start;
    let sectionEnteredAt = time;
    let phase = 'running';
    let hearts = FULL_HEARTS;
    let gukHP = options.checkpoint?.gukHP ?? FULL_HEALTH;
    let opponentHP = FULL_HEALTH;
    const campaignScoring = options.campaignScoring === true;
    let bonusScore = campaignScoring ? 0 : options.checkpoint?.score ?? 0;
    const startTime = time;
    const introStart = sections.find(item => item.id === 'intro')?.start ?? duration;

    const sectionEvents = new Map(sections.map(item => [item.id, []]));
    for (const event of events) sectionEvents.get(event.section).push(event);
    let eventIndex = events.findIndex(event => event.start + TIME_EPSILON >= time);
    if (eventIndex === -1) eventIndex = events.length;
    const inputs = Object.create(null);
    const results = Object.create(null);
    const collected = Object.create(null);
    let pickup = null;
    let last = null;
    let jump = null;
    let lastFireMistap = -Infinity;
    const fireReturns = Object.create(null);
    let queuedJump = null;
    let checkerApproachPress = -Infinity;
    let checkerExitPress = Infinity;
    const checkerReturns = Object.create(null);
    const checkerPose = () => chart.checkerJumpRoute(time, inputs, checkerReturns, checkerApproachPress, checkerExitPress);
    let recovery = null;
    let knockout = null;
    let runnerLossAt = Infinity;
    let checkpoint = { section: section.id, score: bonusScore, gukHP };
    let queuedSignals = [];

    function totalScore() {
      if (options.legacyScoring) {
        if (campaignScoring) return bonusScore + root.CampaignScore.time(time - startTime);
        const travelled = Math.max(0, Math.min(introStart, time) - startTime);
        return bonusScore + Math.floor(travelled * 12 + TIME_EPSILON);
      }
      const seconds = campaignScoring ? Math.floor(time - startTime + TIME_EPSILON)
        : Math.floor(time + TIME_EPSILON) - Math.floor(startTime + TIME_EPSILON);
      return bonusScore + seconds * 10;
    }

    function heal(reward) {
      if (hearts < FULL_HEARTS) hearts += 1;
      else bonusScore += 200;
      queuedSignals.push({ type: 'reward', reward, at: time });
    }

    function resolve(event, result, fallDetail) {
      if (event.action === 'box' && knockout) return;
      const checkerStep = checkerJumps && event.platform;
      const fireStep = fireJumps && event.skull;
      if (!checkerStep && !fireStep && event.action !== 'box' && result === 'miss' && !event.pursuitBurst && time < (recovery?.protectedUntil ?? -Infinity)) {
        result = 'skipped';
      }
      results[event.id] = result;
      if (result === 'skipped') {
        if (fireStep && recovery?.fireReturn?.deck === event) queuedSignals.push({ type: 'fire-return', at: time });
        return;
      }
      last = { event, result, at: time };
      const signal = { type: 'exchange', ...last };
      if (!event.optional && !event.punishFailed && event.action !== 'run-under') {
        const accepted = result === 'success' || !checkerStep && !fireStep && inputs[event.id] !== undefined;
        signal.tapResult = accepted ? 1 : blockedWindows.has(event.id) ? 2 : 0;
      }
      queuedSignals.push(signal);

      if (event.action === 'box') {
        if (result === 'evaded') return;
        if (event.final) {
          const legacyWin = options.legacyFatality && event.legacyFatalityAfter
            && results[event.legacyFatalityAfter] === 'success';
          const won = gukHP > 0 && (result === 'success' || legacyWin);
          const drained = !won && event.fatality;
          if (won) opponentHP = 0;
          else {
            signal.damage = gukHP;
            gukHP = 0;
            signal.healthAfter = gukHP;
            if (drained) opponentHP = 18;
          }
          knockout = { winner: won ? 'guk' : 'opponent', event, at: time };
          if (event.fatality) knockout.kind = won ? 'laser' : 'soul-drain';
          if (won) bonusScore += event.score ?? 400;
          return;
        }
        if (result === 'success') {
          if (event.defenseOnly) return;
          if (!event.clubFoe) opponentHP = Math.max(0, opponentHP - (event.successDamage ?? event.damage ?? 25));
          bonusScore += event.score ?? 100;
        } else {
          const previous = gukHP;
          gukHP = Math.max(event.holdsForFinish ? 1 : 0, gukHP - (event.damage ?? 25));
          signal.damage = previous - gukHP;
          signal.healthAfter = gukHP;
          if (gukHP === 0) knockout = { winner: 'opponent', event, at: time };
        }
        return;
      }

      if (result === 'success') {
        bonusScore += event.score ?? 100;
        if (event.reward && event.rewardAt !== undefined) {
          pickup = { event, at: event.rewardAt };
        } else if (event.reward && event.platform && chart.stepPlatformLanding) {
          pickup = { event, at: checkerStep ? time : chart.stepPlatformLanding(event, inputs[event.id] ?? event.hit - .25) };
        } else if (event.reward) heal(event.reward);
      } else {
        if (event.optional) return;
        const previous = hearts;
        const breachStopped = options.stopOnMissedBreach && event === pursuitBreach;
        hearts = breachStopped ? 0 : Math.max(0, hearts - (event.damage ?? 1));
        signal.damage = previous - hearts;
        signal.healthAfter = hearts;
        signal.detail = fallDetail;
        signal.fall = Boolean(event.recoverFor || event.platform || event.skull);
        const lift = jumpPower(time);
        jump = null;
        queuedJump = null;
        const fatal = hearts === 0;
        if (fatal) runnerLossAt = breachStopped ? time : Math.min(duration, time + RUNNER_DEFEAT_HOLD);
        const respawn = checkerStep && !fatal ? chart.checkerReturn(event, time) : null;
        if (respawn) {
          checkerReturns[event.id] = respawn;
          if (respawn.support && events[eventIndex] === respawn.support) {
            results[respawn.support.id] = 'skipped';
            eventIndex += 1;
          }
        }
        const fireReturn = fireStep && !fatal ? chart.skullReturn(event) : null;
        if (fireReturn) fireReturns[event.id] = fireReturn;
        const until = fatal ? runnerLossAt : respawn?.at ?? fireReturn?.at ?? time + (event.recoverFor ?? HIT_RECOVERY);
        const fadeUntil = until + HIT_FADE;
        const protectedUntil = respawn ? until + .24 : fireReturn ? until : fatal ? fadeUntil : fadeUntil + EXTRA_RUNNER_PROTECTION;
        recovery = {
          at: time, until, fadeUntil, protectedUntil, fatal, lift, fireReturn,
          kind: event.recoverFor || event.platform || event.skull ? 'pit' : 'hit',
          supportLoss: Boolean(event.platform || event.skull),
          direction: -(event.arrowSide ?? 1)
        };
      }
    }

    function stepSection() {
      if (BOXING.has(section.id) && knockout?.winner === 'opponent') {
        phase = 'defeated';
        return;
      }
      if (sectionIndex === sections.length - 1) {
        phase = runnerLossAt < Infinity ? 'defeated' : 'complete';
        return;
      }
      sectionIndex += 1;
      section = sections[sectionIndex];
      sectionEnteredAt = time;
      if (checkerJumps && section.id === 'turn') {
        jump = null;
        queuedJump = null;
      }
      if (BOXING.has(section.id)) {
        opponentHP = FULL_HEALTH;
        knockout = null;
      }
      if (checkpointSections.includes(section.id) && runnerLossAt === Infinity) {
        checkpoint = { section: section.id, score: totalScore(), gukHP };
      }
      queuedSignals.push({ type: 'scene', section: section.id, at: time });
    }

    function ceilingContact(event) {
      if (!jump || jump.at > event.end) return { at: event.end, result: 'success' };
      const highest = clamp(jump.at + jump.rise, event.hit, event.end);
      if (jumpPower(highest) < CEILING_CLEARANCE) return { at: event.end, result: 'success' };
      const liftTime = jump.from >= CEILING_CLEARANCE ? jump.at
        : jump.at + jump.rise * (1 - Math.sqrt((1 - CEILING_CLEARANCE) / (1 - jump.from)));
      return { at: Math.max(event.hit, liftTime), result: 'miss' };
    }

    function resolutionFor(event) {
      if (!event || runnerLossAt < Infinity) return { at: Infinity };
      if (checkerJumps && event.platform) return chart.checkerResolution(event, inputs[event.id]);
      if (fireJumps && event.skull) {
        if (recovery?.fireReturn?.deck === event) return { at: recovery.fireReturn.at, result: 'skipped' };
        return chart.skullJumpResolution(event, inputs[event.id]);
      }
      if (event.punishFailed) return { at:event.hit, result:results[event.punishFailed]==='success' ? 'skipped' : 'miss' };
      if (event.requiresSuccess && results[event.requiresSuccess]!=='success') return { at:event.hit, result:'miss' };
      if (event.afterDefense) {
        const attempted = results[event.afterDefense] === 'success'
          && (mode === 'watch' || inputs[event.id] !== undefined);
        if (!attempted) return { at: event.hit, result: event.final ? 'miss' : 'skipped' };
        return { at: event.hit, result: event.opponentEvades ? 'evaded' : 'success' };
      }
      if (mode === 'watch') return { at: event.breach ? event.end : event.hit, result: 'success' };
      if (event.action !== 'box' && recovery && (event.inputEnd ?? event.end) + TIME_EPSILON < recovery.until) {
        return { at: event.end, result: 'skipped' };
      }
      if (event.action === 'box' && event.inputEnd !== undefined) {
        return { at: event.hit, result: inputs[event.id] !== undefined ? 'success' : event.missResult ?? 'miss' };
      }
      if (event.action === 'run-under') return ceilingContact(event);
      if (event.jumpClearance !== undefined) {
        return { at: event.end, result: jumpPower(event.end) >= event.jumpClearance ? 'success' : 'miss' };
      }
      if (inputs[event.id] !== undefined) return { at: event.breach ? event.end : Math.max(event.hit, inputs[event.id]), result: 'success' };
      if (event.blade === 'sweep' && !event.pursuitBurst && jumpPower(event.end) >= LOW_SWORD_CLEARANCE) {
        return { at: event.end, result: 'success' };
      }
      return { at: event.end, result: 'miss' };
    }

    function advance(sample, includeBoundary = true) {
      if (!Number.isFinite(sample) || phase !== 'running') return;
      const limit = clamp(sample, time, duration);
      while (phase === 'running') {
        const event = events[eventIndex];
        const resolution = resolutionFor(event);
        const courseEnd = checkerJumps && section.id === 'turn' ? Math.max(chart.checkerExit,
          (recovery?.until ?? 0) + .06,
          Number.isFinite(checkerExitPress) ? checkerExitPress + chart.checkerFlight + .06 : 0) : 0;
        const sectionEnd = runnerLossAt < Infinity ? Infinity : Math.max(section.end, courseEnd);
        const pickupAt = runnerLossAt < Infinity ? Infinity : pickup?.at ?? Infinity;
        const landAt = jump?.landAt ?? Infinity;
        const nextAt = Math.min(resolution.at, sectionEnd, pickupAt, landAt, runnerLossAt);
        if (nextAt > limit + TIME_EPSILON || (!includeBoundary && nextAt >= limit - TIME_EPSILON)) break;
        time = Math.max(time, nextAt);
        if (nextAt === runnerLossAt) phase = 'defeated';
        else if (nextAt === resolution.at) {
          eventIndex += 1;
          resolve(event, resolution.result, resolution.fall);
        } else if (nextAt === pickupAt) {
          const { id, reward } = pickup.event;
          pickup = null;
          collected[id] = time;
          heal(reward);
        } else if (nextAt === landAt) {
          jump.landAt = Infinity;
          queuedSignals.push({ type: 'land', at: time });
          if (queuedJump) {
            startJump(queuedJump, 0);
            queuedJump = null;
          }
        } else stepSection();
      }
      if (phase === 'running') time = limit;
    }

    function physicalFireCourse() {
      return fireJumps && section.id === 'fire' && time >= chart.skullTakeoffStart;
    }

    function prompt() {
      if (mode === 'watch' || checkerJumps && section.id === 'turn' || physicalFireCourse() || phase !== 'running' || runnerLossAt < Infinity || gukHP === 0
          || time < (recovery?.until ?? -Infinity)) return null;
      return sectionEvents.get(section.id).find(event => {
        if (event.action === 'run-under' || fireJumps && event.skull) return false;
        if (event.punishFailed || event.requiresSuccess && results[event.requiresSuccess]!=='success') return false;
        if (event.afterDefense && results[event.afterDefense] !== 'success') return false;
        if (event.previousSupport && inputs[event.previousSupport] === undefined && !results[event.previousSupport]) return false;
        const open = event.inputStart ?? event.start;
        const close = event.inputEnd ?? event.end;
        const beforeClose = event.inputEnd === event.hit ? time < close - TIME_EPSILON : time <= close + TIME_EPSILON;
        return time + TIME_EPSILON >= open && beforeClose && inputs[event.id] === undefined && !results[event.id];
      }) ?? null;
    }

    function jumpPower(sample = time) {
      if (!jump || sample < jump.at) return 0;
      const age = sample - jump.at;
      if (age < jump.rise) return 1 - (1 - jump.from) * (1 - age / jump.rise) ** 2;
      const descent = Math.min(1, (age - jump.rise) / jump.descent);
      return 1 - descent ** 2;
    }

    function jumpRotation() {
      if (!jump) return 0;
      const progress = clamp((time - jump.at) / (jump.rise + jump.descent), 0, 1);
      return jump.turn + (jump.finish - jump.turn) * progress;
    }

    function runnerReady() {
      const openingDoor = section.id === "mine" && time < (chart.moments?.mineRunStart ?? 0);
      const falling = time < (recovery?.until ?? -Infinity);
      const breachTransition = time >= (pursuitBreach?.hit ?? Infinity);
      return mode === "play" && phase === "running" && section.start < introStart && runnerLossAt === Infinity
        && !openingDoor && !falling && !breachTransition;
    }

    function canJump(event) {
      const platformCourse = !event && (section.id === "fire" && time >= (chart.moments?.bloodAbyss ?? Infinity)
        || section.id === "turn" && sectionEvents.get(section.id).some(cue => cue.platform && time >= cue.start));
      return runnerReady() && !platformCourse && !(checkerJumps && section.id === 'turn') && section.id !== "water" && section.id !== "rock"
        && !event?.platform && !event?.skull && !event?.blade && !event?.trench && !event?.breach
        && event?.action !== "dash" && event?.action !== "box";
    }

    function airborne() {
      if (jump && time < jump.at + jump.rise + jump.descent - TIME_EPSILON) return true;
      if (section.id === "platform" && chart.swampBloomPose?.(time)?.jumping) return true;
      return sectionEvents.get(section.id).some(cue => {
        const input = inputs[cue.id];
        if (input === undefined || results[cue.id] === "miss") return false;
        if (cue.deck) {
          const deck = chart.swampDeck?.(time, cue, input);
          return deck && (deck.air || time >= deck.leaveAt && time < deck.groundAt);
        }
        if ((!cue.blade && !cue.trench) || (cue.side && !cue.hopUntil && !cue.airFrom)) return false;
        const flight = chart.swampEvadeTiming?.(cue, input);
        return flight && time >= flight.launchAt && time < flight.landAt;
      });
    }

    function startJump(event, from = jumpPower()) {
      const [quickRise, descent] = event?.jumpArc ?? [QUICK_RISE, JUMP_DESCENT];
      const rise = event ? Math.max(quickRise, event.hit - time) : quickRise;
      const turn = from > 0 ? jumpRotation() : 0;
      jump = { at: time, rise, descent, from, turn, landAt: time + rise + descent,
        finish: Math.floor(turn + .5) + 1, cue: event?.id };
      if (!event) queuedSignals.push({ type: 'jump', at: time });
    }

    function tap(sample, displayedPromptId) {
      const displayed = displayedPromptId ? prompt() : null;
      // The audio clock can pass the cutoff before the next frame removes the cue.
      if (displayed?.action === 'box' && displayed.id === displayedPromptId) {
        sample = Math.min(sample, displayed.inputEnd ?? displayed.end);
      }
      advance(sample, false);
      if (checkerJumps && section.id === 'turn') {
        advance(time);
        const step = events[eventIndex];
        const pose = checkerPose();
        if (!runnerReady() || pose.airborne) return false;
        if (!step?.platform) {
          if (pose.footing !== 1 || Number.isFinite(checkerExitPress)) return false;
          checkerExitPress = time;
          return true;
        }
        if (inputs[step.id] !== undefined) return false;
        if (time < chart.checkerTakeoffStart) {
          checkerApproachPress = time;
          return true;
        }
        inputs[step.id] = time;
        queuedSignals.push({ type: 'tap', event: step, at: time });
        return true;
      }
      if (physicalFireCourse()) {
        advance(time);
        const step = events[eventIndex];
        if (!runnerReady() || !step?.skull) return false;
        if (inputs[step.id] !== undefined || airborne() || time-lastFireMistap<FIRE_MISTAP_RECOVERY) {
          lastFireMistap = time;
          return false;
        }
        inputs[step.id] = time;
        queuedSignals.push({ type: 'tap', event: step, at: time });
        return true;
      }
      const event = prompt();
      const airJump = runnerGate && canJump(event) && airborne();
      const bufferJump = airJump && event && jump?.cue && !queuedJump &&
        jump.landAt <= Math.min(event.hit, event.inputEnd ?? event.end);
      const rejectedJump = airJump && !bufferJump;
      const runnerInput = runnerGate && runnerReady() ? runnerGate.press(time, Boolean(event) && !rejectedJump) : null;
      const boxingLocked = tapGate && BOXING.has(section.id) && phase === "running" && gukHP > 0 &&
        tapGate.press(time, Boolean(event)) !== "hit";
      const locked = runnerInput === "locked" || boxingLocked;
      if (event && locked) blockedWindows.add(event.id);
      if (event && !locked && !rejectedJump) {
        inputs[event.id] = time;
        queuedSignals.push({ type: 'tap', event, at: time });
      }
      advance(time);
      if (canJump(event) && (!runnerGate || (runnerInput && !locked && !rejectedJump))) {
        if (bufferJump) queuedJump = event;
        else startJump(event);
      }
      return Boolean(event && !locked && !rejectedJump);
    }

    function frame() {
      const activePrompt = prompt();
      const feedbackGate = section.start < introStart ? runnerGate : tapGate;
      const activity = sectionEvents.get(section.id);
      const event = activePrompt || activity.find(item => time >= item.start && time <= item.end)
        || (last?.event.section === section.id && time - last.at < .64 ? last.event : null)
        || activity.reduce((near, item) => !near || Math.abs(item.hit - time) < Math.abs(near.hit - time) ? item : near, null);
      const checker = checkerJumps && section.id === 'turn' ? checkerPose() : null;
      const fire = physicalFireCourse() ? chart.skullJumpRoute(time, inputs, fireReturns) : null;
      const pyroRecovered = results.pyro === 'skipped' && Object.values(fireReturns).some(respawn => respawn.deck?.id === 'pyro');
      const outcome = event && (results[event.id] || (checker || fire || inputs[event.id] === undefined ? null : 'success'));
      return {
        time, phase, mode, section, sectionEnteredAt, checker, checkerJumps, fire, pyroRecovered,
        progress: clamp((time - section.start) / (section.end - section.start), 0, 1),
        event, current: event, events: activity, outcome, last, results, inputs, collected, hearts, score: totalScore(), gukHP, opponentHP,
        recovery: time < (recovery?.protectedUntil ?? -Infinity) ? recovery : null,
        knockout, jumpPower: jumpPower(), jumpRotation: jumpRotation(), jumpAt: jump?.at, promptId: activePrompt?.id ?? null,
        tapFaultAge: feedbackGate ? feedbackGate.feedback(time).age : Infinity,
      };
    }

    function takeSignals() {
      const signals = queuedSignals;
      queuedSignals = [];
      return signals;
    }

    return { advance, tap, frame, takeSignals, get phase() { return phase; }, get checkpoint() { return { ...checkpoint }; } };
  }

  const exported = { createRun, boxingDamage, boxingDefeat, boxingDefeatFor };
  if (typeof module !== 'undefined') module.exports = exported;
  root.Level3Core = exported;
})(globalThis);
