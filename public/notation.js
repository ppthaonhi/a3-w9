// Format the actual arranged notes as a treble melody and transposing bass
// guitar stave. A pulse is one notated eighth, before swing or performance lag.
function scoreKey(key, minor) {
  const fifths = [0, -5, 2, -3, 4, -1, 6, 1, -4, 3, -2, 5][
    (key + (minor ? 3 : 0)) % 12
  ];
  const signature = { C: 0, D: 0, E: 0, F: 0, G: 0, A: 0, B: 0 };
  for (const name of (fifths < 0 ? "BEADGCF" : "FCGDAEB").slice(
    0,
    Math.abs(fifths),
  ))
    signature[name] = Math.sign(fifths);
  const pitches = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function spell(n) {
    const pc = n % 12;
    const letter = Object.keys(pitches).find(
      (l) => (pitches[l] + signature[l] + 12) % 12 === pc,
    );
    if (letter) return [letter, signature[letter]];
    const chromatic = (fifths < 0 ? "CDDEEFGGAABB" : "CCDDEFFGGAAB")[pc];
    return [chromatic, pc - pitches[chromatic]];
  }
  function name(n) {
    const [letter, acc] = spell(n);
    return letter + ["b", "", "#"][acc + 1];
  }
  return { name, spell, signature, tonic: name(key) + (minor ? "m" : "") };
}
function chordSymbol(measure, key) {
  if (measure.symbol) return measure.symbol.replace("♯", "#").replace("♭", "b");
  const intervals = measure.tones.map((n) => (n - measure.root + 12) % 12);
  const third = { 2: "sus2", 3: "m", 4: "", 5: "sus4" }[intervals[1]];
  const extra = { 2: "add9", 9: "6", 10: "7", 11: "maj7" }[intervals[3]] || "";
  return (
    key.name(measure.root) +
    (third.startsWith("sus") ? extra + third : third + extra)
  );
}
function scoreVoice(notes, steps, key, shift = 0) {
  const active = {};
  const values = notes.slice();
  if (!values.length || values[0].pulse > 0) values.unshift({ pulse: 0 });
  function pitch(midi) {
    if (midi === undefined) return "z";
    const n = midi + shift;
    const [letter, acc] = key.spell(n);
    const octave = Math.floor(n / 12) - 5;
    const mark = octave < 0 ? ",".repeat(-octave) : "'".repeat(octave);
    const token = letter + mark;
    const prev = active[token] ?? key.signature[letter];
    active[token] = acc;
    return (prev === acc ? "" : ["_", "=", "^"][acc + 1]) + token;
  }
  return values
    .map((v, i) => {
      const length = (values[i + 1]?.pulse ?? steps) - v.pulse;
      const note = pitch(v.midi);
      const duration = (n) => (n === 1 ? "" : String(n));
      const join =
        length === 1 &&
        v.pulse % 2 === 0 &&
        (values[i + 2]?.pulse ?? steps) === v.pulse + 2;
      // Five and seven eighths cross the half-bar and need a tie.
      if (length === 5 || length === 7) {
        const first = 4 - v.pulse;
        return (
          note +
          duration(first) +
          "- " +
          note.replace(/^[_^=]/, "") +
          duration(length - first) +
          " "
        );
      }
      return note + duration(length) + (join ? "" : " ");
    })
    .join("")
    .trim();
}
function scoreABC(sheet, form) {
  const key = scoreKey(sheet.key, sheet.minor);
  const steps = form.style.steps;
  const lines = [
    "X:1",
    "%%score { M B }",
    "M:" + steps / 2 + "/4",
    "L:1/8",
    "V:M clef=treble",
    "V:B clef=bass",
    "K:" + key.tonic,
  ];
  for (let j = 0; j < sheet.measures.length; j += 4) {
    const chunk = sheet.measures.slice(j, j + 4);
    const end = j + 4 >= sheet.measures.length ? " |]" : " |";
    lines.push(
      "[V:M] " +
        chunk
          .map(
            (m) =>
              '"' +
              chordSymbol(m, key) +
              '"' +
              scoreVoice(m.melody, steps, key),
          )
          .join(" | ") +
        end,
    );
    lines.push(
      "[V:B] " +
        chunk.map((m) => scoreVoice(m.bass, steps, key, 12)).join(" | ") +
        end,
    );
  }
  return lines.join("\n");
}
if (typeof module !== "undefined")
  module.exports = { scoreKey, chordSymbol, scoreVoice, scoreABC };

