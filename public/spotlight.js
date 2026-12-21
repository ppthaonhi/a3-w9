// Small, optional live guitar responses. The recorded mix and transport
// remain untouched even if one player sits out or a phone drops a packet.
function installSpotlight(sec, form, artist) {
  const names = {
    verse1: tr("Verse 1", "Phiên khúc 1"),
    pre: tr("Pre-chorus", "Dẫn vào điệp khúc"),
    chorus: tr("Chorus", "Điệp khúc"),
    verse2: tr("Verse 2", "Phiên khúc 2"),
    final: tr("Final chorus", "Điệp khúc cuối"),
    outro: tr("Outro", "Đoạn kết"),
  };
  const cues = ["pre", "verse2", "final"].map((kind) => {
    const section = form.sections.find((v) => v.kind === kind);
    const start = section.start * form.barSec;
    const span = Math.min(
      section.count * form.barSec,
      Math.max(4.2, 2 * form.barSec),
    );
    return { start, end: start + span };
  });
  const mixed = venue.joined() ? venue.state.mixed : 0;
  const duo = !!(mixed && venue.state.duet);
  const player = duo ? me : 0;
  const full = duo ? 3 : 1;
  const { progression } = guitarHarmony(s.picks, s.guitarMode);
  const masks = [0, 0, 0];
  const panel = document.createElement("div");
  panel.className = "riffPanel";
  panel.innerHTML = `<span class="sectionName"></span><button type="button" class="riffTap" hidden></button><span class="riffReply" aria-live="polite" hidden></span>`;
  sec.append(panel);
  const [label, tap, reply] = panel.children;
  let current = -1,
    position = 0,
    playing = false,
    last = "",
    heard = 0;
  const together = tr("In harmony!", "Hòa nhịp!");
  let output;
  const playPart = (bit) => {
    const eighth = form.beat / 2;
    // Play on the next subdivision of the local transport, harmonised
    // against the chord sounding there, even across a bar boundary.
    const hit = Math.ceil((position + 0.012) / eighth) * eighth;
    const onset = audio.currentTime + hit - position;
    const chord = form.timeline[Math.floor(hit / form.barSec)];
    if (!chord || !playing || muted) return;
    if (!output) {
      output = audio.createGain();
      output.connect(live.guitar);
    }
    const { triad } = progression[chord.chord];
    const pitches = bit === 1 ? [57, 64, 69] : [72, 67, 62];
    pitches.forEach((target, i) => {
      const note = closestTone(triad, target, 54, 75);
      pluckGuitar(
        audio,
        output,
        note,
        note >= 64 ? 5 : 4,
        onset + i * eighth,
        0.54 - i * 0.055,
        form.beat * 0.85,
      );
    });
  };
  function lights() {
    if (prefs.still) return;
    const beams = document.createElement("div");
    beams.className = "riffLights";
    beams.setAttribute("aria-hidden", "true");
    for (let i = 0; i < 12; i++) {
      const star = document.createElement("i");
      star.style.setProperty(
        "--x",
        7 + Math.floor(i / 2) * 17 + (i % 2) * 3 + "%",
      );
      star.style.setProperty("--y", 20 + ((i * 19) % 44) + "%");
      star.style.animationDelay = (i % 3) * 0.07 + "s";
      beams.append(star);
    }
    sec.append(beams);
    setTimeout(() => beams.remove(), 1700);
  }
  const update = (pos, active) => {
    position = pos;
    playing = active;
    if (!active && output) {
      output.gain.setTargetAtTime(0, audio.currentTime, 0.012);
      const previous = output;
      setTimeout(() => previous.disconnect(), 100);
      output = null;
    }
    const section =
      form.timeline[Math.floor(pos / form.barSec)]?.section ||
      form.sections.at(-1);
    // Allow one extra poll for the partner's tap to reach the crowd.
    let cue = cues.findIndex((c) => pos >= c.start && pos < c.end);
    const open = cue >= 0;
    if (!open) cue = cues.findIndex((c) => pos >= c.end && pos < c.end + 0.95);
    const state = mixed && venue.state?.mixed === mixed ? venue.state : null;
    if (cue !== current) {
      current = cue;
      heard = 0;
    }
    if (cue >= 0) masks[cue] |= state?.riffs?.[cue] || 0;
    const value = masks[cue] || 0;
    const key =
      section.kind + ":" + cue + ":" + value + ":" + active + ":" + open;
    if (key === last) return;
    last = key;
    panel.hidden = !active;
    if (!active) return;
    label.textContent = names[section.kind];
    const complete = value === full;
    const canTap = open && artist && !(value & (1 << player));
    tap.hidden = !canTap;
    reply.hidden = !value || canTap || (!open && !complete);
    panel.dataset.state = complete ? "together" : value ? "waiting" : "";
    if (canTap) {
      tap.style.setProperty(
        "--countdown",
        Math.max(0, cues[cue].end - pos) + "s",
      );
      tap.innerHTML =
        guitarIcon +
        " " +
        (duo
          ? value
            ? tr("Your turn!", "Đến lượt cậu!") + " · 1/2"
            : tr("Tap together", "Cùng gảy đàn") + " · 0/2"
          : tr("Play a riff", "Gảy đàn")) +
        '<i aria-hidden="true"></i>';
    }
    if (!reply.hidden)
      reply.innerHTML =
        icon(complete ? "Sparkles" : "Music2") +
        " " +
        (complete
          ? duo
            ? together
            : tr("Nice riff!", "Hay lắm!")
          : "Guitar · 1/2");
    if (complete && value !== heard) lights();
    for (const bit of [1, 2]) if (value & bit && !(heard & bit)) playPart(bit);
    heard = value;
  };
  tap.onclick = () => {
    const cue = current;
    if (!artist || !playing || cue < 0 || tap.hidden) return;
    masks[cue] |= 1 << player;
    update(position, true);
    if (!mixed) return;
    hallCall("riff", { mixed, index: cue, player }).catch(() => {
      if (!panel.isConnected || venue.state?.mixed !== mixed) return;
      masks[cue] &= ~(1 << player);
      if (current === cue) update(position, playing);
    });
  };
  return update;
}
