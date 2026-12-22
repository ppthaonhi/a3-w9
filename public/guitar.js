// Guitar settings belong to the song. The preview transport belongs to this listener.
const guitarLabelsByStyle = {
  flock: ["Mixed picking", "Gảy phối hợp"],
  tremolo: ["Tremolo", "Tremolo"],
  finger: ["Fingerstyle", "Gảy ngón"],
  strum: ["Strumming", "Quạt dây"],
  bossa: ["Bossa nova", "Bossa nova"],
  classical: ["Classical arpeggio", "Rải cổ điển"],
  muted: ["Muted guitar", "Chặn dây"],
};
function playingLabel(style = "finger") {
  return tr(...guitarLabelsByStyle[style]);
}
function guitarLabels(picks, mode, absolute = false) {
  if (!picks.length) return [];
  if (mode === "original")
    return picks.map(({ x }) => (absolute ? chords[x] : chordName(x)));
  const plan = guitarHarmony(picks, mode);
  const key = scoreKey(plan.key, plan.minor);
  return picks.map(({ x }, i) => {
    const chord = plan.progression[i];
    if (chord.symbol) return absolute ? chords[x] : chordName(x);
    const symbol = chordSymbol(chord, key).replace("#", "♯").replace("b", "♭");
    if (absolute || !prefs.notation || prefs.notation === "letters")
      return symbol;
    const root = noteName(chord.root);
    return root ? root + symbol.replace(/^[A-G][♯♭]?/, "") : "";
  });
}
function paintChordLabels() {
  const names = guitarLabels(s.picks, s.guitarMode ?? "original");
  document.querySelectorAll(".stalls button").forEach((button, i) => {
    const original = chordName(Number(button.dataset.sheep));
    const label = button.querySelector("b");
    const changed = names[i] && names[i] !== original;
    label.classList.toggle("revoiced", !!changed);
    label.textContent = changed ? original + " → " + names[i] : original;
  });
}
const guitarIcon =
  '<svg class="ico" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.3 9.7c-3-3-6.3-2.2-6.8.7-.3 1.8-1.8 1.2-3.5 2.1-3.9 2.3 1.2 10.7 5.7 8.1 1.5-.9 1.2-2.8 2.8-3.2 3.3-.7 4.4-4.2 1.8-7.7ZM14 10l5-5m-1 0 2-3 2 2-3 2M6.4 15.8l1.9 1.9"/><circle cx="11.3" cy="12.8" r="1.4"/></svg>';
const repeatMark =
  '<svg class="ico" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11V9a4 4 0 0 1 4-4h13m-3-3 3 3-3 3m4 5v2a4 4 0 0 1-4 4H4m3-3-3 3 3 3"/></svg>';
const editHistory = [];
function editSnapshot() {
  const rows = screen === 1 ? s.picks : s.notes;
  return {
    stage: screen,
    items: currentPart().items,
    slots: rows.flatMap((item, i) => (item.p === me ? [i] : [])),
  };
}
async function undoEdit() {
  if (screen === 3) {
    stopTake();
    return act("undo");
  }
  const entry = editHistory.at(-1);
  if (!entry || entry.stage !== screen) return;
  const test = structuredClone(s);
  if (!restoreTake(test, me, entry))
    return toast(
      tr(
        "That space is taken. Check your partner’s edits.",
        "Không đủ chỗ hoặc bạn cùng chơi đã chọn cừu này.",
      ),
    );
  editHistory.pop();
  await act("undoEdit", entry);
  if (screen === entry.stage) updateEditButtons();
}
function clearPart() {
  if (screen === 3) return clearBass();
  const stage = screen;
  const title =
    stage === 1
      ? tr("Return your sheep?", "Trả cừu của bạn về đàn?")
      : tr("Remove your verses?", "Gỡ các đoạn lời của bạn?");
  modal(
    title,
    "<p>" +
      (id
        ? tr(
            "Your partner’s work will stay.",
            "Phần của bạn cùng chơi sẽ được giữ lại.",
          )
        : tr(
            "You can undo this in this stage.",
            "Bạn có thể hoàn tác ở chặng này.",
          )) +
      "</p><div class='actions'>" +
      btn(tr("Cancel", "Huỷ"), "dialog.close()") +
      btn(
        tr("Clear all", "Xoá hết"),
        "",
        "Trash2",
        "btn primary confirmClear",
      ) +
      "</div>",
  );
  $(".confirmClear").onclick = () => {
    dialog.close();
    if (screen === stage) act("clearPart", { stage, items: [] });
  };
}
function stageTools() {
  const bass = screen === 3;
  const label = tr("Listen back", "Nghe lại");
  const undo = tr("Undo", "Hoàn tác");
  const clear =
    id && !bass ? tr("Clear mine", "Xoá phần tôi") : tr("Clear all", "Xoá hết");
  return `<div class="editDock">
  ${bass ? recordControl() : ""}
  <button class="round previewChords" title="${label}" aria-label="${label}" onclick="listenStage()">${icon("Play")}</button>
  <button class="round undoEdit" title="${undo}" aria-label="${undo}" onclick="undoEdit()">${icon("Undo2")}</button>
  <button class="clearAll" title="${clear}" aria-label="${clear}" onclick="clearPart()">${icon("Trash2")}<span>${clear}</span></button>
  <i class="dockDivider"></i>
  ${draftButton()}
  <button type="button" class="tempoPicker" onclick="editTempo()" aria-haspopup="dialog" title="${tr("Loop tempo", "Tốc độ vòng hợp âm")}">${loopForm().bpm} BPM</button>
  ${screen === 1 ? guitarControls() : ""}
 </div>`;
}
function updateEditButtons() {
  const dock = $(".editDock");
  if (!dock) return;
  const bass = screen === 3;
  const items = bass ? s.bass : screen === 1 ? s.picks : s.notes;
  const own = items.some((t) => t.p === me);
  const armed =
    bass && (recording || !!s.recordReady?.length || recorderPending());
  dock.querySelector(".tempoPicker").disabled = armed;
  dock.querySelector(".draftButton").disabled = armed;
  dock.querySelector(".previewChords").disabled =
    !s.picks.length || (armed && !!s.bass.length);
  dock.querySelector(".undoEdit").disabled =
    armed || (bass ? !own : !editHistory.length);
  dock.querySelector(".clearAll").disabled =
    armed || (bass ? !items.length : !own);
  loopButton();
}
function listenStage() {
  if (screen === 3 && s.bass.length) return replayTake();
  previewPicks();
}

