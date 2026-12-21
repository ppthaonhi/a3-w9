// Optional creative tools use the same editable song as the farm.
const guestId = new URLSearchParams(location.search).get("listen");
let roomGone = false,
  stopConcert = () => {};
function uid() {
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
async function studioRequest(path, data) {
  const res = await fetch("/api/" + path, {
    signal: AbortSignal.timeout(
      path === "show" && data?.a === "poll" ? 3200 : 12000,
    ),
    ...(data
      ? {
          method: "POST",
          body: JSON.stringify(data),
          headers: { "Content-Type": "application/json" },
        }
      : {}),
  });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}
function trackStage() {
  if (id || guestId || demoConcert || !slot) return;
  s.session ??= uid();
  saveProgress();
  studioRequest("session", { stage: screen, session: s.session }).catch(
    () => {},
  );
}
function newSong() {
  modal(
    tr("Create game", "Tạo trò chơi"),
    `<div class="setup">
 ${randomField(tr("Song title", "Tên bài hát"), "songTitle", s.title || freshSuggestion("title"), 64, "title")}
 <div class="modeButtons"><button class="btn soloMode">${icon("UserRound")}Solo</button><button class="btn duoMode">${icon("Users")}Duo</button></div>
 </div>`,
  );
  const choose = (duo) => {
    if (busy) return;
    s.title = $("#songTitle").value.trim() || freshSuggestion("title");
    if (duo) return startDuo();
    modal(
      "Solo",
      `<div class="soloSetup">
        <strong>${icon("Music2")} ${esc(s.title)}</strong>
        <div class="lobbyPass"></div>
        <div class="actions"><button class="btn backMode">${tr("Back", "Quay lại")}</button><button class="btn primary startSolo">${icon("Play")}${tr("Play", "Chơi")}</button></div>
      </div>`,
    );
    $(".startSolo").onclick = solo;
    $(".backMode").onclick = newSong;
    dialog.oncancel = (e) => {
      if (!dialog.classList.contains("passZoom")) return;
      e.preventDefault();
      dialog.querySelector(".passCode")?.click();
    };
    lobbyTicket();
  };
  $(".soloMode").onclick = () => choose(false);
  $(".duoMode").onclick = () => choose(true);
}
function showExpired() {
  modal(
    tr("Room expired", "Phòng đã hết hạn"),
    `<p>${tr("Your part is saved on this device. Reopen it from Continue to play solo.", "Máy đã lưu phần của bạn. Mở mục Chơi tiếp để chuyển sang Solo.")}</p>${btn(tr("Lobby", "Về sảnh"), "leave()", "House")}`,
  );
}
function updatePartner() {
  const partner = 1 - me,
    done = s.ready.includes(partner);
  const n =
    screen === 1
      ? s.picks.filter((t) => t.p === partner).length
      : (s.hidden?.notes ?? s.notes.filter((t) => t.p === partner).length);
  const label = done
    ? tr("Ready", "Sẵn sàng")
    : screen === 1
      ? n + "/2"
      : screen === 2
        ? (n || 0) + " " + tr(n === 1 ? "verse" : "verses", "đoạn")
        : tr("Bass", "Bass");
  const armed = screen === 3 && s.recordReady?.includes(partner);
  const taking = armed && s.recordReady.length === 2;
  const shown = taking
    ? tr("Recording", "Đang thu")
    : armed
      ? tr("Ready", "Sẵn sàng")
      : label;
  const el = $(".partnerStatus");
  if (!el) return;
  el.innerHTML =
    (done || armed ? icon("Check") : icon("Users")) +
    `<span>${esc(s.names[partner])}</span> · <small>${shown}</small>`;
  el.title = s.names[partner] + " · " + shown;
  el.dataset.ready = !!(done || armed);
  if (partnerAction) paintAction();
}
let stopProgression = () => {},
  previewing = false;
function studioButtons() {
  if (screen === 1)
    return `<button class="btn previewChords" onclick="previewPicks()" aria-label="${previewing ? tr("Stop preview", "Dừng nghe thử") : tr("Preview chords", "Nghe thử hợp âm")}" aria-pressed="${previewing}" ${s.picks.length ? "" : "disabled"}>${icon(previewing ? "Pause" : "Play")}<span>${previewing ? tr("Stop", "Dừng") : tr("Preview", "Nghe thử")}</span></button>`;
  if (screen === 3)
    return btn(
      tr("Choir", "Đồng ca"),
      "editVoices()",
      "Users",
      "btn openChoir",
    );
  return "";
}
function previewPicks() {
  if (previewing) return stopProgression();
  const chosen = s.picks.slice();
  if (!chosen.length) return;
  audio.resume();
  previewing = true;
  const bus = gain(audio, live.guitar, 1);
  let timer,
    at = 0;
  stopProgression = () => {
    stopProgression = () => {};
    previewing = false;
    if (sessionLive?.action === "preview") shareAction("stop");
    clearTimeout(timer);
    bus.gain.setTargetAtTime(0, audio.currentTime, 0.02);
    setTimeout(() => bus.disconnect(), 150);
    if (screen === 1 && $(".previewChords"))
      $(".previewChords").outerHTML = studioButtons();
    document.querySelector(".audible")?.classList.remove("audible");
  };
  function next() {
    if (!previewing || screen !== 1) return;
    if (at === chosen.length) return stopProgression();
    const i = chosen[at].x;
    shareAction("preview", i, 1190);
    document.querySelector(".audible")?.classList.remove("audible");
    document.querySelectorAll(".stalls button")[at]?.classList.add("audible");
    brush(audio, bus, liveShape(i), audio.currentTime, 0.59, 1.22);
    at++;
    timer = setTimeout(next, 1160);
  }
  $(".previewChords").outerHTML = studioButtons();
  whenReady("nylon", next);
}
function editVoices() {
  stopStudio();
  bassStage();
  const v = [...(s.voices?.[me] || [0, 3, 5, 7])];
  const names = tr(
    ["Puff", "Cloud", "Snow", "Cream"],
    ["Bông", "Mây", "Sữa", "Kem"],
  );
  const note = (i) =>
    ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B", "C"][i] +
    (i === 12 ? 5 : 4);
  modal(
    tr("Sheep choir", "Dàn đồng ca"),
    `<div class="voiceBox"><small>${tr("Set each voice. The band will tune it to your chords.", "Chỉnh từng giọng. Khi diễn, cừu sẽ ngân theo hợp âm bạn chọn.")}</small>
 ${rep(4, (i) => `<div class="part"><button aria-label="${names[i]}" aria-pressed="${v[i] >= 0}">${bassSheep(i)}${names[i]}</button><input type="range" min="0" max="12" value="${Math.max(0, v[i])}" aria-label="${names[i]} · ${tr("Pitch", "Cao độ")}"><strong></strong></div>`)}
 <div class="actions">${btn(tr("Listen", "Nghe thử"), "", "Play", "btn hum")}${btn(tr("Shuffle", "Ngẫu nhiên"), "", "Shuffle", "btn dice")}</div>
 ${btn(tr("Save choir", "Lưu đồng ca"), "", "Check", "btn primary keepVoices")}</div>`,
  );
  const out = gain(audio, live.guitar, 1),
    hum = choir(audio, out);
  const parts = [...dialog.querySelectorAll(".part")];
  parts.forEach((row) => poseSheep(row.querySelector(".bassSheep"), 0, false));
  let timer;
  function sound(i) {
    audio.resume();
    if (v[i] >= 0)
      hum(
        60 + v[i],
        "o",
        audio.currentTime + 0.008,
        0.55,
        0.16,
        (i - 1.5) * 0.4,
      );
  }
  function update() {
    parts.forEach((row, i) => {
      const active = v[i] >= 0;
      const toggle = row.querySelector("button"),
        range = row.querySelector("input");
      toggle.setAttribute("aria-pressed", active);
      if (active) range.value = v[i];
      row.querySelector("strong").textContent = active
        ? note(v[i])
        : tr("Off", "Tắt");
      toggle.onclick = () => {
        v[i] = active ? -1 : +range.value;
        update();
        sound(i);
      };
      range.oninput = () => {
        v[i] = +range.value;
        update();
      };
      range.onchange = () => sound(i);
    });
  }
  update();
  function end() {
    clearInterval(timer);
    timer = null;
    parts.forEach((r) => r.classList.remove("sung"));
    if ($(".hum"))
      $(".hum").innerHTML = icon("Play") + tr("Listen", "Nghe thử");
  }
  function listen() {
    if (timer) return end();
    if (v.every((x) => x < 0))
      return toast(tr("Turn on a sheep first", "Bật ít nhất một giọng"));
    let n = 0;
    const beat = () => {
      parts.forEach((r) => r.classList.remove("sung"));
      if (v[n] >= 0) {
        parts[n].classList.add("sung");
        sound(n);
      }
      n = (n + 1) % 4;
    };
    beat();
    timer = setInterval(beat, 430);
    $(".hum").innerHTML = icon("Pause") + tr("Stop", "Dừng");
  }
  $(".hum").onclick = listen;
  $(".dice").onclick = () => {
    end();
    for (let i = 0; i < 4; i++)
      v[i] = [0, 2, 4, 7, 9, 12][Math.floor(Math.random() * 6)];
    update();
    listen();
  };
  $(".keepVoices").onclick = () => {
    act("voices", v);
    dialog.close();
  };
  dialog.addEventListener(
    "close",
    () => {
      end();
      out.disconnect();
    },
    { once: true },
  );
}

function lyricTools(box, input) {
  const tabs = box.querySelector(".ideaTabs"),
    area = box.querySelector("#suggest");
  const form = box.querySelector(".keywordForm"),
    chips = box.querySelector(".chips");
  let catalog,
    topic = 0,
    tab = "hint",
    sample = -1;
  const loaded = studioRequest("ideas?lang=" + lang)
    .then((v) => (catalog = v))
    .catch(() => null);
  function insert(value, line = false) {
    const blank = /\[[^\]]{1,50}\]/.exec(input.value);
    let start = blank && !line ? blank.index : input.selectionStart;
    let end = blank && !line ? start + blank[0].length : input.selectionEnd;
    if (line) {
      start = end = input.value.length;
      if (start && !input.value.endsWith("\n")) value = "\n" + value;
    } else if (start && !/\s$/.test(input.value.slice(0, start)) && !blank)
      value = " " + value;
    if (input.value.length + value.length - (end - start) > 350)
      return toast(
        tr("Start a new verse for more space", "Lấy tờ mới để viết thêm"),
      );
    input.setRangeText(value, start, end, "end");
    input.dispatchEvent(new Event("input"));
    const next = /\[[^\]]{1,50}\]/.exec(input.value);
    input.focus({ preventScroll: true });
    if (next) input.setSelectionRange(next.index, next.index + next[0].length);
    else input.scrollTop = input.scrollHeight;
  }
  function suggestion(list, isTemplate) {
    sample = (sample + 1) % list.length;
    const value = list[sample];
    area.innerHTML = `<p>${esc(value)}</p><div class="toolActions"><button class="useLine">${icon("Plus")}${isTemplate ? tr("Use template", "Dùng mẫu") : tr("Add lines", "Thêm vào lời")}</button><button class="nextIdea">${icon("Shuffle")}${tr("Another", "Đổi câu")}</button></div>`;
    area.querySelector(".useLine").onclick = () => insert(value, true);
    area.querySelector(".nextIdea").onclick = () =>
      suggestion(list, isTemplate);
  }
  function words() {
    const set = Object.entries(catalog.topics);
    const [name, values] = set[topic % set.length];
    area.innerHTML = `<div class="toolActions"><strong>${esc(name)}</strong><button class="swapWords">${icon("Shuffle")}${tr("New topic", "Đổi chủ đề")}</button></div>
   <div class="chips wordList">${values.map((w) => `<button>${esc(w)}</button>`).join("")}</div>`;
    area.querySelector(".swapWords").onclick = () => {
      topic++;
      words();
    };
    area
      .querySelectorAll(".wordList button")
      .forEach((b) => (b.onclick = () => insert(b.textContent)));
  }
  async function choose(mode) {
    hintId++;
    tab = mode;
    tabs
      .querySelectorAll("button")
      .forEach((b) => b.setAttribute("aria-pressed", b.dataset.tool === mode));
    form.hidden = chips.hidden = mode !== "hint";
    if (mode === "hint") return hint(true);
    area.innerHTML = loadingInline(
      tr("Opening idea book…", "Đang mở sổ gợi ý…"),
    );
    await loaded;
    if (!box.isConnected || mode !== tab) return;
    if (!catalog) {
      area.textContent = tr(
        "Offline. Use the keyword tool.",
        "Mất kết nối. Hãy thử gợi ý từ khoá.",
      );
      return;
    }
    if (mode === "words") return words();
    const list = mode === "mad" ? catalog.templates : catalog.lines;
    sample = Math.floor(Math.random() * list.length) - 1;
    suggestion(list, mode === "mad");
  }
  tabs
    .querySelectorAll("button")
    .forEach((b) => (b.onclick = () => choose(b.dataset.tool)));
}

