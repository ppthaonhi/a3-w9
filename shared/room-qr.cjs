const { create } = require("qrcode/lib/core/qrcode.js");
const { render } = require("qrcode/lib/renderer/svg-tag.js");

// Use the complete share URL and keep all four sides of the quiet zone clear.
module.exports = function roomQR(link) {
  const code = create(link, { errorCorrectionLevel: "M" });
  const margin = 4;
  return render(code, { margin, width: (code.modules.size + margin * 2) * 10 });
};
