const prefs = JSON.parse(localStorage.doomeSettings || "{}");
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
let stopPreview = () => {};
function tryInstrument(name, button) {
  audio.resume();
  const already = button.getAttribute("aria-pressed") === "true";
  stopPreview();
  if (already) return;
  const hint = $(".audition small");
  if (muted || !vol) {
    hint.textContent = tr(
      "Turn up the volume first",
      "Tăng âm lượng để nghe thử",
    );
    return;
  }
  hint.innerHTML = loadingInline(tr("Loading…", "Đang tải…"));
  const bus = gain(audio, name === "nylon" ? live.guitar : live.bass, 1);
  let timer,
    stopped = false;
  button.setAttribute("aria-pressed", "true");
  button.querySelector("svg").outerHTML = icon("Pause");
  stopPreview = () => {
    stopped = true;
    clearTimeout(timer);
    button.setAttribute("aria-pressed", "false");
    button.querySelector("svg").outerHTML = icon("Play");
    bus.gain.setTargetAtTime(0, audio.currentTime, 0.018);
    setTimeout(() => bus.disconnect(), 125);
    hint.textContent = "";
    stopPreview = () => {};
  };
  loadBank(name).then(() => {
    if (stopped) return;
    if (!instruments.has(name)) {
      stopPreview();
      hint.textContent = tr(
        "Could not load. Tap to retry.",
        "Chưa tải được. Chạm để thử lại.",
      );
      return;
    }
    const t = audio.currentTime + 0.012;
    if (name === "nylon") {
      hint.textContent = [0, 1, 18, 19]
        .map(chordName)
        .filter(Boolean)
        .join("  ·  ");
      [0, 1, 18, 19].forEach((i, j) =>
        pickPattern(
          audio,
          bus,
          i,
          liveShape(i),
          t + j * 1.65,
          0.2,
          1,
          Math.random,
        ),
      );
    } else {
      hint.textContent = bassNotes.map(noteName).filter(Boolean).join("  ·  ");
      bassNotes.forEach((midi, j) => {
        const start = t + j * 1.15;
        const voice = bassVoice(
          audio,
          bus,
          midi + liveOctave(),
          start,
          "normal",
          0.69,
        );
        if (j === 3) {
          voice.tune(2 / 19, start + 0.42);
          voice.tune(0, start + 0.76);
        }
        voice.release(start + (j === 3 ? 1.72 : 1.02));
      });
    }
    timer = setTimeout(() => stopPreview(), name === "nylon" ? 6800 : 5600);
  });
}
function settings() {
  stopPreview();
  modal(
    tr("Settings", "Cài đặt"),
    `<div class="settingsGrid">
   <div class="options preferences">
   <h3>${tr("Play settings", "Cách chơi")}</h3>
   ${musicRows()}
   <small class="networkHint">${tr("Auto can connect you directly. Your partner may see your IP address.", "Kết nối tự động có thể cho bạn cùng chơi thấy địa chỉ IP của bạn.")}</small>
   <div class="midiField"></div>
   <h3>${tr("General", "Cài đặt chung")}</h3>
 <label>${tr("Language", "Ngôn ngữ")}<select onchange="switchLanguage(this.value)"><option value="en">English</option><option value="vi" ${lang === "vi" ? "selected" : ""}>Tiếng Việt</option></select></label>
 <label>${tr("Text size", "Cỡ chữ")}<input type="range" min="75" max="110" step="5" value="${prefs.size || 90}" oninput="prefs.size=+this.value;applyPrefs();this.nextElementSibling.textContent=this.value+'%'"><span>${prefs.size || 90}%</span></label>
 <label>${tr("Volume", "Âm lượng")}<input type="range" min="0" max="1" step=".01" value="${muted ? 0 : vol}" oninput="vol=+this.value;muted=!vol;volume();controls()" onchange="if(!document.querySelector('.audition [aria-pressed=true]'))chord(0)"></label>
 <label>${tr("Reduce motion", "Giảm chuyển động")}<input type="checkbox" id="still" ${prefs.still ? "checked" : ""} onchange="setMusicOption('still',this.checked)"></label>
 <label>${tr("Ask before deleting rooms", "Hỏi trước khi xoá phòng")}<input type="checkbox" id="askBeforeDelete" ${askBeforeDeleting() ? "checked" : ""} onchange="setDeletePrompt(this.checked)"></label>
 </div>
 <div class="stringsColumn">
    ${noteEditor()}
    <h3>${tr("Try the instruments", "Nghe thử nhạc cụ")}</h3>
 <div class="audition" role="group" aria-label="${tr("Try the instruments", "Nghe thử nhạc cụ")}">
 <button aria-pressed="false" onclick="tryInstrument('nylon',this)">${icon("Play")} Guitar</button>
 <button aria-pressed="false" onclick="tryInstrument('bass',this)">${icon("Play")} Bass</button>
 <small aria-live="polite"></small></div>
 </div>
 </div><div class="sourceLinks"><a href="/credits.txt" target="_blank">${tr("Credits", "Nguồn tài nguyên")}</a></div>`,
  );
  drawNeck(
    prefs.instrument === "bass" || (!prefs.instrument && screen === 3)
      ? "bass"
      : "nylon",
  );
  renderMidi();
  updateMusicOptions();
  dialog.scrollTop = 0;
}
function switchLanguage(v) {
  lang = prefs.lang = v;
  applyPrefs();
  if (!localStorage.nameLocal) nameLocal = freshSuggestion("name");
  if (screen) {
    saveProgress();
    farmWindow().location.reload();
    return;
  }
  const code = $(".join input")?.value;
  lobby(!$(".join"));
  if (code) $(".join input").value = code;
  settings();
}
let slot,
  draft,
  songPlan,
  mixChoice,
  playhead = 0;
const prefix = "doome.save.";
function saveProgress() {
  if (!slot) return;
  try {
    localStorage.setItem(
      slot,
      JSON.stringify({
        s,
        me,
        id,
        token,
        draft,
        songPlan,
        mixChoice,
        playhead,
        time: Date.now(),
      }),
    );
    sessionStorage.activeSong = slot;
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
  slot = prefix + Date.now() + "." + Math.random().toString(36).slice(2);
  saveProgress();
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
    const title = v.id ? "Duo " + v.id + " · P" + (v.me + 1) : "Solo";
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
      const response = await fetch("/api", {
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
async function resumeGame(key) {
  if (busy || !localStorage[key]) return;
  busy = true;
  let v = JSON.parse(localStorage[key]);
  if (v.id && v.s.stage !== 4) {
    const loading = busySheep(tr("Rejoining Duo…", "Đang trở lại phòng Duo…"));
    try {
      const res = await fetch("/api", {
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
      const room = await res.json();
      if (room.error) {
        busy = false;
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
      v.s = room.s;
    } catch {
      busy = false;
      toast(
        tr(
          "Cannot reconnect. Try again.",
          "Không thể kết nối lại. Hãy thử lại.",
        ),
      );
      return;
    } finally {
      loading();
    }
  }
  busy = false;
  dialog.close();
  slot = key;
  ({ s, me, id, token, draft, songPlan, mixChoice, playhead = 0 } = v);
  s.voices ??= [];
  saveProgress();
  if (s.stage) render();
  else invite();
  if (id && s.stage !== 4) poll();
  if (s.stage === 2 && draft) writeNote(draft.id, draft.text);
}
function leave() {
  saveProgress();
  if (!spectator && !guestId && !demoConcert)
    sessionStorage.removeItem("activeSong");
  slot = null;
  farmWindow().location.href = location.pathname;
}
addEventListener("pagehide", saveProgress);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) saveProgress();
});
