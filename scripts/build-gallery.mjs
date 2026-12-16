import { readdir, readFile, writeFile } from "node:fs/promises";
import { basename, extname, join } from "node:path";

const root = process.cwd();
const worksDirectory = join(root, "works");
const indexPath = join(root, "index.html");
const supportedExtensions = new Set([".avif", ".gif", ".jpeg", ".jpg", ".png", ".webp"]);
const startMarker = "<!-- GALLERY_ITEMS_START -->";
const endMarker = "<!-- GALLERY_ITEMS_END -->";

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function encodePathSegment(value) {
  return encodeURIComponent(value).replace(/[!'()*]/g, (character) =>
    `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

const imageNames = (await readdir(worksDirectory, { withFileTypes: true }))
  .filter((entry) => entry.isFile() && supportedExtensions.has(extname(entry.name).toLowerCase()))
  .map((entry) => entry.name)
  .sort((left, right) => left.localeCompare(right, "ja"));

const figures = imageNames
  .map((imageName) => {
    const alt = escapeHtml(basename(imageName, extname(imageName)).replace(/^\d+_/, ""));
    const src = `works/${encodePathSegment(imageName)}`;
    return `<figure><img src="${src}" alt="${alt}" loading="lazy"></figure>`;
  })
  .join("\n");

const html = await readFile(indexPath, "utf8");
const startIndex = html.indexOf(startMarker);
const endIndex = html.indexOf(endMarker);
const hasSingleMarkerPair =
  startIndex !== -1 &&
  endIndex > startIndex &&
  html.indexOf(startMarker, startIndex + startMarker.length) === -1 &&
  html.indexOf(endMarker, endIndex + endMarker.length) === -1;

if (!hasSingleMarkerPair) {
  throw new Error("Expected exactly one ordered gallery marker pair in index.html.");
}

const contentStart = startIndex + startMarker.length;
const updatedHtml = `${html.slice(0, contentStart)}\n${figures}\n${html.slice(endIndex)}`;

await writeFile(indexPath, updatedHtml, "utf8");
console.log(`Generated gallery with ${imageNames.length} images.`);