// Load the two local MIT-licensed bundles only on the first PDF request.
const sheetScripts = new Map();
function loadSheetScript(src) {
  if (!sheetScripts.has(src)) {
    sheetScripts.set(
      src,
      new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = farmHost.asset(src);
        script.onload = resolve;
        script.onerror = () => {
          sheetScripts.delete(src);
          script.remove();
          reject(new Error("Could not load " + src));
        };
        document.head.append(script);
      }),
    );
  }
  return sheetScripts.get(src);
}
function engravedLines(sheet, form) {
  const host = document.createElement("div");
  host.style.cssText =
    "position:fixed;left:-5000px;top:0;width:1000px;color:#182438;pointer-events:none";
  document.body.append(host);
  try {
    const abc = scoreABC(sheet, form);
    ABCJS.renderAbc(host, abc, {
      staffwidth: 900,
      oneSvgPerLine: true,
      paddingtop: 6,
      paddingbottom: 6,
      paddingright: 5,
      paddingleft: 5,
      foregroundColor: "#17283d",
      format: { gchordfont: "Helvetica 17 bold", staffsep: 42, systemsep: 15 },
    });
    return Array.from(host.querySelectorAll("svg")).map((svg) => {
      const w = svg.width.baseVal.value,
        h = svg.height.baseVal.value;
      if (!svg.hasAttribute("viewBox"))
        svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
      svg.setAttribute("width", w * 3);
      svg.setAttribute("height", h * 3);
      return { source: new XMLSerializer().serializeToString(svg), w, h };
    });
  } finally {
    host.remove();
  }
}

