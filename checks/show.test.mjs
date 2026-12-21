import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "../dist/server/index.js";
import { testDatabase } from "./database.mjs";
import gameRules from "../shared/game.cjs";
const { fresh, change } = gameRules;
const DB = testDatabase();
const api = async (body, route = "/api/show", status = 200) => {
  const res = await worker.fetch(
    new Request("https://doome.test" + route, {
      method: "POST",
      body: JSON.stringify(body),
      headers: { "Content-Type": "application/json" },
    }),
    { DB },
  );
  assert.equal(res.status, status, JSON.stringify(body));
  return res.json();
};
const show = (creds, a, props = {}, status = 200) =>
  api({ ...creds, a, ...props }, "/api/show", status);
const game = {
  names: ["Mai"],
  stage: 4,
  picks: [
    { x: 17, p: 0 },
    { x: 3, p: 0 },
  ],
  notes: [{ p: 0, text: "Cừu hát trong đêm" }],
  voices: [],
  bass: [{ x: 3, p: 0 }],
};
test("An early pass is independent of the Duo seat, even when its room code rotates", async () => {
  const secret = "3".repeat(24);
  const band = { secret };
  const { ticket } = await show(band, "open", {
    stage: 0,
    rev: 0,
    title: "Gió",
  });
  const host = await api(
    { a: "create", name: "Mai", x: { showKey: secret } },
    "/api",
  );
  assert.equal(host.s.showKey, secret);
  const fan = { ticket, visitor: "2".repeat(24) };
  const seat = await show(fan, "join", { name: "Thảo" });
  assert.equal(seat.people.length, 1);
  assert(!JSON.stringify(seat).includes(secret));
  assert(!JSON.stringify(seat).includes(fan.visitor));
  assert(!JSON.stringify(seat).includes(host.s.invite));
  const roll = await api(
    { a: "rotateInvite", ...host, x: { invite: host.s.invite } },
    "/api",
  );
  const partner = await api(
    { a: "join", id: roll.id, name: "Bình", x: { invite: roll.s.invite } },
    "/api",
  );
  assert.equal(partner.s.showKey, secret);
  assert.equal(partner.p, 1);
  assert.equal((await show(band, "poll")).ticket, ticket);
  await show(fan, "progress", { stage: 4, rev: 999 }, 403);
  await show(fan, "skip", {}, 400);
  await show(fan, "mix", { game }, 403);
  await show(fan, "poll", { visitor: "x".repeat(24) }, 401);
  await show(fan, "leave");
  assert.equal((await show(band, "poll")).people.length, 0);
});
test("Solo soundcheck, audience, cheers, automatic countdown, ready barrier and rewind", async () => {
  const band = { secret: "C".repeat(24) };
  const { ticket } = await show(band, "open", { stage: 1, rev: 0 });
  const a = { ticket, visitor: "7".repeat(24) },
    b = { ticket, visitor: "8".repeat(24) };
  const initial = await show(a, "join", { name: "An" });
  const cursor = { version: initial.version, after: initial.serial, ticket };
  const idle = await show(band, "poll", cursor);
  assert.equal(idle.unchanged, true);
  assert.equal(idle.people, undefined);
  assert.equal((await show(a, "join", { name: "An" })).me, initial.me);
  assert.equal((await show(b, "join", { name: "B" })).people.length, 2);
  assert.equal((await show(band, "poll", cursor)).people.length, 2);
  assert.deepEqual(initial.picks, []);
  await show(a, "event", { kind: "mic", index: 17 }, 409);
  await show(band, "progress", {
    stage: 2,
    rev: 3,
    picks: [17, 3],
    notes: game.notes,
  });
  const rehearsing = await show(a, "poll");
  assert.deepEqual(rehearsing.picks, [17, 3]);
  assert(!JSON.stringify(rehearsing).includes("Cừu hát"));
  await show(a, "event", { kind: "mic", index: 10 }, 409);
  await show(a, "event", { kind: "mic", index: 17 });
  const heard = await show(b, "poll", { after: 0 });
  assert.equal(heard.events[0].by, initial.me);
  assert.equal(heard.events[0].index, 17);
  await show(band, "delay", { seconds: 60 }, 400);
  await show(band, "skip", {}, 400);
  DB.db
    .prepare(
      "UPDATE shows SET state = json_set(state, '$.seconds', 300, '$.doors', ?) WHERE ticket = ?",
    )
    .run(Date.now(), ticket);
  const closed = await show(band, "progress", {
    stage: 4,
    rev: 7,
    picks: [17, 3],
  });
  for (const key of ["until", "seconds", "doors"]) assert(!(key in closed));
  const saved = DB.db
    .prepare("SELECT state FROM shows WHERE ticket=?")
    .get(ticket);
  assert(!("seconds" in JSON.parse(saved.state)));
  assert(!("doors" in JSON.parse(saved.state)));
  await show(a, "event", { kind: "dance", index: 17 }, 409);
  const mixed = await show(band, "mix", {
    game: { ...game, showKey: band.secret },
    title: "Gió",
    rev: 7,
  });
  assert(mixed.mixed && !mixed.starts);
  const received = await show(a, "score");
  assert.equal(received.score.game.notes[0].text, game.notes[0].text);
  assert(!JSON.stringify(received).includes(band.secret));
  await show(a, "ready", { mixed: mixed.mixed });
  assert.equal((await show(band, "poll")).starts, 0);
  const start = await show(b, "ready", { mixed: mixed.mixed });
  assert(start.starts - start.now >= 3000);
  assert.equal((await show(band, "poll")).starts, start.starts);
  await show(band, "progress", { stage: 2, rev: 4, picks: [4, 5] });
  assert.equal((await show(a, "poll")).stage, 4);
  await show(b, "event", { kind: "rocket" });
  assert.equal(
    (await show(a, "poll", { after: heard.serial })).events.at(-1).kind,
    "rocket",
  );
  await show(a, "remix", { mixed: start.mixed, mix: "funk" }, 403);
  await show(band, "remix", { mixed: start.mixed, mix: "unknown" }, 400);
  const next = await show(band, "remix", { mixed: start.mixed, mix: "funk" });
  assert.equal(next.arrangement, "funk");
  assert(next.mixed > start.mixed);
  await show(band, "remix", { mixed: start.mixed, mix: "rock" }, 409);
  const after = await show(a, "score");
  assert.deepEqual(after.score.game, received.score.game);
  assert.equal(after.score.mix, "funk");
  assert.equal(after.starts, (await show(b, "poll")).starts);
  await show(band, "progress", { stage: 3, rev: 8, picks: [17, 3] });
  const reset = await show(a, "score");
  assert.equal(reset.starts, 0);
  assert.equal(reset.arrangement, undefined);
  assert(!reset.score);
});

