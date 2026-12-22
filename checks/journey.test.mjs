import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "../dist/server/index.js";
import { testDatabase } from "./database.mjs";
import { journey } from "../shared/journey.mjs";
const id = (n) => n.toString(16).padStart(24, "0");
function fixture() {
  const DB = testDatabase();
  const request = (path, body, headers = {}) =>
    worker.fetch(
      new Request(
        "https://doome.test/api/" + path,
        body
          ? {
              method: "POST",
              headers: { "content-type": "application/json", ...headers },
              body: JSON.stringify(body),
            }
          : {},
      ),
      { DB },
    );
  let seq = 0;
  const sample = (play, stage, extra = {}) => ({
    id: id(++seq),
    play: id(play),
    visitor: id(play + 100),
    visit: id(play + 200),
    device: "desktop",
    browser: "Firefox",
    area: ["", "chords", "lyrics", "bass", "concert"][stage],
    stage,
    mode: "Solo",
    views: 0,
    opens: 0,
    duration: 10000,
    clicks: 0,
    touch: 0,
    mouse: 0,
    cells: {},
    targets: {},
    features: {},
    finished: 0,
    ...extra,
  });
  const add = async (...args) => {
    const b = sample(...args);
    assert.equal((await request("usage", b)).status, 200);
    return b;
  };
  const report = async (s = "") => {
    const r = await request("journey?" + s);
    assert.equal(r.status, 200);
    return r.json();
  };
  return { DB, request, sample, add, report };
}

test("distinct people, repeat songs, drop timeout, resumed stages, editor time and idempotent finale", async () => {
  const { DB, request, add, report } = fixture();
  for (const n of [1, 2, 3, 4]) await add(501, n);
  const finale = await add(501, 4, { finished: 1, duration: 3000 });
  await request("usage", finale);
  await add(502, 1, { visitor: id(601) });
  await add(502, 2, { area: "editor" });
  await add(502, 1);
  await add(503, 1);
  await add(503, 2);
  DB.db
    .prepare("UPDATE visit_activity SET at=at-1900000 WHERE play_key=?")
    .run(id(502));
  let r = await report("days=7");
  assert.equal(JSON.stringify(r).includes(id(501)), false);
  assert.equal(JSON.stringify(r).includes(id(601)), false);
  const { Solo: a, Duo: b } = r.current;
  assert.equal(a.starts, 3);
  assert.equal(a.rate, 1 / 3);
  assert.equal(a.finishers, 1);
  assert.equal(b.rate, null);
  assert.deepEqual(a.stages[0], {
    stage: 1,
    players: 2,
    runs: 3,
    lost: 0,
    passed: 3,
    pending: 0,
    dropped: 0,
    active: 40000,
    mean: 13333,
  });
  assert.equal(a.stages[1].dropped, 1);
  assert.equal(a.stages[1].lost, 1);
  assert.equal(a.stages[1].pending, 1);
  assert.equal(a.stages[3].mean, 13000);
  await add(502, 3, { visitor: id(601) });
  r = await report();
  assert.equal(r.current.Solo.stages[1].dropped, 0);
  assert.equal(r.current.Solo.resumed, 1);
});

test("Duo seats follow their original devices. A late start or entering the concert alone cannot finish all four", async () => {
  const { add, report } = fixture();
  for (let n = 1; n <= 4; n++) {
    await add(801, n, {
      mode: "Duo",
      ...(n === 4 ? { device: "mobile", visitor: id(944), finished: 1 } : {}),
    });
    await add(802, n, { mode: "Duo", device: "mobile" });
  }
  await add(803, 4, { mode: "Duo", finished: 1 });
  const r = await report(),
    d = r.current.Duo;
  assert.equal(d.rate, 0.5);
  assert.equal(d.finishers, 1);
  assert.equal(d.stages[3].passed, 2);
  assert.equal(d.stages[3].pending, 1);
  assert.equal(r.current.Solo.starts, 0);
  assert.equal((await report("device=mobile")).current.Duo.rate, 0);
  assert.equal((await report("device=desktop")).current.Duo.rate, 1);
});

test("use UTC+7 cohort boundaries, excluding legacy usage without stage observations", async () => {
  const { DB, add, sample, request } = fixture();
  const yesterday = Date.UTC(2026, 2, 23, 16, 55),
    today = yesterday + 600000;
  await add(401, 1);
  await add(401, 2);
  await add(402, 1);
  DB.db
    .prepare(
      "UPDATE visit_activity SET at=CASE WHEN play_key=? AND stage=1 THEN ? ELSE ? END",
    )
    .run(id(401), yesterday, today);
  const batch = sample(405, 1);
  for (const k of ["play", "mode", "stage", "finished"]) delete batch[k];
  assert.equal((await request("usage", batch)).status, 200);
  const store = {
    statement: (sql, ...params) => DB.prepare(sql).bind(...params),
    batch: (q) => DB.batch(q),
  };
  const r = await journey(store, new URLSearchParams("days=1"), today);
  assert.equal(r.current.from, "2026-03-24");
  assert.equal(r.current.Solo.starts, 1);
  assert.equal(r.previous.Solo.stages[1].runs, 1);
  assert.equal(r.previous.Solo.stages[0].passed, 1);
});

test("feedback is voluntary, typed, retry safe, counted separately by mode and completion, and only aggregated", async () => {
  const { request, report } = fixture();
  const b = {
    id: id(731),
    mode: "Solo",
    stage: 2,
    device: "tablet",
    finished: 0,
    answers: [0, 1, 2, 3, 0],
  };
  for (const payload of [
    b,
    b,
    { ...b, id: id(732), stage: 4, finished: 1, answers: [1, 0, 0, 2, 1] },
  ])
    assert.equal((await request("feedback", payload)).status, 200);
  const r = await report();
  const s = r.current.Solo.survey;
  assert.equal(s.n, 2);
  assert.deepEqual(s.atStage, [0, 1, 0, 1]);
  assert.equal(s.finished, 1);
  assert.deepEqual(s.votes.goal, [1, 1, 0, 0]);
  assert.equal(s.votes.obstacle[2], 1);
  assert.equal(r.current.Duo.survey.n, 0);
  assert.equal((await report("device=mobile")).current.Solo.survey.n, 0);
  assert.equal(JSON.stringify(r).includes(b.id), false);
  for (const extra of [
    { id: "name" },
    { mode: "guest" },
    { answers: [0, 0, 50, 1, 1] },
    { finished: 1 },
    { answers: ["hello"] },
  ])
    assert.equal((await request("feedback", { ...b, ...extra })).status, 400);
});
test("invalid stages, passive opt-out, malformed filters and unobserved data cannot inflate progress", async () => {
  const { request, sample, report } = fixture();
  for (const extra of [
    { area: "audience" },
    { area: "lobby" },
    { mode: "fans" },
    { finished: 1 },
    { stage: 0 },
    { play: "leak" },
  ])
    assert.equal((await request("usage", sample(901, 2, extra))).status, 400);
  for (const q of ["days=2", "device=fake"])
    assert.equal((await request("journey?" + q)).status, 400);
  await request("usage", sample(901, 1), { "sec-gpc": "1" });
  const r = await report("days=90");
  assert.equal(r.previous, null);
  assert.equal(r.since, null);
  assert.equal(r.current.Solo.starts, 0);
  assert.equal(r.current.Duo.stages[2].mean, null);
});
