import { defineConfig, devices } from "@playwright/test";

/** Prefer localhost so Secure session cookies work under `next start` (NODE_ENV=production). */
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000";

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        // Local sandbox often blocks Playwright's bundled browser install; CI installs it.
        ...(process.env.CI ? {} : { channel: "chrome" as const }),
      },
    },
  ],
  // Prefer an already-running `next start` / `next dev`; otherwise start production server.
  webServer: {
    command: "npm run start",
    url: baseURL,
    reuseExistingServer: true,
    timeout: 120_000,
    env: {
      ...process.env,
      APP_ORIGIN: baseURL,
      COOKIE_SECURE: "true",
    },
  },
});
