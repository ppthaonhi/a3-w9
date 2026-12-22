const $ = (s) => document.querySelector(s),
  rep = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join(""),
  svg = (w, h, body, attr = "") =>
    `<svg viewBox="0 0 ${w} ${h}" ${attr}>${body}</svg>`,
  icon = (k) =>
    svg(
      24,
      24,
      icons[k]
        .map(
          ([tag, a]) =>
            "<" +
            tag +
            " " +
            Object.entries(a)
              .map(([k, v]) => k + '="' + v + '"')
              .join(" ") +
            "/>",
        )
        .join(""),
      'class="ico" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"',
    );
let seed = 922;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const group = (x, y, s, b, r = 0) =>
    `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">${b}</g>`,
  path = (d, c, stroke = "none", w = 3) =>
    `<path d="${d}" fill="${c}" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`,
  dot = (x, y, r, c, h = r) =>
    `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${h}" fill="${c}"/>`;
const ink = "#202e42",
  milk = "#fffced",
  sun = "#fffced",
  red = "#ed697d",
  pine = "#57ac88";
function sheep(i = 0, face = 1, vocal = false, coat) {
  const wool = coat?.wool ?? (i % 5 === 4 ? "#dbf1ef" : milk);
  return group(
    face === 1 ? 0 : 120,
    0,
    face === 1 ? "1" : "-1 1",
    path("M30 61l3 33h8l6-34M70 61l5 32h8l3-34", ink) +
      dot(15, 53, 11, wool) +
      dot(53, 53, 43, wool, 31) +
      rep(11, (j) =>
        dot(
          53 + 35 * Math.cos(j * 0.57),
          52 + 24 * Math.sin(j * 0.57),
          12 + (j % 4),
          wool,
        ),
      ) +
      (coat ? coat.mark() : "") +
      group(79, 40, 1, sheepHead(i, vocal, wool), i % 2 ? 8 : -6),
  );
}
function truck() {
  let wheel =
    dot(0, 0, 44, ink) +
    dot(0, 0, 33, "#496e81") +
    dot(0, 0, 27, "#fffced") +
    dot(0, 0, 18, red) +
    rep(5, (j) => group(0, 0, 1, dot(0, 13, 2.8, "#aa3c57"), 72 * j)) +
    dot(0, 0, 8, "#fffced");
  let body =
    path("M18 174H560V209H18Z", ink) +
    path(
      "M335 190V47Q335 29 353 29H444Q463 29 470 51L492 117L550 125Q573 129 573 153V193Z",
      red,
    ) +
    path("M346 30Q345 18 365 18H454Q473 18 476 32Z", "#cb4862") +
    path("M354 110V49H445L467 111Z", "#a3dbea", ink, 5) +
    path("M355 52h82l-81 53Z", "#fffced") +
    group(371, 54, 0.69, sheep(2)) +
    path("M344 110h130v87H344Z", red) +
    path("M351 114v73h97l21 -66M483 116l65 10", "none", "#cb4862", 4) +
    path("M363 126h21", "none", ink, 6) +
    path("M375 155q-8 -12 -15 -3t16 23q26 -17 14 -25q-8 -4 -15 5", milk) +
    path("M16 137H335V194H16Z", "#d75269") +
    '<g class="truckGuests" aria-hidden="true"></g>' +
    rep(3, (j) =>
      group(
        8,
        98 + j * 30,
        1,
        path("M0 0H319V26H0Z", ["#74b5c9", "#8ac9dc", "#639eb3"][j]) +
          path("M6 4h94M137 14h70M245 7h59", "none", "#c8eaef", 2) +
          path("M57 20l84 -3M198 22l90 -4", "none", "#53889e", 2),
      ),
    ) +
    rep(3, (j) =>
      group(
        21 + 139 * j,
        85,
        1,
        path("M0 1L21 0V106H0Z", "#496e81") +
          dot(10, 24, 4, ink) +
          dot(10, 87, 4, ink),
      ),
    ) +
    path("M10 183H333V198H10Z", red) +
    path("M9 181H31V169H9ZM563 139h13v27h-13Z", sun) +
    path("M550 191h34M6 200h32", "none", "#496e81", 15) +
    path(
      "M53 206a55 55 0 0 1 110 0M434 206a55 55 0 0 1 110 0",
      "#aa3c57",
      red,
      8,
    ) +
    path("M514 140v14m10 -14v14m10 -14v14", "none", "#aa3c57", 4);
  return svg(
    600,
    262,
    dot(296, 247, 287, "#53889e65", 13) +
      '<g class="shake">' +
      body +
      "</g>" +
      [108, 489]
        .map((x) => group(x, 206, 1, '<g class="wheel">' + wheel + "</g>"))
        .join(""),
  );
}
// Use each listener's stage colours. Their seat can move without replaying the landing.
function truckSheep(id, accent, fleece, outfit) {
  const fur = audienceFleece[fleece ?? id % audienceFleece.length];
  const pads = fanColor(id, accent);
  return group(
    0,
    0,
    1,
    dot(0, 38, 39, fur, 29) +
      rep(9, (j) =>
        dot(32 * Math.cos(j * 0.698), 38 + 19 * Math.sin(j * 0.698), 11, fur),
      ) +
      group(0, -33, 1, guestClothes(outfit, pads)) +
      sheepHead(id, false, fur) +
      path("M-34 -2Q-33 -35 0 -35T34 -2", "none", ink, 6) +
      path("M-34 -2Q-33 -35 0 -35T34 -2", "none", pads, 3) +
      rep(
        2,
        (j) =>
          dot(j ? 34 : -34, 1, 9, ink, 12) + dot(j ? 35 : -35, 1, 6, pads, 9),
      ),
    id % 2 ? -5 : 5,
  );
}
function boardTruck(people) {
  const bed = $(".truckGuests");
  if (!bed) return;
  const manifest = people
    .map((p) => [p.id, p.accent, p.fleece, p.outfit, p.name].join(":"))
    .join(",");
  if (manifest === bed.dataset.manifest) return;
  bed.dataset.manifest = manifest;
  const tags = $("#truck .riderNames");
  if (tags) {
    tags.replaceChildren(
      ...people.map(({ name, accent, id }) => {
        const pill = document.createElement("span");
        pill.textContent = pill.title = name;
        pill.style.setProperty("--tag", fanColor(id, accent));
        return pill;
      }),
    );
  }
  const seats = new Map(
    Array.from(bed.children, (el) => [+el.dataset.rider, el]),
  );
  const count = people.length;
  const cols = count <= 3 ? count : Math.ceil(Math.sqrt(count * 1.72));
  const rows = Math.ceil(count / Math.max(cols, 1));
  const size = Math.min(
    1.2,
    303 / (95 * Math.max(cols, 1)),
    125 / (67 * Math.max(rows, 1)),
  );
  let arrivals = 0;
  people.forEach(({ id, accent, fleece, outfit }, i) => {
    const style = [accent, fleece, outfit].join(":");
    const row = Math.floor(i / cols);
    const across = Math.min(cols, count - row * cols);
    const x =
      168 + ((i % cols) - (across - 1) / 2) * Math.min(111, 303 / across);
    const y = 98 - (0.62 + rows - 1 - row) * 67 * size;
    let seat = seats.get(id);
    if (!seat) {
      seat = document.createElementNS("http://www.w3.org/2000/svg", "g");
      seat.dataset.rider = id;
      seat.innerHTML = `<g class="truckDrop" style="--lag:${Math.min(8, arrivals++) * 88}ms;--fall:${-285 / size}px">${truckSheep(id, accent, fleece, outfit)}</g>`;
      bed.append(seat);
    } else if (seat.dataset.style !== style) {
      seat.firstElementChild.innerHTML = truckSheep(id, accent, fleece, outfit);
    }
    seat.dataset.style = style;
    seat.style.transform = `translate(${x}px, ${y}px) scale(${size})`;
    seats.delete(id);
  });
  for (const seat of seats.values()) seat.remove();
}
const leafYellow = "#f9f3b7";
// Paired leaves sit in the open spaces of each crown, clear of all three branches.
function tree(x, y, s, c, side = leafYellow) {
  const leaf = (u, v, angle, shade) =>
    group(u, v, 1, path("M0 5Q-6.6 0 0 -6Q6.6 0 0 5Z", shade), angle);
  const low = c === leafYellow ? "#83ce99" : side;
  const light = c === leafYellow ? "#4fa886" : leafYellow;
  const shadow = low === leafYellow ? "#57b48b" : "#fff6bc";
  return group(
    x,
    y,
    s,
    dot(0, -92, 40, c, 84) +
      dot(-18, -68, 34, low, 54) +
      path(
        "M0 0Q-1 -62 -2 -132M-1 -46Q-18 -64 -27 -87M-1 -64Q14 -83 21 -103",
        "none",
        "#348368",
        6,
      ) +
      leaf(-13, -145, -38, light) +
      leaf(0, -154, 16, light) +
      leaf(17, -131, 38, light) +
      leaf(26, -120, 15, light) +
      leaf(-26, -108, -37, shadow) +
      leaf(-15, -97, 24, shadow) +
      leaf(-41, -72, -20, shadow) +
      leaf(-34, -62, 47, shadow) +
      leaf(25, -78, 43, light) +
      leaf(20, -61, 14, light) +
      leaf(-14, -42, -32, shadow),
  );
}
// Crooked trunks, asymmetric crowns and small leaf clusters for the orchard.
function orchard(x, y, size, form, light = false, flip = 1) {
  const green = ["#479d7e", "#5fba8d", "#81cf9f", "#a7dea8", "#f8efae"];
  const lime = ["#72b781", "#9acc84", "#cde391", "#f6efac", "#ffface"];
  const [deep, mid, base, lit, yellow] = light ? lime : green;
  const shapes = [
    "M-10 23C-28 24-39 9-32-5C-32-19-19-26-10-24C1-40 26-29 27-14C44-3 32 19 18 17C13 27-1 28-10 23Z",
    "M-18 20C-32 19-38 3-31-8C-36-18-22-29-10-25C-4-34 15-35 20-18C28-20 40-9 32 3C36 18 20 22 12 18C6 32-13 30-18 20Z",
    "M-19 17C-31 16-39 3-31-8C-32-15-22-22-16-22C-7-41 18-32 18-23C31-24 35-8 32-1C42 13 23 29 8 22C-2 29-15 24-19 17Z",
  ];
  const clusters = [
    [
      [-9, -105, 1.45],
      [22, -80, 0.97],
      [-30, -87, 0.85],
      [0, -141, 1.04],
      [-26, -120, 0.83],
      [19, -112, 0.84],
      [-3, -89, 0.72],
    ],
    [
      [-8, -91, 1.31],
      [27, -90, 1.02],
      [-32, -77, 0.98],
      [11, -117, 1.13],
      [-24, -111, 0.89],
      [3, -80, 0.75],
    ],
    [
      [-5, -102, 1.23],
      [-21, -86, 0.86],
      [15, -143, 0.87],
      [-11, -125, 0.87],
      [22, -108, 0.85],
      [-2, -92, 0.72],
    ],
  ][form];
  const twig =
    path(
      "M-8 2C0-24-7-48-5-74L-12-105Q-7-92-3-86L5-121Q0-79 2-59Q4-64 19-77L28-99L24-79L38-86Q13-72 2-52Q0-21 7 3Z",
      "#337c65",
    ) +
    path(
      "M-3-36Q-6-57-22-70L-29-91M-21-70L-38-76M0-58Q-6-69-2-80",
      "none",
      "#337c65",
      3.8,
    ) +
    path("M-3-3Q1-27-3-50", "none", "#64aa80", 1.7);
  function crown([px, py, k], i) {
    const shape = shapes[(i + form) % 3];
    const hue = i === 0 ? deep : i < 3 ? mid : i === 3 ? lit : base;
    const leaves = rep(4, (j) => {
      const a = ((i * 23 + j * 37 + form * 6) % 44) - 22;
      const b = ((i * 17 + j * 16) % 25) - 18;
      return group(
        a,
        b,
        0.72 + (j % 3) * 0.14,
        path("M-4 1Q-4-5 6-5Q5 1-4 1", j === 1 ? yellow : i > 2 ? lit : base),
        j % 2 ? 24 : -28,
      );
    });
    return group(
      px,
      py,
      k,
      path(shape, hue) +
        path(
          "M-28-10Q-25-25-14-22Q-4-36 10-25Q1-24-4-16Q-15-20-20-8Z",
          i > 2 ? "#fffbb73e" : "#e6ffa629",
        ) +
        leaves,
      ((i % 3) - 1) * 9,
    );
  }
  return group(
    x,
    y,
    size * flip + " " + size,
    clusters.slice(0, 3).map(crown).join("") +
      twig +
      `<g class="windLeaves" style="--breeze:${-form * 2 - (x % 5)}s">${clusters
        .slice(3)
        .map((t, i) => crown(t, i + 3))
        .join("")}</g>`,
    form === 2 ? 3 : -2,
  );
}