test("Only a host can close a Duo room. A stale host code still closes its own concert", async () => {
  const secret = "Y".repeat(24);
  const { ticket } = await show({ secret }, "open", { stage: 0, rev: 0 });
  const host = await api(
    { a: "create", name: "Mai", x: { showKey: secret } },
    "/api",
  );
  const old = host.id;
  const peer = await api(
    { a: "join", name: "T", id: old, x: { invite: host.s.invite } },
    "/api",
  );
  await api({ a: "closeRoom", id: old, token: peer.token }, "/api", 403);
  await show({ ticket }, "close", {}, 403);
  const roll = await api(
    { a: "rotateInvite", ...host, x: { invite: host.s.invite } },
    "/api",
  );
  const closed = await api(
    { a: "closeRoom", id: old, roomKey: host.s.invite, token: host.token },
    "/api",
  );
  assert(closed.closed);
  await api({ a: "poll", id: roll.id, token: peer.token }, "/api", 404);
  await show({ ticket }, "info", {}, 404);
});

test("Either musician can choose both chords while both players still confirm", () => {
  for (const picker of [0, 1]) {
    const s = { ...fresh(), stage: 1, names: ["A", "B"] };
    change(s, picker, "place", 0);
    change(s, 1 - picker, "next", { stage: 1 });
    assert.deepEqual(s.ready, []);
    change(s, picker, "place", 5);
    change(s, picker, "place", 8);
    assert.equal(s.picks.length, 2);
    change(s, 1 - picker, "next", { stage: 1 });
    assert.equal(s.stage, 1);
    assert.deepEqual(s.ready, [1 - picker]);
    change(s, picker, "next", { stage: 1 });
    assert.equal(s.stage, 2);
  }
});
test("Restoring a take preserves the other musician's selections, writing and bass", () => {
  const s = { ...fresh(), stage: 1, names: ["A", "B"] };
  change(s, 1, "place", 2);
  change(s, 0, "place", 4);
  const restore = (items, stage = s.stage, voices = null) =>
    change(s, 0, "restoreTake", { items, stage, voices });
  const reject = (...args) => {
    const before = structuredClone(s);
    restore(...args);
    assert.deepEqual(s, before);
  };
  reject([2]);
  reject([1, 1]);
  reject([3, 4, 5]);
  reject([24]);
  reject([], 2);
  restore([3, 7]);
  assert.deepEqual(s.picks, [
    { p: 1, x: 2 },
    { p: 0, x: 3 },
    { p: 0, x: 7 },
  ]);
  s.stage = 2;
  change(s, 1, "save", { text: "Hợp ca", color: 1 });
  const byFriend = structuredClone(s.notes[0]);
  reject([{ text: "", color: 1 }]);
  reject([{ text: "ok", color: 6 }]);
  reject(Array(12).fill({ text: "test", color: 0 }));
  restore([
    { text: "Hello", color: 0, p: 1, id: byFriend.id },
    { text: "Lời mới", color: 3 },
  ]);
  change(s, 0, "save", { text: "A verse" });
  assert.equal(s.notes.length, 4);
  assert.equal(new Set(s.notes.map((t) => t.id)).size, 4);
  assert.deepEqual(s.notes[0], byFriend);
  assert(s.notes.slice(1).every((t) => t.p === 0));
  s.stage = 3;
  change(s, 0, "recordReady", { round: 0 });
  change(s, 1, "recordReady", { round: 0 });
  change(s, 1, "bass", { round: 0, note: 1 });
  change(s, 1, "voices", [1, 2, 3, 4]);
  const sound = { x: 2, curve: Array(24).fill(-24), ms: 400 };
  reject([sound, { x: 8 }]);
  reject([{ x: 3, curve: Array(22).fill(5) }]);
  reject(Array(32).fill(0));
  reject([1], 3, [-3, -3, 0, 99]);
  restore([sound], 3, [4, 4, 0, 1]);
  assert.deepEqual(s.bass, [
    { p: 1, x: 1 },
    { p: 0, ...sound },
  ]);
  assert.deepEqual(s.voices, [
    [4, 4, 0, 1],
    [1, 2, 3, 4],
  ]);
});

