// New Duo games from a private development preview must originate on the public
// game. LAN copies stay on their own server. Never carry saves or player tokens.
const publicFarmOrigin = farmHost.worker;
const isOwnerPreview = location.hostname.endsWith(".preview.chatgpt.site");
function farmWindow() {
  if (
    typeof window !== "undefined" &&
    window.frameElement?.id === "farmLandscape"
  )
    return window.parent;
  return { location };
}
function resetGameURL() {
  history.replaceState(null, "", location.pathname);
  if (window.frameElement?.id === "farmLandscape")
    window.parent.history.replaceState(null, "", location.pathname);
}
function startDuo() {
  if (!isOwnerPreview)
    return room("create", { title: s.title, showKey: s.showKey });
  const hash = new URLSearchParams({ name: nameLocal, title: s.title, lang });
  farmWindow().location.assign(publicFarmOrigin + "/#new-duo?" + hash);
}
function openDuoHandoff() {
  const options = new URLSearchParams(location.hash.split("?")[1]);
  resetGameURL();
  nameLocal = options.get("name")?.trim().slice(0, 18) || nameLocal;
  s.title = options.get("title")?.trim().slice(0, 64) || "";
  if (!prefs.lang && options.get("lang") === "vi") {
    lang = "vi";
    applyPrefs();
    lobby();
  }
  room("create", { title: s.title, showKey: s.showKey });
}
// Only the room's address goes in a link. A player's access token stays on their device.
function duoAddress(id, ref) {
  const url = new URL(farmHost.home);
  url.searchParams.set("room", id);
  if (ref) url.searchParams.set("invite", ref);
  return url.href;
}
function parseInvite(input) {
  let raw = String(input || "").trim(),
    ref = "";
  try {
    if (
      /^https?:\/\//i.test(raw) ||
      raw.startsWith("?") ||
      raw.startsWith("/")
    ) {
      let url = new URL(raw, location.origin);
      const expanded = farmQRLink.expand(url.pathname);
      if (expanded) url = new URL(expanded, location.origin);
      raw = url.searchParams.get("room") || "";
      ref = url.searchParams.get("invite") || "";
    }
  } catch {
    return null;
  }
  const code = raw
    .toUpperCase()
    .replace(/[\s\u200b\u2010-\u2015-]/g, "")
    .match(/^([A-Z])(\d{3})$/);
  if (!code || (ref && !/^[\w-]{24}$/.test(ref))) return null;
  return { code: code[1] + "-" + code[2], ref };
}
function inviteError(error) {
  if (error === "Không tìm thấy phòng")
    return tr(
      "This invite has expired or the code is incorrect. Ask the host for a new link.",
      "Lời mời đã hết hạn hoặc sai mã. Hãy xin chủ phòng link mới.",
    );
  if (error === "Slow down")
    return tr(
      "Too many attempts. Try again in a minute.",
      "Thử lại sau một phút nhé.",
    );
  return tr(
    "Could not reach the room. Check your connection and try again.",
    "Chưa kết nối được phòng. Kiểm tra mạng và thử lại nhé.",
  );
}
function clearInvite() {
  resetGameURL();
  const field = $(".join input");
  if (field) field.value = "";
}
// A saved token resumes a seat directly. Changing devices requires the partner's approval.
function savedDuo(info) {
  return saves().filter(
    (v) =>
      v.token &&
      v.id === info.code &&
      (!info.ref || v.s.invite === info.ref) &&
      (info.ref || v.s.stage !== 4 || Date.now() - v.time < 86400000),
  );
}

