import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "../dist/server/index.js";
import { testDatabase } from "./database.mjs";

const id = (n) => n.toString(16).padStart(24, "0");
const batch = (n, extra = {}) => ({
  id: id(n),
  visitor: id(300),
  visit: id(400),
  device: "mobile",
  browser: "Safari",
  area: "chords",
  views: 1,
  opens: 1,
  duration: 23000,
  clicks: 2,
  touch: 2,
  mouse: 0,
  cells: { t0: 1, t239: 1 },
  targets: { sheep: 2 },
  features: { sheep: 2, add: 1 },
  ...extra,
});
function fixture() {
  const DB = testDatabase(),
    env = { DB };
  const request = (path, body, headers = {}) =>
    worker.fetch(
      new Request(
        "https://doome.test/api" + path,
        body
          ? {
              method: "POST",
              headers: { "content-type": "application/json", ...headers },
              body: JSON.stringify(body),
            }
          : {},
      ),
      env,
    );
  const send = (b, headers) => request("/usage", b, headers);
  const report = async (days = 7) => {
    const res = await request("/insights?days=" + days);
    const data = await res.json();
    assert.equal(res.status, 200, JSON.stringify(data));
    return data;
  };
  return { DB, env, request, send, report };
}
test("Distinct visitor/session/page/screen counts and anonymous click maps survive retries and reloads", async () => {
  const { send, report, DB } = fixture();
  const empty = await report();
  assert.equal(empty.totals.visitors, 0);
  assert.equal(empty.since, null);
  for (const b of [
    batch(1),
    batch(1),
    batch(2, { views: 0, opens: 0 }),
    batch(3, {
      views: 0,
      area: "editor",
      features: { ask: 1 },
      targets: { ask: 2 },
    }),
    batch(4, { visit: id(401), device: "mobile" }),
    batch(5, {
      visitor: id(301),
      visit: id(402),
      device: "desktop",
      browser: "Edge",
      touch: 0,
      mouse: 2,
      cells: { m0: 1, m239: 1 },
    }),
  ])
    assert.equal((await send(b)).status, 200);
  DB.db
    .prepare("UPDATE visit_browsers SET first_seen=? WHERE id=?")
    .run(Date.now() - 12 * 86400000, id(300));
  const data = await report();
  assert.deepEqual(data.totals, {
    visitors: 2,
    views: 3,
    visits: 3,
    duration: 115000,
    clicks: 10,
    mouse: 2,
    touch: 8,
    fresh: 1,
    returning: 1,
    repeat: 1,
    active: 2,
  });
  assert.equal(data.series.length, 7);
  assert.equal(data.series.at(-1).visitors, 2);
  assert.equal(data.devices.find((r) => r.name === "mobile").visitors, 1);
  assert.equal(data.browsers.find((r) => r.name === "Edge").views, 1);
  assert.equal(data.areas.find((r) => r.name === "chords").opens, 3);
  assert.equal(data.features.find((r) => r.name === "add").n, 4);
  assert.equal(
    data.cells.find(
      (r) => r.area === "chords" && r.cell === 239 && r.device === "mobile",
    ).n,
    3,
  );
  assert.equal(
    data.targets.find((r) => r.area === "chords" && r.name === "sheep")
      .visitors,
    2,
  );
  assert.equal(data.allTargets.at(0).n, 8);
  assert.equal(
    data.lengths.reduce((t, r) => t + r.n, 0),
    3,
  );
  for (const key of [1, 2, 3, 4, 5, 300, 301, 400, 401, 402])
    assert.equal(JSON.stringify(data).includes(id(key)), false);
  assert.equal((await report(30)).totals.fresh, 1);
  assert.equal((await report(30)).totals.returning, 1);
});
test("Vietnam midnight, activity by hour, new vs returning and 90-day cleanup", async (t) => {
  const { DB, send, report } = fixture();
  let now = Date.parse("2026-03-01T16:59:59Z");
  t.mock.method(Date, "now", () => now);
  await send(batch(1));
  now += 2000;
  await send(batch(2));
  const today = await report(1);
  assert.equal(today.series[0].date, "2026-03-02");
  assert.equal(today.totals.views, 1);
  assert.equal(today.totals.returning, 1);
  assert.equal(today.week[0].weekday, 0);
  assert.equal(today.hours[0].h, 0);
  assert.equal((await report()).totals.views, 2);
  now += 91 * 86400000;
  await send(batch(3, { visitor: id(888), visit: id(889) }));
  assert.equal((await report(90)).totals.visitors, 1);
  assert.equal(
    DB.db.prepare("select count(*) n from visit_activity").get().n,
    1,
  );
  assert.equal(
    DB.db.prepare("select count(*) n from visit_browsers").get().n,
    1,
  );
});
test("Reporting rejects unknown dimensions, raw strings, invalid grid totals and cross-site writes", async () => {
  const { request, send, report } = fixture();
  for (const bad of [
    { targets: { SomeonesName: 2 } },
    { area: "<svg>" },
    { features: { untrusted: 1 } },
    { cells: { t240: 2 } },
    { cells: { t0: 1 } },
    { cells: { m0: 2 } },
    { duration: -1 },
    { browser: "full user agent" },
    { mouse: 1 },
    { clicks: 7 },
  ])
    assert.equal((await send(batch(1, bad))).status, 400);
  assert.equal(
    (await send(batch(2), { "sec-fetch-site": "cross-site" })).status,
    403,
  );
  assert.equal((await request("/insights?days=999")).status, 400);
  await send(batch(3), { dnt: "1" });
  await send(batch(4), { "sec-gpc": "1" });
  assert.equal((await report()).totals.views, 0);
});
test("Operational AI counts separate writer requests, unavailable models, failed inference and cached compositions", async (t) => {
  const { env, request, report } = fixture();
  const session = id(800);
  await request("/session", { session, stage: 4 });
  const hint = {
    a: "hint",
    x: {
      session,
      keyword: "Secret rain",
      lyrics: ["I put your coat in a drawer"],
      language: "en",
    },
  };
  const song = {
    a: "song",
    x: { session, picks: [0, 7, 21, 5], style: "folk", bpm: 96 },
  };
  const mock = t.mock.method(
    globalThis,
    "fetch",
    async () => new Response("", { status: 429 }),
  );
  await request("", hint);
  await request("", song);
  assert.equal(mock.mock.callCount(), 0);
  env.OPENROUTER_API_KEY = "test-key";
  await request("", hint);
  mock.mock.mockImplementation(async () =>
    Response.json({
      choices: [
        {
          message: {
            content: JSON.stringify({
              hook: [64, 67, 72, 67, 71, 67, 62],
              verse: [60, 62, 64, 60],
              rhythm: 1,
            }),
          },
        },
      ],
    }),
  );
  await request("", song);
  await request("", song);
  assert.equal(mock.mock.callCount(), 2);
  const data = await report();
  const results = Object.fromEntries(
    data.ai.map((r) => [r.kind + "/" + r.outcome, r.n]),
  );
  assert.deepEqual(results, {
    "lyrics/offline": 1,
    "lyrics/failed": 1,
    "guitar/ok": 1,
    "guitar/cache": 1,
    "guitar/offline": 1,
  });
  assert(!JSON.stringify(data).includes("Secret rain"));
});

