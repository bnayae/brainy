import { expect, type Page, test } from "@playwright/test";
import { pace, quick } from "./pace";

// The streets where one learns by walking: what stands in them is seen in a real browser, from where one plays.
const slow = { timeout: 90_000 };
const shot = (page: Page, name: string) =>
  page.screenshot({ path: `shots/${test.info().project.name}-streets-${name}.png` });
type Place = HTMLCanvasElement & { where?(): { x: number; z: number; ahead: number } };
const where = (page: Page) =>
  page.evaluate(() => [...document.querySelectorAll<Place>("canvas")].find((c) => c.where)?.where?.());

/** Walks to a place in the street with the stick. */
async function walk(page: Page, [x, z]: readonly [number, number], near = 0.5) {
  await page.addStyleTag({ content: ".b-stick { display: grid !important; }" });
  const box = await page.locator(".b-stick").boundingBox();
  const [cx, cy] = box ? [box.x + box.width / 2, box.y + box.height / 2] : [0, 0];
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  for (let i = 0; i < 500; i++) {
    const at = await where(page);
    if (!at) throw new Error("nobody walks here");
    const [dx, dz] = [x - at.x, z - at.z];
    const far = Math.hypot(dx, dz);
    if (far < near) break;
    await pace(page, far > 6 ? 6 : far > 3 ? 3 : 1);
    const a = at.ahead - Math.atan2(dx, dz);
    const much = far > 2.5 ? 1 : 0.4;
    await page.mouse.move(cx + Math.sin(a) * much * 40, cy - Math.cos(a) * much * 40);
    await page.evaluate(() => new Promise(requestAnimationFrame));
  }
  await page.mouse.up();
  // One picture with the stick let go, before many steps are taken in each again, or one slides out of the circle.
  await page.evaluate(() => new Promise(requestAnimationFrame));
  await page.evaluate(() => new Promise(requestAnimationFrame));
  await pace(page, 8);
}

/** What is asked here now, and the button that does it. */
const told = (page: Page) => page.locator(".tw-told");
const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();

const says = async (page: Page) => (await told(page).textContent()) ?? "";

/** Presses, and waits until that has come to something: other words, or a choice that stays closed. */
async function does(page: Page, name: string) {
  const before = await says(page);
  const button = page.getByRole("button", { name, exact: true });
  const shut = page.getByRole("button", { name, exact: true, disabled: true });
  await expect(button).toBeEnabled(slow);
  await button.click();
  // On the way to what it does nothing can be pressed either, so closed counts only when it stays like that.
  let closed = 0;
  await expect
    .poll(
      async () => {
        if ((await says(page)) !== before) return true;
        // Counted and not asked, because asking waits for a button that may have changed its name.
        closed = (await shut.count()) ? closed + 1 : 0;
        return closed > 8;
      },
      { ...slow, intervals: [500] },
    )
    .toBe(true);
}
/** Goes from circle to circle and chooses, like somebody who doesn't know, until it says so. */
async function tries(
  page: Page,
  spots: readonly (readonly [number, number])[],
  until: RegExp,
  { name = "לבחור בדרך הזאת", near = 0.4 } = {},
) {
  for (const spot of spots) {
    if (until.test(await says(page))) return;
    await walk(page, spot, near);
    await does(page, name);
  }
  await expect(told(page)).toContainText(until, slow);
}
/** The numbers of what is said, from left to right as they are seen: in Hebrew a sum may be turned round. */
const reads = (page: Page) =>
  told(page).evaluate((all) => {
    const seen: [left: number, number: string][] = [];
    const walker = document.createTreeWalker(all, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode())
      for (const { 0: number, index } of (node.textContent ?? "").matchAll(/\d+/g)) {
        const range = document.createRange();
        range.setStart(node, index);
        range.setEnd(node, index + number.length);
        seen.push([range.getBoundingClientRect().left, number]);
      }
    return seen
      .sort((a, b) => a[0] - b[0])
      .map(([, number]) => number)
      .join(" ");
  });
/** What this device remembers of a street, so that a certain task comes next. */
const remembers = (page: Page, street: string, at: number, lately: string[]) =>
  page.addInitScript(
    ([key, value]) => localStorage.setItem(key ?? "", value ?? ""),
    [`brainy.keep.${street}`, JSON.stringify({ at, run: 0, lately })],
  );

/** One walks around and plays like somebody who doesn't know, and no error comes. */
const watch = (page: Page) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
};

