import { expect, test } from "@playwright/test";
import sharp from "sharp";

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
      await expect(page.getByRole("slider", { name: "Depth" })).toBeHidden();
      await expect(page.getByRole("button", { name: "Reset" })).toBeHidden();
      await expect(page.getByRole("button", { name: "Rotate" })).toBeHidden();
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
  await expect(footer.getByRole("link", { name: "View source", exact: true })).toHaveCount(0);
  await expect(footer.getByRole("link", { name: "RSS", exact: true })).toHaveCount(0);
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

test("the Depth slider updates the Specimen and its retained cube count", async ({ page }) => {
  await page.goto("/");
  const slider = page.getByRole("slider", { name: "Depth" });
  const specimen = page.getByRole("figure");
  const caption = specimen.locator("figcaption");
  const drawing = specimen.getByRole("img");
  const initialPaths = await drawing.innerHTML();

  await expect(slider).toHaveValue("2");
  await slider.press("End");
  await expect(slider).toHaveValue("3");
  await expect(caption).toContainText("Depth 3 · 8000 retained cubes");
  await expect(drawing).toHaveAccessibleName("Menger sponge at depth 3");
  const depthThreePaths = await drawing.innerHTML();
  expect(depthThreePaths).not.toBe(initialPaths);
  await page.getByRole("group", { name: /Menger sponge view/ }).press("ArrowRight");
  expect(await drawing.innerHTML()).not.toBe(depthThreePaths);
  await page.getByRole("button", { name: "Reset" }).press("Enter");
  await expect(slider).toHaveValue("2");
  expect(await drawing.innerHTML()).toBe(initialPaths);
  await slider.press("Home");
  await expect(caption).toContainText("Depth 0 · 1 retained cube ·");
  await expect(drawing).toHaveAccessibleName("Solid orange cube");
  const solidPaths = await drawing.innerHTML();
  expect(solidPaths).not.toBe(initialPaths);

  await slider.press("ArrowRight");
  await expect(caption).toContainText("Depth 1 · 20 retained cubes");
  await expect(drawing).toHaveAccessibleName("Menger sponge at depth 1");
  expect(await drawing.innerHTML()).not.toBe(solidPaths);

  await slider.press("ArrowRight");
  await expect(caption).toContainText("Depth 2 · 400 retained cubes");
  expect(await drawing.innerHTML()).toBe(initialPaths);
});

test("mouse and keyboard rotate the Specimen and Reset restores the initial view and depth", async ({
  page,
}) => {
  await page.goto("/");
  const view = page.getByRole("group", { name: /Menger sponge view/ });
  const drawing = page.getByRole("figure").getByRole("img");
  const slider = page.getByRole("slider", { name: "Depth" });
  const reset = page.getByRole("button", { name: "Reset" });
  const initial = await drawing.innerHTML();
  const projectedWidth = () => drawing.evaluate((svg: SVGSVGElement) => svg.getBBox().width);
  const initialWidth = await projectedWidth();
  await expect(page.getByRole("button", { name: "Rotate" })).toBeHidden();

  await view.press("ArrowRight");
  const right = await drawing.innerHTML();
  expect(right).not.toBe(initial);
  // From the initial angle, decreasing yaw brings one face closer to head-on.
  expect(await projectedWidth()).toBeLessThan(initialWidth);
  await view.press("ArrowLeft");
  expect(await drawing.innerHTML()).toBe(initial);

  const { x, y, width, height } = (await view.boundingBox())!;
  await page.mouse.move(x + width / 2, y + height / 2);
  await page.mouse.down();
  await page.mouse.move(x + width / 2 + 12, y + height / 2);
  await page.mouse.up();
  await expect.poll(() => drawing.innerHTML()).toBe(right);

  await view.press("ArrowDown");
  const tilted = await drawing.innerHTML();
  expect(tilted).not.toBe(right);
  await slider.press("Home");
  await expect(drawing).toHaveAccessibleName("Solid orange cube");
  await slider.press("End");
  await slider.press("ArrowLeft");
  expect(await drawing.innerHTML()).toBe(tilted);

  await slider.press("Home");
  await reset.press("Enter");
  await expect(slider).toHaveValue("2");
  expect(await drawing.innerHTML()).toBe(initial);

  await view.press("ArrowLeft");
  const left = await drawing.innerHTML();
  expect(left).not.toBe(initial);
  expect(left).not.toBe(right);
  expect(await projectedWidth()).toBeGreaterThan(initialWidth);
  await slider.press("Home");
  await page.reload();
  await expect(slider).toHaveValue("2");
  expect(await drawing.innerHTML()).toBe(initial);
});

