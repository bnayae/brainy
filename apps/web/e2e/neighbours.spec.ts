import { expect, type Page, test } from "@playwright/test";
import { fits } from "./fits";
import { choose } from "./menu";

const slow = { timeout: 90_000 };
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });
const says = (page: Page, title: string | RegExp) =>
  expect(page.locator(".nb-ask h2")).toHaveText(title, { timeout: 180_000 });
const shot = (page: Page, name: string) =>
  page.screenshot({ path: `shots/${test.info().project.name}-neighbours-${name}.png` });
/** What the street tells a test (packages/world/src/town/town.ts). */
type Shown = HTMLCanvasElement & { picks(): ({ x: number; y: number } | null)[] };

/** A press on the circles, one after the other, until the button shows this one: each time they lie in another order. */
async function into(page: Page, name: string | RegExp) {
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

test.describe("from the yard in Mexico to the sea", () => {
  test.setTimeout(900_000);
  test.use({ actionTimeout: 90_000 });
  // CI draws without a graphics chip, so it is drawn light.
  test.beforeEach(({ page }) =>
    page.addInitScript(() => {
      localStorage.setItem("brainy.street.level", "0");
      Object.assign(window, { brainySteps: 3 });
    }),
  );

  test("one cuts paper, guesses who goes up to breathe, and can always walk away", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => /can't be shown|Shader Error/.test(m.text()) && errors.push(m.text()));
    await page.goto("/#/game/neighbours");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await says(page, "קופצים לשכנים");
    await button(page, "הלאה").click();

    // The yard in Mexico
    await expect(page.locator('.nb[data-down="paper"]')).toBeVisible(slow);
    await says(page, "מקסיקו: מתכוננים ליום המתים");
    await page.waitForTimeout(3000);
    await fits(page);
    await shot(page, "mexico-1-guess");
    await button(page, "השולחן").click();
    await page.waitForTimeout(1500);
    await fits(page);
    await shot(page, "mexico-1-table");
    await button(page, "ממשיכים").click();
    await into(page, "פרחים");
    await button(page, "פרחים").click();
    await says(page, "הפרחים מראים את הדרך");
    await fits(page);
    await shot(page, "mexico-1-path");
    await button(page, "הלאה").click();
    await says(page, "מכינים נייר לשולחן");
    await button(page, "האזמלים").click();
    await page.waitForTimeout(1500);
    await fits(page);
    await shot(page, "mexico-2-chisels");
    await button(page, "ממשיכים").click();
    await into(page, "קשת");
    await button(page, "קשת").click();
    await page.waitForTimeout(3600);
    await shot(page, "mexico-3-cuts");
    await says(page, "שתי קשתות, וזה עלה");
    await fits(page);
    await button(page, "הלאה").click();
    await says(page, "נייר לכל הרחוב");
    await into(page, "50 דפים");
    await button(page, "50 דפים").click();
    await says(page, "כן, 50 דפים במכה אחת");
    await fits(page);
    await shot(page, "mexico-4-fifty");
    await button(page, "הלאה").click();
    await says(page, "ערב יום המתים");
    await button(page, "הלאה").click();

    // Before the globe: who is next?
    await says(page, "מי השכנה הבאה?");
    await button(page, "הגבולות").click();
    await page.waitForTimeout(2500);
    await fits(page);
    await shot(page, "way-1-borders");
    await button(page, "ממשיכים").click();
    await into(page, "ארצות הברית");
    await button(page, "ארצות הברית").click();
    await says(page, "ארצות הברית, מצפון");
    await fits(page);
    await shot(page, "way-2-found");
    await button(page, "הלאה").click();

    await expect(page.locator('.nb[data-down="sea"]')).toBeVisible(slow);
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

  test("one reads the wall of the canyon, and what was there before comes back", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => /can't be shown|Shader Error/.test(m.text()) && errors.push(m.text()));
    await page.goto("/#/game/neighbours");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await says(page, "קופצים לשכנים");
    await button(page, "הגדרות").click();
    await choose(page, "לימוד", "קוראים את הקניון");
    await expect(page.locator('.nb[data-down="rock"]')).toBeVisible(slow);
    await says(page, "ארצות הברית: הגרנד קניון");
    await page.waitForTimeout(3000);
    await fits(page);
    await shot(page, "canyon-1-guess");
    await button(page, "הטלסקופ").click();
    await page.waitForTimeout(1500);
    await fits(page);
    await shot(page, "canyon-1-scope");
    await button(page, "ממשיכים").click();
    /** One after the other, as each time it is another question, until the next thing is asked. */
    const tries = async (names: string[], asked: string | RegExp, name: string) => {
      const title = page.locator(".nb-ask h2");
      for (const a of names) {
        await says(page, asked);
        await into(page, a);
        await button(page, a).click();
        await page.waitForTimeout(3600);
        await shot(page, `canyon-${name}-looks`);
        await expect(button(page, "הלאה")).toBeVisible({ timeout: 180_000 });
        await fits(page);
        await shot(page, `canyon-${name}-told`);
        const right = await title.evaluate((t) => t.closest("[data-told]")?.getAttribute("data-told"));
        await button(page, "הלאה").click();
        if (right === "right") return;
      }
    };
    const whose = await page.getByText("בשביל מי שומרים").count();
    await tries([whose ? "כולם" : "מציירים"], "ארצות הברית: הגרנד קניון", "1");
    await tries(["אבן בוץ", "אבן גיר", "אבן חול"], "קוראים את הקיר של הקניון", "2");
    await tries(["ים", "דיונות", "נהר"], "מה היה כאן פעם?", "3");
    await says(page, "כל שכבה מספרת על מקום אחר");
    await button(page, "הלאה").click();
    await says(page, "מי השכנה הבאה?");
    await into(page, "קובה");
    await button(page, "קובה").click();
    await says(page, "קובה היא אי");
    await fits(page);
    await shot(page, "north");
    expect(errors).toEqual([]);
  });
});
