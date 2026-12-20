// Continue accepting compact URLs from previously shared QR codes.
const farmQRLink = (() => {
  const digits =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  function expand(path) {
    const m = /^\/(?:D([A-Z])(\d{3})|L)([A-Z0-9]{28})$/.exec(path);
    if (!m) return null;
    let n = 0n,
      ref = "";
    for (const c of m[3]) n = n * 36n + BigInt(parseInt(c, 36));
    for (let i = 0; i < 24; i++) {
      ref = digits[Number(n % 64n)] + ref;
      n /= 64n;
    }
    if (n) return null;
    return m[1]
      ? "/?room=" + m[1] + "-" + m[2] + "&invite=" + ref
      : "/?listen=" + ref;
  }
  return { expand };
})();
if (typeof module !== "undefined") module.exports = farmQRLink;
