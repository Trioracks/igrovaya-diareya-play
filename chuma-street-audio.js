(function (root) {
  "use strict";

  const clips = {
    fire: { file: "chuma-taxi-fire.wav", envelope: "fade", volume: .51, range: 8, damping: .085 },
    truck: { file: "siren-firetruck.wav", envelope: "siren", volume: .47, range: 14, damping: .042, trimLoop: true },
    drone: { file: "village-hoop-drop.wav", envelope: "flight", volume: .46, range: 18, damping: .022, trimLoop: true },
    rotor: { file: "chuma-helicopter.wav", envelope: "flight", volume: .86, range: 16, damping: .11, trimLoop: true },
  };
  const glass = { envelope: "strike", volume: .52, range: 6 };
  const clamp = value => Math.max(0, Math.min(1, value));
  const assetUrl = clip => "assets/" + clip.file;

  function mixAt(clip, camera, point, indoors) {
    if (!point) return { gain: 0, pan: 0, cutoff: 5600 };
    const x = point.x - camera.x;
    const y = point.y - camera.y;
    const z = point.z - camera.z;
    const yaw = camera.yaw || 0;
    const distance = Math.hypot(x, y, z);
    const falloff = 1 / (1 + (distance / clip.range) ** 2);
    const right = x * Math.cos(yaw) - z * Math.sin(yaw);
    const side = right / Math.max(1, Math.hypot(x, z));
    return {
      gain: clip.volume * clamp(point[clip.envelope] || 0) * falloff * (1 - .76 * indoors),
      pan: side * .88,
      cutoff: 850 + (650 + 4100 * falloff) * (1 - indoors),
    };
  }

  function activeToneLoop(context, input) {
    // Keep the active part in mono and crossfade the seam for spatial playback.
    const start = Math.floor(input.length * .12);
    const end = Math.floor(input.length * .88);
    const overlap = Math.min(Math.floor(input.sampleRate * .025), Math.floor((end - start) / 4));
    const length = end - start - overlap;
    if (length <= 0) return input;
    const output = context.createBuffer(1, length, input.sampleRate);
    const channels = Array.from({ length: input.numberOfChannels }, (_, i) => input.getChannelData(i));
    const mono = index => channels.reduce((sum, channel) => sum + channel[index], 0) / channels.length;
    const samples = output.getChannelData(0);
    for (let i = 0; i < length; i++) samples[i] = mono(start + i);
    for (let i = 0; i < overlap; i++) {
      const blend = i / overlap;
      samples[i] = mono(end - overlap + i) * (1 - blend) + samples[i] * blend;
    }
    return output;
  }

  function glassBurst(context) {
    const rate = context.sampleRate;
    const buffer = context.createBuffer(1, Math.ceil(rate * .22), rate);
    const samples = buffer.getChannelData(0);
    const pieces = [[.009, 3270, .13], [.027, 2095, .15], [.054, 3820, .105], [.082, 2710, .08], [.115, 3114, .055]];
    let seed = 13471, previousNoise = 0;
    for (let i = 0; i < samples.length; i++) {
      const time = i / rate;
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const noise = seed / 2147483648 - 1;
      let sample = (noise - previousNoise) * .28 * Math.min(1, time * 3500) * Math.exp(-75 * time);
      previousNoise = noise;
      for (const [offset, frequency, volume] of pieces) {
        const age = time - offset;
        if (age >= 0) sample += volume * Math.sin(2 * Math.PI * frequency * age) * Math.exp(-90 * age);
      }
      samples[i] = sample;
    }
    return buffer;
  }

  function smooth(parameter, target, time, damping) {
    parameter.cancelScheduledValues(time);
    parameter.setTargetAtTime(target, time, damping);
  }

  function create(gameVolume = () => 1) {
    const voices = Object.entries(clips).map(([name, clip]) => ({ name, clip }));
    let context, output, shared, filePlayback, glassBuffer, glassSource, active = false;

    function startFilePlayback() {
      if (!root.Audio) return;
      for (const voice of voices) {
        if (!voice.media) {
          const media = new root.Audio(assetUrl(voice.clip));
          media.loop = true;
          if (voice.name === "drone") media.preservesPitch = false;
          media.volume = 0;
          if (media.volume !== 0) continue;
          voice.media = media;
        }
        voice.media.muted = gameVolume() === 0;
        voice.media.play().catch(() => {});
      }
    }

    async function loadVoice(voice, decoder) {
      const response = await root.fetch(assetUrl(voice.clip));
      if (!response.ok) throw new Error("Unable to load " + voice.clip.file);
      const decoded = await decoder.decodeAudioData(await response.arrayBuffer());
      voice.buffer = voice.clip.trimLoop ? activeToneLoop(decoder, decoded) : decoded;
    }

    async function prepare({ openingOnly = false } = {}) {
      if (root.location.protocol === "file:") return;
      const OfflineContext = root.OfflineAudioContext || root.webkitOfflineAudioContext;
      if (!OfflineContext) return;
      const decoder = new OfflineContext(1, 1, 44100);
      const required = openingOnly ? voices.filter(voice => voice.name !== "rotor") : voices;
      await Promise.all(required.map(voice => loadVoice(voice, decoder)));
    }

    function buildGraph(voice) {
      voice.filter = context.createBiquadFilter();
      voice.filter.type = "lowpass";
      voice.filter.Q.value = .45;
      voice.gain = context.createGain();
      voice.gain.gain.value = 0;
      if (context.createStereoPanner) {
        voice.pan = context.createStereoPanner();
        voice.filter.connect(voice.pan).connect(voice.gain);
      } else {
        voice.filter.connect(voice.gain);
      }
      voice.gain.connect(output);
    }

    function resume(mixer) {
      active = true;
      if (!context && !filePlayback) {
        const AudioContext = root.AudioContext || root.webkitAudioContext;
        try {
          shared = Boolean(mixer);
          context = mixer?.context ?? (AudioContext ? new AudioContext() : null);
          output = mixer?.input;
          if (!shared && context) {
            output = context.createGain();
            output.gain.value = gameVolume();
            output.connect(context.destination);
          }
        } catch { /* Audio is optional when no output device is available. */ }
        filePlayback = !context || root.location?.protocol === "file:";
        if (!filePlayback) for (const voice of voices) buildGraph(voice);
      }
      // The game calls resume directly from its launch and unpause gestures.
      context?.resume()?.catch(() => {});
      if (filePlayback) {
        startFilePlayback();
        return;
      }
      for (const voice of voices) {
        if (!voice.buffer && !voice.loading) {
          voice.loading = loadVoice(voice, context).catch(() => {}).finally(() => { voice.loading = null; });
        }
      }
    }

    function pause() {
      active = false;
      for (const voice of voices) {
        if (voice.media) {
          voice.media.pause();
          voice.media.volume = 0;
        }
        if (voice.source) {
          voice.source.stop();
          voice.source.disconnect();
          voice.source = null;
        }
        voice.previous = null;
        if (voice.gain) {
          voice.gain.gain.cancelScheduledValues(0);
          voice.gain.gain.value = 0;
        }
      }
      const source = glassSource;
      glassSource = null;
      source?.stop();
      if (!shared) context?.suspend()?.catch(() => {});
    }

    function setVolume(volume) {
      if (!shared && output) output.gain.value = volume;
      for (const voice of voices) {
        if (voice.media) voice.media.muted = volume === 0;
      }
    }

    function shatter(camera, point) {
      if (!active || !context || !camera || !point || glassSource) return;
      const mix = mixAt(glass, camera, { ...point, strike: 1 }, 0);
      glassBuffer ??= glassBurst(context);
      const source = context.createBufferSource();
      const volume = context.createGain();
      const pan = context.createStereoPanner?.();
      source.buffer = glassBuffer;
      volume.gain.value = mix.gain;
      source.connect(volume);
      if (pan) {
        pan.pan.value = mix.pan;
        volume.connect(pan).connect(output);
      } else {
        volume.connect(output);
      }
      glassSource = source;
      source.onended = () => {
        source.disconnect();
        volume.disconnect();
        pan?.disconnect();
        if (glassSource === source) glassSource = null;
      };
      source.start();
    }

    function update(camera, street, indoors = false) {
      if (!active || !camera) return;
      const occlusion = clamp(Number(indoors) || 0);
      for (const voice of voices) {
        const point = street?.[voice.name];
        const mix = mixAt(voice.clip, camera, point, occlusion);
        const pitch = voice.name === "drone" && point ? .72 + .48 * point.flight : undefined;
        if (voice.media) {
          voice.media.volume += (mix.gain * gameVolume() - voice.media.volume) * .32;
          if (pitch !== undefined) voice.media.playbackRate = pitch;
          continue;
        }
        if (!voice.buffer) continue;
        if (!voice.source) {
          if (mix.gain <= 0) continue;
          voice.source = context.createBufferSource();
          voice.source.buffer = voice.buffer;
          voice.source.loop = true;
          if (pitch !== undefined) voice.source.playbackRate.value = pitch;
          voice.source.connect(voice.filter);
          if (voice.pan) voice.pan.pan.value = mix.pan;
          voice.filter.frequency.value = mix.cutoff;
          voice.source.start();
        }
        const now = context.currentTime;
        const previous = voice.previous;
        if (mix.gain !== previous?.gain) smooth(voice.gain.gain, mix.gain, now, voice.clip.damping);
        if (pitch !== undefined) smooth(voice.source.playbackRate, pitch, now, .025);
        if (voice.pan && mix.pan !== previous?.pan) smooth(voice.pan.pan, mix.pan, now, .05);
        if (mix.cutoff !== previous?.cutoff) smooth(voice.filter.frequency, mix.cutoff, now, .06);
        voice.previous = mix;
      }
    }

    return { prepare, resume, pause, update, shatter, setVolume };
  }

  root.ChumaStreetAudio = { create };
})(globalThis);
