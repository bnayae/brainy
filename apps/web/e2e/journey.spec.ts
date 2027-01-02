import { expect, type Page, test } from "@playwright/test";
import { byMap, help } from "./menu";

const slow = { timeout: 90_000 };
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });
const says = (page: Page, title: string | RegExp) =>
  expect(page.locator(".wj-ask h2")).toHaveText(title, { timeout: 180_000 });
const shot = (page: Page, name: string) =>
  page.screenshot({ path: `shots/${test.info().project.name}-journey-${name}.png` });
/** What the street tells a test (packages/world/src/town/town.ts). */
type Shown = HTMLCanvasElement & { picks(): ({ x: number; y: number } | null)[] };

/** Nothing runs off the screen or lies on something else, and what is pressed is big enough for a small finger. */
async function fits(page: Page) {
  const wrong = await page.evaluate(() => {
    const out: string[] = [];
    const seen =
      "header .b-button, .wj-ask, .tw-points button, .b-next > button, .b-frame .b-action, .b-stick, .b-amount, .b-door";
    const all = [...document.querySelectorAll(seen)]
      .filter((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
      .map((e) => [e, e.getBoundingClientRect()] as const)
      .filter(([, b]) => b.width > 0);
    const name = (e: Element) => e.getAttribute("aria-label") ?? (e.className.toString() || e.tagName);
    for (const [i, [x, a]] of all.entries()) {
      if (a.left < 0 || a.right > innerWidth + 0.5 || a.top < 0 || a.bottom > innerHeight + 0.5)
        out.push(`${name(x)} is cut: ${[a.left, a.top, a.right, a.bottom].map(Math.round)}`);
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
      if (b.width && Math.min(b.width, b.height) < 47.9 && e.checkVisibility())
        out.push(`${name(e)} is small`);
    }
    return out;
  });
  expect(wrong).toEqual([]);
}
const open = async (page: Page) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => /can't be shown|Shader Error/.test(m.text()) && errors.push(m.text()));
  await page.goto("/#/game/world-journey");
  await expect(page.locator(".b-loading")).toBeHidden(slow);
  await says(page, "מסביב לעולם ב-80 יום");
  return errors;
};
/** A press on a circle brings one there, and the button shows what it is for. */
async function into(page: Page, i: number, name: string) {
  const canvas = page.locator(".wj-canvas");
  const pick = () => canvas.evaluate((c, i) => (c as Shown).picks()[i] ?? null, i);
  await expect.poll(pick, slow).not.toBeNull();
  await expect(async () => {
    if (await button(page, name).count()) return;
    const [at, box] = [await pick(), await canvas.boundingBox()];
    if (!at || !box) throw new Error("No circle is there");
    await page.mouse.click(box.x + at.x, box.y + at.y);
    await expect(button(page, name)).toBeVisible({ timeout: 15_000 });
  }).toPass(slow);
}

test.describe("across America", () => {
  test.setTimeout(900_000);
  test.use({ actionTimeout: 90_000 });
  // CI draws without a graphics chip, so it is drawn light.
  test.beforeEach(({ page }) =>
    page.addInitScript(() => {
      localStorage.setItem("brainy.street.level", "0");
      Object.assign(window, { brainySteps: 3 });
    }),
  );

  test("one sees how long each way is, rides, counts the days, and looks for a shorter way", async ({
    page,
  }) => {
    const errors = await open(page);
    await page.waitForTimeout(2500);
    await fits(page);
    await shot(page, "1-opens");
    await button(page, "הלאה").click();
    await says(page, "מסן פרנסיסקו לאיסלנד");
    await into(page, 0, "אונייה");
    await expect(page.locator(".wj-ask p").first()).toHaveText(/10,500 ק״מ/);
    await page.waitForTimeout(1500);
    await fits(page);
    await shot(page, "2-ship");
    await button(page, "הים").click();
    await says(page, "למה האונייה מקיפה?");
    await page.waitForTimeout(2000);
    await fits(page);
    await shot(page, "3-sea");
    await button(page, "ממשיכים").click();
    await button(page, "אונייה").click();
    await says(page, /^באונייה, יום/);
    await page.waitForTimeout(2500);
    await fits(page);
    await shot(page, "4-on-deck");
    await button(page, "לדלג אל הסוף").click();
    await says(page, "הליפקס, יום 70");
    await button(page, "הלאה").click();
    await says(page, "מהליפקס לאיסלנד");
    await page.waitForTimeout(2000);
    for (let i = 0; i < 6; i++) await button(page, "עוד אחד").click();
    await fits(page);
    await shot(page, "5-count");
    await button(page, "להפליג באונייה").click();
    await says(page, "איסלנד, יום 77");
    await button(page, "הלאה").click();
    await says(page, "נחזור הביתה ביום 88");
    await page.waitForTimeout(2000);
    await fits(page);
    await shot(page, "6-late");
    await into(page, 0, "דרך אחרת");
    await button(page, "דרך אחרת").click();
    await into(page, 1, "רכבת");
    await button(page, "רכבת").click();
    await page.waitForTimeout(3500);
    await fits(page);
    await shot(page, "7-on-rails");
    await says(page, "הליפקס, יום 56");
    await button(page, "הלאה").click();
    await button(page, "להפליג באונייה").click();
    await button(page, "לדלג אל הסוף").click();
    await button(page, "הלאה").click();
    await says(page, "נחזור הביתה ביום 74");
    await page.waitForTimeout(2500);
    await fits(page);
    await shot(page, "8-in-time");
    expect(errors).toEqual([]);
  });

  test("help shows another way on the globe, and then it is one's own turn", async ({ page }) => {
    const errors = await open(page);
    await button(page, "הלאה").click();
    await help(page, "דוגמה אחרת, צעד אחר צעד");
    await says(page, /^דוגמה/);
    await page.waitForTimeout(2000);
    await fits(page);
    await shot(page, "9-example");
    await button(page, "הצעד הבא").click();
    await button(page, "הצעד הבא").click();
    await fits(page);
    await button(page, "עכשיו תורי").click();
    await says(page, "מסן פרנסיסקו לאיסלנד");
    await into(page, 2, "מכונית");
    await button(page, "מכונית").click();
    await page.waitForTimeout(3000);
    await fits(page);
    await shot(page, "10-by-car");
    await says(page, "הליפקס, יום 64");
    expect(errors).toEqual([]);
  });

  test("another journey: two legs made by chance are played to their end", async ({ page }) => {
    const errors = await open(page);
    /** The quick way through a leg: always by ship, which goes everywhere. */
    const goes = async () => {
      await into(page, 0, "אונייה");
      await button(page, "אונייה").click();
      await says(page, /^באונייה, יום/);
      await button(page, "לדלג אל הסוף").click();
      await button(page, "הלאה").click();
      await button(page, "להפליג באונייה").click();
      await button(page, "לדלג אל הסוף").click();
      await button(page, "הלאה").click();
      await says(page, /^נחזור הביתה ביום \d+$/);
      await page.waitForTimeout(1500);
      await fits(page);
      await into(page, 1, "מסע אחר");
      await button(page, "מסע אחר").click();
      await says(page, /80 יום$/);
    };
    await button(page, "הלאה").click();
    await goes();
    for (const n of [1, 2]) {
      await fits(page);
      await button(page, "הלאה").click();
      await says(page, /^מ.+ ל.+$/);
      await page.waitForTimeout(2500);
      await fits(page);
      await shot(page, `12-made-${n}`);
      await button(page, "מהירות").click();
      await says(page, "כמה עוברים ביום?");
      await page.waitForTimeout(500);
      await fits(page);
      await button(page, "ממשיכים").click();
      await goes();
    }
    expect(errors).toEqual([]);
  });

  test("nobody is stuck: on board one walks and opens the map, goes away, and comes back to the same point", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const errors = await open(page);
    await button(page, "הלאה").click();
    await into(page, 1, "רכבת");
    await button(page, "רכבת").click();
    await says(page, /^ברכבת, יום/);
    const day = () => page.locator(".wj-ask h2").textContent();
    await page.keyboard.down("ArrowUp");
    await page.waitForTimeout(600);
    await page.keyboard.up("ArrowUp");
    // While the map lies over it no day goes by.
    await button(page, "מפה").click();
    const then = await day();
    await page.waitForTimeout(4000);
    expect(await day()).toBe(then);
    await page.keyboard.press("Escape");
    await says(page, "הליפקס, יום 56");
    await button(page, "הלאה").click();
    await says(page, "מהליפקס לאיסלנד");
    await byMap(page, "כיכר המזרקה");
    await expect(page).toHaveURL(/#\/place\/square$|#\/$/, slow);
    await expect(page.locator(".wj-canvas")).toHaveCount(0, slow);
    await page.goto("/#/game/world-journey");
    await says(page, "מהליפקס לאיסלנד");
    await shot(page, "11-again");
    expect(errors).toEqual([]);
  });
});
