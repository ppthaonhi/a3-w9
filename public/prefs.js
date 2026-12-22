const prefs = JSON.parse(localStorage.doomeSettings || "{}");
// Retired play controls use game defaults. Keep server-only privacy choices.
for (const key of ["octave", "duoSound", "trails", "flow"]) delete prefs[key];
if (prefs.notation === "custom") prefs.notation = "letters";
prefs.emoteSound ??= true;
let lang = prefs.lang || "en";
const tr = (en, vi) => (lang === "en" ? en : vi);
function applyPrefs() {
  document.documentElement.lang = lang;
  document.title = "DOOME • " + tr("Music Farm", "Nông trại âm nhạc");
  document.body.classList.toggle("still", !!prefs.still);
  document.documentElement.style.setProperty(
    "--size",
    (prefs.size || 90) / 100,
  );
  localStorage.doomeSettings = JSON.stringify(prefs);
}
applyPrefs();
function settingSegments(id, label, current, choices, action) {
  return `<div class="settingRow">
    <span id="${id}Label">${label}</span>
    <div class="settingSegments" id="${id}" role="group" aria-labelledby="${id}Label">
      ${choices
        .map(
          ([value, text]) =>
            `<button type="button" ${id === "language" ? `lang="${value}"` : ""} value="${value}" aria-pressed="${value === current}" onclick="${action}">${text}</button>`,
        )
        .join("")}
    </div>
  </div>`;
}
function chooseNotation(button) {
  setMusicOption("notation", button.value);
  for (const option of button.parentElement.children)
    option.setAttribute("aria-pressed", String(option === button));
}
function settings() {
  const level = muted ? 0 : vol;
  modal(
    tr("Settings", "Cài đặt"),
    `<div class="settingsGrid">
    ${settingSegments(
      "language",
      tr("Language", "Ngôn ngữ"),
      lang,
      [
        ["en", "English"],
        ["vi", "Tiếng Việt"],
      ],
      "switchLanguage(this.value)",
    )}
    ${settingSegments(
      "notation",
      tr("Note names", "Tên nốt"),
      prefs.notation || "letters",
      [
        ["letters", "C D E"],
        ["solfege", tr("Do Re Mi", "Đô Rê Mi")],
        ["hide", tr("Hide", "Ẩn")],
      ],
      "chooseNotation(this)",
    )}
    <label class="settingRow">${tr("Text size", "Cỡ chữ")}
      <input type="range" min="75" max="110" step="5" value="${prefs.size || 90}" oninput="prefs.size=+this.value;applyPrefs();this.nextElementSibling.textContent=this.value+'%'">
      <span aria-hidden="true">${prefs.size || 90}%</span>
    </label>
    <label class="settingRow">${tr("Volume", "Âm lượng")}
      <input type="range" min="0" max="1" step=".01" value="${level}" oninput="vol=+this.value;muted=!vol;volume();controls();this.nextElementSibling.textContent=Math.round(vol*100)+'%'" onchange="if(!muted)chord(0)">
      <span aria-hidden="true">${Math.round(level * 100)}%</span>
    </label>
    <label class="settingRow">${tr("Reduce motion", "Giảm hiệu ứng chuyển động")}<input type="checkbox" id="still" ${prefs.still ? "checked" : ""} onchange="setMusicOption('still',this.checked);if(this.checked)document.querySelectorAll('.noteTrace').forEach(el=>el.remove())"></label>
    <label class="settingRow">${tr("Emojis", "Biểu cảm")}<input type="checkbox" id="emojis" ${prefs.emojis !== false ? "checked" : ""} onchange="setMusicOption('emojis',this.checked)"></label>
    <label class="settingRow">${tr("Ask before deleting rooms", "Hỏi trước khi xoá phòng")}<input type="checkbox" id="askBeforeDelete" ${askBeforeDeleting() ? "checked" : ""} onchange="setDeletePrompt(this.checked)"></label>
    <label class="settingRow">${tr("Emote sound", "Âm thanh khi thả biểu cảm")}<input type="checkbox" id="emoteSound" ${prefs.emoteSound ? "checked" : ""} onchange="setMusicOption('emoteSound',this.checked)"></label>
 </div><div class="sourceLinks">
 <label class="privacyOpt"><input type="checkbox" ${globalThis.farmUsage?.enabled() ? "checked" : ""} ${globalThis.farmUsage?.disabled ? "disabled" : ""} onchange="farmUsage.change(this.checked)">${tr("Share usage statistics", "Chia sẻ thống kê sử dụng")}</label>
 <span class="hardwareFields privacyOpt" ${globalThis.farmUsage?.enabled() ? "" : "hidden"}>
 ${["brand", ...(globalThis.farmUsage?.device === "desktop" ? ["kind"] : [])]
   .map((k) => {
     const title =
       k === "brand"
         ? tr("Brand (optional)", "Hãng máy (tuỳ chọn)")
         : tr("Type (optional)", "Loại máy (tuỳ chọn)");
     return `<select aria-label="${title}" onchange="farmUsage.hardware('${k}',this.value)"><option value="">${title}</option>${(k === "brand" ? doomeMetrics.dimensions.brand : ["Laptop", "PC"]).map((v) => `<option ${farmUsage.selected(k) === v ? "selected" : ""} value="${v}">${v === "PC" ? tr("Desktop PC", "Máy bàn") : v === "Other" ? tr("Other", "Khác") : v}</option>`).join("")}</select>`;
   })
   .join("")}</span>
 <button type="button" class="privacyOpt linkOptions" onclick="browserOptions()">${tr("Link browsers · My IP", "Liên kết trình duyệt · IP của tôi")}</button>
 <a href="${farmHost.asset("privacy.txt")}" target="_blank" rel="noopener">${tr("Privacy", "Quyền riêng tư")}</a>
 <a href="${farmHost.asset("credits.txt")}" target="_blank">${tr("Credits", "Nguồn tham khảo")}</a></div>`,
  );
  dialog.scrollTop = 0;
}
function switchLanguage(v) {
  if (v === lang) return;
  lang = prefs.lang = v;
  applyPrefs();
  if (!screen && !id) nameLocal = freshSuggestion("name");
  if (screen) {
    saveProgress();
    farmWindow().location.reload();
    return;
  }
  const code = $(".join input")?.value;
  lobby(!$(".join"));
  if (code && $(".join input")) $(".join input").value = code;
  settings();
  $("#language [aria-pressed=true]")?.focus({ preventScroll: true });
}
let slot,
  triedBass = false,
  draftBook = {},
  draft,
  songPlan,
  mixChoice,
  playhead = 0;
