// Stage coordinates have their origin on the centre line. Only the rig scales
// horizontally. The musicians and the audience keep their proportions.
function concertArt(width, height, cast, headroom) {
  // Reserve a nameplate row above the player controls.
  const seats = cast.venue ? Math.max(0, (height - headroom) * 0.085) : 0;
  const unit = Math.min(width / 720, (height - headroom - seats) / 740);
  const W = width / unit,
    H = height / unit,
    inset = headroom / unit,
    extra = H - inset - seats / unit - 740;
  const sx = Math.min(1, W / 1140),
    size = Math.sqrt(sx);
  const top = inset + 87 + extra * 0.22,
    floor = inset + 475 + extra * 0.565,
    tier = floor - 182 - extra * 0.068;
  const stageLip = floor + 42 + extra * 0.035;
  const deck = floor - 26 * size;
  const colors = ["#ffd976", "#ef7094", "#8eeaf6", "#af92fa", "#8ff4c9"];
  const gold = "#ffe393",
    night = "#171936",
    indigo = "#393b75";
  const rect = (x, y, w, h, fill, r = 0, stroke = "none", sw = 0) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" rx="${r}" stroke="${stroke}" stroke-width="${sw}"/>`;
  const star = (x, y, s, c) =>
    group(x, y, s, path("M0 -12L3 -3L10 0L3 3L0 12L-3 3L-10 0L-3 -3Z", c));
  const bulb = (x, y, s, c = gold) =>
    dot(x, y, s * 3, "url(#halo)") +
    dot(x, y, s, c) +
    dot(x - 1, y - 1, s * 0.51, milk);
  const defs = `<defs>
 <linearGradient id="dusk" x2="0" y2="1"><stop stop-color="#101636"/><stop offset=".65" stop-color="#463b85"/><stop offset="1" stop-color="#e57ba0"/></linearGradient>
 <linearGradient id="velvet" x2="0" y2="1"><stop stop-color="#18183d"/><stop offset=".68" stop-color="#5053a2"/><stop offset="1" stop-color="#af75ba"/></linearGradient>
 <linearGradient id="boards" x2="0" y2="1"><stop stop-color="#f498b0"/><stop offset=".6" stop-color="#a35caf"/><stop offset="1" stop-color="#675394"/></linearGradient>
 <radialGradient id="halo"><stop stop-color="#ffe599" stop-opacity=".68"/><stop offset="1" stop-color="#ffe599" stop-opacity="0"/></radialGradient>
 ${colors.map((c, i) => `<linearGradient id="beam${i}" x2="0" y2="1"><stop stop-color="${c}" stop-opacity=".79"/><stop offset="1" stop-color="${c}" stop-opacity=".07"/></linearGradient>`).join("")}
 </defs>`;
  let art =
    defs +
    rect(-W / 2, 0, W, floor + 4, "url(#dusk)") +
    rect(-W / 2, floor, W, H - floor, "#232044");
  let seed = 1112;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  art += rep(Math.ceil(W * 0.18), (i) => {
    const x = (random() - 0.5) * W,
      y = random() * tier;
    return i % 9 === 0
      ? star(x, y, random() * 0.52 + 0.23, milk)
      : dot(x, y, 0.5 + random() * 1.6, [milk, "#b9bffa", gold][i % 3]);
  });
  const moonX = -W * 0.397,
    moonY = top * 0.87;
  art += group(
    moonX,
    moonY,
    0.93,
    dot(0, 0, 89, "url(#halo)") +
      path("M-5 -38A38 38 0 1 0 36 13Q-12 18 -5 -38", gold) +
      star(21, -18, 0.78, milk),
    -12,
  );
  // Silhouetted hills, little farmhouse lights and strings of fairground bulbs.
  art += rep(2, (i) =>
    group(
      0,
      0,
      i ? "-1 1" : 1,
      path(
        `M0 ${tier}Q360 ${tier - 162} ${W / 2 + 12} ${tier - 65}V${floor + 45}H0Z`,
        "#323971",
      ) +
        path(
          `M100 ${floor}Q490 ${tier - 55} ${W / 2 + 3} ${tier - 19}V${floor + 65}H100Z`,
          "#232553",
        ) +
        rep(9, (n) =>
          group(
            516 + n * 49,
            tier + 52 + random() * 68,
            0.65 + random() * 0.67,
            path(
              "M-33 0L-11 -40L-28 -38L-9 -77L-19 -72L0 -127L21 -70L12 -73L30 -35L15 -38L35 0Z",
              "#191e43",
            ),
          ),
        ) +
        rep(14, (n) =>
          bulb(
            512 + n * 28,
            tier + 39 + random() * 61,
            2 + random() * 1.3,
            colors[n % 5],
          ),
        ) +
        path(
          `M${W / 2 + 20} ${top - 8}Q${W * 0.36} ${top + 154} 0 ${top - 6}`,
          "none",
          night,
          3,
        ) +
        rep(22, (n) => {
          const v = (n + 0.55) / 22;
          return bulb(
            (W / 2 + 20) * (1 - v) ** 2 + 2 * W * 0.36 * v * (1 - v),
            top - 5 + 320 * v * (1 - v),
            5,
            colors[(n + i) % 5],
          );
        }),
    ),
  );
  // Stage back wall, illuminated columns, velvet wings and spotlights.
  const beamY = top + 93,
    depth = floor - beamY;
  const lightRig = rep(8, (i) => {
    const x = (i - 3.5) * 116,
      y = beamY - 25 + Math.abs(x) * 0.069,
      c = [1, 2, 0, 3, 2, 1, 4, 0][i];
    const tilt = [-24, -8, 17, -14, 18, -19, 7, 26][i];
    return group(
      x,
      y,
      1,
      `<g class="lightSwing" style="--delay:${-i * 0.63}s">` +
        path(`M-15 0L-94 ${depth * 0.92}H94L15 0Z`, `url(#beam${c})`) +
        rect(-18, -21, 36, 27, "#191939", 7, "#7674bd", 3) +
        dot(0, 5, 16, colors[c], 7) +
        dot(0, 5, 10, milk, 4) +
        "</g>",
      tilt,
    );
  });
  const curtain = group(
    0,
    beamY - 10,
    "1 " + (depth + 10) / 306,
    path("M-515 -24H-291Q-346 98 -445 144Q-413 169 -370 305H-519Z", "#902d67") +
      path(
        "M-514 -12H-330Q-356 90 -447 137Q-421 208 -401 304H-514Z",
        "#dd466d",
      ) +
      path(
        "M-481 -10Q-465 86 -447 137Q-488 178 -474 306H-516V-10Z",
        "#ac3563",
      ) +
      path("M-391 -9Q-405 82 -447 137Q-366 50 -364 -10Z", "#ff797d") +
      path("M-498 123L-438 133L-441 149L-498 142Z", gold),
  );
  const background =
    rect(-507, top + 49, 1014, floor - top - 30, "url(#velvet)") +
    rep(42, (i) =>
      star(
        (random() - 0.5) * 902,
        beamY + random() * (depth * 0.51),
        random() * 0.6 + 0.18,
        "#ffedd9",
      ),
    ) +
    rep(2, (i) =>
      group(
        0,
        0,
        i ? "-1 1" : 1,
        curtain +
          rect(-522, top + 77, 35, floor - top - 56, night, 6, "#7666ad", 4) +
          rep(10, (n) =>
            bulb(-505, beamY + 13 + (n * depth) / 10, 5, colors[n % 3]),
          ),
      ),
    ) +
    lightRig;
  const roof = group(
    0,
    top,
    1,
    path(
      "M-543 98L-531 57Q-270 -15 0 -14Q270 -15 531 57L543 98Q0 1 -543 98Z",
      "#392d62",
      night,
      8,
    ) +
      path("M-524 62Q0 -78 524 62", "none", "#f66889", 10) +
      path("M-531 96Q0 2 531 96", "none", "#8fb3f3", 5) +
      rep(47, (n) => {
        const x = (n - 23) * 22.2;
        return bulb(x, 22 + x * x * 0.000202, 5.2);
      }),
  );
  const marquee = group(
    0,
    top,
    Math.min(1, sx * 1.37),
    rect(-195, -47, 390, 110, night, 48) +
      rect(-191, -50, 382, 106, "#963765", 48, night, 6) +
      rect(-184, -50, 368, 94, "#ed607b", 46, "#ffbc8d", 5) +
      rep(
        21,
        (i) =>
          dot(-150 + i * 15, -39 + (Math.abs(i - 10) > 9 ? 6 : 0), 2.15, gold) +
          dot(-150 + i * 15, 33 - (Math.abs(i - 10) > 9 ? 6 : 0), 2.15, gold),
      ) +
      star(-148, 0, 1.63, gold) +
      star(148, 0, 1.63, gold) +
      `<text class="marqueeName" text-anchor="middle" x="0" y="21" font-size="74" fill="${milk}" stroke="#a33360" stroke-width="5" stroke-linejoin="round" paint-order="stroke">DOOME</text>`,
  );
  const base =
    path(
      `M-491 ${tier - 11}H491L557 ${floor + 8}V${stageLip + 34}H-557V${floor + 8}Z`,
      "url(#boards)",
      night,
      7,
    ) +
    rep(18, (n) =>
      path(
        `M${(n - 8.5) * 55} ${tier - 7}L${(n - 8.5) * 64} ${floor + 4}`,
        "none",
        "#805399",
        2,
      ),
    ) +
    rect(-460, tier - 15, 920, 42, indigo, 10, night, 4) +
    rect(-457, tier - 16, 914, 20, "#fca6b3", 10) +
    rep(37, (i) => bulb(-432 + i * 24, tier + 15, 3, colors[i % 2 ? 0 : 2])) +
    rect(
      -557,
      floor + 7,
      1114,
      stageLip - floor + 25,
      night,
      13,
      "#625392",
      5,
    ) +
    rect(-557, floor + 4, 1114, 7, "#ffc795", 3) +
    rep(
      11,
      (i) =>
        bulb(-526 + i * 18, stageLip - 6, 3.6, colors[i % 3]) +
        bulb(526 - i * 18, stageLip - 6, 3.6, colors[i % 3]),
    );
  art += group(0, 0, sx + " 1", background + base);
  // Speaker stacks.
  function speaker() {
    return (
      rect(-53, -209, 106, 213, night, 12, "#7273aa", 5) +
      rect(-45, -200, 90, 195, "#29284c", 8) +
      [-147, -58]
        .map(
          (y, i) =>
            dot(0, y, 42, night) +
            dot(0, y, 36, i ? "#6ad5db" : "#fa789b") +
            dot(0, y, 32, indigo) +
            dot(0, y, 25, night) +
            dot(0, y, 14, "#505185") +
            dot(-4, y - 5, 6, "#7774a2"),
        )
        .join("") +
      rep(4, (i) => dot(-18 + i * 12, -198, 3, colors[i]))
    );
  }
  art +=
    group(-488 * sx, floor, sx, speaker()) +
    group(488 * sx, floor, sx, speaker());
  const mic =
    path("M103 94H125M114 94V68L101 59", "none", night, 4) +
    path("M114 71V84", "none", "#b1b5ee", 1.8) +
    dot(101, 59, 6, night) +
    dot(100, 57, 3, "#939ccd");
  // Four bass players stand on their own riser. Use the Stage 3 rig unaltered.
  function instrument(i) {
    const finish = ["#f77394", "#60daba", "#ffc765", "#aa99fa"][i];
    const strings =
      path("M-73 -4H-5V4H-73Z", "#7773b0", night, 3) +
      path("M-69 -1H6M-69 2H6", "none", milk, 1) +
      path("M-72 -5L-90 -9Q-96 0 -87 5L-72 4Z", finish, night, 2.5) +
      rep(4, (n) => dot(-88 + n * 4, -6, 1.7, milk));
    const body =
      path(
        "M-23 -9Q-31 -20 -13 -15Q-5 -10 4 -17C35 -34 32 26 5 18Q-5 13 -12 16Q-32 21 -22 6Z",
        finish,
        night,
        3,
      ) +
      dot(1, 1, 10, milk, 12) +
      path("M-4 -5V6M7 -6V7", "none", night, 3);
    const guitar = group(
      45,
      68,
      1,
      body + strings + dot(12, 2, 5, night, 6) + dot(-34, 6, 6, night, 5),
      23,
    );
    return `<g class="bassGuitar">${i === 3 ? group(124, 0, "-1 1", guitar) : guitar}</g>`;
  }
  if (!cast.warmup)
    art += rep(4, (i) => {
      const x = (i - 1.5) * 202 * sx;
      const scale = Math.min(1.08 * size, 1.18 * sx);
      const label = "EADG"[i];
      const badge =
        rect(-22, -14, 44, 28, night, 13, "#86ddec", 2.4) +
        `<text text-anchor="middle" font-family="Be Vietnam Pro" font-size="21" font-weight="900" y="8" fill="${milk}">${label}</text>`;
      return (
        `<g class="bassSeat" data-string="${label}">` +
        dot(x, tier - 1, 67 * scale, "#9c597f", 10 * scale) +
        group(
          x - 62 * scale,
          tier - 94 * scale,
          scale,
          `<g class="performer bassSheep bassPlayer" data-string="${label}" data-bass="${i}" style="--delay:${-i * 0.13}s">${bassBody(i)}${instrument(i)}</g>`,
        ) +
        group(x, tier + 14, 1, `<g class="bassBadge">${badge}</g>`) +
        "</g>"
      );
    });
  // Every selected slot has a place, including matching picks from older songs.
  const count = cast.chosen.length;
  const positions = {
    2: [-193, 193],
    3: [-258, 0, 258],
    4: [-324, -147, 147, 324],
    5: [-345, -174, 0, 174, 345],
    6: [-372, -251, -130, 130, 251, 372],
  }[count];
  art += rep(count, (n) => {
    const i = cast.chosen[n],
      x = positions[n] * sx,
      center = x === 0;
    const dir = x > 0 ? -1 : 1;
    const scale =
      count === 6
        ? 1.015 * sx
        : Math.min(
            (count < 5 ? 1.36 : 1.27) * size,
            (count <= 3 ? 1.62 : 1.31) * sx,
          );
    // The inside pair stand just beyond the console on narrow stages.
    const insetPair =
      count % 2 === 0 && count >= 4 && Math.abs(positions[n]) < 150;
    const stepBack = insetPair ? (count === 6 ? 6 : 0) + (1 - sx) * 90 : 0;
    const y = floor - (center ? 29 : 8 + stepBack) * size;
    const anchor = x - dir * (center ? 65 : 60) * scale;
    return (
      dot(x, y - 1, 62 * scale, "#61468d", 10 * scale) +
      group(
        anchor,
        y - scale * 94,
        dir * scale + " " + scale,
        `<g class="performer chordSinger" data-sheep="${i}" data-slot="${n}" style="--delay:${-n * 0.133}s">${chordSheep(i, true)}</g>` +
          (center ? "" : mic),
      )
    );
  });
  const sparkle =
    path("M-10 0L-8 -21L8 -25V-6", "none", milk, 4) +
    dot(-14, 1, 6, milk, 4) +
    dot(4, -5, 6, milk, 4);
  art += rep(8, (n) =>
    group(
      (n - 3.5) * 105 * sx,
      tier - 117 * size - random() * 17,
      0.65 + random() * 0.25,
      '<g class="floatingNote" style="--delay:-' +
        n * 0.618 +
        's">' +
        sparkle +
        "</g>",
      n % 2 ? 16 : -16,
    ),
  );
  if (extra > 115) {
    art += group(
      0,
      (tier + beamY) / 2 - 30,
      0.82,
      star(-150, 0, 1, gold) +
        star(150, 0, 1, gold) +
        star(-175, 0, 0.54, gold) +
        star(175, 0, 0.54, gold) +
        rep(31, (n) => {
          const h = Math.min(115, extra * 0.15) * (0.18 + random() * 0.82);
          return (
            '<g class="equalizer" style="--delay:-' +
            random() +
            's">' +
            rect((n - 15) * 8 - 2.6, -h / 2, 5.2, h, colors[n % 5], 3) +
            "</g>"
          );
        }),
    );
  }

  // Player console, two hooves on either side of the record.
  art += group(
    0,
    deck,
    size,
    rect(-85, 3, 170, 32, night, 12, "#191837", 5) +
      rect(-84, 9, 168, 24, "#e6547d", 8) +
      path(
        "M-70 -21H70L87 9Q87 13 77 13H-77Q-87 13 -87 9Z",
        "#6c78ac",
        night,
        5,
      ) +
      dot(0, -3, 48, night, 14) +
      rep(2, (i) => group(i ? 56 : -56, 0, 1, dot(0, 0, 6, gold, 3))) +
      rep(21, (i) =>
        rect(-71 + i * 6.9, 18, 4, 9, i % 3 === 2 ? "#92f4ec" : milk, 2),
      ),
  );
  if (cast.venue) {
    art += group(0, 0, sx + " 1", velvetDrape(top + 28, floor + 6));
    art += backgroundFans(W, H, stageLip, sx);
  } else art += audience(W, H, stageLip, sx, cast.audience);
  art += group(0, 0, sx + " 1", roof) + marquee;
  art += rep(38, (n) =>
    group(
      (random() - 0.5) * W,
      0,
      1,
      '<g class="streamer" style="--drop:' +
        (0.25 + random() * 1.9) +
        "s;--wait:-" +
        random() * 1.6 +
        's">' +
        rect(-4, -8, 8, 16, colors[n % 5], 1) +
        "</g>",
    ),
  );
  return {
    art: `<svg class="festival" viewBox="${-W / 2} 0 ${W} ${H}" aria-hidden="true">${art}</svg>`,
    deck: (deck - 4) * unit,
    record: 74 * size * unit,
    lip: (stageLip - 6) * unit,
    stageCenter: ((top + floor + 50) * unit) / 2,
    warmCenter: ((top + 62 + tier) * unit) / 2,
    unit,
  };
}

