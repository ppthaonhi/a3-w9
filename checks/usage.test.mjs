import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";

function browser({
  store = new Map(),
  now = 9000000,
  blocked = false,
  query = "",
  navigation = "reload",
  agent,
  referrer = "",
  mobile = false,
} = {}) {
  const calls = [],
    listeners = {},
    timers = {},
    backend = { open: false, addEventListener() {} };
  let serial = 0;
  const on = (name, fn) => (listeners[name] = fn);
  const document = {
    hidden: false,
    querySelector: () => null,
    getElementById: () => backend,
    addEventListener: on,
  };
  const performance = { getEntriesByType: () => [{ type: navigation }] };
  const location = { search: query, origin: "https://game.test" };
  document.referrer = referrer;
  const ctx = vm.createContext({
    navigator: {
      globalPrivacyControl: blocked,
      userAgent:
        agent ||
        "Mozilla/5.0 (Linux; Android 15) Chrome/140.0 Mobile Safari/537.36",
    },
    setInterval: (fn, ms) => (timers[ms] = fn),
    screen: 0,
    spectator: false,
    guestId: null,
    localStorage: {
      getItem: (k) => store.get(k) || null,
      setItem: (k, v) => store.set(k, v),
      removeItem: (k) => store.delete(k),
    },
    Date: { now: () => now },
    document,
    window: {
      addEventListener: on,
      frameElement: mobile,
      parent: { performance, document, location },
    },
    MutationObserver: class {
      observe() {}
    },
    URLSearchParams,
    location,
    performance: mobile ? null : performance,
    uid: () => String(now + ++serial).padStart(24, "0"),
    innerWidth: 800,
    innerHeight: 400,
    fetch: async (path, init) => {
      calls.push(JSON.parse(init.body));
      return { status: 200 };
    },
  });
  for (const f of ["hosting", "metrics", "usage"])
    vm.runInContext(readFileSync("public/" + f + ".js", "utf8"), ctx);
  const press = (x, y, ignore = false) =>
    listeners.pointerdown({
      isTrusted: true,
      button: 0,
      pointerType: "touch",
      clientX: x,
      clientY: y,
      target: {
        closest: (s) =>
          s.includes("#farmKeys")
            ? ignore
              ? {}
              : null
            : { matches: (selector) => selector === "[data-sheep]" },
      },
    });
  return {
    calls,
    ctx,
    store,
    press,
    advance: (seconds) => {
      for (let i = 0; i < seconds; i++) {
        now += 1000;
        timers[1000]();
        if ((i + 1) % 20 === 0) timers[20000]();
      }
    },
    hide: () => {
      document.hidden = true;
      listeners.visibilitychange();
    },
    show: () => {
      document.hidden = false;
      listeners.visibilitychange();
    },
  };
}
test("Client collects one load across stages and reports only coarse cells, ignoring text entry", () => {
  const b = browser();
  b.advance(3);
  b.ctx.screen = 1;
  b.press(0, 0);
  b.press(799, 399);
  b.press(500, 10, true);
  b.ctx.farmUsage.feature("add");
  b.advance(4);
  b.hide();
  assert.equal(
    b.calls.reduce((n, row) => n + row.views, 0),
    1,
  );
  const a = b.calls.at(-1);
  assert.equal(a.area, "chords");
  assert.equal(a.device, "mobile");
  assert.equal(a.browser, "Chrome");
  assert.equal(a.duration, 4000);
  assert.deepEqual(a.cells, { t0: 1, t239: 1 });
  assert.deepEqual(a.targets, { sheep: 2 });
  assert.deepEqual(a.evidence.actions.targets.sheep, [0, 2]);
  assert.deepEqual(a.features, { add: 1 });
  assert(!JSON.stringify(b.calls).includes("Mozilla"));
});
test("Activity excludes hidden and idle time and renews a session on return after 30 minutes", () => {
  const b = browser();
  b.advance(120);
  b.hide();
  b.advance(1900);
  b.show();
  b.advance(2);
  b.hide();
  assert.equal(
    b.calls.reduce((n, row) => n + row.duration, 0),
    62000,
  );
  assert.notEqual(b.calls[0].visit, b.calls.at(-1).visit);
  assert.equal(b.calls[0].visitor, b.calls.at(-1).visitor);
  const reload = browser({ store: b.store, now: 11023000 });
  assert.equal(reload.calls[0].visitor, b.calls[0].visitor);
  assert.equal(reload.calls[0].visit, b.calls.at(-1).visit);
  assert.equal(reload.calls[0].views, 1);
});
test("Privacy signals, opt-out and the direct Backend route suppress browser reporting", () => {
  for (const b of [
    browser({ blocked: true }),
    browser({ query: "?backend" }),
    browser({ store: new Map([["doome.measure", "off"]]) }),
  ]) {
    b.advance(5);
    b.press(12, 24);
    b.ctx.farmUsage.feature("add");
    b.hide();
    assert.equal(b.calls.length, 0);
  }
  const active = browser();
  active.ctx.farmUsage.change(false);
  active.advance(60);
  active.hide();
  assert.equal(active.calls.length, 1);
  assert(!active.store.has("doome.visitor"));
});

