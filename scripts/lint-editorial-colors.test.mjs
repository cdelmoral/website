import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const lint = fileURLToPath(new URL("./lint-editorial-colors.mjs", import.meta.url));

function checkColors(t, files) {
  const cwd = mkdtempSync(join(tmpdir(), "editorial-colors-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  mkdirSync(join(cwd, "src/components"), { recursive: true });
  mkdirSync(join(cwd, "src/styles"));
  for (const [path, content] of Object.entries(files)) {
    writeFileSync(join(cwd, "src", path), content);
  }
  return spawnSync(process.execPath, [lint], { cwd, encoding: "utf8" });
}

test("rejects named colors in arbitrary utilities and light-dark arms", (t) => {
  const result = checkColors(t, {
    "page.astro": '<p class="hover:text-[red]">Example</p>',
    "styles/example.css": `p { color: light-dark(red, blue); }
p { color: light-dark(var(--ink), blue); }
p { color: light-dark(red, var(--ink)); }
p { color: light-dark(
  var(--ink, currentColor),
  blue
); }`,
  });

  assert.equal(result.status, 1);
  assert.match(result.stderr, /page\.astro:1:.*text-\[red\]/);
  for (const line of [1, 2, 3, 4]) {
    assert.match(result.stderr, new RegExp(`styles/example\\.css:${line}:.*light-dark`));
  }
});

test("accepts semantic utilities, CSS variables, and the palette and artwork exceptions", (t) => {
  const result = checkColors(t, {
    "page.astro": '<p class="text-accent text-[var(--ink)] text-[1.25rem]">Example</p>',
    "styles/example.css": "p { color: light-dark(var(--ink), currentColor); }",
    "styles/tokens.css": ":root { --accent: #ff0000; }",
    "components/Specimen.astro": '<svg><path fill="red" /></svg>',
  });

  assert.equal(result.status, 0, result.stderr);
});
