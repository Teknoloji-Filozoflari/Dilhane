import { defineConfig, devices } from "@playwright/test";

// Several runs can share the machine when each has its own port.
const origin = `http://127.0.0.1:${process.env.E2E_PORT || 8082}`;

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "**/*.spec.mjs",
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    baseURL: origin,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "desktop-chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile-chromium", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: "node --disable-warning=ExperimentalWarning scripts/serve-e2e.mjs",
    url: `${origin}/api/words/status`,
    reuseExistingServer: false,
    timeout: 30_000,
  },
});
