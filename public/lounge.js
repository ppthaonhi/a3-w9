// Ready reserves a place. Guests can keep playing until the curtain falls.
const fanChoiceKey = "doome.fan." + spectator + ".accent";
let greenRoom;
const roomLabel = () => tr("Waiting room", "Phòng chờ");
function fanJoinData(name) {
  const saved = sessionStorage.getItem(fanChoiceKey);
  const ready = saved !== null && /^[0-5]$/.test(saved);
  let old;
  try {
    old = JSON.parse(sessionStorage.getItem(fanChoiceKey + ".look"));
  } catch {}
  return {
    name,
    attending: ready,
    accent: old?.accent ?? (ready ? Number(saved) : undefined),
    fleece: old?.fleece,
    outfit: old?.outfit,
    at: old?.at,
  };
}
function syncFanSetup(info) {
  const edit = $(".dressFan");
  if (!edit || !info?.me) return;
  const mine = info.people.find((p) => p.id === info.me);
  if (!mine) return;
  if (info.attending && mine.accent != null)
    sessionStorage.setItem(fanChoiceKey, String(mine.accent));
  const concert = info.stage === 4;
  edit.hidden = concert && info.attending;
  const label = concert ? tr("Ready", "Sẵn sàng") : roomLabel();
  if (
    edit.textContent !== label ||
    edit.dataset.done !== String(info.attending)
  ) {
    edit.innerHTML = icon(info.attending ? "Check" : "Users") + label;
    edit.dataset.done = String(info.attending);
  }
  if (edit.hidden) {
    greenRoom?.close();
    return;
  }
  if (greenRoom) greenRoom.sync(info);
  else if (
    !dialog.open &&
    (!venue.visitedRoom || (concert && !venue.offeredConcert))
  )
    dressFan(info);
}
function startAt(p) {
  return (
    p.at?.slice() ||
    [
      [500, 480],
      [224, 264],
      [788, 370],
      [389, 830],
      [715, 873],
      [36, 649],
    ][p.id - 1]?.slice() || [
      Math.floor((p.id * 381.97) % 1000),
      Math.floor((p.id * 137.52) % 1000),
      1,
    ]
  );
}
function fanOptions() {
  const shades = tr(
    ["Pink", "Mint", "Gold", "Blue", "Lilac", "Peach"],
    ["Hồng", "Bạc hà", "Vàng", "Xanh biển", "Tím", "Cam đào"],
  );
  const coats = tr(
    ["Cream", "Rose", "Sky", "Lavender", "Honey", "Aqua"],
    ["Kem", "Hồng phấn", "Da trời", "Tím nhạt", "Mật ong", "Xanh ngọc"],
  );
  const fits = tr(
    ["Scarf", "T-shirt", "Overalls", "Cape"],
    ["Khăn", "Áo thun", "Yếm", "Áo choàng"],
  );
  const palette = (key, title, items, labels) =>
    `<fieldset class="fanPalette"><legend>${title}</legend><div>${items.map((c, i) => `<label style="--shade:${c}" title="${labels[i]}"><input type="radio" name="${key}" value="${i}" aria-label="${labels[i]}"><span>${icon("Check")}</span></label>`).join("")}</div></fieldset>`;
  return (
    `<fieldset class="fanFits"><legend>${tr("Outfit", "Trang phục")}</legend><div>${fits.map((name, i) => `<label title="${name}"><input type="radio" name="outfit" value="${i}" aria-label="${name}"><span>${svg(88, 58, group(44, -43, 1, guestClothes(i, "var(--accent)")), 'aria-hidden="true"')}</span></label>`).join("")}</div></fieldset>` +
    palette("fleece", tr("Wool color", "Màu lông"), audienceFleece, coats) +
    palette("accent", tr("Outfit color", "Màu trang phục"), showColors, shades)
  );
}
function loungeMarkup() {
  return `<div class="loungeTop">
  <h2 id="fittingTitle">${roomLabel()}</h2>
  <button class="headCount" aria-expanded="false" aria-controls="guestList">${icon("Users")}<b></b>${icon("ChevronRight")}</button>
  <div class="roomSong">${icon("Music2")}<strong></strong></div>
  <button class="peekStage">${tr("View stage", "Xem sân khấu")}${icon("ArrowRight")}</button>
 </div>
 <div class="greenField">
  ${greenRoomArt()}
  <div class="floorBounds"></div>
  <span class="hallStep"></span>
  <span class="roomKeys">${tr("Tap or drag on the grass to walk", "Chạm hoặc kéo trên cỏ để di chuyển")}</span>
  <div id="guestList" hidden></div>
 </div>
 <div class="dressing">
  <div class="wardrobeTitle"><span></span><strong></strong></div>
  ${fanOptions()}
  <small class="fittingHint"></small>
  <button class="btn primary fanReady"></button>
  <button class="fanError" role="status"></button>
 </div>`;
}
function greenRoomArt() {
  const orchard = (x, y, k, tint) =>
    group(
      x,
      y,
      k,
      dot(0, -58, 44, tint, 68) +
        dot(-23, -45, 32, tint, 40) +
        path("M0 9V-83M0 -25L-30 -57M1 -40L25 -67", "none", "#347b70", 8) +
        path(
          "M-27 -78q-14 -21 7 -18q8 11 -7 18M16 -86q-1 -19 14 -15q7 11 -14 15",
          milk,
        ),
    );
  const barn = group(
    131,
    100,
    0.9,
    path("M-88 20V-38H8V36Z", "#c34d68") +
      path("M-90 -38L-68 -88H60L5 -38Z", "#344d65") +
      path("M-11 26V-42L10 -79L49 -98L91 -77L110 -40V40Z", "#ed697d") +
      path("M-15 -39L8 -80L49 -101L92 -79L114 -38", "none", milk, 8) +
      path("M20 34V-26H78V34M19 -26L78 34M78 -26L19 34", "#d14c64", milk, 6) +
      path(
        "M32 -69H66V-43H32ZM49 -69V-43M32 -56H66M-67 -23H-39V1H-67ZM-53 -23V1",
        "#344d65",
        milk,
        4,
      ),
  );
  const flags = rep(24, (i) => {
    const x = i * 42 + 12,
      y = 4 + 55 * Math.sin((Math.PI * x) / 1000);
    return group(
      x,
      y,
      0.96,
      path("M-14 0L1 29L14 0Z", ["#ed6379", milk, "#ffde80", "#74c8d9"][i % 4]),
      9 * Math.cos((Math.PI * x) / 1000),
    );
  });
  // Paint the borders more densely than the walkable clearing. A fixed seed
  // keeps every blade and flower in place when a guest reopens the wardrobe.
  let state = 721;
  const next = () => (state = (state * 16807) % 2147483647) / 2147483647;
  const scatter = (n, draw) => rep(n, () => draw(next(), next(), next()));
  const tuft = (x, y, size) => {
    const a = next();
    return group(
      Math.round(x),
      Math.round(y),
      size.toFixed(2),
      path(
        a < 0.4
          ? "M-10 1Q-9 -6 -16 -10Q-5 -8 -3 -2Q-3 -10 3 -15Q1 -7 3 -3Q7 -9 12 -8L7 1Z"
          : a < 0.7
            ? "M-6 0Q-5 -6 -11 -13Q-1 -10 0 -3Q3 -10 12 -11Q6 -7 5 0Z"
            : "M-12 0Q-7 -1 -5 -8L-2 -2Q0 -8 8 -10Q4 -6 4 -2L14 -5L8 0Z",
        next() < 0.37 ? "#faffb580" : "#33956869",
      ),
      Math.round(next() * 30 - 15),
    );
  };
  const flowers = [
    [36, 228, 6],
    [127, 193, 5],
    [323, 217, 3],
    [594, 188, 3],
    [854, 210, 4],
    [967, 259, 5],
    [927, 438, 3],
    [97, 483, 3],
    [282, 359, 2],
    [675, 485, 2],
    [45, 598, 8],
    [172, 640, 7],
    [351, 619, 4],
    [661, 636, 5],
    [820, 599, 6],
    [964, 608, 10],
  ];
  const bed = flowers
    .map(([cx, cy, count]) =>
      scatter(count, (a, b, c) => {
        const y = cy + Math.round((b - 0.5) * (cy > 550 ? 66 : 36));
        const r = (0.49 + (y - 180) * 0.00148) * (0.75 + c * 0.55);
        const color = next();
        const petals =
          color < 0.53 ? milk : color < 0.8 ? "#f27580" : "#ffeb90";
        return group(
          cx + Math.round((a - 0.5) * Math.min(125, count * 19)),
          y,
          r.toFixed(2),
          path("M0 1Q-3 -9 1 -20", "none", "#439871", 2.2) +
            path(
              "M-1 -1Q-11 -2 -11 -12Q-4 -11 -1 -5Q3 -13 10 -9Q5 -3 -1 -1",
              "#58ac73",
            ) +
            group(
              1,
              -19,
              1,
              rep(5, (j) =>
                group(0, 0, 1, dot(0, -5, 3.9, petals, 5.3), j * 72),
              ) + dot(0, 0, 3.3, color < 0.53 ? "#ffb94a" : "#fff4ac"),
              Math.round(a * 60),
            ),
          Math.round(next() * 52 - 26),
        );
      }),
    )
    .join("");
  const meadow =
    path("M0 159Q290 207 530 164T1000 139V650H0Z", "url(#fanField)") +
    path(
      "M0 168C330 201 536 127 1000 170V191C600 146 339 239 0 192Z",
      "#529e6f42",
    ) +
    path(
      "M0 198C140 248 295 177 545 220S829 223 1000 196V340C791 317 666 282 457 307S133 370 0 320Z",
      "#eff4ad49",
    ) +
    path(
      "M0 270C298 374 448 210 815 280S938 306 1000 287V480C660 350 297 545 0 411Z",
      "url(#fanLight)",
    ) +
    path("M0 446Q168 564 493 527T1000 464V650H0Z", "#5cbd8f42") +
    path(
      "M0 560Q102 515 231 582T527 603T785 570T1000 532V650H0Z",
      "#4bb68e57",
    ) +
    path(
      "M0 647Q147 582 284 631Q450 672 648 610T1000 593V650H0Z",
      "#429e7d52",
    ) +
    scatter(65, (a, b, c) =>
      dot(
        Math.round(a * 1000),
        Math.round(194 + b * 438),
        Math.round(5 + c * 22),
        c > 0.45 ? "#f3ffbe44" : "#448f6530",
        Math.round(1 + c * 1.7),
      ),
    ) +
    scatter(52, (a, b, c) =>
      tuft(a * 1000, 201 + b * 379, 0.33 + b * 0.46 + c * 0.25),
    ) +
    flowers
      .map(([x, y, n]) =>
        scatter(n + 2, (a, b, c) =>
          tuft(
            x + 150 * a - 75,
            y + (b - 0.4) * 43,
            0.3 + c * 0.56 + (y - 180) * 0.00145,
          ),
        ),
      )
      .join("") +
    bed +
    scatter(50, (a, b, c) => tuft(a * 1000, 654 - b * b * 44, 0.74 + c * 1.33));
  return svg(
    1000,
    650,
    `<defs>
    <linearGradient id="fanSky" x2="0" y2="1"><stop stop-color="#91d5ec"/><stop offset="1" stop-color="#ffedce"/></linearGradient>
    <linearGradient id="fanField" x2="0" y2="1"><stop stop-color="#bce5a0"/><stop offset=".52" stop-color="#a3dbac"/><stop offset="1" stop-color="#77c7a1"/></linearGradient>
    <radialGradient id="fanLight" cx=".4" cy=".25" r=".71"><stop stop-color="#fffaca" stop-opacity=".44"/><stop offset="1" stop-color="#fffaca" stop-opacity="0"/></radialGradient>
    </defs>` +
      path("M0 0H1000V215H0Z", "url(#fanSky)") +
      dot(750, 74, 49, "#fff6c2") +
      path(
        "M240 81q0 -14 26 -16q25 -46 57 -14q30 -10 43 14q24 0 26 16ZM635 98q0 -17 27 -19q23 -33 49 -9q31 -6 42 8q22 0 30 20Z",
        milk,
      ) +
      path("M0 109Q181 44 425 121Q790 38 1000 89V219H0Z", "#84c8ae") +
      path("M0 132Q222 66 480 151Q890 45 1000 106V217H0Z", "#6bb99a") +
      orchard(30, 138, 0.86, "#fbefaa") +
      barn +
      orchard(264, 143, 0.59, "#69bd9c") +
      orchard(874, 147, 0.84, "#f4f0aa") +
      orchard(966, 142, 1.12, "#7ecd9e") +
      path("M0 122Q300 152 540 131Q840 112 1000 125V650H0Z", "url(#fanField)") +
      meadow +
      path("M0 142H1000M0 159H1000", "none", milk, 9) +
      rep(17, (i) =>
        group(
          i * 63,
          139,
          1,
          path("M-7 32L-7 -11L0 -17L7 -11V32Z", milk) +
            dot(0, 4, 2.4, "#79b5a6"),
          i % 2 ? 3 : -3,
        ),
      ) +
      path("M0 4Q480 112 1000 4", "none", "#41627a", 3) +
      flags,
    'class="greenArt" preserveAspectRatio="none" aria-hidden="true"',
  );
}

