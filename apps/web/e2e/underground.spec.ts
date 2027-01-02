import { expect, type Page, test } from "@playwright/test";
import { byMap, help, choose as inMenu } from "./menu";
import { shooter, slow, walk, watch, where } from "./walk";

// One comes by the forge, and straight by its address.
const shot = async (page: Page, name: string) => {
  await shooter("mine")(page, name);
  const small = (await page.screenshot({ type: "jpeg", quality: 70, scale: "css" })).toString("base64");
  const parts = small.match(/.{1,6000}/g) ?? [];
  parts.forEach((part, i) => {
    console.log(`PICTURE ${test.info().project.name} ${name} ${i + 1}/${parts.length} ${part}`);
  });
};
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });
const says = (page: Page, words: string) => expect(page.locator(".mi-ask h2")).toHaveText(words, slow);
const on = (page: Page) => button(page, "הלאה").click();

/** Nothing runs off the screen or lies on something else, and what is pressed is big enough for a small finger. */
async function fits(page: Page) {
  const wrong = await page.evaluate(() => {
    const out: string[] = [];
    const all = [
      ...document.querySelectorAll(
        "header .b-button, .mi-ask, .bf-ask, .bf-up, .mi-badge, .b-next, .b-stick, .b-frame .b-action, .tw-points button",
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
  expect.soft(wrong).toEqual([]);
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
      if (!localStorage.getItem("brainy.kept.mine")) localStorage.setItem("brainy.kept.mine", saved);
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
    await says(page, "נכון, 4 חוצבים");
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
    await expect(page.getByText("סופרים ברוח 12 חלקים. כל חוצב צריך 4.")).toBeVisible(slow);
    await pick(page, "air", 1, "4");
    await expect(page.getByText(/הרוח לא הספיקה לכולם/)).toBeVisible(slow);
    await shot(page, "18-too-many");
    await pick(page, "air", 0, "3");
    await says(page, "נכון, 3 חוצבים");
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
    await inMenu(page, "לימוד", "כמה חוצבים");
    await says(page, "כמה חוצבים יוכלו לעבוד?");
    const seed = await page.evaluate(() => JSON.parse(localStorage.getItem("brainy.kept.mine") ?? "{}").seed);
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

  test("from the forge down to where copper comes from, up again with the stones, and into the fire", async ({
    page,
  }) => {
    const errors = watch(page);
    const asks = (words: string) => expect(page.locator(".bf-ask h2")).toHaveText(words, slow);
    /** What is asked stands in another order each time, so one goes from circle to circle until it is this one. */
    const choose = async (many: number, word: string) => {
      const it = button(page, `לבחור: ${word}`);
      type Place = HTMLCanvasElement & { picks?(): ({ x: number; y: number } | null)[] };
      await expect(async () => {
        for (let i = 0; i < many && !(await it.isVisible()); i++) {
          const p = await page.evaluate((i) => {
            const canvas = [...document.querySelectorAll<Place>("canvas")].find((c) => c.picks);
            const box = canvas?.getBoundingClientRect();
            const p = canvas?.picks?.()[i];
            return p && box ? { x: box.x + p.x, y: box.y + p.y } : null;
          }, i);
          if (!p) continue;
          await page.mouse.click(p.x, p.y);
          await it.waitFor({ timeout: 12_000 }).catch(() => {});
        }
        await it.click({ timeout: 10_000 });
      }).toPass({ timeout: 2 * slow.timeout });
    };
    await page.addInitScript(() => {
      if (localStorage.getItem("brainy.keep.bronze-forge")) return;
      localStorage.setItem("brainy.keep.bronze-forge", '{"made":1}');
      // Down there one comes to the crews at once. Everything before them has its own tests.
      localStorage.setItem(
        "brainy.kept.mine",
        JSON.stringify({ round: "crews", seed: 775, level: 0, tried: [], first: {} }),
      );
    });
    await page.goto("/#/game/bronze-forge");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await button(page, "הגדרות").click();
    await inMenu(page, "לימוד", "בונים את הענק");
    await asks("מאיפה הגיעו אליי הנחושת והבדיל?");
    await page.waitForTimeout(3000);
    await fits(page);
    await shot(page, "20-where");
    // What is seen tells it: the old jug is made of copper, and as green as the stone.
    await button(page, "הכד").click();
    await asks("כד ישן מנחושת");
    await page.waitForTimeout(2500);
    await fits(page);
    await shot(page, "21-jug");
    await button(page, "חזרה לשאלה").click();
    await choose(3, "מהיער");
    await asks("משם בא הפחם של האש");
    await fits(page);
    await choose(3, "מתחת לאדמה");
    await asks("נכון, מתחת לאדמה");
    await fits(page);
    await button(page, "להסתכל מקרוב").click();
    await asks("האבן היא מלכיט");
    await page.waitForTimeout(2500);
    await fits(page);
    await shot(page, "22-stone");
    await button(page, "למה ירוק?").click();
    await asks("הנחושת צובעת אותה");
    await fits(page);
    await shot(page, "23-green");
    await button(page, "להמשיך אל הפתח").click();
    await asks("מאחורי הכבשן נפתח פתח");
    await page.waitForTimeout(3500);
    await fits(page);
    await shot(page, "24-lift");
    await button(page, "לרדת אל המכרה").click();
    await expect(page.getByRole("heading", { name: "המכרה", exact: true })).toBeVisible(slow);
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await fits(page);
    await shot(page, "25-below");
    await pick(page, "air", 1, "4");
    await expect(page.locator(".mi-ore")).toBeVisible(slow);
    await page.waitForTimeout(2500);
    await fits(page);
    await shot(page, "26-stones");
    await button(page, "לנפחייה עם האבנים").click();
    await expect(page.locator(".bf-all")).toBeVisible(slow);
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await shot(page, "27-back");
    await button(page, "הגדרות").click();
    await inMenu(page, "לימוד", "בונים את הענק");
    await asks("האבן שהבאתם נכנסת לאש");
    await page.waitForTimeout(2500);
    await fits(page);
    await shot(page, "28-fire");
    await button(page, "להכניס את האבנים לאש").click();
    await asks("הירוק נעשה אדמדם");
    await shot(page, "29-melts");
    await asks("וגם הבדיל נחצב כאן?");
    await page.waitForTimeout(2500);
    await fits(page);
    await shot(page, "30-tin");
    await choose(2, "לא, מרחוק");
    await asks("נכון, הבדיל בא מרחוק");
    await fits(page);
    await shot(page, "31-afar");
    await button(page, "להמשיך לבנות").click();
    await asks("לוח ברונזה לשוק");
    // It is known from now on, and nobody is asked it again.
    expect(await page.evaluate(() => localStorage.getItem("brainy.keep.bronze-forge"))).toContain(
      '"found":3',
    );
    expect(errors).toEqual([]);
  });
});