function guitarControls() {
  const style = s.guitarStyle ?? "finger";
  const list = guitarStyles
    .filter((v) => v !== "flock")
    .map((v, i) => {
      const beats = [
        "73625452",
        "82546524",
        "82642452",
        "71256415",
        "34578654",
        "54835383",
      ][i];
      const pattern = Array.from(
        beats,
        (n) => '<i style="height:' + n * 10 + '%"></i>',
      ).join("");
      return (
        '<button type="button" data-style="' +
        v +
        '" aria-pressed="' +
        (style === v) +
        '"><span class="figureBars" aria-hidden="true">' +
        pattern +
        "</span>" +
        playingLabel(v) +
        (style === v ? icon("Check") : "") +
        "</button>"
      );
    })
    .join("");
  return (
    '<div class="guitarTools">' +
    '<button type="button" class="btn stylePicker" aria-expanded="false" aria-controls="guitarStyles" aria-label="' +
    tr("Guitar style", "Kiểu chơi guitar") +
    " · " +
    playingLabel(style) +
    '">' +
    guitarIcon +
    "<span>" +
    playingLabel(style) +
    "</span>" +
    icon("ChevronRight") +
    "</button>" +
    '<div id="guitarStyles" hidden><strong>' +
    tr("Guitar style", "Kiểu chơi guitar") +
    "</strong><div>" +
    list +
    "</div></div></div>"
  );
}
// A temporary tempo is only audible to the editor until they press Apply.
let tempoDraft;
function loopForm() {
  return composition(
    s.picks,
    undefined,
    undefined,
    0,
    0,
    tempoDraft === undefined ? s.loopBpm : tempoDraft,
  );
}
function editTempo() {
  if (
    screen < 1 ||
    screen > 3 ||
    $(".tempoPanel") ||
    (screen === 3 && (recording || s.recordReady?.length))
  )
    return;
  if (screen === 3 && isReplaying) stopTake();
  const stage = screen;
  tempoDraft = s.loopBpm ?? null;
  const panel = document.createElement("dialog");
  panel.className = "tempoPanel";
  panel.setAttribute("aria-labelledby", "tempoTitle");
  panel.innerHTML = `<button class="close" aria-label="${tr("Cancel", "Hủy")}">${icon("X")}</button>
    <h2 id="tempoTitle">${tr("Guitar tempo", "Tốc độ guitar")}</h2>
    <div class="tempoSteps"><button aria-label="${tr("Slower", "Chậm hơn")}">−</button><label for="tempoSlide"><b></b> BPM</label><button aria-label="${tr("Faster", "Nhanh hơn")}">+</button></div>
    <input type="range" id="tempoSlide" min="60" max="180" step="1" aria-label="BPM">
    <div class="tempoScale"><span>60</span><button class="tempoAuto">${tr("Auto", "Tự động")}</button><span>180</span></div>
    <div class="actions">${s.picks.length ? backingControl() : ""}<button class="btn primary tempoApply">${icon("Check")}${tr("Apply", "Áp dụng")}</button></div>`;
  document.body.append(panel);
  const slide = panel.querySelector("input");
  let delay;
  function tune(value) {
    tempoDraft = value;
    const bpm = loopForm().bpm;
    slide.value = bpm;
    panel.querySelector("b").textContent = bpm;
    panel
      .querySelector(".tempoAuto")
      .setAttribute("aria-pressed", String(value === null));
    clearTimeout(delay);
    delay = setTimeout(syncGuitarLoop, 90);
    paintBacking();
  }
  slide.oninput = () => tune(slide.valueAsNumber);
  panel.querySelector(".tempoAuto").onclick = () => tune(null);
  panel.querySelectorAll(".tempoSteps button").forEach((button, i) => {
    button.onclick = () =>
      tune(Math.max(60, Math.min(180, slide.valueAsNumber + (i ? 1 : -1))));
  });
  panel.querySelector(".close").onclick = () => panel.close();
  panel.querySelector(".tempoApply").onclick = () => panel.close("apply");
  panel.onclose = () => {
    clearTimeout(delay);
    const chosen = tempoDraft;
    tempoDraft = undefined;
    panel.remove();
    if (screen === stage && panel.returnValue === "apply") act("tempo", chosen);
    syncGuitarLoop();
  };
  tune(tempoDraft);
  panel.showModal();
}
function backingControl() {
  return '<button type="button" class="backingControl" onclick="previewPicks()"></button>';
}
function paintBacking() {
  const buttons = document.querySelectorAll(".backingControl");
  if (!buttons.length) return;
  const playing = !!guitarLoop;
  const name = playing
    ? tr("Stop guitar loop", "Dừng vòng guitar")
    : tr("Play guitar loop", "Nghe vòng guitar");
  const current = playing
    ? guitarLabels(s.picks, s.guitarMode ?? "original", true)[guitarLoop.index]
    : "";
  for (const btn of buttons) {
    const label = current || tr("Loop", "Lặp");
    const bpm = loopForm().bpm;
    const key = [playing, label, bpm, name].join("/");
    if (btn.dataset.key === key) continue;
    btn.dataset.key = key;
    btn.setAttribute("aria-label", name);
    btn.setAttribute("aria-pressed", String(playing));
    btn.title = name + " · " + playingLabel(s.guitarStyle);
    btn.innerHTML = `${playing ? icon("Pause") : repeatMark}<b>${esc(label)}</b><small>${bpm} BPM</small>`;
  }
}
function loopButton() {
  paintBacking();
  const button = $(".previewChords");
  if (!button) return;
  const active = screen === 3 && s.bass.length ? isReplaying : !!guitarLoop;
  button.setAttribute("aria-pressed", String(active));
  button.title = active
    ? tr("Stop playback", "Dừng phát")
    : tr("Listen back", "Nghe lại");
  button.setAttribute("aria-label", button.title);
  button.innerHTML = icon(active ? "Pause" : "Play");
}
function wireGuitarControls() {
  updateEditButtons();
  const tools = $(".guitarTools");
  if (!tools) return;
  const toggle = $(".stylePicker"),
    panel = $("#guitarStyles");
  const expand = (open) => {
    panel.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
  };
  toggle.onclick = () => expand(panel.hidden);
  tools.onkeydown = (e) => {
    if (e.key === "Escape") {
      expand(false);
      toggle.focus();
    }
  };
  for (const button of tools.querySelectorAll("[data-style]")) {
    button.onclick = () => {
      expand(false);
      if (button.getAttribute("aria-pressed") !== "true")
        act("guitar", { guitarStyle: button.dataset.style });
      $(".stylePicker")?.focus({ preventScroll: true });
    };
  }
}
document.addEventListener(
  "pointerdown",
  (e) => {
    if (
      !e.target.closest?.("#guitarStyles,.stylePicker") &&
      $("#guitarStyles")
    ) {
      $("#guitarStyles").hidden = true;
      $(".stylePicker").setAttribute("aria-expanded", "false");
    }
  },
  true,
);

