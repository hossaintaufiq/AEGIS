import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { signInAs } from "./helpers";

async function audit(page: Page, path: string) {
  await page.goto(path);
  await page.getByRole("heading", { level: 1 }).first().waitFor();
  await page.waitForTimeout(800);
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  const bad = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(bad.map((v) => `${v.id} (${v.impact}): ${v.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(" | ")}`), `${path}`).toEqual([]);
}

const CLIENT = ["", "/incidents", "/approvals", "/agents", "/events", "/vulnerabilities", "/assets", "/integrations", "/policies", "/reports", "/audit", "/team", "/settings", "/simulation", "/ask", "/threat-intel"];

for (const theme of ["dark", "light"] as const) {
  test(`client portal has no serious accessibility violations (${theme})`, async ({ page }) => {
    await signInAs(page, "Client Admin");
    if (theme === "light") { await page.getByRole("button", { name: "Switch to light theme" }).click(); }
    for (const p of CLIENT) await audit(page, `/t/nodibazar${p}`);
    const id = await page.goto("/t/nodibazar/incidents").then(() => page.locator("tbody a").first().getAttribute("href"));
    await audit(page, id!);
  });

  test(`admin portal and login have no serious accessibility violations (${theme})`, async ({ page }) => {
    await signInAs(page, "Super Admin");
    if (theme === "light") { await page.getByRole("button", { name: "Switch to light theme" }).click(); }
    for (const p of ["", "/clients", "/clients/ten_harbourline", "/clients/new", "/agents", "/usage", "/billing", "/health", "/templates", "/isolation", "/audit", "/team", "/settings"]) await audit(page, `/admin${p}`);
    await page.evaluate(() => { const s = JSON.parse(localStorage.getItem("aegis-demo") || "{}"); s.session = null; localStorage.setItem("aegis-demo", JSON.stringify(s)); });
    await audit(page, "/login");
  });
}
