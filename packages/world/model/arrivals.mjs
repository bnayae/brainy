// Takes the picture of a street that is seen through the way to it, from exactly where the camera stands once one has
// arrived there from the square. After a gate, the camera or a street has changed, this runs again:
//
//   CHROMIUM_PATH=... node packages/world/model/arrivals.mjs fractions countries
//
// `mirror` is the square itself, as the mirror in it shows it: assets/ways/mirror.webp.
//
// What comes out is packages/world/assets/ways/to/NAME.webp and src/ways/arrivals.json.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { createServer } from "vite";

/** How far away the houses of a street are, about, in metres. */
const DEEP = { fractions: 16, countries: 18 };
const root = new URL("..", import.meta.url).pathname;
const server = await createServer({ root, configFile: false, logLevel: "error", server: { port: 4177 } });
await server.listen();
const args = [
  "--use-gl=angle",
  "--use-angle=swiftshader",
  "--enable-unsafe-swiftshader",
  "--ignore-gpu-blocklist",
];
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args });
const list = join(root, "src/ways/arrivals.json");
const all = JSON.parse(readFileSync(list, "utf8"));
const round = (v) => Math.round(v * 1e4) / 1e4;
for (const id of process.argv.slice(2)) {
  const page = await browser.newPage({ viewport: { width: 180, height: 390 } });
  page.on("pageerror", (e) => console.error(e.message));
  await page.goto(
    `http://localhost:4177/model/arrivals.html?place=${id === "mirror" ? "square&mirror=geometry" : id}`,
  );
  await page.waitForFunction(() => window.arrival, null, { timeout: 120_000 });
  const { picture, seen } = await page.evaluate(() => window.arrival());
  const png = join(mkdtempSync(join(tmpdir(), "arrival-")), `${id}.png`);
  writeFileSync(png, Buffer.from(picture.split(",")[1], "base64"));
  execFileSync("python3", [
    "-c",
    "import sys; from PIL import Image, ImageOps as O; p = Image.open(sys.argv[1]).convert('RGB'); (O.mirror(p) if sys.argv[3] == 'mirror' else p).save(sys.argv[2], quality=76, method=6)",
    png,
    join(root, id === "mirror" ? "assets/ways/mirror.webp" : `assets/ways/to/${id}.webp`),
    id,
  ]);
  if (id === "mirror") {
    await page.close();
    continue;
  }
  all[id] = {
    ...Object.fromEntries(Object.entries(seen).map(([k, v]) => [k, round(v)])),
    deep: DEEP[id] ?? 16,
  };
  console.log(id, JSON.stringify(all[id]));
  await page.close();
}
writeFileSync(list, `${JSON.stringify(Object.fromEntries(Object.entries(all).sort()), null, 2)}\n`);
await browser.close();
await server.close();
