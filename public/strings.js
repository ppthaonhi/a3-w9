// One bank per instrument, decoded once. All positions in instruments.js use
// the recordings' original frame rate, independent of the device audio rate.
const audio = new AudioContext({ latencyHint: "interactive" });
const master = audio.createGain();
master.connect(audio.destination);
const instruments = new Map();
const pendingBanks = new Map();
const recordingRate = 44100;
async function decodeBank(name) {
  const response = await fetch(farmHost.asset(name + ".mp3"), {
    signal: AbortSignal.timeout(18000),
  });
  if (!response.ok) throw new Error("Missing recording: " + name);
  const ctx = new OfflineAudioContext(1, 1, recordingRate);
  const bank = await ctx.decodeAudioData(await response.arrayBuffer());
  const pcm = bank.getChannelData(0);
  const last = banks[name].at(-1);
  const expected = last[2] + last[3] + 3528;
  if (bank.length < expected - 3528) throw new Error("Incomplete sample bank");
  // Some decoders retain the MP3 encoder's delay instead of trimming it.
  const padding = bank.length - expected > 1104 ? 1105 : 0;
  const notes = banks[name].map(
    ([key, variant, index, count, cents, loopIn, loopOut]) => {
      const buffer = ctx.createBuffer(1, count, recordingRate);
      buffer.copyToChannel(
        pcm.subarray(index + padding, index + padding + count),
        0,
      );
      return {
        key,
        variant,
        buffer,
        cents,
        start: loopIn / recordingRate,
        end: loopOut / recordingRate,
      };
    },
  );
  instruments.set(name, notes);
}
// Loading may finish before the optional analytics script has initialized.
const bankMeasurements = [];
function bankMeasurement(name, ms) {
  if (globalThis.farmUsage) globalThis.farmUsage.measure(name, ms);
  else bankMeasurements.push([name, ms]);
}
function loadBank(name) {
  if (!pendingBanks.has(name)) {
    const started = Date.now();
    const promise = decodeBank(name)
      .then(() => {
        bankMeasurement(name, Date.now() - started);
      })
      .catch((err) => {
        bankMeasurement("audioFail");
        console.warn(err);
        pendingBanks.delete(name);
        return false;
      });
    pendingBanks.set(name, promise);
  }
  return pendingBanks.get(name);
}
function preloadStrings() {
  return Promise.all(["nylon", "bass"].map(loadBank)).then(
    () => instruments.size === 2,
  );
}
const banksReady = preloadStrings();
function whenReady(name, play) {
  if (instruments.has(name)) return play();
  const loaded = busySheep(tr("Tuning the strings…", "Đang lên dây đàn…"));
  loadBank(name).then(() => {
    loaded();
    if (instruments.has(name)) play();
    else
      toast(
        tr(
          "Audio could not load. Tap again to retry.",
          "Chưa tải được âm thanh. Hãy chạm lại.",
        ),
      );
  });
}
function volume() {
  prefs.muted = muted;
  prefs.vol = vol;
  applyPrefs();
  master.gain.setTargetAtTime(muted ? 0 : vol, audio.currentTime, 0.012);
}
document.addEventListener("pointerdown", () => audio.resume(), {
  capture: true,
});

function nearest(name, midi, variant = "normal") {
  let best,
    distance = Infinity;
  for (const item of instruments.get(name)) {
    if (item.variant !== variant) continue;
    const d = Math.abs(midi - item.key);
    if (d < distance) {
      best = item;
      distance = d;
    }
  }
  return best;
}
function sampleRateFor(item, midi, cents = 0) {
  return 2 ** ((midi - item.key + (cents - item.cents) / 100) / 12);
}
function gain(ctx, out, value) {
  const node = ctx.createGain();
  node.gain.value = value;
  node.connect(out);
  return node;
}

// Direct sound plus quiet, slightly different early reflections in each ear.
function stringMix(ctx, out) {
  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -12;
  compressor.knee.value = 9;
  compressor.ratio.value = 3.2;
  compressor.attack.value = 0.004;
  compressor.release.value = 0.16;
  compressor.connect(out);
  const guitar = gain(ctx, compressor, 1);
  const bass = gain(ctx, compressor, 1);
  const room = ctx.createConvolver();
  const ir = ctx.createBuffer(
    2,
    Math.ceil(ctx.sampleRate * 0.48),
    ctx.sampleRate,
  );
  let seed = 3471;
  for (let ch = 0; ch < 2; ch++) {
    const data = ir.getChannelData(ch);
    for (const [ms, amp] of [
      [11, 0.057],
      [21, 0.043],
      [33, 0.03],
      [46, 0.022],
    ])
      data[Math.floor((ctx.sampleRate * (ms + ch * 3)) / 1000)] = amp;
    let low = 0;
    for (let j = Math.floor(0.016 * ctx.sampleRate); j < data.length; j++) {
      seed = (seed * 16807) % 2147483647;
      low = 0.68 * low + 0.32 * (seed / 1073741824 - 1);
      data[j] += low * 0.01 * Math.exp(-j / (ctx.sampleRate * 0.076));
    }
  }
  room.normalize = false;
  room.buffer = ir;
  guitar.connect(room);
  room.connect(compressor);
  return { guitar, bass };
}
const live = stringMix(audio, master);

