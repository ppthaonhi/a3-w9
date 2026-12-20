// The link is encoded in the matrix, never interpolated into the SVG.
// Leave a four-module quiet zone and full-width timing tracks.
module.exports = function roomQR({ modules }) {
  const n = modules.size,
    side = n + 8,
    mid = n / 2;
  const finder = (x, y) =>
    `<g transform="translate(${x} ${y})"><rect width="7" height="7" rx="1.4"/><rect x="1" y="1" width="5" height="5" rx=".85" fill="white"/><rect x="2" y="2" width="3" height="3" rx=".56" fill="#6845d2"/></g>`;
  const palette = ["#203048", "#6243b2", "#14726f", "#ae385e"];
  const paths = palette.map(() => "");
  const mark = n >= 37 ? 7 : 5;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      if (!modules.get(y, x)) continue;
      if ((x < 7 && (y < 7 || y >= n - 7)) || (x >= n - 7 && y < 7)) continue;
      const d = Math.max(Math.abs(x + 0.5 - mid), Math.abs(y + 0.5 - mid));
      if (d < mark / 2) continue;
      const patch = (a, b, r) => Math.abs(x / n - a) + Math.abs(y / n - b) < r;
      const ink = patch(0.43, 0.31, 0.094)
        ? 1
        : patch(0.81, 0.4, 0.091)
          ? 2
          : patch(0.63, 0.77, 0.1)
            ? 3
            : 0;
      paths[ink] += `M${x} ${y}h1v1h-1z`;
    }
  // A little headphone sheep sits inside the high-redundancy matrix.
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${side} ${side}" width="420" height="420">
    <rect width="100%" height="100%" fill="white"/>
    <g transform="translate(4 4)" fill="${palette[0]}">
    ${paths.map((path, i) => `<path fill="${palette[i]}" d="${path}"/>`).join("")}
    ${finder(0, 0)}${finder(0, n - 7)}${finder(n - 7, 0)}
    <g transform="translate(${mid} ${mid}) scale(${mark / 100})">
      <circle r="48" fill="#afe6f3"/>
      <circle r="42" fill="#fffceb"/>
      <path d="M-33 3a33 33 0 1 1 66 0" stroke="#203048" stroke-width="6" fill="none"/>
      <ellipse cy="8" rx="26" ry="29"/>
      <g fill="#ed697d"><rect x="-40" y="-6" width="13" height="28" rx="6"/><rect x="27" y="-6" width="13" height="28" rx="6"/></g>
      <g fill="#fffced"><circle cy="-20" r="10"/><circle cx="-13" cy="-16" r="10"/><circle cx="13" cy="-16" r="10"/><circle cx="-10" cy="5" r="3.7"/><circle cx="10" cy="5" r="3.7"/></g>
      <path d="M-6 17q6 8 12 0" fill="none" stroke="#fffced" stroke-width="3.4" stroke-linecap="round"/>
    </g></g></svg>`;
};
