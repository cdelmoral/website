import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const exceptions = new Set([
  "src/styles/tokens.css", // Canonical palette and Online indicator artwork.
  "src/components/Specimen.astro", // Shaded orange Menger sponge artwork from the approved reference.
  "src/components/Badge.astro", // Legacy Discovery type labels pending the Procrastinate release.
]);

const palette = "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose";
const utility = new RegExp(
  `\\b(?:bg|text|border(?:-[xytrblse])?|divide|outline|ring(?:-offset)?|shadow|accent|caret|decoration|fill|stroke|from|via|to)-(?:black|white|(?:${palette})-\\d+)\\b`,
);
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
  const lines = readFileSync(path, "utf8").split("\n");
  for (const [index, line] of lines.entries()) {
    const namedColor = Array.from(line.matchAll(colorProperty))
      .find(([, value]) => !keywords.has(value.toLowerCase()));
    const match = line.match(utility) ?? line.match(colorLiteral) ?? namedColor;
    if (match) {
      console.error(`${path}:${index + 1}: Use an editorial color token in place of "${match[0].trim()}".`);
      process.exitCode = 1;
    }
  }
}
