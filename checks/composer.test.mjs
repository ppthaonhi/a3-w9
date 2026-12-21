import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import worker from "../dist/server/index.js";
import { testDatabase } from "./database.mjs";
import {
  compose,
  musicInput,
  safePhrase,
  symbols,
} from "../shared/composer.mjs";
import { snapshot } from "../shared/snapshot.mjs";

const score = readFileSync("public/score.js", "utf8");
const phrase = {
  hook: [64, 67, 72, 67, 71, 67, 62],
  verse: [60, 62, 64, 60],
  rhythm: 1,
};
const response = () =>
  Response.json({
    choices: [
      { message: { content: JSON.stringify({ ...phrase, extra: "ignore" }) } },
    ],
  });
const host = "a".repeat(24),
  guest = "b".repeat(24),
  session = "c".repeat(24);
const x = {
  session,
  picks: [0, 7, 21, 5],
  style: "folk",
  bpm: 96,
  lyrics: ["private"],
  name: "listener",
};
const game = {
  names: ["a", "b"],
  picks: x.picks.map((x) => ({ x })),
  notes: [{ text: "one line" }],
  bass: [],
  stage: 4,
  guitarMode: "original",
  guitarStyle: "finger",
};
const req = (env, body, path = "/api") =>
  worker.fetch(
    new Request("https://doome.test" + path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
    env,
  );

test("Stage 4 sends only chord symbols, tempo, genre and meter to free routes", async (t) => {
  const env = { DB: testDatabase(), OPENROUTER_API_KEY: "test-only" };
  const fetchMock = t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(url, "https://openrouter.ai/api/v1/chat/completions");
    const data = JSON.parse(init.body);
    assert.equal(data.model, "openrouter/free");
    assert.deepEqual(data.provider.max_price, {
      prompt: 0,
      completion: 0,
      request: 0,
    });
    assert.deepEqual(JSON.parse(data.messages[1].content), {
      chords: ["C", "G", "Am", "F"],
      style: "folk",
      bpm: 96,
      meter: "3/4",
    });
    return response();
  });
  const read = () => req(env, { a: "song", x });
  assert.equal((await read()).status, 403);
  await req(env, { stage: 3, session }, "/api/session");
  assert.equal(
    await (await req({ DB: env.DB }, { a: "song", x })).json(),
    null,
  );
  assert.equal(fetchMock.mock.callCount(), 0);
  const plan = await (await read()).json();
  assert.deepEqual(plan, { phrase });
  assert.deepEqual(await (await read()).json(), plan);
  assert.equal(fetchMock.mock.callCount(), 1);
  assert.deepEqual(snapshot({ game, plan }).plan.phrase, phrase);
});

test("Both Duo musicians share one composition and outsiders cannot trigger it", async (t) => {
  const env = { DB: testDatabase(), OPENROUTER_API_KEY: "test-only" };
  const id = "F-849";
  env.DB.db
    .prepare(
      "INSERT INTO rooms(code,ref,host,guest,game,stage,version,seen) VALUES(?,?,?,?,?,4,1,?)",
    )
    .run(id, session, host, guest, JSON.stringify(game), Date.now());
  const fetchMock = t.mock.method(globalThis, "fetch", async () => {
    await new Promise((done) => setTimeout(done, 25));
    return response();
  });
  const call = (token, data = x) => req(env, { a: "song", x: data, id, token });
  assert.equal((await call(session)).status, 403);
  assert.equal((await call(guest, { ...x, picks: [7, 0] })).status, 409);
  const [a, b] = await Promise.all([call(host), call(guest)]);
  for (const res of [a, b]) assert.deepEqual(await res.json(), { phrase });
  assert.equal(fetchMock.mock.callCount(), 1);
});

test("Reject invalid proposals, failed requests and paid fallback", async (t) => {
  assert.equal(musicInput({ ...x, picks: [0, "private"] }), null);
  assert.equal(musicInput({ ...x, style: "not a style" }), null);
  assert.equal(
    safePhrase({ ...phrase, hook: [72, 55, 68, 60, 71, 65, 67] }),
    undefined,
  );
  assert.equal(safePhrase({ ...phrase, verse: [64, 64, 64, 64] }), undefined);
  assert.equal(safePhrase({ ...phrase, rhythm: 3 }), undefined);
  const replies = [
    () => new Response("", { status: 429 }),
    () => Response.json({ choices: [{ message: { content: "sorry" } }] }),
    () => {
      throw new Error("timeout");
    },
  ];
  const fetchMock = t.mock.method(globalThis, "fetch", async () =>
    replies.shift()(),
  );
  for (let i = 0; i < 3; i++)
    assert.equal(await compose(musicInput(x), "test-only"), null);
  assert.equal(fetchMock.mock.callCount(), 3);
});

test("Lead repeats over both choruses, accents the final answer and never adds a backing instrument without a take", () => {
  const notes = [];
  const scene = {
    pluckGuitar(...args) {
      notes.push(args);
    },
    brush() {},
  };
  vm.runInNewContext(
    score + "\nthis.symbols=parts.map(p=>p[0]); this.styles=styles;",
    scene,
  );
  assert.deepEqual(Array.from(scene.symbols), symbols);
  const lines = [
    "one two three four",
    "we go home",
    "come back to me",
    "at the front door",
  ];
  for (const style of scene.styles) {
    const form = scene.composition(game.picks, style.id, null, 4, 0, 90);
    const play = (plan) =>
      scene.arrange(
        {},
        { guitar: {} },
        game.picks,
        [],
        plan,
        lines,
        form,
        71,
        [],
        game,
      );
    const { sheet, bassCues } = play(phrase);
    assert.equal(bassCues.length, 0);
    const hook = (s, n) =>
      s.measures
        .slice(form.sections[n].start, form.sections[n].start + 4)
        .map((m) => m.melody);
    assert.deepEqual(hook(sheet, 3), hook(sheet, 5));
    assert.deepEqual(
      Array.from(hook(sheet, 3).slice(0, 2).flat(), (note) => note.midi),
      phrase.hook,
    );
    assert.notDeepEqual(hook(play(undefined).sheet, 3), hook(sheet, 3));
    assert.deepEqual(
      hook(play(undefined).sheet, 3),
      hook(play(undefined).sheet, 5),
    );
    for (const m of sheet.measures)
      for (const note of m.melody) assert(m.tones.includes(note.midi % 12));
    const count = (n) =>
      notes.filter(
        (a) =>
          a[4] >= form.sections[n].start * form.barSec &&
          a[4] < form.sections[n + 1].start * form.barSec,
      ).length;
    assert(count(5) > count(3));
    assert(notes.some((a) => a[8]?.vibrato > 0));
    assert(notes.some((a) => a[8]?.slide));
    notes.length = 0;
  }
});
