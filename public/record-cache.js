// One immediate replay in memory, plus the four most recent renders on this
// device. The backing store is optional (private browsing or storage limits).
const recordings = (() => {
  let db, latest;
  function fingerprint(game, plan, form, lines) {
    return JSON.stringify([
      "nylon-41",
      recordingRate,
      form.style.id,
      form.bpm,
      form.bars,
      game.guitarMode,
      game.guitarStyle,
      game.instrumental === true,
      game.picks.map((p) => p.x),
      game.bass.map((n) => [n.x, n.ms, n.curve]),
      game.names.map((_, i) => game.voices?.[i] ?? null),
      (game.notes || []).map((t) => t.text),
      lines,
      plan?.phrase
        ? [plan.phrase.hook, plan.phrase.verse, plan.phrase.rhythm]
        : plan?.melody,
    ]);
  }
  async function digest(value) {
    const bytes = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(value),
    );
    return Array.from(new Uint8Array(bytes), (v) =>
      v.toString(16).padStart(2, "0"),
    ).join("");
  }
  function open() {
    return (db ??= new Promise((resolve, reject) => {
      const req = indexedDB.open("doome.recordings", 1);
      req.onupgradeneeded = () =>
        req.result
          .createObjectStore("tracks")
          .createIndex("created", "created");
      req.onblocked = req.onerror = () =>
        reject(new Error("Cache unavailable"));
      req.onsuccess = () => {
        req.result.onversionchange = () => {
          req.result.close();
          db = null;
        };
        resolve(req.result);
      };
    }));
  }
  async function lookup(key) {
    const id = await digest(key),
      database = await open();
    const row = await new Promise((resolve, reject) => {
      const req = database.transaction("tracks").objectStore("tracks").get(id);
      req.onerror = () => reject(req.error);
      req.onsuccess = () => resolve(req.result);
    });
    if (!row) return;
    const { channels, details } = row;
    const buffer = audio.createBuffer(2, channels[0].length, recordingRate);
    channels.forEach((samples, i) => buffer.copyToChannel(samples, i));
    return { ...details, buffer };
  }
  async function get(key) {
    if (latest?.key === key) return latest.record;
    let timeout;
    try {
      if (!globalThis.indexedDB || !globalThis.crypto?.subtle) return;
      const record = await Promise.race([
        lookup(key),
        new Promise((resolve) => (timeout = setTimeout(resolve, 1300))),
      ]);
      if (record) latest = { key, record };
      return record;
    } catch {
      return;
    } finally {
      clearTimeout(timeout);
    }
  }
  async function save(key, record) {
    latest = { key, record };
    try {
      if (!globalThis.indexedDB || !globalThis.crypto?.subtle) return;
      const id = await digest(key),
        database = await open();
      const { buffer, ...details } = record;
      // Copy channel data before the source is scheduled. Never transfer
      // ownership away from the buffer used by playback and WAV export.
      const channels = [buffer.getChannelData(0), buffer.getChannelData(1)];
      const table = database
        .transaction("tracks", "readwrite")
        .objectStore("tracks");
      table.put({ channels, details, created: Date.now() }, id);
      const newest = table.index("created").getAllKeys();
      newest.onsuccess = () =>
        newest.result.slice(0, -4).forEach((k) => table.delete(k));
    } catch {
      /* A cache miss can always be reconstructed from the score. */
    }
  }
  return { fingerprint, get, save };
})();
