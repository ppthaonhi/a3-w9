// E A D G B E, x = muted. Each sheep has its own eight-pulse picking figure.
// Capitals are accents, a dot leaves space for the previous note to ring.
// Accessory shape identifies the picking style, colour identifies the chord family.
const openStrings = [40, 45, 50, 55, 59, 64];
const parts = [
  ["C", "x32010", "Rlmthmtl"],
  ["D♭maj7", "x43111", "K.ku.K.k"],
  ["Dsus2", "xx0230", "H..tom.h"],
  ["E♭7", "x68686", "D..uDku."],
  ["E", "022100", "P..u.pU."],
  ["F", "133211", "B.d.L.du"],
  ["F♯", "244322", "Rtttlttt"],
  ["G", "320003", "U..k..pu"],
  ["A♭add9", "466546", "Utmlrmth"],
  ["Asus4", "x02230", "Kk.kUk.."],
  ["B♭6", "x13333", "O.hm.t.h"],
  ["B7", "x21202", "Dukud.uK"],
  ["Cm9", "x31333", "P.um.P.u"],
  ["C♯m7", "x46454", "B.p.lup."],
  ["Dm", "xx0231", "Ummmtmmm"],
  ["E♭m7", "x68676", "P..ku..k"],
  ["Em", "022000", "Rhtm.lth"],
  ["Fm6", "1x0111", "K.uKk.k."],
  ["F♯m9", "242224", "H.o.h.to"],
  ["Gm7", "3x3333", "Duk.KuDu"],
  ["A♭m7", "464444", "U.p.mu.p"],
  ["Am", "x02210", "B.udL.u."],
  ["B♭m", "x13321", "Rttmhttm"],
  ["Bm9", "x20222", "U.k.p..u"],
];
const chords = parts.map((p) => p[0]);
const chordFamilies = [
  {
    key: "major",
    label: ["Major", "Trưởng"],
    color: "#ff637c",
    qualities: [""],
  },
  { key: "minor", label: ["Minor", "Thứ"], color: "#4f9dff", qualities: ["m"] },
  {
    key: "seventh",
    label: ["7ths", "Hợp âm 7"],
    color: "#ffce44",
    qualities: ["maj7", "7", "m7"],
  },
  {
    key: "sixNine",
    label: ["6 / 9", "6 / 9"],
    color: "#bd84ff",
    qualities: ["6", "m6", "m9"],
  },
  {
    key: "suspended",
    label: ["Sus / Add", "Sus / Add"],
    color: "#36ce9b",
    qualities: ["sus2", "sus4", "add9"],
  },
];
function chordFamily(i) {
  const quality = chords[i].replace(/^[A-G][♯♭]?/, "");
  return chordFamilies.find((f) => f.qualities.includes(quality));
}
function concertCast(picks) {
  const chosen = picks.map((t) => t.x);
  const audience = parts.map((_, i) => i).filter((i) => !chosen.includes(i));
  return { chosen, audience };
}
function voicing(i) {
  return [...parts[i][1]].flatMap((f, string) =>
    f === "x" ? [] : [{ midi: openStrings[string] + Number(f), string }],
  );
}
function styleName(i) {
  return tr(
    [
      "Ripple",
      "Muted chops",
      "Chimes",
      "Flamenco",
      "Bossa nova",
      "Travis picking",
      "Tremolo",
      "Swing",
    ],
    [
      "Rải sóng",
      "Chặn dây",
      "Tiếng chuông",
      "Flamenco",
      "Bossa nova",
      "Đổi bass",
      "Vê dây",
      "Swing",
    ],
  )[i % 8];
}
function pickPattern(ctx, out, i, shape, start, step, power, rng) {
  power *= [1.1, 0.93, 1.13, 0.76, 0.78, 0.9, 1.14, 0.84][i % 8];
  const high = shape.slice(-3),
    root = shape[0],
    top = high[2];
  const bell = (n) => ({
    ...n,
    midi: n.midi + 12 <= 76 ? n.midi + 12 : n.midi,
  });
  const notes = {
    b: [root],
    l: [shape[1]],
    m: [high[0]],
    h: [high[1]],
    t: [top],
    o: [bell(high[0]), bell(top)],
    r: [root, high[1], top],
    p: shape,
    k: [...high, ...shape.slice(0, -3)],
  };
  for (const [j, char] of [...parts[i][2]].entries()) {
    if (char === ".") continue;
    const key = char.toLowerCase(),
      strong = key !== char;
    const swing = i % 8 === 7 && j % 2 ? 0.29 : 0;
    const t = start + (j + swing) * step + rng() * 0.006;
    const vel = (strong ? 0.64 : 0.43) * power * (0.96 + 0.08 * rng());
    const ring = Math.min(
      (8 - j) * step + 0.04,
      step * (i % 8 === 2 ? 7 : i % 8 === 6 ? 1.1 : 3.6),
    );
    if (key === "d" || key === "u") {
      brush(
        ctx,
        out,
        shape,
        t,
        vel,
        Math.min(ring, step * (i % 8 === 3 ? 1.45 : 2.5)),
        key === "u",
        rng,
      );
    } else {
      const picked = notes[key].slice();
      if (key === "b") picked.push(high[0], high[1]);
      if (i % 8 === 2 && j === 0) {
        picked.unshift(root, high[0], key === "o" ? high[1] : top);
      }
      if (i % 8 === 6 && j === 0 && key === "r") picked.push(high[0]);
      picked.forEach((n, k) => {
        const len = key === "k" ? 0.091 : key === "p" ? step * 1.24 : ring;
        pluckGuitar(
          ctx,
          out,
          n.midi,
          n.string,
          t + k * (key === "k" ? 0.008 : 0.004),
          vel * (key === "b" && k > 0 ? 0.44 : picked.length > 1 ? 0.83 : 1),
          len,
          rng() * 3 - 1.5,
        );
      });
    }
  }
}