test("Duo recording requires both seats for each take and rejects stale votes and batched gestures", () => {
  const s = { ...fresh(), stage: 3, names: ["A", "B"] };
  const request = (p, round) => change(s, p, "recordReady", { round });
  const stop = (p, round) => change(s, p, "recordStop", { round });
  change(s, 1, "bass", 3);
  request(1, 0);
  request(1, 0);
  stop(0, 0);
  change(s, 1, "bassRun", [{ round: 0, note: 3 }]);
  assert.deepEqual(s.bass, []);
  assert.deepEqual(s.recordReady, [1]);
  assert.deepEqual(s.ready, []);
  stop(1, 0);
  request(0, 0);
  assert.deepEqual(s.recordReady, []);
  request(0, 1);
  request(1, 1);
  change(s, 0, "next", { stage: 3 });
  assert.deepEqual(s.ready, []);
  change(s, 1, "bassRun", [
    { round: 0, note: 3 },
    { round: 1, note: 2 },
  ]);
  change(s, 0, "bass", { round: 1, note: 0 });
  assert.deepEqual(s.bass, [
    { p: 1, x: 2 },
    { p: 0, x: 0 },
  ]);
  stop(0, 1);
  request(1, 2);
  change(s, 1, "bass", { round: 2, note: 3 });
  assert.equal(s.bass.length, 2);
  request(0, 2);
  stop(1, 1);
  assert.equal(s.recordReady.length, 2);
  change(s, 1, "clearBass");
  assert.deepEqual(s.recordReady, []);
  assert.equal(s.recordRound, 3);
  assert.equal(s.events.at(-1).action, "clearBass");
  assert.equal(s.events.at(-1).p, 1);
  assert.ok(s.events.length <= 8);
});
test("Solo can still play directly and Duo vote state does not travel to the concert", () => {
  const s = { ...fresh(), stage: 3, names: ["Ann"] };
  change(s, 0, "bass", 2);
  assert.deepEqual(s.bass, [{ p: 0, x: 2 }]);
  s.names.push("Vu");
  change(s, 1, "recordReady", { round: 0 });
  change(s, 1, "recordStop", { round: 0 });
  for (const p of [0, 1]) change(s, p, "next", { stage: 3 });
  assert.equal(s.stage, 4);
  for (const field of ["recordReady", "recordRound", "events"])
    assert.ok(!(field in s));
});