// This also catches individual finger strokes inside a strum or picking pattern.
// Log the expression too, so the guitar stem retains slides and vibrato.
const guitarLogs = new WeakMap();
function pluckGuitar(
  ctx,
  out,
  midi,
  string,
  time,
  velocity,
  duration,
  cents = 0,
  touch,
) {
  guitarLogs
    .get(out)
    ?.push([midi, string, time, velocity, duration, cents, touch]);
  const sample = nearest("nylon", midi);
  const src = ctx.createBufferSource();
  src.buffer = sample.buffer;
  const rate = sampleRateFor(sample, midi, cents);
  src.playbackRate.value = rate;
  const length = Math.min(duration, sample.buffer.duration / rate);
  if (touch?.slide) {
    src.detune.setValueAtTime(touch.slide, time);
    src.detune.linearRampToValueAtTime(
      0,
      time + Math.min(length * 0.28, touch.legato ? 0.04 : 0.074),
    );
  }
  if (touch?.vibrato && length > 0.37) {
    // A light fretting movement grows after the attack, about 4.7 Hz.
    const depth = touch.vibrato;
    src.detune.setValueAtTime(0, time + 0.2);
    for (let t = 0.253, phase = 1; t < length; t += 0.053, phase++) {
      src.detune.linearRampToValueAtTime(
        Math.sin((phase * Math.PI) / 2) * depth * Math.min(1, (t - 0.2) * 4),
        time + t,
      );
    }
  }
  const level = ctx.createGain();
  const pan = ctx.createStereoPanner();
  pan.pan.value = (string - 2.5) * 0.065;
  const tone = ctx.createBiquadFilter();
  tone.type = "lowpass";
  tone.frequency.value = 1700 + (touch?.legato ? 5000 : 8400) * velocity;
  tone.Q.value = -4;
  src.connect(tone).connect(level).connect(pan).connect(out);
  // Preserve the recorded attack and natural decay. Dampen only at note-off.
  const v = velocity * 0.59;
  level.gain.setValueAtTime(0, time);
  level.gain.linearRampToValueAtTime(
    v,
    time + (touch?.legato ? 0.011 : 0.0018),
  );
  level.gain.setValueAtTime(v, time + length - Math.min(0.13, length * 0.34));
  level.gain.linearRampToValueAtTime(0, time + length);
  src.start(time);
  src.stop(time + length + 0.004);
  return src;
}
function brush(
  ctx,
  out,
  shape,
  time,
  power,
  len,
  up = false,
  variation = Math.random,
) {
  const strings = up ? shape.slice(-4).reverse() : shape;
  let at = time;
  for (const [j, n] of strings.entries()) {
    if (j > 0)
      at +=
        ((up ? 0.011 : 0.015) + variation() * 0.01) *
        (j === 1 && !up ? 1.5 : 1);
    const accent = j === 0 ? 1.06 : j === strings.length - 1 ? 0.93 : 0.79;
    pluckGuitar(
      ctx,
      out,
      n.midi,
      n.string,
      at,
      power *
        Math.sqrt(5 / strings.length) *
        accent *
        (0.95 + variation() * 0.1),
      len,
      variation() * 3 - 1.5,
    );
  }
}
function chord(i) {
  audio.resume();
  whenReady("nylon", () =>
    brush(audio, live.guitar, liveShape(i), audio.currentTime, 0.43, 1.35),
  );
}
function holdChord(i) {
  audio.resume();
  const bus = gain(audio, live.guitar, 1);
  const step =
    [0.3, 0.218, 0.345, 0.205, 0.257, 0.235, 0.188, 0.28][i % 8] *
    [1, 0.94, 1.08][Math.floor(i / 8)];
  let timer,
    stopped = false,
    next;
  function play() {
    if (stopped) return;
    next = Math.max(next || 0, audio.currentTime + 0.005);
    const playStyle = s.guitarStyle ?? "flock";
    guitarBar(
      audio,
      bus,
      { x: i, shape: liveShape(i) },
      playStyle,
      next,
      8 * step,
    );
    next += step * 8;
    timer = setTimeout(
      play,
      Math.max(25, (next - audio.currentTime - 0.065) * 1000),
    );
  }
  whenReady("nylon", play);
  return () => {
    stopped = true;
    clearTimeout(timer);
    bus.gain.setTargetAtTime(0, audio.currentTime + 0.048, 0.061);
    setTimeout(() => bus.disconnect(), 540);
  };
}

