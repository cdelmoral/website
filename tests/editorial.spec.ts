import { expect, test } from "@playwright/test";

test.use({ launchOptions: { args: ["--disable-webgl"] } });

test.describe("editorial homepage without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  for (const colorScheme of ["light", "dark"] as const) {
    test(`renders the introduction and Menger sponge in ${colorScheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto("/");
      const name = page.getByRole("heading", { name: "Carlos del Moral", exact: true });
      const opening = page.getByText(
        "I'm a Senior Software Engineer at Science Exchange, where I design, architect, and maintain the cloud-based software that powers our R&D marketplace.",
        { exact: true },
      );
      const specimen = page.getByRole("img", {
        name: "An orange cube perforated by square tunnels",
      });
      const caption = page.locator("figcaption");
      await expect(caption).toContainText("Menger sponge");
      await expect(caption).toContainText("Depth 2 · 400 retained cubes · scale ⅓ per subdivision");
      await expect(caption).toContainText(
        "Remove the center and six face centers at each subdivision to open tunnels through the cube.",
      );
      await expect(name).toBeVisible();
      await expect(opening).toBeVisible();
      await expect(specimen).toBeVisible();
      await expect(page.locator("body")).toHaveCSS(
        "background-color",
        colorScheme === "light" ? "rgb(240, 238, 231)" : "rgb(25, 25, 23)",
      );
      expect((await specimen.boundingBox())!.x).toBeGreaterThan((await name.boundingBox())!.x);
      const socials = [
        ["GitHub", "https://github.com/cdelmoral"],
        ["LinkedIn", "https://www.linkedin.com/in/cdelmoralronda"],
        ["Flickr", "https://flickr.com/photos/cdelmoral"],
      ];
      for (const [label, href] of socials) {
        await expect(page.getByRole("link", { name: label, exact: true })).toHaveAttribute(
          "href",
          href,
        );
      }

      for (const width of [1440, 768, 641, 390, 320]) {
        await page.setViewportSize({ width, height: 900 });
        await expect(specimen).toBeVisible();
        await expect(caption).toBeVisible();
        const bounds = (await specimen.boundingBox())!;
        expect(bounds.width / bounds.height).toBeCloseTo(480 / 350, 2);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      }
      const introLink = (await page.getByRole("link", { name: "Flickr" }).boundingBox())!;
      expect((await specimen.boundingBox())!.y).toBeGreaterThanOrEqual(
        introLink.y + introLink.height,
      );
      await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link")).toHaveText([
        "01 Home",
        "02 Projects",
        "03 Procrastinate",
      ]);
    });
  }
});

test("the Site status footer shows release evidence and reflows into two rows", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const footer = page.getByRole("contentinfo");
  await expect(footer.getByRole("heading", { name: "Site status" })).toBeVisible();
  await expect(footer.getByRole("link", { name: "View source" })).toHaveAttribute(
    "href",
    "https://github.com/cdelmoral/website",
  );
  await expect(footer.getByRole("link", { name: "RSS" })).toHaveAttribute("href", "/rss.xml");
  const values = footer.locator("dd");
  await expect(footer.locator("dt")).toHaveText([
    "Status",
    "Stack",
    "Commit",
    "Deployed",
    "Home transfer",
  ]);
  const commit = process.env.SITE_DEPLOYED_COMMIT;
  const shortCommit = commit?.slice(0, 7);
  const deployed = commit && process.env.SITE_DEPLOYED_AT;
  const deployedText = deployed ? `${deployed.slice(0, 10)} ${deployed.slice(11, 16)} UTC` : "—";
  const homeBytes = await page.evaluate(async () => {
    await document.fonts.ready;
    return performance
      .getEntriesByType("navigation")
      .concat(performance.getEntriesByType("resource"))
      .filter((entry) => new URL(entry.name).origin === location.origin)
      .reduce((bytes, entry) => bytes + (entry as PerformanceResourceTiming).encodedBodySize, 0);
  });
  const transfer = commit && process.env.SITE_HOME_TRANSFER_BYTES;
  expect(homeBytes).toBeGreaterThan(0);
  await expect(values).toHaveText([
    "Online",
    "Astro · TypeScript",
    shortCommit ?? "—",
    deployedText,
    `${Number(transfer || homeBytes).toLocaleString("en-US")} B`,
  ]);
  if (deployed) {
    await expect(footer.locator("time")).toHaveAttribute("datetime", deployed);
  }
  if (commit) {
    await expect(footer.getByRole("link", { name: shortCommit, exact: true })).toHaveAttribute(
      "href",
      `https://github.com/cdelmoral/website/commit/${commit}`,
    );
  }
  const valueRows = () =>
    values.evaluateAll(
      (elements) =>
        new Set(elements.map((element) => element.closest("div")!.getBoundingClientRect().top))
          .size,
    );
  expect(await valueRows()).toBe(1);

  for (const width of [320, 390, 640, 641, 768]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await valueRows()).toBe(width <= 640 ? 2 : 1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
});

test("Home transfer also appears after navigating to Home from Projects", async ({ page }) => {
  await page.goto("/projects/");
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Home" }).click();
  await expect(page.getByText("Home transfer", { exact: true }).locator("+ dd")).toHaveText(
    /^[1-9][\d,]* B$/,
  );
  expect(await page.evaluate(() => performance.getEntriesByType("navigation")[0].name)).toMatch(
    /\/projects\/$/,
  );
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`Home, Projects, and a Project article share editorial styles in ${colorScheme}`, async ({
    page,
  }) => {
    const accent = colorScheme === "light" ? "rgb(168, 51, 19)" : "rgb(255, 120, 77)";
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await page.setViewportSize({ width: 320, height: 700 });
    for (const [path, linkName] of [
      ["/", "Science Exchange"],
      ["/projects/", /apexlogs/],
      ["/projects/apexlogs/", "Back to projects"],
    ] as const) {
      await page.goto(path);
      const main = page.getByRole("main");
      const title = main.getByRole("heading", { level: 1 });
      const link = main.getByRole("link", { name: linkName }).first();
      expect((await title.boundingBox())!.x).toBe(16);
      await expect(title).toHaveCSS("font-family", /Mona Sans/);
      await expect(link).toHaveCSS("color", accent);
      await page.keyboard.press("Tab");
      await link.focus();
      await expect(link).toHaveCSS("outline-color", accent);
      await expect(link).toHaveCSS("outline-style", "solid");
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    }

    await page.setViewportSize({ width: 1440, height: 900 });
    const article = page.getByRole("article");
    await expect(article.locator("p").first()).toHaveCSS("font-family", /Georgia/);
    const readingMeasure = await article.evaluate((element) => {
      const metrics = document.createElement("span");
      metrics.style.display = "inline-block";
      metrics.style.width = "66ch";
      element.append(metrics);
      const maximum = metrics.getBoundingClientRect().width;
      metrics.remove();
      return { maximum, actual: element.getBoundingClientRect().width };
    });
    expect(readingMeasure.actual).toBeLessThanOrEqual(readingMeasure.maximum);
  });
}

test("the development style guide is absent from the static build", async ({ request }) => {
  expect((await request.get("/style-guide/")).status()).toBe(404);
});