test("Audience colors stay with their owner and only confirmed listeners wait for audio", async () => {
  const band = { secret: "G".repeat(24) };
  const { ticket } = await show(band, "open", {
    stage: 0,
    rev: 0,
  });
  const a = { ticket, visitor: "F".repeat(24) },
    b = { ticket, visitor: "L".repeat(24) };
  const first = await show(a, "join", { name: "Hoa", attending: false });
  assert.equal(first.attending, false);
  await show(b, "join", { name: "An", attending: false });
  await show(band, "progress", { stage: 1, rev: 1 });
  await show(a, "fanReady", { accent: 6 }, 400);
  await show(a, "fanReady", { accent: "red" }, 400);
  await show(band, "fanReady", { accent: 0 }, 403);
  const look = await show(a, "fanReady", { accent: 4 });
  assert.equal(look.attending, true);
  assert.equal(look.people.find((p) => p.id === first.me).accent, 4);
  const neighbor = await show(b, "poll");
  assert.equal(neighbor.attending, false);
  assert.equal(neighbor.people.find((p) => p.id === first.me).accent, 4);
  assert.equal(
    neighbor.people.find((p) => p.id === neighbor.me).accent,
    undefined,
  );
  for (const stage of [2, 3, 4])
    await show(band, "progress", { stage, rev: stage, picks: [17, 3] });
  const mix = await show(band, "mix", { rev: 4, game, title: "Mây" });
  assert(!mix.starts);
  assert.equal((await show(b, "score")).score, undefined);
  const start = await show(a, "ready", { mixed: mix.mixed });
  assert(start.starts > 0);
  const late = await show(b, "fanReady", { accent: 5 });
  assert.equal(late.starts, start.starts);
  assert((await show(b, "score")).score);
  assert.deepEqual(
    (await show(band, "poll")).people.map((p) => p.accent),
    [4, 5],
  );
});

test("Guests walk and dress only their own sheep, Ready survives edits and the show locks positions", async () => {
  const host = { secret: "Z".repeat(24) };
  const { ticket } = await show(host, "open", { stage: 0, rev: 0 });
  const a = { ticket, visitor: "U".repeat(24) },
    b = { ticket, visitor: "Y".repeat(24) };
  const first = await show(a, "join", { name: "Pip", attending: false });
  const second = await show(b, "join", { name: "Fern", attending: false });
  const look = { accent: 2, outfit: 3, fleece: 5 };
  await show(a, "dress", { ...look, outfit: 4 }, 400);
  await show(a, "dress", { ...look, fleece: -1 }, 400);
  await show(a, "walk", { at: [1001, 5, -1] }, 400);
  await show(host, "walk", { at: [0, 0, 1] }, 403);
  await show(a, "dress", look);
  await show(a, "walk", { at: [860, 341, -1], id: second.me });
  const peer = await show(b, "poll");
  assert.equal(peer.people[0].id, first.me);
  assert.equal(peer.people[0].fleece, 5);
  assert.equal(peer.people[0].outfit, 3);
  assert.deepEqual(peer.people[0].at, [860, 341, -1]);
  assert.equal(peer.people[1].at, undefined);
  assert.equal(peer.people[0].attending, false);
  assert.equal(peer.people[0].visitor, undefined);
  await show(a, "fanReady", look);
  await show(a, "dress", { ...look, fleece: 0 });
  assert.equal((await show(b, "poll")).people[0].attending, true);
  const session = await show(host, "progress", {
    stage: 4,
    rev: 4,
    picks: [17, 3],
  });
  assert.equal(session.people[0].at, undefined);
  assert.equal(session.people[0].fleece, 0);
  await show(a, "walk", { at: [1, 2, -1] }, 409);
  await show(a, "dress", look, 409);
});