let reviewedPlay = false;
let playKey,
  surveyKey,
  completedPlay = false;
const prefix = "doome.save.";
function saveProgress() {
  if (!slot || playingArchive) return;
  try {
    localStorage.setItem(
      slot,
      JSON.stringify({
        s,
        me,
        id,
        token,
        playKey,
        surveyKey,
        completedPlay,
        reviewedPlay,
        audienceTicket: id ? venue.state?.ticket : undefined,
        draft,
        draftBook,
        triedBass,
        songPlan,
        mixChoice,
        playhead,
        time: Date.now(),
      }),
    );
    sessionStorage.activeSong = slot;
    return true;
  } catch {
    toast(
      tr(
        "Storage full. Progress could not be saved.",
        "Bộ nhớ đầy, không lưu được tiến trình.",
      ),
    );
  }
}
function beginSave() {
  playKey = s.measures?.[me] || uid();
  surveyKey = uid();
  completedPlay = false;
  reviewedPlay = false;
  sessionStorage.removeItem("doome.lobby");
  draftBook = {};
  triedBass = false;
  slot = prefix + Date.now() + "." + Math.random().toString(36).slice(2);
  return saveProgress();
}
function saves() {
  return Object.keys(localStorage)
    .filter((k) => k.startsWith(prefix))
    .map((k) => ({ key: k, ...JSON.parse(localStorage[k]) }))
    .sort((a, b) => b.time - a.time);
}
// Read at click time so changing this in a different tab takes effect immediately.
function askBeforeDeleting() {
  return localStorage.getItem("doome.skipRoomPrompt") !== "yes";
}
function setDeletePrompt(ask) {
  if (ask) localStorage.removeItem("doome.skipRoomPrompt");
  else localStorage.setItem("doome.skipRoomPrompt", "yes");
}
function chooseSave() {
  const list = saves();
  if (!list.length) {
    dialog.close();
    lobby();
    return;
  }
  modal(tr("Continue", "Chơi tiếp"), '<div class="saveList"></div>');
  for (const v of list) {
    const row = document.createElement("button");
    row.className = "saveRow";
    const title = v.id
      ? (v.s.stage < 4 ? tr("Rejoin Duo ", "Vào lại Duo ") : "Duo ") +
        v.id +
        " · " +
        (v.s.names[v.me] || "P" + (v.me + 1))
      : "Solo";
    const when = new Date(v.time).toLocaleString(lang, {
      dateStyle: "short",
      timeStyle: "short",
    });
    const preview =
      v.s.notes[0]?.text ||
      v.draft?.text ||
      v.s.picks.map((p) => chords[p.x]).join("  ");
    row.innerHTML =
      icon("Play") +
      "<span><strong>" +
      esc(title) +
      " · " +
      (v.s.stage ? tr("Stage ", "Chặng ") + v.s.stage : tr("Lobby", "Sảnh")) +
      "</strong><small>" +
      esc(when) +
      " " +
      esc(preview.slice(0, 28)) +
      "</small></span>";
    row.onclick = () => resumeGame(v.key);
    const wrap = document.createElement("div");
    wrap.className = "saveSlot";
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "removeSave";
    remove.setAttribute(
      "aria-label",
      tr("Delete", "Xoá") + " " + title + " · " + (v.s.title || when),
    );
    remove.title = tr("Delete", "Xoá");
    remove.innerHTML = icon("X");
    remove.onclick = (event) => {
      if (event.detail > 1) return;
      if (askBeforeDeleting()) confirmRemoveSave(v, title);
      else deleteSavedRoom(v, remove);
    };
    wrap.append(row, remove);
    $(".saveList").append(wrap);
  }
}
function confirmRemoveSave(v, label) {
  const host = v.id && v.me === 0;
  const message = host
    ? tr(
        "This closes the room for both players and the audience, and removes your save.",
        "Phòng sẽ đóng với cả hai người chơi và khán giả. Bản lưu của bạn sẽ bị xoá.",
      )
    : v.id
      ? tr(
          "Remove this save from this device? Your partner’s room will stay open.",
          "Xoá bản lưu trên máy này? Phòng của bạn chơi cùng vẫn mở.",
        )
      : tr(
          "This removes the solo save and closes its audience link.",
          "Bản lưu Solo sẽ bị xoá và vé khán giả sẽ hết hiệu lực.",
        );
  modal(
    host
      ? tr("Delete room?", "Xoá phòng?")
      : tr("Delete save?", "Xoá bản lưu?"),
    `<p class="saveName"><b>${esc(label)} · ${esc(v.s.title || "DOOME")}</b></p><p>${message}</p>
 <label class="rememberDelete"><input type="checkbox" id="skipRoomPrompt"> ${tr("Don’t ask again on this device", "Không hỏi lại trên thiết bị này")}</label>
 <div class="actions"><button class="btn cancelDelete">${tr("Cancel", "Huỷ")}</button><button class="btn primary confirmDelete">${tr("Delete", "Xoá")}</button></div>`,
  );
  const back = $(".cancelDelete"),
    remove = $(".confirmDelete");
  back.onclick = chooseSave;
  back.focus();
  remove.onclick = () => deleteSavedRoom(v, remove, $("#skipRoomPrompt"));
}
async function deleteSavedRoom(v, remove, skip) {
  if (remove.disabled) return;
  const previous = remove.innerHTML;
  const controls = dialog.querySelectorAll(
    ".saveList button, .cancelDelete, .confirmDelete, #skipRoomPrompt",
  );
  for (const el of controls) el.disabled = true;
  const pendingLabel = tr("Deleting…", "Đang xoá…");
  remove.innerHTML = skip ? loadingInline(pendingLabel) : icon("LoaderCircle");
  remove.setAttribute("aria-busy", "true");
  try {
    if (v.id && v.me === 0) {
      const response = await fetch(farmHost.service + "/api", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(8000),
        body: JSON.stringify({
          a: "closeRoom",
          id: v.id,
          token: v.token,
          roomKey: v.s.roomKey || v.s.invite,
        }),
      });
      const result = await response.json();
      if (
        !result.closed &&
        result.error !== "Không tìm thấy phòng" &&
        result.error !== "Phiên đã hết hạn"
      )
        throw Error();
    } else if (!v.id && v.s.showKey)
      await studioRequest("show", { a: "close", secret: v.s.showKey });
    localStorage.removeItem(v.key);
    if (sessionStorage.activeSong === v.key)
      sessionStorage.removeItem("activeSong");
    if (skip?.checked) setDeletePrompt(false);
    if (!remove.isConnected || !dialog.open) {
      if (!screen && !saves().length) $(".resume")?.remove();
      return;
    }
    const scroll = dialog.scrollTop;
    chooseSave();
    if (!skip) dialog.scrollTop = scroll;
  } catch {
    for (const el of controls) el.disabled = false;
    remove.innerHTML = previous;
    remove.removeAttribute("aria-busy");
    toast(
      tr(
        "Could not close the room. Check your connection.",
        "Chưa thể đóng phòng. Kiểm tra kết nối nhé.",
      ),
    );
  }
}
let retryDuo;
window.addEventListener("online", () => {
  if (retryDuo?.isConnected && retryDuo.closest("dialog")?.open)
    retryDuo.click();
  else nudgePoll();
});
window.addEventListener("pageshow", (event) => {
  if (event.persisted) nudgePoll();
});
async function resumeGame(key, inviteInfo) {
  if (busy || !localStorage[key]) return;
  busy = true;
  let v = JSON.parse(localStorage[key]);
  retryDuo = null;
  if (v.id && (v.s.stage !== 4 || inviteInfo || !v.s.performed)) {
    const loading = busySheep(tr("Rejoining Duo…", "Đang trở lại phòng Duo…"));
    try {
      const res = await fetch(farmHost.service + "/api", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(10000),
        body: JSON.stringify({
          a: "poll",
          id: v.id,
          token: v.token,
          roomKey: v.s.roomKey || v.s.invite,
        }),
      });
      let room = await res.json();
      if (room.error && res.status !== 403 && res.status !== 404)
        throw Error("retry");
      if (!room.error && (!room.s || room.p !== v.me))
        throw Error("invalid seat");
      // A restored tab must not silently reuse recording consent from a prior visit.
      if (room.s?.stage === 3 && room.s.recordReady?.includes(v.me)) {
        const stop = await fetch(farmHost.service + "/api", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(10000),
          body: JSON.stringify({
            a: "recordStop",
            x: { round: room.s.recordRound ?? 0 },
            id: room.id,
            token: v.token,
          }),
        });
        room = await stop.json();
        if (!room.s || room.p !== v.me) throw Error("retry");
      }
      // An expired room must not block playback of an existing local record.
      if (room.error && res.status === 404 && v.s.stage === 4 && !inviteInfo) {
        room = { id: v.id, s: v.s };
      }
      if (room.error && res.status === 403) {
        busy = false;
        return offerMove(
          inviteInfo || { code: v.id, ref: v.s.invite },
          tr(
            "Your seat moved to another device. To play here again, close the other device and ask your partner to confirm.",
            "Bạn đã chuyển sang máy khác. Để chơi lại trên máy này, hãy đóng game trên máy kia rồi nhờ bạn cùng chơi xác nhận.",
          ),
        );
      }
      if (room.error) {
        busy = false;
        if (inviteInfo) {
          invitePrompt(
            inviteInfo,
            tr(
              "This saved seat has expired. Check the invite before joining again.",
              "Lượt chơi đã hết hạn. Kiểm tra mã phòng trước khi vào lại nhé.",
            ),
          );
          return;
        }
        modal(
          tr("Room expired", "Phòng đã hết hạn"),
          "<p>" +
            tr(
              "Continue this song on your own?",
              "Bạn muốn chơi tiếp bản nhạc này một mình?",
            ) +
            "</p>" +
            btn("Solo", "offlineSave()", "Play"),
        );
        window.offlineSave = () => {
          v.s.names = [nameLocal];
          v.s.blind = false;
          delete v.s.hidden;
          v.s.voices = [v.s.voices?.[v.me] || null];
          v.s.notes.forEach((t) => (t.p = 0));
          v.s.ready = [];
          delete v.s.events;
          delete v.s.skipPending;
          delete v.s.recordReady;
          delete v.s.recordRound;
          v.s.stage ||= 1;
          for (const t of [...v.s.picks, ...v.s.bass]) t.p = 0;
          v.me = 0;
          delete v.token;
          delete v.id;
          delete v.s.showKey;
          localStorage[key] = JSON.stringify(v);
          resumeGame(key);
        };
        return;
      }
      v.id = room.id;
      if (v.s.stage !== 4 || room.s.stage !== 4) v.s = room.s;
      else v.s.showKey = room.s.showKey;
    } catch {
      busy = false;
      modal(
        tr("Reconnect to Duo", "Kết nối lại Duo"),
        `<p>${tr("Check your connection. We'll try again when you're back online.", "Kiểm tra kết nối mạng nhé. DOOME sẽ thử lại khi có mạng.")}</p>
        <button type="button" class="btn primary retryDuo">${icon("Play")}${tr("Try again", "Thử lại")}</button>`,
      );
      retryDuo = dialog.querySelector(".retryDuo");
      retryDuo.onclick = () => resumeGame(key, inviteInfo);
      return;
    } finally {
      loading();
    }
  }
  busy = false;
  if (inviteInfo) clearInvite();
  dialog.close();
  adoptShow(v.s.showKey);
  slot = key;
  playKey = v.s.measures?.[v.me] || v.playKey || uid();
  surveyKey = v.surveyKey || uid();
  completedPlay = !!v.completedPlay;
  reviewedPlay = !!v.reviewedPlay;
  ({
    s,
    me,
    id,
    token,
    draft,
    draftBook = {},
    triedBass = false,
    songPlan,
    mixChoice,
    playhead = 0,
  } = v);
  if (id) {
    roomGone = false;
    nameLocal = s.names[me] || nameLocal;
  }
  s.voices ??= [];
  saveProgress();
  if (s.stage) render(true);
  else invite();
  if (id) poll();
  if (s.stage === 2 && draft) writeNote(draft.id, draft.text);
}
function leave() {
  if (musicianView() && !venue.stopped && s.showKey)
    return changeSet("endShow");
  returnToLobby();
}
function returnToLobby() {
  saveProgress();
  if (!spectator && !guestId && !demoConcert)
    sessionStorage.removeItem("activeSong");
  slot = null;
  farmWindow().location.href = location.pathname;
}
addEventListener("pagehide", () => {
  saveProgress();
  if (id && token && !roomGone) api("away").catch(() => {});
  if (
    id &&
    token &&
    s.stage === 3 &&
    (s.recordReady?.includes(me) || recorderPending())
  )
    api("recordStop", { round: s.recordRound ?? 0 }).catch(() => {});
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) saveProgress();
});

