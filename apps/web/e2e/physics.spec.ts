import { expect, type Page, test } from "@playwright/test";
import { byMap, choose, help } from "./menu";
import { told as learned, slow, tries, walk } from "./walk";

// Its gate, the cradle of balls, stands in the square, and the street behind it is an orchard with apples.
const shot = (page: Page, name: string) =>
  page.screenshot({ path: `shots/${test.info().project.name}-physics-${name}.png` });
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });
const says = (page: Page, words: string | RegExp) =>
  expect(page.locator(".ps-ask h2")).toHaveText(words, slow);
/** Nothing runs off the screen or lies on something else, and what is pressed is big enough for a small finger. */
async function fits(page: Page) {
  const wrong = await page.evaluate(() => {
    const out: string[] = [];
    const all = [
      ...document.querySelectorAll(
        "header .b-button, .ps-ask, .b-next, .b-stick, .b-amount, .b-frame .b-action, .tw-points button, .ps-ways button, .b-door",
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

/** The circles, from right to left. In a tall picture they stand closer (packages/world/src/physics/place.ts). */
type Stage = "tree" | "water" | "leap" | "slope" | "cart" | "earth";
function circle(page: Page, stage: Stage, i: number): [number, number] {
  const { width, height } = page.viewportSize() as { width: number; height: number };
  const tall = width < height;
  // The water and the board are beside the way, so their circles go along it.
  if (stage === "water") return [-1.12, -1.9 - (1 - i) * (tall ? 0.83 : 1.2)];
  if (stage === "leap") return [1.35, -2.05 + (1 - i) * (tall ? 0.9 : 1.3)];
  if (stage === "slope") return [1.2, -10.3 + (1 - i) * (tall ? 0.83 : 1.2)];
  if (stage === "cart") return [-1.2, -10.3 - (1 - i) * (tall ? 0.83 : 1.2)];
  return [(1 - i) * (tall ? 1.06 : 1.55), stage === "tree" ? -2.3 : -10.3];
}
async function pick(page: Page, stage: Stage, i: number, name: string) {
  const at = circle(page, stage, i);
  await walk(page, at, stage === "tree" || stage === "earth" ? 0.28 : 0.2);
  await expect(button(page, name)).toBeVisible(slow);
  await button(page, name).click();
}
/** What one reads now. */
const told = (page: Page) => page.locator(".ps-ask").innerText();
/** The choice of this name, in whichever of the circles it is this time. */
async function seek(page: Page, stage: Stage, name: string, all = [0, 1, 2]) {
  for (const i of all) {
    await walk(page, circle(page, stage, i), 0.2);
    await page.waitForTimeout(1500);
    if (await button(page, name).isVisible()) return button(page, name).click();
  }
  throw new Error(`no circle says ${name}`);
}
async function open(page: Page) {
  await page.goto("/#/game/physics-street");
  await expect(page.locator(".b-loading")).toBeHidden(slow);
}

test.describe("in the orchard of the street of physics", () => {
  test.setTimeout(900_000);
  test.use({ actionTimeout: 90_000 });
  // CI draws without a graphics chip, so it is drawn light.
  test.beforeEach(({ page }) =>
    page.addInitScript(() => {
      localStorage.setItem("brainy.street.detail", "0");
      Object.assign(window, { brainySteps: 4 });
    }),
  );

  test("from the apple into the water, also through a surprise and wrong guesses", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await open(page);
    await says(page, "למה הירח לא נופל?");
    await fits(page);
    await shot(page, "1-moon");
    await button(page, "הלאה").click();
    await pick(page, "tree", 1, "כאן");
    await says(page, "ככה מספרים על ניוטון");
    await fits(page);
    await shot(page, "2-story");
    await button(page, "הלאה").click();
    await seek(page, "tree", "הברזל");
    await says(page, "הפתעה: הם נחתו יחד");
    await fits(page);
    await shot(page, "3-together");
    await button(page, "הלאה").click();
    await pick(page, "tree", 1, "יחד");
    await says(page, "נכון, שוב יחד");
    await button(page, "הלאה").click();
    // What a line stands for is another each time.
    const unit = Number(/(\d+), ואז/.exec(await told(page))?.[1]);
    expect(unit).toBeGreaterThan(0);
    await seek(page, "tree", `${5 * unit}`);
    await expect(page.getByText(`עם ${5 * unit} הוא ייפול`)).toBeVisible(slow);
    await shot(page, "4-guess");
    await seek(page, "tree", `${7 * unit}`);
    await says(page, `נכון, עוד ${7 * unit}`);
    await fits(page);
    await shot(page, "5-seven");
    await button(page, "הלאה").click();
    // The water: a point at the side first, then a guess that isn't it.
    await says(page, "מי יצוף?");
    await button(page, "גודל").click();
    await says(page, "משווים באותו גודל");
    await fits(page);
    await shot(page, "5a-size");
    await button(page, "גודל").click();
    // What hangs there is another each time, but never do both of them float.
    await pick(page, "water", 1, "שניהם");
    await says(page, /^הפתעה/);
    await shot(page, "5b-floats");
    await button(page, "הלאה").click();
    await says(page, "אותו גודל, משקל אחר");
    await seek(page, "water", (await told(page)).includes("0.9") ? "צף" : "שוקע", [0, 2]);
    await says(page, /^נכון/);
    await fits(page);
    await shot(page, "5c-ice");
    expect(errors).toEqual([]);
  });

  test("at the board one changes what the box lies on, and turns it up by hand", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await open(page);
    await button(page, "הגדרות").click();
    await choose(page, "לימוד", "איזה משטח מחזיק");
    await button(page, "חיכוך").click();
    await says(page, "מה מחזיק אותו?");
    await button(page, "חיכוך").click();
    // One is asked what holds most or what holds least, and wood is neither.
    const ask = await told(page);
    await seek(page, "slope", "עץ");
    await expect(page.getByText(/העץ החזיק עד הסימן/)).toBeVisible(slow);
    await fits(page);
    await shot(page, "5d-wood");
    await seek(page, "slope", ask.includes("ראשון") ? "קרח" : "גומי");
    await says(page, /^(הגומי מחזיק הכי חזק|על הקרח הוא מחליק ראשון)$/);
    await shot(page, "5e-layer");
    await button(page, "הגדרות").click();
    await choose(page, "לימוד", "מתי הוא יזוז");
    const on = await told(page);
    const mark = on.includes("גומי") ? 0 : on.includes("עץ חלק") ? 2 : 1;
    await pick(page, "slope", mark, ["גבוה", "באמצע", "נמוך"][mark] as string);
    await expect(page.getByText(/מסובבים את הגלגל/)).toBeVisible(slow);
    await button(page, "עוד עשר").press("Enter");
    await fits(page);
    await shot(page, "5f-wheel");
    // Smooth wood lets go after the next one, and rubber only after four more.
    for (let i = [4, 2, 1][mark] as number; i > 0; i--) await button(page, "עוד עשר").press("Enter");
    await says(page, "נכון, ממש ליד הסימן");
    await fits(page);
    await shot(page, "5g-slides");
    // And lowered a little or a lot, it goes on or it stops.
    await button(page, "הגדרות").click();
    await choose(page, "לימוד", "ייעצר או ימשיך");
    await seek(page, "slope", (await told(page)).includes("קצת") ? "ימשיך" : "ייעצר", [0, 2]);
    await says(page, /^נכון, הוא (ממשיך|נעצר)$/);
    await fits(page);
    await shot(page, "5g-start");
    expect(errors).toEqual([]);
  });

  test("beside the ruler one works out the jump first, learns how in the next street, and sets it right", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    /** The parts of the pull and of a whole, such as 3 and 8. */
    const worlds = { ירח: [1, 6], פלוטו: [1, 16], מאדים: [3, 8], "כוכב חמה": [3, 8], צדק: [5, 2] } as const;
    await open(page);
    await button(page, "הגדרות").click();
    await choose(page, "לימוד", "סרגל הקפיצה");
    await says(page, "אותה קפיצה, עולם אחר");
    await button(page, "הלאה").click();
    await says(page, "כמה גבוה נקפוץ בעולם אחר?");
    await shot(page, "10-worlds");
    /** One more, so many times. */
    const more = async (n: number) => {
      for (let i = 0; i < n; i++) await button(page, "עוד אחד").press("Enter");
    };
    let learnt = false;
    for (let i = 0; i < 2; i++) {
      await walk(page, circle(page, "leap", 1), 0.2);
      const go = page.locator(".b-action");
      await expect(go).toBeVisible(slow);
      const name = (await go.getAttribute("aria-label")) as keyof typeof worlds;
      const [over, under] = worlds[name];
      await go.click();
      await says(page, new RegExp(`^לאיזה גובה נגיע ב${name}`));
      await page.waitForTimeout(2500);
      await fits(page);
      await shot(page, `11-${i}-guess`);
      if (!i) {
        await button(page, over < under ? "פחות ממטר" : "יותר ממטר").click();
        await says(page, "רגע, יותר ממטר או פחות?");
      }
      await button(page, over < under ? "יותר ממטר" : "פחות ממטר").click();
      await expect(page.locator(".ps-sum")).toBeVisible(slow);
      if (!learnt) {
        // The arch beside it leads to where one learns this very sum, and back to the same point.
        learnt = true;
        await button(page, /^לרחוב השברים/).click();
        await expect(page).toHaveURL(/#\/place\/fractions$/, slow);
        await expect(learned(page)).toContainText(`${over}⁄${under}`, slow);
        await shot(page, "12-learns");
        const pads = [0, -1.7, 1.7].map((x) => [8.5, -23.5 + x] as const);
        await tries(page, pads, /✓/, { name: "להניח קרשים" });
        await tries(page, pads, /=.*=|מקרש|מהם|מכסים/);
        await button(page, "חזרה אל רחוב הפיזיקה").click();
        await expect(page).toHaveURL(/#\/game\/physics-street$/, slow);
        await expect(page.locator(".ps-sum")).toBeVisible(slow);
      }
      await fits(page);
      // The first time one metre too many, so that it has to be set right.
      await more(under - 1 + (over === 1 && !i ? 1 : 0));
      if (over > 1) {
        await shot(page, `13-${i}-one`);
        await button(page, "זה מה שיוצא").click();
        await says(page, "עכשיו כל המשיכה");
        await more(over - 1 - (i ? 0 : 1));
      }
      await shot(page, `14-${i}-built`);
      await button(page, `לקפוץ ב${name}`).click();
      if (!i) {
        await says(page, /^הגענו/);
        await fits(page);
        await shot(page, `15-${i}-off`);
        await button(page, over === 1 ? "פחות אחד" : "עוד אחד").press("Enter");
      }
      await says(page, i ? /בדיוק כמו בחישוב/ : /עכשיו זה מתאים/);
      await page.waitForTimeout(2500);
      await fits(page);
      await shot(page, `16-${i}-right`);
      await button(page, "הלאה").click();
      await says(page, "כמה גבוה נקפוץ בעולם אחר?");
    }
    expect(errors).toEqual([]);
  });

  test("the cart goes to the other side of the air, and each visit is made up anew", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    /** The question before the first step, and then which way the mouth points this time. */
    const begin = async () => {
      await button(page, "הגדרות").click();
      await choose(page, "לימוד", "לאן תיסע העגלה");
      await says(page, "מה דוחף טיל למעלה?");
      await button(page, "הלאה").click();
      await says(page, "לאן תיסע העגלה?");
      return (await told(page)).includes("פונה שמאלה") ? "שמאלה" : "ימינה";
    };
    await open(page);
    const mouth = await begin();
    await fits(page);
    await shot(page, "5h-mouth");
    await button(page, "זוג").click();
    await says(page, "כוחות באים בזוגות");
    await fits(page);
    await shot(page, "5i-pair");
    await button(page, "זוג").click();
    await pick(page, "cart", mouth === "ימינה" ? 0 : 2, mouth);
    await says(page, "הפתעה: היא נסעה לצד השני");
    await fits(page);
    await shot(page, "5j-other-side");
    // Then the wall, and the stones or the balloons. Which of them and in which order is another each time.
    const met: string[] = [];
    for (let i = 0; i < 2; i++) {
      await button(page, "הלאה").click();
      await says(page, /^(מתי|מי|איזה)/);
      const text = await told(page);
      const stones = [...text.matchAll(/\d+/g)].map(Number);
      const [id, at, name] = text.startsWith("מתי")
        ? (["wall", 1, "אותו דבר"] as const)
        : text.startsWith("איזה")
          ? (["size", 0, "הגדול"] as const)
          : (["stones", 0, stones.length > 1 ? `${Math.min(...stones)} אבנים` : "הריקה"] as const);
      met.push(id);
      await fits(page);
      await shot(page, `5k-${id}`);
      await pick(page, "cart", at, name);
      await says(page, /^נכון/);
      await fits(page);
      await shot(page, `5l-${id}-done`);
    }
    expect(met).toContain("wall");
    expect(new Set(met).size).toBe(2);
    // Whoever comes again soon meets the other direction too, and it is all seen there as well.
    let again = mouth;
    for (let i = 0; i < 12 && again === mouth; i++) again = await begin();
    expect(again).not.toBe(mouth);
    await fits(page);
    await shot(page, "5m-other-mouth");
    await pick(page, "cart", 1, "תעמוד");
    await says(page, "הפתעה: היא נסעה לצד השני");
    await fits(page);
    await shot(page, "5n-other-mouth-done");
    expect(errors).toEqual([]);
  });

  test("at night one throws an apple all around the small earth", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await open(page);
    await button(page, "הגדרות").click();
    await choose(page, "לימוד", "להקיף את הארץ");
    // How fast, and in which circle, is another each time: one is too slow, one goes around and one leaves.
    const speeds: number[] = [];
    for (const i of [0, 1, 2]) {
      await walk(page, circle(page, "earth", i), 0.28);
      await expect.poll(async () => button(page, /^\d+$/).count(), slow).toBe(1);
      await page.waitForTimeout(1500);
      speeds.push(Number(await button(page, /^\d+$/).getAttribute("aria-label")));
    }
    const [low = 0, around = 0, high = 0] = [...speeds].sort((a, b) => a - b);
    expect([low < 7.9, around > 7.9 && around < 11.2, high > 11.2]).toEqual([true, true, true]);
    await pick(page, "earth", speeds.indexOf(low), `${low}`);
    await expect(page.getByText(/לאט מדי/)).toBeVisible(slow);
    await shot(page, "6-slow");
    await pick(page, "earth", speeds.indexOf(around), `${around}`);
    await says(page, "הוא נופל, ומפספס את הארץ");
    await fits(page);
    await shot(page, "7-around");
    expect(errors).toEqual([]);
  });

  test("from the square one goes in by the cradle of balls, and comes back out to it", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/#/place/square");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    for (const at of [
      [1.1, 11.6],
      [3.6, 3.6],
      [6.6, -1.4],
      [6.2, -3.4],
      [9.2, -6],
    ] as const)
      await walk(page, at);
    const enter = button(page, /^להיכנס אל רחוב הפיזיקה$/);
    await expect(enter).toBeVisible(slow);
    await page.waitForTimeout(2000);
    await shot(page, "0-gate");
    await enter.click();
    await expect(page).toHaveURL(/#\/game\/physics-street$/, slow);
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await says(page, "למה הירח לא נופל?");
    expect(errors).toEqual([]);
  });

  test("nobody is stuck: one walks away in the middle of a fall, and help and the map are there", async ({
    page,
  }) => {
    await open(page);
    await button(page, "הגדרות").click();
    await choose(page, "לימוד", "מי ינחת ראשון");
    await pick(page, "tree", 1, "יחד");
    // It falls, and whoever wants to walks on.
    await walk(page, [0, 4], 0.6);
    await help(page, "איך דברים נופלים?");
    await expect(page.getByText(/כוח המשיכה/)).toBeVisible(slow);
    await shot(page, "8-guide");
    await button(page, "לסגור").click();
    await byMap(page, "כיכר המזרקה");
    await expect(page).toHaveURL(/#\/place\/square$|#\/$/, slow);
  });

  test("with less motion one sees the same", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page);
    await button(page, "הלאה").click();
    await pick(page, "tree", 1, "כאן");
    await says(page, "ככה מספרים על ניוטון");
    await button(page, "הלאה").click();
    await pick(page, "tree", 1, "יחד");
    await says(page, "נכון, הם נוחתים יחד");
    await shot(page, "9-calm");
  });
});
