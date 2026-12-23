import { defineConfig, devices } from "@playwright/test";

// Several runs can share the machine when each has its own port.
const origin = `http://127.0.0.1:${process.env.E2E_PORT || 8082}`;

// Tests compare days they work out themselves with days the page worked out, so
// both need the same clock. Otherwise they fail while it is already tomorrow in
// one of the two places.
const timezoneId = "Europe/Istanbul";
process.env.TZ = timezoneId;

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
    timezoneId,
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
