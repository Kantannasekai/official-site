import { readdir, readFile, writeFile } from "node:fs/promises";
import { basename, extname, join } from "node:path";

const root = process.cwd();
const worksDirectory = join(root, "works");
const indexPath = join(root, "index.html");
const supportedExtensions = new Set([".avif", ".gif", ".jpeg", ".jpg", ".png", ".webp"]);
const filtersStartMarker = "<!-- GALLERY_FILTERS_START -->";
const filtersEndMarker = "<!-- GALLERY_FILTERS_END -->";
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

function imageNamesFrom(entries) {
  return entries
    .filter((entry) => entry.isFile() && supportedExtensions.has(extname(entry.name).toLowerCase()))
    .map((entry) => entry.name)
    .sort((left, right) => left.localeCompare(right, "ja"));
}

const rootEntries = await readdir(worksDirectory, { withFileTypes: true });
const unclassifiedImageNames = imageNamesFrom(rootEntries);
const yearDirectories = rootEntries
  .filter((entry) => entry.isDirectory() && /^\d{4}$/.test(entry.name))
  .map((entry) => entry.name)
  .sort((left, right) => Number(right) - Number(left));
const yearGroups = await Promise.all(
  yearDirectories.map(async (year) => ({
    year,
    imageNames: imageNamesFrom(await readdir(join(worksDirectory, year), { withFileTypes: true })),
  })),
);
const populatedYearGroups = yearGroups.filter((group) => group.imageNames.length > 0);
const groups = [
  ...populatedYearGroups,
  ...(unclassifiedImageNames.length > 0
    ? [{ year: "unclassified", imageNames: unclassifiedImageNames }]
    : []),
];

const filters = [
  ...populatedYearGroups.map(
    ({ year }) =>
      `<button class="gallery-filter" type="button" data-gallery-filter="${year}" aria-pressed="false">${year}</button>`,
  ),
  ...(unclassifiedImageNames.length > 0
    ? [
        '<button class="gallery-filter" type="button" data-gallery-filter="unclassified" aria-pressed="false">年度未設定</button>',
      ]
    : []),
].join("\n");

const figures = groups
  .flatMap(({ year, imageNames }) =>
    imageNames.map((imageName) => {
      const alt = escapeHtml(basename(imageName, extname(imageName)).replace(/^\d+_/, ""));
      const relativePath = year === "unclassified" ? imageName : `${year}/${imageName}`;
      const src = `works/${relativePath.split("/").map(encodePathSegment).join("/")}`;
      return `<figure data-year="${year}"><img src="${src}" alt="${alt}" loading="lazy"></figure>`;
    }),
  )
  .join("\n");

const html = await readFile(indexPath, "utf8");
function replaceMarkedContent(source, start, end, replacement) {
  const startIndex = source.indexOf(start);
  const endIndex = source.indexOf(end);
  const hasSingleMarkerPair =
    startIndex !== -1 &&
    endIndex > startIndex &&
    source.indexOf(start, startIndex + start.length) === -1 &&
    source.indexOf(end, endIndex + end.length) === -1;

  if (!hasSingleMarkerPair) {
    throw new Error(`Expected exactly one ordered marker pair: ${start} and ${end}.`);
  }

  const contentStart = startIndex + start.length;
  return `${source.slice(0, contentStart)}\n${replacement}\n${source.slice(endIndex)}`;
}

const withFilters = replaceMarkedContent(html, filtersStartMarker, filtersEndMarker, filters);
const updatedHtml = replaceMarkedContent(withFilters, startMarker, endMarker, figures);
const imageCount = groups.reduce((total, group) => total + group.imageNames.length, 0);

await writeFile(indexPath, updatedHtml, "utf8");
console.log(`Generated gallery with ${imageCount} images.`);
