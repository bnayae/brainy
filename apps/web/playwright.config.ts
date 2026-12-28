import { defineConfig } from "@playwright/test";

const base = process.env.E2E_BASE_URL;
const executablePath = process.env.CHROMIUM_PATH;

export default defineConfig({
  testDir: "e2e",
  forbidOnly: !!process.env.CI,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: base ?? "http://127.0.0.1:4173",
    locale: "he-IL",
    trace: "retain-on-failure",
    launchOptions: executablePath ? { executablePath, args: ["--no-sandbox", "--headless=shell"] } : {},
  },
  projects: [
    // The phone every change is checked on: Samsung Galaxy A16 (1080 x 2340 at 3x).
    {
      name: "galaxy-a16",
      use: { viewport: { width: 360, height: 780 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
    },
    { name: "desktop", use: { viewport: { width: 1280, height: 800 } } },
  ],
  webServer: base
    ? undefined
    : { command: "npm run preview -- --host 127.0.0.1", port: 4173, reuseExistingServer: !process.env.CI },
});
