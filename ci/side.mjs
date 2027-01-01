// Opening time of two builds on one machine, taken in turns: node side.mjs <dirA> <dirB> <rounds>
import { createRequire } from "node:module"; import http from "node:http"; import { readFileSync, existsSync } from "node:fs"; import { extname, join } from "node:path"; import { gzipSync } from "node:zlib";
const { chromium } = createRequire(process.cwd() + "/package.json")("@playwright/test");
const T = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".webp": "image/webp", ".svg": "image/svg+xml", ".json": "application/json", ".woff2": "font/woff2", ".mp3": "audio/mpeg" };
const [, , a, b, n] = process.argv;
const serve = (dir, port) => http.createServer((q, r) => { const p = join(dir, q.url.split("?")[0] === "/" ? "index.html" : q.url.split("?")[0]); if (!existsSync(p)) return r.writeHead(404).end(); const t = T[extname(p)] ?? "application/octet-stream"; let d = readFileSync(p); const h = { "content-type": t }; if (/html|javascript|css|json/.test(t)) { d = gzipSync(d); h["content-encoding"] = "gzip"; } h["content-length"] = d.length; r.writeHead(200, h).end(d); }).listen(port);
const S = [serve(a, 5001), serve(b, 5002)];
const args = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"];
const out = [[], []];
for (let i = 0; i < n * 2; i++) {
  const k = i % 2, br = await chromium.launch({ args });
  const page = await br.newPage({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: "he-IL" });
  const c = await page.context().newCDPSession(page); await c.send("Network.enable");
  await c.send("Network.emulateNetworkConditions", { offline: false, latency: 100, downloadThroughput: 9e6 / 8, uploadThroughput: 3e6 / 8 }); await c.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  const t = Date.now(); await page.goto(`http://127.0.0.1:${5001 + k}/`);
  await page.locator(".b-loading").waitFor({ timeout: 60000 }); await page.locator(".b-loading").waitFor({ state: "hidden", timeout: 60000 });
  out[k].push((Date.now() - t) / 1000); await br.close();
}
for (const k of [0, 1]) { const s = [...out[k]].sort((x, y) => x - y); console.log([a, b][k], out[k].map((x) => x.toFixed(1)).join(" "), "middle", s[s.length >> 1].toFixed(2)); }
S.forEach((s) => s.close()); process.exit(0);