function dressFan(info) {
  const mine = info?.people.find((p) => p.id === info.me);
  if (!mine || greenRoom) return;
  venue.visitedRoom = true;
  const panel = document.createElement("dialog");
  panel.className = "fanWardrobe";
  panel.setAttribute("aria-labelledby", "fittingTitle");
  panel.innerHTML = loungeMarkup();
  document.body.append(panel);
  const get = (key) => panel.querySelector(key);
  const field = get(".greenField"),
    floor = get(".floorBounds"),
    people = get("#guestList"),
    count = get(".headCount"),
    ready = get(".fanReady"),
    error = get(".fanError");
  const sheep = new Map();
  const look = {
    accent: mine.accent ?? mine.id % 4,
    fleece: mine.fleece ?? mine.id % 6,
    outfit: mine.outfit ?? 0,
  };
  const at = startAt(mine);
  at[2] ??= 1;
  let current = info,
    roster = "",
    frame,
    last,
    moveTarget,
    sending = false,
    queued = false,
    walkTick,
    changed = false,
    saving = false,
    dressTick,
    retry,
    confirming = false;
  const keys = new Set(),
    binds = {
      arrowleft: "left",
      a: "left",
      arrowright: "right",
      d: "right",
      arrowup: "up",
      w: "up",
      arrowdown: "down",
      s: "down",
    };
  const controller = new AbortController();
  const listen = (target, event, fn) =>
    target.addEventListener(event, fn, { signal: controller.signal });
  function showRoster(open) {
    people.hidden = !open;
    count.setAttribute("aria-expanded", String(open));
  }
  count.onclick = () => showRoster(people.hidden);
  get(".peekStage").onclick = () => panel.close();
  function remember() {
    sessionStorage.setItem(
      fanChoiceKey + ".look",
      JSON.stringify({ ...look, at: at.map(Math.round) }),
    );
  }
  function place(el, [x, y, facing = 1]) {
    el.style.left = x / 10 + "%";
    el.style.top = y / 10 + "%";
    el.style.zIndex = String(Math.round(y));
    el.style.setProperty("--side", facing);
  }
  function showLook(p, node, local) {
    const { accent, fleece, outfit } = local ? look : p;
    const signature = [p.id, accent, fleece, outfit].join("|");
    if (signature === node.dataset.style) return;
    node.dataset.style = signature;
    const pic = facingFan(p.id, accent, fleece, outfit, true);
    node.lastElementChild.innerHTML = pic;
    if (local) {
      panel.style.setProperty("--accent", showColors[accent]);
      get(".wardrobeTitle span").innerHTML = pic;
      for (const key in look)
        get(`[name="${key}"][value="${look[key]}"]`).checked = true;
    }
  }
  function sync(data) {
    current = data;
    const concert = data.stage === 4;
    if (concert) venue.offeredConcert = true;
    const title = get(".roomSong strong");
    if (title.textContent !== (data.title || liveTitle()))
      title.textContent = data.title || liveTitle();
    const readyNow = data.attending;
    const call = readyNow
      ? tr("Ready", "Sẵn sàng")
      : concert
        ? tr("Join concert", "Vào xem")
        : tr("Ready", "Sẵn sàng");
    if (ready.textContent !== call || ready.dataset.done !== String(readyNow)) {
      ready.dataset.done = String(readyNow);
      ready.innerHTML = icon(readyNow ? "Check" : "Headphones") + call;
    }
    ready.disabled = confirming || readyNow;
    if (panel.dataset.status !== [data.stage, readyNow].join()) {
      panel.dataset.status = [data.stage, readyNow].join();
      get(".fittingHint").textContent = readyNow
        ? tr("You’re on the list!", "Đã giữ chỗ cho bạn!")
        : concert
          ? tr("Showtime!", "Đến giờ diễn!")
          : tr("Tap “Ready” to join", "Bấm “Sẵn sàng” để xem");
      get(".hallStep").textContent = tr(
        [
          "Waiting for the band",
          "1 / 4 · Choosing chords",
          "2 / 4 · Writing lyrics",
          "3 / 4 · Playing bass",
          "4 / 4 · Concert",
        ],
        [
          "Đang đợi ban nhạc",
          "1 / 4 · Chọn hợp âm",
          "2 / 4 · Viết lời",
          "3 / 4 · Chơi bass",
          "4 / 4 · Biểu diễn",
        ],
      )[data.stage];
    }
    const seen = new Set();
    for (const p of data.people) {
      const local = p.id === data.me;
      seen.add(p.id);
      let node = sheep.get(p.id);
      if (!node) {
        node = document.createElement("div");
        node.className = "walker" + (local ? " ownFan" : "");
        node.dataset.guest = p.id;
        node.innerHTML = "<span></span><div></div>";
        sheep.set(p.id, node);
        place(node, local ? at : startAt(p));
        floor.append(node);
      }
      const tag = node.firstElementChild;
      if (tag.textContent !== p.name) tag.textContent = p.name;
      tag.dataset.ready = String(p.attending);
      showLook(p, node, local);
      if (local) {
        const label = get(".wardrobeTitle strong");
        if (label.textContent !== p.name) label.textContent = p.name;
      } else if (p.at && node.dataset.at !== p.at.join()) {
        node.dataset.at = p.at.join();
        node.classList.add("walking");
        clearTimeout(node.walkTimer);
        node.walkTimer = setTimeout(
          () => node.classList.remove("walking"),
          480,
        );
        place(node, p.at);
      }
    }
    for (const [id, node] of sheep)
      if (!seen.has(id)) {
        clearTimeout(node.walkTimer);
        node.remove();
        sheep.delete(id);
      }
    const sig = JSON.stringify(
      data.people.map((p) => [
        p.id,
        p.name,
        p.attending,
        p.fleece,
        p.accent,
        p.outfit,
      ]),
    );
    if (sig !== roster) {
      roster = sig;
      count.querySelector("b").textContent = data.people.length;
      count.setAttribute(
        "aria-label",
        audienceTitle() + " · " + data.people.length,
      );
      people.innerHTML = data.people
        .map(
          (p) =>
            `<div>${facingFan(p.id, p.accent, p.fleece, p.outfit, true)}<span>${esc(p.name)}${p.id === data.me ? tr(" (you)", " (bạn)") : ""}</span>${p.attending ? icon("Check") : ""}</div>`,
        )
        .join("");
    }
  }
  // Coalesce pointer frames into one in-flight request and always send the final stop.
  function moved() {
    queued = true;
    if (!sending && !walkTick) walkTick = setTimeout(sendMove, 80);
  }
  async function sendMove() {
    walkTick = 0;
    if (!queued || current.stage >= 4 || venue.stopped) return;
    queued = false;
    sending = true;
    const start = performance.now();
    remember();
    try {
      await hallCall("walk", { at: at.map(Math.round) });
    } catch {
      if (panel.open && current.stage < 4 && venue.online) queued = true;
    } finally {
      sending = false;
      if (queued)
        walkTick = setTimeout(
          sendMove,
          Math.max(
            120,
            Math.min(1250, 355 + current.people.length * 12) -
              (performance.now() - start),
          ),
        );
    }
  }
  function nextFrame() {
    if (!frame) frame = requestAnimationFrame(move);
  }
  function move(time) {
    frame = 0;
    if (!panel.open) return;
    const node = sheep.get(current.me);
    if (!node) return;
    const dt = Math.max(
      0.012,
      Math.min(0.042, (time - (last || time - 16)) / 1000),
    );
    last = time;
    const w = floor.clientWidth || 600,
      h = floor.clientHeight || 260;
    let dx = +keys.has("right") - keys.has("left"),
      dy = +keys.has("down") - keys.has("up");
    let distance = Math.max(130, w * 0.39) * dt;
    if (moveTarget) {
      dx = ((moveTarget[0] - at[0]) * w) / 1000;
      dy = ((moveTarget[1] - at[1]) * h) / 1000;
      if (Math.hypot(dx, dy) <= distance) {
        distance = Math.hypot(dx, dy);
        moveTarget = null;
      }
    }
    const len = Math.hypot(dx, dy);
    if (!len) {
      node.classList.remove("walking");
      return;
    }
    const before = at.join();
    at[0] = Math.max(
      0,
      Math.min(1000, at[0] + (1000 * distance * dx) / len / w),
    );
    at[1] = Math.max(
      0,
      Math.min(1000, at[1] + (1000 * distance * dy) / len / h),
    );
    if (Math.abs(dx / len) > 0.03) at[2] = Math.sign(dx);
    node.classList.toggle("walking", before !== at.join());
    if (before !== at.join()) {
      place(node, at);
      moved();
    }
    nextFrame();
  }
  function press(dir) {
    showRoster(false);
    moveTarget = null;
    keys.add(dir);
    if (!frame) {
      last = performance.now() - 40;
      move(performance.now());
    }
  }
  function release() {
    keys.clear();
    moveTarget = null;
    sheep.get(current.me)?.classList.remove("walking");
  }
  listen(panel, "pointerdown", () => {
    panel.pointerChoice = true;
  });
  listen(window, "keydown", (e) => {
    if (e.key === "Tab") panel.pointerChoice = false;
    const d = binds[e.key.toLowerCase()];
    if (!d || e.ctrlKey || e.metaKey || e.altKey || !panel.open) return;
    if (
      e.target.matches?.("input:focus-visible") &&
      e.key.startsWith("Arrow") &&
      !panel.pointerChoice
    )
      return;
    e.preventDefault();
    if (!e.repeat) press(d);
  });
  listen(window, "keyup", (e) => keys.delete(binds[e.key.toLowerCase()]));
  listen(window, "blur", release);
  listen(document, "visibilitychange", release);
  function goTo(e) {
    const rect = floor.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const unit = (n) => Math.min(1000, Math.max(0, n * 1000));
    keys.clear();
    moveTarget = [
      unit((e.clientX - rect.left) / rect.width),
      unit((e.clientY - rect.top) / rect.height),
    ];
    nextFrame();
  }
  field.onpointerdown = (e) => {
    globalThis.farmUsage?.feature("field");
    if (e.target.closest("#guestList")) return;
    if (!people.hidden) {
      showRoster(false);
      return;
    }
    field.setPointerCapture?.(e.pointerId);
    goTo(e);
  };
  field.onpointermove = (e) => {
    if (field.hasPointerCapture?.(e.pointerId)) goTo(e);
  };
  field.onpointercancel = release;
  // Serialize outfit writes so a slow reply cannot restore an earlier colour.
  async function saveLook() {
    clearTimeout(dressTick);
    if (saving || (!changed && !confirming)) return;
    saving = true;
    changed = false;
    const accepting = confirming;
    try {
      await hallCall(accepting ? "fanReady" : "dress", { ...look });
      retry = 0;
      error.textContent = "";
    } catch {
      if (panel.open) {
        error.textContent = tr(
          "Not saved. Tap to retry.",
          "Chưa lưu được. Chạm để thử lại.",
        );
        changed = true;
        retry = (retry || 0) + 1;
      }
    } finally {
      saving = false;
      if (accepting) confirming = false;
      ready.disabled = confirming || current.attending;
      if (confirming || (changed && !retry)) saveLook();
    }
  }
  error.onclick = () => {
    retry = 0;
    saveLook();
  };
  get(".dressing").onchange = (e) => {
    if (!Object.hasOwn(look, e.target.name)) return;
    if (e.isTrusted)
      globalThis.farmUsage?.feature(
        { fleece: "fleeceColor", accent: "outfitColor", outfit: "guestFit" }[
          e.target.name
        ],
      );
    look[e.target.name] = Number(e.target.value);
    showLook(mine, sheep.get(current.me), true);
    changed = true;
    retry = 0;
    remember();
    clearTimeout(dressTick);
    dressTick = setTimeout(saveLook, 130);
  };
  ready.onclick = () => {
    if (current.attending || confirming) return;
    audio.resume();
    confirming = true;
    ready.disabled = true;
    remember();
    saveLook();
  };
  panel.onclose = () => {
    release();
    controller.abort();
    cancelAnimationFrame(frame);
    clearTimeout(walkTick);
    clearTimeout(dressTick);
    if (!sending && queued) sendMove();
    if (changed && !(current.stage === 4 && current.attending)) saveLook();
    greenRoom = null;
    panel.remove();
  };
  greenRoom = { sync, close: () => panel.close() };
  sync(info);
  panel.showModal();
}
