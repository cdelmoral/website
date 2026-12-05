import { expect, test, type Page } from "@playwright/test";

const path = "/procrastinate/";
const introduction =
  "Procrastination, when strategically applied, can enhance creativity by allowing the subconscious mind additional time to incubate ideas and form novel associations before conscious execution.";
const discoveries = [
  [
    "Book",
    "Factfulness: Ten Reasons We're Wrong about the World -- And Why Things Are Bettern than You Think",
    "Hans Rosling, Anna Rosling Rönnlund, Ola Rosling",
    "https://a.co/d/0KZVIjh",
  ],
  [
    "Article",
    "Get That Job at Google",
    "Steve Yegge",
    "https://steve-yegge.blogspot.com/2008/03/get-that-job-at-google.html",
  ],
  [
    "Video",
    "Heritage of Kumiko Crafts",
    "Kentaroh Ueda",
    "https://youtu.be/-NuqwJz9RNE?si=-F5sQ47qILVmVjk8",
  ],
  ["Book", "Momo", "Michael Ende", "https://a.co/d/iDmoo8p"],
  ["Article", "Go Proverbs", "Rob Pike", "https://go-proverbs.github.io"],
  [
    "Book",
    "Origin Story: A Big History of Everything",
    "David Christian",
    "https://a.co/d/38RbICi",
  ],
  [
    "Article",
    "How to Build an Agent",
    "Thorsten Ball",
    "https://ampcode.com/how-to-build-an-agent",
  ],
  ["Book", "The Lord of the Rings", "J.R.R. Tolkien", "https://a.co/d/0gqe6NI"],
  [
    "Article",
    "The Absolute Minimum Every Software Developer Absolutely, Positively Must Know About Unicode and Character Sets (No Excuses!)",
    "Joel Spolsky",
    "https://www.joelonsoftware.com/2003/10/08/the-absolute-minimum-every-software-developer-absolutely-positively-must-know-about-unicode-and-character-sets-no-excuses/",
  ],
  [
    "Book",
    "The Next 100 Years: A Forecast for the 21st Century",
    "George Friedman",
    "https://a.co/d/dO0H1gg",
  ],
  ["Book", "Watchmen", "Alan Moore, Dave Gibbons", "https://a.co/d/4w2xdaz"],
];
const rows = (page: Page) => page.getByRole("main").getByRole("listitem");

async function expectOrder(page: Page, order: typeof discoveries) {
  await expect(page.getByRole("heading", { level: 1, name: "Procrastinate" })).toBeVisible();
  await expect(page.getByText(introduction, { exact: true })).toBeVisible();
  await expect(rows(page)).toHaveCount(order.length);
  for (const [index, [type, title, author, href]] of order.entries()) {
    const row = rows(page).nth(index);
    await expect(row.getByText(type, { exact: true })).toBeVisible();
    await expect(row.getByText(author, { exact: true })).toBeVisible();
    await expect(row.getByRole("link", { name: title, exact: true })).toHaveAttribute("href", href);
  }
}

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the complete mixed collection and original introduction are stable", async ({ page }) => {
    await page.goto(path);
    await expectOrder(page, discoveries);
    await page.reload();
    await expectOrder(page, discoveries);
  });
});

const rotate = (order: typeof discoveries) => [...order.slice(1), order[0]];

test("direct entry and reload shuffle even when the same order repeats", async ({ page }) => {
  await page.addInitScript(() => {
    Math.random = () => 0;
  });

  await page.goto(path);
  await expectOrder(page, rotate(discoveries));
  await page.reload();
  await expectOrder(page, rotate(discoveries));

  await page.getByRole("button", { name: "Dark theme" }).click();
  await page.setViewportSize({ width: 320, height: 700 });
  await expectOrder(page, rotate(discoveries));
});

test("client entry and both history directions shuffle the collection", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.evaluate(() => {
    Math.random = () => 0;
    Object.assign(window, { clientVisit: true });
  });
  const navigation = page.getByRole("navigation", { name: "Main" });
  await navigation.getByRole("link", { name: "Procrastinate" }).click();
  await expectOrder(page, rotate(discoveries));

  await navigation.getByRole("link", { name: "Projects" }).click();
  await expect(page).toHaveURL(/\/projects\/$/);
  await page.goBack();
  await expectOrder(page, rotate(discoveries));

  await page.goBack();
  await expect(page.getByRole("heading", { name: "Carlos del Moral", exact: true })).toBeVisible();
  await page.goForward();
  await expectOrder(page, rotate(discoveries));
  expect(await page.evaluate(() => Reflect.get(window, "clientVisit"))).toBe(true);
});

test.use({
  channel: "chromium",
  launchOptions: { ignoreDefaultArgs: ["--disable-back-forward-cache"] },
});

test("persisted Back and Forward restorations reshuffle the live list", async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName !== "chromium",
    "The production route suite verifies native cache restoration in Chromium.",
  );
  await page.addInitScript(() => {
    Math.random = () => 0;
    window.addEventListener("pageshow", (event) => {
      document.documentElement.dataset.restored = String(event.persisted);
    });
  });
  await page.goto("/");
  await page.goto(path);
  await expectOrder(page, rotate(discoveries));
  await page.goto("/projects/");

  await page.evaluate(() => history.back());
  await expect(page.locator("html")).toHaveAttribute("data-restored", "true");
  await expectOrder(page, rotate(rotate(discoveries)));

  await page.evaluate(() => history.back());
  await expect(page).toHaveURL("/");
  await page.evaluate(() => history.forward());
  await expect(page.locator("html")).toHaveAttribute("data-restored", "true");
  await expectOrder(page, rotate(rotate(rotate(discoveries))));
});
