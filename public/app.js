const main = $("main"),
  dialog = $("dialog"),
  btn = (label, fn, k = "", cl = "btn") =>
    `<button class="${cl}" onclick="${fn}">${k ? icon(k) : ""}${label}</button>`,
  round = (k, fn, t) =>
    `<button title="${t}" aria-label="${t}" class="round" onclick="${fn}">${icon(k)}</button>`,
  esc = (t) =>
    String(t)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
let s = fresh(),
  me = 0,
  id,
  token,
  timer,
  nameLocal = localStorage.nameLocal || freshSuggestion("name"),
  screen = 0,
  drag,
  vol = prefs.vol ?? 0.85,
  muted = prefs.muted || false,
  busy = false;
function toast(t) {
  clearTimeout(timer);
  if (dialog.open) {
    let info = dialog.querySelector(".feedback");
    if (!info) {
      info = document.createElement("p");
      info.className = "feedback";
      info.setAttribute("role", "status");
      dialog.append(info);
    }
    info.textContent = t;
    timer = setTimeout(() => info.remove(), 3200);
    return;
  }
  $("output").textContent = t;
  timer = setTimeout(() => ($("output").textContent = ""), 2400);
}
function modal(t, b) {
  releaseMidiNotes();
  dialog.innerHTML =
    btn("", "dialog.close()", "X", "close") + "<h2>" + t + "</h2>" + b;
  dialog.querySelector(".close").ariaLabel = tr("Close", "Đóng");
  dialog.showModal();
}
function controls() {
  $("nav").innerHTML =
    (screen
      ? round("House", "home()", tr("Lobby", "Về sảnh")) +
        round("Settings", "settings()", tr("Settings", "Cài đặt"))
      : "") +
    round(muted ? "VolumeX" : "Volume2", "sound()", tr("Sound", "Âm thanh")) +
    round("CircleHelp", "help()", tr("How to play", "Cách chơi"));
  $("aside").innerHTML = screen
    ? ""
    : round("Settings", "settings()", tr("Settings", "Cài đặt")) +
      round("UserRound", "profile()", tr("Profile", "Hồ sơ"));
}
function sound() {
  muted = !muted;
  volume();
  controls();
  if (!muted && screen !== 4) chord(0);
}
function profile() {
  modal(
    tr("Profile", "Hồ sơ"),
    randomField(
      tr("Your name", "Tên của bạn"),
      "profileName",
      nameLocal,
      18,
      "name",
    ) +
      "<p>" +
      btn(
        tr("Save", "Lưu"),
        "localStorage.nameLocal=nameLocal=dialog.querySelector('input').value.trim()||freshSuggestion('name');dialog.close()",
        "Check",
        "btn primary",
      ) +
      "</p>",
  );
}
function help() {
  modal(
    tr("How to play", "Cách chơi"),
    tr(
      "<p>Play solo or send a Duo room code to a friend.</p><p>Hold a sheep to hear its chord. Each accessory shape has a picking style. Tap a colour above the pen to highlight a chord family. Tap it again to see the whole flock. Choose 2–4 sheep, or 1–2 each in Duo. Drag into the right pen, then drag your sheep there to change the chord order. Tap to return one.</p><p>Pin your lyrics to the wall. Try the bass sheep freely. Tap Record to save your gestures. Make a record, then try different mixes at the concert. Tap a reaction to cheer on the sheep. Open the share icon to see the album and invite listeners.</p><p>In Duo, the sheep your partner is playing turn grey and show their name.</p>",
      "<p>Chơi Solo hoặc tạo phòng Duo rồi gửi mã cho bạn.</p><p>Giữ cừu để nghe hợp âm. Kiểu phụ kiện cho biết cách gảy. Chạm vào một màu phía trên chuồng để làm nổi bật nhóm hợp âm. Chạm lại để xem cả đàn. Kéo cừu sang chuồng phải. Chọn 2–4 con khi chơi Solo, mỗi người 1–2 con khi chơi Duo, rồi kéo các con trong chuồng phải để đổi thứ tự. Chạm để trả cừu về.</p><p>Lấy giấy, viết lời và dán lên tường. Thử bass thoải mái, bấm Thu bass để ghi các nốt tiếp theo. Tạo đĩa rồi thử các kiểu phối khác nhau tại buổi diễn. Chạm biểu tượng cảm xúc để cổ vũ. Mở nút chia sẻ để xem album và mời bạn nghe.</p><p>Trong Duo, cừu mà người kia đang chơi sẽ chuyển xám và hiện tên họ.</p>",
    ),
  );
}
function home() {
  if (demoConcert || guestId) {
    leave();
    return;
  }
  modal(
    tr("Back to lobby?", "Về sảnh?"),
    tr(
      "<p>Your progress will be saved on this device.</p>",
      "<p>Tiến trình sẽ được lưu trên thiết bị này.</p>",
    ) + btn(tr("Lobby", "Về sảnh"), "leave()", "House"),
  );
}
function lobby(mode = false) {
  if (mode) return newSong();
  controls();
  let note =
    path("M12 66V15L65 3V52", "none", "#354f63", 8) +
    path("M12 15L65 3V20L12 32Z", "#354f63") +
    dot(2, 66, 14, "#354f63", 11) +
    dot(55, 52, 14, "#354f63", 11);
  main.innerHTML =
    '<div class="logo">' +
    svg(90, 90, group(14, 6, 0.94, note)) +
    wordmark() +
    svg(
      90,
      90,
      path("M27 67V13q0 13 30 14v12Q33 38 27 29Z", red, red, 7) +
        dot(17, 69, 15, red, 12),
    ) +
    '</div><div class="menu">' +
    (btn(
      tr("Create game", "Tạo trò chơi"),
      "lobby(true)",
      "Plus",
      "btn primary",
    ) +
      `<form class="join" onsubmit="event.preventDefault();joinFromLobby()"><input aria-label="${tr("Room code", "Mã phòng")}" maxlength="512" placeholder="${tr("Room code", "Mã phòng")}" autocomplete="off"><button>${tr("Join", "Tham gia")} ${icon("ArrowRight")}</button></form>`) +
    (!mode && saves().length
      ? btn(tr("Continue", "Chơi tiếp"), "chooseSave()", "Play", "back resume")
      : "") +
    "</div>";
}
async function api(a, x, code = id) {
  let r = await fetch("/api", {
    method: "POST",
    signal: AbortSignal.timeout(
      a === "song" ? 39500 : a === "hint" ? 15000 : 10000,
    ),
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ a, x, id: code, token, name: nameLocal }),
  });
  return r.json();
}
function invite() {
  modal(
    tr("Duo invite code", "Mã mời Duo"),
    `<div class="invite"><div class="roomQR"></div><div>${s.names.map(esc).join("<br>")}<p>${btn(id, "copyCode(this)", "Copy")}</p></div></div>` +
      (s.names.length < 2
        ? loadingInline(tr("Waiting for a friend…", "Đang chờ bạn vào phòng…"))
        : me
          ? loadingInline(tr("Waiting for the host…", "Đang chờ chủ phòng…"))
          : btn(tr("Play", "Chơi"), "act('start')", "Play", "btn primary")),
  );
  sharedRoomLink();
  dialog.querySelector(".close").onclick = () => leave();
  dialog.oncancel = (e) => {
    if (!s.stage) e.preventDefault();
  };
}
async function copyCode(el) {
  try {
    await navigator.clipboard.writeText(id);
    el.textContent = tr("Copied", "Đã chép");
  } catch {
    el.textContent = id;
    let rg = document.createRange();
    rg.selectNodeContents(el);
    getSelection().removeAllRanges();
    getSelection().addRange(rg);
  }
}
async function poll() {
  await act("poll");
  if (screen !== 4 && !roomGone) setTimeout(poll, 500);
}
function solo() {
  if (busy) return;
  s.names = [nameLocal];
  s.stage = 1;
  beginSave();
  start();
}
function start() {
  dialog.close();
  document.body.classList.add("go");
  chord(0);
  setTimeout(() => chord(7), 450);
  setTimeout(() => {
    document.body.classList.remove("go");
    render();
  }, 1450);
}
// Keep quick sweeps in order on slow Duo connections, including a final Next tap.
let bassWrites = Promise.resolve();
function act(a, x) {
  if (id && screen === 3 && a !== "poll") {
    bassWrites = bassWrites.then(() => sendAction(a, x));
    return bassWrites;
  }
  return sendAction(a, x);
}
async function sendAction(a, x) {
  if (!id) {
    if (a === "previous") {
      stopConcert();
      stopConcert = () => {};
      songPlan = undefined;
      playhead = 0;
      mixChoice = undefined;
      delete s.shared;
      album = null;
      heard = false;
      reactionCounts = {};
    }
    change(s, 0, a, x);
    saveProgress();
    render();
    return;
  }
  const done =
    a === "poll"
      ? () => {}
      : busySheep(tr("Syncing Duo…", "Đang đồng bộ Duo…"), 300);
  try {
    const r = await api(a, x);
    if (r.error) {
      if (
        a === "poll" &&
        ["Không tìm thấy phòng", "Phiên đã hết hạn"].includes(r.error)
      ) {
        roomGone = true;
        showExpired();
        return;
      }
      toast(roomError(r.error));
      return;
    }
    if (r.s.v <= s.v) return;
    let old = s;
    s = r.s;
    saveProgress();
    if (!s.stage) invite();
    else if (!old.stage) start();
    else if (screen) render();
  } catch {
    toast(tr("Lost connection to the room", "Đang mất kết nối phòng"));
  } finally {
    done();
  }
}
function headings() {
  const titles = [
      "",
      tr("Choose your chords", "Chọn hợp âm"),
      tr("Write your lyrics", "Viết lời"),
      tr("Play bass", "Chơi bass"),
      tr("Your record", "Đĩa nhạc"),
    ],
    tips = [
      "",
      tr(
        "Drag 2–4 sheep to the right. Drag again to reorder.",
        "Kéo 2–4 cừu sang phải. Kéo lại để đổi thứ tự.",
      ),
      tr(
        "Tap a note to edit it or drag it to the bin",
        "Chạm vào giấy để sửa, kéo vào thùng để bỏ",
      ),
      tr(
        "Hold and slide across sheep. Drag up or down to bend pitch. Tap Record to save.",
        "Giữ và lướt qua cừu. Kéo lên xuống để đổi cao độ. Bấm Thu bass để ghi.",
      ),
      "",
    ];
  if (id)
    tips[1] = tr(
      "Pick 1–2 sheep each. Drag to reorder.",
      "Mỗi người chọn 1–2 cừu. Kéo để đổi thứ tự.",
    );
  return { titles, tips };
}
function stageProgress(current) {
  const labels = tr(
    ["Chords", "Lyrics", "Bass", "Concert"],
    ["Hợp âm", "Viết lời", "Bass", "Biểu diễn"],
  );
  const stage = tr("Stage", "Chặng");
  return `<ol class="progress" aria-label="${tr("Song creation progress", "Tiến trình sáng tác")}">${labels
    .map((name, i) => {
      const n = i + 1,
        done = n < current;
      const summary =
        stage +
        " " +
        n +
        "/4 · " +
        name +
        (done ? tr(" · Completed", " · Hoàn thành") : "");
      return `<li ${n === current ? 'aria-current="step"' : ""} class="${done ? "passed" : ""}" aria-label="${summary}" title="${summary}"><span><b aria-hidden="true">${done ? icon("Check") : n}</b><strong>${name}</strong></span></li>`;
    })
    .join("")}</ol>`;
}
function render() {
  const { titles, tips } = headings();
  if (drag) {
    if (screen === 1 && s.stage === 1) {
      pen();
      if ($(".partnerStatus")) updatePartner();
    }
    return;
  }
  if (screen !== s.stage) {
    releaseMidiNotes();
    if (screen === 3) stopStudio();
    if (screen === 2) {
      editing = false;
      draft = null;
    }
    stopProgression();
    screen = s.stage;
    trackStage();
    document.body.dataset.stage = screen;
    controls();
    main.innerHTML = `${screen === 2 ? insideBarn() : screen === 3 ? bassMeadow() : ""}${stageProgress(screen)}<header><h1>${titles[screen]}</h1><div>${tips[screen]}</div></header><section></section><footer></footer>`;
    startTogether(screen);
    if (screen === 4) return finalSong();
    if (id)
      main.insertAdjacentHTML("beforeend", '<div class="partnerStatus"></div>');
    if (!id && screen > 1)
      main.insertAdjacentHTML(
        "beforeend",
        `<button class="prevStage" onclick="act('previous')" title="${tr("Previous stage", "Chặng trước")}" aria-label="${tr("Previous stage", "Chặng trước")}">${icon("ArrowLeft")}</button>`,
      );
  }
  if ($(".partnerStatus")) updatePartner();
  if (screen === 1) pen();
  if (screen === 2) wall();
  if (screen === 3) bassStage();
  showNoteNames();
  if (screen >= 1 && screen <= 3) {
    const waiting = s.ready.includes(me);
    const label = [
      null,
      tr("Write lyrics", "Viết lời"),
      tr("Play bass", "Chơi bass"),
      tr("Make record", "Tạo đĩa"),
    ][screen];
    const mine = s.picks.filter((t) => t.p === me).length;
    const count =
      screen === 1 && id
        ? '<span class="myCount">' +
          tr("Yours", "Của bạn") +
          " · " +
          mine +
          "/2</span>"
        : "";
    $("footer").innerHTML = waiting
      ? btn(tr("Waiting · Cancel", "Đang chờ · Huỷ"), "act('unready')", "Undo2")
      : studioButtons() +
        count +
        '<button class="btn primary" ' +
        (canAdvance(s) ? "" : "disabled") +
        " onclick=\"act('next')\">" +
        label +
        icon("ArrowRight") +
        "</button>";
  }
}
let herd = [],
  lastTick = 0,
  walking = false;
