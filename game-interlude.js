(function (root) {
  "use strict";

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

  const efimWarning = {
    speaker: "Макаревич 6", speed: 36, rate: 1.02, starts: [8050, 9250, 10320],
    lines: ["Если ты их не остановишь,", "я сам за тобой приду.", "И уничтожу тебя."],
  };
  const afterChuma = [
    {
      duration: 16600, fadeAt: 16170, quietAt: 11480,
      shots: [
        { at: 0, layout: "office", left: "makarevich-listens", label: "Макаревич ждёт ответа. Никто не снимает трубку." },
        { at: 2180, layout: "office", left: "makarevich-shouts", label: "Макаревич срывается.",
          text: { speaker: "Макаревич 6", speed: 43, rate: 1.08, starts: [2340], lines: ["Чёрт!"] } },
        { at: 3110, layout: "office", left: "makarevich-dials", label: "Макаревич набирает другой номер." },
        { at: 4720, layout: "office-call", left: "makarevich-calls", right: "efim-listens.png", reveal: true, label: "Ефим отвечает на звонок.",
          text: { speaker: "Макаревич 6", speed: 36, starts: [5070, 6050], lines: ["Ефим, твою мать.", "Похоже, все наши собаки полегли."] } },
        { at: 7880, layout: "office-call", left: "makarevich-calls", right: "efim-listens.png", text: efimWarning, label: "Макаревич требует остановить Гоблина и Кобу." },
        { at: 10320, layout: "shout", left: "makarevich-shouts", right: "efim-listens.png", text: efimWarning, label: "Макаревич грозит Ефиму." },
        { at: 11480, layout: "order", right: "efim-orders.png", label: "Ефим кладёт трубку и зовёт отряд.",
          text: { speaker: "Ефим", speed: 40, rate: .94, starts: [11980, 13210, 14380], lines: ["Блин. Собаки, ко мне.", "Кто на ногах — за мной.", "Этих двоих надо остановить."] } },
      ],
    },
    {
      duration: 14020, fadeAt: 11080, blackAt: 12280,
      shots: [
        { at: 0, layout: "handshake-clear", left: "koba-handshake.png", label: "Гоблин и Коба пожимают друг другу руки." },
        { at: 1010, layout: "handshake", left: "koba-handshake.png", label: "Коба рассказывает про MF Гука.",
          text: { speaker: "Коба", speed: 40, rate: 1.03, starts: [1200, 2290, 3560], lines: ["Найди MF Гука.", "Он внизу, в подземелье.", "Там он каждый день боксирует."] } },
        { at: 4920, layout: "handshake", left: "koba-handshake.png", label: "Коба объясняет, как выйти на Ефима.",
          text: { speaker: "Коба", speed: 40, rate: 1.03, starts: [5100, 6440, 7850], lines: ["Он выведет тебя на Ефима.", "На лидера Собак Абстракта.", "Спускайся через люк."] } },
        { at: 9000, layout: "handshake", left: "koba-handshake.png", label: "Гоблин соглашается.",
          text: { speaker: "Гоблин", speed: 52, rate: 1.1, starts: [9150], lines: ["Окей."] } },
        { at: 10300, layout: "hatch", left: "empty-hatch.png", label: "Открытый люк. Шаги Гоблина затихают внизу." },
      ],
    },
  ];

  const afterDungeon = [{
    duration: 16660, fadeAt: 16080, quietAt: 4850,
    shots: [
      { at: 0, layout: "guk-aftermath", illustration: "aftermath", label: "МФ Гук стоит на поляне после боя с Ефимом." },
      { at: 1850, layout: "guk-call", illustration: "phone", right: "makarevich-listens",
        label: "МФ Гук звонит Макаревичу. Макаревич замирает у телефона.",
        text: { speaker: "МФ Гук", speed: 36, rate: .82, starts: [2110, 2920],
          lines: ["Ефим выбыл.", "Остался только ты, Макаревич."] } },
      { at: 4850, layout: "office", left: "makarevich-hangs-up", label: "Макаревич бросает трубку." },
      { at: 5750, layout: "office", left: "makarevich-dials", label: "Макаревич торопливо набирает другой номер." },
      { at: 6990, layout: "flight-order", left: "makarevich-shouts", label: "Макаревич требует самолёт.",
        text: { speaker: "Макаревич 6", speed: 33, rate: 1.13, starts: [7220, 8590],
          lines: ["Самолёт на запасную полосу. Срочно!", "Двигатели не глуши. Я еду."] } },
      { at: 10020, layout: "filya-dials", left: "filya-calls.png", label: "Филя MC звонит Гоблину перед погоней." },
      { at: 10570, layout: "filya-call", left: "filya-calls.png", right: "goblin-answers-filya.png",
        label: "Филя MC предупреждает Гоблина о побеге Макаревича.",
        text: { speaker: "Филя MC", speed: 33, rate: 1.04, starts: [10780, 11910, 13020],
          lines: ["Макаревич хочет смотаться.", "Я за ним. Догоняй.", "Если разминёмся — встретимся у полосы."] } },
      { at: 14720, layout: "filya-answer", left: "filya-calls.png", right: "goblin-answers-filya.png",
        label: "Гоблин отвечает Филе MC.",
        text: { speaker: "Гоблин", speed: 39, rate: 1.12, starts: [14920], lines: ["Принял. Уже бегу."] } },
    ],
  }];

  function artworkFor(scenes, extra) {
    const artwork = new Set(extra);
    for (const { shots } of scenes) {
      for (const { left, right, backdrop } of shots) {
        for (const image of [left, right, backdrop]) if (image) artwork.add(image);
      }
    }
    return artwork;
  }

  function createDialogue(cutscene) {
    const caption = cutscene.querySelector(".villain-caption");
    const speaker = caption.querySelector("h2");
    const recipient = caption.querySelector("p");
    const speech = cutscene.querySelector(".villain-speech");
    const text = speech.querySelector("div");
    let rows = [];
    let shownLetters = -1;

    function setLetters(count) {
      if (shownLetters === count) return;
      shownLetters = count;
      for (const { line, written, pending } of rows) {
        const visible = Math.max(0, count);
        written.nodeValue = line.slice(0, visible);
        pending.textContent = line.slice(visible);
        count -= line.length;
      }
    }

    function showDialogue(name, lines, description = "") {
      caption.hidden = speech.hidden = !lines.length;
      speaker.textContent = name;
      if (recipient) {
        recipient.textContent = description;
        recipient.hidden = !description;
      }
      speech.setAttribute("aria-label", lines.join(" "));
      text.replaceChildren();
      rows = lines.map(line => {
        const row = cutscene.ownerDocument.createElement("p");
        const written = cutscene.ownerDocument.createTextNode("");
        const pending = cutscene.ownerDocument.createElement("span");
        row.append(written, pending);
        text.append(row);
        return { line, written, pending };
      });
      shownLetters = -1;
      setLetters(0);
    }

    return { showDialogue, setLetters };
  }

  function create({ art, reducedMotion, showDialogue, setLetters, setShade, playMusic, setMusicVolume, stopMusic,
    afterLevel = 1, assetRoot = "assets/", drawIllustration }) {
    const chapterThree = afterLevel === 2;
    const chapterFour = afterLevel === 3;
    const scenes = chapterFour ? afterDungeon : chapterThree ? afterChuma : calls;
    const assetPath = assetRoot + "interlude/";
    const imageSource = name => assetPath + (name.endsWith(".png") ? name : name + ".webp");
    const artwork = artworkFor(scenes, afterLevel === 1 ? runnerFrames : []);
    const left = art.querySelector(".interlude-left");
    const right = art.querySelector(".interlude-right");
    const backdrop = art.querySelector(".interlude-backdrop");
    const light = art.querySelector(".interlude-light");
    const illustration = art.querySelector(".interlude-illustration");
    const clips = new Map(Object.entries({
      lift: assetPath + "handset-lift.wav",
      hang: assetPath + "handsets-down.wav",
      ...(chapterThree ? { handshake: assetRoot + "hit.wav", descent: assetPath + "ladder-descent.wav" }
        : chapterFour ? {} : { bell: assetPath + "booth-bell.wav", run: assetRoot + "chuma-sfx-run.wav" }),
      talk: assetRoot + "opening-talk.wav",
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
    let shade = 1;
    let musicVolume = 0;

    function prepare(context) {
      if (!images.length) {
        for (const name of artwork) {
          const image = new Image();
          image.src = imageSource(name);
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
      volume *= root.GamePause?.volume ?? 1;
      if (!volume) return;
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

    function dial(tones, seconds = .085, volume = .105) {
      volume *= root.GamePause?.volume ?? 1;
      if (!volume || audioContext?.state !== "running") return;
      const rate = 16000;
      const buffer = audioContext.createBuffer(1, Math.round(seconds * rate), rate);
      const samples = buffer.getChannelData(0);
      for (let i = 0; i < samples.length; i++) {
        const time = Math.floor(i / 2) * 2 / rate;
        const value = tones.reduce((sum, tone) => sum + Math.sin(2 * Math.PI * tone * time), 0);
        samples[i] = Math.round(value * 22) / 64 * clamp((samples.length - i) / 210);
      }
      const source = audioContext.createBufferSource();
      const gain = audioContext.createGain();
      source.buffer = buffer;
      gain.gain.value = volume;
      source.connect(gain).connect(audioContext.destination);
      source.addEventListener("ended", () => gain.disconnect(), { once: true });
      source.start();
    }

    const soundCues = chapterFour ? [[
      [1280, () => dial([425], .38, .14)], [1850, () => sound("lift", .54)],
      [4850, () => sound("hang", .83)], [5750, () => sound("lift", .69)],
      [6000, () => dial([697, 1209])], [6200, () => dial([770, 1336])], [6410, () => dial([852, 1477])],
      [6990, () => sound("lift", .36, 1.1)],
      [10130, () => dial([425], .31, .12)], [10570, () => sound("lift", .42, 1.12)],
      [16010, () => sound("hang", .43, 1.06)],
    ]] : chapterThree ? [
      [
        [0, () => sound("lift", .66)],
        [460, () => dial([425], .44, .15)], [1320, () => dial([425], .43, .15)],
        [2150, () => sound("hang", .64)], [3110, () => sound("lift", .65)],
        [3300, () => dial([697, 1209])], [3505, () => dial([770, 1336])], [3700, () => dial([852, 1477])],
        [4720, () => sound("lift", .59, 1.1)], [11480, () => sound("hang", .79)],
      ],
      [[480, () => sound("handshake", .22, .96)], [10380, () => sound("descent", .64)]],
    ] : [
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
      const src = imageSource(name);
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
        if (illustration) {
          illustration.hidden = !shot.illustration;
          if (shot.illustration) drawIllustration(illustration, shot.illustration);
        }
      }

      const animate = !reducedMotion.matches;
      if (shot.backdrop) {
        const movement = clamp(time / 2240);
        art.style.setProperty("--runner-x", `${-22 + 80 * (1 - (1 - movement) ** 1.24)}%`);
        picture(left, runnerFrames[animate ? Math.floor(time / 112) % 4 : 0]);
      }
      light.hidden = shot.layout !== "street-ring";
      light.style.opacity = animate ? String(.37 + .31 * Math.sin((time - 1150) / 145)) : ".45";
      const age = time - shot.at;
      const shakeTime = chapterThree ? 220 : 230;
      const shake = animate && (shot.layout === "shout" || shot.layout === "flight-order") && age < shakeTime ? 1 - age / shakeTime : 0;
      art.style.transform = shake ? `translate(${Math.cos(age / 17) * 1.15 * shake}cqw, ${Math.sin(age / 12) * .48 * shake}cqw)` : "";
      if (animate && shot.reveal) right.style.transform = `translateX(${112 * (1 - clamp(age / 300)) ** 2}%)`;
      else right.style.transform = animate && shot.layout === "smirk" ? `scale(${1 + .095 * clamp(age / 1230)})` : "";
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
        sound("talk", shout ? .17 : .085, shout ? 1.02 : text.rate ?? (text === dogs ? .98 : text === koba ? 1.03 : 1.12));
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
      let time = Math.max(0, now - callStarted);
      if (time >= scenes[callIndex].duration) {
        if (callIndex === scenes.length - 1) { finish(); return; }
        startCall(callIndex + 1, now);
        time = 0;
      }
      const { shots, duration, fadeAt, blackAt = duration, quietAt = chapterThree ? Infinity : 9400 } = scenes[callIndex];
      const nextShot = shots.findLast(shot => time >= shot.at);
      const cues = soundCues[callIndex];
      while (soundIndex < cues.length && time >= cues[soundIndex][0]) cues[soundIndex++][1]();
      paint(time, nextShot);
      type(time, nextShot.text);
      shade = Math.max(1 - clamp(time / 190), clamp((time - fadeAt) / (blackAt - fadeAt)));
      setShade(shade);
      musicVolume = (callIndex === 0 && time >= quietAt ? .18 : .42) * (1 - shade);
      setMusicVolume(musicVolume);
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
      const initialShade = shade;
      const initialVolume = musicVolume;
      function fade(now) {
        const fraction = clamp((now - start) / 280);
        setShade(initialShade + (1 - initialShade) * fraction);
        setMusicVolume(initialVolume * (1 - fraction));
        if (fraction < 1) frame = requestAnimationFrame(fade);
        else finish();
      }
      frame = requestAnimationFrame(fade);
    }

    return { prepare, start, skip };
  }

  root.GameInterlude = { create, createDialogue };
})(globalThis);