const pc = (n) => ((n % 12) + 12) % 12;
const distance12 = (a, b) => Math.min(pc(a - b), pc(b - a));
function closestTone(tones, center, low, high, previous = center) {
  let best = low,
    cost = Infinity;
  for (let n = low; n <= high; n++) {
    if (!tones.includes(pc(n))) continue;
    const delta =
      Math.abs(n - center) + 0.68 * Math.max(0, Math.abs(n - previous) - 3);
    if (delta < cost) {
      best = n;
      cost = delta;
    }
  }
  return best;
}
// Search all major and relative minor keys. Keep the selected figures in order.
// Dynamic programming lets an awkward chord borrow a nearby scale degree
// without collapsing it and its neighbours onto the same chord.
function harmonize(picks) {
  let winner = { score: Infinity };
  for (let key = 0; key < 12; key++)
    for (const minor of [false, true]) {
      const scale = (
        minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11]
      ).map((x) => pc(x + key));
      const options = scale.flatMap((root, d) => {
        const third = pc(scale[(d + 2) % 7] - root);
        return pc(scale[(d + 4) % 7] - root) === 7 ? [{ root, third, d }] : [];
      });
      let states = [{ score: 0, progression: [] }];
      for (const [index, { x }] of picks.entries()) {
        const colors = voicing(x).map((n) => pc(n.midi - x));
        states = options.map((opt) => {
          const { root, third, d } = opt;
          const cost =
            distance12(root, x) * 2.1 +
            (colors.includes(3) || colors.includes(4)
              ? third === (x < 12 ? 4 : 3)
                ? 0
                : 1.68
              : 0) +
            (index === 0 && d !== 0 ? 1.3 : 0) +
            (d === 0 ? -0.36 : 0);
          let best = { score: Infinity };
          for (const state of states) {
            const prev = state.progression.at(-1);
            const jump = prev ? pc(root - prev.root) : -1;
            const score =
              state.score +
              cost +
              (jump === 0 ? 3.3 : jump === 5 ? -0.5 : jump === 7 ? -0.25 : 0);
            if (score < best.score)
              best = {
                score,
                progression: [...state.progression, { ...opt, x, colors }],
              };
          }
          return best;
        });
      }
      for (const state of states)
        if (state.score < winner.score)
          winner = { ...state, scale, key, minor };
    }
  const { key, minor, scale, progression } = winner;
  progression.push(
    { root: pc(key + 7), third: 4, x: 3, colors: [10] },
    { root: key, third: minor ? 3 : 4, x: 0, colors: [] },
  );
  let last = [46, 53, 57, 62, 66];
  for (const chord of progression) {
    let { root, third, colors } = chord;
    const sus = colors.find(
      (c) =>
        (c === 5 || c === 2) &&
        !colors.includes(3) &&
        !colors.includes(4) &&
        scale.includes(pc(root + c)),
    );
    const triad = [root, pc(root + (sus || third)), pc(root + 7)];
    const extra = colors.find(
      (c) =>
        [2, 9, 10, 11].includes(c) &&
        scale.includes(pc(root + c)) &&
        !triad.includes(pc(root + c)),
    );
    const tones = extra ? [...triad, pc(root + extra)] : triad;
    // Lead adjacent voices by short intervals and include every chord colour.
    const bass = closestTone([root], 46, 40, 51);
    const stack = [bass];
    for (let j = 1; j <= 4; j++) {
      const unused = tones.filter((t) => !stack.some((n) => pc(n) === t));
      const n = closestTone(
        unused.length ? unused : tones,
        last[j] * 0.55 + [0, 53, 57, 62, 66][j] * 0.45,
        stack.at(-1) + 2,
        78,
      );
      stack.push(n);
    }
    last = stack;
    Object.assign(chord, {
      triad,
      tones,
      shape: stack.map((midi, j) => ({ midi, string: j + 1 })),
    });
  }
  return winner;
}

// The loop, concert, tablature and shared recording use the same voicings.
function guitarHarmony(picks, mode) {
  const plan = harmonize(picks);
  if (!mode || !picks.length) return plan; // Preserve previously published albums.
  for (const [i, { x }] of picks.entries()) {
    const chord = plan.progression[i];
    const shape = voicing(x);
    const root = pc(x);
    const tones = [...new Set(shape.map((n) => pc(n.midi)))];
    const same =
      root === chord.root &&
      tones.length === chord.tones.length &&
      tones.every((v) => chord.tones.includes(v));
    if (mode === "suggested" && !same) continue;
    const triad = tones.filter((v) => [0, 3, 4, 7].includes(pc(v - root)));
    if (triad.length < 3) triad.push(tones.find((v) => !triad.includes(v)));
    plan.progression[i] = { root, x, shape, tones, triad, symbol: chords[x] };
  }
  if (mode === "original") {
    // Resolve on the first selection without introducing two unrelated chords.
    const list = plan.progression;
    list.splice(picks.length, 2, list[picks.length - 1], list[0]);
  }
  return plan;
}

