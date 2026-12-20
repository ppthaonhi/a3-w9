// The buttons and the particles use the same 64-unit sticker drawings.
function cheerStickers() {
  const pink = "#ff566f",
    gold = "#ffdc67",
    deep = "#a62656",
    sky = "#96e6ff";
  const heart =
    path(
      "M32 56C24 50 5 38 5 23C5 7 23 3 32 16C42 3 59 7 59 23C59 37 43 49 32 56Z",
      pink,
      milk,
      3,
    ) +
    path("M12 23Q13 16 20 16", "none", "#ffdbda", 4) +
    path("M22 45Q44 45 56 22Q56 35 32 54Z", "#ed345d");
  const rose =
    path("M39 23Q36 47 13 57", "none", "#4bb187", 6) +
    path(
      "M29 47Q26 26 8 30Q9 48 29 47M23 51Q37 36 54 46Q42 61 23 51",
      "#76dc90",
      ink,
      1.8,
    ) +
    path(
      "M17 14Q23 5 32 8Q45 0 51 12Q64 17 56 29C48 43 30 44 22 33Q13 26 17 14",
      pink,
      "#ffd8d8",
      2.4,
    ) +
    path(
      "M20 15Q45 11 43 38Q21 29 20 15M31 21Q46 17 51 12M45 36Q42 22 56 21",
      "none",
      deep,
      3,
    ) +
    path("M29 12Q39 8 43 12", "none", "#ffa2b5", 3);
  const fireworks =
    rep(12, (i) =>
      group(
        32,
        31,
        1,
        path(
          "M0 -9 Q-2 -16 0 -19",
          "none",
          [milk, pink, gold, sky][i % 4],
          3.7,
        ) + dot(0, i % 2 ? -24 : -28, 2.45, [gold, sky, milk, pink][i % 4]),
        i * 30,
      ),
    ) + path("M32 20L35 28L43 31L35 34L32 42L29 34L21 31L29 28Z", gold);
  const rocket = group(
    32,
    31,
    1,
    path("M-7 15Q-9 26 0 34Q10 26 7 15", "#ff9e41") +
      path("M-4 15Q-5 22 0 29Q6 21 4 15", gold) +
      path("M-8 -2Q-23 4 -20 23L-8 15H8L20 23Q23 4 8 -2", pink, ink, 1.7) +
      path("M-8 17Q-21 -8 0 -34Q21 -8 8 17Z", milk, ink, 1.8) +
      path("M-9 -18Q-6 -26 0 -33Q7 -25 9 -18ZM-9 11H9L7 16H-7Z", pink) +
      dot(0, -4, 8, ink) +
      dot(0, -4, 5.9, sky) +
      dot(-2, -6, 2.1, milk),
    38,
  );
  const sheep = group(
    32,
    34,
    0.71,
    sheepHead(0) +
      group(-11, 3, 0.31, group(-32, -32, 1, heart)) +
      group(11, 3, 0.31, group(-32, -32, 1, heart)),
    -9,
  );
  const hand = path(
    "M23 56L9 36Q6 30 11 29L19 34L10 17Q9 11 14 13L25 28L19 9Q17 3 23 5L32 24L29 7Q29 1 34 5L42 26L43 17Q46 11 49 17L49 35Q54 48 37 57Z",
    "#ffe380",
    ink,
    2,
  );
  const clap =
    group(12, 0, 0.98, hand, 3) +
    group(0, 8, 0.93, hand, -6) +
    path("M45 7L49 2M52 12L60 10M8 10L4 4", "none", milk, 3);
  return {
    clap: [tr("Applause", "Vỗ tay"), clap],
    heart: [tr("Heart", "Trái tim"), heart],
    rose: [tr("Rose", "Hoa hồng"), rose],
    fireworks: [tr("Fireworks", "Pháo hoa"), fireworks],
    rocket: [tr("Rocket", "Tên lửa"), rocket],
    sheep: [tr("Cheering sheep", "Cừu cổ vũ"), sheep],
  };
}

