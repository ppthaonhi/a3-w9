function label(hash) {
  const colors = ["#ed697d", "#639eb3", "#354f63", "#cb4862", "#53889e"],
    c = colors[hash % 5];
  return (
    path("M0 0H300V300H0Z", ["#dbf1ef", "#a3dbea", "#86c5d7"][hash % 3]) +
    dot(70 + (hash % 160), 85, 48, milk) +
    group(41, 62, 0.43, cloud) +
    path("M0 189Q140 110 300 170V300H0", c) +
    path("M0 199Q140 244 300 172V300H0", "#8ac9dc") +
    group(79, 117, 1.17, sheep(hash % 5)) +
    rep(23, (i) =>
      dot((i * 73) % 300, 237 + ((i * 37) % 54), 4, i % 2 ? milk : sun),
    )
  );
}
async function finalSong(remix = false) {
  const done =
    remix && !remix.replay
      ? busySheep(
          tr("Mixing the new arrangement…", "Đang phối lại bài hát…"),
          0,
        )
      : () => {};
  try {
    const started = Date.now();
    await renderSong(remix);
    if (!remix) globalThis.farmUsage?.measure("mix", Date.now() - started);
  } catch (error) {
    globalThis.farmUsage?.measure("playbackFail");
    if (remix) throw error;
    console.error(error);
    prepStage?.destroy();
    $("section").innerHTML =
      "<p>" +
      tr("Could not prepare the concert.", "Chưa thể chuẩn bị buổi diễn.") +
      "</p>" +
      btn(tr("Try again", "Thử lại"), "finalSong()", "RotateCw", "btn primary");
  } finally {
    done();
  }
}
async function renderSong(remix) {
  let sec = $("section");
  const rendering = s;
  const obsolete = () =>
    rendering !== s ||
    (venue.joined() && (venue.state.intermission || venue.state.ended)) ||
    (venue.stopped && venue.state?.ended) ||
    (remix?.stamp && venue.state?.encore !== remix.stamp);
  const firstNight =
    !remix &&
    !guestId &&
    !demoConcert &&
    (spectator || (!s.performed && !playhead));
  if (firstNight && (!spectator || !prepStage)) mountWarmup();
  const prep = firstNight ? prepStage : null;
  const report = prep ? prep.report : remix ? () => {} : recordLoading(sec);
  report(
    tr(
      "Preparing the band and record art…",
      "Đang chuẩn bị ban nhạc và nhãn đĩa…",
    ),
  );
  let data = {
    chords: s.picks.map((t) => chords[t.x]),
    lyrics: songParts(s).notes.map((t) => t.text),
    bass: s.bass.map((t) => t.x),
  };
  const replay =
    remix?.replay || (!remix && (s.performed || guestId || playhead));
  const reveal = firstNight
    ? new Promise((r) => setTimeout(r, 1200))
    : Promise.resolve();
  // Only performers creating a new score request a phrase. Replays, listeners,
  // remixes and the demo keep the original score, even on a different device.
  const freshScore = firstNight && !spectator && songPlan === undefined;
  let plan = songPlan ?? null;
  const banks = preloadStrings();
  if (freshScore) {
    const base = composition(s.picks, mixChoice, null, 0, 0, s.loopBpm);
    report(tr("Writing the guitar hook…", "Đang soạn giai điệu guitar…"));
    const result = await api("song", {
      session: id ? undefined : s.session,
      picks: s.picks.map((p) => p.x),
      style: base.style.id,
      bpm: base.bpm,
    }).catch(() => null);
    if (obsolete()) return;
    if (result?.phrase) plan = { phrase: result.phrase };
  }
  songPlan = plan;
  saveProgress();
  let hash = 0;
  for (let c of JSON.stringify(data))
    hash = (Math.imul(hash, 31) + c.charCodeAt(0)) >>> 0;
  let lines = data.lyrics
    .join("\n")
    .split(/\n+/)
    .flatMap(splitLyric)
    .filter((l) => l.trim());
  let title =
    s.title ||
    (typeof plan?.title === "string"
      ? plan.title
      : (lines[0] || "DOOME").split(/\s+/).slice(0, 6).join(" ")
    ).slice(0, 40);
  let picture = Array.isArray(plan?.art)
    ? plan.art
        .slice(0, 35)
        .filter(
          (a) =>
            /^#[0-9a-f]{6}$/i.test(a?.fill) &&
            typeof a.d === "string" &&
            /^[MLHVCSQTAZ0-9., +-]+$/i.test(a.d),
        )
        .map((a) => path(a.d, recordColor(a.fill)))
        .join("")
    : "";
  picture ||= artwork(hash, lines.join(" "));
  const cover = svg(
    300,
    300,
    picture + dot(150, 150, 11, ink) + dot(150, 150, 6, milk),
    'xmlns="http://www.w3.org/2000/svg"',
  );
  const form = composition(
    s.picks,
    mixChoice,
    plan?.bpm,
    lines.length,
    data.bass.length,
    s.loopBpm,
  );
  const { duration } = form;
  const key = recordings.fingerprint(rendering, plan, form, lines);
  let record = await recordings.get(key);
  if (obsolete()) return;
  if (!record) {
    const ready = await banks;
    if (obsolete()) return;

    if (!ready) {
      if (remix) throw new Error("Instrument bank unavailable");
      prep?.destroy();
      sec.innerHTML =
        "<p>" +
        tr("Could not load instrument sounds.", "Không tải được tiếng đàn.") +
        "</p>" +
        btn(tr("Retry", "Thử lại"), "finalSong()", "Music2", "btn primary");
      return;
    }
    if (!replay)
      report(
        plan?.phrase
          ? tr(
              "Arranging the OpenRouter melody on guitar…",
              "Đang phối giai điệu OpenRouter cho guitar…",
            )
          : tr(
              "Arranging the local guitar melody…",
              "Đang phối giai điệu guitar trên thiết bị…",
            ),
      );
    await new Promise((r) => setTimeout(r, 25));
    const off = new OfflineAudioContext(
      2,
      Math.ceil(duration * recordingRate),
      recordingRate,
    );
    const mix = stringMix(off, off.destination);
    const plucks = [];
    guitarLogs.set(mix.guitar, plucks);
    const { cues, bassCues, sheet } = arrange(
      off,
      mix,
      s.picks,
      s.bass,
      plan?.phrase ?? plan?.melody,
      lines,
      form,
      hash,
      s.voices || [],
      s,
    );
    guitarLogs.delete(mix.guitar);
    if (!replay)
      report(tr("Mixing the concert…", "Đang trộn nhạc cho buổi diễn…"));
    const [buffer] = await Promise.all([off.startRendering(), reveal]);
    if (!replay) report(tr("Balancing the sound…", "Đang cân bằng âm lượng…"));
    await new Promise((r) => setTimeout(r, 25));
    levelRecording(buffer);
    if (obsolete() || (prep && prep !== prepStage)) return;

    record = { buffer, plucks, cues, bassCues, sheet };
    recordings.save(key, record);
  } else await reveal;
  const { buffer, plucks, cues, bassCues, sheet } = record;
  if (s.instrumental) {
    const key = scoreKey(sheet.key, sheet.minor);
    form.chordTrack = sheet.measures.map((m) => chordSymbol(m, key));
  }
  if (obsolete() || (prep && prep !== prepStage)) return;
  let premiere = prep
    ? await openCurtain(prep, { title, mix: form.style.id, plan })
    : null;
  if (obsolete() || (prep && prep !== prepStage)) return;
  if (!spectator && firstNight) {
    s.performed = true;
    saveProgress();
  }
  if (remix) {
    if (remix.stamp && !remix.at) {
      remix.at = await readyForSet(remix.stamp);
      if (!remix.at || obsolete()) return;
    }
    if (remix.at) {
      premiere = remix.at;
      await new Promise((r) =>
        setTimeout(r, Math.max(0, premiere - venue.now())),
      );
    }
    if (!sec.isConnected || screen !== 4 || mixChoice !== remix.choice) return;
  }
  if (obsolete()) return;
  showConcert(sec, {
    premiere,
    title,
    cover,
    lines,
    buffer,
    form,
    cues,
    bassCues,
    remix,
  });
  if (spectator) liveGuestControls();
  else installAlbum(title, cover, form, { buffer, plucks, sheet, picture });
  if (!remix) syncArrangement();
}
function levelRecording(buffer) {
  // Preserve the stereo balance and allow true-peak headroom in the WAV.
  const channels = [buffer.getChannelData(0), buffer.getChannelData(1)];
  let peak = 0,
    energy = 0;
  for (const channel of channels)
    for (let j = 0; j < channel.length; j++) {
      peak = Math.max(peak, Math.abs(channel[j]));
      energy += channel[j] * channel[j];
    }
  // Match average energy across mixes while leaving percussive peaks intact.
  const rms = Math.sqrt(energy / (buffer.length * channels.length));
  const adjust = Math.min(
    1.65,
    0.14 / Math.max(0.001, rms),
    0.88 / Math.max(0.01, peak),
  );
  for (const channel of channels)
    for (let j = 0; j < channel.length; j++) channel[j] *= adjust;
  return buffer;
}
async function isolatedGuitar(record) {
  const { buffer, plucks } = record;
  if (!plucks.length) throw Error("Missing guitar take");
  const off = new OfflineAudioContext(2, buffer.length, buffer.sampleRate);
  const mix = stringMix(off, off.destination);
  for (const args of plucks) pluckGuitar(off, mix.guitar, ...args);
  return wav(levelRecording(await off.startRendering()));
}
function wav(buffer) {
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) =>
    buffer.getChannelData(i),
  );
  const frameBytes = channels.length * 2,
    n = buffer.length * frameBytes;
  const b = new ArrayBuffer(n + 44),
    v = new DataView(b);
  function write(i, str) {
    for (let c of str) v.setUint8(i++, c.charCodeAt(0));
  }
  write(0, "RIFF");
  write(8, "WAVEfmt ");
  write(36, "data");
  for (const [i, x] of [
    [4, n + 36],
    [16, 16],
    [24, buffer.sampleRate],
    [28, buffer.sampleRate * frameBytes],
    [40, n],
  ])
    v.setUint32(i, x, true);
  for (const [i, x] of [
    [20, 1],
    [22, channels.length],
    [32, frameBytes],
    [34, 16],
  ])
    v.setUint16(i, x, true);
  let offset = 44;
  for (let i = 0; i < buffer.length; i++)
    for (const ch of channels) {
      v.setInt16(
        offset,
        Math.round(32767 * Math.max(-1, Math.min(ch[i], 1))),
        true,
      );
      offset += 2;
    }
  return new Blob([b], { type: "audio/wav" });
}

