// Stage 2 — the hayloft. Separate layers keep the little windows, sheep
// and instruments in proportion as the farm changes from wide to portrait.
function barnBoards() {
  const blue = "#579bb0",
    shadow = "#357890";
  const beam = (d, w) =>
    path(d, "none", shadow, w + 7) + path(d, "none", blue, w);
  const wall = rep(16, (j) =>
    group(
      j * 90,
      0,
      1,
      path(
        "M0 0h90v590H0Z",
        ["#b3e0e6", "#bce5e9", "#c2e7e9", "#b7e1e6"][j % 4],
      ) +
        path("M0 0V589", "none", "#8dc7d5", 2) +
        path("M3 0V589", "none", "#d2f1ef", 2) +
        rep(3, (k) =>
          group(
            13 + ((j * 29 + k * 23) % 61),
            23 + ((89 * j + k * 181) % 490),
            1,
            path("M0 0q3 19 0 49M6 10v17", "none", "#9accd377", 2),
          ),
        ) +
        dot(11, 544, 3, "#7ab1bf") +
        dot(79, 544, 3, "#7ab1bf"),
    ),
  );
  const floor =
    path("M0 565H1440V840H0Z", "#87c3c5") +
    rep(5, (k) =>
      group(
        0,
        566 + [0, 34, 77, 131, 202][k],
        1,
        path(
          "M0 0H1440V80H0Z",
          ["#74aeb9", "#89c2c6", "#9cced0", "#acd8d4", "#b2dcdb"][k],
        ) +
          path(
            "M0 0H1440M" + (55 + ((k * 207) % 391)) + " 0v82m655 0V0",
            "none",
            "#5c9eae",
            3,
          ) +
          rep(8, (j) =>
            group(
              15 + j * 205 + (k % 2) * 60,
              18 + ((j * 9) % 14),
              1,
              path("M0 0q40 -6 99 -3M36 5h22", "none", "#e1f8ea59", 3),
            ),
          ),
      ),
    );
  const side =
    beam("M38 -18V560M-16 111L217 -19", 37) +
    path("M23 39V495M62 76L184 -2", "none", "#8bc5ce", 5) +
    rep(5, (j) => dot(39, 62 + 112 * j, 5, "#3b7b92")) +
    path("M63 562V373L128 562Z", "#75b6c659");
  return svg(
    1440,
    840,
    wall +
      floor +
      beam("M-10 553H1450", 31) +
      path("M0 537H1440", "none", "#8bc8d5", 7) +
      beam("M-20 2H1460", 23) +
      side +
      group(1440, 0, "-1 1", side),
    'class="barnBoards" preserveAspectRatio="none"',
  );
}
function barnWindow(right) {
  const view =
    path("M21 21H229V201H21Z", "#fff6c7") +
    path("M21 21H229V118H21Z", "#a5def1") +
    (right ? group(46, 48, 0.32, cloud) : dot(72, 66, 23, "#fff7b2")) +
    group(134, 44, 0.45, cloud) +
    group(34, 88, 0.31, cloud) +
    path("M21 157Q80 110 127 122T229 88V201H21Z", "#7ccba7") +
    path("M21 162Q118 122 229 162V201H21Z", "#c3df97") +
    group(169, 183, 0.54, tree(0, 0, 0.95, "#57ae80")) +
    group(59, 169, 0.42, tree(0, 0, 0.96, "#83c985")) +
    path("M21 189Q107 158 229 164V205H21Z", "#69bd90") +
    path(
      "M23 191L228 180M41 177V202M104 175V202M170 169V202M215 167V202",
      "none",
      milk,
      5,
    );
  const frame =
    path("M11 14H239V213H11Z", "#4c91a5", "#3b728b", 5) +
    (right ? group(250, 0, "-1 1", view) : view) +
    path("M22 24H228V201H22ZM125 22V203M23 109H226", "none", milk, 11) +
    path("M0 208H250V225H0Z", milk, "#5493a8", 4) +
    path("M7 228H244", "none", "#427d9555", 7);
  const pot =
    dot(0, -21, 23, "#408b76", 10) +
    rep(4, (j) =>
      group(
        0,
        -20,
        1,
        dot(0, -20, 9, ["#3e996d", "#71c990", "#529971", "#71c990"][j], 21),
        j * 38 - 58,
      ),
    ) +
    path("M-22 -29H23L17 1H-16Z", "#e87786") +
    path("M-24 -27H24", "none", "#bc5169", 9) +
    dot(0, -11, 4, milk);
  return svg(
    270,
    246,
    group(10, 5, 1, frame + group(right ? 194 : 62, 206, 1, pot)),
  );
}
function loftFlags() {
  return svg(
    450,
    148,
    path("M-14 11Q207 189 460 3", "none", "#31576f", 4) +
      rep(7, (i) => {
        const t = (i + 0.52) / 7;
        return group(
          -14 + 442 * t + 32 * t * t,
          11 + 356 * t - 364 * t * t,
          1,
          path(
            "M-22 -1H22L3 43Z",
            [red, leafYellow, milk, "#73c494", "#ec6a83", milk, leafYellow][i],
          ) + path("M-17 2H17", "none", "#31576f44", 3),
          (Math.atan((356 - 728 * t) / (442 + 64 * t)) * 180) / Math.PI,
        );
      }),
    'preserveAspectRatio="none"',
  );
}
function hayBundle() {
  return (
    path("M4 6L34 -13L164 -10L139 6Z", "#fcf1ab") +
    path("M137 5L164 -10L166 61L137 80Z", "#e5bb57") +
    path("M4 5Q-4 43 1 78L136 81L139 4Z", "#f6d778") +
    rep(40, (k) =>
      group(
        6 + ((k * 41) % 119),
        11 + ((k * 39) % 65),
        1,
        path("M0 0l13 -2", "none", k % 2 ? "#ffef9d" : "#ddbb56", 2),
        (k % 5) * 4 - 6,
      ),
    ) +
    path("M27 78L30 4L51 -12M107 81L108 6L128 -10", "none", "#86a96f", 7)
  );
}
function barnProps() {
  const hay = hayBundle();
  const guitar =
    path(
      "M-15 -113Q-52 -112 -41 -76Q-34 -61 -52 -45C-80 8 -16 20 14 13C56 6 65 -31 42 -53Q30 -62 35 -81Q46 -111 13 -114Z",
      red,
      milk,
      6,
    ) +
    dot(-3, -63, 19, ink) +
    dot(-3, -63, 14, "#2f495c") +
    path("M-11 -88V-200H5V-88Z", ink) +
    path("M-14 -191L-16 -221L8 -224L10 -191Z", "#356385") +
    path("M-24 -28H17", "none", ink, 8) +
    rep(
      3,
      (k) =>
        path("M" + (k * 5 - 8) + " -30V-198", "none", milk, 1.5) +
        dot(-16, -215 + k * 8, 4, milk) +
        dot(10, -215 + k * 8, 4, milk),
    );
  const crate =
    path("M0 0H165V128H0Z", "#cb526b") +
    rep(6, (j) =>
      path("M" + (3 + 27 * j) + " 3h24v122H" + (3 + 27 * j) + "Z", red),
    ) +
    path("M4 4H162V124H4ZM4 6L161 123M161 5L4 124", "none", milk, 10);
  return `<div class="barnProps leftProps">${svg(350, 270, dot(123, 244, 201, "#35748950", 18) + group(18, 82, 1.05, hay, -4) + group(-30, 158, 1.2, hay) + group(161, 176, 0.89, hay, 3))}</div>
   <div class="barnProps rightProps">${svg(350, 270, dot(238, 244, 196, "#35748955", 18) + group(173, 108, 1, crate) + group(33, 170, 0.92, hay, -3) + group(161, 223, 0.97, guitar, 16))}</div>`;
}
function insideBarn() {
  return `<div class="loft" aria-hidden="true">${barnBoards()}<div class="farmLight"></div>
   <div class="loftWindow">${barnWindow(false)}</div><div class="loftWindow right">${barnWindow(true)}</div>
   <div class="flags">${loftFlags()}</div><div class="flags right">${loftFlags()}</div>${barnProps()}</div>`;
}
function notebookDrawing() {
  const page =
    path("M0 14Q30 -3 82 6V88Q44 81 0 96Z", milk, "#386880", 4) +
    path(
      "M15 30Q35 22 64 24M15 43Q40 35 68 37M15 56Q36 50 53 51M15 69L38 64",
      "none",
      "#87bbca",
      4,
    );
  const pencil =
    path("M-8 0H8V88L0 107L-8 88Z", red, ink, 3) +
    path("M-7 88H7L0 105Z", milk) +
    path("M0 103V99M-8 14H8", "none", ink, 4);
  const note = dot(0, 0, 9, red, 7) + path("M8 0V-32L24 -23", "none", red, 6);
  return svg(
    260,
    132,
    group(
      119,
      15,
      1,
      path("M-93 10H93V104H-93Z", "#77b8c9", ink, 4) +
        group(0, 1, "-1 1", page) +
        page,
      -4,
    ) +
      group(216, 10, 1, pencil, 31) +
      group(23, 56, 0.91, note, -17) +
      group(166, 28, 0.75, note, 8) +
      path(
        "M55 5L66 22M84 4L80 16M224 91L239 85M216 103L240 109",
        "none",
        "#e97380",
        5,
      ),
  );
}

