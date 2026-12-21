// A single owner-initiated OpenRouter authorization for this installation.
// PKCE verifier, expected state and independent AES key are supplied as a
// redacted Sites binding. The OAuth response is never returned to the browser.
const existing = (store) =>
  store.first("SELECT sealed FROM lyric_service WHERE id='openrouter'");
const bytes = (value) => Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
const encode = (value) => btoa(String.fromCharCode(...new Uint8Array(value)));
const wrapKey = (config) =>
  crypto.subtle.importKey("raw", bytes(config.wrap), "AES-GCM", false, [
    "encrypt",
    "decrypt",
  ]);
const sealOptions = (iv) => ({
  name: "AES-GCM",
  iv,
  additionalData: new TextEncoder().encode("DOOME OpenRouter v1"),
});

export async function routerKey(env, store) {
  if (env.OPENROUTER_API_KEY) return env.OPENROUTER_API_KEY;
  if (!env.DOOME_ROUTER_LINK) return null;
  const entry = await existing(store);
  if (!entry) return null;
  const config = JSON.parse(env.DOOME_ROUTER_LINK);
  const [iv, sealed] = entry.sealed.split(".");
  const value = await crypto.subtle.decrypt(
    sealOptions(bytes(iv)),
    await wrapKey(config),
    bytes(sealed),
  );
  return new TextDecoder().decode(value);
}

const headers = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
  "Content-Security-Policy":
    "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",
  "X-Robots-Tag": "noindex, nofollow",
};
const result = (status) =>
  new Response(null, {
    status: 303,
    headers: { ...headers, Location: "/connect/result?status=" + status },
  });
export function linkResult(url) {
  const page = {
    ok: [
      "Đã kết nối OpenRouter",
      "DOOME đã sẵn sàng gợi ý lời ở Stage 2 và soạn giai điệu guitar ở Stage 4. Cả hai chỉ dùng model miễn phí.",
    ],
    used: ["DOOME đã kết nối", "Liên kết này chỉ dùng được một lần."],
    failed: [
      "Chưa kết nối được",
      "Hãy mở lại liên kết cấp quyền từ cuộc trò chuyện. Nếu vẫn gặp lỗi, hãy yêu cầu một liên kết mới.",
    ],
    expired: [
      "Liên kết đã hết hạn",
      "Hãy yêu cầu một liên kết kết nối OpenRouter mới cho DOOME.",
    ],
  };
  const status = url.searchParams.get("status");
  const [title, detail] = Object.hasOwn(page, status)
    ? page[status]
    : page.failed;
  return new Response(
    `<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>DOOME · OpenRouter</title>
<style>body{background:#a4dbe9;color:#1e3046;font:1rem/1.6 system-ui;display:grid;place-items:center;min-height:94svh}main{background:#fffced;border:3px solid;border-radius:26px;max-width:26rem;text-align:center;padding:2rem;box-shadow:0 5px}b{color:#ed687e;font:900 2rem system-ui;letter-spacing:.07em;text-shadow:0 2px #1e3046}h1{font-size:1.4rem}a{display:inline-block;background:#f06d80;font-weight:700;color:inherit;text-decoration:none;border:2px solid;border-radius:15px;padding:.5rem 1.6rem;box-shadow:0 3px}</style>
<main><b>DOOME</b><h1>${title}</h1><p>${detail}</p><a href="/">Về nông trại</a></main></html>`,
    { headers: { ...headers, "Content-Type": "text/html; charset=utf-8" } },
  );
}

export async function finishLink(url, env, store) {
  if (!env.DOOME_ROUTER_LINK || env.OPENROUTER_API_KEY)
    return result("expired");
  try {
    const config = JSON.parse(env.DOOME_ROUTER_LINK);
    const code = url.searchParams.get("code");
    if (
      url.origin !== config.origin ||
      !(config.until > Date.now()) ||
      !config.state ||
      config.state !== url.searchParams.get("state")
    )
      return result("expired");
    if (await existing(store)) return result("used");
    if (!code || code.length > 1024) return result("failed");
    const res = await fetch("https://openrouter.ai/api/v1/auth/keys", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      redirect: "error",
      signal: AbortSignal.timeout(12000),
      body: JSON.stringify({
        code,
        code_verifier: config.verifier,
        code_challenge_method: "S256",
      }),
    });
    if (!res.ok) return result("failed");
    const { key } = await res.json();
    if (typeof key !== "string" || !/^sk-or-[\w-]{20,256}$/.test(key))
      return result("failed");
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const wrapped = await crypto.subtle.encrypt(
      sealOptions(iv),
      await wrapKey(config),
      new TextEncoder().encode(key),
    );
    const saved = await store.run(
      "INSERT OR IGNORE INTO lyric_service(id,sealed) VALUES ('openrouter',?)",
      encode(iv) + "." + encode(wrapped),
    );
    return result(saved.meta.changes ? "ok" : "used");
  } catch {
    return result("failed");
  }
}
