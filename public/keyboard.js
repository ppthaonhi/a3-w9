// A CSS-rotated frame can't rotate a phone's native IME. Keep the original
// input and its listeners authoritative, including draft saves on each edit.
(() => {
  const frame = window.frameElement;
  if (frame?.id !== "farmLandscape") return;
  const rotated = () => frame.dataset.rotated === "true";
  const eligible = (el) =>
    rotated() &&
    el.matches(
      ".join input, .rollField input, .editor textarea, .keywordForm input",
    ) &&
    !el.readOnly &&
    !el.disabled;
  let pad;
  document.addEventListener(
    "pointerdown",
    (e) => {
      if (eligible(e.target)) e.target.inputMode = "none";
    },
    true,
  );
  document.addEventListener(
    "click",
    (e) => {
      if (!eligible(e.target) || pad) return;
      e.preventDefault();
      open(e.target);
    },
    true,
  );

  // Replace the tone only, keeping the vowel shape (e.g. ơ + acute → ớ).
  const tones = ["\u0301", "\u0300", "\u0309", "\u0303", "\u0323"];
  const vowels = "aăâeêioôơuưy";
  function toneAt(text, caret, mark) {
    const word = text.slice(0, caret).match(/\p{L}+$/u)?.[0] || "";
    const bare = [...word].map((c) =>
      c
        .normalize("NFD")
        .replace(/[\u0300\u0301\u0303\u0309\u0323]/g, "")
        .normalize("NFC"),
    );
    const lower = bare.join("").toLowerCase();
    const indices = [...lower]
      .map((c, i) => (vowels.includes(c) ? i : -1))
      .filter((i) => i >= 0);
    if (!indices.length) return;
    if (indices.length > 1 && /^(qu|gi)/.test(lower)) indices.shift();
    let pos = indices.at(-1);
    if (
      indices.length > 1 &&
      pos === lower.length - 1 &&
      !"ăâêôơ".includes(lower[pos])
    )
      pos = indices.at(-2);
    const accented = (bare[pos] + mark).normalize("NFC");
    if (word[pos] !== accented) bare[pos] = accented;
    return [caret - word.length, bare.join("")];
  }
  function open(field) {
    const code = field.matches(".join input");
    const multiline = field.tagName === "TEXTAREA";
    const name =
      field.labels?.[0]?.textContent ||
      field.getAttribute("aria-label") ||
      field.placeholder;
    const box = (pad = document.createElement("dialog"));
    box.id = "farmKeys";
    box.setAttribute("aria-label", name);
    let upper = code,
      symbols = false;
    const bar = document.createElement("div");
    const input = document.createElement(multiline ? "textarea" : "input");
    input.autofocus = true;
    input.inputMode = "none";
    input.autocomplete = "off";
    input.spellcheck = false;
    input.placeholder = field.placeholder || name;
    input.setAttribute("aria-label", name);
    input.maxLength = field.maxLength;
    input.value = field.value;
    const keys = document.createElement("div");
    function key(line, text, press, kind = "", label = text) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = kind;
      button.textContent = text;
      button.setAttribute("aria-label", label);
      button.onpointerdown = (e) => e.preventDefault();
      button.onclick = press;
      line.append(button);
    }
    const sync = () => {
      if (!field.isConnected || field.value === input.value) return;
      field.value = input.value;
      field.setSelectionRange(input.selectionStart, input.selectionEnd);
      field.dispatchEvent(new Event("input", { bubbles: true }));
    };
    input.oninput = sync;
    function finish(native = false) {
      if (pad !== box) return;
      sync();
      watcher.disconnect();
      pad = null;
      box.close();
      box.remove();
      field.blur();
      field.removeAttribute("inputmode");
      if (!field.isConnected) return;
      if (native) field.focus({ preventScroll: true });
      field.setSelectionRange(input.selectionStart, input.selectionEnd);
      if (multiline) field.scrollTop = input.scrollTop;
    }
    function edit(t, start = input.selectionStart, end = input.selectionEnd) {
      if (input.value.length + t.length - (end - start) > input.maxLength)
        return;
      input.setRangeText(t, start, end, "end");
      // Replacing a selection programmatically doesn't scroll to the caret on WebKit.
      if (input.selectionEnd === input.value.length) {
        input.scrollTop = input.scrollHeight;
        input.scrollLeft = input.scrollWidth;
      }
      sync();
    }
    function backspace() {
      const at = input.selectionStart;
      if (at !== input.selectionEnd) return edit("");
      const previous = [...input.value.slice(0, at)].at(-1);
      if (previous) edit("", at - previous.length);
    }
    function confirm() {
      finish();
      if (code && field.isConnected && field.value.trim())
        field.form.requestSubmit();
    }
    input.onkeydown = (e) => {
      if (e.key === "Enter" && !multiline && !e.isComposing) {
        e.preventDefault();
        confirm();
      }
    };
    key(bar, tr("System", "Bàn phím máy"), () => finish(true), "system");
    bar.append(input);
    key(
      bar,
      code ? tr("Join", "Vào phòng") : tr("Done", "Xong"),
      confirm,
      "done",
    );
    if (code) key(bar, "×", () => finish(), "closeKeys", tr("Close", "Đóng"));
    function paint() {
      keys.replaceChildren();
      const row = () => keys.appendChild(document.createElement("div"));
      function letters(line, chars) {
        for (const ch of chars) {
          const value = upper ? ch.toUpperCase() : ch;
          key(line, value, () => {
            edit(value);
            if (upper && !code) {
              upper = false;
              paint();
            }
          });
        }
      }
      const first = row();
      if (code || symbols) letters(first, "1234567890");
      else {
        letters(first, "ăâđêôơư");
        tones.forEach((mark, i) =>
          key(
            first,
            "áàảãạ"[i],
            () => {
              const change = toneAt(input.value, input.selectionStart, mark);
              if (change) edit(change[1], change[0], input.selectionStart);
            },
            "tone",
          ),
        );
      }
      letters(row(), symbols ? "!@#$%&*()?" : "qwertyuiop");
      letters(row(), symbols ? "-+=/:;\"'…" : "asdfghjkl");
      const last = row();
      if (code) key(last, "-", () => edit("-"), "special");
      else
        key(
          last,
          "⇧",
          () => {
            upper = !upper;
            paint();
          },
          "special" + (upper ? " shifted" : ""),
          tr("Shift", "Chữ hoa"),
        );
      letters(last, symbols ? "[]{}<>_" : "zxcvbnm");
      key(last, "⌫", backspace, "special", tr("Backspace", "Xóa"));
      if (!code) {
        const bottom = row();
        key(
          bottom,
          symbols ? "ABC" : "123",
          () => {
            symbols = !symbols;
            paint();
          },
          "special",
        );
        letters(bottom, ",");
        key(bottom, tr("Space", "Dấu cách"), () => edit(" "), "space");
        letters(bottom, ".");
        if (multiline)
          key(
            bottom,
            "↵",
            () => edit("\n"),
            "special",
            tr("New line", "Xuống dòng"),
          );
        else key(bottom, "'", () => edit("'"));
      }
    }
    const watcher = new MutationObserver(() => {
      if (
        !rotated() ||
        !field.isConnected ||
        field.closest("dialog:not([open])")
      )
        finish();
    });
    watcher.observe(frame, {
      attributes: true,
      attributeFilter: ["data-rotated"],
    });
    watcher.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["open"],
    });
    box.oncancel = (e) => {
      e.preventDefault();
      finish();
    };
    box.append(bar, keys);
    paint();
    document.body.append(box);
    box.showModal();
    if (field.closest(".rollField")) input.select();
    else input.setSelectionRange(field.selectionStart, field.selectionEnd);
    input.scrollTop = field.scrollTop;
  }
})();
