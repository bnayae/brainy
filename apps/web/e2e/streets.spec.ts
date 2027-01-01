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
  await pace(page, 8);
}

/** What is asked here now, and the button that does it. */
const told = (page: Page) => page.locator(".tw-told");
const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();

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
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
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
    for (const x of [-5.1, -1.4, 2.3]) {
      await walk(page, [x, -12.3], 0.4);
      await press(page, "לבחור בדרך הזאת");
      await expect(told(page)).toContainText(/יוצא|=/, slow);
      if (((await told(page).textContent()) ?? "").includes("=")) break;
    }
    await shot(page, "times-6-done");
    await press(page, "הבא");
    // Away from the board it says where to go, and one may leave in the middle and come back.
    await expect(told(page)).toContainText("עולים על הלוח", slow);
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
    await page.goto("/#/place/fractions");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await walk(page, front());
    await expect(told(page)).toContainText("להציף", slow);
    await expect(told(page)).toContainText("עולים על אחד החלקים");
    await shot(page, "fountain-1");
    const asked = Number((await page.locator(".tw-part span > :first-child").first().innerText()).trim());
    // Three are wet on arrival. One is always wrong first.
    const change = async (i: number, name: string) => {
      await walk(page, part(i));
      await press(page, name);
    };
    if (asked === 4) {
      for (const i of [3, 4]) await change(i, "להציף את החלק");
    } else await change(3, "להציף את החלק");
    const wet = asked === 4 ? 5 : 4;
    await walk(page, front(), 0.4);
    await press(page, "לבדוק");
    await expect(told(page)).toContainText("יצא", slow);
    await shot(page, "fountain-2");
    for (let i = wet; i < asked; i++) await change(i, "להציף את החלק");
    for (let i = wet - 1; i >= asked; i--) await change(i, "לייבש את החלק");
    await walk(page, front(), 0.4);
    await press(page, "לבדוק");
    await expect(told(page)).toContainText("איך יודעים?", slow);
    await shot(page, "fountain-3");
    const next = page.getByRole("button", { name: "הבא", exact: true });
    for (const x of [-2.7, 0, 2.7]) {
      await walk(page, front(x), 0.4);
      await press(page, "לבחור בדרך הזאת");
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
