// node shot.mjs "out.png|width|height|query" ...   pictures of a built character. The query is explained in view/look.js.
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { build } from "esbuild";
import { chromium } from "playwright";

const here = import.meta.dirname;
const work = process.env.WORK ?? path.join(here, "work");
fs.mkdirSync(work, { recursive: true });
await build({
  entryPoints: [`${here}/view/look.js`],
  bundle: true,
  minify: true,
  outfile: `${work}/look.js`,
  logLevel: "error",
});
const server = http
  .createServer((q, r) => {
    const name = q.url.split("?")[0];
    if (name === "/") {
      r.writeHead(200, { "content-type": "text/html" });
      return r.end('<!doctype html><body style="margin:0"><script src="/look.js"></script>');
    }
    fs.readFile(path.join(work, name), (e, d) => {
      r.writeHead(e ? 404 : 200, {
        "content-type": name.endsWith("js") ? "text/javascript" : "application/octet-stream",
      });
      r.end(d);
    });
  })
  .listen(0);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: [
    "--no-sandbox",
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--ignore-gpu-blocklist",
  ],
});
for (const job of process.argv.slice(2)) {
  const [out, w, h, query] = job.split("|");
  const page = await browser.newPage({ viewport: { width: +w, height: +h } });
  page.on("pageerror", (e) => console.log(e.message));
  await page.goto(`http://localhost:${server.address().port}/?w=${w}&h=${h}&${query}`);
  await page.waitForFunction("window.ready", null, { timeout: 80000 });
  await page.screenshot({ path: out });
  await page.close();
}
await browser.close();
server.close();
