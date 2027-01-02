import { expect, type Page, test } from "@playwright/test";
import { byMap, choose, help } from "./menu";
import { shooter, slow, walk, watch, where } from "./walk";

// It waits for an owner's word, so no gate leads to it yet: one comes by its address.
const shot = shooter("mine");
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });
const says = (page: Page, words: string) => expect(page.locator(".mi-ask h2")).toHaveText(words, slow);
const on = (page: Page) => button(page, "הלאה").click();

/** Nothing runs off the screen or lies on something else, and what is pressed is big enough for a small finger. */
async function fits(page: Page) {
  const wrong = await page.evaluate(() => {
    const out: string[] = [];
    const all = [
      ...document.querySelectorAll(
        "header .b-button, .mi-ask, .mi-badge, .b-next, .b-stick, .b-frame .b-action, .tw-points button",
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
/** The circles, from right to left (packages/world/src/mine/place.ts). Where there is one it is in the middle. */
async function pick(page: Page, at: "air" | "lift" | "cage" | "tunnels" | "song", i: number, name: string) {
  const { width, height } = page.viewportSize() as { width: number; height: number };
  const [x, z] = {
    air: [0.28, 1.35],
    lift: [4.5, 2.2],
    cage: [0, 0.55],
    tunnels: [-1.58, -4.5],
    song: [0, 1.15],
  }[at] as [number, number];
  const apart = at === "tunnels" ? 1.58 : width < height ? 1.08 : at === "song" ? 1.95 : 1.6;
  await walk(page, [x + (1 - i) * apart, z], 0.25);
  await expect(button(page, name)).toBeVisible(slow);
  await button(page, name).click();
}
/**
 * Every mine is made while one plays, by chance. The test goes into ones that it knows: in this one the fire is far, twelve
 * parts of wind are shared out by three, she sings 8, 4 and 2, and the gas hides in the third tunnel.
 */
const KNOWN = 775;
/** And here the fire is near, each crew needs four, she sings two notes less each time, and the gas hides in the first one. */
const OTHER = 19;
async function open(page: Page, round = "feather", seed = KNOWN) {
  await page.addInitScript(
    (saved) => {
      // Only the first time: after that the game keeps what it kept.
      if (!localStorage.getItem("brainy.keep.mine")) localStorage.setItem("brainy.keep.mine", saved);
    },
    JSON.stringify({ round, seed, level: 0, tried: [], first: {} }),
  );
  await page.goto("/#/game/mine");
  await expect(page.locator(".b-loading")).toBeHidden(slow);
}

test.describe("under the ground, in the mine", () => {
  test.setTimeout(900_000);
  test.use({ actionTimeout: 90_000 });
  // CI draws without a graphics chip, so it is drawn light.
  test.beforeEach(({ page }) =>
    page.addInitScript(() => {
      localStorage.setItem("brainy.street.detail", "0");
      Object.assign(window, { brainySteps: 4 });
    }),
  );

  test("one finds out how the wind goes, and brings air to those who dig", async ({ page }) => {
    const errors = watch(page);
    await open(page);
    await says(page, "מביאים אוויר לחוצבים");
    await fits(page);
    await shot(page, "1-goal");
    await on(page);
    await pick(page, "air", 1, "נוצה");
    await says(page, "הנוצה נפלה ישר");
    await fits(page);
    await shot(page, "2-feather");
    await on(page);
    // A point at the side first, and then a guess that isn't it.
    await says(page, "מאיזה פיר ייכנס אוויר טרי?");
    await button(page, "אוויר חם").click();
    await says(page, "למה אוויר חם עולה?");
    await fits(page);
    await shot(page, "3-point");
    await button(page, "אוויר חם").click();
    await pick(page, "air", 1, "הרחוק");
    await says(page, "שם הוא דווקא יוצא");
    await fits(page);
    await shot(page, "4-wind");
    await on(page);
    await pick(page, "air", 2, "לקצרה");
    await says(page, "נכון, בדרך הקצרה");
    await shot(page, "5-short");
    await on(page);
    await pick(page, "air", 0, "הדלת");
    await says(page, "כל הרוח מגיעה אליהם");
    await fits(page);
    await shot(page, "6-door");
    await on(page);
    await pick(page, "air", 1, "4");
    await says(page, "נכון, 4 צוותים");
    await shot(page, "7-crews");
    expect(errors).toEqual([]);
  });

  test("down in the lift, and up again in the wind: whoever foretells it goes on with it", async ({
    page,
  }) => {
    const errors = watch(page);
    await open(page, "moved");
    await pick(page, "air", 1, "תתהפך");
    await says(page, "נכון, היא התהפכה");
    await shot(page, "8-turned");
    await on(page);
    await pick(page, "lift", 1, "יורדים");
    await says(page, "240 מטר מתחת לאדמה");
    await fits(page);
    await shot(page, "9-down");
    await on(page);
    await says(page, "מגלים איפה מסתתר הגז");
    expect(errors).toEqual([]);
  });

  test("one takes the cage in the hand, and the canary sings", async ({ page }) => {
    const errors = watch(page);
    await open(page, "cage");
    await pick(page, "cage", 1, "הכלוב");
    await says(page, "8 צלילים");
    await fits(page);
    await shot(page, "10-canary");
    expect(errors).toEqual([]);
  });

  test("with the cage in the hand one finds the gas, and the canary comes to herself", async ({ page }) => {
    const errors = watch(page);
    await open(page, "listen");
    await pick(page, "tunnels", 2, "●");
    await expect(page.getByText(/היא שרה 8 צלילים/)).toBeVisible(slow);
    await pick(page, "tunnels", 0, "●●");
    await says(page, "ליד ●● היא שרה פחות");
    await fits(page);
    await shot(page, "11-listen");
    await on(page);
    await pick(page, "song", 2, "2");
    await says(page, "נכון, 2");
    await shot(page, "12-half");
    await on(page);
    await pick(page, "song", 2, "להתרחק");
    await says(page, "היא שרה שוב");
    await fits(page);
    await shot(page, "13-better");
    await on(page);
    await pick(page, "song", 2, "נושמת מהר");
    await says(page, "נכון, היא נושמת מהר");
    await on(page);
    await pick(page, "song", 0, "●● ו-●●●");
    await expect(page.getByText(/סגרה את הגז בפנים/)).toBeVisible(slow);
    await shot(page, "14-shut");
    await pick(page, "song", 1, "● ו-●●");
    await says(page, "המנהרה נקייה, והיא שרה 8");
    await fits(page);
    await shot(page, "15-clean");
    expect(errors).toEqual([]);
  });

  test("in another mine the numbers, the doors and the place of the gas are others", async ({ page }) => {
    test.skip(test.info().project.name === "galaxy-a16-sideways", "one phone is enough");
    const errors = watch(page);
    await open(page, "crews", OTHER);
    await expect(page.getByText("סופרים ברוח 12 חלקים. כל צוות צריך 4.")).toBeVisible(slow);
    await pick(page, "air", 1, "4");
    await expect(page.getByText(/הרוח לא הספיקה לכולם/)).toBeVisible(slow);
    await shot(page, "18-too-many");
    await pick(page, "air", 0, "3");
    await says(page, "נכון, 3 צוותים");
    await shot(page, "19-three-crews");
    expect(errors).toEqual([]);
  });

  test("and there she sings two notes less at each step", async ({ page }) => {
    test.skip(test.info().project.name === "galaxy-a16-sideways", "one phone is enough");
    const errors = watch(page);
    await open(page, "half", OTHER);
    await says(page, "כמה צלילים יהיו ב-●?");
    await pick(page, "song", 1, "4");
    await says(page, "נכון, 4");
    await fits(page);
    await shot(page, "20-two-less");
    expect(errors).toEqual([]);
  });

  test("a round that is chosen in the settings begins in a new mine", async ({ page }) => {
    test.skip(test.info().project.name !== "galaxy-a16", "one size is enough");
    await open(page, "listen");
    await button(page, "הגדרות").click();
    await choose(page, "לימוד", "כמה צוותים");
    await says(page, "כמה צוותים יוכלו לעבוד?");
    const seed = await page.evaluate(() => JSON.parse(localStorage.getItem("brainy.keep.mine") ?? "{}").seed);
    expect(Number.isInteger(seed)).toBe(true);
    expect(seed).not.toBe(KNOWN);
  });

  test("nobody is stuck: one walks away in the middle of the wind, and help and the map are there", async ({
    page,
  }) => {
    await open(page, "enters");
    await pick(page, "air", 0, "הקרוב");
    await walk(page, [2, 5], 0.6);
    await help(page, "איך אוויר זז?");
    await shot(page, "16-guide");
    await button(page, "לסגור").click();
    await byMap(page, "כיכר המזרקה");
    await expect(page).toHaveURL(/#\/place\/square$|#\/$/, slow);
  });

  test("with less motion one sees the same, and the keys walk too", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page, "door");
    await expect.poll(() => where(page), slow).toBeTruthy();
    const from = await where(page);
    await page.keyboard.down("ArrowUp");
    await expect.poll(async () => ((await where(page))?.z ?? 99) < (from?.z ?? 0) - 0.4, slow).toBe(true);
    await page.keyboard.up("ArrowUp");
    await pick(page, "air", 0, "הדלת");
    await says(page, "כל הרוח מגיעה אליהם");
    await shot(page, "17-calm");
  });
});
