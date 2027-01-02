import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { help } from "./menu";
import { walk } from "./walk";

const slow = { timeout: 90_000 };
const shot = (page: Page, name: string) =>
  page.screenshot({ path: `shots/${test.info().project.name}-sea-${name}.png` });
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });
const says = (page: Page, title: string | RegExp) =>
  expect(page.locator(".ms-ask h2")).toHaveText(title, { timeout: 180_000 });
/** What the sea tells a test (packages/world/src/sea/sea.ts). */
type Shown = HTMLCanvasElement & {
  down(): number;
  heads(): ({ x: number; y: number } | null)[];
  moored(): { x: number; y: number } | null;
  clock(k: number): { x: number; y: number } | null;
  boat(): { x: number; z: number; hand: boolean; led: boolean };
};

/** As it is written in the pack. What is made up in a visit would be another order each time. */
const pack = new URL("../../../games/monster-sea/src/packs/strait.json", import.meta.url);
const made = (JSON.parse(readFileSync(pack, "utf8")) as { items: unknown[] }).items;
const waits = (page: Page, round = "three-heads") =>
  page.addInitScript(
    ([key, value]) => localStorage.setItem(key ?? "", value ?? ""),
    ["brainy.kept.monster-sea", JSON.stringify({ round, fed: [], made })],
  );

