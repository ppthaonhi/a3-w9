import { test } from "node:test";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { pagesEntry } from "../pages.mjs";

test("The Pages entry is current and boots the local game directly", () => {
  const html = readFileSync("index.html", "utf8");
  assert.equal(html, pagesEntry(), "Run npm run pages to refresh index.html");
  assert.doesNotMatch(
    html,
    /location\.(?:replace|assign)|http-equiv=["']refresh|chatgpt\.site/i,
  );
  for (const name of [
    "hosting",
    "app",
    "duo",
    "show",

    "landscape",
  ])
    assert.ok(html.includes('src="public/' + name + ".js?v="));
});

test("Reports have a standalone entry with no game or close control", () => {
  const reports = readFileSync("public/backend.html","utf8");
  assert.match(reports,/src="backstage.js"/);
  assert.doesNotMatch(reports,/backClose|<dialog|src="(landscape|app|usage|duo).js"/);
  assert.doesNotMatch(pagesEntry(),/studioBackend|backstage.js/);
  const config = JSON.parse(readFileSync("vercel.json","utf8"));
  assert.ok(config.rewrites.some(r => r.source === "/backend" && r.destination === "/backend.html"));
});