function installReactions(section) {
  const tray = section.querySelector(".cheers"),
    art = cheerStickers();
  const canvas = document.createElement("canvas");
  canvas.className = "reactionLayer";
  canvas.setAttribute("aria-hidden", "true");
  section.querySelector(".scenery").after(canvas);
  const ctx = canvas.getContext("2d"),
    images = {},
    buttons = {};
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const palette = ["#ff7495", "#ffdd6d", "#a0eeff", "#84f1bd", "#fffced"];
  const duo = !!(id && token && !venue.joined());
  let active = [],
    raf,
    lastTap,
    combo = 0,
    clearCombo,
    lastType;
  for (const key of cheerTypes) {
    const [label, body] = art[key],
      button = document.createElement("button");
    button.type = "button";
    button.className = "emote";
    button.title = label;
    button.setAttribute("aria-label", label);
    button.dataset.emote = key;
    button.innerHTML = svg(64, 64, body, 'aria-hidden="true"');
    const img = (images[key] = new Image());
    img.src =
      "data:image/svg+xml;charset=utf-8," +
      encodeURIComponent(
        svg(
          64,
          64,
          body,
          'xmlns="http://www.w3.org/2000/svg" width="220" height="220"',
        ),
      );
    buttons[key] = button;
    tray.appendChild(button);
    button.onclick = () => {
      const now = performance.now();
      combo = lastType === key && now - lastTap < 1150 ? combo + 1 : 1;
      if (lastType) delete buttons[lastType].dataset.combo;
      lastTap = now;
      lastType = key;
      clearTimeout(clearCombo);
      if (combo > 1) {
        button.dataset.combo = "×" + combo;
        clearCombo = setTimeout(() => delete button.dataset.combo, 1150);
      }
      launch(key, false);
      if (venue.joined()) sendFanEvent(key);
      postReaction(key);
      if (duo)
        api("cheer", album?.ref ? { type: key, share: album.ref } : key).catch(
          () => {},
        );
    };
  }
  function launch(key, partner) {
    const btn = buttons[key];
    if (!btn || !tray.isConnected || prefs.emojis === false) return;
    clearTimeout(btn.glowTimer);
    btn.dataset.glow = partner ? "friend" : "you";
    btn.glowTimer = setTimeout(() => delete btn.dataset.glow, 500);
    if (prefs.still || reduced.matches) return;
    const box = btn.getBoundingClientRect(),
      bounds = canvas.getBoundingClientRect();
    const left = Math.random() < 0.5;
    active.push({
      key,
      start: performance.now(),
      x: (box.left + box.width / 2 - bounds.left) / bounds.width,
      y: (box.top - bounds.top) / bounds.height,
      target: left ? 0.12 + Math.random() * 0.22 : 0.66 + Math.random() * 0.22,
      altitude: 0.22 + Math.random() * 0.12,
      sign: left ? -1 : 1,
      phase: Math.random() * 6.28,
    });
    if (active.length > 12) active.shift();
    if (!raf) raf = requestAnimationFrame(frame);
  }
  function sticker(key, x, y, size, tilt, alpha = 1) {
    const img = images[key];
    if (!img.naturalWidth || size <= 0) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.globalAlpha = Math.max(0, Math.min(alpha, 1));
    ctx.drawImage(img, -size / 2, -size / 2, size, size);
    ctx.restore();
  }
  const tau = Math.PI * 2,
    ease = (t) => 1 - (1 - t) ** 2;
  function spark(x, y, r, color, alpha) {
    ctx.fillStyle = color;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const d = i % 2 ? r * 0.32 : r;
      ctx.lineTo(
        x + Math.cos((tau * i) / 8) * d,
        y + Math.sin((tau * i) / 8) * d * 1.2,
      );
    }
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  // A comet opens into two rings with trailing sparks and a little gravity.
  function burst(x, y, t, size, phase, color) {
    if (t < 0 || t > 1) return;
    const alpha = 1 - t * t;
    ctx.lineCap = "round";
    for (let i = 0; i < 28; i++) {
      const c = i % 3 ? color : palette[i % 5],
        angle = (tau * i) / 28 + phase;
      const radius = size * (i % 2 ? 1.55 : 1.07);
      const dx = radius * Math.cos(angle),
        dy = radius * Math.sin(angle);
      const fall = (t) => 0.57 * size * t * t;
      const px = x + dx * ease(t),
        py = y + dy * ease(t) + fall(t);
      const prev = Math.max(0, t - 0.12);
      ctx.strokeStyle = c;
      ctx.globalAlpha = alpha * 0.83;
      ctx.lineWidth = Math.max(1.3, size * 0.047 * (1 - t));
      ctx.beginPath();
      ctx.moveTo(x + dx * ease(prev), y + dy * ease(prev) + fall(prev));
      ctx.lineTo(px, py);
      ctx.stroke();
      spark(
        px,
        py,
        size * (0.052 + 0.052 * Math.abs(Math.sin(i + t * 9))),
        i % 2 ? c : milk,
        alpha,
      );
    }
  }
  function draw(f, t, w, h, u) {
    const x0 = f.x * w,
      y0 = f.y * h,
      x1 = f.target * w,
      y1 = f.altitude * h;
    const { key, phase, sign } = f;
    if (key === "clap") {
      for (let i = 0; i < 3; i++) {
        const a = (t - i * 0.3) / 1.62;
        if (a < 0 || a > 1) continue;
        const clap = Math.sin(Math.PI * a * 5);
        const x = x0 + (x1 - x0) * ease(a) + u * i * sign * 0.8,
          y = y0 + (y1 - y0) * a - u * 0.45 * Math.sin(a * Math.PI);
        sticker(
          key,
          x,
          y,
          u * (1.12 + clap * 0.23),
          clap * 0.24,
          Math.min(1, 4 * (1 - a)),
        );
        for (let k = 0; k < 4; k++)
          spark(
            x + Math.cos(k * 1.58) * u * 0.7,
            y + Math.sin(k * 1.58) * u * 0.7,
            u * 0.1,
            palette[k],
            (clap + 1) * 0.5 * (1 - a),
          );
      }
    } else if (key === "fireworks") {
      for (let j = 0; j < 3; j++) {
        const a = t - j * 0.34;
        if (a < 0) continue;
        const x = j === 1 ? w - x1 : x1 - (j === 2 ? sign * u * 0.54 : 0),
          y = y1 + u * [0, 0.39, 1][j];
        const color = palette[(Math.floor(phase) + j) % 4];
        if (a < 0.45) {
          for (let i = 0; i < 9; i++) {
            const k = Math.max(0, (a - i * 0.012) / 0.45);
            spark(
              x0 + (x - x0) * k,
              y0 + (y - y0) * k,
              u * (0.115 - 0.01 * i),
              i ? color : milk,
              1 - i * 0.1,
            );
          }
        } else
          burst(
            x,
            y,
            (a - 0.45) / 1.23,
            j === 2 ? u * 0.72 : u,
            phase + j,
            color,
          );
      }
    } else if (key === "rocket") {
      const k = Math.min(t / 1.32, 1);
      const point = (p) => [
        x0 + (x1 - x0) * p,
        y0 + (y1 - y0) * p - 0.1 * h * Math.sin(Math.PI * p),
      ];
      for (let i = 23; i >= 0; i--) {
        const p = (t - i * 0.022) / 1.32;
        if (p < 0 || p > 1) continue;
        const [x, y] = point(p);
        ctx.beginPath();
        ctx.fillStyle = i < 5 ? "#ffdb7f" : "#ffdfeb";
        ctx.globalAlpha = (1 - i / 24) * 0.68;
        ctx.arc(
          x + Math.sin(i * 4 + phase) * u * i * 0.01,
          y,
          u * (0.075 + 0.009 * i),
          0,
          tau,
        );
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      if (k < 1) {
        const [x, y] = point(k),
          [nextX, nextY] = point(k + 0.01);
        sticker(key, x, y, u * 1.38, Math.atan2(nextX - x, y - nextY) - 0.66);
      }
      burst(x1, y1, (t - 1.32) / 1.05, u * 0.92, phase, "#ffd45a");
    } else {
      const heart = key === "heart",
        rose = key === "rose";
      for (let i = heart ? 4 : 0; i >= 0; i--) {
        const k = (t - i * 0.14) / (heart ? 1.8 : 2.29);
        if (k < 0 || k >= 1) continue;
        const wave = Math.sin(k * 8 + phase + i);
        const x = x0 + (x1 - x0) * ease(k) + wave * u * k * 0.55;
        const y =
          y0 +
          (y1 - y0) * k -
          (rose ? 0.18 : heart ? 0.02 : 0.24) * h * Math.sin(k * Math.PI);
        const fade = Math.min(1, (1 - k) * 4);
        const scale =
          Math.min(1, 0.45 + k * 4) * (heart ? (i % 2 ? 0.62 : 0.94) : 1.54);
        sticker(key, x, y, u * scale, wave * 0.26, fade);
        if (!heart) {
          for (let j = 0; j < 9; j++) {
            const a = phase + (tau * j) / 9 + k * 2.3,
              r = u * (0.6 + 0.44 * Math.sin(k * 3 + j) ** 2);
            const sx = x + r * Math.cos(a),
              sy = y + r * Math.sin(a);
            if (j % 3 === 1) sticker("heart", sx, sy, u * 0.29, a * 0.22, fade);
            else
              spark(
                sx,
                sy,
                u * (0.06 + 0.06 * Math.sin(k * 9 + j) ** 2),
                palette[j % 5],
                fade,
              );
          }
        }
      }
    }
  }
  function frame(now) {
    raf = 0;
    if (!canvas.isConnected) return;
    const w = canvas.clientWidth,
      h = canvas.clientHeight,
      dpr = Math.min(devicePixelRatio, 1.5);
    if (
      canvas.width !== Math.round(dpr * w) ||
      canvas.height !== Math.round(dpr * h)
    ) {
      canvas.width = Math.round(dpr * w);
      canvas.height = Math.round(dpr * h);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    active =
      prefs.still || reduced.matches
        ? []
        : active.filter((f) => now - f.start < 2400);
    const u = Math.min(104, w * 0.127, h * 0.116);
    for (const f of active)
      draw(f, Math.max(0, (now - f.start) / 1000), w, h, u);
    if (active.length) raf = requestAnimationFrame(frame);
  }
  // Keep concert traffic separate from the saved game and stop on a remix or exit.
  let lastCheer = null;
  async function receive() {
    if (!tray.isConnected || venue.joined()) return;
    if (!document.hidden) {
      try {
        const result = await api("cheers", { after: lastCheer });
        if (result.after != null) lastCheer = result.after;
        if (!tray.isConnected || result.error || !result.items) return;
        result.items.forEach((item, i) => {
          const key = typeof item === "string" ? item : item.type;
          if (
            item.share &&
            item.share === album?.ref &&
            liveStream?.readyState === 1
          )
            return;
          setTimeout(() => {
            if (!tray.isConnected) return;
            launch(key, true);
            if (!album?.ref)
              updateCounts({
                ...reactionCounts,
                [key]: (reactionCounts[key] || 0) + 1,
              });
          }, i * 60);
        });
      } catch {
        /* A network hiccup should leave local cheering usable. */
      }
    }
    if (tray.isConnected) setTimeout(receive, 500);
  }
  tray.cheer = launch;
  if (duo) receive();
}
