// Public reports receive counts only. All exports use the same aggregates.
const studioInsights = (() => {
  const { areas, names, devices } = doomeMetrics;
  const l = tr,
    label = (dict, key) => (dict[key] ? l(...dict[key]) : key);
  const fmt = (n) => Number(n || 0).toLocaleString(lang);
  const percent = (a, b) =>
    b
      ? (a / b).toLocaleString(lang, {
          style: "percent",
          maximumFractionDigits: 1,
        })
      : "—";
  const clock = (ms) => {
    let sec = Math.round(ms / 1000);
    if (!sec && ms > 0) return "<1s";
    if (sec >= 3600)
      return Math.floor(sec / 3600) + "h " + Math.floor((sec / 60) % 60) + "m";
    if (sec >= 60)
      return (
        Math.floor(sec / 60) + "m " + String(sec % 60).padStart(2, "0") + "s"
      );
    return sec + "s";
  };
  const avg = (n, d) => (d ? clock(n / d) : "—");
  const value = (k, n) => (k === "duration" ? clock(n) : fmt(n));
  const day = (d) => d.slice(8) + "/" + d.slice(5, 7);
  const hour = (h) => String(h).padStart(2, "0") + ":00";
  const sum = (a, k = "n") => a.reduce((t, x) => t + x[k], 0);
  const peak = (arr, k = "n") =>
    arr.reduce((best, x) => (x[k] > (best?.[k] || 0) ? x : best), null);
  const note = (text) => `<p class="iaNote">${text}</p>`;
  const empty = () =>
    `<div class="iaEmpty">${icon("AudioLines")}${l("No activity in this period", "Chưa có hoạt động trong khoảng này")}</div>`;
  const panel = (title, body, badge = "") =>
    `<div class="iaPanel"><div class="iaTitle"><h3>${title}</h3>${badge}</div>${body}</div>`;
  const chip = (key, id, text, on) =>
    `<button type="button" data-filter="${key}" data-value="${id}" aria-pressed="${on}">${text}</button>`;
  const group = (key, items) =>
    `<div class="iaPills">${items.map(([k, text]) => chip(key, k, text, String(state[key]) === String(k))).join("")}</div>`;
  const palette = ["#ed697d", "#57aeca", "#efbe45", "#6994c2", "#65bd96"];
  const metricTitles = () => ({
    visitors: l("Visitors", "Khách truy cập"),
    views: l("Page views", "Lượt xem trang"),
    visits: l("Sessions", "Phiên truy cập"),
    clicks: l("Clicks & taps", "Lượt bấm"),
    duration: l("Active time", "Thời gian hoạt động"),
  });
  const state = {
    days: 7,
    tab:
      new URLSearchParams(location.search).get("view") === "heatmap"
        ? "map"
        : query.get("view") === "browsers"
          ? "devices"
          : "trend",
    role: ["Guest", "Solo", "Duo1", "Duo2", "DuoUnknown"].includes(
      query.get("role"),
    )
      ? query.get("role")
      : "all",
    overlay: "on",
    metric: "visitors",
    area: query.get("area") || "chords",
    device: "all",
    channel: "all",
    rank: "n",
    selected: -1,
  };
  let data;
  function facts(items) {
    return `<div class="iaFacts">${items.map(([a, b]) => `<div><span>${a}</span><strong>${b}</strong></div>`).join("")}</div>`;
  }
  function metrics() {
    const t = data.totals,
      sub = [
        l("Active in 5 min", "Trong 5 phút") + " · " + fmt(t.active),
        l("Per session", "Mỗi phiên") +
          " · " +
          (t.visits
            ? (t.views / t.visits).toLocaleString(lang, {
                maximumFractionDigits: 2,
              })
            : "—"),
        l("2+ sessions", "Từ 2 phiên") + " · " + fmt(t.repeat),
        l("Touch", "Cảm ứng") + " · " + fmt(t.touch),
        l("Avg. session", "TB mỗi phiên") + " · " + avg(t.duration, t.visits),
      ];
    return `<div class="iaNumbers">${Object.entries(metricTitles())
      .map(
        ([k, text], i) =>
          `<button class="backMetric" style="--tone:${palette[i]}" data-filter="metric" data-value="${k}" aria-pressed="${state.metric === k}"><span>${text}</span><b>${value(k, t[k])}</b><small>${sub[i]}</small></button>`,
      )
      .join("")}</div>`;
  }
  function history() {
    const k = state.metric,
      series =
        data.days === 1
          ? Array.from(
              { length: 24 },
              (_, h) => data.hours.find((r) => r.h === h) || { h, [k]: 0 },
            )
          : data.series;
    const max = Math.max(1, ...series.map((r) => r[k])),
      top = peak(series, k);
    const idx =
      state.selected >= 0
        ? state.selected
        : top
          ? series.indexOf(top)
          : series.length - 1;
    const stamp = (i) => (data.days === 1 ? hour(i) : day(series[i].date));
    const chart = `<div class="iaReadout"><b>${stamp(idx)}</b> · ${value(k, series[idx][k])} ${metricTitles()[k].toLocaleLowerCase(lang)}</div>
    <div class="iaChart" style="--bars:${series.length};--tone:${palette[Object.keys(metricTitles()).indexOf(k)]}">
    ${series.map((d, i) => `<button data-filter="selected" data-value="${i}" aria-pressed="${idx === i}" title="${stamp(i)} · ${value(k, d[k])}" aria-label="${stamp(i)} · ${value(k, d[k])}"><i style="height:${d[k] ? Math.max(3, (100 * d[k]) / max) : 0}%"></i>${series.length <= 7 && d[k] ? `<small>${value(k, d[k])}</small>` : ""}</button>`).join("")}</div>
    <div class="iaAxis">${Array.from({ length: series.length === 7 ? 7 : 5 }, (_, i) => `<span>${stamp(Math.round((i * (series.length - 1)) / (series.length === 7 ? 6 : 4)))}</span>`).join("")}</div>`;
    return panel(
      metricTitles()[k] +
        l(
          data.days === 1 ? " by hour" : " by day",
          data.days === 1 ? " theo giờ" : " theo ngày",
        ),
      chart,
      `<small>${top ? l("Peak", "Cao nhất") + " · " + stamp(series.indexOf(top)) : l("No data", "Chưa có dữ liệu")}</small>`,
    );
  }
  function visitors() {
    const t = data.totals;
    return panel(
      l("New & returning", "Mới và quay lại"),
      `<div class="iaDonut"><div style="--part:${(100 * t.fresh) / (t.visitors || 1)}%;--remain:${t.visitors ? "#76dedf" : "#35405b"}"><b>${fmt(t.visitors)}</b></div>
    <ul>${[
      ["fresh", l("New", "Mới")],
      ["returning", l("Returning", "Quay lại")],
    ]
      .map(
        ([k, text], i) =>
          `<li><i style="background:${palette[i]}"></i>${text}<strong>${fmt(t[k])}</strong><small>${percent(t[k], t.visitors)}</small></li>`,
      )
      .join("")}</ul></div>` +
        note(
          l(
            "A browser counts once. Returning includes earlier visitors, a second session or a new opening of the game. Refreshing does not count as reopening.",
            "Mỗi trình duyệt chỉ tính một lần. Quay lại gồm khách đã vào trước kỳ, có từ 2 phiên hoặc mở lại game. Bấm tải lại trang không tính là mở lại.",
          ),
        ),
    );
  }
  function intensity(n, max) {
    if (!n) return "#25314e";
    return ["#404776", "#5366a4", "#657dd1", "#5ab6d1", "#82ead0", "#ffdb82"][
      Math.floor(5 * Math.sqrt(n / max))
    ];
  }
  function schedule() {
    const days = l(
      ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
      ["T2", "T3", "T4", "T5", "T6", "T7", "CN"],
    );
    const k = state.metric,
      max = peak(data.week, k)?.[k] || 1,
      busiest = peak(data.hours, k);
    let grid = `<div class="iaWeek"><span></span>${Array.from({ length: 24 }, (_, h) => `<span>${h % 3 ? "" : String(h).padStart(2, "0")}</span>`).join("")}`;
    for (let i = 0; i < 7; i++) {
      grid += `<span>${days[i]}</span>`;
      for (let h = 0; h < 24; h++) {
        const count =
          data.week.find((r) => r.weekday === i && r.h === h)?.[k] || 0;
        grid += `<i data-probe style="background:${intensity(count, max)}" title="${days[i]} · ${hour(h)} · ${value(k, count)}"></i>`;
      }
    }
    grid += "</div>";
    return panel(
      l("Activity by hour", "Hoạt động theo giờ"),
      grid +
        `<div class="iaProbe" aria-live="polite"></div>` +
        note(
          l("Vietnam time (UTC+7) · ", "Giờ Việt Nam (UTC+7) · ") +
            metricTitles()[k],
        ),
      `<small>${busiest ? l("Busiest", "Đông nhất") + " · " + hour(busiest.h) : ""}</small>`,
    );
  }
  function ranked(rows, dict = {}) {
    const max = peak(rows)?.n || 1;
    if (!rows.length) return empty();
    return `<div class="iaRanking">${rows.map((r, i) => `<div><span>${label(dict, r.name)}</span><i><b style="width:${(100 * r.n) / max}%;background:${palette[i % 5]}"></b></i><strong>${fmt(r.n)}</strong></div>`).join("")}</div>`;
  }
  function trend() {
    const t = data.totals;
    const buckets = l(
      ["Under 10s", "10–59s", "1–3m", "3–10m", "10m+"],
      ["Dưới 10 giây", "10–59 giây", "1–3 phút", "3–10 phút", "Từ 10 phút"],
    ).map((name, i) => ({
      name,
      n: data.lengths.find((r) => r.slot === i)?.n || 0,
    }));
    return (
      metrics() +
      (data.estimatedPeople == null
        ? ""
        : panel(
            l("Estimated people", "Số người ước tính") +
              " · " +
              fmt(data.estimatedPeople),
            note(
              l(
                "Based on " +
                  fmt(t.visitors) +
                  " browser IDs. Only browsers voluntarily paired in Settings count as one person. New and returning still count browser IDs.",
                "Dựa trên " +
                  fmt(t.visitors) +
                  " mã trình duyệt. Chỉ các trình duyệt tự liên kết trong Cài đặt được tính chung một người. Mới và quay lại vẫn tính theo trình duyệt.",
              ),
            ),
          )) +
      `<div class="iaSplit">${history()}${visitors()}${schedule()}${panel(l("Session length", "Thời lượng phiên"), ranked(buckets) + note(l("Active time per visitor", "Thời gian trung bình mỗi khách") + " · " + avg(t.duration, t.visitors)))}</div>` +
      note(
        l(
          "Select a metric above to update both charts. A page view is a game page load. Stage changes are counted in Screens. Sessions reset after 30 minutes of inactivity. Active time excludes hidden tabs and pauses after 60 seconds idle, except during concert playback.",
          "Chọn chỉ số phía trên để đổi cả hai biểu đồ. Mỗi lần tải game tính một lượt xem trang. Lượt đổi chặng nằm ở mục Màn hình. Phiên mới bắt đầu sau 30 phút không hoạt động. Thời gian dừng khi ẩn tab hoặc không thao tác 60 giây, trừ lúc nghe concert.",
        ),
      )
    );
  }
  function table(headings, rows) {
    if (!rows.length) return empty();
    return `<div class="iaScroll"><table><thead><tr>${headings.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((cell) => `<td>${cell}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  }
  function devicesView() {
    const m = metricTitles();
    function stats(title, rows, dict, isArea = false) {
      const max = peak(rows, "visitors")?.visitors || 1;
      return panel(
        title,
        table(
          [
            title,
            m.visitors,
            m.visits,
            isArea ? l("Opens", "Lượt mở") : m.views,
            m.clicks,
            m.duration,
            l("Avg. / session", "TB / phiên"),
          ],
          rows.map((r, i) => [
            `<div class="iaTrack" style="--tone:${palette[i % 5]};--len:${(r.visitors / max) * 100}%">${label(dict, r.name)}</div>`,
            fmt(r.visitors),
            fmt(r.visits),
            fmt(isArea ? r.opens : r.views),
            fmt(r.clicks),
            clock(r.duration),
            avg(r.duration, r.visits),
          ]),
        ),
      );
    }
    return (
      stats(l("Device", "Thiết bị"), data.devices, devices) +
      stats(l("Browser", "Trình duyệt"), data.browsers, {}) +
      (data.browserDetail?.length
        ? panel(
            l(
              "Unidentified apps and browsers",
              "Ứng dụng và trình duyệt chưa xác định",
            ),
            table(
              [
                l("Group", "Nhóm"),
                l("Device", "Thiết bị"),
                l("OS", "Hệ điều hành"),
                m.visitors,
                m.visits,
                m.views,
                m.clicks,
                m.duration,
              ],
              data.browserDetail.map((x) => [
                x.name,
                label(devices, x.device),
                x.os === "Unknown" ? l("Unknown", "Chưa rõ") : x.os,
                fmt(x.visitors),
                fmt(x.visits),
                fmt(x.views),
                fmt(x.clicks),
                clock(x.duration),
              ]),
            ) +
              note(
                l(
                  "A zero here means no activity recorded. It does not prove a bot visit. App names are estimates from browser signals.",
                  "Số 0 nghĩa là chưa ghi nhận hoạt động. Chưa thể kết luận đó là bot. Tên ứng dụng được suy ra từ tín hiệu trình duyệt.",
                ),
              ),
          )
        : "") +
      stats(l("Screen", "Màn hình"), data.areas, areas, true) +
      note(
        l(
          "Visitors are estimated from a random browser ID. Clearing storage or using another device can count a person again. A session can include multiple screens.",
          "Ước tính khách theo mã trình duyệt ngẫu nhiên. Khi xoá dữ liệu hoặc đổi thiết bị, một người có thể được tính lại. Một phiên có thể có nhiều màn hình.",
        ),
      )
    );
  }

  function clickMap() {
    const t = data.totals;
    const roles = [
      ["all", l("All roles", "Mọi vai trò")],
      ["Guest", l("Guest", "Khán giả")],
      ["Solo", "Solo"],
      ["Duo1", "Duo 1"],
      ["Duo2", "Duo 2"],
      ["DuoUnknown", l("Duo · unknown seat", "Duo · chưa rõ vị trí")],
    ];
    const stages = ["chords", "lyrics", "bass", "concert"];
    const guestScreens = ["waiting", "liveAudience", "warmup"];
    const screens =
      state.role === "Guest"
        ? guestScreens
        : state.role === "all"
          ? [...stages, ...guestScreens]
          : stages;
    const used = [
      ...screens.map(
        (name) =>
          data.areas.find((r) => r.name === name) || { name, clicks: 0 },
      ),
      ...data.areas.filter((r) => r.clicks && !screens.includes(r.name)),
    ];
    const scope = used.some((r) => r.name === state.area)
      ? state.area
      : screens[0];
    state.area = scope;
    const stage =
      {
        waiting: "waiting",
        liveAudience: "audience",
        warmup: "warm",
        audience: "audience",
      }[scope] || stages.indexOf(scope) + 1;
    const phone = state.device === "mobile";
    const cells = Array(240).fill(0);
    for (const r of data.cells)
      if (
        r.area === scope &&
        (state.channel === "all" || r.channel === state.channel) &&
        (state.device === "all" || r.device === state.device)
      )
        cells[r.cell] += r.n;
    const max = Math.max(...cells),
      n = cells.reduce((a, b) => a + b, 0);
    const place = (i) =>
      String.fromCharCode(65 + Math.floor(i / 20)) + ((i % 20) + 1);
    const map = `<div class="iaMap ${stage ? "stageMap" : ""}" ${stage ? `style="aspect-ratio:${phone ? "844/390" : "1280/720"};background-image:url(map-${phone ? 844 : 1280}-${stage}.webp)"` : ""}>${cells
      .map((v, i) => {
        const ratio = v ? Math.sqrt(v / max) : 0;
        const shade = !stage
          ? intensity(v, max)
          : !v || state.overlay === "off"
            ? "transparent"
            : `hsla(${50 * (1 - ratio)},100%,50%,${0.25 + 0.58 * ratio})`;
        return `<span data-probe title="${place(i)} · ${fmt(v)} · ${percent(v, n)}" style="background:${shade}">${v && v === max && (!stage || state.overlay !== "off") ? "●" : ""}</span>`;
      })
      .join("")}</div>`;
    const hot = cells
      .map((v, i) => ({ n: v, name: place(i) }))
      .filter((r) => r.n)
      .sort((a, b) => b.n - a.n)
      .slice(0, 5);
    const inputs = group("channel", [
      ["all", l("All inputs", "Mọi thao tác")],
      ["m", l("Mouse", "Chuột")],
      ["t", l("Touch", "Chạm")],
      ["p", l("Other", "Khác")],
    ]);
    const filter = group("device", [
      ["all", l("All", "Tất cả")],
      ...Object.keys(devices).map((k) => [k, label(devices, k)]),
    ]);
    const title =
      roles.find(([r]) => r === state.role)[1] + " · " + label(areas, scope);
    const selected = data.targets.filter((r) => r.area === scope);
    return (
      group("role", roles) +
      facts([
        [l("Role presses", "Lượt bấm theo vai trò"), fmt(t.clicks)],
        [l("Mouse", "Chuột"), fmt(t.mouse)],
        [l("Touch", "Cảm ứng"), fmt(t.touch)],
        [l("Pen & other", "Bút và khác"), fmt(t.clicks - t.mouse - t.touch)],
      ]) +
      (used.length
        ? group(
            "area",
            used.map((r) => [
              r.name,
              label(areas, r.name) + " · " + fmt(r.clicks),
            ]),
          )
        : "") +
      panel(
        title + " · " + fmt(n),
        (scope === "audience"
          ? note(
              l(
                "Earlier data combines soundchecks and concerts. The image shows only the concert.",
                "Dữ liệu cũ gộp thử mic và biểu diễn. Ảnh chỉ minh hoạ lúc biểu diễn.",
              ),
            )
          : "") +
          `<div class="iaScope">${filter}${inputs}${
            stage
              ? group("overlay", [
                  ["on", l("Heatmap", "Bản đồ nhiệt")],
                  ["off", l("Image only", "Chỉ ảnh")],
                ])
              : ""
          }</div>` +
          map +
          `<div class="probeBar"><span class="iaProbe" aria-live="polite">${l("Tap a cell for its count", "Chạm ô để xem số lượt")}</span>${stage ? `<span>0 <i></i> ${fmt(max)}</span>` : ""}</div>` +
          (n
            ? ""
            : note(
                l(
                  "No recorded presses for this selection.",
                  "Chưa ghi nhận lượt bấm theo bộ lọc.",
                ),
              )) +
          note(
            l(
              "20 × 12 grid, A1 at top left. Device and input filters affect the map and top cells. Stage images show a sample layout. Moving sheep and different screen sizes can shift targets.",
              "Lưới 20 × 12, A1 ở góc trên trái. Bộ lọc thiết bị và thao tác áp dụng cho bản đồ và các ô nổi bật. Ảnh minh hoạ từng chặng có thể lệch khi cừu di chuyển hoặc màn hình khác tỷ lệ.",
            ),
          ) +
          `<a class="reportJump" href="?tab=7&view=clicks">${l("Button counts and timing", "Lượt bấm và thời gian theo nút")} ↗</a>`,
      ) +
      panel(l("Most pressed areas", "Vùng được bấm nhiều"), ranked(hot)) +
      panel(
        title + " · " + l("Controls on all devices", "Nút trên mọi thiết bị"),
        table(
          [
            l("Control", "Nút"),
            l("Presses", "Số lượt"),
            l("Visitors", "Khách"),
            l("Share", "Tỷ lệ"),
          ],
          selected.map((r) => [
            label(names, r.name),
            fmt(r.n),
            fmt(r.visitors),
            percent(r.n, sum(selected)),
          ]),
        ),
      ) +
      panel(
        l(
          "Top controls for this role · all screens",
          "Nút phổ biến theo vai trò · mọi màn hình",
        ),
        ranked(data.allTargets.slice(0, 10), names),
      ) +
      note(
        l(
          "One primary press per gesture, including the start of a drag. Text fields, the keyboard and Backend are excluded. Locations are relative to the landscape game screen.",
          "Mỗi lần nhấn hoặc bắt đầu kéo tính một lượt. Bỏ qua ô nhập chữ, bàn phím và Backend. Vị trí tính theo màn hình game nằm ngang.",
        ),
      )
    );
  }
  function usage() {
    const ai = data.ai;
    function count(kind, ...keys) {
      return sum(
        ai.filter(
          (r) =>
            (!kind || kind === r.kind) &&
            (!keys.length || keys.includes(r.outcome)),
        ),
      );
    }
    const asks = data.features.find((r) => r.name === "ask")?.n || 0;
    const aiRows = [
      ["lyrics", l("Lyric suggestions", "Gợi ý lời")],
      ["guitar", l("Guitar melody", "Giai điệu guitar")],
    ].map(([kind, title]) => [
      title,
      ...[
        count(kind),
        count(kind, "ok", "failed"),
        count(kind, "ok"),
        count(kind, "failed"),
        count(kind, "cache"),
        count(kind, "offline", "noPlan"),
      ].map(fmt),
    ]);
    const detail = (prefix) =>
      ranked(
        data.features.filter((r) => r.name.startsWith(prefix + "_")),
        names,
      );
    const sorted = data.features
      .filter((r) => !r.name.includes("_"))
      .sort((a, b) => b[state.rank] - a[state.rank]);
    return (
      facts([
        [l("Requests by writers", "Lượt xin gợi ý"), fmt(asks)],
        ["OpenRouter", fmt(count(null, "ok", "failed"))],
        [
          l("Usable AI results", "Kết quả AI dùng được"),
          fmt(count(null, "ok")),
        ],
        [
          l("AI lyrics inserted", "Đã thêm lời AI"),
          fmt(data.features.find((r) => r.name === "accept")?.n),
        ],
      ]) +
      panel(
        l("AI requests on the server", "Yêu cầu AI trên máy chủ"),
        table(
          [
            l("Feature", "Tính năng"),
            l("Requests", "Yêu cầu"),
            l("API calls", "Gọi API"),
            l("Success", "Thành công"),
            l("Failed", "Thất bại"),
            l("Reused", "Dùng lại"),
            l("No call", "Không gọi"),
          ],
          aiRows,
        ) +
          note(
            l(
              "Writers ask for lyrics. Guitar requests run automatically. The server counts valid requests even when no model is connected. Reused results and requests without a model call are separate from API calls.",
              "Người chơi xin gợi ý lời. Game tự yêu cầu giai điệu guitar. Máy chủ đếm yêu cầu hợp lệ kể cả khi chưa kết nối AI. Kết quả dùng lại và yêu cầu không gửi đến AI được tách riêng khỏi lượt gọi API.",
            ),
          ),
      ) +
      `<div class="iaSplit">${panel(l("Guitar techniques chosen", "Kỹ thuật guitar được chọn"), detail("guitar"))}${panel(l("Live genre changes", "Đổi thể loại khi diễn"), detail("genre"))}</div>` +
      panel(
        l("Files prepared for download", "Tệp đã tạo để tải về"),
        detail("file"),
      ) +
      panel(
        l("Feature use", "Sử dụng tính năng"),
        table(
          [
            l("Feature", "Tính năng"),
            l("Uses", "Lượt dùng"),
            l("Visitors", "Khách"),
            l("Visitor reach", "Tỷ lệ khách"),
            l("Uses / user", "Lượt / người dùng"),
          ],
          sorted.map((r) => [
            label(names, r.name),
            fmt(r.n),
            fmt(r.visitors),
            percent(r.visitors, data.totals.visitors),
            (r.n / r.visitors).toLocaleString(lang, {
              maximumFractionDigits: 1,
            }),
          ]),
        ),
        group("rank", [
          ["n", l("Most uses", "Nhiều lượt")],
          ["visitors", l("Most users", "Nhiều người")],
        ]),
      ) +
      note(
        l(
          "Uses count local actions and activations. A single swipe can play several notes. The click map counts physical presses. AI server totals also include requests from players who disabled usage statistics.",
          "Lượt dùng tính theo thao tác của người chơi. Một lần vuốt có thể chơi nhiều nốt. Bản đồ tính lần nhấn. Tổng yêu cầu AI trên máy chủ gồm cả yêu cầu của người tắt thống kê sử dụng.",
        ),
      )
    );
  }
  function render(report) {
    data = report;
    const page = {
      trend,
      devices: devicesView,
      map: clickMap,
      features: usage,
    }[state.tab];
    return `<div class="insights"><div class="iaTools">
  ${group("tab", [
    ["trend", l("Traffic", "Truy cập")],
    ["devices", l("Devices & screens", "Thiết bị và màn hình")],
    ["map", l("Click map", "Bản đồ bấm")],
    ["features", l("Features & AI", "Tính năng và AI")],
  ])}
  <div>${group("days", [
    [1, l("Today", "Hôm nay")],
    [7, "7" + l("d", "N")],
    [30, "30" + l("d", "N")],
    [90, "90" + l("d", "N")],
  ])}
  <button class="iaExport" data-export>${icon("Download")}CSV</button></div></div>
  <div class="iaCaption">${data.series[0].date} – ${data.series.at(-1).date} · UTC+7 <span>${data.since ? l("First recorded visit", "Lượt đầu ghi nhận") + " · " + data.since : l("Waiting for the first visit", "Đang chờ lượt truy cập đầu tiên")}</span></div>
  ${page()}<a href="${farmHost.asset("privacy.txt")}" target="_blank" rel="noopener">${l("How we count visits", "Cách tính lượt truy cập")}</a></div>`;
  }
  function download() {
    const rows = [
      ["DOOME", data.series[0].date, data.series.at(-1).date, "UTC+7"],
      ["role", data.role || "all"],
      ["estimated_people", data.estimatedPeople ?? ""],
      ["input", "m = mouse", "t = touch", "p = other"],
      ["metric", "value"],
    ];
    for (const [k, v] of Object.entries(data.totals))
      rows.push([k === "duration" ? "active_ms" : k, v]);
    for (const [key, fields] of Object.entries({
      series: "date visitors fresh returning visits views clicks duration",
      devices: "name visitors visits views clicks duration",
      browsers: "name visitors visits views clicks duration",
      browserDetail: "name device os visitors visits views clicks duration",
      areas: "name visitors visits opens clicks duration",
      week: "weekday h visitors visits views clicks duration",
      hours: "h visitors visits views clicks duration",
      features: "name n visitors",
      targets: "area name n visitors",
      allTargets: "name n visitors",
      ai: "kind outcome n",
      cells: "area device channel cell n",
      lengths: "slot n",
    })) {
      const keys = fields.split(" ");
      rows.push(
        [],
        [key],
        keys.map(
          (k) =>
            ({
              duration: "active_ms",
              weekday: "weekday_mon_0",
              cell: "cell_row_major_20x12_from_0",
              slot: "bucket_0_10_60_180_600_seconds",
              h: "hour",
              n: "count",
            })[k] || k,
        ),
      );
      for (const r of data[key] || []) rows.push(keys.map((k) => r[k]));
    }
    const csv = rows
      .map((row) =>
        row.map((v) => '"' + String(v).replaceAll('"', '""') + '"').join(","),
      )
      .join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }),
    );
    a.download =
      "DOOME-" +
      (data.role || "all") +
      "-" +
      data.series[0].date +
      "-" +
      data.series.at(-1).date +
      ".csv";
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }
  function select(key, val) {
    if (key === "days" || key === "metric") state.selected = -1;
    state[key] = ["days", "selected"].includes(key) ? Number(val) : val;
  }
  return {
    render,
    select,
    download,
    path: () =>
      "insights?days=" +
      state.days +
      (state.tab === "map" ? "&role=" + state.role : ""),
  };
})();
