// Films the app itself, picture after picture: node film-sea.mjs upright|sideways|desktop OUT. Time goes on only when a
// picture was taken, so the film is smooth however slow this computer is.
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";

const [size = "upright", out = "film"] = process.argv.slice(2);
const view = { upright: [360, 780, 2], sideways: [780, 360, 2], desktop: [1280, 800, 1] }[size];
const FPS = 15;
mkdirSync(out, { recursive: true });
const args = [
  "--use-gl=angle",
  "--use-angle=swiftshader",
  "--enable-unsafe-swiftshader",
  "--ignore-gpu-blocklist",
];
const browser = await chromium.launch({ args });
const context = await browser.newContext({
  viewport: { width: view[0], height: view[1] },
  deviceScaleFactor: view[2],
  isMobile: size !== "desktop",
  hasTouch: size !== "desktop",
  locale: "he-IL",
});
const page = await context.newPage();
page.on("pageerror", (e) => console.log("error:", e.message));
await page.addInitScript(() => {
  localStorage.setItem("brainy.street.level", "1");
  const native = window.requestAnimationFrame.bind(window);
  const now = performance.now.bind(performance);
  let list = [];
  let id = 1;
  let time = 0;
  const film = { hold: false };
  Object.assign(window, { film, brainySteps: 8 });
  performance.now = () => (film.hold ? time : now());
  window.requestAnimationFrame = (f) => {
    const mine = id++;
    list.push([mine, f]);
    if (!film.hold) native(() => run(now()));
    return mine;
  };
  window.cancelAnimationFrame = (i) => {
    list = list.filter(([k]) => k !== i);
  };
  const run = (t) => {
    const all = list;
    list = [];
    for (const [, f] of all) f(t);
  };
  film.stop = () => {
    time = now();
    film.hold = true;
  };
  film.go = () => {
    film.hold = false;
    native(() => run(now()));
  };
  film.step = (ms) =>
    new Promise((done) =>
      native(() => {
        time += ms;
        run(time);
        native(() => native(done));
      }),
    );
});
await page.addInitScript(() =>
  addEventListener("DOMContentLoaded", () => {
    const s = document.createElement("style");
    s.textContent =
      "*,*::before,*::after{animation:none!important;transition:none!important}.b-stick{display:grid!important}#finger{position:fixed;z-index:99;width:44px;height:44px;margin:-22px;border-radius:50%;background:rgb(255 255 255/.35);border:2px solid #fff;box-shadow:0 0 12px rgb(0 0 0/.5);pointer-events:none;display:none}";
    document.head.append(s);
  }),
);
let n = 0;
const finger = (x, y, on = true) =>
  page.evaluate(
    ([x, y, on]) => {
      let f = document.getElementById("finger");
      if (!f) {
        f = document.createElement("div");
        f.id = "finger";
        document.body.append(f);
      }
      f.style.display = on ? "block" : "none";
      f.style.left = `${x}px`;
      f.style.top = `${y}px`;
    },
    [x, y, on],
  );
async function frame(taken = true) {
  await page.evaluate((ms) => window.film.step(ms), 1000 / FPS);
  if (!taken) return;
  await page.screenshot({ path: `${out}/${String(n++).padStart(5, "0")}.jpg`, type: "jpeg", quality: 88 });
}
const wait = async (s, each) => {
  for (let i = 0; i < s * FPS; i++) {
    if (each) await each(i / FPS);
    await frame();
  }
};
const hold = () => page.evaluate(() => window.film.stop());
const free = () => page.evaluate(() => window.film.go());
const named = (name) => page.getByRole("button", { name, exact: true });
async function press(what) {
  const b = typeof what === "string" ? await named(what).boundingBox() : { ...what, width: 0, height: 0 };
  if (!b) return console.log("nothing to press:", what);
  const [x, y] = [b.x + b.width / 2, b.y + b.height / 2];
  await finger(x, y);
  await wait(0.2);
  await page.mouse.click(x, y);
  await wait(0.2);
  await finger(0, 0, false);
}
const where = () =>
  page.evaluate(() => [...document.querySelectorAll("canvas")].find((c) => c.where)?.where());
