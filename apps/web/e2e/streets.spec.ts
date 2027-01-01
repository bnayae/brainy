import { expect, type Page, test } from "@playwright/test";
import { pace, quick } from "./pace";
import {
  does,
  hits,
  press,
  presses,
  reads,
  remembers,
  says,
  shooter,
  slow,
  told,
  tries,
  walk,
  watch,
  where,
} from "./walk";

// The streets where one learns by walking: what stands in them is seen in a real browser, from where one plays.
const shot = shooter("streets");

const streets = [
  ["times", "רחוב לוח הכפל", [-0.6, -4]],
  ["harbour", "נמל החילוק", [0, 17]],
  ["fractions", "אזור השברים", [9.4, 11]],
  ["biology", "הגן החי", [0, -10]],
  ["chemistry", "רחוב הכימיה", [-3.4, 22.7]],
  ["countries", "רחוב הארצות", [0, 14]],
  ["square", "כיכר המזרקה", [5, 15]],
] as const;

test.describe("the streets as they are", () => {
  test.setTimeout(600_000);
  test.beforeEach(({ page }) => quick(page));
  for (const [id, title, spot] of streets)
    test(`${id}: on arrival, and from where one plays`, async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto(`/#/place/${id}`);
      await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible(slow);
      await expect(page.locator(".b-loading")).toBeHidden(slow);
      await shot(page, `${id}-1`);
      await walk(page, spot);
      await shot(page, `${id}-2`);
      expect(errors).toEqual([]);
    });
});

test.describe("the house of the times table", () => {
  test.setTimeout(900_000);
  test.beforeEach(({ page }) => quick(page));
  /** The middle of a stone of the board: floors towards the player, columns to the right. */
  const stone = (floors: number, columns: number) =>
    [
      (0.073 + 0.095 * (columns - 1) - 0.5) * 12.324,
      -3.2 + (0.073 + 0.095 * (floors - 1) - 0.5) * 12.324,
    ] as const;

  test("one lights it, sees what is too much, says how one knows, and goes on", async ({ page }) => {
    const errors = watch(page);
    await page.goto("/#/place/times");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await walk(page, stone(9, 4));
    await expect(told(page)).toContainText("להדליק", slow);
    const asked = Number(/להדליק (\d+)/.exec((await told(page).textContent()) ?? "")?.[1]);
    const floors = [2, 3, 4, 5, 6, 7, 8, 1].find((r) => asked % r === 0 && asked / r < 10) ?? 1;
    const columns = asked / floors;
    await walk(page, stone(floors, columns + 1), 0.25);
    await shot(page, "times-3-on");
    await press(page, "להדליק");
    await expect(told(page)).toContainText("טור אחד יותר מדי", slow);
    await shot(page, "times-4-off");
    await walk(page, stone(floors, columns), 0.25);
    await press(page, "להדליק");
    await expect(told(page)).toContainText("איך יודעים?", slow);
    await shot(page, "times-5-why");
    // The ways lie a few steps before whoever lit it, and a little aside.
    const at = await where(page);
    const mid = Math.max(-2.6, Math.min(2.6, (at?.x ?? 0) + ((at?.x ?? 0) > 0 ? -1.4 : 1.4)));
    await tries(
      page,
      [-2.75, 0, 2.75].map((x) => [mid + x, (at?.z ?? 0) - 3.5] as const),
      /=/,
    );
    await shot(page, "times-6-done");
    expect(await reads(page)).toBe(`${floors} ${columns} ${asked}`);
    await press(page, "הבא");
    await expect(told(page)).not.toContainText("✓", slow);
    // One may leave in the middle and come back.
    await walk(page, [0, 9]);
    await expect(told(page)).toHaveCount(0);
    await walk(page, stone(9, 4));
    await expect(told(page)).toContainText("להדליק", slow);
    expect(errors).toEqual([]);
  });
});

