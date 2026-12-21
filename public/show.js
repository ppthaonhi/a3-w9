// Musicians keep a private key in their save. A ticket only admits a listener.
const spectator = new URLSearchParams(location.search).get("watch");
const venue = {
  state: null,
  online: false,
  pending: null,
  poll: 0,
  offset: 0,
  rtt: Infinity,
  serial: null,
  visitor: null,
  nickname: "",
  stopped: false,
  lastSeen: 0,
  sent: new Set(),
  failures: 0,
  now() {
    return Date.now() + this.offset;
  },
  joined() {
    return !!(this.state && !this.stopped);
  },
};
const liveTitle = () => tr("Live concert", "Buổi diễn trực tiếp");
const passTitle = () => tr("Invite audience", "Mời khán giả");
const audienceTitle = () => tr("Audience", "Khán giả");
const audienceURL = (ticket) => location.origin + "/?watch=" + ticket;
function audienceNav() {
  if (
    !screen ||
    guestId ||
    demoConcert ||
    spectator ||
    (screen === 4 && !venue.joined())
  )
    return "";
  return `<button type="button" class="round hallLink" onclick="audiencePass()" aria-label="${passTitle()}" title="${passTitle()}">${icon("Radio")}<b aria-live="polite"></b></button>`;
}
function showProgress() {
  return {
    stage: s.stage,
    rev: s.v,
    title: $("#songTitle")?.value.trim() || s.title,
    picks: s.picks.map((t) => t.x),
  };
}
function venueAuth() {
  return spectator
    ? { ticket: spectator, visitor: venue.visitor }
    : { secret: s.showKey };
}
async function hallCall(a, props = {}) {
  const then = Date.now();
  const before = venue.state;
  const showKey = s.showKey;
  const info = await studioRequest("show", {
    ...venueAuth(),
    ...(a === "poll" && before
      ? { version: before.version, ticket: before.ticket }
      : {}),
    a,
    after: venue.serial ?? undefined,
    ...props,
  });
  if (!spectator && showKey !== s.showKey) return info;
  if (info.inactive) {
    // A discovery request may still be in flight as the first pass is opened.
    if (!venue.state) watchDuoAudience();
    return info;
  }
  const now = Date.now(),
    elapsed = now - then;
  if (elapsed < venue.rtt || now - venue.lastSeen > 10000) {
    venue.offset = info.now - (then + now) / 2;
    venue.rtt = elapsed;
  }
  venue.lastSeen = now;
  venue.failures = 0;
  if (info.unchanged) {
    venue.online = true;
    document.body.classList.remove("hallOffline");
    if (spectator && venue.state?.attending && venue.state.mixed && !guestMix)
      loadLiveMix(venue.state.mixed);
    return info;
  }
  if (a !== "info" && !venue.stopped) {
    receiveHall(info);
    if (
      a === "join" ||
      a === "fanReady" ||
      a === "event" ||
      a === "delay" ||
      a === "skip"
    )
      notifyHall();
  }
  return info;
}
function receiveHall(info) {
  if (venue.state?.ticket === info.ticket && info.version < venue.state.version)
    return;
  const past = venue.state;
  clearTimeout(discoverTimer);
  if (past?.ticket !== info.ticket) connectNotice(info.ticket);
  venue.state = info;
  venue.online = true;
  venue.serial = info.serial;
  document.body.classList.remove("hallOffline");
  if (spectator && past?.stage === 4 && info.stage < 4) {
    stopConcert();
    prepStage?.destroy();
    album = null;
    playhead = 0;
    songPlan = undefined;
    mixChoice = undefined;
    guestMix = 0;
    mountWarmup();
  }
  if (spectator && (!past || past.stage !== info.stage)) {
    $(".progress")?.replaceWith(stageStrip(info.stage));
  }
  if (spectator && prepStage) prepStage.sync(info);
  if (!past && screen === 4 && !spectator) controls();
  refreshSeats();
  for (const ev of info.events || []) {
    if (ev.seq <= (past?.serial || 0) || venue.sent.has(ev.nonce)) continue;
    if (ev.kind === "mic" || ev.kind === "dance") sheepSolo(ev.index, ev.kind);
    else $(".cheers")?.cheer?.(ev.kind, true, ev.by);
    hopGuest(ev.by);
  }
  if (spectator) {
    syncFanSetup(info);
    if (info.attending && info.mixed && !guestMix) loadLiveMix(info.mixed);
  }
  if (!venue.poll) queueHall();
}
// Nearby tabs only exchange a wake-up. The server remains authoritative across devices.
let hallNotice, discoverTimer;
function connectNotice(ticket) {
  hallNotice?.close();
  if (typeof BroadcastChannel === "undefined") return;
  try {
    hallNotice = new BroadcastChannel("doome.audience." + ticket);
    hallNotice.onmessage = () => {
      if (!document.hidden) queueHall(45);
    };
  } catch {
    hallNotice = null;
  }
}
function notifyHall() {
  hallNotice?.postMessage("refresh");
}
function watchDuoAudience() {
  clearTimeout(discoverTimer);
  if (
    !id ||
    !s.showKey ||
    venue.state ||
    venue.stopped ||
    screen === 4 ||
    roomGone
  )
    return;
  discoverTimer = setTimeout(
    async () => {
      if (venue.state || screen === 4 || roomGone) return;
      try {
        await hallCall("poll", { discover: true });
      } catch {
        watchDuoAudience();
      }
    },
    document.hidden ? 5000 : 1650,
  );
}
function queueHall(delay) {
  clearTimeout(venue.poll);
  venue.poll = 0;
  if (venue.stopped || !venue.state) return;
  if (
    !screen &&
    !id &&
    !venue.state.people.length &&
    !venue.failures &&
    delay == null
  )
    delay = document.hidden ? 5000 : 980;
  const focused = screen === 4 || !!$(".guestPass[open]") || screen === 0;
  const ms = document.hidden
    ? 3100
    : venue.failures
      ? Math.min(3200, 400 * venue.failures)
      : focused
        ? venue.state.mixed && !venue.state.starts
          ? 335
          : 510
        : 850;
  venue.poll = setTimeout(pollHall, delay ?? ms);
}
let checking = false;
async function pollHall() {
  if (checking || !venue.state || venue.stopped) return;
  checking = true;
  const key = s.showKey;
  clearTimeout(venue.poll);
  try {
    await hallCall("poll");
  } catch (error) {
    if (key !== s.showKey) return;
    venue.failures++;
    if (spectator && error.message === "401") {
      try {
        await hallCall("join", fanJoinData(venue.nickname));
      } catch {}
    } else if (error.message === "404") {
      venue.stopped = true;
      if (spectator) expiredPass();
      else toast(tr("The audience link expired.", "Vé khán giả đã hết hạn."));
    } else if (Date.now() - venue.lastSeen > 5000) {
      document.body.classList.add("hallOffline");
      venue.online = false;
    }
  } finally {
    checking = false;
    queueHall();
  }
}
function advanceShow() {
  if (spectator || guestId || demoConcert || !s.showKey) return;
  const data = showProgress();
  venue.pending = (async () => {
    if (openingTicket) await openingTicket.catch(() => {});
    for (let i = 0; i < 3; i++) {
      try {
        return await hallCall("progress", data);
      } catch (error) {
        if (error.message === "404") {
          venue.state = null;
          clearTimeout(venue.poll);
          venue.poll = 0;
          return;
        }
        if (data.stage !== s.stage) return;
        await new Promise((r) => setTimeout(r, 650));
      }
    }
    if (venue.joined())
      toast(
        tr(
          "Could not update the concert. Reopen the audience pass to reconnect.",
          "Mất kết nối buổi diễn. Mở lại vé khán giả để kết nối.",
        ),
      );
  })();
}
function refreshSeats() {
  const info = venue.state;
  if (!info) return;
  const n = info.people.length;
  if (!screen && !spectator) boardTruck(info.people);
  const count = $(".hallLink b");
  if (count && count.textContent !== String(n)) count.textContent = String(n);
  for (const el of document.querySelectorAll(".fanTotal")) {
    if (el.textContent !== String(n)) el.textContent = String(n);
  }
  const seatList = $(".frontRow");
  if (seatList) paintSeats(seatList, info);
  for (const pass of document.querySelectorAll("dialog[open]")) {
    const field = pass.querySelector(".delayOptions");
    if (field && !field.dataset.busy) {
      field.disabled = !!info.starts;
      for (const option of field.querySelectorAll("input"))
        option.checked = +option.value === info.seconds;
    }
  }
}
// One audience ticket per performance. Room redraws (e.g. a partner joining)
// reuse the same ticket, including an in-flight opening request.
let openingTicket;
function adoptShow(key) {
  sessionStorage.removeItem("doome.lobby");
  $(".lobbyInvite")?.remove();
  if (!s.showKey || s.showKey === key) return;
  // Joining somebody else's Duo room or resuming a saved song changes the audience.
  clearTimeout(venue.poll);
  clearTimeout(discoverTimer);
  hallNotice?.close();
  openingTicket = null;
  Object.assign(venue, {
    state: null,
    serial: null,
    poll: 0,
    stopped: false,
    online: false,
    failures: 0,
    lastSeen: 0,
    rtt: Infinity,
  });
  boardTruck([]);
}
async function ensureLobbyTicket() {
  const key = (s.showKey ??= uid());
  venue.stopped = false;
  if (!venue.joined()) {
    const request = (openingTicket ??= hallCall("open", {
      ...showProgress(),
      lobby: true,
    }));
    try {
      await request;
    } finally {
      if (request === openingTicket) openingTicket = null;
    }
  }
  if (key !== s.showKey || !venue.state) return;
  // The title can be chosen while the lobby request is still in flight.
  if (s.stage === 0 && s.title && venue.state.title !== s.title)
    await hallCall("progress", { ...showProgress(), title: s.title });
  if (key === s.showKey) return venue.state;
}
async function mountLobbyInvite() {
  if (isOwnerPreview || screen || id || spectator || guestId || !$(".menu"))
    return;
  const saved = sessionStorage.getItem("doome.lobby");
  const reload =
    performance.getEntriesByType?.("navigation")?.[0]?.type === "reload";
  s.showKey ??= reload && /^[\w-]{24}$/.test(saved || "") ? saved : uid();
  sessionStorage.setItem("doome.lobby", s.showKey);
  const box = $(".lobbyInvite") || document.createElement("aside");
  box.className = "lobbyInvite";
  box.setAttribute("aria-label", passTitle());
  box.innerHTML = `<div class="lobbyInviteTitle">${icon("Radio")}<strong>${passTitle()}</strong><b class="fanTotal" aria-live="polite">0</b></div>
  <button class="showPass" type="button" disabled aria-label="${tr("Enlarge audience QR", "Phóng to QR khán giả")}"><span class="guestCode">${loadingInline(tr("Loading…", "Đang tải…"))}</span></button>
  <div class="ticketActions"><button type="button" class="sendPass" disabled>${icon("Link")}${tr("Copy link", "Chép link")}</button><button type="button" class="zoomPass" disabled aria-label="${tr("Enlarge", "Phóng to")}">${icon("Search")}</button></div>`;
  main.append(box);
  try {
    const data = await ensureLobbyTicket();
    if (!data || !box.isConnected || s.stage) return;
    const link = audienceURL(data.ticket);
    withQR(box.querySelector(".guestCode"), link);
    const zoom = () => {
      const pass = document.createElement("dialog");
      pass.className = "guestPass passZoom";
      pass.setAttribute("aria-label", passTitle());
      pass.innerHTML = `<div class="passBody"><div class="passTicket"><button class="passCode" type="button" autofocus><span class="roomQR"></span><span class="qrCaption">${icon("ArrowLeft")}${tr("Back", "Trở lại")}</span></button></div></div>`;
      pass.onclose = () => pass.remove();
      pass.querySelector("button").onclick = () => pass.close();
      document.body.append(pass);
      withQR(pass.querySelector(".roomQR"), link);
      pass.showModal();
    };
    for (const b of box.querySelectorAll("button")) b.disabled = false;
    box.querySelector(".showPass").onclick = zoom;
    box.querySelector(".zoomPass").onclick = zoom;
    const copy = box.querySelector(".sendPass");
    const label = copy.innerHTML;
    let reset;
    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(link);
        copy.innerHTML = icon("Check") + tr("Copied", "Đã chép");
        clearTimeout(reset);
        reset = setTimeout(() => (copy.innerHTML = label), 1800);
      } catch {
        modal(
          passTitle(),
          `<input readonly aria-label="${tr("Audience link", "Liên kết khán giả")}" value="${esc(link)}" onclick="this.select()">`,
        );
        dialog.querySelector("input").select();
      }
    };
    refreshSeats();
  } catch {
    if (!box.isConnected) return;
    box.innerHTML = `<strong>${passTitle()}</strong><button class="retryTicket">${icon("RefreshCw")}${tr("Retry QR", "Tải lại QR")}</button>`;
    box.querySelector("button").onclick = mountLobbyInvite;
  }
}
// The mode dialogs only need the concert timer. The ticket stays in the lobby.
async function setupConcertWait() {
  const body = dialog.querySelector(".concertSetup");
  if (!body || isOwnerPreview) return;
  body.innerHTML = loadingInline(tr("Loading timer…", "Đang tải hẹn giờ…"));
  try {
    const data = await ensureLobbyTicket();
    if (!data || !body.isConnected || !dialog.open || screen) return;
    body.innerHTML = `<div class="waitHeading"><span id="waitTitle">${tr("Wait after Stage 3", "Chờ sau chặng 3")}</span>
      <span class="waitCount">${icon("Users")}${audienceTitle()} <b class="fanTotal">${data.people.length}</b></span></div>
      ${concertTimer(data, true)}`;
    bindConcertTimer(body);
  } catch {
    if (!body.isConnected || !dialog.open) return;
    body.innerHTML = `<button type="button" class="btn retryTicket">${icon("RefreshCw")}${tr("Retry timer", "Tải lại hẹn giờ")}</button>`;
    body.querySelector("button").onclick = setupConcertWait;
  }
}
function concertTimer(data, compact = false) {
  const secondsLabel = (n) =>
    n === 0
      ? tr("No extra wait", "Không chờ thêm")
      : n < 60
        ? n + tr(" seconds", " giây")
        : n / 60 + tr(n === 60 ? " minute" : " minutes", " phút");
  return `<fieldset class="delayOptions" ${compact ? 'aria-labelledby="waitTitle"' : ""}>${compact ? "" : `<legend>${tr("Wait after Stage 3", "Chờ sau chặng 3")}</legend>`}<div>${[0, 10, 15, 30, 60, 120, 180, 300].map((n) => `<label title="${secondsLabel(n)}"><input type="radio" name="delay" value="${n}" aria-label="${secondsLabel(n)}" ${n === data.seconds ? "checked" : ""}><span>${n < 60 ? n + "s" : n / 60 + "m"}</span></label>`).join("")}</div></fieldset>`;
}
function bindConcertTimer(body, done) {
  const field = body.querySelector(".delayOptions");
  field.onchange = async (e) => {
    field.dataset.busy = "true";
    field.disabled = true;
    if (done) done.disabled = true;
    try {
      await hallCall("delay", { seconds: +e.target.value });
    } catch {
      toast(
        tr(
          "Could not set the timer. Please try again.",
          "Chưa đặt được giờ. Hãy thử lại.",
        ),
      );
    } finally {
      delete field.dataset.busy;
      refreshSeats();
      if (done) done.disabled = false;
    }
  };
  refreshSeats();
}
function renderAudienceTicket(pass, body, data, close) {
  const link = audienceURL(data.ticket);
  body.innerHTML = `<h2>${icon("Radio")}${liveTitle()}</h2>
   <p class="passIntro">${tr("Share this ticket with listeners. They can watch from Stage 4 while you write and play.", "Gửi vé này cho khán giả. Họ có thể xem sân khấu ở chặng 4 trong lúc bạn sáng tác.")}</p>
   <div class="passTicket"><button type="button" class="passCode"><span class="roomQR"></span><span class="qrCaption">${icon("Search")}${tr("Enlarge", "Phóng to")}</span></button>
    <div class="passFields">
      <div class="passSeats">${icon("Radio")}${audienceTitle()} <b class="fanTotal">${data.people.length}</b></div>
      ${concertTimer(data)}
      <button class="btn passCopy" type="button">${icon("Link")}${tr("Copy link", "Chép liên kết")}</button>
      <input class="ticketURL" readonly aria-label="${tr("Audience link", "Liên kết khán giả")}">
    </div>
   </div>
   <p class="passDetail">${tr("Audience only. Your Duo partner needs the separate room code.", "Vé chỉ để xem. Bạn chơi Duo cần mã phòng riêng.")}</p>
   <button class="btn primary passDone">${icon("Check")}${tr("Done", "Xong")}</button>`;
  const find = (q) => body.querySelector(q);
  const code = find(".passCode"),
    input = find(".ticketURL");
  input.value = link;
  input.onclick = input.onfocus = () => input.select();
  withQR(find(".roomQR"), link);
  const enlarge = tr("Enlarge QR code", "Phóng to mã QR");
  code.setAttribute("aria-label", enlarge);
  code.onclick = () => {
    const zoom = pass.classList.toggle("passZoom");
    const msg = zoom ? tr("Back", "Trở lại") : tr("Enlarge", "Phóng to");
    code.setAttribute("aria-label", zoom ? msg : enlarge);
    find(".qrCaption").innerHTML = icon(zoom ? "ArrowLeft" : "Search") + msg;
  };
  pass.oncancel = (e) => {
    if (pass.classList.contains("passZoom")) {
      e.preventDefault();
      code.click();
    }
  };
  find(".passCopy").onclick = async (e) => {
    const b = e.currentTarget;
    try {
      await navigator.clipboard.writeText(link);
      b.innerHTML = icon("Check") + tr("Copied", "Đã chép");
    } catch {
      input.focus();
      input.select();
    }
  };
  const done = find(".passDone");
  bindConcertTimer(body, done);
  done.onclick = close;
}
async function audiencePass() {
  if ($(".guestPass")) return;
  if (isOwnerPreview) {
    toast(
      tr(
        "Open the public game to invite people.",
        "Hãy mở bản công khai để mời khán giả.",
      ),
    );
    return;
  }
  const pass = document.createElement("dialog");
  pass.className = "guestPass";
  pass.setAttribute("aria-label", passTitle());
  document.body.append(pass);
  const close = () => {
    pass.close();
    pass.remove();
  };
  pass.onclose = () => pass.remove();
  pass.innerHTML = `<button type="button" class="close" aria-label="${tr("Close", "Đóng")}">${icon("X")}</button>
  <div class="passBody">${loadingInline(tr("Opening the concert…", "Đang mở buổi diễn…"))}</div>`;
  pass.querySelector(".close").onclick = close;
  pass.showModal();
  if (venue.joined()) queueHall(80);
  const body = pass.querySelector(".passBody");
  s.showKey ??= uid();
  saveProgress();
  venue.stopped = false;
  try {
    const data = await hallCall("open", showProgress());
    if (!pass.isConnected) return;
    renderAudienceTicket(pass, body, data, close);
  } catch {
    body.innerHTML = `<p>${tr("Could not open the concert. Check your connection.", "Không mở được buổi diễn. Kiểm tra kết nối nhé.")}</p><button class="btn primary">${tr("Retry", "Thử lại")}</button>`;
    body.querySelector("button").onclick = () => {
      close();
      audiencePass();
    };
  }
}
function stageStrip(n) {
  const holder = document.createElement("div");
  holder.innerHTML = stageProgress(n);
  return holder.firstChild;
}
function expiredPass() {
  stopConcert();
  prepStage?.destroy();
  document.querySelector(".guestPass")?.close();
  document.querySelector(".fanWardrobe")?.close();
  modal(
    tr("Ticket unavailable", "Vé không còn hiệu lực"),
    "<p>" +
      tr(
        "Ask the musicians for a new concert QR.",
        "Hãy xin mã QR mới từ người chơi.",
      ) +
      "</p>" +
      btn(tr("Lobby", "Về sảnh"), "leave()", "House", "btn primary"),
  );
  dialog.querySelector(".close").onclick = leave;
  dialog.oncancel = leave;
}
// The audience's Ready choice is independent of the audio buffer and Duo's votes.
const fanChoiceKey = "doome.fan." + spectator + ".accent";
function fanJoinData(name) {
  const saved = sessionStorage.getItem(fanChoiceKey);
  const chosen = saved != null && /^[0-5]$/.test(saved);
  return {
    name,
    attending: chosen,
    accent: chosen ? Number(saved) : undefined,
  };
}
let offeredFitting = false,
  offeredEntry = false;
