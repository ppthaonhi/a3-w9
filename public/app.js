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
  nameLocal = freshSuggestion("name"),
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
  dialog.classList.remove("scanMode");
  dialog.innerHTML =
    btn("", "dialog.close()", "X", "close") + "<h2>" + t + "</h2>" + b;
  dialog.querySelector(".close").ariaLabel = tr("Close", "Đóng");
  dialog.showModal();
}
function controls() {
  $("nav").innerHTML =
    (screen ? round("House", "home()", tr("Lobby", "Về sảnh")) : "") +
    round("Settings", "settings()", tr("Settings", "Cài đặt")) +
    round(muted ? "VolumeX" : "Volume2", "sound()", tr("Sound", "Âm thanh")) +
    round("CircleHelp", "help()", tr("How to play", "Cách chơi")) +
    audienceNav();
  refreshSeats();
}
function sound() {
  audio.resume();
  muted = !muted;
  volume();
  controls();
  if (!muted && screen !== 4) chord(0);
}
function help() {
  modal(
    tr("How to play", "Cách chơi"),
    tr(
      "<p>Play solo or send a Duo room code to a friend. Tap the top-right guest code at any stage to share the QR or link. Guests can also enter the six characters in the lobby. In the waiting room, dress your sheep and tap the grass or use the arrow keys to walk. Guests who tap Ready join the concert after Stage 3.</p><p>Hold a sheep to hear its chord. Choose a guitar technique on the bottom bar. Tap a colour above the pen to highlight a chord family. Tap it again to see the whole flock. Choose 2–4 sheep in total. Each Duo player can pick up to two. Drag into the right pen, then drag your sheep there to change the chord order. Tap to return one.</p><p>Tap BPM to change the tempo. Tap Play to hear your chords or follow the pinned lyrics. Use Loop to practise bass over the guitar. Tap the book to save drafts. Pin at least one verse to the wall. Try the bass sheep freely. Play a bass string to unlock Ready. Tap Record in Solo. In Duo, both players tap Ready to record. Either player can stop the take for both. Make a record, then try different mixes at the concert. Use Setlist next to the play bar to queue saved songs and change their order. Send hearts and roses from the stage to your audience. Open the share icon to see the album and invite listeners.</p><p>Both players confirm before each stage. A coral tag shows which sheep your partner is playing. Only the author can edit a signed verse.</p>",
      "<p>Chơi Solo hoặc tạo phòng Duo rồi gửi mã cho bạn. Chạm mã khách ở góc trên bên phải để gửi QR hoặc link ở mọi chặng. Khách cũng có thể nhập 6 ký tự ở sảnh. Trong phòng chờ, thay đồ cho cừu rồi chạm vào cỏ hoặc dùng phím mũi tên để đi lại. Khách bấm Sẵn sàng sẽ vào buổi diễn sau chặng 3. Cả hai cần xác nhận để bắt đầu và qua từng chặng. Chỉ người ký tên trên giấy mới có thể sửa hoặc bỏ tờ giấy đó.</p><p>Giữ cừu để nghe hợp âm. Chọn kỹ thuật đàn ở thanh dưới. Chạm vào một màu phía trên chuồng để làm nổi bật nhóm hợp âm. Chạm lại để xem cả đàn. Kéo cừu sang chuồng phải. Chọn tổng cộng 2–4 con. Trong Duo, mỗi người chọn tối đa 2 con. Kéo cừu trong chuồng phải để đổi thứ tự. Chạm để trả cừu về.</p><p>Chạm BPM để chỉnh tốc độ. Bấm Phát để nghe hợp âm hoặc dò theo lời đã dán. Bật Lặp để tập bass cùng guitar. Bấm cuốn sách để lưu bản nháp. Dán ít nhất một đoạn lời lên tường. Chơi thử tuỳ thích. Thử một dây bass để bật nút Sẵn sàng qua chặng. Trong Solo, bấm Thu bass. Trong Duo, cả hai phải bấm Sẵn sàng để thu. Một người bấm Dừng thu sẽ dừng cho cả hai. Tạo đĩa rồi thử các kiểu phối khác nhau tại buổi diễn. Mở Danh sách phát cạnh thanh nhạc để thêm bài đã lưu và đổi thứ tự phát. Gửi tim và hoa từ sân khấu đến khán giả. Mở nút chia sẻ để xem album và mời bạn nghe.</p><p>Trong Duo, thẻ tên màu hồng cho biết bạn chơi cùng đang cầm con nào.</p>",
    ),
  );
}
function home() {
  if (demoConcert || guestId || spectator) {
    leave();
    return;
  }
  modal(
    tr("Back to lobby?", "Về sảnh?"),
    (liveBand()
      ? tr(
          "<p>This ends the live concert for everyone. Your song will stay saved on this device.</p>",
          "<p>Buổi diễn sẽ kết thúc với tất cả mọi người. Bài hát vẫn được lưu trên máy này.</p>",
        )
      : tr(
          "<p>Your progress will be saved on this device.</p>",
          "<p>Tiến trình sẽ được lưu trên thiết bị này.</p>",
        )) +
      (id && !roomGone
        ? `<p>${tr("Rejoin here with Continue. On a new device, enter this Duo code and ask your partner to approve.", "Trên máy này, chọn Chơi tiếp. Nếu đổi máy, nhập mã Duo dưới đây rồi nhờ bạn cùng chơi xác nhận.")}</p><p>${btn("Duo · " + esc(id), "copyCode(this)", "Copy")}</p>`
        : "") +
      btn(tr("Lobby", "Về sảnh"), "leave()", "House") +
      playerFeedback.link(true),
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
  musicalLogo($(".wordmark"));
  if (s.showKey && !slot) mountLobbyInvite();
}
async function api(a, x, code = id) {
  let r = await fetch(farmHost.service + "/api", {
    method: "POST",
    keepalive: ["recordStop", "away", "moveCancel"].includes(a),
    signal: AbortSignal.timeout(
      a === "song" ? 15000 : a === "hint" ? 22500 : 10000,
    ),
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      a,
      x,
      id: code,
      token,
      name: nameLocal,
      roomKey:
        token && !s.stage && a !== "join" ? s.roomKey || s.invite : undefined,
    }),
  });
  return r.json();
}
function invite() {
  syncWire();
  const waiting = s.ready.includes(me);
  const rollLabel = tr("Generate new room code", "Tạo mã phòng mới");
  const roll =
    me === 0
      ? `<button type="button" class="roll rollInvite" aria-label="${rollLabel}" title="${rollLabel}" onclick="renewInvite(this)">${icon("Dices")}</button>`
      : "";
  const names = s.names
    .map(
      (name, i) =>
        `<div class="duoMember" data-ready="${s.ready.includes(i)}">${icon(s.ready.includes(i) ? "Check" : "UserRound")}<span>${esc(name)}</span>${me === i ? `<small>${tr("You", "Bạn")}</small>` : ""}</div>`,
    )
    .join("");
  modal(
    `Duo · ${esc(s.title || tr("Your song", "Bài hát của bạn"))}`,
    `<div class="duoTickets"><div class="invite"><button type="button" class="zoomCode"><span class="roomQR"></span><span class="qrCaption"></span></button><div class="pairInfo"><div class="partnerTitle">${icon("Users")}${tr("Duo partner", "Bạn chơi Duo")}</div>${names}<div class="codeRow" aria-live="polite">${btn(id, "copyCode(this)", "Copy")}${roll}</div></div></div><div class="concertSetup"></div>` +
      '<div class="readyGroup" aria-live="polite">' +
      (s.names.length < 2
        ? loadingInline(tr("Waiting for a friend…", "Đang chờ bạn vào phòng…"))
        : (waiting
            ? btn(
                tr("Waiting · Cancel", "Đang chờ · Huỷ"),
                "act('unready')",
                "Undo2",
              )
            : btn(
                tr("Ready", "Sẵn sàng"),
                "act('start')",
                "Play",
                "btn primary",
              )) +
          `<small>${tr("Both players must be ready", "Cả hai cùng bấm sẵn sàng")} · ${s.ready.length}/2</small>`) +
      "</div></div>",
  );
  sharedRoomLink();
  showGuestCount();
  dialog.querySelector(".close").onclick = () => leave();
  dialog.oncancel = (e) => {
    if (!s.stage) {
      e.preventDefault();
      if (dialog.classList.contains("scanMode")) $(".zoomCode").click();
    }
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
let pollTimer,
  polling = false,
  urgentPoll = false,
  pollAt = 0;
function nudgePoll() {
  if (!id || roomGone) return;
  if (polling) {
    urgentPoll = true;
    return;
  }
  clearTimeout(pollTimer);
  pollTimer = setTimeout(poll, Math.max(0, pollAt + 85 - performance.now()));
}
async function poll() {
  if (polling || !id || roomGone) return;
  clearTimeout(pollTimer);
  polling = true;
  pollAt = performance.now();
  try {
    await act("poll");
  } finally {
    polling = false;
    if (urgentPoll) {
      urgentPoll = false;
      nudgePoll();
    } else if (!roomGone)
      pollTimer = setTimeout(
        poll,
        s.stage === 4 ? 3100 : wireUp() ? 3600 : document.hidden ? 1100 : 320,
      );
  }
}
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) nudgePoll();
});
function solo() {
  if (busy) return;
  s.names = [nameLocal];
  s.stage = 1;
  s.v++;
  beginSave();
  start();
}
function start() {
  dialog.classList.remove("scanMode");
  dialog.oncancel = null;
  dialog.close();
  document.body.classList.add("go");
  chord(0);
  setTimeout(() => chord(7), 450);
  setTimeout(() => {
    document.body.classList.remove("go");
    render();
  }, 1450);
}
// Keep a confirmed game, and replay only this player's unsaved instrument
// actions over it. Drawing and audio do not block on the server round trip.
let confirmedRoom;
const pendingWrites = [];
const immediateActions = new Set([
  "replace",
  "guitar",
  "tempo",
  "place",
  "reorder",
  "return",
  "bass",
  "undo",
  "clearBass",
  "recordStop",
]);
function predictRoom() {
  const local = JSON.parse(JSON.stringify(confirmedRoom));
  for (const t of pendingWrites) {
    if (t.stage === local.stage && immediateActions.has(t.a))
      change(local, me, t.a, t.x);
  }
  local.v = confirmedRoom.v;
  s = local;
}
function presentRoom(old) {
  if (!s.stage) invite();
  else if (!old.stage) start();
  else if (screen) {
    render();
    if (s.stage === old.stage) announcePartnerEdits(old);
  }
}
async function readRoom() {
  if (pendingWrites.length) return;
  try {
    const concert = s.stage === 4;
    const r = await api(concert ? "presence" : "poll", {
      hidden: document.hidden,
    });
    if (r.error) {
      if (["Không tìm thấy phòng", "Phiên đã hết hạn"].includes(r.error)) {
        roomGone = true;
        showMoveRequest(null);
        stopWire();
        startTogether(4);
        if (concert && r.error === "Không tìm thấy phòng") return;
        venue.stopped = true;
        clearTimeout(venue.poll);
        if (concert) stopConcert();
        showExpired(r.error === "Phiên đã hết hạn");
      } else toast(roomError(r.error));
      return;
    }
    showMoveRequest(r.request);
    if (concert) {
      updateDuoKey(r.showKey);
      return;
    }
    if (pendingWrites.length || r.s.v <= s.v) return;
    updateDuoKey(r.s.showKey);
    const old = s;
    id = r.id;
    s = r.s;
    saveProgress();
    presentRoom(old);
  } catch {
    toast(tr("Lost connection to the room", "Đang mất kết nối phòng"));
  }
}
async function writeRoom() {
  while (pendingWrites.length) {
    const first = pendingWrites[0],
      old = confirmedRoom;
    let n = 1;
    if (first.a === "bass")
      while (n < 16 && pendingWrites[n]?.a === "bass") n++;
    const done = busySheep(
      tr("Syncing Duo…", "Đang đồng bộ Duo…"),
      immediateActions.has(first.a) ? 850 : 300,
    );
    try {
      const response =
        n === 1
          ? await api(first.a, first.x)
          : await api(
              "bassRun",
              pendingWrites.slice(0, n).map((t) => t.x),
            );
      if (response.error) toast(roomError(response.error));
      else {
        id = response.id;
        confirmedRoom = response.s;
        sendWire({ v: confirmedRoom.v });
        if (
          first.a === "place" &&
          confirmedRoom.picks.some((t) => t.x === first.x && t.p !== me)
        )
          toast(
            tr(
              "Your partner got this sheep first.",
              "Bạn cùng chơi đã chọn cừu này trước.",
            ),
          );
      }
    } catch {
      toast(tr("Lost connection to the room", "Đang mất kết nối phòng"));
      nudgePoll();
    } finally {
      done();
      const sent = pendingWrites.splice(0, n);
      s = confirmedRoom;
      saveProgress();
      if (pendingWrites.length) predictRoom();
      if (s.v !== old.v || immediateActions.has(first.a)) presentRoom(old);
      for (const t of sent) t.resolve();
    }
  }
}
function act(a, x) {
  const use = {
    place: "add",
    pick: "add",
    return: "remove",
    replace: "replace",
    reorder: "reorder",
    save: "pin",
    tempo: "tempo",
    guitar: "technique",
    bass: "bassNote",
  }[a];
  if (use) globalThis.farmUsage?.feature(use);
  if (a === "guitar") globalThis.farmUsage?.feature("guitar_" + x?.guitarStyle);
  if (
    ![1, 2].includes(screen) ||
    screen !== s.stage ||
    ![
      "pick",
      "replace",
      "place",
      "return",
      "reorder",
      "delete",
      "save",
      "restoreTake",
      "clearPart",
    ].includes(a)
  )
    return sendEdit(a, x);
  const before = editSnapshot();
  const historyStage = screen;
  const promise = sendEdit(a, x);
  const remember = () => {
    if (
      historyStage !== screen ||
      JSON.stringify(before) === JSON.stringify(editSnapshot())
    )
      return;
    editHistory.push(before);
    if (editHistory.length > 40) editHistory.shift();
    updateEditButtons();
  };
  if (!id || immediateActions.has(a)) remember();
  else promise.then(remember);
  return promise;
}
function sendEdit(a, x) {
  if (!id) return soloAction(a, x);
  if (a === "poll") return readRoom();
  if (a === "bass") {
    if (!recording || s.recordReady?.length !== 2) return;
    x = { note: x, round: s.recordRound ?? 0 };
  }
  if (["start", "next", "unready"].includes(a)) x = { stage: screen };
  return new Promise((resolve) => {
    const begin = !pendingWrites.length;
    if (begin) confirmedRoom = s;
    pendingWrites.push({ a, x, stage: screen, resolve });
    if (immediateActions.has(a)) {
      predictRoom();
      render();
    }
    if (begin) writeRoom();
  });
}

