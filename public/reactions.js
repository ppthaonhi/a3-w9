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

// Short mono cues, cached across concerts. Each tap costs one source and
// uses the live master fader, so reactions never enter the song export.
const reactionClips = new Map();
function reactionClip(key) {
  if (reactionClips.has(key)) return reactionClips.get(key);
  const rate = 24000;
  const seconds = {
    heart: 0.36,
    rose: 0.59,
    fireworks: 0.72,
    rocket: 0.6,
    sheep: 0.54,
  };
  const clip = audio.createBuffer(1, Math.ceil(rate * seconds[key]), rate);
  const samples = clip.getChannelData(0);
  const turn = Math.PI * 2;

  // Rounded attack and release, with pitch glides continuous in phase.
  function voice(at, length, attack, level, wave) {
    const start = Math.round(at * rate);
    for (let j = 0; j < length * rate; j++) {
      const t = j / rate;
      const env = t < attack ? t / attack : (length - t) / (length - attack);
      samples[start + j] += level * env * env * wave(t);
    }
  }
  function note(at, length, hz, end, level) {
    voice(at, length, 0.009, level, (t) =>
      Math.sin(turn * t * (hz + ((end - hz) * t) / (2 * length))),
    );
  }
  function air(at, length, attack, level, cutoff) {
    let low = 0,
      high = 0;
    voice(at, length, attack, level, () => {
      low += cutoff * (Math.random() * 2 - 1 - low);
      high += 0.045 * (low - high);
      return low - high;
    });
  }
  if (key === "heart") {
    note(0, 0.17, 330, 510, 0.034);
    note(0.105, 0.24, 494, 660, 0.028);
  } else if (key === "rose") {
    air(0, 0.45, 0.07, 0.039, 0.32);
    note(0, 0.46, 784, 781, 0.017);
    note(0.082, 0.5, 988, 985, 0.012);
    note(0.16, 0.39, 1175, 1172, 0.008);
  } else if (key === "fireworks") {
    for (const at of [0, 0.23]) {
      note(at, 0.21, 194, 73, 0.036);
      air(at, 0.34, 0.014, 0.095, 0.24);
      for (let i = 0; i < 4; i++)
        note(at + 0.07 + i * 0.075, 0.13, 960 + i * 155, 820 + i * 145, 0.008);
    }
  } else if (key === "rocket") {
    air(0, 0.59, 0.18, 0.092, 0.19);
    voice(0, 0.53, 0.08, 0.025, (t) =>
      Math.sin(turn * t * (220 + 1200 * t * t)),
    );
  } else if (key === "sheep") {
    // A pair of little bleats with a soft vowel and a wavering pitch.
    for (const at of [0, 0.19]) {
      voice(at, at ? 0.34 : 0.19, 0.034, 0.025, (t) => {
        const wobble = Math.sin(turn * 8 * t);
        const p = turn * t * ((at ? 360 : 285) - 140 * t) + 1.4 * wobble;
        return (
          (0.85 + 0.15 * wobble) *
          (Math.sin(p) + 0.56 * Math.sin(2 * p) + 0.32 * Math.sin(3 * p))
        );
      });
    }
  }
  reactionClips.set(key, clip);
  return clip;
}