function syncFanSetup(info) {
  const edit = $(".dressFan");
  if (!edit || !info?.me) return;
  const mine = info.people.find((p) => p.id === info.me);
  if (!mine) return;
  const ready = info.attending;
  if (
    ready &&
    mine.accent != null &&
    sessionStorage.getItem(fanChoiceKey) !== String(mine.accent)
  )
    sessionStorage.setItem(fanChoiceKey, String(mine.accent));
  edit.hidden = ready && info.stage === 4;
  const label =
    ready || info.stage === 4
      ? tr("Ready", "Sẵn sàng")
      : tr("Your sheep", "Cừu của bạn");
  edit.title = tr("Choose accessory color", "Chọn màu phụ kiện");
  if (edit.textContent !== label || edit.dataset.done !== String(ready)) {
    edit.innerHTML =
      (ready ? icon("Check") : icon("Headphones")) +
      label +
      (ready ? icon("Pencil") : "");
    edit.dataset.done = String(ready);
  }
  const panel = $(".fanWardrobe");
  if (ready && info.stage === 4) {
    panel?.close();
    return;
  }
  if (panel) {
    if (info.stage === 4) offeredEntry = true;
    const help = panel.querySelector(".fittingHint");
    const msg = ready
      ? tr(
          "You're ready for the concert. You can change your color until Stage 4.",
          "Bạn đã sẵn sàng. Bạn có thể đổi màu đến khi chặng 4 bắt đầu.",
        )
      : info.stage === 4
        ? tr(
            "The concert is open. Tap Ready to join.",
            "Buổi diễn đã mở. Bấm Sẵn sàng để vào xem.",
          )
        : tr(
            "Once you're ready, you'll join automatically after Stage 3.",
            "Bấm Sẵn sàng để tự động vào xem khi người chơi xong chặng 3.",
          );
    if (help.textContent !== msg) help.textContent = msg;
    const song = panel.querySelector(".fittingSong span");
    if (song.textContent !== (info.title || liveTitle()))
      song.textContent = info.title || liveTitle();
    return;
  }
  if (ready || dialog.open || info.stage === 0) return;
  if (!offeredFitting || (info.stage === 4 && !offeredEntry)) dressFan(info);
}
function dressFan(info) {
  const mine = info?.people.find((p) => p.id === info.me);
  if (!mine || $(".fanWardrobe")) return;
  offeredFitting = true;
  offeredEntry = info.stage === 4;
  const labels = tr(
    ["Pink", "Mint", "Gold", "Blue", "Lilac", "Peach"],
    ["Hồng", "Bạc hà", "Vàng", "Xanh biển", "Tím", "Cam đào"],
  );
  const panel = document.createElement("dialog");
  panel.className = "fanWardrobe";
  panel.setAttribute("aria-labelledby", "fittingTitle");
  panel.innerHTML = `<button type="button" class="close" aria-label="${tr("Close", "Đóng")}">${icon("X")}</button>
  <div class="fittingGrid">
    <div class="fittingStage">
      <div class="fittingSong">${icon("Music2")}<span></span></div>
      <div class="fittingStars" aria-hidden="true">${svg(
        240,
        200,
        [
          [23, 45, 9],
          [204, 23, 6],
          [202, 158, 8],
          [48, 146, 4],
          [219, 72, 3],
          [58, 16, 4],
          [16, 98, 4],
        ]
          .map(([x, y, size], i) =>
            group(
              x,
              y,
              size / 10,
              path(
                "M0 -12Q1 -1 10 0Q1 2 0 12Q-1 2 -10 0Q-1 -1 0 -12",
                i % 2 ? milk : "#ffe684",
              ),
            ),
          )
          .join(""),
      )}</div>
      <div class="fittingSheep"></div>
      <strong class="fittingName">${esc(mine.name)}</strong>
    </div>
    <div class="fittingControls">
      <h2 id="fittingTitle">${tr("Style your sheep", "Diện đồ cho cừu")}</h2>
      <p class="fittingHint"></p>
      <fieldset class="fanPalette"><legend>${tr("Accessory color", "Màu phụ kiện")}</legend><div>${showColors.map((c, i) => `<label style="--shade:${c}" title="${labels[i]}"><input type="radio" name="accent" value="${i}" aria-label="${labels[i]}"><span>${icon("Check")}</span></label>`).join("")}</div></fieldset>
      <button class="btn primary fanReady">${icon("Check")}${info.attending ? tr("Save", "Lưu") : tr("Ready", "Sẵn sàng")}</button>
      <span class="fanError" role="status"></span>
    </div>
  </div>`;
  const find = (key) => panel.querySelector(key);
  const art = find(".fittingSheep"),
    choices = find(".fanPalette"),
    confirm = find(".fanReady"),
    close = find(".close");
  let selected = mine.accent ?? mine.id % 4;
  function preview() {
    art.innerHTML = facingFan(mine.id, selected);
    if (!prefs.still && !matchMedia("(prefers-reduced-motion: reduce)").matches)
      art.animate(
        [
          { transform: "rotate(-4deg) translateY(-5%)" },
          { transform: "rotate(3deg)" },
          { transform: "none" },
        ],
        { duration: 330 },
      );
  }
  find(`[value="${selected}"]`).checked = true;
  preview();
  choices.onchange = (e) => {
    selected = Number(e.target.value);
    preview();
  };
  close.onclick = () => panel.close();
  panel.oncancel = (e) => {
    if (confirm.disabled) e.preventDefault();
  };
  panel.onclose = () => panel.remove();
  confirm.onclick = async () => {
    audio.resume();
    const content = confirm.innerHTML;
    confirm.disabled = choices.disabled = close.disabled = true;
    confirm.innerHTML = loadingInline(tr("Saving…", "Đang lưu…"));
    try {
      await hallCall("fanReady", { accent: selected });
      if (panel.open) panel.close();
      if (venue.state.stage < 4) {
        hopGuest(mine.id);
        toast(
          tr(
            "Ready! You'll join after Stage 3.",
            "Đã sẵn sàng! Bạn sẽ tự vào xem sau chặng 3.",
          ),
        );
      }
    } catch {
      confirm.disabled = choices.disabled = close.disabled = false;
      confirm.innerHTML = content;
      find(".fanError").textContent = tr(
        "Couldn’t save. Try again.",
        "Chưa lưu được. Thử lại nhé.",
      );
    }
  };
  document.body.append(panel);
  syncFanSetup(info);
  panel.showModal();
}
async function welcomeFan() {
  screen = 4;
  document.body.dataset.stage = 4;
  document.body.classList.add("asGuest");
  controls();
  main.innerHTML = stageProgress(0) + "<section></section>";
  mountWarmup();
  const storage = "doome.fan." + spectator;
  venue.visitor = sessionStorage[storage] || uid();
  sessionStorage[storage] = venue.visitor;
  const arrive = async (name) => {
    venue.nickname = name;
    await hallCall("join", fanJoinData(name));
    sessionStorage[storage + ".name"] = name;
    if (dialog.open) dialog.close();
    syncFanSetup(venue.state);
  };
  if (!/^[\w-]{24}$/.test(spectator)) return expiredPass();
  try {
    if (sessionStorage[storage + ".name"]) {
      await arrive(sessionStorage[storage + ".name"]);
      return;
    }
    const info = await hallCall("info");
    modal(
      esc(info.title || liveTitle()),
      `<form class="fanEntry">
    <div class="fanStub">${icon("Radio")}${tr("Audience ticket", "Vé khán giả")}</div>
    <p>${tr("Your name will appear above your sheep in the crowd.", "Tên bạn sẽ hiện trên đầu cừu của bạn ở khán đài.")}</p>
    ${randomField(tr("Your name", "Tên của bạn"), "fanName", nameLocal, 18, "name")}
    <button class="btn primary">${icon("Headphones")}${tr("Join concert", "Vào xem")}</button>
    <small role="status"></small>
   </form>`,
    );
    dialog.classList.add("ticketGate");
    dialog.querySelector(".close").onclick = leave;
    dialog.oncancel = leave;
    const form = $(".fanEntry");
    form.onsubmit = async (e) => {
      e.preventDefault();
      const name = $("#fanName").value.trim() || freshSuggestion("name");
      audio.resume();
      preloadStrings();
      form.querySelector(".primary").disabled = true;
      try {
        await arrive(name);
        dialog.oncancel = null;
        dialog.classList.remove("ticketGate");
      } catch (err) {
        form.querySelector(".primary").disabled = false;
        form.querySelector("small").textContent =
          err.message === "409"
            ? tr("The audience is full.", "Khán đài đã đầy.")
            : tr("Cannot join. Try again.", "Chưa vào được. Thử lại nhé.");
      }
    };
  } catch (e) {
    if (e.message === "404") return expiredPass();
    modal(
      liveTitle(),
      btn(
        tr("Reconnect", "Kết nối lại"),
        "location.reload()",
        "RefreshCw",
        "btn primary",
      ),
    );
    dialog.querySelector(".close").onclick = leave;
  }
}
window.addEventListener("pagehide", () => {
  if (!spectator || !venue.state) return;
  fetch("/api/show", {
    method: "POST",
    keepalive: true,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...venueAuth(), a: "leave" }),
  }).catch(() => {});
});
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) pollHall();
});
window.addEventListener("pageshow", (e) => {
  if (e.persisted) pollHall();
});

