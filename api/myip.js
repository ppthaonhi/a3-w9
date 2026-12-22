// Vercel supplies the connecting address. No lookup, persistence or upstream forwarding.
export default {
  async fetch(request) {
    const origin = request.headers.get("origin");
    if (
      request.method !== "GET" ||
      (origin &&
        ![
          new URL(request.url).origin,
          "https://ppthaonhi.github.io",
          "https://doome-music-farm.ampleopossum1.chatgpt.site",
        ].includes(origin))
    )
      return new Response(null, { status: 403 });
    const ip =
      request.headers.get("x-vercel-forwarded-for")?.split(",")[0].trim() ||
      request.headers.get("x-real-ip");
    const valid = ip && /^[\da-f.:]{3,45}$/i.test(ip);
    return Response.json(
      { ip: valid ? ip : null },
      {
        status: valid ? 200 : 503,
        headers: {
          "Cache-Control": "private, no-store",
          Vary: "Origin",
          "X-Content-Type-Options": "nosniff",
          ...(origin ? { "Access-Control-Allow-Origin": origin } : {}),
        },
      },
    );
  },
};
