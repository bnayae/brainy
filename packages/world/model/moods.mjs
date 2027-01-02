// Each character in five moods, for the circles of the talk in the street of words. Run it again after a character is
// added or changed. Needs python3 with Pillow.
//
//   CHROMIUM_PATH=... node packages/world/model/moods.mjs [character ...]
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { createServer } from "vite";

const root = new URL("..", import.meta.url).pathname;
const work = mkdtempSync(join(tmpdir(), "moods-"));
const server = await createServer({ root, configFile: false, logLevel: "error", server: { port: 4179 } });
await server.listen();
const args = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"];
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args });
const page = await browser.newPage();
page.on("pageerror", (e) => console.error(e.message));
await page.goto("http://localhost:4179/model/moods.html");
await page.waitForFunction(() => window.moods);
const all = process.argv.length > 2 ? process.argv.slice(2) : await page.evaluate(() => window.everyone);
for (const id of all) {
  const picture = await page.evaluate((who) => window.moods(who), id);
  const from = join(work, `${id}.png`);
  writeFileSync(from, Buffer.from(picture.split(",")[1], "base64"));
  const save =
    "import sys; from PIL import Image; Image.open(sys.argv[1]).save(sys.argv[2], quality=58, speed=2)";
  execFileSync("python3", ["-c", save, from, join(root, `assets/words/talk-${id}.avif`)]);
  console.log(id, from);
}
await browser.close();
await server.close();
