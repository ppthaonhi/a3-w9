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
const validAccent = (n) => Number.isInteger(n) && n >= 0 && n < 6;
function validLook(body) {
  return (
    validAccent(body.accent) &&
    (body.fleece === undefined || validAccent(body.fleece)) &&
    (body.outfit === undefined ||
      (Number.isInteger(body.outfit) && body.outfit >= 0 && body.outfit < 4))
  );
}
function applyLook(seat, body) {
  seat.accent = body.accent;
  if (body.fleece !== undefined) seat.fleece = body.fleece;
  if (body.outfit !== undefined) seat.outfit = body.outfit;
}
function validPlace(at) {
  return (
    Array.isArray(at) &&
    at.length === 3 &&
    at.slice(0, 2).every((v) => Number.isInteger(v) && v >= 0 && v <= 1000) &&
    (at[2] === 1 || at[2] === -1)
  );
}
// A short code only resolves to the audience URL. It never grants a player seat.
async function audienceCode(store, row, randomID) {
  if (row.guest_code) return row.guest_code;
  for (let i = 0; i < 5; i++) {
    const code = randomID()
      .toUpperCase()
      .replace(/[^A-HJ-NP-Z2-9]/g, "")
      .slice(0, 6);
    if (code.length !== 6) continue;
    const saved = await store.run(
      "UPDATE OR IGNORE shows SET guest_code=? WHERE ticket=? AND guest_code IS NULL",
      code,
      row.ticket,
    );
    if (saved.meta.changes) return code;
    const found = await store.first(
      "SELECT guest_code FROM shows WHERE ticket=?",
      row.ticket,
    );
    if (found?.guest_code) return found.guest_code;
  }
}

