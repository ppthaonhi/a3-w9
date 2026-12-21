function shedRoof() {
  return svg(
    260,
    76,
    path("M10 70L40 25L130 3L220 25L250 70Z", "#df516f") +
      path("M25 70L49 33L130 14L212 33L238 70Z", "#ee7888") +
      rep(11, (i) =>
        path("M" + (51 + i * 16) + " 34v33", "none", "#cf4962", 3),
      ) +
      path("M6 66L37 20L130 0L223 20L254 66", "none", "#345570", 15) +
      path("M6 62L37 16L130 -4L223 16L254 62", "none", "#497890", 9) +
      path("M5 72H255", "none", milk, 8),
    'class="roof" preserveAspectRatio="none" aria-hidden="true"',
  );
}
function installFence(box) {
  const art = document.createElement("div");
  art.className = "rails";
  box.append(art);
  function paint() {
    const w = box.clientWidth,
      h = box.clientHeight;
    if (!w || !h) return;
    const unit = Math.min(1.35, Math.max(0.58, Math.min(w / 590, h / 380)));
    const W = w / unit,
      H = h / unit;
    box.style.setProperty("--post", unit * 16 + "px");
    const boards = (a, b) =>
      path(a, "none", "#3d887a", b + 3) +
      path(a, "none", "#b9dddc", b) +
      group(0, -2, 1, path(a, "none", milk, b - 3));
    const post = (x, y) =>
      group(
        x,
        y,
        1,
        path("M-9 3L-10 -28L-1 -37L9 -29V3Z", "#c1dfde", "#48877d", 1.6) +
          path("M-6 1L-7 -28L-1 -35L7 -28V1Z", milk) +
          dot(0, -20, 2, "#65969e") +
          dot(0, -5, 2, "#65969e"),
      );
    const nx = Math.max(4, Math.round((W - 18) / 97)),
      ny = Math.max(3, Math.round(H / 92));
    const fence = (y) =>
      group(
        0,
        y,
        1,
        boards("M9 -20H" + (W - 9) + " M9 -4H" + (W - 9), 9) +
          rep(nx + 1, (i) => post(9 + (i * (W - 18)) / nx, 0)),
      );
    const sides = rep(2, (i) =>
      group(
        i ? W - 10 : 10,
        0,
        1,
        boards("M0 7V" + (H - 6), 10) +
          rep(ny - 1, (j) => post(0, 9 + ((H - 17) * (j + 1)) / ny)),
      ),
    );
    const grass = rep(Math.ceil((W * H) / 4100), (i) => {
      let x = 18 + ((i * 307.7 + i * i * 18.7) % (W - 36)),
        y = 16 + ((i * 211.39 + i * i * 8.6) % (H - 35));
      return group(
        x,
        y,
        0.55 + (i % 6) * 0.13,
        i % 9
          ? path(
              "M-7 -4L-2 -1L0 -8L1 -2L7 -5L4 0H-4Z",
              i % 3 ? "#64b58a" : "#eaf0a4",
            )
          : rep(5, (k) =>
              group(
                0,
                0,
                1,
                dot(0, -4, 2.5, i % 2 ? milk : "#fff3a8", 3.4),
                72 * k,
              ),
            ) + dot(0, 0, 2.1, red),
      );
    });
    const gate = group(
      W / 2,
      H - 8,
      1,
      path("M-58 0V-26H58V0Z", "#bd4f69", "#3e7a74", 3) +
        path("M-55 -1V-26H56V-1Z", red) +
        path("M-53 0L52 -25M-53 -25L52 0", "none", milk, 6) +
        post(-59, 2) +
        post(59, 2) +
        dot(50, -12, 3, ink),
    );
    art.innerHTML = svg(
      W,
      H,
      grass + fence(9) + sides + fence(H - 7) + gate,
      'preserveAspectRatio="none" aria-hidden="true"',
    );
  }
  paint();
  const observer = new ResizeObserver(() => {
    if (!box.isConnected) observer.disconnect();
    else paint();
  });
  observer.observe(box);
}

