const cheerTypes = ["heart", "rose", "clap", "fireworks", "rocket", "sheep"];
function fresh() {
  return {
    stage: 0,
    picks: [],
    notes: [],
    bass: [],
    ready: [],
    names: [],
    title: "",
    voices: [],
    v: 0,
  };
}
// New games share all stages. Preserve private lyrics in unexpired legacy rooms.
function canAdvance(s) {
  if (s.stage === 1) {
    if (s.picks.length < 2 || s.picks.length > 4) return false;
    return (
      s.names.length === 1 ||
      s.names.every((_, p) => {
        const count = s.picks.filter((t) => t.p === p).length;
        return count >= 1 && count <= 2;
      })
    );
  }
  if (s.stage === 2)
    return s.blind
      ? s.names.every((_, p) =>
          s.hidden?.p === p
            ? s.hidden.notes > 0
            : s.notes.some((t) => t.p === p),
        )
      : s.notes.length > 0;
  return s.stage === 3;
}
function playerView(s, p) {
  if (!s.blind || s.stage === 4) return s;
  const partner = 1 - p,
    mine = (t) => t.p === p;
  return {
    ...s,
    notes: s.notes.filter(mine),
    bass: s.bass.filter(mine),
    voices: s.voices.map((v, i) => (i === p ? v : null)),
    hidden: {
      p: partner,
      notes: s.notes.filter((t) => !mine(t)).length,
    },
  };
}
function validVoices(v) {
  return (
    Array.isArray(v) &&
    v.length === 4 &&
    v.every((i) => Number.isInteger(i) && i >= -1 && i <= 12)
  );
}
function change(s, p, a, x) {
  let n = s.names.length;
  if (!Number.isInteger(p) || p < 0 || p >= n) return;
  // A delayed tap can only affect the stage on which it was made.
  if (
    n === 2 &&
    ["start", "next", "unready"].includes(a) &&
    x?.stage !== s.stage
  )
    return;
  if (s.stage === 1 && ["pick", "place", "return", "reorder"].includes(a)) {
    const sheep = typeof x === "number" ? x : x?.sheep;
    if (!Number.isInteger(sheep) || sheep < 0 || sheep >= 24 || p < 0 || p >= n)
      return;
    const own = s.picks.findIndex((t) => t.x === sheep && t.p === p);
    if (a === "reorder") {
      // Move by identity so a concurrent pick can't move another player's sheep.
      if (
        own < 0 ||
        !Number.isInteger(x.to) ||
        x.to < 0 ||
        x.to >= s.picks.length ||
        own === x.to
      )
        return;
      const [moved] = s.picks.splice(own, 1);
      s.picks.splice(x.to, 0, moved);
    } else if (a === "return" || (a === "pick" && own >= 0)) {
      if (own < 0) return;
      s.picks.splice(own, 1);
    } else {
      if (
        s.picks.some((t) => t.x === sheep) ||
        s.picks.length >= 4 ||
        s.picks.filter((t) => t.p === p).length >= (n === 1 ? 4 : 2)
      )
        return;
      s.picks.push({ p, x: sheep });
    }
    s.ready = s.ready.filter((i) => i !== p);
  } else if (
    s.stage === 2 &&
    a === "save" &&
    typeof x?.text === "string" &&
    x.text.trim()
  ) {
    let t = s.notes.find((t) => t.id === x.id);
    const color =
      Number.isInteger(x.color) && x.color >= 0 && x.color < 4 ? x.color : 0;
    if (x.id != null && (!t || t.p !== p)) return;
    if (t) {
      t.text = x.text.slice(0, 350);
      t.color = color;
    } else if (s.notes.filter((v) => !s.blind || v.p === p).length < 12)
      s.notes.push({ p, id: s.v, text: x.text.slice(0, 350), color });
    s.ready = s.ready.filter((i) => i !== p);
  } else if (s.stage === 2 && a === "delete") {
    if (!s.notes.some((t) => t.id === x && t.p === p)) return;
    s.notes = s.notes.filter((t) => t.id !== x || t.p !== p);
    s.ready = s.ready.filter((i) => i !== p);
  } else if (s.stage === 3 && a === "voices" && validVoices(x)) {
    s.voices ??= [];
    s.voices[p] = x;
    s.ready = s.ready.filter((i) => i !== p);
  } else if (a === "previous" && n === 1 && s.stage >= 2 && s.stage <= 4) {
    s.stage--;
    s.ready = [];
  } else if (s.stage === 3 && a === "bassRun") {
    if (Array.isArray(x) && x.length <= 16)
      for (const note of x) change(s, p, "bass", note);
    return;
  } else if (s.stage === 3 && a === "bass") {
    const index = typeof x === "number" ? x : x?.x;
    if (!Number.isInteger(index) || index < 0 || index > 3) return;
    const entry = { p, x: index };
    if (typeof x === "object") {
      if (
        !Array.isArray(x.curve) ||
        x.curve.length !== 24 ||
        !x.curve.every((n) => Number.isInteger(n) && Math.abs(n) <= 100)
      )
        return;
      entry.curve = x.curve.slice();
      if (Number.isInteger(x.ms))
        entry.ms = Math.max(105, Math.min(6000, x.ms));
    }
    if (s.blind && s.bass.filter((t) => t.p === p).length >= 16)
      s.bass.splice(
        s.bass.findIndex((t) => t.p === p),
        1,
      );
    s.bass = [...s.bass.slice(-31), entry];
    s.ready = s.ready.filter((i) => i !== p);
  } else if (s.stage === 3 && a === "clearBass") {
    s.bass = s.blind ? s.bass.filter((t) => t.p !== p) : [];
    s.ready = [];
  } else if (s.stage === 3 && a === "undo") {
    let i = s.bass.findLastIndex((t) => t.p === p);
    if (i < 0) return;
    s.bass.splice(i, 1);
    s.ready = s.ready.filter((i) => i !== p);
  } else if (a === "unready") {
    if (!s.ready.includes(p)) return;
    s.ready = s.ready.filter((i) => i !== p);
  } else if (
    (a === "start" && !s.stage && n === 2) ||
    (a === "next" && canAdvance(s))
  ) {
    if (s.ready.includes(p)) return;
    s.ready.push(p);
    if (s.ready.length === n) {
      s.stage++;
      s.ready = [];
    }
  } else return;
  s.v++;
}
if (typeof module !== "undefined")
  module.exports = {
    fresh,
    change,
    canAdvance,
    cheerTypes,
    playerView,
    validVoices,
  };
