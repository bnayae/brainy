import { mkdirSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { showStick, slow, where } from "./walk";

// A short film of the English app for an owner. The clock of the page stands still between two pictures, so that it runs
// smoothly also where a picture takes a second to draw. Only when FILM says which scene (docs/languages.md).
const scene = process.env.FILM;
test.skip(!scene, "nobody asked for a film");
test.use({
  deviceScaleFactor: 2,
  locale: "en-US",
  timezoneId: scene === "opens" ? "Asia/Jerusalem" : "America/New_York",
});
test.setTimeout(3_000_000);

const STEP = 50;
let frames = 0;
const film = async (page: Page, many: number, each?: (i: number) => Promise<unknown>) => {
  for (let i = 0; i < many; i++) {
    await each?.(i);
    await page.clock.runFor(STEP);
    await page.screenshot({
      path: `film/${scene}/${String(frames++).padStart(4, "0")}.jpg`,
      type: "jpeg",
      quality: 88,
    });
  }
};
const begins = async (page: Page, address: string) => {
  mkdirSync(`film/${scene}`, { recursive: true });
  await page.clock.install();
  await page.goto(address);
  await expect(page.locator(".b-loading")).toBeHidden(slow);
  await page.waitForTimeout(2500);
  // The clock of the page runs on while we ask for it, more so on a slow machine.
  for (let ahead = 5_000; ; ahead *= 2)
    try {
      await page.clock.pauseAt((await page.evaluate(() => Date.now())) + ahead);
      break;
    } catch (e) {
      if (ahead > 60_000) throw e;
    }
};
/** Walks with the stick, one picture after the other. */
const goes = async (page: Page, [x, z]: readonly [number, number], near = 0.35, most = 160) => {
  await showStick(page);
  const box = await page.locator(".b-stick").boundingBox();
  if (!box) throw new Error("there is no stick");
  const [cx, cy] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  for (let i = 0; i < most; i++) {
    const at = await where(page);
    if (!at || Math.hypot(x - at.x, z - at.z) < near) break;
    const a = at.ahead - Math.atan2(x - at.x, z - at.z);
    await page.mouse.move(cx + Math.sin(a) * 40, cy - Math.cos(a) * 40);
    await film(page, 1);
  }
  await page.mouse.up();
  await film(page, 10);
};
const press = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name }).first().dispatchEvent("click");

const scenes: Record<string, (page: Page) => Promise<unknown>> = {
  opens: async (page) => {
    await begins(page, "/");
    await film(page, 50);
    await press(page, "English");
    await film(page, 12);
    await goes(page, [0, 8.9]);
    await film(page, 50);
  },
  menu: async (page) => {
    await begins(page, "/");
    await press(page, "Settings");
    await film(page, 44);
    await press(page, /^Language:/);
    await film(page, 36);
  },
  map: async (page) => {
    await begins(page, "/");
    await press(page, "Map");
    await film(page, 60);
  },
  times: async (page) => {
    await begins(page, "/#/place/times");
    await film(page, 24);
    await goes(page, [-0.6, -3.4]);
    await film(page, 40);
  },
  fractions: async (page) => {
    await begins(page, "/#/place/fractions");
    await film(page, 20);
    await goes(page, [14.2, 9.45]);
    await film(page, 40);
  },
  chemistry: async (page) => {
    await begins(page, "/#/place/chemistry");
    await film(page, 40);
    await goes(page, [-6.6, 22.75]);
    await film(page, 40);
  },
  biology: async (page) => {
    await begins(page, "/#/place/biology");
    await film(page, 20);
    await goes(page, [-1.6, 11.3]);
    await film(page, 44);
  },
  countries: async (page) => {
    await begins(page, "/#/place/countries");
    await film(page, 40);
    await goes(page, [0, 14]);
    await film(page, 34);
  },
  harbour: async (page) => {
    await begins(page, "/#/place/harbour");
    await film(page, 20);
    await goes(page, [0, 17]);
    await film(page, 40);
  },
  geometry: async (page) => {
    await begins(page, "/#/place/geometry");
    await film(page, 20);
    await goes(page, [0, 6.1]);
    await film(page, 40);
  },
  body: async (page) => {
    await begins(page, "/#/place/body");
    await film(page, 20);
    await goes(page, [0, -4.6]);
    await film(page, 40);
  },
  forge: async (page) => {
    await begins(page, "/#/game/bronze-forge");
    await film(page, 70);
  },
  rain: async (page) => {
    await begins(page, "/#/game/rain-cycle");
    await film(page, 70);
  },
  sailing: async (page) => {
    await begins(page, "/#/game/wind-sailing");
    await film(page, 70);
  },
};
test("a scene of the film", async ({ page }) => {
  await scenes[scene ?? ""]?.(page);
  expect(frames).toBeGreaterThan(20);
});
