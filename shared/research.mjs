import "../public/metrics.js";
const { dimensions, signals, timings, questions } = globalThis.doomeMetrics;
const valid = (x, limit) => Number.isInteger(x) && x >= 0 && x <= limit;
export function evidence(e, targets = {}, features = {}) {
  if (!e || !/^R[0-9]{1,4}$/.test(e.version) || typeof e.version !== "string")
    return null;
  const r = { version: e.version, counts: {}, times: {} };
  for (const [k, v] of Object.entries(dimensions))
    r[k] = v.includes(e[k]) ? e[k] : "Unknown";
  if (
    typeof e.group === "string" &&
    (e.group === "none" || /^[a-f0-9]{64}$/.test(e.group))
  )
    r.group = e.group;
  if (e.reopened === true) r.reopened = true;
  if (["PC", "Laptop"].includes(e.kind)) r.kind = e.kind;
  if (e.reported === true && r.brand !== "Unknown") r.reported = true;
  if (valid(e.hour, 23) && e.actions) {
    r.hour = e.hour;
    r.actions = { targets: {}, features: {} };
    for (const [kind, map] of Object.entries({ targets, features })) {
      for (const [key, n] of Object.entries(map || {})) {
        if (!Object.hasOwn(doomeMetrics.names, key) || !valid(n, 500) || !n)
          continue;
        const a = e.actions[kind]?.[key];
        if (!Array.isArray(a) || a[1] !== n || !valid(a[0], n * 86400000))
          continue;
        const out = (r.actions[kind][key] = [a[0], n]);
        if (
          kind === "targets" &&
          valid(a[3], n) &&
          a[3] &&
          valid(a[2], 30000 * a[3])
        )
          out.push(a[2], a[3]);
      }
    }
  }
  r.model =
    typeof e.model === "string" &&
    /^(?:SM-[A-Z0-9]{3,10}|Pixel [0-9]{1,2}a?(?: Pro| XL| Fold)?|(?:CPH|RMX)\d{4}|(?:Redmi|POCO) [A-Za-z0-9 ]{2,16})$/.test(
      e.model,
    )
      ? e.model
      : "Unknown";
  for (const k of signals)
    if (valid(e.counts?.[k], 5000) && e.counts[k]) r.counts[k] = e.counts[k];
  for (const k of timings) {
    const v = e.times?.[k];
    if (
      Array.isArray(v) &&
      v.length === 2 &&
      valid(v[1], 5000) &&
      v[1] &&
      valid(v[0], v[1] * 3600000)
    )
      r.times[k] = v;
  }
  if (
    Array.isArray(e.picks) &&
    [2, 3, 4].includes(e.picks.length) &&
    e.picks.every((i) => valid(i, 23))
  ) {
    r.picks = e.picks;
    if (valid(e.bpm, 180) && e.bpm >= 60) r.bpm = e.bpm;
    if (
      [
        "finger",
        "strum",
        "classical",
        "bossa",
        "muted",
        "tremolo",
        "flock",
      ].includes(e.style)
    )
      r.style = e.style;
  }
  return JSON.stringify(r);
}
const bump = (m, k, n = 1) => (m[k] = (m[k] || 0) + n);
const rank = (m) =>
  Object.entries(m)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12);
const group = (m, k, make) => {
  if (!m.has(k)) m.set(k, make());
  return m.get(k);
};
const stats = () => ({ starts: 0, complete: 0, dropped: 0, loops: 0, ms: 0 });
// Keep conditional controls in their actual screens. Lobby setup dialogs
// without a play key and audience screens are grouped in section 5.
const menus =
  "help settings sound language close invite qr copy passDone retryTicket";
const dock =
  "home ready play undo clear draft saveDraft restore confirmDraft cancelDraft bpm slow fast autoTempo tempo loop";
const variants = (prefix) =>
  Object.keys(doomeMetrics.names)
    .filter((k) => k.startsWith(prefix) && k !== "guitar_flock")
    .join(" ");
const catalogue = [
  "create join resume roster invite help settings sound logo",
  menus + " " + dock + " sheep pen family style " + variants("guitar_"),
  menus +
    " " +
    dock +
    " back note edit pin discard ideas ask suggestion color applyIdea nextIdea words " +
    variants("tool_"),
  menus + " " + dock + " back choir record " + variants("bassString"),
  menus +
    " home mix riff transport playlist queue download share startQueue newTrack endLobby copySong sendSong publishSong " +
    variants("genre_") +
    " " +
    variants("emote_") +
    " " +
    variants("file_"),
  menus +
    " solo duo startSolo changeMode newInvite rollName rollSong resume join rejoin roster ready outfit field dress view next transport " +
    variants("emote_"),
].map((row) => row.split(" "));