test("a rightward drag can align the view with a tunnel through the Specimen", async ({ page }) => {
  await page.goto("/");
  const drawing = page.getByRole("figure").getByRole("img");
  const slider = page.getByRole("slider", { name: "Depth" });
  await expect(slider).toBeVisible();

  const { width, height } = (await drawing.boundingBox())!;
  const centerPixel = async (style?: string) => {
    const pixel = await sharp(await drawing.screenshot({ scale: "css", style }))
      .extract({ left: Math.floor(width / 2), top: Math.floor(height / 2), width: 1, height: 1 })
      .raw()
      .toBuffer();
    return pixel.toString("hex");
  };
  const background = await centerPixel(`[role="img"] { opacity: 0 }`);
  const centerIsBlocked = async () => await centerPixel() !== background;

  await expect.poll(centerIsBlocked).toBe(true);
  const { x, y } = (await drawing.boundingBox())!;
  const centerX = x + width / 2;
  const centerY = y + height / 2;
  await page.mouse.move(centerX, centerY);
  await page.mouse.down();
  await page.mouse.move(centerX + 65, centerY - 50);
  await page.mouse.up();
  await expect.poll(centerIsBlocked).toBe(false);

  await slider.press("Home");
  await expect.poll(centerIsBlocked).toBe(true);
  await slider.press("ArrowRight");
  await expect.poll(centerIsBlocked).toBe(false);
});

test.describe("touch-capable homepage", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 520 } });

  test("finger swipes scroll until Rotate, and Done restores scrolling at the chosen angle", async ({
    page,
    context,
  }) => {
    await page.goto("/");
    const view = page.getByRole("group", { name: /Menger sponge view/ });
    const drawing = page.getByRole("figure").getByRole("img");
    const rotate = page.getByRole("button", { name: "Rotate" });
    const done = page.getByRole("button", { name: "Done" });
    await expect(rotate).toBeVisible();

    const cdp = await context.newCDPSession(page);
    async function swipe(x: number, y: number, dx: number, dy: number) {
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [{ x, y }],
      });
      for (const fraction of [0.25, 0.5, 0.75, 1]) {
        await cdp.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [{ x: x + fraction * dx, y: y + fraction * dy }],
        });
      }
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    }

    async function centerView() {
      await view.evaluate((element) => element.scrollIntoView({ block: "center", behavior: "instant" }));
      const { x, y, width, height } = (await view.boundingBox())!;
      return { x: x + width / 2, y: y + height / 2 };
    }

    const scrollY = () => page.evaluate(() => window.scrollY);
    const initial = await drawing.innerHTML();
    let point = await centerView();
    let before = await scrollY();
    await swipe(point.x, point.y, 0, -96);
    await expect.poll(scrollY).toBeGreaterThan(before);
    expect(await drawing.innerHTML()).toBe(initial);

    await rotate.tap();
    await expect(done).toBeVisible();
    point = await centerView();
    before = await scrollY();
    await swipe(point.x, point.y, 24, -48);
    await expect.poll(() => drawing.innerHTML()).not.toBe(initial);
    const turned = await drawing.innerHTML();
    expect(await scrollY()).toBe(before);

    await swipe(5, point.y, 0, -96);
    await expect.poll(scrollY).toBeGreaterThan(before);
    expect(await drawing.innerHTML()).toBe(turned);

    await done.tap();
    await expect(rotate).toBeVisible();
    point = await centerView();
    before = await scrollY();
    await swipe(point.x, point.y, 0, -96);
    await expect.poll(scrollY).toBeGreaterThan(before);
    expect(await drawing.innerHTML()).toBe(turned);

    await page.getByRole("button", { name: "Reset" }).tap();
    for (const key of ["ArrowRight", "ArrowRight", "ArrowUp", "ArrowUp", "ArrowUp", "ArrowUp"]) {
      await view.press(key);
    }
    expect(await drawing.innerHTML()).toBe(turned);
  });

  test("a wide touchscreen still offers Rotate and responds immediately to mouse drag", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Rotate" })).toBeVisible();
    const drawing = page.getByRole("figure").getByRole("img");
    const initial = await drawing.innerHTML();
    const { x, y, width, height } = (await drawing.boundingBox())!;
    await page.mouse.move(x + width / 2, y + height / 2);
    await page.mouse.down();
    await page.mouse.move(x + width / 2 + 24, y + height / 2);
    await page.mouse.up();
    await expect.poll(() => drawing.innerHTML()).not.toBe(initial);
    await expect(page.getByRole("button", { name: "Rotate" })).toBeVisible();
  });
});
