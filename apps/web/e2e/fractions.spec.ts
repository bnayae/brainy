import { expect, type Page, test } from "@playwright/test";
import { help } from "./menu";
import { pace, quick } from "./pace";
import { does, press, says, shooter, slow, told, walk, watch } from "./walk";

// The twelve stations of the street of the fractions, each walked from the gate to the next task.
const shot = shooter("fractions");

test.describe("the fountain of the fractions", () => {
  test.setTimeout(900_000);
  test.beforeEach(({ page }) => quick(page));
  /** The middle of a part of the wheel. They are counted from the west, the way a clock goes. */
  const part = (i: number) => {
    const a = ((((i + 6) % 8) + 0.5) * Math.PI) / 4;
    return [14.2 + Math.sin(a) * 3.5, 1.6 - Math.cos(a) * 3.5] as const;
  };
  const front = (x = 0) => [14.2 + x, 9.45] as const;

  test("one floods a part, sees what is missing, says how one knows, and goes on", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    // Some of it is wet already, and every time something else is asked. So one looks at each part that one stands on.
    const flood = page.getByRole("button", { name: "להציף את החלק", exact: true });
    const dry = page.getByRole("button", { name: "לייבש את החלק", exact: true });
    const isDry = async (i: number) => {
      await walk(page, part(i), 0.4);
      await expect(flood.or(dry)).toBeVisible(slow);
      return flood.isVisible();
    };
    const turns = async (was: boolean) => {
      await press(page, was ? "להציף את החלק" : "לייבש את החלק");
      await expect(was ? dry : flood).toBeVisible(slow);
    };
    await page.goto("/#/place/fractions");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await walk(page, front());
    await expect(told(page)).toContainText("להציף", slow);
    await expect(told(page)).toContainText("עולים על אחד החלקים");
    await shot(page, "fountain-1");
    const asked = Number(/(\d)⁄8/.exec(await says(page))?.[1]);
    // The wet ones lie one beside the other from the first one on, and there is more than one part to turn.
    const few = await isDry(asked - 1);
    const all = few
      ? Array.from({ length: asked }, (_, i) => asked - 1 - i)
      : Array.from({ length: 8 - asked }, (_, i) => asked + i);
    const [first = 0, ...others] = all;
    await walk(page, part(first), 0.4);
    await turns(few);
    await walk(page, front(), 0.4);
    await press(page, "לבדוק");
    await expect(told(page)).toContainText("יצא", slow);
    await shot(page, "fountain-2");
    for (const i of others) {
      if ((await isDry(i)) !== few) break;
      await turns(few);
    }
    await walk(page, front(), 0.4);
    await press(page, "לבדוק");
    await expect(told(page)).toContainText("איך יודעים?", slow);
    await shot(page, "fountain-3");
    const next = page.getByRole("button", { name: "הבא", exact: true });
    for (const x of [-2.7, 0, 2.7]) {
      await walk(page, front(x), 0.4);
      await does(page, "לבחור בדרך הזאת");
      if (await next.isVisible()) break;
    }
    await expect(next).toBeVisible(slow);
    await press(page, "הבא");
    await expect(told(page)).toContainText("להציף", slow);
    // Nothing holds anybody there: whoever walks away is back in the street.
    await walk(page, [7.4, 15]);
    await expect(told(page)).toBeHidden(slow);
    expect(errors).toEqual([]);
  });
});

