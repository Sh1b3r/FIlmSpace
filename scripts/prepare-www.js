const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const outDir = path.join(root, "www");

const files = [
  "index.html",
  "FilmSpace.css",
  "authorization.html",
  "authorization.css",
  "manifest.webmanifest",
  "sw.js",
  "favicon.ico",
  "favicon.png",
  "og-image.png",
  "robots.txt",
  "sitemap.xml",
  "logo.png",
  "logo.webp"
];

const dirs = ["js", "posters", "icons"];

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

for (const file of files) {
  const src = path.join(root, file);
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, path.join(outDir, file));
  }
}

for (const dir of dirs) {
  const src = path.join(root, dir);
  if (fs.existsSync(src)) {
    fs.cpSync(src, path.join(outDir, dir), { recursive: true });
  }
}

console.log("Prepared www/ bundle for Capacitor Android build.");