function audience(W, H, lip, sx, ids) {
  const tones = ["#ffe48e", "#73ece4", "#ff8bae", "#96aeff"];
  const dark = "#12142e";
  const span = Math.min(W, 1560);
  const gap = H - lip;
  const split = Math.ceil(ids.length / 2);
  return rep(ids.length, (n) => {
    const i = ids[n],
      row = n >= split ? 1 : 0;
    const count = row ? ids.length - split : split;
    const x =
      (((n % split) - (count - 1) / 2 + (row ? 0.16 : -0.14)) * span) /
      (count + 0.1);
    const y = lip + gap * (row ? 0.588 : 0.342);
    const f = (row ? 1.65 : 1.19) * Math.sqrt(sx) * Math.sqrt(8 / count);
    const c = (
      row
        ? ["#726caf", "#564d90", "#524c8a"]
        : ["#bbb4e6", "#bda2d3", "#8899d0"]
    )[i % 3];
    const light = tones[i % 4],
      edge = row ? "#aca5e2" : "#ede1ff";
    const ear = i % 5 === 1 ? "#353851" : "#e48caf";
    const glow =
      path("M0 20V-51", "none", dark, 11) +
      path("M0 -10V-51", "none", light, 9) +
      path("M0 -13V-48", "none", milk, 4) +
      dot(0, 15, 10, dark, 12);
    const wool =
      dot(0, 0, 41, c, 34) +
      rep(10, (k) =>
        dot(
          35 * Math.cos((k * Math.PI) / 5),
          26 * Math.sin((k * Math.PI) / 5),
          12 + ((i + k) % 5),
          c,
        ),
      );
    const back =
      path(
        "M-12 -9Q-71 -26 -60 -6Q-55 3 -31 3M16 -10Q68 -25 60 -6Q54 3 30 2",
        ear,
        dark,
        2.2,
      ) +
      group(0, 67, 1.34, wool) +
      group(0, -2, 1, wool) +
      path("M-51 -11L-40 -8M50 -11L40 -8", "none", "#aa557d", 2) +
      path(
        "M-44 -17Q-42 -29 -31 -26Q-25 -41 -12 -36Q-1 -46 12 -37Q24 -41 31 -27Q43 -30 45 -17",
        "none",
        edge,
        3.9,
      ) +
      (i % 2 === 1
        ? group(
            0,
            22,
            1,
            rep(6, (k) => dot(-25 + 10 * k, -k * (k - 5) * 0.8, 7, c)),
          )
        : "");
    return group(
      x,
      y,
      f,
      `<g class="fan" data-sheep="${i}" style="--delay:${-n * 0.235}s">` +
        (n % 4 === 1
          ? ""
          : group(
              n % 2 ? -43 : 43,
              -13,
              0.88,
              `<g class="glowstick">${glow}</g>`,
              n % 2 ? -14 : 14,
            )) +
        back +
        "</g>",
    );
  });
}
function showConcert(
  sec,
  { title, cover, lines, buffer, form, cues, bassCues, remix, premiere },
) {
  const { duration, beat, bars, barSec, style, bpm } = form;
  const claps = audienceAudio();
  let encoreDuration = 3.02;
  let applauseSource;
  const cast = concertCast(s.picks);
  const artist = !spectator && !guestId && !demoConcert;
  cast.venue = artist || !!premiere || venue.joined();
  const toggleLabel = tr("Play or pause", "Phát hoặc tạm dừng");
  const time = (t) =>
    Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
  prepStage?.destroy();
  sec.className =
    "showtime" +
    (cast.venue ? " concertRoom" : "") +
    (artist ? " artistView" : "") +
    (premiere ? " openingNight" : "");
  sec.style.setProperty("--beat", beat + "s");
  sec.innerHTML = `<div class="scenery"></div>
   <button class="mixPick" aria-haspopup="dialog" title="${tr("Change arrangement", "Đổi bản phối")}">${icon("Shuffle")}<span>${style.name}</span>${icon("ChevronRight")}</button>
   <div class="turntable"><div class="hooves"></div><button type="button" class="disc" aria-label="${toggleLabel}">${cover}</button></div>
   <div id="lyric"></div>
   <div class="concertDock"><div class="transport">
   <button class="toggle" aria-label="${toggleLabel}">${icon("Play")}</button>
   <div class="timeline"><h2 id="track">${esc(title)}</h2>
   <div class="trackTime"><span id="elapsed">0:00</span><input id="seek" type="range" min="0" max="${duration}" step=".01" value="0" aria-label="${tr("Seek", "Tua nhạc")}"><span>${time(duration)}</span></div>
   </div>
   ${artist || spectator ? lineButton() : ""}
   <button type="button" class="round shareButton" aria-haspopup="dialog" title="${tr("Share", "Chia sẻ")}" aria-label="${tr("Share", "Chia sẻ")}">${icon("Share2")}</button>
   <button type="button" class="round downloadButton" aria-haspopup="dialog" title="${tr("Download", "Tải xuống")}" aria-label="${tr("Download", "Tải xuống")}">${icon("Download")}</button></div><div class="cheers" role="group" aria-label="${tr("Cheer for the band", "Cổ vũ ban nhạc")}"></div></div>`;
  if (cast.venue) attachAudience(sec);
  if (
    (artist || remix?.stamp) &&
    premiere &&
    (!remix || remix.stamp) &&
    !prefs.still
  ) {
    sec.insertAdjacentHTML(
      "beforeend",
      `<svg class="stageReveal" viewBox="-479 0 958 520" preserveAspectRatio="none" aria-hidden="true">${velvetDrape(0, 532)}</svg>`,
    );
  }
  installReactions(sec);
  const concert = concertMix(audio, master);
  const spotlight = installSpotlight(sec, form, artist || demoConcert, concert);
  const scenery = $(".scenery"),
    seek = $("#seek"),
    toggle = $(".toggle"),
    disc = $(".disc"),
    lyric = $("#lyric"),
    elapsed = $("#elapsed");
  let singers = [],
    bassPlayers = [],
    lastBass,
    line = -1,
    lastCue,
    frame,
    pos = premiere
      ? Math.max(0, Math.min(duration, (venue.now() - premiere) / 1000))
      : playhead >= duration
        ? 0
        : playhead,
    startAt,
    src,
    playing = false;
  let inserted = pos > 0 || remix;
  if (inserted) sec.classList.add("inserted");
  let priorSize = "";
  function draw() {
    // Let the night sky continue behind the progress bar, but keep the roof below it.
    const h = sec.clientHeight;
    const headroom = Math.max(
      0,
      $(".progress").getBoundingClientRect().bottom +
        8 -
        0.042 * h -
        Math.max(0, h - (sec.clientWidth * 740) / 720) * 0.18,
    );
    const sizeKey = [sec.clientWidth, h, headroom].join("/");
    if (!h || sizeKey === priorSize) return;
    priorSize = sizeKey;
    const { art, deck, lip, record, unit } = (artist ? artistArt : concertArt)(
      sec.clientWidth,
      sec.clientHeight,
      cast,
      headroom,
    );
    scenery.innerHTML = art;
    if (cast.venue && !artist) enableSingers(scenery);
    showNoteNames();
    sec.style.setProperty("--deck", deck + "px");
    sec.style.setProperty("--lip", lip + "px");
    sec.style.setProperty("--record", record + "px");
    sec.style.setProperty("--unit", unit + "px");
    singers = [...scenery.querySelectorAll(".chordSinger")];
    bassPlayers = [...scenery.querySelectorAll(".bassPlayer")];
    lastBass = null;
    if (!artist) bassPlayers.forEach((el) => poseSheep(el, 0, false));
    if (!cast.venue)
      for (const el of singers) {
        const set = (q, x, y, cy) => {
          const node = el.querySelector(q);
          node.setAttribute("rx", x);
          node.setAttribute("ry", y);
          node.setAttribute("cy", cy);
        };
        set(".vowel", 9, 7.6, 19);
        set(".tongue", 5, 2.25, 23.6);
      }
    lastCue = undefined;
    if (line >= 0) pose(null);
  }
  draw();
  const observer = new ResizeObserver(draw);
  observer.observe(sec);
  observer.observe($(".progress"));
  function pose(cue) {
    if (cue === lastCue) return;
    lastCue = cue;
    singers.forEach((el, n) =>
      el.classList.toggle(
        "singing",
        !!cue && (cue.answer || cue.chorus || cue.bar % singers.length === n),
      ),
    );
    sec.classList.toggle("chorus", !!cue?.chorus);
  }
  function poseBass(cue) {
    if (artist) {
      if (lastBass?.x !== cue?.x) {
        if (lastBass)
          bassPlayers[lastBass.x]?.classList.remove("playingString");
        if (cue) bassPlayers[cue.x]?.classList.add("playingString");
      }
      lastBass = cue;
      return;
    }
    if (lastBass && lastBass !== cue)
      poseSheep(bassPlayers[lastBass.x], 0, false);
    if (cue && (!prefs.still || cue !== lastBass)) {
      const phase = Math.max(0, Math.min(1, (pos - cue.at) / cue.len));
      const curve = cue.curve;
      const index = curve ? phase * (curve.length - 1) : 0;
      const start = Math.floor(index),
        f = index - start;
      const bend = curve
        ? (curve[start] * (1 - f) + curve[Math.ceil(index)] * f) / 100
        : 0;
      // Leave room for the overhead lamps on the compact concert stage.
      const move = prefs.still
        ? 0
        : (curve ? bend * 0.8 : 0.12) *
          Math.min(1, phase * 14, (1 - phase) * 10);
      poseSheep(bassPlayers[cue.x], move, true);
    }
    lastBass = cue;
  }
  let lastPaint = -Infinity;
  function update(stamp) {
    if (playing && stamp && stamp - lastPaint < 30) {
      frame = requestAnimationFrame(update);
      return;
    }
    lastPaint = stamp || -Infinity;
    if (playing)
      pos = Math.min(duration, Math.max(0, audio.currentTime - startAt));
    playhead = pos;
    seek.value = pos;
    if (elapsed.textContent !== time(pos)) elapsed.textContent = time(pos);
    seek.style.setProperty("--filled", (100 * pos) / duration + "%");
    const index = form.chordTrack
      ? Math.min(bars - 1, Math.floor(pos / barSec))
      : lyricIndex(form, pos);
    if (line !== index) {
      line = index;
      lyric.textContent = form.chordTrack
        ? tr("Instrumental", "Không lời") + " · " + form.chordTrack[index]
        : lines[index] || "";
    }
    const active = playing && audio.currentTime >= startAt;
    sec.classList.toggle("live", active);
    spotlight(pos, active, startAt);
    sec.classList.toggle("encore", active && pos > duration - encoreDuration);
    pose(
      active
        ? cues.find((c) => pos >= c.at - 0.03 && pos < c.at + c.len * 0.88)
        : null,
    );
    poseBass(
      active ? bassCues.find((c) => pos >= c.at && pos < c.at + c.len) : null,
    );
    if (pos >= duration && playing) return finish();
    if (playing) frame = requestAnimationFrame(update);
  }
  function finish() {
    if (!playing) return;
    pause();
    playhead = pos = duration;
    update();
    saveProgress();
    if (!demoConcert && !guestId) songFinished(sec);
  }
  function pause() {
    cancelAnimationFrame(frame);
    if (playing)
      playhead = pos = Math.min(
        duration,
        Math.max(0, audio.currentTime - startAt),
      );
    if (src) src.onended = null;
    src?.stop();
    src = null;
    applauseSource?.stop();
    applauseSource = null;
    playing = false;
    toggle.innerHTML = icon("Play");
    disc.classList.remove("playing");
    update();
    saveProgress();
  }
  function play() {
    sec.querySelector(".enableAudio")?.remove();
    countListen();
    audio.resume();
    if (pos >= duration - 0.01) pos = 0;
    const delay = inserted || prefs.still || premiere ? 0 : 1.04;
    if (!inserted) sec.classList.add("inserted");
    inserted = true;
    src = audio.createBufferSource();
    src.buffer = buffer;
    src.connect(concert.band);
    startAt = audio.currentTime + delay - pos;
    src.start(audio.currentTime + delay, pos);
    if (spectator) globalThis.farmUsage?.measure("showFan");
    const take = src;
    // Web Audio can finish while animation frames are suspended in a background tab.
    take.onended = () => {
      if (src === take) finish();
    };
    claps.then((clip) => {
      // A paused, replaced or scrubbed source must not start its own applause.
      if (!clip || src !== take || !playing) return;
      encoreDuration = clip.duration;
      const offset = startAt + duration - clip.duration;
      const at = Math.max(audio.currentTime, offset);
      if (at - offset >= clip.duration) return;
      applauseSource = audio.createBufferSource();
      applauseSource.buffer = clip;
      // Fade in smoothly even if seeking directly into the last few seconds.
      const fader = gain(audio, master, 0);
      fader.gain.setTargetAtTime(0.92, at, 0.014);
      applauseSource.connect(fader);
      applauseSource.start(at, at - offset);
    });
    playing = true;
    toggle.innerHTML = icon("Pause");
    disc.classList.add("playing");
    update();
  }
  stopConcert = () => {
    pause();
    observer.disconnect();
    concert.disconnect();
    cancelAnimationFrame(frame);
    closeStream();
    stopConcert = () => {};
  };
  toggle.onclick = disc.onclick = () => (playing ? pause() : play());
  seek.oninput = () => {
    const run = playing,
      value = +seek.value;
    pause();
    pos = value;
    if (run && value < duration) play();
    else {
      update();
      if (run && value >= duration && !guestId && !demoConcert)
        songFinished(sec);
    }
    saveProgress();
  };
  update();
  if (premiere) {
    if (audio.state === "running" && pos < duration) play();
    else if (pos < duration)
      offerAudioSync(sec, premiere, duration, (offset) => {
        pos = offset;
        play();
      });
    setTimeout(() => {
      sec.classList.remove("openingNight");
      sec.querySelector(".stageReveal")?.remove();
    }, 1050);
  } else if (
    (remix || !demoConcert) &&
    audio.state === "running" &&
    playhead === 0
  )
    play();
  sec.dataset.genre = style.id;
  refreshLineup();
  sec.dataset.mixed = String(venue.state?.mixed || 0);
  if (premiere && pos >= duration) queueMicrotask(() => songFinished(sec));
  if (guestId || spectator) {
    const guestLabel = $(".mixPick");
    guestLabel.outerHTML = `<span class="mixPick guestMix">${icon("Headphones")}${style.name}</span>`;
    return;
  }
  $(".mixPick").onclick = () => {
    const descriptions = tr(
      [
        "Nylon guitar · Waltz in 3/4",
        "Syncopated upstrokes",
        "Laid-back picking",
        "Bright strums on two and four",
        "Lingering strings · 3/4",
        "Clipped offbeats",
        "Swung eighths",
        "Low string double stops",
        "Gentle rolling chords",
        "Short syncopated chords",
      ],
      [
        "Guitar nylon · Valse 3/4",
        "Quạt lên đảo phách",
        "Gảy dây thong thả",
        "Quạt sáng ở phách 2 và 4",
        "Dây ngân dài · Nhịp 3/4",
        "Chặn dây ở phách nghịch",
        "Nốt móc đơn nhịp swing",
        "Gảy đôi dây trầm",
        "Rải hợp âm nhẹ",
        "Hợp âm ngắt đảo phách",
      ],
    );
    const original = automaticMix(s.picks);
    modal(
      tr("Music genre", "Thể loại nhạc"),
      "<p>" +
        guitarLabels(s.picks, s.guitarMode, true).join(" · ") +
        "<br>" +
        (songPlan?.phrase
          ? tr("Melody by OpenRouter", "Giai điệu từ OpenRouter")
          : tr("Local melody", "Giai điệu soạn trên máy")) +
        '</p><div class="mixMenu">' +
        styles
          .map((option, i) => {
            const tempo = composition(
              s.picks,
              option.id,
              songPlan?.bpm,
              lines.length,
              s.bass.length,
              s.loopBpm,
            ).bpm;
            return `<button data-id="${option.id}" aria-pressed="${option.id === style.id}"><span><b>${option.name}</b>${option === original ? " · " + tr("Original", "Bản gốc") : ""}<small>${descriptions[i]}</small></span><span>${tempo} BPM</span>${icon(option.id === style.id ? "Check" : "Play")}</button>`;
          })
          .join("") +
        "</div>",
    );
    dialog.querySelectorAll(".mixMenu button").forEach(
      (el) =>
        (el.onclick = async () => {
          dialog.close();
          if (el.dataset.id === style.id) {
            if (!playing) play();
            return;
          }
          const choice = el.dataset.id;
          globalThis.farmUsage?.feature("genre_" + choice);
          if (
            venue.joined() &&
            venue.state?.mixed &&
            venue.state.starts &&
            !demoConcert
          ) {
            const done = busySheep(
              tr("Changing the live mix…", "Đang đổi bản phối trực tiếp…"),
              250,
            );
            try {
              await hallCall("remix", {
                mixed: venue.state.mixed,
                mix: choice,
              });
              notifyHall();
            } catch (error) {
              if (error.message === "404") await playArrangement(choice);
              else
                toast(
                  tr(
                    "Couldn't change the live mix. Try again.",
                    "Chưa thể đổi bản phối. Hãy thử lại.",
                  ),
                );
            } finally {
              done();
            }
          } else await playArrangement(choice);
        }),
    );
  };
}
async function playArrangement(choice, at = 0) {
  const sec = $("section");
  if (!sec?.dataset.genre || screen !== 4 || sec.remixing) return;
  sec.remixing = true;
  const old = sec.dataset.genre;
  if (dialog.open && dialog.querySelector(".mixMenu")) dialog.close();
  stopConcert();
  const previous = mixChoice;
  const prevHead = playhead;
  mixChoice = choice;
  playhead = 0;
  sec.inert = true;
  try {
    await finalSong({ at, choice });
  } catch (error) {
    console.error(error);
    if (sec.isConnected && screen === 4) {
      mixChoice = previous;
      playhead = prevHead;
      saveProgress();
      await finalSong();
      toast(
        tr("Could not remix. Please retry.", "Chưa phối được. Hãy thử lại."),
      );
    }
  } finally {
    sec.inert = false;
    sec.remixing = false;
    if (sec.isConnected && old !== sec.dataset.genre) syncArrangement();
  }
}
function syncArrangement() {
  const info = venue.state;
  const sec = $("section");
  if (
    !venue.joined() ||
    info.intermission ||
    info.ended ||
    loadingSet ||
    !info.arrangement ||
    !info.starts ||
    screen !== 4 ||
    !sec?.querySelector(".mixPick:not(.roomBadge)") ||
    !sec.dataset.genre ||
    sec.remixing ||
    guestId ||
    demoConcert ||
    (spectator && !info.attending)
  )
    return;
  if (
    sec.dataset.genre === info.arrangement &&
    +sec.dataset.mixed === info.mixed
  )
    return;
  if (spectator) guestMix = info.mixed;
  return playArrangement(info.arrangement, info.starts);
}

// This real audience is part of the live concert only. Keep it out of both WAVs.
// Preload once, without blocking music on a slow network.
let audienceClip;
function audienceAudio() {
  return (audienceClip ??= fetch(farmHost.asset("applause.mp3"), {
    signal: AbortSignal.timeout(12000),
  })
    .then((r) => {
      if (!r.ok) throw Error("Audience recording unavailable");
      return r.arrayBuffer();
    })
    .then((bytes) => audio.decodeAudioData(bytes))
    .catch(() => {
      audienceClip = null;
      return null;
    }));
}
