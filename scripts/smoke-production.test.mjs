import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createServer } from "node:http";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const run = promisify(execFile);
const command = fileURLToPath(new URL("./smoke-production.mjs", import.meta.url));

async function runSmokeCheck(t, overrides = {}) {
  const pages = {
    "/": [200, "<figcaption><strong>Specimen · Menger sponge</strong></figcaption>"],
    "/projects/": [200, '<h1 class="title">Projects</h1>'],
    "/procrastinate/": [200, "<h1>Procrastinate</h1>"],
    ...overrides,
  };
  const server = createServer((request, response) => {
    const [status, body] = pages[request.url] ?? [404, ""];
    response.writeHead(status, { "content-type": "text/html; charset=utf-8" });
    response.end(body);
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const origin = `http://127.0.0.1:${server.address().port}`;
  return { origin, result: run(process.execPath, [command, origin], { timeout: 50_000 }) };
}

test("reports success for all three live routes", async (t) => {
  const { origin, result } = await runSmokeCheck(t);
  const { stdout, stderr } = await result;
  assert.equal(stderr, "");
  for (const path of ["/", "/projects/", "/procrastinate/"]) {
    assert.ok(stdout.includes(`PASS ${origin}${path}`), stdout);
  }
});

test("fails and annotates a missing Specimen caption on an HTTP 200 page", async (t) => {
  const { origin, result } = await runSmokeCheck(t, {
    "/": [200, "<h1>Carlos del Moral</h1>"],
  });

  await assert.rejects(result, (error) => {
    assert.equal(error.code, 1);
    assert.ok(error.stderr.includes(
      `::error title=Production smoke check::${origin}/ — Specimen · Menger sponge caption: missing from response`,
    ), error.stderr);
    assert.ok(error.stdout.includes(`PASS ${origin}/procrastinate/`), error.stdout);
    return true;
  });
});

test("fails and annotates an unsuccessful Projects response even with its heading", async (t) => {
  const { origin, result } = await runSmokeCheck(t, {
    "/projects/": [503, "<h1>Projects</h1>"],
  });

  await assert.rejects(result, (error) => {
    assert.equal(error.code, 1);
    assert.ok(error.stderr.includes(
      `::error title=Production smoke check::${origin}/projects/ — HTTP 2xx response within 15s: received HTTP 503`,
    ), error.stderr);
    return true;
  });
});
