// All exports are generated locally from the concert currently on screen.
function recordImage(album, vinyl) {
  const art = svg(
    300,
    300,
    album.record.picture,
    'xmlns="http://www.w3.org/2000/svg"',
  );
  if (!vinyl) return art;
  const grooves = rep(
    27,
    (i) =>
      `<circle cx="360" cy="360" r="${171 + i * 6.95}" fill="none" stroke="#41414d" stroke-width="1.25"/>`,
  );
  return svg(
    720,
    720,
    '<defs><clipPath id="label"><circle cx="360" cy="360" r="161"/></clipPath><radialGradient id="black"><stop stop-color="#31313b"/><stop offset="1" stop-color="#171722"/></radialGradient></defs>' +
      dot(360, 360, 359, "url(#black)") +
      grooves +
      '<g clip-path="url(#label)">' +
      album.cover.replace(
        "<svg ",
        '<svg x="199" y="199" width="322" height="322" ',
      ) +
      "</g>",
    'xmlns="http://www.w3.org/2000/svg"',
  );
}
async function svgBitmap(source, width, height) {
  const img = new Image();
  const url = URL.createObjectURL(
    new Blob([source], { type: "image/svg+xml;charset=utf-8" }),
  );
  try {
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = () => reject(new Error("Could not render image"));
      img.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    canvas.getContext("2d").drawImage(img, 0, 0, width, height);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}
function pngFile(canvas) {
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Image too large"));
    }, "image/png"),
  );
}
async function coverPng(album, vinyl) {
  const source = recordImage(album, vinyl).replace(
    "<svg ",
    '<svg width="2048" height="2048" ',
  );
  return pngFile(await svgBitmap(source, 2048, 2048));
}
function availableFiles(song) {
  return [
    {
      name: "mix",
      cl: "wav",
      ext: "wav",
      glyph: "AudioLines",
      title: tr("Full mix", "Bản phối đầy đủ"),
      create: () => wav(song.record.buffer),
    },
    {
      name: "guitar",
      cl: "guitarWav",
      ext: "wav",
      glyph: "Music2",
      title: tr("Guitar only", "Guitar riêng"),
      create: () => isolatedGuitar(song.record),
    },
    {
      name: "score",
      cl: "sheetPdf",
      ext: "pdf",
      glyph: "ListMusic",
      title: tr("Sheet music", "Bản nhạc có khuông"),
      create: () => sheetPdf(song),
    },
    {
      name: "cover",
      cl: "art coverPng",
      ext: "png",
      glyph: "Sparkles",
      title: tr("Cover art", "Ảnh bìa"),
      create: () => coverPng(song, false),
    },
    {
      name: "vinyl",
      cl: "vinylPng",
      ext: "png",
      glyph: "Disc3",
      title: tr("Vinyl record", "Ảnh đĩa nhạc"),
      create: () => coverPng(song, true),
    },
    {
      name: "vinyl",
      cl: "artSvg",
      ext: "svg",
      glyph: "Pencil",
      title: tr("Vector record", "Đĩa dạng vector"),
      create: () =>
        new Blob([recordImage(song, true)], { type: "image/svg+xml" }),
    },
  ];
}
function fileName(title, stem, ext) {
  const safe = title
    .normalize("NFC")
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
  return `DOOME - ${safe || "Song"} - ${stem}.${ext}`;
}
function canSendFile(file) {
  try {
    return Boolean(
      file && navigator.share && navigator.canShare?.({ files: [file] }),
    );
  } catch {
    // Some embedded browsers block the Web Share API on this page.
    return false;
  }
}
function openDownloads(song) {
  const items = availableFiles(song);
  modal(
    tr("Download", "Tải xuống"),
    `<div class="fileMenu">
    <div class="exportHead"><div>${song.cover}</div><div><strong>${esc(song.title)}</strong><small>${song.form.style.name} · ${song.form.bpm} BPM</small></div></div>
    <div class="exportList">${items.map((item, i) => `<button type="button" class="${item.cl}" data-file="${i}" data-export-key="file_${item.name}_${item.ext}"><span>${icon(item.glyph)}</span><strong>${item.title}</strong><small>${item.ext.toUpperCase()}</small>${icon("Download")}</button>`).join("")}</div>
    <div class="fileResult" aria-live="polite"></div></div>`,
  );
  dialog.scrollTop = 0;
  const list = $(".exportList"),
    result = $(".fileResult");
  let url;
  function release() {
    if (!url) return;
    // Allow slower browsers time to accept an in-flight download after close.
    const prev = url;
    url = null;
    setTimeout(() => URL.revokeObjectURL(prev), 60000);
  }
  dialog.addEventListener("close", release, { once: true });
  list.onclick = async (e) => {
    const button = e.target.closest("[data-file]");
    if (!button || button.disabled) return;
    const item = items[+button.dataset.file];
    const filename = fileName(song.title, item.name, item.ext);
    const original = button.innerHTML;
    release();
    list.querySelectorAll("button").forEach((b) => (b.disabled = true));
    button.classList.add("exporting");
    button.innerHTML = loadingInline(
      tr("Preparing ", "Đang tạo ") + item.ext.toUpperCase() + "…",
    );
    result.replaceChildren();
    try {
      await new Promise((r) => setTimeout(r, 32));
      const blob = await item.create();
      if (!list.isConnected || !dialog.open || album !== song) return;
      if (!blob?.size) throw new Error("Empty export");
      globalThis.farmUsage?.feature("export");
      globalThis.farmUsage?.feature("file_" + item.name + "_" + item.ext);
      url = URL.createObjectURL(blob);
      const file =
        typeof File === "function"
          ? new File([blob], filename, { type: blob.type })
          : null;
      result.innerHTML = `<small>${tr("File ready", "Tệp đã sẵn sàng")} · ${(blob.size / 1048576).toFixed(2)} MB</small>
        <div><a class="saveAgain">${icon("Download")}${tr("Save again", "Tải lại")}</a>
        <a class="openFile" target="_blank" rel="noopener">${icon("Eye")}${tr("Open file", "Mở tệp")}</a></div>`;
      const save = result.querySelector(".saveAgain");
      save.href = url;
      save.download = filename;
      result.querySelector(".openFile").href = url;
      // Keep the explicit links usable if this browser blocks automatic downloads.
      try {
        save.click();
      } catch {}
      if (canSendFile(file)) {
        const share = document.createElement("button");
        share.type = "button";
        share.innerHTML = icon("Share2") + tr("Share file", "Gửi tệp");
        share.onclick = async () => {
          try {
            await navigator.share({ files: [file], title: song.title });
          } catch (err) {
            if (err.name !== "AbortError")
              globalThis.farmUsage?.measure("shareFail");
            if (err.name !== "AbortError")
              toast(
                tr(
                  "Save the file to share it.",
                  "Hãy tải tệp về máy để chia sẻ.",
                ),
              );
          }
        };
        result.querySelector("div").append(share);
      }
    } catch (err) {
      globalThis.farmUsage?.measure("exportFail");
      console.error(err);
      result.textContent = tr(
        "Could not prepare this file. Please try again.",
        "Chưa tạo được tệp. Hãy thử lại.",
      );
    } finally {
      button.innerHTML = original;
      button.classList.remove("exporting");
      list.querySelectorAll("button").forEach((b) => (b.disabled = false));
      if (dialog.open && result.isConnected)
        result.scrollIntoView({ block: "nearest" });
    }
  };
}
