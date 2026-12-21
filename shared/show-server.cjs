// One short-lived venue per performance. Only musicians have the secret.
// The public ticket cannot be used to enter the Duo room or edit a song.
const day = 86400000;
const valid = (v) => typeof v === "string" && /^[\w-]{24}$/.test(v);
const clean = (s, n) =>
  typeof s === "string"
    ? Array.from(s.trim().replace(/[\x00-\x1f\u202a-\u202e]/g, ""))
        .slice(0, n)
        .join("")
    : "";
const failure = (status) => ({ status, data: { error: status } });
const seconds = (x) => Number.isInteger(x) && x >= 0 && x <= 300;
const validAccent = (n) => Number.isInteger(n) && n >= 0 && n < 6;
const eventTypes = ["heart", "rose", "clap", "fireworks", "rocket", "sheep"];
function progress(state, body, now) {
  const { rev, stage, picks } = body;
  if (
    !Number.isSafeInteger(rev) ||
    rev < 0 ||
    !Number.isInteger(stage) ||
    stage < 0 ||
    stage > 4
  )
    return false;
  if (rev < state.rev || (rev === state.rev && stage < state.stage))
    return true;
  if (
    stage >= 2 &&
    (!Array.isArray(picks) ||
      picks.length < 2 ||
      picks.length > 6 ||
      picks.some((n) => !Number.isInteger(n) || n < 0 || n >= 24))
  )
    return false;
  if (stage !== state.stage) {
    state.events = [];
    state.doors = stage === 4 ? now : 0;
    state.mixed = state.starts = 0;
    for (const visitor of state.people) visitor.ready = false;
  }
  state.rev = rev;
  state.stage = stage;
  state.title = clean(body.title, 64);
  state.picks = stage >= 2 ? picks : [];
  return true;
}
async function showAPI(
  store,
  body,
  { randomID, snapshot, limit, ip, now = Date.now() },
) {
  const { a, secret, ticket, visitor } = body;
  const musician = valid(secret);
  if (!musician && !valid(ticket)) return failure(400);
  if (["progress", "open", "delay", "mix", "skip"].includes(a) && !musician)
    return failure(403);
  if (a === "close") {
    if (!musician) return failure(403);
    await store.run("DELETE FROM shows WHERE secret=?", secret);
    return { status: 200, data: { closed: true } };
  }
  if (a === "open") {
    if (!limit("open-show" + ip, 50, 60000)) return failure(429);
    const state = {
      stage: 0,
      rev: -1,
      picks: [],
      title: "",
      people: [],
      events: [],
      next: 0,
      serial: 0,
      seconds: body.lobby === true ? 0 : 15,
      doors: 0,
      mixed: 0,
      starts: 0,
    };
    if (!progress(state, body, now)) return failure(400);
    await store.run("DELETE FROM shows WHERE seen<?", now - day);
    await store.run(
      "INSERT OR IGNORE INTO shows(ticket,secret,state,version,seen) VALUES(?,?,?,0,?)",
      randomID(),
      secret,
      JSON.stringify(state),
      now,
    );
  }
  if (a === "join" && !limit("entry" + ip, 90, 60000)) return failure(429);
  if (
    a === "event" &&
    !limit("emote" + (musician ? secret : visitor) + ip, 7, 1000)
  )
    return failure(429);
  for (let i = 0; i < 9; i++) {
    const row = await store.first(
      "SELECT ticket,state,version,seen FROM shows WHERE " +
        (musician ? "secret" : "ticket") +
        "=? AND seen>?",
      musician ? secret : ticket,
      now - day,
    );
    if (!row)
      return a === "progress" || (musician && a === "poll" && body.discover === true)
        ? { status: 200, data: { inactive: true } }
        : failure(404);
    const v = JSON.parse(row.state);
    const prevStage = v.stage;
    v.people = v.people.filter((t) => t.seen > now - 25000);
    let seat = null;
    if (!musician && a !== "info") {
      if (!valid(visitor)) return failure(403);
      seat = v.people.find((t) => t.visitor === visitor);
      if (a === "join") {
        const name = clean(body.name, 18);
        if (!name) return failure(400);
        if (!seat) {
          if (v.people.length >= 160) return failure(409);
          // Older clients go straight to soundcheck. New clients opt in from the dressing room.
          seat = { visitor, id: ++v.next, ready: false, attending: body.attending !== false };
          if (validAccent(body.accent)) seat.accent = body.accent;
          v.people.push(seat);
        }
        seat.name = name;
        seat.seen = now;
      } else if (!seat) return failure(401);
      if (now - seat.seen > 6500) seat.seen = now;
    }
    let score;
    if (a === "open" || a === "progress") {
      if (!progress(v, body, now)) return failure(400);
      if (v.stage !== prevStage) score = null;
    } else if (a === "delay" || a === "skip") {
      if (v.starts) return failure(409);
      if (a === "skip") v.seconds = 0;
      else if (seconds(body.seconds)) v.seconds = body.seconds;
      else return failure(400);
    } else if (a === "fanReady") {
      if (!seat) return failure(403);
      if (!validAccent(body.accent)) return failure(400);
      seat.accent = body.accent;
      seat.attending = true;
    } else if (a === "leave" && seat) {
      v.people = v.people.filter((t) => t !== seat);
    } else if (a === "mix") {
      if (v.stage !== 4 || body.rev !== v.rev) return failure(409);
      if (!v.mixed) {
        const song = snapshot(body);
        if (
          !song ||
          JSON.stringify(song.game.picks.map((t) => t.x)) !==
            JSON.stringify(v.picks)
        )
          return failure(400);
        score = JSON.stringify(song);
        v.mixed = now;
      }
    } else if (a === "ready" && seat) {
      if (v.mixed && body.mixed === v.mixed) seat.ready = true;
    } else if (a === "event") {
      const { kind, index } = body;
      if (kind === "mic" || kind === "dance") {
        if (
          v.stage < 2 ||
          (v.stage === 4 && (!v.starts || now < v.starts)) ||
          !v.picks.includes(index)
        )
          return failure(409);
      } else if (!eventTypes.includes(kind)) return failure(400);
      v.events = v.events.filter((e) => now - e.at < 3500).slice(-35);
      v.events.push({
        seq: ++v.serial,
        at: now,
        by: seat?.id || 0,
        kind,
        index: kind === "mic" || kind === "dance" ? index : undefined,
        nonce: valid(body.nonce) ? body.nonce : undefined,
      });
    } else if (!["join", "info", "poll", "score"].includes(a))
      return failure(400);
    // Players are ready when the mix arrives. Allow a bounded catch-up for
    // guests that are still rendering, so a disconnected phone can't block everyone.
    const until = v.doors ? v.doors + 1000 * v.seconds : 0;
    if (
      v.mixed &&
      !v.starts &&
      now >= until &&
      (now >= v.mixed + 8000 || v.people.every((t) => t.attending === false || t.ready))
    ) {
      v.starts = now + 3550;
    }
    const state = JSON.stringify(v);
    const changed =
      state !== row.state ||
      score !== undefined ||
      (musician && now - row.seen > 60000);
    if (changed) {
      const result = await store.run(
        "UPDATE shows SET state=?,version=version+1,seen=?,score=CASE WHEN ? THEN ? ELSE score END WHERE ticket=? AND version=?",
        state,
        now,
        score === undefined ? 0 : 1,
        score ?? null,
        row.ticket,
        row.version,
      );
      if (!result.meta.changes) continue;
    }
    // Unchanged polls still renew presence and release the scheduled countdown.
    // Never omit seats or events on a new join, version change or a missed event.
    const version = row.version + Number(changed);
    if (a === "poll" && body.version === version && body.after === v.serial && body.ticket === row.ticket)
      return {status:200,data:{unchanged:true,now:Date.now()}};
    const out = {
      ticket: row.ticket,
      version,
      now: Date.now(),
      stage: v.stage,
      title: v.title,
      seconds: v.seconds,
      until,
      mixed: v.mixed,
      starts: v.starts,
    };
    if (a !== "info") {
      out.me = seat?.id || 0;
      out.picks = v.picks;
      if (seat) out.attending = seat.attending !== false;
      out.people = v.people.map(({ id, name, accent }) => ({ id, name, accent }));
      out.serial = v.serial;
      out.events = v.events.filter(
        (e) => e.seq > body.after && now - e.at < 3500,
      );
      if (a === "score" && v.mixed && seat?.attending !== false) {
        const saved = await store.first(
          "SELECT score FROM shows WHERE ticket=? AND version>=?",
          row.ticket,
          row.version,
        );
        if (saved?.score) out.score = JSON.parse(saved.score);
      }
    }
    return { data: out, status: 200 };
  }
  return failure(409);
}
module.exports = { showAPI };