test("Research aggregates real runs, filters, suppresses rare models and deduplicates retries", async () => {
  const { send, request, DB } = fixture();
  const api = async (path = "") => {
    const r = await request("/research" + path);
    assert.equal(r.status, 200);
    return r.json();
  };
  assert.equal((await api()).rows, 0);
  const evidence = {
    version: "R48",
    model: "SM-G991B",
    brand: "Samsung",
    os: "Android",
    size: "360–399",
    orientation: "Portrait",
    picks: [0, 7, 21, 5],
    style: "finger",
    bpm: 98,
    secret: "do not persist",
    counts: { loopStart: 1, httpOK: 3, arbitrary: 9 },
    times: { nylon: [320, 1] },
  };
  for (const stage of [1, 1, 2, 3, 4]) {
    const r = await send(
      batch(stage, {
        stage,
        mode: "Duo",
        play: id(88),
        finished: +(stage === 4),
        area: ["", "chords", "lyrics", "bass", "concert"][stage],
        evidence:
          stage === 1
            ? evidence
            : { version: "R48", os: "Android", model: evidence.model },
      }),
    );
    assert.equal(r.status, 200);
  }
  await send(
    batch(7, {
      area: "waiting",
      visit: id(501),
      evidence: {
        version: "R48",
        counts: { fanLink: 1, fanJoin: 1, readyFan: 1, rose: 4 },
      },
    }),
  );
  const d = await api();
  assert.equal(d.rows, 5);
  assert.equal(d.versions.R48.complete, 1);
  assert.equal(d.versions.R48.loops, 1);
  assert.equal(d.guitar.samples, 1);
  assert.deepEqual(d.guitar.progressions, [["0-7-21-5", 1]]);
  assert.equal(d.times.nylon.ms, 320);
  assert.equal(d.audience.ready, 1);
  assert.equal(d.counts.rose, 4);
  assert.equal((await api("?mode=Solo")).totals.starts, 0);
  assert.equal((await api("?device=desktop")).visitors, 0);
  assert.equal((await request("/research?days=-1")).status, 400);
  for (const s of [
    id(88),
    id(300),
    id(400),
    evidence.model,
    "do not persist",
    "arbitrary",
  ])
    assert.ok(!JSON.stringify(d).includes(s));
  assert.ok(
    !DB.db
      .prepare("SELECT evidence FROM visit_activity WHERE id=?")
      .get(id(1))
      .evidence.includes("do not persist"),
  );
});
test("Lobby omits the backend shortcut and retains the audience control", async () => {
  const text = await (
    await worker.fetch(new Request("https://doome.test/"), {})
  ).text();
  assert.doesNotMatch(text, /backendButton/);
  assert.match(text, /id="lobbyGuests"/);
  assert.equal(
    (
      await worker.fetch(new Request("https://doome.test/backend"), {})
    ).headers.get("location"),
    "/?backend=research",
  );
});

