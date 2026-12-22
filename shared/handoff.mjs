// Handoffs live on the room row, never in the game, concert or public invite.
// The short code is for humans to compare. It is not a player credential.
const lifetime = 90000;
export const seatTimeout = 12000;
const seen = ["host_seen", "guest_seen"];
const seat = ["host", "guest"];
const failure = (error, status = 409) => ({ error, status });
const parse = (room) => (room.handoff ? JSON.parse(room.handoff) : null);
const offline = (room, p, now) => room[seen[p]] <= now - seatTimeout;

export async function requestSeat(
  store,
  room,
  a,
  x,
  { now, randomID, limit, ip },
) {
  const proof = x?.proof;
  if (!room.guest || typeof proof !== "string" || !/^[a-f0-9]{24}$/.test(proof))
    return failure("Invalid request", 400);
  const game = JSON.parse(room.game);
  if (x.invite && x.invite !== game.invite)
    return failure("Không tìm thấy phòng", 404);
  // A lost acknowledgement is safe to retry. Only the new device has proof.
  if (room.host === proof || room.guest === proof) {
    if (a !== "moveCheck") return failure("Already playing");
    return {
      id: room.code,
      p: room.host === proof ? 0 : 1,
      token: proof,
      s: game,
    };
  }
  const current = parse(room);
  const owns = current?.proof === proof;
  const active = current && current.until > now && !current.declined;
  if (a === "moveCancel") {
    if (owns)
      await store.run(
        "UPDATE rooms SET handoff=NULL WHERE ref=? AND handoff=?",
        room.ref,
        room.handoff,
      );
    return { state: "cancelled" };
  }
  if (a === "moveAsk" && !owns) {
    if (active) return failure("Request pending");
    if (!limit("handoff:" + ip, 12) || !limit("move:" + room.ref, 6))
      return failure("Slow down", 429);
    const req = {
      proof,
      id: randomID(),
      until: now + lifetime,
      pin: String(
        crypto.getRandomValues(new Uint32Array(1))[0] % 10000,
      ).padStart(4, "0"),
    };
    const write = await store.run(
      "UPDATE rooms SET handoff=? WHERE ref=? AND code=? AND handoff IS ? AND guest IS NOT NULL",
      JSON.stringify(req),
      room.ref,
      room.code,
      room.handoff,
    );
    if (!write.meta.changes) return failure("Request pending");
    await store.count("moveRequested").run();
    return { state: "waiting", pin: req.pin, remaining: lifetime };
  }
  if (owns && current.declined) return { state: "declined" };
  if (!active || !owns) return { state: "expired" };
  return { state: "waiting", pin: current.pin, remaining: current.until - now };
}

export async function markPresent(store, room, p, hidden, now) {
  const col = seen[p],
    current = parse(room);
  if (!hidden && room[col] < now - 4000) {
    await store.run(
      `UPDATE rooms SET ${col}=? WHERE ref=? AND ${seat[p]}=? AND ${col}<?`,
      now,
      room.ref,
      room[seat[p]],
      now - 4000,
    );
  }
  if (!current) return null;
  if (current.until <= now) {
    await store.run(
      "UPDATE rooms SET handoff=NULL WHERE ref=? AND handoff=?",
      room.ref,
      room.handoff,
    );
    return null;
  }
  if (hidden || current.declined || !offline(room, 1 - p, now)) return null;
  return {
    id: current.id,
    pin: current.pin,
    target: 1 - p,
    remaining: current.until - now,
  };
}

export async function decideSeat(store, room, p, x, now, randomID) {
  const req = parse(room);
  const target = 1 - p;
  if (
    !room.guest ||
    !req ||
    req.declined ||
    req.until <= now ||
    x?.id !== req.id ||
    x.target !== target ||
    typeof x.approve !== "boolean"
  )
    return failure("Request expired");
  if (!offline(room, target, now)) return failure("Player active");
  if (!x.approve) {
    const result = await store.run(
      "UPDATE rooms SET handoff=? WHERE ref=? AND handoff=? AND " +
        seat[p] +
        "=?",
      JSON.stringify({ ...req, declined: true }),
      room.ref,
      room.handoff,
      room[seat[p]],
    );
    if (!result.meta.changes) return failure("Request expired");
    await store.count("moveDeclined").run();
    return { state: "declined" };
  }
  const game = JSON.parse(room.game);
  const oldKey = game.showKey;
  game.showKey = randomID();
  game.ready = game.ready.filter((v) => v !== target);
  if (game.stage === 3) {
    game.recordReady = [];
    game.recordRound = (game.recordRound || 0) + 1;
  }
  game.v++;
  const { statement } = store;
  // This transaction checks both the old seat and the exact request. If a
  // simultaneous edit wins, the client can confirm against the new revision.
  const committed = `EXISTS(SELECT 1 FROM rooms WHERE ref=? AND version=? AND ${seat[target]}=? AND json_extract(game,'$.showKey')=?)`;
  const guard = [room.ref, game.v, req.proof, game.showKey];
  const [swap] = await store.batch([
    statement(
      `UPDATE rooms SET ${seat[target]}=?,${seen[target]}=?,${seen[p]}=?,game=?,version=?,seen=?,handoff=NULL
      WHERE ref=? AND version=? AND handoff=? AND ${seen[target]}<=? AND ${seat[p]}=?`,
      req.proof,
      now,
      now,
      JSON.stringify(game),
      game.v,
      now,
      room.ref,
      room.version,
      room.handoff,
      now - seatTimeout,
      room[seat[p]],
    ),
    statement(
      `UPDATE shows SET secret=?,version=version+1 WHERE secret=? AND ${committed}`,
      game.showKey,
      oldKey || "",
      ...guard,
    ),
    statement(
      `DELETE FROM gestures WHERE room=? AND ${committed}`,
      room.ref,
      ...guard,
    ),
    statement(
      `INSERT INTO counters(type,n) SELECT 'moveApproved',1 WHERE ${committed} ON CONFLICT(type) DO UPDATE SET n=n+1`,
      ...guard,
    ),
  ]);
  if (!swap.meta.changes) return failure("Retry");
  return { state: "approved", showKey: game.showKey };
}
