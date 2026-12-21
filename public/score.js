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
// independent meter, bass rhythm, melody and guitar accents.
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
  },
  {
    id: "pop",
    name: "Acoustic pop",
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
  },
  {
    id: "ballad",
    name: "Acoustic ballad",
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

// Open with the player's voicing. One leisurely thumb roll, a breath,
// then a picked response. Let it ring on its own.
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

// The offline player and the remote composer speak the same language:
// four notes, a three-note answer, and a related lower verse.
function localGuitarPhrase(signature, key, minor, legacy) {
  const third = minor ? 3 : 4;
  const shapes = [
    [third, 7, 12, 7, 9, 7, 2],
    [7, third, 7, 9, 7, third, 0],
    [0, 7, 9, 7, third, 2, 0],
    [7, 9, 12, 9, 7, 2, third],
    [third, 2, 7, third, 7, 9, 7],
    [7, 12, 9, 7, third, 7, 2],
  ];
  const base = closestTone([key], 60, 55, 66);
  const hook = shapes[signature % shapes.length].map((n, i) => {
    const offset =
      Array.isArray(legacy) && Number.isInteger(legacy[i]) ? legacy[i] - 2 : 0;
    return Math.min(76, base + n + offset);
  });
  return {
    hook,
    verse: [base, base + third, base + 2, base],
    rhythm: (signature >>> 5) % 3,
  };
}

function hookPulses(steps, rhythm, answer) {
  const patterns =
    steps === 6
      ? [
          [
            [0, 1, 2, 4],
            [0, 2, 4],
          ],
          [
            [0, 1, 3, 4],
            [0, 1, 3],
          ],
          [
            [0, 2, 3, 4],
            [0, 2, 3],
          ],
        ]
      : [
          [
            [0, 1, 3, 5],
            [0, 2, 4],
          ],
          [
            [0, 2, 3, 6],
            [0, 3, 5],
          ],
          [
            [0, 3, 4, 6],
            [0, 2, 5],
          ],
        ];
  return patterns[rhythm][answer ? 1 : 0];
}

// Keep the contour across chord changes. Preserve a repeated pitch when
// it was deliberate, but avoid flattening a rising figure into one note.
function fitLead(chord, target, previous, move, strong) {
  const pool = strong ? chord.triad : chord.tones;
  const options = pool.filter((n) => n !== pc(previous));
  const same = Math.abs(move) < 2;
  const preferred = !same && options.length ? options : pool;
  const low = Math.max(55, previous - 7),
    high = Math.min(76, previous + 7);
  const pitch = closestTone(preferred, target, low, high, previous);
  return preferred.includes(pc(pitch))
    ? pitch
    : closestTone(pool, target, 55, 76, previous);
}

// A second hand answers the fingerpicking without covering the main tune.
function guitarAccent(ctx, out, chord, id, at, unit, level, rng) {
  const positions = {
    folk: [2, 4],
    bossa: [3, 6],
    lofi: [3],
    pop: [2, 6],
    dream: [4],
    reggae: [1, 3, 5, 7],
    swing: [3, 7],
    rock: [0, 4],
    ballad: [5],
    funk: [1, 4, 7],
  }[id];
  const short = ["funk", "reggae", "bossa", "swing"].includes(id);
  const strings =
    id === "rock" ? chord.shape.slice(0, 2) : chord.shape.slice(-3);
  for (const p of positions) {
    brush(
      ctx,
      out,
      strings,
      at(p) + rng() * 0.009,
      level * (short ? 0.23 : 0.27),
      unit * (short ? 0.52 : 1.65),
      id !== "rock",
      rng,
    );
  }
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
  const phrase = melody?.hook
    ? melody
    : localGuitarPhrase(signature, key, minor, melody);
  const rng = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const cues = [],
    bassCues = [],
    sheet = { key, minor, measures: [] };
  const parts = voices.filter(Array.isArray);
  let previous = style.range,
    lastTarget = previous,
    bassIndex = 0;
  const unit = beat / 2;
  for (let bar = 0; bar < bars; bar++) {
    const { section, i, chord: j } = timeline[bar],
      { kind, count } = section;
    const ending = kind === "outro",
      end = bar === bars - 1,
      pre = kind === "pre",
      second = kind === "verse2";
    const finale = kind === "final",
      chorus = kind === "chorus" || finale;
    const rest = (pre || second) && i === count - 1;
    const chord = progression[j],
      { root, shape, tones, symbol, triad } = chord;
    const measure = { root, tones, symbol, melody: [], bass: [] };
    sheet.measures.push(measure);
    const t = bar * barSec;
    const at = (p) =>
      t +
      unit *
        (p +
          (p % 2 === 1
            ? id === "swing"
              ? 1 / 3
              : id === "lofi"
                ? 0.13
                : 0
            : 0));
    if (kind === "intro") {
      measure.melody = nylonIntro(
        ctx,
        mix.guitar,
        shape,
        t,
        beat,
        steps,
        i,
        count === 1,
        rng,
      );
      continue;
    }
    // Leave a breath before both choruses. Roll back down the strings on
    // the way out and let the very last voicing ring in full.
    const level = finale
      ? 0.95
      : chorus
        ? 0.86
        : pre
          ? 0.71 + (i / count) * 0.15
          : second
            ? 0.71
            : 0.62 + (0.07 * i) / count;
    if (end) {
      brush(ctx, mix.guitar, shape, t, 0.58, barSec + 0.4, false, rng);
    } else if (rest || ending) {
      for (let p = 0; p < steps - 1; p++) {
        const string = Math.floor((p * shape.length) / (steps - 1));
        const n = ending ? shape.at(-1 - string) : shape[string];
        pluckGuitar(
          ctx,
          mix.guitar,
          n.midi,
          n.string,
          at(p) + rng() * 0.006,
          ending ? 0.37 : 0.36 + (0.26 * p) / (steps - 2),
          Math.min(unit * 3.2, at(steps - 1) - at(p)),
          rng() * 3 - 1.5,
        );
      }
    } else {
      guitarBar(
        ctx,
        mix.guitar,
        chord,
        guitarStyle,
        t,
        barSec,
        level,
        rng,
        steps,
      );
      if (chorus || second || pre)
        guitarAccent(ctx, mix.guitar, chord, id, at, unit, level, rng);
    }

    // Leave the low register to the thumb unless a player saved a bass take.
    if (pattern.length) {
      const hits =
        ending || (kind === "verse1" && !i)
          ? [0]
          : style.bass.filter((p) => !rest || p < steps - 2);
      for (const [index, p] of hits.entries()) {
        const span = at(hits[index + 1] ?? (rest ? steps - 1 : steps)) - at(p);
        const entry = pattern[bassIndex % pattern.length];
        const hit = bassPart(
          ctx,
          mix.bass,
          entry,
          chord,
          at(p),
          beat,
          bassIndex++,
          end,
          span,
          ending ? 0.53 : level * 0.91,
        );
        bassCues.push(hit);
        measure.bass.push({ pulse: p, midi: hit.midi });
      }
    }

    // Play any saved four-part gestures as a quiet second guitar.
    const quartet = parts[bar % parts.length];
    if (quartet && (second || finale) && !rest) {
      quartet.forEach((offset, n) => {
        if (offset < 0) return;
        const pitch = closestTone(triad, 52 + offset + n * 2, 50, 70);
        pluckGuitar(
          ctx,
          mix.guitar,
          pitch,
          n + 1,
          at(Math.floor((n * steps) / 4)) + 0.024,
          0.23,
          unit * 1.6,
          -2,
        );
      });
    }
    if (chorus && !i) {
      previous = lastTarget = phrase.hook[0];
    }
    const answer = i % 2 === 1;
    const words = lines[lyricIndex(form, t)]?.trim().split(/\s+/).length ?? 0;
    const variant = (j + signature + (second ? 1 : 0)) % 4;
    const rhythm = end
      ? [0]
      : ending
        ? [0, steps - 3]
        : chorus
          ? hookPulses(steps, phrase.rhythm, answer)
          : pre
            ? [0, 2, steps - 2]
            : style.melody[variant]
                .filter((p) => !rest || p < steps - 2)
                .slice(0, words && words <= 3 ? 3 : 5);
    for (const [k, pulse] of rhythm.entries()) {
      const contour =
        style.contour[(k + j * 2 + signature) % style.contour.length];
      const target = chorus
        ? phrase.hook[(answer ? 4 : 0) + k]
        : pre
          ? 60 + (9 * (i + k / rhythm.length)) / count
          : ending
            ? 67 - 5 * k
            : phrase.verse[(k + i) % 4] +
              contour * 0.46 +
              (style.range - 64) * 0.6 +
              (second ? 2 : 0);
      const move = target - lastTarget;
      const midi = end
        ? closestTone([root], 62, 55, 70)
        : fitLead(chord, target, previous, move, pulse % 2 === 0);
      const shift = midi - previous;
      const next = rhythm[k + 1] ?? (rest ? steps - 1 : steps);
      const onset = at(pulse) + 0.008 + rng() * 0.014;
      const space = at(next) - onset;
      const last = k === rhythm.length - 1;
      const len = end
        ? barSec + 0.24
        : Math.max(
            0.075,
            space * (last && !answer ? 0.78 : chorus ? 0.97 : 0.89),
          );
      const legato =
        k > 0 &&
        Math.abs(shift) <= 3 &&
        shift !== 0 &&
        pulse - rhythm[k - 1] <= 2 &&
        rng() < 0.66;
      const slide = legato
        ? -shift * 100
        : !k && (chorus || pre) && shift
          ? -Math.sign(shift) * (40 + rng() * 38)
          : 0;
      const vibrato = len > 0.42 ? 5 + rng() * 6 : 0;
      const power =
        (ending ? 0.51 : chorus ? 0.89 : pre ? 0.72 : 0.66) *
        (k === 0 ? 1 : legato ? 0.76 : 0.88) *
        (0.96 + rng() * 0.08);
      const low = legato ? Math.min(previous, midi) : midi;
      pluckGuitar(
        ctx,
        mix.guitar,
        midi,
        low >= 64 ? 5 : low >= 59 ? 4 : 3,
        onset,
        power,
        len,
        rng() * 3 - 1.5,
        { slide, legato, vibrato },
      );
      if (finale && (answer || last)) {
        const harmony = closestTone(
          tones.filter((n) => n !== pc(midi)),
          midi - 4,
          49,
          midi - 2,
        );
        pluckGuitar(ctx, mix.guitar, harmony, 2, onset + 0.016, 0.34, len, -2);
      }
      measure.melody.push({ pulse, midi });
      if (!instrumental)
        cues.push({ at: onset, len, answer: answer || k > 1, chorus, bar });
      previous = midi;
      lastTarget = target;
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
