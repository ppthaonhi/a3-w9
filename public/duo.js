// New Duo games from a private development preview must originate on the public
// game. LAN copies stay on their own server. Never carry saves or player tokens.
const publicFarmOrigin = "https://doome-music-farm.ampleopossum1.chatgpt.site";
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
  if (!isOwnerPreview) return room("create", { title: s.title });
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
  room("create", { title: s.title });
}
// Only the room's address goes in a link. A player's access token stays on their device.
function duoAddress(id, ref) {
  const url = new URL("/", location.origin);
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
  if (error === "Phòng đã đủ người")
    return tr(
      "Both places are taken. Ask your friend for a new link.",
      "Phòng đã đủ hai người. Nhờ bạn gửi link phòng mới nhé.",
    );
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
  const prior = saves().filter(
    (v) =>
      v.id === info.code && v.token && (!info.ref || v.s.invite === info.ref),
  );
  const guest = prior.find((v) => v.me === 1),
    host = prior.find((v) => v.me === 0);
  const use = async (v) => {
    if (busy) return;
    await resumeGame(v.key);
    if (id === info.code) clearInvite();
  };
  if (!message && guest && (!host || sessionStorage.activeSong !== host.key))
    return use(guest);
  const name =
    host && nameLocal === host.s.names[0]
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
 ${host ? `<button class="returnHost" type="button">${tr("Reopen as host", "Vào lại với vai trò chủ phòng")}</button>` : ""}
 </form>`,
  );
  if (host) $(".returnHost").onclick = () => use(host);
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
    if (guest && !message) return use(guest);
    nameLocal = $("#guestName").value.trim() || name;
    room("join", info);
  };
}
function joinFromLobby() {
  const input = $(".join input");
  const info = parseInvite(input.value);
  if (!info)
    return toast(
      tr(
        "Enter a code like A-123 or paste an invite link.",
        "Nhập mã như A-123 hoặc dán link mời.",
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
  if (
    input.value.includes("?") ||
    saves().some((v) => v.id === info.code && v.me === 1)
  )
    return invitePrompt(info);
  audio.resume();
  room("join", info);
}
async function room(a, options = null) {
  if (busy) return;
  const join = a === "join";
  const code = join ? options.code : undefined;
  const key = "doome.ticket." + code + "." + (options?.ref || "");
  const x = join
    ? { invite: options.ref || "", ticket: sessionStorage[key] || uid() }
    : options;
  if (join) sessionStorage[key] = x.ticket;
  const form = $(".joinDuo");
  const report = (error) => {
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
    id = r.id;
    me = r.p;
    token = r.token;
    s = r.s;
    clearInvite();
    beginSave();
    if (join) sessionStorage.removeItem(key);
    if (s.stage) {
      dialog.close();
      render();
    } else invite();
    if (s.stage !== 4) poll();
  } catch {
    report("offline");
  } finally {
    done();
    if (form) form.querySelector(".joinNow").disabled = false;
    busy = false;
  }
}
// Artwork for the lobby button. The scannable QR keeps its standard finders.
function inviteArtwork(room, invite) {
  const corner = (x, y) =>
    group(
      x,
      y,
      1,
      `<rect width="3" height="3" rx=".24"/>
       <rect x=".55" y=".55" width="1.9" height="1.9" rx=".09" fill="white"/>
       <rect x="1" y="1" width="1" height="1" rx=".06" fill="${red}"/>`,
    );
  const tiles = farmQRLink
    .previewCells(room, invite)
    .map(([x, y]) => `<rect x="${x}" y="${y}" width="1" height="1" rx=".23"/>`)
    .join("");
  return svg(
    13,
    13,
    corner(0, 0) +
      corner(10, 0) +
      corner(0, 10) +
      tiles +
      dot(6.5, 6.5, 1.7, "#a3dbea") +
      group(6.5, 6.55, 0.037, sheepHead(11)),
    `class="inviteArtwork" fill="${ink}" aria-hidden="true"`,
  );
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
  const tile = $(".roomQR");
  withQR(tile, link);
  const zoom = document.createElement("button");
  zoom.type = "button";
  zoom.className = "zoomCode";
  zoom.innerHTML = inviteArtwork(id, s.invite);
  const caption = document.createElement("span");
  caption.className = "qrCaption";
  tile.replaceWith(zoom);
  zoom.append(tile, caption);
  function showCode(open) {
    dialog.classList.toggle("scanMode", open);
    zoom.setAttribute("aria-expanded", String(open));
    const label = open
      ? tr("Back to room", "Về phòng")
      : tr("Show QR code", "Hiện mã QR");
    zoom.setAttribute("aria-label", label);
    caption.innerHTML = icon(open ? "ArrowLeft" : "Eye") + label;
  }
  showCode(false);
  zoom.onclick = () => showCode(!dialog.classList.contains("scanMode"));
  const extra = document.createElement("div");
  extra.className = "roomExtra";
  extra.innerHTML = `<p>${icon("Music2")} ${esc(s.title || "Duo")}</p><button class="btn copyRoom">${icon("Link")}${tr("Copy invite link", "Chép liên kết mời")}</button>
 <input class="copyFallback" readonly aria-label="${tr("Invite link", "Link mời")}">`;
  dialog.append(extra);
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
      button.innerHTML =
        icon("Copy") +
        tr("Select and copy below", "Chọn và chép link bên dưới");
    }
  };
}
