// Takes the picture of a street that is seen through the way to it, from exactly where the camera stands once one has
// arrived there from the square. After a gate, the camera or a street has changed, this runs again:
//
//   CHROMIUM_PATH=... node packages/world/model/arrivals.mjs fractions countries
//
// `mirror` is the square itself, as the mirror in it shows it: assets/ways/mirror.webp.
//
// What comes out is packages/world/assets/ways/to/NAME.webp and src/ways/arrivals.json.
//
// `view:NAME` is the street as it is seen through a gate, assets/town/views/NAME.webp, and `map:NAME` is the one from high
// up, assets/town/maps/NAME.webp. Where things stand on that one is in maps.json, and it stays as it is.
//
// `view:square@-0.9,2.5,20,0.7,2.9,0` looks from elsewhere: from where, and to where.
// VITE_LANGUAGES=he,en LANGUAGE=en takes them with the signs in English, and they stand beside the others as NAME.en.webp.
// pictures-in.py puts them in after that.
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { createServer, runnerImport } from "vite";

/** How far away the houses of a street are, about, in metres. */
const DEEP = { fractions: 16, countries: 18 };
const root = new URL("..", import.meta.url).pathname;
const language = process.env.LANGUAGE;
const plugins = [];
if (language) {
  const { module } = await runnerImport(join(root, "../../apps/web/texts.ts"));
  plugins.push(module.textsPlugin());
}
const server = await createServer({
  root,
  configFile: false,
  logLevel: "error",
  server: { port: 4177 },
  plugins,
});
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
for (const word of process.argv.slice(2)) {
  const [way, eye] = word.split("@");
  const [id, kind] = way.split(":").reverse();
  const page = await browser.newPage({ viewport: { width: 180, height: 390 } });
  page.on("pageerror", (e) => console.error(e.message));
  await page.addInitScript((l) => localStorage.setItem("brainy.language-of-app", l), language ?? "he");
  await page.goto(
    `http://localhost:4177/model/arrivals.html?place=${id === "mirror" ? "square&mirror=geometry" : id}${kind ? `&kind=${kind}` : ""}${eye ? `&eye=${eye}` : ""}`,
  );
  await page.waitForFunction(() => window.arrival, null, { timeout: 120_000 });
  const { picture, seen } = await page.evaluate(() => window.arrival());
  const png = join(mkdtempSync(join(tmpdir(), "arrival-")), `${id}.png`);
  writeFileSync(png, Buffer.from(picture.split(",")[1], "base64"));
  const file = join(
    root,
    kind ? `assets/town/${kind}s/${id}` : id === "mirror" ? "assets/ways/mirror" : `assets/ways/to/${id}`,
  );
  const as = language && existsSync(`${file}.avif`) ? "avif" : "webp";
  execFileSync("python3", [
    "-c",
    "import sys; from PIL import Image, ImageOps as O; p = Image.open(sys.argv[1]).convert('RGB'); p = O.scale(p, .5) if sys.argv[4] else p; (O.mirror(p) if sys.argv[3] == 'mirror' else p).save(sys.argv[2], quality=76, method=6)",
    png,
    `${file}${language ? `.${language}` : ""}.${as}`,
    id,
    kind ?? "",
  ]);
  if (id === "mirror" || kind || language) {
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
