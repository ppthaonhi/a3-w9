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
    group(0, 27, 1.03, sheep(0, -1)) +
    group(102, 4, 1.17, sheep(1)) +
    group(224, 39, 0.98, sheep(2)) +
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
const leafYellow = "#f9f3b7";
function tree(x, y, s, c, side = leafYellow) {
  return group(
    x,
    y,
    s,
    dot(0, -92, 40, c, 84) +
      dot(-18, -68, 34, side, 54) +
      path("M0 0l-2 -132M0 -46l-26 -41M0 -64l21 -39", "none", "#348368", 6) +
      rep(16, (i) =>
        dot(
          rand() * 48 - 25,
          -rand() * 87 - 58,
          2.5,
          i % 3 ? leafYellow : "#4cad89",
          5,
        ),
      ),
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
      tree(101, 320, 1.6, pine) +
      tree(382, 329, 1.1, leafYellow, "#80cca5") +
      tree(427, 339, 0.74, "#94d9b1") +
      barn +
      tree(1396, 351, 1.95, pine, "#80cca5") +
      tree(1311, 333, 1.48, leafYellow, "#80cca5") +
      tree(1110, 310, 0.96, "#80cca5") +
      tree(1057, 312, 0.68, leafYellow, pine) +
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
$("#land").innerHTML =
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
      group(1060, 235, 0.89, cloud) +
      group(92, 130, 1.33, cloud) +
      group(316, 281, 0.68, cloud) +
      group(1308, 63, 0.88, cloud) +
      group(-52, 329, 1.2, cloud) +
      group(947, 72, 0.6, cloud) +
      rep(3, (i) =>
        group(
          200 + i * 41,
          242 - (i % 2) * 25,
          0.7 + i * 0.13,
          path("M0 0q11 1 14 9Q22 -2 30 -3", "none", pine, 4),
        ),
      ),
    'class="sky" preserveAspectRatio="none"',
  ) +
  field() +
  '<div id="truck">' +
  truck() +
  "</div>";
// Funky Crack uses solid capital glyphs for DOOME. Lowercase has fissures.
// One outline is shared by the lobby, the stage rail and the concert sign.
// Keep the cream backing continuous behind the D and O counters.
const doomeOuter =
  "M46 -682C28 -677 26 -676 26 -657C26 -651 26 -644 27 -638C28 -619 28 -599 29 -579C33 -498 37 -416 40 -335C42 -262 46 -188 52 -116C55 -77 56 -37 62 2C65 18 67 23 85 25C100 26 117 22 133 19C271 -2 397 -68 485 -179C566 -280 589 -425 526 -542C461 -664 292 -706 163 -699C123 -698 84 -693 46 -682ZM624 -374C610 -250 641 -101 753 -30C862 39 1017 5 1106 -81C1203 -175 1236 -338 1192 -463C1147 -591 1039 -687 900 -681C742 -663 641 -524 624 -374ZM1275 -374C1261 -250 1292 -101 1404 -30C1513 39 1668 5 1757 -81C1854 -175 1887 -338 1843 -463C1798 -591 1690 -687 1551 -681C1393 -663 1292 -524 1275 -374ZM2011 -535C2000 -481 1989 -428 1979 -374C1959 -269 1938 -165 1923 -59C1922 -48 1920 -36 1919 -25C1918 -19 1917 -14 1917 -8C1916 2 1920 5 1930 2C1954 10 1991 5 2016 6C2045 7 2074 9 2103 11C2129 12 2164 21 2190 16C2202 14 2202 17 2207 2C2210 -10 2212 -22 2215 -34C2221 -61 2226 -88 2232 -115C2243 -171 2254 -228 2263 -285C2278 -265 2291 -245 2305 -224C2313 -213 2321 -202 2329 -191C2335 -183 2343 -166 2351 -161C2369 -152 2385 -185 2396 -198C2412 -218 2427 -239 2443 -260C2446 -194 2449 -128 2453 -62C2453 -48 2455 -35 2457 -21C2457 -17 2456 1 2460 4C2461 5 2479 3 2479 3C2508 2 2538 0 2567 -2C2598 -4 2629 -5 2660 -6C2674 -6 2725 1 2735 -9C2743 -16 2737 -42 2736 -51C2736 -65 2735 -78 2734 -92C2732 -119 2730 -146 2728 -173C2720 -291 2714 -410 2705 -528C2703 -557 2701 -587 2699 -617C2698 -631 2696 -645 2696 -659C2695 -664 2697 -674 2696 -680C2693 -695 2700 -688 2686 -691C2662 -698 2624 -689 2600 -687C2577 -686 2554 -684 2531 -681C2511 -679 2490 -678 2470 -675C2462 -674 2430 -674 2425 -667C2423 -665 2422 -643 2421 -640C2419 -633 2415 -626 2413 -620C2407 -607 2402 -594 2396 -581C2386 -558 2378 -531 2364 -510C2350 -542 2341 -577 2330 -610C2327 -621 2322 -653 2315 -660C2306 -667 2273 -666 2262 -668C2226 -673 2189 -678 2152 -682C2116 -686 2076 -693 2040 -691C2025 -641 2021 -586 2011 -535ZM2825 -533C2823 -480 2824 -427 2824 -375C2825 -270 2826 -166 2831 -61C2832 -45 2827 -9 2839 3C2848 13 2877 8 2892 7C2934 5 2977 4 3019 1C3066 -1 3112 -2 3159 -6C3172 -6 3186 -7 3200 -8C3213 -9 3216 -8 3218 -21C3221 -40 3215 -64 3215 -84C3215 -108 3214 -131 3215 -155C3215 -166 3215 -177 3215 -188C3215 -192 3219 -213 3216 -216C3209 -225 3158 -217 3146 -216C3123 -215 3100 -214 3078 -213C3062 -212 3016 -203 3009 -213C3007 -216 3007 -236 3009 -239C3014 -247 3027 -245 3037 -246C3053 -247 3083 -244 3097 -251C3108 -257 3104 -263 3103 -276C3102 -288 3101 -301 3100 -313C3098 -338 3096 -363 3094 -389C3093 -399 3095 -410 3086 -414C3077 -417 3060 -412 3052 -411C3040 -409 3029 -408 3018 -407C3001 -407 3002 -410 3002 -427C3002 -432 2999 -451 3002 -455C3005 -458 3024 -456 3028 -456C3076 -459 3123 -460 3171 -462C3185 -462 3210 -456 3219 -471C3226 -484 3218 -519 3218 -534C3218 -576 3217 -621 3220 -663C3222 -681 3215 -678 3198 -678C3188 -678 3178 -678 3168 -678C3146 -678 3124 -680 3102 -680C3056 -681 3009 -683 2963 -682C2917 -682 2870 -680 2825 -684C2818 -636 2826 -582 2825 -533Z";
const doomeCaps =
  doomeOuter +
  "M287 -376C286 -336 248 -299 210 -290C206 -336 203 -382 206 -429C242 -443 289 -415 287 -376ZM920 -232C885 -205 853 -237 849 -273C846 -311 858 -363 898 -376C975 -398 958 -262 920 -232ZM1571 -232C1536 -205 1504 -237 1500 -273C1497 -311 1509 -363 1549 -376C1626 -398 1609 -262 1571 -232Z";
function wordmark(compact = false) {
  const logo = `<svg aria-hidden="true" viewBox="-40 -764 3329 877" xmlns="http://www.w3.org/2000/svg" shape-rendering="geometricPrecision">
    <title>DOOME</title>
    <g stroke-linejoin="round">
      <path d="${doomeOuter}" transform="translate(0 10)" fill="#fffced" stroke="#fffced" stroke-width="108"/>
      <path d="${doomeCaps}" transform="translate(0 19)" fill="#203048" stroke="#203048" stroke-width="19"/>
      <path d="${doomeCaps}" fill="#ed697d" stroke="#203048" stroke-width="22" paint-order="stroke"/>
    </g>
  </svg>`;
  if (compact)
    return (
      '<div class="stageBrand" role="img" aria-label="DOOME">' + logo + "</div>"
    );
  return '<h1 class="wordmark" aria-label="DOOME">' + logo + "</h1>";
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