// Loop previews use four beats. A concert waltz has a real three-beat thumb pattern.
function guitarBar(
  ctx,
  out,
  chord,
  style,
  t,
  span,
  level = 1,
  rng = Math.random,
  steps = 8,
) {
  const { x, shape } = chord;
  const d = span / steps;
  if (steps === 8 && (!style || style === "flock"))
    return pickPattern(ctx, out, x, shape, t, d, level, rng);
  const pluck = (i, p, power, ring, delay = 0) => {
    const n = shape.at(i);
    pluckGuitar(
      ctx,
      out,
      n.midi,
      n.string,
      t + p * d + delay + rng() * 0.004,
      power * level * (0.96 + 0.08 * rng()),
      Math.min(ring * d, (steps - p) * d + 0.03),
      rng() * 2 - 1,
    );
  };
  if (steps === 6) {
    if (style === "strum") {
      pluck(0, 0, 0.82, 4);
      for (const p of [2, 4, 5])
        brush(
          ctx,
          out,
          shape,
          t + p * d,
          level * (p === 2 ? 0.5 : p === 4 ? 0.39 : 0.24),
          (p === 2 ? 1.85 : 0.82) * d,
          p === 5,
          rng,
        );
    } else if (style === "muted" || style === "bossa") {
      const muted = style === "muted";
      pluck(0, 0, 0.79, muted ? 0.36 : 3);
      for (const p of muted ? [2, 4] : [1.5, 3, 5])
        [-3, -2, -1].forEach((n, i) =>
          pluck(n, p, 0.47, muted ? Math.min(0.35, 0.085 / d) : 1.3, i * 0.006),
        );
    } else if (style === "tremolo") {
      [0, 1, -3].forEach((n, i) => {
        pluck(n, i * 2, 0.64, 2.5);
        for (const p of [0.5, 1, 1.5]) pluck(-1, 2 * i + p, 0.41, 0.55);
      });
    } else {
      const pattern =
        style === "classical" ? [0, 1, -3, -2, -1, -2] : [0, -2, -1, 1, -3, -2];
      pattern.forEach((n, p) =>
        pluck(n, p, p === 0 ? 0.8 : p % 2 ? 0.47 : 0.59, 3.7),
      );
    }
    return;
  }
  if (style === "strum") {
    // Down, down-up, up-down-up. Light upstrokes catch only the treble strings.
    for (const p of [0, 2, 3, 5, 6, 7])
      brush(
        ctx,
        out,
        shape,
        t + p * d,
        (p === 0 ? 0.6 : p % 2 ? 0.34 : 0.46) * level,
        (p === 0 ? 1.95 : p === 3 ? 1.7 : 0.86) * d,
        !!(p % 2),
        rng,
      );
  } else if (style === "tremolo") {
    // Classical p-a-m-i: the thumb moves below three repeated treble notes.
    [0, 1, -3, 1].forEach((n, i) => {
      pluck(n, 2 * i, 0.63, 2.9);
      for (const p of [0.5, 1, 1.5])
        pluck(-1, 2 * i + p, p === 0.5 ? 0.46 : 0.39, 0.56);
    });
  } else if (style === "classical") {
    [0, 1, -3, -2, -1, -2, -3, 1].forEach((n, p) =>
      pluck(n, p, p === 0 ? 0.77 : p === 4 ? 0.68 : 0.54, 4.8),
    );
  } else if (style === "bossa") {
    pluck(0, 0, 0.76, 2.7);
    pluck(1, 4, 0.64, 2.3);
    for (const p of [0, 3, 5.5, 7]) {
      [-3, -2, -1].forEach((n, k) =>
        pluck(n, p, p === 3 ? 0.52 : 0.39, p === 0 ? 1.75 : 0.9, k * 0.005),
      );
    }
  } else if (style === "muted") {
    for (const p of [0, 1, 2, 3.5, 4, 6, 7]) {
      const accent = p === 2 || p === 6;
      const strings = accent ? shape : shape.slice(0, 3);
      strings.forEach((n, i) =>
        pluck(
          i,
          p,
          accent ? 0.56 : p % 2 ? 0.32 : 0.49,
          Math.min(0.4, 0.087 / d),
          i * 0.006,
        ),
      );
    }
  } else {
    // Fingerstyle: alternating thumb under a syncopated top line.
    [0, 1, 0, 1].forEach((n, i) => pluck(n, 2 * i, 0.67, 1.85));
    [-1, -3, -2, -1, -3, -2].forEach((n, i) =>
      pluck(n, [0, 1, 2.5, 3, 5, 6.5][i], i === 0 ? 0.61 : 0.52, 2.6),
    );
  }
}

function bassPart(ctx, out, entry, chord, t, beat, step, final, span, power) {
  const target = entry ? bassNotes[entry.x] : 34;
  const root = closestTone([chord.root], target, 28, 43);
  // Anchor downbeats. Let the recorded string choose an inversion off the beat.
  const midi =
    step % 2 && !final ? closestTone(chord.triad, target, 28, 45) : root;
  const variant = bassNotes.includes(midi) && step % 2 ? "alt" : "normal";
  const hold = entry?.ms ? Math.min(1, Math.sqrt(entry.ms / 930)) : 0.7;
  const length = span * (final ? 0.9 : 0.45 + hold * 0.46);
  const voice = bassVoice(
    ctx,
    out,
    midi,
    t,
    variant,
    power * (step % 2 ? 0.35 : 0.43),
  );
  if (entry?.curve) {
    let last = 0;
    entry.curve.forEach((n, j) => {
      const fraction = j / (entry.curve.length - 1);
      // Follow the gesture with a brief slide and settle back into tune.
      last = last * 0.52 + n * 0.0048;
      const slide =
        last * Math.sin(Math.PI * fraction) * (step % 2 ? 1.8 : 0.93);
      voice.tune(slide / (slide > 0 ? 19 : 8), t + fraction * length * 0.82);
    });
  }
  voice.release(t + length);
  // Reuse the exact onset, duration and gesture heard on the rendered track.
  // With no take, show the nearest playable open string beneath the bass note.
  const x =
    entry?.x ??
    Math.max(
      0,
      bassNotes.findLastIndex((note) => note <= midi),
    );
  return { at: t, len: length, x, midi, curve: entry?.curve };
}

// Build a compact, repeatable percussion kit once per render.
function kit(ctx, out, rng) {
  const samples = ["kick", "clap", "shake"].map((kind, i) => {
    const b = ctx.createBuffer(
      1,
      Math.ceil(ctx.sampleRate * [0.37, 0.22, 0.11][i]),
      ctx.sampleRate,
    );
    const data = b.getChannelData(0);
    let last = 0,
      phase = 0;
    for (let j = 0; j < data.length; j++) {
      const t = j / ctx.sampleRate,
        noise = rng() * 2 - 1;
      phase += (2 * Math.PI * (56 + 96 * Math.exp(-t * 43))) / ctx.sampleRate;
      const snap =
        Math.exp(-Math.max(0, t - 0.028) * 27) *
        (t < 0.028 ? Math.exp(-(t % 0.011) * 165) : 1);
      data[j] =
        i === 0
          ? Math.sin(phase) * Math.exp(-t * 14)
          : i === 1
            ? (0.67 * noise -
                0.28 * last +
                0.2 * Math.sin(2 * Math.PI * 190 * t)) *
              snap
            : (noise - last) * Math.min(1, t * 260) * Math.exp(-t * 48);
      last = noise;
    }
    return b;
  });
  return (index, time, amp) => {
    const src = ctx.createBufferSource();
    src.buffer = samples[index];
    src.playbackRate.value = 0.974 + rng() * 0.052;
    src.connect(gain(ctx, out, amp));
    src.start(time);
  };
}

