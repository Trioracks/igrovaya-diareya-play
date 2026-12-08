(function () {
  'use strict';

  const { Level3Chart: chart, Level3Core, Level3RunnerView, Level3BoxingView, Level3Audio, RunnerCore, ChumaDefeat, GameTapeStop } = window;
  const elements = Object.fromEntries([...document.querySelectorAll('[id]')].map(node => [node.id, node]));
  const stage = document.querySelector('.stage');
  const canvas = elements.scene;
  const scoreValue = elements['campaign-score-value'];
  const ctx = canvas.getContext('2d', { alpha: false });
  const defeatMenu = window.GameContinue.create(elements['defeat-panel']);
  const campaign = window.frameElement?.campaign;
  const campaignFlow = campaign?.flow;
  const runnerTapRules = !campaignFlow || campaignFlow.dungeonVersion >= 7;
  const fireJumps = !campaignFlow || campaignFlow.fireJumps === true;
  const track = campaign?.track ?? elements.track;
  const trackSource = new URL(elements.track.dataset.src, location.href).href;
  if (campaign) {
    document.documentElement.dataset.campaign = 'true';
    elements.track.preload = 'metadata';
  }
  elements.track.src = trackSource;
  const query = new URLSearchParams(location.search);
  const review = query.get('review') === '1';
  const previewInterlude = !campaign && review && query.get('interlude') === '1';
  const previewChecker = !campaign && review && query.get('from') === 'checker';
  const previewFire = !campaign && review && query.get('from') === 'fire';
  const BOXING = new Set(['intro', 'bulldog', 'doberman', 'efim', 'victory']);
  const BOX_ACTIONS = {
    slip: 'УКЛОН', parry: 'ОТБИВ', pull: 'ОТХОД', duck: 'НЫРОК', strike: 'УДАР',
    rush: 'УДАР', hop: 'ПРЫЖОК', throw: 'БРОСОК', prop: 'УКЛОН', combo: 'КОМБО', finish: 'УДАР',
    'skull-duck': 'ПРИСЕД', 'jump-kick': 'УДАР НОГОЙ', 'sweep-hop': 'ПРЫЖОК',
    uppercut: 'АППЕРКОТ', 'fire-retreat': 'ШАГ НАЗАД', 'fire-duck': 'УКЛОН', 'fire-shadow-kick': 'РЫВОК НОГОЙ',
    'split-punch': 'УДАР ИЗ ШПАГАТА', 'spin-kick': 'УДАР С РАЗВОРОТА',
    'duel-parry': 'ОТБИВ', 'duel-jab': 'ДЖЕБ', 'duel-slip': 'ОТШАГ',
    'duel-body-kick': 'УДАР В КОРПУС', 'duel-high-evade': 'НЫРОК',
  };
  const OPPONENTS = { bulldog: 'БУЛЬДОГ', doberman: 'ДОБЕРМАН', efim: 'ЕФИМ' };
  const TITLE_DURATION = 2500;
  const panels = ['launch-panel', 'defeat-panel', 'result-panel', 'chapter-four-interlude'];
  const clamp = (number, low, high) => Math.min(high, Math.max(low, number));
  const points = score => `${campaignFlow?.score?.(3, score) ?? score}`.padStart(4, '0');

  if (!chart || !Level3Core || !Level3RunnerView || !Level3BoxingView || !Level3Audio || !RunnerCore || !ChumaDefeat) {
    stage.dataset.state = 'ready';
    elements.error.hidden = false;
    elements.error.textContent = 'Не удалось загрузить сцену. Открой уровень из полной сборки игры.';
    elements.play.disabled = true;
    elements.watch.disabled = true;
    return;
  }

  const songClock = RunnerCore.createSongClock();
  const {boxingDamage,boxingDefeatFor}=Level3Core;
  const audio = Level3Audio.create(track, chart, campaign);
  const pauseControls = window.GamePause.create(stage, audio.setVolume);
  void audio.prepareEffects();
  const tapeStop = GameTapeStop?.create(track, { reverseSource: null });
  if (tapeStop) window.addEventListener("pagehide", tapeStop.cancel);
  const cutscene=elements['chapter-four-interlude'];
  const interludeArt=cutscene.querySelector('.interlude-art');
  const skipInterlude=cutscene.querySelector('.skip-scene');
  let interludeFrame;
  const chapterFourInterlude=window.GameInterlude.create({
    afterLevel:3, assetRoot:'../assets/', art:interludeArt,
    reducedMotion:matchMedia('(prefers-reduced-motion: reduce)'),
    ...window.GameInterlude.createDialogue(cutscene),
    drawIllustration:(canvas,shot)=>Level3BoxingView.drawPhoneInterlude(canvas,shot,interludeFrame),
    setShade:shade=>cutscene.style.setProperty('--shade',shade),
    playMusic:()=>{ track.volume=0; track.play().catch(()=>{}); },
    setMusicVolume:audio.setMusicVolume,
    stopMusic:()=>track.pause(),
  });
  chapterFourInterlude.prepare(campaign?.context);
  skipInterlude.addEventListener('click',()=>chapterFourInterlude.skip());
  const metrics = Object.create(null);
  let run = Level3Core.createRun(chart, { mode: 'watch' });
  let mode = 'play';
  let state = 'ready';
  let frameHandle;
  let lastWall = 0;
  let holdEffect = null;
  let campaignStarted = false;
  let scoreTaps = [];
  let attemptRecorded = false;

  function campaignEvent(kind, frame = run.frame(), details = {}) {
    if (mode === 'play' && campaign) campaign.telemetry?.(kind, {time:frame.time,zone:frame.section.id,...details});
  }

  function playSignals(frame) {
    const signals = run.takeSignals();
    campaignEvent('stage3_zone',frame);
    for (const signal of signals) {
      if (signal.tapResult !== undefined) campaignEvent('stage3_tap',frame,
        {time:signal.at,zone:signal.event.section,cause:signal.event.id,value:signal.tapResult});
      if (signal.damage > 0) campaignEvent(signal.fall ? 'stage3_fall' : 'stage3_damage',frame,
        {time:signal.at,zone:signal.event.section,cause:signal.event.id,value:signal.damage,
          healthAfter:signal.healthAfter,detail:signal.detail});
    }
    audio.step(frame, signals);
  }

  function recordAttempt(outcome, frame = run.frame()) {
    if (!campaignFlow || mode !== 'play' || !campaignStarted || attemptRecorded) return;
    campaignFlow.attempt(3, { end: frame.time, outcome, taps: scoreTaps,
      ...(runnerTapRules && { model: fireJumps ? 'fire-jumps' : 'checker-jumps' }) }, frame.score);
    attemptRecorded = true;
  }

  function panel(stateName) {
    state = stateName;
    stage.dataset.state = state;
    const active = { ready: 'launch-panel', defeated: 'defeat-panel', complete: 'result-panel',
      interlude: 'chapter-four-interlude' }[state];
    for (const id of panels) elements[id].hidden = id !== active;
    const paused = state === 'paused' || state === 'resuming';
    pauseControls.show(state === 'running' || state === 'paused', paused, state === 'running' || paused);
    audio.setPaused(paused);
    elements.tap.hidden = true;
    const frame = run.frame();
    const titleVisible = showStageTitle(frame);
    const showHud = titleVisible || ['running', 'paused', 'resuming', 'loss-transition', 'defeated', 'review', 'complete'].includes(state);
    if (showHud) showScore(frame);
    scoreValue.parentElement.hidden = !showHud;
  }

  function showStageTitle(frame) {
    const visible = state === 'loading' || state === 'title' || (state === 'review' && frame.time * 1000 < TITLE_DURATION);
    elements['stage-title'].hidden = !visible;
    return visible;
  }

  function showScore(frame) {
    const value = points(frame.score);
    if (scoreValue.textContent !== value) scoreValue.textContent = value;
  }

  function drawText(content, x, y, { align = 'left', color = '#fff1cf', size = 8 } = {}) {
    ctx.font = `${size}px "Press Start 2P", monospace`;
    ctx.textAlign = align;
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#100a0d';
    ctx.fillText(content, x + 1, y + 1);
    ctx.fillStyle = color;
    ctx.fillText(content, x, y);
  }

  const heart = ['01100110', '12211221', '12322321', '12222221', '01222210', '00122100', '00011000'];
  const hand = [
    '0000011100000000', '0000122210000000', '0000123210000000', '0000123210000000',
    '0000123210000000', '0000123211000000', '0000123222110000', '0000123222221100',
    '0110123222222210', '1231123222222221', '1232122222222221', '0123222222222221',
    '0012322222222210', '0001232222222210', '0000123322222100', '0000122222222100',
    '0000111111111100', '0000122222222100', '0000111111111100',
  ];

  function pixelIcon(bitmap, x, y, size, colors) {
    for (let row = 0; row < bitmap.length; row++) {
      for (let column = 0; column < bitmap[row].length; column++) {
        const shade = colors[bitmap[row][column]];
        if (!shade) continue;
        ctx.fillStyle = shade;
        ctx.fillRect(x + column * size, y + row * size, size, size);
      }
    }
  }

  function healthBar(x, name, hp, opponent, y = 8) {
    const width = 126;
    const align = opponent ? 'right' : 'left';
    ctx.fillStyle = opponent ? '#1b2944' : '#4a241c';
    ctx.fillRect(x, y, width, 15);
    ctx.fillStyle = opponent ? '#668cc4' : '#cf784a';
    ctx.fillRect(x, y, width, 1);
    drawText(name, opponent ? x + width - 5 : x + 5, y + 4, { align, size: 7 });
    drawText(`${hp}%`, opponent ? x + 4 : x + width - 4, y + 4,
      { align: opponent ? 'left' : 'right', size: 7, color: hp > 25 ? '#f5e1ba' : '#ff8271' });
    ctx.fillStyle = '#180e11';
    ctx.fillRect(x, y + 15, width, 5);
    const fill = Math.round(width * hp / 100);
    ctx.fillStyle = hp > 50 ? '#80bf54' : hp > 25 ? '#e5a84e' : '#d7453c';
    ctx.fillRect(opponent ? x + width - fill : x, y + 16, fill, 3);
  }

  function tapOffset(id) {
    if (id === 'guard-flame' || id === 'mine-arrow-left' || id === 'step-two') return 128;
    return /^(guard-|mine-log|mine-gap|mine-spikes|step-)/.test(id) || id === 'mine-arrow-right' ? -128 : 0;
  }

  function showTapHint(frame) {
    return Boolean(frame.promptId && frame.section.id !== 'chase');
  }

  function drawHand(frame) {
    const pulse = (Math.floor(frame.time * 17) & 1) === 0;
    const flame = frame.promptId === 'guard-flame';
    ctx.save();
    ctx.translate(tapOffset(frame.promptId), 0);
    ctx.fillStyle = flame ? '#3d111e' : '#321c0e';
    ctx.fillRect(171, 159, 42, 42);
    ctx.fillStyle = flame ? (pulse ? '#fff1aa' : '#ff824b') : (pulse ? '#ffe991' : '#deb15e');
    ctx.fillRect(175, 156, 34, 1);
    ctx.fillRect(175, 203, 34, 1);
    ctx.fillRect(170, 161, 1, 38);
    ctx.fillRect(213, 161, 1, 38);
    ctx.fillStyle = flame ? (pulse ? '#a7382f' : '#7b262f') : (pulse ? '#784d25' : '#654126');
    ctx.fillRect(173, 160, 38, 40);
    pixelIcon(hand, 176, 161, 2, [null, '#231510', '#fff0bd', '#e5b16b']);
    const action = frame.event?.fatality ? 'ФАТАЛИТИ' : frame.event?.breach ? 'ПРОЛОМ' : BOX_ACTIONS[frame.event?.response];
    if (action) {
      ctx.fillStyle = '#321c0e';
      ctx.fillRect(136, 200, 112, 12);
      drawText('TAP · ' + action, 192, 202, { align: 'center', size: 7 });
    }
    ctx.restore();
  }

  function drawTapConfirmation(frame) {
    if (frame.mode !== 'play' || frame.checker || frame.fire) return;
    const cue = frame.events.findLast(event => (event.platform || event.skull || event.blade || event.breach || event.action === 'box')
      && frame.time - (frame.inputs[event.id] ?? -Infinity) < .15);
    if (!cue) return;
    const age = Math.max(0, frame.time - frame.inputs[cue.id]);
    const spread = Math.round(age * 45);
    const left = 170 + tapOffset(cue.id) - spread;
    const right = left + 42 + spread * 2;
    const top = 157 - spread, bottom = 201 + spread;
    ctx.save();
    ctx.globalAlpha = 1 - age / .15;
    ctx.fillStyle = '#fff1aa';
    for (const [x, direction] of [[left, 1], [right, -1]]) {
      ctx.fillRect(x, top, direction * 11, 2);
      ctx.fillRect(x, bottom, direction * 11, 2);
      ctx.fillRect(x, top, 2, 9);
      ctx.fillRect(x, bottom - 7, 2, 9);
    }
    if (cue.action === 'box') {
      ctx.strokeStyle = '#fff1aa';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(184, 179);
      ctx.lineTo(190, 185);
      ctx.lineTo(201, 173);
      ctx.stroke();
    }
    ctx.restore();
  }

  function failedPursuitBreach(frame) {
    return frame.phase === 'defeated' && frame.recovery?.fatal
      && frame.last?.result === 'miss' && frame.last.event.pursuitBurst;
  }

  function paint(frame, ui = true) {
    const breachLost = failedPursuitBreach(frame);
    const recovery = frame.recovery;
    const injury=boxingDamage(frame);
    const grayscale = recovery ? clamp((recovery.fadeUntil - frame.time) / (recovery.fadeUntil - recovery.until), 0, 1) : 0;
    const filter = !breachLost && grayscale > 0 ? `grayscale(${Math.round(grayscale * 32) / 32})` : '';
    if (canvas.style.filter !== filter) canvas.style.filter = filter;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    if (breachLost) {
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#611722';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ChumaDefeat.paintBlood(ctx, (frame.defeatAge ?? 0) * .56, 0);
      return;
    }
    const boxing = BOXING.has(frame.section.id);
    (boxing ? Level3BoxingView : Level3RunnerView).draw(ctx, frame);
    if (!ui) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;

    const reaction = frame.last;
    const elapsed = reaction && frame.time - reaction.at;
    if (frame.section.id === 'bulldog' && reaction?.result === 'miss' && elapsed < .12) {
      ctx.strokeStyle = elapsed < .046 ? '#e4615366' : '#b5465533';
      ctx.lineWidth = 3;
      ctx.strokeRect(1, 1, 382, 214);
    } else if (boxing && frame.section.id !== 'bulldog' && reaction?.result === 'miss' && elapsed < .17) {
      ctx.fillStyle = elapsed < .055 ? '#a523294e' : '#8f1b1f26';
      ctx.fillRect(0, 0, 384, 216);
      ctx.fillStyle = '#f56a4236';
      for (let row = 0; row < 3; row++) ctx.fillRect((row * 97 + elapsed * 540) % 310, 35 + row * 64, 75, 2);
    }

    if (!boxing) {
      for (let index = 0; index < 3; index++) {
        const colors = index < frame.hearts ? [null, '#611926', '#e94c47', '#ffbc87'] : [null, '#65282a', '#211519', '#583031'];
        pixelIcon(heart, 10 + index * 20, 9, 2, colors);
      }
      if (reaction?.result === 'success' && elapsed < .43 && reaction.event.score !== 0 && reaction.event.section === frame.section.id) {
        const pointsX = reaction.event.wallFlame ? 142 : reaction.event.blade ? 316 : 242;
        drawText(`+${reaction.event.score ?? 100}`, pointsX, 105 - Math.floor(elapsed * 29), { color: '#ffe46e', size: 9 });
      }
    } else if (OPPONENTS[frame.section.id] && !chart.bulldogVerdict(frame)) {
      const underRopes = frame.section.id === 'bulldog' && !frame.knockout;
      if (underRopes) {
        ctx.fillStyle = '#211622';
        ctx.fillRect(0, 184, 384, 32);
        ctx.fillStyle = '#9b5b58';
        ctx.fillRect(0, 184, 384, 1);
      }
      const y = underRopes ? 190 : 29;
      healthBar(9, 'МФ ГУК', frame.gukHP, false, y);
      if (frame.section.id==='doberman' && frame.time<chart.clubMoments.dobermanArrival) {
        const rear=frame.time>=chart.clubMoments.rearArrival+.10;
        if (frame.time>=chart.clubMoments.land) {
          const cue=rear ? 'club-rear' : 'doberman-1';
          healthBar(249,rear ? 'ОХРАННИК' : 'КЛЁПКА',frame.results[cue]==='success' ? 0 : 100,true,y);
        }
      } else {
        healthBar(249, OPPONENTS[frame.section.id], frame.opponentHP, true, y);
      }
    }
    if (showTapHint(frame) && (state === 'running' || state === 'review')) drawHand(frame);
    drawTapConfirmation(frame);
    if (frame.tapFaultAge < .20) {
      ctx.save();
      ctx.translate(tapOffset(frame.promptId), 0);
      ctx.globalAlpha = 1 - frame.tapFaultAge / .20;
      ctx.fillStyle = '#d94247';
      ctx.fillRect(162, 162, 3, 35);
      ctx.fillRect(219, 162, 3, 35);
      ctx.restore();
    }
    const desaturation=Math.round((injury?.grayscale ?? 0)*32)/32;
    if (desaturation>0) {
      ctx.save();
      ctx.filter=`grayscale(${desaturation})`;
      ctx.drawImage(canvas,0,0);
      ctx.restore();
    }
    if (injury?.fatal) {
      const {bloodAt}=boxingDefeatFor(frame);
      if (injury.age>=bloodAt) {
        const {landAt}=Level3Core.boxingDefeat;
        ChumaDefeat.paintBlood(ctx,injury.age-bloodAt+landAt*.55,landAt);
      }
    }
  }

  function showFrame(frame) {
    paint(frame);
    showStageTitle(frame);
    showScore(frame);
    stage.dataset.score = frame.score;
    stage.dataset.scene = frame.section.id;
    stage.dataset.time = frame.time.toFixed(3);
    stage.dataset.hearts = frame.hearts;
    stage.dataset.health = frame.gukHP;
    stage.dataset.prompt = frame.promptId ?? '';
    elements.tap.hidden = state !== 'running' || !showTapHint(frame);
  }

  function timeFromTrack(wall) {
    const sample = track.currentTime;
    if (sample >= chart.duration - .20 || track.ended) return sample;
    return songClock.read(sample, wall / 1000, track.playbackRate, !track.paused && track.readyState >= 2 && !track.seeking);
  }

  function collect(frame, wall, drawTime) {
    if (!review) return;
    const stats = metrics[frame.section.id] ??= { frames: 0, drawMs: 0, maxDrawMs: 0, late: 0, elapsedMs: 0 };
    stats.frames++;
    stats.drawMs += drawTime;
    stats.maxDrawMs = Math.max(stats.maxDrawMs, drawTime);
    if (lastWall) {
      const interval = wall - lastWall;
      stats.elapsedMs += interval;
      if (interval > 30) stats.late++;
    }
    lastWall = wall;
  }

  function drawDefeat(wall, frame) {
    if (state !== 'loss-transition') return;
    const elapsed = (wall - holdEffect) / 1000;
    const runner = !BOXING.has(frame.section.id);
    const defeat = boxingDefeatFor(frame);
    if (runner) {
      const amount = clamp(elapsed / .56, 0, 1);
      const runFall = { ...frame, defeatAge: amount };
      paint(runFall, false);
      if (!failedPursuitBreach(frame)) {
        ctx.fillStyle = '#44141a';
        for (let x = 0; x < 384; x += 16) {
          const edge = 135 + Math.sin(x * .16) * 31 + Math.cos(x * .37) * 17;
          ctx.fillRect(x, 0, 16, Math.floor(amount ** 1.4 * (edge + 107)));
        }
      }
    } else {
      const time=Math.min(frame.time+elapsed,frame.knockout.at+defeat.end);
      const loss={...frame,time};
      showFrame(loss);
      audio.step(loss,[]);
    }
    const duration=runner ? .82 : defeat.end-(frame.time-frame.knockout.at);
    if (elapsed < duration) {
      frameHandle = requestAnimationFrame(next => drawDefeat(next, frame));
    } else {
      tapeStop?.cancel();
      track.pause();
      track.playbackRate = 1;
      stage.dataset.defeatKind=runner ? 'runner' : 'boxing';
      const title = (frame.checker?.fall || frame.fire?.fall) ? 'Падение с платформы' : runner ? 'Жизни закончились'
        : frame.knockout?.kind === 'soul-drain' ? 'Фаталити Ефима' : 'Нокаут';
      panel('defeated');
      defeatMenu.show(points(frame.score), mode === 'play' ? campaignFlow?.remaining() : null, title);
    }
  }

  function startChapterFourInterlude(frame, next) {
    interludeFrame=frame;
    panel('interlude');
    audio.setVolume(pauseControls.volume);
    track.src=new URL('../assets/opening-scene.mp3',location.href).href;
    track.playbackRate=1;
    if (previewInterlude) {
      const AudioContext=window.AudioContext ?? window.webkitAudioContext;
      const context=AudioContext && new AudioContext();
      context?.resume().catch(()=>{});
      chapterFourInterlude.prepare(context);
      chapterFourInterlude.start(()=>{ void context?.close(); next(); });
    } else chapterFourInterlude.start(next);
    skipInterlude.focus({preventScroll:true});
  }

  function finish(frame) {
    if (frame.phase === 'complete') {
      track.pause();
      elements['result-score'].value = points(frame.score);
      panel('complete');
      if (campaignFlow && mode === 'play') {
        recordAttempt('complete', frame);
        campaignEvent('stage3_clear',frame);
        elements['result-actions'].hidden = true;
        setTimeout(() => {
          const next = campaign.preloadGetaway?.() ?? (() => location.replace('../level4/index.html?v=pixel-controls'));
          startChapterFourInterlude(frame, next);
        }, 1700);
        return;
      }
      elements.replay.focus();
    } else {
      recordAttempt('failed', frame);
      campaignEvent('stage3_death',frame);
      panel('loss-transition');
      holdEffect = performance.now();
      if (BOXING.has(frame.section.id)) void tapeStop?.play();
      else track.playbackRate = .61;
      frameHandle = requestAnimationFrame(wall => drawDefeat(wall, frame));
    }
  }

  function animate(wall) {
    if (state !== 'running') return;
    run.advance(timeFromTrack(wall));
    const frame = run.frame();
    const startDraw = performance.now();
    showFrame(frame);
    playSignals(frame);
    collect(frame, wall, performance.now() - startDraw);
    if (previewChecker && mode === 'play' && frame.section.id === 'fire' && frame.time >= frame.sectionEnteredAt + .40) {
      finish({ ...frame, phase: 'complete' });
    }
    else if (frame.phase === 'running' && frame.knockout?.winner!=='opponent') frameHandle = requestAnimationFrame(animate);
    else finish(frame);
  }

  function createLaunchRun(nextMode, checkpoint, breach) {
    const options = { mode: nextMode, checkpoint, campaignScoring: true, tapRules: true, runnerTapRules,
      checkerJumps: runnerTapRules, fireJumps,
      legacyCheckpoints: Boolean(campaignFlow && !campaignFlow.continueFromGuk) };
    if (!breach) return Level3Core.createRun(chart, options);
    const wall = chart.events.find(cue => cue.breach);
    const previewChart = { ...chart, events: chart.events.filter(cue => cue.start >= wall.start) };
    const launch = Level3Core.createRun(previewChart, options);
    if (nextMode === 'play') launch.tap(wall.inputStart + .02);
    launch.advance(chart.moments.wallLaunch - .025);
    launch.takeSignals();
    return launch;
  }

  async function begin(nextMode, checkpoint, breach) {
    cancelAnimationFrame(frameHandle);
    tapeStop?.cancel();
    mode = nextMode;
    scoreTaps = [];
    attemptRecorded = false;
    run = createLaunchRun(mode, checkpoint, breach);
    track.pause();
    track.playbackRate = 1;
    if (track.src !== trackSource) {
      track.src = trackSource;
      track.volume = 1;
    }
    audio.setVolume(pauseControls.volume);
    track.currentTime = run.frame().time;
    elements.error.hidden = true;
    audio.reset(run.frame().time);
    lastWall = 0;
    const atStart = run.frame().time === 0;
    panel(atStart ? 'title' : 'waiting');
    paint(run.frame(), false);
    try {
      const audioReady = audio.unlock();
      if (atStart) {
        const title = new Promise(resolve => setTimeout(resolve, TITLE_DURATION));
        await Promise.all([title, audioReady]);
      } else {
        await audioReady;
      }
      await track.play();
      if (campaign && mode === 'play' && !campaignStarted) {
        campaignEvent('stage3_start');
        campaignStarted = true;
      }
      playFrames();
    } catch (error) {
      track.pause();
      panel('ready');
      elements.error.hidden = false;
      elements.error.textContent = 'Не удалось запустить трек. Нажми «Играть», чтобы повторить.';
      console.error(error);
    }
  }

  function titleScreen() {
    cancelAnimationFrame(frameHandle);
    tapeStop?.cancel();
    track.pause();
    track.playbackRate = 1;
    run = createLaunchRun('watch', previewBreach || previewChecker || previewFire ? previewCheckpoint : undefined, previewBreach);
    stage.dataset.prompt = '';
    panel('ready');
    paint(run.frame(), false);
  }

  function pause() {
    if (state !== 'running') return;
    cancelAnimationFrame(frameHandle);
    track.pause();
    panel('paused');
    pauseControls.pause.focus({preventScroll:true});
  }

  function playFrames() {
    songClock.reset(track.currentTime, performance.now() / 1000);
    lastWall = 0;
    panel('running');
    canvas.focus({preventScroll:true});
    if (document.hidden) pause();
    else frameHandle = requestAnimationFrame(animate);
  }

  async function resume() {
    if (state !== 'paused') return;
    panel('resuming');
    try {
      await track.play();
      playFrames();
    } catch (error) {
      panel('paused');
      pauseControls.pause.focus({preventScroll:true});
      console.error(error);
    }
  }

  function tap() {
    if (state !== 'running') return;
    const before = run.frame();
    const time = Math.max(before.time, Math.min(timeFromTrack(performance.now()), chart.duration));
    if (campaignFlow && mode === 'play') scoreTaps.push(time);
    if (!run.tap(time)) return;
    const frame = run.frame();
    const accepted = frame.events.find(event => frame.inputs[event.id] === frame.time);
    if (frame.checker || frame.fire) showFrame(frame);
    else if (accepted?.action === 'box' || accepted?.blade || accepted?.breach) {
      audio.play('courseTap', .52);
      showFrame(frame);
    } else if (accepted?.platform || accepted?.skull) {
      audio.play('courseTap', .71);
      drawTapConfirmation(frame);
    }
  }

  function reviewFrame({ at, scene, event: eventId, miss } = {}) {
    const section = chart.sections.find(item => item.id === scene);
    const event = chart.events.find(item => item.id === eventId);
    const requested = Math.max(0,Number(at ?? event?.hit ?? (section ? (section.start + section.end) / 2 : 0)));
    const goal = Math.min(requested,chart.duration);
    const fire = chart.sections.find(item => item.id === 'fire');
    const reviewFire = goal >= fire.start && goal < fire.end;
    const sample = Level3Core.createRun(chart, { campaignScoring: true, runnerTapRules: true,
      ...(reviewFire && { fireJumps: true, checkpoint: { section: 'fire' } }) });
    const misses=new Set(String(miss ?? '').split(','));
    for (const cue of chart.events) {
      if (reviewFire && !cue.skull) continue;
      if (cue.action === 'run-under') {
        if (misses.has(cue.id) && cue.hit - .09 <= goal) sample.tap(cue.hit - .09);
        continue;
      }
      const open = cue.inputStart ?? cue.start;
      const inputTime = reviewFire ? cue.hit-.29 : open + Math.min(.035, (cue.end - open) / 3);
      if (inputTime > goal) break;
      if (!misses.has(cue.id)) sample.tap(inputTime);
    }
    sample.advance(goal);
    const frame=sample.frame();
    return frame.knockout?.winner==='opponent'
      ? {...frame,time:Math.min(requested,frame.knockout.at+boxingDefeatFor(frame).end)} : frame;
  }

  function inspect(options) {
    panel('review');
    const snapshot=reviewFrame(options);
    showFrame(snapshot);
    return snapshot;
  }

  const previewBreach = !campaign && review && query.get('from') === 'breach';
  const previewSection = previewChecker ? 'turn' : previewFire ? 'fire' : previewBreach ? chart.events.find(cue => cue.breach).section
    : !campaign && review && ['chase', 'intro', 'bulldog', 'doberman', 'efim'].includes(query.get('from')) ? query.get('from') : null;
  const previewCheckpoint = previewSection ? { section: previewSection, score: 0, gukHP: 100 } : undefined;
  elements.play.addEventListener('click', () => {
    if (previewInterlude) {
      void Level3BoxingView.ready.then(()=>{
        if (state==='ready') startChapterFourInterlude(reviewFrame({at:chart.duration,miss:query.get('miss')}),titleScreen);
      });
    } else void begin('play', previewCheckpoint, previewBreach);
  });
  elements.watch.addEventListener('click', () => begin('watch', previewCheckpoint, previewBreach));
  elements.replay.addEventListener('click', () => {
    if (previewChecker) void begin('play', previewCheckpoint);
    else titleScreen();
  });
  if (previewChecker) {
    document.querySelector('.launch .hint').textContent = 'Пробел или касание сцены — прыжок. Если сорвёшься, герой пропустит плиту и приземлится дальше.';
    elements.title.textContent = 'Шахматный коридор';
    elements.watch.hidden = true;
    elements['result-title'].textContent = 'Участок пройден';
    elements['result-title'].removeAttribute('lang');
    document.querySelector('#result-panel [role="status"] p').hidden = true;
  }
  if (previewFire) {
    document.querySelector('.launch .hint').textContent = 'Пробел или касание сцены — прыжок. Отталкивайся ближе к краю площадки.';
    elements.title.textContent = 'Пиромант';
  }
  function exit(event) {
    if (!campaignFlow) {
      titleScreen();
      return;
    }
    event.preventDefault();
    if (state === 'defeated' && campaignFlow.remaining() === 0) {
      campaignFlow.end('Game Over');
      return;
    }
    recordAttempt('exit');
    campaignEvent('stage3_exit');
    campaignFlow.end('Итог забега');
  }
  elements.exit.addEventListener('click', exit);
  if (campaignFlow) {
    elements.watch.hidden = true;
    elements['launch-menu'].addEventListener('click', exit);
  }
  pauseControls.pause.addEventListener('click', () => {
    if (state === 'paused') void resume();
    else pause();
  });
  elements.continue.addEventListener('click', () => {
    if (state !== 'defeated' || (campaignFlow && mode === 'play' && !campaignFlow.consume())) return;
    campaignEvent('stage3_continue');
    void begin(mode, run.checkpoint);
  });
  elements.tap.addEventListener('pointerdown', event => {
    if (event.isPrimary && event.button === 0) tap();
  });
  elements.tap.addEventListener('click', event => {
    if (event.detail === 0) tap();
  });
  canvas.addEventListener('pointerdown', tap);
  track.addEventListener('ended', () => {
    if (state !== 'running') return;
    run.advance(chart.duration);
    const frame = run.frame();
    showFrame(frame);
    playSignals(frame);
    finish(frame);
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  document.addEventListener('keydown', event => {
    if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.code === 'Escape') {
      if (state === 'running') pause();
      else if (state === 'paused') resume();
      else if (state === 'interlude') chapterFourInterlude.skip();
    } else if (state === 'running' && ['Space', 'Enter'].includes(event.code) && !event.target.closest('button, a')) {
      event.preventDefault();
      tap();
    }
  });

  if (review) {
    window.Level3Review = {
      inspect,
      snapshot: () => run.frame(),
      stats: () => structuredClone(metrics),
      stream: () => {
        const stream = canvas.captureStream(30);
        const sound = audio.getCaptureTrack();
        if (sound) stream.addTrack(sound);
        return stream;
      },
    };
  }
  if (review && (query.has('at') || query.has('scene') || query.has('event'))) {
    inspect({ at: query.get('at'), scene: query.get('scene'), event: query.get('event'), miss: query.get('miss') });
  } else panel('loading');
  const levelLoad = window.GameLevelLoading.create();
  const loading = elements['level-loading'];
  const stopProgress = window.GameLevelLoading.bind(loading, levelLoad);
  const resources = [document.fonts.ready, Level3BoxingView.ready, Level3RunnerView.ready,
    window.Level3RunnerWorld.ready, window.Level3RunnerSprites.ready];
  levelLoad.run(resources.map(ready => () => ready)).then(() => {
    if (campaign && state === 'loading') return campaign.start.then(() => begin(campaign.mode));
    if (state === 'loading') titleScreen();
    else if (state === 'review') inspect({ at: query.get('at'), scene: query.get('scene'), event: query.get('event'), miss: query.get('miss') });
  }).catch(error => {
    console.error(error);
    panel('ready');
    elements.error.hidden = false;
    elements.error.textContent = 'Не удалось загрузить графику Dungeon Rap.';
  });
  levelLoad.ready.then(hideLoading, hideLoading);
  function hideLoading() {
    stopProgress();
    loading.hidden = true;
  }
})();
