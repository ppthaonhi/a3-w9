const allowedActions = new Set([
  "preview",
  "edit",
  "idea",
  "pin",
  "trash",
  "record",
  "listen",
  "clear",
  "undo",
  "choir",
  "saved",
  "ready",
  "stop",
  "shuffle",
  "chords",
  "cancel",
  "return",
]);
export function liveInput(v, stage) {
  const index = (n, max) => Number.isInteger(n) && n >= 0 && n < max;
  const amount = (n, lo, hi) =>
    Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : 0;
  const item = {};
  if (stage === 1 && index(v?.held?.i, 24)) {
    const { i, x, y, zone } = v.held;
    item.held = {
      i,
      x: amount(x, 0, 1),
      y: amount(y, 0, 1),
      zone: zone === "pen" || zone === "target" ? zone : "self",
    };
  }
  if (stage === 3 && Array.isArray(v?.strings)) {
    item.strings = v.strings
      .filter((n) => index(n?.i, 4))
      .slice(0, 4)
      .map((n) => ({ i: n.i, bend: amount(n.bend, -1, 1) }));
  }
  if (allowedActions.has(v?.action)) item.action = v.action;
  if (stage === 1 && v?.action === "chords" && index(v.family, 5))
    item.family = v.family;
  if (stage === 1 && v?.action === "preview" && index(v.sample, 24))
    item.sample = v.sample;
  if (stage === 2 && Number.isSafeInteger(v?.paper) && v.paper >= 0)
    item.paper = v.paper;
  return item;
}