const bassNotes = [28, 33, 38, 43];
function bendInterval(bend) {
  return bend * (bend > 0 ? 19 : 8);
}
function bassVoice(ctx, out, midi, start, variant, power) {
  const sample = nearest("bass", midi, variant);
  const src = ctx.createBufferSource(),
    level = ctx.createGain();
  const base = sampleRateFor(sample, midi);
  src.buffer = sample.buffer;
  src.playbackRate.setValueAtTime(base, start);
  // The matching endpoints are in the sustained part of the string,
  // so long holds never repeat the finger attack.
  src.loop = true;
  src.loopStart = sample.start;
  src.loopEnd = sample.end;
  const warmth = ctx.createBiquadFilter();
  warmth.type = "lowpass";
  warmth.frequency.value = 4300;
  warmth.Q.value = -4;
  src.connect(warmth).connect(level).connect(out);
  level.gain.setValueAtTime(0, start);
  level.gain.linearRampToValueAtTime(power, start + 0.002);
  src.start(start);
  return {
    tune(bend, time) {
      const semitones = bendInterval(bend);
      src.playbackRate.setTargetAtTime(
        base * 2 ** (semitones / 12),
        time,
        0.021,
      );
      warmth.frequency.setTargetAtTime(
        4300 - 1700 * Math.abs(bend),
        time,
        0.034,
      );
    },
    release(time) {
      const end = Math.max(time, start + 0.09);
      level.gain.setTargetAtTime(0, end, 0.032);
      src.stop(end + 0.21);
      const rel = nearest("bass", midi, "rel");
      const noise = ctx.createBufferSource();
      noise.buffer = rel.buffer;
      noise.connect(gain(ctx, out, power * 0.105));
      noise.start(end + 0.009);
    },
  };
}
const strokes = [0, 0, 0, 0];
function playBass(i) {
  audio.resume();
  let voice,
    closed = false,
    last = 0;
  whenReady("bass", () => {
    if (closed) return;
    voice = bassVoice(
      audio,
      live.bass,
      bassNotes[i] + liveOctave(),
      audio.currentTime,
      strokes[i]++ % 2 ? "alt" : "normal",
      0.69,
    );
    if (last) voice.tune(last, audio.currentTime);
  });
  return {
    tune(bend, time) {
      last = bend;
      voice?.tune(bend, time);
    },
    release(time) {
      closed = true;
      voice?.release(time);
    },
  };
}

// Use the same nylon strings as the paddock. Browsers can require a click before
// allowing hover audio. Never queue silent hovers for a later user gesture.
let scaleStep = 0;
function musicalLogo(mark) {
  const scale = [60, 62, 64, 65, 67, 69, 71, 72];
  const names = tr(
    ["Do", "Re", "Mi", "Fa", "Sol", "La", "Si", "Do′"],
    ["Đô", "Rê", "Mi", "Fa", "Sol", "La", "Si", "Đố"],
  );
  const label = document.createElement("span");
  label.className = "scaleTone";
  label.setAttribute("aria-hidden", "true");
  let timer,
    attempt = 0,
    lastHover = false;
  function show(text) {
    if (!mark.isConnected || screen || dialog.open) return;
    clearTimeout(timer);
    label.remove();
    label.textContent = text;
    mark.parentElement.append(label);
    timer = setTimeout(() => label.remove(), 850);
  }
  function soundNote(hover) {
    if (screen || dialog.open || document.body.classList.contains("go")) return;
    const ticket = ++attempt;
    const next = scaleStep;
    const play = () => {
      if (
        ticket !== attempt ||
        screen ||
        dialog.open ||
        !mark.isConnected ||
        document.body.classList.contains("go")
      )
        return;
      lastHover = hover;
      show("♪ " + names[next]);
      scaleStep = (next + 1) % scale.length;
      if (
        !prefs.still &&
        !matchMedia("(prefers-reduced-motion: reduce)").matches
      )
        mark.animate(
          [{ scale: 1 }, { scale: 1.034, offset: 0.32 }, { scale: 1 }],
          { duration: 330 },
        );
      if (muted || vol === 0) return;
      whenReady("nylon", () => {
        if (!screen && ticket === attempt && !dialog.open && !muted)
          pluckGuitar(
            audio,
            live.guitar,
            scale[next],
            next < 3 ? 3 : 4,
            audio.currentTime + 0.008,
            0.66,
            1.12,
          );
      });
    };
    if (audio.state === "running" || muted || vol === 0) return play();
    const prompt = () => {
      if (ticket !== attempt) return;
      ++attempt;
      show(tr("Click for sound", "Bấm để bật tiếng"));
    };
    const expire = setTimeout(prompt, 180);
    Promise.resolve(audio.resume()).then(
      () => {
        clearTimeout(expire);
        if (audio.state === "running") play();
        else prompt();
      },
      () => {
        clearTimeout(expire);
        prompt();
      },
    );
  }
  mark.tabIndex = 0;
  mark.setAttribute(
    "aria-label",
    tr("DOOME · Play the next note", "DOOME · Chơi nốt tiếp theo"),
  );
  mark.onpointerenter = (e) => {
    lastHover = false;
    if (e.pointerType === "mouse" && !e.buttons) soundNote(true);
  };
  mark.onclick = (e) => {
    if (!lastHover || e.pointerType === "touch" || !e.detail) soundNote(false);
    lastHover = false;
  };
  mark.onkeydown = (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (!e.repeat) soundNote(false);
    }
  };
}
