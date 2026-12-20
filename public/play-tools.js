// Personal labels and practice settings stay local to the player.
function freshSuggestion(which, previous = "") {
  const choice = (list) => list[Math.floor(Math.random() * list.length)];
  const names = tr(
    [
      [
        "Sunny",
        "Misty",
        "Lucky",
        "Snowy",
        "Cosmic",
        "Peppy",
        "Tiny",
        "Jolly",
        "Lunar",
        "Velvet",
        "Indie",
        "Willow",
      ],
      [
        "Lamb",
        "Cloud",
        "Hopper",
        "Bean",
        "Mochi",
        "Biscuit",
        "Pip",
        "Breeze",
        "Berry",
        "Scout",
        "Socks",
        "Peach",
      ],
    ],
    [
      [
        "Cừu",
        "Mây",
        "Nắng",
        "Bông",
        "Gió",
        "Dâu",
        "Mít",
        "Mầm",
        "Bắp",
        "Trăng",
        "Sương",
        "Kem",
      ],
      [
        "Mơ",
        "Bồng Bềnh",
        "Điệu",
        "Lon Ton",
        "Mũm Mĩm",
        "Xù",
        "Chấm Bi",
        "Bé Xíu",
        "Lém Lỉnh",
        "Hay Hát",
        "Mềm",
        "Lạc Lối",
      ],
    ],
  );
  const titles = tr(
    [
      [
        "Starlight",
        "Songs",
        "Sunshine",
        "Two Hearts",
        "Fireflies",
        "A Waltz",
        "Whispers",
        "Midnight",
        "Echoes",
        "Daydreams",
        "Wildflowers",
      ],
      [
        "in the Meadow",
        "After Rain",
        "on Clover Hill",
        "in July",
        "at the Old Barn",
        "by the River",
        "Above the Clouds",
        "at Sunset",
        "by the Windmill",
        "under the Moon",
      ],
    ],
    [
      [
        "Bản tình ca",
        "Vệt nắng",
        "Một chiều",
        "Đàn cừu",
        "Lời thì thầm",
        "Điệu valse",
        "Chuyện mình",
        "Giai điệu",
        "Lá thư",
        "Mùa hè",
      ],
      [
        "bên đồi cỏ",
        "trong mưa",
        "dưới trăng",
        "của tháng Tư",
        "ngày gió về",
        "trong vườn mây",
        "bên cối xay",
        "giữa đồng hoa",
        "dưới mái nhà",
        "khi hoàng hôn buông",
      ],
    ],
  );
  const pool = which === "name" ? names : titles;
  const text = () => choice(pool[0]) + " " + choice(pool[1]);
  let result = text();
  for (let n = 0; n < 8 && result === previous; n++) result = text();
  return result;
}
function randomField(label, id, value, limit, kind) {
  const roll =
    kind === "name"
      ? tr("Random name", "Tên ngẫu nhiên")
      : tr("Random song title", "Tên bài ngẫu nhiên");
  return `<div class="rollField"><label for="${id}">${label}</label><div><input autocomplete="off" id="${id}" maxlength="${limit}" value="${esc(value)}"/><button type="button" class="roll" data-roll="${kind}" title="${roll}" aria-label="${roll}" onclick="const f=this.previousElementSibling;f.value=freshSuggestion(this.dataset.roll,f.value);f.dispatchEvent(new Event('input'))">${icon("Dices")}</button></div></div>`;
}

