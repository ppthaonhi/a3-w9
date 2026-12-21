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

function setMusicOption(key, value) {
  prefs[key] = value;
  applyPrefs();
  if (screen === 3 && key === "notation") bassStage();
  showNoteNames();
}
