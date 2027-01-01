// What needs a browser. Before make.py, and after it:
//
//   node packages/world/model/things/page.mjs fetch food       the files of the library, and what make.py reads of them
//   node packages/world/model/things/page.mjs sheet food OUT   a picture of a whole shelf
//   node packages/world/model/things/page.mjs goods OUT        the pictures of goods.avif, for goods.py
//
// CHROMIUM_PATH is the browser, and THINGS the folder for what is on the way.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { createServer } from "vite";

const WORK = process.env.THINGS ?? "/tmp/things";
const read = (name) => JSON.parse(readFileSync(new URL(name, import.meta.url), "utf8"));
const [what, ...rest] = process.argv.slice(2);
const root = new URL("../..", import.meta.url).pathname;
const server = await createServer({
  root,
  configFile: false,
  logLevel: "error",
  server: { port: 4179, fs: { allow: [root, join(root, "../.."), WORK] } },
});
await server.listen();
const args = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"];
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args });
const open = async () => {
  const page = await browser.newPage();
  await page.goto("http://localhost:4179/model/things/page.html");
  await page.waitForFunction(() => window.sheet);
  return page;
};
const picture = async (shelf, ids, cols, size, out) => {
  const files = ["bin", "avif"].map((e) => `/assets/words/${shelf}.${e}`);
  const page = await open();
  const url = await page.evaluate((a) => window.sheet(...a), [...files, ids, cols, size]);
  writeFileSync(out, Buffer.from(url.split(",")[1], "base64"));
};
if (what === "fetch") {
  const sources = read("sources.json");
  mkdirSync(join(WORK, "glb"), { recursive: true });
  mkdirSync(join(WORK, "raw"), { recursive: true });
  const from = "https://huggingface.co/datasets/allenai/objaverse/resolve/main";
  const paths = JSON.parse(
    new TextDecoder().decode(
      await new Response(
        (await fetch(`${from}/object-paths.json.gz`)).body.pipeThrough(new DecompressionStream("gzip")),
      ).arrayBuffer(),
    ),
  );
  for (const word of read("shelves.json")[rest[0]].filter((w) => sources[w])) {
    const { id } = sources[word];
    const [glb, raw] = [join(WORK, "glb", `${id}.glb`), join(WORK, "raw", `${id}.f32`)];
    if (existsSync(raw)) continue;
    if (!existsSync(glb)) {
      const answer = await fetch(`${from}/${paths[id]}`);
      if (!answer.ok) throw new Error(`${word}: ${answer.status}`);
      writeFileSync(glb, Buffer.from(await answer.arrayBuffer()));
    }
    const page = await open();
    const points = await page.evaluate((u) => window.extract(u), `/@fs${glb}`);
    writeFileSync(raw, Buffer.from(points, "base64"));
    await page.close();
    console.log(word);
  }
} else if (what === "sheet") await picture(rest[0], read("shelves.json")[rest[0]], 5, 300, rest[1]);
else if (what === "goods") await picture("first", read("shelves.json").first.slice(0, 16), 4, 792, rest[0]);
else console.log("fetch, sheet or goods");
await browser.close();
await server.close();