const standardNotes = [
  "C",
  "C♯",
  "D",
  "E♭",
  "E",
  "F",
  "F♯",
  "G",
  "A♭",
  "A",
  "B♭",
  "B",
];
const fixedDo = [
  "Do",
  "Do♯",
  "Re",
  "Mi♭",
  "Mi",
  "Fa",
  "Fa♯",
  "Sol",
  "La♭",
  "La",
  "Si♭",
  "Si",
];
function noteName(n) {
  const k = pc(n);
  if (prefs.notation === "hide") return "";
  if (prefs.notation === "solfege") return fixedDo[k];
  if (prefs.notation === "custom")
    return prefs.customNotes?.[k] ?? standardNotes[k];
  return standardNotes[k];
}
function chordName(i) {
  if (!prefs.notation || prefs.notation === "letters") return chords[i];
  const root = noteName(i);
  return root ? root + chords[i].replace(/^[A-G][♯♭]?/, "") : "";
}
function showNoteNames() {
  for (const button of document.querySelectorAll(".strings [data-string]")) {
    const name = noteName(bassNotes[Number(button.dataset.string)]);
    button.querySelector("b").textContent = name;
    button.classList.toggle("unnamed", !name);
  }
  for (const button of document.querySelectorAll(".stalls button")) {
    button.querySelector("b").textContent = chordName(
      Number(button.dataset.sheep),
    );
  }
  for (const badge of document.querySelectorAll(".bassSeat")) {
    const index = "EADG".indexOf(badge.dataset.string),
      label = noteName(bassNotes[index]);
    const text = badge.querySelector(".bassBadge text");
    text.textContent = label;
    text.setAttribute(
      "font-size",
      Math.min(21, 56 / Math.max(1, label.length)),
    );
    badge.querySelector(".bassBadge").style.display = label ? "" : "none";
  }
  document.body.classList.toggle("noCheers", prefs.emojis === false);
}
function liveOctave() {
  return [-1, 1].includes(prefs.octave) ? 12 * prefs.octave : 0;
}
function liveShape(i) {
  return voicing(i).map((n) => ({ ...n, midi: n.midi + liveOctave() }));
}
// Short-lived trail for each touch. Idle mode pauses travel after release,
// then fades the glyph in place. These marks are independent of recording.
function noteTrail(i, peer = false) {
  if (prefs.still || prefs.trails === false) return;
  const key = $(`.strings button[data-string="${i}"]`);
  if (!key) return;
  const mark = document.createElement("span");
  mark.className = "noteTrace" + (peer ? " peerTrace" : "");
  mark.setAttribute("aria-hidden", "true");
  mark.innerHTML = icon("Music2");
  key.append(mark);
  const path = mark.animate(
    [
      { transform: "translateY(0) rotate(-8deg)" },
      { transform: "translateY(-2.75em) rotate(12deg)" },
    ],
    { duration: 1120, fill: "forwards", easing: "ease-out" },
  );
  mark.animate(
    [
      { opacity: 0 },
      { opacity: 1, offset: 0.11 },
      { opacity: 0.9, offset: 0.57 },
      { opacity: 0 },
    ],
    { duration: 1250, fill: "forwards" },
  );
  if (prefs.flow !== "always") {
    const watch = () => {
      if (
        !key.isConnected ||
        !mark.isConnected ||
        path.playState === "finished"
      )
        return;
      const active = key.matches(".active,.peerPlaying");
      if (!active && path.playState === "running") path.pause();
      else if (active && path.playState === "paused") path.play();
      requestAnimationFrame(watch);
    };
    setTimeout(watch, 200);
  }
  setTimeout(() => mark.remove(), 1300);
}

