(function (root) {
  "use strict";

  const assetPath = "assets/interlude/";
  const runnerFrames = ["goblin-run-1", "goblin-run-2", "goblin-run-3", "goblin-run-2"];
  const clamp = value => Math.max(0, Math.min(1, value));

  const makarevich = {
    speaker: "Макаревич 6", speed: 33, starts: [2330, 3690, 5400],
    lines: ["Этот чёрт вышел из города.", "Думал, сам с ним разберусь. Не вышло.", "Мне нужен твой отряд. ВЕСЬ!"],
  };
  const dogs = {
    speaker: "Собаки Абстракта", speed: 40, starts: [7440, 8200],
    lines: ["Понял, шеф.", "Берём его на себя."],
  };
  const order = {
    speaker: "Собаки Абстракта", speed: 43, starts: [10360], lines: ["Найти и уничтожить его."],
  };
  const koba = {
    speaker: "Коба", speed: 40, starts: [3160, 4630, 5440],
    lines: ["За тобой началась охота, братишка.", "Приезжай ко мне.", "Я тебе помогу."],
  };
  const goblin = { speaker: "Гоблин", speed: 52, starts: [6590], lines: ["Понял."] };
  const shoutAt = makarevich.starts[2] + (makarevich.lines[2].indexOf("ВЕСЬ") + 1) * makarevich.speed;

  const calls = [
    {
      duration: 12680, fadeAt: 12300,
      shots: [
        { at: 0, layout: "office", left: "makarevich-desk", label: "Макаревич сжимает кулак за столом" },
        { at: 850, layout: "office", left: "makarevich-dials", label: "Макаревич снимает трубку и набирает номер" },
        { at: 2130, layout: "office-call", left: "makarevich-calls", right: "dogs-answer-phone", text: makarevich, label: "Собаки Абстракта берут трубку" },
        { at: 3890, layout: "office-call", left: "makarevich-calls", right: "dogs-react", text: makarevich, label: "Собаки слышат, что Гоблин выбрался" },
        { at: shoutAt, layout: "shout", left: "makarevich-shouts", right: "dogs-react", text: makarevich, label: "Макаревич кричит в трубку" },
        { at: 7200, layout: "answer", left: "makarevich-listens", right: "dogs-reply", text: dogs, label: "Собаки отвечают, Макаревич слушает" },
        { at: 9400, layout: "hang-up", left: "makarevich-hangs-up", right: "dogs-hang-up", label: "Оба кладут трубки одновременно" },
        { at: 10020, layout: "order", right: "dogs-order", text: order, label: "Пёс опирается обеими руками на стол" },
      ],
    },
    {
      duration: 9890, fadeAt: 9500,
      shots: [
        { at: 0, layout: "street", backdrop: "booth-street", label: "Гоблин бежит по улице" },
        { at: 1150, layout: "street-ring", backdrop: "booth-street", label: "Звонит телефонная будка" },
        { at: 2240, layout: "booth", left: "goblin-picks-up", label: "Гоблин снимает трубку" },
        { at: 3020, layout: "booth-call", left: "goblin-listens", right: "koba-calls", text: koba, label: "Коба предупреждает Гоблина" },
        { at: 6470, layout: "booth-call", left: "goblin-listens", right: "koba-calls", text: goblin, label: "Гоблин отвечает Кобе" },
        { at: 7310, layout: "booth", left: "goblin-hangs-up", label: "Гоблин кладёт трубку" },
        { at: 8160, layout: "smirk", right: "koba-smirks", label: "Крупный план Кобы с лёгкой ухмылкой" },
      ],
    },
  ];

  const artwork = new Set(runnerFrames);
  for (const { shots } of calls) {
    for (const { left, right, backdrop } of shots) {
      for (const image of [left, right, backdrop]) if (image) artwork.add(image);
    }
  }

  function create({ art, reducedMotion, showDialogue, setLetters, setShade, playMusic, setMusicVolume, stopMusic }) {
    const left = art.querySelector(".interlude-left");
    const right = art.querySelector(".interlude-right");
    const backdrop = art.querySelector(".interlude-backdrop");
    const light = art.querySelector(".interlude-light");
    const clips = new Map(Object.entries({
      lift: assetPath + "handset-lift.wav",
      hang: assetPath + "handsets-down.wav",
      bell: assetPath + "booth-bell.wav",
      run: "assets/chuma-sfx-run.wav",
      talk: "assets/opening-talk.wav",
    }).map(([name, src]) => {
      const media = new Audio();
      media.crossOrigin = "anonymous";
      media.src = src;
      return [name, { src, media }];
    }));
    const images = [];
    let audioContext;
    let frame = 0;
    let complete;
    let callIndex = 0;
    let shot;
    let dialogue;
    let callStarted = 0;
    let lastVoice = -1;
    let soundIndex = 0;
    let skipping = false;

    function prepare(context) {
      if (!images.length) {
        for (const name of artwork) {
          const image = new Image();
          image.src = assetPath + name + ".webp";
          images.push(image);
        }
      }
      if (!context || audioContext === context) return;
      audioContext = context;
      for (const clip of clips.values()) {
        fetch(clip.src).then(response => {
          if (!response.ok) throw new Error("Unavailable call audio");
          return response.arrayBuffer();
        }).then(bytes => context.decodeAudioData(bytes)).then(buffer => { clip.buffer = buffer; }).catch(() => {});
      }
    }

    function stopClip(clip) {
      if (clip.source) {
        clip.source.stop();
        clip.source.disconnect();
        clip.source = null;
      }
      clip.media.pause();
    }

    function sound(name, volume, rate = 1, loop = false) {
      const clip = clips.get(name);
      stopClip(clip);
      if (clip.buffer && audioContext?.state === "running") {
        const source = audioContext.createBufferSource();
        const gain = audioContext.createGain();
        gain.gain.value = volume;
        source.buffer = clip.buffer;
        source.playbackRate.value = rate;
        source.loop = loop;
        source.connect(gain).connect(audioContext.destination);
        source.addEventListener("ended", () => {
          gain.disconnect();
          if (clip.source === source) clip.source = null;
        }, { once: true });
        clip.source = source;
        source.start();
      } else {
        clip.media.volume = volume;
        clip.media.playbackRate = rate;
        clip.media.loop = loop;
        clip.media.currentTime = 0;
        clip.media.play().catch(() => {});
      }
    }

    function dial(tones) {
      if (audioContext?.state !== "running") return;
      const rate = 16000;
      const buffer = audioContext.createBuffer(1, 1360, rate);
      const samples = buffer.getChannelData(0);
      for (let i = 0; i < samples.length; i++) {
        const time = Math.floor(i / 2) * 2 / rate;
        const value = tones.reduce((sum, tone) => sum + Math.sin(2 * Math.PI * tone * time), 0);
        samples[i] = Math.round(value * 22) / 64 * clamp((samples.length - i) / 210);
      }
      const source = audioContext.createBufferSource();
      const gain = audioContext.createGain();
      source.buffer = buffer;
      gain.gain.value = .105;
      source.connect(gain).connect(audioContext.destination);
      source.addEventListener("ended", () => gain.disconnect(), { once: true });
      source.start();
    }

    const soundCues = [
      [
        [850, () => sound("lift", .74)],
        [1140, () => dial([697, 1209])], [1350, () => dial([770, 1336])], [1570, () => dial([852, 1477])],
        [2130, () => sound("lift", .63, 1.1)],
        [9400, () => sound("hang", .81)],
      ],
      [
        [0, () => sound("run", .37, 1.12, true)],
        [1150, () => sound("bell", .84)],
        [2240, () => { stopClip(clips.get("run")); stopClip(clips.get("bell")); sound("lift", .7); }],
        [7310, () => sound("hang", .78)],
      ],
    ];

    function picture(element, name) {
      element.hidden = !name;
      if (!name) return;
      const src = assetPath + name + ".webp";
      if (element.getAttribute("src") !== src) element.src = src;
    }

    function paint(time, nextShot) {
      if (shot !== nextShot) {
        shot = nextShot;
        art.dataset.layout = shot.layout;
        art.setAttribute("aria-label", shot.label);
        picture(left, shot.left);
        picture(right, shot.right);
        picture(backdrop, shot.backdrop);
      }

      const animate = !reducedMotion.matches;
      if (shot.backdrop) {
        const movement = clamp(time / 2240);
        art.style.setProperty("--runner-x", `${-22 + 80 * (1 - (1 - movement) ** 1.24)}%`);
        picture(left, runnerFrames[animate ? Math.floor(time / 112) % 4 : 0]);
      }
      light.hidden = shot.layout !== "street-ring";
      light.style.opacity = animate ? String(.37 + .31 * Math.sin((time - 1150) / 145)) : ".45";
      const age = time - shoutAt;
      const shake = animate && shot.layout === "shout" && age < 230 ? 1 - age / 230 : 0;
      art.style.transform = shake ? `translate(${Math.cos(age / 17) * 1.15 * shake}cqw, ${Math.sin(age / 12) * .48 * shake}cqw)` : "";
      right.style.transform = animate && shot.layout === "smirk" ? `scale(${1 + .095 * clamp((time - shot.at) / 1230)})` : "";
    }

    function type(time, text) {
      if (text !== dialogue) {
        dialogue = text;
        lastVoice = -1;
        showDialogue(text?.speaker ?? "", text?.lines ?? []);
      }
      if (!text) return;
      const count = text.lines.reduce((total, line, index) =>
        total + Math.max(0, Math.min(line.length, Math.floor((time - text.starts[index]) / text.speed))), 0);
      setLetters(count);
      const voice = Math.floor(count / 3);
      if (voice > 0 && voice !== lastVoice) {
        lastVoice = voice;
        const shout = shot.layout === "shout";
        sound("talk", shout ? .17 : .085, shout ? 1.02 : text === dogs ? .98 : text === koba ? 1.03 : 1.12);
      }
    }

    function finish() {
      cancelAnimationFrame(frame);
      stopMusic();
      for (const clip of clips.values()) stopClip(clip);
      const next = complete;
      complete = undefined;
      next?.();
    }

    function startCall(index, now) {
      callIndex = index;
      callStarted = now;
      soundIndex = 0;
      shot = undefined;
      dialogue = null;
      showDialogue("", []);
      playMusic();
    }

    function tick(now) {
      let time = now - callStarted;
      if (time >= calls[callIndex].duration) {
        if (callIndex === calls.length - 1) { finish(); return; }
        startCall(callIndex + 1, now);
        time = 0;
      }
      const { shots, duration, fadeAt } = calls[callIndex];
      const nextShot = shots.findLast(shot => time >= shot.at);
      const cues = soundCues[callIndex];
      while (soundIndex < cues.length && time >= cues[soundIndex][0]) cues[soundIndex++][1]();
      paint(time, nextShot);
      type(time, nextShot.text);
      const shade = Math.max(1 - clamp(time / 190), clamp((time - fadeAt) / (duration - fadeAt)));
      setShade(shade);
      setMusicVolume((callIndex === 0 && time >= 9400 ? .18 : .42) * (1 - shade));
      frame = requestAnimationFrame(tick);
    }

    function start(onComplete) {
      complete = onComplete;
      skipping = false;
      prepare(audioContext);
      const now = performance.now();
      startCall(0, now);
      tick(now);
    }

    function skip() {
      if (!complete || skipping) return;
      skipping = true;
      cancelAnimationFrame(frame);
      for (const clip of clips.values()) stopClip(clip);
      const start = performance.now();
      function fade(now) {
        const shade = clamp((now - start) / 280);
        setShade(shade);
        setMusicVolume(.42 * (1 - shade));
        if (shade < 1) frame = requestAnimationFrame(fade);
        else finish();
      }
      frame = requestAnimationFrame(fade);
    }

    return { prepare, start, skip };
  }

  root.GameInterlude = { create };
})(globalThis);
