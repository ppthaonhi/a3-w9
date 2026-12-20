// Motion is sent separately from the saved song. Only stage coordinates,
// instrument numbers and a short list of actions ever leave the device.
let sessionLive = null,
  partnerAction = "",
  remoteLift,
  otherPlaying = new Map();
const verbs = {
  preview: ["Preview", "Nghe thử"],
  edit: ["Writing", "Viết lời"],
  idea: ["Ideas", "Gợi ý"],
  pin: ["Pinning", "Dán giấy"],
  trash: ["Discard", "Bỏ giấy"],
  record: ["Recording", "Thu bass"],
  listen: ["Playback", "Nghe lại"],
  clear: ["Clearing", "Xóa nốt"],
  undo: ["Undo", "Hoàn tác"],
  choir: ["Choir", "Đồng ca"],
  saved: ["Saved", "Đã lưu"],
  ready: ["Ready", "Sẵn sàng"],
  stop: ["Stopped", "Đã dừng"],
  cancel: ["Back", "Quay lại"],
  chords: ["Chords", "Hợp âm"],
  return: ["Returned", "Thả cừu"],
};
function paintAction() {
  const badge = $(".partnerStatus");
  if (!badge) return;
  if (partnerAction) {
    badge.querySelector("small").textContent = partnerAction;
    badge.title = s.names[1 - me] + " · " + partnerAction;
    badge.classList.add("doing");
  } else badge.classList.remove("doing");
}
function startTogether(stage) {
  if (sessionLive) {
    clearInterval(sessionLive.beat);
    clearTimeout(sessionLive.sendTimer);
    clearTimeout(sessionLive.forget);
    clearTimeout(sessionLive.clearAction);
    sessionLive = null;
    drawPartner({});
  }
  if (!id || !token || stage > 3 || stage < 1 || (s.blind && stage > 1)) return;
  const live = (sessionLive = {
    stage,
    action: "",
    strings: new Map(),
    queue: [],
    wait: false,
  });
  live.beat = setInterval(() => {
    if (live.held || live.strings.size || live.action) queueLive(false);
  }, 750);
  async function listen() {
    let after = null,
      heldKey = "",
      until = 0;
    while (sessionLive === live) {
      try {
        const r = await api("watch", { stage, after });
        if (sessionLive !== live || r.ended || r.error) break;
        after = r.after;
        for (const item of r.items) {
          if (sessionLive !== live) break;
          // A glide can arrive in one batch on a slow connection. Give each
          // new attack a frame of its own before displaying the release.
          const key = item.held
            ? String(item.held.i)
            : item.strings?.map((n) => n.i).join(",") || "";
          if (heldKey !== key) {
            const gap = until - performance.now();
            if (gap > 0)
              await new Promise((resolve) => setTimeout(resolve, gap));
            if (sessionLive !== live) break;
            heldKey = key;
            until = key ? performance.now() + 78 : 0;
          }
          drawPartner(item);
          clearTimeout(live.forget);
          live.forget = setTimeout(() => {
            if (sessionLive === live) drawPartner({});
          }, 2400);
        }
      } catch {
        await new Promise((resolve) => setTimeout(resolve, 650));
      }
    }
  }
  listen();
}
function queueLive(edge = true) {
  const live = sessionLive;
  if (!live || live.stage !== screen) return;
  const frame = {
    held: live.held,
    strings: [...live.strings.values()],
    action: live.action,
    paper: live.paper,
    sample: live.action === "preview" ? live.paper : null,
    family: live.action === "chords" ? live.paper : null,
  };
  if (!edge && live.queue.length && !live.queue.at(-1).edge) live.queue.pop();
  live.queue.push({ frame, edge });
  if (live.queue.length > 24) live.queue.shift();
  if (live.wait) return;
  clearTimeout(live.sendTimer);
  if (edge) flush();
  else
    live.sendTimer = setTimeout(
      flush,
      Math.max(0, 55 - (performance.now() - (live.last || 0))),
    );
  async function flush() {
    if (live !== sessionLive || live.wait || !live.queue.length) return;
    live.wait = true;
    live.last = performance.now();
    try {
      await api("perform", {
        stage: live.stage,
        items: live.queue.splice(0).map((t) => t.frame),
      });
    } catch {}
    live.wait = false;
    if (live.queue.length) flush();
  }
}
function sendLift(i, x, y) {
  const live = sessionLive;
  if (!live || screen !== 1) return;
  const end = i == null;
  const edge = !live.held || end;
  if (!end && x != null) {
    const zone = inside($(".target").getBoundingClientRect(), x, y)
      ? "target"
      : "pen";
    const bounds = $("." + zone).getBoundingClientRect();
    live.held = {
      i,
      zone,
      x: (x - bounds.x) / bounds.width,
      y: (y - bounds.y) / bounds.height,
    };
  } else live.held = end ? null : { i, zone: "self" };
  queueLive(edge);
}
function sendString(i, bend) {
  const live = sessionLive;
  if (!live || screen !== 3) return;
  const edge = !live.strings.has(i) || bend == null;
  if (bend == null) live.strings.delete(i);
  else live.strings.set(i, { i, bend });
  queueLive(edge);
}
function shareAction(action, paper = null, delay = 1650) {
  const live = sessionLive;
  if (!live) return;
  clearTimeout(live.clearAction);
  live.action = action;
  live.paper = paper;
  queueLive();
  if (action && delay)
    live.clearAction = setTimeout(() => {
      if (sessionLive === live) shareAction("");
    }, delay);
}
function playerTag(parent, who) {
  if (!id || !parent) return;
  parent = parent.querySelector(".stringLabel") || parent;
  let tag = parent.querySelector(".playerTag");
  if (!tag) {
    tag = document.createElement("span");
    tag.className = "playerTag";
    parent.append(tag);
  }
  tag.textContent = s.names[who];
  tag.title = s.names[who];
  tag.classList.toggle("isFriend", who !== me);
}
function stopRemoteLift() {
  if (!remoteLift) return;
  const { i, ghost, stop } = remoteLift;
  stop?.();
  ghost.remove();
  const original = herd[i]?.el;
  $(`.stalls [data-sheep="${i}"]`)?.classList.remove("peerHeld");
  original?.classList.remove("peerHeld");
  if (
    original &&
    screen === 1 &&
    original.isConnected &&
    !original.classList.contains("carried")
  ) {
    if (remoteLift.last) placeOnGrass(herd[i], remoteLift.last);
    landSheep(original, remoteLift.from, herd[i]);
  }
  remoteLift = null;
}
function drawOtherLift(data) {
  if (!data || remoteLift?.i !== data.i) stopRemoteLift();
  if (!data || screen !== 1) return;
  const { i, zone, x, y } = data;
  const original = herd[i]?.el || $(`.stalls button[data-sheep="${i}"]`);
  if (!original || original.classList.contains("carried")) return;
  if (!remoteLift) {
    const ghost = document.createElement("div");
    ghost.className = "ghost flyingSheep otherGhost";
    ghost.innerHTML = dressed(i);
    document.body.append(ghost);
    playerTag(ghost, 1 - me);
    const box = original.querySelector("svg").getBoundingClientRect();
    const size = Math.max(36, Math.min(box.width, box.height * 1.12));
    ghost.style.width = size + "px";
    ghost.style.height = size * 0.9 + "px";
    remoteLift = {
      i,
      ghost,
      stop: prefs.duoSound === false ? null : holdChord(i),
    };
  }
  const ghost = remoteLift.ghost;
  original.classList.add("peerHeld");
  const r =
    zone === "self"
      ? original.getBoundingClientRect()
      : $("." + zone).getBoundingClientRect();
  const px = r.left + (zone === "self" ? 0.5 : x) * r.width,
    py = r.top + (zone === "self" ? 0.5 : y) * r.height;
  positionLift(ghost, px, py);
  remoteLift.last = zone === "pen" ? { x: px, y: py } : null;
  remoteLift.from = ghost.getBoundingClientRect();
}
function drawOtherStrings(notes) {
  for (const [i, entry] of otherPlaying) {
    if (notes.some((n) => n.i === i) && screen === 3) continue;
    entry.voice?.release(audio.currentTime);
    entry.el.classList.remove("peerPlaying");
    entry.el.querySelector(".playerTag.isFriend")?.remove();
    if (!entry.el.classList.contains("active")) poseSheep(entry.pic, 0, false);
    otherPlaying.delete(i);
  }
  if (screen !== 3) return;
  for (const { i, bend } of notes) {
    const el = $(`.strings button[data-string="${i}"]`);
    if (!el || el.classList.contains("active")) continue;
    if (!otherPlaying.has(i)) {
      const pic = el.querySelector(".bassSheep");
      cancelAnimationFrame(pic.returnFrame);
      el.classList.add("peerPlaying");
      playerTag(el, 1 - me);
      otherPlaying.set(i, {
        el,
        pic,
        voice: prefs.duoSound === false ? null : playBass(i),
      });
      noteTrail(i, true);
    }
    const entry = otherPlaying.get(i);
    entry.bend = bend;
    entry.voice?.tune(bend, audio.currentTime);
    const box = entry.pic.getBoundingClientRect();
    const headRoom = Math.max(
      0,
      box.top - $("header").getBoundingClientRect().bottom - 8,
    );
    const raised = Math.min(bend, headRoom / Math.max(1, box.height * 0.64));
    poseSheep(entry.pic, raised, true);
  }
}
function drawPartner(state) {
  drawOtherLift(state.held);
  drawOtherStrings(state.strings || []);
  const action = verbs[state.action];
  partnerAction = state.held
    ? chordName(state.held.i) || tr("Playing", "Đang chơi")
    : state.strings?.length
      ? state.strings.map((n) => noteName(bassNotes[n.i]) || "♪").join(" ")
      : action
        ? tr(...action)
        : "";
  if (state.family != null && chordFamilies[state.family])
    partnerAction = tr(...chordFamilies[state.family].label);
  if (state.sample != null)
    partnerAction = chordName(state.sample) || tr(...verbs.preview);
  const badge = $(".partnerStatus");
  if (badge) {
    badge.classList.toggle("doing", !!partnerAction);
    updatePartner();
  }
  for (const button of document.querySelectorAll(".peerPress"))
    button.classList.remove("peerPress");
  for (const el of document.querySelectorAll(".peerSample"))
    el.classList.remove("peerSample");
  if (state.family != null)
    $(".chordKey")?.children[state.family]?.classList.add("peerPress");
  if (state.sample != null)
    $(`.stalls button[data-sheep="${state.sample}"]`)?.classList.add(
      "peerSample",
    );
  const control = {
    record: ".rec",
    edit: ".stack",
    pin: ".stack",
    trash: ".bin",
    choir: ".openChoir",
    listen: ".studioTools button:nth-child(2)",
    undo: ".studioTools button:nth-child(3)",
    clear: ".clearAll",
    preview: ".previewChords",
    ready: "footer .primary",
  }[state.action];
  if (control) $(control)?.classList.add("peerPress");
  if (state.paper != null)
    $(`.wall [data-paper="${state.paper}"]`)?.classList.add("peerPress");
}
document.addEventListener(
  "click",
  (e) => {
    if (!sessionLive) return;
    const el = e.target.closest("button");
    if (!el) return;
    const actions = [
      [".previewChords", "preview"],
      [".discardDraft,.bin", "trash"],
      [
        ".ideaTabs button,.chips button,.keywordForm button,.useLine,.wordList button",
        "idea",
      ],
      [".pin", "pin"],
      [".closeSheet", "cancel"],
      [".openChoir", "choir"],
      [".keepVoices", "saved"],
      [".clearAll", "clear"],
      [".studioTools button:nth-child(2)", "listen"],
      [".studioTools button:nth-child(3)", "undo"],
      ["footer .primary", "ready"],
    ];
    if (el.matches(".rec")) return shareAction(recording ? "stop" : "record");
    for (const [selector, action] of actions)
      if (el.matches(selector)) {
        shareAction(action);
        break;
      }
  },
  true,
);

function refreshPartnerSound() {
  const audible = prefs.duoSound !== false;
  if (remoteLift) {
    remoteLift.stop?.();
    remoteLift.stop = audible ? holdChord(remoteLift.i) : null;
  }
  for (const [i, entry] of otherPlaying) {
    entry.voice?.release(audio.currentTime);
    entry.voice = audible ? playBass(i) : null;
    entry.voice?.tune(entry.bend || 0, audio.currentTime);
  }
}
