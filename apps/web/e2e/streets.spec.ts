import { expect, type Page, test } from "@playwright/test";
import { experiments } from "../../../games/street-tasks/src/logic/made/table";
import { pace, quick } from "./pace";
import {
  does,
  hits,
  looksAtAnother,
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
  ["body", "היכל השלדים", [0, 2]],
  ["chemistry", "רחוב הכימיה", [-3.4, 22.7]],
  ["countries", "רחוב הארצות", [0, 14]],
  ["square", "כיכר המזרקה", [5, 15]],
  ["math", "חצר המתמטיקה", [0, -2]],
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

test.describe("the hall of skeletons", () => {
  test.setTimeout(900_000);
  test.beforeEach(({ page }) => quick(page));
  /** Where each bone that is asked for lies in the plate, on its right side. */
  const LIES: Record<string, readonly [number, number]> = {
    "עצם הירך": [0.85, -7.8],
    "עצם הזרוע": [1.78, -11.9],
    "עצמות כף היד": [3.55, -10.1],
    הצלעות: [0.67, -11.5],
    הגולגולת: [0, -14.4],
  };

  test("one comes from the garden, finds a bone in everybody, walks to the heart, and goes back", async ({
    page,
  }) => {
    const errors = watch(page);
    await page.goto("/#/place/biology");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await walk(page, [-7.4, 17.6]);
    await walk(page, [-14.1, 13], 0.4);
    await shot(page, "body-3-gate");
    await page.getByRole("button", { name: "להיכנס אל היכל השלדים" }).click();
    await expect(page).toHaveURL(/#\/place\/body$/, slow);
    await expect(page.getByRole("heading", { name: "היכל השלדים", exact: true })).toBeVisible(slow);
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await shot(page, "body-4-in");

    // On the plate one is asked for a bone. Another one only says its name.
    await walk(page, [0, -4.6]);
    await expect(told(page)).toContainText("איפה עצם הירך?", slow);
    await walk(page, [1.03, -6.6], 0.25);
    await expect(told(page)).toContainText("שוקה ושוקית", slow);
    await shot(page, "body-5-another");
    await walk(page, LIES["עצם הירך"] ?? [0, 0], 0.25);
    await expect(told(page)).toContainText("✓ עצם הירך", slow);
    await page.waitForTimeout(1500);
    await shot(page, "body-6-found");
    await press(page, "הבא");
    await expect(told(page)).toContainText("הכלב", slow);
    await press(page, "הבא");
    await expect(told(page)).toContainText("איפה", slow);
    await shot(page, "body-7-next");
    await looksAtAnother(page, (i) => shot(page, `body-${i}`));
    const asked = await says(page);
    const next = Object.keys(LIES).find((name) => name !== "עצם הירך" && asked.includes(name));
    expect(next, asked).toBeTruthy();
    await walk(page, LIES[next ?? ""] ?? [0, 0], 0.25);
    await expect(told(page)).toContainText(`✓ ${next}`, slow);

    // Nobody has to finish: one walks on to the heart, to a niche and back to the gate.
    for (const [name, to] of [
      ["", [0, -16.8]],
      ["heart", [0, -21.5]],
      ["brain", [4.9, -27]],
      ["", [0, -21.5]],
      ["", [-5.6, -21.5]],
      ["cell", [-8.2, -24.2]],
      ["", [-5.6, -21.5]],
      ["", [0, -21.5]],
      ["", [0, 2]],
      ["back", [0, 8]],
    ] as const) {
      await walk(page, to, name ? 0.5 : 0.6);
      if (name) await shot(page, `body-8-${name}`);
    }
    await expect(page.getByRole("button", { name: "להיכנס אל הגן החי" })).toBeVisible(slow);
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
    await looksAtAnother(page, (i) => shot(page, `times-${i}`));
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

  test("after two mistakes one may take another one, and nothing is counted", async ({ page }) => {
    const errors = watch(page);
    await page.goto("/#/place/times");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await walk(page, stone(9, 9));
    await expect(told(page)).toContainText("להדליק", slow);
    const asked = async () => /להדליק (\d+)/.exec(await says(page))?.[1];
    const first = await asked();
    for (const columns of [9, 8]) {
      await walk(page, stone(9, columns), 0.25);
      await does(page, "להדליק");
    }
    await page.getByRole("button", { name: "עזרה", exact: true }).click();
    await shot(page, "times-help-easier");
    await press(page, "תרגיל אחר, קל יותר");
    await expect(told(page)).toContainText(/להדליק \d+/, slow);
    expect(await asked()).not.toBe(first);
    // One isn't asked to go on and on: the offer waits for two mistakes again.
    await page.getByRole("button", { name: "עזרה", exact: true }).click();
    await expect(page.getByRole("button", { name: "לראות דוגמה דומה", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "תרגיל אחר, קל יותר", exact: true })).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});

test.describe("the fruit stand", () => {
  test.setTimeout(900_000);
  test.beforeEach(({ page }) => quick(page));
  /** A point before the stand, to its right and towards whoever looks at it. */
  const before = (side: number, near: number) =>
    [9.4 + side * 0.814 - near * 0.581, 1.2 + side * 0.581 + near * 0.814] as const;
  const three = [-1.68, 0, 1.68].map((x) => before(x, 5.2));
  /** Packs the box, and says what it is called when it was turned. */
  const packs = async (page: Page) => {
    await tries(page, three, /סובבנו את הארגז/, { name: "לארוז", near: 0.3 });
    await tries(page, three, /✓ .*=/, { near: 0.3 });
  };

  test("one packs a box, squeezes an orange for the monkey, and shares a melon that a finger cuts", async ({
    page,
  }) => {
    const errors = watch(page);
    await page.goto("/#/place/times");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await walk(page, before(0, 7.6), 0.4);
    await expect(told(page)).toContainText(/לארוז \d+ תפוזים/, slow);
    await shot(page, "fruit-1-empty");
    await packs(page);
    await expect(told(page)).toContainText("לוקחים תפוז אחד", slow);
    await page.waitForTimeout(2500);
    await shot(page, "fruit-2-solved");
    await does(page, "לקחת אחד");
    await presses(page, "לסחוט", /הכוס מלאה/);
    await does(page, "להגיש לקוף");
    await expect(told(page)).toContainText("מיץ טרי", slow);
    await shot(page, "fruit-3-juice");
    await press(page, "הבא");
    // The same stand has melons now.
    await expect(told(page)).toContainText(/לארוז \d+ אבטיחים/, slow);
    await packs(page);
    await expect(told(page)).toContainText("לוקחים אבטיח אחד", slow);
    await does(page, "לקחת אחד");
    await expect(
      page.getByRole("button", { name: "לחתוך לשניים", exact: true, disabled: false }),
    ).toBeVisible(slow);
    await page.waitForTimeout(1500);
    await shot(page, "fruit-4-knife");
    // A finger goes over it, and the camera stays where it is.
    const { width, height } = page.viewportSize() ?? { width: 360, height: 780 };
    const at = (x: number, y: number) => [width * x, height * y] as const;
    const [from, to] = width > height ? [at(0.42, 0.6), at(0.58, 0.74)] : [at(0.3, 0.57), at(0.74, 0.74)];
    await page.mouse.move(...from);
    await page.mouse.down();
    await page.mouse.move(...to, { steps: 8 });
    await page.mouse.up();
    await expect(told(page)).toContainText("יש שני חצאים", slow);
    await does(page, "חצי לכל אחד");
    await expect(told(page)).toContainText("אבטיח שלם נאכל", slow);
    await shot(page, "fruit-5-halves");
    await press(page, "הבא");
    // Oranges again. Whoever was never wrong is a level higher now, and is asked something else about them.
    await expect(told(page)).toContainText(/לארוז \d+ תפוזים|עכשיו רק|כמה תפוזים/, slow);
    // Nothing holds one there, and the board of the house is there as before.
    await walk(page, [0, -2]);
    await expect(told(page)).toContainText("להדליק", slow);
    expect(errors).toEqual([]);
  });
});

test.describe("the cart with the apples", () => {
  test.setTimeout(900_000);
  test.beforeEach(({ page }) => quick(page));
  /** A point before the cart, to its right and towards whoever looks at it. */
  const before = (side: number, near: number) =>
    [-9.6 + side * 0.362 + near * 0.932, 15.8 - side * 0.932 + near * 0.362] as const;
  const three = [-1.68, 0, 1.68].map((x) => before(x, 5.2));

  test("a monkey takes some, one finds out how many are left, throws it an apple, and finds a star in the next", async ({
    page,
  }) => {
    const errors = watch(page);
    await page.goto("/#/place/times");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await walk(page, before(0, 7.6), 0.4);
    await expect(told(page)).toContainText(/היו \d+, והקוף לקח \d+/, slow);
    await shot(page, "apples-1-full");
    await page.waitForTimeout(6000);
    await shot(page, "apples-2-cloth");
    await tries(page, three, /איזה חיבור בודק/, { near: 0.3 });
    await shot(page, "apples-3-left");
    await tries(page, three, /לוקחים תפוח אחד/, { near: 0.3 });
    await does(page, "לקחת אחד");
    await does(page, "לזרוק לקוף");
    await expect(told(page)).toContainText(/\d+ באוויר/, slow);
    await shot(page, "apples-4-juggles");
    await press(page, "הבא");
    await expect(told(page)).toContainText(/היו \d+, והקוף לקח \d+/, slow);
    // This time it is another one. Whoever was never wrong is a level higher now, and is asked something else.
    await tries(page, three, /✓/, { near: 0.3 });
    await tries(page, three, /יש בתוכו הפתעה/, { near: 0.3 });
    await does(page, "לקחת אחד");
    await does(page, "לפתוח");
    await expect(told(page)).toContainText("כוכב של חמישה זרעים", slow);
    await shot(page, "apples-5-star");
    await does(page, "לזרוק לקוף");
    await expect(told(page)).toContainText("חצי לך, וחצי לקוף", slow);
    // Nothing holds one there, and the board of the house is there as before.
    await walk(page, [0, 6]);
    await walk(page, [0, -2]);
    await expect(told(page)).toContainText("להדליק", slow);
    expect(errors).toEqual([]);
  });
});

test.describe("the stand with the strawberries", () => {
  test.setTimeout(900_000);
  test.beforeEach(({ page }) => quick(page));
  /** A point before the stand, to its right and towards whoever looks at it. */
  const before = (side: number, near: number) =>
    [11.1 + side * 0.315 - near * 0.949, 14.4 + side * 0.949 + near * 0.315] as const;
  const three = [-1.68, 0, 1.68].map((x) => before(x, 5.2));

  test("one packs the baskets into a box, and dips a strawberry into chocolate", async ({ page }) => {
    const errors = watch(page);
    await page.goto("/#/place/times");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await walk(page, before(0, 7.6), 0.4);
    await expect(told(page)).toContainText(/אורזים \d+ ועוד \d+ תותים/, slow);
    await shot(page, "berries-1-baskets");
    await tries(page, three, /✓/, { near: 0.3 });
    await page.waitForTimeout(6000);
    await shot(page, "berries-2-packed");
    await tries(page, three, /לוקחים תות/, { near: 0.3 });
    await does(page, "לקחת אחד");
    await does(page, "לטבול בשוקולד");
    await expect(told(page)).toContainText("תות בשוקולד", slow);
    await shot(page, "berries-3-chocolate");
    await press(page, "הבא");
    await expect(told(page)).toContainText(/אורזים \d+ ועוד \d+/, slow);
    await shot(page, "berries-4-next");
    // Nothing holds one there, and the board of the house is there as before.
    await walk(page, [0, 6]);
    await walk(page, [0, -2]);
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
    await looksAtAnother(page, (i) => shot(page, `harbour-${i}`));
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

test.describe("the boats at the quay", () => {
  test.setTimeout(600_000);
  test.beforeEach(({ page }) => quick(page));

  test("one calls boats until no barrel is left, and says how one reckons it", async ({ page }) => {
    const errors = watch(page);
    await page.goto("/#/place/harbour");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await walk(page, [-13, 16.9], 0.4);
    await expect(told(page)).toContainText(/\d+ חביות, \d בכל סירה/, slow);
    await shot(page, "ferry-1-on");
    await looksAtAnother(page, (i) => shot(page, `ferry-${i}`));
    const three = [-1.68, 0, 1.68].map((x) => [-13 + x, 15.05] as const);
    await tries(page, three, /✓ .*(חישבנו|בודקים)/, { name: "להזמין סירות", near: 0.3 });
    await shot(page, "ferry-2-loaded");
    // While it asks how one reckons it, the sum is there already.
    await tries(page, three, /✓ .*(ולכן|הפעם)/, { near: 0.3 });
    await press(page, "הבא");
    await expect(told(page)).toContainText(/\d+ חביות, \d בכל סירה/, slow);
    // Nothing holds one there, and the carts are where they were.
    await walk(page, [0, 16.3]);
    await expect(told(page)).toContainText("לחלק", slow);
    expect(errors).toEqual([]);
  });
});

test.describe("the pots in the garden", () => {
  test.setTimeout(1_000_000);
  test.beforeEach(({ page }) => quick(page));

  test("one changes one thing, seven nights go by, and one says what came of it", async ({ page }) => {
    const errors = watch(page);
    await page.goto("/#/place/biology");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await walk(page, [-1.6, 11.3], 0.4);
    await expect(told(page)).toContainText("צמח צריך", slow);
    await shot(page, "pots-1-on");
    await looksAtAnother(page, (i) => shot(page, `pots-${i}`));
    const three = [-1.68, 0, 1.68].map((x) => [-1.6 + x, 9.1] as const);
    await tries(page, three, /✓ ב/, {
      name: "להעביר שבעה לילות",
      near: 0.3,
      meanwhile: "עוברים שבעה לילות",
    });
    await shot(page, "pots-2-grown");
    await tries(page, three, /✓ (בחושך|המים|בקור צמחים)/, { near: 0.3 });
    await press(page, "הבא");
    await expect(told(page)).toContainText("צמח צריך", slow);
    // Nothing holds one there, and the ladder is where it was.
    await walk(page, [0, 0]);
    await expect(told(page)).toHaveCount(0, slow);
    expect(errors).toEqual([]);
  });
});

test.describe("what one learns beside the pots", () => {
  test.setTimeout(900_000);
  test.beforeEach(({ page }) => quick(page));

  test("one guesses, opens the points at the sides, goes forth and back, and on to the rain", async ({
    page,
  }) => {
    const errors = watch(page);
    await page.goto("/#/place/biology");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await walk(page, [-1.6, 11.3], 0.4);
    await expect(told(page)).toContainText("צמח צריך", slow);
    const pots = [-1.68, 0, 1.68].map((x) => [-1.6 + x, 9.1] as const);
    await tries(page, pots, /✓ ב/, {
      name: "להעביר שבעה לילות",
      near: 0.3,
      meanwhile: "עוברים שבעה לילות",
    });
    const sign = page.getByRole("button", { name: "הסבר על הצמחים" });
    await expect(sign).toHaveCount(0);
    await tries(page, pots, /✓ (בחושך|המים|בקור צמחים)/, { near: 0.3 });
    await sign.click(slow);
    await expect(told(page)).toContainText("מי ירגיש כאן בבית?", slow);
    await page.waitForTimeout(4000);
    await shot(page, "plants-1-guess");
    // What cannot be pressed is seen at once, and not only at the end.
    for (const name of ["לסגור את ההסבר", "גבעול", "אור"])
      await page.getByRole("button", { name, exact: true }).click({ trial: true, timeout: 60_000 });
    // A point opens over the plants, and the same press closes it.
    await page.getByRole("button", { name: "גבעול", exact: true }).click();
    await expect(told(page)).toContainText("מה יש בתוך גבעול עבה?", slow);
    await page.waitForTimeout(2500);
    await shot(page, "plants-2-point");
    await page.getByRole("button", { name: "גבעול", exact: true }).click();
    await expect(told(page)).toContainText("מי ירגיש כאן בבית?", slow);
    const three = [-1.4, 0, 1.4].map((x) => [-1.6 + x, 9.5] as const);
    await tries(page, three, /✓ הקקטוס/, { near: 0.3 });
    await expect(page.getByRole("button", { name: "גבעול", exact: true })).toHaveCount(0);
    await press(page, "הבא");
    await expect(told(page)).toContainText("למה הוא גבוה וחיוור?", slow);
    await press(page, "לחזור צעד");
    await expect(told(page)).toContainText("✓ הקקטוס", slow);
    await press(page, "הבא");
    await press(page, "הבא");
    await expect(told(page)).toContainText("איך עלה מכין לעצמו אוכל?", slow);
    await page.waitForTimeout(3000);
    await shot(page, "plants-3-sugar");
    await press(page, "הבא");
    await expect(told(page)).toContainText("באיזה חום", slow);
    // The step back stands clear of the points, in every size.
    const box = async (name: string) =>
      (await page.getByRole("button", { name, exact: true }).boundingBox()) as {
        x: number;
        y: number;
        width: number;
        height: number;
      };
    await walk(page, three[2] as [number, number], 0.3);
    const back = await box("לחזור צעד");
    for (const name of ["אדמה", "חום", "לבחור בדרך הזאת"]) {
      const one = await box(name);
      expect(
        back.x + back.width <= one.x ||
          one.x + one.width <= back.x ||
          back.y + back.height <= one.y ||
          one.y + one.height <= back.y,
        `${name} ${JSON.stringify([back, one])}`,
      ).toBe(true);
    }
    await tries(page, three, /✓ ב-27/, { near: 0.3 });
    await press(page, "הבא");
    await expect(told(page)).toContainText("למה יותר מדי מים מזיקים?", slow);
    // It closes in every state, and then the pots are there as they were.
    await press(page, "לסגור את ההסבר");
    await expect(told(page)).toContainText("✓", slow);
    await sign.click(slow);
    for (let i = 0; i < 5; i++) await press(page, "הבא");
    await expect(told(page)).toContainText("לאן ממשיכים?", slow);
    await walk(page, [-0.2, 9.5], 0.3);
    await press(page, "אל מעגל הגשם");
    await expect(page).toHaveURL(/rain/, slow);
    expect(errors).toEqual([]);
  });
});

test.describe("the jets in the square", () => {
  test.setTimeout(600_000);
  test.beforeEach(({ page }) => quick(page));

  test("the jets come one by one, and one finds the next one and the one after it alone", async ({
    page,
  }) => {
    const errors = watch(page);
    await page.goto("/#/place/square");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await walk(page, [0, 8.9], 0.4);
    // It is asked only after they came, one by one.
    await expect(told(page)).toContainText("מה הגובה של הסילון הבא", slow);
    await shot(page, "jets-1-on");
    await looksAtAnother(page, (i) => shot(page, `jets-${i}`));
    const three = [-1.68, 0, 1.68].map((x) => [x, 6.25] as const);
    await tries(page, three, /✓ \d+\. ומה יבוא אחריו/, { name: "להעלות את המים", near: 0.3 });
    await shot(page, "jets-2-right");
    await tries(page, three, /✓ מצאת את הכלל/, { near: 0.3 });
    await press(page, "הבא");
    await expect(told(page)).toContainText("מה הגובה של הסילון", slow);
    // Nothing holds one there. On the other side the cauldron stands in the straight way.
    await walk(page, [-3, 13.5]);
    await expect(told(page)).toHaveCount(0, slow);
    expect(errors).toEqual([]);
  });
});

test.describe("what time it is there", () => {
  test.setTimeout(900_000);
  test.beforeEach(({ page }) => quick(page));
  /** Before the map, so far to the right of its middle. */
  const before = (aside: number) =>
    [
      -5.8 + aside * Math.cos(0.32) + 2.8 * Math.sin(0.32),
      9.8 - aside * Math.sin(0.32) + 2.8 * Math.cos(0.32),
    ] as const;

  test("one walks from line to line, finds an hour, and says how one knows", async ({ page }) => {
    const errors = watch(page);
    await page.goto("/#/place/countries");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await walk(page, before(0), 0.3);
    await expect(told(page)).toContainText("עכשיו", slow);
    await shot(page, "hours-1-map");
    await looksAtAnother(page, (i) => shot(page, `hours-${i}`));
    for (const aside of [-2.44, 0, 2.44]) {
      if (!(await says(page)).includes("עכשיו")) break;
      await walk(page, before(aside), 0.3);
      await does(page, "כאן");
      await expect(told(page)).not.toContainText("איפה", slow);
    }
    await expect(told(page)).toContainText("ומזרחה משם", slow);
    await shot(page, "hours-2-why");
    await tries(page, [-2.05, 0, 2.05].map(before), /✓ מזרחה השעה מאוחרת/);
    await press(page, "הבא");
    await expect(told(page)).toContainText("איפה", slow);
    // Nothing holds one there, and on the way one is asked about the plants.
    await walk(page, [1, 15]);
    await expect(told(page)).not.toContainText(/השמש|מזרח|מערב/, slow);
    expect(errors).toEqual([]);
  });
});

test.describe("the map that lies", () => {
  test.setTimeout(900_000);
  test.beforeEach(({ page }) => quick(page));
  /** Before the map, so far to the right of its middle. */
  const before = (aside: number) => [11.1 - 2.9, 13.3 + aside] as const;

  test("one finds which land is larger on the globe, and says why the map shows it so", async ({ page }) => {
    const errors = watch(page);
    await page.goto("/#/place/countries");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await walk(page, before(0), 0.3);
    await expect(told(page)).toContainText("מי באמת גדולה יותר", slow);
    await shot(page, "sizes-1-map");
    await looksAtAnother(page, (i) => shot(page, `sizes-${i}`));
    await tries(page, [-1.85, 0, 1.85].map(before), /✓ .*למה המפה מטעה/);
    await shot(page, "sizes-2-peeled");
    await tries(page, [-1.85, 0, 1.85].map(before), /✓ סגרו רווחים/);
    await press(page, "הבא");
    await expect(told(page)).toContainText(/גדולה/, slow);
    // Nothing holds one there.
    await walk(page, [0, 14]);
    await expect(told(page)).not.toContainText(/גדולה/, slow);
    expect(errors).toEqual([]);
  });
});

test.describe("the map, the compass and the treasure", () => {
  test.setTimeout(900_000);
  test.beforeEach(({ page }) => quick(page));
  /** The middle of a step of the field: so many to the east and to the south. */
  const step = (c: number, r: number) => [5.95 + (c - 2) * 1.14, -17.1 + (r - 3) * 1.02] as const;
  const reasons = [-1.75, 0, 1.75].map((x) => [5.95 + x, -16.9 + 3.5] as const);
  /** Whoever meets the tent there stops, and doesn't push against it for minutes. */
  const reaches = async (page: Page, [x, z]: readonly [number, number]) => {
    for (let i = 0; i < 3; i++) {
      await walk(page, [x, z], 0.25, true);
      const at = await where(page);
      if (at && Math.hypot(x - at.x, z - at.z) < 0.4) return true;
    }
    return false;
  };

  test("one digs, hears to which side it is, finds it, and says where one went", async ({ page }) => {
    const errors = watch(page);
    await page.goto("/#/place/countries");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    // Along the way first: the earth in the sun stands between here and there.
    await walk(page, [0, -12.5]);
    await walk(page, [5.95, -13.4], 0.3);
    await expect(told(page)).toContainText("האוצר ב-X", slow);
    await shot(page, "trove-1-map");
    await looksAtAnother(page, (i) => shot(page, `trove-${i}`));
    // Somebody who doesn't read the map goes by what is said after each miss.
    let [west, east, north, south] = [0, 4, 0, 6];
    for (let i = 0; i < 12 && !(await says(page)).includes("✓"); i++) {
      let [c, r] = [Math.floor((west + east) / 2), Math.floor((north + south) / 2)];
      for (const [dc, dr] of [
        [0, 0],
        [1, 0],
        [0, 1],
        [-1, 0],
        [0, -1],
      ] as const) {
        if (c + dc < west || c + dc > east || r + dr < north || r + dr > south) continue;
        if (!(await reaches(page, step(c + dc, r + dr)))) continue;
        [c, r] = [c + dc, r + dr];
        // Nobody digs under the tent.
        if (await page.getByRole("button", { name: "לחפור כאן", exact: true }).isEnabled()) break;
      }
      await does(page, "לחפור כאן");
      if (i === 0) await shot(page, "trove-2-dug");
      const said = await says(page);
      if (said.includes("✓")) break;
      north = said.includes("דרומה") ? r + 1 : said.includes("צפונה") ? north : r;
      south = said.includes("צפונה") ? r - 1 : said.includes("דרומה") ? south : r;
      west = said.includes("מזרחה") ? c + 1 : said.includes("מערבה") ? west : c;
      east = said.includes("מערבה") ? c - 1 : said.includes("מזרחה") ? east : c;
    }
    await expect(told(page)).toContainText("✓ האוצר!", slow);
    await shot(page, "trove-3-found");
    // The tent may stand right on the way to the circles, in another place each time, and a player walks around it.
    const [, edge] = reasons[0] ?? [0, 0];
    const from = (await where(page)) ?? { x: 0, z: 0 };
    for (const aside of [0, 1.2, -1.2, 2.4, -2.4]) {
      // Not out of the field: whoever leaves it isn't asked any more, and begins again only from its middle.
      const x = Math.min(Math.max(from.x + aside, 5.95 - 2.6), 5.95 + 2.6);
      await walk(page, [x, from.z], 0.3, true);
      await walk(page, [x, edge], 0.3, true);
      if (((await where(page))?.z ?? 0) > edge - 0.5) break;
    }
    // Sliding around what stands there one may come out of the field all the same, and begins again only from its middle.
    await walk(page, reasons[1] ?? [0, edge], 0.3, true);
    await expect(told(page)).toContainText("✓ האוצר!", slow);
    await tries(page, reasons, /✓ הלכנו/, { near: 0.3 });
    await press(page, "הבא");
    await expect(told(page)).not.toContainText("✓", slow);
    // Nothing holds one there.
    await walk(page, [0, -12]);
    await expect(told(page)).not.toContainText(/האוצר|מהדגל|מהאוהל|מהמזחלת/, slow);
    expect(errors).toEqual([]);
  });
});

test.describe("an island and its map", () => {
  test.setTimeout(600_000);
  test.beforeEach(({ page }) => quick(page));
  const three = [1.85, 0, -1.85].map((x) => [-6.2, 1.1 + x] as const);

  test("one finds the map of the island, and says what its lines are", async ({ page }) => {
    const errors = watch(page);
    await page.goto("/#/place/countries");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    // Along the way first: the board of the flights stands between here and there.
    await walk(page, [0, 1]);
    await walk(page, [-6, 1.1], 0.4);
    await expect(told(page)).toContainText("איזו מפה היא של האי הזה?", slow);
    await shot(page, "heights-1-island");
    await looksAtAnother(page, (i) => shot(page, `heights-${i}`));
    await tries(page, three, /✓ זאת המפה/, { near: 0.3 });
    await shot(page, "heights-2-map");
    await tries(page, three, /✓ כל קו הוא גובה אחד/, { near: 0.3 });
    await shot(page, "heights-3-sea");
    await press(page, "הבא");
    await expect(told(page)).not.toContainText("✓", slow);
    // Nothing holds one there.
    await walk(page, [0, 1]);
    await expect(told(page)).not.toContainText(/האי הזה/, slow);
    expect(errors).toEqual([]);
  });
});

test.describe("the plates of the ground", () => {
  test.setTimeout(600_000);
  test.beforeEach(({ page }) => quick(page));
  const three = [-1.85, 0, 1.85].map((x) => [6.1, -9.9 + x] as const);

  test("one moves the plates until it is as it is there, and says what came of it", async ({ page }) => {
    const errors = watch(page);
    await page.goto("/#/place/countries");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await walk(page, [0, -9.9]);
    await walk(page, [6, -9.9], 0.4);
    await expect(told(page)).toContainText(/^איך (נולדו|נפתח|נשבר)/, slow);
    await shot(page, "plates-1-still");
    await looksAtAnother(page, (i) => shot(page, `plates-${i}`));
    // A finger always turns the camera, and it comes back by itself to what is asked.
    const straight = (await where(page))?.ahead ?? 0;
    const turned = async () => Math.abs(((await where(page))?.ahead ?? 0) - straight);
    const { width, height } = page.viewportSize() ?? { width: 360, height: 780 };
    await page.mouse.move(width / 2, height * 0.45);
    await page.mouse.down();
    await page.mouse.move(width / 2 + 90, height * 0.45, { steps: 6 });
    await expect.poll(turned, slow).toBeGreaterThan(0.3);
    await shot(page, "plates-1-turned");
    await page.mouse.up();
    await expect.poll(turned, slow).toBeLessThan(0.05);
    await tries(page, three, /✓ (נולד הר|נפתח בקע|הכביש נשבר)/, { near: 0.3 });
    await shot(page, "plates-2-moved");
    await tries(page, three, /✓ (השכבות התקפלו|סלע לוהט|הם החליקו)/, { near: 0.3 });
    await press(page, "הבא");
    await expect(told(page)).not.toContainText("✓", slow);
    // Nothing holds one there.
    await walk(page, [0, -9.9]);
    await expect(told(page)).not.toContainText(/איך (נולדו|נפתח|נשבר)|נדחפת|מתרחק|לוח מחליק/, slow);
    expect(errors).toEqual([]);
  });
});

test.describe("the doors of the geometry", () => {
  test.setTimeout(600_000);
  test.beforeEach(({ page }) => quick(page));

  test("one walks through a shape, sees what it is, and says how one knows", async ({ page }) => {
    const errors = watch(page);
    await page.goto("/#/place/geometry");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await walk(page, [0, 6.1], 0.3);
    await expect(told(page)).toContainText(/עוברים בשער/, slow);
    await shot(page, "doors-1-three");
    await looksAtAnother(page, (i) => shot(page, `doors-${i}`));
    // Nobody has to press: one walks through the one on the left, and sees what it is.
    // A shape may stand on a side that isn't under its middle, and there is a post in the middle then.
    for (const aside of [0, -0.6, 0.5]) {
      if (/צלעות|איך יודעים/.test(await says(page))) break;
      await walk(page, [-2.72 + aside, 3.4], 0.2, true);
      await walk(page, [-2.72 + aside, 0.9], 0.3, true);
    }
    await expect(told(page)).toContainText(/צלעות|איך יודעים/, slow);
    await shot(page, "doors-2-through");
    // Back beside the doors and not between them: whoever comes back through another one has tried that one too, and then
    // its circle stays closed, as the one of the door that was walked through.
    await walk(page, [-4.9, 1.2], 0.4, true);
    await walk(page, [-4.9, 3.6], 0.4, true);
    await walk(page, [-2.72, 3.6], 0.3);
    const circles = [0, 2.72].map((x) => [x, 2.95] as const);
    if (!/איך יודעים/.test(await says(page))) await tries(page, circles, /איך יודעים/, { near: 0.3 });
    await shot(page, "doors-3-why");
    await tries(
      page,
      [-1.9, 0, 1.9].map((x) => [x, 7.25] as const),
      /^✓[^?]*$/,
      { near: 0.3 },
    );
    await press(page, "הבא");
    await expect(told(page)).toContainText(/עוברים בשער/, slow);
    await walk(page, [0, 11]);
    await expect(told(page)).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("one is asked wherever one comes to them, and a sign leads to them from where one doesn't see them", async ({
    page,
  }) => {
    const errors = watch(page);
    await page.goto("/#/place/geometry");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    const sign = page.getByRole("button", { name: "אל מכירים צורות" });
    // From the square one sees them, so no sign is needed.
    await expect(sign).toHaveCount(0);
    await walk(page, [-4.3, 5]);
    await expect(told(page)).toContainText(/עוברים בשער/, slow);
    // What a side is, and whoever has read it goes on.
    const asked = await says(page);
    const clue = page.locator(".tw-points button").last();
    await clue.click();
    await expect(clue).toHaveAttribute("aria-expanded", "true", slow);
    await expect(told(page)).not.toHaveText(asked, slow);
    await shot(page, "doors-4-clue");
    await press(page, "הבנתי, לשערים");
    await expect(told(page)).toHaveText(asked, slow);
    // Behind a house they aren't seen.
    await walk(page, [-6.6, -3]);
    await expect(sign).toBeVisible(slow);
    await shot(page, "doors-5-sign");
    await sign.click();
    await expect(told(page)).toHaveText(asked, slow);
    await expect(sign).toHaveCount(0, slow);
    expect(errors).toEqual([]);
  });
});

test.describe("in every street one knows where to go", () => {
  test.setTimeout(900_000);
  test.beforeEach(({ page }) => quick(page));
  // Turned away from it one sees nothing to learn from: the sign names the nearest, and a press leads into it.
  for (const [street, name] of [
    ["square", "מה הסילון הבא?"],
    ["harbour", "מעמיסים שווה בשווה"],
    ["biology", "ניסוי לילה"],
    ["chemistry", "שולחן הניסויים"],
    ["body", "מצאו את העצם"],
  ] as const)
    test(`a sign leads to what one learns from: ${street}`, async ({ page }) => {
      const errors = watch(page);
      await page.goto(`/#/place/${street}`);
      await expect(page.locator(".b-loading")).toBeHidden(slow);
      const sign = page.locator(".b-signpost");
      // A finger on the picture looks around.
      const { width, height } = page.viewportSize() ?? { width: 360, height: 780 };
      for (let i = 0; i < 12 && !(await sign.count()); i++) {
        await page.mouse.move(width * 0.75, height * 0.3);
        await page.mouse.down();
        await page.mouse.move(width * 0.45, height * 0.3, { steps: 4 });
        await page.mouse.up();
        await page.waitForTimeout(900);
      }
      await expect(sign).toHaveAccessibleName(`אל ${name}`, slow);
      await expect(told(page)).toHaveCount(0);
      // Whoever doesn't go there is called by the sign itself, and then it rests.
      await expect(sign).toHaveAttribute("data-next", "true", slow);
      await shot(page, `sign-${street}`);
      await sign.click();
      await expect(told(page)).toBeVisible(slow);
      await expect(sign).toHaveCount(0, slow);
      expect(errors).toEqual([]);
    });
});

test.describe("what grows in the lands", () => {
  test.setTimeout(900_000);
  test.beforeEach(({ page }) => quick(page));
  const way = (lat: number) => [0, 21 - (lat / 90) * 42] as const;
  /** Three circles in front of something beside the way, as they lie for whoever looks at it, from left to right. */
  const before = ([x, z]: readonly [number, number], side: number, near: number) => {
    const [a, b] = [-Math.sin(side), -Math.cos(side)];
    return [-1, 0, 1].map((i) => [x - a * near - b * i * 2.02, z - b * near + a * i * 2.02] as const);
  };

  test("one stops at places and sees what grows there, and then finds where a plant grows", async ({
    page,
  }) => {
    const errors = watch(page);
    await page.goto("/#/place/countries");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await expect(told(page)).toContainText("למה כאן", slow);
    await shot(page, "lands-3-start");
    for (const [lat, land] of [
      [0, "ג׳ונגל"],
      [30, "מדבר"],
      [60, "יער מחטים"],
    ] as const) {
      await walk(page, way(lat), 0.4);
      await expect(told(page)).toContainText(`${lat}°: ${land}`, slow);
      await shot(page, `lands-4-opens-${lat}`);
    }
    // On the way from one place to another the camera is free.
    await walk(page, way(53), 0.4);
    const ahead = (await where(page))?.ahead ?? 0;
    const { width, height } = page.viewportSize() ?? { width: 360, height: 780 };
    await page.mouse.move(width / 2, height * 0.45);
    await page.mouse.down();
    await page.mouse.move(width / 2 + 90, height * 0.45, { steps: 6 });
    await page.mouse.up();
    await expect
      .poll(async () => Math.abs(((await where(page))?.ahead ?? 0) - ahead), slow)
      .toBeGreaterThan(0.3);
    await press(page, "הבא");
    await expect(told(page)).toContainText("איפה", slow);
    await looksAtAnother(page, (i) => shot(page, `lands-${i}`));
    for (const lat of [0, 30, 45]) {
      await walk(page, way(lat), 0.4);
      await does(page, "לשתול כאן");
      await expect(told(page)).not.toContainText("איפה", slow);
      if ((await says(page)).includes("צרי")) break;
      await shot(page, `lands-5-withers-${lat}`);
    }
    await expect(told(page)).toContainText("צרי", slow);
    const lat = Number(/(\d+)°/.exec(await says(page))?.[1]);
    await shot(page, "lands-5-why");
    const middle = lat === 30 ? 0.75 : 0;
    const here = [-2.02, 0, 2.02].map((x) => [middle + x, way(lat)[1] - 3.4] as const);
    await tries(page, here, /✓ ב-\d+° /);
    await press(page, "הבא");
    await expect(told(page)).toContainText("איפה", slow);
    expect(errors).toEqual([]);
  });

  test("the sun on the earth, and the mountain", async ({ page }) => {
    const errors = watch(page);
    await remembers(
      page,
      "lands-grow",
      1,
      ["rain", "desert", "poles", "steamy", "clouds", "four"].map((at) => `weather-${at}`),
    );
    await page.goto("/#/place/countries");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await expect(told(page)).toContainText("הולכים אל כדור הארץ", slow);
    await walk(page, way(30));
    const sun = before([5.2, -3.4], -0.64, 3.7);
    for (const [i, says] of ["מאירה ישר", "קצת באלכסון", "60°: הקרן באלכסון"].entries()) {
      await walk(page, sun[i] ?? [0, 0]);
      await expect(told(page)).toContainText(says, slow);
      await shot(page, `lands-6-beam-${i}`);
    }
    await press(page, "הבא");
    await expect(told(page)).toContainText("עומדים על הסיבה", slow);
    await tries(page, sun, /✓ אותה קרן/);
    await shot(page, "lands-7-told");
    await remembers(page, "lands-grow", 4, ["peak-15", "peak-21", "peak-30"]);
    await page.reload();
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await expect(told(page)).toContainText("הולכים אל ההר", slow);
    const hill = before([-9.6, 17.4], 1.47, 4.1);
    await walk(page, hill[0] ?? [0, 0]);
    await expect(told(page)).toContainText("בכל ק״מ", slow);
    await tries(page, hill, /יש 9°/);
    await shot(page, "lands-8-snow");
    await tries(page, hill, /✓ כמו/);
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
    await expect(told(page)).toContainText("להשלים סליל של DNA", slow);
    await shot(page, "garden-3-on");
    await looksAtAnother(page, (i) => shot(page, `garden-${i}`));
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
    await expect(told(page)).toContainText("להשלים סליל של DNA", slow);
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

  /** What there is to do at first lies in two rows, and in one where the screen is low (FIRST_ROWS in view/reach.ts). */
  const first = (page: Page, i: number) => {
    const { width, height } = page.viewportSize() ?? { width: 0, height: 1 };
    // The last one lies by a bench, so one stands at its near side.
    if (width > height) return before(Math.min(1.25 * i - 2.13, 2.7), 3.55);
    return i < 3 ? before(1.75 * (i - 1), 2.1) : before(i === 3 ? -0.7 : 1.2, 4.3);
  };

  /** The first time that one chooses somebody there are two steps about what DNA is. */
  const opened = async (page: Page) => {
    await expect(told(page)).toContainText("כמעט בכל תא בגוף יש DNA", slow);
    await walk(page, row(0, 1), 0.3);
    await press(page, "הלאה");
    await expect(told(page)).toContainText("אות אחת יכולה לשנות משהו", slow);
    await walk(page, row(0, 2), 0.25);
    await press(page, "הלאה");
  };
  /** Before the letter comes one guesses: more of what gives colour, or less. */
  const guess = async (page: Page, more: boolean) => {
    await expect(told(page)).toContainText("מה יקרה?", slow);
    await walk(page, row(more ? 0 : 1, 2, 0.4), 0.25);
    await press(page, "לנחש ולראות");
    await expect(told(page)).toContainText(/כמו שניחשת|הפוך/, slow);
  };

  test("one changes letters, sees what becomes of it, and chooses something else", async ({ page }) => {
    const errors = watch(page);
    await page.goto("/#/place/biology");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await walk(page, before(-1, 7));
    await walk(page, first(page, 1), 0.25);
    await expect(told(page)).toContainText("מה עושים במעבדה?", slow);
    await press(page, "לבחור בזה");
    await opened(page);
    await expect(told(page)).toContainText("מה משנים היום ב-DNA?", slow);
    await walk(page, row(0, 4), 0.25);
    await shot(page, "lab-1-topics");
    await press(page, "לבחור בזה");
    await expect(told(page)).toContainText("עיניים", slow);
    const had = /האות A/.test(await says(page)) ? "A" : "G";
    await shot(page, "lab-2-eyes");
    await walk(page, row(had === "A" ? 1 : 0, 2), 0.3);
    await press(page, "להחליף את האות");
    await expect(told(page)).toContainText(`במקום ${had}: מה יקרה?`, slow);
    await shot(page, "lab-3-guess");
    await guess(page, true);
    await expect(told(page)).toContainText(`במקום ${had}: עיניים`, slow);
    await pace(page, 8);
    await page.waitForTimeout(2500);
    await shot(page, "lab-4-changed");
    // Nothing holds anybody there: one walks back, and chooses something else.
    await walk(page, before(0, 5.4), 0.3);
    await press(page, "לבחור משהו אחר");
    await expect(told(page)).toContainText("מה משנים היום ב-DNA?", slow);
    await walk(page, row(1, 4), 0.25);
    await press(page, "לבחור בזה");
    await expect(told(page)).toContainText("4 אותיות", slow);
    for (const i of [1, 2]) {
      await walk(page, row(i, 4), 0.25);
      await press(page, "להחליף את האות");
      await guess(page, i === 1);
      await expect(told(page)).toContainText(/(יותר|פחות) מלנין/, slow);
    }
    await page.waitForTimeout(2500);
    await shot(page, "lab-5-skin");
    await walk(page, before(-6, 8));
    await expect(told(page)).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("one goes into a cell, to a chromosome, and comes out at its letter", async ({ page }) => {
    const errors = watch(page);
    await page.goto("/#/place/biology");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await walk(page, before(-1, 7));
    await walk(page, first(page, 0), 0.25);
    await expect(told(page)).toContainText("מה עושים במעבדה?", slow);
    await press(page, "לבחור בזה");
    await expect(told(page)).toContainText("מה יש בתוך תא?", slow);
    await walk(page, row(0, 1), 0.3);
    await press(page, "להיכנס פנימה");
    await expect(told(page)).toContainText("46 כרומוזומים", slow);
    // They lie in another order each time.
    for (let i = 0; i < 3 && !(await says(page)).includes("העיניים"); i++) {
      await walk(page, row(i, 3), 0.3);
      await expect(told(page)).toContainText("יש אות של", slow);
      await page.waitForTimeout(500);
    }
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

  test("the jellyfish explains its light, and with two clues one gives it another", async ({ page }) => {
    const errors = watch(page);
    await page.goto("/#/place/biology");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await walk(page, before(1, 7));
    await walk(page, first(page, 2), 0.25);
    await expect(told(page)).toContainText("מה עושים במעבדה?", slow);
    await press(page, "לבחור בזה");
    // What DNA is, in four steps that wait, and one may go back.
    await expect(told(page)).toContainText("מדוזה שמאירה בירוק", slow);
    await walk(page, row(0, 1), 0.3);
    await press(page, "הלאה");
    await expect(told(page)).toContainText("בכל תא שלה יש DNA", slow);
    await shot(page, "jelly-0-step");
    await walk(page, row(1, 2), 0.25);
    await press(page, "צעד אחורה");
    await expect(told(page)).toContainText("מדוזה שמאירה בירוק", slow);
    await walk(page, row(0, 1), 0.3);
    await press(page, "הלאה");
    await expect(told(page)).toContainText("בכל תא שלה יש DNA", slow);
    await walk(page, row(0, 2), 0.25);
    await press(page, "הלאה");
    await expect(told(page)).toContainText("כל 3 אותיות מביאות חרוז", slow);
    await press(page, "הלאה");
    await expect(told(page)).toContainText("הרבה חרוזים יחד הם חלבון", slow);
    await press(page, "הלאה");
    // The same links are written in other letters each time, and the lights come in another order.
    let middle = "";
    // A wrong order says which link it brings, and that may be the very next one. So its whole sentence is waited for.
    for (const [link, next] of [
      ["סרין", "החרוז הבא: טירוזין"],
      ["טירוזין", "החרוז הבא: גליצין"],
      ["גליצין", "אור ירוק"],
    ] as const) {
      await expect(told(page)).toContainText(`החרוז הבא: ${link}`, slow);
      if (link === "טירוזין") middle = /: ([TCAG]{3})/.exec(await says(page))?.[1] ?? "";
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
    await walk(page, row(0, 1), 0.3);
    await press(page, "הלאה");
    await expect(told(page)).toContainText(/האתגר: אור (כחול|תכלת)/, slow);
    const lights = [
      ["כחול", "היסטידין", "CAT"],
      ["תכלת", "טריפטופן", "TGG"],
    ] as const;
    const blue = (await says(page)).includes("כחול");
    const [light, bead, three] = lights[blue ? 0 : 1];
    /** Each press brings the next letter, and after the last one the first. */
    const turn = async (to: string) => {
      for (const i of [0, 1, 2]) {
        const many = ("TCAG".indexOf(to[i] ?? "") - "TCAG".indexOf(middle[i] ?? "") + 4) % 4;
        if (many) await walk(page, row(i, 4), 0.25);
        for (let k = 0; k < many; k++) await press(page, "להחליף את האות");
      }
      middle = to;
      await walk(page, row(3, 4), 0.25);
      await press(page, "להאיר");
    };
    // The points at the sides: each opens on the glass, and closes.
    const point = (name: string) => page.locator(".tw-points").getByRole("button", { name, exact: true });
    await expect(page.locator(".tw-points button")).toHaveCount(6);
    await point("אור").click();
    await expect(told(page)).toContainText("למה הוא מאיר?", slow);
    await point("אור").click();
    await expect(told(page)).toContainText("יש עוד צבעים?", slow);
    await point("צבע").click();
    await expect(told(page)).toContainText("איזה חרוז מביא איזה צבע?", slow);
    await page.waitForTimeout(1200);
    await shot(page, "jelly-2-clue");
    await point("אותיות").click();
    await expect(told(page)).toContainText(bead, slow);
    await expect(point("אותיות")).toHaveAttribute("aria-expanded", "true");
    await point("אותיות").click();
    await expect(told(page)).toContainText(`האתגר: אור ${light}`, slow);
    // No point and no word of the task lies over another thing that one presses.
    const boxes = await page
      .locator(".tw-points button, .b-action, .b-stick, header button")
      .evaluateAll((all) =>
        all
          .map((b) => b.getBoundingClientRect())
          .filter((b) => b.width)
          .map(({ x, y, width, height }) => ({ x, y, width, height })),
      );
    for (const [i, a] of boxes.entries())
      for (const b of boxes.slice(i + 1))
        expect(
          a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height,
        ).toBe(false);
    // First TTT, which hardly gives any light, and from there on to what is asked for.
    await turn("TTT");
    await expect(told(page)).toContainText("TTT מביאה פנילאלנין", slow);
    await shot(page, "jelly-3-weak");
    await turn(three);
    await expect(told(page)).toContainText(`יש אור ${light}!`, slow);
    await page.waitForTimeout(2500);
    await shot(page, "jelly-4-blue");
    await press(page, "הלאה");
    await expect(told(page)).toContainText(/האתגר: (אור|ירוק)/, slow);
    await expect(told(page)).not.toContainText(`אור ${light}`);
    await walk(page, before(0, 5.4), 0.3);
    await press(page, "לבחור משהו אחר");
    await expect(told(page)).toContainText("מה עושים במעבדה?", slow);
    await expect(page.locator(".tw-points")).toHaveCount(0);
    // What was reached is still there.
    await walk(page, first(page, 2), 0.25);
    await press(page, "לבחור בזה");
    await expect(told(page)).toContainText(/האתגר: (אור|ירוק)/, slow);
    await walk(page, before(-6, 8));
    await expect(told(page)).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("one copies the coil, and sees what another letter does in the end", async ({ page }) => {
    const errors = watch(page);
    await page.goto("/#/place/biology");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await walk(page, before(1, 7));
    await walk(page, first(page, 3), 0.25);
    await expect(told(page)).toContainText("מה עושים במעבדה?", slow);
    await press(page, "לבחור בזה");
    await expect(told(page)).toContainText("כדי שהתא יתחלק לשניים", slow);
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

  test("one guesses who is close to whom, counts, and sees it on the tree", async ({ page }) => {
    const errors = watch(page);
    await page.goto("/#/place/biology");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await walk(page, before(1, 7.4));
    await walk(page, first(page, 4), 0.25);
    await expect(told(page)).toContainText("מה עושים במעבדה?", slow);
    await press(page, "לבחור בזה");
    // Twice, so that one sees that somebody else comes.
    const asked = new Set<string>();
    for (let round = 0; round < 2; round++) {
      await expect(told(page)).toContainText(/למי .+ יותר\?/, slow);
      asked.add(await says(page));
      if (!round) await shot(page, "kin-1-ask");
      await walk(page, row(0, 2, 0.4), 0.25);
      await press(page, "לנחש");
      await expect(told(page)).toContainText("אותו חלבון אצל שניהם", slow);
      await press(page, "להשוות");
      await expect(told(page)).toContainText(/\d+ מתוך 104/, slow);
      const first = Number(/(\d+) מתוך/.exec(await says(page))?.[1]);
      if (!round) await shot(page, "kin-2-count");
      await walk(page, row(1, 2, 0.4), 0.25);
      await press(page, "להשוות");
      await expect(told(page)).not.toContainText(`: ${first} מתוך`, slow);
      const second = Number(/(\d+) מתוך/.exec(await says(page))?.[1]);
      await walk(page, row(0, 1, 0.4), 0.3);
      await press(page, "הלאה");
      // One thought of the first, and the one with fewer differences is the closer one.
      await expect(told(page)).toContainText(first < second ? "כמו שניחשת" : "הפוך ממה שניחשת", slow);
      await page.waitForTimeout(1500);
      if (!round) await shot(page, "kin-3-tree");
      await press(page, "הלאה");
    }
    expect(asked.size).toBe(2);
    await walk(page, before(-6, 8));
    await expect(told(page)).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("one sets how much melanin there is, and it is balanced with the sun", async ({ page }) => {
    const errors = watch(page);
    await page.goto("/#/place/biology");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await walk(page, before(-1, 7));
    await walk(page, first(page, 1), 0.25);
    await expect(told(page)).toContainText("מה עושים במעבדה?", slow);
    await press(page, "לבחור בזה");
    await opened(page);
    await expect(told(page)).toContainText("מה משנים היום ב-DNA?", slow);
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
  const more = experiments(() => 0.5)
    .filter((t) => t.level === 3 && t.ask === "metals" && t.metals.length > 3)
    .map((t) => t.id);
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
      // Of the metals, those where three are there: the others were there lately.
      await remembers(page, "experiment-table", level, id === "metals" ? more : []);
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

  const numbers = [-1, 1, 0].map((i) => at(i * 1.85, 2.75));
  const door = (page: Page) => page.getByRole("button", { name: "להיכנס אל חצר המתמטיקה" });
  /** Chooses like somebody who doesn't know. Whoever is wrong says first where one begins. */
  const solves = async (page: Page, name = "") => {
    await expect(told(page)).toContainText("כמה שווה העוגייה?", slow);
    // No door at all, not even the one of the cauldron, or it would look like a way past what is asked.
    await expect(page.locator(".b-door")).toHaveCount(0, slow);
    await tries(page, numbers, /✓ העוגייה|מתחילים/);
    if (/מתחילים/.test(await says(page))) {
      if (name) await shot(page, `${name}-where`);
      await walk(page, at(-1.4, 2.85), 0.4);
      await does(page, "לבחור בדרך הזאת");
      await expect(told(page)).toContainText("✓ מתחילים", slow);
      // The first one was wrong, and stays closed.
      await tries(page, numbers.slice(1), /✓ העוגייה/);
    }
    await expect(door(page)).toBeVisible(slow);
  };

  test("whoever finds the number opens the board, and behind it is the yard of chalk with its four doors", async ({
    page,
  }) => {
    const errors = watch(page);
    await page.goto("/#/place/square");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await walk(page, at(0, 3.4));
    await expect(told(page)).toContainText("כמה שווה", slow);
    await expect(door(page)).toHaveCount(0);
    await shot(page, "square-3-on");
    await solves(page, "square-4");

    // Nobody has to go in. It closes behind whoever walks away, and there are other numbers on it then.
    await walk(page, [4, 15.5]);
    await expect(told(page)).toHaveCount(0);
    await expect(door(page)).toHaveCount(0);
    await walk(page, at(0, 3.4));
    await solves(page);
    await page.waitForTimeout(2500);
    await shot(page, "square-5-open");
    await door(page).click();
    await expect(page).toHaveURL(/#\/place\/math$/, slow);
    await expect(page.getByRole("heading", { name: "חצר המתמטיקה", exact: true })).toBeVisible(slow);
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await shot(page, "square-6-yard");

    // The way back asks for nothing.
    await walk(page, [0, 9.9]);
    await page.getByRole("button", { name: "להיכנס אל כיכר המזרקה" }).click();
    await expect(page).toHaveURL(/#\/place\/square$/, slow);
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await expect(door(page)).toHaveCount(0);
    await shot(page, "square-7-back");
    expect(errors).toEqual([]);
  });

  test("the help shows the way with another riddle, step by step, and leaves this one to whoever asks", async ({
    page,
  }) => {
    const errors = watch(page);
    const help = page.getByRole("button", { name: "עזרה", exact: true });
    const learn = page.getByRole("button", { name: "לראות דוגמה דומה", exact: true });
    const go = page.locator(".b-next .b-go");
    /** What is told and the way out of it lie on nothing else. */
    const free = () =>
      page.evaluate(() => {
        const of = (q: string) =>
          [...document.querySelectorAll(q)]
            .filter((e) => e.checkVisibility({ opacityProperty: true }))
            .map((e) => ({ q, b: e.getBoundingClientRect() }));
        const all = [
          "header h1",
          ".tw-told > .b-close",
          "header .b-button",
          ".b-next",
          ".b-stick",
          ".tw-told > b",
        ].flatMap(of);
        return all.flatMap((x, i) =>
          all
            .slice(i + 1)
            .filter(
              ({ q, b }) =>
                q !== x.q &&
                // The line of the words is wide, and the way out stands in its margin.
                ![q, x.q].includes(".tw-told > b") &&
                x.b.left < b.right - 1 &&
                b.left < x.b.right - 1 &&
                x.b.top < b.bottom - 1 &&
                b.top < x.b.bottom - 1,
            )
            .map(({ q }) => `${x.q} on ${q}`),
        );
      });
    await page.goto("/#/place/square");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await walk(page, at(0, 3.4));
    await expect(told(page)).toContainText("כמה שווה העוגייה?", slow);
    // Wherever one stands at the board, no door looks like a way past the riddle.
    for (const to of [...numbers, at(-1.4, 2.85)]) {
      await walk(page, to, 0.3);
      await expect(page.locator(".b-doors")).toHaveCount(0);
    }
    await help.click();
    await expect(learn).toBeVisible();
    // On a phone its ways open where the words are, so the words wait.
    await expect(told(page)).toHaveCSS("opacity", test.info().project.name === "desktop" ? "1" : "0");
    await shot(page, "help-1-ways");
    await learn.click();
    const steps = [
      /חידה אחרת, אותה דרך/,
      /כמה שווה תפוח אחד\?/,
      /תפוח אחד שווה \d+$/,
      /במקום התפוח/,
      /האגס שווה \d+\. ככה גם אצלך/,
    ];
    for (const [i, words] of steps.entries()) {
      await expect(told(page)).toContainText(words, slow);
      // Nothing is chosen meanwhile, and nobody is asked to.
      await expect(page.locator(".b-action")).toHaveCount(0);
      await expect(help).toBeHidden();
      expect(await free()).toEqual([]);
      await page.waitForTimeout(700);
      await shot(page, `help-2-step-${i + 1}`);
      if (i === 2) {
        await go.nth(1).click();
        await expect(told(page)).toContainText(/כמה שווה תפוח אחד\?/, slow);
        await go.first().click();
        await expect(told(page)).toContainText(words, slow);
      }
      await go.first().click();
    }
    await expect(told(page)).toContainText("כמה שווה העוגייה?", slow);
    await expect(go).toHaveCount(0);

    // Whoever walks away in the middle isn't held, and finds the riddle there again.
    await help.click();
    await learn.click();
    await expect(told(page)).toContainText(steps[0] as RegExp, slow);
    await walk(page, [4, 15.5]);
    await expect(told(page)).toHaveCount(0);
    await walk(page, at(0, 3.4));
    await expect(told(page)).toContainText("כמה שווה העוגייה?", slow);

    // After two mistakes the sign calls. Whoever was right at once walks away, and there is another riddle.
    for (let i = 0; i < 8; i++) {
      await tries(page, numbers, /✓ העוגייה|מתחילים/);
      if (/מתחילים/.test(await says(page))) break;
      await walk(page, [4, 15.5]);
      await expect(told(page)).toHaveCount(0);
      await walk(page, at(0, 3.4));
      await expect(told(page)).toContainText("כמה שווה העוגייה?", slow);
    }
    await walk(page, at(1.4, 2.85), 0.4);
    await does(page, "לבחור בדרך הזאת");
    await expect(told(page)).toContainText("יש שני דברים", slow);
    await expect(page.locator(".b-help[data-calls]")).toBeVisible();
    await shot(page, "help-3-calls");
    await help.click();
    await learn.click();
    await expect(told(page)).toContainText(steps[0] as RegExp, slow);
    await page.locator(".tw-told > .b-close").click({ timeout: 30_000 });
    // It is as it was, and the sign is quiet again.
    await expect(told(page)).toContainText("יש שני דברים", slow);
    await expect(page.locator(".b-help[data-calls]")).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("what was done there is counted on this device once one leaves, and only then", async ({ page }) => {
    const errors = watch(page);
    await page.goto("/#/place/square");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await walk(page, at(0, 3.4));
    await solves(page);
    await walk(page, [4, 15.5]);
    await expect(told(page)).toHaveCount(0);
    // apps/web/src/count
    const visits = () => page.evaluate(() => localStorage.getItem("brainy.visits"));
    expect(await visits()).toBeNull();
    await page.evaluate(() => {
      location.hash = "#/place/times";
    });
    await expect.poll(visits, slow).toMatch(/^\[\[\d+,"square",\d+,[01],"[\w-]+",0,"times"\]\]$/);
    expect(errors).toEqual([]);
  });

  test("from behind the board a piece of chalk leads round it to what is asked", async ({ page }) => {
    const errors = watch(page);
    await page.goto("/#/place/square");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    // Wide round it, or one is at the front of it on the way.
    for (const to of [[6, 17], [12.5, 16], [14.3, 9.1], [13, 6], at(0, -2.6)] as const) await walk(page, to);
    const chalk = page.getByRole("button", { name: "לפתור את החידה" });
    await expect(chalk).toBeVisible(slow);
    await expect(door(page)).toHaveCount(0);
    await shot(page, "square-8-behind");
    await chalk.click();
    await expect(told(page)).toContainText("כמה שווה העוגייה?", slow);
    await expect(chalk).toHaveCount(0);
    await expect(door(page)).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("in the yard the arrow goes from door to door, and the door leads into the one it means", async ({
    page,
  }) => {
    const errors = watch(page);
    await page.goto("/#/place/math");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    const means = page.locator(".b-door");
    const seen = new Set<string>();
    for (let i = 0; i < 4; i++) {
      const name = (await means.getAttribute("aria-label")) ?? "";
      seen.add(name);
      await page.getByRole("button", { name: "למעבר הבא" }).click();
      await expect(means).not.toHaveAttribute("aria-label", name, slow);
    }
    expect(seen.size).toBe(4);
    for (let i = 0; i < 4 && !/שברים/.test((await means.getAttribute("aria-label")) ?? ""); i++) {
      const name = (await means.getAttribute("aria-label")) ?? "";
      await page.getByRole("button", { name: "למעבר הבא" }).click();
      await expect(means).not.toHaveAttribute("aria-label", name, slow);
    }
    await page.waitForTimeout(2000);
    await shot(page, "math-4-chosen");
    await means.click();
    await expect(page).toHaveURL(/#\/place\/fractions$/, slow);
    expect(errors).toEqual([]);
  });

  test("each door of the yard leads to its street", async ({ page }) => {
    const errors = watch(page);
    for (const [to, name, spot] of [
      ["times", "רחוב לוח הכפל", [-1.6, -4.45]],
      ["geometry", "שכונת הגאומטריה", [1.7, -4.45]],
      ["harbour", "נמל החילוק", [-1.3, -9.7]],
      ["fractions", "אזור השברים", [1.5, -9.7]],
    ] as const) {
      await page.goto("/#/place/math");
      await expect(page.getByRole("heading", { name: "חצר המתמטיקה", exact: true })).toBeVisible(slow);
      await expect(page.locator(".b-loading")).toBeHidden(slow);
      await walk(page, [0, -2.6], 0.8);
      // Half a metre before it two doors are as close as each other, and the button still means the one before.
      await walk(page, spot, 0.2);
      const enter = page.getByRole("button", { name: `להיכנס אל ${name}` });
      await expect(enter).toBeVisible(slow);
      await shot(page, `math-3-${to}`);
      await enter.click();
      await expect(page).toHaveURL(new RegExp(`#/place/${to}$`), slow);
      await expect(page.getByRole("heading", { name, exact: true })).toBeVisible(slow);
    }
    expect(errors).toEqual([]);
  });
});