function thinkingFlock() {
  const groupSize = s.picks.length;
  const depth = [0, -22, -21, 0];
  const rug =
    dot(300, 177, 256, "#34738e44", 40) +
    dot(300, 173, 249, "#c6526c", 39) +
    dot(300, 172, 240, milk, 36) +
    dot(300, 172, 227, "#ed8590", 33) +
    rep(27, (j) =>
      group(
        99 + ((j * 85) % 398),
        155 + (j % 4) * 11,
        1,
        path("M0 0h12", "none", "#faacaa", 2.5),
      ),
    );
  // The same coats and accessories as the chosen players, facing inwards,
  // with folded front legs and their hooves resting on the rug.
  function seated(x, y, i, flip, k) {
    const coat = coatFor(i);
    const front =
      dot(27, 73, 16, coat.wool, 11) +
      path("M17 73Q24 82 41 75L45 84Q26 91 15 83Z", coat.wool) +
      path("M35 77q13 -8 15 5l-2 6h-14ZM68 69l13 3q8 -4 9 9l-4 4h-19Z", ink) +
      path("M58 63q10 14 16 8l-4 14Q51 88 45 76", coat.wool);
    const wool =
      dot(52, 53, 43, coat.wool, 30) +
      dot(12, 66, 10, coat.wool) +
      rep(11, (j) =>
        dot(
          51 + 34 * Math.cos(j * 0.57),
          51 + 23 * Math.sin(j * 0.57),
          12 + (j % 3),
          coat.wool,
        ),
      ) +
      coat.mark();
    const head = `<g class="thinker" style="--delay:${-k * 1.45}s">${group(79, 40, 1, sheepHead(i, false, coat.wool), -4)}${accessory(i)}</g>`;
    return group(
      x,
      y,
      1,
      dot(1, 87, 48, "#9d4d684a", 9) +
        group(flip ? 60 : -60, 0, flip ? "-1 1" : 1, wool + front + head),
    );
  }
  const positions =
    groupSize === 2
      ? [198, 402]
      : groupSize === 3
        ? [145, 300, 455]
        : groupSize === 4
          ? [106, 227, 374, 495]
          : Array.from(s.picks, (_, i) => 80 + (440 * i) / (groupSize - 1));
  const pairs = s.picks.map((v, k) => ({
    i: v.x,
    x: positions[k],
    k,
    offset: groupSize === 4 ? depth[k] : groupSize === 3 && k === 1 ? -24 : 0,
  }));
  const sheepArt = pairs
    .sort((a, b) => a.offset - b.offset)
    .map(({ i, k, x, offset }) => seated(x, 87 + offset, i, x > 300, k))
    .join("");
  const sketches = group(
    263,
    169,
    0.99,
    path("M0 0H68L83 22H-10Z", milk) +
      path("M4 6H37M7 12H49M53 5L77 17", "none", "#5f9ebb", 2) +
      path("M62 5L101 13", "none", ink, 7) +
      path("M67 6L97 12", "none", red, 6),
    -4,
  );
  function bubble(x, y, first, second, side) {
    const body = path(
      "M-72 0C-72 -15 -59 -22 -43 -21Q-30 -36 -11 -27Q8 -38 24 -25Q47 -30 53 -18Q74 -18 74 0Q74 16 57 19Q44 30 26 23Q4 36 -15 24Q-45 32 -54 20Q-73 17 -72 0Z",
      milk,
      "#3a6478",
      3,
    );
    const line = (val, cl) =>
      `<text class="${cl}" font-family="Be Vietnam Pro,sans-serif" text-anchor="middle" y="7" fill="#244966" font-weight="700" font-size="19">${esc(val)}</text>`;
    return group(
      x,
      y,
      1,
      body +
        line(first, "ideaA") +
        line(second, "ideaB") +
        dot(side * 17, 38, 6, "#3a6478") +
        dot(side * 17, 38, 4.3, milk) +
        dot(side * 25, 49, 3.4, milk),
    );
  }
  const phrase = s.notes[0]?.text.trim().split(/\s+/).slice(0, 2).join(" ");
  const idea = phrase
    ? (phrase.length > 10 ? phrase.split(" ")[0].slice(0, 8) : phrase) + "…"
    : tr("A verse?", "Gieo vần?");
  const thought =
    bubble(104, 37, idea, tr("La la…", "La la…"), 1) +
    bubble(496, 37, tr("Hmm…", "Ừm…"), tr("Aha!", "Ra rồi!"), -1);
  return `<div class="circleTime" aria-hidden="true">${svg(600, 225, rug + sheepArt + sketches + thought)}</div>`;
}

