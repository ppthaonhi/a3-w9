// Positions are half-beats. The three calls climb, syncopate, then
// open out into a high sustained note. The other guitar answers in the gaps.
const riffPhrases = [
  [
    [0, 61],
    [1, 65],
    [2, 69],
    [3, 73],
    [3.5, 76],
    [4, 72],
    [6, 76],
  ],
  [
    [0, 73],
    [1.5, 68],
    [2, 64],
    [3, 68],
    [4.5, 72],
    [5, 69],
    [6, 65],
    [7, 72],
  ],
  [
    [0, 65],
    [0.5, 69],
    [1, 73],
    [2, 76],
    [3, 70],
    [4, 74],
    [4.5, 70],
    [5, 74],
    [6, 76],
  ],
];
const riffAnswers = [
  [
    [0, 73],
    [1.5, 70],
    [2.5, 66],
    [4, 64],
    [5, 68],
    [6, 72],
  ],
  [
    [0, 60],
    [1, 65],
    [2.5, 69],
    [3.5, 73],
    [5, 76],
    [6.5, 70],
  ],
  [
    [0, 59],
    [1, 64],
    [2, 69],
    [2.5, 65],
    [3.5, 61],
    [4, 65],
    [5, 68],
    [6, 71],
  ],
];

// Both players may hit the downbeat together. Only soften peaks above
// the knee, leaving ordinary notes and the master volume unchanged.
function concertMix(ctx, destination) {
  const sum = ctx.createWaveShaper();
  sum.curve = Float32Array.from({ length: 2049 }, (_, i) => {
    const x = i / 1024 - 1;
    return Math.abs(x) <= 0.74
      ? x
      : Math.sign(x) * (0.74 + 0.22 * Math.tanh((Math.abs(x) - 0.74) / 0.22));
  });
  sum.connect(destination);
  const band = gain(ctx, sum, 1);
  let strings;
  return {
    band,
    get lead() {
      return (strings ??= stringMix(ctx, sum).guitar);
    },
    disconnect() {
      band.disconnect();
      sum.disconnect();
    },
  };
}

