import { research } from "./shared/research.mjs";
import assets from "embedded:assets";
import { feedback, journey } from "./shared/journey.mjs";
import { collect, insights, logAI } from "./shared/insights.mjs";
import {
  seatTimeout,
  requestSeat,
  markPresent,
  decideSeat,
} from "./shared/handoff.mjs";
import { musicInput, compose, sharedPlan } from "./shared/composer.mjs";
import lyricAI from "./shared/lyric-ai.cjs";
import { routerKey, finishLink, linkResult } from "./router-link.mjs";
import { showAPI } from "./shared/show-server.cjs";
import qr from "./shared/room-qr.cjs";
import qrLink from "./shared/qr-link.cjs";
import { fresh, change, cheerTypes } from "./shared/game.cjs";
import { liveInput, cleanSignal } from "./shared/live.mjs";
import { snapshot } from "./shared/snapshot.mjs";
import ideas from "./shared/ideas.json";

const day = 86400000;
const text = (value, len) =>
  typeof value === "string" ? value.trim().slice(0, len) : "";
const randomID = () =>
  btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18))))
    .replaceAll("+", "-")
    .replaceAll("/", "_");
const unique = (v) => typeof v === "string" && /^[A-Za-z0-9_-]{24}$/.test(v);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const json = (data, status = 200) =>
  Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
