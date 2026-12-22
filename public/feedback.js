// This is a separate, deliberate submission. No browser or room IDs are sent.
globalThis.playerFeedback = (() => {
  const label = () => tr("Feedback", "Góp ý");
  const available = () =>
    !!surveyKey &&
    !playingArchive &&
    !spectator &&
    !guestId &&
    !demoConcert &&
    !reviewedPlay;
  function link(exit = false) {
    if (!available()) return "";
    return btn(
      label(),
      `playerFeedback.open(${exit})`,
      "Pencil",
      "btn playerSurvey",
    );
  }
  function open(exit) {
    if (!available()) return;
    const questions = Object.values(doomeMetrics.questions),
      answers = [];
    const payload = {
      id: surveyKey,
      stage: screen,
      finished: +completedPlay,
      mode: id ? "Duo" : "Solo",
      device: farmUsage.device,
      answers,
    };
    let i = 0;
    if (dialog.open) dialog.close();
    modal(label(), '<div class="playerPoll"></div>');
    const root = dialog.querySelector(".playerPoll");
    const back = () => {
      dialog.close();
      if (exit) home();
    };
    dialog.querySelector(".close").onclick = back;
    function draw() {
      const [q, ...choices] = questions[i];
      const last = i === questions.length - 1;
      root.innerHTML = `<div class="pollSteps" aria-hidden="true">${questions.map((_, j) => `<i class="${j <= i ? "lit" : ""}"></i>`).join("")}</div>
     <div class="pollQuestion" aria-live="polite" tabindex="-1"><small>${i + 1} / ${questions.length}</small>${tr(...q)}</div>
     <div class="pollChoices">${choices.map((x, j) => `<button type="button" aria-pressed="${answers[i] === j}">${tr(...x)}</button>`).join("")}</div>
     <p>${tr("Optional. Your five choices, stage, mode, device type and song completion help us improve DOOME. Only totals are public.", "Tuỳ chọn. Nhóm dùng 5 lựa chọn, chặng, chế độ, loại thiết bị và trạng thái hoàn thành để cải thiện DOOME. Chỉ số liệu tổng hợp được công khai.")}</p>
     <strong role="status"></strong>
     <div class="pollActions"><button class="btn pollBack">${i ? tr("Back", "Quay lại") : tr("Cancel", "Huỷ")}</button><button class="btn primary pollNext" ${answers[i] == null ? "disabled" : ""}>${last ? tr("Send feedback", "Gửi góp ý") : tr("Next", "Tiếp theo")} ${icon(last ? "Check" : "ArrowRight")}</button></div>`;
      const next = root.querySelector(".pollNext");
      const buttons = root.querySelectorAll(".pollChoices button");
      buttons.forEach(
        (button, j) =>
          (button.onclick = () => {
            answers[i] = j;
            buttons.forEach((b) =>
              b.setAttribute("aria-pressed", b === button),
            );
            next.disabled = false;
          }),
      );
      root.querySelector(".pollBack").onclick = () => {
        if (!i) return back();
        i--;
        draw();
      };
      next.onclick = async () => {
        if (!last) {
          i++;
          draw();
          return;
        }
        root.querySelectorAll("button").forEach((b) => (b.disabled = true));
        const status = root.querySelector("strong");
        status.textContent = tr("Sending…", "Đang gửi…");
        try {
          await studioRequest("feedback", payload);
          if (payload.id !== surveyKey) return;
          reviewedPlay = true;
          saveProgress();
          document.querySelectorAll(".playerSurvey").forEach((b) => b.remove());
          if (root.isConnected && dialog.open) {
            root.innerHTML = `<p>${tr("Thanks for helping us improve DOOME!", "Cảm ơn bạn đã góp ý cho DOOME!")}</p><button class="btn primary">${tr("Done", "Xong")}</button>`;
            root.querySelector("button").onclick = back;
            root.querySelector("button").focus();
          }
        } catch {
          status.textContent = tr(
            "Couldn’t send. Please try again.",
            "Gửi chưa thành công. Bạn thử lại nhé.",
          );
          root.querySelectorAll("button").forEach((b) => (b.disabled = false));
        }
      };
      dialog.scrollTop = 0;
      root.querySelector(".pollQuestion").focus({ preventScroll: true });
    }
    draw();
  }
  return { link, open };
})();
