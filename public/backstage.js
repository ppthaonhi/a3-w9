// Public, read-only view of aggregate activity.
(() => {
  const area = $("#backArea"),
    menu = $("#backMenu"),
    reload = $("#backRefresh"),
    status = $("#backStatus");
  let timer,
    page,
    generation = 0,
    data,
    mode,
    libraryLang,
    facet;

  reload.innerHTML = icon("RefreshCw");
  const format = (n) => n.toLocaleString(lang);
  const scale = ["#a3dbea", "#ed697d", "#edbd42", "#61bb91", "#6596bf"];
  const total = (arr) => arr.reduce((a, b) => a + b, 0);
  const stages = () =>
    tr(
      ["Lobby", "Chords", "Lyrics", "Bass", "Concert"],
      ["Sảnh", "Hợp âm", "Viết lời", "Bass", "Biểu diễn"],
    );
  function panel(title, body, actions = "") {
    return `<div class="backPanel"><div class="backHeading"><h3>${title}</h3>${actions}</div>${body}</div>`;
  }
  function metric(label, n, glyph, j) {
    return `<div class="backMetric" style="--accent:${scale[j]}">${icon(glyph)}<b>${format(n)}</b><span>${label}</span></div>`;
  }
  function bars(values, labels, base = Math.max(...values, 1)) {
    return values
      .map(
        (n, i) =>
          `<div class="backBar"><span>${labels[i]}</span><i><b style="width:${(100 * n) / (base || 1)}%;background:${scale[i % 5]}"></b></i><strong>${format(n)}</strong></div>`,
      )
      .join("");
  }
  function overview() {
    const { songs, reached, duo, moves, audience } = data;
    const totals = reached.Solo.map((n, i) => n + reached.Duo[i]);
    const pct = (100 * reached.Solo[0]) / (totals[0] || 1);
    const split = `<div class="backRing" style="--arc:${pct}%;${!totals[0] ? "background:#35405b" : ""}"><div><b>${format(totals[0])}</b><span>${tr("Games", "Ván chơi")}</span></div></div>
    <div class="backLegend"><span>Solo <b>${format(reached.Solo[0])}</b></span><span>Duo <b>${format(reached.Duo[0])}</b></span></div>`;
    const filter = `<div class="backFilter">${[tr("All", "Tất cả"), "Solo", "Duo"].map((k, i) => `<button data-mode="${i}" aria-pressed="${mode === i}">${k}</button>`).join("")}</div>`;
    const selected = [totals, reached.Solo, reached.Duo][mode];
    return (
      `<div class="backKpis">` +
      metric(
        tr("Active Duo rooms", "Phòng Duo đang online"),
        duo.paired + duo.single + duo.waiting,
        "Users",
        0,
      ) +
      metric(
        tr("Approved transfers", "Đã duyệt đổi máy"),
        moves.approved,
        "Check",
        1,
      ) +
      metric(
        tr("Live guests", "Khách trực tuyến"),
        audience.connected,
        "Headphones",
        2,
      ) +
      metric(
        tr("Shared songs", "Bài đã chia sẻ"),
        songs.total,
        "DiscAlbum",
        4,
      ) +
      `</div><div class="backSplit">` +
      panel(
        tr("Games by stage reached", "Số ván đã đến từng chặng"),
        bars(selected.slice(1), stages().slice(1), selected[1]) +
          `<p class="backSummary">${selected[1] ? `<b>${(selected[4] / selected[1]).toLocaleString(lang, { style: "percent", maximumFractionDigits: 1 })}</b> ${tr("of games that started Stage 1 reached the concert.", "số ván bắt đầu từ chặng 1 đã đến sân khấu.")}` : tr("No games have started yet.", "Chưa có ván nào bắt đầu.")}</p>`,
        filter,
      ) +
      panel(tr("Game modes", "Chế độ chơi"), split) +
      `</div>`
    );
  }
  function rooms() {
    const { byStage, duo, moves } = data;
    return (
      `<div class="backKpis">` +
      metric(tr("Both online", "Đủ hai người"), duo.paired, "Users", 4) +
      metric(tr("One still online", "Còn một người"), duo.single, "Radio", 1) +
      metric(
        tr("Waiting for P2", "Chờ người thứ hai"),
        duo.waiting,
        "Headphones",
        3,
      ) +
      metric(tr("Offline rooms", "Phòng vắng"), duo.idle, "DiscAlbum", 0) +
      `</div><div class="backSplit">` +
      panel(
        tr("Duo rooms by current stage", "Phòng Duo theo chặng hiện tại"),
        bars(byStage, stages(), total(byStage)) +
          `<p class="backSummary">${tr("Rooms stay open for 24 hours after their last activity. A player counts as online for 12 seconds after their last signal.", "Phòng được giữ 24 giờ kể từ lần hoạt động cuối. Người chơi được tính là online trong 12 giây kể từ tín hiệu gần nhất.")}</p>`,
      ) +
      panel(
        tr("Device transfers", "Đổi thiết bị"),
        bars(
          [moves.requested, moves.approved, moves.declined, moves.pending],
          tr(
            ["Requests", "Approved", "Declined", "Pending"],
            ["Đã gửi", "Đã duyệt", "Từ chối", "Đang chờ"],
          ),
          moves.requested,
        ) +
          `<p class="backSummary">${tr("Requests include cancellations and timeouts. Pending requests expire after 90 seconds.", "Tổng yêu cầu bao gồm cả lượt đã huỷ và hết hạn. Mỗi yêu cầu chờ tối đa 90 giây.")}</p>`,
      ) +
      `</div>`
    );
  }
  function concerts() {
    const { songs, listeners, reactions, audience } = data;
    const stickers = cheerStickers();
    return (
      `<div class="backKpis">` +
      metric(tr("Songs", "Bài hát"), songs.total, "Music2", 0) +
      metric(tr("Plays", "Lượt phát"), songs.plays, "Play", 1) +
      metric(
        tr("Listening via link", "Đang nghe qua link"),
        listeners,
        "Headphones",
        4,
      ) +
      metric(
        tr("Cheers", "Lượt cổ vũ"),
        total(Object.values(reactions)),
        "Heart",
        2,
      ) +
      `</div><div class="backSplit backShows">` +
      panel(
        tr("Live guests", "Khách trực tuyến"),
        bars(
          [
            audience.connected - audience.ready,
            audience.ready - audience.concert,
            audience.concert,
          ],
          tr(
            ["Dressing", "Ready", "At concert"],
            ["Thay đồ", "Sẵn sàng", "Ở sân khấu"],
          ),
          audience.connected,
        ) +
          `<p class="backSummary">${tr("Guest connections in the last 25 seconds. Shared song links are counted separately.", "Tính khách có kết nối trong 25 giây vừa qua. Người nghe qua link bài hát được tính riêng.")}</p>`,
      ) +
      panel(
        tr(
          "Cheers in Duo and shared concerts",
          "Cổ vũ trong Duo và qua liên kết nghe",
        ),
        `<div class="backCheers">${cheerTypes.map((key) => `<div>${svg(64, 64, stickers[key][1])}<b>${format(reactions[key])}</b><span>${stickers[key][0]}</span></div>`).join("")}</div>`,
      ) +
      `</div>`
    );
  }
  function library() {
    const opts = [
      tr("Topics", "Chủ đề"),
      tr("Lines", "Câu hát"),
      tr("Fill-in lyrics", "Lời điền khuyết"),
    ];
    const filters = `<div class="backFilter">${["en", "vi"].map((k) => `<button data-language="${k}" aria-pressed="${libraryLang === k}">${k.toUpperCase()}</button>`).join("")}</div>`;
    const list =
      facet === 0
        ? Object.entries(data.topics).map(
            ([key, words]) =>
              `<div><strong>${esc(key)}</strong>${esc(words.join(" · "))}</div>`,
          )
        : (facet === 1 ? data.lines : data.templates).map(
            (line) => `<div>${esc(line)}</div>`,
          );
    return panel(
      tr("Lyric library", "Kho gợi ý viết lời"),
      `<div class="backFilter">${opts.map((k, i) => `<button data-facet="${i}" aria-pressed="${facet === i}">${k}</button>`).join("")}</div><div class="backList">${list.join("")}</div>`,
      filters,
    );
  }
  const endpoints = [
    "health",
    "dashboard",
    "insights?days=7",
    "journey?days=7",
    "ideas?lang=en",
    "ideas?lang=vi",
  ];
  function apiPanel() {
    return panel(
      tr("Test the public API", "Kiểm tra API công khai"),
      endpoints
        .map(
          (key, i) =>
            `<div class="backEndpoint"><b>GET</b><code>/api/${key}</code><button data-run="${i}">${icon("Play")}${tr("Run", "Thử")}</button></div>`,
        )
        .join("") +
        `<pre id="backResult">${tr("Run a request to see the response.", "Chọn một yêu cầu để xem kết quả.")}</pre>`,
    );
  }
  function render() {
    const active = area.contains(document.activeElement)
      ? document.activeElement
      : null;
    const selector =
      active?.dataset.mode != null
        ? `[data-mode="${active.dataset.mode}"]`
        : null;
    const filter = active?.dataset.filter;
    const value = active?.dataset.value;
    const oldTop = area.scrollTop;
    const offsets = Array.from(
      area.querySelectorAll(".iaPills,.iaScroll,.rtable"),
      (el) => el.scrollLeft,
    );
    area.innerHTML =
      page === 7
        ? studioResearch.render(data)
        : page === 6
          ? studioJourney.render(data)
          : page === 5
            ? studioInsights.render(data)
            : [overview, rooms, concerts, library, apiPanel][page]();
    area
      .querySelectorAll(".iaPills,.iaScroll,.rtable")
      .forEach((el, i) => (el.scrollLeft = offsets[i] || 0));
    area.scrollTop = oldTop;
    if (filter)
      area
        .querySelector(`[data-filter="${filter}"][data-value="${value}"]`)
        ?.focus({ preventScroll: true });
    if (selector) area.querySelector(selector)?.focus({ preventScroll: true });
  }
  function waiting() {
    return `<div class="backLoad"><span class="hopSheep">${dressed(6)}</span>${loadingInline(tr("Opening the studio…", "Đang mở studio…"))}</div>`;
  }
  async function load(background = false) {
    clearTimeout(timer);
    const version = ++generation;
    if (!background) area.innerHTML = waiting();
    reload.disabled = true;
    try {
      const response = await studioRequest(
        page === 7
          ? studioResearch.path()
          : page === 6
            ? studioJourney.path()
            : page === 5
              ? studioInsights.path()
              : page === 3
                ? "ideas?lang=" + libraryLang
                : "dashboard",
      );
      if (version !== generation) return;
      data = response;
      render();
      status.textContent =
        tr("Updated ", "Đã cập nhật ") + new Date().toLocaleTimeString(lang);
      status.className = "online";
    } catch {
      if (version !== generation) return;
      status.className = "";
      status.textContent = tr("Offline", "Mất kết nối");
      if (!background)
        area.innerHTML = `<div class="backLoad">${icon("CircleAlert")}${tr("Could not connect to the studio.", "Chưa kết nối được với studio.")}<button data-retry>${tr("Retry", "Thử lại")}</button></div>`;
    } finally {
      if (version === generation) {
        reload.disabled = false;
        if (page < 3 || [5, 6].includes(page))
          timer = setTimeout(
            () => {
              if (!document.hidden) load(true);
            },
            page >= 5 ? 30000 : 6000,
          );
      }
    }
  }
  function go(i) {
    clearTimeout(timer);
    ++generation;
    page = i;
    if (query.has("tab") || menu.querySelector('[aria-pressed="true"]')) {
      query.set("tab", i);
      history.replaceState(null, "", "?" + query);
    }
    status.textContent = "";
    status.className = "";
    area.scrollTop = 0;
    reload.hidden = page === 4;
    reload.disabled = false;
    for (const child of menu.children)
      child.setAttribute("aria-pressed", +child.dataset.tab === page);
    menu
      .querySelector('[aria-pressed="true"]')
      ?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
    if (i === 4) render();
    else load();
  }
  menu.onclick = (e) => {
    const item = e.target.closest("button");
    if (item && +item.dataset.tab !== page) go(+item.dataset.tab);
  };
  function inspectCell(target) {
    if (!target.hasAttribute("data-probe")) return;
    const panel = target.closest(".iaPanel");
    panel.querySelector(".iaChosen")?.classList.remove("iaChosen");
    target.classList.add("iaChosen");
    panel.querySelector(".iaProbe").textContent = target.title;
  }
  area.addEventListener("pointerover", (e) => inspectCell(e.target));
  area.onclick = async (e) => {
    inspectCell(e.target);
    const btn = e.target.closest("button");
    if (!btn) return;
    if (page === 7 && !btn.hasAttribute("data-retry")) {
      const action = studioResearch.action(btn, data);
      if (action === "load") return load();
      if (action === "render") render();
      return;
    }
    if (page === 6) {
      if (btn.hasAttribute("data-report"))
        return studioJourney.download(data, btn.dataset.report);
      const { filter, value } = btn.dataset;
      if (!filter) return;
      studioJourney.select(filter, value);
      if (filter === "days" || filter === "device") return load();
      render();
      return;
    }
    if (page === 5 && btn.hasAttribute("data-export"))
      return studioInsights.download();
    if (page === 5 && btn.dataset.filter) {
      const { filter, value } = btn.dataset;
      studioInsights.select(filter, value);
      if (filter === "tab") {
        query.set("view", value === "map" ? "heatmap" : value);
        history.replaceState(null, "", "?" + query);
      }
      if (filter === "role" || filter === "area") {
        query.set(filter, value);
        if (filter === "role") query.delete("area");
        history.replaceState(null, "", "?" + query);
      }
      if (filter === "tab") area.scrollTop = 0;
      if (["days", "role", "tab"].includes(filter)) return load();
      render();
      return;
    }
    const { mode: selected, language, facet: tab, run, retry } = btn.dataset;
    if (selected != null) {
      mode = +selected;
      render();
    }
    if (language) {
      libraryLang = language;
      load();
    }
    if (tab != null) {
      facet = +tab;
      render();
    }
    if (retry != null) load();
    if (run != null) {
      const target = $("#backResult");
      target.innerHTML = loadingInline(tr("Sending…", "Đang gửi…"));
      const start = performance.now(),
        version = ++generation;
      try {
        const response = await studioRequest(endpoints[+run]);
        if (version === generation)
          target.textContent =
            "HTTP 200 · " +
            Math.round(performance.now() - start) +
            " ms\n" +
            JSON.stringify(response, null, 2);
      } catch {
        if (version === generation)
          target.textContent = tr(
            "Connection failed. Try again.",
            "Lỗi kết nối. Hãy thử lại.",
          );
      }
    }
  };
  reload.onclick = () => load();
  function openReport() {
    $("#reportLang").textContent = tr("VI", "EN");
    $("#reportLang").ariaLabel = tr("Tiếng Việt", "English");
    $("#reportLang").onclick = () => {
      localStorage.reportLang = tr("vi", "en");
      location.reload();
    };
    mode = 0;
    facet = 0;
    libraryLang = lang;
    menu.innerHTML = [
      ["AudioLines", "Analytics", "Thống kê", 5],
      ["Flag", "Progress", "Tiến độ", 6],
      ["LayoutDashboard", "Overview", "Tổng quan", 0],
      ["Users", "Duo rooms", "Phòng Duo"],
      ["DiscAlbum", "Concerts", "Buổi diễn"],
      ["BookOpen", "Lyric library", "Kho gợi ý"],
      ["Cable", "API", "API"],
      ["Search", "Research", "Nghiên cứu", 7],
    ]
      .map(
        ([glyph, en, vi, index], i) =>
          `<button data-tab="${index ?? i - 2}">${icon(glyph)}${tr(en, vi)}</button>`,
      )
      .join("");
    reload.ariaLabel = tr("Refresh", "Làm mới");
    menu.ariaLabel = tr("Studio views", "Các mục trong studio");
    menu.scrollLeft = 0;
    const tab = query.get("tab");
    go(
      /^[0-7]$/.test(tab)
        ? Number(tab)
        : query.get("view") === "heatmap"
          ? 5
          : query.get("backend") === "progress"
            ? 6
            : query.has("backend") && query.get("backend") !== "research"
              ? 5
              : 7,
    );
  }
  document.addEventListener("visibilitychange", () => {
    if ((page < 3 || page >= 5) && !document.hidden) load(true);
  });
  openReport();
})();