function musicRows() {
  const visible = [
    [true, tr("Show", "Hiện")],
    [false, tr("Hide", "Ẩn")],
  ];
  const choices = [
    [
      "octave",
      tr("Octave", "Quãng tám"),
      0,
      [
        [0, tr("Auto", "Tự động")],
        [-1, tr("Lower (−1)", "Thấp (−1)")],
        [1, tr("Higher (+1)", "Cao (+1)")],
      ],
    ],
    [
      "notation",
      tr("Note names", "Tên nốt"),
      "letters",
      [
        ["letters", "C D E"],
        ["solfege", "Do Re Mi"],
        ["hide", tr("Hide", "Ẩn")],
        ["custom", tr("Custom", "Tự đặt")],
      ],
    ],
    ["emojis", tr("Emojis", "Biểu cảm"), true, visible],
    ["trails", tr("Note trails", "Vệt nốt nhạc"), true, visible],
    [
      "flow",
      tr("Trail movement", "Chuyển động vệt"),
      "idle",
      [
        ["idle", tr("Pause when idle", "Dừng khi thả")],
        ["always", tr("Continuous", "Liên tục")],
      ],
    ],
    [
      "duoSound",
      tr("Duo partner", "Âm của bạn chơi"),
      true,
      [
        [true, tr("Listen", "Bật")],
        [false, tr("Mute", "Tắt")],
      ],
    ],
  ];
  return choices
    .map(
      ([key, label, defaultVal, values]) =>
        `<label>${label}<select id="${key}" onchange="setMusicOption(this.id,this.value)">${values.map(([v, l]) => `<option value="${v}" ${(prefs[key] ?? defaultVal) === v ? "selected" : ""}>${l}</option>`).join("")}</select></label>`,
    )
    .join("");
}
function updateMusicOptions() {
  const flow = $("#flow");
  if (!flow) return;
  flow.disabled = prefs.trails === false || !!prefs.still;
  $("#trails").disabled = !!prefs.still;
  if (flow.disabled)
    document.querySelectorAll(".noteTrace").forEach((el) => el.remove());
}
function setMusicOption(key, value) {
  prefs[key] =
    key === "octave"
      ? Number(value)
      : value === "true"
        ? true
        : value === "false"
          ? false
          : value;
  if (key === "octave" || key === "notation") stopPreview();
  if (key === "duoSound" || key === "octave") refreshPartnerSound();
  applyPrefs();
  updateMusicOptions();
  if (screen === 3 && key === "notation") bassStage();
  showNoteNames();
}
const blackKeys = { 1: 1, 3: 2, 6: 4, 8: 5, 10: 6 };
function noteEditor() {
  return `<h3>${tr("Custom note names", "Tự đặt tên nốt")}</h3>
 <p>${tr("Tap a key to hear it, then change its name or leave it blank.", "Bấm phím để nghe thử, sau đó đổi tên nốt hoặc để trống.")}</p>
 <div class="miniKeys" role="group" aria-label="${tr("One octave", "Một quãng tám")}">${standardNotes
   .map(
     (letter, k) =>
       `<button type="button" class="${blackKeys[k] ? "accidental" : ""}" style="--key:${blackKeys[k] || 0}" data-pitch="${k}" aria-label="${letter}" onclick="displayKey(${k},true)"><span></span></button>`,
   )
   .join("")}</div>
 <div class="keyRename">
   <label for="pitchName"></label>
   <input type="text" id="pitchName" maxlength="4" autocomplete="off" oninput="renameKey(this.value)" placeholder="${tr("Blank", "Trống")}"/>
   <button type="button" class="resetKeys" onclick="resetKeys()">${tr("Reset all", "Đặt lại")}</button>
 </div>
 <div class="quickNames" role="group" aria-label="${tr("Name suggestions", "Gợi ý tên nốt")}"></div>
 <p class="listenHint">${tr("Octave and labels apply to live play. Your record keeps its original tuning.", "Quãng tám và tên nốt dùng khi chơi thử. Đĩa nhạc giữ cao độ gốc.")}</p>`;
}
function drawKeyLabels() {
  for (const button of dialog.querySelectorAll("[data-pitch]")) {
    const k = +button.dataset.pitch;
    button.setAttribute(
      "aria-pressed",
      String(k === +$("#pitchName").dataset.key),
    );
    const label = prefs.customNotes?.[k] ?? standardNotes[k];
    button.firstChild.textContent = label;
    button.classList.toggle("wide", label.length > 2);
  }
}
function displayKey(k, play = false) {
  const input = $("#pitchName");
  input.dataset.key = k;
  input.value = prefs.customNotes?.[k] ?? standardNotes[k];
  $(".keyRename label").textContent = standardNotes[k];
  drawKeyLabels();
  const names = [
    standardNotes[k],
    { 1: "D♭", 3: "D♯", 6: "G♭", 8: "G♯", 10: "A♯" }[k],
    fixedDo[k],
    "",
  ];
  $(".quickNames").innerHTML = names
    .filter((v) => v !== undefined)
    .map(
      (v) =>
        `<button type="button" onclick="renameKey('${v}')">${v || tr("Blank", "Để trống")}</button>`,
    )
    .join("");
  if (play) {
    stopPreview();
    audio.resume();
    whenReady("nylon", () => {
      if (dialog.open && $("#pitchName") && +$("#pitchName").dataset.key === k)
        pluckGuitar(
          audio,
          live.guitar,
          60 + k + liveOctave(),
          3,
          audio.currentTime,
          0.65,
          0.95,
        );
    });
  }
}
function renameKey(text) {
  const input = $("#pitchName");
  input.value = text;
  prefs.customNotes = {
    ...prefs.customNotes,
    [input.dataset.key]: text.trim(),
  };
  $("#notation").value = "custom";
  setMusicOption("notation", "custom");
  drawKeyLabels();
}
function resetKeys() {
  delete prefs.customNotes;
  $("#notation").value = "letters";
  setMusicOption("notation", "letters");
  displayKey(+$("#pitchName").dataset.key);
}

// Listen only to the input explicitly selected in this tab.
let midiAccess,
  midiInput,
  midiPending = false,
  midiMessage = "";
