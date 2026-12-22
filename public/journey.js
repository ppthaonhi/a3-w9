// Read-only cohort report. Only grouped numbers cross the public API.
const studioJourney = (() => {
  const state = { days: "7", device: "all", sheet: "stages", mode: "Solo" };
  const modes = ["Solo", "Duo"],
    { devices, questions } = doomeMetrics;
  const names = () =>
    tr(
      ["Chords", "Lyrics", "Bass", "Concert"],
      ["Hợp âm", "Viết lời", "Bass", "Biểu diễn"],
    );
  const num = (x) => (x == null ? "—" : x.toLocaleString(lang));
  const pc = (n, d = 1) =>
    d && n != null
      ? (n / d).toLocaleString(lang, {
          style: "percent",
          maximumFractionDigits: 1,
        })
      : "—";
  function clock(ms) {
    if (ms == null) return "—";
    const s = Math.round(ms / 1000);
    return !s && ms
      ? "<1s"
      : s >= 60
        ? `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, "0")}s`
        : s + "s";
  }
  const delta = (a, b) => {
    if (a == null || b == null) return "—";
    const n = (a - b) * 100;
    return (
      (n > 0 ? "+" : "") +
      n.toLocaleString(lang, { maximumFractionDigits: 1 }) +
      tr(" pp", " đpt")
    );
  };
  const date = (d) =>
    new Date(d + "T00:00:00Z").toLocaleDateString(
      lang === "vi" ? "vi-VN" : "en-GB",
      { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" },
    );
  const range = (r) =>
    r.from === r.to ? date(r.from) : date(r.from) + " – " + date(r.to);
  const group = (key, items) =>
    `<div class="iaPills">${items.map(([value, label]) => `<button data-filter="${key}" data-value="${value}" aria-pressed="${state[key] === String(value)}">${label}</button>`).join("")}</div>`;
  const pills = () =>
    group(
      "mode",
      modes.map((k) => [k, k]),
    );
  const note = (t) => `<p class="iaNote">${t}</p>`;
  const panel = (title, body, badge = "") =>
    `<div class="iaPanel"><div class="iaTitle"><h3>${title}</h3>${badge}</div>${body}</div>`;
  const table = (label, heads, rows) =>
    `<div class="iaScroll" tabindex="0"><table aria-label="${label}"><thead><tr>${heads.map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${rows.map((cells) => `<tr>${cells.map((t) => `<td>${t}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  const stageName = (r) =>
    `<span class="jStep"><b>${r.stage}</b>${names()[r.stage - 1]}</span>`;
  const cohort = (m) => `${num(m.complete)} / ${num(m.starts)}`;
  const roles = () =>
    tr(
      "One run follows one player through a song. Two Duo partners count separately. The first concert must finish after all four stages are observed.",
      "Mỗi lượt theo một người chơi trong một bài. Hai bạn Duo được tính riêng. Cần ghi nhận đủ bốn chặng và phát hết bài đầu tiên.",
    );
  const retention = () =>
    tr(
      "A drop-off is provisional after 30 minutes of inactivity at the furthest unfinished stage. Returning updates the same run.",
      "Tạm tính bỏ ngang ở chặng xa nhất chưa qua sau 30 phút không hoạt động. Quay lại sẽ cập nhật lượt cũ.",
    );
  function summary(data, mode) {
    const m = data.current[mode],
      prev = data.previous?.[mode];
    const current = m.stages.reduce((n, r) => n + r.pending, 0);
    return `<div class="iaPanel jScore ${mode}"><div class="jDial" style="--share:${(m.rate || 0) * 100}%"><b>${pc(m.rate)}</b></div>
   <div><h3>${mode} <span>${tr("All 4 stages", "Đủ 4 chặng")}</span></h3>
   <strong>${m.starts ? cohort(m) + " " + tr("runs complete", "lượt hoàn thành") : tr("No starts yet", "Chưa có lượt bắt đầu")}</strong>
   <small>${tr("Players finished", "Người hoàn thành")} ${num(m.finishers)}/${num(m.stages[0].players)} (${pc(m.finishers, m.stages[0].players)}) · ${num(current)} ${tr("in progress", "lượt đang chơi")}</small>
   ${prev ? `<small>${tr("Previous", "Kỳ trước")} ${pc(prev.rate)} ${prev.starts ? "(" + cohort(prev) + ")" : ""} ${prev.starts && m.starts ? " · " + delta(m.rate, prev.rate) : ""}</small>` : ""}</div></div>`;
  }
  const statusLabels = () =>
    tr(
      ["Passed", "In progress", "Dropped"],
      ["Đã qua", "Đang chơi", "Bỏ ngang"],
    );
  function breakdown(m, mode) {
    const legend = `<div class="jLegend">${statusLabels()
      .map((t, i) => `<span><i class="jC${i}"></i>${t}</span>`)
      .join("")}</div>`;
    const headers = tr(
      [
        "Stage",
        "Players",
        "Players lost",
        "Runs",
        "Passed",
        "Pending",
        "Dropped",
        "Drop rate",
        "Mean / run",
        "Run status",
      ],
      [
        "Chặng",
        "Người chơi",
        "Người bỏ",
        "Lượt",
        "Đã qua",
        "Đang chơi",
        "Lượt bỏ",
        "Tỉ lệ bỏ",
        "TB / lượt",
        "Trạng thái",
      ],
    );
    return panel(
      mode,
      table(
        mode,
        headers,
        m.stages.map((r) => {
          const vals = [r.passed, r.pending, r.dropped];
          return [
            stageName(r),
            `<b>${num(r.players)}</b>`,
            `<b class="${r.lost ? "jDrop" : ""}">${num(r.lost)}</b>`,
            num(r.runs),
            num(r.passed),
            num(r.pending),
            num(r.dropped),
            pc(r.dropped, r.runs),
            clock(r.mean),
            `<div aria-hidden="true" class="jTrack">${vals.map((n, i) => `<i class="jC${i}" style="width:${(100 * n) / (r.runs || 1)}%"></i>`).join("")}</div>`,
          ];
        }),
      ) +
        note(
          `${num(m.resumed)} ${tr("of the runs started at Chords returned after a 30+ minute break.", "lượt bắt đầu ở chặng Hợp âm đã quay lại sau thời gian nghỉ từ 30 phút.")}`,
        ),
      legend,
    );
  }
  function stages(data) {
    return (
      `<div class="jPair">${modes.map((k) => summary(data, k)).join("")}</div>` +
      note(roles() + " " + retention()) +
      modes.map((k) => breakdown(data.current[k], k)).join("") +
      note(
        tr(
          "Players are distinct starting browsers. Players lost counts those with at least one dropped run here. Drop rate and mean active time are per run. Current runs can still finish.",
          "Người chơi tính theo trình duyệt ban đầu. Người bỏ là người có ít nhất một lượt bỏ ở chặng này. Tỉ lệ bỏ và thời gian hoạt động trung bình tính theo lượt. Các lượt đang chơi vẫn có thể hoàn thành.",
        ),
      )
    );
  }
  function survey(data) {
    const mode = state.mode,
      m = data.current[mode].survey,
      prev = data.previous?.[mode].survey;
    const intro = panel(
      `${mode} · ${num(m.n)} ${tr("responses", "phản hồi")}`,
      `<div class="jLegend">${m.atStage.map((n, i) => `<span>${names()[i]} <b>${num(n)}</b></span>`).join("")}</div>` +
        note(
          `${num(m.finished)} ${tr("after the first song", "sau khi phát hết bài")} · ${num(m.n - m.finished)} ${tr("before completion", "trước khi hoàn thành")}. ${tr("Voluntary feedback from the Home dialog or the final curtain, grouped by submission date. Players who close the tab may be missed.", "Góp ý tự nguyện qua nút Về sảnh hoặc sau khi đóng rèm, tính theo ngày gửi. Người đóng tab có thể chưa để lại phản hồi.")}`,
        ),
      pills(),
    );
    const panels = Object.entries(questions).map(([key, [q, ...items]], i) =>
      panel(
        `${i + 1}. ${tr(...q)}`,
        items
          .map((t, j) => {
            const n = m.votes[key][j];
            return `<div class="jVote"><span>${tr(...t)}</span><i><b style="width:${(n * 100) / (m.n || 1)}%"></b></i><strong>${num(n)}</strong><small>${pc(n, m.n)}</small></div>`;
          })
          .join("") +
          (prev?.n
            ? note(
                `${tr("Previous", "Kỳ trước")} · ${num(prev.n)} ${tr("responses", "phản hồi")}`,
              )
            : ""),
      ),
    );
    return intro + `<div class="jPair">${panels.join("")}</div>`;
  }
  const testIdeas = () =>
    tr(
      [
        "Test a two-chord example against a clearer drop target. Ask a new player to create and replay a loop unaided.",
        "Compare a sample opening line with a clearer Save button. Ask players to pin one verse on mobile.",
        "Compare a count-in with a clearer recording indicator. Ask both players to record and replay a bass line.",
        "Compare a clearer Play prompt with faster audio loading. Check startup failures before changing the arrangement.",
      ],
      [
        "Thử một ví dụ hai hợp âm và một bản làm nổi vùng thả cừu. Nhờ người mới tự tạo rồi nghe lại một vòng.",
        "So sánh một câu mở đầu mẫu với nút lưu nổi bật hơn. Nhờ người chơi ghim một đoạn lời trên điện thoại.",
        "So sánh đếm nhịp trước khi thu với tín hiệu đang thu rõ hơn. Nhờ hai bạn thu và nghe lại một đoạn bass.",
        "So sánh lời nhắc phát nhạc với việc tải âm thanh sớm hơn. Kiểm tra lỗi phát trước khi đổi bản phối.",
      ],
    );
  function topAnswer(s, key, skipZero = false) {
    const a = s.votes[key],
      n = Math.max(...a.slice(skipZero ? 1 : 0));
    if (!n) return tr("No signal yet", "Chưa có tín hiệu");
    return (
      a
        .flatMap((v, i) =>
          v === n && (!skipZero || i) ? [tr(...questions[key][i + 1])] : [],
        )
        .join(" / ") + ` (${num(n)}/${num(s.n)})`
    );
  }
  function synthesis(m) {
    const s = m.survey;
    const sorted = m.stages
      .filter((x) => x.dropped > 0)
      .sort(
        (a, b) =>
          b.dropped - a.dropped || b.dropped / b.runs - a.dropped / a.runs,
      );
    const top = sorted[0],
      tied = top && sorted.filter((x) => x.dropped === top.dropped);
    const goal = s.votes.goal[0],
      again = s.votes.again[0];
    const evidence = [
      [
        tr("Observed", "Hành vi"),
        top
          ? tr("Most dropped runs at ", "Nhiều lượt bỏ nhất ở ") +
            tied
              .map((r) => `${names()[r.stage - 1]} (${r.dropped}/${r.runs})`)
              .join(" · ")
          : tr(
              "No timed-out runs observed in this group yet.",
              "Chưa quan sát thấy lượt bỏ ngang trong nhóm này.",
            ),
      ],
      [
        tr("Reported", "Phản hồi"),
        s.n
          ? `${tr("Wanted to keep the loop", "Muốn giữ vòng đàn")} ${goal}/${s.n} · ${tr("Would return", "Muốn dùng lại")} ${again}/${s.n} · ${tr("Top obstacle reported", "Vướng mắc được nhắc nhiều nhất")} — ${topAnswer(s, "obstacle", true)}`
          : tr(
              "No responses yet. Include unfinished players in the next test.",
              "Chưa có phản hồi. Mời cả người chưa chơi xong ở vòng thử tiếp theo.",
            ),
      ],
      [
        tr("Test now · UX", "Thử ngay · UX"),
        top
          ? testIdeas()[top.stage - 1]
          : tr(
              "Observe a first-time player making a loop on each device type. Record the first action that needs help.",
              "Quan sát người mới tạo một vòng trên từng loại thiết bị. Ghi lại thao tác đầu tiên cần hỗ trợ.",
            ),
      ],
      [
        tr("Next · Design", "Sau đó · Thiết kế"),
        tr("Most selected option", "Lựa chọn nhiều nhất") +
          " — " +
          topAnswer(s, "priority") +
          ". " +
          tr(
            "Prototype one change only after checking whether it addresses an observed problem.",
            "Kiểm tra xem đề xuất có giải quyết vướng mắc quan sát được rồi thử một thay đổi.",
          ),
      ],
      [
        tr("Hold · Audio", "Giữ nguyên · Âm thanh"),
        tr(
          "Keep the sound engine stable during the usability test so a change in guitar tone won’t confound the result.",
          "Giữ nguyên bộ phát âm thanh khi thử giao diện để thay đổi tiếng guitar không làm lệch kết quả.",
        ),
      ],
      [
        tr("Retest · QA", "Đo lại · QA"),
        tr(
          "Use the same task, mode, device and time window. Aim for fewer dropped runs without lowering loop satisfaction. Log errors and record a backup demo.",
          "Giữ cùng nhiệm vụ, chế độ, thiết bị và độ dài kỳ đo. Kiểm tra tỉ lệ bỏ có giảm mà mức hài lòng với vòng đàn vẫn giữ được không. Ghi lỗi và quay video dự phòng.",
        ),
      ],
    ];
    return evidence;
  }

  function compare(data) {
    const mode = state.mode,
      m = data.current[mode],
      prev = data.previous?.[mode];
    const today = range(data.current);
    const pair = (v, p) => [p, v];
    const rates = (r) =>
      r ? pc(r.dropped, r.runs) + " (" + r.dropped + "/" + r.runs + ")" : "—";
    const answer = (row, key) =>
      row?.survey.n
        ? pc(row.survey.votes[key][0], row.survey.n) +
          " (" +
          row.survey.votes[key][0] +
          "/" +
          row.survey.n +
          ")"
        : "—";
    const first = panel(
      tr("Review", "Đối chiếu") + " · " + mode,
      data.previous
        ? table(
            mode,
            [
              tr("Metric", "Chỉ số"),
              range(data.previous),
              today,
              tr("Change", "Thay đổi"),
            ],
            [
              [
                tr("All four", "Đủ 4 chặng"),
                ...pair(
                  pc(m.rate) + " (" + cohort(m) + ")",
                  pc(prev.rate) + " (" + cohort(prev) + ")",
                ),
                delta(m.rate, prev.rate),
              ],
              ...m.stages.map((r, i) => {
                const old = prev.stages[i];
                return [
                  names()[i] + tr(" · drop-off", " · bỏ ngang"),
                  rates(old),
                  rates(r),
                  delta(
                    r.runs ? r.dropped / r.runs : null,
                    old.runs ? old.dropped / old.runs : null,
                  ),
                ];
              }),
              ...m.stages.map((r, i) => [
                names()[i] + tr(" · mean time", " · thời gian TB"),
                clock(prev.stages[i].mean),
                clock(r.mean),
                r.mean == null || prev.stages[i].mean == null
                  ? "—"
                  : (r.mean > prev.stages[i].mean
                      ? "+"
                      : r.mean < prev.stages[i].mean
                        ? "−"
                        : "") + clock(Math.abs(r.mean - prev.stages[i].mean)),
              ]),
              ...[
                ["goal", tr("Wanted the loop", "Muốn giữ vòng đàn")],
                ["guitar", tr("Heard a clear change", "Nghe rõ thay đổi")],
                ["again", tr("Would return", "Muốn chơi lại")],
              ].map(([key, t]) => [
                t,
                answer(prev, key),
                answer(m, key),
                delta(
                  m.survey.n ? m.survey.votes[key][0] / m.survey.n : null,
                  prev.survey.n
                    ? prev.survey.votes[key][0] / prev.survey.n
                    : null,
                ),
              ]),
            ],
          ) +
            note(
              tr(
                "pp = percentage points. Today is incomplete. Previous players have had longer to return. Compare equivalent samples and archive the CSV before each release.",
                "đpt là điểm phần trăm. Hôm nay chưa hết ngày. Nhóm kỳ trước có nhiều thời gian quay lại hơn. So sánh mẫu tương đương và lưu CSV trước mỗi lần cập nhật.",
              ),
            )
        : note(
            tr(
              "Choose a shorter period to compare with the previous period.",
              "Chọn kỳ ngắn hơn để so sánh với kỳ trước.",
            ),
          ),
      pills(),
    );
    return (
      first +
      panel(
        tr("Evidence & next test", "Bằng chứng và lần thử tiếp theo"),
        note(
          tr(
            "Test whether new musicians can create a guitar loop they want to keep. The suggestions below are hypotheses. A drop-off by itself does not explain a cause.",
            "Mục tiêu là xem người mới có thể tạo vòng guitar muốn giữ lại không. Các đề xuất dưới đây là giả thuyết. Chỉ số bỏ ngang chưa giải thích được nguyên nhân.",
          ),
        ) +
          `<dl class="jEvidence">${synthesis(m)
            .map(([t, b]) => `<div><dt>${t}</dt><dd>${b}</dd></div>`)
            .join("")}</dl>`,
        `<button class="iaExport" data-report="review">${icon("Download")}${tr("Save review", "Lưu báo cáo")}</button>`,
      )
    );
  }
  function methods() {
    const items = [
      [
        tr("Players", "Người chơi"),
        tr(
          "Distinct first browsers of observed runs within each mode and stage. A Duo seat keeps its original browser group after approved transfer. Shared browsers can undercount people, and cleared storage can count a person again.",
          "Đếm trình duyệt đầu tiên của mỗi lượt, loại trùng trong từng chế độ và chặng. Đổi máy Duo vẫn giữ nhóm ban đầu. Dùng chung máy có thể đếm thiếu, xoá dữ liệu có thể đếm trùng.",
        ),
      ],
      [
        tr("Runs", "Lượt chơi"),
        roles() +
          " " +
          tr(
            "Repeat stage visits are combined. Guest tickets, shared links, demos and playlist replays are excluded. A player can have more than one run.",
            "Vào lại một chặng vẫn tính cùng lượt. Loại khách xem, bản nghe qua link, demo và phát lại từ danh sách. Một người có thể chơi nhiều lượt.",
          ),
      ],
      [
        tr("Completion", "Hoàn thành"),
        tr(
          "Runs with all four stages and the original song ending divided by all observed starts at Chords, including pending runs. Per-stage passing means reaching a later stage or finishing playback at Concert. Listening to every second isn’t verified.",
          "Lượt đủ bốn chặng và kết thúc bài gốc chia cho lượt bắt đầu ở Hợp âm, kể cả lượt đang chơi. Qua chặng khi đến chặng sau hoặc phát tới cuối ở Biểu diễn. Không xác minh từng giây nghe nhạc.",
        ),
      ],
      [
        tr("Drop-off", "Bỏ ngang"),
        retention() +
          " " +
          tr(
            "Players lost counts unique players with at least one such run here. Drop rate divides dropped runs by runs reaching this stage. Players can appear in several rows.",
            "Đếm riêng người có ít nhất một lượt bỏ tại chặng. Tỉ lệ bỏ bằng số lượt bỏ chia cho số lượt tới chặng đó. Một người có thể xuất hiện ở nhiều dòng.",
          ),
      ],
      [
        tr("Active time", "Thời gian hoạt động"),
        tr(
          "Active time including editing and repeat visits divided by runs reaching the stage. Hidden tabs and idle time after 60 seconds are excluded, except visible playback. Concert timing stops at the first finish.",
          "Tổng thời gian hoạt động gồm chỉnh sửa và quay lại, chia số lượt vào chặng. Dừng khi ẩn tab hoặc sau 60 giây không thao tác, trừ khi đang phát nhạc trên tab mở. Dừng đo Biểu diễn khi hết bài đầu.",
        ),
      ],
      [
        tr("Coverage", "Phạm vi"),
        tr(
          "Runs are grouped by first observed date and device. Later events update the original group. Surveys use submission date and device. Reports cover up to 90 days in UTC+7. No retroactive estimates. The Overview tab counts games, not individual players.",
          "Nhóm theo ngày và thiết bị ghi nhận đầu tiên. Chơi tiếp cập nhật nhóm cũ. Khảo sát tính theo ngày và thiết bị gửi. Tối đa 90 ngày theo giờ Việt Nam. Không ước tính ngược. Tổng quan đếm theo ván.",
        ),
      ],
      [
        tr("Limitations", "Giới hạn"),
        tr(
          "Only browsers sharing usage data appear in stage counts. Offline events can be lost. Survey participation is voluntary and answers are not linked to individual activity. Small groups and uneven coverage limit conclusions.",
          "Chỉ tính lượt có bật thống kê. Mất mạng có thể thiếu sự kiện. Góp ý tự nguyện, tách khỏi lịch sử từng người. Mẫu nhỏ và thời gian thu thập chưa đủ sẽ hạn chế kết luận.",
        ),
      ],
    ];
    return (
      panel(
        tr("How to read the report", "Cách đọc báo cáo"),
        `<dl class="jEvidence">${items.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join("")}</dl>`,
      ) +
      `<a href="${farmHost.asset("privacy.txt")}" target="_blank" rel="noopener">${tr("Privacy & retention", "Quyền riêng tư và lưu trữ")}</a>`
    );
  }
  function render(data) {
    const selects = group(
      "days",
      [1, 7, 14, 30, 90].map((n) => [
        n,
        n === 1 ? tr("Today", "Hôm nay") : n + tr(" days", " ngày"),
      ]),
    );
    const choices = group("device", [
      ["all", tr("All devices", "Mọi thiết bị")],
      ...Object.entries(devices).map(([k, v]) => [k, tr(...v)]),
    ]);
    const sheets = group("sheet", [
      ["stages", tr("Stages", "Từng chặng")],
      ["survey", tr("Survey", "Khảo sát")],
      ["compare", tr("Review", "Đối chiếu")],
      ["methods", tr("Definitions", "Cách tính")],
    ]);
    const since = data.since
      ? tr("First retained run ", "Lượt đầu còn lưu ") +
        new Date(data.since).toLocaleDateString(
          lang === "vi" ? "vi-VN" : "en-GB",
          { timeZone: "Asia/Ho_Chi_Minh" },
        )
      : tr(
          "Waiting for the first measured run",
          "Đang chờ lượt chơi đầu tiên có dữ liệu",
        );
    return `<div class="insights jReport"><div class="iaTools">${sheets}<div>${selects}<button class="iaExport" data-report>${icon("Download")}CSV</button></div></div>
   <div class="iaTools">${choices}<span class="jDates">${range(data.current)} · UTC+7<br>${since}</span></div>
   ${{ stages, survey, compare, methods }[state.sheet](data)}</div>`;
  }
  function saveFile(data, text, format) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(["\uFEFF", text], {
        type:
          (format === "md" ? "text/markdown" : "text/csv") + ";charset=utf-8",
      }),
    );
    a.download = `DOOME-${data.current.from}-${data.current.to}-${data.device}.${format}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  }
  function review(data) {
    const label = tr("DOOME playtest review", "DOOME · Báo cáo chơi thử");
    const result = [
      `# ${label}`,
      `${range(data.current)} · UTC+7 · ${data.device} · ${new Date(data.asOf).toISOString()}`,
      tr(
        "Goal — Can a new player make a guitar loop they want to keep?",
        "Mục tiêu — Người mới có tạo được vòng guitar muốn giữ lại không?",
      ),
      roles(),
      retention(),
      tr(
        "First observed browser and device per run. Participants can return. The current period includes today. Survey responses use submission dates and are voluntary. The two sources cannot be matched to individuals.",
        "Mỗi lượt gắn với trình duyệt và thiết bị đầu tiên. Kỳ hiện tại gồm cả hôm nay. Khảo sát tự nguyện theo ngày gửi. Không ghép phản hồi với hành vi của từng người.",
      ),
    ];
    for (const mode of modes) {
      const m = data.current[mode],
        s = m.survey,
        prev = data.previous?.[mode];
      result.push(
        "## " + mode,
        tr("Completed all four stages", "Hoàn thành đủ bốn chặng") +
          " — " +
          cohort(m) +
          " (" +
          pc(m.rate) +
          ")",
        tr("Distinct finishers", "Người hoàn thành") +
          " — " +
          m.finishers +
          "/" +
          m.stages[0].players +
          " (" +
          pc(m.finishers, m.stages[0].players) +
          ")",
      );
      if (prev)
        result.push(
          range(data.previous) +
            " · " +
            cohort(prev) +
            " (" +
            pc(prev.rate) +
            ") · Δ " +
            delta(m.rate, prev.rate),
        );
      result.push(
        [
          tr(
            "| Stage | Players | Players lost | Runs | Passed | Pending | Drops | Drop rate | Previous drop rate | Mean time |",
            "| Chặng | Người | Người bỏ | Lượt | Qua | Đang chơi | Lượt bỏ | Tỉ lệ bỏ | Tỉ lệ bỏ kỳ trước | TB mỗi lượt |",
          ),
          "|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|",
          ...m.stages.map((r, i) => {
            const old = prev?.stages[i];
            return (
              "| " +
              [
                names()[i],
                r.players,
                r.lost,
                r.runs,
                r.passed,
                r.pending,
                r.dropped,
                pc(r.dropped, r.runs),
                old ? pc(old.dropped, old.runs) : "—",
                clock(r.mean),
              ].join(" | ") +
              " |"
            );
          }),
        ].join("\n"),
      );
      result.push(
        tr("### Survey", "### Khảo sát") +
          " · n = " +
          s.n +
          " · " +
          s.finished +
          tr(" after playback", " sau khi hết bài"),
      );
      for (const [k, [q, ...opts]] of Object.entries(questions)) {
        result.push(
          "**" +
            tr(...q) +
            "**  \n" +
            opts.map((o, j) => tr(...o) + " " + s.votes[k][j]).join(" · "),
        );
      }
      result.push(
        tr(
          "### Findings and proposed tests",
          "### Quan sát và đề xuất kiểm chứng",
        ),
      );
      for (const [k, v] of synthesis(m)) result.push("**" + k + "** — " + v);
    }
    result.push(
      tr("## Limits and next review", "## Giới hạn và lần đánh giá tiếp theo"),
      tr(
        "Shared devices, missing events, small samples and different follow-up times can affect comparisons. Test the suspected cause with observed tasks before changing the product.",
        "Dùng chung máy, mất sự kiện, mẫu nhỏ và thời gian theo dõi khác nhau có thể làm lệch so sánh. Quan sát người chơi làm nhiệm vụ để kiểm chứng giả thuyết trước khi sửa.",
      ),
      tr(
        "Record the device, reproducible issue, evidence link, alternative considered, decision, owner, due date and outcome. Compare equivalent tests and archive the CSV and walkthrough for each build.",
        "Ghi lại thiết bị, lỗi tái hiện được, liên kết bằng chứng, phương án khác, quyết định, người phụ trách, hạn và kết quả. So sánh các lần thử tương đương, lưu CSV và video cho mỗi phiên bản.",
      ),
    );
    saveFile(data, result.join("\n\n"), "md");
  }
  function download(data, kind) {
    if (kind === "review") return review(data);
    const rows = [
      [
        "snapshot_utc",
        "cohort",
        "from_utc7",
        "to_utc7",
        "device",
        "mode",
        "source",
        "stage",
        "question",
        "measure",
        "choice",
        "value",
        "denominator",
        "unit",
      ],
    ];
    for (const period of ["current", "previous"])
      if (data[period])
        for (const mode of modes) {
          const group = data[period],
            m = group[mode],
            s = m.survey;
          function row(
            source,
            stage,
            metric,
            x,
            unit = "count",
            base = "",
            question = "",
            choice = "",
          ) {
            rows.push([
              new Date(data.asOf).toISOString(),
              period,
              group.from,
              group.to,
              data.device,
              mode,
              source,
              stage,
              question,
              metric,
              choice,
              x ?? "",
              base,
              unit,
            ]);
          }
          row("game", "", "starts", m.starts);
          row("game", "", "completed_all", m.complete, "runs", m.starts);
          row("game", "", "completion_rate", m.rate, "fraction", m.starts);
          row(
            "game",
            "",
            "distinct_finishers",
            m.finishers,
            "players",
            m.stages[0].players,
          );
          row(
            "game",
            "",
            "player_completion_rate",
            m.stages[0].players ? m.finishers / m.stages[0].players : null,
            "fraction",
            m.stages[0].players,
          );
          row("game", "", "resumed_after_30m", m.resumed, "runs", m.starts);
          for (const r of m.stages) {
            const name = r.stage + " " + names()[r.stage - 1];
            for (const k of [
              "players",
              "lost",
              "runs",
              "passed",
              "pending",
              "dropped",
            ])
              row(
                "game",
                name,
                k,
                r[k],
                ["players", "lost"].includes(k) ? "players" : "runs",
              );
            row(
              "game",
              name,
              "drop_rate_30m",
              r.runs ? r.dropped / r.runs : null,
              "fraction",
              r.runs,
            );
            row(
              "game",
              name,
              "mean_active",
              r.mean == null ? null : r.mean / 1000,
              "seconds",
              r.runs,
            );
          }
          row("survey", "", "responses", s.n);
          row("survey", "", "after_song", s.finished, "responses", s.n);
          s.atStage.forEach((n, i) => row("survey", i + 1, "responses", n));
          for (const [k, counts] of Object.entries(s.votes))
            counts.forEach((n, i) =>
              row(
                "survey",
                "",
                k,
                n,
                "responses",
                s.n,
                tr(...questions[k][0]),
                tr(...questions[k][i + 1]),
              ),
            );
        }
    const text = rows
      .map((line) =>
        line.map((x) => '"' + String(x).replaceAll('"', '""') + '"').join(","),
      )
      .join("\r\n");
    saveFile(data, text, "csv");
  }
  return {
    path: () => `journey?days=${state.days}&device=${state.device}`,
    select(k, v) {
      state[k] = v;
    },
    render,
    download,
  };
})();