async function sheetPdf(song) {
  await Promise.all([
    loadSheetScript("abcjs.min.js"),
    loadSheetScript("pdf-lib.min.js"),
    document.fonts.ready,
  ]);
  const { sheet } = song.record;
  const { style, bpm } = song.form;
  const systems = engravedLines(sheet, song.form);
  if (!systems.length) throw Error("No music was engraved");
  const doc = await PDFLib.PDFDocument.create();
  doc.setTitle(song.title);
  doc.setAuthor(song.authors);
  doc.setSubject("DOOME · " + style.name + " · " + bpm + " BPM");
  doc.setCreator("DOOME");
  const [width, height] = PDFLib.PageSizes.A4;
  const left = 36,
    inside = width - 2 * left,
    bottom = height - 49;
  const navy = PDFLib.rgb(0.11, 0.17, 0.26),
    slate = PDFLib.rgb(0.24, 0.35, 0.44),
    coral = PDFLib.rgb(0.86, 0.27, 0.39);
  const regular = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
  const bold = await doc.embedFont(PDFLib.StandardFonts.HelveticaBold);
  const thumbnail = await svgBitmap(
    recordImage(song, true).replace("<svg ", '<svg width="256" height="256" '),
    256,
    256,
  );
  const key = scoreKey(sheet.key, sheet.minor).tonic;
  const meta = [
    style.name,
    bpm + " BPM",
    style.steps / 2 + "/4",
    key,
    ["lofi", "swing"].includes(style.id) ? "Swing" : "",
  ]
    .filter(Boolean)
    .join("   ·   ");
  let page, y;
  // Use the game's local typefaces for user text, including Vietnamese accents.
  function strip(h) {
    const c = document.createElement("canvas");
    c.width = Math.round(inside * 3);
    c.height = Math.ceil(h * 3);
    const ctx = c.getContext("2d");
    ctx.scale(3, 3);
    return ctx;
  }
  const type = (ctx, size, weight = 500) => {
    ctx.font = weight + " " + size + 'px "Be Vietnam Pro", sans-serif';
    ctx.textBaseline = "alphabetic";
  };
  async function paint(canvas, top, h) {
    const png = await pngFile(canvas);
    const image = await doc.embedPng(await png.arrayBuffer());
    page.drawImage(image, {
      x: left,
      y: height - top - h,
      width: inside,
      height: h,
    });
    canvas.width = 1;
    canvas.height = 1;
  }
  function rule(at) {
    page.drawLine({
      start: { x: left, y: height - at },
      end: { x: width - left, y: height - at },
      thickness: 0.7,
      color: PDFLib.rgb(0.76, 0.83, 0.85),
    });
  }
  async function nextPage() {
    page = doc.addPage([width, height]);
    const first = doc.getPageCount() === 1;
    const h = first ? 86 : 43;
    const ctx = strip(h);
    const side = first ? 62 : 36;
    ctx.drawImage(thumbnail, inside - side - 2, 1, side, side);
    ctx.fillStyle = "#c33958";
    type(ctx, 8.7, 700);
    ctx.fillText("DOOME    /    " + tr("SHEET MUSIC", "BẢN NHẠC"), 0, 10);
    const title = song.title.replace(/\s+/g, " ");
    ctx.fillStyle = "#17283d";
    let size = first ? 22 : 14;
    const maxW = inside - side - 17;
    type(ctx, size, 700);
    while (size > 11 && ctx.measureText(title).width > maxW)
      type(ctx, --size, 700);
    ctx.fillText(title, 0, first ? 38 : 30, maxW);
    if (first) {
      ctx.fillStyle = "#405b70";
      type(ctx, 10.5);
      ctx.fillText(song.authors.replace(/\s+/g, " "), 0, 55, maxW);
      type(ctx, 10, 700);
      ctx.fillText(meta, 0, 77, maxW);
      const label = tr(
        "Bass sounds one octave lower",
        "Bass vang thấp hơn một quãng tám",
      );
      type(ctx, 8.5);
      ctx.textAlign = "right";
      ctx.fillText(label, inside - 1, 77, inside * 0.45);
    }
    await paint(ctx.canvas, 23, h);
    rule(24 + h);
    y = 30 + h;
  }
  await nextPage();
  for (let i = 0; i < systems.length; i++) {
    const line = systems[i];
    const h = (line.h * inside) / line.w;
    if (y + h + 5 > bottom) await nextPage();
    const canvas = await svgBitmap(
      line.source,
      Math.round(line.w * 2.42),
      Math.round(line.h * 2.42),
    );
    await paint(canvas, y, h);
    page.drawText(String(i * 4 + 1), {
      x: 16,
      y: height - y - 22,
      size: 8,
      font: bold,
      color: slate,
    });
    y += h + 8;
  }
  // Original lyrics live below the music, so long lines never cover a stave.
  const rows = [];
  const measure = strip(1);
  type(measure, 10.2);
  for (const [i, part] of song.lyrics.entries()) {
    if (i > 0) rows.push("");
    for (const line of part.trim().split(/\r?\n/)) {
      let remaining = line.trim();
      while (measure.measureText(remaining).width > inside - 1) {
        let cut = 1;
        const chars = Array.from(remaining);
        while (
          cut < chars.length &&
          measure.measureText(chars.slice(0, cut + 1).join("")).width <=
            inside - 1
        )
          cut++;
        const space = chars.lastIndexOf(" ", cut);
        if (space > cut / 2) cut = space;
        rows.push(chars.slice(0, cut).join(""));
        remaining = chars.slice(cut).join("").trimStart();
      }
      rows.push(remaining);
    }
  }
  for (let i = 0; i < rows.length;) {
    if (y + 26 + Math.min(4, rows.length - i) * 15 > bottom) await nextPage();
    const count = Math.min(rows.length - i, Math.floor((bottom - y - 26) / 15));
    const h = 26 + count * 15;
    const ctx = strip(h);
    type(ctx, 11, 700);
    ctx.fillStyle = "#bd3553";
    ctx.fillText(tr("Lyrics", "Lời bài hát"), 0, 14);
    type(ctx, 10.2);
    ctx.fillStyle = "#17283d";
    for (let j = 0; j < count; j++)
      ctx.fillText(rows[i + j], 0, 33 + j * 15, inside);
    await paint(ctx.canvas, y, h);
    i += count;
    y += h;
  }
  doc.getPages().forEach((p, i) => {
    page = p;
    rule(height - 38);
    p.drawText("DOOME", { x: left, y: 21, font: bold, size: 9, color: coral });
    p.drawText(style.name + "   /   " + bpm + " BPM", {
      x: left + 54,
      y: 21,
      font: regular,
      size: 8.5,
      color: slate,
    });
    const n = i + 1 + "  /  " + doc.getPageCount();
    p.drawText(n, {
      x: width - left - bold.widthOfTextAtSize(n, 9),
      y: 21,
      font: bold,
      size: 9,
      color: navy,
    });
  });
  return new Blob([await doc.save()], { type: "application/pdf" });
}
