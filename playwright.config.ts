import { defineConfig } from "@playwright/test";

const APP_PORT = 3200;
const ASANA_PORT = 3201;

/** Runs the production build against a local stand-in for Asana. Build first: `npm run build`. */
export default defineConfig({
  testDir: "e2e",
  outputDir: "reports/e2e",
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: "list",
  use: {
    baseURL: `http://localhost:${APP_PORT}`,
    viewport: { width: 1280, height: 800 },
    // Set PLAYWRIGHT_CHANNEL=chrome to use an installed Chrome instead of Playwright's own browser.
    channel: process.env.PLAYWRIGHT_CHANNEL,
    permissions: ["clipboard-read", "clipboard-write"],
    screenshot: "only-on-failure",
  },
  webServer: [
    {
      command: "npx tsx tests/serve-fake-asana.ts",
      url: `http://127.0.0.1:${ASANA_PORT}/users/me`,
      env: { FAKE_ASANA_PORT: String(ASANA_PORT) },
    },
    {
      command: `npx next start --port ${APP_PORT}`,
      url: `http://localhost:${APP_PORT}`,
      env: { ASANA_BASE_URL: `http://127.0.0.1:${ASANA_PORT}` },
    },
  ],
});