async function walk(x, z, { taken = true, near = 0.5, most = 12 } = {}) {
  const box = await page.locator(".b-stick").boundingBox();
  const [cx, cy] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  for (let i = 0; i < most * FPS; i++) {
    const at = await where();
    const [dx, dz] = [x - at.x, z - at.z];
    const far = Math.hypot(dx, dz);
    if (far < near) break;
    const a = at.ahead - Math.atan2(dx, dz);
    const much = far > 1.5 ? 40 : 18;
    await page.mouse.move(cx + Math.sin(a) * much, cy - Math.cos(a) * much);
    if (taken) await finger(cx + Math.sin(a) * much, cy - Math.cos(a) * much);
    await frame(taken);
  }
  await page.mouse.up();
  await finger(0, 0, false);
}
const canvas = (f, a) => page.evaluate(([f, a]) => document.querySelector(".ms-canvas")?.[f]?.(a), [f, a]);
const text = () =>
  page
    .locator(".ms-ask")
    .textContent()
    .catch(() => "");

// ---- The square
await page.goto("http://127.0.0.1:4173/#/place/square");
await page.getByRole("heading", { name: "כיכר המזרקה", exact: true }).waitFor({ timeout: 120_000 });
await page.locator(".b-loading").waitFor({ state: "hidden", timeout: 120_000 });
await page.waitForTimeout(15_000);
await hold();
await walk(-7, 5, { taken: false, near: 1, most: 20 });
await walk(-11.5, 1.2, { taken: false, near: 0.6 });
console.log("at", JSON.stringify(await where()));
await wait(0.6);
await walk(-15.3, -3.9, { near: 0.45 });
console.log("wall", JSON.stringify(await where()));
await wait(5);
await press("להיכנס אל ים המפלצות");
for (let i = 0; i < 7 * FPS && page.url().includes("square"); i++) await frame();
console.log("through", page.url(), n);
await free();
await page.waitForFunction(() => "down" in (document.querySelector(".ms-canvas") ?? {}), null, {
  timeout: 200_000,
});
await page
  .locator("body > .tw-canvas")
  .waitFor({ state: "detached", timeout: 60_000 })
  .catch(() => {});
await hold();

// ---- Her heads
await wait(5.5);
/** Waits until this head comes down. */
const comes = async (i, most = 9) => {
  for (let k = 0; k < most * FPS; k++) {
    const was = await canvas("down");
    await frame();
    if (was !== i && (await canvas("down")) === i) return;
  }
};
const nose = async (i) => (await canvas("heads"))[i];
// Too late: the one that is down now.
await comes(1);
await press(await nose(1));
await wait(0.4);
await press("לזרוק דג");
await wait(3);
console.log(await text());
await press("הדג");
await wait(3.5);
await press("ממשיכים");
// And now to the next one.
for (const i of [2, 0, 1]) {
  await press(await nose(i));
  await comes((i + 2) % 3);
  await press("לזרוק דג");
  await wait(2);
  console.log(i, await text());
}
await wait(3);

// ---- Past the whirlpool
await free();
await named("הגדרות").click();
await page
  .getByRole("region", { name: "הגדרות" })
  .getByRole("button", { name: /^לימוד:/ })
  .click();
await page
  .getByRole("group")
  .getByRole("button", { name: /^כריבדיס בולעת/ })
  .click();
await page.waitForTimeout(6000);
await hold();
await wait(2.5);
await press("יוצאים");
await wait(7);
console.log(await text());
const turn = async (from, to) => {
  const a = await canvas("clock", from);
  await finger(a.x, a.y);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await wait(0.2);
  const many = Math.round(Math.abs(to - from) * 90);
  for (let i = 1; i <= many; i++) {
    const p = await canvas("clock", from + ((to - from) * i) / many);
    await page.mouse.move(p.x, p.y);
    await finger(p.x, p.y);
    await frame();
  }
  await page.mouse.up();
  await finger(0, 0, false);
};
for (let i = 0; i < 20 * FPS && !(await named("לצאת קצת אחר כך").count()); i++) await frame();
await wait(1.2);
await turn(0.1, 0.56);
await wait(0.8);
await press("יוצאים");
for (let i = 0; i < 20 * FPS && !/עברנו/.test((await text()) ?? ""); i++) await frame();
await wait(3);
console.log(await text(), n);
await browser.close();