async function openedSet(secret, duet = false) {
  const band = { secret };
  const { ticket } = await show(band, "open", {
    stage: 4,
    title: "First song",
    rev: 1,
    picks: [17, 3],
  });
  const fan = { ticket, visitor: "w".repeat(24) };
  await show(fan, "join", { name: "Lou", accent: 4, fleece: 3, outfit: 1 });
  const { mixed } = await show(band, "mix", {
    game,
    duet,
    rev: 1,
    title: "First song",
  });
  await show(fan, "ready", { mixed });
  await show(band, "finish", { mixed }, 409);
  // Advance the scheduled start without relying on timers in the test runner.
  DB.db
    .prepare(
      "UPDATE shows SET state=json_set(state,'$.starts',1) WHERE ticket=?",
    )
    .run(ticket);
  return { fan, band, mixed };
}

test("A concert can replay a different score without moving listeners, then end for everyone", async () => {
  const { fan, band, mixed } = await openedSet("q".repeat(24));
  for (const action of ["finish", "endShow", "encore", "newSet"])
    await show(fan, action, { mixed }, 403);
  await show(band, "encore", { mixed, game }, 409);
  const stopped = await show(band, "finish", { mixed });
  assert(stopped.intermission);
  assert((await show(fan, "poll")).intermission);
  await show(band, "remix", { mixed, mix: "rock" }, 409);
  await show(band, "encore", { mixed, game: {} }, 400);
  const next = await show(band, "encore", {
    mixed,
    game: { ...game, showKey: band.secret, picks: [{ x: 1 }, { x: 9 }] },
    mix: "bossa",
    title: "Second song",
  });
  assert(!next.intermission && !next.starts && next.encore > mixed);
  assert.equal((await show(fan, "ready", { mixed: next.mixed })).starts, 0);
  const scheduled = await show(band, "ready", { mixed: next.mixed });
  assert(scheduled.starts > scheduled.now);
  await show(band, "finish", { mixed }, 409);
  await show(band, "endShow", { mixed }, 409);
  await show(band, "progress", {
    stage: 4,
    title: "First song",
    rev: 1,
    picks: [17, 3],
  });
  const second = await show(fan, "score");
  assert.equal(second.title, "Second song");
  assert.deepEqual(second.picks, [1, 9]);
  assert.equal(second.score.mix, "bossa");
  assert.equal(second.people[0].name, "Lou");
  assert.equal(second.starts, scheduled.starts);
  assert(!JSON.stringify(second).includes(band.secret));
  await show(band, "endShow", { mixed: next.mixed });
  assert((await show(fan, "poll")).ended);
  assert((await show(fan, "info")).ended);
  assert((await show(fan, "join", { name: "Late" })).ended);
  assert.equal(
    DB.db.prepare("SELECT score FROM shows WHERE ticket=?").get(fan.ticket)
      .score,
    null,
  );
  await show(fan, "event", { kind: "heart" }, 409);
});
test("Starting a new song keeps guest outfits, ticket and seats while retiring the previous save", async () => {
  const { band, fan, mixed } = await openedSet("J".repeat(24));
  const nextKey = "X".repeat(24);
  const before = await show(band, "finish", { mixed });
  const after = await show(band, "newSet", { mixed, nextKey });
  assert.equal(after.ticket, before.ticket);
  assert.equal(after.stage, 0);
  assert.equal(after.starts, 0);
  assert.equal(after.mixed, 0);
  assert.deepEqual(after.people, before.people);
  assert(!(await show(fan, "score")).score);
  await show(band, "close");
  await show({ secret: nextKey }, "open", {
    stage: 0,
    rev: 0,
    title: "New set",
  });
  assert.equal((await show(fan, "poll")).title, "New set");
});

