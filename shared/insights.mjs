import { evidence } from "./research.mjs";
import "../public/metrics.js";
const { areas, devices, browsers, names } = globalThis.doomeMetrics;
const day = 86400000,
  hour = 3600000,
  zone = 7 * hour;
const known = (dict, k) => typeof k === "string" && Object.hasOwn(dict, k);
const key = (v) => typeof v === "string" && /^[0-9a-f]{24}$/.test(v);
const count = (n, max) => Number.isInteger(n) && n >= 0 && n <= max;
function total(map, valid) {
  if (!map || Array.isArray(map) || typeof map !== "object") return -1;
  let n = 0;
  for (const [k, v] of Object.entries(map)) {
    if (!valid(k) || !count(v, 500) || !v) return -1;
    n += v;
  }
  return n;
}
export async function collect(store, b, now = Date.now()) {
  const {
    id,
    visitor,
    visit,
    area,
    browser,
    device,
    views,
    opens,
    duration,
    clicks,
    touch,
    mouse,
    cells,
    targets,
    features,
  } = b;
  const {
    play = null,
    mode = null,
    stage = null,
    finished = null,
    entered = 0,
  } = b;
  if (
    play !== null ||
    mode !== null ||
    stage !== null ||
    finished !== null ||
    entered !== 0
  ) {
    if (
      typeof play !== "string" ||
      !/^[a-zA-Z0-9_-]{24}$/.test(play) ||
      !["Solo", "Duo"].includes(mode) ||
      !count(stage, 4) ||
      stage === 0 ||
      !count(finished, 1) ||
      !count(entered, 1) ||
      (finished && stage !== 4) ||
      (area !== "dialog" &&
        !(stage === 2 && area === "editor") &&
        area !== ["", "chords", "lyrics", "bass", "concert"][stage])
    )
      return false;
  }
  const n = total(features, (k) => known(names, k));
  const detail = evidence(b.evidence, targets, features);
  if (
    ![id, visitor, visit].every(key) ||
    !known(areas, area) ||
    !known(devices, device) ||
    !browsers.includes(browser) ||
    !count(views, 1) ||
    !count(opens, 1) ||
    !count(duration, 60000) ||
    !count(clicks, 500) ||
    !count(touch, clicks) ||
    !count(mouse, clicks - touch) ||
    total(
      cells,
      (k) => /^[mtp](0|[1-9]\d{0,2})$/.test(k) && Number(k.slice(1)) < 240,
    ) !== clicks ||
    Object.entries(cells).reduce(
      (n, [k, v]) => (k[0] === "m" ? n + v : n),
      0,
    ) !== mouse ||
    Object.entries(cells).reduce(
      (n, [k, v]) => (k[0] === "t" ? n + v : n),
      0,
    ) !== touch ||
    total(targets, (k) => known(names, k)) !== clicks ||
    n < 0 ||
    n > 1500 ||
    !(
      detail ||
      n + views + opens + clicks + duration + entered + (finished || 0)
    )
  )
    return false;
  // The immutable batch ID also deduplicates unload beacons and network retries.
  const { statement: q } = store;
  const cutoff = Math.floor((now + zone) / day) * day - zone - 89 * day;
  const writes = [
    q(
      `INSERT OR IGNORE INTO visit_activity(id,visitor,visit,at,device,browser,area,views,opens,duration,clicks,touch,mouse,cells,targets,features,play_key,mode,stage,finished,evidence)
 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      id,
      visitor,
      visit,
      now,
      device,
      browser,
      area,
      views,
      opens,
      duration,
      clicks,
      touch,
      mouse,
      JSON.stringify(cells),
      JSON.stringify(targets),
      JSON.stringify(features),
      play,
      mode,
      stage,
      finished,
      detail,
    ),
    q(
      `INSERT INTO visit_browsers(id,first_seen,last_seen) VALUES(?,?,?)
 ON CONFLICT(id) DO UPDATE SET first_seen=CASE WHEN last_seen<? THEN excluded.first_seen ELSE first_seen END,last_seen=max(last_seen,excluded.last_seen)`,
      visitor,
      now,
      now,
      cutoff,
    ),
  ];
  if (views) {
    writes.push(
      q("DELETE FROM visit_activity WHERE at<?", cutoff),
      q("DELETE FROM visit_browsers WHERE last_seen<?", cutoff),
      q("DELETE FROM player_feedback WHERE at<?", cutoff),
      q("DELETE FROM ai_activity WHERE at<?", cutoff),
    );
  }
  await store.batch(writes);
  return true;
}

// Operational totals only. No visitor key, prompt, answer, room or credential.
export async function logAI(store, kind, outcome) {
  const at = Math.floor(Date.now() / hour) * hour;
  try {
    await store.run(
      `INSERT INTO ai_activity(bucket,at,kind,outcome,n) VALUES(?,?,?,?,1)
  ON CONFLICT(bucket) DO UPDATE SET n=n+1`,
      [at, kind, outcome].join("."),
      at,
      kind,
      outcome,
    );
  } catch {
    /* A reporting failure must never interrupt music or writing. */
  }
}

export async function insights(store, params, now = Date.now()) {
  const days = Number(params.get("days") || 7);
  const today = Math.floor((now + zone) / day) * day - zone;
  if (![1, 7, 30, 90].includes(days)) return null;
  const start = today - (days - 1) * day;
  const role = params.get("role") || "all";
  if (!["all", "Guest", "Solo", "Duo1", "Duo2", "DuoUnknown"].includes(role))
    return null;
  // Scope the source before grouping so a shared device never contributes
  // one role's presses or visitor counts to another role.
  const source = `WITH scoped AS (SELECT * FROM visit_activity WHERE at>=? AND
    CASE WHEN mode='Solo' THEN 'Solo'
      WHEN mode='Duo' THEN CASE WHEN json_extract(evidence,'$.role') IN ('Duo1','Duo2') THEN json_extract(evidence,'$.role') ELSE 'DuoUnknown' END
      WHEN area IN ('waiting','audience','liveAudience','warmup') THEN 'Guest'
      WHEN area!='song' THEN json_extract(evidence,'$.role') END = ?) `;
  const q = (sql, ...args) =>
    role !== "all" && sql.includes("FROM visit_activity")
      ? store.statement(
          source + sql.replaceAll("FROM visit_activity", "FROM scoped"),
          start,
          role,
          ...args,
        )
      : store.statement(sql, ...args);
  const query = (sql, ...args) => q(sql, ...args, start);
  // Compute distinct browsers in SQL for each interval. No identifiers leave D1.
  const stats = `count(distinct a.visitor) visitors,count(distinct a.visit) visits,
 coalesce(sum(a.views),0) views, coalesce(sum(a.duration),0) duration,coalesce(sum(a.clicks),0) clicks`;
  const local = `(a.at+${zone})`;
  const distribution = (column) =>
    query(
      `SELECT a.${column} name, ${stats},sum(a.opens) opens FROM visit_activity a WHERE a.at>=? GROUP BY a.${column} ORDER BY visitors DESC`,
    );
  const groups = (field, split = "") =>
    query(`SELECT j.key name, ${split} sum(j.value) n,count(distinct a.visitor) visitors
 FROM visit_activity a,json_each(a.${field}) j WHERE a.at>=? GROUP BY ${split} j.key ORDER BY n DESC`);
  // Assign each browser to one bucket per reporting window. A second
  // session inside the window supersedes its initial "new" classification.
  const byVisitor = (daily) =>
    query(
      `
    SELECT ${daily ? "d," : ""} count(*) visitors,coalesce(sum(sessions),0) visits,
      coalesce(sum(views),0) views,coalesce(sum(duration),0) duration,
      coalesce(sum(clicks),0) clicks,
      coalesce(sum(first_seen>=boundary AND sessions=1 AND reopened=0),0) fresh
      ${daily ? "" : ",coalesce(sum(touch),0) touch,coalesce(sum(mouse),0) mouse,coalesce(sum(sessions>1),0) repeat"}
    FROM (
      SELECT ${daily ? local + "/" + day : "0"} d, v.first_seen,
        ${daily ? local + "/" + day + "*" + day + "-" + zone : "?"} boundary,
        count(distinct a.visit) sessions, sum(a.views) views,
        sum(a.duration) duration,sum(a.clicks) clicks,sum(a.touch) touch,sum(a.mouse) mouse,
        max(case when a.views=1 and json_extract(a.evidence,'$.reopened')=1 then 1 else 0 end) reopened
      FROM visit_activity a JOIN visit_browsers v ON a.visitor=v.id
      WHERE a.at>=? GROUP BY a.visitor,d
    ) ${daily ? "GROUP BY d ORDER BY d" : ""}`,
      ...(daily ? [] : [start]),
    );
  const results = await store.batch([
    byVisitor(false),
    byVisitor(true),
    query(
      `SELECT ((${local}/${day})+3)%7 weekday, (${local}/${hour})%24 h,${stats} FROM visit_activity a WHERE a.at>=? GROUP BY weekday,h`,
    ),
    query(
      `SELECT (${local}/${hour})%24 h,${stats} FROM visit_activity a WHERE a.at>=? GROUP BY h`,
    ),
    distribution("device"),
    distribution("browser"),
    distribution("area"),
    groups("features"),
    groups("targets", "a.area,"),
    query(`SELECT a.area,a.device,substr(j.key,1,1) channel,cast(substr(j.key,2) as integer) cell,sum(j.value) n
 FROM visit_activity a,json_each(a.cells) j WHERE a.at>=? AND a.clicks>0 GROUP BY a.area,a.device,j.key`),
    query(
      `SELECT kind,outcome,sum(n) n FROM ai_activity WHERE at>=? GROUP BY kind,outcome`,
    ),
    query(`SELECT CASE WHEN time<10000 THEN 0 WHEN time<60000 THEN 1 WHEN time<180000 THEN 2 WHEN time<600000 THEN 3 ELSE 4 END slot,count(*) n
 FROM (SELECT sum(duration) time FROM visit_activity WHERE at>=? GROUP BY visit) GROUP BY slot`),
    q(
      "SELECT count(distinct visitor) n FROM visit_activity WHERE at>=?",
      now - 300000,
    ),
    q("SELECT min(at) since FROM visit_activity"),
    groups("targets"),
    // Latest opt-in per browser in the period. Never emit the private grouping key.
    query(`SELECT count(distinct coalesce(nullif(g,'none'),'browser:'||visitor)) people
      FROM (SELECT visitor,json_extract(evidence,'$.group') g,
      row_number() over (partition by visitor order by at desc,id desc) seq
      FROM visit_activity WHERE at>=?) WHERE seq=1`),
    query(`SELECT a.browser name,a.device device,coalesce(json_extract(a.evidence,'$.os'),'Unknown') os,
      ${stats} FROM visit_activity a WHERE a.at>=? AND a.browser IN ('Other','In-app','No browser signal')
      GROUP BY a.browser,a.device,os ORDER BY visitors DESC`),
  ]);
  const [
    [totals],
    daily,
    week,
    hours,
    devices,
    browsers,
    areas,
    features,
    targets,
    cells,
    ai,
    lengths,
    [active],
    [first],
    allTargets,
    [people],
    browserDetail,
  ] = results.map((r) => r.results);
  for (const r of daily) r.returning = r.visitors - r.fresh;
  const begin = Math.floor((start + zone) / day);
  const series = Array.from({ length: days }, (_, i) => ({
    date: new Date((begin + i) * day).toISOString().slice(0, 10),
    visitors: 0,
    visits: 0,
    views: 0,
    duration: 0,
    clicks: 0,
    fresh: 0,
    returning: 0,
    ...daily.find((r) => r.d === begin + i),
  }));
  return {
    days,
    role,
    zone: "Asia/Ho_Chi_Minh",
    since: first.since
      ? new Date(first.since + zone).toISOString().slice(0, 10)
      : null,
    estimatedPeople: people.people,
    browserDetail,
    totals: {
      ...totals,
      returning: totals.visitors - totals.fresh,
      active: active.n,
    },
    series,
    week,
    hours,
    devices,
    browsers,
    areas,
    features,
    targets,
    cells,
    ai,
    lengths,
    allTargets,
  };
}