test("Click counts survive legacy batches, timed presses and declared hardware stay distinct", async () => {
  const { send, request } = fixture();
  const detail = {
    version: "R49",
    kind: "Laptop",
    reported: true,
    brand: "Dell",
    hour: 18,
    actions: {
      targets: { sheep: [6000, 2, 240, 2], injected: [123, 1] },
      features: { add: [4200, 1], sheep: [55, 80] },
    },
  };
  await send(batch(11, { device: "desktop", evidence: detail }));
  await send(batch(12, { area: "editor" }));
  const report = await (await request("/research")).json();
  assert.equal(report.hardware.Laptop.Dell.reported, 1);
  assert.equal(report.interactions[2].clicks, 2);
  assert.equal(report.interactions[2].targets.sheep.timed, 0);
  const a = report.interactions[1];
  assert.equal(a.targets.sheep.hours[18], 2);
  assert.equal(a.targets.sheep.hold, 240);
  assert.equal(a.features.add.ms, 4200);
  assert.equal(a.features.sheep.timed, 0);
  assert.ok(!JSON.stringify(report).includes("injected"));
});

test("Zero-count controls and language coverage remain distinct from historical presses", async () => {
  const { send, request } = fixture();
  await send(
    batch(11, {
      evidence: {
        version: "R50",
        language: "vi",
        browserLanguage: "en",
        counts: { httpOK: 4, httpFail: 1 },
      },
    }),
  );
  await send(
    batch(12, {
      area: "editor",
      visitor: id(301),
      evidence: {
        version: "R50",
        language: "injected",
        browserLanguage: "private",
      },
    }),
  );
  const d = await (await request("/research")).json();
  assert.equal(d.interactions[1].targets.style.n, 0);
  assert.equal(d.interactions[1].targets.sheep.n, 2);
  assert.equal(d.interactions[3].targets.record.n, 0);
  assert.equal(d.diagnostics.R50.requests, 5);
  assert.equal(d.diagnostics.R50.failures, 1);
  assert.equal(d.languages.vi.clicks, 2);
  assert.equal(d.languages.Unknown.clicks, 2);
  assert.ok(d.breakdown.browserLanguage.some(([k]) => k === "en"));
  assert.ok(!JSON.stringify(d).includes("injected"));
  for (const a of d.interactions)
    for (const k of Object.keys(a.targets)) assert.ok(doomeMetrics.names[k], k);
});