let guitarLoop = null;
function stopProgression() {
  const loop = guitarLoop;
  if (!loop) return;
  guitarLoop = null;
  clearTimeout(loop.timer);
  clearTimeout(loop.paint);
  if (loop.bus) {
    loop.bus.gain.setTargetAtTime(0, audio.currentTime, 0.012);
    setTimeout(() => loop.bus.disconnect(), 130);
  }
  document.querySelector(".audible")?.classList.remove("audible");
  if (sessionLive?.action === "preview") shareAction("stop");
  loopButton();
}
function syncGuitarLoop() {
  const loop = guitarLoop;
  if (!loop) return;
  if (!s.picks.length || screen < 1 || screen > 3) return stopProgression();
  const ids = s.picks.map((t) => t.x);
  const signature = JSON.stringify([
    ids,
    s.guitarMode,
    s.guitarStyle,
    loopForm().bpm,
    screen === 2 ? s.notes.map((n) => [n.id, n.text]) : null,
  ]);
  if (loop.signature === signature) return;
  let at = 0;
  if (loop.signature) {
    const swap = ids.findIndex((x, i) => x !== loop.ids[i]);
    at = swap < 0 ? loop.index : swap;
    stopProgression();
    guitarLoop = {};
  }
  startLoopBar(at % ids.length, ids, signature);
  loopButton();
}
function previewPicks() {
  if (guitarLoop) return stopProgression();
  if (!s.picks.length || screen < 1 || screen > 3) return;
  audio.resume();
  globalThis.farmUsage?.measure("loopStart");
  guitarLoop = {};
  syncGuitarLoop();
  loopButton();
}
function startLoopBar(index, ids, signature) {
  const loop = guitarLoop;
  Object.assign(loop, { ids, index, signature });
  const plan = guitarHarmony(s.picks, s.guitarMode ?? "original");
  const span = loopForm().barSec;
  const play = () => {
    if (loop !== guitarLoop) return;
    loop.bus = gain(audio, live.guitar, screen === 3 ? 0.6 : 0.84);
    const lines =
      screen === 2
        ? s.notes.flatMap((n) =>
            n.text
              .split(/\n+/)
              .filter((t) => t.trim())
              .flatMap((t) => {
                const words = t.trim().split(/\s+/);
                const chunks = [];
                for (let i = 0; i < words.length; i += 8)
                  chunks.push({ id: n.id, words: words.slice(i, i + 8) });
                return chunks;
              }),
          )
        : [];
    const sing = lines.length ? choir(audio, loop.bus) : null;
    let verse = 0;
    let next = audio.currentTime + 0.008;
    function schedule() {
      if (loop !== guitarLoop) return;
      if (screen < 1 || screen > 3 || document.hidden) return stopProgression();
      const i = index;
      const when = Math.max(next, audio.currentTime + 0.005);
      const chord = plan.progression[i];
      const shape = chord.shape.map((n) => ({
        ...n,
        midi: n.midi + liveOctave(),
      }));
      guitarBar(
        audio,
        loop.bus,
        { ...chord, shape },
        s.guitarStyle,
        when,
        span,
      );
      const line = lines[verse++ % lines.length];
      if (line && !editing && !$(".tempoPanel")) {
        const unit = span / line.words.length;
        line.words.forEach((word, k) => {
          const pitch = closestTone(
            chord.triad,
            [62, 65, 67, 64, 62, 64, 65, 62][k],
            56,
            72,
          );
          sing(
            pitch,
            word,
            when + unit * k,
            Math.min(0.85, unit * 0.86),
            0.07,
            0,
          );
        });
      }
      loop.paint = setTimeout(
        () => {
          if (guitarLoop !== loop) return;
          loop.index = i;
          document.querySelector(".audible")?.classList.remove("audible");
          $('.stalls button[data-sheep="' + ids[i] + '"]')?.classList.add(
            "audible",
          );
          if (line && !editing) {
            const paper = document.querySelector(
              '.paper[data-paper="' + line.id + '"]',
            );
            if (paper) {
              paper.classList.add("audible");
              const r = paper.getBoundingClientRect(),
                b = paper.parentElement.getBoundingClientRect();
              if (r.bottom > b.bottom || r.top < b.top)
                paper.scrollIntoView({ block: "nearest" });
            }
          }
          paintBacking();
          if (screen === 1)
            shareAction("preview", ids[i], Math.ceil(span * 1000) + 150);
        },
        Math.max(0, (when - audio.currentTime) * 1000),
      );
      index = (i + 1) % ids.length;
      next = when + span;
      loop.timer = setTimeout(
        schedule,
        Math.max(35, (next - audio.currentTime - 0.075) * 1000),
      );
    }
    schedule();
  };
  if (instruments.has("nylon")) play();
  else {
    whenReady("nylon", play);
    loadBank("nylon").then(() => {
      if (!instruments.has("nylon") && loop === guitarLoop) stopProgression();
    });
  }
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stopProgression();
});
