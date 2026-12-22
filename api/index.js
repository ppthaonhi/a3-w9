// Keep the existing room database. Never forward browser cookies or credentials.
const worker = "https://doome-music-farm.ampleopossum1.chatgpt.site";
export default {
  async fetch(request) {
    const url = new URL(request.url);
    const { method, headers } = request;
    if (!/^\/api(?:\/[a-z]+(?:\/[\w-]{24}(?:\/(events|listen|reactions))?)?)?$/.test(url.pathname))
      return new Response(null, { status: 404 });
    if (!["GET", "POST"].includes(method)) return new Response(null, { status: 405 });
    if (method === "POST" && (
      (headers.has("origin") && headers.get("origin") !== url.origin) ||
      headers.get("sec-fetch-site") === "cross-site" ||
      !headers.get("content-type")?.startsWith("application/json")
    )) return new Response(null, { status: 403 });
    const forward = new Headers();
    for (const name of ["content-type", "dnt", "sec-gpc", "last-event-id"])
      if (headers.has(name)) forward.set(name, headers.get(name));
    const body = method === "POST" ? await request.arrayBuffer() : undefined;
    if (body?.byteLength > 85000) return new Response(null, { status: 413 });
    const result = await fetch(worker + url.pathname + url.search, {
      method, headers: forward, body, redirect: "error", signal: request.signal,
    });
    return new Response(result.body, {
      status: result.status,
      headers: {
        "Content-Type": result.headers.get("content-type") || "application/json",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  },
};
