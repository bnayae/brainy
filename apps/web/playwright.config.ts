import { defineConfig } from "@playwright/test";

const base = process.env.E2E_BASE_URL;
const executablePath = process.env.CHROMIUM_PATH;
// The street is drawn in 3D. A computer without a graphics chip, such as the one that runs CI, draws it in software.
// Mesa (lavapipe) draws the same street three to four times sooner than what comes with the browser, so it is used
// wherever it is installed (ci/browser.sh) and VK_DRIVER_FILES names it. docs/check-once.md has the numbers.
const args = [
  "--use-gl=angle",
  ...(process.env.VK_DRIVER_FILES
    ? ["--use-angle=vulkan", "--enable-features=Vulkan", "--disable-vulkan-surface"]
    : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"]),
  "--ignore-gpu-blocklist",
];

export default defineConfig({
  testDir: "e2e",
  forbidOnly: !!process.env.CI,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: base ?? "http://127.0.0.1:4173",
    locale: "he-IL",
    trace: "retain-on-failure",
    launchOptions: executablePath
      ? { executablePath, args: ["--no-sandbox", "--headless=shell", ...args] }
      : { args },
  },
  projects: [
    // The phone every change is checked on: Samsung Galaxy A16 (1080 x 2340 at 3x).
    {
      name: "galaxy-a16",
      testIgnore: ["tablet.spec.ts"],
      use: { viewport: { width: 360, height: 780 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
    },
    // Sideways, only for the games that are played in the world.
    {
      name: "galaxy-a16-sideways",
      testMatch: [
        "triangles.spec.ts",
        "areas.spec.ts",
        "shapes.spec.ts",
        "crossings.spec.ts",
        "town.spec.ts",
        "fields.spec.ts",
        "free.spec.ts",
        "characters.spec.ts",
        "menu.spec.ts",
        "mine.spec.ts",
        "about.spec.ts",
        "notes.spec.ts",
        "wishes.spec.ts",
        "forge.spec.ts",
        "rain.spec.ts",
        "sea.spec.ts",
        "sailing.spec.ts",
        "vessel.spec.ts",
        "underground.spec.ts",
        "physics.spec.ts",
        "electric.spec.ts",
        "states.spec.ts",
        "mirrors.spec.ts",
        "potions.spec.ts",
        "race.spec.ts",
        "bag.spec.ts",
        "streets.spec.ts",
        "fractions.spec.ts",
        "languages.spec.ts",
        "run.spec.ts",
      ],
      use: { viewport: { width: 780, height: 360 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
    },
    // A tablet, upright and sideways. It is wide as a computer, and played with the thumbs as a phone.
    ...(
      [
        ["tablet", 800, 1280],
        ["tablet-sideways", 1280, 800],
        ["tablet-large", 1200, 2000],
      ] as const
    ).map(([name, width, height]) => ({
      name,
      testMatch: ["tablet.spec.ts"],
      use: { viewport: { width, height }, deviceScaleFactor: 0.5, isMobile: true, hasTouch: true },
    })),
    // What it costs is measured as on a phone.
    {
      name: "desktop",
      testIgnore: ["tablet.spec.ts", "speed.spec.ts"],
      use: { viewport: { width: 1280, height: 800 } },
    },
  ],
  webServer: base
    ? undefined
    : { command: "npm run preview -- --host 127.0.0.1", port: 4173, reuseExistingServer: !process.env.CI },
});
