import { safePhrase } from "./composer.mjs";
import { validVoices, validGuitar, validTempo } from "./game.cjs";
const str = (s, n) => (typeof s === "string" ? s.trim().slice(0, n) : "");
const between = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
const validId = (v) =>
  typeof v === "string" && /^[a-zA-Z0-9_-]{16,48}$/.test(v);
export function snapshot(data) {
  const { game, plan } = data;
  if (!game || !Array.isArray(game.names) || !between(game.names.length, 1, 2))
    return;
  const { names, picks, notes, bass, voices, guitarMode, guitarStyle } = game;
  if (game.loopBpm !== undefined && !validTempo(game.loopBpm)) return;
  const instrumental = game.instrumental === true;
  if (
    (guitarMode !== undefined || guitarStyle !== undefined) &&
    !validGuitar(guitarMode, guitarStyle)
  )
    return;
  const owner = (v) => (between(v, 0, names.length - 1) ? v : 0);
  if (
    !Array.isArray(picks) ||
    !between(picks.length, 2, 6) ||
    !picks.every((t) => between(t?.x, 0, 23))
  )
    return;
  if (
    !Array.isArray(notes) ||
    !(instrumental ? notes.length === 0 : between(notes.length, 1, 24)) ||
    !notes.every((t) => str(t?.text, 350))
  )
    return;
  if (
    !Array.isArray(bass) ||
    bass.length > 32 ||
    !bass.every((t) => between(t?.x, 0, 3))
  )
    return;
  const song = {
    stage: 4,
    title: str(data.title, 64) || str(notes[0]?.text, 40) || "DOOME",
    ...(guitarMode ? { guitarMode, guitarStyle } : {}),
    ...(validTempo(game.loopBpm) ? { loopBpm: game.loopBpm } : {}),
    ...(instrumental ? { instrumental } : {}),
    names: names.map((n) => str(n, 18) || "DOOME"),
    picks: picks.map((t) => ({ x: t.x, p: owner(t.p) })),
    notes: notes.map((t, id) => ({
      p: owner(t.p),
      text: str(t.text, 350),
      id,
    })),
    bass: bass.map((t) => ({
      p: owner(t.p),
      x: t.x,
      curve:
        Array.isArray(t.curve) &&
        t.curve.length === 24 &&
        t.curve.every((n) => between(n, -100, 100))
          ? t.curve
          : undefined,
      ms: between(t.ms, 105, 6000) ? t.ms : undefined,
    })),
    voices: instrumental
      ? []
      : names.map((_, i) => (validVoices(voices?.[i]) ? voices[i] : null)),
    ready: [],
    v: 0,
  };
  return {
    game: song,
    mix: str(data.mix, 16),
    plan: plan
      ? {
          phrase: safePhrase(plan.phrase),
          bpm: between(plan.bpm, 65, 140) ? plan.bpm : undefined,
          melody: Array.isArray(plan.melody)
            ? plan.melody.slice(0, 48).map((n) => (between(n, 0, 5) ? n : null))
            : undefined,
          art: Array.isArray(plan.art)
            ? plan.art
                .slice(0, 35)
                .filter(
                  (a) =>
                    /^#[a-fA-F0-9]{6}$/.test(a?.fill) &&
                    typeof a.d === "string" &&
                    /^[MLHVCSQTAZ0-9., +-]+$/i.test(a.d),
                )
                .map((a) => ({ fill: a.fill, d: a.d.slice(0, 1200) }))
            : undefined,
        }
      : null,
  };
}
