import type { Page } from "@playwright/test";

/** Signs in through the demo accounts panel using simulated SSO. Clears any saved demo state first. */
export async function signInAs(page: Page, label: string) {
  await page.goto("/login");
  await page.evaluate(() => localStorage.clear());
  await page.goto("/login");
  const card = page.locator("li", { hasText: label }).filter({ has: page.getByRole("button", { name: "Sign in with SSO" }) }).first();
  await card.getByRole("button", { name: "Sign in with SSO" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
  await page.getByRole("main").waitFor();
}