// A tap opens a short break in the backing track. The live strings keep
// their own audio path; audience reactions and other UI sounds are untouched.
function playConcertRiff(
  ctx,
  out,
  band,
  form,
  progression,
  position,
  cue,
  parts,
  paired,
  now = ctx.currentTime,
) {
  const { beat, barSec, timeline } = form;
  const unit = beat / 2;
  const start = Math.ceil((position + 0.026) / (unit / 2)) * (unit / 2);
  const hit = now + start - position;
  const harmony = (seconds) =>
    progression[
      timeline[
        Math.min(timeline.length - 1, Math.floor(seconds / barSec + 1e-8))
      ].chord
    ];
  const strike = now + 0.006;
  const pulses = beat > 0.78 ? 6 : 8;
  // Finish on a beat, even when the player tapped just after it.
  const landingBeat = Math.ceil((start + unit * pulses) / beat - 1e-7);
  const finish = now + landingBeat * beat - position;
  const gap = (finish - hit) / unit;
  // One envelope for both guitars. The second tap can extend the break.
  const bed = band.gain;
  bed.cancelScheduledValues(now);
  bed.setTargetAtTime(0.32, now, 0.026);
  bed.setTargetAtTime(paired ? 0.39 : 0.47, hit + beat * 0.48, beat * 0.21);
  bed.setTargetAtTime(0.27, finish - 0.5 * beat, 0.055);
  bed.setTargetAtTime(1, finish, beat * 0.16);
  const chord = harmony(position);
  // A muted rake responds immediately, even when between beats.
  brush(ctx, out, chord.shape.slice(-3), strike, 0.49, 0.08, true);
  for (const bit of [1, 2]) {
    if (!(parts & bit)) continue;
    const phrase = (bit === 1 ? riffPhrases : riffAnswers)[cue].filter(
      ([p]) => p < pulses,
    );
    let last;
    for (const [i, [p, target]] of phrase.entries()) {
      const at = hit + p * unit;
      const current = harmony(start + p * unit);
      const length = ((phrase[i + 1]?.[0] ?? gap) - p) * unit;
      const strong = !(p % 2);
      const tones = strong ? current.triad : current.tones;
      const other = tones.filter((n) => n !== last);
      const midi = closestTone(other.length ? other : tones, target, 55, 76);
      last = pc(midi);
      const power = (strong ? 0.96 : 0.79) * (paired ? 0.83 : 1);
      const src = pluckGuitar(
        ctx,
        out,
        midi,
        midi >= 64 ? 5 : 4,
        at,
        power,
        Math.min(beat * 1.36, length + 0.045),
        bit === 1 ? -2 : 2,
      );
      // A brief slide into the longer accented notes.
      if (strong && length >= beat * 0.48) {
        src.detune.setValueAtTime(i === 0 ? -76 : -42, at);
        src.detune.linearRampToValueAtTime(
          0,
          at + Math.min(0.09, length * 0.32),
        );
      }
    }
  }
  // A short fingerpicked pickup leads back to the downbeat.
  const pickup = harmony(landingBeat * beat - unit);
  for (const [index, offset] of [1, 0.5].entries()) {
    const n = pickup.shape.at(index - 3);
    pluckGuitar(
      ctx,
      out,
      n.midi,
      n.string,
      finish - offset * unit,
      0.38 + index * 0.08,
      unit * 0.6,
    );
  }
  const landing = harmony(landingBeat * beat);
  brush(ctx, out, landing.shape, finish, paired ? 0.7 : 0.53, beat * 1.27);
  if (paired) {
    const high = closestTone(landing.triad, 74, 67, 76);
    pluckGuitar(ctx, out, high, 5, finish + 0.038, 0.82, beat * 1.32);
  }
}