// Sustained sung vowels. Two formants tint a harmonic voice; slight differences
// in pitch, onset and vibrato let the answering voices open up in the chorus.
function choir(ctx, out) {
  const waves = new Map();
  return (midi, word, t, len, level, pan) => {
    const vowel =
      word
        .normalize("NFD")
        .toLowerCase()
        .match(/[aeiouy]/)?.[0] || "o";
    const hz = 440 * 2 ** ((midi - 69) / 12);
    const key = midi + vowel;
    if (!waves.has(key)) {
      const [a, b] = {
        a: [790, 1180],
        e: [550, 1880],
        i: [360, 2160],
        o: [530, 940],
        u: [390, 850],
        y: [360, 2160],
      }[vowel];
      const imag = new Float32Array(22);
      for (let h = 1; h < imag.length; h++) {
        const f = h * hz;
        imag[h] =
          (0.68 +
            2.25 * Math.exp(-(((f - a) / 215) ** 2)) +
            1.45 * Math.exp(-(((f - b) / 270) ** 2))) /
          h ** 1.34;
      }
      waves.set(
        key,
        ctx.createPeriodicWave(new Float32Array(imag.length), imag),
      );
    }
    const src = ctx.createOscillator(),
      amp = ctx.createGain(),
      stereo = ctx.createStereoPanner();
    src.setPeriodicWave(waves.get(key));
    src.frequency.value = hz;
    stereo.pan.value = pan;
    src.connect(amp).connect(stereo).connect(out);
    const pitch = src.detune;
    pitch.setValueAtTime(-45 + pan * 10, t);
    for (let n = 0.04; n < len; n += 0.025) {
      pitch.linearRampToValueAtTime(
        pan * 10 + Math.min(15, n * 42) * Math.sin(n * (31 + pan * 2)),
        t + n,
      );
    }
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(level, t + 0.068);
    amp.gain.linearRampToValueAtTime(level * 0.78, t + len * 0.67);
    amp.gain.linearRampToValueAtTime(0, t + len);
    src.start(t);
    src.stop(t + len + 0.01);
  };
}

// Rhythms use eighth-note positions within a bar. Each arrangement has an
// independent meter, bass rhythm, vocal phrasing and instrumentation.
const styles = [
  {
    id: "folk",
    name: "Folk waltz",
    bpm: 91,
    steps: 6,
    range: 65,
    bass: [0, 4],
    melody: [
      [0, 2, 3],
      [0, 1, 2, 4],
      [0, 3, 4],
      [0, 2],
    ],
    contour: [0, 4, 7, 2, 5, 2, -2, -5],
    level: 0.085,
  },
  {
    id: "bossa",
    name: "Bossa nova",
    bpm: 108,
    steps: 8,
    range: 63,
    bass: [0, 3, 4, 7],
    melody: [
      [0, 2, 3, 6],
      [1, 3, 4, 7],
      [0, 1, 3, 5, 6],
      [1, 2, 4],
    ],
    contour: [3, 0, 2, -2, 5, 3, 2, 0],
    level: 0.086,
  },
  {
    id: "lofi",
    name: "Lo-fi soul",
    bpm: 75,
    steps: 8,
    range: 60,
    bass: [0, 5],
    melody: [
      [1, 3, 4],
      [0, 3, 6],
      [0, 2, 5],
      [1, 4],
    ],
    contour: [0, -3, 0, 4, 2, -2, -5, 0],
    level: 0.08,
  },
  {
    id: "pop",
    name: "Disco pop",
    bpm: 124,
    steps: 8,
    range: 66,
    bass: [0, 2, 3, 4, 6, 7],
    melody: [
      [0, 1, 2, 4, 5, 6],
      [0, 2, 3, 5, 7],
      [0, 1, 3, 4, 6],
      [0, 2, 4, 5],
    ],
    contour: [0, 0, 7, 5, 0, 5, 2, 4],
    level: 0.1,
  },
  {
    id: "dream",
    name: "Dreamscape",
    bpm: 69,
    steps: 6,
    range: 67,
    bass: [0, 3],
    melody: [[0, 4], [0, 2, 3], [1, 3], [0]],
    contour: [5, 0, 7, 4, 2, 5, -2, -5],
    level: 0.072,
  },
  {
    id: "reggae",
    name: "Reggae",
    bpm: 82,
    steps: 8,
    range: 63,
    bass: [0, 3, 6],
    melody: [
      [1, 3, 5],
      [0, 3, 5, 7],
      [1, 2, 5, 6],
      [1, 4, 7],
    ],
    contour: [2, 5, 0, -2, 2, 4, 2, -3],
    level: 0.085,
  },
  {
    id: "swing",
    name: "Swing jazz",
    bpm: 134,
    steps: 8,
    range: 64,
    bass: [0, 2, 4, 6],
    melody: [
      [0, 1, 3, 4, 6],
      [1, 2, 5, 7],
      [0, 2, 3, 5, 6],
      [1, 3, 4, 7],
    ],
    contour: [-3, 0, 4, 7, 5, 3, 0, 2],
    level: 0.082,
  },
  {
    id: "rock",
    name: "Indie rock",
    bpm: 138,
    steps: 8,
    range: 66,
    bass: [0, 1, 3, 4, 5, 7],
    melody: [
      [0, 2, 3, 5],
      [0, 1, 2, 4, 6],
      [0, 2, 4, 5, 7],
      [0, 3, 4, 6],
    ],
    contour: [0, 5, 5, 7, 2, 2, 4, -2],
    level: 0.102,
  },
  {
    id: "ballad",
    name: "Piano ballad",
    bpm: 70,
    steps: 8,
    range: 62,
    bass: [0, 4],
    melody: [
      [0, 3, 5],
      [0, 2, 4],
      [0, 2, 3, 6],
      [1, 4],
    ],
    contour: [-2, 2, 5, 4, 2, 0, -3, 0],
    level: 0.075,
  },
  {
    id: "funk",
    name: "Funk",
    bpm: 107,
    steps: 8,
    range: 64,
    bass: [0, 1, 3, 5, 7],
    melody: [
      [0, 1, 3, 6],
      [1, 3, 4, 7],
      [0, 2, 3, 5, 7],
      [1, 4, 5, 6],
    ],
    contour: [0, 7, 2, -3, 5, 0, 4, 2],
    level: 0.092,
  },
];
function automaticMix(picks) {
  // A player's accessory choices influence the backing band. Give the first
  // selection a little extra weight when the ensemble is evenly split.
  const weights = styles.map(() => 0);
  picks.forEach(({ x }, i) => {
    const base = [0, 2, 4, 3, 1, 0, 3, 2][x % 8];
    weights[base] += i === 0 ? 1.6 : 1;
    if ([1, 8, 10, 12, 13, 15, 18, 23].includes(x)) weights[1] += 0.48;
    if (x >= 12) weights[4] += 0.26;
  });
  return styles[weights.indexOf(Math.max(...weights))];
}
// One timeline drives rendering, captions, live cues and score exports.
function songForm(n, barSec, lines, bass) {
  const cycle = n === 2 ? 4 : n;
  const pre = n === 3 ? 3 : 2;
  const opening = barSec > 3.2 ? 1 : 2;
  const target = Math.max(40 / barSec - opening, Math.min(34, lines), bass / 2);
  const extra = Math.max(0, Math.round((target - 4 * cycle - pre - 2) / n));
  const sections = [],
    timeline = [];
  function add(kind, count, offset = 0) {
    const start = timeline.length;
    const section = { kind, count, start };
    sections.push(section);
    for (let i = 0; i < count; i++) {
      timeline.push({
        section,
        i,
        chord: kind === "outro" ? n + i : (offset + i) % n,
      });
    }
  }
  add("intro", opening);
  add("verse1", cycle + n * Math.floor(extra / 2));
  add("pre", pre, n - pre);
  add("chorus", cycle);
  add("verse2", cycle + n * Math.ceil(extra / 2));
  add("final", cycle);
  add("outro", 2);
  // Reserve a line per section when possible. Longer verses take a
  // proportional share of the rest. Repeat just the hook at the end.
  const sung = sections.filter((s) =>
    ["verse1", "pre", "chorus", "verse2"].includes(s.kind),
  );
  const firstPass = sung.reduce((total, s) => total + s.count, 0);
  const reserved = lines >= 4 ? 1 : 0;
  const freeLines = lines - 4 * reserved;
  for (const [index, section] of sung.entries()) {
    const offset = section.start - opening;
    const first = Math.floor((offset * freeLines) / firstPass);
    const after = Math.floor(
      ((offset + section.count) * freeLines) / firstPass,
    );
    section.line = index * reserved + first;
    section.lines = lines ? Math.max(1, reserved + after - first) : 0;
  }
  const hook = sung.find((s) => s.kind === "chorus");
  const reprise = sections.find((s) => s.kind === "final");
  reprise.line = hook.line;
  reprise.lines = hook.lines;
  return { timeline, sections, bars: timeline.length };
}
function lyricIndex(form, seconds) {
  const bar = seconds / form.barSec + 1e-8;
  const section = form.timeline[Math.floor(bar)]?.section;
  if (!section?.lines) return -1;
  return (
    section.line +
    Math.floor(((bar - section.start) * section.lines) / section.count)
  );
}

