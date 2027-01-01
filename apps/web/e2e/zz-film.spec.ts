import { mkdirSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { pace, quick } from "./pace";
import { says, showStick, slow, told, walk, where } from "./walk";

// A film of the help in the boards. The clock of the pictures is held, so every picture is one step of 1/15 second.
const FPS = 15;
declare global {
  interface Window {
    hold(on: boolean): void;
    tickOn(ms: number): void;
  }
}
test.use({ viewport: { width: 412, height: 892 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
test.setTimeout(2_700_000);
test("film", async ({ page }) => {
  mkdirSync("shots/film", { recursive: true });
  await quick(page);
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window);
    let [on, id, now] = [false, 1e6, 0];
    const all = new Map<number, FrameRequestCallback>();
    window.requestAnimationFrame = (f) => {
      if (!on) return raf(f);
      all.set(++id, f);
      return id;
    };
    window.hold = (to) => {
      on = to;
      now = performance.now();
      if (!to) for (const f of all.values()) raf(f);
      if (!to) all.clear();
    };
    window.tickOn = (ms) => {
      now += ms;
      const list = [...all.values()];
      all.clear();
      for (const f of list) f(now);
    };
    localStorage.setItem(
      "brainy.keep.fractions-street",
      JSON.stringify({
        boards: {
          at: 0,
          run: 0,
          lately: ["boards-2-1-by-1-2", "boards-1-1-by-1-4", "boards-1-1-by-1-6", "boards-2-1-by-1-3"],
        },
      }),
    );
  });
  let n = 0;
  const frame = async () => {
    await page.evaluate((ms) => window.tickOn(ms), 1000 / FPS);
    await page.screenshot({
      path: `shots/film/${String(++n).padStart(5, "0")}.jpg`,
      type: "jpeg",
      quality: 90,
    });
  };
  const rest = async (seconds: number) => {
    for (let i = 0; i < seconds * FPS; i++) await frame();
  };
  const quarter = Math.PI / 2;
  const [x0, z0, turn] = [11.6, -23.5, -quarter];
  const at = (right: number, near: number) =>
    [
      x0 + right * Math.cos(turn) + near * Math.sin(turn),
      z0 - right * Math.sin(turn) + near * Math.cos(turn),
    ] as const;
  /** A ring where the finger goes down. */
  const taps = async (page: Page, name: string, exact = true) => {
    const b = page.getByRole("button", { name, exact }).first();
    const box = await b.boundingBox();
    if (!box) throw new Error(name);
    await page.evaluate(
      ([x = 0, y = 0]) => {
        document.querySelector("#finger")?.remove();
        const d = document.createElement("div");
        d.id = "finger";
        d.style.cssText = `position:fixed;z-index:99;left:${x - 22}px;top:${y - 22}px;width:44px;height:44px;border-radius:50%;border:2px solid #fff;background:rgb(255 255 255/.28);pointer-events:none`;
        document.body.append(d);
      },
      [box.x + box.width / 2, box.y + box.height / 2],
    );
    await rest(0.3);
    await b.click();
    await page.evaluate(() => document.querySelector("#finger")?.remove());
    await rest(0.2);
  };
  const goes = async ([x, z]: readonly [number, number], near: number) => {
    await showStick(page);
    const box = await page.locator(".b-stick").boundingBox();
    const [cx, cy] = box ? [box.x + box.width / 2, box.y + box.height / 2] : [0, 0];
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    for (let i = 0; i < 90; i++) {
      const me = await where(page);
      if (!me) break;
      const [dx, dz] = [x - me.x, z - me.z];
      const far = Math.hypot(dx, dz);
      if (far < near) break;
      const a = me.ahead - Math.atan2(dx, dz);
      const much = far > 1.6 ? 1 : 0.5;
      await page.mouse.move(cx + Math.sin(a) * much * 40, cy - Math.cos(a) * much * 40);
      await frame();
    }
    await page.mouse.up();
  };
  await page.goto("/#/place/fractions");
  await expect(page.locator(".b-loading")).toBeHidden(slow);
  for (const to of [
    [9, 2],
    [10.6, -3],
    [11.4, -11],
    [6.6, -17],
  ] as const)
    await walk(page, to, 0.6);
  await walk(page, at(0, 4.6), 0.3);
  await pace(page, 2);
  await page.evaluate(() => window.hold(true));
  await frame();
  await frame();
  n = 0;
  await goes(at(0, 3.1), 0.3);
  await rest(2.4);
  const sum = /(\d+)⁄?(\d+)? : (\d+)⁄(\d+)/.exec(await says(page));
  console.log(await says(page), sum?.slice(1));
  const offers = [-1.7, 0, 1.7];
  // One tries a number that isn't it.
  await goes(at(-1.7, 3.1), 0.25);
  await rest(0.4);
  await taps(page, "להניח קרשים");
  await rest(2.6);
  console.log(await says(page));
  // The sign calls.
  await rest(1.6);
  await taps(page, "עזרה");
  await rest(1.2);
  await taps(page, "לראות דוגמה דומה");
  for (let i = 0; i < 9; i++) {
    await rest(3);
    console.log(await says(page));
    if (await page.getByRole("button", { name: "עכשיו תורי", exact: true }).isVisible()) break;
    await taps(page, "הבא");
  }
  await taps(page, "עכשיו תורי");
  await rest(1.8);
  for (const x of offers.slice(1).reverse()) {
    await goes(at(x, 3.1), 0.25);
    await rest(0.3);
    await taps(page, "להניח קרשים");
    await rest(2.4);
    console.log(await says(page));
    if (/✓/.test(await says(page))) break;
  }
  await expect(told(page)).toContainText("✓");
  await rest(1);
});
