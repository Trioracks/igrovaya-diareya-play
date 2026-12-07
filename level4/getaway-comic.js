(() => {
  const clamp = value => Math.max(0, Math.min(1, value));
  const ease = value => value * value * (3 - 2 * value);
  let nextStart = 0;
  const sequence = [
    { id: 'black', duration: .21 },
    { id: 'runway', duration: 2.15, moving: true, motor: .22 },
    { id: 'pleased', duration: .70, portrait: 0, motor: .17 },
    { id: 'noise', duration: .20, portrait: 1, moving: true, motor: .13, effects: [[0, 'blast']] },
    { id: 'shock', duration: .45, portrait: 2, motor: .16 },
    { id: 'leap', duration: 2.30, moving: true, motor: .25, effects: [[.49, 'leap']] },
    { id: 'flash', duration: .16, moving: true },
    { id: 'impact', duration: 2.75, moving: true, effects: [[.43, 'hit'], [.54, 'metal'], [2.53, 'fall']] },
    { id: 'crawl', duration: 1.32, moving: true, effects: [[.44, 'footsteps'], [.94, 'footsteps']] },
    { id: 'windup', duration: 1.26, moving: true, effects: [[.87, 'swing']] },
    { id: 'strike', duration: 1.48, moving: true, effects: [[0, 'guitar'], [.63, 'fall']] },
    { id: 'plane', duration: 1.35, rear: true, moving: true, departure: true, effects: [[.48, 'plane']] },
    { id: 'plea', duration: 2.85, rear: true, moving: true, departure: true, speaker: 'Макаревич', pitch: .92,
      line: 'Стоооой! Мой самолёт!' },
    { id: 'flights-closed', duration: 2.45, rear: true, moving: true, departure: true, speaker: 'Гоблин', pitch: .72,
      line: 'На сегодня рейсы закрыты.' },
    { id: 'curse', duration: 1.65, rear: true, moving: true, speaker: 'Макаревич', pitch: .86, line: 'Твою мать!' },
    { id: 'behind', duration: 2.80, rear: true, moving: true },
    { id: 'take', duration: 3.85, rear: true, moving: true, speaker: 'Тёма', pitch: 1.16, line: 'Ну чё, ты заберёшь Макаревича?' },
    { id: 'reply-gap', duration: .62, rear: true, moving: true },
    { id: 'answer', duration: 4.40, rear: true, moving: true, speaker: 'Гоблин', pitch: .72, line: 'Не в этом году. За ним приедет Пастораль.' },
    { id: 'waiting', duration: 4.20, rear: true, moving: true },
    { id: 'release', duration: 2.45, rear: true, moving: true, speaker: 'Макаревич', pitch: .86, line: 'Отпустите.' },
    { id: 'wait-reply', duration: 3.80, rear: true, moving: true },
    { id: 'nobody', duration: 3.25, rear: true, moving: true, speaker: 'Тёма', pitch: 1.16, line: 'Да тебя никто не держит.' },
    { id: 'credits', duration: 61.40, rear: true, moving: true },
    { id: 'arrival', duration: 3.95, rear: true, moving: true, speaker: 'Пастораль', pitch: .68, line: 'Пастораль прибыл за Макаревичем.' },
    { id: 'fade', duration: .93, rear: true, moving: true },
    { id: 'end', duration: .70 },
  ].map(shot => {
    const start = nextStart;
    nextStart += shot.duration;
    return { ...shot, start, end: nextStart };
  });
  const runwayEnd = sequence.find(shot => shot.id === 'plane').start;
  const closingStart = runwayEnd;
  const creditsStart = sequence.find(shot => shot.id === 'credits').start;
  const arrivalTime = sequence.find(shot => shot.id === 'arrival').start;
  const rollStart = creditsStart - 2.15;
  const rollEnd = arrivalTime - .8;
  const releaseTimes = [14, 33];

  function pastoralRide(age) {
    const travel = clamp((age - .70) / 58.90);
    const braking = clamp((travel - .92) / .08);
    const approach = (travel <= .92 ? travel : .92 + .08 * (braking - .5 * braking ** 2)) / .96;
    const distance = (1 / (1 + 18 * (1 - approach)) - 1 / 19) * 19 / 18;
    const turn = ease(clamp((distance - .25) / .75));
    return {
      x: 193 + 72 * turn, y: 139 + 43 * distance,
      scale: .033 + .62 * distance, distance, turn, stopped: travel >= 1,
    };
  }

  function jumpPosition(progress) {
    const t = clamp(progress);
    const flight = clamp((t - .25) / .72);
    const approach = clamp(t / .25);
    const arc = 4 * flight * (1 - flight);
    return {
      x: 18 + 101 * approach + 222 * flight,
      y: 185 - 32 * approach + 25 * flight - 98 * arc,
      pitch: -.24 * approach + .48 * flight,
      scale: .58 + .14 * t,
    };
  }

  function cameraZoom(time) {
    const pull = clamp((time - closingStart) / (arrivalTime - closingStart));
    return 1.16 + .28 * (1 - ease(pull));
  }

  function dialogueBox(anchor, line) {
    const w = Math.min(166, 25 + 4.65 * line.length);
    const inset = 8 + w / 2;
    const towardCenter = Math.max(-28, Math.min(28, (192 - anchor.x) * .68));
    const x = inset + (384 - 2 * inset) * clamp((anchor.x + towardCenter - inset) / (384 - 2 * inset));
    const tail = 8 + (w - 16) * clamp((anchor.x - x + w / 2 - 8) / (w - 16));
    return { x, y: Math.max(56, anchor.y - 11), w, tail };
  }

  function sample(elapsed) {
    const time = Math.max(0, elapsed);
    const shot = sequence.find(panel => panel.end > time) ?? sequence.at(-1);
    const age = Math.min(shot.duration, time - shot.start);
    const canSkip = shot.id === 'credits';
    const creditsProgress = time >= rollStart && time < arrivalTime
      ? clamp((time - rollStart) / (rollEnd - rollStart)) : null;
    const releaseAt = canSkip ? releaseTimes.find(start => age >= start && age < start + 2.25) : undefined;
    const line = releaseAt === undefined ? shot.line : 'Отпустите.';
    const speaker = releaseAt === undefined ? shot.speaker : 'Макаревич';
    const pitch = releaseAt === undefined ? shot.pitch : .86;
    const voiceAge = releaseAt === undefined ? age : age - releaseAt;
    const letters = Math.floor(Math.max(0, voiceAge - .19) / .037);
    return {
      ...shot, time: Math.min(time, nextStart), age, progress: clamp(age / shot.duration),
      line, speaker, pitch, visibleText: line?.slice(0, letters) ?? '', canSkip, creditsProgress,
      pastoral: shot.rear && time >= creditsStart ? pastoralRide(time - creditsStart) : null,
      finished: time >= nextStart,
    };
  }

  function rampFade(gate) {
    if (!gate?.vaulted || gate.crash) return 0;
    return ease(clamp((gate.flight - .10) / (.94 - .10)));
  }

  function shouldStart(gate) {
    return rampFade(gate) === 1;
  }

  function create(ctx, stage, caption, sounds) {
    const { images } = window.Level4Art;
    const art = window.Level4GetawayComicArt.create(ctx, images);
    const ink = caption.querySelector('.comic-typed');
    const reserve = caption.querySelector('.comic-untyped');
    const announcement = stage.querySelector('#comic-announcement');
    const credits = stage.querySelector('#comic-credits');
    const roll = credits.querySelector('.comic-credit-roll');
    const skip = stage.querySelector('#comic-skip');
    let activePanel = '';
    let activeLine = '';
    let lastVoice = -1;
    let effect = 0;
    let motorActive = false;

    function reset() {
      activePanel = '';
      activeLine = '';
      lastVoice = -1;
      effect = 0;
      if (motorActive) sounds.motor.pause();
      motorActive = false;
      delete stage.dataset.comicPanel;
      ctx.canvas.hidden = true;
      caption.hidden = true;
      credits.hidden = true;
      skip.hidden = true;
      ink.textContent = '';
      reserve.textContent = '';
      announcement.textContent = '';
    }

    function begin() {
      reset();
      ctx.canvas.hidden = false;
    }

    function play(name) {
      const sound = sounds[name];
      sound.currentTime = 0;
      sound.play().catch(() => {});
    }

    function soundFor(shot, audible) {
      const { motor } = sounds;
      const ride = shot.pastoral;
      const motorGain = shot.motor ?? (ride && ride.distance > .07
        ? (ride.stopped ? .13 : .21 * ride.distance) * (shot.id === 'fade' ? 1 - shot.progress : 1) : 0);
      const moving = motorGain > 0;
      if (moving !== motorActive) {
        motorActive = moving;
        if (moving) {
          motor.volume = 0;
          play('motor');
        } else motor.pause();
      }
      if (moving) {
        motor.volume += ((audible ? motorGain : 0) - motor.volume) * .15;
        motor.playbackRate = ride ? (ride.stopped ? .72 : .85 + .21 * ride.distance)
          : shot.id === 'leap' ? .92 + shot.progress * .35 : .94 + .07 * Math.sin(shot.time * 2.9);
      }
      const effects = shot.effects ?? [];
      while (effect < effects.length && shot.age >= effects[effect][0]) {
        const [at, name] = effects[effect++];
        if (audible && shot.age - at < .24) play(name);
      }
    }

    function draw(time, audible) {
      const shot = sample(time);
      const changed = shot.id !== activePanel;
      if (changed) {
        activePanel = shot.id;
        stage.dataset.comicPanel = shot.id;
        effect = 0;
        skip.hidden = !shot.canSkip;
      }

      const speakerPrefix = shot.speaker ? shot.speaker + ' ' : '';
      const voice = !shot.line || shot.line.startsWith(speakerPrefix) ? shot.line ?? '' : speakerPrefix + shot.line;
      if (activeLine !== voice) {
        activeLine = voice;
        lastVoice = -1;
        caption.hidden = !shot.line;
        caption.dataset.speaker = shot.speaker ?? '';
        if (voice) announcement.textContent = voice;
        ink.textContent = '';
        reserve.textContent = shot.line ?? '';
      }
      soundFor(shot, audible);
      if (shot.line && ink.textContent !== shot.visibleText) {
        ink.textContent = shot.visibleText;
        reserve.textContent = shot.line.slice(shot.visibleText.length);
        const pulse = Math.floor(shot.visibleText.length / 3);
        if (pulse > lastVoice && shot.visibleText.trim() !== '') {
          lastVoice = pulse;
          if (audible) {
            sounds.voice.playbackRate = shot.pitch;
            play('voice');
          }
        }
      }
      const motion = {
        jump: shot.id === 'leap' ? jumpPosition(shot.progress) : null,
        zoom: cameraZoom(shot.time), airfieldAge: Math.max(0, shot.time - runwayEnd),
      };
      if (shot.line) {
        const anchor = art.speakerAnchor(shot, motion);
        const box = dialogueBox(anchor, shot.line);
        caption.style.setProperty('--bubble-x', (100 * box.x / 384) + '%');
        caption.style.setProperty('--bubble-y', (100 * box.y / 216) + '%');
        caption.style.setProperty('--bubble-width', (100 * box.w / 384) + '%');
        caption.style.setProperty('--bubble-tail', (100 * box.tail / box.w) + '%');
      }
      const p = shot.creditsProgress;
      credits.hidden = p === null || p === 1;
      if (!credits.hidden) {
        roll.style.top = (89 * (1 - p)) + '%';
        roll.style.transform = 'translateY(' + (-100 * p) + '%)';
        roll.style.opacity = clamp((shot.time - rollStart) / .56);
      }
      if (changed || shot.moving || shot.id === 'black') art.draw(shot, motion);
      return shot;
    }

    return { begin, draw, reset };
  }

  const api = { sequence, sample, shouldStart, rampFade, pastoralRide, jumpPosition, cameraZoom, dialogueBox, arrivalTime, create };
  if (typeof module !== 'undefined') module.exports = api;
  if (typeof window !== 'undefined') window.Level4GetawayComic = api;
})();
