import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import gameRules from "../shared/game.cjs";
import { snapshot } from "../shared/snapshot.mjs";
import { testDatabase } from "./database.mjs";
import worker from "../dist/server/index.js";
const { fresh, change, songParts } = gameRules;
const source = (name) =>
  readFileSync(new URL("../public/" + name + ".js", import.meta.url), "utf8");
const sandbox = { module: { exports: {} }, plucks: [] };
vm.runInNewContext(
  source("score") +
    "\nfunction pluckGuitar(ctx,out,n,str,t,v,len){ plucks.push([n,t,len]); }\n" +
    "function brush(ctx,out,shape,time,velocity,len,up){ plucks.push([shape[0].midi,time,len,up]); }",
  sandbox,
);
const { guitarBar, guitarHarmony, voicing, parts, styles, composition } =
  sandbox.module.exports;
const picks = (ids) => ids.map((x) => ({ x, p: 0 }));
const base = () => ({
  ...fresh(),
  names: ["Mel"],
  stage: 1,
  picks: picks([0, 4]),
});

test("Game rules are identical in the browser and Worker", () => {
  assert.equal(
    source("game"),
    readFileSync(new URL("../shared/game.cjs", import.meta.url), "utf8"),
  );
});

test("All 24 original voicings survive the mix, including extensions and four-string shapes", () => {
  const shapes = parts.map((part, i) => voicing(i));
  for (let i = 0; i < 24; i += 4) {
    const list = picks([i, i + 1, i + 2, i + 3]);
    const { progression } = guitarHarmony(list, "original");
    for (const [j, { x }] of list.entries()) {
      assert.deepEqual(progression[j].shape, shapes[x]);
      assert.equal(progression[j].symbol, parts[x][0]);
      assert.equal(progression[j].root, x % 12);
      assert.equal(progression[j].triad.length, 3);
      assert.ok(progression[j].triad.every((n) => Number.isInteger(n)));
    }
    assert.ok(progression.every((c) => list.some(({ x }) => x === c.x)));
  }
});
test("Switching C E to Suggested mix gives C F without mutating either sheep", () => {
  const list = base().picks;
  assert.equal(guitarHarmony(list, "suggested").progression[1].root, 5);
  assert.equal(guitarHarmony(list, "original").progression[1].root, 4);
  assert.deepEqual(list, picks([0, 4]));
  assert.equal(guitarHarmony(list, undefined).progression[1].root, 5);
});
test("Six techniques plus legacy picking schedule distinct playable patterns for every sheep", () => {
  for (let x = 0; x < 24; x++) {
    const chord = { x, shape: voicing(x) };
    const patterns = new Set();
    for (const style of [
      "flock",
      "tremolo",
      "strum",
      "finger",
      "classical",
      "bossa",
      "muted",
    ]) {
      for (const backing of styles) {
        const span = composition(
          picks([0, 4]),
          backing.id,
          undefined,
          0,
          0,
        ).barSec;
        sandbox.plucks.length = 0;
        guitarBar(null, null, chord, style, 0, span, 1, () => 0.5);
        assert(sandbox.plucks.length > 0);
        for (const [midi, time, len] of sandbox.plucks) {
          assert(Number.isFinite(midi) && time >= 0 && time < span && len > 0);
          if (style === "muted") assert(len <= 0.088);
        }
      }
      patterns.add(JSON.stringify(sandbox.plucks));
    }
    assert.equal(patterns.size, 7);
  }
});
test("A swap respects Duo ownership and changing the shared part resets Ready", () => {
  const room = { ...base(), names: ["A", "B"] };
  room.picks[1].p = 1;
  change(room, 0, "next", { stage: 1 });
  change(room, 0, "replace", { from: 4, to: 7 });
  assert.deepEqual(room.ready, [0]);
  change(room, 1, "replace", { from: 4, to: 0 });
  assert.equal(room.picks[1].x, 4);
  change(room, 1, "replace", { from: 4, to: 7 });
  assert.deepEqual(room.ready, []);
  assert.equal(room.picks[1].x, 7);
  change(room, 1, "guitar", { guitarMode: "suggested" });
  change(room, 0, "guitar", { guitarStyle: "muted" });
  change(room, 1, "guitar", { guitarMode: "???", guitarStyle: "bad" });
  assert.equal(room.guitarMode, "original");
  assert.equal(room.guitarStyle, "muted");
});
test("Both modes require lyrics even with old skip requests", () => {
  for (const names of [["A"], ["A", "B"]]) {
    const room = { ...base(), names, stage: 2 };
    for (const p of names.keys()) {
      change(room, p, "instrumental", { stage: 2 });
      change(room, p, "next", { stage: 2 });
    }
    assert.equal(room.stage, 2);
    assert.deepEqual(room.ready, []);
    change(room, 0, "save", { text: "Follow the moon" });
    for (const p of names.keys()) change(room, p, "next", { stage: 2 });
    assert.equal(room.stage, 3);
    assert.equal(room.instrumental, undefined);
    assert.equal(songParts(room).notes[0].text, "Follow the moon");
  }
});
test("Loop BPM stays on the score, remix and listening link", () => {
  const room = { ...base(), names: ["A", "B"] };
  change(room, 0, "next", { stage: 1 });
  for (const x of ["96", 1, 181, 120.4, NaN, {}, undefined])
    change(room, 1, "tempo", x);
  assert.equal(room.loopBpm, undefined);
  assert.deepEqual(room.ready, [0]);
  for (const bpm of [60, 119, 180]) {
    change(room, 1, "tempo", bpm);
    assert.deepEqual(room.ready, []);
    change(room, 0, "guitar", { guitarStyle: "bossa" });
    assert.equal(room.loopBpm, bpm);
    for (const style of styles) {
      const form = composition(room.picks, style.id, 106, 4, 3, room.loopBpm);
      assert.equal(form.bpm, bpm);
      assert.equal(form.barSec, ((60 / bpm) * style.steps) / 2);
    }
    const game = { ...songParts(room), notes: [{ text: "Late summer" }] };
    assert.equal(snapshot({ game }).game.loopBpm, bpm);
    assert(!snapshot({ game: { ...game, loopBpm: 234 } }));
  }
  change(room, 1, "tempo", null);
  assert.equal(room.loopBpm, undefined);
  room.stage = 2;
  change(room, 1, "tempo", 100);
  assert.equal(room.loopBpm, 100);
  room.stage = 3;
  change(room, 0, "tempo", 155);
  assert.equal(room.loopBpm, 155);
  room.recordReady = [1];
  change(room, 0, "tempo", 105);
  assert.equal(room.loopBpm, 155);
  room.stage = 4;
  room.recordReady = [];
  change(room, 0, "tempo", 125);
  assert.equal(room.loopBpm, 155);
});
test("Shared instrumental and listening link keep the guitar choices without voices or unused text", async () => {
  const game = {
    ...base(),
    guitarMode: "suggested",
    guitarStyle: "bossa",
    instrumental: true,
    notes: [{ p: 0, text: "Never publish this" }],
    voices: [[0, 2, 4, 7]],
  };
  const body = { game: songParts(game), title: "Guitar", mix: "pop" };
  assert(!snapshot({ ...body, game: { ...body.game, instrumental: false } }));
  assert(!snapshot({ ...body, game: { ...body.game, guitarStyle: "bad" } }));
  const DB = testDatabase();
  const baseURL = "https://doome.test/api/songs";
  const response = await worker.fetch(
    new Request(baseURL, {
      method: "POST",
      body: JSON.stringify(body),
      headers: { "content-type": "application/json" },
    }),
    { DB },
  );
  const result = await response.json();
  assert(result.id, JSON.stringify(result));
  const album = await (
    await worker.fetch(new Request(baseURL + "/" + result.id), { DB })
  ).json();
  assert.equal(album.game.guitarMode, "suggested");
  assert.equal(album.game.guitarStyle, "bossa");
  assert.equal(album.game.instrumental, true);
  assert.deepEqual(album.game.notes, []);
  assert.deepEqual(album.game.voices, []);
});
test("Undo and clear affect only one's own slots across a partner's edits", () => {
  const room = { ...base(), names: ["A", "B"] };
  room.picks[1].p = 1;
  change(room, 0, "clearPart", { stage: 1, items: [] });
  assert.deepEqual(room.picks, [{ x: 4, p: 1 }]);
  change(room, 1, "replace", { from: 4, to: 6 });
  change(room, 0, "undoEdit", { stage: 1, items: [0], slots: [0] });
  assert.deepEqual(room.picks, [
    { x: 0, p: 0 },
    { x: 6, p: 1 },
  ]);
  room.stage = 2;
  change(room, 1, "save", { text: "Clouds", color: 0 });
  const peer = room.notes[0];
  change(room, 0, "save", { text: "Soft", color: 1 });
  change(room, 0, "clearPart", { stage: 2, items: [] });
  assert.deepEqual(room.notes, [peer]);
  change(room, 0, "undoEdit", {
    stage: 2,
    items: [{ text: "Soft", color: 1 }],
    slots: [1],
  });
  assert.equal(room.notes[0], peer);
  assert.equal(room.notes[1].text, "Soft");
  assert.equal(room.notes[1].p, 0);
});
test("Each concert genre has its own arrangement within its meter", () => {
  assert.equal(styles.length, 10);
  assert.equal(new Set(styles.map((v) => v.id)).size, 10);
  assert.equal(
    new Set(styles.map((v) => JSON.stringify([v.bass, v.melody]))).size,
    10,
  );
  for (const style of styles) {
    assert.equal(style.melody.length, 4);
    for (const p of [...style.bass, ...style.melody.flat()])
      assert(p >= 0 && p < style.steps);
  }
});

