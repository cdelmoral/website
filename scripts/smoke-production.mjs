const origin = process.argv[2] ?? "https://cdelmoral.me";
const requestTimeoutMs = 15_000;
const routes = [
  [
    "/",
    "Specimen · Menger sponge caption",
    /<figcaption\b[^>]*>(?:(?!<\/figcaption>)[\s\S])*?Specimen · Menger sponge/,
  ],
  ["/projects/", "Projects heading", /<h1\b[^>]*>\s*Projects\s*<\/h1>/],
  ["/procrastinate/", "Procrastinate heading", /<h1\b[^>]*>\s*Procrastinate\s*<\/h1>/],
];

for (const [path, assertion, marker] of routes) {
  const url = new URL(path, origin);
  let check = `HTTP 2xx response within ${requestTimeoutMs / 1000}s`;
  try {
    const response = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(requestTimeoutMs),
    });
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error(`received HTTP ${response.status}`);
    }

    const html = await response.text();
    check = assertion;
    if (!marker.test(html)) {
      throw new Error("missing from response");
    }
    console.log(`PASS ${url} — HTTP ${response.status}, ${assertion}`);
  } catch (error) {
    const message = `${url} — ${check}: ${error.message}`
      .replaceAll("%", "%25")
      .replaceAll("\r", "%0D")
      .replaceAll("\n", "%0A");
    console.error(`::error title=Production smoke check::${message}`);
    process.exitCode = 1;
  }
}
