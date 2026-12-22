import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import worker from "../dist/server/index.js";
import { testDatabase } from "./database.mjs";

const origin = "https://ppthaonhi.github.io";
const home = origin + "/a3-w9/";
const service = "https://doome-music-farm.ampleopossum1.chatgpt.site";
const DB = testDatabase();
function call(path, body, headers = {}, method = body ? "POST" : "GET") {
  return worker.fetch(
    new Request(service + path, {
      method,
      headers: {
        origin,
        "sec-fetch-site": "cross-site",
        ...(body && { "content-type": "application/json" }),
        ...headers,
      },
      body: JSON.stringify(body),
    }),
    { DB },
  );
}

test("GitHub Pages keeps assets and invitations under the repository path", () => {
  const source = ["hosting", "duo"]
    .map((name) => readFileSync("public/" + name + ".js", "utf8"))
    .join("\n");
  for (const base of [
    home,
    home + "index.html",
    home + "public/",
    service + "/",
  ]) {
    const location = new URL(base + "?backend=progress");
    const { farmHost, duoAddress } = runInNewContext(
      source + "\n({farmHost,duoAddress})",
      { location, URL },
    );
    const local = location.origin === service;
    assert.equal(farmHost.service, local ? "" : service);
    assert.equal(
      duoAddress("K-005", "a".repeat(24)),
      (local ? service + "/" : home) + "?room=K-005&invite=" + "a".repeat(24),
    );
    assert.equal(
      new URL(farmHost.asset("nylon.mp3"), location).href,
      (local ? service + "/" : home + "public/") + "nylon.mp3",
    );
  }
});

test("Only Pages can preflight JSON API calls. No credentialed access or OAuth endpoints", async () => {
  const preflight = (path, overrides = {}) =>
    call(
      path,
      undefined,
      {
        "access-control-request-method": "POST",
        "access-control-request-headers": "content-type",
        ...overrides,
      },
      "OPTIONS",
    );
  const ok = await preflight("/api");
  assert.equal(ok.status, 204);
  assert.equal(ok.headers.get("access-control-allow-origin"), origin);
  assert.equal(ok.headers.get("access-control-allow-credentials"), null);
  assert.match(ok.headers.get("access-control-allow-headers"), /content-type/i);
  for (const response of [
    await preflight("/api", { origin: origin + ".example.com" }),
    await preflight("/api", { "access-control-request-method": "DELETE" }),
    await preflight("/api", {
      "access-control-request-headers": "authorization",
    }),
    await call(
      "/api",
      { a: "create" },
      { origin: "https://example.github.io" },
    ),
    await call("/api", { a: "create" }, { origin: "null" }),
  ]) {
    assert.equal(response.status, 403);
    assert.equal(response.headers.get("access-control-allow-origin"), null);
  }
  assert.equal(
    (await call("/connect/result")).headers.get("access-control-allow-origin"),
    null,
  );
  assert.equal(
    (await call("/api", { a: "create" }, { "content-type": "text/plain" }))
      .status,
    403,
  );
});

test("Pages musicians and audience share the Worker database, errors and live reports", async () => {
  const request = async (path, body, status = 200) => {
    const res = await call(path, body);
    assert.equal(res.status, status);
    assert.equal(res.headers.get("access-control-allow-origin"), origin);
    assert.match(res.headers.get("vary"), /Origin/i);
    return res.json();
  };
  const secret = "3".repeat(24);
  const hall = await request("/api/show", {
    a: "open",
    secret,
    stage: 0,
    rev: 0,
  });
  assert.equal(hall.ticket.length, 24);
  const seat = await request("/api/show", {
    a: "join",
    ticket: hall.ticket,
    visitor: "2".repeat(24),
    name: "Thảo",
  });
  assert.equal(seat.people.length, 1);
  assert.ok(!JSON.stringify(seat).includes(secret));
  const host = await request("/api", {
    a: "create",
    name: "Mai",
    x: { showKey: secret },
  });
  assert.equal(host.s.showKey, secret);
  const partner = await request("/api", {
    a: "join",
    name: "Lan",
    id: host.id,
    x: { invite: host.s.invite },
  });
  assert.equal(partner.p, 1);
  assert.equal(partner.id, host.id);
  for (const path of [
    "/api/health",
    "/api/dashboard",
    "/api/journey?days=7&device=all",
    "/api/insights?days=7",
  ])
    assert.ok(await request(path));
  await request("/api/missing", undefined, 404);
});