function musician(b) {
  Object.assign(b.ctx, {
    playKey: "d".repeat(24),
    id: "TEST",
    slot: "local",
    screen: 1,
    demoConcert: false,
    playingArchive: false,
    completedPlay: false,
    saveProgress() {},
  });
  return b.ctx.farmUsage;
}
test("stage batches follow editor time, skip background time, and finish once before any encores", () => {
  const b = browser();
  const monitor = musician(b);
  monitor.stage();
  b.advance(5);
  b.hide();
  b.advance(12);
  b.show();
  b.advance(4);
  b.ctx.screen = 2;
  monitor.stage();
  b.ctx.document.querySelector = (s) => (s === ".editor" ? {} : null);
  b.advance(5);
  b.ctx.screen = 3;
  monitor.stage();
  b.advance(3);
  b.ctx.screen = 4;
  monitor.stage();
  b.advance(11);
  monitor.finish();
  monitor.finish();
  b.ctx.playingArchive = true;
  b.advance(12);
  b.hide();
  const rows = b.calls.filter((x) => x.play);
  assert.deepEqual(
    rows.filter((r) => r.entered).map((x) => x.stage),
    [1, 2, 3, 4],
  );
  assert(rows.every((r) => r.mode === "Duo" && r.play === b.ctx.playKey));
  assert(rows.some((r) => r.area === "editor" && r.stage === 2));
  assert.equal(rows.filter((x) => x.finished).length, 1);
  assert.deepEqual(
    [1, 2, 3, 4].map((n) =>
      rows.reduce((a, x) => a + (x.stage === n ? x.duration : 0), 0),
    ),
    [9000, 5000, 3000, 11000],
  );
});
test("no player measurement for an audience member, link listener, demo, archive or opted-out device", () => {
  for (const props of [
    { spectator: true },
    { guestId: "listen" },
    { demoConcert: true },
    { playingArchive: true },
    { slot: null },
    { blocked: true },
  ]) {
    const b = browser(props);
    const monitor = musician(b);
    Object.assign(b.ctx, props, { screen: 4 });
    monitor.stage();
    b.advance(5);
    monitor.finish();
    b.hide();
    assert(!b.calls.some((row) => row.play));
  }
});
test("Changing Duo seats or roles separates batches on the same screen", () => {
  const b = browser();
  musician(b);
  for (const [id, me, spectator] of [
    ["ROOM", 0, false],
    ["ROOM", 1, false],
    [undefined, 0, false],
    [undefined, 0, true],
  ]) {
    Object.assign(b.ctx, { id, me, spectator });
    b.press(100, 90);
  }
  b.hide();
  assert.deepEqual(
    b.calls.filter((r) => r.clicks).map((r) => r.evidence.role),
    ["Duo1", "Duo2", "Solo", "Guest"],
  );
});

test("Guest clicks switch from the wardrobe to soundcheck and the live audience view", () => {
  const b = browser();
  b.ctx.spectator = true;
  for (const target of [".fanWardrobe", null, ".showtime .transport"]) {
    b.ctx.document.querySelector = (q) =>
      target && q.startsWith(target) ? {} : null;
    b.press(100, 200);
  }
  b.hide();
  assert.deepEqual(
    b.calls.filter((r) => r.clicks).map((r) => r.area),
    ["waiting", "warmup", "liveAudience"],
  );
});
test("A second direct opening marks a return on desktop and in the mobile frame, but reloads and internal navigation do not", () => {
  for (const mobile of [false, true]) {
    const store = new Map();
    const open = (navigation, referrer = "") =>
      browser({ store, navigation, referrer, mobile }).calls[0];
    const initial = open("navigate");
    assert.equal(initial.evidence.reopened, undefined);
    assert.equal(open("reload").evidence.reopened, undefined);
    assert.equal(
      open("navigate", "https://game.test/").evidence.reopened,
      undefined,
    );
    const next = open("navigate");
    assert.equal(next.evidence.reopened, true);
    assert.equal(next.visitor, initial.visitor);
    assert.equal(next.visit, initial.visit);
  }
});

test("Browser pairing is optional and opting out removes the pairing", () => {
  const b = browser(),
    u = b.ctx.farmUsage;
  assert.equal(u.setGroup("a".repeat(64)), true);
  assert.equal(b.calls.at(-1).evidence.group, "a".repeat(64));
  u.change(false);
  assert.equal(b.store.has("doome.analyticsGroup"), false);
  assert.equal(u.setGroup("b".repeat(64)), false);
});
test("Specific app markers take precedence over engine names", () => {
  for (const [agent, name] of [
    ["Instagram 122 Chrome/131 Safari/537", "Instagram"],
    ["Chrome/100 Zalo", "Zalo"],
    ["FBAN/Messenger", "Messenger"],
    ["AppleWebKit/123", "WebKit"],
    ["Discordbot/2", "Crawler / preview"],
    ["unclassified", "Other"],
  ])
    assert.equal(browser({ agent }).calls[0].browser, name);
});
