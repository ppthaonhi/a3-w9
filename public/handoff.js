// Only the new tab holds the request's proof. The other musician gets the
// short comparison number and can permit a move into the *other* seat only.
const moveStorage = "doome.deviceMove";
let activeMove, decisionCard;
function offerMove(info, message = "") {
  clearInvite();
  dialog.oncancel = null;
  modal(
    tr("Rejoin Duo", "Vào lại Duo"),
    `<div class="movePane">
    <div class="invitedCode">Duo <strong>${esc(info.code)}</strong></div>
    <p>${esc(message || tr("Both seats are taken. Changing devices? Close the game on your old device, then ask your partner to let you back in.", "Phòng đã đủ hai người. Nếu bạn đổi máy, hãy đóng game trên máy cũ rồi nhờ bạn cùng chơi xác nhận."))}</p>
    <button class="btn primary requestMove">${icon("Users")}${tr("Request to rejoin", "Xin vào lại phòng")}</button></div>`,
  );
  $(".requestMove").onclick = () => {
    audio.resume();
    const move = {
      code: info.code,
      ref: info.ref || "",
      proof: uid(),
      since: Date.now(),
    };
    try {
      sessionStorage.setItem(moveStorage, JSON.stringify(move));
    } catch {
      /* Keep the approval flow usable without tab storage. */
    }
    waitForMove(move);
  };
}

function resumeMove(code) {
  let saved;
  try {
    saved = JSON.parse(sessionStorage.getItem(moveStorage));
  } catch {}
  if (
    !saved ||
    Date.now() - saved.since > 120000 ||
    (code && code !== saved.code) ||
    !/^[A-Z]-\d{3}$/.test(saved.code) ||
    !/^[\da-f]{24}$/.test(saved.proof)
  )
    return false;
  waitForMove(saved, true);
  return true;
}

function waitForMove(move, resuming = false) {
  const key = move.proof;
  const props = { proof: key, invite: move.ref };
  activeMove = move;
  modal(
    tr("Switch devices", "Đổi thiết bị"),
    `<div class="movePane">
    <span>Duo · ${esc(move.code)}</span>
    <strong class="movePin" aria-live="polite">····</strong>
    <p>${tr("Tell your partner these four digits. Keep this screen open while they confirm.", "Đọc 4 số này cho bạn cùng chơi. Giữ màn hình này mở trong lúc chờ xác nhận.")}</p>
    <small role="status"></small>
    <button class="btn cancelMove">${tr("Cancel", "Huỷ")}</button></div>`,
  );
  const note = dialog.querySelector(".movePane small"),
    pin = dialog.querySelector(".movePin");
  let timer,
    asked = resuming;
  const pending = () => activeMove === move && note.isConnected && dialog.open;
  function done() {
    clearTimeout(timer);
    activeMove = null;
    try {
      sessionStorage.removeItem(moveStorage);
    } catch {}
    dialog.oncancel = null;
  }
  function cancel() {
    if (!pending()) return;
    done();
    dialog.close();
    api("moveCancel", props, move.code).catch(() => {});
  }
  dialog.querySelector(".cancelMove").onclick = dialog.querySelector(
    ".close",
  ).onclick = cancel;
  dialog.oncancel = (e) => {
    e.preventDefault();
    cancel();
  };
  function fail(text) {
    done();
    offerMove(move, text);
  }
  async function check() {
    if (!pending()) return;
    try {
      const r = await api(asked ? "moveCheck" : "moveAsk", props, move.code);
      if (!pending()) return;
      if (r.s && r.token === key) {
        done();
        enterDuo(r);
        toast(
          tr("Welcome back, ", "Chào mừng bạn trở lại, ") + s.names[me] + "!",
        );
        return;
      }
      if (r.state === "declined")
        return fail(
          tr(
            "Your partner declined. Check with them before trying again.",
            "Bạn cùng chơi đã từ chối. Hãy liên hệ với bạn ấy trước khi thử lại.",
          ),
        );
      if (r.error === "Request pending")
        return fail(
          tr(
            "A request is already waiting. Try again in a moment.",
            "Đang có một yêu cầu chờ xác nhận. Thử lại sau nhé.",
          ),
        );
      if (r.error) return fail(inviteError(r.error));
      if (r.state !== "waiting")
        return fail(
          tr(
            "The request expired. Send another to get a new number.",
            "Yêu cầu đã hết hạn. Gửi lại để nhận mã mới.",
          ),
        );
      asked = true;
      if (pin.textContent !== r.pin) pin.textContent = r.pin;
      note.textContent =
        tr("Waiting for approval", "Đang chờ xác nhận") +
        " · " +
        Math.ceil(r.remaining / 1000) +
        "s";
    } catch {
      if (!pending()) return;
      if (Date.now() - move.since > 110000) return fail(inviteError("offline"));
      note.textContent = tr("Reconnecting…", "Đang kết nối lại…");
    }
    timer = setTimeout(check, 1100);
  }
  check();
}