test("Pre-language records never count as known languages", async () => {
  const { DB, send, request } = fixture();
  await send(batch(13, { evidence: { version: "R49" } }));
  DB.db.exec(
    "UPDATE visit_activity SET evidence=json_remove(evidence,'$.language','$.browserLanguage')",
  );
  const d = await (await request("/research")).json();
  assert.deepEqual(d.breakdown.language, [["Unknown", 1]]);
  assert.deepEqual(d.breakdown.browserLanguage, [["Unknown", 1]]);
});
test("Roles separate guest, solo, both seats and legacy Duo without exposing identifiers", async () => {
  const { send, request } = fixture();
  for (const [i, actor] of [
    "Guest",
    "Solo",
    "Duo1",
    "Duo2",
    "DuoUnknown",
  ].entries()) {
    const event = batch(60 + i, {
      ...(i
        ? {
            stage: 1,
            play: id(990 + i),
            mode: i === 1 ? "Solo" : "Duo",
            finished: 0,
          }
        : { area: "waiting" }),
      evidence: { version: "R51", role: actor },
      targets: { [i ? "sheep" : "outfit"]: 2 },
      features: { [i ? "add" : "guestFit"]: i + 1 },
    });
    await send(event);
    await send(event);
  }
  await send(
    batch(69, {
      area: "audience",
      targets: { emote_clap: 2 },
      features: { emote: 1 },
    }),
  );
  const { roles: r } = await (await request("/research")).json();
  assert.equal(r.Guest.waiting.features.guestFit, 1);
  assert.equal(r.Guest.all.visits, 1);
  assert.equal(r.Guest.all.clicks, 4);
  assert.equal(r.Guest.audience.targets.emote_clap, 2);
  assert.equal(r.Solo.s1.features.add, 2);
  assert.equal(r.Duo1.s1.features.add, 3);
  assert.equal(r.Duo2.s1.features.add, 4);
  assert.equal(r.DuoUnknown.s1.features.add, 5);
  assert.ok(!JSON.stringify(r).includes(id(400)));
});

test("Heatmaps isolate roles across shared devices and keep pre-show clicks separate", async () => {
  const { send, request } = fixture();
  const roles = [
    "Guest",
    "Guest",
    "Guest",
    "Guest",
    "Solo",
    "Duo1",
    "Duo2",
    "DuoUnknown",
  ];
  for (const [i, role] of roles.entries()) {
    const area =
      ["waiting", "warmup", "liveAudience", "audience"][i] || "chords";
    await send(
      batch(81 + i, {
        area,
        cells: { ["t" + i]: 2 },
        ...(i >= 4
          ? {
              mode: i === 4 ? "Solo" : "Duo",
              play: id(1100 + i),
              stage: 1,
              finished: 0,
            }
          : {}),
        evidence: { version: "R52", role },
      }),
    );
  }
  for (const role of new Set(roles)) {
    const r = await (await request("/insights?days=7&role=" + role)).json();
    const expected = roles.flatMap((v, i) => (v === role ? [i] : []));
    assert.equal(r.role, role);
    assert.deepEqual(r.cells.map((x) => x.cell).sort(), expected);
    assert.equal(r.totals.clicks, expected.length * 2);
    assert.equal(r.allTargets[0].n, r.totals.clicks);
    assert.equal(r.totals.visitors, 1);
    assert.equal(r.areas.length, expected.length);
  }
  assert.equal((await request("/insights?role=nonsense")).status, 400);
});
test("First-time browsers move to returning without double counting refreshes or retry batches", async () => {
  const { send, report } = fixture();
  await send(batch(1));
  await send(batch(2));
  assert.equal((await report()).totals.returning, 0);
  const event = batch(3, { evidence: { version: "R53", reopened: true } });
  await send(event);
  await send(event);
  let d = await report();
  assert.equal(d.totals.returning, 1);
  assert.equal(d.totals.fresh, 0);
  assert.equal(d.totals.repeat, 0);
  assert.equal(d.totals.views, 3);
  assert.equal(d.series.at(-1).returning, 1);
  await send(batch(4, { visit: id(401) }));
  for (const days of [1, 7, 30, 90]) {
    d = await report(days);
    assert.equal(d.totals.returning, 1);
    assert.equal(d.totals.repeat, 1);
    assert.equal(d.totals.fresh + d.totals.returning, d.totals.visitors);
  }
});

test("Only a shared opt-in code combines browsers in estimated people", async (t) => {
  const { send, report } = fixture();
  let now = Date.now();
  t.mock.method(Date, "now", () => now++);
  const group = "a".repeat(64);
  const second = { visitor: id(312), visit: id(512), browser: "Safari" };
  await send(
    batch(1, { browser: "Other", evidence: { version: "R54", os: "macOS" } }),
  );
  await send(batch(2, second));
  assert.equal((await report()).estimatedPeople, 2);
  await send(batch(3, { evidence: { version: "R54", group } }));
  await send(batch(4, { ...second, evidence: { version: "R54", group } }));
  const d = await report();
  assert.equal(d.estimatedPeople, 1);
  assert.equal(d.totals.visitors, 2);
  assert.equal(d.browserDetail[0].os, "macOS");
  assert.ok(!JSON.stringify(d).includes(group));
  await send(
    batch(5, { ...second, evidence: { version: "R54", group: "none" } }),
  );
  assert.equal((await report()).estimatedPeople, 2);
});
