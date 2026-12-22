import { build } from "esbuild";
import { mkdir, readFile, readdir, cp, rm } from "node:fs/promises";
import { extname } from "node:path";
const types = {
  ".webp": "image/webp",
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".woff2": "font/woff2",
  ".mp3": "audio/mpeg",
  ".txt": "text/plain; charset=utf-8",
};
import lyricAI from "./shared/lyric-ai.cjs";
const editRules = lyricAI.lyricGuide(
  await readFile(".agents/skills/no-ai-slop/SKILL.md", "utf8"),
);
const files = {};
for (const file of await readdir("public")) {
  const ext = extname(file);
  if (!types[ext]) throw Error("Unexpected file " + file);
  const binary = ext === ".webp" || ext === ".mp3" || ext === ".woff2";
  const data = await readFile("public/" + file, binary ? "base64" : "utf8");
  files["/" + file] = [types[ext], data, binary];
}
await rm("dist", { recursive: true, force: true });
await mkdir("dist/server", { recursive: true });
await mkdir("dist/.openai", { recursive: true });
await cp(".openai/hosting.json", "dist/.openai/hosting.json");
await cp("drizzle", "dist/drizzle", { recursive: true });
await build({
  entryPoints: ["worker.mjs"],
  bundle: true,
  format: "esm",
  target: "es2022",
  platform: "browser",
  minify: true,
  define: { DOOME_EDIT_RULES: JSON.stringify(editRules) },
  legalComments: "inline",
  plugins: [
    {
      name: "embedded",
      setup(b) {
        b.onResolve({ filter: /^embedded:assets$/ }, ({ path }) => ({
          namespace: "embedded",
          path,
        }));
        b.onLoad({ filter: /.*/, namespace: "embedded" }, () => ({
          contents: "export default " + JSON.stringify(files),
        }));
      },
    },
  ],
  outfile: "dist/server/index.js",
});
console.log("Bundled", Object.keys(files).length, "game assets");
