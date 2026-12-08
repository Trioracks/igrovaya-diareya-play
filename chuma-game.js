(function () {
  "use strict";

  const stage = document.querySelector(".stage");
  const world = document.querySelector("#world");
  const overlay = document.querySelector("#overlay");
  const ctx = overlay.getContext("2d");
  const campaignFrame = window.frameElement?.id === "chuma-campaign" ? window.frameElement : null;
  const campaignFlow = campaignFrame?.campaignFlow;
  const scoreHud = document.querySelector("#campaign-score-value");
  let campaignStarted = false;
  let campaignFinished = false;
  let scoreActions = [];
  let attemptRecorded = false;
  let scoreStart = 0;
  function campaignEvent(kind, data) {
    if (!interactive || campaignFinished || !campaignFrame) return;
    if (!data) {
      const story = perfect?.snapshot();
      data = { time: story?.musicTime ?? run.state.time, zone: story?.id ?? "prologue" };
    }
    campaignFrame.campaignTelemetry?.(kind, data);
  }

  function recordAttempt(outcome) {
    if (!campaignFlow || !interactive || !campaignStarted || attemptRecorded) return;
    const state = perfect?.snapshot() ?? run.state;
    campaignFlow.attempt(2, { end: state.time, outcome, actions: scoreActions, streetTapRules:true, shortTapRules:true }, localScore(state));
    attemptRecorded = true;
  }

  function localScore(state) {
    const scale = run.timeline[4].start / level.prologue.landAt;
    const elapsed = music.toMusic(state.time / scale) * scale - scoreStart;
    return state.score + CampaignScore.time(elapsed);
  }

  function scoreText(state) {
    const points = localScore(state);
    return String(campaignFlow?.score(2, points) ?? points).padStart(4, "0");
  }

  function showScore(state) {
    const value = scoreText(state);
    if (scoreHud.textContent !== value) scoreHud.textContent = value;
  }

  function scoreAction(kind, time) {
    if (campaignFlow && interactive && Number.isFinite(time)) scoreActions.push([kind, time]);
  }
  const localTrack = document.querySelector("#track");
  // Keep the campaign's already activated media element and the fullscreen document.
  const track = campaignFrame ? campaignFrame.ownerDocument.getElementById("song") : localTrack;
  const trackEvents = new AbortController();
  const viewport = campaignFrame ? window.parent.GameViewport : window.GameViewport;
  let tapeStop;
  const launch = document.querySelector("#launch");
  const watch = document.querySelector("#watch");
  const pauseControls = window.GamePause.create(stage, setGameVolume);
  const replay = document.querySelector("#replay");
  const tapHint = document.querySelector("#tap-hint");
  const tapLabel = document.querySelector("#tap-label");
  const coarsePointer = matchMedia("(pointer: coarse)");
  const launchPanel = document.querySelector("#launch-panel");
  const loadingPanel = document.querySelector("#loading-panel");
  const loadingStatus = document.querySelector("#level-loading");
  const loadingError = document.querySelector("#loading-error");
  const levelLoad = campaignFrame?.campaignLoad ?? window.GameLevelLoading.create();
  const stopProgress = window.GameLevelLoading.bind(loadingStatus, levelLoad);
  const resultPanel = document.querySelector("#result-panel");
  const defeatPanel = document.querySelector("#defeat-panel");
  const continueButton = document.querySelector("#continue-run");
  const exitButton = document.querySelector("#exit-run");
  const defeatMenu = window.GameContinue.create(defeatPanel);
  const error = document.querySelector("#error");
  const map = window.ChumaMap;
  const level = window.ChumaLevel;
  const clock = window.RunnerCore.createSongClock();
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const cutscene = document.querySelector("#chapter-three-interlude");
  const dungeon = document.querySelector("#dungeon-campaign");
  const skipInterlude = cutscene.querySelector(".skip-scene");
  const interlude = window.GameInterlude.create({
    afterLevel: 2,
    art: cutscene.querySelector(".interlude-art"),
    reducedMotion,
    ...window.GameInterlude.createDialogue(cutscene),
    setShade: shade => cutscene.style.setProperty("--shade", shade),
    playMusic() {
      track.pause();
      track.muted = pauseControls.volume === 0;
      track.currentTime = 0;
      track.volume = 0;
      track.play().catch(() => {});
    },
    setMusicVolume: volume => { track.volume = volume * (mixer ? 1 : pauseControls.volume); },
    stopMusic: () => track.pause(),
  });
  interlude.prepare();
  skipInterlude.addEventListener("click", () => interlude.skip());
  const search = new URLSearchParams(location.search);
  const openingPreview = search.has("opening");
  const music = window.ChumaKobaCues;
  const storyPhases = window.ChumaPerfect.phases;
  const previewEnd = storyPhases.find(phase => phase.id === "enterLift").end;
  const reviewedId = "S10";
  const reviewing = search.has("review");
  const performanceLog = reviewing ? {frames:[],render:[],scenes:new Map(),last:0,slow:null} : null;
  const reviewedEnd = storyPhases.find(phase => phase.id === reviewedId).end;
  const previewPhases = reviewing ? storyPhases : storyPhases.filter(phase => phase.end<=reviewedEnd);
  const inspectPhase = !openingPreview && previewPhases.find(phase => phase.id === search.get("chumaScene"));
  let interactive=Boolean(inspectPhase && search.get("play")==="1");
  const { width, height } = overlay;
  let view, art, opening, street, streetAudio, shotEffects, run, perfect, animation, trigger;
  let shotHistory;
  let reloadFrame = null;
  let rotaryControl = null;
  const pendingShots = [];
  const repeatShotInterval = 145;
  let lastShotFrame = -Infinity, lastFreeShot = 0;
  let waiting = false, starting = false, inputHold = false, windowShattered = false;
  let defeat;

  function displayError(message) {
    const output = stage.dataset.state === "loading" ? loadingError : error;
    if (output === loadingError) loadingStatus.hidden = true;
    output.textContent = message;
    output.hidden = false;
  }

  function setStatus(status) {
    stage.dataset.state = status;
    launchPanel.hidden = status !== "ready";
    loadingPanel.hidden = status !== "loading";
    resultPanel.hidden = status !== "result";
    defeatPanel.hidden = status !== "defeat";
    pauseControls.show(status === "running" || status === "paused", status === "paused");
    const showHud=interactive && ["running", "paused", "dying"].includes(status);
    if (showHud) showScore(perfect?.snapshot() ?? run.state);
    scoreHud.parentElement.hidden = !showHud;
    if (status !== "running") tapHint.hidden = true;
  }

  setStatus("loading");

  try {
    view = window.ChumaView.create(world, map);
    art = window.ChumaArt.create();
    opening = window.ChumaOpening.create(view, level);
    street = window.ChumaStreet.create(level);
    streetAudio = window.ChumaStreetAudio.create(() => pauseControls.volume);
    shotEffects = window.ChumaShotEffects.create(map,view);
    run = level.createRun(undefined, { autoEntrance:true });
  } catch (reason) {
    console.error(reason);
    launch.disabled = true;
    levelLoad.fail(reason);
    displayError("Не удалось открыть карту. Для этого уровня нужен WebGL.");
    return;
  }

  const doors = map.targets.flatMap((target, index) => target?.door ? [{ index, box: target.door }] : []);
  const masterVolume=.76;
  const openingCueFiles = new Set([
    "hit.wav", "select.wav", "hurt.wav", "bridge-crack.wav", "road-break.wav", "police-blast.wav", "life-lost.wav",
    "chuma-opening-taxi.wav", "chuma-opening-latch.wav", "chuma-opening-burst.wav", "chuma-lift-locked.wav",
    "opening-select.wav", "chuma-demon-death.wav",
    "chuma-pistol-retro.wav", "chuma-pistol-reload-retro.wav", "chuma-pistol-empty.wav",
  ]);
  const openingCues = new Set();
  const trackCues = [
    { file: "hit.wav", gain: .23 },
    { file: "select.wav", gain: .19 },
    { file: "hurt.wav", gain: .26 },
    { file: "bridge-crack.wav", gain: .2 },
    { file: "rocket-fire.wav", gain: .25 },
    { file: "jungle-burst.wav", gain: .24 },
    { file: "foundry-pop.wav", gain: .19 },
    { file: "chuma-pistol-retro.wav", gain: .63 },
    { file: "chuma-pistol-reload-retro.wav", gain: .62 },
    { file: "chuma-opening-taxi.wav", gain: .40 },
    { file: "chuma-opening-latch.wav", gain: .49 },
    { file: "chuma-opening-burst.wav", gain: .55 },
    { file: "road-break.wav", gain: .49 },
    { file: "police-blast.wav", gain: .63 },
    { file: "life-lost.wav", gain: .52 },
    { file: "chuma-lift-locked.wav", gain: .79 },
    { file: "opening-select.wav", gain: .59 },
    { file: "chuma-demon-death.wav", gain: .72 },
    { file: "chuma-pistol-empty.wav", gain: .62 },
    { file: "chuma-sfx-jump.wav", gain: .57 },
    { file: "chuma-blast-retro.wav", gain: .70 },
    { file: "foundry-blast.wav", gain: .40 },
    { file: "chuma-high-five-retro.wav", gain: .66 },
    { file: "jungle-burst.wav", gain: .31 },
    { file: "chuma-impact-retro.wav", gain: .31 },
    { file: "chuma-helicopter.wav", gain: .29 },
    { file: "chuma-sfx-step.wav", gain: .23 },
    { file: "chuma-sfx-run.wav", gain: .29 },
    { file: "chuma-sfx-wind.wav", gain: .26 },
    { file: "chuma-sfx-glass.wav", gain: .54 },
    { file: "chuma-sfx-pickup.wav", gain: .45 },
    { file: "chuma-sfx-crowbar.wav", gain: .63 },
    { file: "chuma-sfx-rifle.wav", gain: .62 },
    { file: "chuma-sfx-bolt.wav", gain: .48 },
    { file: "chuma-sfx-rope.wav", gain: .39 },
    { file: "chuma-sfx-crawl.wav", gain: .37 },
    { file: "chuma-sfx-kamikaze-scream.wav", gain: .57 },
    { file: "chuma-sfx-fall.wav", gain: .45 },
    { file: "chuma-sfx-blast.wav", gain: .61 },
    { file: "chuma-sfx-shotgun.wav", gain: .62 },
    { file: "chuma-sfx-shotgun-pump.wav", gain: .52 },
    { file: "chuma-sfx-monster-death.wav", gain: .54 },
    { file: "chuma-sfx-extinguisher.wav", gain: .67 },
    { file: "chuma-sfx-rotary-heavy.wav", gain: .56 },
    { file: "chuma-sfx-heli-metal.wav", gain: .29 },
    { file: "chuma-sfx-heli-wall.wav", gain: .48 },
    { file: "chuma-sfx-rotary-reload.wav", gain: .63 },
    { file: "chuma-sfx-blood-wash.wav", gain: .61 },
    { file: "chuma-sfx-rifle-kamikaze.wav", gain: .65 },
    { file: "chuma-sfx-card-access.wav", gain: .56 },
    { file: "chuma-sfx-lift-button.wav", gain: .52 },
    { file: "chuma-sfx-lift-floor.wav", gain: .57 },
    { file: "chuma-sfx-shotgun.wav", gain: .99 },
  ].map(cue => {
    const sound = window.GameAssets.audio("assets/" + cue.file);
    sound.crossOrigin = "anonymous";
    sound.volume = cue.gain*masterVolume;
    if (openingCueFiles.has(cue.file)) openingCues.add(sound);
    return sound;
  });
  const cueVolumes = trackCues.map(cue => cue.volume);
  let mixer;
  function setGameVolume(volume) {
    track.muted = volume === 0;
    if (tapeStop?.reverse) tapeStop.reverse.muted = track.muted;
    const nativeVolume = mixer ? 1 : volume;
    track.volume = masterVolume * nativeVolume;
    trackCues.forEach((cue, index) => {
      cue.muted = track.muted;
      cue.volume = cueVolumes[index] * nativeVolume;
    });
    if (mixer) mixer.output.gain.value = .87 * volume;
    streetAudio.setVolume(volume);
  }

  function resumeAudio() {
    if (!mixer && /^https?:$/.test(location.protocol)) {
      const AudioContext=window.AudioContext || window.webkitAudioContext;
      const context=campaignFrame ? campaignFrame.campaignAudio : AudioContext && new AudioContext();
      if (campaignFrame && context && context.state!=="running") {
        // Keep the track on native audio until Web Audio can actually output sound.
        context.resume().then(() => {
          if (stage.dataset.state==="running" && !mixer) resumeAudio();
        }).catch(() => {});
        return;
      }
      if (context) {
        const input=context.createDynamicsCompressor();
        input.threshold.value=-7;
        input.knee.value=8;
        input.ratio.value=12;
        input.attack.value=.003;
        input.release.value=.13;
        const output=context.createGain();
        input.connect(output).connect(context.destination);
        const trackSource = context.createMediaElementSource(track);
        const trackGain = context.createGain();
        trackSource.connect(trackGain).connect(input);
        for (const media of [tapeStop.reverse,...trackCues].filter(Boolean)) {
          context.createMediaElementSource(media).connect(input);
        }
        mixer={context,input,output,trackSource,trackGain};
        setGameVolume(pauseControls.volume);
      }
    }
    if (mixer) interlude.prepare(mixer.context);
    mixer?.context.resume().then(() => flightAudio.prepare(mixer, window.GameAssets.loadAudio)).catch(() => {});
    streetAudio.resume(mixer);
  }
  if (reviewing) window.ChumaReviewAudio=() => {
    if (!mixer) return null;
    const destination=mixer.context.createMediaStreamDestination();
    mixer.output.connect(destination);
    return {stream:destination.stream,stop:() => mixer.output.disconnect(destination)};
  };
  if (reviewing) window.ChumaReviewFrame=reviewFrame;
  const sounds = { kick: 0, pickup: 1, reload: 1, damage: 2, door: 3, rocket: 4, rotary: 43, shoot: 6,
    taxi: 9, "taxi-door": 10, burst: 11, shotgun: 39, "shotgun-pump":40, "billboard-impact": 12, "taxi-blast": 13, intercom: 1,
    "entrance-break": 3, "entrance-lift": 10, "granny-wall": 11, punch: 0, "foyer-hurt": 14,
    "elevator-pull": 10, "elevator-locked": 15, "elevator-unlock": 10,
    "lift-check":15, pistol:16, "card-pickup":1, "card-use":49, panel:50, pry:3,
    "demon-death":41, "extinguisher-blast":42, "dry-fire":18, "lift-start":10, "floor-tick":51,
    "ceiling-impact":11, "lift-fall":12, "demon-land":0, "demon-strike":28, "demon-burst":20, shove:0,
    "lift-strain":10, jump:19, "stair-blast":20,
    "shotgun-threat":52,"high-five":22,"heli-burst":23,"glass-break":24,rotor:25,
    step:26,run:27,"koba-step":26,"koba-run":27,"koba-wind":28,"rocket-pass":28,"cockpit-impact":29,
    "crowbar-pickup":30,"rifle-pickup":30,"crowbar-hit":31,"crowbar-air":28,rifle:32,"rifle-bolt":33,
    "rope-drop":34,"rope-grab":34,"koba-point":34,"koba-look":28,"spider-drop":35,"big-spider":35,
    "sewer-demon":17,"sewer-fireball":28,"kamikaze-scream":36,"koba-land":37,"sewer-land":37,"blade-step":37,
    "street-crater":38,"manhole-blast":38,"chain-blast":38,"spider-strike":37,"door603-impact":24,
    "heli-metal":44,"heli-wall":45,"heli-window":29,"rotary-reload":46,"blood-wash":47,"tap-confirm":1,"rifle-kamikaze":48 };
  const { cueKey } = window.ChumaFlightAudio;
  const flightScale=run.timeline[4].start/level.prologue.landAt;
  const flightCues=music.phases.filter(phase=>phase.id>="S08").flatMap(phase=>
    phase.marks.filter(([, ,sound])=>sound!=="rotor").map(([at, ,sound])=>{
      const key=cueKey(phase.id,sound,"rifle");
      const changesWithInput=phase.id==="S09" && (sound==="shoot" || sound==="spider-strike");
      return {key,at:music.toMusic(at)*flightScale,media:trackCues[sounds[key]],
        canSchedule:changesWithInput ? ()=>!interactive : undefined};
    }).filter(({media})=>media));
  const boarCue = "shotgun-threat";
  const boarVoice = trackCues[sounds[boarCue]];
  const liveBlast = window.ChumaPerfect.actionWindows.find(cue=>cue.id==="F06A" && cue.kind==="dodge").at;
  const watchBlast = storyPhases.find(phase=>phase.id==="F06A").marks.find(([, ,sound])=>sound===boarCue)[0];
  for (const [at,playMode] of [[liveBlast,true],[watchBlast,false]]) {
    flightCues.push({key:boarCue,at:music.toMusic(at)*flightScale,media:boarVoice,canSchedule:()=>interactive===playMode});
  }
  let flightAudio;
  const impactVoices=new Set([boarVoice,trackCues[sounds["heli-metal"]],trackCues[sounds["heli-wall"]]]);
  const voicePriority=voice=>voice.volume+(impactVoices.has(voice) ? 1 : 0);
  const minX = Math.min(...map.regions.map(region => region.x));
  const minZ = Math.min(...map.regions.map(region => region.z));
  const maxX = Math.max(...map.regions.map(region => region.x + region.w));
  const maxZ = Math.max(...map.regions.map(region => region.z + region.d));
  const mapScale = Math.min(57 / (maxX - minX), 28 / (maxZ - minZ));
  const mapX = x => Math.round(40 - (maxX - minX) * mapScale / 2 + (x - minX) * mapScale);
  const mapZ = z => Math.round(24 - (maxZ - minZ) * mapScale / 2 + (maxZ - z) * mapScale);
  const clamp = value => Math.max(0, Math.min(1, value));
  const roofFlare = document.createElement("canvas");
  roofFlare.width = roofFlare.height = 26;
  const flare = roofFlare.getContext("2d");
  flare.fillStyle = "#ba6038";
  flare.fillRect(7, 0, 12, 26);
  flare.fillRect(2, 5, 23, 16);
  flare.fillRect(0, 10, 26, 8);
  flare.fillStyle = "#e7a24c";
  flare.fillRect(8, 3, 10, 20);
  flare.fillRect(4, 8, 18, 12);
  flare.fillStyle = "#ffca70";
  flare.fillRect(9, 6, 8, 15);
  flare.fillRect(6, 10, 14, 8);

  function soundEvents() {
    const source = perfect ?? run;
    const time = perfect?.snapshot().time ?? run.state.time;
    const scale=run.timeline[4].start/level.prologue.landAt;
    const cueMusicTime=at=>music.toMusic(at/scale)*scale;
    const musicTime=cueMusicTime(time);
    for (const event of source.takeEvents()) {
      if (event.type === "tap-window") campaignEvent("stage2_tap", { time:cueMusicTime(event.time),
        zone:event.id, cause:event.cause, value:event.value });
      if (event.damage > 0) campaignEvent("stage2_damage", { time:cueMusicTime(event.time),
        zone:event.id ?? "prologue", cause:event.cause, value:event.damage, healthAfter:event.healthAfter });
      if (perfect && event.type==="door603-impact") pendingShots.push(event);
      if (perfect && event.type===boarCue) {
        pendingShots.push(event);
        if (mixer && musicTime-cueMusicTime(event.time)<=.20) {
          const {currentTime}=mixer.context;
          const {gain}=mixer.trackGain;
          gain.cancelScheduledValues(currentTime);
          gain.setTargetAtTime(.74,currentTime,.012);
          gain.setTargetAtTime(1,currentTime+.092,.048);
        }
      }
      if (perfect && event.type==="shoot" && (event.stray || !["rocket","rifle"].includes(event.weapon))) {
        const recent=time-event.time<=.20;
        pendingShots.push({...event,markOnly:!recent});
        if (recent) {
          lastShotFrame = performance.now();
          lastFreeShot = event.hit ? 0 : event.serial;
        }
      }
      const key=cueKey(event.id,event.type,event.weapon);
      const openingSound = perfect || event.time < level.openingDuration;
      const index = openingSound && key === "shoot" ? 7 : openingSound && key === "reload" ? 8 : sounds[key];
      const channel = trackCues[index];
      const cueAt=cueMusicTime(event.time);
      if ((key==="rotor" && event.id?.startsWith("S")) || flightAudio.handles(key,cueAt)) continue;
      if (!channel || musicTime-cueAt>.20) continue;
      if (key==="shotgun-pump") {
        const {start,lock}=window.ChumaPerfect.shotgunTiming;
        const untilLock=cueMusicTime(event.time+(lock-start)*scale)-cueMusicTime(event.time);
        channel.playbackRate=.162/Math.max(.06,untilLock);
      }
      if (key==="floor-tick") channel.playbackRate=1+(event.floor-1)*.04;
      const active=trackCues.filter(voice=>voice!==channel && !voice.paused && !voice.ended);
      if(active.length>=4) {
        const quiet=active.reduce((a,b)=>voicePriority(a)<=voicePriority(b) ? a : b);
        if(voicePriority(quiet)>voicePriority(channel)) continue;
        quiet.pause();
      }
      flightAudio.noteFallback(key,cueAt);
      playCue(channel);
    }
  }

  function playCue(channel) {
    if (!channel.src && !channel.srcObject) {
      void window.GameAssets.loadAudio(channel).catch(() => {});
      return;
    }
    channel.currentTime=0;
    channel.play().catch(()=>{});
  }

  function paintMap(camera) {
    ctx.fillStyle = "#292929";
    ctx.fillRect(7, 6, 67, 37);
    ctx.strokeStyle = "#a29e94";
    ctx.strokeRect(7.5, 6.5, 66, 36);
    for (const region of map.regions) {
      ctx.fillStyle = region.label === camera.zone ? "#8f8d84" : "#5c5b57";
      const left = mapX(region.x), top = mapZ(region.z + region.d);
      const wide = Math.max(1, mapX(region.x + region.w) - left);
      const tall = Math.max(1, mapZ(region.z) - top);
      ctx.fillRect(left, top, wide, tall);
      ctx.strokeStyle = "#c8c3b5";
      ctx.strokeRect(left + .5, top + .5, wide - 1, tall - 1);
    }
    const x = mapX(camera.x), y = mapZ(camera.z);
    ctx.fillStyle = "#da4138";
    ctx.fillRect(x - 2, y - 2, 4, 4);
  }

  function movingBoxes(time, intro) {
    const boxes = intro ? opening.entranceGeometry(intro, map) : [];
    for (const { index, box } of doors) {
      const opened = run.state.opened[index] ?? Infinity;
      const phase = clamp((time - opened) / .34);
      if (phase < 1) boxes.push({ ...box, y: box.y + box.h * phase });
    }
    if (map.projectionCover && time < run.timeline[33].start) boxes.push(map.projectionCover);
    return boxes;
  }

  function billboard(cue, target, time, camera, size = 1, shift = 0, sprite = cue.sprite) {
    const waypoint = map.waypoints[cue.kind === "boss" ? 35 : cue.index];
    const facing = target.facing ?? Math.atan2(waypoint.x - target.x, waypoint.z - target.z);
    const bearing = Math.atan2(camera.x - target.x, camera.z - target.z) - facing;
    const pose = art.actor(sprite === "bossActive" ? "boss" : sprite, Math.atan2(Math.sin(bearing), Math.cos(bearing)));
    const image = pose?.image ?? art.sprite(sprite);
    if (!image) return null;
    const prop = ["door", "heal", "pickup", "bonus"].includes(cue.kind) || ["can", "plate", "bottle", "beetle"].includes(cue.sprite);
    const tall = target.height ?? (cue.kind === "boss" ? 4.1 : prop ? .45 : 1.65);
    const aspect = pose?.aspect ?? 1;
    const wide = target.width ?? tall * image.width / image.height / aspect;
    const bounce = prop && cue.kind !== "door" && !reducedMotion.matches ? Math.sin(time * 6 + cue.index) * .028 : 0;
    const shade = pose ? target.shade ?? (cue.index === 32 ? .89 : .96) : 1;
    return {
      image, x: target.x + shift, z: target.z, y: target.y + bounce,
      width: wide * size * aspect, height: tall * size,
      flip: pose?.flip, shade,
    };
  }

  // Objects from the next beat are already in the space when the camera turns towards them.
  function beatSubjects(state, target, camera, outcome) {
    const { cue, time } = state;
    const extra = [];
    const waypoint = map.waypoints[cue.index];
    const dx = target.x - waypoint.x, dz = target.z - waypoint.z;
    const distance = Math.max(.1, Math.hypot(dx, dz));
    const fx = dx / distance, fz = dz / distance;
    const add = (sprite, side, toward, lift, tall, facing) => {
      const point = {
        x: target.x + fz * side + fx * toward,
        z: target.z - fx * side + fz * toward,
        y: target.y + lift, height: tall, facing,
      };
      const object = billboard({ ...cue, sprite, kind: "attack" }, point, time, camera);
      if (object) extra.push(object);
    };
    if (target.companion) {
      const companion = billboard({ ...cue, sprite: "koba", kind: "reaction" }, target.companion, time, camera);
      if (companion) extra.push(companion);
    }
    if (cue.index === 12) add("plague", -1.20, .48, 0, 1.60);
    if (cue.index === 14) add("plague", -.46, .18, -1.18, 1.6);
    if (cue.index === 32) {
      add("audience", -1.02, .76, 0, 1.60, 2.98);
      add("audience", 1.01, .82, 0, 1.62, -3.09);
    }
    if (cue.index === 22) {
      const age = Math.max(0, time - cue.start);
      const size = 2.55 + .26 * Math.sin(age * 5);
      extra.push({ image: roofFlare, x: 10.1, y: 15.92, z: 36.3, width: size, height: size });
      extra.push({ image: roofFlare, x: -3.5, y: 12.18, z: 38.1, width: size * .74, height: size * .74 });
    }

    const projectile = cue.index === 6 || cue.index === 21 ? "brick"
      : cue.index === 36 ? "orb" : cue.index === 37 ? "plate" : null;
    if (!projectile || outcome?.hit) return extra;
    const elapsed = clamp((time - cue.start - .14) / Math.max(.55, (cue.close ?? cue.end) - cue.start));
    if (elapsed < 1) {
      const travel = -elapsed * Math.min(distance - .4, 3.2);
      const lift = (cue.kind === "boss" ? 1.52 : .87) + .38 * Math.sin(elapsed * Math.PI);
      add(projectile, cue.index === 37 ? -.46 : .50, travel, lift, .40);
      if (cue.index === 21 || cue.index === 37) {
        add(projectile, -.78, travel * .82, lift * .86, .34);
        if (cue.index === 37) add(projectile, .78, travel * .67, lift * 1.05, .34);
      }
    }
    return extra;
  }

  function visibleSubjects(state, camera) {
    const { cue, time } = state;
    if (state.intro) return opening.entranceSubjects(state, map, art, reducedMotion.matches);
    const subjects = [];
    const target = map.targets[cue.index];
    if (target) {
      const outcome = run.state.outcomes[cue.index];
      const shrunk = (cue.kind === "attack" && outcome?.hit && outcome.weapon === "shrinker") || state.stomp;
      const retiring = cue.kind === "attack" && outcome && !shrunk;
      const propTaken = outcome?.hit && ["pickup", "heal", "bonus"].includes(cue.kind);
      const fade = retiring ? clamp((time - cue.close) / .64) : 0;
      if (!propTaken && fade < 1) {
        const size = shrunk ? .23 : cue.kind === "boss" && run.state.bossHp === 0 ? .79 : 1 - fade * .28;
        const sprite = cue.kind === "door" && Object.hasOwn(run.state.opened, cue.index) ? "doorSwitchActive"
          : cue.kind === "boss" && run.state.bossHp === 0 ? "bossFallen"
          : cue.kind === "boss" && cue.index > 35 ? "bossActive" : cue.sprite;
        const subject = billboard(cue, target, time, camera, size, fade * .63, sprite);
        if (subject) subjects.push({ ...subject, primary: true });
      }
      subjects.push(...beatSubjects(state, target, camera, outcome));
    }
    const next = run.timeline[cue.index + 1], ahead = map.targets[cue.index + 1];
    if (ahead && next && next.sprite !== cue.sprite && next.kind !== "boss" && time > cue.end - .58) {
      const subject = billboard(next, ahead, time, camera);
      if (subject) subjects.push(subject);
    }
    return subjects;
  }

  function paintTarget(subject, state, camera) {
    if (!subject || !state.active) return;
    const { x, y, z, height: tall, width: wide } = subject;
    const center = view.project(x, y + tall * .53, z, camera);
    const top = view.project(x, y + tall, z, camera);
    if (!center || !top || center.x < 22 || center.x > width - 22 || center.y < 21 || center.y > height - 19) return;
    const breathing = Math.round(2 * Math.sin(Math.PI * (state.time - state.cue.open) / (state.cue.close - state.cue.open)));
    const largePickup = state.cue.kind === "pickup";
    const halfY = (largePickup ? Math.round(Math.min(19, Math.max(8, center.y - top.y))) : 10) + breathing;
    const halfX = (largePickup ? Math.round(Math.min(40, Math.max(11, halfY * wide / tall))) : 12) + breathing;
    const px = Math.round(center.x), py = Math.round(center.y);
    ctx.fillStyle = "#f4d257";
    for (const signX of [-1, 1]) for (const signY of [-1, 1]) {
      const a = px + signX * halfX, b = py + signY * halfY;
      ctx.fillRect(a + (signX > 0 ? -4 : 0), b, 5, 2);
      ctx.fillRect(a, b + (signY > 0 ? -4 : 0), 2, 5);
    }
  }

  function paintProjectile(state, aim, bore) {
    if (state.action !== "shoot" || !aim || !bore || state.progress > .66 || !["rocket", "shrinker"].includes(state.weapon)) return;
    const flight = clamp(state.progress * 1.55);
    const x = Math.round(bore.x + (aim.x - bore.x) * flight);
    const y = Math.round(bore.y + (aim.y - bore.y) * flight);
    const size = Math.ceil(5 - flight * 3);
    ctx.save();
    ctx.globalCompositeOperation = "destination-over";
    ctx.fillStyle = state.weapon === "rocket" ? "#d19e59" : "#86bc49";
    ctx.fillRect(x - size, y - size, size * 2, size * 2);
    ctx.fillStyle = state.weapon === "rocket" ? "#ffe1a0" : "#d4ed80";
    ctx.fillRect(x - 2, y - 2, 4, 4);
    ctx.restore();
  }

  const liftPhases = new Set(["cardReader","enterLift"]);
  const foyerPhases = new Set(["foyerKick","redLift","pistol","reform","demonFight","cardPickup"]);

  function streetLayer(time,kickAge,camera,subjects) {
    const scenery = street.layout(time,kickAge);
    const { hallEast, streetWindow, windowStrike } = map.foyer;
    if (scenery.truck) {
      const stop = level.taxiOffset(level.prologue.taxiCrashAt) + 6.40;
      const approach = scenery.truck.x - stop;
      Object.assign(scenery.truck, { x:streetWindow.x + 3.75, z:5.1 + approach*.72, sideX:0, sideZ:1, width:5.3, shade:.59 });
    }
    street.subjects(scenery,subjects,reducedMotion.matches);
    const breakElapsed = kickAge - window.ChumaStreet.windowBreakAge;
    const broken = breakElapsed >= 0;
    const atWindow = broken && camera.x > hallEast && camera.x < streetWindow.x && camera.z < 2.95;
    const indoors = clamp((camera.z+1.50)/.78) * (atWindow ? .36 : .94);
    streetAudio.update(camera,{ ...scenery, drone:level.droneFlight(time,map.billboard) },indoors);
    if (broken && !windowShattered) {
      windowShattered = true;
      if (breakElapsed < .22) streetAudio.shatter(camera,windowStrike);
    }
  }

  function drawLockedLift() {
    ctx.save();
    ctx.fillStyle = "rgba(25, 10, 12, .68)";
    ctx.fillRect(0,0,width,height);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "900 35px monospace";
    ctx.lineJoin = "round";
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#231010";
    ctx.strokeText("ДВЕРЬ ЗАКРЫТА",width/2,height*.43,width-26);
    ctx.fillStyle = "#801f1d";
    ctx.fillText("ДВЕРЬ ЗАКРЫТА",width/2,height*.43+4,width-26);
    ctx.fillStyle = "#ff693d";
    ctx.fillText("ДВЕРЬ ЗАКРЫТА",width/2,height*.43,width-26);
    ctx.font = "bold 12px monospace";
    ctx.fillStyle = "#ffe0a3";
    ctx.fillText("ТРЕБУЕТСЯ КРАСНАЯ КАРТА",width/2,height*.60);
    ctx.restore();
  }

  function chapterScene(s) {
    const sprites=opening.storySprites();
    if (s.id==="B11" && s.chapter.controllingKoba) {
      return window.ChumaKobaStreet.scene({...s,id:"S01",musicTime:music.start,progress:0},sprites,art);
    }
    if (s.id>="S01" && s.id<="S04") return window.ChumaKobaStreet.scene(s,sprites,art);
    if (s.id>="S05" && s.id<="S07") {
      const scene=window.ChumaKobaTunnels.scene(s,sprites,art);
      if (s.id==="S07") window.ChumaKobaFlight.rescueApproach(s,scene);
      return scene;
    }
    if (s.id>="S08" && s.id<="S10") return window.ChumaKobaFlight.scene(s,sprites,art);
    if (s.id.startsWith("L")) return window.ChumaChapterLift.scene(s,sprites,map);
    if (s.id.startsWith("B")) return window.ChumaChapterBoss.scene(s,sprites,art);
    if (s.id.startsWith("A601")) return window.ChumaChapterApartments.scene(s,sprites,art);
    if (s.id==="F04F" || s.id.startsWith("F05") || s.id.startsWith("F06")) {
      const scene=window.ChumaChapterStairs.scene(s,sprites,art);
      if (s.id==="F06C" && s.chapter.floor6CorridorOpen) {
        const ahead=window.ChumaChapterApartments.geometry(s,sprites,art);
        scene.boxes.push(...ahead.boxes);
        scene.subjects.push(...ahead.subjects);
      }
      return scene;
    }
    return window.ChumaChapterHalls.scene(s,sprites);
  }

  function drawBossMeter(chapter) {
    if (!chapter?.helicopterEngaged || chapter.helicopterDead) return;
    ctx.save();
    ctx.fillStyle="#1d171a";
    ctx.fillRect(114,8,156,22);
    ctx.font="bold 9px monospace";
    ctx.textAlign="center";
    ctx.textBaseline="top";
    ctx.fillStyle="#eddaad";
    ctx.fillText("СОБАКИ АБСТРАКТА",192,10);
    ctx.fillStyle="#5c3030";
    ctx.fillRect(122,24,140,3);
    ctx.fillStyle="#d54a35";
    ctx.fillRect(122,24,Math.round(140*chapter.bossHp/100),3);
    ctx.restore();
  }

  function storyScene(s) {
    if (s.chapter) return chapterScene(s);
    if (liftPhases.has(s.id)) return window.ChumaPerfectLift.scene(s,map,art);
    return opening.perfectFoyer(s,map);
  }

  const fighterCues=new Set(["demonFight","L05","F03B","F05A","F06A","A601B"]);
  const strayAim=aim=>{
    const x=aim?.x ?? width/2;
    return {x:x+(x<width/2 ? 68 : -68),y:(aim?.y ?? 94)-13};
  };

  function collisionBoxes(scene) {
    if (scene.collisionBoxes) return scene.collisionBoxes(scene);
    return scene.staticLayers ? window.ChumaKobaFlight.collisionBoxes(scene) : scene.boxes;
  }

  function recordShot(event) {
    if (!shotHistory) return;
    shotHistory.advance(event.time-.00001);
    const state=event.sceneState ?? shotHistory.snapshot();
    const scene=storyScene(state);
    const {camera,aim,actor,boarBlast}=scene;
    const boxes=collisionBoxes(scene);
    if (event.type==="shotgun-threat") {
      if (boarBlast) shotEffects.blast(boarBlast.muzzle,boarBlast.target,boxes,event);
      shotHistory.takeEvents();
      return;
    }
    if (event.type==="door603-impact") {
      const door=window.ChumaChapterApartments.door603;
      const origin={...camera,x:door.x+2.10,y:door.y+1.23,z:door.z+.31,yaw:-Math.PI/2,pitch:0,roll:0};
      const impact={x:door.x+.09,y:door.y+1.25,z:door.z-.17};
      for (let i=0;i<3;i++) {
        const target=view.project(impact.x,impact.y-i*.139,impact.z+i*.154,origin);
        shotEffects.shot(origin,target,boxes,{...event,serial:i,markOnly:true});
      }
      shotHistory.takeEvents();
      return;
    }
    const hit=aim ? {...aim,y:aim.y+(aim.height??0)*.58} : null;
    const target=hit ? view.project(hit.x,hit.y,hit.z,camera) : null;
    const throughBreach=scene.shotThroughBreach && event.stray && event.weapon==="shotgun";
    shotEffects.shot(camera,event.stray && !throughBreach ? strayAim(target) : target,boxes,event,{
      actor:event.hit && fighterCues.has(state.id) ? actor ?? hit : null,
      showFlight:throughBreach,
    });
    shotHistory.takeEvents();
  }

  function paintPerfect(s) {
    if (defeat) s.damageAge+=defeat.age;
    if (inputHold) s.shotAge = Math.max(s.shotAge, (performance.now()-lastShotFrame)/1000);
    stage.dataset.cue = s.id;
    stage.dataset.hero = s.hero;
    stage.dataset.health = s.health;
    if (reviewing) {
      stage.dataset.rounds=s.rounds;
      stage.dataset.reload=s.reloading ? "loading" : s.reloadReady ? "ready" : "";
    }
    const scene=storyScene(s);
    const { camera, boxes, subjects } = scene;
    if (reducedMotion.matches) camera.roll = 0;
    else if (s.damageAge < .48 && (interactive || s.demonAttackAge < .48) && !scene.external) {
      const flinch = (1 - s.damageAge / .48) ** 2;
      camera.yaw += .13 * flinch;
      camera.pitch -= .095 * flinch;
      camera.roll = (camera.roll ?? 0) + .047 * flinch;
    }
    if (scene.crowbarGrip) {
      const {x,y,z}=scene.crowbarGrip;
      camera.pickupGrip=view.project(x,y,z,camera);
    }
    if (scene.cabFeet) {
      camera.cabFeet=scene.cabFeet.map(({x,y,z})=>view.project(x,y,z,camera));
      camera.cabKick=scene.cabKick;
    }
    const filter = !interactive && !s.chapter && s.damageAge < .78
      ? "grayscale(" + (1-clamp(s.damageAge/.78)) + ")" : "";
    if (world.style.filter !== filter) world.style.filter = filter;
    if (foyerPhases.has(s.id) || s.id === "cardReader") {
      const songScale = run.timeline[4].start / level.prologue.landAt;
      streetLayer(s.time/songScale,s.foyerKickAge,camera,subjects);
      boxes.push(...opening.persistentWreck(map));
    } else {
      const rotor=scene.rotor && !track.paused && !track.seeking && !waiting ? scene.rotor : null;
      streetAudio.update(camera,rotor ? {rotor} : null);
    }
    if (defeat) {
      if (!defeat.motion) {
        const floor=shotEffects.groundBelow(camera,collisionBoxes(scene)) ?? (camera.zone==="KOBA_FLIGHT" ? 0 : undefined);
        defeat.motion=window.ChumaDefeat.create(camera,floor,reducedMotion.matches);
      }
      defeat.motion.move(camera,defeat.age);
      if (reviewing) stage.dataset.fallAge=defeat.age.toFixed(3);
    }
    const marker = scene.aim;
    const aim = marker ? view.project(marker.x, marker.y + (marker.height ?? 0)*.58, marker.z, camera) : null;
    if (scene.pickup) {
      const {muzzle,grip}=scene.pickup;
      const project=({x,y,z})=>view.project(x,y,z,camera);
      camera.riflePickup={muzzle:project(muzzle),grip:project(grip)};
      camera.pickupGrip=camera.riflePickup.grip;
    }
    if (scene.shotgunPickup) {
      const {muzzle,receiver}=scene.shotgunPickup;
      const project=({x,y,z})=>view.project(x,y,z,camera);
      camera.shotgunPickup={muzzle:project(muzzle),receiver:project(receiver)};
    }
    if (scene.automaticPickup) {
      const {muzzle,receiver}=scene.automaticPickup;
      const project=({x,y,z})=>view.project(x,y,z,camera);
      camera.automaticPickup={muzzle:project(muzzle),receiver:project(receiver)};
    }
    if (scene.rocketPickup) {
      const {muzzle,grip}=scene.rocketPickup;
      const project=({x,y,z})=>view.project(x,y,z,camera);
      camera.rocketPickup={muzzle:project(muzzle),grip:project(grip)};
    }
    const kick = !aim && lastFreeShot ? clamp(1 - s.shotAge / .13) : 0;
    const strayCrosshair = s.lastShotStrayed && s.shotAge<.13 && !scene.shotThroughBreach;
    const crosshair = s.failed ? {x:192,y:94} : strayCrosshair ? strayAim(aim) : aim || s.armed ? {
      x:Math.round(Math.max(19,Math.min(width-20,aim?.x ?? width/2 + kick * ((lastFreeShot*11)%13 - 6)))),
      y:Math.round(Math.max(17,Math.min(154,aim?.y ?? 94 - kick * (3+lastFreeShot%5)))),
    } : null;
    for (const shot of pendingShots) recordShot(shot);
    pendingShots.length = 0;
    shotEffects.subjects(camera,s.time,subjects,boxes);
    view.draw(camera,subjects,boxes,true,scene.staticLayers);
    ctx.clearRect(0,0,width,height);
    if (!reducedMotion.matches) window.ChumaDefeat.paintHitGlitch(ctx,world,s.damageAge);
    const rotaryPrompt = s.rotaryPrompt && !s.tacticalTap && !scene.external;
    const showing = interactive && stage.dataset.state === "running" && !scene.external && (s.pending || rotaryPrompt);
    tapHint.hidden = !showing;
    const streetTap = s.tapId === "bladeHit" || s.tapId === "blastMissed";
    if (!s.rotaryPrompt && rotaryControl !== null) stopRotary();
    if (showing) {
      const label = rotaryPrompt ? "Держи TAP" : s.reloadReady ? "TAP · Перезарядка" : "TAP";
      if (tapLabel.textContent !== label) tapLabel.textContent = label;
      tapHint.setAttribute("aria-label", s.tacticalTap || streetTap ? s.label : label);
      tapHint.dataset.action = s.reloadReady ? "reload" : "";
      tapHint.dataset.status = "";
      tapHint.dataset.window = rotaryPrompt ? "hold" : "tap";
      if (rotaryPrompt) tapHint.dataset.holding = String(s.rotaryHeld);
      else delete tapHint.dataset.holding;
      tapHint.style.left = rotaryPrompt ? "77%" : streetTap ? "28%" : "50%";
      tapHint.style.top = rotaryPrompt ? "68%" : streetTap ? "37%" : "46%";
    }
    if (!scene.external && !s.failed) {
      opening.drawPerfectWeapon(ctx,s,s.shotAge < .34 ? crosshair : aim,camera,reducedMotion.matches,map,scene.screenBlood ?? 0,art);
      if (s.weapon!=="rifle") shotEffects.drawShells(ctx,s.time);
    }
    if (!scene.external || s.failed) {
      const portrait=s.hero==="koba" ? window.ChumaChapterBoss.portrait() : art.portrait(s.hero);
      opening.drawPerfectHud(ctx,s,crosshair,portrait);
      if (!s.failed) drawBossMeter(s.chapter);
    }
    if (s.tapFaultAge < .20 && !s.failed) {
      ctx.save();
      ctx.globalAlpha = 1 - s.tapFaultAge / .20;
      ctx.fillStyle = "#e35e57";
      ctx.fillRect(width / 2 - 25, height / 2 - 10, 2, 20);
      ctx.fillRect(width / 2 + 23, height / 2 - 10, 2, 20);
      ctx.restore();
    }
    if (defeat) {
      window.ChumaDefeat.paintBlood(ctx,defeat.age,defeat.motion.landAt);
      return;
    }
    if (scene.notice) {
      drawLockedLift();
    } else if (scene.label) {
      ctx.font = "bold 9px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      const span = ctx.measureText(scene.label).width + 16;
      ctx.fillStyle = "#191817";
      ctx.fillRect((width-span)/2,7,span,16);
      ctx.fillStyle = "#f3ca87";
      ctx.fillText(scene.label,width/2,11);
      ctx.textAlign = "start";
    }
  }

  function paint() {
    if (perfect) {
      stage.dataset.opening = "true";
      const state = perfect.snapshot();
      showScore(state);
      paintPerfect(state);
      return;
    }
    const state = run.snapshot();
    showScore(state);
    stage.dataset.cue = state.intro ? "intro" : "route";
    stage.dataset.hero = state.hero;
    stage.dataset.health = state.health[state.hero]*20;
    const openingVisible = state.time < level.openingDuration || openingPreview && state.time === level.openingDuration;
    if (openingVisible !== (stage.dataset.opening === "true")) stage.dataset.opening = String(openingVisible);
    const camera = level.cameraAt(map, run.timeline, state.time, reducedMotion.matches, run.state.opened, state.intro?.pressed);
    const injuryAge = state.intro?.injuryAge ?? Infinity;
    if (!reducedMotion.matches && injuryAge < .51) {
      const turn = clamp(injuryAge / .05) * (1 - clamp((injuryAge - .05) / .46));
      camera.yaw += .265 * turn;
      camera.pitch -= .085 * turn;
    }
    const filter = state.grayscale > 0 ? "grayscale(" + Math.round(state.grayscale * 32) / 32 + ")" : "";
    if (world.style.filter !== filter) world.style.filter = filter;
    const introTime = state.intro?.time ?? -Infinity;
    const timer = level.prologue;
    const taxiBlast = introTime >= timer.taxiCrashAt;
    const crashAge = introTime - (taxiBlast ? timer.taxiCrashAt : timer.billboardHitAt);
    if (!reducedMotion.matches && crashAge >= 0 && crashAge < .30) {
      const strength = (1-crashAge/.30)**1.62 * (taxiBlast ? 1 : .79);
      camera.yaw += Math.sin(.56+crashAge*62) * .071 * strength;
      camera.pitch += Math.cos(crashAge*74) * .044 * strength;
      camera.roll = (camera.roll ?? 0) + Math.sin(.43+crashAge*54) * .051 * strength;
    }
    const subjects = visibleSubjects(state, camera);
    streetLayer(introTime,-Infinity,camera,subjects);
    view.draw(camera, subjects, movingBoxes(state.time, state.intro), openingVisible);
    ctx.clearRect(0, 0, width, height);
    if (!reducedMotion.matches) window.ChumaDefeat.paintHitGlitch(ctx,world,injuryAge);
    const target = subjects.find(subject => subject.primary);
    const focus = target ?? (state.intro ? null : map.targets[state.cue.index]);
    const aim = focus ? view.project(focus.x, focus.y + focus.height * .53, focus.z, camera) : null;
    const prompt = state.intro?.prompt;
    const liftStatus = state.intro?.liftStatus;
    const hintAction = { lift: "Открыть лифт", key: "Взять ключ", pistol: "Взять пистолет" }[prompt];
    const seam = map.foyer.liftSeam;
    const hintAnchor = prompt === "neighbor" && target
      ? view.project(target.x, target.y + target.height * .92, target.z, camera)
      : prompt === "lift" || liftStatus ? view.project(seam.x, seam.y + .28, seam.z, camera) : aim;
    const showHint = stage.dataset.state === "running" && ((prompt && hintAnchor) || liftStatus);
    if (tapHint.hidden !== !showHint) tapHint.hidden = !showHint;
    if (showHint) {
      const control = coarsePointer.matches ? "Тап" : "Tab";
      const label = liftStatus === "closed" ? "Закрыто" : liftStatus === "open" ? "Открыто"
        : liftStatus === "trying" ? "Тянем…" : hintAction ? hintAction + " · " + control : control;
      if (tapLabel.textContent !== label) tapLabel.textContent = label;
      tapHint.dataset.status = liftStatus ?? "";
      delete tapHint.dataset.window;
      tapHint.dataset.action = hintAction ? prompt : "";
      if (hintAnchor) {
        const margin = hintAction ? .32 : .18;
        const x = Math.max(margin, Math.min(1 - margin, hintAnchor.x / width));
        const y = Math.max(.13, Math.min(.75, (hintAnchor.y - (hintAction ? 28 : 20)) / height));
        tapHint.style.left = Math.round(1000 * x) / 10 + "%";
        tapHint.style.top = Math.round(1000 * y) / 10 + "%";
      }
    }
    if (openingVisible) {
      const apartmentAge = state.time - run.timeline[4].start;
      const liftFade = state.intro ? clamp(1 - (timer.landAt - introTime) / .12) : clamp(1 - apartmentAge / .08);
      if (liftFade > 0) {
        ctx.fillStyle = "rgba(8,9,10," + liftFade + ")";
        ctx.fillRect(0, 0, width, height);
      }
      opening.drawWeapon(ctx, state, aim, camera, reducedMotion.matches, map);
      opening.drawHud(ctx, state, aim, art.portrait(state.hero));
      return;
    }
    const weaponShade = camera.zone === "Кинотеатр" ? .88 : camera.zone === "Вентиляция" ? .94 : 1;
    const bore = art.paintHands(ctx, { ...state, motion: camera.motion, weaponShade, aim });
    paintProjectile(state, aim, bore);
    paintTarget(target, state, camera);
    art.paintHud(ctx, state);
    if (state.cue.index === 12) {
      const hit = run.state.outcomes[12]?.hit;
      ctx.fillStyle = "#242124";
      ctx.fillRect(128, 16, 128, 15);
      ctx.strokeStyle = "#747273";
      ctx.strokeRect(128.5, 16.5, 127, 14);
      ctx.fillStyle = "#d43126";
      for (let i = 0; i < (hit ? 1 : 7); i++) ctx.fillRect(132 + i * 17, 20, 15, 8);
    }
    paintMap(camera);
  }

  function songTime() {
    const sample = track.currentTime;
    const interpolated = clock.read(sample, performance.now() / 1000, track.playbackRate, !track.paused && !track.seeking && !waiting);
    if (perfect) return interpolated;
    const sampleStory = music.toStory(sample);
    const predictedStory = music.toStory(interpolated);
    const sampleCue = level.cueAt(run.timeline, sampleStory);
    const predictedCue = level.cueAt(run.timeline, predictedStory);
    if (sampleCue !== predictedCue || run.promptAt(sampleStory) !== run.promptAt(predictedStory)) return sample;
    const boundary = sampleCue.close;
    if (boundary !== null && (sampleStory < boundary) !== (predictedStory < boundary)) return sample;
    return predictedStory < run.timeline.at(-1).end ? interpolated : sample;
  }

  function routeTime() {
    return perfect?.snapshot().time ?? run.state.time;
  }

  function waitingForAction() {
    return perfect ? perfect.snapshot().held : run.waitingForKey();
  }

  function preloadGetaway() {
    const frame = document.createElement("iframe");
    frame.className = dungeon.className;
    frame.id = "getaway-campaign";
    frame.title = "Уровень 4 — Белых стен";
    frame.allow = dungeon.allow;
    frame.hidden = true;
    let launch;
    const start = new Promise(resolve => { launch = resolve; });
    const { mode, context, trackSource, telemetry, flow } = dungeon.campaign;
    frame.campaign = { mode, context, trackSource, telemetry, flow, track, start };
    frame.src = "level4/index.html?v=pixel-controls";
    dungeon.after(frame);
    return () => {
      frame.hidden = false;
      dungeon.remove();
      frame.focus({ preventScroll: true });
      launch();
    };
  }

  function startDungeonInterlude() {
    setStatus("interlude");
    trackEvents.abort();
    tapeStop.cancel();
    for (const channel of trackCues) channel.pause();
    track.playbackRate = 1;
    track.src = new URL("assets/opening-scene.mp3", location.href);
    let launchDungeon;
    const start = new Promise(resolve => { launchDungeon = resolve; });
    dungeon.campaign = {
      mode: interactive ? "play" : "watch", start, track,
      context: mixer?.context ?? campaignFrame?.campaignAudio, trackSource: mixer?.trackSource,
      telemetry: (kind, data) => campaignFrame?.campaignTelemetry?.(kind, data),
      flow: campaignFlow,
      preloadGetaway,
    };
    dungeon.src = "level3/index.html?v=pixel-controls";
    cutscene.hidden = false;
    skipInterlude.focus({ preventScroll: true });
    interlude.start(() => {
      setStatus("dungeon");
      dungeon.hidden = false;
      cutscene.hidden = true;
      dungeon.focus({ preventScroll: true });
      launchDungeon();
    });
  }

  function finish() {
    if (stage.dataset.state === "interlude" || stage.dataset.state === "dungeon") return;
    stopTrigger();
    stopReloadClock();
    cancelAnimationFrame(animation);
    flightAudio.disable();
    streetAudio.pause();
    const failed=perfect?.snapshot();
    if (failed?.failed) {
      if (!defeat) startDefeat(failed);
      return;
    }
    track.pause();
    if (!perfect) run.advance(openingPreview ? level.openingDuration : run.timeline.at(-1).end);
    else if (track.ended && previewPhases.at(-1).id==="S10") perfect.advance(previewPhases.at(-1).end);
    soundEvents();
    paint();
    const result=perfect?.snapshot();
    const finalCue=result?.id;
    if (campaignFrame && interactive && finalCue === "S10" && (result.complete || track.ended) && !result.failed) {
      if (result.complete) recordAttempt("complete");
      campaignEvent("stage2_clear");
      campaignFinished = true;
    }
    const stageTitle={L07:"Лифт пройден",F04E:"Лестница открыта",F06C:"Шестой этаж",A601G:"На кухне",B11:"Эстафета у Кобы",S10:"Уровень пройден"};
    document.querySelector("#result").textContent = openingPreview ? "Подъезд пройден"
      : stageTitle[finalCue] ?? (run.state.result === "victory" ? "Пир окончен" : "Фрагмент пройден");
    document.querySelector("#score").textContent = "SCORE " + scoreText(result ?? run.state);
    if(performanceLog?.frames.length) {
      const report=values=>{
        if (!values.length) return null;
        const sorted=values.slice().sort((a,b)=>a-b);
        const p95=sorted[Math.floor((sorted.length-1)*.95)];
        return {count:sorted.length,mean:values.reduce((sum,n)=>sum+n,0)/values.length,p95,max:sorted.at(-1)};
      };
      const byCue=Object.fromEntries(Array.from(performanceLog.scenes,([cue,stats])=>
        [cue,{interval:report(stats.frames),render:report(stats.render)}]));
      stage.dataset.frameStats=JSON.stringify({interval:report(performanceLog.frames),render:report(performanceLog.render),
        slowest:performanceLog.slow,byCue});
    }
    if (!openingPreview && !inspectPhase && result?.complete && finalCue === "S10") {
      startDungeonInterlude();
    } else {
      setStatus("result");
      replay.focus({ preventScroll: true });
    }
  }

  function startDefeat(result) {
    recordAttempt("failed");
    let previous=performance.now();
    defeat={hero:result.hero,checkpoint:result.kobaCheckpoint,age:0};
    setStatus("dying");
    soundEvents();
    campaignEvent("stage2_death");
    tapeStop.play();
    paint();
    const {landAt,bloodAt,end}=defeat.motion;
    function fall(now) {
      if (stage.dataset.state!=="dying") return;
      const elapsed=Math.max(0,Math.min(.09,(now-previous)/1000));
      const age=Math.min(end,defeat.age+elapsed);
      previous=now;
      if (defeat.age<bloodAt && age>=bloodAt) playCue(trackCues[sounds["blood-wash"]]);
      if (defeat.age<landAt && age>=landAt) playCue(trackCues[sounds["koba-land"]]);
      defeat.age=age;
      paint();
      if (age<end) {
        animation=requestAnimationFrame(fall);
      } else {
        setStatus("defeat");
        defeatMenu.show(scoreText(result), campaignFlow?.remaining());
      }
    }
    animation=requestAnimationFrame(fall);
  }

  function tick() {
    const start=performanceLog ? performance.now() : 0;
    const interval=performanceLog?.last ? start-performanceLog.last : 0;
    if(performanceLog) {
      if (interval) performanceLog.frames.push(interval);
      performanceLog.last=start;
    }
    const scale = run.timeline[4].start / level.prologue.landAt;
    const limit = (openingPreview ? previewEnd : previewPhases.at(-1).end) * scale;
    const time = Math.min(music.toStory(songTime()/scale)*scale,limit);
    if (!perfect) {
      const storyStart = storyPhases[0].start * scale;
      run.advance(Math.min(time, storyStart));
      if (run.state.entrancePressedAt !== null && time >= storyStart) {
        soundEvents();
        perfect = window.ChumaPerfect.create(scale, run.state.score, {interactive, tapRules:true, streetTapRules:true, shortTapRules:true});
        shotHistory = window.ChumaPerfect.create(scale);
      }
    }
    if (perfect) perfect.advance(time>=limit && !openingPreview ? limit-.0001 : time);
    if (waitingForAction()) {
      inputHold = true;
      track.pause();
      streetAudio.pause();
      // Keep the decoded position. The story is already clamped at the input gate.
    }
    const story = perfect?.snapshot();
    if (campaignStarted) campaignEvent("stage2_zone", { time:story?.musicTime ?? run.state.time, zone:story?.id ?? "prologue" });
    if (story?.failed || story?.complete || perfect && time>=limit && previewPhases.at(-1).id!=="S10") {
      finish();
      return;
    }
    soundEvents();
    paint();
    if(performanceLog) {
      const render=performance.now()-start;
      const cue=stage.dataset.cue ?? "intro";
      if (!performanceLog.scenes.has(cue)) performanceLog.scenes.set(cue,{frames:[],render:[]});
      const stats=performanceLog.scenes.get(cue);
      if (interval) stats.frames.push(interval);
      stats.render.push(render);
      performanceLog.render.push(render);
      if(!performanceLog.slow || render>performanceLog.slow.duration) {
        performanceLog.slow={duration:render,cue,time:track.currentTime};
      }
    }
    if (!inputHold && !track.ended && stage.dataset.state === "running") animation = requestAnimationFrame(tick);
  }

  async function begin({continueRun=false, automatic=false}={}) {
    if (starting) return;
    starting = true;
    const previousState=stage.dataset.state;
    const restart = previousState !== "paused";
    try {
      error.hidden = true;
      loadingError.hidden = true;
      setGameVolume(pauseControls.volume);
      if (!restart && inputHold) {
        setStatus("running");
        startReloadClock();
        overlay.focus({preventScroll:true});
        paint();
        return;
      }
      if (restart) {
        scoreActions = [];
        attemptRecorded = false;
        scoreStart = 0;
        inputHold = false;
        const checkpoint=continueRun && defeat?.hero==="koba" ? defeat.checkpoint : undefined;
        defeat=undefined;
        tapeStop.cancel();
        delete stage.dataset.fallAge;
        stopTrigger();
        stopReloadClock();
        for (const channel of trackCues) channel.pause();
        pendingShots.length = 0;
        lastShotFrame = -Infinity;
        lastFreeShot = 0;
        windowShattered = false;
        if(performanceLog) {
          performanceLog.frames.length=0;
          performanceLog.render.length=0;
          performanceLog.scenes.clear();
          performanceLog.slow=null;
        }
        run = level.createRun(level.duration, { autoEntrance:true, campaignScoring: true });
        if (checkpoint) {
          const scale=run.timeline[4].start/level.prologue.landAt;
          const from=music.toStory(music.handover)*scale;
          seedStory(from,scale,{ ...checkpoint, score: 0 });
          scoreStart = music.handover * scale;
          track.currentTime = scoreStart;
        } else if (inspectPhase && !continueRun) {
          if(previousState!=="inspect") seedInspection();
          track.currentTime = music.toMusic(inspectionTime());
        } else {
          shotEffects.reset();
          perfect=null;
          shotHistory=null;
          track.currentTime=0;
        }
      }
      resumeAudio();
      flightAudio.enable();
      const playing = track.play();
      if (restart && !automatic) viewport.enterFullscreen();
      await playing;
      if (campaignFrame && interactive && !campaignStarted) {
        campaignEvent("stage2_start");
        campaignStarted = true;
      } else if (continueRun) {
        campaignEvent("stage2_continue");
      }
      clock.reset(track.currentTime, performance.now() / 1000);
      if(performanceLog) performanceLog.last=0;
      setStatus("running");
      if (document.hidden) {
        pause();
        return;
      }
      overlay.focus({preventScroll:true});
      startReloadClock();
      animation = requestAnimationFrame(tick);
    } catch (reason) {
      streetAudio.pause();
      setStatus(restart ? (campaignFrame ? "loading" : "ready") : "paused");
      console.error(reason);
      displayError(campaignFrame ? "Не удалось запустить второй уровень. Обнови страницу."
        : "Не удалось запустить трек. Попробуй нажать «Играть» ещё раз.");
    } finally {
      starting = false;
    }
  }

  function pause() {
    if (stage.dataset.state !== "running") return;
    stopTrigger();
    stopReloadClock();
    cancelAnimationFrame(animation);
    track.pause();
    streetAudio.pause();
    for (const channel of trackCues) channel.pause();
    setStatus("paused");
    pauseControls.pause.focus({ preventScroll: true });
  }

  function act(repeat = false, reloadRequested = false) {
    if (stage.dataset.state !== "running" || (perfect && !interactive)) return false;
    let time = inputHold ? routeTime() : perfect ? Math.max(rotaryInputTime(), perfect.snapshot().time)
      : track.currentTime < run.timeline[4].start ? track.currentTime : songTime();
    const before = perfect?.snapshot();
    if (campaignFlow && !perfect) {
      const storyStart = storyPhases[0].start * run.timeline[4].start / level.prologue.landAt;
      time = Math.min(storyStart, Math.max(time, run.state.time));
    }
    const source = perfect ?? run;
    let applied;
    if (reloadRequested) {
      if (!perfect) scoreAction(5, time);
      applied = source.reload(time);
    } else if (repeat) {
      applied = perfect?.fire(time);
    } else {
      if (!before || time >= before.time) scoreAction(before ? 1 : 0, time);
      applied = source.tap(time);
      if (!applied && perfect) {
        const s = perfect.snapshot();
        if (!s.pending) applied = s.reloadReady ? perfect.reload(time) : perfect.fire(time);
      }
    }
    if (!applied) return false;
    const after = perfect?.snapshot();
    if (after?.failed) {
      finish();
      return false;
    }
    const fired = after && (after.rounds < before.rounds || after.emptyClicks > before.emptyClicks);
    soundEvents();
    if (after?.reloading) {
      stopTrigger();
      startReloadClock();
    }
    // The running animation already paints the action on the next frame.
    if (inputHold) paint();
    if (inputHold && !waitingForAction()) {
      inputHold = false;
      clock.reset(track.currentTime, performance.now() / 1000);
      resumeAudio();
      track.play().then(() => {
        if (stage.dataset.state === "running") animation = requestAnimationFrame(tick);
      }).catch(() => {
        stopTrigger();
        stopReloadClock();
        streetAudio.pause();
        setStatus("paused");
        pauseControls.pause.focus({ preventScroll: true });
      });
    }
    return Boolean(fired);
  }

  function stopReloadClock() {
    if (reloadFrame !== null) cancelAnimationFrame(reloadFrame);
    reloadFrame = null;
  }

  function startReloadClock() {
    if (reloadFrame !== null || !perfect?.snapshot().reloading) return;
    let previous = performance.now();
    function reloadTick(now) {
      if (stage.dataset.state !== "running" || !perfect) {
        reloadFrame = null;
        return;
      }
      perfect.advanceReload((now-previous)/1000);
      previous = now;
      if (inputHold) paint();
      reloadFrame = perfect.snapshot().reloading ? requestAnimationFrame(reloadTick) : null;
    }
    reloadFrame = requestAnimationFrame(reloadTick);
  }

  function rotaryInputTime() {
    const scale=run.timeline[4].start/level.prologue.landAt;
    return music.toStory(songTime()/scale)*scale;
  }

  function startRotary(control) {
    const state = perfect?.snapshot();
    if (rotaryControl !== null || stage.dataset.state !== "running" || !state?.rotaryPrompt || state.tacticalTap) return false;
    const time = Math.max(rotaryInputTime(), perfect.snapshot().time);
    scoreAction(2, time);
    if (!perfect.setRotaryHeld(true,time)) return false;
    rotaryControl=control;
    return true;
  }

  function stopRotary(at) {
    if (rotaryControl === null) return;
    rotaryControl=null;
    if (perfect) {
      const before = perfect.snapshot().time;
      const time = Math.max(at ?? before, before);
      scoreAction(3, time);
      perfect.setRotaryHeld(false,time);
    }
  }

  function stopTrigger() {
    stopRotary();
    if (!trigger) return;
    cancelAnimationFrame(trigger.frame);
    trigger = null;
  }

  function repeatTrigger(now) {
    if (!trigger) return;
    const held = trigger;
    const s = perfect?.snapshot();
    if (stage.dataset.state !== "running" || !s?.armed || s.reloading) {
      stopTrigger();
      return;
    }
    if (now >= held.next) {
      held.next = now + (s.rounds ? repeatShotInterval : 260);
      act(true);
    } else if (inputHold) {
      paint();
    }
    if (trigger === held) held.frame = requestAnimationFrame(repeatTrigger);
  }

  function actionDown(control) {
    if (trigger || !act()) return;
    if (perfect) return;
    trigger = { control, next:performance.now()+repeatShotInterval, frame:requestAnimationFrame(repeatTrigger) };
  }

  paint();
  if (campaignFrame) stage.addEventListener("click", () => {
    if (!mixer && stage.dataset.state==="running") resumeAudio();
  });
  launch.addEventListener("click", () => { interactive=!openingPreview && !inspectPhase; begin(); });
  watch.addEventListener("click", () => { interactive=false; begin(); });
  pauseControls.pause.addEventListener("click", () => {
    if (stage.dataset.state === "paused") void begin();
    else pause();
  });
  replay.addEventListener("click", begin);
  tapHint.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0) return;
    const mode=tapHint.dataset.window;
    if (mode!=="tap" && mode!=="hold") return;
    event.preventDefault();
    // Keep the release on this button even if the action hides the prompt.
    if (event.isTrusted) tapHint.setPointerCapture(event.pointerId);
    if (mode==="hold") startRotary(event.pointerId);
    else act();
  });
  tapHint.addEventListener("click", event => {
    if (event.detail === 0 && tapHint.dataset.window === "tap") act();
  });
  continueButton.addEventListener("click", () => {
    if (starting || stage.dataset.state !== "defeat") return;
    if (!campaignFlow || campaignFlow.consume()) void begin({ continueRun:true });
  });
  function exitCampaign() {
    recordAttempt("exit");
    campaignEvent("stage2_exit");
    campaignFlow?.end("Итог забега");
  }
  exitButton.addEventListener("click", () => {
    if (!campaignFlow) window.top.location.assign("index.html?v=koba-branches");
    else if (campaignFlow.remaining() === 0) campaignFlow.end("Game Over");
    else exitCampaign();
  });
  for (const link of stage.querySelectorAll('a[target="_top"]')) {
    link.addEventListener("click", event => {
      if (!campaignFlow) return;
      event.preventDefault();
      exitCampaign();
    });
  }
  overlay.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0) return;
    if (stage.dataset.state === "running") event.preventDefault();
    if (startRotary(event.pointerId)) {
      if (event.isTrusted) overlay.setPointerCapture(event.pointerId);
      return;
    }
    actionDown(event.pointerId);
  });
  function canTapStoryOrReload() {
    const s = perfect.snapshot();
    return interactive && s.pending;
  }

  document.addEventListener("keydown", event => {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    if (stage.dataset.state === "interlude") {
      if (event.code === "Escape" || event.code === "Space") {
        event.preventDefault();
        interlude.skip();
      }
      return;
    }
    if (stage.dataset.state === "defeat") return;
    const usingToolbar = event.target.closest?.(".game-pause-controls");
    if (!usingToolbar && (event.code==="Space" || event.code==="Enter") && startRotary(event.code)) {
      event.preventDefault();
    } else if (event.code === "Escape" && ["running", "paused"].includes(stage.dataset.state)) {
      event.preventDefault();
      if (stage.dataset.state === "paused") void begin();
      else pause();
    } else if (event.code === "Tab" && !event.shiftKey && !usingToolbar && stage.dataset.state === "running" &&
        (perfect ? canTapStoryOrReload() : run.promptAt(inputHold ? routeTime() : track.currentTime))) {
      event.preventDefault();
      actionDown(event.code);
    } else if (event.code === "Space" && stage.dataset.state === "running" && !event.target.closest?.("button, a")) {
      event.preventDefault();
      if (perfect || run.promptAt(track.currentTime) !== "intercom") actionDown(event.code);
    } else if (event.code === "KeyR" && stage.dataset.state === "running") {
      event.preventDefault();
      act(false,true);
    }
  });
  for (const type of ["pointerup","pointercancel","lostpointercapture"]) {
    document.addEventListener(type, event => {
      if (rotaryControl===event.pointerId) stopRotary(rotaryInputTime());
      if (trigger?.control === event.pointerId) stopTrigger();
    });
  }
  document.addEventListener("keyup", event => {
    if (rotaryControl===event.code) stopRotary(rotaryInputTime());
    if (trigger?.control === event.code) stopTrigger();
  });
  window.addEventListener("blur",stopTrigger);
  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
  function inspectionTime() {
    const fraction = Math.min(.999, Math.max(0,Number(search.get("at") ?? .5) || 0));
    return inspectPhase.start+(inspectPhase.end-inspectPhase.start)*fraction;
  }

  function seedStory(at,scale=1,checkpoint) {
    shotEffects.reset();
    perfect = window.ChumaPerfect.create(scale,0,{interactive,checkpoint,tapRules:true,streetTapRules:true, shortTapRules:true});
    shotHistory = window.ChumaPerfect.create(scale);
    perfect.advance(at,{assist:interactive});
    for (const event of perfect.takeEvents()) {
      if (event.type==="shoot" && !["rocket","rifle"].includes(event.weapon)
        || event.type==="door603-impact" || event.type==="shotgun-threat") {
        recordShot({...event,markOnly:true});
      }
    }
  }

  function seedInspection() {
    seedStory(inspectionTime());
  }
  function reviewFrame(picture=document.createElement("canvas")) {
    paint();
    if (picture.width!==width) picture.width=width;
    if (picture.height!==height) picture.height=height;
    const copy=picture.getContext("2d");
    copy.drawImage(world,0,0);
    copy.drawImage(overlay,0,0);
    return picture;
  }

  function showInspection() {
    seedInspection();
    setStatus("inspect");
    const picker = document.createElement("select");
    picker.setAttribute("aria-label","Сцена");
    picker.style.cssText = "position:absolute;top:8px;left:8px;z-index:5;opacity:.38";
    for (const {id} of previewPhases) picker.add(new Option(id,id,id===inspectPhase.id,id===inspectPhase.id));
    picker.addEventListener("change",() => {
      search.set("chumaScene",picker.value);
      location.search = search.toString();
    });
    const show = document.createElement("button");
    show.textContent = "▶";
    show.setAttribute("aria-label","Играть с этого места");
    show.style.cssText = "position:absolute;top:8px;right:8px;z-index:5;opacity:.38";
    const capture = document.createElement("button");
    capture.textContent = "PNG";
    capture.setAttribute("aria-label","Сохранить игровой кадр");
    capture.style.cssText = "position:absolute;top:8px;right:44px;z-index:5;opacity:.38";
    capture.addEventListener("click",() => {
      const link=document.createElement("a");
      link.href=reviewFrame().toDataURL("image/png");
      link.download="chuma-" + inspectPhase.id + ".png";
      link.click();
    });
    show.addEventListener("click",() => {
      picker.remove();
      show.remove();
      capture.remove();
      begin();
    });
    stage.append(picker,capture,show);
  }
  function prepareMedia() {
    track.preload = "auto";
    if (track.srcObject) track.srcObject = null;
    track.src = new URL(localTrack.dataset.src, location.href);
    tapeStop = window.GameTapeStop.create(track, { reverseSource: "assets/chuma-track-reverse.wav" });
    flightAudio = window.ChumaFlightAudio.create(track, flightCues);
    const listeners = { signal: trackEvents.signal };
    track.addEventListener("waiting", () => { waiting = true; }, listeners);
    track.addEventListener("playing", () => { waiting = false; }, listeners);
    track.addEventListener("ended", finish, listeners);
    const startupCues = inspectPhase ? trackCues : [...openingCues];
    return Promise.all([
      streetAudio.prepare({ openingOnly: !inspectPhase }),
      ...startupCues.map(sound => window.GameAssets.loadAudio(sound)),
    ]);
  }

  // An older campaign page may load this frame before releasing the first level's audio.
  const campaignMedia = campaignFrame?.campaignMedia;
  const graphics = {
    "chuma-art": art.ready,
    "chuma-opening": opening.ready,
    "chuma-street": street.ready,
    "chuma-chapter-boss": window.ChumaChapterBoss.ready,
    "chuma-koba-street": window.ChumaKobaStreet.ready,
    "chuma-koba-tunnels": window.ChumaKobaTunnels.ready,
    "chuma-koba-flight": window.ChumaKobaFlight.ready,
    "chuma-audio": campaignMedia ? campaignMedia.then(prepareMedia) : prepareMedia(),
  };
  levelLoad.run(Object.entries(graphics).map(([moduleName, ready]) => async () => {
    try { await ready; }
    catch (reason) { throw new Error(`${moduleName}: ${reason?.message ?? reason}`, { cause: reason }); }
  }), () => {
    window.ChumaKobaStreet.prepare(view);
    window.ChumaKobaFlight.prepare(view,opening.storySprites(),art);
    if (inspectPhase) showInspection();
    else if (!campaignFrame) setStatus("ready");
    paint();
    launch.disabled = false;
    watch.disabled = false;
  }).then(async () => {
    stopProgress();
    loadingStatus.textContent = "Загрузка уровня…";
    if (!inspectPhase) {
      for (const sound of trackCues) {
        if (!openingCues.has(sound)) void window.GameAssets.loadAudio(sound).catch(() => {});
      }
    }
    if (!campaignFrame) return;
    try {
      await campaignFrame.campaignStart;
      interactive=true;
      await begin({automatic:true});
    } catch (reason) {
      console.error("Could not start Chuma in the campaign", reason);
      displayError("Не удалось запустить второй уровень. Обнови страницу.");
    }
  }, reason => {
    stopProgress();
    console.error("Could not prepare Chuma graphics", reason);
    displayError("Не удалось загрузить файлы второго уровня. Обнови страницу.");
  });
})();
