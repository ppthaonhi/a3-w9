import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import worker from "../dist/server/index.js";
import { testDatabase } from "./database.mjs";

const origin = "https://doome.test";
const endpoint = "/connect/openrouter";
const seed = () => randomBytes(32).toString("base64url");
const newLink = () => ({
  state: seed(),
  verifier: seed(),
  origin,
  until: Date.now() + 60000,
  wrap: randomBytes(32).toString("base64"),
});
const session = seed().slice(0, 24);
const lyrics = ["Bà đi qua con dốc", "Tui đợi ở đầu cầu"];
const sample = {
  session,
  keyword: "cơn mưa",
  language: "vi",
  lyrics,
  previous: "Trong quán cà phê\nMột cái ghế",
};
const api = (env, body, path = "/api") =>
  worker.fetch(
    new Request(origin + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
    env,
  );
const hint = (env, x = sample, extra = {}) =>
  api(env, { a: "hint", x, ...extra });
async function stage2(env, participant = session) {
  const sessionRes = await api(
    env,
    { session: participant, stage: 2 },
    "/api/session",
  );
  assert.equal(sessionRes.status, 200);
}
const model = (lines) =>
  Response.json({
    choices: [{ message: { content: JSON.stringify({ lines }) } }],
  });

test("Owner code is single-use and stored sealed. Each suggestion uses a new free inference with scoped song context", async (t) => {
  const cfg = newLink(),
    DB = testDatabase();
  const env = { DB, DOOME_ROUTER_LINK: JSON.stringify(cfg) };
  const fake = "sk-or-v1-" + seed();
  const finish = (state, code) =>
    worker.fetch(
      new Request(
        origin + endpoint + "?" + new URLSearchParams({ state, code }),
      ),
      env,
    );
  const inputs = [];
  const calls = t.mock.method(globalThis, "fetch", async (url, init) => {
    const req = JSON.parse(init.body);
    if (url === "https://openrouter.ai/api/v1/auth/keys") {
      inputs.push({ auth: req });
      return Response.json({ key: fake });
    }
    inputs.push({ url, req, headers: init.headers });
    return model(["Cơn mưa ngang qua cầu", "Tui đưa bà về ngõ"]);
  });
  await stage2(env);
  assert.equal((await (await hint(env)).json()).error, "not_connected");
  assert.equal(
    (await finish(seed(), "anycode")).headers.get("location"),
    "/connect/result?status=expired",
  );
  assert.equal(calls.mock.callCount(), 0);
  const auth = await finish(cfg.state, "valid");
  assert.equal(auth.status, 303);
  assert.equal(auth.headers.get("location"), "/connect/result?status=ok");
  assert(!JSON.stringify([...auth.headers]).includes(fake));
  assert.equal(inputs[0].auth.code_verifier, cfg.verifier);
  assert.equal(inputs[0].auth.code_challenge_method, "S256");
  assert(
    !DB.db
      .prepare("SELECT sealed FROM lyric_service")
      .get()
      .sealed.includes(fake),
  );
  assert.match(
    (await finish(cfg.state, "duplicate")).headers.get("location"),
    /used$/,
  );
  for (const changed of ["Tui đợi ở đầu cầu", "Bà đợi tui ở ga"]) {
    const response = await hint(
      env,
      { ...sample, lyrics: [lyrics[0], changed], model: "paid", name: "Tuyết" },
      { token: "keep-in-room", name: "Nam" },
    );
    const expected = { hint: "Cơn mưa ngang qua cầu\nTui đưa bà về ngõ" };
    assert.deepEqual(await response.json(), expected);
    const { url, req, headers } = inputs.at(-1);
    assert.equal(url, "https://openrouter.ai/api/v1/chat/completions");
    assert.equal(headers.Authorization, "Bearer " + fake);
    assert.equal(req.model, "openrouter/free");
    assert.equal(req.provider.data_collection, "deny");
    assert.deepEqual(req.provider.max_price, {
      prompt: 0,
      completion: 0,
      request: 0,
    });
    assert(!req.tools);
    assert.match(req.messages[0].content, /Preserve the writer's real voice/);
    assert.match(req.messages[0].content, /no-ai-slop/);
    assert.deepEqual(JSON.parse(req.messages[1].content), {
      language: "vi",
      keyword: sample.keyword,
      verses: [lyrics[0]],
      draft: changed,
      avoid: sample.previous,
    });
  }
  assert.equal(calls.mock.callCount(), 3);
  const dashboard = await worker.fetch(
    new Request(origin + "/api/dashboard"),
    env,
  );
  const view = await dashboard.text();
  assert(
    !view.includes(fake) &&
      !view.includes(cfg.verifier) &&
      !view.includes(lyrics[0]),
  );
});
test("Empty and revoked setups fail closed. No paid retry and no leaked errors, malformed lyrics or arbitrary prompts", async (t) => {
  const env = { DB: testDatabase(), OPENROUTER_API_KEY: seed() };
  const own = { ...sample, session: seed().slice(0, 24) };
  const mock = t.mock.method(
    globalThis,
    "fetch",
    async () => new Response(env.OPENROUTER_API_KEY, { status: 429 }),
  );
  assert.equal((await hint(env, own)).status, 403);
  await stage2(env, own.session);
  assert.equal(
    (await hint(env, { ...sample, keyword: "x".repeat(61) })).status,
    400,
  );
  assert.equal(
    (await hint(env, { ...sample, lyrics: ["x".repeat(351)] })).status,
    400,
  );
  assert.equal(
    (await hint(env, sample, { id: "A-123", token: session })).status,
    403,
  );
  assert.equal(mock.mock.callCount(), 0);
  assert.deepEqual(await (await hint(env, own)).json(), { error: "busy" });
  assert.equal(mock.mock.callCount(), 1);
  mock.mock.mockImplementation(async () => model(["Cơn mưa", "Cơn mưa"]));
  assert.deepEqual(await (await hint(env, own)).json(), { error: "unusable" });
  mock.mock.mockImplementation(async () => model(["These are", "unrelated"]));
  assert.deepEqual(await (await hint(env, own)).json(), { error: "unusable" });
  mock.mock.mockImplementation(async () => {
    throw Error(env.OPENROUTER_API_KEY);
  });
  assert.deepEqual(await (await hint(env, own)).json(), {
    error: "unavailable",
  });
  for (let i = 0; i < 4; i++) await hint(env, own);
  assert.equal((await hint(env, own)).status, 429);
  assert.equal(mock.mock.callCount(), 8);
});
test("Duo requires a current player's session at the lyric stage", async (t) => {
  const env = { DB: testDatabase(), OPENROUTER_API_KEY: seed() };
  const call = t.mock.method(globalThis, "fetch", async () =>
    model(["The rain is at my window", "Your gloves are on my sill"]),
  );
  const { id, token } = await (
    await api(env, { a: "create", name: "Amy", x: { title: "Field" } })
  ).json();
  const x = { language: "en", keyword: "rain", lyrics: ["You left your coat"] };
  assert.equal((await hint(env, x, { id, token })).status, 403);
  env.DB.db.prepare("UPDATE rooms SET stage=2 WHERE code=?").run(id);
  assert.equal((await hint(env, x, { id, token: session })).status, 403);
  assert.equal((await hint(env, x, { id, token })).status, 200);
  assert.equal(call.mock.callCount(), 1);
});
