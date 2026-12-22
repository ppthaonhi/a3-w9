import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
import worker from "../dist/server/index.js";
import { testDatabase } from "./database.mjs";

const DB = testDatabase();
const server = (body) =>
  worker.fetch(
    new Request("https://example.com/api", {
      method: "POST",
      body: JSON.stringify(body),
      headers: { "Content-Type": "application/json" },
    }),
    { DB },
  );
const request = async (body) => (await server(body)).json();
const source =
  readFileSync(new URL("../public/hosting.js", import.meta.url), "utf8") +
  "\n" +
  readFileSync(new URL("../public/duo.js", import.meta.url), "utf8");
const location = new URL("https://example.com/");

function client(storage, rows = []) {
  const field = { value: "" };
  const ctx = {
    URL,
    location,
    sessionStorage: {},
    localStorage: storage,
    uid: () => crypto.randomUUID().replaceAll("-", "").slice(0, 24),
    audio: { resume() {} },
    $: (selector) => (selector === ".join input" ? field : null),
    saves: () => rows,
    farmQRLink: { expand: () => null },
    resumeGame: async (key) => {
      const row = rows.find((v) => v.key === key);
      ctx.recovered = await request({
        a: "poll",
        token: row.token,
        id: row.id,
        roomKey: row.s.roomKey || row.s.invite,
      });
    },
  };
  vm.runInNewContext(source, ctx);
  ctx.enter = async (value) => {
    field.value = value;
    await ctx.joinFromLobby();
  };
  return ctx;
}

test("A Duo code or invitation reclaims either saved seat with current edits, including the host", async () => {
  const host = await request({ a: "create", name: "Mai" });
  const guest = await request({ a: "join", id: host.id, name: "Hà" });
  for (const p of [host, guest])
    await request({ a: "start", id: host.id, token: p.token, x: { stage: 0 } });
  await request({ a: "place", id: host.id, token: guest.token, x: 3 });
  for (const p of [host, guest]) {
    const tab = client({}, [
      { ...p, me: p.p, key: "save", s: { ...guest.s, stage: 1 } },
    ]);
    for (const invite of [
      host.id.replace("-", "").toLowerCase(),
      tab.duoAddress(host.id, host.s.invite),
    ]) {
      await tab.enter(invite);
      assert.equal(tab.recovered.token, p.token);
      assert.equal(tab.recovered.p, p.p);
      assert.equal(tab.recovered.s.names.length, 2);
      assert.equal(tab.recovered.s.picks[0].x, 3);
      tab.recovered = null;
    }
    assert.equal(
      tab.savedDuo({ code: host.id, ref: "x".repeat(24) }).length,
      0,
    );
  }
  assert((await request({ a: "join", id: host.id, name: "Hà" })).error);
});

test("Losing a join response and reopening in a new tab reuses the pending ticket only for that invite", async () => {
  const data = new Map();
  const storage = {
    setItem: (k, v) => data.set(k, v),
    getItem: (k) => data.get(k),
  };
  const host = await request({ a: "create", name: "A" });
  const {
    id,
    s: { invite },
  } = host;
  const ticket = client(storage).joinTicket(id, invite);
  const submit = (t) =>
    request({ a: "join", name: "B", id, x: { invite, ticket: t } });
  await submit(ticket);
  const reopened = await submit(client(storage).joinTicket(id, ""));
  assert.equal(reopened.token, ticket);
  assert.equal(reopened.p, 1);
  assert.deepEqual(reopened.s.names, ["A", "B"]);
  assert.notEqual(client(storage).joinTicket("Z-000", "z".repeat(24)), ticket);
});