const liveSamples = new Map();
function liveEffect(key) {
  if (!liveSamples.has(key)) {
    const file = key === "clap" ? "crowd.mp3" : "fireworks.mp3";
    liveSamples.set(
      key,
      fetch(farmHost.asset(file), { signal: AbortSignal.timeout(8000) })
        .then((r) => {
          if (!r.ok) throw Error(file);
          return r.arrayBuffer();
        })
        .then((bytes) => audio.decodeAudioData(bytes))
        .catch(() => {
          liveSamples.delete(key);
          return null;
        }),
    );
  }
  return liveSamples.get(key);
}
// Guests can reach the band even when their sheep is outside the visible row.
function showFanReaction(ev, people) {
  const sec = $("section.artistView");
  if (
    !sec ||
    sec.querySelector(".finale") ||
    document.hidden ||
    prefs.emojis === false
  )
    return;
  const who = people.find((fan) => fan.id === ev.by);
  if (!who) return;
  const art = cheerStickers()[ev.kind];
  const badge = document.createElement("div");
  badge.className = "fanGift";
  const image = art
    ? svg(64, 64, art[1])
    : icon(ev.kind === "mic" ? "AudioLines" : "Music2");
  const label = art
    ? art[0]
    : ev.kind === "mic"
      ? tr("Mic check", "Thử mic")
      : tr("Dance", "Nhảy");
  badge.innerHTML = `${image}<strong>${esc(who.name)}</strong><span>${esc(label)}</span>`;
  let feed = sec.querySelector(".fanGifts");
  if (!feed) {
    feed = document.createElement("div");
    feed.className = "fanGifts";
    feed.setAttribute("role", "log");
    if (prefs.still) feed.classList.add("noMotion");
    sec.append(feed);
  }
  while (feed.childElementCount >= 3) feed.firstElementChild.remove();
  feed.append(badge);
  setTimeout(() => badge.remove(), 2750);
}
function installReactions(section) {
  const tray = section.querySelector(".cheers"),
    art = cheerStickers();
  const artist = section.classList.contains("artistView");
  if (artist) {
    tray.setAttribute(
      "aria-label",
      tr("Send to the audience", "Gửi đến khán giả"),
    );
    art.heart[0] = tr("Send love", "Gửi trái tim");
    art.rose[0] = tr("Give a rose", "Tặng hoa hồng");
    art.clap[0] = tr("Applaud the audience", "Vỗ tay tặng khán giả");
    art.fireworks[0] = tr("Light up the sky", "Bắn pháo hoa");
    art.rocket[0] = tr("Launch a rocket", "Phóng tên lửa");
    art.sheep[0] = tr("Cheer with the crowd", "Cùng khán giả cổ vũ");
  }
  const canvas = document.createElement("canvas");
  canvas.className = "reactionLayer";
  canvas.setAttribute("aria-hidden", "true");
  // Paint above the front row (same z-index), below the dock and lyrics.
  section.appendChild(canvas);
  const ctx = canvas.getContext("2d"),
    images = {},
    buttons = Object.create(null);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const palette = ["#ff7495", "#ffdd6d", "#a0eeff", "#84f1bd", "#fffced"];
  const duo = !!(id && token && !venue.joined());
  let lastSound = -Infinity,
    lastLocal = -Infinity,
    lastClap = -Infinity,
    lastBurst = -Infinity;
  const audible = () =>
    tray.isConnected &&
    !document.hidden &&
    !muted &&
    vol > 0 &&
    prefs.emoteSound !== false &&
    prefs.emojis !== false;
  if (audible()) {
    liveEffect("clap");
    liveEffect("fireworks");
  }
  async function playReaction(key, partner) {
    if (!audible()) return;
    const now = performance.now();
    // Reserve headroom for a local tap even in a busy room.
    if (partner ? now - lastSound < 330 : now - lastLocal < 160) return;
    const clap = key === "clap";
    const burst = key === "fireworks";
    if ((clap && now - lastClap < 860) || (burst && now - lastBurst < 1180))
      return;
    if (partner && audio.state !== "running") return;
    lastSound = now;
    if (!partner) lastLocal = now;
    if (clap) lastClap = now;
    if (burst) lastBurst = now;
    if (audio.state !== "running") {
      await audio.resume();
      if (!audible() || lastSound !== now || performance.now() - now > 250)
        return;
    }
    const sample = clap || burst ? await liveEffect(key) : null;
    const clip = sample || (clap ? await audienceAudio() : reactionClip(key));
    if (
      !clip ||
      !audible() ||
      lastSound !== now ||
      performance.now() - now > 250
    )
      return;
    const source = audio.createBufferSource();
    source.buffer = clip;
    const at = audio.currentTime;
    if (sample) {
      const level = gain(audio, master, clap ? 0.33 : 0.39);
      source.connect(level);
      source.playbackRate.value = 0.96 + Math.random() * 0.08;
      source.start(at);
    } else if (clap) {
      // Start inside the applause, past the recording's long fade-in.
      const level = gain(audio, master, 0);
      level.gain.setValueAtTime(0, at);
      level.gain.linearRampToValueAtTime(0.15, at + 0.025);
      level.gain.linearRampToValueAtTime(0.115, at + 0.27);
      level.gain.linearRampToValueAtTime(0, at + 0.64);
      source.connect(level);
      source.start(at, 0.82 + Math.random() * 0.32, 0.65);
    } else {
      source.connect(master);
      source.start(at);
    }
  }
  const active = [];
  let raf,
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
  // Resolve seats once per launch, in canvas coordinates. A scrolled-out
  // seat or one hidden behind the stage should never swallow a landing.
  function audiencePoint(bounds, by) {
    const row = section.querySelector(".frontRow");
    const rect = row?.getBoundingClientRect();
    const center = 0.4 + Math.random() * 0.2;
    if (rect?.width && rect.height) {
      const seat = artist
        ? Number.isInteger(by) &&
          by > 0 &&
          row.querySelector(`[data-fan="${by}"]`)
        : row.querySelector(".fanSeat.isMe");
      const seats = seat
        ? [seat]
        : artist
          ? row.querySelectorAll(".fanSeat")
          : [];
      const start = Math.floor(Math.random() * seats.length);
      for (let i = 0; i < seats.length; i++) {
        const fan = seats[(start + i) % seats.length];
        const box = fan.getBoundingClientRect();
        const x = box.left + box.width / 2,
          y = box.top + box.height / 2;
        if (
          box.width &&
          box.height &&
          x > rect.left &&
          x < rect.right &&
          y > rect.top &&
          y < rect.bottom &&
          fan.contains(document.elementFromPoint(x, y))
        )
          return [
            (x - bounds.left) / bounds.width,
            (y - bounds.top) / bounds.height,
          ];
      }
      if (!artist)
        return [
          center,
          (rect.top + rect.height / 2 - bounds.top) / bounds.height,
        ];
    }
    return [center, artist ? 0.38 : 0.72];
  }
  let compact = false;
  function launch(key, partner, by) {
    const btn = buttons[key];
    if (!btn || !tray.isConnected || prefs.emojis === false) return;
    playReaction(key, partner).catch(() => {}); // Audio must never block sending.
    clearTimeout(btn.glowTimer);
    btn.dataset.glow = partner ? "friend" : "you";
    btn.glowTimer = setTimeout(() => delete btn.dataset.glow, 500);
    if (prefs.still || reduced.matches || document.hidden) return;
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    compact = Math.min(bounds.width, bounds.height) <= 600;
    const left = Math.random() < 0.5;
    const gift = key === "heart" || key === "rose";
    const fromStage = artist ? !(partner && by > 0) : partner && by === 0;
    const fromFans = artist && partner && by > 0;
    const stageX = 0.36 + Math.random() * 0.28;
    let x, y;
    let target = left
      ? 0.12 + Math.random() * 0.22
      : 0.66 + Math.random() * 0.22;
    let altitude = 0.22 + Math.random() * 0.12;
    if (fromStage) {
      x = stageX;
      y = artist ? 0.68 : 0.43;
      if (gift) [target, altitude] = audiencePoint(bounds);
    } else if (fromFans) {
      [x, y] = audiencePoint(bounds, by);
      if (key !== "fireworks") {
        target = stageX;
        altitude = 0.68;
      }
    } else {
      const box = btn.getBoundingClientRect();
      x = (box.left + box.width / 2 - bounds.left) / bounds.width;
      y = (box.top - bounds.top) / bounds.height;
    }
    active.push({
      key,
      start: performance.now(),
      x,
      y,
      target,
      altitude,
      landing: gift && (fromStage || fromFans),
      sign: target < x ? -1 : 1,
      phase: Math.random() * 6.28,
    });
    while (active.length > (compact ? 6 : 12)) active.shift();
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
    const d = r * 0.23;
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + d, y + d);
    ctx.lineTo(x, y + r * 1.2);
    ctx.lineTo(x - d, y + d);
    ctx.lineTo(x - r, y);
    ctx.lineTo(x - d, y - d);
    ctx.lineTo(x, y - r * 1.2);
    ctx.lineTo(x + d, y - d);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  // A comet opens into two rings with trailing sparks and a little gravity.
  function burst(x, y, t, size, phase, color) {
    if (t < 0 || t > 1) return;
    const alpha = 1 - t * t;
    ctx.lineCap = "round";
    const count = compact ? 14 : 28;
    const prev = Math.max(0, t - 0.12);
    const fall = 0.57 * size * t * t,
      tail = 0.57 * size * prev * prev;
    for (let i = 0; i < count; i++) {
      const c = i % 3 ? color : palette[i % 5],
        angle = (tau * i) / count + phase;
      const radius = size * (i % 2 ? 1.55 : 1.07);
      const dx = radius * Math.cos(angle),
        dy = radius * Math.sin(angle);
      const px = x + dx * ease(t),
        py = y + dy * ease(t) + fall;
      ctx.strokeStyle = c;
      ctx.globalAlpha = alpha * 0.83;
      ctx.lineWidth = Math.max(1.3, size * 0.047 * (1 - t));
      ctx.beginPath();
      ctx.moveTo(x + dx * ease(prev), y + dy * ease(prev) + tail);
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
  // Hold the gift at full opacity on arrival, then let the petals drift down.
  function deliver(f, t, x0, y0, x1, y1, u) {
    const k = Math.min(1, t / 1.12);
    const arc = 4 * k * (1 - k);
    const x = x0 + (x1 - x0) * k + f.sign * arc * u * 0.52;
    const y = y0 + (y1 - y0) * k - arc * u * 1.52;
    const settled = Math.max(0, (t - 1.12) / 0.68);
    const fade = Math.min(1, (1 - settled) * 1.6);
    const rose = f.key === "rose";
    const size =
      u *
      (rose ? 1.25 : 1.05) *
      (0.8 + 0.3 * arc + 0.22 * Math.sin(Math.PI * Math.min(settled * 2, 1)));
    sticker(f.key, x, y, size, f.sign * arc * 0.38, fade);
    for (let j = 0; j < (compact ? 6 : 10); j++) {
      const a = f.phase + j * 2.4 + k;
      const radius = u * (0.46 + 0.23 * Math.sin(j) + 0.94 * ease(settled));
      const px = x + radius * Math.cos(a);
      const py = y + radius * Math.sin(a) + u * settled * settled * 0.82;
      const alpha = fade * Math.min(1, k * 3);
      if (j % 2 === 0) spark(px, py, u * 0.084, palette[j % 5], alpha);
      else if (!rose) sticker("heart", px, py, u * 0.25, a, alpha);
      else {
        ctx.globalAlpha = alpha;
        ctx.fillStyle = j % 4 === 1 ? "#ff7895" : "#ffc5d4";
        ctx.beginPath();
        ctx.ellipse(px, py, u * 0.1, u * 0.052, a + t * 4, 0, tau);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
  }
  function draw(f, t, w, h, u) {
    const x0 = f.x * w,
      y0 = f.y * h,
      x1 = f.target * w,
      y1 = f.altitude * h;
    const { key, phase, sign } = f;
    if (f.landing) {
      deliver(f, t, x0, y0, x1, y1, u);
    } else if (key === "clap") {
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
      for (let j = 0; j < (compact ? 2 : 3); j++) {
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
      for (let i = compact ? 22 : 23; i >= 0; i -= compact ? 2 : 1) {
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
      for (let i = heart ? (compact ? 2 : 4) : 0; i >= 0; i--) {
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
      dpr = Math.min(devicePixelRatio, compact ? 1.25 : 1.5);
    if (
      canvas.width !== Math.round(dpr * w) ||
      canvas.height !== Math.round(dpr * h)
    ) {
      canvas.width = Math.round(dpr * w);
      canvas.height = Math.round(dpr * h);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (
      prefs.still ||
      reduced.matches ||
      prefs.emojis === false ||
      document.hidden
    )
      active.length = 0;
    const u = Math.min(104, w * 0.127, h * 0.116);
    let kept = 0;
    for (const f of active) {
      const age = now - f.start;
      if (age >= (f.landing ? 1800 : 2400)) continue;
      active[kept++] = f;
      draw(f, Math.max(0, age / 1000), w, h, u);
    }
    active.length = kept;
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
