// Keep one game document when a phone turns. An actual landscape viewport
// gives dialogs, canvas, SVG and captured pointer events the same coordinates.
(() => {
  if (new URLSearchParams(location.search).has("backend")) {
    const pages = location.pathname.startsWith("/a3-w9/") && !location.pathname.includes("/public/");
    location.replace((pages ? "public/backend.html" : "backend.html") + location.search);
    return;
  }
  const phone =
    matchMedia(
      "(pointer:coarse) and (max-width: 1000px), (max-width: 600px) and (orientation: portrait)",
    ).matches ||
    (navigator.maxTouchPoints > 0 && Math.min(innerHeight, innerWidth) <= 600);
  if (window === window.top && phone) {
    const frame = document.createElement("iframe");
    frame.id = "farmLandscape";
    frame.title = "DOOME";
    frame.allow = "autoplay; clipboard-write; fullscreen; web-share";
    const link = new URL(location.href);
    link.searchParams.set("farmView", "wide");
    frame.src = link.href;
    function fit() {
      const w = innerWidth,
        h = innerHeight;
      const rotate = w < h;
      frame.dataset.rotated = String(rotate);
      const width = Math.max(w, h),
        height = Math.min(w, h);
      const scale = Math.min(1, width / 680, height / 328);
      frame.style.width = width / scale + "px";
      frame.style.height = height / scale + "px";
      frame.style.transform =
        (rotate ? "translateX(" + w + "px) rotate(90deg) " : "") +
        "scale(" +
        scale +
        ")";
    }
    fit();
    frame.onload = () => {
      try {
        const child = frame.contentWindow;
        document.title = child.document.title;
        if (child.location.href !== location.href)
          history.replaceState(null, "", child.location.href);
      } catch {}
    };
    window.addEventListener("resize", fit);
    window.addEventListener("pageshow", fit);
    document.body.replaceChildren(frame);
    return;
  }
  const link = new URL(location.href);
  if (link.searchParams.get("farmView") === "wide") {
    link.searchParams.delete("farmView");
    history.replaceState(null, "", link.href);
  }
  // Installed web apps can lock orientation. Browsers that require fullscreen
  // still get a horizontally laid out game through the frame above.
  const host =
    window.frameElement?.id === "farmLandscape" ? window.parent : window;
  if ((phone || host !== window) && host.screen.orientation?.lock) {
    const lock = async () => {
      try {
        await host.screen.orientation.lock("landscape");
      } catch {}
    };
    document.addEventListener("pointerdown", lock, { once: true });
    document.addEventListener("fullscreenchange", () => {
      if (document.fullscreenElement) lock();
    });
  }
  for (const tag of document
    .getElementById("gameScripts")
    .content.querySelectorAll("script")) {
    const src = document.createElement("script");
    src.async = false;
    src.src = tag.getAttribute("src");
    document.body.append(src);
  }
})();
