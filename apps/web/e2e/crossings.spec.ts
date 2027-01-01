import { expect, type Page, test } from "@playwright/test";
import { quick } from "./pace";
import { shooter, slow, walk, watch } from "./walk";

// What leads to another place, in a real browser: one comes to it from any side, and its button is there.
const shot = shooter("crossings");
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });
const door = (page: Page) => page.locator(".b-door");
async function square(page: Page) {
  await page.addInitScript(() => localStorage.setItem("brainy.street.level", "0"));
  await quick(page);
  await page.goto("/#/place/square");
  await expect(page.locator(".b-loading")).toBeHidden(slow);
}
/** The buttons stand inside of the picture and apart from the stick, and each of them is large enough. */
async function fits(page: Page) {
  const { width, height } = page.viewportSize() as { width: number; height: number };
  const stick = await page.locator(".b-stick").boundingBox();
  for (const b of await page.locator(".b-doors button").all()) {
    await expect(b).toBeVisible();
    const box = await b.boundingBox();
    if (!box) throw new Error("a button has no place");
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(48);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    expect(box.y + box.height).toBeLessThanOrEqual(height);
    expect(box.x).toBeGreaterThan((stick?.x ?? 0) + (stick?.width ?? 0));
  }
}

test.describe("the ways to other places", () => {
  test.setTimeout(600_000);
  test.use({ actionTimeout: 120_000 });

  test("from behind the mirror there is a door too, it holds nobody, and it leads in", async ({ page }) => {
    const errors = watch(page);
    await square(page);
    await expect(door(page)).toHaveCount(0);
    await walk(page, [-11.4, 0.6]);
    await walk(page, [-12.9, 0.1]);
    await walk(page, [-12.3, -5.4]);
    const enter = button(page, "להיכנס אל שכונת הגאומטריה");
    await expect(enter).toBeVisible(slow);
    await expect(button(page, "למעבר הבא")).toHaveCount(0);
    await page.waitForTimeout(3000);
    await fits(page);
    await shot(page, "1-behind");
    // Whoever walks on leaves it there.
    await walk(page, [-12.4, -7.9]);
    await walk(page, [-14.6, -8.6]);
    await expect(door(page)).toHaveCount(0, slow);
    await walk(page, [-12.4, -7.9]);
    await walk(page, [-12.3, -5.4]);
    await enter.click();
    await expect(page).toHaveURL(/#\/place\/geometry$/, { timeout: 300_000 });
    expect(errors).toEqual([]);
  });

  test("between two of them the arrow goes from one to the other", async ({ page }) => {
    const errors = watch(page);
    await square(page);
    for (const at of [
      [1.1, 11.6],
      [3.6, 3.6],
      [6.6, -1.4],
      [1.9, -15.7],
    ] as const)
      await walk(page, at);
    const next = button(page, "למעבר הבא");
    await expect(next).toBeVisible(slow);
    const first = (await door(page).getAttribute("aria-label")) ?? "";
    expect(first).toMatch(/^להיכנס אל רחוב (הארצות|הכימיה)$/);
    await fits(page);
    await shot(page, "2-first");
    await next.click();
    await expect(door(page)).not.toHaveAttribute("aria-label", first);
    await page.waitForTimeout(3000);
    await shot(page, "3-next");
    await next.click();
    await expect(door(page)).toHaveAttribute("aria-label", first);
    expect(errors).toEqual([]);
  });

  test("the window is broken with the hammer first, and then there is a door", async ({ page }) => {
    test.skip(test.info().project.name === "desktop", "the two sizes of a phone are enough");
    const errors = watch(page);
    await square(page);
    await walk(page, [-2.8, 21.4]);
    const hammer = button(page, "לשבור את החלון");
    await expect(hammer).toBeVisible(slow);
    await expect(button(page, "להיכנס אל אזור השברים")).toHaveCount(0);
    await fits(page);
    await shot(page, "4-hammer");
    await hammer.click();
    const enter = button(page, "להיכנס אל אזור השברים");
    await expect(enter).toBeVisible({ timeout: 300_000 });
    await expect(hammer).toHaveCount(0);
    await expect(page).toHaveURL(/#\/place\/square$/);
    await shot(page, "5-open");
    await enter.click();
    await expect(page).toHaveURL(/#\/place\/fractions$/, { timeout: 300_000 });
    expect(errors).toEqual([]);
  });
});
