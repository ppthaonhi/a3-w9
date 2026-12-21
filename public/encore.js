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
  if (dialog.open && (ended || dialog.querySelector(".mixMenu")))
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
    <div class="curtainActions">${action("chooseEncore", tr("Play another song", "Chọn bài để phát"), "ListMusic", "primary")}${action("nextSong", createTitle(), "Plus")}</div>
    <div class="curtainTools">${action("showExports", tr("Download", "Tải xuống"), "Download")}${action("showShare", tr("Share", "Chia sẻ"), "Share2")}${action("endLobby", liveBand() ? tr("End & leave", "Kết thúc và về sảnh") : tr("Back to lobby", "Về sảnh"), "House")}</div>`;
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
  if (!album && liveBand()) {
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
  const signature = ({ s: t }) =>
    JSON.stringify([
      t.title,
      t.names,
      t.guitarStyle,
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
  const list = records
    .map((row, i) => {
      const name = esc(row.s.title || "DOOME");
      const authors = esc(row.s.names.join(" & "));
      const info = styles.find((style) => style.id === row.mixChoice)?.name;
      return `<button type="button" data-record="${i}">${icon(i ? "Disc3" : "RotateCw")}<span><strong>${name}</strong><small>${i ? authors : tr("Play again", "Phát lại")}${info ? " · " + esc(info) : ""}</small></span>${icon("Play")}</button>`;
    })
    .join("");
  modal(
    tr("Choose the next song", "Chọn bài tiếp theo"),
    `<p>${liveBand() ? tr("Everyone in the room will hear your choice.", "Mọi người trong phòng sẽ cùng nghe bài bạn chọn.") : tr("Saved on this device", "Đã lưu trên thiết bị này")}</p><div class="setList">${list}</div>`,
  );
  for (const button of dialog.querySelectorAll("[data-record]")) {
    button.onclick = () => {
      const row = records[+button.dataset.record];
      dialog.close();
      changeSet("encore", {
        game: songParts(row.s),
        title: row.s.title,
        plan: row.songPlan ?? null,
        mix: row.mixChoice || "",
      });
    };
  }
}
function openComposer(key) {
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
      await hallCall("finish", { mixed: venue.state.mixed });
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
  if (card) card.inert = true;
  try {
    await finalSong({ at, choice: mix, stamp });
  } finally {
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
