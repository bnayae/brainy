// Films the mine as it is in a browser, picture after picture: node film-mine.mjs PART OUT. Time goes on only when a picture
// was taken, so the film is smooth however slow this computer is, and what one hears is worked out at the end.
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const [part = "feather", out = "film"] = process.argv.slice(2);
const FPS = 30;
mkdirSync(out, { recursive: true });
const args = [
  "--use-gl=angle",
  "--use-angle=swiftshader",
  "--enable-unsafe-swiftshader",
  "--ignore-gpu-blocklist",
];
const browser = await chromium.launch({ args });
const context = await browser.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: "he-IL" }); // biome-ignore format: in a line
const page = await context.newPage();
page.setDefaultTimeout(240_000);
page.on("pageerror", (e) => console.log("error:", e.message));
page.on("console", (m) => m.type() === "error" && console.log("console:", m.text()));
const seed = part.endsWith("-other") ? 19 : 775;
const round = part.replace("-other", "");
await page.addInitScript(
  (saved) => {
    localStorage.setItem("brainy.street.detail", "2");
    // As sharp as on a phone, for this computer has no graphics chip.
    localStorage.setItem("brainy.street.hold", "3");
    localStorage.setItem("brainy.kept.mine", saved);
    const native = window.requestAnimationFrame.bind(window);
    const now = performance.now.bind(performance);
    const later = window.setTimeout.bind(window);
    const never = window.clearTimeout.bind(window);
    let list = [];
    let waits = [];
    let id = 1e6;
    let time = 0;
    let began = 0;
    const film = { hold: false };
    Object.assign(window, { film, brainySteps: 8 });
    performance.now = () => (film.hold ? time : now());
    window.setTimeout = (f, ms = 0, ...a) => {
      if (!film.hold || typeof f !== "function") return later(f, ms, ...a);
      const mine = id++;
      waits.push([mine, time + ms, () => f(...a)]);
      return mine;
    };
    window.clearTimeout = (i) => {
      waits = waits.filter(([k]) => k !== i);
      never(i);
    };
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
      began = time;
      film.hold = true;
    };
    film.step = (ms) =>
      new Promise((done) =>
        native(() => {
          time += ms;
          const due = waits.filter(([, at]) => at <= time);
          waits = waits.filter(([, at]) => at > time);
          for (const [, , f] of due) f();
          later(() => {
            run(time);
            native(() => native(done));
          }, 0);
        }),
      );
    // What is heard is written down in the time of the film, and worked out when it is over.
    const Off = window.OfflineAudioContext;
    let heard = null;
    window.AudioContext = class {
      constructor() {
        heard = new Off(2, 48000 * 60, 48000);
        Object.defineProperty(heard, "currentTime", { get: () => (film.hold ? (time - began) / 1000 : 0) });
        Object.defineProperty(heard, "state", { get: () => "running" });
        heard.resume = heard.suspend = heard.close = async () => {};
        return heard;
      }
    };
    film.sound = async (seconds) => {
      if (!heard) return null;
      const b = await heard.startRendering();
      const n = Math.round(seconds * 48000);
      const data = new Int16Array(n * 2);
      const [l, r] = [b.getChannelData(0), b.getChannelData(1)];
      for (let i = 0; i < n; i++) {
        data[i * 2] = Math.max(-1, Math.min(1, l[i] ?? 0)) * 32000;
        data[i * 2 + 1] = Math.max(-1, Math.min(1, r[i] ?? 0)) * 32000;
      }
      const bytes = new Uint8Array(data.buffer);
      let s = "";
      for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
      return btoa(s);
    };
  },
  JSON.stringify({ round, seed, level: 0, tried: [], first: { moved: true } }),
);
let n = 0;
async function frame() {
  await page.evaluate((ms) => window.film.step(ms), 1000 / FPS);
  await page.screenshot({ path: `${out}/${String(n++).padStart(5, "0")}.jpg`, type: "jpeg", quality: 92 });
}
const wait = async (s) => {
  for (let i = 0; i < s * FPS; i++) await frame();
};
const named = (name) => page.getByRole("button", { name, exact: true });
const finger = (x, y, on) =>
  page.evaluate(
    ([x, y, on]) => {
      let f = document.getElementById("finger");
      if (!f) {
        f = document.createElement("div");
        f.id = "finger";
        f.style.cssText =
          "position:fixed;z-index:99;width:44px;height:44px;margin:-22px;border-radius:50%;background:rgb(255 255 255/.22);box-shadow:0 0 14px rgb(0 0 0/.35);pointer-events:none";
        document.body.append(f);
      }
      f.style.display = on ? "block" : "none";
      f.style.left = `${x}px`;
      f.style.top = `${y}px`;
    },
    [x, y, on],
  );
