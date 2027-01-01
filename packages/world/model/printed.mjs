// The poses of the figures that the press of the street of words prints: a picture of each, for printed.py.
//
//   CHROMIUM_PATH=... node packages/world/model/printed.mjs OUT && python3 packages/world/model/printed.py OUT
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { createServer } from "vite";

/** What it does, for how many steps, which way it faces, and where its hand is. */
const POSES = {
  run: ["run", 47, 1.25],
  wave: ["cheer", 12, 0.3],
  eat: ["mouth", 20, 0.7, [0.32, 1.42, 0.36]],
  drink: ["mouth", 20, 0.7, [0.32, 1.42, 0.36]],
};
const [out = "poses"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const root = new URL("..", import.meta.url).pathname;
const server = await createServer({ root, configFile: false, logLevel: "error", server: { port: 4178 } });
await server.listen();
const args = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"];
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args });
const page = await browser.newPage();
await page.goto("http://localhost:4178/model/printed.html");
await page.waitForFunction(() => window.pose);
for (const [name, pose] of Object.entries(POSES)) {
  const picture = await page.evaluate((p) => window.pose("surfer", ...p), pose);
  writeFileSync(join(out, `${name}.png`), Buffer.from(picture.split(",")[1], "base64"));
}
await browser.close();
await server.close();
