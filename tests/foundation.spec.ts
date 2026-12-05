import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const routes = [
  { path: "/", text: "Senior Software Engineer" },
  { path: "/work/", text: "McDonalds" },
  { path: "/projects/", text: "apexlogs" },
  { path: "/projects/apexlogs/", text: "Building apexlogs" },
  { path: "/projects/kbrd/", text: "Rethinking the Keyboard" },
  { path: "/procrastinate/", text: "Procrastination, when strategically applied" },
];

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 320, height: 700 } });

  for (const { path, text } of routes) {
    test(`${path} serves readable content and fits the viewport`, async ({ page }) => {
      expect((await page.goto(path))?.ok()).toBe(true);
      const content = page.locator("main").getByText(text, { exact: false }).first();
      await expect(content).toBeVisible();
      expect(await content.evaluate((element) =>
        element.checkVisibility({ opacityProperty: true }))).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    });
  }

  test("all eleven discoveries are readable", async ({ page }) => {
    await page.goto("/procrastinate/");
    const entries = page.locator("main").getByRole("listitem");
    await expect(entries).toHaveCount(11);
    for (const entry of await entries.all()) {
      expect(await entry.evaluate((element) =>
        element.checkVisibility({ opacityProperty: true }))).toBe(true);
    }
  });

  test("ordinary links reach the project article and return to the index", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("navigation").getByRole("link", { name: "Projects", exact: true }).click();
    await page.getByRole("link", { name: /kbrd/ }).click();
    await expect(page).toHaveURL(/\/projects\/kbrd\/?$/);
    await page.getByRole("link", { name: "Back to projects" }).click();
    await expect(page).toHaveURL(/\/projects\/?$/);
  });
});

test("published metadata and discovery endpoints use the production origin", async ({ page, request }) => {
  const origin = "https://cdelmoral.me";
  for (const { path } of routes) {
    await page.goto(path);
    await expect(page.locator("link[rel=canonical]")).toHaveAttribute("href", origin + path);
    for (const name of ["og:url", "twitter:url"]) {
      await expect(page.locator(`meta[property="${name}"]`)).toHaveAttribute("content", origin + path);
    }
    for (const image of await page.locator(`meta[property="og:image"], meta[property="twitter:image"]`).all()) {
      const url = new URL((await image.getAttribute("content"))!);
      expect(url.origin).toBe(origin);
      const response = await request.get(url.pathname);
      expect(response.ok()).toBe(true);
      expect(response.headers()["content-type"]).toMatch(/^image\//);
    }
  }

  const outputs = [
    ["/rss.xml", ["/projects/apexlogs/", "/projects/kbrd/"]],
    ["/sitemap-index.xml", ["/sitemap-0.xml"]],
    ["/sitemap-0.xml", routes.map(({ path }) => path)],
    ["/robots.txt", ["/sitemap-index.xml"]],
  ] as const;
  for (const [path, destinations] of outputs) {
    const response = await request.get(path);
    expect(response.ok()).toBe(true);
    const body = await response.text();
    expect(body).not.toContain("https://cdelmoral.com");
    for (const destination of destinations) {
      expect(body).toContain(origin + destination);
    }
  }
});

test("the initial page honors the saved theme before client navigation code runs", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.addInitScript(() => localStorage.setItem("theme", "light"));
  await page.route("**/_astro/*.js", (route) => route.abort());
  await page.goto("/");
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
});

test("theme controls and history work through repeated client swaps", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    const counts = { added: 0, removed: 0 };
    Object.assign(window, { themeSubscriptions: counts });
    const add = EventTarget.prototype.addEventListener;
    const remove = EventTarget.prototype.removeEventListener;
    EventTarget.prototype.addEventListener = function (...args) {
      if (this instanceof MediaQueryList &&
          this.media === "(prefers-color-scheme: dark)" && args[0] === "change") counts.added++;
      add.apply(this, args);
    };
    EventTarget.prototype.removeEventListener = function (...args) {
      if (this instanceof MediaQueryList &&
          this.media === "(prefers-color-scheme: dark)" && args[0] === "change") counts.removed++;
      remove.apply(this, args);
    };
  });

  const theme = (name: string) => page.getByRole("button", { name: `${name} theme` });
  const root = page.locator("html");
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await expect(root).toHaveCSS("color-scheme", "dark");
  await theme("Light").click();
  await expect(root).toHaveCSS("color-scheme", "light");
  await page.reload();
  await expect(root).toHaveCSS("color-scheme", "light");
  await page.evaluate(() => { Object.assign(window, { clientNavigation: true }); });

  for (const name of ["projects", "procrastinate", "projects", "procrastinate"]) {
    await page.locator("header").getByRole("link", { name: new RegExp(`^${name}$`, "i") }).click();
    await expect(page).toHaveURL(new RegExp(`/${name}/?$`));
    await expect(root).toHaveCSS("color-scheme", "light");
  }
  await page.goBack();
  await expect(page).toHaveURL(/\/projects\/?$/);
  await theme("Dark").click();
  await expect(root).toHaveCSS("color-scheme", "dark");
  await page.goForward();
  await expect(page).toHaveURL(/\/procrastinate\/?$/);
  await expect(root).toHaveCSS("color-scheme", "dark");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(root).toHaveCSS("color-scheme", "dark");
  await theme("System").click();
  await expect(root).toHaveCSS("color-scheme", "light");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(root).toHaveCSS("color-scheme", "dark");
  expect(await page.evaluate(() => Reflect.get(window, "clientNavigation"))).toBe(true);
  await expect(theme("System")).toHaveAttribute("aria-pressed", "true");
  const { added, removed } = await page.evaluate(() => Reflect.get(window, "themeSubscriptions"));
  expect(added - removed).toBe(1);
  expect(errors).toEqual([]);
});

test("reduced motion and keyboard navigation keep page controls usable", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.locator("header").getByRole("link", { name: "cdelmoral.me", exact: true })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Home" })).toBeFocused();
  await page.keyboard.press("Tab");
  const projects = page.locator("header").getByRole("link", { name: "Projects" });
  await expect(projects).toBeFocused();
  await expect(projects).toHaveCSS("outline-style", "solid");
  await expect(projects).toHaveCSS("transition-property", "none");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/projects\/?$/);
  await page.getByRole("link", { name: /apexlogs/ }).click();
  await expect(page.getByRole("link", { name: "Back to projects" })).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const backToTop = page.getByRole("link", { name: "Back to top" });
  await expect(backToTop).toBeVisible();
  await backToTop.focus();
  await page.keyboard.press("Enter");
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await expect(page.locator("header").getByRole("link", { name: "cdelmoral.me", exact: true })).toBeFocused();
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`published pages have accessible structure and reflow in ${colorScheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    for (const { path } of routes) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
      await expect(page.locator("html")).toHaveCSS("color-scheme", colorScheme);

      for (const width of [320, 768, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBe(width);
      }

      const { violations } = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"])
        .analyze();
      expect(violations.map(({ id, nodes }) => ({ id, elements: nodes.map(({ target }) => target) })), path).toEqual([]);
    }
  });
}