// Apply the same palette to generated covers and previously saved artwork.
function recordColor(hex) {
  const [r, g, b] = hex
    .slice(1)
    .match(/../g)
    .map((n) => parseInt(n, 16));
  const lightness = 0.299 * r + 0.587 * g + 0.114 * b;
  if (lightness > 230) return "#fffced";
  if (r > g + 30 && r > b + 24)
    return lightness < 95 ? "#aa3c57" : lightness > 175 ? "#f9a2ad" : "#ed697d";
  return ["#354f63", "#32667a", "#639eb3", "#8ac9dc", "#bce5ea", "#fffced"][
    Math.floor(lightness / 42)
  ];
}

// Split near the middle of a phrase to avoid leaving one word on its own.
// Keep the same line breaks for both players, regardless of screen size.
function splitLyric(raw) {
  const text = raw.trim().replace(/\s+/gu, " ");
  const chars = Array.from(text);
  if (!chars.length) return [];
  if (chars.length <= 44 && !/\S{33}/u.test(text)) return [text];
  const count = Math.ceil(chars.length / (/\S{33}/u.test(text) ? 29 : 44));
  const target = Math.ceil(chars.length / count);
  const spaces = chars.flatMap((v, i) =>
    v === " " && i >= target * 0.66 && i <= Math.min(44, target * 1.34)
      ? [i]
      : [],
  );
  const index =
    spaces.sort((a, b) => Math.abs(a - target) - Math.abs(b - target))[0] ??
    target;
  return [
    chars.slice(0, index).join(""),
    ...splitLyric(chars.slice(index).join("")),
  ];
}
