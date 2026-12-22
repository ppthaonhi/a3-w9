// Aggregate evidence on screen and in exports. Review notes stay on this device.
const studioResearch = (() => {
  const state = {
    days: "7",
    device: "all",
    mode: "all",
    tab: new URLSearchParams(location.search).get("view") || "guitar",
    section: "all",
    sort: "desc",
    actor: "all",
    scene: "all",
  };
  const L = (s) => {
    const [en, vi] = s.split("|");
    return tr(en, vi || en);
  };
  const labels = {
    guitar: "Guitar",
    devices: "Devices|Thiết bị",
    clicks: "Clicks & timing|Lượt bấm & thời gian",
    roles: "By role|Theo vai trò",
    language: "Languages|Ngôn ngữ",
    steps: "Journey|Hành trình",
    tech: "Performance|Hiệu năng",
    fans: "Audience|Khán giả",
    builds: "Releases|Phiên bản",
    review: "Review|Đánh giá",
  };
  if (!Object.hasOwn(labels, state.tab)) state.tab = "guitar";
  const names = {
    Unknown: "Unknown|Không rõ",
    Other: "Other|Khác",
    Landscape: "Landscape|Ngang",
    Portrait: "Portrait|Dọc",
    mouse: "Mouse|Chuột",
    touch: "Touch|Cảm ứng",
    pen: "Pen|Bút",
    key: "Keyboard|Bàn phím",
    sessions: "Sessions|Phiên",
    lobby: "Lobby|Sảnh",
    s1: "1 · Chords|1 · Hợp âm",
    s2: "2 · Lyrics|2 · Viết lời",
    s3: "3 · Bass",
    s4: "4 · Concert|4 · Biểu diễn",
    finish: "Finished|Hoàn tất",
    loopStart: "Start a loop|Bật vòng lặp",
    duoLink: "Duo invite opened|Mở link Duo",
    fanLink: "Concert pass opened|Mở vé xem",
    duoJoin: "Duo invite + join|Mở link và vào Duo",
    fanJoin: "Pass + join|Mở vé và vào xem",
    httpFail: "API failures|Lỗi API",
    lost: "Duo interrupted|Mất kết nối Duo",
    back: "Duo restored|Kết nối lại",
    audioFail: "Sample load failed|Lỗi tải âm thanh",
    playbackFail: "Concert preparation|Lỗi phối nhạc",
    exportFail: "Export failed|Lỗi xuất tệp",
    shareFail: "Share failed|Lỗi chia sẻ",
    jsError: "JavaScript",
    promiseError: "Unhandled promises|Lỗi bất đồng bộ",
    scriptError: "Script loading|Lỗi tải mã",
    firstLoop: "First loop|Vòng lặp đầu",
    nylon: "Guitar samples|Âm guitar",
    bass: "Bass samples|Âm bass",
    duo: "Duo round trip|Phản hồi Duo",
    input: "Press to next frame|Chạm đến khung hình sau",
    mix: "Concert mix|Phối nhạc",
    wait: "Guest wait|Khách chờ",
    heart: "Heart|Tim",
    clap: "Applause|Vỗ tay",
    rose: "Rose|Hoa hồng",
    fireworks: "Fireworks|Pháo hoa",
    rocket: "Rocket|Tên lửa",
    sheep: "Sheep|Cừu",
  };
  const label = (k) =>
    names[k]
      ? L(names[k])
      : doomeMetrics.names[k]
        ? tr(...doomeMetrics.names[k])
        : doomeMetrics.devices[k]
          ? tr(...doomeMetrics.devices[k])
          : k;
  const num = (n) =>
    n == null ? "—" : n.toLocaleString(lang, { maximumFractionDigits: 1 });
  const rate = (a, b) => (b ? num((100 * (a || 0)) / b) + "%" : "—");
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  const date = (ms) =>
    new Date(ms).toLocaleDateString(lang, { timeZone: "Asia/Ho_Chi_Minh" });
  const fmt = (ms) =>
    ms == null ? "—" : ms < 1000 ? num(ms) + " ms" : num(ms / 1000) + " s";
  const mean = (t) => (t?.n ? fmt(t.ms / t.n) : "—");
  const tip = (t) => `<p>${esc(L(t))}</p>`;
  const card = (k, v, n = "") =>
    `<article><small>${esc(L(k))}</small><strong>${esc(v)}</strong>${n ? tip(n) : ""}</article>`;
  const box = (title, content, wide = false) =>
    `<section class="${wide ? "rw" : ""}"><h3>${esc(L(title))}</h3>${content}</section>`;
  const bars = (rows) => {
    const max = Math.max(1, ...rows.map((r) => r[1]));
    return rows.length
      ? rows
          .map(
            ([k, n]) =>
              `<div class="rline"><span>${esc(k)}</span><i><b style="width:${(100 * n) / max}%"></b></i><em>${num(n)}</em></div>`,
          )
          .join("")
      : tip("No observations yet|Chưa có dữ liệu");
  };
  const table = (head, rows) =>
    `<div class="rtable"><table><thead><tr>${head.map((k) => `<th>${esc(L(k))}</th>`).join("")}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((cell) => `<td>${esc(cell)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  function compare(title, obj) {
    return box(
      title,
      table(
        [
          "Group|Nhóm",
          "Starts|Bắt đầu",
          "Completed|Xong",
          "Rate|Tỉ lệ",
          "Dropped|Bỏ",
          "Drop %|% bỏ",
          "Loop %|% lặp",
          "Mean time|TB thời gian",
        ],
        Object.entries(obj).map(([k, v]) => [
          label(k),
          v.starts,
          v.complete,
          rate(v.complete, v.starts),
          v.dropped,
          rate(v.dropped, v.starts),
          k === "Legacy" ? "—" : rate(v.loops, v.starts),
          mean({ ms: v.ms, n: v.starts }),
        ]),
      ),
      true,
    );
  }
  const sections = [
    "Lobby|Sảnh",
    "1 · Chords|1 · Hợp âm",
    "2 · Lyrics|2 · Lời",
    "3 · Bass",
    "4 · Concert|4 · Biểu diễn",
    "Other screens|Màn khác",
  ];
  function clicks(d) {
    if (!d.interactions)
      return tip("Waiting for the new report|Đang chờ báo cáo mới");
    const all = d.interactions;
    const selected =
      state.section === "all" ? all : [all[Number(state.section)]];
    function combine(kind) {
      const totals = {};
      for (const a of selected)
        for (const [k, x] of Object.entries(a[kind])) {
          const t = (totals[k] ??= {
            n: 0,
            ms: 0,
            timed: 0,
            hold: 0,
            released: 0,
            hours: {},
          });
          for (const field of ["n", "ms", "timed", "hold", "released"])
            t[field] += x[field];
          for (const [h, n] of Object.entries(x.hours))
            t.hours[h] = (t.hours[h] || 0) + n;
        }
      return Object.entries(totals).sort((a, b) => b[1].n - a[1].n);
    }
    const targets = combine("targets"),
      features = combine("features");
    const ranked = targets.filter(([k]) => !["button", "surface"].includes(k));
    function highlight(title, index) {
      const n = ranked.filter(([, x]) => x.n > 0).at(index)?.[1].n;
      const tied = ranked.filter(([, v]) => v.n === n);
      return card(
        title,
        tied.length
          ? (doomeMetrics.names[tied[0][0]]
              ? tr(...doomeMetrics.names[tied[0][0]])
              : tied[0][0]) + (tied.length > 1 ? " +" + (tied.length - 1) : "")
          : "—",
        n != null ? num(n) + tr(" presses", " lượt") : "",
      );
    }
    function rows(items, physical) {
      if (physical && state.sort === "zero") {
        items = ranked.filter(([, x]) => x.n === 0);
        if (!items.length)
          return tip(
            "Every listed control has presses.|Mọi nút trong danh sách đều có lượt bấm.",
          );
      }
      const head = [
        "Control|Thao tác",
        "Count|Lượt",
        "Timed|Có giờ",
        "Avg. elapsed|TB từ lúc vào",
        "Peak hour · VN|Giờ cao điểm",
      ];
      if (physical) head.push("Mean hold|Giữ TB", "Releases|Lượt thả");
      if (!items.length) return tip("No activity yet|Chưa có thao tác");
      return table(
        head,
        (state.sort === "asc" ? items.slice().reverse() : items).map(
          ([key, x]) => {
            const peak = Math.max(0, ...Object.values(x.hours));
            const hours = Object.keys(x.hours).filter(
              (h) => x.hours[h] === peak,
            );
            const name = doomeMetrics.names[key]
              ? tr(...doomeMetrics.names[key])
              : key;
            const hour = peak
              ? hours[0].padStart(2, "0") +
                ":00" +
                (hours.length > 1 ? " +" + (hours.length - 1) : "")
              : "—";
            return [
              name,
              num(x.n),
              num(x.timed),
              x.timed ? fmt(x.ms / x.timed) : "—",
              hour,
              ...(physical
                ? [x.released ? fmt(x.hold / x.released) : "—", num(x.released)]
                : []),
            ];
          },
        ),
      );
    }
    const hours = Array.from({ length: 24 }, (_, h) => [
      String(h).padStart(2, "0") + ":00",
      sum(targets.map(([, x]) => x.hours[h] || 0)),
    ]);
    return (
      all
        .slice(1, 5)
        .map((x, i) => card(sections[i + 1], num(x.clicks), "Presses|Lượt bấm"))
        .join("") +
      box(
        "Explore a stage|Xem theo chặng",
        buttons("section", { all: "All screens|Tất cả", ...sections }) +
          tip(
            "Stage totals include menus during tracked runs and taps on the background. Guest screens and unassigned menus are separate.|Tổng từng chặng gồm cả chạm nền và menu trong lượt chơi. Màn khách và menu chưa xác định chặng được tính riêng.",
          ),
        true,
      ) +
      card(
        "Total presses|Tổng lượt bấm",
        num(sum(selected.map((x) => x.clicks))),
      ) +
      highlight("Most pressed|Bấm nhiều nhất", 0) +
      highlight("Least pressed · ≥1|Ít nhất · ≥1", -1) +
      card(
        "Feature uses|Lượt dùng tính năng",
        num(sum(features.map(([, x]) => x.n))),
      ) +
      box(
        "Buttons & touch targets|Nút và vùng chạm",
        buttons("sort", {
          desc: "Most first|Nhiều trước",
          asc: "Least first|Ít trước",
          zero:
            "Zero presses (" +
            ranked.filter(([, x]) => !x.n).length +
            ")|Chưa bấm (" +
            ranked.filter(([, x]) => !x.n).length +
            ")",
        }) +
          tip(
            "Zero means no tracked press for these filters. Some controls appear only in menus or specific game states. +N indicates ties. Times start at stage entry, excluding idle and hidden time. Hold uses completed presses in one batch.|0 là chưa ghi nhận lượt bấm theo bộ lọc. Một số nút chỉ xuất hiện trong menu hoặc ở bước nhất định. +N là số nút đồng hạng. Thời gian tính từ lúc vào chặng, trừ thời gian nghỉ và ẩn tab. Thời gian giữ chỉ tính lần nhấn và thả trong cùng gói.",
          ) +
          rows(targets, true),
        true,
      ) +
      box(
        "Feature use|Sử dụng tính năng",
        tip(
          "An action may trigger several features. Timing begins with R49. Hours use UTC+7.|Một thao tác có thể kích hoạt nhiều tính năng. Thời gian bắt đầu ghi từ R49, theo giờ Việt Nam.",
        ) + rows(features, false),
        true,
      ) +
      box(
        "Presses by hour · UTC+7|Lượt bấm theo giờ Việt Nam",
        bars(hours.filter(([, n]) => n)),
        true,
      )
    );
  }
  function roleReport(d) {
    const labels = {
      Guest: "Guest|Khán giả",
      Solo: "Solo",
      Duo1: "Duo 1",
      Duo2: "Duo 2",
      DuoUnknown: "Duo · seat unknown|Duo · chưa rõ vị trí",
      Other: "Unassigned|Chưa phân vai",
    };
    const actors = Object.keys(labels).filter(
      (k) => state.actor === "all" || state.actor === k,
    );
    const get = (k) => d.roles?.[k]?.[state.scene];
    const value = (role, type, k) => get(role)?.[type]?.[k] || 0;
    const matrix = (type) => {
      const keys = [
        ...new Set(actors.flatMap((k) => Object.keys(get(k)?.[type] || {}))),
      ];
      const total = (k) => sum(actors.map((r) => value(r, type, k)));
      keys.sort((a, b) => total(b) - total(a));
      return keys.length
        ? table(
            [
              type === "targets"
                ? "Button or area|Nút hoặc vùng"
                : "Action|Thao tác",
              ...actors.map((k) => labels[k]),
            ],
            keys.map((key) => [
              label(key),
              ...actors.map((k) => (get(k) ? num(value(k, type, key)) : "—")),
            ]),
          )
        : tip(
            "No tracked activity for these filters.|Chưa ghi nhận thao tác theo bộ lọc này.",
          );
    };
    const screens = {
      all: "All screens|Mọi màn hình",
      waiting: "Waiting room|Phòng chờ",
      audience: "Audience|Khán đài",
      s1: sections[1],
      s2: sections[2],
      s3: sections[3],
      s4: sections[4],
      other: "Lobby & other|Sảnh và khác",
    };
    return (
      box(
        "Compare roles|So sánh vai trò",
        buttons("actor", { all: "Compare all|So sánh tất cả", ...labels }) +
          buttons("scene", screens) +
          tip(
            "Duo 1 and 2 follow seats from R51. Earlier Duo activity stays separate. Unassigned includes visits before choosing a mode. A dash means no sample.|Duo 1 và 2 theo vị trí trong phòng từ R51. Lượt Duo cũ được tách riêng. Chưa phân vai gồm cả lúc chưa chọn chế độ. Dấu gạch ngang là chưa có mẫu.",
          ),
        true,
      ) +
      actors
        .filter(
          (k) => !["Other", "DuoUnknown"].includes(k) || actors.length === 1,
        )
        .map((k) => {
          const x = get(k);
          const top = Object.entries(x?.targets || {})
            .filter(([key]) => !["surface", "button"].includes(key))
            .sort((a, b) => b[1] - a[1])[0];
          const focus = top ? " · " + label(top[0]) + " × " + num(top[1]) : "";
          return card(
            labels[k],
            x ? num(x.clicks) + tr(" presses", " lượt bấm") : "—",
            x
              ? num(x.visits) +
                  " sessions · " +
                  fmt(x.ms) +
                  " active" +
                  focus +
                  "|" +
                  num(x.visits) +
                  " phiên · " +
                  fmt(x.ms) +
                  " hoạt động" +
                  focus
              : "No samples|Chưa có mẫu",
          );
        })
        .join("") +
      box(
        "Button presses & taps|Lượt bấm và chạm",
        tip(
          "Physical presses, including background taps. Open Clicks & timing to see controls with no presses across all roles.|Tính cả chạm nền. Xem mục Lượt bấm và thời gian để tìm nút chưa ai bấm ở mọi vai trò.",
        ) + matrix("targets"),
        true,
      ) +
      box(
        "Feature use|Tính năng đã dùng",
        tip(
          "Activations include keyboard actions. One press can trigger several actions. Do not add the two tables.|Bao gồm thao tác bàn phím. Một lần bấm có thể kích hoạt nhiều tính năng. Không cộng hai bảng.",
        ) + matrix("features"),
        true,
      )
    );
  }
  function content(d, tab) {
    const {
      guitar: g,
      funnel: f,
      counts: c,
      times: t,
      survey: q,
      audience: a,
      live,
      features: use,
    } = d;
    const list = (keys, obj) =>
      bars(keys.split(" ").map((k) => [label(k), obj[k] || 0]));
    const answers = (k) =>
      box(
        tr(...doomeMetrics.questions[k][0]),
        bars(q[k].map((n, i) => [tr(...doomeMetrics.questions[k][i + 1]), n])),
      );
    const chordsOf = (k) =>
      k
        .split("-")
        .map((i) => chords[i])
        .join(" → ");
    switch (tab) {
      case "roles":
        return roleReport(d);
      case "language": {
        const langName = (k) =>
          k === "en" ? "English" : k === "vi" ? "Tiếng Việt" : label(k);
        const chart = (k) =>
          bars((d.breakdown[k] || []).map(([key, n]) => [langName(key), n]));
        const known = sum(
          (d.breakdown.language || [])
            .filter(([k]) => k !== "Unknown")
            .map(([, n]) => n),
        );
        return (
          box(
            "Game language|Ngôn ngữ game",
            chart("language") +
              tip(
                "Known for " +
                  known +
                  " of " +
                  d.visitors +
                  " tracked browsers.|Đã biết ngôn ngữ của " +
                  known +
                  " trên " +
                  d.visitors +
                  " trình duyệt.",
              ),
          ) +
          box(
            "Browser language|Ngôn ngữ trình duyệt",
            chart("browserLanguage") +
              tip(
                "Latest sample per tracked browser. Older releases are unknown.|Mẫu gần nhất của mỗi trình duyệt. Bản cũ được ghi là không rõ.",
              ),
          ) +
          box(
            "Activity by game language|Hoạt động theo ngôn ngữ game",
            table(
              [
                "Language|Ngôn ngữ",
                "Presses|Lượt bấm",
                "Active time|Thời gian hoạt động",
              ],
              Object.entries(d.languages || {}).map(([k, v]) => [
                langName(k),
                num(v.clicks),
                fmt(v.ms),
              ]),
            ) +
              tip(
                "Actions follow the language in use at the time. Language does not indicate location.|Thao tác được tính theo ngôn ngữ đang dùng lúc đó. Ngôn ngữ không cho biết vị trí địa lý.",
              ),
            true,
          )
        );
      }
      case "guitar":
        return (
          card(
            "Progressions|Vòng hợp âm",
            num(g.samples),
            "Latest valid selection per run|Lựa chọn hợp lệ cuối mỗi lượt",
          ) +
          card(
            "First loop|Nghe thử lần đầu",
            mean(t.firstLoop),
            "Stage 1 · n = " + (t.firstLoop?.n || 0),
          ) +
          card(
            "Clear change|Nghe rõ thay đổi",
            rate(q.guitar[0], sum(q.guitar.slice(0, 3))),
            "Survey · n = " + sum(q.guitar.slice(0, 3)),
          ) +
          card(
            "Guitar WAV|Xuất WAV guitar",
            rate(f.guitarExport, f.s4),
            (f.guitarExport || 0) + " / " + (f.s4 || 0) + " · Stage 4",
          ) +
          box(
            "Chord frequency|Tần suất hợp âm",
            bars(g.chords.map(([k, n]) => [chordsOf(k), n])),
          ) +
          box(
            "Top progressions|Vòng hợp âm phổ biến",
            bars(g.progressions.map(([k, n]) => [chordsOf(k), n])),
          ) +
          box(
            "Picking technique|Kỹ thuật đàn",
            bars(g.style.map(([k, n]) => [label("guitar_" + k), n])),
          ) +
          box(
            "Tempo · BPM",
            bars(
              g.tempo.map(([k, n]) => [
                k === "180" ? k : k + "–" + (+k + 9),
                n,
              ]),
            ),
          ) +
          box(
            "Guitar actions|Thao tác guitar",
            list("sheep add replace reorder remove loopStart tempo", {
              ...use,
              loopStart: c.loopStart,
            }) +
              tip(
                "WAV counts sessions that generated a file. Saving to disk is unobservable.|WAV tính phiên tạo được tệp. Trình duyệt không xác nhận lưu xuống máy.",
              ),
          ) +
          answers("goal")
        );
      case "clicks":
        return clicks(d);
      case "devices":
        return (
          box(
            "Device & brand · browsers|Thiết bị và hãng · số trình duyệt",
            tip(
              "Players can specify their brand and computer type in Settings. Unidentified computers include both laptops and desktop PCs.|Người chơi có thể chọn hãng và loại máy trong Cài đặt. Máy tính chưa rõ loại gồm cả laptop và máy bàn.",
            ) +
              table(
                [
                  "Device|Thiết bị",
                  "Brand|Hãng",
                  "Total|Tổng",
                  "Detected|Nhận diện",
                  "Self-reported|Tự chọn",
                  "Unknown|Chưa rõ",
                ],
                Object.entries(d.hardware || {})
                  .flatMap(([k, brands]) =>
                    Object.entries(brands).map(([b, n]) => [
                      k === "Computer"
                        ? tr(
                            "Computer · unspecified",
                            "Máy tính · chưa rõ loại",
                          )
                        : k === "PC"
                          ? tr("Desktop PC", "Máy bàn")
                          : label(k),
                      label(b),
                      n.detected + n.reported + n.unknown,
                      n.detected,
                      n.reported,
                      n.unknown,
                    ]),
                  )
                  .sort((a, b) => b[2] - a[2]),
              ),
            true,
          ) +
          [
            ["os", "Operating system|Hệ điều hành"],
            ["browser", "Browser|Trình duyệt"],
            ["brand", "Manufacturer|Hãng máy"],
            ["model", "Model · ≥3 browsers|Dòng máy · ≥3 trình duyệt"],
            ["orientation", "Screen orientation|Hướng màn hình"],
            ["size", "Viewport width · CSS px|Chiều rộng · CSS px"],
          ]
            .map(([k, title]) =>
              box(title, bars(d.breakdown[k].map(([v, n]) => [label(v), n]))),
            )
            .join("") +
          box(
            "Input events|Lượt thao tác",
            list("mouse touch key pen", d.input),
          ) +
          box(
            "Coverage|Phạm vi",
            tip(
              "Latest observation per browser. Models depend on browser support. Small groups are pooled under Other. Desktop includes laptops.|Mỗi trình duyệt tính theo lần gần nhất. Dòng máy tùy trình duyệt. Nhóm nhỏ gộp vào Khác. Desktop gồm cả laptop.",
            ),
          ) +
          compare("Runs by device|Lượt chơi theo thiết bị", d.devices) +
          compare("Runs by OS|Lượt chơi theo hệ điều hành", d.platforms)
        );
      case "steps":
        return (
          box(
            "Reach by session|Số phiên có từng hành động",
            list(
              "sessions lobby create s1 add loopStart s2 pin s3 bassNote s4 finish export share",
              f,
            ) +
              tip(
                "One count per session per action. Steps can be skipped or repeated. A mode filter keeps sessions that reached that mode.|Mỗi bước tính một lần mỗi phiên. Có thể bỏ qua hoặc lặp lại. Lọc chế độ giữ các phiên có chơi chế độ đó.",
              ),
            true,
          ) +
          box(
            "Invitation links|Link mời",
            list("duoLink duoJoin fanLink fanJoin", f) +
              tip(
                "QR and shared links open the same address. An open does not guarantee a join.|QR và link cùng địa chỉ. Mở link chưa chắc đã vào phòng.",
              ),
          ) +
          box(
            "Creative tools|Công cụ sáng tác",
            list(
              "draft saveDraft restore ask accept record riff playlist",
              use,
            ),
          )
        );
      case "tech":
        return (
          card(
            "API success|API thành công",
            rate(c.httpOK, (c.httpOK || 0) + (c.httpFail || 0)),
            num(c.httpOK || 0) + " OK",
          ) +
          card(
            "Duo restored|Kết nối lại Duo",
            num(c.back || 0),
            L("Interruptions · |Gián đoạn · ") + (c.lost || 0),
          ) +
          card("Duo request|Yêu cầu Duo", mean(t.duo)) +
          card("Input|Thao tác", mean(t.input)) +
          box(
            "Release health|Tình trạng từng phiên bản",
            table(
              [
                "Release|Phiên bản",
                "API requests|Yêu cầu API",
                "Failed|Thất bại",
                "Failure rate|Tỷ lệ lỗi",
                "Script errors|Lỗi mã",
                "Unnamed controls · presses|Lượt bấm nút chưa gắn nhãn",
                "Label coverage|Tỷ lệ đã gắn nhãn",
              ],
              Object.entries(d.diagnostics || {})
                .sort(([a], [b]) => Number(b.slice(1)) - Number(a.slice(1)))
                .map(([v, h]) => [
                  v,
                  num(h.requests),
                  num(h.failures),
                  rate(h.failures, h.requests),
                  num(h.scriptErrors),
                  num(h.unnamed),
                  rate(h.controls - h.unnamed, h.controls),
                ]),
            ) +
              tip(
                "Compare releases with similar traffic. Coverage excludes background taps. Missing labels can make buttons look unused. Script errors include rejected promises and load failures.|So sánh các bản có lượng truy cập tương đương. Độ phủ loại trừ chạm nền. Thiếu nhãn có thể khiến nút trông như chưa được bấm. Lỗi mã gồm lỗi tải và lỗi bất đồng bộ.",
              ),
            true,
          ) +
          box(
            "Timings|Thời gian",
            table(
              ["Metric|Chỉ số", "n", "Mean|Trung bình"],
              doomeMetrics.timings.map((k) => [
                k.startsWith("render") ? "Stage " + k.slice(-1) : label(k),
                t[k]?.n || 0,
                mean(t[k]),
              ]),
            ) +
              tip(
                "Stage entry to second frame. Duo includes server wait. API counts game and studio HTTP requests during measured play.|Từ lúc vào chặng đến khung hình thứ hai. Duo gồm thời gian chờ máy chủ. API tính yêu cầu HTTP game và studio trong lúc đo.",
              ),
          ) +
          box(
            "Failures|Lỗi",
            list(
              "httpFail lost audioFail playbackFail exportFail shareFail jsError promiseError scriptError",
              c,
            ),
          ) +
          box("Failures by device|Lỗi theo thiết bị", bars(d.errors), true)
        );
      case "fans":
        return (
          card("Joined|Đã vào", num(a.sessions)) +
          card("Ready|Sẵn sàng", rate(a.ready, a.sessions)) +
          card(
            "Wait to play|Chờ đến khi phát",
            mean(t.wait),
            "n = " + (t.wait?.n || 0),
          ) +
          card(
            "Watched → created|Xem → sáng tác",
            rate(a.converted, a.finished),
            a.converted + " / " + a.finished,
          ) +
          box(
            "Guest sessions|Phiên khách",
            bars(
              [
                ["Joined|Tham gia", a.sessions],
                ["Ready|Sẵn sàng", a.ready],
                ["Playback started|Bắt đầu nghe", a.watched],
                ["Reached end|Đến cuối bài", a.finished],
                ["Started Stage 1|Bắt đầu chặng 1", a.converted],
                ["No playback after 30 min|Không phát sau 30 phút", a.left],
              ].map(([k, n]) => [L(k), n]),
            ),
          ) +
          box(
            "Reactions|Biểu cảm",
            list("heart rose clap fireworks rocket sheep", c),
          ) +
          box(
            "Live now · all devices|Trực tiếp · mọi thiết bị",
            tip(
              L("Active concerts · |Buổi diễn hoạt động · ") +
                live.shows +
                "   /   " +
                L("Musician slots per show · |Vị trí chơi mỗi buổi · ") +
                num(live.shows ? live.musicians / live.shows : null) +
                "   /   " +
                L("Ready guests per show · |Khách sẵn sàng mỗi buổi · ") +
                num(live.shows ? live.fans / live.shows : null),
            ),
            true,
          )
        );
      case "builds":
        return (
          compare("Release comparison|So sánh phiên bản", d.versions) +
          box(
            "Reading the results|Cách đọc",
            tip(
              "Runs are grouped by first observation in this window. Completed means all four stages and a natural ending. Unfinished runs count as dropped after 30 minutes. Legacy rows lack a release tag. Loop rate measures runs with a loop start. Compare similar audiences and include sample sizes.|Phân nhóm theo ghi nhận đầu trong kỳ. Hoàn thành cần đủ bốn chặng và hết bài. Lượt dở được tính bỏ sau 30 phút. Legacy là dữ liệu thiếu mã phiên bản. Tỉ lệ lặp tính lượt bật nghe thử. So sánh nhóm tương đồng và ghi cỡ mẫu.",
            ),
            true,
          )
        );
      case "review":
        return (
          box(
            "Feedback themes · ranked by votes|Nhóm phản hồi · xếp theo lượt chọn",
            bars(
              q.obstacle
                .map((v, i) => [
                  tr(...doomeMetrics.questions.obstacle[i + 1]),
                  v,
                ])
                .slice(1)
                .filter((x) => x[1] > 0)
                .sort((a, b) => b[1] - a[1]),
            ) +
              tip(
                "Use a playtest to verify the cause before choosing a fix. Each survey records one main obstacle.|Mỗi phiếu ghi một trở ngại chính. Kiểm chứng nguyên nhân khi chơi thử trước khi chọn cách sửa.",
              ),
          ) +
          box(
            "Next iteration|Vòng thử tiếp theo",
            tip(
              "List one change per line in priority order. Include evidence, impact, effort, owner and success measure. Compare matched date windows in Progress.|Mỗi dòng là một thay đổi theo ưu tiên. Ghi bằng chứng, tác động, công sức, người làm và tiêu chí đạt. So sánh hai kỳ tương đương trong Tiến độ.",
            ),
          ) +
          answers("obstacle") +
          answers("priority") +
          answers("guitar") +
          answers("again") +
          box(
            "Observed behaviour|Hành vi quan sát",
            list("s1 loopStart s2 pin s3 bassNote s4 finish", f),
          ) +
          box(
            "Team decisions|Quyết định của nhóm",
            tip(
              "Compare survey themes with play data. Record impact, effort, owner and reason. Notes stay in this browser and are included in print.|Đối chiếu khảo sát với hành vi. Ghi tác động, công sức, người làm và lý do. Ghi chú lưu trong trình duyệt và có trong bản in.",
            ) +
              ["Now|Làm ngay", "Later|Để sau", "Keep unchanged|Giữ nguyên"]
                .map(
                  (k, i) =>
                    `<label>${L(k)}<textarea maxlength="1200" data-decision="${i}">${esc(note(i))}</textarea></label>`,
                )
                .join(""),
          )
        );
    }
  }

  const key = (i) => "doome.review." + doomeMetrics.release + "." + i;
  const note = (i) => {
    try {
      return localStorage.getItem(key(i)) || "";
    } catch {
      return "";
    }
  };
  document.getElementById("backArea").addEventListener("input", (e) => {
    const i = e.target.dataset.decision;
    if (i === undefined) return;
    try {
      localStorage.setItem(key(i), e.target.value);
    } catch {
      e.target.title = L("Cannot save|Không lưu được");
    }
  });
  const path = () =>
    "research?" +
    new URLSearchParams({
      days: state.days,
      mode: state.mode,
      device: state.device,
    });
  function buttons(k, items) {
    return `<div class="rgroup">${Object.entries(items)
      .map(
        ([v, l]) =>
          `<button data-r="${k}" data-val="${v}" aria-pressed="${state[k] === v}">${esc(L(l))}</button>`,
      )
      .join("")}</div>`;
  }
  function summary(d) {
    return `<p>${date(d.start)} – ${date(d.now)} · UTC+7 · ${d.device} · ${d.mode} · ${L("Tagged browsers|Trình duyệt đã ghi nhận")} ${d.visitors} · ${d.since ? L("First tagged sample in range|Mẫu có nhãn đầu kỳ") + " " + date(d.since) : L("No release samples|Chưa có dữ liệu phiên bản")}${d.truncated ? L(" · Latest 15,000 batches only. Narrow the date range.| · Chỉ 15.000 gói gần nhất. Hãy thu hẹp thời gian.") : ""}</p>`;
  }
  function render(d) {
    return `<div class="research"><div class="rtools">${buttons("tab", labels)}<a class="reportJump" href="?tab=5&view=heatmap">${tr("Stage heatmaps", "Bản đồ từng chặng")} ↗</a><div><button data-r="csv">CSV ↓</button><button data-r="print">PDF ↓</button></div></div>
 <div class="rtools">${buttons("days", { 1: "1d", 7: "7d", 14: "14d", 30: "30d", 90: "90d" })}${buttons("device", { all: "All devices|Mọi thiết bị", mobile: "Mobile", tablet: "Tablet", desktop: "Desktop", other: "Other|Khác" })}${["fans", "roles"].includes(state.tab) ? "" : buttons("mode", { all: "All|Tất cả", Solo: "Solo", Duo: "Duo" })}</div>
 ${summary(d)}${!d.instrumented ? tip("No new telemetry in this selection. New counters are unavailable until someone plays this release.|Chưa có mẫu đo mới cho bộ lọc này. Các bộ đếm mới cần lượt chơi ở phiên bản này.") : ""}
 <div class="rgrid">${content(d, state.tab)}</div></div>`;
  }
  function action(button, d) {
    const { r, val } = button.dataset;
    if (r === "print") {
      const w = window.open("", "_blank");
      if (!w) {
        toast(L("Allow pop-ups to print|Cho phép cửa sổ bật lên để in"));
        return;
      }
      w.document.write(
        `<!doctype html><meta charset="utf-8"><title>DOOME · Research</title><style>body{font:14px system-ui;color:#18243e}h2{break-before:page}h2:first-of-type{break-before:auto}h3{color:#314784}section,article{break-inside:avoid;margin:12px 0}article{display:flex;gap:14px;align-items:center}td,th,.rline{padding:4px;border-bottom:1px solid #ddd}table{width:100%;text-align:left}.rline{display:flex;justify-content:space-between}p,pre{white-space:pre-wrap;overflow-wrap:anywhere}</style><h1>DOOME · Research</h1>${summary(d)}${Object.keys(
          labels,
        )
          .filter((k) => !["fans", "roles"].includes(k) || d.mode === "all")
          .map((k) => `<h2>${L(labels[k])}</h2>${content(d, k)}`)
          .join("")}`,
      );
      w.document.close();
      w.document.querySelectorAll("textarea").forEach((t) => {
        let p = w.document.createElement("pre");
        p.textContent = t.value;
        t.replaceWith(p);
      });
      w.focus();
      w.print();
      return;
    }
    if (r === "csv") {
      const rows = [["Metric", "Value"]];
      for (const [k, choices] of Object.entries(doomeMetrics.questions))
        choices
          .slice(1)
          .forEach((x, i) =>
            rows.push(["survey." + k + "." + i + ".label", tr(...x)]),
          );
      function flat(value, path) {
        if (value && typeof value === "object")
          for (const [k, v] of Object.entries(value))
            flat(v, path ? path + "." + k : k);
        else rows.push([path, value ?? ""]);
      }
      flat(d, "");
      chords.forEach((name, i) => rows.push(["chord." + i, name]));
      const csv = rows
        .map((row) =>
          row.map((v) => '"' + String(v).replaceAll('"', '""') + '"').join(","),
        )
        .join("\r\n");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(
        new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }),
      );
      a.download = "DOOME-research-" + state.days + "d.csv";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      return;
    }
    if (!Object.hasOwn(state, r)) return;
    state[r] = val;
    if (r === "tab") {
      query.set("view", val);
      history.replaceState(null, "", "?" + query);
    }
    if (["fans", "roles"].includes(state.tab) && state.mode !== "all") {
      state.mode = "all";
      return "load";
    }
    return ["tab", "section", "sort", "actor", "scene"].includes(r)
      ? "render"
      : "load";
  }
  return { path, render, action };
})();