const bad = (error, status = 400) => json({ error }, status);
const rates = new Map();
function limit(key, max, ms = 60000) {
  const now = Date.now();
  if (rates.size > 3000)
    for (const [k, item] of rates) if (item.until < now) rates.delete(k);
  const record = rates.get(key);
  if (!record || record.until < now) {
    rates.set(key, { until: now + ms, n: 1 });
    return true;
  }
  return ++record.n <= max;
}
function storage(db) {
  const statement = (sql, ...args) =>
    args.length ? db.prepare(sql).bind(...args) : db.prepare(sql);
  const first = (...params) => statement(...params).first();
  const all = async (...params) => (await statement(...params).all()).results;
  const run = (...params) => statement(...params).run();
  const count = (key) =>
    statement(
      "INSERT INTO counters(type,n) VALUES(?,1) ON CONFLICT(type) DO UPDATE SET n=n+1",
      key,
    );
  const progress = (id, mode, stage) =>
    statement(
      "INSERT INTO sessions(id,mode,stage) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET stage=max(stage,excluded.stage)",
      id,
      mode,
      stage,
    );
  return {
    statement,
    first,
    all,
    run,
    count,
    progress,
    batch: (stmts) => db.batch(stmts),
  };
}
async function dashboard(store) {
  const { all, first } = store;
  const reached = { Solo: [0, 0, 0, 0, 0], Duo: [0, 0, 0, 0, 0] },
    byStage = [0, 0, 0, 0, 0],
    reactions = Object.fromEntries(cheerTypes.map((k) => [k, 0]));
  const now = Date.now(),
    recent = now - seatTimeout;
  const duo = { paired: 0, single: 0, waiting: 0, idle: 0 };
  const moves = { requested: 0, approved: 0, declined: 0, pending: 0 };
  const [games, rooms, stats, songs, listeners, audience] = await Promise.all([
    all("SELECT mode,stage,count(*) n FROM sessions GROUP BY mode,stage"),
    all(
      `SELECT stage,count(*) n,
        sum(host_seen>? AND guest_seen>?) paired,
        sum(max(host_seen,guest_seen)>?) active,
        sum(guest IS NULL AND host_seen>?) waiting,
        sum(coalesce(json_extract(handoff,'$.until')>?,0) AND coalesce(json_extract(handoff,'$.declined'),0)=0) pending
      FROM rooms WHERE seen>? GROUP BY stage`,
      recent,
      recent,
      recent,
      recent,
      now,
      now - day,
    ),
    all("SELECT * FROM counters"),
    first("SELECT count(*) total,coalesce(sum(plays),0) plays FROM songs"),
    first("SELECT count(*) n FROM listeners WHERE seen>?", now - 18000),
    // Count only currently connected visitors. A song-link listener is a
    // separate kind of connection, not a guest at a live concert.
    first(
      `SELECT count(*) connected,
      coalesce(sum(coalesce(json_extract(p.value,'$.attending'),1)=1),0) ready,
      coalesce(sum(coalesce(json_extract(p.value,'$.attending'),1)=1 AND json_extract(s.state,'$.stage')=4),0) concert
      FROM shows s, json_each(s.state,'$.people') p
      WHERE s.seen>? AND coalesce(json_extract(s.state,'$.ended'),0)=0 AND json_extract(p.value,'$.seen')>?`,
      now - day,
      now - 25000,
    ),
  ]);
  for (const g of games)
    for (let i = 0; i <= g.stage; i++) reached[g.mode][i] += g.n;
  for (const g of rooms) {
    byStage[g.stage] = g.n;
    duo.paired += g.paired;
    duo.single += g.active - g.paired - g.waiting;
    duo.waiting += g.waiting;
    duo.idle += g.n - g.active;
    moves.pending += g.pending;
  }
  for (const row of stats) {
    if (cheerTypes.includes(row.type)) reactions[row.type] = row.n;
    if (row.type === "moveRequested") moves.requested = row.n;
    if (row.type === "moveApproved") moves.approved = row.n;
    if (row.type === "moveDeclined") moves.declined = row.n;
  }
  return json({
    songs,
    listeners: listeners.n,
    reactions,
    reached,
    byStage,
    duo,
    moves,
    audience,
  });
}
async function postSong(store, data) {
  const song = snapshot(data);
  if (!song) return bad("Invalid song");
  const payload = JSON.stringify(song);
  const source = btoa(
    String.fromCharCode(
      ...new Uint8Array(
        await crypto.subtle.digest(
          "SHA-256",
          new TextEncoder().encode(payload),
        ),
      ),
    ),
  );
  await store.run(
    "INSERT OR IGNORE INTO songs(id,source,payload) VALUES(?,?,?)",
    randomID(),
    source,
    payload,
  );
  return json(await store.first("SELECT id FROM songs WHERE source=?", source));
}
async function songRequest(store, id, action, request, body, ip) {
  const { first, statement, run, count, batch } = store;
  const post = request.method === "POST";
  const song = await first("SELECT * FROM songs WHERE id=?", id);
  if (!song) return bad("Missing song", 404);
  const counts = JSON.parse(song.counts);
  if (!action && !post)
    return json({ ...JSON.parse(song.payload), counts, plays: song.plays });
  if (action === "listen" && post) {
    if (limit("listen" + ip + id, 20))
      await run("UPDATE songs SET plays=plays+1 WHERE id=?", id);
    return json({ ok: true });
  }
  if (action === "reactions" && post) {
    if (!cheerTypes.includes(body.type) || !unique(body.from))
      return bad("Invalid reaction");
    if (!limit("react" + ip + id, 24, 1000)) return bad("Slow down", 429);
    const path = "$." + body.type;
    const [result] = await batch([
      statement(
        "UPDATE songs SET counts=json_set(counts,?,coalesce(json_extract(counts,?),0)+1),serial=serial+1,last=?,updated=? WHERE id=? RETURNING counts",
        path,
        path,
        JSON.stringify({ type: body.type, from: body.from }),
        Date.now(),
        id,
      ),
      count(body.type),
    ]);
    return json({ counts: JSON.parse(result.results[0].counts) });
  }
  if (action === "events" && !post) {
    // EventSource reconnects after each short stream. The cursor avoids replaying old cheers.
    const listener = new URL(request.url).searchParams.get("listener");
    if (unique(listener) && limit("heartbeat" + listener, 1, 9000))
      await run(
        "INSERT OR REPLACE INTO listeners(id,seen) VALUES(?,?)",
        listener,
        Date.now(),
      );
    const cursor = request.headers.get("Last-Event-ID");
    const reaction =
      cursor !== null &&
      song.serial > Number(cursor) &&
      Date.now() - song.updated < 2800
        ? JSON.parse(song.last || "{}")
        : {};
    return new Response(
      "retry: 1000\nid: " +
        song.serial +
        "\ndata: " +
        JSON.stringify({ counts, ...reaction }) +
        "\n\n",
      {
        headers: {
          "Content-Type": "text/event-stream;charset=utf-8",
          "Cache-Control": "no-store",
        },
      },
    );
  }
  return bad("Not found", 404);
}
const missing = () => bad("Không tìm thấy phòng", 404);
const closed = () => bad("Phòng đã đủ người", 409);
const response = (id, token, p, s) => json({ id, token, p, s });
function randomRoomCode() {
  const r = crypto.getRandomValues(new Uint32Array(2));
  return String.fromCharCode(65 + (r[0] % 26)) + "-" + (100 + (r[1] % 900));
}
async function createRoom(store, name, title, showKey) {
  const { statement, run, batch, progress } = store;
  const now = Date.now(),
    ref = randomID(),
    token = randomID();
  const game = {
    ...fresh(),
    invite: ref,
    // Stable per seat across handoff and invite rotation. Never used for access.
    measures: [randomID(), randomID()],
    showKey: unique(showKey) ? showKey : randomID(),
    title: text(title, 64),
    names: [text(name, 18) || "DOOME"],
    v: 1,
  };
  await batch([
    statement("DELETE FROM rooms WHERE seen<?", now - day),
    statement("DELETE FROM gestures WHERE at<?", now - 5000),
    statement("DELETE FROM listeners WHERE seen<?", now - 30000),
  ]);
  for (let n = 0; n < 18; n++) {
    const id = randomRoomCode();
    const created = await run(
      "INSERT OR IGNORE INTO rooms(code,ref,host,game,stage,version,seen,host_seen) VALUES(?,?,?,?,0,1,?,?)",
      id,
      ref,
      token,
      JSON.stringify(game),
      now,
      now,
    );
    if (created.meta.changes) {
      await progress(ref, "Duo", 0).run();
      return response(id, token, 0, game);
    }
  }
  return bad("Full", 503);
}
// Short-lived negotiation mailboxes use separate player indices so they
// cannot appear in watch(), concert events, snapshots or saved games.
async function signalRoom(store, room, p, x) {
  if (!room.guest || room.stage >= 4) return json({ ended: true });
  if (!limit("signal" + room.ref + p, 18, 1000)) return bad("Slow down", 429);
  if (x?.clear) {
    if (unique(x.clear))
      await store.run(
        "DELETE FROM gestures WHERE room=? AND player=? AND json_extract(data,'$.key')=?",
        room.ref,
        p + 2,
        x.clear,
      );
    return json({});
  }
  if (x?.sdp) {
    const msg = cleanSignal(x);
    if (!msg) return bad("Invalid signal");
    await store.batch([
      store.statement(
        "DELETE FROM gestures WHERE room=? AND player=?",
        room.ref,
        p + 2,
      ),
      store.statement(
        "INSERT INTO gestures(room,player,at,data) VALUES(?,?,?,?)",
        room.ref,
        p + 2,
        Date.now(),
        JSON.stringify(msg),
      ),
    ]);
  }
  const row = await store.first(
    "SELECT data FROM gestures WHERE room=? AND player=? AND at>? ORDER BY n DESC LIMIT 1",
    room.ref,
    3 - p,
    Date.now() - 5000,
  );
  return json({ signal: row ? JSON.parse(row.data) : null });
}
async function frame(store, room, p, data, ip) {
  const { a, x } = data,
    stage = room.stage,
    now = Date.now();
  const concert = a === "cheer" || a === "cheers";
  if (concert ? stage !== 4 : !stage || stage > 3 || stage !== x?.stage)
    return json({ ended: true });
  const { all, statement, run, batch, count } = store;
  if (a === "perform" || a === "cheer") {
    let items;
    if (concert) {
      const type = typeof x === "string" ? x : x?.type;
      if (!cheerTypes.includes(type)) return bad("Unknown emote");
      if (!limit("cheer" + ip + room.ref, 24, 1000))
        return bad("Slow down", 429);
      items = [unique(x?.share) ? { type, share: x.share } : type];
    } else {
      if (!Array.isArray(x?.items) || !x.items.length || x.items.length > 24)
        return bad("Invalid gesture");
      if (!limit("play" + room.ref + p, 50, 1000)) return bad("Slow down", 429);
      items = x.items.map((v) => liveInput(v, stage));
    }
    const stmts = [
      statement(
        "INSERT INTO gestures(room,player,at,data) VALUES(?,?,?,?)",
        room.ref,
        p,
        now,
        JSON.stringify({ stage, items }),
      ),
    ];
    if (concert && !items[0].share) stmts.push(count(items[0]));
    if (Math.random() < 0.08)
      stmts.push(statement("DELETE FROM gestures WHERE at<?", now - 5000));
    if (stmts.length === 1) await stmts[0].run();
    else await batch(stmts);
    return json({ ok: true });
  }
  const after = Number.isSafeInteger(x?.after) ? x.after : null;
  let rows = [];
  for (let n = 0; n < (concert || after === null ? 1 : 10); n++) {
    if (n) await wait(n < 4 ? 42 : 135);
    rows = await all(
      "SELECT n,data FROM gestures WHERE room=? AND player=? AND n>? AND at>? ORDER BY n DESC LIMIT 32",
      room.ref,
      1 - p,
      after ?? 0,
      Date.now() - 2350,
    );
    if (rows.length) break;
  }
  const latest = rows[0]?.n ?? after ?? 0;
  const events = rows
    .reverse()
    .map((r) => JSON.parse(r.data))
    .filter((m) => m.stage === stage);
  const items = (
    after === null && !concert
      ? events.slice(-1).map((e) => e.items.at(-1))
      : events.flatMap((e) => e.items)
  ).slice(-40);
  return json({ after: latest, items });
}
async function lyricRequest(store, env, body, ip) {
  const context = lyricAI.contextFor(body.x);
  if (!context) return bad("invalid", 400);
  if (!limit("lyric-ip:" + ip, 18)) return bad("busy", 429);
  let owner;
  if (body.id) {
    if (
      !unique(body.token) ||
      typeof body.id !== "string" ||
      !/^[A-Z]-[0-9]{3}$/.test(body.id)
    )
      return bad("session", 403);
    const room = await store.first(
      "SELECT ref FROM rooms WHERE code=? AND stage=2 AND (host=? OR guest=?) AND seen>?",
      body.id,
      body.token,
      body.token,
      Date.now() - day,
    );
    if (!room) return bad("session", 403);
    owner = body.token;
  } else {
    const session = body.x.session;
    if (
      !unique(session) ||
      !(await store.first(
        "SELECT 1 FROM sessions WHERE id=? AND mode='Solo' AND stage>=2",
        "s" + session,
      ))
    )
      return bad("session", 403);
    owner = session;
  }
  if (!limit("lyric-session:" + owner, 8)) return bad("busy", 429);
  let outcome = "offline";
  try {
    const key = await routerKey(env, store);
    const result = await lyricAI.requestLyrics(context, key, DOOME_EDIT_RULES);
    if (key) outcome = result.hint ? "ok" : "failed";
    return json(
      result,
      result.hint ? 200 : result.error === "busy" ? 429 : 503,
    );
  } catch {
    return bad("unavailable", 503);
  } finally {
    await logAI(store, "lyrics", outcome);
  }
}
async function musicRequest(store, env, body, ip) {
  const { x, id, token } = body;
  const input = musicInput(x);
  if (!input) return bad("invalid", 400);
  if (!limit("music-ip:" + ip, 18)) return bad("busy", 429);
  let owner;
  if (id) {
    if (
      !unique(token) ||
      typeof id !== "string" ||
      !/^[A-Z]-[0-9]{3}$/.test(id)
    )
      return bad("session", 403);
    const room = await store.first(
      "SELECT ref,game FROM rooms WHERE code=? AND stage=4 AND (host=? OR guest=?) AND seen>?",
      id,
      token,
      token,
      Date.now() - day,
    );
    if (!room) return bad("session", 403);
    const game = JSON.parse(room.game);
    if (JSON.stringify(game.picks.map((p) => p.x)) !== JSON.stringify(x.picks))
      return bad("progression", 409);
    owner = "duo:" + room.ref;
  } else {
    if (
      !unique(x.session) ||
      !(await store.first(
        "SELECT 1 FROM sessions WHERE id=? AND mode='Solo' AND stage>=3",
        "s" + x.session,
      ))
    )
      return bad("session", 403);
    owner = "solo:" + x.session;
  }
  if (!limit("music-session:" + owner, 6)) return bad("busy", 429);
  let outcome = "offline";
  try {
    const key = await routerKey(env, store);
    if (!key) return json(null);
    const scope = [owner, x.picks.join("-"), input.style, input.bpm].join("/");
    let called = false;
    const plan = await sharedPlan(store, scope, () => {
      called = true;
      outcome = "failed";
      return compose(input, key);
    });
    outcome = called ? (plan ? "ok" : "failed") : plan ? "cache" : "noPlan";
    return json(plan);
  } catch {
    return json(null);
  } finally {
    await logAI(store, "guitar", outcome);
  }
}