// Two halves of a lined velvet curtain. The marquee and footlights stay in front.
function velvetDrape(y, bottom) {
  const h = bottom - y;
  const cloth =
    path(
      `M0 0H486V${h - 14}Q239 ${h + 7} 0 ${h - 3}Z`,
      "#b92b56",
      "#561b4d",
      4,
    ) +
    rep(9, (i) =>
      group(
        i * 54,
        0,
        1,
        path(
          `M1 0H54L52 ${h - 15}Q29 ${h + 2} 0 ${h - 8}Q8 ${h * 0.45} 1 0Z`,
          "url(#fold)",
        ) +
          path(`M0 ${h - 16}Q27 ${h - 3} 54 ${h - 20}`, "none", "#ffca88", 4) +
          path(`M24 78Q30 ${h * 0.55} 21 ${h - 54}`, "none", "#ff9c993b", 4),
      ),
    ) +
    rep(3, (i) =>
      group(
        i * 162,
        0,
        1,
        path("M0 0H164V34Q82 154 0 34Z", "#a82a58", "#671d51", 3) +
          path("M0 27Q82 144 164 27M5 19Q83 128 159 19", "none", "#ffb674", 4) +
          path("M0 0H162V13Q78 113 0 10Z", "#e44b68") +
          path("M0 34L-6 56H6Z", "#fecc85") +
          dot(0, 34, 6, "#ffe59b"),
      ),
    );
  return `<defs><linearGradient id="fold"><stop stop-color="#7e2050"/><stop offset=".34" stop-color="#db375c"/><stop offset=".64" stop-color="#ec4c63"/><stop offset="1" stop-color="#862047"/></linearGradient><clipPath id="proscenium"><rect x="-487" y="${y}" width="974" height="${h + 4}"/></clipPath></defs><g class="drapes" clip-path="url(#proscenium)">${[-1, 1].map((d) => group(-d * 2, y, d + " 1", '<g class="halfCurtain">' + cloth + "</g>")).join("")}</g>`;
}
function backgroundFans(w, h, lip, sx) {
  return (
    '<g class="npcRow">' +
    rep(9, (n) => {
      const c = ["#7776ae", "#655d9d", "#9991c1"][n % 3];
      const x = (n - 4) * Math.min(187, w / 9);
      const glow = group(
        n % 2 ? 42 : -44,
        -5,
        1,
        '<g class="glowstick">' +
          path(
            "M0 9V-31",
            "none",
            ["#92efff", "#ffd86b", "#f8859b"][n % 3],
            7,
          ) +
          "</g>",
        n % 2 ? 24 : -28,
      );
      return group(
        x,
        lip + 82 + (n % 3) * 10,
        Math.min(1.05, w / 1250),
        `<g class="fan" style="--delay:${-n * 0.2}s">${glow}${dot(0, 54, 62, c, 48)}${path("M-39 0Q-85 -25 -53 3L57 5Q80 -20 36 0", "#ca84b7")}${dot(0, 0, 41, c, 27)}${rep(10, (k) => dot(33 * Math.cos(k * 0.628), 21 * Math.sin(k * 0.628), 14, c))}</g>`,
      );
    }) +
    "</g>"
  );
}
function fanSheep(i, accent) {
  const fur = audienceFleece[i % 6];
  const color = fanColor(i, accent);
  const stick = group(
    i % 2 ? 45 : -45,
    51,
    1,
    `<g class="glowstick">${path("M0 6V-35", "none", "#19183f", 11)}${path("M0 -6V-33", "none", color, 8)}${path("M1 -8V-31", "none", milk, 3)}</g>`,
    i % 2 ? 18 : -18,
  );
  const wool =
    dot(0, 0, 34, fur, 25) +
    rep(10, (k) =>
      dot(
        31 * Math.cos(k * 0.628),
        19 * Math.sin(k * 0.628),
        11 + (k % 3),
        fur,
      ),
    );
  return svg(
    128,
    102,
    group(
      64,
      0,
      1,
      stick +
        group(0, 93, 1.24, wool) +
        path(
          "M-27 37Q-77 16 -55 39Q-49 47 -26 42M29 35Q73 18 53 39Q49 46 25 43",
          "#ffc0ce",
          "#322557",
          2.6,
        ) +
        path("M-32 57Q-2 78 32 56L34 68Q4 90 -32 67Z", color, "#393055", 3) +
        group(0, 38, 1, wool) +
        path("M-36 32Q-32 0 0 5Q31 0 36 32", "none", "#302351", 8) +
        path("M-36 32Q-32 0 0 5Q31 0 36 32", "none", color, 4) +
        rep(
          2,
          (n) =>
            dot(n ? 38 : -38, 40, 9, color, 13) +
            dot(n ? 39 : -39, 39, 5, "#383567", 9),
        ) +
        path(
          "M-17 30q-2 -10 7 -8m10 22q2 -8 9 -4m5 -18q6 -4 7 2",
          "none",
          "#48377530",
          2,
        ),
    ),
    'aria-hidden="true"',
  );
}
function paintSeats(list, info) {
  // A reaction changes the room version but normally leaves every seat intact.
  const last = list.seating;
  if (
    last &&
    last.me === info.me &&
    last.people.length === info.people.length &&
    info.people.every(
      (p, i) =>
        p.id === last.people[i].id &&
        p.name === last.people[i].name &&
        p.accent === last.people[i].accent,
    )
  )
    return;
  list.seating = { me: info.me, people: info.people };
  const first = !list.childElementCount;
  // Preserve each guest's element, animation phase and scroll position across polls.
  const active = new Map(
    Array.from(list.children, (el) => [+el.dataset.fan, el]),
  );
  let mine;
  const artist = list.closest(".artistView");
  for (const p of info.people) {
    let seat = active.get(p.id);
    if (!seat) {
      seat = document.createElement("div");
      seat.className = "fanSeat";
      seat.dataset.fan = p.id;
      list.append(seat);
    }
    const color = fanColor(p.id, p.accent);
    if (seat.dataset.color !== color) {
      seat.dataset.color = color;
      seat.innerHTML =
        "<span></span>" +
        (artist ? facingFan(p.id, p.accent) : fanSheep(p.id, p.accent));
    }
    const label = seat.firstElementChild;
    if (label.textContent !== p.name) label.title = label.textContent = p.name;
    if (p.id === info.me) {
      seat.classList.add("isMe");
      mine = seat;
    }
    active.delete(p.id);
  }
  for (const stale of active.values()) stale.remove();
  if (first && mine)
    list.scrollLeft =
      mine.offsetLeft - list.clientWidth / 2 + mine.clientWidth / 2;
}
function attachAudience(sec) {
  sec.insertAdjacentHTML(
    "beforeend",
    `<div class="frontRow" aria-label="${audienceTitle()}"></div>`,
  );
  refreshSeats();
}
function hopGuest(id) {
  const seat = $('.fanSeat[data-fan="' + id + '"]');
  if (!seat || prefs.still) return;
  seat.animate(
    [
      { transform: "translateY(0)" },
      { transform: "translateY(-9%) rotate(6deg)" },
      { transform: "translateY(0)" },
      { transform: "translateY(-5%) rotate(-4deg)" },
      { transform: "translateY(0)" },
    ],
    { duration: 650 },
  );
}
function sendFanEvent(kind, index) {
  if (!venue.joined()) return;
  const nonce = uid();
  venue.sent.add(nonce);
  setTimeout(() => venue.sent.delete(nonce), 8000);
  hopGuest(venue.state.me);
  hallCall("event", { kind, index, nonce }).catch(() => {});
}
let micVoice,
  lastPerformance = 0;
