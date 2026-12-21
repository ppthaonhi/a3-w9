const allowedActions = new Set([
  "preview",
  "edit",
  "idea",
  "pin",
  "trash",
  "drafts",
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
function liveInput(v, stage) {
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

// SDP is only used to negotiate a browser data channel. No audio/video
// tracks, saved lyrics, player tokens or room state are exchanged here.
function cleanSignal(x) {
  if (typeof x?.key !== "string" || !/^[0-9a-f]{24}$/.test(x.key)) return null;
  const sdp = x.sdp;
  if (
    typeof sdp !== "string" ||
    sdp.length > 12000 ||
    !sdp.startsWith("v=0") ||
    !/^m=application \d+ (?:UDP\/)?DTLS\/SCTP /m.test(sdp) ||
    (sdp.match(/^m=/gm) || []).length !== 1
  )
    return null;
  return { key: x.key, sdp };
}
if (typeof module !== "undefined") module.exports = { liveInput, cleanSignal };