const barn = group(
  55,
  331,
  1,
  path("M0 0V-130L124 -143V0Z", "#cb4862") +
    path("M-21 -128L17 -205L62 -236H210L134 -128Z", "#496e81") +
    path("M104 0V-127L139 -201L202 -235L260 -195L291 -125V0Z", red) +
    rep(13, (j) =>
      path("M" + (110 + 14 * j) + " -123v123", "none", "#d75269", 2),
    ) +
    path("M100 -120L137 -201L202 -240L262 -198L300 -120", "none", milk, 11) +
    path(
      "M-18 -129L16 -205L63 -237H201L139 -204L101 -130Z",
      "none",
      "#202e42",
      7,
    ) +
    path("M97 -124L134 -205L202 -245L265 -202L303 -124", "none", "#354f63", 8) +
    path(
      "M152 0v-100h94V0M152 -99L246 0M246 -99L152 0M199 0V-100",
      "none",
      milk,
      7,
    ) +
    path("M177 -143v-41h45v41Z", "#354f63", milk, 6) +
    path("M178 -164h44m-22 -21v42", "none", milk, 3) +
    path("M26 -92h44v40H26Z", "#202e42", "#fffced", 6) +
    path("M48 -90v34M27 -72h42", "none", "#fffced", 4),
  -2,
);
const mill = group(
  1213,
  290,
  0.9,
  path("M-54 0L-30 -140H30L53 0Z", "#fffced") +
    path("M-47 -133L0 -189L46 -133Z", "#ed697d") +
    path("M-14 0v-39q13 -16 28 0V0M-7 -82h14v18H-7Z", ink) +
    group(
      0,
      -127,
      1,
      '<g class="mill">' +
        rep(4, (i) =>
          group(
            0,
            0,
            1,
            path("M0 0V-119H24L18 -40H0", "#fffced", "#53889e", 5) +
              rep(5, (j) =>
                path("M0 -" + (49 + j * 14) + "h20", "none", "#53889e", 3),
              ),
            i * 90,
          ),
        ) +
        "</g>",
    ) +
    dot(0, -127, 10, ink),
);
function field() {
  let grass = (n, y, h) =>
    rep(n, () =>
      group(
        rand() * 1440,
        y + rand() * h,
        rand() + 0.3,
        path(
          "M0 0l-6 -10 9 7 3 -14 1 14 10 -6 -6 9Z",
          rand() > 0.48 ? "#3e996e55" : leafYellow,
        ),
      ),
    );
  return svg(
    1440,
    600,
    path("M0 181Q116 104 405 242Q620 351 929 178T1440 148V500H0", "#bce5ea") +
      path(
        "M0 216Q261 106 598 284Q769 371 1051 238T1440 142V540H0",
        "#a6dfc2",
      ) +
      mill +
      orchard(55, 323, 1.56, 2, false, -1) +
      orchard(368, 326, 1.06, 1, true) +
      orchard(424, 336, 0.79, 2, false, -1) +
      barn +
      orchard(1405, 332, 1.82, 0, false, -1) +
      orchard(1303, 326, 1.28, 1, true) +
      orchard(1345, 322, 0.88, 0) +
      orchard(1114, 318, 0.88, 2, false, -1) +
      orchard(1063, 315, 0.67, 1, true) +
      path(
        "M0 308Q234 279 462 317Q730 373 976 299Q1188 235 1440 321V500H0",
        "#b6e9c8",
      ) +
      grass(270, 332, 98) +
      path("M0 328Q321 379 777 345T1440 332V490H0", "#90d8af") +
      rep(2, (i) =>
        group(
          i * 1440,
          402,
          i ? "-1 1" : 1,
          path("M0 -67L489 -36M0 -21L489 -5", "none", "#fffced", 16) +
            rep(6, (j) =>
              group(
                12 + 94 * j,
                0,
                1 - j * 0.075,
                path("M-14 0v-90l14 -12 13 13V0", "#fffced") +
                  path("M-10 -87V-5", "none", "#bce5ea", 4) +
                  dot(0, -66, 3, "#496e81"),
                j % 2 ? 4 : -4,
              ),
            ),
        ),
      ) +
      path("M0 379Q285 409 715 382T1440 390V600H0", "#80cca5") +
      grass(150, 392, 43) +
      path("M0 426Q401 403 750 414T1440 412V567H0", milk) +
      rep(160, () =>
        dot(
          rand() * 1440,
          430 + rand() * 97,
          rand() * 18 + 2,
          rand() > 0.45 ? "#639eb34d" : "#fffced99",
          rand() * 3,
        ),
      ) +
      path("M0 495Q177 518 462 526T1038 528T1440 494V600H0", "#71c59a") +
      grass(230, 537, 66) +
      rep(70, (i) =>
        group(
          rand() * 1440,
          550 + rand() * 80,
          0.48 + rand(),
          path("M0 0l4 -32M2 -6l-10 -10", "none", pine, 3) +
            group(
              4,
              -34,
              1,
              rep(5, (j) =>
                group(
                  0,
                  0,
                  1,
                  dot(0, -7, 4, [milk, leafYellow, red][i % 3], 6),
                  j * 72,
                ),
              ) + dot(0, 0, 4, i % 3 === 2 ? leafYellow : red),
            ),
        ),
      ),
    'class="field" preserveAspectRatio="none"',
  );
}
const cloud = path(
  "M0 50Q-8 24 38 25Q67 -26 106 15Q144 9 149 34Q183 33 184 51Z",
  "#fffced",
);
// Cloud offsets are their positions at first paint. Each wraps entirely offscreen.
function driftingCloud(x, y, k, seconds) {
  const phase = (-seconds * (x + 270)) / 1740;
  return `<g class="driftingCloud" style="--period:${seconds}s;--phase:${phase}s">${group(0, y, k, cloud)}</g>`;
}
function swallows(near) {
  const flight = (x, y, k, delay) =>
    group(
      x,
      y,
      k,
      `<g style="--lag:${delay}s" class="swallow">
      <g class="farWing">${path("M0 0Q-6 -14 -15 -14Q-11 -6 -7 2Z", "#46637d")}</g>
      ${path("M-6 -1L-19 -6L-14 0L-19 4L-5 3Q7 9 11 0Q7 -5 3 -3Z", ink)}
      ${path("M9 -2L15 0L9 1Z", red)}
      ${path("M-5 2Q2 8 8 1Z", milk)}
      ${dot(6, -1, 1, milk)}
      <g class="nearWing">${path("M1 1Q-7 -16 -23 -17Q-17 -7 -12 -5L-15 -5Q-9 2 1 1Z", "#304b68")}</g>
    </g>`,
    );
  return `<g class="flyingBirds ${near ? "roadFlock" : "skyFlock"}">${
    flight(0, 0, 1, -0.3) +
    flight(-60, -20, 0.83, -1.8) +
    (near ? "" : flight(-105, 6, 0.73, -0.6))
  }</g>`;
}
if ($("#land")) $("#land").innerHTML =
  svg(
    1440,
    500,
    group(
      1190,
      203,
      1,
      rep(14, (j) =>
        group(0, 0, 1, path("M0 -87v-18", "none", sun, 7), (j * 360) / 14),
      ) + dot(0, 0, 67, sun),
    ) +
      driftingCloud(1060, 235, 0.89, 95) +
      driftingCloud(92, 130, 1.33, 135) +
      driftingCloud(316, 281, 0.68, 82) +
      driftingCloud(1308, 63, 0.88, 128) +
      driftingCloud(-52, 329, 1.2, 100) +
      driftingCloud(947, 72, 0.6, 113) +
      swallows(false),
    'class="sky" preserveAspectRatio="none"',
  ) +
  field() +
  svg(
    1440,
    160,
    swallows(true),
    'class="meadowFlight" aria-hidden="true" preserveAspectRatio="xMidYMid slice"',
  ) +
  '<div id="truck">' +
  truck() +
  '<div class="riderNames" aria-live="polite"></div></div>';