const midiNotes = new Map();
function renderMidi() {
  const field = $(".midiField");
  if (!field) return;
  field.replaceChildren();
  const label = document.createElement("label");
  label.textContent = tr("MIDI device", "Thiết bị MIDI");
  const sel = document.createElement("select");
  sel.id = "midi";
  label.append(sel);
  field.append(label);
  if (!navigator.requestMIDIAccess || !isSecureContext) {
    sel.add(new Option(tr("Not supported", "Không hỗ trợ")));
    sel.disabled = true;
    return;
  }
  sel.add(new Option(tr("Off", "Tắt"), ""));
  if (!midiAccess) {
    sel.add(
      new Option(
        midiPending
          ? tr("Connecting…", "Kết nối…")
          : tr("Connect…", "Kết nối…"),
        "connect",
      ),
    );
    sel.disabled = midiPending;
    if (midiPending) sel.value = "connect";
  } else {
    for (const port of midiAccess.inputs.values()) {
      if (port.state !== "disconnected")
        sel.add(new Option(port.name || "MIDI", port.id));
    }
    sel.value = midiInput?.id || "";
  }
  sel.onchange = () =>
    midiAccess ? selectMidi(midiAccess.inputs.get(sel.value)) : requestMidi();
  const hint = document.createElement("small");
  hint.setAttribute("role", "status");
  hint.textContent =
    midiMessage ||
    (midiAccess && sel.options.length === 1
      ? tr("No inputs connected.", "Chưa có thiết bị đầu vào.")
      : midiAccess
        ? tr(
            "Sheep on MIDI 48–71. For bass, play E, A, D or G in any octave.",
            "Phím MIDI 48–71 chơi 24 cừu. Với bass, dùng E, A, D hoặc G ở mọi quãng tám.",
          )
        : "");
  if (hint.textContent) field.append(hint);
}
async function requestMidi() {
  if (midiPending) return;
  midiPending = true;
  midiMessage = "";
  renderMidi();
  try {
    midiAccess = await navigator.requestMIDIAccess({ sysex: false });
    midiAccess.onstatechange = () => {
      if (midiInput?.state === "disconnected") selectMidi(null);
      else renderMidi();
    };
  } catch {
    midiMessage = tr(
      "MIDI access is blocked in this browser.",
      "Trình duyệt đang chặn quyền dùng MIDI.",
    );
  } finally {
    midiPending = false;
    renderMidi();
  }
}
function selectMidi(input) {
  releaseMidiNotes();
  if (midiInput) midiInput.onmidimessage = null;
  midiInput = input;
  if (input) input.onmidimessage = midiEvent;
  renderMidi();
}
function releaseMidiNotes() {
  for (const stop of [...midiNotes.values()]) stop(false);
  midiNotes.clear();
}
function midiEvent({ data }) {
  const [op, n, v] = data;
  const command = op & 240;
  const key = (op & 15) * 128 + n;
  if (command === 176 && (n === 123 || n === 120)) return releaseMidiNotes();
  if (command !== 144 && command !== 128) return;
  midiNotes.get(key)?.(true);
  midiNotes.delete(key);
  if (
    command === 128 ||
    !v ||
    document.hidden ||
    dialog.open ||
    drag ||
    s.ready.includes(me)
  )
    return;
  audio.resume();
  if (screen === 1 && n >= 48 && n <= 71) {
    const i = n - 48;
    if (remoteLift?.i === i || s.picks.some((p) => p.x === i && p.p !== me))
      return;
    const el = herd[i]?.el || $(`.stalls button[data-sheep="${i}"]`);
    if (!el) return;
    releaseMidiNotes();
    stopProgression();
    const stop = holdChord(i);
    sendLift(i);
    el.classList.add("midiHeld");
    playerTag(el, me);
    midiNotes.set(key, () => {
      stop();
      sendLift(null);
      el.classList.remove("midiHeld");
      el.querySelector(".playerTag:not(.isFriend)")?.remove();
    });
  } else if (screen === 3) {
    const i = bassNotes.findIndex((pitch) => pc(pitch) === pc(n));
    const el = $(`.strings button[data-string="${i}"]`);
    if (!el || el.matches(".active,.peerPlaying")) return;
    const voice = soundString(el, 0);
    midiNotes.set(key, (keep) => voice.release(keep));
  }
}
window.addEventListener("blur", releaseMidiNotes);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) releaseMidiNotes();
});