async function gameAPI(store, body, ip) {
  const { a, id, token, name, x } = body;
  if (a === "create") {
    if (!limit("create" + ip, 24)) return bad("Slow down", 429);
    return createRoom(store, name, x?.title, x?.showKey);
  }
  if (typeof id !== "string" || !/^[A-Z]-[0-9]{3}$/.test(id)) return missing();
  if (a === "join" && !limit("join" + ip, 40)) return bad("Slow down", 429);
  // A signed-in player can poll across an invite change. A new guest must
  // always enter through the current public code, never the room's stable key.
  const incoming = ["moveAsk", "moveCheck", "moveCancel"].includes(a);
  if (incoming && !limit("moveCheck:" + ip, 250)) return bad("Slow down", 429);
  const byKey =
    !incoming && a !== "join" && unique(token) && unique(body.roomKey);
  for (let attempt = 0; attempt < 6; attempt++) {
    const r = await store.first(
      byKey
        ? "SELECT * FROM rooms WHERE ref=? AND seen>?"
        : "SELECT * FROM rooms WHERE code=? AND seen>?",
      byKey ? body.roomKey : id,
      Date.now() - day,
    );
    if (!r) return missing();
    if (incoming) {
      const result = await requestSeat(store, r, a, x, {
        now: Date.now(),
        ip,
        limit,
        randomID,
      });
      return result.error ? bad(result.error, result.status) : json(result);
    }
    if (a === "join") {
      const game = JSON.parse(r.game);
      if (x?.invite && x.invite !== game.invite) return missing();
      const retry = unique(x?.ticket) ? x.ticket : null;
      if (r.guest)
        return retry === r.guest ? response(id, r.guest, 1, game) : closed();
      const guest = retry || randomID();
      if (guest === r.host) return closed();
      game.names.push(text(name, 18) || "DOOME");
      game.v++;
      const joined = await store.run(
        "UPDATE rooms SET guest=?,game=?,version=?,seen=?,guest_seen=? WHERE ref=? AND guest IS NULL AND version=?",
        guest,
        JSON.stringify(game),
        game.v,
        Date.now(),
        Date.now(),
        r.ref,
        r.version,
      );
      if (joined.meta.changes) return response(id, guest, 1, game);
      continue;
    }
    const p =
      token && token === r.host ? 0 : token && token === r.guest ? 1 : -1;
    if (p < 0) return bad("Phiên đã hết hạn", 403);
    if (a === "moveDecide") {
      const result = await decideSeat(store, r, p, x, Date.now(), randomID);
      return result.error ? bad(result.error, result.status) : json(result);
    }
    if (a === "away") {
      await store.run(
        p === 0
          ? "UPDATE rooms SET host_seen=0 WHERE ref=? AND host=?"
          : "UPDATE rooms SET guest_seen=0 WHERE ref=? AND guest=?",
        r.ref,
        token,
      );
      return json({ ok: true });
    }
    if (a === "signal") return signalRoom(store, r, p, x);
    if (["watch", "perform", "cheer", "cheers"].includes(a))
      return frame(store, r, p, body, ip);
    const game = JSON.parse(r.game);
    if (a === "closeRoom") {
      if (p !== 0) return bad("Host only", 403);
      await store.batch([
        store.statement("DELETE FROM shows WHERE secret=?", game.showKey || ""),
        store.statement(
          "DELETE FROM rooms WHERE ref=? AND host=?",
          r.ref,
          token,
        ),
      ]);
      return json({ closed: true });
    }
    if (a === "rotateInvite") {
      if (p !== 0 || game.stage !== 0)
        return bad("Chỉ chủ phòng có thể đổi mã ở sảnh", 403);
      // Retrying a lost response must not invalidate the freshly issued link.
      if (r.code !== id || x?.invite !== game.invite)
        return response(r.code, token, p, game);
      if (!attempt && !limit("rotate" + r.ref, 30))
        return bad("Slow down", 429);
      const next = randomRoomCode();
      if (next === r.code) continue;
      game.roomKey = r.ref;
      game.invite = randomID();
      game.v++;
      const saved = await store.run(
        "UPDATE OR IGNORE rooms SET code=?,game=?,version=?,seen=?,handoff=NULL WHERE ref=? AND version=? AND stage=0",
        next,
        JSON.stringify(game),
        game.v,
        Date.now(),
        r.ref,
        r.version,
      );
      if (saved.meta.changes) return response(next, token, p, game);
      continue;
    }
    if (a === "poll" || a === "presence") {
      const request = await markPresent(
        store,
        r,
        p,
        x?.hidden === true,
        Date.now(),
      );
      if (Date.now() - r.seen > 60000)
        await store.batch([
          store.statement(
            "UPDATE rooms SET seen=? WHERE ref=?",
            Date.now(),
            r.ref,
          ),
          store.statement("DELETE FROM gestures WHERE at<?", Date.now() - 5000),
        ]);
      if (a === "presence") return json({ request, showKey: game.showKey });
      return json({
        id: r.code,
        token,
        p,
        s: game,
        ...(request ? { request } : {}),
      });
    }
    // Apply a player action against the latest revision so simultaneous picks never overwrite each other.
    change(game, p, a, x);
    if (game.v === r.version) return response(r.code, token, p, game);
    const updated = await store.run(
      "UPDATE rooms SET game=?,stage=?,version=?,seen=? WHERE ref=? AND version=?",
      JSON.stringify(game),
      game.stage,
      game.v,
      Date.now(),
      r.ref,
      r.version,
    );
    if (!updated.meta.changes) continue;
    if (game.stage !== r.stage) {
      await store.batch([
        store.progress(r.ref, "Duo", game.stage),
        store.statement(
          "DELETE FROM gestures WHERE room=? AND (player < 2 OR ? = 4)",
          r.ref,
          game.stage,
        ),
      ]);
    }
    return response(r.code, token, p, game);
  }
  return bad("Retry", 409);
}

