// A clean, single-ink matrix. Join adjacent dots in the same shape to avoid
// hairlines at small, fractional CSS pixel sizes. Keep the quiet zone intact.
module.exports = function roomQR({ modules }) {
  const n = modules.size,
    side = n + 8,
    mid = n / 2;
  const finder = (x, y) =>
    `<g transform="translate(${x} ${y})"><rect width="7" height="7" rx="1.9"/><rect x="1" y="1" width="5" height="5" rx="1.15" fill="white"/><rect x="2" y="2" width="3" height="3" rx="1.08" fill="#b33e5a"/></g>`;
  const on = (x, y) => x >= 0 && y >= 0 && x < n && y < n && modules.get(y, x);
  let data = "";
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      if (
        !on(x, y) ||
        (x < 7 && (y < 7 || y >= n - 7)) ||
        (x >= n - 7 && y < 7)
      )
        continue;
      const left = on(x - 1, y),
        right = on(x + 1, y),
        top = on(x, y - 1),
        bottom = on(x, y + 1);
      const a = left || top ? 0 : 0.46,
        b = top || right ? 0 : 0.46,
        c = right || bottom ? 0 : 0.46,
        d = bottom || left ? 0 : 0.46;
      data +=
        `M${x + a} ${y}H${x + 1 - b}` +
        (b ? "q.46 0 .46 .46" : "") +
        `V${y + 1 - c}` +
        (c ? "q0 .46 -.46 .46" : "") +
        `H${x + d}` +
        (d ? "q-.46 0 -.46 -.46" : "") +
        `V${y + a}` +
        (a ? "q0 -.46 .46 -.46" : "") +
        "z";
    }
  const mark = Math.min(13, n * 0.282);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${side} ${side}" width="450" height="450">
 <rect width="100%" height="100%" fill="white"/>
 <g transform="translate(4 4)" fill="#203048">
 <path d="${data}"/>${finder(0, 0)}${finder(0, n - 7)}${finder(n - 7, 0)}
 <g transform="translate(${mid} ${mid}) scale(${mark / 100})">
 <circle r="53" fill="white"/><circle r="46" fill="#a4e1f0"/>
 <g stroke="#203048" stroke-width="3" stroke-linecap="round">
 <path fill="#fffced" d="M-31-10Q-35-25-21-27Q-17-39-6-35Q5-45 16-34Q30-35 31-20Q44-13 36 1Q44 13 32 22Q30 36 16 34Q5 47-6 38Q-22 42-25 29Q-39 27-36 10Q-44-3-31-10Z"/>
 <path d="M-29 10C-31-35 31-35 29 10" stroke-width="5" fill="none"/>
 <ellipse cy="8" rx="26" ry="23"/>
 <g fill="#f4617d"><rect x="-40" y="-6" width="13" height="28" rx="6"/><rect x="27" y="-6" width="13" height="28" rx="6"/></g>
 <path fill="#fffced" stroke="none" d="M-24-10Q-26-20-16-21Q-8-33 2-25Q16-31 20-19Q31-13 21-5Q15 0 8-6Q2 2-6-5Q-17 2-24-10Z"/>
 <path stroke="#fffced" stroke-width="4" fill="none" d="M-16 8q4-7 9 0M7 8q4-7 9 0M-5 17q5 7 10 0"/>
 </g></g></g></svg>`;
};
