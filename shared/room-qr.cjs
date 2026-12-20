const { create } = require("qrcode/lib/core/qrcode.js");

// Individual navy tiles and three coral-centred finders. The empty border is
// four modules wide on every side, including when the QR is enlarged.
module.exports = function roomQR(link) {
  // Both links fit QR version 4 at level M without shortening their references.
  const { modules } = create(link, { errorCorrectionLevel: "M" });
  const n = modules.size,
    side = n + 8,
    mid = n / 2;
  const ink = "#142338",
    coral = "#d94b64";
  const finder = (x, y) => `<g transform="translate(${x} ${y})">
    <rect width="7" height="7" rx=".47"/>
    <rect x="1" y="1" width="5" height="5" rx=".12" fill="white"/>
    <rect x="2" y="2" width="3" height="3" rx=".14" fill="${coral}"/>
  </g>`;
  let tiles = "",
    guides = "";
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (
        !modules.get(y, x) ||
        (x < 7 && (y < 7 || y >= n - 7)) ||
        (x >= n - 7 && y < 7)
      )
        continue;
      // Keep the timing and alignment patterns denser than the data.
      if (modules.isReserved(y, x)) {
        guides += `<rect x="${x}" y="${y}" width=".92" height=".92" rx=".16"/>`;
        continue;
      }
      tiles += `<rect x="${x}" y="${y}" width=".76" height=".76" rx=".11"/>`;
    }
  }
  const mark = Math.min(12, n * 0.23);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${side} ${side}" width="410" height="410">
 <rect width="100%" height="100%" fill="white"/>
 <g transform="translate(4 4)" fill="${ink}">
 <g transform="translate(.04 .04)">${guides}</g>
 <g transform="translate(.12 .12)">${tiles}</g>
 ${finder(0, 0)}${finder(n - 7, 0)}${finder(0, n - 7)}
 <g transform="translate(${mid} ${mid}) scale(${mark / 100})">
 <circle r="53" fill="white"/><circle r="46" fill="#f8f4b6"/>
 <g stroke="#203048" stroke-width="3" stroke-linecap="round">
 <path fill="#fffced" d="M-31-10Q-35-25-21-27Q-17-39-6-35Q5-45 16-34Q30-35 31-20Q44-13 36 1Q44 13 32 22Q30 36 16 34Q5 47-6 38Q-22 42-25 29Q-39 27-36 10Q-44-3-31-10Z"/>
 <path d="M-29 10C-31-35 31-35 29 10" stroke-width="5" fill="none"/>
 <ellipse cy="8" rx="26" ry="23"/>
 <g fill="#ed697d"><rect x="-40" y="-6" width="13" height="28" rx="6"/><rect x="27" y="-6" width="13" height="28" rx="6"/></g>
 <path fill="#fffced" stroke="none" d="M-24-10Q-26-20-16-21Q-8-33 2-25Q16-31 20-19Q31-13 21-5Q15 0 8-6Q2 2-6-5Q-17 2-24-10Z"/>
 <path stroke="#fffced" stroke-width="4" fill="none" d="M-16 8q4-7 9 0M7 8q4-7 9 0M-5 17q5 7 10 0"/>
 </g></g></g></svg>`;
};
