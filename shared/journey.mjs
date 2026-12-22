import "../public/metrics.js";
const { devices, questions } = globalThis.doomeMetrics;
const day = 86400000,
  zone = 7 * 3600000,
  timeout = 30 * 60000;
const date = (at) => new Date(at + zone).toISOString().slice(0, 10);
const fields = Object.keys(questions);

export async function feedback(store, b, now = Date.now()) {
  if (
    typeof b.id !== "string" ||
    !/^[a-f0-9]{24}$/.test(b.id) ||
    !["Duo", "Solo"].includes(b.mode) ||
    ![1, 2, 3, 4].includes(b.stage) ||
    ![0, 1].includes(b.finished) ||
    (b.finished && b.stage !== 4) ||
    typeof b.device !== "string" ||
    !Object.hasOwn(devices, b.device) ||
    !Array.isArray(b.answers) ||
    b.answers.length !== fields.length ||
    !b.answers.every(
      (v, i) =>
        Number.isInteger(v) && v >= 0 && v < questions[fields[i]].length - 1,
    )
  )
    return false;
  await store.run(
    "INSERT OR IGNORE INTO player_feedback(id,at,mode,stage,device,finished,goal,guitar,obstacle,priority,again) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
    b.id,
    now,
    b.mode,
    b.stage,
    b.device,
    b.finished,
    ...b.answers,
  );
  return true;
}

// Group by the first observation of the seat, even after a resume on a different
// browser. Look at the whole retained history before filtering cohorts. This
// prevents a backtrack or a visit across midnight becoming a second attempt.
const flowSQL = `WITH events AS (
 SELECT mode,play_key,stage,at,finished,duration,
   FIRST_VALUE(visitor) OVER run AS actor,
   FIRST_VALUE(device) OVER run AS initial_device,
   MIN(at) OVER seat AS start,
   MAX(at) OVER seat AS last_seen,
   MAX(stage) OVER seat AS furthest,
   MAX(finished) OVER seat AS played,
   MIN(CASE WHEN finished=1 THEN at END) OVER seat AS ended,
   LAG(at) OVER run AS previous_at
 FROM visit_activity WHERE play_key IS NOT NULL AND at>=? AND at<=?
 WINDOW seat AS (PARTITION BY mode,play_key), run AS (seat ORDER BY at,id)
), steps AS (
 SELECT mode,play_key,stage,actor,start,last_seen,played,furthest,
   SUM(duration) AS ms,MAX(CASE WHEN at-previous_at>=1800000 THEN 1 ELSE 0 END) AS resumed
 FROM events WHERE start>=? AND (?='all' OR initial_device=?) AND (ended IS NULL OR at<=ended)
 GROUP BY mode,play_key,stage
), classified AS (
 SELECT *,CASE WHEN start>=? THEN 'current' ELSE 'previous' END AS period,
   (furthest>stage OR played=1) AS passed,
   (furthest=stage AND played=0 AND last_seen<=?) AS dropped,
   COUNT(*) OVER seat=4 AND played=1 AS complete,
   MAX(resumed) OVER seat AS came_back
 FROM steps WINDOW seat AS (PARTITION BY mode,play_key)
)
SELECT mode,period,stage,COUNT(*) AS runs,COUNT(DISTINCT actor) AS players,
 SUM(passed) AS passed,SUM(dropped) AS dropped,
 COUNT(DISTINCT CASE WHEN dropped THEN actor END) AS lost,
 SUM(ms) AS active,SUM(complete) AS complete,
 COUNT(DISTINCT CASE WHEN complete THEN actor END) AS finishers,
 SUM(came_back) AS resumed
 FROM classified GROUP BY period,mode,stage ORDER BY period,mode,stage`;

function blank() {
  return {
    stages: [1, 2, 3, 4].map((stage) => ({
      stage,
      runs: 0,
      players: 0,
      lost: 0,
      passed: 0,
      dropped: 0,
      pending: 0,
      active: 0,
      mean: null,
    })),
    starts: 0,
    complete: 0,
    finishers: 0,
    resumed: 0,
    rate: null,
    survey: {
      n: 0,
      finished: 0,
      atStage: [0, 0, 0, 0],
      votes: Object.fromEntries(
        fields.map((field) => [
          field,
          Array(questions[field].length - 1).fill(0),
        ]),
      ),
    },
  };
}
export async function journey(store, params, now = Date.now()) {
  const days = Number(params.get("days") ?? 7),
    device = params.get("device") ?? "all";
  if (
    ![1, 7, 14, 30, 90].includes(days) ||
    !(device === "all" || Object.hasOwn(devices, device))
  )
    return;
  const tomorrow = Math.floor((now + zone) / day) * day - zone + day,
    cutoff = tomorrow - 90 * day;
  const lower = tomorrow - days * day,
    earlier = days === 90 ? lower : lower - days * day;
  const { statement: q } = store;
  const [flow, answers, first] = await store.batch([
    q(flowSQL, cutoff, now, earlier, device, device, lower, now - timeout),
    q(
      `SELECT CASE WHEN at>=? THEN 'current' ELSE 'previous' END AS period,
     mode,stage,finished,COUNT(*) AS n,
     ${fields.flatMap((field) => questions[field].slice(1).map((_, i) => `SUM(${field}=${i}) AS ${field}${i}`)).join(",")}
     FROM player_feedback WHERE at>=? AND at<=? AND (?='all' OR device=?)
     GROUP BY period,mode,stage,finished`,
      lower,
      earlier,
      now,
      device,
      device,
    ),
    q(
      "SELECT min(at) AS since FROM visit_activity WHERE play_key IS NOT NULL AND at>=?",
      cutoff,
    ),
  ]);
  const result = {
    days,
    device,
    asOf: now,
    since: first.results[0]?.since ?? null,
    current: { from: date(lower), to: date(now), Solo: blank(), Duo: blank() },
    previous:
      days === 90
        ? null
        : {
            from: date(earlier),
            to: date(lower - 1),
            Solo: blank(),
            Duo: blank(),
          },
  };
  for (const r of flow.results) {
    const m = result[r.period][r.mode];
    const { stage, runs, players, lost, passed, dropped, active } = r;
    m.stages[stage - 1] = {
      stage,
      runs,
      players,
      lost,
      passed,
      dropped,
      pending: runs - dropped - passed,
      active,
      mean: Math.round(active / runs),
    };
    if (stage === 1)
      Object.assign(m, {
        starts: runs,
        complete: r.complete,
        finishers: r.finishers,
        resumed: r.resumed,
        rate: r.complete / runs,
      });
  }
  for (const row of answers.results) {
    const survey = result[row.period][row.mode].survey;
    survey.n += row.n;
    survey.finished += row.finished * row.n;
    survey.atStage[row.stage - 1] += row.n;
    for (const [field, values] of Object.entries(survey.votes))
      values.forEach((_, i) => (values[i] += row[field + i]));
  }
  return result;
}
