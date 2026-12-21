const cheerTypes = ["heart", "rose", "clap", "fireworks", "rocket", "sheep"];
const guitarStyles = [
  "flock",
  "tremolo",
  "finger",
  "strum",
  "bossa",
  "classical",
  "muted",
];
function validTempo(bpm) {
  return Number.isInteger(bpm) && bpm >= 60 && bpm <= 180;
}
function validGuitar(mode, style) {
  return (
    (mode === "original" || mode === "suggested") &&
    guitarStyles.includes(style)
  );
}
// Never publish unused writing or choir takes in an instrumental.
function songParts(state) {
  const { names, picks, bass, guitarMode, guitarStyle } = state;
  const instrumental = state.instrumental === true;
  return {
    names,
    picks,
    bass,
    guitarMode,
    guitarStyle,
    ...(validTempo(state.loopBpm) ? { loopBpm: state.loopBpm } : {}),
    instrumental,
    notes: instrumental ? [] : state.notes,
    voices: instrumental ? [] : state.voices,
  };
}
function fresh() {
  return {
    stage: 0,
    picks: [],
    guitarMode: "original",
    guitarStyle: "finger",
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
        return count <= 2;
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
  return s.stage === 3 && !s.recordReady?.length;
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
// A saved take contains only its owner's part. Merge it with the latest room
// in one operation so a failed restore can never erase a collaborator's work.
function restoreTake(s, p, take) {
  if (take?.stage !== s.stage || !Array.isArray(take.items)) return false;
  const key = [null, "picks", "notes", "bass"][s.stage];
  if (!key) return false;
  const peers = s[key].filter((t) => t.p !== p);
  const otherCount = s.blind && s.stage !== 1 ? 0 : peers.length;
  const limit = [0, 4, 12, s.blind ? 16 : 32][s.stage];
  if (otherCount + take.items.length > limit) return false;
  const part = [];
  let extra = 0;
  if (s.stage === 1) {
    if (s.names.length === 2 && take.items.length > 2) return false;
    const used = new Set(peers.map((t) => t.x));
    for (const x of take.items) {
      if (!Number.isInteger(x) || x < 0 || x >= 24 || used.has(x)) return false;
      used.add(x);
      part.push({ p, x });
    }
  } else if (s.stage === 2) {
    for (const item of take.items) {
      if (
        typeof item?.text !== "string" ||
        !item.text.trim() ||
        item.text.length > 350 ||
        !Number.isInteger(item.color) ||
        item.color < 0 ||
        item.color > 3
      )
        return false;
      part.push({ p, id: s.v + extra++, text: item.text, color: item.color });
    }
  } else {
    if (take.voices !== null && !validVoices(take.voices)) return false;
    // Use the normal recorder's pitch, bend and duration checks.
    for (const note of take.items) {
      const entry = bassEntry(p, note);
      if (!entry) return false;
      part.push(entry);
    }
  }
  let at = 0;
  const merged = [];
  for (const current of s[key]) {
    if (current.p !== p) merged.push(current);
    else if (at < part.length) merged.push(part[at++]);
  }
  // Undo can return a player's entries to their original slots. Never replace a peer.
  if (
    s.stage <= 2 &&
    Array.isArray(take.slots) &&
    take.slots.length === part.length
  ) {
    const restored = peers.slice();
    for (let i = 0; i < part.length; i++) {
      const pos = take.slots[i];
      if (
        !Number.isInteger(pos) ||
        pos < 0 ||
        pos >= limit ||
        (i && pos <= take.slots[i - 1])
      )
        return false;
      restored.splice(pos, 0, part[i]);
    }
    s[key] = restored;
  } else s[key] = merged.concat(part.slice(at));
  if (s.stage === 3) {
    s.voices ??= [];
    s.voices[p] = take.voices?.slice() ?? null;
  }
  if (
    s.stage === 1 &&
    s.names.length === 1 &&
    validGuitar(take.guitarMode, take.guitarStyle)
  ) {
    s.guitarMode = "original";
    s.guitarStyle = take.guitarStyle === "flock" ? "finger" : take.guitarStyle;
    if (validTempo(take.loopBpm)) s.loopBpm = take.loopBpm;
    else delete s.loopBpm;
  }
  delete s.skipPending;
  s.v += Math.max(0, extra - 1);
  s.ready = [];
  return true;
}
function bassEntry(p, x) {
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
    if (Number.isInteger(x.ms)) entry.ms = Math.max(105, Math.min(6000, x.ms));
  }
  return entry;
}
function resetRecorder(s) {
  s.recordReady = [];
  s.recordRound = (s.recordRound ?? 0) + 1;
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
  // Discard pending skip votes from sessions started before lyrics became required.
  if (s.stage === 2 && s.skipPending) {
    delete s.skipPending;
    s.ready = [];
  }
  // Each player has one vote for the current take. Stage votes are separate.
  if (a === "recordReady" || a === "recordStop") {
    if (n !== 2 || s.stage !== 3 || x?.round !== (s.recordRound ?? 0)) return;
    const votes = s.recordReady || [];
    if (a === "recordReady") {
      if (votes.includes(p) || s.ready.length) return;
      s.recordReady = [...votes, p];
    } else {
      if (!votes.includes(p)) return;
      if (votes.length === 1) a = "cancelRecording";
      resetRecorder(s);
    }
  } else if (
    a === "tempo" &&
    [1, 2, 3].includes(s.stage) &&
    !s.recordReady?.length
  ) {
    if (x !== null && !validTempo(x)) return;
    if ((s.loopBpm ?? null) === x) return;
    if (x === null) delete s.loopBpm;
    else s.loopBpm = x;
    s.ready = [];
  } else if (a === "guitar" && s.stage === 1) {
    if (
      !guitarStyles.includes(x?.guitarStyle) ||
      x.guitarStyle === "flock" ||
      x.guitarStyle === s.guitarStyle
    )
      return;
    s.guitarStyle = x.guitarStyle;
    s.guitarMode = "original";
    s.ready = [];
  } else if (a === "replace" && s.stage === 1) {
    const slot = s.picks.find((t) => t.p === p && t.x === x?.from);
    if (
      !slot ||
      !Number.isInteger(x.to) ||
      x.to < 0 ||
      x.to >= 24 ||
      s.picks.some((t) => t.x === x.to)
    )
      return;
    slot.x = x.to;
    s.ready = [];
  } else if (a === "undoEdit" || a === "clearPart") {
    if (![1, 2].includes(s.stage) || !restoreTake(s, p, x)) return;
  } else if (a === "restoreTake") {
    if (!restoreTake(s, p, x)) return;
  } else if (
    s.stage === 1 &&
    ["pick", "place", "return", "reorder"].includes(a)
  ) {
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
    s.ready = [];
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
    if (s.stage === 3) delete s.instrumental;
    s.stage--;
    s.ready = [];
  } else if (s.stage === 3 && a === "bassRun") {
    if (Array.isArray(x) && x.length <= 16)
      for (const note of x) change(s, p, "bass", note);
    return;
  } else if (s.stage === 3 && a === "bass") {
    if (n === 2) {
      // A delayed gesture must not land in a later take.
      if (s.recordReady?.length !== 2 || x?.round !== (s.recordRound ?? 0))
        return;
      x = x.note;
    }
    const entry = bassEntry(p, x);
    if (!entry) return;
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
  if (
    s.stage === 3 &&
    s.recordReady?.length &&
    ["clearBass", "restoreTake", "voices"].includes(a)
  )
    resetRecorder(s);
  // Upgrade active sessions while leaving finished, previously shared albums intact.
  if (s.stage < 4) {
    s.guitarMode = "original";
    if (!s.guitarStyle || s.guitarStyle === "flock") s.guitarStyle = "finger";
  }
  s.v++;
  // Confirmed edits only. Gestures and private drafts never enter this feed.
  if (
    n === 2 &&
    !s.blind &&
    s.stage >= 1 &&
    s.stage <= 3 &&
    !["bass", "start"].includes(a)
  ) {
    const action = a === "save" && x?.id != null ? "editVerse" : a;
    const events = s.events || [];
    s.events = [...events.slice(-7), { v: s.v, p, action, stage: s.stage }];
  }
  if (s.stage === 4) {
    delete s.events;
    delete s.recordReady;
    delete s.recordRound;
  }
}
if (typeof module !== "undefined")
  module.exports = {
    fresh,
    change,
    canAdvance,
    cheerTypes,
    playerView,
    validVoices,
    validGuitar,
    validTempo,
    songParts,
  };
