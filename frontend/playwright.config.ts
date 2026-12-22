import { defineConfig } from "@playwright/test";

/** Runs against a production build: `npm run build` first, then `npm run test:e2e`. */
export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  workers: 1,
  fullyParallel: false,
  reporter: [["list"]],
  use: { baseURL: "http://localhost:3101", viewport: { width: 1440, height: 900 }, channel: "chrome", trace: "retain-on-failure" },
  webServer: { command: "npx next start -p 3101", url: "http://localhost:3101/login", reuseExistingServer: true, timeout: 60_000 },
});
