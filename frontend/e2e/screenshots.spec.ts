import { test } from "@playwright/test";
import { signInAs } from "./helpers";

/** Regenerates docs/screenshots. Run with: npx playwright test e2e/screenshots.spec.ts */
const OUT = "../docs/screenshots";
const SHOTS: [string, string, string][] = [
  ["Client Admin", "/t/nodibazar", "client-overview"],
  ["Client Admin", "/t/nodibazar/incidents", "client-incidents"],
  ["Approver", "/t/nodibazar/approvals", "client-approvals"],
  ["Client Admin", "/t/nodibazar/assets", "client-assets"],
  ["Client Admin", "/t/nodibazar/policies", "client-policies"],
  ["Super Admin", "/admin", "admin-overview"],
  ["Super Admin", "/admin/clients", "admin-clients"],
  ["Super Admin", "/admin/isolation", "admin-isolation"],
];

for (const theme of ["dark", "light"] as const) {
  test(`screenshots (${theme})`, async ({ page }) => {
    for (const [who, path, name] of SHOTS) {
      await signInAs(page, who);
      if (theme === "light") await page.getByRole("button", { name: "Switch to light theme" }).click();
      await page.goto(path);
      await page.getByRole("heading", { level: 1 }).first().waitFor();
      await page.waitForTimeout(1500);
      await page.screenshot({ path: `${OUT}/${name}-${theme}.png` });
    }
  });
}
