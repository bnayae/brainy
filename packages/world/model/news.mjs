// The photographs for the street's newspaper, for news.py:
//
//   CHROMIUM_PATH=... node packages/world/model/news.mjs OUT [eat-they-after,...] && python3 packages/world/model/news.py OUT
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { createServer } from "vite";

const [out = "photos", only, port = "4178"] = process.argv.slice(2);
const turns = ["spill", "plant", "eat", "open", "write", "paint", "rain"];
const all = turns.flatMap((turn) =>
  (turn === "rain" ? ["it"] : ["she", "he", "they"]).flatMap((who) =>
    ["before", "midst", "after"].map((state) => `${turn}-${who}-${state}`),
  ),
);
mkdirSync(out, { recursive: true });
const root = new URL("..", import.meta.url).pathname;
const server = await createServer({
  root,
  configFile: false,
  logLevel: "error",
  server: { port: Number(port) },
});
await server.listen();
const args = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"];
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args });
const page = await browser.newPage();
page.on("pageerror", (e) => console.log(e.message));
await page.goto(`http://localhost:${port}/model/news.html`);
await page.waitForFunction(() => window.photo);
for (const name of only?.split(",") ?? all) {
  // A name may end with how many steps later it is taken: eat-they-after+40.
  const [what, more = "0"] = name.split("+");
  const [colours, faces, marks] = await page.evaluate(
    (a) => window.photo(...a),
    [...what.split("-"), Number(more)],
  );
  writeFileSync(join(out, `${what}.png`), Buffer.from(colours, "base64"));
  writeFileSync(join(out, `${what}-faces.png`), Buffer.from(faces, "base64"));
  writeFileSync(join(out, `${what}.json`), marks);
  console.log(what);
}
await browser.close();
await server.close();
