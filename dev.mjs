import http from "node:http";
import { testDatabase } from "./checks/database.mjs";
import "./build.mjs";
import { Readable } from "node:stream";
const { default: site } = await import("./dist/server/index.js");
const DB = testDatabase();
function argument(name, fallback) {
  const i = process.argv.indexOf(name);
  return i < 0 ? fallback : process.argv[i + 1];
}
const port = Number(argument("--port", process.env.PORT || 5173)),
  host = argument("--host", "127.0.0.1");
http
  .createServer(async (req, res) => {
    try {
      const body = req.method === "POST" ? Readable.toWeb(req) : undefined;
      const r = await site.fetch(
        new Request("http://" + req.headers.host + req.url, {
          method: req.method,
          headers: req.headers,
          duplex: "half",
          body,
        }),
        { DB },
      );
      res.writeHead(r.status, Object.fromEntries(r.headers));
      if (r.body) Readable.fromWeb(r.body).pipe(res);
      else res.end();
    } catch (e) {
      console.error(e.message);
      res.end();
    }
  })
  .listen(port, host, () => console.log("DOOME preview on " + port));