function browserOptions() {
  const linked = farmUsage.group();
  modal(
    tr("My browsers", "Trình duyệt của tôi"),
    `<div class="privacyOpt pairing">
 <p>${tr("Use a private code in both browsers to count as one estimated person. Only your analytics are grouped. Songs and accounts stay separate.", "Dùng cùng một mã riêng trên hai trình duyệt để tính là một người trong thống kê ước tính. Bài hát và tài khoản vẫn tách riêng.")}</p>
 ${
   farmUsage.enabled()
     ? `<p>${linked ? tr("This browser has a code. Creating or entering another replaces it.", "Trình duyệt này đã có mã. Tạo hoặc nhập mã khác sẽ thay thế mã cũ.") : tr("Create a code here and paste it in the other browser. Keep it private.", "Tạo mã ở đây rồi dán vào trình duyệt kia. Chỉ dùng cho riêng cậu.")}</p>
 <div class="actions"><button class="btn secondary" id="newGroup">${tr("Create code", "Tạo mã")}</button>${linked ? `<button class="btn" id="unlinkGroup">${tr("Unlink", "Huỷ liên kết")}</button>` : ""}</div>
 <form class="pairEntry"><input autocomplete="off" autocorrect="off" spellcheck="false" maxlength="36" aria-label="${tr("Browser code", "Mã liên kết")}" placeholder="${tr("Paste code", "Dán mã")}"><button class="btn primary">${tr("Link", "Liên kết")}</button></form>
 <small role="status"></small>`
     : tr(
         "Linking requires usage statistics to be enabled.",
         "Chỉ có thể liên kết khi bật chia sẻ thống kê.",
       )
 }
 <div class="ipLine"><button class="btn" id="myIp">${tr("Show my IP", "Xem IP của tôi")}</button><output></output></div>
 <small>${tr("Your public network address is only shown here. DOOME does not store it in analytics.", "Địa chỉ IP công cộng chỉ hiện ở đây. DOOME không lưu IP vào thống kê.")}</small>
 <button class="linkOptions" onclick="settings()">← ${tr("Settings", "Cài đặt")}</button></div>`,
  );
  const pane = dialog.querySelector(".pairing");
  const status = pane.querySelector("[role=status]");
  const show = pane.querySelector("#myIp");
  const out = pane.querySelector("output");
  dialog.addEventListener("close", () => pane.remove(), { once: true });
  show.onclick = async () => {
    if (out.textContent) {
      out.textContent = "";
      show.textContent = tr("Show my IP", "Xem IP của tôi");
      return;
    }
    show.disabled = true;
    try {
      const response = await fetch("https://doome-studio.vercel.app/api/myip", {
        cache: "no-store",
        credentials: "omit",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.timeout(7000),
      });
      if (!response.ok) throw Error();
      const { ip } = await response.json();
      if (!ip) throw Error();
      out.textContent = ip;
      show.textContent = tr("Hide IP", "Ẩn IP");
    } catch {
      out.textContent = tr("Address unavailable", "Chưa lấy được IP");
      show.textContent = tr("Close", "Đóng");
    } finally {
      show.disabled = false;
    }
  };
  if (!status) return;
  const form = pane.querySelector("form"),
    field = form.querySelector("input"),
    submit = form.querySelector("button");
  const fail = tr(
    "Could not save. Check your privacy settings.",
    "Không lưu được. Kiểm tra cài đặt riêng tư.",
  );
  const digest = async (value) =>
    Array.from(
      new Uint8Array(
        await crypto.subtle.digest(
          "SHA-256",
          new TextEncoder().encode("doome-link-" + value),
        ),
      ),
      (b) => b.toString(16).padStart(2, "0"),
    ).join("");
  let generated = "";
  pane.querySelector("#newGroup").onclick = async () => {
    try {
      const code = uid(),
        key = await digest(code);
      if (!farmUsage.setGroup(key)) throw Error();
      generated = code + key.slice(0, 4);
      field.value = generated;
      field.select();
      submit.textContent = tr("Copy", "Sao chép");
      status.textContent = tr(
        "Code set. Copy it before closing.",
        "Đã tạo mã. Sao chép trước khi đóng.",
      );
    } catch {
      status.textContent = fail;
    }
  };
  field.oninput = () => (submit.textContent = tr("Link", "Liên kết"));
  form.onsubmit = async (event) => {
    event.preventDefault();
    const value = field.value.trim().toLowerCase();
    if (generated && generated === value) {
      field.select();
      try {
        await navigator.clipboard.writeText(value);
        status.textContent = tr(
          "Copied. Paste in your other browser.",
          "Đã sao chép. Dán vào trình duyệt kia.",
        );
      } catch {
        status.textContent = tr(
          "Copy the selected code manually.",
          "Hãy sao chép mã đã chọn.",
        );
      }
      return;
    }
    try {
      const key = await digest(value.slice(0, 24));
      if (
        !/^[a-f0-9]{28}$/.test(value) ||
        key.slice(0, 4) !== value.slice(24)
      ) {
        status.textContent = tr(
          "Check the code and try again.",
          "Kiểm tra lại mã nhé.",
        );
        return;
      }
      if (!farmUsage.setGroup(key)) throw Error();
      field.value = "";
      status.textContent = tr(
        "Code saved for this browser.",
        "Đã lưu mã cho trình duyệt này.",
      );
    } catch {
      status.textContent = fail;
    }
  };
  const unlink = pane.querySelector("#unlinkGroup");
  if (unlink)
    unlink.onclick = () => {
      if (farmUsage.setGroup(null)) browserOptions();
      else status.textContent = fail;
    };
}
