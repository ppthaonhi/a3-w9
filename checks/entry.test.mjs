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
    "backstage",
    "landscape",
  ])
    assert.ok(html.includes('src="public/' + name + ".js?v="));
});