function invitePrompt(info, message = "") {
  if (!info) {
    clearInvite();
    modal(
      tr("Invalid invite", "Link mời không hợp lệ"),
      `<p>${tr("Open the full link or enter the room code in the lobby.", "Mở lại link đầy đủ hoặc nhập mã phòng ở sảnh.")}</p>` +
        btn(tr("Lobby", "Về sảnh"), "dialog.close()", "House", "btn primary"),
    );
    return;
  }
  const prior = savedDuo(info);
  if (!message && prior.length) {
    const active = prior.find((v) => v.key === sessionStorage.activeSong);
    if (!active && new Set(prior.map((v) => v.me)).size > 1) {
      const players = [0, 1].map((p) => prior.find((v) => v.me === p));
      modal(
        tr("Rejoin Duo", "Vào lại Duo"),
        `<div class="joinDuo">${players.map((v) => `<button class="btn">${icon("Play")}P${v.me + 1} · ${esc(v.s.names[v.me])}</button>`).join("")}</div>`,
      );
      dialog
        .querySelectorAll(".joinDuo button")
        .forEach(
          (b, i) => (b.onclick = () => resumeGame(players[i].key, info)),
        );
      return;
    }
    const saved = active || prior[0];
    // A second tab on a shared device can still take an unclaimed partner seat.
    if (
      info.ref &&
      saved.me === 0 &&
      !saved.s.stage &&
      saved.s.names.length === 1
    ) {
      modal(
        tr("Your Duo room", "Phòng Duo của bạn"),
        `<p>${esc(saved.s.title)} · ${info.code}</p>
        <div class="joinDuo"><button class="btn primary reopenRoom">${icon("Play")}${tr("Rejoin as", "Vào lại với tên")} ${esc(saved.s.names[0])}</button>
        <button class="btn otherPlayer">${icon("Users")}${tr("Join as the second player", "Vào với vai trò người chơi thứ hai")}</button></div>`,
      );
      $(".reopenRoom").onclick = () => resumeGame(saved.key, info);
      $(".otherPlayer").onclick = () =>
        invitePrompt(
          info,
          tr("Choose your own name.", "Chọn tên của bạn nhé."),
        );
      return;
    }
    return resumeGame(saved.key, info);
  }
  const name = prior.some((v) => v.s.names[0] === nameLocal)
    ? freshSuggestion("name", nameLocal)
    : nameLocal;
  $(".join input").value = info.code;
  modal(
    tr("Duo invitation", "Lời mời Duo"),
    `<form class="joinDuo">
 <div class="duoMark" aria-hidden="true">${dressed(0)}${dressed(8)}</div>
 <div class="invitedCode">${tr("Room", "Phòng")} <strong>${info.code}</strong></div>
 ${randomField(tr("Your name", "Tên của bạn"), "guestName", name, 18, "name")}
 <p class="joinStatus" role="status">${esc(message)}</p>
 <button type="submit" class="btn primary joinNow">${icon("Users")}${tr("Join Duo", "Vào phòng Duo")}</button>
 </form>`,
  );
  const form = $(".joinDuo");
  const close = dialog.querySelector(".close");
  close.onclick = () => {
    if (!busy) {
      clearInvite();
      dialog.close();
    }
  };
  dialog.oncancel = (e) => {
    if (busy) e.preventDefault();
    else clearInvite();
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    if (busy) return;
    audio.resume();
    nameLocal = $("#guestName").value.trim() || name;
    room("join", info);
  };
}
// Musicians sometimes enter the six-character code they saw in the stage
// header. Offer their own saved seat, but never use a listener pass as auth.
function openAudienceOrDuo(ticket) {
  const watch = () => farmWindow().location.assign(audienceURL(ticket));
  const saved = saves().find(
    (v) => v.id && v.token && v.audienceTicket === ticket,
  );
  if (!saved) return watch();
  modal(
    esc(saved.s.title || "Duo"),
    `<div class="joinDuo">
    <button type="button" class="btn primary resumeBand">${icon("Users")}${tr("Rejoin Duo", "Vào lại Duo")} · ${esc(saved.id)}</button>
    <button type="button" class="btn watchInstead">${icon("Headphones")}${tr("Join the audience", "Vào xem biểu diễn")}</button></div>`,
  );
  $(".resumeBand").onclick = () =>
    invitePrompt({ code: saved.id, ref: saved.s.invite });
  $(".watchInstead").onclick = watch;
}
async function joinFromLobby() {
  const input = $(".join input");
  const code = input.value.trim().toUpperCase().replace(/\s/g, "");
  if (/^[A-HJ-NP-Z2-9]{6}$/.test(code)) {
    if (input.disabled) return;
    const button = input.form.querySelector("button");
    button.disabled = input.disabled = true;
    const finish = busySheep(
      tr("Finding the show…", "Đang tìm buổi diễn…"),
      180,
    );
    try {
      const { ticket } = await studioRequest("show", {
        a: "findAudience",
        code,
      });
      if (input.isConnected && /^[\w-]{24}$/.test(ticket))
        openAudienceOrDuo(ticket);
    } catch (error) {
      toast(
        error.message === "404"
          ? tr(
              "Check the guest code. This show may have ended.",
              "Kiểm tra mã khách. Có thể buổi diễn đã kết thúc.",
            )
          : tr(
              "Can’t reach the show. Try again.",
              "Chưa vào được buổi diễn. Thử lại nhé.",
            ),
      );
    } finally {
      finish();
      button.disabled = input.disabled = false;
    }
    return;
  }
  try {
    const link = new URL(input.value);
    const watch = link.searchParams.get("watch");
    if (
      watch &&
      /^[\w-]{24}$/.test(watch) &&
      [
        location.origin,
        publicFarmOrigin,
        "https://ppthaonhi.github.io",
      ].includes(link.origin)
    ) {
      return openAudienceOrDuo(watch);
    }
  } catch {}
  const info = parseInvite(input.value);
  if (!info)
    return toast(
      tr(
        "Enter a Duo code, a six-character guest code or an invite link.",
        "Nhập mã Duo, mã khách 6 ký tự hoặc link mời.",
      ),
    );
  if (isOwnerPreview && !input.value.includes(location.hostname)) {
    farmWindow().location.assign(
      duoAddress(info.code, info.ref).replace(
        location.origin,
        publicFarmOrigin,
      ),
    );
    return;
  }
  if (input.value.includes("?") || info.ref || savedDuo(info).length)
    return invitePrompt(info);
  audio.resume();
  room("join", info);
}
// Hold the join ticket until the acknowledgement AND the save have landed.
// A dropped response followed by a new tab must retry with the same ticket.
function joinTicket(code, ref) {
  const key = "doome.pendingDuo";
  let cached;
  try {
    cached = JSON.parse(localStorage.getItem(key));
  } catch {}
  const previous =
    cached?.code === code &&
    Date.now() - cached.time < 86400000 &&
    (!ref || !cached.ref || cached.ref === ref);
  const ticket = previous
    ? cached.ticket
    : sessionStorage["doome.ticket." + code + "." + ref] || uid();
  try {
    localStorage.setItem(
      key,
      JSON.stringify({ code, ref, ticket, time: Date.now() }),
    );
  } catch {}
  return ticket;
}
async function room(a, options = null) {
  if (busy) return;
  const join = a === "join";
  const code = join ? options.code : undefined;
  const key = "doome.ticket." + code + "." + (options?.ref || "");
  const x = join
    ? { invite: options.ref || "", ticket: joinTicket(code, options.ref || "") }
    : options;
  if (join) sessionStorage[key] = x.ticket;
  const form = $("dialog[open] form.joinDuo");
  const report = (error) => {
    if (join && error === "Phòng đã đủ người") {
      sessionStorage.removeItem(key);
      try {
        if (
          JSON.parse(localStorage.getItem("doome.pendingDuo"))?.ticket ===
          x.ticket
        )
          localStorage.removeItem("doome.pendingDuo");
      } catch {}
      return offerMove(options);
    }
    if (form)
      form.querySelector(".joinStatus").textContent = inviteError(error);
    else if (join) invitePrompt(options, inviteError(error));
    else toast(roomError(error));
  };
  busy = true;
  if (form) {
    form.querySelector(".joinStatus").textContent = "";
    form.querySelector(".joinNow").disabled = true;
  }
  const done = busySheep(
    join
      ? tr("Joining the room…", "Đang vào phòng…")
      : tr("Creating the room…", "Đang tạo phòng…"),
    0,
  );
  try {
    const r = await api(a, x, code);
    if (r.error || !r.s) return report(r.error);
    if (join) globalThis.farmUsage?.measure("duoJoin");
    const saved = enterDuo(r);
    if (join && saved) {
      sessionStorage.removeItem(key);
      try {
        if (
          JSON.parse(localStorage.getItem("doome.pendingDuo"))?.ticket ===
          x.ticket
        )
          localStorage.removeItem("doome.pendingDuo");
      } catch {}
    }
  } catch {
    report("offline");
  } finally {
    done();
    if (form) form.querySelector(".joinNow").disabled = false;
    busy = false;
  }
}
function enterDuo(r) {
  id = r.id;
  me = r.p;
  token = r.token;
  nameLocal = r.s.names[me] || nameLocal;
  roomGone = false;
  adoptShow(r.s.showKey);
  s = r.s;
  clearInvite();
  const saved = beginSave();
  if (s.stage) {
    dialog.close();
    render(true);
  } else invite();
  poll();
  return saved;
}
async function renewInvite(button) {
  if (me !== 0 || s.stage || button.disabled) return;
  button.disabled = true;
  button.setAttribute("aria-busy", "true");
  button.innerHTML = icon("LoaderCircle");
  try {
    await act("rotateInvite", { invite: s.invite });
  } finally {
    if (button.isConnected) {
      button.innerHTML = icon("Dices");
      button.removeAttribute("aria-busy");
      button.disabled = false;
    } else if (!s.stage && dialog.open) {
      $(".rollInvite")?.focus({ preventScroll: true });
    }
  }
}
function sharedRoomLink() {
  const link = duoAddress(id, s.invite);
  const zoom = $(".zoomCode");
  const caption = zoom.querySelector(".qrCaption");
  withQR(zoom.querySelector(".roomQR"), link);
  function showCode(open) {
    dialog.classList.toggle("scanMode", open);
    zoom.setAttribute("aria-expanded", String(open));
    const label = open
      ? tr("Back to room", "Về phòng")
      : tr("Enlarge QR code", "Phóng to mã QR");
    zoom.setAttribute("aria-label", label);
    caption.innerHTML =
      icon(open ? "ArrowLeft" : "Search") +
      (open ? label : tr("Enlarge", "Phóng to"));
  }
  showCode(false);
  zoom.onclick = () => showCode(!dialog.classList.contains("scanMode"));
  const extra = document.createElement("div");
  extra.className = "roomExtra";
  extra.innerHTML = `<button class="btn copyRoom" aria-label="${tr("Copy Duo link", "Chép liên kết Duo")}">${icon("Link")}${tr("Copy link", "Chép liên kết")}</button>
 <input class="copyFallback" hidden readonly aria-label="${tr("Invite link", "Link mời")}">`;
  dialog.querySelector(".pairInfo").append(extra);
  const input = extra.querySelector("input"),
    button = extra.querySelector("button");
  input.value = link;
  input.onclick = input.onfocus = () => input.select();
  if (navigator.share) {
    const share = document.createElement("button");
    share.className = "btn shareRoom";
    share.setAttribute(
      "aria-label",
      tr("Share invite link", "Chia sẻ lời mời"),
    );
    share.innerHTML = icon("Share2");
    button.after(share);
    share.onclick = async () => {
      try {
        await navigator.share({ title: "DOOME Duo", url: link });
      } catch (e) {
        if (e.name !== "AbortError") {
          input.hidden = false;
          input.focus();
          input.select();
        }
      }
    };
  }
  button.onclick = async () => {
    try {
      await navigator.clipboard.writeText(link);
      button.innerHTML = icon("Check") + tr("Link copied", "Đã chép link");
    } catch {
      input.hidden = false;
      input.focus();
      input.select();
      button.innerHTML = icon("Copy") + tr("Copy below", "Chép bên dưới");
    }
  };
}