test("Each concert keeps the chosen progression and repeats the chorus lyrics before the guitar ending", () => {
  const { lyricIndex } = sandbox.module.exports;
  for (const n of [2, 3, 4, 5, 6])
    for (const style of styles)
      for (const bpm of [60, 97, 180])
        for (const lines of [0, 1, 4, 9, 48]) {
          const form = composition(
            picks([0, 7, 21, 5, 10, 3].slice(0, n)),
            style.id,
            null,
            lines,
            32,
            bpm,
          );
          const { sections, timeline, barSec, bars } = form;
          assert.equal(
            sections.map((s) => s.kind).join("/"),
            "intro/verse1/pre/chorus/verse2/final/outro",
          );
          assert.equal(timeline.length, bars);
          for (const s of sections.filter((s) =>
            ["verse1", "verse2", "chorus", "final"].includes(s.kind),
          )) {
            for (let i = 0; i < s.count; i++)
              assert.equal(timeline[s.start + i].chord, i % n);
          }
          assert.equal(timeline.at(-1).chord, n + 1);
          const [opening, first, , hook, , final, outro] = sections;
          assert.equal(opening.count, barSec > 3.2 ? 1 : 2);
          assert.deepEqual(
            Array.from(timeline.slice(0, opening.count), (b) => b.chord),
            opening.count === 1 ? [0] : [0, 1],
          );
          assert.equal(lyricIndex(form, 0), -1);
          assert.equal(lyricIndex(form, opening.count * barSec - 0.01), -1);
          const indices = new Set();
          for (let i = first.start * 8; i < final.start * 8; i++)
            indices.add(lyricIndex(form, (i * barSec) / 8));
          if (lines)
            assert.deepEqual(
              [...indices],
              Array.from({ length: lines }, (_, i) => i),
            );
          else assert.deepEqual([...indices], [-1]);
          if (lines === 4)
            assert.deepEqual(
              Array.from(sections.slice(1, 5), (s) => s.line),
              [0, 1, 2, 3],
            );
          for (let i = 0; i < hook.count; i += 0.25)
            assert.equal(
              lyricIndex(form, (hook.start + i) * barSec),
              lyricIndex(form, (final.start + i) * barSec),
            );
          assert.equal(lyricIndex(form, outro.start * barSec), -1);
          assert.equal(lyricIndex(form, form.duration), -1);
        }
});
test("Waltz parts place the thumb and strums on three beats", () => {
  sandbox.plucks.length = 0;
  guitarBar(
    null,
    null,
    { x: 0, shape: voicing(0) },
    "strum",
    0,
    3,
    1,
    () => 0,
    6,
  );
  assert.deepEqual(
    sandbox.plucks.map((note) => note[1]),
    [0, 1, 2, 2.5],
  );
});

