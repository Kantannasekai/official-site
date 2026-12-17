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

async function readArtworkMetadata(directory, imageName) {
  const metadataPath = join(directory, `${basename(imageName, extname(imageName))}.json`);
  let contents;

  try {
    contents = await readFile(metadataPath, "utf8");
  } catch (error) {
    if (error.code === "ENOENT") {
      return {};
    }

    throw error;
  }

  let metadata;
  try {
    metadata = JSON.parse(contents);
  } catch (error) {
    throw new Error(`Invalid JSON in ${metadataPath}: ${error.message}`);
  }

  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    throw new Error(`Expected an object in ${metadataPath}.`);
  }

  for (const field of ["title", "description"]) {
    if (metadata[field] !== undefined && typeof metadata[field] !== "string") {
      throw new Error(`Expected "${field}" to be a string in ${metadataPath}.`);
    }
  }

  return metadata;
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

const figures = [];
for (const { year, imageNames } of groups) {
  const directory = year === "unclassified" ? worksDirectory : join(worksDirectory, year);

  for (const imageName of imageNames) {
    const metadata = await readArtworkMetadata(directory, imageName);
    const defaultTitle = basename(imageName, extname(imageName)).replace(/^\d+_/, "");
    const title = (metadata.title ?? defaultTitle).trim().replace(/\s+/g, " ") || defaultTitle;
    const description = (metadata.description ?? "").trim();
    const relativePath = year === "unclassified" ? imageName : `${year}/${imageName}`;
    const src = `works/${relativePath.split("/").map(encodePathSegment).join("/")}`;
    const escapedTitle = escapeHtml(title);
    const escapedDescription = escapeHtml(description).replace(/\r\n?|\n/g, "&#10;");
    figures.push(
      `<figure data-year="${year}"><button class="gallery-image" type="button" data-title="${escapedTitle}" data-description="${escapedDescription}" aria-label="${escapedTitle}の作品情報を表示"><img src="${src}" alt="${escapedTitle}" loading="lazy"></button></figure>`,
    );
  }
}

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
const updatedHtml = replaceMarkedContent(withFilters, startMarker, endMarker, figures.join("\n"));
const imageCount = groups.reduce((total, group) => total + group.imageNames.length, 0);

await writeFile(indexPath, updatedHtml, "utf8");
console.log(`Generated gallery with ${imageCount} images.`);
