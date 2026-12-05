import { expect, test } from "@playwright/test";

test.describe("Projects without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  for (const colorScheme of ["light", "dark"] as const) {
    test(`project previews and articles are readable in ${colorScheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto("/projects/");

      const projects = [
        {
          name: "apexlogs",
          description: "Simple terminal UI for viewing Salesforce logs",
          technology: "Go · Bubble Tea · Salesforce CLI",
          caption: "Still from the apexlogs demo",
          article: "Building apexlogs: A Terminal UI for Salesforce Developers",
        },
        {
          name: "kbrd",
          description: "Rethinking the Keyboard",
          technology: "36-key Corne · ZMK",
          caption: "Corne keyboard layout",
          article: "Rethinking the Keyboard: A Journey to Ergonomic Efficiency",
        },
      ];
      const main = page.getByRole("main");
      const previews = main.getByRole("img");
      for (const project of projects) {
        const link = main
          .getByRole("heading", { name: project.name, exact: true })
          .getByRole("link");
        const figure = main.getByRole("figure").filter({ hasText: project.caption });
        const image = figure.getByRole("img");

        await expect(link).toHaveAttribute("href", `/projects/${project.name}/`);
        await expect(main.getByText(project.description, { exact: true })).toBeVisible();
        await expect(main.getByText(project.technology, { exact: true })).toBeVisible();
        await expect(image).toHaveAttribute("alt", /\S/);
        await expect
          .poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth))
          .toBeGreaterThan(0);
        expect((await image.boundingBox())!.x).toBeGreaterThan((await link.boundingBox())!.x);
      }

      for (const width of [1440, 768, 390, 320]) {
        await page.setViewportSize({ width, height: 900 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
        for (const preview of await previews.all()) {
          await expect(preview).toBeVisible();
          if (width <= 390) {
            expect((await preview.boundingBox())!.x).toBe(16);
          }
        }
      }

      for (const project of projects) {
        const link = main.getByRole("link", { name: project.name, exact: true });
        await link.click();
        await expect(main.getByRole("heading", { name: project.article })).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
        const repo = main.getByRole("navigation", { name: "Project links" })
          .getByRole("link", { name: "repo", exact: true });
        await expect(repo).toBeVisible();
        const target = (await repo.boundingBox())!;
        expect(target.width).toBeGreaterThanOrEqual(44);
        expect(target.height).toBeGreaterThanOrEqual(44);
        await main.getByRole("link", { name: "Back to projects" }).click();
        await expect(page).toHaveURL(/\/projects\/?$/);
      }
    });
  }
});

test("Projects can be opened and returned from with the keyboard", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/projects/");
  const main = page.getByRole("main");
  const link = main.getByRole("link", { name: "apexlogs", exact: true });
  // Start at the global navigation and tab into the listing.
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: /Procrastinate/ })
    .focus();
  await page.keyboard.press("Tab");
  await expect(link).toBeFocused();
  await expect(link).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/projects\/apexlogs\/?$/);
  await expect(main.getByRole("heading", { level: 1 })).toHaveCSS("animation-name", "none");
  await main.getByRole("link", { name: "Back to projects" }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/projects\/?$/);
});
