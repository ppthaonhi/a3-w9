// Show actual work in progress. Short network calls never block play.
const initialSplash = document.getElementById("boot");
initialSplash.querySelector("span").textContent = tr(
  "Loading DOOME…",
  "Đang mở DOOME…",
);
function loadingInline(title) {
  return `<span class="smallLoad" role="status">${icon("LoaderCircle")}<span>${esc(title)}</span></span>`;
}
function busySheep(title, delay = 175) {
  let el;
  const timer = setTimeout(() => {
    el = document.createElement("div");
    el.className = "loadToast";
    el.setAttribute("role", "status");
    el.innerHTML = `<span class="hopSheep">${dressed(6)}</span><span>${esc(title)}</span><span class="loadBars" aria-hidden="true"><i></i><i></i><i></i></span>`;
    (dialog.open ? dialog : document.body).append(el);
  }, delay);
  return () => {
    clearTimeout(timer);
    el?.remove();
  };
}
function recordLoading(sec) {
  const box = document.createElement("div");
  box.className = "recordLoad";
  const cover = svg(
    300,
    300,
    dot(150, 150, 144, red) + dot(150, 150, 12, milk),
  );
  box.innerHTML = `<div class="disc playing">${cover}</div><span class="loadMascot">
  <span class="hopSheep">${dressed(6)}</span><b>♪</b><b>♫</b></span>
  <div class="loadStatus" role="status"><strong></strong><div class="soundBars" aria-hidden="true">${rep(13, (i) => `<i style="--d:${-i * 0.11}s"></i>`)}</div></div>`;
  sec.replaceChildren(box);
  const title = box.querySelector("strong");
  return (msg) => {
    title.textContent = msg;
  };
}
function bootDone() {
  initialSplash.remove();
  const done = busySheep(
    tr("Tuning the instruments…", "Đang lên dây đàn…"),
    400,
  );
  banksReady.finally(done);
}
function withQR(target, link) {
  const qr = new Image();
  qr.alt = tr("Scan the QR code", "Quét mã QR");
  target.innerHTML = loadingInline(tr("Making QR…", "Đang tạo QR…"));
  qr.onload = () => target.replaceChildren(qr);
  qr.onerror = () =>
    (target.textContent = tr("Use the link below", "Dùng liên kết bên dưới"));
  qr.src = farmHost.service + "/qr?u=" + encodeURIComponent(link);
}
