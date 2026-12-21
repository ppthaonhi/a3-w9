// Keep each couplet intact. The second line belongs to the scene in the first.
// The Stage 2 checks read the project's no-ai-slop rules against the same bank.
const lyricCoach = (() => {
  const scenes = {
    vi: [
      [
        "mưa|mái hiên|ướt|áo mưa|trú mưa|giông|bão|chiếc ô",
        [
          "Cơn mưa tạnh từ lâu rồi\nSao mình còn đứng dưới mái hiên?",
          "Kẹt giữa cơn mưa ở đầu cầu\nHai đứa nhường nhau nửa cái dù",
          "Cơn mưa chiều nay to quá\nGọi ba lần mới nghe tiếng nhau",
          "Qua cơn mưa, quần xắn tới đầu gối\nCậu cõng tớ qua một khúc đường thôi",
          "Chờ cho hết cơn mưa này\nRồi trả tay đây, ai cho nắm hoài?",
          "Cơn mưa đầu mùa, nhà lại dột\nMẹ lấy nồi, con lấy thau",
        ],
      ],
      [
        "trăng|đêm|khuya|sân thượng|mất ngủ|sao trời|ban công",
        [
          "Ánh trăng lọt qua khe cửa\nVừa ngang tầm mắt mèo con",
          "Đèn đường tắt, còn ánh trăng\nCậu nhìn rõ mặt tớ chưa?",
          "Xỏ dép dưới ánh trăng\nĐi về hai chiếc cùng chân trái",
          "Ánh trăng loang trên sàn gạch\nNằm xích vào, chừa chỗ cho tớ",
          "Tắt đèn đi cho rõ ánh trăng\nKể tiếp đi, rồi hai người có gặp?",
        ],
      ],
      [
        "hè|tiếng ve|phượng|tan học|kem|nóng",
        [
          "Mùa hè năm ấy mất điện hoài\nBà quạt cho tôi đến mỏi tay",
          "Mùa hè tụi mình mười bảy\nCắt tóc cho nhau, hỏng cả hai",
          "Mùa hè ngắn bằng que kem\nChưa đi hết ngõ đã lem đầy tay",
          "Cả mùa hè ngồi sau xe cậu\nTớ thuộc đường mà cứ bảo quên",
          "Mùa hè này về quê không?\nKhế chua sau bếp trĩu cành rồi",
        ],
      ],
      [
        "tình đầu|mối tình|yêu|thích|thầm thương|thương|hẹn|nắm tay",
        [
          "Tình đầu ngồi ngay bàn trước\nTớ thuộc từng nét chữ nghiêng",
          "Mẹ hỏi tình đầu tên gì\nTôi mải gỡ xương con cá",
          "Tình đầu đi ăn chè đậu\nHai cái muỗng, một ly đầy",
          "Tình đầu chờ ở đầu hẻm\nCó cái chuông xe cứ bấm hoài",
          "Gặp lại tình đầu trên phố\nLỡ gọi nhau bằng tên hồi nhỏ",
        ],
      ],
      [
        "tình yêu|yêu nhau|tỏ tình|nụ hôn|người yêu",
        [
          "Hồi bé tôi hay hỏi mẹ\nTình yêu có vị gì?",
          "Tình yêu hồi còn đi học\nChia đôi một ly trà",
          "Ba chẳng biết hát nhạc tình yêu\nMẹ tập cho ba cả buổi chiều",
          "Bàn chuyện tình yêu tới khuya\nCơm trên bếp khê từ lúc nào",
        ],
      ],
      [
        "trường|lớp|sách|bàn học|vở|đi học|bút|thi|bài tập|bạn",
        [
          "Cậu cho tớ mượn cây bút\nMai gặp nhau tớ trả, được không?",
          "Cả lớp lo chép bài trên bảng\nRiêng bàn cuối vẽ con mèo",
          "Hôm chụp hình, trời nắng gắt\nCả lớp nheo mắt giống hệt nhau",
          "Học thuộc bài rồi đó chứ\nĐứng cạnh cậu lại quên",
        ],
      ],
      [
        "chờ|điện thoại|tin nhắn|cuộc gọi|gọi|nhắn|nhớ|buồn|xa|chia tay|cô đơn",
        [
          "Cậu gõ được gì mà lâu thế?\nTớ rửa xong cả chồng ly",
          "Số cũ vẫn còn nhớ hết\nSáu số đầu bấm rất nhanh",
          "Nhớ thì cứ gọi, cậu bảo thế\nBa giờ sáng có tính không?",
          "Đã tính chào nhau rồi cúp máy\nMà giờ nghe rõ cả tiếng gà",
          "Tôi vẫn để chuông thật lớn\nLỡ nửa đêm có ai cần",
        ],
      ],
      [
        "nhà|cơm|mẹ|quê|gia đình|bếp|bà ngoại|má|ba ơi|bố",
        [
          "Mẹ để cơm trong nồi\nCon về khẽ thôi, em ngủ",
          "Về nhà chưa kịp cởi giày\nBa kêu vào giữ cái thang",
          "Tủ lạnh nhà mình kêu to quá\nXa nhà lại thiếu tiếng này",
          "Mẹ gửi theo tàu hai ký ổi\nTới nơi thơm cả một toa",
        ],
      ],
      [
        "nắng|gió|mùa thu|lá rụng|thu sang|mùa đông|lạnh",
        [
          "Nắng chiếu ngang qua cửa kính\nCậu nhường tớ chỗ ngồi trong",
          "Gió thổi bay tờ nhạc\nVẫn hát trúng từng câu",
          "Mùa thu năm ấy, tớ nhớ\nCậu mặc áo len sớm nhất trường",
          "Mùa đông vừa rồi lạnh thế\nHai bàn tay chung một túi quần",
          "Nắng còn trên vai áo\nPhơi thêm một lát rồi về",
        ],
      ],
      [
        "xe|đường|phố|bến|tàu|chuyến đi|đi xa|sài gòn|hà nội",
        [
          "Chuyến xe sau còn lâu lắm\nNgồi đây ăn hết gói xôi đi",
          "Đường một chiều, tôi lỡ rẽ\nLại ngang nhà cũ một lần",
          "Qua ba ngã tư đèn đỏ\nTay còn ôm bó hoa sau lưng",
          "Xe chưa dừng hẳn ở ga\nĐã trông thấy má vẫy hai tay",
        ],
      ],
      [
        "cà phê|trà|quán|sữa|ly đá|đắng",
        [
          "Cà phê đá, ly thứ hai\nNgồi chờ cậu đến tê hai chân rồi",
          "Ly trà sữa còn nguyên đá\nMình nói gì mà hết chiều?",
          "Quán cà phê giờ thành tiệm tóc\nVẫn cái gương tròn sát bên hiên",
          "Cà phê hôm nay đắng quá\nCho xin thêm chút sữa đi",
        ],
      ],
      [
        "cừu|đồi|cỏ|trại|ruộng|đồng|hát|nhạc|đàn|guitar|bass",
        [
          "Cừu con chui qua rào\nĐi ba bước, ngoái đầu tìm mẹ",
          "Trên đồi cỏ có đứa hát sai\nHát lần hai, cả bầy sai theo",
          "Cây đàn còn thiếu một dây\nĐể tôi hát thế chỗ này cho nghe",
          "Đếm đi đếm lại đàn cừu\nThiếu con nằm ngủ dưới chân mình",
        ],
      ],
      [
        "biển|sông|bờ|sóng|cát|bãi|thuyền",
        [
          "Đi biển về từ thứ bảy\nSáng nay giày vẫn đầy cát",
          "Ra biển chơi mà quên đồ bơi\nMặc luôn áo trắng nhảy ùm thôi",
          "Cậu viết tên mình lên cát\nTớ canh chừng sóng bằng hai tay",
        ],
      ],
    ],
    en: [
      [
        "rain|raining|rainy|storm|wet|umbrella|shelter|pouring",
        [
          "The rain let up an hour ago\nWhy are we still under here?",
          "You said the rain would stop by ten\nIt's half past two. Deal me in",
          "We rode six blocks in the rain\nYou held the pizza on your head",
          "Rain on the roof of a parked car\nTurn the radio down a little",
          "Let the rain come through the roof\nI'll get the pots, you get the pans",
          "You ran barefoot through the rain\nI lost a shoe and missed the train",
        ],
      ],
      [
        "moonlight|moon|night|midnight|stars|late|sleep|dark",
        [
          "Moonlight on the kitchen floor\nWe dance around the creaky board",
          "I cut your hair by moonlight\nIt looked much better then",
          "In the moonlight by the pool\nI almost told you why I moved",
          "There's enough moonlight to read by\nPass the letter back to me",
          "We took the long way home by moonlight\nYou knew a shortcut, so did I",
        ],
      ],
      [
        "summer|sun|sunshine|sunny|july|heat|hot|ice cream",
        [
          "All summer in the back seat\nDrawing maps on dusty glass",
          "One summer we cut our own hair\nI still won't show you the pictures",
          "Summer at my grandma's house\nOne fan between the four of us",
          "We spent the summer fixing bikes\nAnd rode them once, the final night",
          "That summer I could hear your laugh\nTwo backyards over, clear as day",
        ],
      ],
      [
        "first love|love|heart|crush|kiss|date|darling",
        [
          "My first love worked the corner store\nI bought one apple at a time",
          "First love in the back of the bus\nOne pair of earbuds split between us",
          "My first love had a crooked tooth\nI drew it on my desk at school",
          "Dad asked about my first love\nI took another bite of toast",
          "I saw my first love yesterday\nWe both pretended to be late",
        ],
      ],
      [
        "winter|autumn|fall|cold|snow|leaves",
        [
          "The first snow of the winter\nYou caught it on your tongue",
          "All through the fall you wore my coat\nI found your bus pass in the sleeve",
          "It's cold enough to see your breath\nYou try to blow a smoke ring",
          "You swept the autumn leaves in piles\nI jumped in, boots and all",
        ],
      ],
      [
        "school|class|books|desk|exam|friends|friend|homework",
        [
          "You saved a seat beside you\nWith a bag that weighed a ton",
          "We passed a note across the aisle\nAnd three more kids drew on your smile",
          "My name's still carved into the desk\nYou spelled it wrong. I liked it best",
        ],
      ],
      [
        "text|phone|call|miss|goodbye|gone|alone|lonely|heartbreak|sad|waiting",
        [
          "You said to call if I got lonely\nDoes four in the morning count?",
          "I know the first six numbers\nMy thumb still knows the rest",
          "You fell asleep mid-sentence\nI stayed to hear the kettle click",
          "I washed a sink full of dishes\nWaiting for those dots to turn to words",
        ],
      ],
      [
        "home|house|dad|mom|mum|kitchen|family|grandma|mama",
        [
          "Dad still waves me down the street\nIn socks out on the freezing drive",
          "Mom keeps a chair by the stove\nI sit there while she peels",
          "Our fridge used to rattle all night\nI miss that sound in my new place",
        ],
      ],
      [
        "bus|train|ride|road|street|car|trip|town|city|station",
        [
          "You got off two stops early\nI got off two stops late",
          "I missed my train on purpose\nYou were halfway through a story",
          "I turned right at the old school\nAnd ended up outside your door",
        ],
      ],
      [
        "coffee|tea|milk|cafe|café|cup|sugar",
        [
          "The coffee shop's a barber's now\nThey kept our little window seat",
          "You take your coffee black these days\nI put the sugar back",
          "Two cups of tea gone cold again\nTell me how your story ends",
        ],
      ],
      [
        "sheep|lamb|hill|farm|grass|fields|sing|song|guitar|bass|music",
        [
          "I counted sheep till half past three\nOne lay down and counted me",
          "My guitar's missing a string\nYou can sing that part for me",
          "One lamb slipped under the gate\nAnd stood outside to let us know",
          "Somebody sang the wrong note twice\nAnd we all joined in on three",
        ],
      ],
      [
        "sea|beach|ocean|sand|wave|waves|boat|river|shore",
        [
          "It's been a week since we left the beach\nI'm still shaking sand out of my shoes",
          "We wrote our names down by the sea\nYou held the tide back with your feet",
          "The boat was barely off the shore\nYou asked if we could go once more",
        ],
      ],
    ],
  };

  const clean = (s) => s.trim().normalize().toLowerCase().replace(/\s+/g, " ");
  const words = (s) =>
    clean(s)
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .trim();
  const has = (s, key) => (" " + s + " ").includes(" " + key + " ");
  const recent = [];
  const pick = (list) => list[Math.floor(Math.random() * list.length)];

  function matchingScene(bank, lines) {
    // Prefer the most recent line with a concrete cue, including the unpinned draft.
    for (const line of lines.slice().reverse()) {
      const text = words(line);
      let best = 0,
        chosen;
      for (const [tags, pairs] of bank) {
        const score = tags
          .split("|")
          .reduce((sum, tag) => sum + (has(text, tag) ? tag.length : 0), 0);
        if (score > best) {
          best = score;
          chosen = pairs;
        }
      }
      if (chosen) return chosen;
    }
  }

  // Adapt only words in our own couplets. Never substitute inside player text.
  function voices(lines) {
    for (const line of lines.slice().reverse()) {
      const text = words(line);
      if (has(text, "tớ") || has(text, "cậu")) return ["tớ", "cậu"];
      if (has(text, "tui"))
        return [
          "tui",
          has(text, "ông") ? "ông" : has(text, "bà") ? "bà" : "bạn",
        ];
      if (has(text, "tôi")) return ["tôi", "bạn"];
      if (has(text, "mình") && has(text, "bạn")) return ["mình", "bạn"];
      if (has(text, "em") && has(text, "anh"))
        return text.split(" ").indexOf("anh") < text.split(" ").indexOf("em")
          ? ["anh", "em"]
          : ["em", "anh"];
    }
    return null;
  }
  function adapt(pair, pronouns) {
    return pair.replace(
      /(^|[^\p{L}])(tớ|tôi|cậu)(?!\p{L})/giu,
      (_, before, match) => {
        const word = pronouns[Number(match.toLowerCase() === "cậu")];
        return (
          before +
          (match[0] === match[0].toUpperCase()
            ? word[0].toUpperCase() + word.slice(1)
            : word)
        );
      },
    );
  }

  function custom(k, vi) {
    const key = words(k);
    const options = vi
      ? [
          "Cậu viết “@” lên tay tớ\nTớ đi rửa bát một tay",
          "Băng cũ có ghi “@”\nMở ra toàn tiếng cười của cậu",
          "Cậu nhắn “@” rồi thôi\nTớ đợi thêm một dòng nữa",
          "Đến đoạn “@” thì đứt dây\nCả bàn vẫn hát, còn ai giữ nhịp?",
          "Cậu đọc “@” lần nữa đi\nTớ thích nghe giọng cậu lúc buồn ngủ",
          "Đằng sau tấm ảnh có ghi “@”\nAi chụp cho mình hôm ấy nhỉ?",
        ]
      : [
          "You wrote “@” on my hand\nI washed the dishes with the other one",
          "The tape was labeled “@”\nIt was mostly you laughing",
          "All you sent was “@”\nI waited for the second line",
          "We got as far as “@”\nAnd the whole back row sang along",
          "Say “@” again for me\nI like the way you sound half asleep",
          "On the back you wrote “@”\nWho took that picture of us two?",
        ];
    if (
      vi &&
      /^(đà lạt|sài gòn|hà nội|huế|hội an|đà nẵng|nha trang|vũng tàu|hải phòng)$/.test(
        key,
      )
    )
      return [
        "Hẹn nhau ở @\nCậu mang đàn, tớ mang loa nhé",
        "Xe về @ còn hai chỗ\nTớ giữ cho cậu ghế sát cửa sổ",
        "Lần cuối mình về @\nQuán quen còn bán đến khuya",
        "Từ @ về tới đây\nTớ nghe đi nghe lại một bài",
      ];
    if (
      vi &&
      /^(nhớ|thương|yêu|mơ|đợi|chờ|thích|ghét|muốn|buồn|vui|đau|sợ|quên)( |$)/.test(
        key,
      )
    )
      return [
        "Cứ tưởng bận là thôi\nAi dè vẫn @",
        "Có hôm đang ngồi ăn cơm\nTự dưng lại thấy @",
        "Nói khẽ thôi, @\nĐứa bàn bên nó nghe bây giờ",
        "Mãi đến tận lúc về\nTớ mới dám nói là @",
      ];
    if (vi && /^(mưa|trời mưa)( |$)/.test(key))
      return [
        "@, ngồi sát vào\nMái hiên này che được bao nhiêu",
        "@, quán vắng dần\nMình ở lại thêm một bài đi",
        "Ngoài kia @\nCó ai bỏ quên quần áo trên dây?",
        "@, giày ướt cả đôi\nCậu đưa chân đây, tớ cõng",
      ];
    if (
      vi &&
      /^(tình bạn|hạnh phúc|cô đơn|nỗi buồn|kỷ niệm|tuổi thơ|thanh xuân|bình yên|tự do|gia đình)$/.test(
        key,
      )
    )
      return [
        "Hồi bé tớ vẽ @\nBằng bút sáp màu xanh",
        "Nhắc đến @, lạ ghê\nTớ lại nhớ nhà mình hồi mất điện",
        "Cậu hỏi @ là gì\nTớ đưa cậu xem tấm ảnh cũ",
        "Bài văn về @\nTớ viết hai trang về cậu",
      ];
    if (!vi && /^(i |we |you |don t |come |stay |love |miss )/.test(key))
      return [
        "“@”\nI practiced that part in the car",
        "“@”\nSay it so I know you mean it",
        "I heard you sing “@”\nThrough the wall at half past two",
        "“@”\nI wrote it down then tore it up",
      ];
    return options;
  }

  function suggest({ language, keyword = "", lyrics = [] }, candidate) {
    const vi = language === "vi",
      bank = vi ? scenes.vi : scenes.en;
    const lines = lyrics
      .join("\n")
      .split(/\r?\n/)
      .filter((l) => l.trim());
    const written = new Set(lines.map(words));
    const k = keyword.trim(),
      term = words(k);
    const pronouns = vi && voices(lines);
    const all = bank.flatMap(([, pairs]) => pairs);
    const primary = k
      ? all.filter((p) => term && has(words(p), term))
      : matchingScene(bank, lines) || all;
    const fresh = (pair) =>
      pair.split("\n").every((line) => !written.has(words(line)));
    const viable = (list) =>
      list
        .map((p) => (pronouns ? adapt(p, pronouns) : p))
        .map((p) => p.replace("@", () => k))
        .filter((p) => (!k || clean(p).includes(clean(k))) && fresh(p));
    const direct = viable(primary);
    let options = direct;
    if (k && direct.length < 4) {
      const extras = viable(custom(k, vi));
      options = [...direct, ...extras];
    }
    if (!options.length)
      options = k
        ? viable(
            vi
              ? ["“@” trên vé xe\nCậu còn giữ tấm kia không?"]
              : ["“@” on a ticket stub\nHave you still got the other half?"],
          )
        : viable(all);
    if (!options.length) return null;
    const seen = (pair) => recent.indexOf(clean(pair));
    const first = direct.filter((p) => seen(p) < 0);
    const freshIdeas = options.filter((p) => seen(p) < 0);
    let idea = first.length
      ? pick(first)
      : freshIdeas.length
        ? pick(freshIdeas)
        : options.sort((a, b) => seen(a) - seen(b))[0];
    if (typeof candidate === "string") {
      const pair = candidate.trim().replace(/\r\n/g, "\n");
      const parts = pair.split("\n");
      if (
        parts.length === 2 &&
        parts.every((l) => l.trim() && l.length <= 100) &&
        clean(pair).includes(clean(k)) &&
        fresh(pair) &&
        seen(pair) < 0 &&
        words(parts[0]) !== words(parts[1]) &&
        !/^(here(?:'s| are)|verse\b|dưới đây|gợi ý|[-#*])|—|\*\*|miền ký ức|deep within|tapestry of|journey of|trái tim ngân vang/imu.test(
          pair,
        )
      )
        idea = pair;
    }
    if (seen(idea) >= 0) recent.splice(seen(idea), 1);
    recent.push(clean(idea));
    if (recent.length > 64) recent.shift();
    return idea;
  }
  return { suggest, scenes };
})();
