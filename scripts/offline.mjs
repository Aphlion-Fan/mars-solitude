import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";

const read = (path) => readFileSync("dist/" + path);
const data = (path, type) =>
  "data:" + type + ";base64," + read(path).toString("base64");
const images = readdirSync("dist/art")
  .filter((f) => f.endsWith(".webp"))
  .map(
    (file) =>
      '<script type="application/octet-stream" id="art-' +
      file.slice(0, -5) +
      '">' +
      data("art/" + file, "image/webp") +
      "</script>",
  )
  .join("\n");
const html = read("index.html")
  .toString()
  .replace(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/, (_, path) => {
    const css = read(path)
      .toString()
      .replace(
        /url\(["']?\.\/([^)"']+\.(woff2?))["']?\)/g,
        (_, file, type) =>
          "url(" + data("assets/" + file, "font/" + type) + ")",
      );
    return "<style>" + css + "</style>";
  })
  .replace(
    /<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/,
    (_, path) =>
      images +
      '\n<script type="module">' +
      read(path)
        .toString()
        .replace(/<\/script/gi, "<\\/script") +
      "</script>",
  );
writeFileSync("dist/Mars-Solitude.html", html);
execFileSync("zip", [
  "-j",
  "-q",
  "Mars-Solitude.zip",
  "dist/Mars-Solitude.html",
]);
