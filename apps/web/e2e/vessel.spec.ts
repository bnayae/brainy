import { expect, type Page, test } from "@playwright/test";
import { byMap, choose, help } from "./menu";
import { walk } from "./walk";

const slow = { timeout: 90_000 };
const shot = (page: Page, name: string) =>
  page.screenshot({ path: `shots/${test.info().project.name}-vessel-${name}.png` });
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });
const title = (page: Page) => page.locator(".vj-ask h2");
const says = (page: Page, words: string) => expect(title(page)).toHaveText(words, slow);

/** Holds a key until it says something else. */
async function hold(page: Page, key: string, until: RegExp) {
  await page.keyboard.down(key);
  await expect(title(page)).toHaveText(until, slow);
  await page.keyboard.up(key);
}
/** Nothing runs off the screen or lies on something else, and what is pressed is big enough for a small finger. */
async function fits(page: Page) {
  const wrong = await page.evaluate(() => {
    const out: string[] = [];
    const all = [
      ...document.querySelectorAll("header .b-button, .vj-ask, .b-next, .b-stick, .b-frame .b-action"),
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

test.describe("the journey in the blood vessels", () => {
  test.setTimeout(900_000);
  test.use({ actionTimeout: 90_000 });
  // CI draws without a graphics chip, so it is drawn light.
  test.beforeEach(({ page }) =>
    page.addInitScript(() => {
      localStorage.setItem("brainy.street.detail", "0");
      Object.assign(window, { brainySteps: 3 });
    }),
  );

  test("the whole way, also through a wrong turn, and out to the gang", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    // Of the four journeys these two were there lately, and both others turn right first.
    await page.addInitScript(() =>
      localStorage.setItem(
        "brainy.keep.vessel-journey",
        JSON.stringify({ lately: ["left-left", "left-right"] }),
      ),
    );
    await page.goto("/#/game/vessel-journey");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await says(page, "שוחים עם הדם");
    await fits(page);
    await shot(page, "1-begins");
    await says(page, "באיזה צד יש יותר ניצוצות?");
    await shot(page, "2-fork");
    // This journey turns right first.
    await hold(page, "ArrowLeft", /^כאן הסימנים/);
    await shot(page, "3-wrong");
    await says(page, "באיזה צד יש יותר ניצוצות?");
    await hold(page, "ArrowRight", /^נכון/);
    await shot(page, "4-right");
    await says(page, "שוב מזלג. איפה יש יותר ניצוצות?");
    await fits(page);
    // The second fork may go either way.
    await hold(page, "ArrowLeft", /^כלי הדם נעשה צר|^כאן הסימנים/);
    if (/^כאן/.test((await title(page).textContent()) ?? "")) {
      await says(page, "שוב מזלג. איפה יש יותר ניצוצות?");
      await hold(page, "ArrowRight", /^כלי הדם נעשה צר/);
    }
    await shot(page, "5-narrow");
    await says(page, "מגיעים אל הפצע");
    await button(page, "להיאחז בדופן").click();
    await says(page, "להידחק בין שני תאים");
    await shot(page, "6-hold");
    for (let i = 0; i < 3; i++) await button(page, "להידחק החוצה").click();
    await says(page, "מצאתם את הכנופייה");
    await page.waitForTimeout(3000);
    await fits(page);
    await shot(page, "7-gang");
    await button(page, "למסע חדש").click();
    await says(page, "שוחים עם הדם");
    expect(errors).toEqual([]);
  });

  test("one comes from the knee of the bronze skeleton in the hall, and goes back there", async ({
    page,
  }) => {
    await page.goto("/#/place/body");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    // Before it, where one is asked. Whoever runs on over the knee jumps in at once.
    await walk(page, [-0.92, -5.5], 0.3);
    const jump = button(page, /^להיכנס אל .*כלי הדם/);
    await expect(jump).toBeVisible(slow);
    await shot(page, "0-knee");
    await jump.click();
    await expect(page).toHaveURL(/#\/game\/vessel-journey$/, slow);
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await expect(title(page)).toBeVisible(slow);
    // Whoever wants to begins by the wound, and at the end the way back is the one thing to press.
    await button(page, "הגדרות").click();
    await choose(page, "לימוד", "ליד הפצע");
    await says(page, "מגיעים אל הפצע");
    await button(page, "להיאחז בדופן").click();
    await says(page, "להידחק בין שני תאים");
    for (let i = 0; i < 3; i++) await button(page, "להידחק החוצה").click();
    await says(page, "מצאתם את הכנופייה");
    await fits(page);
    await shot(page, "9-back");
    await button(page, "לחזור להיכל השלדים").click();
    await expect(page).toHaveURL(/#\/place\/body$/, slow);
  });

  test("nobody is stuck: the help and the map work on the way, and one goes on from there", async ({
    page,
  }) => {
    await page.goto("/#/game/vessel-journey");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await help(page, "מה קורה כאן באמת?");
    await expect(page.getByText(/הלב דוחף את הדם/)).toBeVisible();
    await shot(page, "8-guide");
    await page.keyboard.press("Escape");
    await button(page, "לסגור")
      .click({ timeout: 2000 })
      .catch(() => {});
    await says(page, "באיזה צד יש יותר ניצוצות?");
    await byMap(page, "כיכר המזרקה");
    await expect(page).toHaveURL(/#\/place\/square$|#\/$/, slow);
  });
});