let recording = false,
  recordSession = 0,
  stopTake = () => {};
let recordRoundSeen = null;
function setRecording(on, round) {
  if (recording === on && (!on || recordRoundSeen === round)) return;
  recording = on;
  recordRoundSeen = round;
  recordSession++;
  if (on) stopTake();
}
function syncRecorder(normalTip) {
  const votes = s.recordReady || [];
  const live = votes.length === 2;
  setRecording(live, s.recordRound ?? 0);
  const peer = s.names[1 - me];
  const status = $(".stageHint");
  const message = live
    ? tr("Recording together", "Đang thu cùng nhau") + " · 2/2"
    : votes.includes(me)
      ? tr(`Waiting for ${peer} to record`, `Đang chờ ${peer} sẵn sàng thu`) +
        " · 1/2"
      : votes.length
        ? tr(
            `${peer} is ready to record. Tap the record button to join.`,
            `${peer} đã sẵn sàng thu. Bấm nút thu bass để cùng thu.`,
          ) + " · 1/2"
        : normalTip;
  status.setAttribute("role", "status");
  status.dataset.take = live ? "live" : votes.length ? "waiting" : "";
  if (status.textContent !== message) {
    if (votes.length) main.querySelector(".duoNews")?.remove();
    status.textContent = message;
  }
}
function recorderPending() {
  return pendingWrites.some(
    (t) => t.a === "recordReady" || t.a === "recordStop",
  );
}
function stopSharedTake() {
  if (!id || s.stage !== 3) return;
  if (pendingWrites.some((t) => t.a === "recordStop")) return;
  if (s.recordReady?.includes(me) || recorderPending())
    return act("recordStop", { round: s.recordRound ?? 0 });
}
function toggleRecord() {
  stopTake();
  if (id) {
    if (recorderPending() || s.ready.length) return;
    const action = s.recordReady?.includes(me) ? "recordStop" : "recordReady";
    const request = act(action, { round: s.recordRound ?? 0 });
    bassStage();
    return request.finally(() => {
      if (screen === 3 && s.stage === 3) bassStage();
    });
  }
  setRecording(!recording);
  bassStage();
}
function stopStudio() {
  cancelBassGestures();
  stopSharedTake();
  setRecording(false);
  stopTake();
}
function recordControl() {
  const voted = !!id && s.recordReady?.includes(me);
  const label = recording
    ? tr("Stop", "Dừng thu")
    : !id
      ? tr("Record", "Thu bass")
      : voted
        ? tr("Cancel", "Huỷ")
        : tr(
            '<span class="fullRecLabel">Ready to record</span><span class="shortRecLabel">Rec</span>',
            '<span class="fullRecLabel">Sẵn sàng thu</span><span class="shortRecLabel">Thu bass</span>',
          );
  const hint =
    recording || !id
      ? label
      : voted
        ? tr("Cancel recording request", "Huỷ sẵn sàng thu")
        : tr("Ready to record", "Sẵn sàng thu bass");
  return `<button class="rec" aria-pressed="${recording}" aria-label="${hint}" title="${hint}" data-waiting="${!!voted && !recording}" onclick="toggleRecord()"><i></i><span>${label}</span></button>`;
}
function clearBass() {
  stopStudio();
  bassStage();
  modal(
    tr("Clear all bass notes?", "Xoá hết nốt bass?"),
    "<p>" +
      (id && !s.blind
        ? tr(
            "This will clear both players’ notes.",
            "Thao tác này xoá nốt của cả hai người chơi.",
          )
        : tr(
            "Your chords and lyrics will stay.",
            "Hợp âm và lời bài hát vẫn được giữ lại.",
          )) +
      "</p>" +
      btn(tr("Cancel", "Huỷ"), "dialog.close()") +
      " " +
      btn(
        tr("Clear all", "Xoá hết"),
        "act('clearBass');dialog.close()",
        "Trash2",
        "btn primary",
      ),
  );
}
function replayTake() {
  if (isReplaying) {
    stopTake();
    return;
  }
  if (id) stopSharedTake();
  else if (recording) toggleRecord();
  audio.resume();
  let closed = false,
    timer;
  const bus = gain(audio, live.bass, 1);
  isReplaying = true;
  bassStage();
  stopTake = () => {
    clearTimeout(timer);
    closed = true;
    isReplaying = false;
    bus.gain.setTargetAtTime(0, audio.currentTime, 0.012);
    setTimeout(() => bus.disconnect(), 140);
    stopTake = () => {};
    if (screen === 3) bassStage();
  };
  whenReady("bass", () => {
    if (closed) return;
    let time = audio.currentTime + 0.02;
    for (const note of s.bass) {
      const v = bassVoice(
        audio,
        bus,
        bassNotes[note.x] + liveOctave(),
        time,
        "normal",
        0.61,
      );
      const duration = (note.ms || 650) / 1000;
      note.curve?.forEach((val, n) =>
        v.tune(val / 100, time + (n * duration) / 23),
      );
      v.release(time + duration);
      time += duration + 0.07;
    }
    timer = setTimeout(stopTake, (time - audio.currentTime + 0.18) * 1000);
  });
}
let isReplaying = false;
// A fast swipe can cause several local and remote updates before pointerup.
// Keep controls (and their focus) mounted while only the tape is changing.
function paintBassPanel(el, markup) {
  if (el.bassMarkup === markup) return false;
  el.bassMarkup = markup;
  el.innerHTML = markup;
  return true;
}
function bassStage() {
  if (!$(".strings")) {
    $("section").innerHTML =
      '<div class="strings">' +
      rep(
        4,
        (i) =>
          `<button type="button" draggable="false" data-string="${i}" aria-label="Bass ${"EADG"[i]}">${bassSheep(i)}<span class="stringLabel"><b>${"EADG"[i]}</b></span></button>`,
      ) +
      '</div><div class="studio"><div class="tape"></div><div class="studioTools"></div></div>';
    document
      .querySelectorAll(".bassSheep")
      .forEach((pic) => poseSheep(pic, 0, false));
  }
  const count = s.bass.length;
  const tapeChanged = paintBassPanel(
    $(".tape"),
    count
      ? "<span>" +
          count +
          (s.blind ? "/16</span><div>" : "/32</span><div>") +
          s.bass
            .map((t) => "<b>" + esc(noteName(bassNotes[t.x]) || "♪") + "</b>")
            .join("") +
          "</div>"
      : "",
  );
  if (tapeChanged && count)
    $(".tape div").scrollLeft = $(".tape div").scrollWidth;
  paintBassPanel(
    $(".studioTools"),
    recordControl() +
      round(
        isReplaying ? "Pause" : "Play",
        "replayTake()",
        isReplaying
          ? tr("Stop playback", "Dừng phát")
          : tr("Listen back", "Nghe lại"),
      ) +
      round(
        "Undo2",
        "stopTake();act('undo')",
        tr("Undo last note", "Xoá nốt cuối"),
      ) +
      btn(tr("Clear all", "Xoá hết"), "clearBass()", "Trash2", "clearAll"),
  );
  const record = $(".studioTools .rec");
  record.disabled = !!id && (recorderPending() || !!s.ready.length);
  updateReady();
  document
    .querySelectorAll(".studioTools button:not(.rec)")
    .forEach(
      (el, i) =>
        (el.disabled = i === 1 ? !s.bass.some((t) => t.p === me) : !count),
    );
}