function chordKey() {
  const key = document.createElement("div");
  key.className = "chordKey";
  key.setAttribute("role", "group");
  key.setAttribute(
    "aria-label",
    tr("Highlight by accessory colour", "Làm nổi bật theo màu phụ kiện"),
  );
  for (const family of chordFamilies) {
    const button = document.createElement("button");
    button.type = "button";
    button.style.setProperty("--swatch", family.color);
    button.dataset.family = family.key;
    button.setAttribute("aria-pressed", "false");
    button.title = chords
      .filter((_, i) => chordFamily(i) === family)
      .join(" · ");
    button.textContent = tr(...family.label);
    button.onclick = () => {
      const active = button.getAttribute("aria-pressed") !== "true";
      for (const btn of key.children)
        btn.setAttribute("aria-pressed", active && btn === button);
      shareAction("chords", chordFamilies.indexOf(family));
      highlightFamily();
    };
    key.append(button);
  }
  $("header").append(key);
}
function highlightFamily() {
  const selected = $('.chordKey [aria-pressed="true"]')?.dataset.family;
  for (const { el } of herd)
    if (el)
      el.classList.toggle(
        "mutedFamily",
        !!selected && selected !== el.dataset.family,
      );
}
function pen() {
  if (!$(".pen")) {
    $("section").innerHTML =
      '<div class="pasture"><div class="pen"></div></div><div class="target"></div>';
    chordKey();
    installFence($(".pasture"));
    herd = Array.from({ length: 24 }, (_, i) => ({
      i,
      delay: Math.random() * 1.4,
      angle: Math.random() * Math.PI * 2,
      speed: 0.22 + Math.random() * 0.22,
    }));
  }
  const area = $(".pen");
  for (const item of herd) {
    const { i } = item;
    if (s.picks.some((t) => t.x === i)) {
      item.el?.remove();
      item.el = null;
      continue;
    }
    if (item.el) continue;
    item.w = undefined;
    const el = (item.el = document.createElement("button"));
    el.dataset.family = chordFamily(i).key;
    el.dataset.sheep = i;
    el.setAttribute(
      "aria-label",
      [
        chords[i],
        tr(...chordFamily(i).label),
        styleName(i),
        tr(...coatFor(i).label),
      ].join(" · "),
    );
    el.innerHTML = dressed(i);
    el.onpointerdown = (e) => lift(e, i);
    el.onclick = (e) => {
      if (!e.detail) selectSheep(i);
    };
    area.append(el);
  }
  highlightFamily();
  showPicks();
  if (!walking) {
    walking = true;
    requestAnimationFrame(wander);
  }
}
function wander(now) {
  if (screen !== 1) {
    walking = false;
    return;
  }
  requestAnimationFrame(wander);
  const dt = Math.min(0.07, (now - lastTick) / 1000);
  if (dt < 0.032) return;
  lastTick = now;
  const area = $(".pen"),
    w = area.clientWidth,
    h = area.clientHeight;
  const cols = w > h ? 6 : 4,
    rows = 24 / cols;
  const size = Math.min(w / cols, (h / rows) * 1.1) * 0.94;
  const active = herd.filter((t) => t.el);
  const freeze = prefs.still || dialog.open;
  for (const t of active) {
    if (t.w !== w || t.h !== h) {
      t.w = w;
      t.h = h;
      t.x = (((t.i % cols) + 0.5) * w) / cols;
      t.y = ((Math.floor(t.i / cols) + 0.5) * h) / rows;
      t.el.style.width = size + "px";
      t.el.style.height = size * 0.9 + "px";
      t.el.style.left = t.x - size / 2 + "px";
      t.el.style.top = t.y - size * 0.45 + "px";
    }
    t.paused =
      freeze ||
      t.el.matches(".carried,.landing,.peerHeld,.midiHeld") ||
      (!drag &&
        now > (t.walkUntil || 0) &&
        t.el.matches(":hover,:focus-visible"));
  }
  for (const t of active) {
    if (t.paused) continue;
    t.delay -= dt;
    if (t.delay < 0) {
      t.angle += (Math.random() - 0.5) * 3.6;
      t.delay = 1 + Math.random() * 2.4;
      t.rest = Math.random() < 0.26;
    }
    let vx = t.rest ? 0 : Math.cos(t.angle) * t.speed,
      vy = t.rest ? 0 : Math.sin(t.angle) * t.speed;
    for (const b of active) {
      if (t === b || b.el.matches(".carried,.peerHeld")) continue;
      const dx = (t.x - b.x) / size,
        dy = (t.y - b.y) / (0.84 * size),
        dist = Math.hypot(dx, dy) || 0.001;
      if (dist < 1) {
        const repel = ((1 - dist) * 5) / dist;
        vx += dx * repel;
        vy += dy * repel;
      }
    }
    t.x += dt * size * vx;
    t.y += dt * size * vy;
    if (t.x < size * 0.5 || t.x > w - size * 0.5) t.angle = Math.PI - t.angle;
    if (t.y < size * 0.45 || t.y > h - size * 0.45) t.angle = -t.angle;
    t.x = Math.max(size * 0.5, Math.min(w - size * 0.5, t.x));
    t.y = Math.max(size * 0.45, Math.min(h - size * 0.45, t.y));
    t.el.style.left = t.x - size / 2 + "px";
    t.el.style.top = t.y - size * 0.45 + "px";
    if (Math.abs(vx) > 0.1)
      t.el.firstChild.style.scale = vx < 0 ? "-1 1" : "1 1";
    t.el.firstChild.style.rotate = t.rest
      ? "0deg"
      : Math.sin(now * 0.012 + t.i) * 2.3 + "deg";
  }
}
function moveItem(e, target, end) {
  if (drag || e.button !== 0) return;
  e.preventDefault();
  let el = e.currentTarget,
    box = el.getBoundingClientRect(),
    ghost = el.cloneNode(true),
    zone = $(target);
  drag = ghost;
  el.style.opacity = 0;
  ghost.removeAttribute("style");
  ghost.classList.add("ghost");
  document.body.append(ghost);
  ghost.style.width = box.width + "px";
  ghost.style.height = box.height + "px";
  let hit = false,
    moved = false;
  function move(ev) {
    if (ev.pointerId !== e.pointerId) return;
    let x = ev.clientX,
      y = ev.clientY,
      b = zone.getBoundingClientRect();
    moved ||= Math.hypot(x - e.clientX, y - e.clientY) > 9;
    ghost.style.left = x + "px";
    ghost.style.top = y + "px";
    hit =
      x > b.left - 12 &&
      x < b.right + 12 &&
      y > b.top - 12 &&
      y < b.bottom + 12;
    zone.classList.toggle("hit", hit);
  }
  move(e);
  window.onpointermove = move;
  function cancel() {
    window.onpointercancel?.({
      pointerId: e.pointerId,
      clientX: 0,
      clientY: 0,
      type: "pointercancel",
    });
  }
  window.addEventListener("blur", cancel);
  window.onpointerup = window.onpointercancel = (ev) => {
    if (ev.pointerId !== e.pointerId) return;
    window.removeEventListener("blur", cancel);
    move(ev);
    ghost.remove();
    drag = null;
    el.style.opacity = "";
    zone.classList.remove("hit");
    window.onpointerup = window.onpointermove = window.onpointercancel = null;
    end(hit && ev.type === "pointerup", moved || ev.type !== "pointerup");
  };
}
// One pointer can play a whole phrase. Capture on the pad so the first sheep
// doesn't own the gesture. Each voice still has its own bend and release.
const bassGestures = new Map();
function cancelBassGestures() {
  for (const gesture of [...bassGestures.values()]) gesture.end(false);
}
function soundString(el, startY) {
  if (isReplaying) stopTake();
  const i = Number(el.dataset.string);
  const pic = el.querySelector(".bassSheep"),
    box = pic.getBoundingClientRect();
  const unit = Math.min(box.width / 124, box.height / 100);
  const range = Math.max(70, Math.min(210, unit * 88));
  const ceiling = Math.min(
    1,
    Math.max(
      0.22,
      (box.top - $("header").getBoundingClientRect().bottom - 8) / (unit * 64),
    ),
  );
  cancelAnimationFrame(pic.returnFrame);
  const voice = playBass(i),
    start = performance.now();
  const take = recording ? recordSession : null;
  const points = [[0, 0]];
  let bend = 0;
  el.classList.add("active");
  playerTag(el, me);
  sendString(i, 0);
  noteTrail(i);
  poseSheep(pic, 0, true);
  return {
    el,
    move(y) {
      const value = Math.max(-1, Math.min(1, (startY - y) / range));
      if (value === bend) return;
      bend = value;
      sendString(i, bend);
      voice.tune(bend, audio.currentTime);
      poseSheep(pic, bend > 0 ? bend * ceiling : bend, true);
      const time = performance.now() - start;
      if (points.length > 1 && time - points.at(-1)[0] < 16) points.pop();
      points.push([time, bend]);
      if (points.length > 1024) points.splice(1, 1);
    },
    release(keep) {
      voice.release(audio.currentTime);
      el.classList.remove("active");
      el.querySelector(".playerTag:not(.isFriend)")?.remove();
      sendString(i, null);
      const released = performance.now();
      const lastPose = bend > 0 ? bend * ceiling : bend;
      function settle() {
        const t =
          prefs.still || !lastPose
            ? 1
            : Math.min(1, (performance.now() - released) / 190);
        poseSheep(pic, lastPose * (1 - t) ** 3, false);
        if (t < 1 && pic.isConnected)
          pic.returnFrame = requestAnimationFrame(settle);
      }
      settle();
      if (!keep || screen !== 3 || !recording || take !== recordSession) return;
      const elapsed = Math.max(1, released - start);
      points.push([elapsed, bend]);
      let j = 0;
      const curve = Array.from({ length: 24 }, (_, k) => {
        const time = (elapsed * k) / 23;
        while (j < points.length - 2 && points[j + 1][0] < time) j++;
        const [a, from] = points[j],
          [b, to] = points[j + 1];
        return Math.round(
          100 * (from + ((to - from) * (time - a)) / Math.max(0.001, b - a)),
        );
      });
      act("bass", {
        x: i,
        curve,
        ms: Math.max(105, Math.min(6000, Math.round(elapsed))),
      });
    },
  };
}
function beginBassGesture(e) {
  if (
    screen !== 3 ||
    e.button !== 0 ||
    dialog.open ||
    bassGestures.has(e.pointerId)
  )
    return;
  const pad = $(".strings");
  const direct = e.target.closest(".strings button");
  if (
    !pad ||
    (!direct &&
      e.target.closest("button,input,.studio,.progress,.partnerStatus"))
  )
    return;
  e.preventDefault();
  const buttons = [...pad.querySelectorAll("button")];
  const regions = buttons.map((el) => {
    const r = el.getBoundingClientRect(),
      pic = el.querySelector("svg").getBoundingClientRect();
    const margin = Math.max(0, (r.width - pic.height * 1.24) / 2 - 8);
    return {
      el,
      left: r.left + margin,
      right: r.right - margin,
      top: r.top,
      bottom: r.bottom,
    };
  });
  let x = e.clientX,
    y = e.clientY,
    voice;
  const pointer = e.pointerId;
  function play(el, py) {
    if (voice?.el === el) return;
    voice?.release(true);
    voice =
      el && !el.matches(".active,.peerPlaying,.midiHeld")
        ? soundString(el, py)
        : null;
  }
  function follow(px, py) {
    // Sample the path between browser events too: a fast flick can cross
    // more than one string in a single frame.
    const dx = px - x,
      dy = py - y;
    const count = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 10));
    for (let k = 1; k <= count; k++) {
      const sx = x + (dx * k) / count,
        sy = y + (dy * k) / count;
      const hit = regions.find(
        (r) => sx >= r.left && sx <= r.right && sy >= r.top && sy <= r.bottom,
      );
      if (hit) play(hit.el, sy);
      else if (voice) {
        // Dragging straight up or down should keep bending the held note.
        const lane = regions[Number(voice.el.dataset.string)];
        if (sx < lane.left - 4 || sx > lane.right + 4) play(null, sy);
      }
    }
    voice?.move(py);
    x = px;
    y = py;
  }
  function end(keep) {
    if (!bassGestures.delete(pointer)) return;
    if (pad.hasPointerCapture(pointer)) pad.releasePointerCapture(pointer);
    voice?.release(keep);
    voice = null;
  }
  const gesture = { end, follow };
  bassGestures.set(pointer, gesture);
  pad.setPointerCapture(pointer);
  if (direct) play(direct, y);
  else follow(x, y);
}
main.addEventListener("pointerdown", beginBassGesture);
main.addEventListener("pointermove", (e) => {
  const g = bassGestures.get(e.pointerId);
  if (!g) return;
  if (e.pointerType === "mouse" && !(e.buttons & 1)) return g.end(false);
  const events = e.getCoalescedEvents?.() || [];
  for (const ev of events) g.follow(ev.clientX, ev.clientY);
  g.follow(e.clientX, e.clientY);
});
main.addEventListener("pointerup", (e) => {
  const g = bassGestures.get(e.pointerId);
  if (!g) return;
  g.follow(e.clientX, e.clientY);
  g.end(true);
});
for (const event of ["pointercancel", "lostpointercapture"])
  main.addEventListener(event, (e) =>
    bassGestures.get(e.pointerId)?.end(false),
  );