test("Opening is a single rolled voicing with an optional answer, followed by space", () => {
  const { nylonIntro } = sandbox.module.exports;
  for (let x = 0; x < 24; x++) {
    const shape = voicing(x);
    for (const [beat, steps] of [
      [0.5, 6],
      [0.77, 8],
      [1, 8],
    ]) {
      const span = (beat * steps) / 2;
      for (const i of [0, 1]) {
        sandbox.plucks.length = 0;
        const line = nylonIntro(
          null,
          null,
          shape,
          0,
          beat,
          steps,
          i,
          span > 3.2,
          () => 0.5,
        );
        const notes = sandbox.plucks;
        assert(notes.length >= 4);
        assert(line.length > 0);
        for (const [midi, t, len] of notes) {
          assert(shape.some((n) => n.midi === midi));
          assert(t >= 0 && len > 0 && t + len < span);
        }
        if (i === 0) {
          assert.deepEqual(
            notes.slice(0, shape.length).map((n) => n[0]),
            Array.from(shape, (n) => n.midi),
          );
          assert(notes[shape.length - 1][1] < 0.31);
        }
      }
    }
  }
});

test("Live guitar responds immediately, follows the changing chords and hands the beat back to the band", () => {
  const taps = [],
    brushes = [],
    fades = [],
    drums = [];
  const scene = {
    pluckGuitar(ctx, out, midi, string, time, v, len) {
      taps.push({ midi, time, v, len });
      return { detune: { setValueAtTime() {}, linearRampToValueAtTime() {} } };
    },
    brush(ctx, out, shape, time) {
      brushes.push(time);
    },
  };
  vm.runInNewContext(source("score") + "\n" + source("spotlight"), scene);
  const band = {
    gain: {
      cancelScheduledValues() {},
      setTargetAtTime(v, time) {
        fades.push([v, time]);
      },
    },
  };
  const list = picks([0, 7, 21, 5]);
  const { progression } = guitarHarmony(list, "original");
  for (const bpm of [60, 94, 180])
    for (const genre of ["folk", "pop"]) {
      const form = composition(list, genre, null, 4, 8, bpm);
      const patterns = new Set();
      for (const [cue, kind] of ["pre", "verse2", "final"].entries()) {
        const position =
          form.sections.find((s) => s.kind === kind).start * form.barSec +
          form.barSec * 0.94;
        for (const part of [1, 2, 3]) {
          taps.length = brushes.length = fades.length = drums.length = 0;
          scene.playConcertRiff(
            { currentTime: 0 },
            {},
            band,
            (...args) => drums.push(args),
            form,
            progression,
            position,
            cue,
            part,
            part === 3,
          );
          assert(brushes[0] < 0.02);
          assert(taps.length >= 5 && taps.at(-1).time >= form.beat * 2);
          assert(fades[0][0] < 0.5);
          const [endLevel, endTime] = fades.at(-1);
          assert.equal(endLevel, 1);
          assert(drums.some(([index, t]) => index === 0 && t === endTime));
          assert(
            Math.abs(
              Math.round((position + endTime) / form.beat) -
                (position + endTime) / form.beat,
            ) < 1e-6,
          );
          for (const { time, midi, v, len } of taps) {
            const bar =
              form.timeline[Math.floor((position + time) / form.barSec + 1e-8)];
            assert(progression[bar.chord].tones.includes(midi % 12));
            assert(len > 0 && v > 0 && v <= 1);
          }
          patterns.add(
            JSON.stringify(taps.map((n) => [n.midi, Math.round(n.time * 100)])),
          );
        }
      }
      assert.equal(patterns.size, 9);
    }
});