const pagesOrigin = "https://ppthaonhi.github.io";
async function server(request, env, fromPages) {
  const url = new URL(request.url),
    path = url.pathname;
  if (request.method === "GET" && path === "/connect/openrouter")
    return finishLink(url, env, storage(env.DB));
  if (request.method === "GET" && path === "/connect/result")
    return linkResult(url);
  if (path === "/backend" || path === "/backend/")
    return new Response(null, {
      status: 302,
      headers: { Location: "/?backend=research", "Cache-Control": "no-store" },
    });
  const expanded = qrLink.expand(path);
  if (expanded)
    return new Response(null, {
      status: 302,
      headers: {
        Location: expanded,
        "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer",
      },
    });
  if (path === "/qr") {
    const u = url.searchParams.get("u");
    if (!u || u.length > 500) return bad("No URL");
    return new Response(qr(u), {
      headers: {
        "Content-Type": "image/svg+xml",
        "Cache-Control": "private, no-store",
        "Content-Security-Policy": "default-src 'none'",
        "Cross-Origin-Resource-Policy": "cross-origin",
      },
    });
  }
  if (!path.startsWith("/api")) {
    const file = assets[path === "/" ? "/index.html" : path];
    if (!file || !Array.isArray(file))
      return new Response("Not found", { status: 404 });
    const [mime, data, binary] = file;
    const bytes = binary
      ? Uint8Array.from(atob(data), (v) => v.charCodeAt(0))
      : data;
    return new Response(request.method === "HEAD" ? null : bytes, {
      headers: {
        "Content-Type": mime,
        "Referrer-Policy": "no-referrer",
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": binary ? "public, max-age=86400" : "no-cache",
      },
    });
  }
  const store = storage(env.DB);
  const post = request.method === "POST",
    ip = request.headers.get("cf-connecting-ip") || "default";
  let body = {};
  if (post) {
    if (
      (!fromPages && request.headers.get("sec-fetch-site") === "cross-site") ||
      !request.headers.get("content-type")?.startsWith("application/json")
    )
      return bad("Request format", 403);
    const max = ["/api/songs", "/api/show"].includes(path) ? 85000 : 18000;
    if (+request.headers.get("content-length") > max) return bad("Limit", 413);
    const raw = await request.text();
    if (raw.length > max) return bad("Limit", 413);
    body = JSON.parse(raw);
    if (!body || typeof body !== "object" || Array.isArray(body))
      return bad("Expected object");
  }
  if (path === "/api/usage" && post) {
    if (!limit("usage:" + ip, 600)) return bad("Slow down", 429);
    if (
      request.headers.get("sec-gpc") === "1" ||
      request.headers.get("dnt") === "1"
    )
      return json({ ok: true });
    return (await collect(store, body))
      ? json({ ok: true })
      : bad("Invalid metrics");
  }
  if (path === "/api/feedback" && post) {
    if (!limit("feedback:" + ip, 60)) return bad("Slow down", 429);
    return (await feedback(store, body))
      ? json({ ok: true })
      : bad("Invalid feedback");
  }
  if (path === "/api/research" && request.method === "GET") {
    if (!limit("research:" + ip, 24)) return bad("Slow down", 429);
    const report = await research(store, url.searchParams);
    return report ? json(report) : bad("Invalid filter");
  }
  if (path === "/api/journey" && request.method === "GET") {
    if (!limit("journey:" + ip, 60)) return bad("Slow down", 429);
    const report = await journey(store, url.searchParams);
    return report ? json(report) : bad("Invalid filter");
  }
  if (path === "/api/insights" && request.method === "GET") {
    if (!limit("insights:" + ip, 90)) return bad("Slow down", 429);
    const report = await insights(store, url.searchParams);
    return report ? json(report) : bad("Invalid period");
  }
  if (path === "/api/show" && post) {
    const { data, status } = await showAPI(store, body, {
      randomID,
      snapshot,
      limit,
      ip,
    });
    return json(data, status);
  }
  if (path === "/api" && post && body.a === "song")
    return musicRequest(store, env, body, ip);
  if (path === "/api" && post && body.a === "hint")
    return lyricRequest(store, env, body, ip);
  if (path === "/api" && post) return gameAPI(store, body, ip);
  if (path === "/api/health")
    return json({
      ok: true,
      service: "DOOME",
      database: !!(await store
        .first("SELECT 1 FROM rooms LIMIT 1")
        .then(() => true)),
    });
  if (path === "/api/dashboard" && !post) return dashboard(store);
  if (path === "/api/ideas")
    return json(ideas[url.searchParams.get("lang") === "vi" ? "vi" : "en"]);
  if (path === "/api/session" && post) {
    if (
      !unique(body.session) ||
      !Number.isInteger(body.stage) ||
      body.stage < 1 ||
      body.stage > 4
    )
      return bad("Session");
    if (!limit("solo" + ip, 60)) return bad("Slow down", 429);
    await store.progress("s" + body.session, "Solo", body.stage).run();
    return json({ ok: true });
  }
  if (path === "/api/songs" && post) {
    if (!limit("song" + ip, 20)) return bad("Slow down", 429);
    return postSong(store, body);
  }
  const song = path.match(
    /^\/api\/songs\/([\w-]{24})(?:\/(events|listen|reactions))?$/,
  );
  if (song) return songRequest(store, song[1], song[2], request, body, ip);
  return bad("Missing", 404);
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const apiRoute =
      url.pathname === "/api" || url.pathname.startsWith("/api/");
    const origin = request.headers.get("Origin");
    const fromPages = apiRoute && origin === pagesOrigin;
    // No cookies or authorization headers are shared. Room capabilities
    // remain in JSON bodies and are checked by the same handlers as usual.
    if (apiRoute && request.method === "OPTIONS") {
      const method = request.headers.get("Access-Control-Request-Method");
      const headers =
        request.headers.get("Access-Control-Request-Headers") || "";
      if (
        !fromPages ||
        !["GET", "POST"].includes(method) ||
        (headers && headers.trim().toLowerCase() !== "content-type")
      )
        return bad("Origin or method not allowed", 403);
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": pagesOrigin,
          "Access-Control-Allow-Methods": "GET, POST",
          "Access-Control-Allow-Headers": "Content-Type",
          "Access-Control-Max-Age": "3600",
          Vary: "Origin, Access-Control-Request-Method, Access-Control-Request-Headers",
        },
      });
    }
    if (
      apiRoute &&
      origin &&
      !fromPages &&
      origin !== url.origin &&
      request.method === "POST"
    )
      return bad("Origin not allowed", 403);
    let result;
    try {
      result = await server(request, env, fromPages);
    } catch (err) {
      if (err instanceof SyntaxError) result = bad("Invalid request");
      else {
        console.error(
          "DOOME",
          new URL(request.url).pathname.split("/").slice(0, 3).join("/"),
          err.name,
          err.message?.slice(0, 160),
        );
        result = bad("Unavailable", 503);
      }
    }
    if (apiRoute) result.headers.append("Vary", "Origin");
    if (fromPages)
      result.headers.set("Access-Control-Allow-Origin", pagesOrigin);
    return result;
  },
};
