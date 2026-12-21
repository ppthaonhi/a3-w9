// View from the musicians' side. Seat colours match the reverse angle on a listener's screen.
const audienceFleece = [
  "#fff8da",
  "#f9bed0",
  "#bfe9f6",
  "#d1c4ff",
  "#ffe380",
  "#9adad6",
];
const showColors = [
  "#f95a80",
  "#7ceada",
  "#ffbc54",
  "#73cbff",
  "#bf95ff",
  "#ff8860",
];
const fanColor = (id, accent) => showColors[accent] || showColors[id % 4];
// Use the same cut and trim on the truck, the field and both concert views.
function guestClothes(outfit, c, back = false) {
  const seam = "#263855";
  const badge = back
    ? ""
    : path("M0 75C-11 68 -10 63 -5 63Q-2 63 0 66Q5 60 8 65Q5 71 0 75", milk);
  if (outfit === 1)
    return (
      path(
        "M-21 51L-38 60L-32 73L-26 70L-26 87Q0 94 26 87L26 70L32 73L38 60L21 51Z",
        c,
        seam,
        2,
      ) +
      path("M-25 80Q0 85 25 80", "none", milk, 4) +
      badge
    );
  if (outfit === 2)
    return (
      path(
        "M-18 53V72L-29 68L-23 91Q0 97 23 91L29 68L18 72V53H9V66H-9V53Z",
        c,
        seam,
        2,
      ) +
      dot(-14, 70, 3, milk) +
      dot(14, 70, 3, milk) +
      path("M-10 76H10V83Q0 91 -10 83Z", "none", seam, 1.8)
    );
  if (outfit === 3)
    return (
      path("M-23 51L-35 85Q-10 94 0 86Q14 96 35 85L23 51Z", c, seam, 2) +
      path("M-29 81Q-12 87 0 80Q12 87 29 81", "none", milk, 3) +
      path("M0 60L3 67L11 67L5 73L7 80L0 76L-7 80L-5 73L-3 67Z", milk)
    );
  return (
    path("M13 61L23 82L31 78L21 59Z", c, seam, 2) +
    path("M-28 49Q0 68 29 48L24 60Q0 77 -26 60Z", c, seam, 2)
  );
}
function facingFan(i, accent, fleece, outfit, walking = false) {
  const fur = audienceFleece[fleece ?? i % 6],
    color = fanColor(i, accent);
  const wand = group(
    46,
    67,
    1,
    `<g class="glowstick">${path("M0 2V-36", "none", ink, 10) + path("M0 -6V-35", "none", color, 7) + path("M1 -9V-32", "none", milk, 2.5) + dot(0, 1, 7, ink)}</g>`,
    20,
  );
  return svg(
    136,
    114,
    group(
      68,
      0,
      1,
      dot(0, 107, 40, "#13123f77", 6) +
        '<g class="leftHoof">' +
        path("M-21 76v27h9l5-28", ink) +
        '</g><g class="rightHoof">' +
        path("M22 76v27h-9l-5-28", ink) +
        "</g>" +
        dot(0, 69, 36, fur, 29) +
        rep(9, (j) =>
          dot(32 * Math.cos(j * 0.698), 69 + 19 * Math.sin(j * 0.698), 11, fur),
        ) +
        guestClothes(outfit, color) +
        group(
          walking ? 7 : 0,
          38,
          1.03,
          sheepHead(i, false, fur),
          walking ? 5 : i % 2 ? 6 : -6,
        ) +
        path("M-32 31Q-31 4 0 4T32 31", "none", ink, 7) +
        path("M-32 31Q-31 4 0 4T32 31", "none", color, 4) +
        rep(
          2,
          (j) =>
            dot(j ? 32 : -32, 38, 8, ink, 12) +
            dot(j ? 33 : -33, 37, 6, color, 9),
        ) +
        (walking ? "" : group(0, 0, i % 2 ? "1 1" : "-1 1", wand)),
    ),
    'aria-hidden="true"',
  );
}
function artistArt(width, height, cast) {
  const unit = height / 800,
    W = width / unit,
    side = W / 2,
    scale = Math.min(1.09, W / 1260);
  const dark = "#1a193f",
    light = "#fff4af",
    colors = [light, "#a6faff", "#ff8aa6", "#ae9dff", "#9dffda"];
  const lamp = (x, y, r, c) =>
    dot(x, y, r * 3.3, "url(#lightBloom)") +
    dot(x, y, r, c) +
    dot(x, y, r * 0.48, milk);
  const rect = (x, y, w, h, c, r = 0) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`;
  const spark = path("M0 -10Q1 -1 9 0Q1 1 0 10Q-1 1 -9 0Q-1 -1 0 -10", milk);
  let seed = 412;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const sides = (fn) => group(0, 0, 1, fn(1)) + group(0, 0, "-1 1", fn(-1));
  let art = `<defs>
    <linearGradient id="houseSky" x2="0" y2="1"><stop stop-color="#111335"/><stop offset=".42" stop-color="#353576"/><stop offset=".86" stop-color="#c674a7"/><stop offset="1" stop-color="#ffad8e"/></linearGradient>
    <linearGradient id="houseSeats" x2="0" y2="1"><stop stop-color="#423673"/><stop offset="1" stop-color="#222452"/></linearGradient>
    <linearGradient id="stageFloor" x2="0" y2="1"><stop stop-color="#ffaaa9"/><stop offset=".27" stop-color="#bf78a6"/><stop offset=".7" stop-color="#614d98"/><stop offset="1" stop-color="#272450"/></linearGradient>
    <radialGradient id="lightBloom"><stop stop-color="#fff2bd" stop-opacity=".84"/><stop offset="1" stop-color="#fff2bd" stop-opacity="0"/></radialGradient>
    <linearGradient id="redWing"><stop stop-color="#771841"/><stop offset=".4" stop-color="#df385b"/><stop offset=".7" stop-color="#bc2d63"/><stop offset="1" stop-color="#641947"/></linearGradient>
    ${rep(
      6,
      (i) =>
        `<g id="crowd${i}">${
          dot(0, 29, 36, audienceFleece[i], 25) +
          group(0, 0, 1, sheepHead(i, false, audienceFleece[i])) +
          group(
            32,
            27,
            1,
            path("M0 0V-37", "none", colors[i % 5], 6) +
              dot(0, -35, 4, milk) +
              dot(0, 0, 6, dark),
            i % 2 ? 18 : -14,
          )
        }</g>`,
    )}
  </defs>`;
  art +=
    rect(-side, 0, W, 285, "url(#houseSky)") +
    rep(105, () =>
      group(
        (rnd() - 0.5) * W,
        rnd() * 213,
        rnd() * 0.47 + 0.14,
        rnd() < 0.25 ? spark : dot(0, 0, 3, milk),
      ),
    ) +
    group(
      -W * 0.302,
      147,
      0.91,
      dot(0, 0, 79, "url(#lightBloom)") +
        path("M-3 -31A32 32 0 1 0 31 5Q-9 11 -3 -31", light) +
        group(10, -15, 0.85, spark),
    );
  // Meadow silhouettes and a lit barn in the distance.
  art += sides(
    (d) =>
      path(
        `M0 216Q${side * 0.6} ${d > 0 ? 72 : 124} ${side} 188V262H0Z`,
        "#544588",
      ) +
      path(`M-2 230Q${side * 0.55} 153 ${side} 213V268H-2Z`, "#2c2b61") +
      rep(12, (i) =>
        group(
          ((i + 0.1) * side) / 12,
          220 + 12 * rnd(),
          0.27 + 0.31 * rnd(),
          path(
            "M-25 0L-9 -26L-21 -25L-9 -54L-15 -52L0 -86L18 -52L9 -54L22 -25L10 -26L27 0Z",
            "#282958",
          ),
        ),
      ),
  );
  art += group(
    0.307 * W,
    184,
    0.85,
    rect(-36, -9, 77, 49, "#9b4972") +
      path("M-48 -10L-29 -37L0 -52L28 -36L49 -10Z", "#282651") +
      rect(-15, 2, 31, 36, light) +
      rect(-8, -26, 16, 12, light) +
      path("M0 0V37M-14 3L14 37M14 3L-14 37", "none", "#964569", 3),
  );
  // String lights sag towards the centre, with the progress rail clear above.
  art += sides(
    () =>
      path(`M0 147Q${side * 0.59} 153 ${side} 31`, "none", dark, 4) +
      rep(19, (i) => {
        let x = (i + 0.4) / 19;
        let y = 147 + 12 * x - 128 * x * x;
        return group(
          side * (1.18 * x - 0.18 * x * x),
          y,
          1,
          path("M0 0v9", "none", dark, 3) + lamp(0, 13, 5.4, colors[i % 5]),
        );
      }),
  );
  art +=
    rect(-side, 228, W, 260, "url(#houseSeats)") +
    path(`M${-side} 246Q0 173 ${side} 246V280H${-side}Z`, "#494180");
  // Re-use six drawings across the stands. Only the actual front row has player labels.
  for (let r = 0; r < 4; r++) {
    const size = [0.39, 0.53, 0.65, 0.81][r] * Math.min(1, scale + 0.2);
    const count = Math.ceil(W / (89 * size));
    art += `<g opacity="${[0.49, 0.71, 0.86, 1][r]}" class="crowdTier row${r}">${rep(
      count,
      (i) => {
        let x = ((i + 0.49 + (rnd() - 0.5) * 0.32) * W) / count - side;
        let y = [224, 254, 296, 355][r] + 33 * (x / side) ** 2 + rnd() * 9;
        return group(
          x,
          y,
          size,
          `<use href="#crowd${Math.floor(rnd() * 6)}"/>`,
          rnd() * 18 - 9,
        );
      },
    )}</g>`;
  }
  art += sides(
    () =>
      group(
        side,
        0,
        1,
        rep(3, (i) =>
          path(
            `M${-134 + i * 37} 0Q${-127 + i * 32} 185 ${-38 + i * 19} 306L${-75 + i * 31} 525H12V0Z`,
            "url(#redWing)",
          ),
        ) +
          path("M-48 302Q-29 322 2 313", "none", "#ffcd76", 11) +
          path("M-30 316q-13 22 -10 38", "none", "#ffda76", 4) +
          dot(-40, 358, 7, light, 13),
      ) +
      path(
        `M${side - 72} 52L${side - 48} 72L${side * 0.31} 443L${-side * 0.28} 443Z`,
        "#fbdfff18",
      ),
  );
  // The floor widens toward the camera. A rail lined with footlights separates the pit.
  const rim = `M${-side} 474Q0 384 ${side} 474`;
  art +=
    path(rim + "V810H" + -side + "Z", "url(#stageFloor)", dark, 9) +
    rep(23, (i) => {
      let a = (i - 11) / 9;
      return path(
        `M${a * side} ${430 + 45 * a * a}L${a * side * 1.9} 800`,
        "none",
        "#512d7066",
        2.4,
      );
    }) +
    rep(4, (i) =>
      path(
        `M${-side} ${526 + 83 * i}Q0 ${452 + 85 * i} ${side} ${526 + 83 * i}`,
        "none",
        "#f6c3d63b",
        2,
      ),
    ) +
    path(rim, "none", "#36294e", 19) +
    rep(41, (i) => {
      let a = (i - 20) / 20;
      return lamp(side * a, 429 + 45 * a * a, 4.1, i % 2 ? light : "#fff6ec");
    });
  // Musicians are seen from the wings and behind. Keep the actual coats and hats.
  function back(i, bass) {
    const coat = bass ? null : coatFor(i),
      fur = coat?.wool || milk;
    const lobes = (x, y, w, h, r) =>
      dot(x, y, w, fur, h) +
      rep(12, (j) =>
        dot(
          x + w * Math.cos((j * Math.PI) / 6),
          y + h * Math.sin((j * Math.PI) / 6),
          r,
          fur,
        ),
      );
    return (
      path("M-25 -30L-22 0H-13L-11 -32M24 -30L22 0H13L11 -32", dark) +
      path(
        "M-20 -72Q-64 -95 -47 -72Q-40 -65 -28 -66M20 -72Q64 -95 47 -72Q40 -65 28 -66",
        "#f8a0ac",
        dark,
        2,
      ) +
      lobes(0, -77, 27, 18, 10) +
      lobes(0, -39, 34, 24, 11) +
      path(
        "M-26 -65q4 7 12 6q4 6 10 3Q2 -50 12 -56Q20 -54 26 -65",
        "none",
        "#6761a335",
        3,
      ) +
      dot(0, -31, 12, "#42387533", 11) +
      dot(0, -35, 11, fur) +
      path("M-7 -40q1 -4 7 -4", "none", "#ffffff9c", 2) +
      (bass
        ? group(0, -79, 1.15, stringBand(i))
        : group(-54, -85, 0.78, coat.mark()) +
          group(-78, -109, 1, accessory(i)))
    );
  }
  const N = cast.chosen.length;
  cast.chosen.forEach((i, n) => {
    const off = n - (N - 1) / 2,
      k = Math.min(scale * 1.16, (W * 0.43) / (N * 103)),
      x = (off * W * 0.433) / N,
      y = 549 + Math.abs(off) * 6;
    const dir = x < 0 ? -1 : 1;
    art += group(
      x,
      y,
      k,
      dot(0, 0, 60, "#44307166", 11) +
        group(
          52 * dir,
          -6,
          1,
          path("M0 0V-76", "none", dark, 4) +
            dot(0, 0, 14, dark, 4) +
            group(
              -3 * dir,
              -79,
              1,
              rect(-13, -5, 28, 10, dark, 5) +
                dot(-11 * dir, 0, 8, dark) +
                dot(-12 * dir, -3, 3, "#adb9e5"),
              -15 * dir,
            ),
        ) +
        `<g class="performer chordSinger" data-sheep="${i}" data-slot="${n}" data-coat="${coatFor(i).id}" style="--delay:${-n * 0.125}s">${back(i, false)}<g class="sungNote">${group(30, -124, 0.86, path("M0 0V-21L14 -26V-20L4 -16V1Z", light) + dot(-5, 0, 8, light, 5), 9)}</g></g>`,
    );
  });
  const finishes = ["#ff6d9b", "#72eabc", "#ffc66e", "#baa5ff"];
  for (let i = 0; i < 4; i++) {
    const dir = i < 2 ? -1 : 1,
      edge = i === 0 || i === 3,
      x = (edge ? 0.399 : 0.27) * W * dir,
      y = edge ? 594 : 575,
      k = Math.min(1.32, scale * 1.16),
      label = "EADG"[i],
      c = finishes[i];
    const bass = group(
      0,
      0,
      dir + " 1",
      group(
        28,
        -43,
        1,
        path("M0 -5L68 -5V4H0Z", "#49447f", dark, 3) +
          path("M67 -8L88 -10L90 5L67 5Z", c, dark, 2) +
          path("M10 -2H82M10 1H82", "none", milk, 1.3) +
          dot(0, 0, 22, c, 24),
        // Lift the outside necks so they clear the screen, even while swaying.
        edge ? -56 : -25,
      ) +
        back(i, true) +
        path("M-28 -61L29 -24", "none", dark, 8) +
        path("M-28 -61L29 -24", "none", c, 3),
    );
    art += group(
      x,
      y,
      k,
      dot(0, 0, 57, "#38265166", 10) +
        `<g class="bassSeat" data-string="${label}"><g class="performer bassPlayer" data-bass="${i}" style="--delay:${-i * 0.11}s">${bass}</g><g class="bassBadge">${rect(-15, 6, 30, 21, dark, 9)}<text y="23" text-anchor="middle" font-family="Be Vietnam Pro" font-weight="900" fill="${milk}">${label}</text></g></g>`,
    );
  }
  const deck = 594;
  art += group(
    0,
    deck,
    scale,
    rect(-82, -17, 164, 45, dark, 9) +
      path("M-83 6L-67 -31H67L83 6Z", "#6581b8", dark, 5) +
      rect(-75, 9, 150, 13, "#eb6b96", 4) +
      dot(-58, -8, 6, light) +
      dot(58, -8, 6, milk),
  );
  art += sides(() =>
    group(
      side * 0.86,
      658,
      scale,
      path("M-70 -27H53L76 15V34H-68Z", "#1b2148", "#151634", 5) +
        path("M-49 -18H40L51 0H-49Z", "#363562") +
        rep(3, (i) => dot(-53 + i * 12, 16, 3.3, colors[i])),
    ),
  );
  return {
    art: `<svg class="festival" viewBox="${-side} 0 ${W} 800" aria-hidden="true">${art}</svg>`,
    unit,
    deck: (deck - 11) * unit,
    lip: 650 * unit,
    record: 75 * unit * scale,
  };
}
