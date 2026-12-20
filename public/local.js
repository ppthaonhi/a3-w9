// Local language and melody models use original short training phrases.
const themes = [
  [
    "grass hills hill field farm sheep lamb sun sunshine wind home đồng cỏ đồi cừu nông trại nắng xanh gió đồng quê nhà vàng sáng",
    "Nắng qua đồi cỏ thơm|Gió qua đồi cỏ xanh|Em đi qua đồi nắng|Em đi qua mùa thương|Bầy cừu về cuối thôn|Bầy cừu về bên suối|Mình về bên mái nhà|Mình về trong tiếng hát",
  ],
  [
    "night moon stars star dream dreams sleep sky đêm trăng sao tối bóng khuya mơ ngủ trời nhớ xa buồn cô đơn",
    "Sao rơi trên mái nhà|Sao rơi trên vai em|Trăng treo bên cửa nhỏ|Trăng treo bên đồi xa|Mơ một đêm dịu êm|Mơ một ngày gặp lại|Em ngủ trong tiếng đàn|Em ngủ trong vòng tay",
  ],
  [
    "sea rain water river waves wave ocean boat storm biển mưa nước sóng sông bờ thuyền xa cát đại dương bão",
    "Sóng xô bờ cát trắng|Sóng xô bờ mi em|Thuyền về trong mưa bay|Thuyền về trong chiều tím|Mưa rơi trên biển vắng|Mưa rơi trên đường về|Ta đi tìm tiếng sóng|Ta đi tìm mùa hè",
  ],
  [
    "love flower flowers heart rose smile friend spring yêu tình tim hồng hoa môi bạn nhau gặp ôm xuân nụ cười",
    "Hoa nghiêng bên lối về|Hoa nghiêng bên vai anh|Em cười như mùa xuân|Em cười như ngày ấy|Ta cùng nhau đi mãi|Ta cùng nhau qua phố|Mình thương nhau từ đó|Mình thương nhau thật lâu",
  ],
];
function classify(text, fallback) {
  const words =
    text
      .toLowerCase()
      .normalize()
      .match(/\p{L}+/gu) || [];
  const scores = themes.map(([keys]) => {
    let tokens = keys.split(" ");
    return words.reduce(
      (v, w) => v + (tokens.includes(w) ? Math.log(1 + 80 / tokens.length) : 0),
      0,
    );
  });
  return Math.max(...scores) ? scores.indexOf(Math.max(...scores)) : fallback;
}
function localHint(lyrics) {
  let topic = classify(lyrics, Math.floor(Math.random() * 4));
  let phrases = themes[topic][1].split("|").map((l) => l.split(" "));
  let pick = (a) => a[Math.floor(Math.random() * a.length)];
  let line = () => {
    let out = [pick(phrases)[0]];
    for (let j = 1; j < 5; j++)
      out.push(pick(phrases.filter((p) => p[j - 1] === out[j - 1]))[j]);
    return out.join(" ");
  };
  const first = line();
  let second = line();
  for (let i = 0; i < 10 && first[0] === second[0]; i++) second = line();
  return first + "\n" + second;
}
function melodyModel(hash, minor) {
  const patterns = (
    minor
      ? "43212310 21012321 34321210 54323432 01232100 32345432"
      : "01232345 23543210 02352432 34325432 23432120 02453453"
  ).split(" ");
  let out = [];
  for (let i = 0; i < 48; i++) {
    let j = i % 8;
    hash = (Math.imul(hash, 1664525) + 1013904223) >>> 0;
    const pool = j
      ? patterns.filter((a) => +a[j - 1] === out[i - 1])
      : patterns;
    out.push(+pool[hash % pool.length][j]);
  }
  return out;
}
function artwork(hash, lyrics) {
  let theme = classify(lyrics, hash % 4);
  if (!theme) return label(hash);
  const bg = ["", "#354f63", "#a3dbea", "#bce5ea"][theme];
  let base = path("M0 0H300V300H0Z", bg);
  if (theme === 1)
    return (
      base +
      rep(34, (i) => dot((i * 53) % 300, (i * 137) % 205, 1 + (i % 3), milk)) +
      dot(110, 96, 56, milk) +
      dot(130, 80, 52, bg) +
      path("M0 200Q140 90 300 197V300H0", "#74b5c9") +
      path("M0 171Q170 274 300 168V300H0", "#496e81") +
      group(108, 168, 0.93, sheep(2))
    );
  if (theme === 2)
    return (
      base +
      dot(115, 93, 48, "#fffced") +
      group(142, 69, 0.64, cloud) +
      rep(5, (i) =>
        group(
          0,
          141 + i * 32,
          1,
          path(
            "M0 0Q60 -35 150 0T300 0V180H0",
            ["#8ac9dc", "#74b5c9", "#53889e", "#496e81", "#496e81"][i],
          ),
        ),
      ) +
      path("M71 194H205L174 221H98Z", "#ed697d") +
      group(81, 138, 0.63, sheep(hash % 5)) +
      path("M184 194V89L244 172H184Z", milk, "#354f63", 4)
    );
  return (
    base +
    rep(18, (i) =>
      group(
        (i * 47) % 300,
        (i * 83) % 300,
        0.5 + (i % 4) * 0.25,
        path(
          "M0 16Q-32 -5 -12 -13Q-4 -16 0 -5Q12 -24 19 -7Q23 2 0 16",
          i % 2 ? red : milk,
        ),
      ),
    ) +
    path("M0 205Q180 144 300 220V300H0", "#ed697d") +
    group(21, 130, 1.1, sheep(0)) +
    group(156, 125, 1.1, sheep(1, -1))
  );
}