// The fence runs behind the band. The pasture extends under both rows on phones.
function bassMeadow() {
  const backdrop =
    path("M0 97Q134 51 378 124T828 123Q1230 36 1440 85V256H0Z", "#b4d8cd") +
    path("M0 113Q147 55 448 155T898 133Q1231 77 1440 129V256H0Z", "#87c0a3") +
    group(5, 13, 0.53, barn) +
    group(690, 47, 0.51, mill) +
    tree(23, 210, 1.1, "#89c994") +
    tree(185, 204, 0.8, leafYellow) +
    tree(265, 206, 0.48, pine) +
    tree(1204, 211, 0.6, leafYellow) +
    tree(1407, 201, 1.31, "#89ca9e") +
    path("M0 190Q390 154 730 197T1440 171V263H0Z", "#add77f") +
    path("M0 220Q487 188 772 215T1440 196V260H0Z", "#8bc795") +
    path(
      "M0 204Q639 179 1440 209M0 228Q636 206 1440 233",
      "none",
      "#fff2d4",
      11,
    ) +
    rep(16, (j) =>
      group(
        j * 97,
        201 - 12 * Math.sin((j / 15) * Math.PI),
        0.92,
        path("M-11 52V-19L-1 -29L10 -19V52Z", "#d2e6ce") +
          path("M-6 51V-21L-1 -29L10 -19V52Z", milk) +
          dot(0, 3, 2.6, "#519183") +
          dot(0, 29, 2.6, "#519183"),
        j % 2 ? -4 : 3,
      ),
    ) +
    path("M0 235Q165 256 401 230T918 238T1440 235V266H0Z", "#99d591");
  const grass = rep(143, (i) =>
    group(
      7 + ((i * 349 + i * i * 13) % 1440),
      9 + ((i * 37 + i * i * 7) % 596),
      0.5 + (i % 4) * 0.18,
      path(
        "M-9 -5l8 3 2 -9 3 8 9 -4 -7 8H-5Z",
        i % 4 ? "#4aa97b77" : "#fcf7b8a1",
      ),
    ),
  );
  const flowers = rep(50, (i) =>
    group(
      i % 2 ? 65 + ((i * 53) % 610) : 805 + ((i * 67) % 611),
      370 + ((i * 53) % 230),
      0.6 + (i % 6) * 0.15,
      path("M0 1v-23M0 -4l-11 -9M1 -9l7 -6", "none", "#459b74", 3) +
        group(
          0,
          -24,
          1,
          rep(5, (k) =>
            group(
              0,
              0,
              1,
              dot(0, -6, 4.3, [milk, leafYellow, red][i % 3], 6.2),
              k * 72,
            ),
          ) + dot(0, 0, 4, "#f2b34a"),
        ),
    ),
  );
  return `<div class="bassLand" aria-hidden="true">${svg(1440, 260, backdrop, 'class="hills" preserveAspectRatio="none"')}<div class="meadow">${svg(1440, 600, grass + flowers, 'preserveAspectRatio="xMidYMax slice"')}</div></div>`;
}