function sheepSolo(index, kind) {
  const sheep = $('.chordSinger[data-sheep="' + index + '"]');
  if (!sheep || $(".houseClosed")) return;
  const check = kind === "mic";
  const body = sheep.querySelector(".chordSheep") || sheep;
  if (!prefs.still)
    body.animate(
      check
        ? [
            { transform: "none" },
            { transform: "rotate(-7deg) translateY(-6px)" },
            { transform: "rotate(8deg)" },
            { transform: "rotate(-5deg) translateY(-9px)" },
            { transform: "none" },
          ]
        : [0, 11, -11, 13, -10, 6, 0].map((deg) => ({
            transform: `rotate(${deg}deg) translateY(${deg > 0 ? -6 : 0}px)`,
          })),
      { duration: check ? 880 : 1060, easing: "ease-in-out" },
    );
  clearTimeout(sheep.restore);
  sheep.classList.add("testing");
  sheep.restore = setTimeout(() => sheep.classList.remove("testing"), 820);
  if (!check || $(".showtime.live") || Date.now() - lastPerformance < 360)
    return;
  lastPerformance = Date.now();
  micVoice ??= choir(audio, live.guitar);
  const note = 58 + (index % 8),
    t = audio.currentTime + 0.018;
  micVoice(note, "a", t, 0.24, 0.145, 0);
  micVoice(note + 5, "o", t + 0.32, 0.35, 0.14, 0);
}
function enableSingers(el) {
  const svg = el.querySelector(".festival");
  svg.removeAttribute("aria-hidden");
  for (const singer of el.querySelectorAll(".chordSinger")) {
    const index = Number(singer.dataset.sheep);
    const tag = tr(
      "Tap for a mic check or a dance",
      "Chạm để thử mic hoặc nhảy",
    );
    singer.setAttribute("role", "button");
    singer.setAttribute("tabindex", $(".houseClosed") ? "-1" : "0");
    singer.setAttribute("aria-label", chords[index] + " · " + tag);
    singer.onclick = () => {
      if ($(".houseClosed")) return;
      audio.resume();
      const kind = singer.dataset.last === "mic" ? "dance" : "mic";
      singer.dataset.last = kind;
      sheepSolo(index, kind);
      sendFanEvent(kind, index);
    };
    singer.onkeydown = (e) => {
      if (["Enter", " "].includes(e.key)) {
        e.preventDefault();
        singer.onclick();
      }
    };
    for (const [cls, rx, ry, cy] of [
      [".vowel", 9, 7.6, 19],
      [".tongue", 5, 2.25, 23.6],
    ]) {
      const shape = singer.querySelector(cls);
      shape.setAttribute("rx", rx);
      shape.setAttribute("ry", ry);
      shape.setAttribute("cy", cy);
    }
  }
}

