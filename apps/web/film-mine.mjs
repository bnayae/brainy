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
const FORGE = { asks: { found: 0 }, stone: { found: 0 }, fire: { found: 1 }, tin: { found: 2 } };
await page.addInitScript(
  (saved) => {
    localStorage.setItem("brainy.street.detail", "2");
    // As sharp as on a phone, for this computer has no graphics chip.
    localStorage.setItem("brainy.street.hold", "3");
    for (const [name, value] of Object.entries(saved)) localStorage.setItem(name, JSON.stringify(value));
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
        // One for all of it: who goes from the forge to the mine makes another one there.
        if (heard) return heard;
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
  {
    "brainy.kept.mine": {
      round: part === "below" ? "crews" : round,
      seed,
      level: 0,
      tried: [],
      first: { moved: true },
    },
    // The way in, through the forge: what was found out there, and what is carried.
    ...(FORGE[part] && { "brainy.keep.bronze-forge": { made: 1, found: FORGE[part].found } }),
    "brainy.keep.carried": { malachite: part === "fire" ? "here" : part === "below" ? "asked" : undefined },
  },
);
let n = 0;
async function frame() {
  await page.evaluate((ms) => window.film.step(ms), 1000 / FPS);
  await page.screenshot({ path: `${out}/${String(n++).padStart(5, "0")}.jpg`, type: "jpeg", quality: 92 });
}
const wait = async (s) => {
  for (let i = 0; i < s * FPS; i++) await frame();
};
const named = (name) => page.getByRole("button", typeof name === "string" ? { name, exact: true } : { name });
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
const title = () => page.locator(".mi-ask h2, .bf-ask h2").first().textContent();
/** Until the words over the picture are others, and then as long as one reads them. */
async function until(seconds = 20, reads = 2.4) {
  const was = await title();
  for (let i = 0; i < seconds * FPS && (await title()) === was; i++) await frame();
  await wait(reads);
}
/** The circles, from right to left. */
const air = (i) => walk(0.28 + (1 - i) * 1.08, 1.35);
const song = (i) => walk((1 - i) * 1.08, 1.15);
/** The circles of a question in the forge, one after another, until it is right. */
async function guesses(many, filmed = true) {
  const step = filmed ? frame : () => page.waitForTimeout(200);
  const right = page.locator(".bf-ask[data-told=right]");
  for (let i = 0; i < many && !(await right.count()); i++) {
    const p = await page.evaluate((i) => {
      const canvas = [...document.querySelectorAll("canvas")].find((c) => c.picks);
      const box = canvas.getBoundingClientRect();
      const p = canvas.picks()[i];
      return p && { x: box.x + p.x, y: box.y + p.y };
    }, i);
    if (!p) continue;
    if (filmed) await finger(p.x, p.y, true);
    for (let j = 0; j < 8 && filmed; j++) await frame();
    await page.mouse.click(p.x, p.y);
    await finger(0, 0, false);
    const it = page.getByRole("button", { name: /^לבחור: / });
    for (let j = 0; j < 6 * FPS && !(await it.count()); j++) await step();
    if (filmed) await press(/^לבחור: /);
    else await it.evaluate((e) => e.click());
    for (let j = 0; j < (filmed ? 3.4 * FPS : 8); j++) await step();
  }
}
const PARTS = {
  asks: async () => { await wait(4.2); await press("הכד"); await wait(5); await press("חזרה לשאלה"); await wait(1.6); await guesses(3); await wait(0.8); },
  stone: async () => { await press("להסתכל מקרוב"); await wait(5.5); await press("למה ירוק?"); await wait(5); await press("להמשיך אל הפתח"); await wait(7); await press("לרדת אל המכרה"); await wait(2.6); },
  below: async () => { await wait(1.6); await air(1); await press("4"); await until(16, 5); await press("לנפחייה עם האבנים"); await wait(1.4); },
  fire: async () => { await wait(4); await press("להכניס את האבנים לאש"); await wait(1); await until(14, 3); },
  tin: async () => { await wait(3.4); await press("האבן"); await wait(4); await press("חזרה לשאלה"); await wait(1.2); await guesses(2); await wait(3.5); },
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
await page.goto(`http://127.0.0.1:4173/#/game/${FORGE[part] ? "bronze-forge" : "mine"}`);
await page.locator(".b-loading").waitFor({ state: "hidden" });
// Those who dig come a moment later, and the camera comes to rest.
await page.waitForTimeout(FORGE[part] ? 8_000 : 25_000);
if (FORGE[part]) {
  // Pressed from inside: so slow a picture never stands still long enough for a real press.
  const does = async (what) => {
    await what.waitFor({ state: "attached" });
    await what.evaluate((e) => e.click());
    await page.waitForTimeout(3_000);
  };
  await does(named("הגדרות"));
  const menu = page.getByRole("region", { name: "הגדרות" });
  await does(menu.getByRole("button", { name: /^לימוד:/ }));
  await does(menu.getByRole("group").getByRole("button", { name: /^בונים את הענק/ }));
  await page.waitForTimeout(12_000);
  // What comes before it was filmed already.
  if (part === "stone") await guesses(3, false);
  await page.waitForTimeout(8_000);
}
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