export async function research(store, params, now = Date.now()) {
  const days = Number(params.get("days") || 7),
    device = params.get("device") || "all",
    mode = params.get("mode") || "all";
  if (
    ![1, 7, 14, 30, 90].includes(days) ||
    !["all", "mobile", "desktop", "tablet", "other"].includes(device) ||
    !["all", "Solo", "Duo"].includes(mode)
  )
    return null;
  const start =
    Math.floor((now + 25200000) / 86400000) * 86400000 -
    25200000 -
    (days - 1) * 86400000;
  const languages = {},
    diagnostics = {};
  // Attribute a batch to its observed seat. Never infer a seat from arrival order.
  const roles = {};
  const interactions = catalogue.map((keys) => ({
    clicks: 0,
    targets: Object.fromEntries(
      keys.map((k) => [
        k,
        { n: 0, ms: 0, timed: 0, hold: 0, released: 0, hours: {} },
      ]),
    ),
    features: {},
  }));
  const versions = {},
    devices = {},
    platforms = {},
    counts = {},
    times = {},
    input = {},
    features = {},
    errors = {},
    runs = new Map(),
    sessions = new Map(),
    visitors = new Map();
  let rows = 0,
    instrumented = 0,
    since = null;
  // Bound the amount of DB data held at once. Only grouped results ever leave the Worker.
  let cursor = now + 1,
    last = "",
    truncated = false;
  while (true) {
    const page = await store.all(
      `SELECT id,at,device,browser,visitor,visit,area,play_key,stage,mode,duration,clicks,targets,features,touch,mouse,finished,evidence
 FROM visit_activity WHERE at>=? AND (at<? OR (at=? AND id<?)) AND (?='all' OR device=?)
 ORDER BY at DESC,id DESC LIMIT 500`,
      start,
      cursor,
      cursor,
      last,
      device,
      device,
    );
    for (const row of page) {
      rows++;
      const e = JSON.parse(row.evidence || "null"),
        f = JSON.parse(row.features),
        c = e?.counts || {};
      const session = group(sessions, row.visit, () => ({
        events: new Set(),
        last: row.at,
        modes: new Set(),
        first: row.at,
      }));
      if (row.mode) session.modes.add(row.mode);
      session.first = row.at;
      if (row.area === "lobby") session.events.add("lobby");
      for (const [k, v] of Object.entries(f)) if (v) session.events.add(k);
      if (row.stage) session.events.add("s" + row.stage);
      if (row.finished) session.events.add("finish");
      for (const k of Object.keys(c)) session.events.add(k);
      if (row.play_key) {
        const run = group(runs, row.play_key, () => ({
          stages: new Set(),
          ms: 0,
          ended: false,
          last: row.at,
          loop: 0,
          edits: 0,
          preview: 0,
          mode: row.mode,
        }));
        run.device = row.device;
        run.version = e?.version || "Legacy";
        run.os = e?.os || "Unknown";
        run.stages.add(row.stage);
        run.ms += row.duration;
        run.ended ||= !!row.finished;
        run.loop += c.loopStart || 0;
        run.edits +=
          (f.add || 0) + (f.replace || 0) + (f.remove || 0) + (f.reorder || 0);
        run.preview += f.sheep || 0;
        if (e?.picks && !run.song) run.song = e;
      }
      if (mode !== "all" && row.mode !== mode) continue;
      for (const [k, v] of Object.entries(f)) bump(features, k, v);
      const stage =
        row.stage ||
        ({ chords: 1, lyrics: 2, editor: 2, bass: 3, concert: 4, lobby: 0 }[
          row.area
        ] ??
          5);
      const seat = ["Duo1", "Duo2"].includes(e?.role) ? e.role : null;
      const role =
        row.mode === "Solo"
          ? "Solo"
          : row.mode === "Duo"
            ? seat || "DuoUnknown"
            : ["waiting", "audience", "liveAudience", "warmup"].includes(
                  row.area,
                )
              ? "Guest"
              : row.area === "song"
                ? "Other"
                : ["Guest", "Solo", "Duo1", "Duo2"].includes(e?.role)
                  ? e.role
                  : "Other";
      const area = row.stage
        ? "s" + row.stage
        : {
            waiting: "waiting",
            audience: "audience",
            liveAudience: "audience",
            warmup: "audience",
            chords: "s1",
            lyrics: "s2",
            editor: "s2",
            bass: "s3",
            concert: "s4",
          }[row.area] || "other";
      const areas = (roles[role] ??= {});
      for (const part of ["all", area]) {
        const bucket = (areas[part] ??= {
          visits: new Set(),
          clicks: 0,
          ms: 0,
          targets: {},
          features: {},
        });
        bucket.visits.add(row.visit);
        bucket.clicks += row.clicks;
        bucket.ms += row.duration;
        for (const [type, items] of [
          ["targets", JSON.parse(row.targets || "{}")],
          ["features", f],
        ]) {
          for (const [key, n] of Object.entries(items))
            if (Object.hasOwn(doomeMetrics.names, key) && n)
              bump(bucket[type], key, n);
        }
      }
      const language = e?.language || "Unknown";
      const activity = (languages[language] ??= { clicks: 0, ms: 0 });
      activity.clicks += row.clicks || 0;
      activity.ms += row.duration || 0;
      const section = interactions[stage];
      section.clicks += row.clicks || 0;
      for (const [kind, map] of Object.entries({
        targets: JSON.parse(row.targets || "{}"),
        features: f,
      })) {
        for (const [key, n] of Object.entries(map)) {
          if (!Object.hasOwn(doomeMetrics.names, key) || !n) continue;
          const entry = (section[kind][key] ??= {
            n: 0,
            ms: 0,
            timed: 0,
            hold: 0,
            released: 0,
            hours: {},
          });
          entry.n += n;
          const timing = e?.actions?.[kind]?.[key];
          if (!timing) continue;
          entry.ms += timing[0];
          entry.timed += timing[1];
          entry.hold += timing[2] || 0;
          entry.released += timing[3] || 0;
          bump(entry.hours, e.hour, timing[1]);
        }
      }
      if (!e) continue;
      instrumented++;
      const health = (diagnostics[e.version] ??= {
        requests: 0,
        failures: 0,
        scriptErrors: 0,
        controls: 0,
        unnamed: 0,
      });
      health.requests += (c.httpOK || 0) + (c.httpFail || 0);
      health.failures += c.httpFail || 0;
      health.scriptErrors +=
        (c.jsError || 0) + (c.promiseError || 0) + (c.scriptError || 0);
      const buttons = JSON.parse(row.targets || "{}");
      health.controls += (row.clicks || 0) - (buttons.surface || 0);
      health.unnamed += buttons.button || 0;

      since = row.at;
      if (!visitors.has(row.visitor))
        visitors.set(row.visitor, {
          ...e,
          device: row.device,
          browser: row.browser,
        });
      bump(input, "touch", row.touch);
      bump(input, "mouse", row.mouse);
      for (const [k, v] of Object.entries(c)) {
        bump(counts, k, v);
        if (k === "pen" || k === "key") bump(input, k, v);
        if (/Fail|Error|lost/.test(k))
          bump(errors, row.device + " · " + e.os + " · " + k, v);
      }
      for (const [k, [sum, n]] of Object.entries(e.times)) {
        const t = (times[k] ??= { ms: 0, n: 0 });
        t.ms += sum;
        t.n += n;
      }
    }
    if (page.length < 500) break;
    if (rows >= 15000) {
      truncated = true;
      break;
    }
    cursor = page.at(-1).at;
    last = page.at(-1).id;
  }
  for (const areas of Object.values(roles))
    for (const bucket of Object.values(areas))
      bucket.visits = bucket.visits.size;
  const hardware = {};
  for (const v of visitors.values()) {
    const kind = v.device === "desktop" ? v.kind || "Computer" : v.device;
    const types = (hardware[kind] ??= {});
    const counts = (types[v.brand] ??= {
      reported: 0,
      detected: 0,
      unknown: 0,
    });
    counts[
      v.brand === "Unknown" ? "unknown" : v.reported ? "reported" : "detected"
    ]++;
  }
  const breakdown = {};
  for (const k of [
    "device",
    "browser",
    "os",
    "brand",
    "model",
    "orientation",
    "language",
    "browserLanguage",
    "size",
  ]) {
    const bucket = {};
    for (const v of visitors.values()) bump(bucket, v[k] || "Unknown");
    if (k === "model")
      for (const [key, n] of Object.entries(bucket))
        if (key !== "Unknown" && n < 3) {
          delete bucket[key];
          bump(bucket, "Other", n);
        }
    breakdown[k] =
      k === "brand"
        ? Object.entries(bucket).sort((a, b) => b[1] - a[1])
        : rank(bucket);
  }
  const guitar = {
      chords: {},
      progressions: {},
      tempo: {},
      style: {},
      samples: 0,
      edits: 0,
      preview: 0,
      loops: 0,
    },
    totals = stats();
  for (const run of runs.values()) {
    if (!run.stages.has(1) || (mode !== "all" && mode !== run.mode)) continue;
    const complete = run.stages.size === 4 && run.ended;
    for (const t of [
      totals,
      (devices[run.device] ??= stats()),
      (versions[run.version] ??= stats()),
      (platforms[run.os] ??= stats()),
    ]) {
      t.starts++;
      t.complete += +complete;
      t.dropped += +(!complete && now - run.last >= 1800000);
      t.loops += +(run.loop > 0);
      t.ms += run.ms;
    }
    guitar.edits += run.edits;
    guitar.preview += run.preview;
    guitar.loops += run.loop;
    if (!run.song) continue;
    const { picks, bpm, style } = run.song;
    guitar.samples++;
    for (const i of picks) bump(guitar.chords, i);
    bump(guitar.progressions, picks.join("-"));
    if (bpm) bump(guitar.tempo, Math.floor(bpm / 10) * 10);
    if (style) bump(guitar.style, style);
  }
  for (const k of ["tempo", "progressions", "style", "chords"])
    guitar[k] = rank(guitar[k]);
  const funnel = {},
    audience = {
      sessions: 0,
      ready: 0,
      watched: 0,
      left: 0,
      finished: 0,
      converted: 0,
    };
  for (const { events: x, last, modes } of sessions.values()) {
    if (x.has("fanJoin")) {
      audience.sessions++;
      audience.ready += +x.has("readyFan");
      audience.watched += +x.has("showFan");
      audience.left += +(!x.has("showFan") && now - last >= 1800000);
      audience.finished += +x.has("endFan");
      audience.converted += +(
        x.has("endFan") &&
        x.has("composeFan") &&
        x.has("s1")
      );
    }
    if (mode !== "all" && !modes.has(mode)) continue;
    bump(funnel, "sessions");
    for (const k of [
      "lobby",
      "create",
      "duoLink",
      "fanLink",
      "s1",
      "add",
      "loopStart",
      "s2",
      "pin",
      "s3",
      "bassNote",
      "s4",
      "finish",
      "share",
      "export",
      "file_guitar_wav",
    ])
      if (x.has(k)) bump(funnel, k);
    if (x.has("duoLink") && x.has("duoJoin")) bump(funnel, "duoJoin");
    if (x.has("fanLink") && x.has("fanJoin")) bump(funnel, "fanJoin");
    if (x.has("s4") && x.has("file_guitar_wav")) bump(funnel, "guitarExport");
  }
  const survey = {};
  for (const key of Object.keys(questions))
    survey[key] = questions[key].slice(1).map(() => 0);
  for (const a of await store.all(
    `SELECT goal,guitar,obstacle,priority,again,COUNT(*) n FROM player_feedback WHERE at BETWEEN ? AND ? AND (?='all' OR device=?) AND (?='all' OR mode=?) GROUP BY goal,guitar,obstacle,priority,again`,
    start,
    now,
    device,
    device,
    mode,
    mode,
  ))
    for (const k in survey) survey[k][a[k]] += a.n;
  const live = await store.first(
    `SELECT count(*) shows,coalesce(sum(CASE WHEN json_extract(state,'$.duet') THEN 2 ELSE 1 END),0) musicians,coalesce(sum((SELECT count(*) FROM json_each(state,'$.people') p WHERE json_extract(p.value,'$.seen')>? AND json_extract(p.value,'$.attending')=1)),0) fans FROM shows WHERE seen>? AND json_extract(state,'$.stage')=4 AND coalesce(json_extract(state,'$.ended'),0)=0`,
    now - 25000,
    now - 25000,
  );
  return {
    live,
    days,
    start,
    now,
    mode,
    device,
    since,
    rows,
    instrumented,
    truncated,
    visitors: visitors.size,
    breakdown,
    hardware,
    roles,
    interactions,
    languages,
    diagnostics,
    input,
    versions,
    devices,
    platforms,
    totals,
    counts,
    times,
    features,
    errors: rank(errors),
    guitar,
    funnel,
    audience,
    survey,
  };
}
