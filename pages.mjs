import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";

// Use explicit asset paths instead of a <base> tag. Inline SVGs reference
// gradients and clip paths inside this document with url(#id).
export function pagesEntry() {
  const html = readFileSync(
    new URL("./public/index.html", import.meta.url),
    "utf8",
  );
  return html.replace(
    /\b(src|href)="([\w.-]+\.(?:js|css|woff2))"/g,
    (_, attr, file) => {
      const asset = readFileSync(new URL("./public/" + file, import.meta.url));
      // Keep the font preload URL identical to its reference in layout.css.
      if (file.endsWith(".woff2")) return `${attr}="public/${file}"`;
      const version = createHash("sha256")
        .update(asset)
        .digest("hex")
        .slice(0, 10);
      return `${attr}="public/${file}?v=${version}"`;
    },
  );
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url)
  writeFileSync(new URL("./index.html", import.meta.url), pagesEntry());
