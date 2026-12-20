// QR alphanumeric mode needs fewer cells for the same invite. A URL's scheme
// and host are case-insensitive. The reference round-trips all 144 bits.
const farmQRLink = (() => {
  const digits =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  function short(link) {
    let url;
    try {
      url = new URL(link);
    } catch {
      return link;
    }
    if (
      !/^https?:$/.test(url.protocol) ||
      url.username ||
      url.password ||
      url.pathname !== "/" ||
      url.hash
    )
      return link;
    const room = url.searchParams.get("room");
    const ref = url.searchParams.get(room ? "invite" : "listen");
    if (
      !ref ||
      !/^[\w-]{24}$/.test(ref) ||
      url.searchParams.size !== (room ? 2 : 1) ||
      (room && !/^[A-Z]-\d{3}$/.test(room))
    )
      return link;
    let n = 0n;
    for (const c of ref) n = n * 64n + BigInt(digits.indexOf(c));
    const kind = room ? "D" + room.replace("-", "") : "L";
    return (
      url.origin.toUpperCase() +
      "/" +
      kind +
      n.toString(36).padStart(28, "0").toUpperCase()
    );
  }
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
  // Both players can reconstruct the same 13 × 13 artwork, even after
  // reconnecting. A replacement room can reuse a code but gets a new invite.
  function previewCells(room, invite) {
    let seed = 2166136261;
    for (const ch of `${room}:${invite || ""}`)
      seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619);
    const random = () =>
      (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;

    // Distribute the tiles around the sheep. Neighbours can meet diagonally
    // but never share a side, so each square remains distinct.
    const tiles = [];
    const free = ([x, y]) =>
      tiles.every(([a, b]) => Math.abs(x - a) + Math.abs(y - b) > 1);
    function scatter(left, top, width, height, count) {
      let choices = [];
      for (let y = top; y < top + height; y++)
        for (let x = left; x < left + width; x++) choices.push([x, y]);
      for (let i = 0; i < count; i++) {
        choices = choices.filter(free);
        if (!choices.length) break;
        tiles.push(choices[Math.floor(random() * choices.length)]);
      }
    }
    scatter(4, 0, 5, 4, 5);
    scatter(0, 4, 4, 5, 5);
    scatter(9, 9, 4, 4, 4);
    scatter(9, 4, 4, 5, 4);
    scatter(4, 9, 5, 4, 5);
    return tiles;
  }

  return { short, expand, previewCells };
})();
if (typeof module !== "undefined") module.exports = farmQRLink;