function composition(picks, choice, planBpm, lines, bass, loopBpm) {
  const style = styles.find((v) => v.id === choice) || automaticMix(picks);
  const signature = picks.reduce(
    (h, p, i) => (h * 31 + (p.x + 1) * (i + 7)) >>> 0,
    15,
  );
  const bpm =
    loopBpm ??
    style.bpm +
      (signature % 11) -
      5 +
      (Number.isFinite(planBpm)
        ? Math.max(-4, Math.min(4, Math.round((planBpm - 98) * 0.19)))
        : 0);
  const beat = 60 / bpm,
    barSec = (beat * style.steps) / 2;
  const { sections, timeline, bars } = songForm(
    picks.length,
    barSec,
    lines,
    bass,
  );
  return {
    style,
    bpm,
    beat,
    bars,
    barSec,
    signature,
    sections,
    timeline,
    duration: bars * barSec + 1.28,
  };
}

// Bell partials are inharmonic. The electric piano has a short bright tine
// over a longer fundamental. The pad fades in with two gently detuned voices.
function keys(ctx, out) {
  const pan = [-0.31, 0.29, 0].map((value) => {
    const p = ctx.createStereoPanner();
    p.pan.value = value;
    p.connect(out);
    return p;
  });
  const sounds = {
    bell: [
      [1, 1, 1],
      [2.006, 0.36, 0.63],
      [3.98, 0.18, 0.32],
      [5.409, 0.08, 0.23],
    ],
    piano: [
      [1, 1, 1],
      [2, 0.28, 0.52],
      [3, 0.12, 0.32],
      [7.03, 0.17, 0.17],
    ],
    pad: [
      [0.998, 0.51, 1],
      [1.002, 0.51, 1],
      [2, 0.24, 1],
      [3, 0.085, 0.92],
    ],
    synth: [
      [1, 0.72, 1],
      [2, 0.35, 0.8],
      [3, 0.29, 0.6],
      [4, 0.2, 0.47],
      [5, 0.11, 0.4],
    ],
  };
  return (kind, note, t, duration, velocity, side = 2) => {
    const hz = 440 * 2 ** ((note - 69) / 12);
    for (const [k, [multiple, level, length]] of sounds[kind].entries()) {
      const o = ctx.createOscillator(),
        a = ctx.createGain(),
        len = duration * length;
      o.frequency.value = hz * multiple;
      const hold = kind === "pad";
      const peak = level * velocity;
      a.gain.setValueAtTime(0, t);
      a.gain.linearRampToValueAtTime(
        peak,
        t + Math.min(hold ? 0.23 : 0.009, len * 0.23),
      );
      if (hold) {
        a.gain.linearRampToValueAtTime(0.82 * peak, t + len * 0.75);
        a.gain.linearRampToValueAtTime(0, t + len);
      } else a.gain.exponentialRampToValueAtTime(0.00007, t + len);
      o.connect(a).connect(pan[hold ? k % 2 : side]);
      o.start(t);
      o.stop(t + len + 0.002);
    }
  };
}
// Open with the player's voicing. One leisurely thumb roll, a breath,
// then a picked response. No lead, vocals or rhythm section under it.
function nylonIntro(ctx, out, shape, t, beat, steps, index, soloBar, rng) {
  const span = (beat * steps) / 2;
  const melody = [];
  const play = (note, pulse, v, ring, delay = 0) => {
    const { midi, string } = note;
    pluckGuitar(
      ctx,
      out,
      midi,
      string,
      t + (pulse * beat) / 2 + delay,
      v,
      ring,
      rng() * 1.8 - 0.9,
    );
  };
  if (index === 0) {
    const roll = Math.min(0.29, beat * 0.4);
    shape.forEach((n, i) => {
      const offset = roll * (i / (shape.length - 1)) ** 0.8;
      play(
        n,
        0,
        i === 0 ? 0.8 : i === shape.length - 1 ? 0.72 : 0.58,
        span - beat * 0.36 - offset,
        offset,
      );
    });
    melody.push({ pulse: 0, midi: shape.at(-1).midi });
    if (soloBar) {
      play(shape.at(-2), steps - 3, 0.52, 1.1 * beat);
      melody.push({ pulse: steps - 3, midi: shape.at(-2).midi });
    }
  } else {
    const figure =
      steps === 6
        ? [
            [0, 0],
            [1, -3],
            [2, -2],
            [3, -1],
            [4, -2],
          ]
        : [
            [0, 0],
            [1, -3],
            [2, -2],
            [3, -1],
            [5, -2],
            [6, -3],
          ];
    for (const [p, k] of figure) {
      const note = shape.at(k);
      play(
        note,
        p,
        p === 0 ? 0.81 : p === 3 ? 0.76 : 0.58,
        ((steps - p - 0.72) * beat) / 2,
        rng() * 0.009,
      );
      // The thumb is the accompaniment, the upper strings carry the answer.
      if (p) melody.push({ pulse: p, midi: note.midi });
    }
  }
  return melody;
}