// Keep full snapshots private until playback. Both musicians can edit the
// order, with one revision per edit and one atomic transition per song.
function startEncore(v, song, now) {
  v.picks = song.game.picks.map((t) => t.x);
  v.title = song.game.title;
  v.encore = v.mixed = Math.max(now, v.mixed + 1);
  v.starts = 0;
  v.bandReady = false;
  for (const fan of v.people) fan.ready = false;
  v.intermission = false;
  delete v.arrangement;
  v.events = [];
  return JSON.stringify(song);
}
const eventTypes = ["heart", "rose", "clap", "fireworks", "rocket", "sheep"];
function progress(state, body) {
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
    state.mixed = state.starts = 0;
    delete state.arrangement;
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
  if (a === "findAudience") {
    if (!limit("guest-code:" + ip, 25, 60000)) return failure(429);
    if (typeof body.code !== "string" || !/^[A-HJ-NP-Z2-9]{6}$/.test(body.code))
      return failure(400);
    const entry = await store.first(
      "SELECT ticket FROM shows WHERE guest_code=? AND seen>? AND COALESCE(json_extract(state,'$.ended'),0)=0",
      body.code,
      now - day,
    );
    return entry
      ? { status: 200, data: { ticket: entry.ticket } }
      : failure(404);
  }
  const musician = valid(secret);
  if (!musician && !valid(ticket)) return failure(400);
  if (
    [
      "progress",
      "open",
      "mix",
      "remix",
      "riff",
      "finish",
      "encore",
      "lineup",
      "endShow",
      "newSet",
    ].includes(a) &&
    !musician
  )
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
      mixed: 0,
      starts: 0,
    };
    if (!progress(state, body)) return failure(400);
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
    (a === "event" || a === "riff") &&
    !limit("emote" + (musician ? secret : visitor) + ip, 7, 1000)
  )
    return failure(429);
  if (a === "walk" || a === "dress") {
    if (musician || !valid(visitor)) return failure(403);
    if (!limit("walk:" + visitor, 8, 1000)) return failure(429);
    if (a === "walk" ? !validPlace(body.at) : !validLook(body))
      return failure(400);
  }
  for (let i = 0; i < 9; i++) {
    const row = await store.first(
      "SELECT ticket,guest_code,state,version,seen FROM shows WHERE " +
        (musician ? "secret" : "ticket") +
        "=? AND seen>?",
      musician ? secret : ticket,
      now - day,
    );
    if (!row)
      return a === "progress" ||
        (musician && a === "poll" && body.discover === true)
        ? { status: 200, data: { inactive: true } }
        : failure(404);
    const v = JSON.parse(row.state);
    // Retire the old wait setting on the first visit to a saved concert.
    delete v.seconds;
    delete v.doors;
    // An ended pass stays readable so old QR codes can explain what happened.
    if (v.ended) {
      if (
        ![
          "join",
          "poll",
          "info",
          "endShow",
          "progress",
          "open",
          "leave",
        ].includes(a)
      )
        return failure(409);
      return {
        status: 200,
        data: {
          ticket: row.ticket,
          version: row.version,
          now: Date.now(),
          stage: 4,
          title: v.title,
          ended: true,
          mixed: v.mixed,
          people: [],
          events: [],
          picks: [],
          serial: v.serial,
        },
      };
    }
    const guestCode = musician
      ? await audienceCode(store, row, randomID)
      : undefined;
    const previousMix = v.mixed;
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
          seat = {
            visitor,
            id: ++v.next,
            ready: false,
            attending: body.attending !== false,
          };
          if (validLook(body)) applyLook(seat, body);
          if (validPlace(body.at)) seat.at = body.at;
          v.people.push(seat);
        }
        seat.name = name;
        seat.seen = now;
      } else if (!seat) return failure(401);
      if (now - seat.seen > 6500) seat.seen = now;
    }
    let score, nextKey;
    if (a === "lineup") {
      if (
        v.stage !== 4 ||
        !v.mixed ||
        v.mixed !== body.mixed ||
        body.revision !== (v.queueRev || 0)
      )
        return failure(409);
      const q = (v.queue ??= []);
      const { op, index, to } = body;
      if (op === "add") {
        if (q.length >= 12) return failure(409);
        const song = snapshot(body);
        if (!song) return failure(400);
        q.push(song);
      } else if (op === "start") {
        if (!q.length || !v.intermission) return failure(409);
        score = startEncore(v, q.shift(), now);
      } else {
        if (!Number.isInteger(index) || index < 0 || index >= q.length)
          return failure(400);
        if (op === "remove") q.splice(index, 1);
        else if (
          op === "move" &&
          Number.isInteger(to) &&
          to >= 0 &&
          to < q.length
        )
          q.splice(to, 0, q.splice(index, 1)[0]);
        else return failure(400);
      }
      v.queueRev = (v.queueRev || 0) + 1;
    } else if (["finish", "encore", "endShow", "newSet"].includes(a)) {
      if (v.stage !== 4 || body.mixed !== v.mixed) return failure(409);
      if (a === "endShow") {
        v.ended = true;
        delete v.queue;
        v.people = [];
        v.events = [];
        score = null;
      } else if (!v.starts || now < v.starts) return failure(409);
      else if (a === "finish") {
        if (!v.encore && !v.intermission && !body.manual) v.firstEnded = true;
        if (!v.intermission && v.queue?.length && !body.manual) {
          score = startEncore(v, v.queue.shift(), now);
          v.queueRev++;
        } else v.intermission = true;
      } else if (!v.intermission) return failure(409);
      else if (a === "newSet") {
        // Reuse the audience ticket without giving a previous save control of a new song.
        if (!valid(body.nextKey) || body.nextKey === secret)
          return failure(400);
        nextKey = body.nextKey;
        delete v.queue;
        delete v.queueRev;
        Object.assign(v, {
          stage: 0,
          rev: -1,
          title: "",
          picks: [],
          events: [],
          starts: 0,
          mixed: 0,
          encore: 0,
          firstEnded: false,
          intermission: false,
        });
        delete v.arrangement;
        delete v.bandReady;
        for (const fan of v.people) fan.ready = false;
        score = null;
      } else {
        const song = snapshot(body);
        if (!song) return failure(400);
        score = startEncore(v, song, now);
      }
    } else if ((a === "open" || a === "progress") && v.encore) {
      // A reconnect from the original game must not overwrite the live set.
    } else if (a === "open" || a === "progress") {
      if (!progress(v, body)) return failure(400);
      if (v.stage !== prevStage) score = null;
    } else if (a === "fanReady") {
      if (!seat) return failure(403);
      if (!validLook(body)) return failure(400);
      applyLook(seat, body);
      seat.attending = true;
    } else if (a === "walk" || a === "dress") {
      if (!seat) return failure(403);
      if (v.stage === 4 && (seat.attending || a === "walk"))
        return failure(409);
      if (a === "walk") seat.at = body.at;
      else applyLook(seat, body);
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
        v.duet = body.duet === true;
        v.mixed = now;
      }
    } else if (a === "remix") {
      // Only the genre changes. Keep the canonical score, voices and cover intact.
      if (
        v.intermission ||
        v.stage !== 4 ||
        !v.starts ||
        body.mixed !== v.mixed
      )
        return failure(409);
      if (
        ![
          "folk",
          "bossa",
          "lofi",
          "pop",
          "dream",
          "reggae",
          "swing",
          "rock",
          "ballad",
          "funk",
        ].includes(body.mix)
      )
        return failure(400);
      const prev = await store.first(
        "SELECT score FROM shows WHERE ticket=? AND version>=?",
        row.ticket,
        row.version,
      );
      if (!prev?.score) return failure(409);
      const song = JSON.parse(prev.score);
      song.mix = body.mix;
      score = JSON.stringify(song);
      v.arrangement = body.mix;
      v.mixed = Math.max(now, v.mixed + 1);
      v.starts = now + 1700;
    } else if (a === "ready" && (seat || (musician && v.encore))) {
      if (v.mixed && body.mixed === v.mixed) {
        if (seat) seat.ready = true;
        else v.bandReady = true;
      }
    } else if (a === "riff") {
      const { player, index, mixed } = body;
      if (
        v.stage !== 4 ||
        v.intermission ||
        !v.starts ||
        now < v.starts ||
        mixed !== v.mixed
      )
        return failure(409);
      if (
        ![0, 1, 2].includes(index) ||
        !(player === 0 || (player === 1 && v.duet))
      )
        return failure(400);
      // Store both parts together so a slow poll or a burst of fan emotes
      // cannot drop a tap. A retried request is idempotent.
      v.riffs ??= [0, 0, 0];
      v.riffs[index] |= 1 << player;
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
    if (
      v.mixed &&
      !v.starts &&
      (!v.encore || v.bandReady || now >= v.mixed + 15000) &&
      (now >= v.mixed + 8000 ||
        v.people.every((t) => t.attending === false || t.ready))
    ) {
      v.starts = now + (v.encore ? 1250 : 3550);
    }
    if (v.mixed !== previousMix) delete v.riffs;
    const state = JSON.stringify(v);
    const changed =
      state !== row.state ||
      score !== undefined ||
      (musician && now - row.seen > 60000);
    if (changed) {
      const result = await store.run(
        "UPDATE shows SET secret=COALESCE(?,secret),state=?,version=version+1,seen=?,score=CASE WHEN ? THEN ? ELSE score END WHERE ticket=? AND version=?",
        nextKey ?? null,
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
    if (
      a === "poll" &&
      body.version === version &&
      body.after === v.serial &&
      body.ticket === row.ticket
    )
      return { status: 200, data: { unchanged: true, now: Date.now() } };
    const out = {
      ticket: row.ticket,
      version,
      now: Date.now(),
      stage: v.stage,
      title: v.title,
      mixed: v.mixed,
      arrangement: v.arrangement,
      intermission: v.intermission,
      encore: v.encore,
      starts: v.starts,
    };
    if (a !== "info") {
      if (musician && v.firstEnded) out.firstEnded = true;
      if (musician) out.guestCode = guestCode;
      if (v.stage === 4) {
        out.queueRev = v.queueRev || 0;
        out.queue = (v.queue || []).map(({ game, mix }) => ({
          title: game.title,
          mix,
        }));
      }
      if (v.mixed) {
        out.duet = !!v.duet;
        out.riffs = v.riffs || [0, 0, 0];
      }
      out.me = seat?.id || 0;
      out.picks = v.picks;
      if (seat) out.attending = seat.attending !== false;
      // Only public appearance and stage-relative coordinates, never a visitor token.
      out.people = v.people.map(
        ({ id, name, accent, fleece, outfit, at, attending }) => ({
          id,
          name,
          accent,
          fleece,
          outfit,
          attending: attending !== false,
          ...(seat && v.stage < 4 && at ? { at } : {}),
        }),
      );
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