test.describe("the quay of the harbour", () => {
  test.setTimeout(900_000);
  test.beforeEach(({ page }) => quick(page));

  test("one loads the carts alike, sees when there isn't enough, and checks that none was lost", async ({
    page,
  }) => {
    const errors = watch(page);
    await page.goto("/#/place/harbour");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    const circle = (i: number) => walk(page, [(i - 1) * 2.15, 16.3], 0.35);
    await circle(1);
    await expect(told(page)).toContainText("לחלק", slow);
    await shot(page, "harbour-3-on");
    // Five for each is more than there is at the beginning, or soon after.
    await circle(2);
    await presses(page, "לתת לכל עגלה", /לא שווה|✓/);
    await shot(page, "harbour-4-short");
    await circle(0);
    await presses(page, "לתת לכל עגלה", /✓/);
    await expect(told(page)).toContainText("✓", slow);
    await expect(told(page)).toContainText("לכל עגלה", slow);
    await shot(page, "harbour-5-why");
    await tries(
      page,
      [-2.15, 0, 2.15].map((x) => [x, 16.3] as const),
      /=/,
    );
    await shot(page, "harbour-6-done");
    await press(page, "הבא");
    await expect(told(page)).toContainText("לחלק", slow);
    // One may leave in the middle.
    await walk(page, [6.5, 18]);
    await expect(told(page)).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});

test.describe("the ladder of the living garden", () => {
  test.setTimeout(900_000);
  test.beforeEach(({ page }) => quick(page));

  test("one closes the steps, tells the other side from the first, and goes on", async ({ page }) => {
    const errors = watch(page);
    await page.goto("/#/place/biology");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await walk(page, [0, -10.6]);
    await expect(told(page)).toContainText("להשלים את הסליל", slow);
    await shot(page, "garden-3-on");
    const halves = [-2.18, -0.73, 0.73, 2.18].map((x) => [x, -11.9] as const);
    const wrong = /לא נכנסים|לא נפגשים|לא נסגר/;
    for (let i = 0; i < 24 && !/נעלם/.test(await says(page)); i++) {
      await walk(page, halves[i % 4] ?? [0, 0], 0.3);
      const send = page.getByRole("button", { name: "לשלוח למעלה", exact: true, disabled: false });
      // A half that was tried for this step is closed until the next one, and after the last step the button is another.
      if (await send.count()) {
        await send.click();
        await pace(page, 8);
        await page.waitForTimeout(2500);
        if (wrong.test(await says(page))) await expect(told(page)).not.toContainText(wrong, slow);
      }
    }
    await expect(told(page)).toContainText("הצד השני נעלם", slow);
    await shot(page, "garden-4-why");
    await tries(
      page,
      [-2, 0, 2].map((x) => [x, -11.9] as const),
      /✓/,
    );
    await shot(page, "garden-5-done");
    await press(page, "הבא");
    await expect(told(page)).toContainText("להשלים את הסליל", slow);
    await walk(page, [0, -4]);
    await expect(told(page)).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});

test.describe("the laboratory of the living garden", () => {
  test.setTimeout(900_000);
  test.beforeEach(({ page }) => quick(page));
  /** From the middle of its glass: to the right, and towards whoever looks (GARDEN_LAB in plays/lab.ts). */
  const before = (right: number, near: number) => {
    const [c, s] = [Math.cos(-0.55), Math.sin(-0.55)];
    return [15.23 + right * c + near * s, 11.01 - right * s + near * c] as const;
  };
  const row = (i: number, many: number, aside = 0) =>
    before((i - (many - 1) / 2) * (many > 3 ? 1.42 : 1.54) - aside, 3.55);

  test("one changes letters, sees what becomes of it, and chooses something else", async ({ page }) => {
    const errors = watch(page);
    await page.goto("/#/place/biology");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await walk(page, before(-1, 7));
    await walk(page, row(1, 4), 0.25);
    await expect(told(page)).toContainText("מה עושים במעבדה?", slow);
    await press(page, "לבחור בזה");
    await expect(told(page)).toContainText("מה משנים היום?", slow);
    await walk(page, row(0, 4), 0.25);
    await shot(page, "lab-1-topics");
    await press(page, "לבחור בזה");
    await expect(told(page)).toContainText("עיניים", slow);
    const had = /האות A/.test(await says(page)) ? "A" : "G";
    await shot(page, "lab-2-eyes");
    await walk(page, row(had === "A" ? 1 : 0, 2), 0.3);
    await press(page, "להחליף את האות");
    await expect(told(page)).toContainText(`במקום ${had}`, slow);
    await pace(page, 8);
    await page.waitForTimeout(2500);
    await shot(page, "lab-3-changed");
    // Nothing holds anybody there: one walks back, and chooses something else.
    await walk(page, before(0, 5.4), 0.3);
    await press(page, "לבחור משהו אחר");
    await expect(told(page)).toContainText("מה משנים היום?", slow);
    await walk(page, row(1, 4), 0.25);
    await press(page, "לבחור בזה");
    await expect(told(page)).toContainText("4 אותיות", slow);
    for (const i of [1, 2]) {
      await walk(page, row(i, 4), 0.25);
      await press(page, "להחליף את האות");
      await expect(told(page)).toContainText(/מלנין/, slow);
    }
    await page.waitForTimeout(2500);
    await shot(page, "lab-4-skin");
    await walk(page, before(-6, 8));
    await expect(told(page)).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("one goes into a cell, to a chromosome, and comes out at its letter", async ({ page }) => {
    const errors = watch(page);
    await page.goto("/#/place/biology");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await walk(page, before(-1, 7));
    await walk(page, row(0, 4), 0.25);
    await expect(told(page)).toContainText("מה עושים במעבדה?", slow);
    await press(page, "לבחור בזה");
    await expect(told(page)).toContainText("מה יש בתוך תא?", slow);
    await walk(page, row(0, 1), 0.3);
    await press(page, "להיכנס פנימה");
    await expect(told(page)).toContainText("46 כרומוזומים", slow);
    await walk(page, row(2, 3), 0.3);
    await expect(told(page)).toContainText("ב-15 יש אות של העיניים", slow);
    await shot(page, "cell-1-pairs");
    await press(page, "להיכנס פנימה");
    await expect(told(page)).toContainText("סליל מקופל", slow);
    await walk(page, row(0, 1), 0.3);
    await press(page, "להיכנס פנימה");
    await expect(told(page)).toContainText("תמיד מול", slow);
    await walk(page, row(0, 4), 0.25);
    await expect(told(page)).toContainText("אדנין", slow);
    await shot(page, "cell-2-letters");
    await press(page, "אל האות");
    await expect(told(page)).toContainText("עיניים", slow);
    await shot(page, "cell-3-eyes");
    await walk(page, before(-6, 8));
    await expect(told(page)).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("nine letters light the jellyfish, and another letter makes its light blue", async ({ page }) => {
    const errors = watch(page);
    await page.goto("/#/place/biology");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await walk(page, before(1, 7));
    await walk(page, row(2, 4), 0.25);
    await expect(told(page)).toContainText("מה עושים במעבדה?", slow);
    await press(page, "לבחור בזה");
    for (const [link, next] of [
      ["סרין", "טירוזין"],
      ["טירוזין", "גליצין"],
      ["גליצין", "אור ירוק"],
    ] as const) {
      await expect(told(page)).toContainText(`החרוז הבא: ${link}`, slow);
      for (let i = 0; i < 3 && !(await says(page)).includes(next); i++) {
        const was = await says(page);
        await walk(page, row(i, 3), 0.3);
        await press(page, "להוסיף את האותיות");
        // Three letters in another order build another link, and that is said. Otherwise the next one is asked for.
        await expect(told(page)).not.toHaveText(was, slow);
        await pace(page, 8);
        await page.waitForTimeout(2500);
      }
      await expect(told(page)).toContainText(next, slow);
    }
    await shot(page, "jelly-1-green");
    await walk(page, row(1, 2), 0.3);
    await press(page, "להחליף את האות");
    await expect(told(page)).toContainText("אור כחול", slow);
    await page.waitForTimeout(2500);
    await shot(page, "jelly-2-blue");
    await walk(page, row(0, 2), 0.3);
    await press(page, "להחליף את האות");
    await expect(told(page)).toContainText("אותו אור", slow);
    await walk(page, before(0, 5.4), 0.3);
    await press(page, "לבחור משהו אחר");
    await expect(told(page)).toContainText("מה עושים במעבדה?", slow);
    await walk(page, before(-6, 8));
    await expect(told(page)).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("one copies the coil, and sees what another letter does in the end", async ({ page }) => {
    const errors = watch(page);
    await page.goto("/#/place/biology");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await walk(page, before(1, 7));
    await walk(page, row(3, 4), 0.25);
    await expect(told(page)).toContainText("מה עושים במעבדה?", slow);
    await press(page, "לבחור בזה");
    await expect(told(page)).toContainText("הסליל נפתח", slow);
    const fits = { A: 1, T: 0, G: 3, C: 2 } as const;
    for (let i = 0; i < 12 && !/נהיה שניים/.test(await says(page)); i++) {
      const letter = /מול ([ATGC])\?/.exec(await says(page))?.[1] as keyof typeof fits;
      await walk(page, row(fits[letter], 4), 0.25);
      await press(page, "להכניס את האות");
      await pace(page, 8);
      await page.waitForTimeout(2500);
      // It is there: one may send again, or that was the last one. The same letter may wait twice, so words don't tell.
      const again = page.getByRole("button", { name: "להכניס את האות", exact: true, disabled: false });
      await expect
        .poll(async () => /נהיה שניים/.test(await says(page)) || (await again.count()) > 0, slow)
        .toBe(true);
    }
    await expect(told(page)).toContainText("סליל אחד נהיה שניים", slow);
    await shot(page, "copy-1-two");
    await walk(page, row(0, 1), 0.3);
    await press(page, "הלאה");
    await expect(told(page)).toContainText("אות אחרת", slow);
    await press(page, "הלאה");
    await expect(told(page)).toContainText("עוברת הלאה", slow);
    await shot(page, "copy-2-family");
    await press(page, "הלאה");
    await expect(told(page)).toContainText("עיניים", slow);
    await walk(page, before(-6, 8));
    await expect(told(page)).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("one sets how much melanin there is, and it is balanced with the sun", async ({ page }) => {
    const errors = watch(page);
    await page.goto("/#/place/biology");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await walk(page, before(-1, 7));
    await walk(page, row(1, 4), 0.25);
    await expect(told(page)).toContainText("מה עושים במעבדה?", slow);
    await press(page, "לבחור בזה");
    await expect(told(page)).toContainText("מה משנים היום?", slow);
    await walk(page, row(3, 4), 0.25);
    await press(page, "לבחור בזה");
    await expect(told(page)).toContainText("מלנין", slow);
    await walk(page, row(1, 3, 0.4), 0.3);
    await expect(told(page)).toContainText("שמש חזקה", slow);
    await press(page, "לשנות את הכמות");
    const much = page.getByRole("group", { name: "כמה מלנין" });
    await expect(much).toBeVisible(slow);
    for (let i = 0; i < 10; i++) await much.getByRole("button", { name: "פחות עשר" }).press("Enter");
    await expect(told(page)).toContainText("עובר הרבה אור", slow);
    for (let i = 0; i < 10; i++) await much.getByRole("button", { name: "עוד עשר" }).press("Enter");
    await expect(told(page)).toContainText("יש איזון", slow);
    await shot(page, "sun-1-balance");
    // The stick is back at once, and one may always go.
    await press(page, "זהו, סיימתי לשנות");
    await expect(much).toHaveCount(0);
    await walk(page, row(2, 3, 0.4), 0.3);
    await expect(told(page)).toContainText("עובר מעט אור", slow);
    await walk(page, before(-6, 8));
    await expect(told(page)).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});

test.describe("the table of experiments", () => {
  test.setTimeout(900_000);
  test.beforeEach(({ page }) => quick(page));
  /** The circles before the table, from the left. In a low picture they lie nearer to it, and further apart. */
  const circles = (page: Page, many: 2 | 3 | 4) => {
    const { width, height } = page.viewportSize() as { width: number; height: number };
    const up = width < height;
    const apart = { 2: 1.38, 3: 1.06, 4: 0.78 }[many] * (up ? 1 : 1.24);
    return Array.from(
      { length: many },
      (_, i) => [up ? -7.5 : -8.75, 22.75 - (i - (many - 1) / 2) * apart] as const,
    );
  };
  const open = async (page: Page) => {
    await page.goto("/#/place/chemistry");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await walk(page, [-6.6, 22.75]);
  };

  test("one brings the bowl to the middle, says what is in it, and goes on", async ({ page }) => {
    const errors = watch(page);
    await open(page);
    await expect(told(page)).toContainText("להגיע לירוק", slow);
    await page.waitForTimeout(1500);
    await shot(page, "table-1-on");
    const [acid, base] = circles(page, 2);
    const sour = /בקערה יש חומצה/.test(await says(page));
    const [other, same] = sour ? [base, acid] : [acid, base];
    // More of the same, and one is told what is missing.
    await walk(page, same ?? [0, 0], 0.3);
    await does(page, "להוסיף לקערה");
    await expect(told(page)).toContainText("צריך את ההפך", slow);
    await shot(page, "table-2-more");
    await walk(page, other ?? [0, 0], 0.3);
    await expect(told(page)).toContainText("להגיע לירוק", slow);
    // Each part that goes in changes what is said, and after the last one it is asked what there is. One waits for that,
    // or the last press would already answer.
    for (let i = 0; i < 6 && !/מה יש עכשיו/.test(await says(page)); i++) {
      const before = await says(page);
      await hits(page, "להוסיף לקערה");
      await expect(told(page)).not.toHaveText(before, slow);
    }
    await expect(told(page)).toContainText("מה יש עכשיו בקערה", slow);
    await page.waitForTimeout(1500);
    await shot(page, "table-3-why");
    await tries(page, circles(page, 3), /✓/, { near: 0.3 });
    await shot(page, "table-4-done");
    await press(page, "הבא");
    await expect(told(page)).toContainText("להגיע לירוק", slow);
    // One may leave in the middle, and the street is as it was.
    await walk(page, [-1, 22.7]);
    await expect(told(page)).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  for (const [id, level, asks, many] of [
    ["count", 1, "צריך?", 4],
    ["before", 2, "הייתה בהתחלה", 4],
    ["metals", 3, "בחומצה?", 3],
    ["unknown", 4, "מתכת בלי שם", 3],
    ["foam", 5, "הקצף", 2],
    ["silver", 6, "יגדל כסף", 2],
  ] as const)
    test(`the experiment "${id}": one guesses, sees it, and finds the way to its end`, async ({ page }) => {
      const errors = watch(page);
      // Of the metals, those where three are there.
      await remembers(
        page,
        "experiment-table",
        level,
        id === "metals" ? ["metals-20", "metals-22", "metals-23"] : [],
      );
      await open(page);
      await expect(told(page)).toContainText(asks, slow);
      await page.waitForTimeout(1500);
      await shot(page, `table-${level + 4}-${id}-1`);
      const all = circles(page, many);
      const over = /✓|מאיפה|מה קרה/;
      for (let i = 0; i < 20 && !over.test(await says(page)); i++) {
        await walk(page, all[i % all.length] ?? [0, 0], 0.3);
        const go = page.getByRole("button", { name: "לבחור בדרך הזאת", exact: true, disabled: false });
        const before = await says(page);
        // A circle that was tried is closed, and so are all of them as long as one still looks at what came of it.
        if (await go.count()) {
          await hits(page, "לבחור בדרך הזאת");
          await expect(told(page)).not.toHaveText(before, slow);
        } else await page.waitForTimeout(1500);
        if (i < 2) await shot(page, `table-${level + 4}-${id}-${i + 2}`);
      }
      if (!/✓/.test(await says(page))) await tries(page, circles(page, 3), /✓/, { near: 0.3 });
      await expect(told(page)).toContainText("✓", slow);
      await shot(page, `table-${level + 4}-${id}-4`);
      expect(errors).toEqual([]);
    });
});

test.describe("the board in the square", () => {
  test.setTimeout(900_000);
  test.beforeEach(({ page }) => quick(page));
  /** From the board: to its right, and towards whoever looks at it. */
  const at = (right: number, near: number) => {
    const [c, s] = [Math.cos(-0.45), Math.sin(-0.45)];
    return [9.4 + right * c + near * s, 9.6 - right * s + near * c] as const;
  };

  test("one finds the number, says where to begin, and the gates stay free", async ({ page }) => {
    const errors = watch(page);
    await page.goto("/#/place/square");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await walk(page, at(0, 3.4));
    await expect(told(page)).toContainText("כמה שווה", slow);
    await shot(page, "square-3-on");
    await tries(
      page,
      [-1, 1, 0].map((i) => at(i * 1.7, 2.75)),
      /מתחילים/,
    );
    await shot(page, "square-4-where");
    await tries(
      page,
      [1, -1].map((i) => at(i * 1.4, 2.85)),
      /✓ מתחילים/,
    );
    await press(page, "הבא");
    await expect(told(page)).toContainText("כמה שווה", slow);
    await walk(page, [4, 15.5]);
    await expect(told(page)).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});
