import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "../dist/server/index.js";
import { testDatabase } from "./database.mjs";

async function room() {
  const DB = testDatabase();
  // D1 serializes batches on the same DB. Both approval requests can still
  // read the same revision before either transaction commits.
  let writes = Promise.resolve();
  const batch = DB.batch;
  DB.batch = (stmts) => (writes = writes.then(() => batch(stmts)));
  async function request(path, body) {
    const res = await worker.fetch(
      new Request(
        "https://doome.test/api" + path,
        body
          ? {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify(body),
            }
          : {},
      ),
      { DB },
    );
    const result = await res.json();
    if (!res.ok && !result.error)
      throw Error("Unexpected server error " + res.status);
    return result;
  }
  const dashboard = () => request("/dashboard");
  const show = (body) => request("/show", body);
  const h = await request("", {
    a: "create",
    name: "Player One",
    x: { title: "Private Song" },
  });
  const { id } = h;
  const api = (a, token, x) => request("", { id, a, token, x });
  assert.equal((await dashboard()).duo.waiting, 1);
  const g = await request("", {
    id,
    a: "join",
    name: "Player Two",
    x: { invite: h.s.invite },
  });
  return {
    api,
    DB,
    show,
    dashboard,
    id,
    host: h.token,
    guest: g.token,
    secret: h.s.showKey,
    invite: h.s.invite,
  };
}

test("A new device must wait for the other musician, and approval transfers the saved part only once", async () => {
  const { api, DB, show, dashboard, id, host, guest, secret, invite } =
    await room();
  const { ticket } = await show({ a: "open", secret, stage: 0, rev: 0 });
  const fan = { ticket, visitor: "a".repeat(24) };
  await show({ ...fan, a: "join", name: "Visitor Name", attending: false });
  for (const t of [host, guest]) await api("start", t, { stage: 0 });
  await api("place", host, 3);
  await api("place", guest, 4);
  for (const t of [host, guest]) await api("next", t, { stage: 1 });
  const lyric = { text: "Private lyric" };
  await api("save", guest, lyric);
  for (const t of [host, guest]) await api("next", t, { stage: 2 });
  const before = (await api("recordReady", guest, { round: 0 })).s;
  assert.deepEqual(before.recordReady, [1]);
  const proof = "b".repeat(24);
  const move = { proof, invite };
  const ask = () => api("moveAsk", null, move);
  const wait = await ask();
  assert.match(wait.pin, /^\d{4}$/);
  assert.equal((await ask()).pin, wait.pin);
  assert(!(await api("poll", host)).request);
  assert(!(await api("moveCheck", null, move)).s);
  assert((await api("moveAsk", null, { proof: "c".repeat(24) })).error);
  await api("away", guest);
  const { request } = await api("poll", host);
  assert.equal(request.pin, wait.pin);
  assert.equal(request.target, 1);
  assert(!JSON.stringify(request).includes(proof));
  const decision = { id: request.id, target: 1, approve: true };
  const decide = () => api("moveDecide", host, decision);
  assert((await api("moveDecide", null, decision)).error);
  assert((await api("moveDecide", guest, decision)).error);
  assert((await api("moveDecide", host, { ...decision, target: 0 })).error);
  await api("poll", guest);
  assert((await decide()).error, "the previous device came back");
  await api("away", guest);
  const stats = await dashboard();
  assert.deepEqual(stats.duo, { paired: 0, single: 1, waiting: 0, idle: 0 });
  assert.deepEqual(stats.moves, {
    requested: 1,
    pending: 1,
    approved: 0,
    declined: 0,
  });
  assert.deepEqual(stats.reached.Duo, [1, 1, 1, 1, 0]);
  for (const v of [
    id,
    host,
    guest,
    invite,
    proof,
    request.id,
    "Player One",
    "Private Song",
    lyric.text,
    secret,
    ticket,
    "Visitor Name",
  ])
    assert(!JSON.stringify(stats).includes(v));
  const approvals = await Promise.all([decide(), decide()]);
  assert.equal(approvals.filter((r) => r.state === "approved").length, 1);
  const next = await api("moveCheck", null, move);
  assert.equal(next.p, 1);
  assert.equal(next.token, proof);
  assert.equal(next.s.stage, 3);
  assert.deepEqual(next.s.names, before.names);
  assert.deepEqual(next.s.picks, before.picks);
  assert.deepEqual(next.s.notes, before.notes);
  assert.deepEqual(next.s.recordReady, []);
  assert.equal(next.s.recordRound, (before.recordRound ?? 0) + 1);
  assert.notEqual(next.s.showKey, secret);
  assert.equal((await api("presence", host)).showKey, next.s.showKey);
  assert.equal((await show({ a: "poll", ...fan })).people.length, 1);
  assert.equal(
    DB.db.prepare("SELECT secret FROM shows WHERE ticket=?").get(ticket).secret,
    next.s.showKey,
  );
  assert((await api("poll", guest)).error);
  assert((await api("tempo", guest, 111)).error);
  assert.equal((await api("poll", proof)).p, 1);
  assert.equal((await dashboard()).moves.approved, 1);
  assert.equal((await dashboard()).duo.paired, 1);
});

