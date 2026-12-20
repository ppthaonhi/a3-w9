import { build } from "esbuild";
import { mkdir, readFile, readdir, writeFile, cp, rm } from "node:fs/promises";
import { extname } from "node:path";
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".woff2": "font/woff2",
  ".mp3": "audio/mpeg",
  ".txt": "text/plain; charset=utf-8",
};
const files = {};
for (const file of await readdir("public")) {
  const ext = extname(file);
  if (!types[ext]) throw Error("Unexpected file " + file);
  const binary = ext === ".mp3" || ext === ".woff2";
  const data = await readFile("public/" + file, binary ? "base64" : "utf8");
  files["/" + file] = [types[ext], data, binary];
}
await rm("dist", { recursive: true, force: true });
await mkdir("dist/server", { recursive: true });
await mkdir("dist/.openai", { recursive: true });
await cp(".openai/hosting.json", "dist/.openai/hosting.json");
await cp("drizzle", "dist/drizzle", { recursive: true });
const options = {
  bundle: true,
  format: "esm",
  target: "es2022",
  platform: "browser",
  minify: true,
  legalComments: "inline",
};
const qr = await build({
  ...options,
  stdin: {
    contents: `import {create} from 'qrcode/lib/core/qrcode.js';import {render} from 'qrcode/lib/renderer/svg-tag.js';export default t=>render(create(t,{errorCorrectionLevel:"M"}),{margin:4,width:336});`,
    resolveDir: process.cwd(),
  },
  write: false,
});
const source = await readFile("worker.mjs", "utf8");
await build({
  ...options,
  stdin: { contents: source, resolveDir: process.cwd() },
  plugins: [
    {
      name: "embedded",
      setup(b) {
        b.onResolve({ filter: /^embedded:/ }, (args) => ({
          namespace: "embedded",
          path: args.path,
        }));
        b.onLoad({ filter: /.*/, namespace: "embedded" }, (args) => ({
          contents:
            args.path === "embedded:qr"
              ? qr.outputFiles[0].text
              : "export default " + JSON.stringify(files),
        }));
      },
    },
  ],
  outfile: "dist/server/index.js",
});
console.log("Bundled", Object.keys(files).length, "game assets");
