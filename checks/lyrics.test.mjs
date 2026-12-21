import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import worker from "../dist/server/index.js";
const read = (path) => readFileSync(path, "utf8");
const coach = () => runInNewContext(read("public/lyrics.js") + "\nlyricCoach");
const keywords = {
  vi: ["Ánh trăng", "Mùa hè", "Cơn mưa", "Tình đầu"],
  en: ["Moonlight", "Summer", "Rain", "First love"],
};

test("Stage 2 checks authored couplets against the installed no-ai-slop vocabulary", () => {
  const guide = read(".agents/skills/no-ai-slop/SKILL.md");
  const banned = guide.match(/^Banned outright: (.+)\.$/m)[1].split(", ");
  const avoid = new RegExp("\\b(?:" + banned.join("|") + ")\\b", "iu");
  const { scenes } = coach(),
    book = JSON.parse(read("shared/ideas.json"));
  for (const lang of ["vi", "en"]) {
    const pairs = scenes[lang].flatMap(([, lines]) => lines);
    assert(pairs.length >= 45);
    const extra = book[lang];
    for (const line of [...pairs, ...extra.templates, ...extra.lines]) {
      const parts = line.split("\n");
      assert.equal(parts.length, 2, line);
      assert(
        parts.every((s) => s.trim() && s.length <= 68),
        line,
      );
      assert.notEqual(parts[0], parts[1]);
      assert.doesNotMatch(line, avoid);
      assert.doesNotMatch(
        line,
        /—|\*\*|^[-#]|miền ký ức|tóc xanh|ngân nga trên đồi xanh|dances through the rain/imu,
      );
    }
    for (const item of extra.templates) assert.match(item, /\[[^\]]+\]/);
  }
});

test("Chips rotate before reusing a line, including after exhausting the list", () => {
  for (const [language, keys] of Object.entries(keywords)) {
    const { suggest } = coach();
    for (const keyword of keys) {
      const list = Array.from({ length: 22 }, () =>
        suggest({ language, keyword }),
      );
      for (const [i, pair] of list.entries()) {
        assert(pair.toLowerCase().includes(keyword.toLowerCase()), pair);
        assert(!list.slice(Math.max(0, i - 4), i).includes(pair), pair);
      }
    }
  }
});

test("Draft takes precedence over older notes. Quoted keywords and the user's words survive exactly", () => {
  const { suggest } = coach();
  const lyrics = Object.freeze(["Gió ngoài biển", "Tui với bà đang trú mưa"]);
  for (let i = 0; i < 6; i++) {
    const pair = suggest({ language: "vi", lyrics });
    assert.match(pair, /mưa/u);
    assert.doesNotMatch(pair, /(?<!\p{L})(cậu|tớ)(?!\p{L})/iu);
  }
  const keyword = "Bà ơi, $& <nhớ> @";
  for (let i = 0; i < 5; i++)
    assert(suggest({ language: "vi", keyword, lyrics }).includes(keyword));
  const first = suggest({ language: "en", keyword: "Summer" });
  const next = coach().suggest({
    language: "en",
    keyword: "Summer",
    lyrics: [first],
  });
  assert(!next.split("\n").some((l) => first.includes(l)));
  const accented = suggest({
    language: "vi",
    keyword: "cơn mưa".normalize("NFD"),
  });
  assert.match(accented, /cơn mưa/iu);
});

test("Optional server lines must add two distinct lines and stay on the requested subject", () => {
  const { suggest } = coach();
  const request = {
    language: "en",
    keyword: "rain",
    lyrics: ["I walked home in the rain"],
  };
  const good =
    "I kept your raincoat by the stairs\nOne sleeve still inside out";
  assert.equal(suggest(request, good), good);
  for (const candidate of [
    good,
    "One line of rain",
    "rain\nrain",
    "I walked home in the rain\nJust one more time",
    "Here's a verse\nThe rain is near",
    "A tapestry of rain\nOut of the blue",
    "Two birds\nOn a wire",
  ])
    assert.notEqual(suggest(request, candidate), candidate);
});

test("Hosted game bundles its local lyric coach before the editor and has no audience timer", async () => {
  const get = async (path) =>
    (await worker.fetch(new Request("https://doome.test/" + path), {})).text();
  const html = await get("");
  assert(html.includes('src="lyrics.js"'));
  assert(html.indexOf("lyrics.js") < html.indexOf("farm.js"));
  assert(!html.includes("data-lyric-api"));
  assert.equal(await get("lyrics.js"), read("public/lyrics.js"));
  const files = await Promise.all(
    ["app.js", "studio.js", "show.js", "show.css"].map(get),
  );
  assert.doesNotMatch(
    files.join("\n"),
    /delayOptions|startEarly|concertTimer|setupConcertWait|Wait after Stage 3|hẹn giờ buổi diễn/i,
  );
});
