// A song can finish many times under one audience ticket. The song in the
// player's save slot stays intact while a different record is on the turntable.
let playingArchive = false,
  loadedSet = 0,
  loadingSet = 0,
  changingSet = false;
const musicianView = () =>
  !spectator && !guestId && !demoConcert && screen === 4;
const liveBand = () => musicianView() && venue.joined() && !venue.state.ended;
const endingTitle = () => tr("The concert has ended", "Buổi diễn đã kết thúc");
const createTitle = () => tr("Create a new song", "Tạo bài mới");

function curtain(sec, ended = false) {
  const existing = sec.querySelector(".finale");
  if (existing?.dataset.ended === String(ended)) return;
  if (dialog.open && (ended || dialog.querySelector(".mixMenu,.setManager")))
    dialog.close();
  if (ended) greenRoom?.close();
  stopConcert();
  prepStage?.destroy();
  sec.classList.add("showtime", "concertRoom");
  sec.classList.remove("openingNight", "drawingCurtain");
  const panel = existing || document.createElement("div");
  if (!existing) {
    panel.className = "finale";
    if (prefs.still) panel.classList.add("noMotion");
    const cloth = velvetDrape(0, 532)
      .replaceAll("fold", "lastFold")
      .replaceAll("proscenium", "lastProscenium");
    panel.innerHTML = `<svg class="lastDrape" aria-hidden="true" viewBox="-479 0 958 520" preserveAspectRatio="none">${cloth}</svg><div class="curtainCard" role="region" aria-live="polite"></div>`;
    for (const node of sec.children) node.inert = true;
    sec.append(panel);
  }
  panel.dataset.ended = String(ended);
  const card = panel.querySelector(".curtainCard");
  const audience = !!spectator;
  const action = (name, label, glyph, accent = "") =>
    `<button type="button" class="btn ${name} ${accent}">${icon(glyph)}${label}</button>`;
  const lobby = action("endLobby", tr("Back to lobby", "Về sảnh"), "House");
  const title = esc(
    $("#track")?.textContent || venue.state?.title || s.title || "DOOME",
  );
  const record = album?.cover || $(".disc")?.innerHTML;
  const sleeve = record ? `<div class="curtainVinyl">${record}</div>` : "";
  if (ended) {
    card.innerHTML = `<div class="curtainMark">${icon("Heart")}</div><h2>${endingTitle()}</h2>
    <p>${audience ? tr("Thanks for listening! Now it’s your turn to make music.", "Cảm ơn bạn đã lắng nghe! Đến lượt bạn làm nhạc rồi.") : tr("Your partner closed the room.", "Bạn cùng chơi đã đóng phòng.")}</p>
    <div class="curtainActions">${action("ownSong", tr("Make my own song", "Tạo bài của mình"), "Plus", "primary")}${lobby}</div>`;
    card.querySelector(".ownSong").onclick = () => openComposer();
  } else if (audience) {
    card.innerHTML = `${sleeve}<h2>${title}</h2><p>${tr("The band is picking the next song. Stay here to hear it live.", "Ban nhạc đang chọn bài tiếp theo. Ở lại đây để nghe tiếp nhé!")}</p><div class="curtainActions">${lobby}</div>`;
  } else {
    card.innerHTML = `<div class="recordSummary">${sleeve}<div><small>${tr("Song finished", "Đã phát hết bài")}</small><h2>${title}</h2></div></div>
    <div class="curtainActions">${action("chooseEncore", lineupTitle(), "ListMusic", "primary")}${action("nextSong", createTitle(), "Plus")}</div>
    <div class="curtainTools">${action("showExports", tr("Download", "Tải xuống"), "Download")}${action("showShare", tr("Share", "Chia sẻ"), "Share2")}${playerFeedback.link()}${action("endLobby", liveBand() ? tr("End & leave", "Kết thúc và về sảnh") : tr("Back to lobby", "Về sảnh"), "House")}</div>`;
    if (album) {
      card.querySelector(".showExports").onclick = () => openDownloads(album);
      card.querySelector(".showShare").onclick = () => albumDetails(true);
    } else {
      card.querySelector(".showExports").remove();
      card.querySelector(".showShare").remove();
    }
    card.querySelector(".chooseEncore").onclick = chooseEncore;
    card.querySelector(".nextSong").onclick = () => changeSet("newSet");
  }
  card.querySelector(".endLobby").onclick = () => leave();
  card.querySelector("button")?.focus({ preventScroll: true });
}
async function chooseEncore() {
  const library = saves().filter(
    (row) =>
      row.s?.stage === 4 &&
      row.s.picks?.length >= 2 &&
      (row.s.notes?.length || row.s.instrumental),
  );
  let here = { s, songPlan, mixChoice: album?.form.style.id || mixChoice };
  if (!album && liveBand() && venue.state.intermission) {
    // A player may reload between songs, with a different track in their save.
    try {
      const state = await hallCall("score");
      if (!state.intermission || state.ended) return;
      if (state.score)
        here = {
          s: state.score.game,
          songPlan: state.score.plan,
          mixChoice: state.score.mix,
        };
    } catch {
      toast(
        tr(
          "Couldn’t load the song. Please try again.",
          "Chưa tải được bài. Thử lại nhé.",
        ),
      );
      return;
    }
  }
  // Replayed scores have fresh note IDs. Compare the musical contents, not save metadata.
  const signature = ({ s: t, songPlan: plan }) =>
    JSON.stringify([
      t.title,
      t.names,
      t.guitarStyle,
      t.guitarMode,
      plan?.phrase ?? plan?.melody,
      t.loopBpm,
      t.picks.map((p) => p.x),
      songParts(t).notes.map((n) => n.text),
      t.bass.map((n) => [n.x, n.ms, n.curve]),
      t.names.map((_, i) => t.voices?.[i] ?? null),
    ]);
  const seen = new Set();
  const records = [here, ...library].filter((row) => {
    const key = signature(row);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  showLineup(records);
}
const lineupTitle = () => tr("Setlist", "Danh sách phát");
const privateQueue = [];
const upcoming = () =>
  venue.joined() ? venue.state.queue || [] : privateQueue;
const afterSong = () => !!$(".finale") || venue.state?.intermission;
const genreName = (mix) => styles.find((style) => style.id === mix)?.name || "";
function lineButton() {
  return `<button type="button" class="round lineupButton" aria-label="${lineupTitle()}" title="${lineupTitle()}" aria-haspopup="dialog" onclick="openLineup()">
  ${icon("ListMusic")}<b></b></button>`;
}
function openLineup() {
  if (musicianView()) return chooseEncore();
  if (spectator) showLineup([]);
}
function refreshLineup() {
  const queue = upcoming(),
    count = queue.length;
  const counter = $(".lineupButton b");
  if (counter) counter.textContent = count ? String(count) : "";
  const pane = dialog.querySelector(".setManager");
  if (!dialog.open || !pane) return;
  const revision = JSON.stringify([
    queue.map((t) => [t.title, t.mix]),
    venue.state?.queueRev,
    !!afterSong(),
  ]);
  if (pane.dataset.rev === revision) return;
  pane.dataset.rev = revision;
  pane.querySelector(".setCount").textContent = count + " / 12";
  const list = pane.querySelector(".upcoming");
  const offset = list.scrollTop;
  const controls = (i, op, iconName, label, disabled = false) =>
    `<button data-op="${op}" data-at="${i}" type="button" aria-label="${label} ${i + 1}" title="${label}" ${disabled ? "disabled" : ""}>${icon(iconName)}</button>`;
  list.innerHTML = count
    ? queue
        .map(
          ({ title, mix }, i) => `<li><b>${String(i + 1).padStart(2, "0")}</b>
    <span><strong>${esc(title || "DOOME")}</strong><small>${esc(genreName(mix))}</small></span>
    ${spectator ? "" : controls(i, "up", "ChevronRight", tr("Move up", "Đưa lên"), !i) + controls(i, "down", "ChevronRight", tr("Move down", "Đưa xuống"), i === count - 1) + controls(i, "remove", "X", tr("Remove", "Bỏ bài"))}</li>`,
        )
        .join("")
    : `<li class="emptyQueue">${icon("ListMusic")}${spectator ? tr("No more songs queued.", "Chưa có bài tiếp theo.") : tr("Use + to add a song. It will play when this one ends.", "Bấm + để thêm bài. Hết bài này, bài tiếp theo sẽ tự phát.")}</li>`;
  list.scrollTop = offset;
  for (const button of pane.querySelectorAll("[data-add]"))
    button.disabled = count >= 12;
  pane.querySelector(".startQueue").hidden =
    !!spectator || !count || !afterSong();
}
function showLineup(records) {
  const finished = afterSong();
  const now = esc(
    $("#track")?.textContent || venue.state?.title || s.title || "DOOME",
  );
  const addLabel = tr("Add to setlist", "Thêm vào danh sách");
  const library = records
    .map((row, i) => {
      const title = esc(row.s.title || "DOOME"),
        genre = genreName(row.mixChoice);
      const authors = esc(row.s.names.join(" & "));
      const label = finished ? tr("Play now", "Phát ngay") : addLabel;
      return `<div class="recordOption"><button type="button" data-record="${i}" ${finished ? "" : "data-add"} title="${label}" aria-label="${label} · ${title}">
      ${icon(i ? "Disc3" : "RotateCw")}<span><strong>${title}</strong><small>${i ? authors : tr("Play again", "Phát lại")}${genre ? " · " + genre : ""}</small></span>
      ${icon(finished ? "Play" : "Plus")}</button>${finished ? `<button type="button" data-add data-extra="${i}" title="${addLabel}" aria-label="${addLabel} · ${title}">${icon("Plus")}</button>` : ""}</div>`;
    })
    .join("");
  modal(
    lineupTitle(),
    `<div class="setManager">
    <div class="onAirTitle">${icon("Disc3")} <span>${finished ? tr("Just played", "Vừa phát") : tr("Now playing", "Đang phát")}</span><strong>${now}</strong></div>
    <div class="setColumns"><div class="queuePane">
    <h3>${tr("Up next", "Tiếp theo")} <small class="setCount" aria-live="polite"></small></h3>
    <ol class="upcoming"></ol>
    <button type="button" hidden class="startQueue btn primary" data-op="start">${icon("Play")}${tr("Play setlist", "Phát danh sách")}</button>
    </div>
    ${spectator ? "" : `<div><h3>${tr("Saved songs", "Bài đã lưu")}</h3><div class="setList">${library}</div></div>`}</div>
    ${spectator ? "" : `<small class="queueTip">${finished ? tr("▶ Play now  ·  + Add to setlist", "▶ Phát ngay  ·  + Thêm vào danh sách") : liveBand() ? tr("Everyone in the show can see the order.", "Cả phòng đều thấy thứ tự bài hát.") : tr("Saved on this device", "Đã lưu trên thiết bị này")}</small>`}
    </div>`,
  );
  const pane = dialog.querySelector(".setManager");
  refreshLineup();
  if (spectator) return;
  pane.onclick = async (e) => {
    const button = e.target.closest("button");
    if (!button || button.disabled || pane.inert) return;
    const { op, at, record, extra } = button.dataset;
    const row = records[Number(record ?? extra)];
    const props = row
      ? {
          game: songParts(row.s),
          title: row.s.title,
          plan: row.songPlan ?? null,
          mix: row.mixChoice || "",
        }
      : {};
    if (row && !button.hasAttribute("data-add")) {
      dialog.close();
      return changeSet("encore", props);
    }
    const index = Number(at),
      move = op === "up" || op === "down",
      to = op === "up" ? index - 1 : index + 1;
    const queue = upcoming();
    const operation = row ? "add" : move ? "move" : op;
    const before = queue.length;
    const done = busySheep(
      tr("Updating setlist…", "Đang cập nhật danh sách…"),
      400,
    );
    pane.inert = true;
    try {
      if (liveBand()) {
        await hallCall("lineup", {
          op: operation,
          index,
          to,
          revision: venue.state.queueRev || 0,
          mixed: venue.state.mixed,
          ...props,
        });
      } else if (operation === "start") {
        const next = privateQueue.shift();
        dialog.close();
        await changeSet("encore", next);
      } else if (row && queue.length < 12) privateQueue.push(props);
      else if (move)
        privateQueue.splice(to, 0, privateQueue.splice(index, 1)[0]);
      else if (op === "remove") privateQueue.splice(index, 1);
      refreshLineup();
      const list = pane.querySelector(".upcoming");
      if (row && upcoming().length > before) list.scrollTop = list.scrollHeight;
    } catch {
      queueHall(10);
      toast(
        tr(
          "Check the latest order and try again.",
          "Kiểm tra lại thứ tự bài rồi thử lại nhé.",
        ),
      );
    } finally {
      pane.inert = false;
      done();
    }
  };
}

function openComposer(key) {
  if (spectator) globalThis.farmUsage?.measure("composeFan");
  saveProgress();
  slot = null;
  sessionStorage.removeItem("activeSong");
  if (key) sessionStorage.setItem("doome.nextShow", key);
  farmWindow().location.href = location.pathname + "?compose=1";
}
function startComposer() {
  const key = sessionStorage.getItem("doome.nextShow");
  sessionStorage.removeItem("doome.nextShow");
  if (key) s.showKey = key;
  resetGameURL();
  mountLobbyInvite();
  newSong();
}
async function changeSet(action, props = {}) {
  if (changingSet) return;
  changingSet = true;
  audio.resume();
  const done = busySheep(
    tr("Preparing the stage…", "Đang chuẩn bị sân khấu…"),
    220,
  );
  try {
    await venue.pending;
    if (!liveBand()) {
      if (action === "newSet") return openComposer();
      if (action === "endShow") return returnToLobby();
      return await playScore(
        { ...props, game: { ...props.game, title: props.title } },
        0,
      );
    }
    if (action !== "endShow" && !venue.state.intermission) {
      await hallCall("finish", { mixed: venue.state.mixed, manual: true });
    }
    const nextKey = action === "newSet" ? uid() : undefined;
    const info = await hallCall(action, {
      mixed: venue.state.mixed,
      nextKey,
      ...props,
    });
    if (action === "endShow") return returnToLobby();
    if (info.ended) return;
    if (nextKey) return openComposer(nextKey);
  } catch (error) {
    queueHall(20);
    toast(
      tr(
        "Couldn’t update the concert. Please try again.",
        "Chưa cập nhật được buổi diễn. Thử lại nhé.",
      ),
    );
  } finally {
    changingSet = false;
    done();
  }
}
async function songFinished(sec) {
  if (!sec.isConnected || sec.querySelector(".finale")) return;
  if (spectator) globalThis.farmUsage?.measure("endFan");
  if (musicianView()) globalThis.farmUsage?.finish();
  if (!liveBand() && musicianView() && privateQueue.length) {
    const next = privateQueue.shift();
    await changeSet("encore", next);
    return;
  }
  if (!liveBand() || !venue.state.starts) return curtain(sec);
  const mixed = +sec.dataset.mixed;
  if (mixed !== venue.state.mixed) return;
  for (let i = 0; i < 3; i++) {
    try {
      await hallCall("finish", { mixed });
      return;
    } catch {
      if (
        !liveBand() ||
        venue.state.mixed !== mixed ||
        venue.state.intermission
      )
        return;
      await new Promise((resolve) => setTimeout(resolve, 300 * (i + 1)));
    }
  }
  if (+sec.dataset.mixed === mixed) {
    curtain(sec);
    toast(
      tr(
        "Concert offline. Reconnecting…",
        "Buổi diễn mất kết nối. Đang kết nối lại…",
      ),
    );
  }
}
async function readyForSet(stamp) {
  await hallCall("ready", { mixed: stamp });
  while (
    venue.joined() &&
    venue.state.encore === stamp &&
    !venue.state.intermission
  ) {
    if (venue.state.starts) return venue.state.starts;
    if (Date.now() - venue.lastSeen > 20000)
      throw Error("Concert connection lost");
    await new Promise((resolve) => setTimeout(resolve, 80));
  }
  return null;
}
async function playScore(score, at, stamp = 0) {
  const { game, mix, plan } = score;
  if (dialog.open) dialog.close();
  stopConcert();
  prepStage?.destroy();
  const sec = $("section");
  if (!spectator) {
    saveProgress();
    playingArchive = true;
  }
  s = { ...game, stage: 4, performed: true, showKey: s.showKey, v: s.v };
  songPlan = plan ?? null;
  mixChoice = mix;
  playhead = 0;
  album = null;
  heard = false;
  reactionCounts = {};
  const card = sec.querySelector(".curtainCard");
  const transition = document.createElement("div");
  transition.className = "trackChange";
  transition.setAttribute("role", "status");
  transition.innerHTML = `${icon("Disc3")}<span><small>${tr("Up next", "Tiếp theo")}</small><strong>${esc(game.title || "DOOME")}</strong></span>`;
  sec.append(transition);
  if (card) card.inert = true;
  try {
    await finalSong({ at, choice: mix, stamp, replay: true });
  } finally {
    transition.remove();
    if (card) card.inert = false;
  }
  if (sec.isConnected && stamp === venue.state?.encore) loadedSet = stamp;
}
async function loadSet(info) {
  if (loadingSet === info.encore || loadedSet === info.encore) return;
  loadingSet = info.encore;
  if (spectator) guestMix = info.mixed;
  try {
    const current = info.score ? info : await hallCall("score");
    if (
      loadingSet !== info.encore ||
      current.encore !== info.encore ||
      !current.score ||
      current.intermission ||
      current.ended
    )
      return;
    await playScore(current.score, current.starts, current.encore);
  } catch {
    if (loadingSet === info.encore)
      toast(tr("Retrying the next song…", "Đang tải lại bài tiếp theo…"));
  } finally {
    if (loadingSet === info.encore) loadingSet = 0;
  }
}
function syncSet(info) {
  if (screen !== 4 || (!spectator && !musicianView())) return false;
  if (info.ended) {
    clearTimeout(venue.poll);
    venue.stopped = true;
    hallNotice?.close();
    hallNotice = null;
    controls();
    curtain($("section"), true);
    return true;
  }
  if (info.stage !== 4 || (spectator && !info.attending)) return false;
  if (info.firstEnded && musicianView()) globalThis.farmUsage?.finish();
  refreshLineup();
  if (info.intermission) {
    curtain($("section"));
    return true;
  }
  if (info.encore && loadedSet !== info.encore) {
    loadSet(info);
    return true;
  }
  return false;
}