test("Duo guitar replies survive retries and guest polls but never carry to another mix", async () => {
  const { band, fan, mixed } = await openedSet("V".repeat(24), true);
  const riff = { mixed, player: 0, index: 1 };
  await show(fan, "riff", riff, 403);
  await show(band, "riff", { ...riff, index: 3 }, 400);
  await show(band, "riff", { ...riff, mixed: mixed - 1 }, 409);
  const first = await show(band, "riff", riff);
  assert.deepEqual(first.riffs, [0, 1, 0]);
  assert.equal((await show(band, "riff", riff)).version, first.version);
  await show(band, "riff", { ...riff, player: 1 });
  assert.deepEqual((await show(fan, "poll")).riffs, [0, 3, 0]);
  const remix = await show(band, "remix", { mixed, mix: "folk" });
  assert.deepEqual(remix.riffs, [0, 0, 0]);
  await show(band, "riff", riff, 409);
});

test("Guest code maps only to the watch ticket, follows a new set and expires with the show", async () => {
  const { fan, band, mixed } = await openedSet("K".repeat(24));
  const { guestCode } = await show(band, "poll");
  assert.match(guestCode, /^[A-HJ-NP-Z2-9]{6}$/);
  assert.deepEqual(await show({}, "findAudience", { code: guestCode }), {
    ticket: fan.ticket,
  });
  await show({}, "findAudience", { code: "X-234" }, 400);
  await show({ secret: guestCode }, "lineup", {}, 400);
  await show(band, "finish", { mixed });
  const next = { secret: "P".repeat(24) };
  const fresh = await show(band, "newSet", { mixed, nextKey: next.secret });
  assert.equal(fresh.guestCode, guestCode);
  assert.equal((await show(next, "poll")).guestCode, guestCode);
  await show(next, "close");
  await show({}, "findAudience", { code: guestCode }, 404);
});

test("Setlist permissions, revisions and atomic advancement through the last curtain", async () => {
  const { fan, band, mixed } = await openedSet("N".repeat(24), true);
  const edit = (op, revision, fields, status) =>
    show(band, "lineup", { mixed, op, revision, ...fields }, status);
  await show(fan, "lineup", { op: "add", game, revision: 0, mixed }, 403);
  await edit("add", 0, { game, title: "One", mix: "reggae" });
  await edit("add", 0, { game, title: "Stale" }, 409);
  await edit("add", 1, { game, title: "Two", mix: "folk" });
  await edit("move", 2, { index: 1, to: -1 }, 400);
  await edit("move", 2, { index: 1, to: 0 });
  await edit("add", 3, { game, title: "Cancel me" });
  await edit("remove", 4, { index: 2 });
  const publicList = await show(fan, "poll");
  assert.deepEqual(publicList.queue, [
    { title: "Two", mix: "folk" },
    { title: "One", mix: "reggae" },
  ]);
  await edit("start", 5, {}, 409);
  const [a, b] = await Promise.all(
    [band, band].map(({ secret }) =>
      worker.fetch(
        new Request("https://doome.test/api/show", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ secret, a: "finish", mixed }),
        }),
        { DB },
      ),
    ),
  );
  assert.deepEqual([a.status, b.status].sort(), [200, 409]);
  const next = await show(fan, "score");
  assert.equal(next.score.game.title, "Two");
  assert.equal(next.queue.length, 1);
  assert.equal(next.starts, 0);
  assert.equal(next.people.length, 1);
  assert.equal(next.duet, true);
  const advance = async (mixed) => {
    DB.db
      .prepare(
        "UPDATE shows SET state=json_set(state,'$.starts',1) WHERE ticket=?",
      )
      .run(fan.ticket);
    return show(band, "finish", { mixed });
  };
  const last = await advance(next.mixed);
  assert.equal(last.title, "One");
  assert.equal(last.queue.length, 0);
  assert.equal((await advance(last.mixed)).intermission, true);
  const extra = await show(band, "lineup", {
    mixed: last.mixed,
    op: "add",
    revision: last.queueRev,
    game,
    title: "Encore",
  });
  const resumed = await show(band, "lineup", {
    mixed: last.mixed,
    op: "start",
    revision: extra.queueRev,
  });
  assert.equal(resumed.title, "Encore");
  assert.equal(resumed.intermission, false);
  assert.notEqual(resumed.mixed, last.mixed);
  await show(band, "endShow", { mixed: resumed.mixed });
  await show({}, "findAudience", { code: resumed.guestCode }, 404);
});