window.addEventListener("blur", cancelBassGestures);
window.addEventListener("resize", cancelBassGestures);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) cancelBassGestures();
});

lobby();
let code = new URLSearchParams(location.search).get("room");
const demoConcert =
  !code && new URLSearchParams(location.search).has("concert");
bootDone();
if (guestId) loadShared(guestId);
else if (code !== null) invitePrompt(parseInvite(location.href));
else if (
  location.origin === publicFarmOrigin &&
  location.hash.startsWith("#new-duo?")
)
  openDuoHandoff();
else if (demoConcert) {
  s.stage = 4;
  s.names = [nameLocal];
  s.picks = [0, 19, 21, 23].map((x) => ({ p: 0, x }));
  s.notes = [
    {
      id: 0,
      text: tr(
        "Under the clover moon\nThe stars are tapping on the roof\nSing along and swing with me\nTill the sun comes through",
        "Dưới trăng trên đồi cỏ\nTừng vì sao gõ nhịp trên mái nhà\nCùng mình ngân nga nhé\nHát đến khi bình minh ghé qua",
      ),
    },
  ];
  s.bass = [0, 2, 1, 3, 1, 0, 2, 3].map((x, j) => ({
    p: 0,
    x,
    ms: 560,
    curve: Array.from({ length: 24 }, (_, k) =>
      Math.round(Math.sin((k / 23) * Math.PI) * (j % 3 === 0 ? -58 : 64)),
    ),
  }));
  songPlan = null;
  render();
} else if (
  !new URLSearchParams(location.search).has("backend") &&
  sessionStorage.activeSong
)
  resumeGame(sessionStorage.activeSong);
volume();

function roomError(t) {
  return lang === "vi"
    ? t
    : {
        "Không tìm thấy phòng": "Room not found",
        "Phòng đã đủ người": "Room is full",
        "Phiên đã hết hạn": "Session expired",
      }[t] || "Connection error";
}
function englishHint() {
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  return (
    pick([
      "A little cloud",
      "The morning sun",
      "A paper moon",
      "A sleepy lamb",
    ]) +
    " " +
    pick([
      "drifts across the hill",
      "follows me home",
      "dances through the rain",
    ]) +
    "\n" +
    pick([
      "I hear your song in every breeze",
      "The wind remembers every name",
      "We leave our footprints in the clover",
    ])
  );
}

dialog.addEventListener("close", () => stopPreview());
if (new URLSearchParams(location.search).has("sounds") && !code) {
  history.replaceState(null, "", location.pathname);
  settings();
}
