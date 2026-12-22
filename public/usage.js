// Only the game document runs this, including the landscape frame on phones.
// Batch by screen. Never record URLs, text, keystrokes, names or exact positions.
globalThis.farmUsage = (() => {
  const nav = navigator,
    ua = nav.userAgent || "";
  const disabled =
    nav.globalPrivacyControl === true ||
    nav.doNotTrack === "1" ||
    window.doNotTrack === "1";
  const tablet =
    /iPad|Tablet/i.test(ua) ||
    (/Macintosh/.test(ua) && nav.maxTouchPoints > 1) ||
    (/Android/.test(ua) && !/Mobile/.test(ua));
  const device = tablet
    ? "tablet"
    : nav.userAgentData?.mobile || /Mobi|iPhone|iPod/i.test(ua)
      ? "mobile"
      : ua
        ? "desktop"
        : "other";
  const browser = /FBAN|FBAV|Instagram|Zalo|TikTok|; wv\)/i.test(ua)
    ? "In-app"
    : /SamsungBrowser/.test(ua)
      ? "Samsung Internet"
      : /Edg(e|A|iOS)?\//.test(ua)
        ? "Edge"
        : /OPR\/|OPiOS|Opera/.test(ua)
          ? "Opera"
          : /Firefox|FxiOS/.test(ua)
            ? "Firefox"
            : /Chrome|CriOS|Chromium/.test(ua)
              ? "Chrome"
              : /Safari/.test(ua)
                ? "Safari"
                : "Other";
  const controls = [
    ["create", ".menu>.primary"],
    ["solo", ".soloMode"],
    ["duo", ".duoMode"],
    ["resume", ".resume,.saveRow,.resumeBand"],
    ["join", ".join button,.joinNow,.fanEntry .primary"],
    ["invite", ".hallLink,.lobbyInvite"],
    ["qr", ".zoomCode,.passCode"],
    ["copy", ".copyRoom,.passCopy"],
    ["rejoin", ".requestMove"],
    ["roster", "#lobbyGuests,.headCount"],
    ["ready", ".fanReady,.stageReady,.readyGroup button"],
    ["help", '[onclick="help()"]'],
    ["home", '[onclick="home()"]'],
    ["settings", '[onclick="settings()"]'],
    ["sound", '[onclick="sound()"]'],
    ["language", "#language button"],
    ["logo", ".wordmark"],
    ["pen", ".stalls button"],
    ["sheep", "[data-sheep]"],
    ["family", ".chordKey button"],
    ["style", ".stylePicker"],
    ["technique", "[data-style]"],
    ["bpm", ".tempoPicker"],
    ["tempo", ".tempoApply"],
    ["play", ".previewChords"],
    ["loop", ".backingControl"],
    ["undo", ".undoEdit"],
    ["clear", ".clearAll"],
    ["draft", ".draftButton"],
    ["saveDraft", ".saveTake"],
    ["restore", ".openTake"],
    ["note", ".stack,.firstPage"],
    ["edit", ".paper"],
    ["pin", ".pin"],
    ["discard", ".bin,.discardDraft"],
    ["ideas", ".ideaTabs button,.wordList button,.useLine"],
    ["ask", ".suggestBtn,.ideas .chips button"],
    ["suggestion", "#suggest button"],
    ["color", ".swatches button"],
    ["string", "[data-string]"],
    ["record", ".rec"],
    ["choir", ".keepVoices"],
    ["mix", "button.mixPick"],
    ["genre", ".mixMenu button"],
    ["riff", ".riffTap"],
    ["transport", ".transport .toggle,.disc"],
    ["playlist", ".lineupButton,.chooseEncore"],
    ["queue", "[data-record]"],
    ["download", ".downloadButton,.showExports"],
    ["export", "[data-file]"],
    ["share", ".shareButton,.showShare"],
    ["emote", ".emote"],
    ["outfit", ".fanPalette label,.fanFits label"],
    ["field", ".greenField"],
    ["dress", ".dressFan"],
    ["view", ".peekStage"],
    ["next", ".nextSong,.ownSong"],
    ["back", ".prevStage"],
    ["close", ".close,.closeSheet"],
    ["button", "button,a,label,[role=button]"],
  ];
  const targets = controls.map(([, selector]) => selector).join(",");
  function target(el) {
    const node = el.closest(targets);
    return node
      ? controls.find(([, selector]) => node.matches(selector))[0]
      : "surface";
  }
  const pref = "doome.measure",
    identity = "doome.visitor",
    session = "doome.visit";
  const read = (k) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  };
  const write = (k, v) => {
    try {
      v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v);
    } catch {}
  };
  const backend = document.getElementById("studioBackend");
  let allowed = !disabled && read(pref) !== "off";
  let admin = new URLSearchParams(location.search).has("backend");
  const mayCount = () =>
    allowed && !admin && !backend?.open && !document.hidden;
  let visitor,
    visit,
    lastSaved = 0,
    lastActivity = 0,
    shown = false,
    page = false,
    open = "",
    batch,
    queue = [];

  // These measurements use the same consent, inactivity and retry rules as usage.
  const dims = doomeMetrics.dimensions;
  const os =
    /iPad/.test(ua) || (/Macintosh/.test(ua) && tablet)
      ? "iPadOS"
      : /iPhone|iPod/.test(ua)
        ? "iOS"
        : /Android/.test(ua)
          ? "Android"
          : /Windows/.test(ua)
            ? "Windows"
            : /Macintosh/.test(ua)
              ? "macOS"
              : /CrOS/.test(ua)
                ? "ChromeOS"
                : /Linux/.test(ua)
                  ? "Linux"
                  : "Unknown";
  let model = "Unknown";
  const family = () =>
    /^(iOS|iPadOS|macOS)$/.test(os)
      ? "Apple"
      : /SM-|Samsung/i.test(model + " " + ua)
        ? "Samsung"
        : /Pixel/.test(model + " " + ua)
          ? "Google"
          : /Redmi|POCO|Xiaomi/i.test(model + " " + ua)
            ? "Xiaomi"
            : /CPH\d/.test(model)
              ? "Unknown"
              : dims.brand
                  .slice(3)
                  .find((b) => ua.toLowerCase().includes(b.toLowerCase())) ||
                "Unknown";
  function dimensions() {
    const w =
        (window.frameElement ? window.parent : window)?.innerWidth ||
        innerWidth,
      h =
        (window.frameElement ? window.parent : window)?.innerHeight ||
        innerHeight;
    return {
      version: doomeMetrics.release,
      os,
      brand: family(),
      model,
      size: dims.size[
        [360, 400, 600, 900, 1280, Infinity].findIndex((n) => w < n)
      ],
      orientation: w >= h ? "Landscape" : "Portrait",
      counts: {},
      times: {},
    };
  }
  function observe(k, ms) {
    if (!mayCount()) return;
    if (!batch) tick();
    if (!batch) return;
    const e = batch.evidence;
    if (ms === undefined) {
      if (doomeMetrics.signals.includes(k)) bump(e.counts, k);
    } else if (
      doomeMetrics.timings.includes(k) &&
      Number.isFinite(ms) &&
      ms >= 0 &&
      ms <= 3600000
    ) {
      const pair = (e.times[k] ??= [0, 0]);
      pair[0] += Math.round(ms);
      pair[1]++;
    }
  }
  let stageStart,
    loopSeen = false,
    waitAt;
  function measure(k, v) {
    if (!mayCount()) return;
    if (k === "loopStart" && screen === 1 && !loopSeen && stageStart) {
      loopSeen = true;
      observe("firstLoop", Date.now() - stageStart);
    }
    if (k === "fanJoin") waitAt ??= Date.now();
    if (k === "showFan" && waitAt) {
      observe("wait", Date.now() - waitAt);
      waitAt = null;
    }
    observe(k, v);
  }
  function enrich() {
    if (
      !mayCount() ||
      os !== "Android" ||
      !nav.userAgentData?.getHighEntropyValues
    )
      return;
    nav.userAgentData
      .getHighEntropyValues(["model"])
      .then((r) => {
        if (!mayCount()) return;
        const value = r.model || "";
        if (
          /^(?:SM-[A-Z0-9]{3,10}|Pixel [0-9]{1,2}a?(?: Pro| XL| Fold)?|(?:CPH|RMX)\d{4}|(?:Redmi|POCO) [A-Za-z0-9 ]{2,16})$/.test(
            value,
          )
        ) {
          model = value;
          if (batch) Object.assign(batch.evidence, { model, brand: family() });
        }
      })
      .catch(() => {});
  }
  window.addEventListener("error", (e) =>
    measure(e.target?.tagName === "SCRIPT" ? "scriptError" : "jsError"),
  );
  window.addEventListener("unhandledrejection", () => measure("promiseError"));
  const params = new URLSearchParams(farmHost.initialQuery);

  enrich();

  function identify(now) {
    if (!visitor) {
      visitor = read(identity);
      if (!/^[0-9a-f]{24}$/.test(visitor || "")) {
        visitor = uid();
        write(identity, visitor);
      }
    }
    if (visit && now - lastSaved < 15000) return;
    let saved;
    try {
      saved = JSON.parse(read(session));
    } catch {}
    if (saved && /^[0-9a-f]{24}$/.test(saved.id) && now - saved.at < 1800000)
      visit = saved.id;
    else if (!visit || now - lastSaved >= 1800000) visit = uid();
    lastSaved = now;
    write(session, JSON.stringify({ id: visit, at: now }));
  }
  function area() {
    if (
      document.querySelector(
        "dialog[open]:not(.fanWardrobe):not(#studioBackend)",
      )
    )
      return "dialog";
    if (spectator)
      return document.querySelector(".fanWardrobe[open],.fanEntry")
        ? "waiting"
        : "audience";
    if (guestId) return "song";
    if (screen === 2 && document.querySelector(".editor")) return "editor";
    return ["lobby", "chords", "lyrics", "bass", "concert"][screen] || "lobby";
  }
  function send(data, closing) {
    const payload = JSON.stringify(data);
    if (closing && !farmHost.service && navigator.sendBeacon) {
      try {
        if (
          navigator.sendBeacon(
            "/api/usage",
            new Blob([payload], { type: "application/json" }),
          )
        )
          return;
      } catch {}
    }
    fetch(farmHost.service + "/api/usage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
      keepalive: true,
      referrerPolicy: "no-referrer",
    })
      .then((r) => {
        if (r.status >= 500 || r.status === 429) retry();
      })
      .catch(retry);
    function retry() {
      if (allowed && visitor === data.visitor && queue.length < 8)
        queue.push(data);
    }
  }
  function flush(closing = false) {
    const data = batch;
    if (
      data?.play &&
      screen === data.stage &&
      typeof s !== "undefined" &&
      s.picks?.length >= 2
    ) {
      data.evidence.picks = s.picks.map((p) => p.x);
      data.evidence.bpm =
        s.loopBpm ||
        (typeof loopForm === "function" ? Math.round(loopForm().bpm) : null);
      data.evidence.style = s.guitarStyle;
    }
    batch = null;
    if (!allowed) return;
    if (
      data &&
      (data.finished ||
        data.entered ||
        data.views ||
        data.opens ||
        data.duration ||
        data.clicks ||
        Object.keys(data.evidence.counts).length ||
        Object.keys(data.evidence.times).length ||
        Object.keys(data.features).length)
    )
      send(data, closing);
    if (closing) for (const queued of queue.splice(0)) send(queued, true);
  }
  let last = Date.now(),
    awakeUntil = 0;
  // A run belongs to one musician on one original song. Editors and modal
  // screens keep their parent stage. Spectators and encores have no run.
  function playingKey() {
    if (
      !screen ||
      spectator ||
      guestId ||
      typeof playKey === "undefined" ||
      !playKey ||
      !slot ||
      demoConcert ||
      playingArchive ||
      completedPlay
    )
      return;
    return playKey;
  }
  function tick(input = false, ending = false) {
    const now = Date.now(),
      visible = mayCount() && !ending;
    if (shown && batch) {
      const elapsed = Math.min(now, awakeUntil) - last;
      if (elapsed > 0) batch.duration += Math.min(elapsed, 25000);
    }
    last = now;
    if (!visible) {
      if (shown) flush(true);
      shown = false;
      return;
    }
    if (!shown || input || document.querySelector(".disc.playing"))
      awakeUntil = now + 60000;
    shown = true;
    if (now >= awakeUntil) return;
    if (lastActivity && now - lastActivity >= 1800000) {
      flush();
      visit = null;
      open = "";
    }
    lastActivity = now;
    identify(now);
    const key = area(),
      play =
        screen < 4 && document.querySelector("dialog[open] .playerPoll")
          ? undefined
          : playingKey();
    if (
      batch &&
      (batch.area !== key ||
        batch.play !== play ||
        (play && batch.stage !== screen) ||
        batch.visit !== visit ||
        batch.duration >= 30000 ||
        batch.clicks >= 150)
    )
      flush();
    if (!batch) {
      batch = {
        evidence: dimensions(),
        id: uid(),
        visitor,
        visit,
        device,
        browser,
        area: key,
        ...(play
          ? { play, mode: id ? "Duo" : "Solo", stage: screen, finished: 0 }
          : {}),
        views: +!page,
        opens: +(open !== key),
        duration: 0,
        clicks: 0,
        mouse: 0,
        touch: 0,
        cells: {},
        targets: {},
        features: {},
      };
      open = key;
      page = true;
    }
  }
  function bump(map, key) {
    map[key] = (map[key] || 0) + 1;
  }
  function feature(key) {
    if (!mayCount() || !Object.hasOwn(doomeMetrics.names, key)) return;
    tick(true);
    bump(batch.features, key);
    if (batch.features[key] >= 150) flush();
  }
  function point(e) {
    if (
      !e.isTrusted ||
      e.button !== 0 ||
      !mayCount() ||
      e.target.closest(
        "#farmKeys,.playerPoll,.playerSurvey,#studioBackend,.privacyOpt,textarea,[contenteditable],input:not([type=radio]):not([type=checkbox])",
      )
    )
      return;
    tick(true);
    const col = Math.max(
      0,
      Math.min(19, Math.floor((e.clientX * 20) / innerWidth)),
    );
    const row = Math.max(
      0,
      Math.min(11, Math.floor((e.clientY * 12) / innerHeight)),
    );
    const channel =
      e.pointerType === "mouse" ? "m" : e.pointerType === "touch" ? "t" : "p";
    bump(batch.cells, channel + (row * 20 + col));
    bump(batch.targets, target(e.target));
    batch.clicks++;
    if (e.pointerType === "touch") batch.touch++;
    if (e.pointerType === "mouse") batch.mouse++;
    if (channel === "p") measure("pen");
    if (typeof requestAnimationFrame === "function") {
      const start = Date.now();
      requestAnimationFrame(() => measure("input", Date.now() - start));
    }
  }
  // Activations count separately from physical presses, including keyboard activation.
  function activate(e) {
    if (
      !e.isTrusted ||
      !mayCount() ||
      e.target.closest(
        "#farmKeys,.playerPoll,.playerSurvey,.privacyOpt,textarea,input,button:disabled",
      )
    )
      return;
    const key = target(e.target);
    if (
      ![
        "button",
        "surface",
        "ask",
        "string",
        "sheep",
        "pen",
        "pin",
        "tempo",
        "technique",
        "field",
        "export",
      ].includes(key)
    )
      feature(key);
  }
  document.addEventListener("pointerdown", point, true);
  document.addEventListener("click", activate, true);
  const wake = () => {
    if (mayCount()) tick(true);
  };
  document.addEventListener("input", wake, true);
  document.addEventListener(
    "keydown",
    (e) => {
      wake();
      if (
        e.isTrusted &&
        !e.repeat &&
        !e.target.closest?.("input,textarea,[contenteditable]")
      )
        measure("key");
    },
    true,
  );
  document.addEventListener("visibilitychange", () => tick());
  window.addEventListener("pagehide", () => tick(false, true));
  window.addEventListener("pageshow", () => tick());
  backend?.addEventListener("close", () => {
    admin = false;
    tick();
  });
  new MutationObserver(() => tick()).observe(backend, {
    attributes: true,
    attributeFilter: ["open"],
  });
  setInterval(() => tick(), 1000);
  setInterval(() => {
    if (!mayCount()) return;
    tick();
    for (const data of queue.splice(0)) send(data, false);
    flush();
    // Continue timing immediately, including before another input arrives.
    tick();
  }, 20000);
  function enable(value) {
    allowed = value && !disabled;
    if (!allowed) {
      queue = [];
      model = "Unknown";
      waitAt = stageStart = null;
      batch = undefined;
      visitor = visit = null;
      shown = page = false;
      open = "";
      write(identity, null);
      write(session, null);
    }
    tick();
  }
  window.addEventListener("storage", (e) => {
    if (e.key === pref) enable(e.newValue !== "off");
  });
  tick();
  if (batch) {
    if (typeof bankMeasurements !== "undefined")
      for (const [key, ms] of bankMeasurements.splice(0)) measure(key, ms);
    if (params.has("room")) measure("duoLink");
    if (params.has("watch")) measure("fanLink");
    flush();
    tick();
  }
  return {
    measure,
    feature,
    device,
    stage() {
      if (!mayCount() || !playingKey()) return;
      tick(true);
      const started = Date.now(),
        k = screen;
      if (screen === 1) {
        stageStart = started;
        loopSeen = false;
      }
      if (typeof requestAnimationFrame === "function")
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            if (screen === k) measure("render" + k, Date.now() - started);
          }),
        );
      batch.entered = 1;
      flush();
      tick();
    },
    finish() {
      if (screen !== 4 || !playingKey()) return;
      if (mayCount()) {
        tick(true);
        batch.finished = 1;
        flush(true);
      }
      completedPlay = true;
      saveProgress();
      tick();
    },
    enabled: () => allowed,
    disabled,
    change(value) {
      write(pref, value ? "on" : "off");
      enable(value);
    },
  };
})();
