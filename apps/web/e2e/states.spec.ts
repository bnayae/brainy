import { expect, type Page, test } from "@playwright/test";
import { byMap, choose, help } from "./menu";
import { shooter, slow, walk, watch, where } from "./walk";

const shot = shooter("states");
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });
const says = (page: Page, words: string | RegExp) =>
  expect(page.locator(".sj-ask h2")).toHaveText(words, slow);

/** Nothing runs off the screen or lies on something else, and what is pressed is big enough for a small finger. */
async function fits(page: Page) {
  const wrong = await page.evaluate(() => {
    const out: string[] = [];
    const all = [
      ...document.querySelectorAll(
        "header .b-button, .sj-ask, .b-next, .b-stick, .b-amount, .b-frame .b-action, .tw-points button",
      ),
    ]
      .filter((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
      .map((e) => [e.className, e.getBoundingClientRect()] as const)
      .filter(([, b]) => b.width > 0);
    for (const [i, [x, a]] of all.entries()) {
      if (a.left < 0 || a.right > innerWidth + 0.5 || a.top < 0 || a.bottom > innerHeight + 0.5)
        out.push(`${x} is cut`);
      for (const [y, b] of all.slice(i + 1))
        if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1)
          out.push(`${x} on ${y}`);
    }
    for (const e of document.querySelectorAll("button")) {
      const b = e.getBoundingClientRect();
      if (b.width && Math.min(b.width, b.height) < 47.9 && e.checkVisibility())
        out.push(`${e.getAttribute("aria-label") ?? e.textContent} is small`);
    }
    return out;
  });
  expect(wrong).toEqual([]);
}
/** The circles, from right to left, and the one before the wheel (packages/world/src/states/place.ts). */
async function pick(page: Page, i: number, name: string) {
  const { width, height } = page.viewportSize() as { width: number; height: number };
  const [middle, apart] = width < height ? [0, 1] : [-0.5, 1.27];
  await walk(page, [middle + (1 - i) * apart, -1.6], 0.2);
  await expect(button(page, name)).toBeVisible(slow);
  await button(page, name).click();
}
const wheel = (page: Page) => walk(page, [-1.55, -2.17], 0.2);
async function open(page: Page, round?: string) {
  await page.goto("/#/game/states-journey");
  await expect(page.locator(".b-loading")).toBeHidden(slow);
  if (!round) return;
  await button(page, "הגדרות").click();
  await choose(page, "לימוד", round);
}

test.describe("on the mountain, before the snow and the wall", () => {
  test.setTimeout(900_000);
  test.use({ actionTimeout: 90_000 });
  // CI draws without a graphics chip, so it is drawn light.
  test.beforeEach(({ page }) =>
    page.addInitScript(() => {
      localStorage.setItem("brainy.street.detail", "0");
      // The numbers as they were written.
      localStorage.setItem("brainy.states.seed", "0");
      Object.assign(window, { brainySteps: 4 });
    }),
  );

  test("from a guess to where the water is, and the flood that opens the way", async ({ page }) => {
    const errors = watch(page);
    await open(page);
    await says(page, "עושים שיטפון שיפרוץ את החומה");
    await fits(page);
    await shot(page, "1-goal");
    await button(page, "הלאה").click();
    await says(page, /מה יקרה למטה/);
    await fits(page);
    await shot(page, "2-asks");
    await pick(page, 2, "כלום");
    await says(page, "למטה לא קרה כלום");
    await fits(page);
    await button(page, "הלאה").click();
    await says(page, /איפה המים/);
    await fits(page);
    await shot(page, "3-near");
    await pick(page, 0, "בין הגרגרים");
    await says(page, "המים נשארו בתוך השלג");
    await button(page, "הלאה").click();
    await says(page, /כדי לפרוץ את החומה/);
    await wheel(page);
    const more = button(page, "עוד אחד");
    await expect(more).toBeVisible(slow);
    for (let i = 0; i < 6; i++) await more.click();
    await fits(page);
    await shot(page, "4-wheel");
    await button(page, "לתת לשלג 6 סימני חום").click();
    // Too little, and at night all of it freezes again: one goes on from the same number.
    await expect(page.locator(".sj-ask p").last()).toHaveText(/לא הגיעו אל ראש החומה/, slow);
    await shot(page, "5-low");
    for (let i = 0; i < 3; i++) await more.click();
    await button(page, "לתת לשלג 9 סימני חום").click();
    await says(page, "השלג נמס, והחומה נפרצה");
    await fits(page);
    await shot(page, "6-flood");
    expect(errors).toEqual([]);
  });

  test("a point, the guide and the way back never leave one stuck", async ({ page }) => {
    const errors = watch(page);
    await open(page, "לפרוץ את החומה");
    await says(page, /כדי לפרוץ את החומה/);
    await button(page, "לשמור?").click();
    await says(page, "לשמור?");
    await fits(page);
    await shot(page, "7-point");
    await button(page, "לשמור?").click();
    await help(page, "איך שלג נעשה נחל?");
    await expect(page.getByText(/כמו בספוג/)).toBeVisible(slow);
    await shot(page, "8-guide");
    await page.goBack();
    await says(page, /כדי לפרוץ את החומה/);
    // Whoever holds the wheel lets go of it with the way back, and walks on.
    await wheel(page);
    await expect(button(page, "עוד אחד")).toBeVisible(slow);
    await page.goBack();
    await expect(page.locator(".b-stick")).toHaveCount(1, slow);
    await button(page, "לקחת את הגלגל").click();
    await expect(button(page, "עוד אחד")).toBeVisible(slow);
    await page.goBack();
    await walk(page, [0.4, -1], 0.4);
    await expect(page.locator(".b-stick")).toHaveCount(1);
    expect(errors).toEqual([]);
  });

  test("one gets there from the street of chemistry, on foot or by the map, and steps out of the same gate", async ({
    page,
  }) => {
    const errors = watch(page);
    await page.goto("/#/place/chemistry");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    const enter = button(page, "להיכנס אל מסע בהר");
    const feet = test.info().project.name === "galaxy-a16-sideways";
    if (feet) {
      // Along the line of light, past the pool and the stall.
      for (const at of [
        [1.6, 16.4],
        [5, 8.9],
        [5.4, 0.2],
      ] as const)
        await walk(page, at, 0.5);
    } else await byMap(page, "מסע בהר");
    await expect(enter).toBeVisible({ timeout: 200_000 });
    await page.waitForTimeout(1500);
    await shot(page, "9-gate");
    if (feet) await enter.click();
    await expect(page).toHaveURL(/#\/game\/states-journey$/, { timeout: 300_000 });
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await says(page, "עושים שיטפון שיפרוץ את החומה");
    await byMap(page, "רחוב הכימיה");
    await expect(page).toHaveURL(/#\/place\/chemistry$/, slow);
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    const at = await where(page);
    expect(Math.hypot((at?.x ?? 99) - 6, (at?.z ?? 99) + 3.4)).toBeLessThan(5.2);
    await shot(page, "10-gate-back");
    expect(errors).toEqual([]);
  });
});