let prepStage,
  guestMix = 0;
function mountWarmup() {
  prepStage?.destroy();
  const sec = $("section");
  sec.className = "showtime concertRoom soundCheck";
  sec.style.setProperty("--beat", ".65s");
  sec.innerHTML = `<div class="scenery"></div>
 <span class="mixPick roomBadge">${icon("Radio")}<span>${liveTitle()}</span><i></i><b class="fanTotal">0</b></span>
 <div class="callBoard"><div class="showKicker"></div><strong class="showName"></strong><div class="callStatus" role="status"></div><button class="startEarly" hidden>${icon("Play")}${tr("Start now", "Bắt đầu ngay")}</button></div>
 <div id="lyric"></div><div class="concertDock"><div class="cheers" role="group" aria-label="${tr("Cheer for the band", "Cổ vũ ban nhạc")}"></div></div>`;
  attachAudience(sec);
  installReactions(sec);
  if (spectator) {
    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "dressFan";
    edit.hidden = true;
    edit.onclick = () => dressFan(venue.state);
    sec.querySelector(".concertDock").append(edit);
  }
  const stage = sec.querySelector(".scenery"),
    board = $(".callBoard"),
    kicker = $(".showKicker"),
    name = $(".showName"),
    status = $(".callStatus"),
    start = $(".startEarly");
  let stageNo = -1,
    chosen = [],
    renderKey,
    detail = tr("Preparing the song…", "Đang chuẩn bị nhạc…"),
    counter = 0,
    curtainEnd = 0,
    previousLabel;
  let lastArt;
  function draw() {
    const h = sec.clientHeight;
    if (!h || !sec.clientWidth || !sec.isConnected) return;
    const pad = Math.max(
      0,
      $(".progress").getBoundingClientRect().bottom + 8 - 0.042 * h,
    );
    const sizeKey = [renderKey, pad, h, sec.clientWidth].join("/");
    if (lastArt === sizeKey) return;
    lastArt = sizeKey;
    const scene = concertArt(
      sec.clientWidth,
      h,
      { chosen, venue: true, warmup: true },
      pad,
    );
    stage.innerHTML = scene.art;
    for (const prop of ["lip", "stageCenter", "warmCenter", "unit"])
      sec.style.setProperty("--" + prop, scene[prop] + "px");
    if (!sec.classList.contains("houseClosed")) enableSingers(stage);
  }
  const observer = new ResizeObserver(draw);
  observer.observe(sec);
  function tick() {
    const info = venue.state;
    if (stageNo !== 4) return;
    const t = venue.now();
    // A resized SVG or a background tab must not replay the closing motion.
    if (curtainEnd && Date.now() >= curtainEnd) {
      sec.classList.remove("drawingCurtain");
      curtainEnd = 0;
    }
    const until = info?.until || 0;
    const at = counter || info?.starts || 0;
    const remain = Math.max(0, Math.ceil((until - t) / 1000));
    const num = at ? Math.ceil((at - t) / 1000) : 0;
    const notReady = spectator && !info?.attending;
    const count = num > 0 && num <= 3 && prepStage?.ready;
    const open = remain > 0 && !spectator && !at;
    start.hidden = !open;
    board.classList.toggle("counting", !!count);
    if (count && num !== previousLabel && !prefs.still)
      name.animate(
        [
          { transform: "scale(.55)", opacity: 0 },
          { transform: "scale(1.12)", opacity: 1, offset: 0.46 },
          { transform: "scale(1)", opacity: 1 },
        ],
        { duration: 410 },
      );
    previousLabel = num;
    const set = (el, text) => {
      if (el.textContent !== text) el.textContent = text;
    };
    set(
      kicker,
      notReady
        ? liveTitle()
        : count
          ? tr("Showtime", "Giờ diễn")
          : remain
            ? tr("Doors open", "Đang đón khách")
            : tr("Backstage", "Hậu trường"),
    );
    set(
      name,
      notReady
        ? info?.title || "DOOME"
        : count
          ? String(num)
          : remain
            ? Math.floor(remain / 60) +
              ":" +
              String(remain % 60).padStart(2, "0")
            : tr("Sound check", "Thử âm thanh"),
    );
    set(
      status,
      notReady
        ? tr("Tap Ready to join the concert.", "Bấm Sẵn sàng để vào buổi diễn.")
        : count
          ? ""
          : !venue.online && info
            ? tr("Reconnecting…", "Đang kết nối lại…")
            : detail,
    );
  }
  function sync(info) {
    const key = JSON.stringify([info.stage, info.title, ...info.picks]);
    stageNo = info.stage;
    if (renderKey === key) return;
    const initial = !renderKey;
    renderKey = key;
    const closing = stageNo === 4;
    sec.classList.toggle("houseClosed", closing);
    curtainEnd =
      closing && !(info.mixed || info.starts) ? Date.now() + 1000 : 0;
    sec.classList.toggle("drawingCurtain", !!curtainEnd);
    chosen = info.picks;
    if (closing && !initial) {
      stage.querySelector(".festival")?.setAttribute("aria-hidden", "true");
      for (const singer of stage.querySelectorAll(".chordSinger"))
        singer.setAttribute("tabindex", "-1");
    } else draw();
    if (!closing) {
      sec.classList.toggle("arrived", !!chosen.length);
      board.classList.remove("counting");
      kicker.textContent = chosen.length
        ? tr("Sound check", "Thử mic")
        : tr("Coming up", "Sắp diễn");
      name.textContent = info.title || "DOOME";
      status.textContent = chosen.length
        ? tr(
            "Tap a sheep for a mic check or a dance",
            "Chạm vào cừu để thử mic hoặc nhảy",
          )
        : tr(
            "The band arrives after Stage 1",
            "Ban nhạc sẽ ra sân khấu sau chặng 1",
          );
    }
    $("#lyric").textContent = closing
      ? info.title
      : tr(
          [
            "Waiting for the musicians",
            "Choosing the band",
            "Writing lyrics",
            "Playing bass",
          ],
          [
            "Đang đợi người chơi",
            "Đang chọn ban nhạc",
            "Đang viết lời",
            "Đang chơi bass",
          ],
        )[stageNo];
    tick();
  }
  start.onclick = async () => {
    start.disabled = true;
    try {
      await hallCall("skip");
    } catch {
      toast(tr("Please retry.", "Thử lại nhé."));
    } finally {
      start.disabled = false;
    }
  };
  const timer = setInterval(tick, 90);
  prepStage = {
    sync,
    report: (text) => {
      detail = text;
      tick();
    },
    schedule: (at) => {
      counter = at;
      tick();
    },
    destroy() {
      clearInterval(timer);
      observer.disconnect();
      if (prepStage === this) prepStage = null;
    },
  };
  sync(
    spectator
      ? venue.state || { stage: 0, picks: [], title: "DOOME" }
      : showProgress(),
  );
}
async function loadLiveMix(stamp) {
  guestMix = stamp;
  try {
    const result = await hallCall("score");
    if (!result.score || result.mixed !== stamp || guestMix !== stamp) return;
    const { game, mix, plan } = result.score;
    s = game;
    s.stage = 4;
    mixChoice = mix;
    songPlan = plan;
    await finalSong();
  } catch {
    if (guestMix === stamp) guestMix = 0;
  }
}
async function openCurtain(prep, record) {
  if (!spectator) await venue.pending;
  if (prep !== prepStage) return;
  prep.ready = true;
  prep.report(tr("Getting everyone in tune…", "Đang đồng bộ buổi diễn…"));
  if (venue.joined()) {
    if (spectator) await hallCall("ready", { mixed: guestMix });
    else {
      const { names, picks, bass, voices, notes } = s;
      await hallCall("mix", {
        ...record,
        rev: s.v,
        game: { names, picks, bass, voices, notes },
      });
    }
  }
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const local = venue.joined() ? 0 : venue.now() + 3190;
  if (local) prep.schedule(local);
  while (prepStage === prep) {
    const at = local || venue.state?.starts;
    if (at && venue.now() >= at) return at;
    if (!at && venue.state?.until > venue.now())
      prep.report(tr("Waiting for the audience", "Đang chờ khán giả"));
    else if (!at)
      prep.report(tr("Syncing the band…", "Đang đồng bộ ban nhạc…"));
    if (venue.stopped || (!local && Date.now() - venue.lastSeen > 22000))
      throw Error("Lost concert connection");
    await wait(at ? Math.min(70, Math.max(5, at - venue.now())) : 170);
  }
}
function liveGuestControls() {
  const share = $(".shareButton");
  share.onclick = async () => {
    try {
      await navigator.clipboard.writeText(audienceURL(spectator));
      toast(tr("Audience link copied", "Đã chép liên kết khán giả"));
    } catch {
      modal(audienceTitle(), '<input class="copyFallback" readonly>');
      const field = $(".copyFallback");
      field.value = audienceURL(spectator);
      field.select();
    }
  };
  share.title = tr("Copy audience link", "Chép liên kết khán giả");
  share.setAttribute("aria-label", share.title);
  share.removeAttribute("aria-haspopup");
  $(".downloadButton").remove();
  $(".guestMix").innerHTML =
    icon("Radio") +
    `<span>${tr("Audience", "Khán giả")}</span> <b class="fanTotal"></b>`;
  refreshSeats();
}
function offerAudioSync(sec, at, duration, play) {
  const activate = document.createElement("button");
  activate.className = "enableAudio btn primary";
  activate.innerHTML =
    icon("Volume2") + tr("Tap to hear the show", "Chạm để bật âm thanh");
  activate.onclick = () => {
    audio.resume();
    play(Math.max(0, (venue.now() - at) / 1000) % duration);
    activate.remove();
  };
  sec.append(activate);
}
