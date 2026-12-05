import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const exceptions = new Set([
  "src/styles/tokens.css", // Canonical palette and Online indicator artwork.
  "src/components/Specimen.astro", // Shaded orange Menger sponge artwork from the approved reference.
]);

const palette = "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose";
const colorUtility = "bg|text|border(?:-[xytrblse])?|divide|outline|ring(?:-offset)?|shadow|accent|caret|decoration|fill|stroke|from|via|to";
const utility = new RegExp(
  `\\b(?:${colorUtility})-(?:black|white|(?:${palette})-\\d+)\\b`,
);
const arbitraryColor = new RegExp(
  `\\b(?:${colorUtility})-\\[(?:color:)?([a-z]+)\\]`, "gi",
);
const lightDarkColors = [
  /\blight-dark\(\s*([a-z]+)\s*,/gi,
  /\blight-dark\((?:[^(),;{}]|\([^();{}]*\))*?,\s*([a-z]+)\s*\)/gi,
];
const colorLiteral = /#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/i;
const colorProperty = /(?:^|[;{\s])(?:color|[\w-]+-color|background|fill|stroke)\s*[:=]\s*["']?([a-z]+)(?=["';}\s]|$)/gi;
const keywords = new Set("none transparent currentcolor inherit initial revert unset context-fill context-stroke".split(" "));

function* sources(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      yield* sources(path);
    } else if (/\.(astro|css|html|[jt]sx?)$/.test(path) && !exceptions.has(path)) {
      yield path;
    }
  }
}

for (const path of sources("src")) {
  const source = readFileSync(path, "utf8");
  const lines = source.split("\n");
  const lightDarkByLine = new Map();
  for (const pattern of lightDarkColors) {
    for (const match of source.matchAll(pattern)) {
      if (!keywords.has(match[1].toLowerCase())) {
        const index = source.slice(0, match.index).split("\n").length - 1;
        lightDarkByLine.set(index, match);
      }
    }
  }
  for (const [index, line] of lines.entries()) {
    const namedColor = Array.from(line.matchAll(colorProperty))
      .find(([, value]) => !keywords.has(value.toLowerCase()));
    const arbitrary = Array.from(line.matchAll(arbitraryColor))
      .find(([, value]) => !keywords.has(value.toLowerCase()));
    const match = line.match(utility) ?? line.match(colorLiteral) ?? namedColor ?? arbitrary ??
      lightDarkByLine.get(index);
    if (match) {
      const literal = match[0].trim().replace(/\s+/g, " ");
      console.error(`${path}:${index + 1}: Use an editorial color token in place of "${literal}".`);
      process.exitCode = 1;
    }
  }
}