function installSpotlight(sec, form, artist, mix) {
  const { band } = mix;
  const names = {
    intro: tr("Intro", "Dạo đầu"),
    verse1: tr("Verse 1", "Phiên khúc 1"),
    pre: tr("Pre-chorus", "Dẫn vào điệp khúc"),
    chorus: tr("Chorus", "Điệp khúc"),
    verse2: tr("Verse 2", "Phiên khúc 2"),
    final: tr("Final chorus", "Điệp khúc cuối"),
    outro: tr("Outro", "Đoạn kết"),
  };
  const cues = ["pre", "verse2", "final"].map((kind) => {
    const section = form.sections.find((v) => v.kind === kind);
    const start = section.start * form.barSec;
    const span = Math.min(
      section.count * form.barSec,
      Math.max(4.2, 2 * form.barSec),
    );
    return { start, end: start + span };
  });
  const mixed = venue.joined() ? venue.state.mixed : 0;
  const duo = !!(mixed && venue.state.duet);
  const player = duo ? me : 0;
  const full = duo ? 3 : 1;
  const { progression } = guitarHarmony(s.picks, s.guitarMode);
  const masks = [0, 0, 0];
  const panel = document.createElement("div");
  panel.className = "riffPanel";
  panel.innerHTML = `<span class="sectionName"></span><button type="button" class="riffTap" hidden></button><span class="riffReply" aria-live="polite" hidden></span>`;
  sec.append(panel);
  const [label, tap, reply] = panel.children;
  let current = -1,
    position = 0,
    playing = false,
    last = "",
    heard = 0;
  const together = tr("In harmony!", "Hòa nhịp!");
  let output,
    origin = 0;
  function playPart(parts, paired) {
    if (!playing || muted) return;
    if (!output) {
      output = gain(audio, mix.lead, 1.14);
    }
    playConcertRiff(
      audio,
      output,
      band,
      form,
      progression,
      Math.max(0, audio.currentTime - origin),
      current,
      parts,
      paired,
    );
  }
  function lights() {
    if (prefs.still) return;
    const beams = document.createElement("div");
    beams.className = "riffLights";
    beams.setAttribute("aria-hidden", "true");
    for (let i = 0; i < 12; i++) {
      const star = document.createElement("i");
      star.style.setProperty(
        "--x",
        7 + Math.floor(i / 2) * 17 + (i % 2) * 3 + "%",
      );
      star.style.setProperty("--y", 20 + ((i * 19) % 44) + "%");
      star.style.animationDelay = (i % 3) * 0.07 + "s";
      beams.append(star);
    }
    sec.append(beams);
    setTimeout(() => beams.remove(), 1700);
  }
  const update = (pos, active, startAt = origin) => {
    origin = startAt;
    position = pos;
    playing = active;
    if (!active && output) {
      band.gain.cancelScheduledValues(audio.currentTime);
      band.gain.setValueAtTime(1, audio.currentTime);
      output.gain.setTargetAtTime(0, audio.currentTime, 0.012);
      const previous = output;
      setTimeout(() => previous.disconnect(), 100);
      output = null;
    }
    const bar = form.timeline[Math.floor(pos / form.barSec)];
    const section = bar?.section || form.sections.at(-1);
    const openingChord =
      section.kind === "intro" && !form.chordTrack
        ? progression[bar.chord].symbol
        : "";
    // Allow one extra poll for the partner's tap to reach the crowd.
    let cue = cues.findIndex((c) => pos >= c.start && pos < c.end);
    const open = cue >= 0;
    if (!open) cue = cues.findIndex((c) => pos >= c.end && pos < c.end + 0.95);
    const state = mixed && venue.state?.mixed === mixed ? venue.state : null;
    if (cue !== current) {
      if (!mixed && cue >= 0) masks[cue] = 0;
      current = cue;
      heard = 0;
    }
    if (cue >= 0) masks[cue] |= state?.riffs?.[cue] || 0;
    const value = masks[cue] || 0;
    const key =
      section.kind +
      (openingChord || "") +
      ":" +
      cue +
      ":" +
      value +
      ":" +
      active +
      ":" +
      open;
    if (key === last) return;
    last = key;
    panel.hidden = !active;
    if (!active) return;
    label.textContent =
      names[section.kind] + (openingChord ? " · " + openingChord : "");
    const complete = value === full;
    const canTap = open && artist && !(value & (1 << player));
    tap.hidden = !canTap;
    reply.hidden = !value || canTap || (!open && !complete);
    panel.dataset.state = complete ? "together" : value ? "waiting" : "";
    if (canTap) {
      tap.style.setProperty(
        "--countdown",
        Math.max(0, cues[cue].end - pos) + "s",
      );
      tap.innerHTML =
        guitarIcon +
        " " +
        (duo
          ? value
            ? tr("Your turn!", "Đến lượt cậu!") + " · 1/2"
            : tr("Tap together", "Cùng gảy đàn") + " · 0/2"
          : tr("Play a riff", "Gảy đàn")) +
        '<i aria-hidden="true"></i>';
    }
    if (!reply.hidden)
      reply.innerHTML =
        icon(complete ? "Sparkles" : "Music2") +
        " " +
        (complete
          ? duo
            ? together
            : tr("Nice riff!", "Hay lắm!")
          : "Guitar · 1/2");
    if (complete && value !== heard) lights();
    const parts = value & ~heard;
    if (parts) playPart(parts, duo && complete);
    heard = value;
  };
  tap.onclick = () => {
    const cue = current;
    if (!artist || !playing || cue < 0 || tap.hidden) return;
    masks[cue] |= 1 << player;
    update(position, true);
    if (!mixed || demoConcert) return;
    hallCall("riff", { mixed, index: cue, player }).catch(() => {
      if (!panel.isConnected || venue.state?.mixed !== mixed) return;
      masks[cue] &= ~(1 << player);
      if (current === cue) update(position, playing);
    });
  };
  return update;
}