function arrange(
  ctx,
  mix,
  picks,
  pattern,
  melody,
  lines,
  form,
  seed,
  voices = [],
  settings = {},
) {
  const { style, beat, barSec, bars, signature, timeline } = form;
  const { steps, id } = style;
  const { guitarMode, guitarStyle } = settings;
  const instrumental = settings.instrumental === true || !lines.length;
  const { progression, minor, key } = guitarHarmony(picks, guitarMode);
  const length = picks.length;
  const fallback = melodyModel(signature, minor);
  const rng = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const drum = kit(ctx, mix.bass, rng);
  const voicesOut = instrumental ? null : choir(ctx, mix.guitar),
    keysOut = keys(ctx, mix.guitar);
  let vocal = 0,
    backing = 0;
  const sing = (m, w, t, len, v, pan) => {
    if (vocal) voicesOut(m, w, t, len, v * vocal, pan);
  };
  const tone = (kind, m, t, len, v, side) => {
    if (backing) keysOut(kind, m, t, len, v * backing, side);
  };
  const cues = [],
    bassCues = [];
  // Record the final harmony and nominal eighth-note grid before playback
  // humanisation, so the printable score follows even a reharmonised remix.
  const sheet = { key, minor, measures: [] };
  let previous = style.range,
    wordIndex = 0,
    lastLine = -1,
    bassIndex = 0;
  for (let bar = 0; bar < bars; bar++) {
    const { section, i, chord: j } = timeline[bar];
    const { kind, count } = section;
    const ending = kind === "outro",
      end = bar === bars - 1;
    const pre = kind === "pre",
      second = kind === "verse2";
    const chorus = kind === "chorus" || kind === "final",
      finale = kind === "final";
    const verse = kind === "verse1",
      lift = pre && i === count - 1;
    if (chorus && !i) previous = 67;
    const { shape, triad, x, tones } = progression[j];
    const measure = {
      root: progression[j].root,
      tones,
      symbol: progression[j].symbol,
      melody: [],
      bass: [],
    };
    sheet.measures.push(measure);
    if (kind === "intro") {
      measure.melody = nylonIntro(
        ctx,
        mix.guitar,
        shape,
        bar * barSec,
        beat,
        steps,
        i,
        count === 1,
        rng,
      );
      continue;
    }

    const t = bar * barSec,
      unit = beat / 2;
    const at = (p) =>
      t +
      unit *
        (p +
          (p % 2 === 1
            ? id === "swing"
              ? 1 / 3
              : id === "lofi"
                ? 0.29
                : 0
            : 0));

    // Make space for the attack of real nylon strings. Build up the band in
    // stages and let the final chord decay without a synth drone under it.
    // Bass enters alone under the first line. Add percussion and keys on
    // subsequent bars, then open the full rhythm section at the chorus.
    const build = i / Math.max(1, count - 1);
    const intensity = ending
      ? 0
      : finale
        ? 1
        : chorus
          ? 0.94
          : pre
            ? 0.61 + 0.24 * build
            : second
              ? 0.66
              : i === 0
                ? 0
                : 0.22 + 0.31 * build;
    backing = intensity * (verse ? 0.42 : 0.64);
    vocal =
      instrumental || ending
        ? 0
        : chorus
          ? 0.68
          : verse
            ? 0.31 + 0.15 * build
            : 0.46;
    const rest = lift || (!ending && !chorus && i === count - 1);

    const pick = (p, k, amp, ring) => {
      if (guitarMode) return;
      const n = shape[k];
      pluckGuitar(
        ctx,
        mix.guitar,
        n.midi,
        n.string,
        at(p) + rng() * 0.008,
        amp,
        Math.min(steps - p + 0.17, ring) * unit,
        rng() * 3 - 1.5,
      );
    };
    const strum = (p, v, ring, up = false) =>
      (!guitarMode || end) &&
      brush(ctx, mix.guitar, shape, at(p), v, ring * unit, up, rng);
    const chordKeys = (kind, p, ring, v) =>
      shape
        .slice(1)
        .forEach((n, k) =>
          tone(kind, n.midi, at(p) + k * 0.009, unit * ring, v, k % 2),
        );
    const drums = (index, times, v) =>
      intensity &&
      times
        .filter((p) => !rest || p < steps - 2)
        .forEach((p, i) =>
          drum(
            index,
            at(p) + rng() * 0.007,
            v * intensity * (i % 2 ? 0.83 : 1),
          ),
        );
    if (guitarMode) {
      if (!end) {
        const level = finale
          ? 1.06
          : chorus
            ? 0.98
            : pre
              ? 0.8 + (0.18 * i) / count
              : second
                ? 0.83
                : 0.7 + 0.12 * build;
        if (rest || ending) {
          // Open an eighth-note gap before the downbeat. Let the thumb lead
          // the climb, then reverse the figure on the way home.
          for (let p = 0; p < steps - 1; p++) {
            const string = Math.min(
              shape.length - 1,
              Math.floor((p * shape.length) / (steps - 1)),
            );
            const note = shape[ending ? shape.length - 1 - string : string];
            pluckGuitar(
              ctx,
              mix.guitar,
              note.midi,
              note.string,
              at(p) + 0.003 * rng(),
              ending ? 0.48 : 0.46 + (0.29 * p) / (steps - 2),
              Math.min(unit * 3.5, (steps - 1 - p) * unit),
              rng() * 2 - 1,
            );
          }
        } else {
          guitarBar(
            ctx,
            mix.guitar,
            progression[j],
            guitarStyle,
            t,
            barSec,
            level,
            rng,
            steps,
          );
          if (chorus && i % 2 === 0 && guitarStyle !== "strum")
            brush(
              ctx,
              mix.guitar,
              shape.slice(-3),
              at(steps - 3),
              finale ? 0.38 : 0.31,
              1.7 * unit,
              true,
              rng,
            );
        }
      }
    } else if (!ending && ((verse && !i) || j === 1 || (finale && j % 2 === 0)))
      pickPattern(
        ctx,
        mix.guitar,
        x,
        shape,
        t,
        barSec / 8,
        id === "folk" ? 0.42 : id === "dream" ? 0.26 : 0.31,
        rng,
      );
    const resolution = progression[j].root;
    if (end) {
      strum(0, 0.63, steps + 2);
      chordKeys(id === "lofi" ? "piano" : "pad", 0, steps + 0.65, 0.051);
      tone("bell", closestTone([resolution], 73, 66, 78), at(1), barSec, 0.092);
    } else if (id === "folk") {
      const figure = (j + x) % 2 ? [0, 2, 3, 4, 3, 2] : [0, 3, 4, 1, 2, 3];
      figure.forEach((n, p) => pick(p, n, p % 2 ? 0.32 : 0.42, 3.1));
      if (chorus) {
        strum(2, 0.26, 1.6, true);
        strum(4, 0.25, 1.7, true);
        drums(2, [2, 4], 0.07);
      }
      if (bar % 2 === 0 || chorus) chordKeys("pad", 0, 6, 0.039);
      if (bar > 0) drums(0, [0], 0.14);
    } else if (id === "bossa") {
      for (const p of bar % 2 ? [1, 3, 6] : [0, 3, 5, 7]) {
        [2, 3, 4].forEach((k) => pick(p, k, 0.36, p === 0 ? 1.55 : 1.06));
      }
      pick(0, 0, 0.49, 2.5);
      pick(4, 1, 0.39, 2);
      if (chorus) chordKeys("piano", 3, 4, 0.064);
      drums(0, [0, 3, 4, 7], 0.146);
      drums(1, bar % 2 ? [2, 4] : [0, 3, 6], 0.066);
      drums(2, [0, 1, 2, 3, 4, 5, 6, 7], 0.067);
    } else if (id === "reggae") {
      // One drop on beat three, with short piano upbeats.
      for (const p of [1, 3, 5, 7]) chordKeys("piano", p, 0.51, 0.127);
      drums(0, [4], 0.27);
      drums(1, [4], 0.156);
      drums(2, chorus ? [0, 1, 3, 4, 5, 7] : [1, 3, 5, 7], 0.071);
      if (chorus) chordKeys("pad", 0, 6, 0.04);
    } else if (id === "swing") {
      chordKeys("piano", bar % 2 ? 1 : 0, 1.42, 0.13);
      chordKeys("piano", 3, 1.4, 0.09);
      chordKeys("piano", chorus ? 5 : 6, 1.05, 0.115);
      drums(2, [0, 2, 3, 4, 6, 7], 0.085);
      drums(1, [2, 6], 0.09);
      drums(0, [0, 4], 0.14);
    } else if (id === "rock") {
      for (const p of [0, 3, 4, 6]) {
        for (const n of shape.slice(0, 2))
          tone("synth", n.midi, at(p), unit * 1.35, 0.127, p % 2);
      }
      if (chorus) chordKeys("pad", 0, 7.8, 0.06);
      drums(0, bar % 2 ? [0, 3, 4, 5] : [0, 1, 4], 0.285);
      drums(1, [2, 6], 0.217);
      drums(2, chorus ? [0, 1, 2, 3, 4, 5, 6, 7] : [0, 2, 4, 6], 0.079);
    } else if (id === "ballad") {
      chordKeys("pad", 0, 8, 0.056);
      [0, -3, -2, -1, -2, -3].forEach((n, k) =>
        tone(
          "piano",
          shape.at(n).midi + (chorus ? 12 : 0),
          at([0, 1, 2, 4, 5, 6][k]),
          unit * 3.6,
          k % 3 ? 0.184 : 0.24,
          k % 2,
        ),
      );
      if (chorus) {
        drums(0, [0], 0.134);
        drums(2, [2, 6], 0.045);
      }
    } else if (id === "funk") {
      for (const p of [1.5, 3, 4.5, 7]) chordKeys("synth", p, 0.44, 0.097);
      if (chorus) chordKeys("piano", 2, 1.1, 0.13);
      drums(0, [0, 1.5, 3.5, 5], 0.247);
      drums(1, [2, 6], 0.17);
      drums(2, [0, 1, 1.5, 3, 4, 5, 5.5, 7], 0.07);
    } else if (id === "lofi") {
      chordKeys("piano", 0, 7, 0.135);
      chordKeys("piano", 5, 3, 0.097);
      if (chorus) strum(3, 0.27, 3.9, true);
      else [2, 4].forEach((k) => pick(6, k, 0.26, 1.86));
      drums(0, bar % 2 ? [0, 3, 5.5] : [0, 4, 5], 0.242);
      drums(1, [2, 6], 0.154);
      drums(2, chorus ? [0, 1, 2, 3, 4, 5, 6, 7] : [1, 3, 5, 7], 0.048);
    } else if (id === "pop") {
      for (const p of [1, 3, 5, 7]) strum(p, 0.32, 0.61, true);
      if (chorus) {
        chordKeys("synth", 0, 3, 0.064);
        chordKeys("synth", 4, 3, 0.064);
      }
      [0, 1, 2, 3, 4, 5, 6, 7].forEach((p) =>
        tone(
          "synth",
          shape.at([-3, -2, -1, -2][p % 4]).midi + (chorus ? 12 : 0),
          at(p),
          unit * 1.22,
          0.09,
          p % 2,
        ),
      );
      drums(0, [0, 2, 4, 6], 0.26);
      drums(1, [2, 6], 0.18);
      drums(2, [1, 3, 5, 7], 0.088);
    } else {
      chordKeys("pad", 0, 6.7, 0.074);
      const motif = [3, 4, 2, 4];
      [0, 1, 3, 5].forEach((p, k) =>
        tone(
          "bell",
          shape.at(motif[(k + x) % 4] - 5).midi + 12,
          at(p),
          unit * 4,
          0.092,
          k % 2,
        ),
      );
      if (chorus) {
        drums(0, [0, 3], 0.153);
        drums(2, [2, 5], 0.052);
        strum(3, 0.22, 2.95, true);
      } else pick(0, 0, 0.39, 5);
    }
    if (lift) {
      // Three short pickups, then clear the final eighth for the downbeat.
      for (const [k, p] of [steps - 3, steps - 2.5, steps - 2].entries())
        drum(1, at(p), 0.032 + k * 0.027);
    }
    if (chorus && !i) {
      drum(2, t, 0.103);
      if (guitarMode && guitarStyle !== "strum")
        brush(ctx, mix.guitar, shape, t, 0.36, beat * 1.75, false, rng);
    }
    const hits =
      ending || (verse && !i)
        ? [0]
        : rest
          ? style.bass.filter((p) => p < steps - 2)
          : style.bass;
    for (const [i, p] of hits.entries()) {
      const span = (i + 1 < hits.length ? at(hits[i + 1]) : t + barSec) - at(p);
      const entry = pattern.length ? pattern[bassIndex % pattern.length] : null;
      bassCues.push(
        bassPart(
          ctx,
          mix.bass,
          entry,
          progression[j],
          at(p),
          beat,
          bassIndex,
          end,
          span,
          (id === "dream" ? 0.73 : id === "pop" ? 1.05 : 0.91) *
            (ending ? 0.54 : 0.48 + 0.48 * intensity),
        ),
      );
      measure.bass.push({ pulse: p, midi: bassCues.at(-1).midi });
      bassIndex++;
    }
    // Each saved quartet answers the melody in turn, tuned to the current chord.
    const partsByPlayer = voices.filter((v) => Array.isArray(v));
    const quartet = partsByPlayer[bar % partsByPlayer.length];
    if (vocal && quartet && (chorus || second || pre))
      quartet.forEach((offset, i) => {
        if (offset < 0) return;
        const pitch = closestTone(triad, 52 + offset + i * 2, 49, 76);
        const pulse = Math.floor((i * steps) / 4);
        sing(
          pitch,
          "o",
          at(pulse),
          beat * (chorus ? 1.55 : 1.08),
          0.065,
          (i - 1.5) * 0.41,
        );
      });
    // Repeat a singable call and answer over the same changes on both
    // choruses. The intervening verse is lower and enters off the beat.
    const variation = (j + signature + (second ? 1 : 0)) % 4;
    const hook = i % 2 ? [0, 2, steps - 2] : [0, 1, 3, steps - 2];
    const rhythm = end
      ? [0]
      : ending
        ? [0, steps - 3]
        : chorus
          ? hook
          : pre
            ? [0, 2, steps - 2]
            : style.melody[variation].filter((p) => !rest || p < steps - 1);
    for (const [k, pulse] of rhythm.entries()) {
      const slot = (j % length) * 8 + pulse;
      const m = melody?.[slot];
      const guide = Number.isInteger(m) && m >= 0 && m < 6 ? m : fallback[slot];
      const contour =
        style.contour[(k + j * 2 + (signature % 3)) % style.contour.length];
      const center = chorus
        ? (i % 2 ? [71, 68, 65] : [65, 68, 72, 70])[k] + (guide - 2.5) * 0.57
        : pre
          ? 61 + (9 * (i + k / rhythm.length)) / count
          : ending
            ? 67 - 5 * k
            : style.range +
              (second ? -1 : 1) +
              contour * 0.69 +
              (guide - 2.5) * 0.98;
      const midi = end
        ? closestTone([resolution], 65, 58, 71)
        : closestTone(k && pulse % 2 ? tones : triad, center, 55, 76, previous);
      previous = midi;
      const onset = at(pulse) + 0.018 + rng() * 0.011;
      const next =
        k + 1 < rhythm.length ? at(rhythm[k + 1]) : at(steps - (rest ? 1 : 0));
      const len = end
        ? barSec + 0.4
        : Math.max(
            0.08,
            (next - at(pulse)) * (chorus ? 0.94 : second ? 0.77 : 0.88),
          );
      const answer = chorus && (k === 0 || len > beat * 0.67);
      const harmony = closestTone(triad, midi - 5, midi - 9, midi - 2);
      if (vocal) {
        const lineIndex = lyricIndex(form, onset);
        if (lastLine !== lineIndex) {
          lastLine = lineIndex;
          wordIndex = 0;
        }
        const words = (lines[lineIndex] || "").trim().split(/\s+/);
        const word = words[wordIndex++ % words.length] || "o";
        sing(midi, word, onset, len, style.level, 0);
        if (answer) {
          sing(harmony, "o", onset + 0.018, len, 0.052, -0.42);
          if (finale) sing(midi, "a", onset + 0.029, len, 0.04, 0.48);
        }
      }
      const lead =
        (chorus ? 0.73 : pre ? 0.65 : ending ? 0.52 : 0.61) * (k ? 0.9 : 1);
      pluckGuitar(
        ctx,
        mix.guitar,
        midi,
        midi >= 64 ? 5 : midi >= 59 ? 4 : 3,
        onset,
        lead,
        len + 0.02,
        rng() * 2 - 1,
      );
      if (finale && answer)
        pluckGuitar(ctx, mix.guitar, harmony, 3, onset + 0.016, 0.37, len, 0);
      measure.melody.push({ pulse, midi });
      if (vocal) cues.push({ at: onset, len, answer, chorus, bar });
    }
  }
  return { cues, bassCues, sheet };
}

if (typeof module !== "undefined")
  module.exports = {
    concertCast,
    chordFamilies,
    chordFamily,
    harmonize,
    guitarHarmony,
    guitarBar,
    nylonIntro,
    parts,
    voicing,
    pc,
    composition,
    lyricIndex,
    styles,
  };
