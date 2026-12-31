// Paints the coat of the cow into one picture: bake.js runs in a browser, in the folder with low.json and low.bin.
// CHROMIUM_PATH=... node bake.mjs [size]
import { readFileSync, writeFileSync } from "node:fs";
import http from "node:http";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const size = Number(process.argv[2] ?? 4096);
const here = dirname(fileURLToPath(import.meta.url));
const three = join(here, "../../../../node_modules/three/build");
const files = {
  "/": () => '<body><script type="module" src="/bake.js"></script>',
  "/bake.js": () => readFileSync(join(here, "bake.js")),
  "/three.module.js": () => readFileSync(join(three, "three.module.js")),
  "/three.core.js": () => readFileSync(join(three, "three.core.js")),
  "/low.json": () => readFileSync("low.json"),
  "/low.bin": () => readFileSync("low.bin"),
};
const server = http.createServer((q, r) => {
  const { pathname } = new URL(q.url, "http://here");
  const file = files[pathname];
  if (!file) return r.writeHead(404).end();
  r.setHeader(
    "content-type",
    pathname.endsWith(".js") ? "text/javascript" : pathname === "/" ? "text/html" : "",
  );
  r.end(file());
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: [
    "--no-sandbox",
    "--headless=shell",
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--ignore-gpu-blocklist",
  ],
});
const page = await browser.newPage();
page.on("pageerror", (e) => console.log("ERROR", e.message));
await page.goto(`http://127.0.0.1:${server.address().port}/?s=${size}`);
await page.waitForFunction(() => globalThis.ready);
// The colour, and then how much each point shines.
for (const which of [0, 1]) {
  const picture = await page.evaluate((w) => globalThis.make(w), which);
  writeFileSync(`bake${which}.png`, Buffer.from(picture.split(",")[1], "base64"));
}
await browser.close();
server.close();