const listener = uid();
let album,
  liveStream,
  reactionCounts = {},
  heard = false;
function closeStream() {
  liveStream?.close();
  liveStream = null;
}
function countListen() {
  const ref = guestId || s.shared?.[mixChoice || "auto"];
  if (!ref || heard) return;
  heard = true;
  studioRequest("songs/" + ref + "/listen", {}).catch(() => {
    heard = false;
  });
}
function updateCounts(counts) {
  reactionCounts = counts;
  for (const key of cheerTypes) {
    const n = counts[key] || 0;
    const btn = document.querySelector('[data-emote="' + key + '"]');
    if (btn) {
      if (n) btn.dataset.total = n > 999 ? "999+" : n;
      else delete btn.dataset.total;
    }
    const num = document.querySelector('[data-count="' + key + '"]');
    if (num) num.textContent = n;
  }
}
function linkLive() {
  closeStream();
  if (!album?.ref || !window.EventSource) return;
  const feed = (liveStream = new EventSource(
    "/api/songs/" + album.ref + "/events?listener=" + listener,
  ));
  feed.onmessage = (e) => {
    if (feed !== liveStream) return;
    const item = JSON.parse(e.data);
    if (item.removed) {
      closeStream();
      if (guestId) {
        dialog.close();
        stopConcert();
        sharedError();
      } else
        toast(tr("This link is unavailable", "Liên kết không còn khả dụng"));
      return;
    }
    updateCounts(item.counts);
    if (item.type && item.from !== listener)
      $(".cheers")?.cheer?.(item.type, true);
  };
}
function postReaction(type) {
  if (!album?.ref)
    return updateCounts({
      ...reactionCounts,
      [type]: (reactionCounts[type] || 0) + 1,
    });
  const ref = album.ref;
  studioRequest("songs/" + ref + "/reactions", { type, from: listener })
    .then((r) => {
      if (album?.ref === ref && !liveStream?.readyState) updateCounts(r.counts);
    })
    .catch((e) => {
      if (e.message !== "429")
        toast(tr("Reaction shown here only", "Chỉ hiển thị trên máy này"));
    });
}
function sharedError() {
  main.innerHTML = `<div class="recordLoad"><div>${dressed(6)}<h2>${tr("This song is unavailable", "Chưa mở được bài hát")}</h2><p>${tr("Check the link or try again later.", "Kiểm tra đường dẫn hoặc thử lại sau.")}</p>${btn(tr("Lobby", "Về sảnh"), "leave()", "House", "btn primary")}</div></div>`;
}
async function loadShared(ref) {
  screen = 4;
  document.body.dataset.stage = 4;
  controls();
  main.innerHTML = "<section></section>";
  const report = recordLoading($("section"));
  report(tr("Opening a shared concert…", "Đang mở buổi diễn…"));
  try {
    if (!/^[\w-]{20,40}$/.test(ref)) throw Error();
    const item = await studioRequest("songs/" + ref);
    s = item.game;
    mixChoice = item.mix;
    songPlan = item.plan;
    screen = 0;
    reactionCounts = item.counts;
    render();
  } catch {
    sharedError();
  }
}
function installAlbum(title, cover, form, record) {
  const ref = guestId || s.shared?.[mixChoice || "auto"];
  album = {
    title,
    cover,
    form,
    ref,
    record,
    authors: s.names.join(" & "),
    lyrics: s.notes.map((n) => n.text),
  };
  $(".transport .shareButton").onclick = () => albumDetails(true);
  $(".transport .downloadButton").onclick = () => openDownloads(album);
  const track = $("#track");
  const nameButton = document.createElement("button");
  nameButton.textContent = title;
  nameButton.onclick = () => albumDetails();
  track.replaceChildren(nameButton);
  track.title = tr("Open album", "Mở album");
  updateCounts(reactionCounts);
  showNoteNames();
  linkLive();
}
function albumDetails(sharing = false) {
  const current = album;
  const { title, cover, form, ref } = current;
  const labels = cheerStickers();
  modal(
    sharing
      ? tr("Share your song", "Chia sẻ bài hát")
      : guestId
        ? "Album"
        : tr("Your album", "Album"),
    `<div class="album${sharing ? " shareAlbum" : ""}">
 <div class="albumTitle"><div>${cover}</div><div><strong>${esc(title)}</strong><span>${esc(s.names.join(" & "))}</span><small>${form.style.name} · ${form.bpm} BPM</small></div></div>
 <div class="countRow">${cheerTypes.map((k) => `<span title="${labels[k][0]}">${svg(64, 64, labels[k][1])}<b data-count="${k}">${reactionCounts[k] || 0}</b></span>`).join("")}</div>
 <div class="albumParts">${s.names
   .map(
     (name, i) => `<div><b>${esc(name)}</b>
 <p>${s.picks
   .filter((t) => t.p === i)
   .map((t) => chords[t.x])
   .join(" · ")}</p>
 <p>${s.notes
   .filter((t) => (t.p || 0) === i)
   .map((t) => esc(t.text))
   .join("\n")}</p>
 <small>Bass · ${
   s.bass
     .filter((t) => t.p === i)
     .map((t) => "EADG"[t.x])
     .join(" ") || tr("Auto", "Tự động")
 }</small></div>`,
   )
   .join("")}</div>
 <div class="linkArea">${ref ? "" : `<small>${tr("Saves this mix, names and lyrics on this server. People with access to DOOME can listen using the link.", "Lưu bản phối, tên và lời trên máy chủ này. Người có quyền vào DOOME có thể nghe qua liên kết.")}</small><button class="btn primary publish">${icon("Link")}${tr("Create listening link", "Tạo liên kết nghe")}</button>`}</div>
 <button type="button" class="getFiles">${icon("Download")}${tr("Download files", "Tải tệp về máy")}</button>
 ${!spectator && !guestId && !id && !demoConcert ? btn(tr("Edit bass & choir", "Sửa bass và đồng ca"), "dialog.close();act('previous')", "Undo2", "editTake") : ""}</div>`,
  );
  const area = $(".linkArea");
  $(".getFiles").onclick = () => openDownloads(current);
  if (sharing) $(".albumTitle").after(area, $(".getFiles"));
  dialog.scrollTop = 0;
  if (ref) return showLink(area, ref);
  const publish = $(".publish");
  publish.onclick = async () => {
    publish.disabled = true;
    publish.innerHTML = loadingInline(
      tr("Creating link…", "Đang tạo liên kết…"),
    );
    try {
      const result = await studioRequest("songs", {
        game: {
          names: s.names,
          picks: s.picks,
          notes: s.notes,
          bass: s.bass,
          voices: s.voices,
        },
        title,
        mix: form.style.id,
        plan: songPlan,
      });
      if (current !== album || screen !== 4) return;
      album.ref = result.id;
      s.shared ??= {};
      s.shared[mixChoice || "auto"] = result.id;
      saveProgress();
      if (dialog.open && $(".linkArea")) showLink($(".linkArea"), result.id);
      linkLive();
    } catch (err) {
      if (!area.isConnected || current !== album) return;
      publish.disabled = false;
      publish.textContent = tr("Try again", "Thử lại");
      area.querySelector(".shareError")?.remove();
      const note = document.createElement("small");
      note.className = "shareError";
      note.setAttribute("role", "alert");
      note.textContent =
        err.message === "429"
          ? tr(
              "Too many links. Try again in a minute.",
              "Đã tạo nhiều liên kết. Hãy thử lại sau một phút.",
            )
          : tr(
              "Link unavailable. Check your connection or save the audio file below.",
              "Chưa tạo được liên kết. Kiểm tra mạng hoặc tải nhạc bên dưới.",
            );
      area.append(note);
    }
  };
}
function showLink(area, ref) {
  const url = new URL(location.pathname, location.origin);
  url.searchParams.set("listen", ref);
  const link = url.href;
  area.innerHTML = `<div class="listenLink"><div class="roomQR"></div><div><input aria-label="${tr("Listening link", "Liên kết nghe")}" readonly value="${esc(link)}"><button class="btn primary copySong">${icon("Copy")}${tr("Copy link", "Chép liên kết")}</button></div></div>
  ${navigator.share ? `<button type="button" class="sendSong">${icon("Share2")}${tr("Share link…", "Chia sẻ liên kết…")}</button>` : ""}
  <small role="status">${tr("Listeners need access to this DOOME server.", "Người nghe cần có quyền truy cập máy chủ DOOME này.")}</small>`;
  const input = area.querySelector("input"),
    status = area.querySelector("small");
  withQR(area.querySelector(".roomQR"), link);
  function selectLink() {
    input.focus();
    input.select();
    input.setSelectionRange(0, link.length);
  }
  input.onclick = selectLink;
  area.querySelector(".copySong").onclick = async (e) => {
    const button = e.currentTarget;
    let copied = false;
    try {
      await navigator.clipboard.writeText(link);
      copied = true;
    } catch {
      selectLink();
      try {
        copied = document.execCommand("copy");
      } catch {}
    }
    if (copied) {
      button.innerHTML = icon("Check") + tr("Copied", "Đã chép");
    } else {
      selectLink();
      status.textContent = tr(
        "Link selected. Press Ctrl+C or use Copy on your device.",
        "Đã chọn liên kết. Nhấn Ctrl+C hoặc chọn Sao chép trên thiết bị.",
      );
    }
  };
  const send = area.querySelector(".sendSong");
  if (send)
    send.onclick = async () => {
      try {
        await navigator.share({ title: album.title, url: link });
      } catch (err) {
        if (err.name !== "AbortError")
          status.textContent = tr(
            "Use Copy link to share instead.",
            "Chọn Chép liên kết để chia sẻ.",
          );
      }
    };
}
