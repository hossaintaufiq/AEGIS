import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const PAGES = ["/", "/docs", "/docs/start", "/docs/how-it-works", "/docs/connect", "/docs/roles"];

test("public pages are accessible and fit every width", async ({ page }) => {
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of PAGES) {
      await page.goto(path);
      await page.getByRole("heading", { level: 1 }).waitFor();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${path} at ${width}`).toBeLessThanOrEqual(0);
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id), `${path} at ${width}`).toEqual([]);
    }
  }
});

test("a visitor can decide the example case and reach the demo", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(page.getByText("Approved by you.")).toBeVisible();
  await page.getByRole("link", { name: "Try demo" }).first().click();
  await expect(page).toHaveURL(/\/login/);
});

test("scrolling tells the attack story and waits for approval", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Approve the block" }).click();
  await expect(page.getByRole("heading", { name: "You gave the order" })).toBeVisible();
  await page.getByRole("button", { name: "Pause animation" }).click();
  await expect(page.getByRole("button", { name: "Play animation" })).toBeVisible();
});