/** Nothing runs off the screen or lies on something else, and what is pressed is big enough for a small finger. */
async function fits(page: Page) {
  const wrong = await page.evaluate(() => {
    const out: string[] = [];
    const seen =
      "header .b-button, .ms-ask, .ms-points > div, .ms-link, .ms-helm, .ms-nudge, .b-next, .b-stick, .b-door, .b-way-sign, .b-frame .b-action";
    const sheet = document.querySelector(".ms-sheet");
    const all = [...document.querySelectorAll(seen)]
      .filter((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
      .map((e) => [e, e.getBoundingClientRect()] as const)
      .filter(([, b]) => b.width > 0);
    const name = (e: Element) => e.className.toString() || e.textContent || e.tagName;
    for (const [i, [x, a]] of all.entries()) {
      if (a.left < 0 || a.right > innerWidth + 0.5 || a.top < 0 || a.bottom > innerHeight + 0.5)
        out.push(`${name(x)} is cut: ${[a.left, a.top, a.right, a.bottom].map(Math.round)}`);
      if (sheet) continue;
      for (const [y, b] of all.slice(i + 1))
        if (
          a.left < b.right - 1 &&
          b.left < a.right - 1 &&
          a.top < b.bottom - 1 &&
          b.top < a.bottom - 1 &&
          !x.contains(y) &&
          !y.contains(x)
        )
          out.push(`${name(x)} on ${name(y)}`);
    }
    for (const e of document.querySelectorAll("button")) {
      const b = e.getBoundingClientRect();
      if (b.width && Math.min(b.width, b.height) < 47.9 && e.checkVisibility({ visibilityProperty: true }))
        out.push(`${e.getAttribute("aria-label") ?? e.textContent} is small`);
    }
    return out;
  });
  expect(wrong).toEqual([]);
}
const ready = async (page: Page) => {
  await expect(page.locator(".b-loading")).toBeHidden(slow);
  await expect
    .poll(() => page.evaluate(() => "down" in (document.querySelector(".ms-canvas") ?? {})), slow)
    .toBe(true);
};
/**
 * Looks until a head comes down after another one, and throws at once to the one that comes next. Looking and pressing
 * are one step inside the page, because few pictures come in a second here.
 */
async function feed(page: Page, order: readonly number[], names: readonly string[]) {
  await page.evaluate(
    ([order, names]) =>
      new Promise<void>((done) => {
        const canvas = document.querySelector<Shown>(".ms-canvas");
        const left = new Set(order);
        const title = () => document.querySelector(".ms-ask h2")?.textContent;
        const task = title();
        let [was, before] = [-1, -1];
        const press = (code: string) => dispatchEvent(new KeyboardEvent("keydown", { code }));
        const marked = () => document.querySelector(".ms-heard")?.textContent;
        // Whom one wants to mark, and whether the fish goes as soon as that is so. The one after is marked ahead of its
        // turn, and no press comes before the last one was seen: here a picture can take most of a second.
        let [want, fire, tries, waits] = [-1, false, 0, 0];
        let from: string | null | undefined;
        const aims = (head: number, now: boolean) => {
          [want, fire, tries, waits, from] = [head, now, 7, 0, undefined];
        };
        const aim = () => {
          // A fish of the last time may have landed meanwhile, and then nobody comes down any more.
          if (!left.size || !canvas?.isConnected || title() !== task) return done();
          setTimeout(aim, 30);
          if (want < 0) return;
          const at = marked();
          if (at === names[want]) {
            if (!fire) return;
            document.querySelector<HTMLButtonElement>(".b-action")?.click();
            left.delete(want);
            aims(order[(order.lastIndexOf(want) + 1) % order.length] as number, false);
          } else if (at !== from || ++waits > 60) {
            if (tries--) press("KeyE");
            // It has eaten already.
            else if (fire) left.delete(want);
            if (tries < 0) want = -1;
            [from, waits] = [at, 0];
          }
        };
        const look = () => {
          if (!left.size || !canvas?.isConnected) return;
          requestAnimationFrame(look);
          const now = canvas.down();
          if (now === was || now < 0) return;
          [before, was] = [was, now];
          const at = order.findIndex((h, k) => h === now && order.at(k - 1) === before);
          const next = order[(at + 1) % order.length] as number;
          if (at >= 0 && left.has(next)) aims(next, true);
        };
        aim();
        look();
      }),
    [order, names] as const,
  );
}
const names = ["הראש הנמוך", "הראש הגדול", "הראש הרחוק", "הראש השמאלי", "הראש הגבוה", "הראש העליון"];

test.describe("in the sea of monsters", () => {
  test.setTimeout(900_000);
  test.use({ actionTimeout: 90_000 });
  // CI draws without a graphics chip, so it is drawn light.
  test.beforeEach(({ page }) =>
    page.addInitScript(() => {
      localStorage.setItem("brainy.street.detail", "0");
      Object.assign(window, { brainySteps: 3 });
    }),
  );

  test("the heads are fed by their order, and a point at the side stops the sea", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await waits(page);
    await page.goto("/#/game/monster-sea");
    await ready(page);
    await says(page, "סקילה רעבה");
    await page.waitForTimeout(3000);
    await fits(page);
    await shot(page, "1-heads");
    await button(page, "הסדר").click();
    await expect(page.getByText(/חוזר על עצמו/)).toBeVisible();
    await page.waitForTimeout(600);
    await fits(page);
    await shot(page, "2-point");
    await button(page, "ממשיכים").click();
    // A finger marks a head.
    const nose = await page.evaluate(() => document.querySelector<Shown>(".ms-canvas")?.heads()[1]);
    await page.mouse.click(nose?.x ?? 0, nose?.y ?? 0);
    await button(page, "לזרוק דג").click();
    await page.waitForTimeout(1200);
    await shot(page, "3-fish");
    await expect(async () => {
      await feed(page, [0, 1, 2], names);
      await expect(page.locator(".ms-ask h2")).toHaveText("שלושה ראשים שבעים", { timeout: 60_000 });
    }).toPass({ timeout: 400_000 });
    await fits(page);
    await shot(page, "4-fed");
    await button(page, "הלאה").click();
    await says(page, "הסדר השתנה");
    expect(errors).toEqual([]);
  });

  test("past the whirlpool: a guess, and then the clock that a finger turns", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await waits(page, "first-way");
    await page.goto("/#/game/monster-sea");
    await ready(page);
    await says(page, /^כריבדיס/);
    await page.waitForTimeout(2500);
    await fits(page);
    await shot(page, "5-whirlpool");
    await button(page, "יוצאים").click();
    await expect(page.getByText(/התחילה לבלוע/)).toBeVisible({ timeout: 180_000 });
    await shot(page, "6-taken");
    await expect(button(page, "לצאת קצת אחר כך")).toBeVisible({ timeout: 180_000 });
    await page.waitForTimeout(1500);
    await fits(page);
    await shot(page, "7-clock");
    // Round with a finger, a part of it, and the rest with the small button.
    const at = (k: number) =>
      page.evaluate((k) => document.querySelector<Shown>(".ms-canvas")?.clock(k) ?? { x: 0, y: 0 }, k);
    const from = await at(0.02);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    for (const k of [0.06, 0.1, 0.14, 0.18, 0.22]) {
      const to = await at(k);
      await page.mouse.move(to.x, to.y);
    }
    await page.mouse.up();
    await shot(page, "8-turned");
    await expect(async () => {
      if (await page.getByRole("heading", { name: /^עברנו/ }).count()) return;
      const later = button(page, "לצאת קצת אחר כך");
      await expect(later).toBeVisible({ timeout: 100_000 });
      for (let i = 0; i < 4; i++) await later.click();
      await button(page, "יוצאים").click();
      await expect(page.getByRole("heading", { name: /^עברנו/ })).toBeVisible({ timeout: 60_000 });
    }).toPass({ timeout: 600_000 });
    await fits(page);
    await shot(page, "9-passed");
    expect(errors).toEqual([]);
  });

  test("whoever takes the helm sails, and the wheel gives it back; help and the map are there meanwhile", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/#/game/monster-sea");
    await ready(page);
    await page.evaluate(() => {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(".b-stick { display: grid !important; }");
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
    });
    const box = await page.locator(".b-stick").boundingBox();
    const [x, y] = [(box?.x ?? 0) + (box?.width ?? 0) / 2, (box?.y ?? 0) + (box?.height ?? 0) / 2];
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 30, y + 30);
    await expect(button(page, "שההגה יחזיר את הסירה")).toBeVisible(slow);
    await page.waitForTimeout(2500);
    await page.mouse.up();
    await fits(page);
    await shot(page, "10-by-hand");
    await help(page, "איך יודעים מה יקרה?");
    await page.waitForTimeout(600);
    await shot(page, "11-guide");
    await page.goBack();
    await button(page, "שההגה יחזיר את הסירה").click();
    await expect(button(page, "שההגה יחזיר את הסירה")).toBeHidden(slow);
    await button(page, "מפה").click();
    await expect(page.getByRole("dialog", { name: "מפה" })).toBeVisible();
    await page.goBack();
    await says(page, "סקילה רעבה");
    expect(errors).toEqual([]);
  });

  test("the other boat leads to the sailing by the wind, and from there one comes back here", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/#/game/monster-sea");
    await ready(page);
    await page.waitForTimeout(1500);
    await shot(page, "15-moored");
    const at = await page.evaluate(() => document.querySelector<Shown>(".ms-canvas")?.moored());
    await page.mouse.click(at?.x ?? 0, at?.y ?? 0);
    const door = button(page, "אל השיט ברוח").and(page.locator(".b-door"));
    await expect(door).toBeVisible(slow);
    await expect(button(page, "שההגה יחזיר את הסירה")).toBeVisible(slow);
    await page.waitForTimeout(4000);
    await fits(page);
    await shot(page, "16-beside");
    await door.click();
    await expect(page).toHaveURL(/#\/game\/wind-sailing$/, slow);
    await expect(page.locator(".ws-ask h2")).toHaveText("הרוח מאחור", slow);
    await button(page, "מפה").click();
    const map = page.getByRole("dialog", { name: "מפה" });
    await expect(map).toBeVisible();
    await shot(page, "17-map");
    await page.goBack();
    await expect(map).toBeHidden();
    await page.goBack();
    await says(page, "סקילה רעבה");
    await ready(page);
    expect(errors).toEqual([]);
  });

  test("the low wall along the stream glows, its stones go down, and a boat leads there", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/#/place/square");
    await expect(page.getByRole("heading", { name: "כיכר המזרקה", exact: true })).toBeVisible(slow);
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await page.waitForTimeout(8000);
    await walk(page, [-7, 4], 1);
    await walk(page, [-13.4, -1]);
    await shot(page, "12-wall");
    await walk(page, [-15.3, -3.9], 0.6);
    const enter = button(page, "להיכנס אל ים המפלצות");
    await expect(enter).toBeVisible(slow);
    await page.waitForTimeout(6000);
    await shot(page, "13-steps");
    await enter.click();
    await expect(page).toHaveURL(/#\/game\/monster-sea$/, { timeout: 400_000 });
    await ready(page);
    await expect(page.locator("canvas")).toHaveCount(1, slow);
    await shot(page, "14-came-in");
    await page.waitForTimeout(5000);
    await says(page, "סקילה רעבה");
    await fits(page);
    expect(errors).toEqual([]);
  });
});
