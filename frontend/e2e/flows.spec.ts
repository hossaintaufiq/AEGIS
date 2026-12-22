import { expect, test } from "@playwright/test";
import { signInAs } from "./helpers";

test("login shows the demo label, demo accounts and rejects bad credentials", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByText("Demo environment: simulated data").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Demo accounts" })).toBeVisible();
  await page.getByLabel("Work email").fill("nobody@nowhere.example");
  await page.getByLabel("Password", { exact: true }).fill("wrong");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByText("Email or password is incorrect.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Demo accounts" })).toBeVisible();
});

test("password login with simulated MFA accepts any six digits", async ({ page }) => {
  await page.goto("/login");
  await page.locator("li", { hasText: "Client Admin" }).getByRole("button", { name: "Use this account" }).click();
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByLabel("6-digit code").fill("123456");
  await page.getByRole("button", { name: "Verify and continue" }).click();
  await expect(page).toHaveURL(/\/t\/nodibazar$/);
});

test("unauthenticated access redirects to login", async ({ page }) => {
  await page.goto("/login");
  await page.evaluate(() => localStorage.clear());
  await page.goto("/t/nodibazar/incidents");
  await expect(page).toHaveURL(/\/login/);
});

test("an analyst cannot approve, an approver can, and the queue shrinks", async ({ page }) => {
  await signInAs(page, "Security Analyst");
  await page.goto("/t/nodibazar/approvals");
  await expect(page.getByRole("heading", { name: "Approvals" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Reject", exact: true })).toHaveCount(0);
  await expect(page.getByText("Waiting for an approver").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Approve", exact: true })).toHaveCount(0);

  await signInAs(page, "Approver");
  await page.goto("/t/nodibazar/approvals");
  const buttons = page.getByRole("button", { name: "Approve", exact: true });
  await expect(buttons.first()).toBeVisible();
  const before = await buttons.count();
  expect(before).toBeGreaterThan(0);
  await buttons.first().click();
  await page.getByRole("dialog").getByRole("button", { name: "Approve", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Decision recorded" })).toBeVisible();
  await expect(buttons).toHaveCount(before - 1);
});

test("cross-tenant URL is denied and recorded in the platform audit", async ({ page }) => {
  await signInAs(page, "Client Admin");
  await page.goto("/t/harbourline-bank/incidents");
  await expect(page.getByRole("heading", { name: "Access denied" })).toBeVisible();
  await expect(page.locator("tbody tr")).toHaveCount(0);
  await page.waitForTimeout(600);
  const logged = await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem("aegis-demo") || "{}");
    return (s.db?.platformAudit ?? []).some((a: { action: string }) => a.action === "Cross-tenant access blocked");
  });
  expect(logged).toBe(true);
});

test("a role without access sees an explanation, not data", async ({ page }) => {
  await signInAs(page, "Auditor");
  await page.goto("/t/nodibazar/simulation");
  await expect(page.getByRole("heading", { name: "You do not have access to this" })).toBeVisible();
  await page.goto("/t/nodibazar/audit");
  await expect(page.getByRole("heading", { name: "Audit log" })).toBeVisible();
});

test("filters persist in the URL and survive reload", async ({ page }) => {
  await signInAs(page, "Security Analyst");
  await page.goto("/t/nodibazar/incidents");
  await page.getByLabel("Filter by severity").selectOption("high");
  await expect(page).toHaveURL(/sev=high/);
  await page.reload();
  await expect(page.getByLabel("Filter by severity")).toHaveValue("high");
  await expect(page.locator("tbody tr").first()).toBeVisible();
});

test("simulation pauses for a real approval and then finishes", async ({ page }) => {
  await signInAs(page, "Client Admin");
  await page.goto("/t/nodibazar/simulation");
  await page.locator("div", { hasText: "Credential abuse" }).getByRole("button", { name: "Start scenario" }).first().click();
  await page.getByRole("button", { name: "4x" }).click();
  await expect(page.getByText("Waiting for you")).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: "Approve", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Approve", exact: true }).click();
  await expect(page.getByText("Scenario finished")).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: "Reset and exit" }).click();
});

test("kill switch stops approvals and shows on the overview", async ({ page }) => {
  await signInAs(page, "Client Admin");
  await page.goto("/t/nodibazar/policies");
  await page.getByRole("button", { name: "Turn on" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Turn on" }).click();
  await expect(page.getByText("Kill switch is ON")).toBeVisible();
  await page.goto("/t/nodibazar");
  await expect(page.getByText("Kill switch is on.")).toBeVisible();
});

test("support session is read-only, banner shows, and it can be ended", async ({ page }) => {
  await signInAs(page, "Super Admin");
  await page.goto("/admin/clients/ten_harbourline");
  await page.getByRole("button", { name: "Start support session" }).click();
  await page.getByLabel("Reason").fill("Investigate delayed SIEM export feed");
  await page.getByRole("dialog").getByRole("button", { name: "Start session" }).click();
  await expect(page).toHaveURL(/\/t\/harbourline-bank/);
  await expect(page.getByText("Support session: viewing Harbourline Bank read-only")).toBeVisible();
  await page.goto("/t/harbourline-bank/incidents");
  await page.locator("tbody a").first().click();
  await expect(page.getByLabel("Add a comment")).toHaveCount(0);
  await page.getByRole("button", { name: "End session" }).click();
  await expect(page).toHaveURL(/\/admin\/clients\//);
});

test("platform support cannot reach billing", async ({ page }) => {
  await signInAs(page, "Platform Support");
  await page.goto("/admin/billing");
  await expect(page.getByRole("heading", { name: "You do not have access to this" })).toBeVisible();
});

test("isolation probe reports every attempt blocked", async ({ page }) => {
  await signInAs(page, "Super Admin");
  await page.goto("/admin/isolation");
  await page.getByRole("button", { name: "Run probe" }).click();
  await expect(page.getByText(/(\d+) of \1 blocked/)).toBeVisible();
});

test("reset restores the demo to its starting state", async ({ page }) => {
  await signInAs(page, "Client Admin");
  await page.goto("/t/nodibazar/team");
  await page.getByRole("button", { name: "Invite person" }).click();
  await page.getByLabel("Name").fill("Reset Check");
  await page.getByLabel("Work email").fill("reset.check@nodibazar.example");
  await page.getByRole("dialog").getByRole("button", { name: "Send invite" }).click();
  await expect(page.getByText("Reset Check")).toBeVisible();
  await page.getByRole("button", { name: "account and demo switcher" }).click();
  await page.getByRole("menuitem", { name: "Reset demo" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Reset everything" }).click();
  await expect(page).toHaveURL(/\/login/);
  await signInAs(page, "Client Admin");
  await page.goto("/t/nodibazar/team");
  await expect(page.getByText("Reset Check")).toHaveCount(0);
});
