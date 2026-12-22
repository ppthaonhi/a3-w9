import { test } from "node:test";
import QRCode from "qrcode";
import qrLink from "../shared/qr-link.cjs";
import assert from "node:assert/strict";
import worker from "../dist/server/index.js";
import { testDatabase } from "./database.mjs";
const DB = testDatabase();
const fetchSite = (path, body) =>
  worker.fetch(
    new Request(
      "https://example.com" + path,
      body
        ? {
            method: "POST",
            body: JSON.stringify(body),
            headers: { "content-type": "application/json" },
          }
        : {},
    ),
    { DB },
  );
const api = async (a, room, x) => {
  const res = await fetchSite("/api", { a, ...room, x });
  return res.json();
};
test("Room and album QR codes encode the exact shared link with a clear border", async () => {
  const ref = "0123456789ABCDEFGHIJKLMN";
  const drawings = new Set();
  for (const query of ["room=Q-950&invite=", "room=Q-951&invite=", "listen="]) {
    const link =
      "https://doome-music-farm.ampleopossum1.chatgpt.site/?" + query + ref;
    const res = await fetchSite("/qr?u=" + encodeURIComponent(link));
    assert.equal(res.status, 200);
    assert.match(res.headers.get("cache-control"), /no-store/);
    const drawing = await res.text();
    const width = (QRCode.create(link).modules.size + 8) * 10;
    assert.equal(
      drawing,
      await QRCode.toString(link, { type: "svg", margin: 4, width }),
    );
    drawings.add(drawing);
  }
  assert.equal(drawings.size, 3);
});
test("The lobby, rail and concert sign use the solid Funky Crack uppercase subset", async () => {
  const html = await (await fetchSite("/")).text();
  assert.match(html, /href="funky-crack-solid\.woff2"/);
  const font = await fetchSite("/funky-crack-solid.woff2");
  assert.equal(font.headers.get("content-type"), "font/woff2");
  assert.equal(
    new TextDecoder().decode((await font.arrayBuffer()).slice(0, 4)),
    "wOF2",
  );
  const layout = await (await fetchSite("/layout.css")).text();
  assert.match(
    layout,
    /font-family: "Funky Crack";\s+src: url\("funky-crack-solid\.woff2"\)/,
  );
  const art = await (await fetchSite("/art.js")).text();
  assert.match(art, /class="wordmark">DOOME<\/h1>/);
  assert.match(art, /class="stageBrand">DOOME<\/div>/);
  assert.match(
    await (await fetchSite("/concert.js")).text(),
    /<text class="marqueeName"[^>]*>DOOME<\/text>/,
  );
});
test("Changing a Duo code replaces the invite but preserves both sessions", async () => {
  const first = await api("create", { name: "Mai" }, { title: "Mây" });
  const key = first.s.invite;
  const original = { id: first.id, token: first.token, roomKey: key };
  const rotate = (actor, invite) => api("rotateInvite", actor, { invite });
  const [one, two] = await Promise.all([
    rotate(original, key),
    rotate(original, key),
  ]);
  assert.notEqual(one.id, first.id);
  assert.notEqual(one.s.invite, key);
  assert.equal(one.token, first.token);
  assert.deepEqual(one, two, "concurrent double click only rotates once");
  assert(
    (await api("join", { id: first.id, roomKey: key }, { invite: key })).error,
  );
  assert((await api("join", { id: first.id })).error);
  assert((await api("join", { id: one.id }, { invite: key })).error);
  const guest = await api(
    "join",
    { id: one.id, name: "Linh" },
    { invite: one.s.invite },
  );
  assert.equal(guest.p, 1);
  const joined = { id: guest.id, token: guest.token, roomKey: guest.s.roomKey };
  assert((await rotate(joined, one.s.invite)).error);
  assert((await rotate({ id: one.id, roomKey: key }, one.s.invite)).error);
  assert.deepEqual((await api("start", joined, { stage: 0 })).s.ready, [1]);
  const fresh = await rotate({ ...original, id: one.id }, one.s.invite);
  assert.notEqual(fresh.id, one.id);
  assert.deepEqual(fresh.s.names, ["Mai", "Linh"]);
  assert.equal(fresh.s.title, "Mây");
  assert.deepEqual(fresh.s.ready, [1]);
  for (const member of [original, joined]) {
    const after = await api("poll", member);
    assert.equal(after.id, fresh.id);
    assert.equal(after.token, member.token);
    assert.deepEqual(after.s, fresh.s);
  }
  const entering = await api("start", original, { stage: 0 });
  assert.equal(entering.s.stage, 1);
  assert((await rotate(entering, fresh.s.invite)).error);
  assert.equal(
    (await api("poll", { id: fresh.id, token: guest.token })).s.stage,
    1,
  );
});
test("QR codes and invitations point to the same room, no anonymous read access", async () => {
  const host = await api("create", { name: "Mai" }, { title: "Cánh Đồng" });
  assert.match(host.id, /^[A-Z]-\d{3}$/);
  const link =
    "https://example.com/?room=" + host.id + "&invite=" + host.s.invite;
  const qr = await fetchSite("/qr?u=" + encodeURIComponent(link));
  assert.equal(qr.headers.get("content-type"), "image/svg+xml");
  assert.match(await qr.text(), /^<svg/);
  assert.match(await (await fetchSite(link.slice(19))).text(), /duo.js/);
  assert((await api("poll", { id: host.id })).error);
  const wrong = await api(
    "join",
    { id: host.id, name: "P" },
    { invite: "lost" },
  );
  assert(wrong.error);
  const room = { id: host.id, name: "Linh" };
  const tries = ["a".repeat(24), "b".repeat(24)];
  const pair = await Promise.all(
    tries.map((ticket) => api("join", room, { ticket, invite: host.s.invite })),
  );
  assert.equal(pair.filter((r) => r.p === 1).length, 1);
  const player = pair.find((r) => r.p === 1);
  assert.notEqual(player.token, host.token);
  assert.deepEqual(
    (await api("join", room, { ticket: player.token })).s.names,
    ["Mai", "Linh"],
  );
  const a = { id: host.id, token: host.token },
    b = { id: host.id, token: player.token };
  assert.deepEqual((await api("start", a, { stage: 0 })).s.ready, [0]);
  assert.equal((await api("start", a, { stage: 0 })).s.stage, 0);
  assert.deepEqual((await api("unready", a, { stage: 0 })).s.ready, []);
  assert.deepEqual((await api("start", b, { stage: 0 })).s.ready, [1]);
  assert.equal((await api("start", a, { stage: 0 })).s.stage, 1);
  await api("perform", a, {
    stage: 1,
    items: [
      { held: { i: 1, x: 0.5, y: 0.6, zone: "pen" }, draft: "never shared" },
    ],
  });
  const view = await api("watch", b, { stage: 1, after: null });
  assert.equal(view.items[0].held.i, 1);
  assert(!JSON.stringify(view).includes("never shared"));
  const pick = await Promise.all([api("place", a, 0), api("place", b, 1)]);
  const picked = (await api("poll", a)).s;
  assert.deepEqual(picked.picks.map((p) => p.x).sort(), [0, 1]);
  for (let i = 1; i <= 3; i++) {
    if (i === 2) {
      const own = (await api("save", b, { text: "Hát cùng nhau" })).s;
      const id = own.notes[0].id;
      assert.deepEqual(
        (await api("save", a, { id, text: "overwritten", color: 3 })).s,
        own,
      );
      assert.deepEqual((await api("delete", a, id)).s, own);
    }
    if (i === 3) {
      const request = { round: 0 };
      await api("recordReady", b, request);
      assert.deepEqual(
        (await api("recordReady", b, request)).s.recordReady,
        [1],
      );
      assert.deepEqual((await api("poll", a)).s.recordReady, [1]);
      assert.equal(
        (await api("bass", b, { round: 0, note: 2 })).s.bass.length,
        0,
      );
      assert.equal((await api("bassRun", a, [1, 2])).s.bass.length, 0);
      assert.deepEqual((await api("next", a, { stage: 3 })).s.ready, []);
      await api("recordStop", b, request);
      assert.deepEqual(
        (await api("recordReady", a, request)).s.recordReady,
        [],
      );
      await Promise.all([
        api("recordReady", b, { round: 1 }),
        api("recordReady", a, { round: 1 }),
      ]);
      assert.equal((await api("poll", a)).s.recordReady.length, 2);
      await api("bass", b, { round: 1, note: 1 });
      const stopped = (await api("recordStop", a, { round: 1 })).s;
      assert.deepEqual(stopped.recordReady, []);
      assert.deepEqual(stopped.bass, [{ p: 1, x: 1 }]);
      assert.equal(stopped.events.at(-1).action, "recordStop");
      assert.deepEqual(
        (await api("bass", b, { round: 1, note: 0 })).s,
        stopped,
      );
    }
    assert.equal((await api("next", a, { stage: i })).s.stage, i);
    assert.equal((await api("next", b, { stage: i - 1 })).s.stage, i);
    await Promise.all([
      api("next", a, { stage: i }),
      api("next", b, { stage: i }),
    ]);
    assert.equal((await api("poll", b)).s.stage, i + 1);
  }
  await api("cheer", b, "rose");
  const cheers = await api("cheers", a, {});
  assert.deepEqual(cheers.items, ["rose"]);
  assert.deepEqual((await api("cheers", a, { after: cheers.after })).items, []);
  const game = (await api("poll", a)).s;
  assert.equal(game.bass.length, 1);
  const shared = await (
    await fetchSite("/api/songs", { game, title: "Hi" })
  ).json();
  assert(shared.id);
  const path = "/api/songs/" + shared.id;
  const item = await (await fetchSite(path)).json();
  assert.equal(item.game.notes[0].text, "Hát cùng nhau");
  assert(!JSON.stringify(item).includes(host.s.invite));
  const reacts = await (
    await fetchSite(path + "/reactions", {
      type: "rose",
      from: "abc".repeat(8),
    })
  ).json();
  assert.equal(reacts.counts.rose, 1);
  const publicStats = await (await fetchSite("/api/dashboard")).json();
  assert.equal(publicStats.reached.Duo[4], 1);
  assert(!JSON.stringify(publicStats).includes("Linh"));
  assert.equal((await fetchSite("/api/admin", {})).status, 404);
  DB.db.prepare("UPDATE rooms SET seen=0").run();
  assert((await api("join", room, { ticket: player.token })).error);
});
test("Deep link parser tolerates lowercase and pasted URLs", async () => {
  const code =
    (await (await fetchSite("/hosting.js")).text()) +
    "\n" +
    (await (await fetchSite("/qr-link.js")).text()) +
    "\n" +
    (await (await fetchSite("/duo.js")).text());
  const parse = new Function("location", code + ";return parseInvite")({
    origin: "https://example.com",
    hostname: "example.com",
  });
  assert.equal(parse("c-123").code, "C-123");
  const ref = "1234567890AbCdEfGhIjKl_-";
  const link = "HTTPS://EXAMPLE.COM/DG349HWXV12FUEEG1DG00U6AJ2969T88U";
  assert.deepEqual(parse(link), { code: "G-349", ref });
  assert.equal(
    parse("https://example.com/?room=d081&via=social").code,
    "D-081",
  );
  assert.equal(parse("https://example.com/"), null);
  assert.equal(parse("https://example.com/?room=E-183&invite=typo"), null);
});
test("Hosting handoff keeps just the suggested names, never a private room token", async () => {
  const code =
    (await (await fetchSite("/hosting.js")).text()) +
    "\n" +
    (await (await fetchSite("/duo.js")).text());
  let target;
  const location = {
    hostname: "test.preview.chatgpt.site",
    assign: (v) => (target = new URL(v)),
  };
  const fromPreview = new Function(
    "location",
    "s",
    "nameLocal",
    "lang",
    code + ";return startDuo",
  );
  fromPreview(
    location,
    { title: "Gió & Mây", token: "private" },
    "Nắng",
    "vi",
  )();
  assert.equal(target.hostname, "doome-music-farm.ampleopossum1.chatgpt.site");
  assert.equal(target.search, "");
  assert(!target.href.includes("private"));
  const options = new URLSearchParams(target.hash.split("?")[1]);
  assert.equal(options.get("title"), "Gió & Mây");
  assert.equal(options.get("name"), "Nắng");
});

test("Previously shared compact Duo and album URLs still work", async () => {
  for (const [ref, suffix] of [
    ["A".repeat(24), "0".repeat(28)],
    ["_".repeat(24), "LAEBSI7RPGFOZ4ONCAUB1GCX0FLR"],
    ["1234567890AbCdEfGhIjKl_-", "HWXV12FUEEG1DG00U6AJ2969T88U"],
  ]) {
    for (const [prefix, query] of [
      ["DK005", "room=K-005&invite="],
      ["L", "listen="],
    ]) {
      const response = await fetchSite("/" + prefix + suffix);
      assert.equal(response.status, 302);
      assert.equal(response.headers.get("Location"), "/?" + query + ref);
    }
  }
  assert.equal(qrLink.expand("/DC873" + "Z".repeat(28)), null);
  assert.equal(qrLink.expand("/D"), null);
});
