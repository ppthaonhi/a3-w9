// The game and all shareable links stay on the page the player opened.
// Only API calls, event streams and QR images need the Worker.
const farmHost = (() => {
  const pages =
    location.origin === "https://ppthaonhi.github.io" &&
    location.pathname.startsWith("/a3-w9/");
  const publicDir = pages && !location.pathname.startsWith("/a3-w9/public/");
  const worker = "https://doome-music-farm.ampleopossum1.chatgpt.site";
  return {
    initialQuery: location.search,
    home: location.origin + (pages ? "/a3-w9/" : "/"),
    service: pages ? worker : "",
    worker,
    asset: (file) => (publicDir ? "public/" : "") + file,
  };
})();