async function press(name) {
  for (let i = 0; i < 4 * FPS && !(await named(name).count()); i++) await frame();
  const b = await named(name).first().boundingBox();
  if (!b) throw new Error(`nothing to press: ${name}`);
  const [x, y] = [b.x + b.width / 2, b.y + b.height / 2];
  await finger(x, y, true);
  await wait(0.25);
  await page.mouse.click(x, y);
  await wait(0.15);
  await finger(0, 0, false);
}
const where = () =>
  page.evaluate(() => [...document.querySelectorAll("canvas")].find((c) => c.where)?.where());
async function walk(x, z) {
  const box = await page.locator(".b-stick").boundingBox();
  const [cx, cy] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  for (let i = 0; i < 9 * FPS; i++) {
    const at = await where();
    const [dx, dz] = [x - at.x, z - at.z];
    const far = Math.hypot(dx, dz);
    if (far < 0.16) break;
    const a = at.ahead - Math.atan2(dx, dz);
    const much = far > 1.1 ? 1 : 0.42;
    await page.mouse.move(cx + Math.sin(a) * much * 40, cy - Math.cos(a) * much * 40);
    await finger(cx + Math.sin(a) * much * 40, cy - Math.cos(a) * much * 40, true);
    await frame();
  }
  await page.mouse.up();
  await finger(0, 0, false);
}
const title = () => page.locator(".mi-ask h2").textContent();
/** Until the words over the picture are others, and then as long as one reads them. */
async function until(seconds = 20, reads = 2.4) {
  const was = await title();
  for (let i = 0; i < seconds * FPS && (await title()) === was; i++) await frame();
  await wait(reads);
}
/** The circles, from right to left. */
const air = (i) => walk(0.28 + (1 - i) * 1.08, 1.35);
const song = (i) => walk((1 - i) * 1.08, 1.15);
const PARTS = {
  feather: async () => { await wait(3.4); await press("הלאה"); await wait(1.6); await air(1); await press("נוצה"); await until(14); },
  enters: async () => { await wait(1.8); await press("להבה"); await wait(2.6); await press("להבה"); await air(0); await press("הקרוב"); await until(14, 3); },
  turns: async () => { await wait(1.8); await air(2); await press("לקצרה"); await until(14, 2.6); },
  door: async () => { await wait(1.8); await air(0); await press("הדלת"); await until(18, 2.6); },
  crews: async () => { await wait(1.8); await air(1); await press("4"); await until(16, 4.5); },
  "crews-other": async () => { await wait(1.8); await air(0); await press("3"); await until(16, 4.5); },
  moved: async () => { await wait(1.8); await air(1); await press("תתהפך"); await until(16, 2.6); },
  down: async () => { await wait(1.2); await walk(4.5, 2.2); await press("יורדים"); await until(20, 2.2); },
  cage: async () => { await wait(2.6); await press("הלאה"); await wait(1.2); await walk(0, 0.55); await press("הכלוב"); await until(16, 2); },
  listen: async () => { await wait(1.4); await walk(1.1, -2.6); await walk(-3.16, -4.5); await press("●"); await wait(7.2); await walk(0, -4.5); await press("●●"); await until(16, 2.4); },
  half: async () => { await wait(1.8); await song(2); await press("2"); await until(18, 9); },
  tired: async () => { await wait(3.4); await song(2); await press("להתרחק"); await until(28, 2.6); },
  first: async () => { await wait(1.8); await song(2); await press("נושמת מהר"); await until(14, 2.4); },
  wash: async () => { await wait(2); await song(1); await press("● ו-●●"); await until(24, 4.2); },
}; // biome-ignore format: a list
const plays = PARTS[part];
await page.goto("http://127.0.0.1:4173/#/game/mine");
await page.locator(".b-loading").waitFor({ state: "hidden" });
// Those who dig come a moment later, and the camera comes to rest.
await page.waitForTimeout(25_000);
await page.evaluate(() => window.film.stop());
const t0 = Date.now();
try {
  await plays();
} catch (e) {
  console.log("stopped:", e.message);
}
console.log(
  part,
  n,
  "pictures",
  ((Date.now() - t0) / n / 1000).toFixed(2),
  "s each; the end:",
  await title(),
);
const sound = await page
  .evaluate((s) => window.film.sound(s), n / FPS)
  .catch((e) => console.log("sound:", e.message));
if (sound) writeFileSync(`${out}/sound.raw`, Buffer.from(sound, "base64"));
await browser.close();