test("Refusing, cancelling or timing out never grants access. P2 may approve a disconnected host", async () => {
  const { api, DB, host, guest, dashboard } = await room();
  const attempt = (a, n) => api(a, null, { proof: String(n).repeat(24) });
  await api("away", host);
  await attempt("moveAsk", 1);
  const { request } = await api("presence", guest);
  assert.equal(request.target, 0);
  const vote = (req, approve) =>
    api("moveDecide", guest, { id: req.id, target: 0, approve });
  assert.equal((await vote(request, false)).state, "declined");
  assert.equal((await attempt("moveCheck", 1)).state, "declined");
  assert((await vote(request, true)).error);
  await attempt("moveAsk", 2);
  await attempt("moveCancel", 2);
  assert.equal((await attempt("moveCheck", 2)).state, "expired");
  await attempt("moveAsk", 3);
  DB.db.prepare("UPDATE rooms SET handoff=json_set(handoff,'$.until',0)").run();
  assert.equal((await attempt("moveCheck", 3)).state, "expired");
  assert.equal((await dashboard()).moves.pending, 0);
  await attempt("moveAsk", 4);
  assert((await vote(request, true)).error);
  const retry = (await api("presence", guest)).request;
  assert.equal((await vote(retry, true)).state, "approved");
  const next = await attempt("moveCheck", 4);
  assert.equal(next.p, 0);
  assert((await api("closeRoom", host)).error);
  assert.equal((await api("poll", guest)).p, 1);
  assert.deepEqual((await dashboard()).moves, {
    requested: 4,
    pending: 0,
    approved: 1,
    declined: 1,
  });
});

test("Live audience excludes stale connections and closed shows, and counts guests separately from shared links", async () => {
  const { DB, secret, show, dashboard } = await room();
  const { ticket } = await show({ a: "open", secret, stage: 0, rev: 0 });
  const fan = { ticket, visitor: "4".repeat(24) };
  await show({ a: "join", ...fan, name: "Guest", attending: false });
  await show({
    a: "join",
    ticket,
    visitor: "5".repeat(24),
    name: "Guest 2",
    attending: false,
  });
  await show({ a: "progress", secret, stage: 1, rev: 1 });
  await show({ a: "fanReady", ...fan, accent: 3 });
  const stats = await dashboard();
  assert.equal(stats.listeners, 0);
  assert.deepEqual(stats.audience, { connected: 2, ready: 1, concert: 0 });
  DB.db
    .prepare(
      "UPDATE shows SET state=json_set(state,'$.stage',4,'$.people[1].seen',0)",
    )
    .run();
  assert.deepEqual((await dashboard()).audience, {
    connected: 1,
    ready: 1,
    concert: 1,
  });
  DB.db.prepare("UPDATE shows SET state=json_set(state,'$.ended',1)").run();
  DB.db.prepare("UPDATE rooms SET host_seen=0,guest_seen=0").run();
  const ended = await dashboard();
  assert.equal(ended.audience.connected, 0);
  assert.equal(ended.duo.idle, 1);
});