const paperColors = ["#fff8b9", "#ffced1", "#c2efd3", "#c8ecff"];
let editing = false;
function signedBy(p) {
  const name = esc(s.names[p] || nameLocal);
  return `<cite class="signature" title="${name}">— ${name}</cite>`;
}
function pinnedNote(t, i) {
  const mine = !id || t.p === me;
  const move = mine
    ? `onpointerdown="moveItem(event,'.bin',(hit,m)=>{if(hit)removeSheet(${t.id});else if(!m)writeNote(${t.id});render()})"`
    : "";
  const label = esc((s.names[t.p] || nameLocal) + " · " + t.text.slice(0, 70));
  return `<button class="paper${mine ? "" : " readOnly"}" data-paper="${t.id}" aria-label="${label}" style="--paper:${paperColors[t.color || 0]};rotate:${[-0.75, 0.6, -0.4, 0.7][i % 4]}deg" ${move} onclick="${mine ? "if(!event.detail)" : ""}writeNote(${t.id})"><small>${String(i + 1).padStart(2, "0")}</small><span>${esc(t.text)}</span>${signedBy(t.p)}</button>`;
}
function wall() {
  if (editing) return;
  const falling = svg(
    120,
    115,
    path("M15 30H104L96 104Q96 111 87 111H32Q24 111 23 102Z", red, ink, 4) +
      [39, 60, 81]
        .map((x, j) =>
          path("M" + x + " 47l" + (4 - j * 4) + " 47", "none", "#bc405b", 6),
        )
        .join("") +
      group(
        0,
        0,
        1,
        path("M41 20V11Q41 6 47 6H72Q79 6 79 12V20", red, ink, 4) +
          path("M7 17H113V31H7Z", "#ffa3ad", ink, 4),
        -5,
      ),
  );
  const stack = svg(
    124,
    111,
    group(13, 9, 1, path("M2 0H93V92H2Z", "#f7afbd", ink, 3), -6) +
      group(17, 5, 1, path("M1 1H95V93H1Z", "#c2efd3", ink, 3), 4) +
      group(
        19,
        11,
        1,
        path("M0 1H92V69L70 91H0Z", "#fff8b9", ink, 3) +
          path("M70 90V69H92Z", milk, ink, 2) +
          path("M16 23H73M16 39H50M16 55H62", "none", "#d5cc6a", 3),
      ) +
      group(
        81,
        16,
        1,
        path("M-7 6H7V63L0 76L-7 63Z", red, ink, 3) +
          path("M-7 17H7M-7 62H7", "none", ink, 3),
        31,
      ),
  );
  const rows = s.notes.length;
  $(".stageHint").textContent = rows
    ? headings().tips[2]
    : tr(
        "Pin a verse to the wall or choose Instrumental to skip lyrics.",
        "Viết lời và dán lên tường, hoặc chọn Không lời để bỏ qua.",
      );
  if (s.skipPending)
    $(".stageHint").textContent = s.ready.includes(me)
      ? tr(
          "Waiting for your partner to confirm Instrumental.",
          "Đang chờ bạn cùng chơi đồng ý chơi không lời.",
        )
      : tr(
          "Your partner chose Instrumental. Tap Instrumental to agree.",
          "Bạn cùng chơi muốn bỏ qua lời. Bấm Không lời để đồng ý.",
        );
  const board = rows
    ? s.notes.map(pinnedNote).join("")
    : `<button class="firstPage" onclick="writeNote()"><i></i>${notebookDrawing()}<b>${tr("Start your first verse", "Viết đoạn đầu tiên")}</b><span>${icon("PencilLine")}${tr("Write a note", "Viết lời")}</span></button>`;
  $("section").innerHTML =
    `${thinkingFlock()}<div class="wall ${rows ? "hasNotes" : ""}" data-size="${rows < 3 ? "small" : rows < 7 ? "medium" : "large"}">${board}</div>
 <button class="bin" onclick="toast(tr('Drag a note here to discard it','Kéo tờ giấy muốn bỏ vào đây'))">${falling}${tr("Discard", "Bỏ giấy")}</button>
 <button class="stack" onclick="writeNote()">${stack}${tr("New note", "Lấy giấy")}</button>`;
}
function removeSheet(i) {
  if (id && !s.notes.some((t) => t.id === i && t.p === me)) return;
  shareAction("trash", i);
  if (draft?.id === i) draft = null;
  act("delete", i);
}
function writeNote(i, restored) {
  if (editing || screen !== 2) return;
  if (i == null && s.notes.length >= 12)
    return toast(tr("All 12 sheets are in use", "Tường đã đủ 12 tờ"));
  let note = s.notes.find((t) => t.id === i);
  if (i != null && !note) return;
  if (note && id && note.p !== me) {
    if (draft?.id === i) draft = null;
    modal(
      tr("Verse", "Đoạn") + " " + (s.notes.indexOf(note) + 1),
      `<article class="signedVerse" style="background:${paperColors[note.color || 0]}"><p>${esc(note.text)}</p>${signedBy(note.p)}</article><small>${tr("Only the writer can edit this note.", "Chỉ người viết mới sửa được tờ giấy này.")}</small>`,
    );
    return;
  }
  if (id && s.ready.includes(me))
    return toast(
      tr(
        "Cancel your ready status to write again.",
        "Huỷ sẵn sàng để viết tiếp.",
      ),
    );
  const saved = draft && draft.id === i ? draft : null;
  let color = saved?.color ?? note?.color ?? s.notes.length % 4;
  const text = restored ?? saved?.text ?? note?.text ?? "";
  const colors = tr(
    ["Butter", "Rose", "Mint", "Sky"],
    ["Vàng", "Hồng", "Xanh lá", "Xanh trời"],
  );
  const chips = tr(
    ["Moonlight", "Summer", "Rain", "First love"],
    ["Ánh trăng", "Mùa hè", "Cơn mưa", "Tình đầu"],
  );
  editing = true;
  shareAction("edit", i, 4000);
  const ordinal = note ? s.notes.indexOf(note) + 1 : s.notes.length + 1;
  const section = $("section");
  section.innerHTML = `<div class="editor" style="--paper:${paperColors[color]}">
 <div class="sheet">
 <div class="pageHead"><strong>${icon("Music2")} ${tr("Verse", "Đoạn")} ${String(ordinal).padStart(2, "0")}</strong>
 <div class="swatches">${paperColors.map((c, k) => `<button style="background:${c}" aria-label="${colors[k]}" aria-pressed="${color === k}">${icon("Check")}</button>`).join("")}</div>
 <button class="closeSheet" aria-label="${tr("Close", "Đóng")}" onclick="closeNote()">${icon("X")}</button></div>
 <textarea maxlength="350" aria-label="${tr("Song lyrics", "Lời bài hát")}" placeholder="${tr("Write your lyrics here…", "Viết lời bài hát ở đây…")}">${esc(text)}</textarea>
 <div class="paperBottom"><button class="discardDraft">${icon("Trash2")}${tr("Discard", "Bỏ giấy")}</button>${signedBy(me)}<span class="letters"></span></div>
 </div>
 <div class="ideas">
 <div class="ideaTabs" role="group" aria-label="${tr("Lyric ideas", "Gợi ý viết lời")}">${[
   ["hint", tr("Keyword", "Từ khoá")],
   ["mad", tr("Fill in", "Điền từ")],
   ["words", tr("Word bank", "Kho từ")],
   ["rescue", tr("Stuck?", "Bí quá?")],
 ]
   .map(
     ([k, v]) =>
       `<button aria-pressed="${k === "hint"}" data-tool="${k}">${v}</button>`,
   )
   .join("")}</div>
 <form class="keywordForm"><input type="text" maxlength="60" value="${esc(saved?.keyword || "")}" aria-label="${tr("Keyword", "Từ khoá")}" placeholder="${tr("Enter a keyword…", "Nhập từ khoá…")}"><button class="suggestBtn" title="${tr("Continue with OpenRouter", "Viết tiếp với OpenRouter")}">${icon("Shuffle")}${tr("Suggest", "Gợi ý AI")}</button></form>
 <div class="chips">${chips.map((k) => `<button>${k}</button>`).join("")}</div>
 <div class="lyricPrivacy">${tr("Suggest sends your keyword and your lyrics to OpenRouter.", "Gợi ý AI gửi từ khoá và phần lời của bạn đến OpenRouter.")}</div>
 <div id="suggest" aria-live="polite"></div>
 <button class="btn primary pin">${icon("Check")}${tr(note ? "Save changes" : "Pin to wall", note ? "Lưu thay đổi" : "Dán lên tường")}</button>
 </div></div>`;
  const input = $("textarea"),
    keyword = $(".keywordForm input"),
    box = $(".editor"),
    pin = $(".pin");
  function update() {
    $(".letters").textContent = input.value.length + " / 350";
    pin.disabled = !input.value.trim();
  }
  function remember() {
    if (document.activeElement === input && sessionLive?.action !== "edit")
      shareAction("edit", i, 3500);
    draft = { id: i, text: input.value, keyword: keyword.value, color };
    update();
    saveProgress();
  }
  update();
  const invalidatePending = () => {
    if (!box.querySelector(".suggestBtn").disabled) return;
    // The response belongs to the previous draft, even if the editor stayed open.
    hintId++;
    box.querySelector(".suggestBtn").disabled = false;
    const area = box.querySelector("#suggest");
    area.removeAttribute("aria-busy");
    area.textContent = tr(
      "Tap Suggest for the updated verse.",
      "Bấm Gợi ý AI để viết tiếp lời vừa sửa.",
    );
  };
  input.oninput = () => {
    remember();
    invalidatePending();
  };
  keyword.oninput = () => {
    remember();
    invalidatePending();
    if (sessionLive?.action !== "idea") shareAction("idea", i);
  };
  const swatches = box.querySelectorAll(".swatches button");
  swatches.forEach(
    (el, k) =>
      (el.onclick = () => {
        color = k;
        box.style.setProperty("--paper", paperColors[k]);
        swatches.forEach((b, n) => b.setAttribute("aria-pressed", k === n));
        remember();
      }),
  );
  $(".keywordForm").onsubmit = (e) => {
    e.preventDefault();
    hint();
  };
  box.querySelectorAll(".chips button").forEach(
    (el) =>
      (el.onclick = () => {
        keyword.value = el.textContent;
        remember();
        hint();
      }),
  );
  $(".discardDraft").onclick = () => {
    if (note) {
      modal(
        tr("Discard this verse?", "Bỏ đoạn lời này?"),
        btn(tr("Cancel", "Huỷ"), "dialog.close()") +
          " " +
          btn(tr("Discard", "Bỏ giấy"), "", "Trash2", "btn primary eraseVerse"),
      );
      $(".eraseVerse").onclick = () => {
        dialog.close();
        draft = null;
        removeSheet(i);
        closeNote();
      };
    } else {
      draft = null;
      closeNote();
    }
  };
  pin.onclick = () => {
    if (!input.value.trim()) return input.focus();
    const text = input.value.trim();
    if (!id) {
      draft = null;
      act("save", { id: i, text, color });
      closeNote();
      return;
    }
    pin.disabled = true;
    pin.innerHTML = loadingInline(tr("Pinning…", "Đang dán…"));
    act("save", { id: i, text, color }).then(() => {
      if (!box.isConnected) return;
      if (
        s.notes.some(
          (t) => t.p === me && t.text === text && (i == null || i === t.id),
        )
      ) {
        draft = null;
        closeNote();
      } else {
        pin.disabled = false;
        pin.textContent = tr("Retry", "Thử lại");
      }
    });
  };
  box.onkeydown = (e) => {
    if (e.key === "Escape") closeNote();
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      pin.click();
    }
  };
  // Start with an immediately usable idea without sending a draft to the server.
  if (note) box.dataset.noteId = String(note.id);
  lyricTools(box, input);
  hint(true);
  if (!restored && matchMedia("(pointer:fine)").matches) input.focus();
}
function closeNote() {
  if (sessionLive?.action === "edit" || sessionLive?.action === "idea")
    shareAction("cancel");
  editing = false;
  saveProgress();
  render();
}
let hintId = 0;
async function hint(localOnly = false) {
  const area = $("#suggest"),
    input = $("textarea"),
    keyword = $(".keywordForm input").value.trim();
  const serial = ++hintId;
  const editor = input.closest(".editor");
  const noteId = editor.dataset.noteId;
  // A player's private draft and their own pinned verses only. When editing
  // a pinned verse, the current draft replaces its old value.
  const lyrics = [
    ...s.notes
      .filter((n) => (!id || n.p === me) && String(n.id) !== noteId)
      .map((t) => t.text),
    input.value,
  ];
  const request = { language: lang, lyrics, keyword };
  let result;
  const control = editor.querySelector(".suggestBtn");
  if (!localOnly) {
    const previous =
      area.querySelector(`.lyricSource[data-ai="true"] + p`)?.textContent || "";
    area.setAttribute("aria-busy", "true");
    control.disabled = true;
    area.innerHTML = loadingInline(
      tr("Writing the next two lines…", "Đang viết tiếp hai câu…"),
    );
    shareAction("idea", noteId === undefined ? undefined : Number(noteId));
    result = await api("hint", {
      ...request,
      previous,
      session: id ? undefined : s.session,
    }).catch(() => ({ error: "unavailable" }));
  }
  if (!area.isConnected || serial !== hintId) return;
  control.disabled = false;
  area.removeAttribute("aria-busy");
  const idea = lyricCoach.suggest(request, result?.hint);
  if (!idea) {
    area.textContent = tr(
      "Try another keyword for a new verse.",
      "Thử đổi từ khoá để tìm câu mới nhé.",
    );
    return;
  }
  const generated = idea === result?.hint;
  const source = generated
    ? "AI · OpenRouter"
    : localOnly
      ? tr("From the songbook", "Kho lời")
      : result?.error === "busy"
        ? tr("AI limit reached · Songbook", "AI hết lượt · Kho lời")
        : result?.error === "not_connected"
          ? tr("AI not connected · Songbook", "AI chưa kết nối · Kho lời")
          : result?.error === "unusable" || result?.hint
            ? tr(
                "No new lines from AI · Songbook",
                "AI chưa có câu phù hợp · Kho lời",
              )
            : tr("AI unavailable · Songbook", "AI đang bận · Kho lời");
  area.innerHTML = `<small class="lyricSource" data-ai="${generated}">${esc(source)}</small><p>${esc(idea)}</p><button>${icon("Plus")}${tr("Add to verse", "Thêm vào lời")}</button>`;
  area.querySelector("button").onclick = () => {
    const next =
      input.value +
      (input.value && !input.value.endsWith("\n") ? "\n" : "") +
      idea;
    if (next.length > 350)
      return toast(
        tr(
          "Not enough space. Start a new verse.",
          "Không đủ chỗ. Hãy viết đoạn mới.",
        ),
      );
    input.value = next;
    input.dispatchEvent(new Event("input"));
    input.scrollTop = input.scrollHeight;
    hint(true);
  };
}
document.addEventListener("keydown", (e) => {
  if (
    screen === 2 &&
    !editing &&
    !dialog.open &&
    !drag &&
    !e.metaKey &&
    !e.ctrlKey &&
    e.key.toLowerCase() === "n"
  ) {
    e.preventDefault();
    writeNote();
  }
});
