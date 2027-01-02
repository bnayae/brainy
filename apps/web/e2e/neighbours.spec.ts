import { expect, type Page, test } from "@playwright/test";
import { fits } from "./fits";

const slow = { timeout: 90_000 };
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });
const says = (page: Page, title: string | RegExp) =>
  expect(page.locator(".nb-ask h2")).toHaveText(title, { timeout: 180_000 });
const shot = (page: Page, name: string) =>
  page.screenshot({ path: `shots/${test.info().project.name}-neighbours-${name}.png` });
/** What the street tells a test (packages/world/src/town/town.ts). */
type Shown = HTMLCanvasElement & { picks(): ({ x: number; y: number } | null)[] };

/** A press on the circles, one after the other, until the button shows this one: each time they lie in another order. */
async function into(page: Page, name: string) {
  const canvas = page.locator(".nb-canvas");
  const picks = () => canvas.evaluate((c) => (c as Shown).picks());
  await expect.poll(async () => (await picks()).length, slow).toBeGreaterThan(1);
  let i = 0;
  await expect(async () => {
    if (await button(page, name).count()) return;
    const all = await picks();
    const [at, box] = [all[i++ % all.length], await canvas.boundingBox()];
    if (!at || !box) throw new Error("No circle is there");
    await page.mouse.click(box.x + at.x, box.y + at.y);
    await expect(button(page, name)).toBeVisible({ timeout: 12_000 });
  }).toPass({ timeout: 180_000 });
}

test.describe("the window under the sea", () => {
  test.setTimeout(900_000);
  test.use({ actionTimeout: 90_000 });
  // CI draws without a graphics chip, so it is drawn light.
  test.beforeEach(({ page }) =>
    page.addInitScript(() => {
      localStorage.setItem("brainy.street.level", "0");
      Object.assign(window, { brainySteps: 3 });
    }),
  );

  test("one guesses who goes up to breathe, sees it, and can always walk away", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => /can't be shown|Shader Error/.test(m.text()) && errors.push(m.text()));
    await page.goto("/#/game/neighbours");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await says(page, "קופצים לשכנים");
    await button(page, "הלאה").click();
    await expect(page.locator(".nb[data-down]")).toBeVisible(slow);
    await says(page, "חלון בתוך הים");
    await page.waitForTimeout(3000);
    await fits(page);
    await shot(page, "1-guess");
    await button(page, "הזנב").click();
    await page.waitForTimeout(2500);
    await fits(page);
    await shot(page, "2-tail");
    await button(page, "ממשיכים").click();
    await button(page, /^מדוזה זוהרת/).click();
    await says(page, "מדוזה זוהרת");
    await button(page, "ממשיכים").click();
    await into(page, "הכריש");
    await button(page, "הכריש").click();
    await expect(button(page, "מפה")).toBeVisible();
    await page.waitForTimeout(1500);
    await shot(page, "3-follows");
    await says(page, "הכריש נשאר למטה");
    await button(page, "הלאה").click();
    await into(page, "הדולפין");
    await button(page, "הדולפין").click();
    await says(page, "הדולפין עלה לנשום");
    await fits(page);
    await shot(page, "4-why");
    await button(page, "הלאה").click();
    await says(page, "מי עובר שם?");
    await page.waitForTimeout(3000);
    await fits(page);
    await shot(page, "5-far");
    expect(errors).toEqual([]);
  });
});
