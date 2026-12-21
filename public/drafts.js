// Three optional versions for each stage, scoped to this local game save.
// The writing desk is private. Only the pinned part is ever sent to Duo.
function draftButton() {
  const title = tr("Drafts", "Bản nháp");
  const content =
    screen === 1
      ? icon("BookOpen")
      : svg(
          24,
          24,
          path(
            "M20 4H5.5a1.5 1.5 0 0 1 0-3H19v3M4 2.5V21a2 2 0 0 0 2 2h15V4h-1M13 4v9l2-1.4L17 13V4",
            "none",
            "currentColor",
            1.8,
          ),
          'class="ico" aria-hidden="true"',
        );
  return `<button class="draftButton round" type="button" title="${title}" aria-label="${title}" aria-haspopup="dialog" onclick="openDrafts()">${content}</button>`;
}
function currentPart() {
  const own = (item) => item.p === me;
  if (screen === 1)
    return {
      stage: 1,
      guitarMode: s.guitarMode,
      guitarStyle: s.guitarStyle,
      loopBpm: s.loopBpm,
      items: s.picks.filter(own).map((t) => t.x),
    };
  if (screen === 2)
    return {
      stage: 2,
      items: s.notes
        .filter(own)
        .map(({ text, color }) => ({ text, color: color ?? 0 })),
    };
  return {
    stage: 3,
    items: s.bass
      .filter(own)
      .map((t) =>
        t.curve ? { x: t.x, curve: t.curve.slice(), ms: t.ms } : t.x,
      ),
    voices: s.voices?.[me]?.slice() || null,
  };
}
function draftEditor() {
  if (
    screen !== 2 ||
    !draft ||
    !(draft.text || draft.keyword || draft.id != null)
  )
    return;
  return {
    ...draft,
    index: s.notes
      .filter((t) => t.p === me)
      .findIndex((t) => t.id === draft.id),
  };
}
function takePreview(take) {
  const { items, stage } = take.part;
  if (stage === 1) return items.map((i) => chords[i]).join(" · ");
  if (stage === 2)
    return take.sheet?.text?.trim() || items[0]?.text || take.sheet?.keyword;
  if (!items.length) return tr("Choir", "Đồng ca");
  return items.map((t) => "EADG"[t.x ?? t]).join(" · ");
}
function draftName(index) {
  return tr("Draft ", "Bản nháp ") + (index + 1);
}
function openDrafts() {
  if (screen < 1 || screen > 3 || !slot || drag) return;
  if (screen === 3) {
    stopStudio();
    bassStage();
  }
  stopProgression();
  const stage = screen;
  const saved = draftBook[stage] ?? [];
  const sample = currentPart(),
    sheet = draftEditor();
  const empty = !sample.items.length && !sample.voices && !sheet;
  const hint = id
    ? tr(
        "Saved on this device. Only your part changes when you restore a draft.",
        "Lưu trên thiết bị này. Khi mở lại, chỉ phần của bạn thay đổi.",
      )
    : tr(
        "Save up to three versions of this stage on this device.",
        "Lưu tối đa ba phiên bản của chặng này trên thiết bị.",
      );
  const label = [null, tr("Chords", "Hợp âm"), tr("Lyrics", "Lời hát"), "Bass"][
    stage
  ];
  const title = tr("Drafts", "Bản nháp") + " · " + label;
  const cards = rep(3, (i) => {
    const take = saved[i];
    const preview = take
      ? String(takePreview(take) || "").slice(0, 110)
      : tr("Empty", "Còn trống");
    const name = draftName(i);
    const time = take
      ? new Date(take.time).toLocaleTimeString(
          lang === "vi" ? "vi-VN" : "en-GB",
          { hour: "2-digit", minute: "2-digit" },
        )
      : "";
    return `<article class="takeCard" data-index="${i}">
      <h3>${icon(["Music2", "PencilLine", "AudioLines"][stage - 1])}${name}</h3>
      <p>${esc(preview)}</p><small>${time}</small>
      ${take ? `<button type="button" class="btn primary openTake" aria-label="${tr("Restore ", "Mở lại ") + name}">${icon("Undo2")}${tr("Restore", "Mở lại")}</button>` : ""}
      <button type="button" class="${take ? "updateTake" : "btn primary"} saveTake" aria-label="${(take ? tr("Replace ", "Ghi đè ") : tr("Save ", "Lưu ")) + name}" ${empty ? "disabled" : ""}>${take ? tr("Replace", "Ghi đè") : icon("Plus") + tr("Save", "Lưu")}</button>
    </article>`;
  });
  const emptyHint = [
    null,
    tr("Choose a sheep to save your first draft.", "Chọn cừu trước khi lưu."),
    tr("Write a line to save a draft.", "Viết lời trước khi lưu."),
    tr(
      "Record some bass or save your choir first.",
      "Thu bass hoặc lưu đồng ca trước.",
    ),
  ][stage];
  modal(
    title,
    `<div class="draftBook"><p>${empty ? emptyHint : hint}</p><div class="takeGrid">${cards}</div></div>`,
  );
  dialog.querySelectorAll(".takeCard").forEach((el, i) => {
    const take = saved[i];
    function store() {
      if (screen !== stage || empty) return;
      const old = draftBook[stage];
      const next = [...saved];
      next[i] = { part: sample, sheet, time: Date.now() };
      draftBook[stage] = next;
      if (!saveProgress()) {
        draftBook[stage] = old;
        return;
      }
      dialog.close();
      toast(tr("Saved · ", "Đã lưu · ") + draftName(i));
    }
    function ask(restore) {
      const verb = restore ? tr("Restore", "Mở lại") : tr("Replace", "Ghi đè");
      const message = restore
        ? tr(
            "This will replace your work in this stage. Other stages stay the same.",
            "Phần bạn đang làm ở chặng này sẽ được thay bằng bản nháp. Các chặng khác vẫn giữ nguyên.",
          )
        : tr(
            "This will replace the saved draft with your current work.",
            "Phần bạn đang làm sẽ thay thế bản nháp đã lưu.",
          );
      modal(
        verb + " " + draftName(i) + "?",
        `<div class="draftBook"><p>${message}</p><div class="actions"><button type="button" class="btn cancelTake">${tr("Back", "Trở lại")}</button><button type="button" class="btn primary confirmTake">${verb}</button></div></div>`,
      );
      $(".cancelTake").onclick = openDrafts;
      $(".confirmTake").onclick = restore ? () => restoreDraft(take) : store;
    }
    el.querySelector(".saveTake").onclick = take ? () => ask(false) : store;
    if (take)
      el.querySelector(".openTake").onclick = () =>
        empty ? restoreDraft(take) : ask(true);
  });
}
async function restoreDraft({ part, sheet }) {
  if (part.stage !== screen || s.stage !== screen) return;
  const body = dialog.querySelector(".draftBook");
  body.querySelectorAll("button").forEach((b) => (b.disabled = true));
  const blocked = () => {
    if (!body.isConnected) return;
    body.querySelectorAll("button").forEach((b) => (b.disabled = false));
    openDrafts();
    toast(
      tr(
        "Could not restore. Check available space and your partner’s choices.",
        "Chưa mở được bản nháp. Kiểm tra chỗ trống và lựa chọn của bạn cùng chơi.",
      ),
    );
  };
  const test = JSON.parse(JSON.stringify(s));
  if (!restoreTake(test, me, part)) return blocked();
  const slotIndex = sheet?.index ?? -1;
  if (sheet && slotIndex < 0 && test.notes.length >= 12) return blocked();
  if (JSON.stringify(currentPart()) !== JSON.stringify(part)) {
    await act("restoreTake", part);
    if (screen !== part.stage) return;
    if (JSON.stringify(currentPart()) !== JSON.stringify(part))
      return blocked();
  }
  dialog.close();
  if (screen === 2) {
    if (editing) closeNote();
    draft = null;
    if (sheet) {
      const note = s.notes.filter((t) => t.p === me)[slotIndex];
      draft = {
        id: note?.id,
        text: sheet.text,
        color: sheet.color,
        keyword: sheet.keyword,
      };
      writeNote(draft.id, draft.text);
    }
  }
  saveProgress();
  toast(tr("Draft restored", "Đã mở bản nháp"));
}