async function soloAction(a, x) {
  if (a === "previous") {
    stopConcert();
    stopConcert = () => {};
    songPlan = undefined;
    playhead = 0;
    mixChoice = undefined;
    delete s.shared;
    delete s.performed;
    album = null;
    heard = false;
    reactionCounts = {};
  }
  change(s, 0, a, x);
  saveProgress();
  render();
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
        "Hold to listen. Drag 2–4 sheep into the barn. Drop one on another to swap.",
        "Giữ để nghe. Kéo 2–4 cừu vào chuồng. Thả lên cừu đã chọn để thay.",
      ),
      tr(
        "Tap a note to edit it or drag it to the bin",
        "Chạm vào giấy để sửa, kéo vào thùng để bỏ",
      ),
      tr(
        "Slide across the sheep. Pull up for higher notes, down for lower ones.",
        "Lướt qua đàn cừu. Kéo lên cho âm cao, kéo xuống cho âm trầm.",
      ),
      "",
    ];
  if (id)
    tips[1] = tr(
      "Choose 2–4 sheep together. Up to 2 per player.",
      "Chọn tổng cộng 2–4 con, mỗi người tối đa 2 con.",
    );
  if (id)
    tips[2] = tr(
      "Tap to read any note. You can edit or discard your own.",
      "Chạm để đọc. Bạn chỉ có thể sửa hoặc bỏ giấy của mình.",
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
function updateReady() {
  const advance = $("footer .stageReady");
  if (!advance) return;
  const bassDone =
    triedBass || s.bass.length || s.voices?.some(Boolean) || s.ready.length;
  advance.disabled =
    !canAdvance(s) ||
    (screen === 3 && (!bassDone || recording || recorderPending()));
}
function render(rejoined = false) {
  if (s.stage >= 1 && s.stage <= 3) {
    s.guitarMode = "original";
    if (!s.guitarStyle || s.guitarStyle === "flock") s.guitarStyle = "finger";
  }
  const { titles, tips } = headings();
  if (drag) {
    if (screen === 1 && s.stage === 1) {
      pen();
      if ($(".partnerStatus")) updatePartner();
    }
    return;
  }
  if (screen !== s.stage) {
    if (dialog.open && dialog.querySelector(".draftBook")) dialog.close();
    if (screen === 3) stopStudio();
    if (screen === 2) {
      if (dialog.open && dialog.querySelector(".signedVerse")) dialog.close();
      editing = false;
      draft = null;
    }
    $(".tempoPanel")?.close();
    stopProgression();
    editHistory.length = 0;
    screen = s.stage;
    trackStage();
    globalThis.farmUsage?.stage();
    advanceShow();
    document.body.dataset.stage = screen;
    controls();
    main.innerHTML = `${screen === 2 ? insideBarn() : screen === 3 ? bassMeadow() : ""}${!id && screen < 4 ? wordmark(true) : ""}${stageProgress(screen)}<header><h1>${titles[screen]}</h1><div class="stageHint">${tips[screen]}</div></header><section></section><footer></footer>`;
    if (screen === 3) main.insertAdjacentHTML("beforeend", backingControl());
    startTogether(screen);
    syncWire();
    if (screen === 4)
      return rejoined === true && id ? returnToConcert() : finalSong();
    if (id)
      main.insertAdjacentHTML("beforeend", '<div class="partnerStatus"></div>');
    if (!id && screen > 1)
      main.insertAdjacentHTML(
        "beforeend",
        `<button class="prevStage" onclick="act('previous')" title="${tr("Previous stage", "Chặng trước")}" aria-label="${tr("Previous stage", "Chặng trước")}">${icon("ArrowLeft")}</button>`,
      );
  }
  if (screen === 3 && id) syncRecorder(tips[3]);
  if ($(".partnerStatus")) {
    updatePartner();
    wireStatus();
  }
  if (screen === 1) pen();
  if (screen === 2) wall();
  if (screen === 3) bassStage();
  showNoteNames();
  if (screen >= 1 && screen <= 3) {
    const waiting = s.ready.includes(me);
    const label = tr("Ready", "Sẵn sàng");
    if (waiting && screen === 1) stopProgression();
    else syncGuitarLoop();
    if (screen !== 1) paintBacking();
    const mine = s.picks.filter((t) => t.p === me).length;
    const count =
      screen === 1 && id
        ? '<span class="myCount">' +
          tr("Yours", "Của bạn") +
          " · " +
          mine +
          "/2</span>"
        : "";
    const songName = esc(
      s.title || tr("Untitled song", "Bài hát chưa đặt tên"),
    );
    const song =
      screen !== 3
        ? `<div class="songLabel" title="${songName}">${icon("Music2")}<span>${songName}</span></div>`
        : "";
    const verses =
      screen === 2
        ? `<span class="sheetTotal" aria-live="polite">${icon("PencilLine")}${tr("Verses", "Đoạn lời")} · ${s.notes.length}/12</span>`
        : "";
    const actions =
      song +
      verses +
      (waiting
        ? btn(
            tr("Waiting · Cancel", "Đang chờ · Huỷ"),
            "act('unready')",
            "Undo2",
            "btn cancelAdvance",
          )
        : studioButtons() +
          count +
          '<button class="btn primary stageReady" ' +
          " onclick=\"act('next')\">" +
          label +
          (id ? " · " + s.ready.length + "/2" : "") +
          icon("ArrowRight") +
          "</button>");
    if (screen === 3) paintBassPanel($("footer"), actions);
    else {
      $("footer").innerHTML = actions;
      wireGuitarControls();
    }
    updateReady();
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
    // Keep the same index for the network and the instrument. Visually,
    // read left-to-right in the same order as the colour key.
    const order = chordFamilies.flatMap((f) =>
      chords.map((_, i) => i).filter((i) => chordFamily(i) === f),
    );
    herd = Array.from({ length: 24 }, (_, i) => ({
      i,
      cell: order.indexOf(i),
      delay: Math.random() * 1.4,
      angle: Math.random() * Math.PI * 2,
      speed: 0.19 + Math.random() * 0.14,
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
function penLayout(w, h) {
  // Three loose rows on long phones, four on laptops and six on tall tablets.
  const cols = w > h * 2.15 ? 8 : w > h ? 6 : 4;
  const rows = 24 / cols;
  return { cols, rows, size: Math.min(w / cols, (h / rows) * 1.1) * 0.96 };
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
  if (!h || !w) return;
  const { cols, rows, size } = penLayout(w, h);
  const active = herd.filter((t) => t.el);
  const freeze = prefs.still || dialog.open || !!$(".guestPass[open]");
  for (const t of active) {
    if (t.w !== w || t.h !== h) {
      t.w = w;
      t.h = h;
      t.x = t.homeX = (t.placed?.x ?? ((t.cell % cols) + 0.5) / cols) * w;
      t.y = t.homeY =
        (t.placed?.y ?? (Math.floor(t.cell / cols) + 0.5) / rows) * h;
      t.el.style.width = size + "px";
      t.el.style.height = size * 0.9 + "px";
      positionSheep(t, size);
    }
    t.airborne = t.el.matches(".carried,.peerHeld");
    t.paused =
      freeze ||
      t.airborne ||
      t.el.matches(".landing,.midiHeld") ||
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
    // Grazing stays local, so a sheep remains easy to find after listening.
    vx += ((t.homeX - t.x) * 1.3) / Math.max(size, w / cols);
    vy += ((t.homeY - t.y) * 1.65) / Math.max(size, h / rows);
    for (const b of active) {
      if (t === b || b.airborne) continue;
      const dx = (t.x - b.x) / size;
      if (Math.abs(dx) >= 1) continue;
      const dy = (t.y - b.y) / (0.84 * size);
      const dist2 = dx * dx + dy * dy;
      if (dist2 < 1) {
        const dist = Math.sqrt(dist2) || 0.001;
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
    positionSheep(t, size);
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
  globalThis.farmUsage?.feature("pluck");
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
  if (!triedBass) {
    triedBass = true;
    updateReady();
    saveProgress();
  }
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
  const selection = window.getSelection?.();
  if (selection?.rangeCount && pad.contains(selection.anchorNode))
    selection.removeAllRanges();
  const buttons = [...pad.querySelectorAll("button")];
  const regions = buttons.map((el) => {
    const r = el.getBoundingClientRect();
    return {
      el,
      left: r.left,
      right: r.right,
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
// iOS and Android may start text selection, drag previews or long-press
// callouts independently of pointer capture. Leave forms and transport alone.
function protectInstrument(e) {
  if (screen !== 3 || !e.cancelable || dialog.open) return;
  if (
    e.target.closest?.(".strings") ||
    (bassGestures.size &&
      !e.target.closest?.("button,input,textarea,select,a,.studio,footer"))
  )
    e.preventDefault();
}
for (const type of [
  "selectstart",
  "dragstart",
  "contextmenu",
  "touchstart",
  "touchmove",
]) {
  main.addEventListener(type, protectInstrument, {
    passive: false,
    capture: true,
  });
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
if (spectator) welcomeFan();
else if (guestId) loadShared(guestId);
else if (
  !demoConcert &&
  !new URLSearchParams(location.search).has("backend") &&
  resumeMove(code)
) {
  // Resume the same pending request if a phone reloaded the tab.
} else if (code !== null) invitePrompt(parseInvite(location.href));
else if (
  location.origin === publicFarmOrigin &&
  location.hash.startsWith("#new-duo?")
)
  openDuoHandoff();
else if (new URLSearchParams(location.search).has("compose")) startComposer();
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
  sessionStorage.activeSong &&
  localStorage[sessionStorage.activeSong]
)
  resumeGame(sessionStorage.activeSong);
else if (!new URLSearchParams(location.search).has("backend"))
  mountLobbyInvite();
// A declined Duo invite or a cancelled recovery can also lead back to the lobby.
dialog.addEventListener("close", () => {
  if (
    !screen &&
    !id &&
    !s.stage &&
    !spectator &&
    !guestId &&
    !dialog.open &&
    !$(".lobbyInvite") &&
    $(".menu")
  )
    mountLobbyInvite();
});
volume();

function roomError(t) {
  if (t === "Slow down")
    return tr("Please try again in a minute.", "Thử lại sau một phút nhé.");
  if (t === "Retry") return tr("Please try again.", "Thử lại nhé.");
  return lang === "vi"
    ? t
    : {
        "Không tìm thấy phòng": "Room not found",
        "Phòng đã đủ người": "Room is full",
        "Phiên đã hết hạn": "Session expired",
      }[t] || "Connection error";
}
if (new URLSearchParams(location.search).has("sounds") && !code) {
  resetGameURL();
  settings();
}