test.describe("the stations of the fractions", () => {
  test.setTimeout(900_000);
  test.beforeEach(({ page }) => quick(page));
  type Ground = readonly [x: number, z: number, turn: number];
  /** In front of a thing that stands in the street: to its right, and towards whoever looks at it. */
  const before =
    ([x, z, turn]: Ground) =>
    (right: number, near: number) => {
      const [c, s] = [Math.cos(turn), Math.sin(turn)];
      return [x + right * c + near * s, z - right * s + near * c] as const;
    };
  const quarter = Math.PI / 2;
  const next = (page: Page) => page.getByRole("button", { name: "הבא", exact: true });
  const arrive = async (page: Page) => {
    await page.goto("/#/place/fractions");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
  };
  /** One was here before, and is on such a level. */
  const comes = (page: Page, levels: Readonly<Record<string, number | readonly [number, number]>>) =>
    page.addInitScript(
      (kept) => {
        localStorage.setItem("brainy.keep.fractions-street", kept);
      },
      JSON.stringify(
        Object.fromEntries(
          Object.entries(levels).map(([id, at]) => {
            const [first, further] = typeof at === "number" ? [at] : at;
            const kept = (at: number) => ({ at, run: 0, lately: [] });
            return [id, { ...kept(first), ...(further !== undefined && { further: kept(further) }) }];
          }),
        ),
      ),
    );
  /** The first fraction that is asked for. */
  const asked = async (page: Page) => {
    const [, n, of] = /(\d+)⁄(\d+)/.exec(await says(page)) ?? [];
    return [Number(n), Number(of)] as const;
  };
  /** One of three circles again and again, until the button is the one that goes on. */
  async function explains(page: Page, spots: readonly (readonly [number, number])[]) {
    for (const spot of spots) {
      await walk(page, spot, 0.35);
      await does(page, "לבחור בדרך הזאת");
      if (await next(page).isVisible()) break;
    }
    await expect(next(page)).toBeVisible(slow);
  }
  /** It goes on with another task, and nothing holds anybody there. */
  async function leaves(page: Page, name: string, away: readonly [number, number]) {
    await shot(page, `${name}-4-done`);
    await does(page, "הבא");
    await expect(told(page)).not.toContainText("✓", slow);
    await walk(page, away);
    await expect(told(page)).toHaveCount(0, slow);
  }

  /** Around what stands in the street: over the bridge of the quarters, and along the houses. */
  type Way = readonly (readonly [number, number])[];
  const over: Way = [
    [7.6, 5],
    [-6.4, 5],
  ];
  const north: Way = [...over, [-6.6, -13]];
  const east: Way = [
    [9, 2],
    [10.6, -3],
    [11.4, -11],
  ];
  const along = async (page: Page, way: Way) => {
    for (const to of way) await walk(page, to, 0.6);
  };

  const stall: Way = [...over, [-6.6, 8.2]];
  const far: Way = [...east, [6.6, -17]];
  const crane: Way = [
    [7, 2],
    [7, -5.4],
  ];
  /** The last two say with which level one comes: there three fractions are put together. */
  const choices = [
    ["wall", "להדביק|לשבור|להניח כאן", [-22.9, -21, quarter], 1.55, 5.9, [-10, -17], [...north, [-8, -16.6]]],
    ["boats", "להשיט", [0, -13.1, Math.PI], 2.35, 0.1, [7, -16.4], [...east, [6.6, -13.1]]],
    ["barrels", "לשפוך", [6.9, -8.2, 0], 1.5, 3.6, [6.4, 2.6], [[9, 0]]],
    ["towers", "לשבור", [16.4, -8.9, 0], 1.65, 3.1, [22, -2.6], crane],
    ["boards", "להניח קרשים", [11.6, -23.5, -quarter], 1.7, 3.1, [6.6, -17], [...east, [6.6, -17]]],
    ["three barrels", "לשפוך", [6.9, -8.2, 0], 1.5, 3.6, [6.4, 2.6], [[9, 0]], { barrels: 4 }],
    ["three towers", "לשבור", [16.4, -8.9, 0], 1.65, 3.1, [22, -2.6], crane, { towers: 5 }],
    ["mixed pies", "לבחור בתשובה הזאת", [-10.2, 4.6, 0], 1.55, 2.95, [-10.2, 12.4], stall, { pies: [3, 1] }],
    [
      "boards and a part",
      "להניח קרשים",
      [11.6, -23.5, -quarter],
      1.7,
      3.1,
      [6.6, -17],
      far,
      { boards: [3, 1] },
    ],
  ] as const;
  for (const [name, act, ground, side, line, away, way, levels] of choices)
    test(`${name}: one chooses, sees what is wrong, and says why it is right`, async ({ page }) => {
      const errors = watch(page);
      if (levels) await comes(page, levels);
      await arrive(page);
      await along(page, way);
      const spots = [0, -side, side].map((x) => before(ground)(x, line));
      await walk(page, spots[0] ?? [0, 0], 0.4);
      await expect(told(page)).toBeVisible(slow);
      if (/^three/.test(name)) expect((await says(page)).match(/\d⁄\d/g)).toHaveLength(3);
      await shot(page, `${name}-1-on`);
      for (const spot of spots) {
        await walk(page, spot, 0.35);
        const button = page.getByRole("button", { name: new RegExp(`^(${act})$`) });
        await expect(button).toBeEnabled(slow);
        const was = await says(page);
        await button.click();
        await expect.poll(async () => (await says(page)) !== was, slow).toBe(true);
        await pace(page, 8);
        await page.waitForTimeout(1500);
        if (/✓/.test(await says(page))) break;
        await shot(page, `${name}-2-off`);
      }
      await expect(told(page)).toContainText("✓", slow);
      await shot(page, `${name}-3-why`);
      await explains(page, spots);
      await leaves(page, name, away);
      expect(errors).toEqual([]);
    });

  test("boards: help solves another one step by step, and one's own waits for whoever plays", async ({
    page,
  }) => {
    const errors = watch(page);
    await arrive(page);
    await along(page, [...east, [6.6, -17]]);
    const at = before([11.6, -23.5, -quarter]);
    await walk(page, at(0, 3.1), 0.4);
    await expect(told(page)).toContainText("= ?", slow);
    const own = await says(page);
    await help(page, "לראות דוגמה דומה");
    await expect(told(page)).toContainText("דוגמה", slow);
    expect(await says(page)).not.toContain(own.split("?")[0]);
    const ends = page.getByRole("button", { name: "עכשיו תורי", exact: true });
    for (let i = 1; !(await ends.isVisible()); i++) {
      await page.waitForTimeout(1500);
      await shot(page, `boards-help-${i}`);
      await does(page, "הבא");
    }
    await shot(page, "boards-help-last");
    // Each step waits, and one can look at the one before again.
    await does(page, "הקודם");
    await does(page, "הבא");
    await press(page, "עכשיו תורי");
    await expect(told(page)).not.toContainText("דוגמה", slow);
    expect(await says(page)).toBe(own);
    // Whoever walks away from an example is out of it, and finds the same question again.
    await help(page, "לראות דוגמה דומה");
    await walk(page, [6.6, -17]);
    await expect(told(page)).toBeHidden(slow);
    await walk(page, at(0, 3.1), 0.4);
    await expect(told(page)).toContainText(own.split("?")[0] ?? own, slow);
    await expect(told(page)).not.toContainText("דוגמה");
    expect(errors).toEqual([]);
  });

  test("bridge: one stands on the number, and walks back to count the jumps", async ({ page }) => {
    const errors = watch(page);
    await arrive(page);
    await along(page, over);
    const on = (part: number) => [(part - 0.5) * 9.64, 5] as const;
    await walk(page, [-6.4, 5], 0.4);
    await expect(told(page)).toContainText("לעמוד על", slow);
    const [n, of] = await asked(page);
    await walk(page, on(n / of > 0.5 ? 0.25 : 0.75), 0.2);
    await does(page, "כאן");
    await expect(told(page)).toContainText("כאן זה", slow);
    await shot(page, "bridge-2-off");
    await walk(page, on(n / of), 0.15);
    await does(page, "כאן");
    await expect(told(page)).toContainText("✓", slow);
    await walk(page, on(0), 0.15);
    await walk(page, on(n / of + 0.02), 0.15);
    await expect(next(page)).toBeVisible(slow);
    await leaves(page, "bridge", [7.6, 10.6]);
    expect(errors).toEqual([]);
  });

  test("pies: one fills a plate and begins another", async ({ page }) => {
    const errors = watch(page);
    await arrive(page);
    const at = before([-10.2, 4.6, 0]);
    await along(page, [...over, [-6.6, 8.2]]);
    await walk(page, at(0, 2.45), 0.4);
    await expect(told(page)).toContainText("לסדר", slow);
    const [n, of] = await asked(page);
    const plates = Math.ceil(n / of);
    for (let plate = 0, left = n; plate < plates; plate++, left -= of) {
      await walk(page, at((plate - (plates - 1) / 2) * 1.95, 2.45), 0.3);
      for (let i = 0; i < Math.min(left, of); i++) {
        await press(page, "להניח פרוסה");
        await pace(page, 8);
        await page.waitForTimeout(900);
      }
    }
    await expect(told(page)).toContainText("✓", slow);
    await shot(page, "pies-3-why");
    await explains(
      page,
      [0, -1.75, 1.75].map((x) => at(x, 2.45)),
    );
    await leaves(page, "pies", [-10.2, 12.4]);
    expect(errors).toEqual([]);
  });

  test("butterfly: one ties the wings and the body", async ({ page }) => {
    const errors = watch(page);
    await arrive(page);
    const at = before([-17.2, 12.2, 0]);
    await along(page, [...over, [-6.6, 8.2]]);
    await walk(page, at(0, 4.05), 0.4);
    await expect(told(page)).toContainText("= ?", slow);
    await shot(page, "butterfly-1-on");
    const [a, b, c, d] = [at(-1.55, -1.15), at(1.55, -1.15), at(-1.55, 1.3), at(1.55, 1.3)];
    // From the tops across to the bottoms, and then the bottoms to each other.
    for (const [from, to] of [
      [a, d],
      [b, c],
      [c, d],
    ] as const) {
      await walk(page, from, 0.3);
      await press(page, "לקחת סרט");
      await walk(page, to, 0.3);
      await press(page, "לקשור כאן");
      await pace(page, 8);
      await page.waitForTimeout(1500);
    }
    await expect(told(page)).toContainText("✓ הפרפר שלם", slow);
    await shot(page, "butterfly-3-why");
    await explains(
      page,
      [0, -1.75, 1.75].map((x) => at(x, 4.05)),
    );
    await leaves(page, "butterfly", [-11.6, 17.4]);
    expect(errors).toEqual([]);
  });

  test("mosaic: one lights the columns up to where one stands", async ({ page }) => {
    const errors = watch(page);
    await arrive(page);
    const at = before([-12.6, -21.6, quarter]);
    await along(page, north);
    await walk(page, at(0, 3.5), 0.4);
    await expect(told(page)).toContainText("להאיר", slow);
    const [n, of] = await asked(page);
    const column = (c: number) => at(-2.2 + ((c - 0.5) * 4.4) / of, 0.2);
    await walk(page, column(of), 0.25);
    await does(page, "להאיר עד כאן");
    await expect(told(page)).toContainText("כאן הואר", slow);
    await shot(page, "mosaic-2-off");
    await walk(page, column(n), 0.25);
    await does(page, "להאיר עד כאן");
    await expect(told(page)).toContainText("✓", slow);
    await shot(page, "mosaic-3-why");
    await explains(
      page,
      [0, -1.7, 1.7].map((x) => at(x, 3.5)),
    );
    await leaves(page, "mosaic", [-6.8, -16.4]);
    expect(errors).toEqual([]);
  });

  const floor = before([-12.6, -21.6, quarter]);
  const three = [0, -1.75, 1.75].map((x) => floor(x, 2.95));
  test("lights: one lights some of a hundred, and then says how else it is written", async ({ page }) => {
    const errors = watch(page);
    await arrive(page);
    await along(page, north);
    await walk(page, floor(4.4, 0.6), 0.4);
    await expect(told(page)).toContainText("להדליק", slow);
    const text = await says(page);
    const columns = Number(/0\.(\d)/.exec(text)?.[1] ?? /(\d)⁄10/.exec(text)?.[1]);
    expect(columns).toBeGreaterThan(0);
    // Just before a column one lights all of it.
    const column = (c: number) => floor(-2.2 + (c - 0.5) * 0.44, 2.06);
    await walk(page, column(columns > 5 ? 2 : 9), 0.19);
    await does(page, "להדליק עד כאן");
    await expect(told(page)).toContainText("דולקים", slow);
    await shot(page, "lights-2-off");
    await walk(page, column(columns), 0.19);
    await does(page, "להדליק עד כאן");
    await expect(told(page)).toContainText("✓", slow);
    await shot(page, "lights-3-why");
    await explains(page, three);
    await leaves(page, "lights", [-6.8, -16.4]);
    expect(errors).toEqual([]);
  });
  test("lights: a point at the side tells what a digit is, and then one goes to the larger number", async ({
    page,
  }) => {
    const errors = watch(page);
    await comes(page, { lights: 2 });
    await arrive(page);
    await along(page, north);
    await walk(page, floor(4.4, 0.6), 0.4);
    await expect(told(page)).toContainText("מי גדול יותר", slow);
    await press(page, "ספרות");
    await expect(told(page)).toContainText("טורים", slow);
    await shot(page, "lights-5-point");
    await does(page, "הבנתי, לשערים");
    const [a = 0, b = 0] = [...(await says(page)).matchAll(/0\.\d+/g)].map(Number);
    const [right, other] = a === b ? [0, 1.75] : a > b ? [-1.75, 1.75] : [1.75, -1.75];
    await walk(page, floor(other, 2.95), 0.35);
    await does(page, "לבחור בעיגול הזה");
    await expect(told(page)).toContainText("הרצפה מראה את שניהם", slow);
    await shot(page, "lights-6-off");
    await walk(page, floor(right, 2.95), 0.35);
    await does(page, "לבחור בעיגול הזה");
    await expect(told(page)).toContainText("✓", slow);
    await explains(page, three);
    expect(errors).toEqual([]);
  });

  test("lanterns: one hangs it on the wrong side of a half, sees it slide, and hangs it where it belongs", async ({
    page,
  }) => {
    const errors = watch(page);
    await arrive(page);
    // Round the bench that stands beside the water.
    await along(page, [...over, [-5.3, 9], [-5.3, 13.4]]);
    const at = before([-10.2, 18.3, quarter]);
    await walk(page, at(0, 2.9), 0.4);
    await expect(told(page)).toContainText("לתלות", slow);
    const [n, of] = await asked(page);
    const side = n * 2 < of ? -1 : 1;
    await shot(page, "lanterns-1");
    await walk(page, at(-side * 1.325, 2.9), 0.35);
    await does(page, "לתלות כאן");
    await expect(told(page)).toContainText("הפנס החליק", slow);
    await shot(page, "lanterns-2-off");
    await walk(page, at(side * 1.325, 2.9), 0.35);
    await does(page, "לתלות כאן");
    await expect(told(page)).toContainText("✓", slow);
    await shot(page, "lanterns-3-why");
    await explains(
      page,
      [0, -1.75, 1.75].map((x) => at(x, 2.9)),
    );
    await leaves(page, "lanterns", [-5.3, 11]);
    expect(errors).toEqual([]);
  });
});