function wordmark(compact = false) {
  return compact
    ? '<div class="stageBrand">DOOME</div>'
    : '<h1 class="wordmark">DOOME</h1>';
}
// Stable IDs keep a sheep recognisable in a saved game, Duo and a shared concert.
const coats = [
  {
    id: "vanilla",
    label: ["Vanilla", "Vani"],
    wool: milk,
    mark: () => path("M22 54q3 -8 11 -3q6 -9 13 -2", "none", "#e1e8da", 3),
  },
  {
    id: "chocolate",
    label: ["Chocolate", "Sô-cô-la"],
    wool: "#915956",
    mark: () =>
      path("M20 49l6 -9l6 9ZM35 53l5 -7l5 8ZM24 63l5 -8l7 8Z", "#522f3d") +
      path("M21 37q3 -6 9 -6", "none", "#ca8980", 3),
  },
  {
    id: "strawberry",
    label: ["Strawberry", "Dâu"],
    wool: "#ff9db2",
    mark: () =>
      path("M33 46q-19 -5 -5 13q5 7 10 0q14 -18 -5 -13", "#df3757") +
      path("M26 40l6 3l2 -6l2 6l6 -3l-4 8l-4 -2l-4 2Z", "#268861") +
      dot(30, 51, 1.3, milk) +
      dot(37, 52, 1.3, milk) +
      dot(33, 56, 1.3, milk),
  },
  {
    id: "latte",
    label: ["Milk coffee", "Cà phê sữa"],
    wool: "#e5b78a",
    mark: () =>
      path(
        "M18 56q10 12 22 4q11 -7 1 -15q-9 -6 -15 2q-4 8 6 8q6 0 4 -4",
        "none",
        milk,
        4,
      ),
  },
  {
    id: "grey",
    label: ["Grey", "Xám"],
    wool: "#a0aec3",
    mark: () =>
      path(
        "M31 39l3 9l10 3l-10 3l-3 9l-3 -9l-10 -3l10 -3ZM44 37l1 4l4 1l-4 2l-1 4l-2 -4l-4 -2l4 -1Z",
        milk,
      ),
  },
];
function coatFor(i) {
  return coats[i % coats.length];
}
function accessory(i) {
  const c = chordFamily(i).color,
    edge = "#202e42";
  const shape = (d) => path(d, c, edge, 2.2);
  const accessories = [
    () =>
      shape("M77 10Q44 -16 51 15L55 26L78 17L98 25Q116 -11 77 10Z") +
      dot(78, 14, 7, edge) +
      dot(78, 14, 5, c),
    () =>
      shape("M54 20Q56 -4 77 -4Q101 -4 102 19L115 23H53Z") +
      path("M62 17H99", "none", edge, 3) +
      dot(78, -4, 4, edge),
    () =>
      group(
        59,
        13,
        1,
        rep(6, (j) =>
          group(
            0,
            0,
            1,
            dot(0, 10, 7, edge, 9) + dot(0, 10, 5.8, c, 8),
            j * 60,
          ),
        ) + dot(0, 0, 7, milk),
      ),
    () =>
      shape("M56 18L50 -7L68 4L78 -11L88 4L107 -7L101 19Z") +
      dot(78, 9, 4, milk),
    () =>
      shape("M59 18L82 -12L102 19Z") +
      dot(82, -10, 5, c) +
      path("M68 9l20 -8M77 16l18 -7", "none", milk, 4),
    () =>
      shape("M54 20L57 -6L72 0L93 -5L100 18Z") +
      path("M43 18H111", "none", edge, 7) +
      path("M45 17H109", "none", c, 4),
    () =>
      path("M51 33Q50 -13 85 -7Q106 -4 106 35", "none", edge, 7) +
      path("M51 33Q50 -13 85 -7Q106 -4 106 35", "none", c, 4) +
      [52, 105]
        .map((x) => dot(x, 37, 10, edge, 15) + dot(x, 37, 8, c, 13))
        .join(""),
    () =>
      shape("M54 19L62 -1L77 4L96 -2L104 18Z") +
      path("M60 10H98", "none", milk, 5) +
      path("M46 18H112", "none", edge, 5) +
      dot(90, 10, 5, edge),
  ];
  return accessories[i % 8]();
}
function chordSheep(i, vocal = false) {
  const coat = coatFor(i);
  return `<g class="chordSheep" data-coat="${coat.id}" data-family="${chordFamily(i).key}" data-chord="${chords[i]}">${sheep(i, 1, vocal, coat)}${accessory(i)}</g>`;
}
function dressed(i) {
  return svg(130, 116, group(4, 17, 1, chordSheep(i)));
}
function sheepHead(i, vocal = false, fleece) {
  const dark = i % 5 === 1,
    c = dark ? "#354f63" : "#ffb7bc",
    line = dark ? milk : ink,
    wool = fleece ?? (i % 5 === 4 ? "#dbf1ef" : milk);
  const smile = path("M0 15v3q7 4 9 -1M0 18q-7 4 -9 -1", "none", line, 1.7);
  const mouth = vocal
    ? '<g class="smile">' +
      smile +
      '</g><g class="openMouth"><ellipse class="vowel" cx="0" fill="#291d38" stroke="' +
      line +
      '" stroke-width="1.5"/><ellipse class="tongue" cx="0" ry="2.2" fill="#ed697d"/></g>'
    : smile;
  return (
    path("M-13 -6Q-47 -17 -43 -1Q-37 9 -17 2M12 -6Q43 -17 42 -1Q37 9 14 2", c) +
    path("M-38 -3l12 2M26 -2l10 -2", "none", dark ? "#f9a2ad" : "#e75b74") +
    path("M-24 -9Q-23 -31 0 -30Q24 -32 24 -8L19 16C15 36 -15 36 -20 16Z", c) +
    rep(5, (j) => dot(j * 9 - 18, -16 - Math.sin(j * 0.78) * 6, 10, wool)) +
    (i % 3 === 2
      ? path("M-15 5q5 -6 9 0M6 5q5 -6 9 0", "none", line, 2.3)
      : dot(-11, 3, 2.3, line, 3.4) + dot(11, 3, 2.3, line, 3.4)) +
    dot(-16, 10, 4, "#f9a2ad", 2) +
    dot(16, 10, 4, "#f9a2ad", 2) +
    (vocal
      ? '<g class="nose">' + path("M-4 12Q0 10 4 12L0 16Z", line) + "</g>"
      : path("M-4 12Q0 10 4 12L0 16Z", line)) +
    mouth
  );
}
// The feet and head keep their proportions. Only the outline of the fleece changes.
function stringBand(i) {
  const width = [13, 9.4, 6.2, 3][i];
  const arc = "M-24 -11Q-3 -17 24 -12";
  return (
    `<g class="stringBand" data-gauge="${width}">` +
    path("M-24 -11l-12 -10 8 -1 4 -5 6 14Z", red, "#be415f", 1.35) +
    path(arc, "none", "#ac3b59", width + 2) +
    path(arc, "none", red, width) +
    path("M-18 -12l2 0M-8 -13l2 -.3M3 -14h2M14 -13h2", "none", milk, 1.18) +
    dot(-23, -11, width * 0.3 + 1.6, "#b93d5e") +
    dot(-23, -11, width * 0.3 + 0.52, "#f8808c") +
    "</g>"
  );
}
function bassBody(i) {
  const face = i === 3 ? -1 : 1;
  return group(
    face === 1 ? 0 : 124,
    0,
    face === 1 ? "1" : "-1 1",
    path("M34 59L36 94H45L48 59M73 59L76 94H85L87 59", ink) +
      '<ellipse class="tail" cx="16" cy="54" rx="11" ry="10" fill="' +
      milk +
      '"/>' +
      '<path class="fleece" fill="' +
      milk +
      '"/>' +
      '<g class="singer">' +
      sheepHead(i === 1 ? 0 : i, true, milk) +
      stringBand(i) +
      "</g>",
  );
}
function bassSheep(i) {
  return svg(
    124,
    100,
    dot(62, 94, 48, "#2f795d63", 5.8) + bassBody(i),
    'class="bassSheep" aria-hidden="true"',
  );
}
function poseSheep(pic, bend, open) {
  const tall = Math.max(0, bend),
    wide = Math.max(0, -bend);
  const rx = 43 + 15 * wide - 4 * tall,
    ry = 30 + 32 * tall - 6 * wide;
  const cy = 78 - ry,
    cx = 57 + 4 * wide;
  // Each scallop follows the normal to the ellipse, including along the sides.
  const count = 14,
    delta = (2 * Math.PI) / count;
  function point(a, h) {
    const x = Math.cos(a),
      y = Math.sin(a);
    const normal = Math.hypot(ry * x, rx * y);
    return (
      (cx + x * (rx + (h * ry) / normal)).toFixed(2) +
      " " +
      (cy + y * (ry + (h * rx) / normal)).toFixed(2)
    );
  }
  let d = "M" + point(0, 1);
  for (let j = 0; j < count; j++)
    d +=
      "Q" +
      point(delta * (j + 0.5), 13 + (j % 3)) +
      " " +
      point(delta * (j + 1), 1);
  pic.querySelector(".fleece").setAttribute("d", d + "Z");
  const tail = pic.querySelector(".tail");
  tail.setAttribute("cx", cx - rx);
  tail.setAttribute("cy", cy + 4);
  pic
    .querySelector(".singer")
    .setAttribute(
      "transform",
      `translate(${cx + rx * 0.56} ${cy + 20 - ry * 0.94 - 5 * wide}) rotate(${(open ? 0 : -5) + bend * -5})`,
    );
  pic.classList.toggle("singing", open);
  if (open) {
    const mouth = pic.querySelector(".vowel");
    const h = 6.5 + 4 * tall + 1.5 * wide,
      w = 8 + 4 * wide - 1.6 * tall;
    mouth.setAttribute("rx", w);
    mouth.setAttribute("ry", h);
    mouth.setAttribute("cy", 11 + h * 0.69);
    const tongue = pic.querySelector(".tongue");
    tongue.setAttribute("cy", 11 + h * 1.23);
    tongue.setAttribute("rx", w * 0.65);
  }
}
