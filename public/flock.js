// The order in the small pen is also the order heard in Preview and in the song.
function showPicks() {
  const target = $(".target");
  const signature = JSON.stringify([s.picks, lang, s.names, me]);
  if (target._signature === signature) return;
  target._signature = signature;
  const duo = s.names.length === 2;
  // Let owners of older saves remove extra sheep without discarding their choice.
  const slots = Math.max(4, s.picks.length);
  target.innerHTML =
    shedRoof() +
    `<strong aria-live="polite">${s.picks.length} / 4</strong><div class="stalls" data-slots="${slots}"></div>`;
  const list = target.querySelector(".stalls");
  const totalMine = s.picks.filter((t) => t.p === me).length;
  const needsTrim = s.picks.length > 4 || (duo && totalMine > 2);
  if (needsTrim)
    toast(
      tr(
        "Tap a sheep to return it to the flock.",
        "Chạm vào cừu để trả bớt về đàn.",
      ),
    );
  for (let k = 0; k < slots; k++) {
    const picked = s.picks[k];
    if (!picked) {
      const gap = document.createElement("span");
      gap.className = "emptyStall";
      gap.textContent = k < 2 ? "+" : "·";
      list.append(gap);
      continue;
    }
    const { p, x } = picked,
      mine = p === me;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.dataset.sheep = x;
    btn.dataset.owner = p;
    btn.className = mine ? "mySheep" : "theirSheep";
    const owner = mine ? tr("You", "Bạn") : s.names[p];
    const info = chords[x] + (duo ? " · " + owner : "");
    btn.title =
      info +
      " · " +
      (mine
        ? tr(
            "Drag to reorder or tap to return",
            "Kéo để đổi thứ tự hoặc chạm để trả về",
          )
        : tr("Tap to listen", "Chạm để nghe"));
    btn.setAttribute("aria-label", btn.title);
    btn.innerHTML =
      dressed(x) +
      `<span class="pickLabel"><b>${esc(chordName(x))}</b>${duo ? `<span>${esc(owner)}</span>` : ""}</span>`;
    if (mine) {
      btn.onpointerdown = (e) => lift(e, x, true);
      btn.onclick = (e) => {
        if (!e.detail) act("return", x);
      };
      btn.onkeydown = async (e) => {
        const delta = {
          ArrowLeft: -1,
          ArrowRight: 1,
          ArrowUp: -1,
          ArrowDown: 1,
        }[e.key];
        if (!delta) return;
        e.preventDefault();
        const to = k + delta;
        if (to >= 0 && to < s.picks.length) {
          await act("reorder", { sheep: x, to });
          $(`.stalls [data-sheep="${x}"].mySheep`)?.focus();
        }
      };
      if (drag?.dataset?.origin === "stall" && Number(drag.dataset.sheep) === x)
        btn.classList.add("carried");
    } else {
      btn.onclick = () => {
        shareAction("preview", x, 1100);
        chord(x);
        toast([s.names[p], chordName(x)].filter(Boolean).join(" · "));
      };
    }
    list.append(btn);
  }
}
function canPickSheep(i) {
  const already = s.picks.find((t) => t.x === i);
  if (already) {
    if (already.p !== me)
      toast(tr("Already chosen by ", "Đã được chọn bởi ") + s.names[already.p]);
    return false;
  }
  if (s.names.length === 2 && s.picks.filter((t) => t.p === me).length >= 2) {
    toast(tr("You have picked your two sheep.", "Bạn đã chọn đủ 2 con."));
    return false;
  }
  if (s.picks.length >= 4) {
    toast(
      tr(
        "The pen is full. Tap a sheep to return it.",
        "Chuồng đã đầy. Chạm vào cừu để trả về.",
      ),
    );
    return false;
  }
  return true;
}
function selectSheep(i) {
  if (canPickSheep(i)) return act("place", i);
}
function inside(rect, x, y, pad = 0) {
  return (
    x >= rect.left - pad &&
    x <= rect.right + pad &&
    y >= rect.top - pad &&
    y <= rect.bottom + pad
  );
}
function closestStall(x, y) {
  const slots = [...document.querySelectorAll(".stalls>*")];
  let shortest = Infinity,
    nearest = 0;
  slots.forEach((slot, k) => {
    const r = slot.getBoundingClientRect();
    const distance = Math.hypot(x - r.x - r.width / 2, y - r.y - r.height / 2);
    if (distance < shortest) {
      nearest = k;
      shortest = distance;
    }
  });
  return nearest;
}
// Keep motion on the compositor. Landing animates transform independently.
function positionSheep(t, size) {
  t.el.style.translate = `${(t.x - size / 2).toFixed(2)}px ${(t.y - size * 0.45).toFixed(2)}px`;
}
function placeOnGrass(t, point) {
  const r = $(".pen").getBoundingClientRect();
  const { size } = penLayout(r.width, r.height);
  function settleHere(sheep) {
    sheep.homeX = sheep.x;
    sheep.homeY = sheep.y;
    sheep.placed = { x: sheep.x / r.width, y: sheep.y / r.height };
  }
  const old = { x: t.x, y: t.y };
  t.w = $(".pen").clientWidth;
  t.h = $(".pen").clientHeight;
  const limit = (n, m, edge) => Math.max(m, Math.min(edge - m, n));
  t.x = limit(point.x - r.x, size * 0.5, t.w);
  t.y = limit(point.y - r.y, size * 0.45, t.h);
  t.el.style.width = size + "px";
  t.el.style.height = size * 0.9 + "px";
  positionSheep(t, size);
  // If the player drops directly on a sheep, that one steps into the vacant space.
  const neighbour = herd.find(
    (b) => b !== t && b.el && Math.hypot(t.x - b.x, t.y - b.y) < size * 0.45,
  );
  if (neighbour && Number.isFinite(old.x)) {
    neighbour.x = limit(old.x, size * 0.5, t.w);
    neighbour.y = limit(old.y, size * 0.45, t.h);
    settleHere(neighbour);
    positionSheep(neighbour, size);
  }
  settleHere(t);
  t.rest = false;
  t.delay = 1.2;
}
function landSheep(el, from, t) {
  if (!el || !el.isConnected || prefs.still) return;
  const dest = el.getBoundingClientRect();
  if (!dest.width) return;
  const dx = from.x + from.width / 2 - dest.x - dest.width / 2;
  const dy = from.y + from.height / 2 - dest.y - dest.height / 2;
  const h = Math.min(26, dest.height * 0.24);
  el.classList.add("landing");
  const fall = el.animate(
    [
      {
        transform: `translate(${dx}px,${dy}px) rotate(-5deg) scale(${Math.min(1.6, from.width / dest.width)})`,
        offset: 0,
        easing: "ease-in",
      },
      {
        transform: "translateY(0) scale(1.12,.85)",
        offset: 0.23,
        easing: "ease-out",
      },
      {
        transform: `translateY(${-h}px) scale(.95,1.06)`,
        offset: 0.42,
        easing: "ease-in",
      },
      {
        transform: "translateY(0) scale(1.07,.92)",
        offset: 0.61,
        easing: "ease-out",
      },
      {
        transform: `translateY(${-h * 0.44}px) scale(.98,1.025)`,
        offset: 0.76,
        easing: "ease-in",
      },
      { transform: "translateY(0) scale(1.03,.97)", offset: 0.91 },
      { transform: "none", offset: 1 },
    ],
    { duration: 620 },
  );
  el.fall = fall;
  fall.oncancel = fall.onfinish = () => {
    if (el.fall !== fall) return;
    el.classList.remove("landing");
    if (t) t.walkUntil = performance.now() + 900;
  };
}
function positionLift(ghost, x, y) {
  ghost.style.left = x + "px";
  ghost.style.top = y + "px";
  const tag = ghost.querySelector(".playerTag");
  if (!tag) return;
  tag.classList.toggle(
    "under",
    y < ghost.offsetHeight + tag.offsetHeight * 1.65,
  );
  const half = tag.offsetWidth * 0.58 + 9;
  tag.style.left =
    ghost.offsetWidth / 2 +
    Math.max(half - x, Math.min(0, innerWidth - half - x)) * 0.88 +
    "px";
}
function lift(e, i, fromStall = false) {
  if (drag || e.button !== 0 || remoteLift?.i === i) return;
  e.preventDefault();
  const source = e.currentTarget,
    flock = $(".pen"),
    target = $(".target");
  const box = source.querySelector("svg").getBoundingClientRect();
  const pointer = e.pointerId;
  globalThis.farmUsage?.feature(fromStall ? "pen" : "sheep");
  const release = holdChord(i);
  const ghost = (drag = document.createElement("div"));
  ghost.className = "ghost flyingSheep";
  ghost.dataset.sheep = i;
  ghost.dataset.origin = fromStall ? "stall" : "field";
  ghost.setAttribute("aria-hidden", "true");
  ghost.innerHTML = dressed(i);
  const visual = ghost.firstChild;
  visual.style.scale = source.firstChild.style.scale;
  const size = Math.min(box.width, box.height * 1.12);
  ghost.style.width = size + "px";
  ghost.style.height = size * 0.9 + "px";
  source.fall?.cancel();
  source.classList.add("carried");
  document.body.append(ghost);
  playerTag(ghost, me);
  document.body.classList.add("carrying");
  if (!prefs.still)
    visual.animate(
      [
        { transform: "translateY(30%) scale(.82, .7)" },
        { transform: "translateY(-8%) rotate(6deg) scale(1.03,1.08)" },
        { transform: "none" },
      ],
      { duration: 245, easing: "ease-out" },
    );
  $("footer").innerHTML =
    `<span class="nowPicking"><i class="familyDot" style="--swatch:${chordFamily(i).color}"></i>${chordName(i) ? esc(chordName(i)) + " · " : ""}${tr(...chordFamily(i).label)} · ${s.guitarStyle && s.guitarStyle !== "flock" ? playingLabel(s.guitarStyle) : styleName(i)}</span>`;
  let moved = false,
    hover;
  function move(ev) {
    if (ev.pointerId !== pointer) return;
    const x = ev.clientX,
      y = ev.clientY;
    moved ||= Math.hypot(x - e.clientX, y - e.clientY) > 8;
    positionLift(ghost, x, y);
    sendLift(i, x, y);
    const right = inside(target.getBoundingClientRect(), x, y, 6);
    target.classList.toggle("hit", right && !fromStall);
    flock.parentElement.classList.toggle(
      "hit",
      fromStall && inside(flock.getBoundingClientRect(), x, y),
    );
    hover?.classList.remove("overSlot");
    if (right && moved) {
      hover = $(".stalls")?.children[closestStall(x, y)];
      hover?.classList.add("overSlot");
    }
  }
  move(e);
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", finish);
  window.addEventListener("pointercancel", finish);
  window.addEventListener("blur", finish);
  document.addEventListener("visibilitychange", onHidden);
  function onHidden() {
    if (document.hidden) finish();
  }
  function finish(ev) {
    if (ev?.pointerId !== undefined && ev.pointerId !== pointer) return;
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", finish);
    window.removeEventListener("pointercancel", finish);
    window.removeEventListener("blur", finish);
    document.removeEventListener("visibilitychange", onHidden);
    const commit = ev?.type === "pointerup" && s.stage === 1;
    if (commit) move(ev);
    release();
    hover?.classList.remove("overSlot");
    target.classList.remove("hit");
    flock.parentElement.classList.remove("hit");
    const x = ev?.clientX,
      y = ev?.clientY;
    const inStalls = commit && inside(target.getBoundingClientRect(), x, y, 6);
    const inField =
      commit && inside(flock.parentElement.getBoundingClientRect(), x, y, 5);
    try {
      if (fromStall && commit) {
        if (!moved || inField) act("return", i);
        else if (inStalls) {
          const to = Math.min(closestStall(x, y), s.picks.length - 1);
          if (to !== s.picks.findIndex((t) => t.x === i && t.p === me))
            act("reorder", { sheep: i, to });
        }
      } else if (!fromStall && inStalls) {
        const k = closestStall(x, y);
        const existing = s.picks[k];
        const stall = $(".stalls").children[k];
        if (existing && inside(stall.getBoundingClientRect(), x, y, 0)) {
          if (existing.p === me) act("replace", { from: existing.x, to: i });
          else
            toast(
              tr(
                "You can only replace your own sheep.",
                "Chỉ được thay cừu của bạn.",
              ),
            );
        } else selectSheep(i);
      }
    } finally {
      sendLift(null);
      const from = ghost.getBoundingClientRect();
      ghost.remove();
      drag = null;
      document.body.classList.remove("carrying");
      source.classList.remove("carried");
      render();
      if (screen === 1) {
        const stall = $(`.stalls button.mySheep[data-sheep="${i}"]`);
        stall?.classList.remove("carried");
        const t = herd[i];
        if (t.el) {
          const point =
            inField && moved
              ? { x, y }
              : fromStall
                ? {
                    x: flock.getBoundingClientRect().right - 20,
                    y: box.y + box.height / 2,
                  }
                : null;
          if (point) placeOnGrass(t, point);
          landSheep(t.el, from, t);
        } else if (stall) landSheep(stall, from);
        else if (inStalls)
          toast(
            tr(
              "Your partner got this sheep first.",
              "Bạn cùng chơi đã chọn cừu này trước.",
            ),
          );
      }
    }
  }
}