const streets = [
  ["times", "רחוב לוח הכפל", [-0.6, -4]],
  ["harbour", "נמל החילוק", [0, 17]],
  ["fractions", "אזור השברים", [9.4, 11]],
  ["biology", "הגן החי", [0, -10]],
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
    await page.addInitScript(
      (lately) =>
        localStorage.setItem(
          "brainy.keep.fractions-street",
          JSON.stringify({ fountain: { at: 0, run: 0, lately } }),
        ),
      ["wet-2-8", "wet-7-8", "wet-6-8", "wet-1-8"],
    );
    const floods = async (i: number) => {
      await walk(page, part(i), 0.4);
      await press(page, "להציף את החלק");
      await expect(page.getByRole("button", { name: "לייבש את החלק", exact: true })).toBeVisible(slow);
    };
    await page.goto("/#/place/fractions");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await walk(page, front());
    await expect(told(page)).toContainText("להציף", slow);
    await expect(told(page)).toContainText("עולים על אחד החלקים");
    await shot(page, "fountain-1");
    // In the two tasks that are left, two parts are still dry of those that are asked for.
    const asked = Number(/(\d)⁄8/.exec(await says(page))?.[1]);
    await floods(asked - 2);
    await walk(page, front(), 0.4);
    await press(page, "לבדוק");
    await expect(told(page)).toContainText("יצא", slow);
    await shot(page, "fountain-2");
    await floods(asked - 1);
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

  const choices = [
    ["wall", "להדביק|לשבור|להניח כאן", [-22.9, -21, quarter], 1.55, 5.9, [-10, -17], [...north, [-8, -16.6]]],
    ["boats", "להשיט", [0, -13.1, Math.PI], 2.35, 0.1, [7, -16.4], [...east, [6.6, -13.1]]],
    ["barrels", "לשפוך", [6.9, -8.2, 0], 1.5, 3.6, [8, 2.4], [[9, 0]]],
    [
      "towers",
      "לשבור",
      [16.4, -8.9, 0],
      1.65,
      3.1,
      [22, -2.6],
      [
        [7, 2],
        [7, -5.4],
      ],
    ],
    ["boards", "להניח קרשים", [11.6, -23.5, -quarter], 1.7, 3.1, [6.6, -17], [...east, [6.6, -17]]],
  ] as const;
  for (const [name, act, ground, side, line, away, way] of choices)
    test(`${name}: one chooses, sees what is wrong, and says why it is right`, async ({ page }) => {
      const errors = watch(page);
      await arrive(page);
      await along(page, way);
      const spots = [0, -side, side].map((x) => before(ground)(x, line));
      await walk(page, spots[0] ?? [0, 0], 0.4);
      await expect(told(page)).toBeVisible(slow);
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
});

test.describe("the quay of the harbour", () => {
  test.setTimeout(900_000);
  test.beforeEach(({ page }) => quick(page));

  /** Gives again and again until it says so. */
  async function gives(page: Page, until: RegExp) {
    for (let i = 0; i < 14 && !until.test(await says(page)); i++) await does(page, "לתת לכל עגלה");
    await expect(told(page)).toContainText(until, slow);
  }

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
    await gives(page, /לא שווה|✓/);
    await shot(page, "harbour-4-short");
    await circle(0);
    await gives(page, /✓/);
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

test.describe("what grows in the lands", () => {
  test.setTimeout(900_000);
  test.beforeEach(({ page }) => quick(page));
  const way = (lat: number) => [0, 21 - (lat / 90) * 42] as const;
  /** Three circles in front of something beside the way, as they lie for whoever looks at it. */
  const before = ([x, z]: readonly [number, number], side: number, near: number) => {
    const [a, b] = [-Math.sin(side), -Math.cos(side)];
    return [0, -1, 1].map((i) => [x - a * near - b * i * 2.02, z - b * near + a * i * 2.02] as const);
  };

  test("one plants, sees what withers, and says what the weather is there", async ({ page }) => {
    const errors = watch(page);
    await page.goto("/#/place/countries");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await expect(told(page)).toContainText("איפה", slow);
    await shot(page, "lands-3-on");
    for (const lat of [0, 15, 45, 60]) {
      await walk(page, way(lat), 0.4);
      await does(page, "לשתול כאן");
      await expect(told(page)).not.toContainText("איפה", slow);
      if ((await says(page)).includes("מזג האוויר")) break;
      await shot(page, `lands-4-withers-${lat}`);
    }
    await expect(told(page)).toContainText("מזג האוויר", slow);
    const lat = Number(/(\d+)°/.exec(await says(page))?.[1]);
    await shot(page, "lands-5-why");
    const here = [-2.42, -0.4, 1.62].map((x) => [x, way(lat)[1] - 3.4] as const);
    await tries(page, here, /✓ ב-/);
    await press(page, "הבא");
    await expect(told(page)).toContainText("איפה", slow);
    expect(errors).toEqual([]);
  });

  test("the sun on the earth, and the mountain", async ({ page }) => {
    const errors = watch(page);
    await remembers(page, "lands-grow", 1, ["weather-rain", "weather-desert", "weather-poles"]);
    await page.goto("/#/place/countries");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await expect(told(page)).toContainText("הולכים אל כדור הארץ", slow);
    await walk(page, way(30));
    const sun = before([5.2, -3.4], -0.64, 3.2);
    await walk(page, sun[0] ?? [0, 0]);
    await expect(told(page)).toContainText("עומדים על הסיבה", slow);
    await shot(page, "lands-6-sun");
    await tries(page, sun, /✓ אותה קרן/);
    await shot(page, "lands-7-told");
    await remembers(page, "lands-grow", 4, ["peak-15", "peak-21", "peak-30"]);
    await page.reload();
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await expect(told(page)).toContainText("הולכים אל ההר", slow);
    const hill = before([-6.3, 15.2], 1.47, 4.1);
    await walk(page, hill[0] ?? [0, 0]);
    await expect(told(page)).toContainText("בכל ק״מ", slow);
    await tries(page, hill, /יש 9°/);
    await shot(page, "lands-8-snow");
    await tries(page, hill, /✓ כמו/);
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