// Use a separate dialog so a decision never discards work in a lyric editor,
// room setup, the backstage pass or the current setlist.
function showMoveRequest(request) {
  if (decisionCard?.dataset.move === request?.id) return;
  if (decisionCard) {
    decisionCard.close();
    decisionCard.remove();
    decisionCard = null;
  }
  if (!request || request.target !== 1 - me || roomGone) return;
  const card = (decisionCard = document.createElement("dialog"));
  card.className = "moveDecision";
  card.dataset.move = request.id;
  card.setAttribute("aria-labelledby", "moveTitle");
  const peer = s.names[request.target] || tr("Your partner", "Bạn cùng chơi");
  card.innerHTML = `<div class="movePane">
    <h2 id="moveTitle">${tr("Rejoin Duo?", "Cho bạn vào lại Duo?")}</h2>
    <b>${esc(peer)} · P${request.target + 1} · ${esc(id)}</b>
    <strong class="movePin">${esc(request.pin)}</strong>
    <p>${tr("Only approve if your partner reads you this number. Their previous device will lose access.", "Chỉ xác nhận khi bạn cùng chơi đọc đúng mã này. Máy cũ của bạn ấy sẽ mất quyền truy cập.")}</p>
    <div class="actions"><button class="btn declineMove">${tr("Decline", "Từ chối")}</button>
    <button class="btn primary acceptMove">${icon("Check")}${tr("Approve", "Xác nhận")}</button></div>
    <small role="status"></small></div>`;
  document.body.append(card);
  card.showModal();
  async function decide(approve) {
    if (card.dataset.sending) return;
    card.dataset.sending = "1";
    const buttons = card.querySelectorAll("button");
    buttons.forEach((b) => (b.disabled = true));
    try {
      const result = await api("moveDecide", {
        id: request.id,
        target: request.target,
        approve,
      });
      if (result.error === "Retry") throw Error();
      if (card === decisionCard) showMoveRequest(null);
      if (result.state === "approved") {
        updateDuoKey(result.showKey);
        toast(moveConfirmed(peer));
      } else if (result.error)
        toast(
          tr("The request is no longer active.", "Yêu cầu đã hết hiệu lực."),
        );
      nudgePoll();
    } catch {
      delete card.dataset.sending;
      buttons.forEach((b) => (b.disabled = false));
      card.querySelector("small").textContent = tr(
        "Check your connection and try again.",
        "Kiểm tra mạng rồi thử lại nhé.",
      );
    }
  }
  card.querySelector(".acceptMove").onclick = () => decide(true);
  card.querySelector(".declineMove").onclick = () => decide(false);
  card.oncancel = (e) => {
    e.preventDefault();
    decide(false);
  };
}
function moveConfirmed(peer) {
  return (
    tr("Approved the device change for ", "Đã xác nhận đổi máy cho ") +
    peer +
    "."
  );
}
function updateDuoKey(key) {
  if (!key || key === s.showKey) return;
  s.showKey = key;
  if (playingArchive && slot) {
    try {
      const saved = JSON.parse(localStorage[slot]);
      saved.s.showKey = key;
      localStorage[slot] = JSON.stringify(saved);
    } catch {
      toast(
        tr(
          "Could not update the local save.",
          "Không cập nhật được bản lưu trên máy.",
        ),
      );
    }
  } else saveProgress();
  stopWire();
  syncWire();
  venue.stopped = false;
  if (venue.state) queueHall(0);
  else if (screen) advanceShow();
}
async function returnToConcert() {
  const done = busySheep(
    tr("Rejoining the concert…", "Đang vào lại buổi diễn…"),
  );
  try {
    await venue.pending;
    if (venue.joined() && venue.state.mixed && !venue.state.ended) {
      if (venue.state.intermission || venue.state.encore) return;
      const current = await hallCall("score");
      if (current.ended || current.intermission || current.encore) return;
      if (current.score) {
        songPlan = current.score.plan || null;
        mixChoice = current.score.mix;
        s.performed = true;
        saveProgress();
        if (current.starts) {
          await finalSong({
            at: current.starts,
            choice: mixChoice,
            replay: true,
          });
          return;
        }
        s.performed = false;
        playhead = 0;
      }
    }
  } catch {
    /* A fresh or expired room can still use the saved arrangement. */
  } finally {
    done();
  }
  return finalSong();
}
