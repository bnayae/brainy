import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { answerOf, type Item } from "../../../games/geometry-triangles/src/logic/item";
import { newRound, type Stage } from "../../../games/geometry-triangles/src/logic/round";

const pack = new URL("../../../games/geometry-triangles/src/packs/triangles.json", import.meta.url);
const pool = (JSON.parse(readFileSync(pack, "utf8")) as { items: Item[] }).items;
/** The same tasks that the page picks, because `Math.random` is held still there too. */
const tasks = (stage: Stage) => newRound(pool, stage, new Set(), () => 0.5).items;
const miss = (t: Item) => (answerOf(t) + 1) % 3;

const shot = (page: Page, name: string) =>
  page.screenshot({ path: `shots/${test.info().project.name}-triangles-${name}.png` });

/** Nothing runs off the screen, and everything that is pressed is big enough for a small finger. */
async function fits(page: Page) {
  const size = page.viewportSize() as { width: number; height: number };
  for (const button of await page.getByRole("button").all()) {
    const box = await button.boundingBox();
    const name = (await button.getAttribute("aria-label")) ?? (await button.innerText());
    expect(Math.min(box?.width ?? 0, box?.height ?? 0), name).toBeGreaterThanOrEqual(47.9);
    expect(box?.x, name).toBeGreaterThanOrEqual(0);
    expect((box?.x ?? 0) + (box?.width ?? 0), name).toBeLessThanOrEqual(size.width);
  }
}

async function open(page: Page, how: "do" | "watch" | "solve", look = "city") {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(
    ([way, skin]) => {
      localStorage.setItem("brainy.triangles.how", way as string);
      localStorage.setItem("brainy.skin", skin as string);
      // CI draws without a graphics chip, so it gets the light street.
      localStorage.setItem("brainy.street.level", "0");
    },
    [how, look],
  );
  const explorer = how === "solve" ? null : page.waitForResponse(/\.glb$/, { timeout: 60_000 });
  await page.goto("/#/game/geometry-triangles");
  await expect(page.getByRole("heading", { name: "סוגי משולשים" })).toBeVisible();
  await explorer;
  if (how !== "solve") await expect(page.getByRole("status")).toBeHidden({ timeout: 60_000 });
  // Only now: while the street loads, its parts get names of their own by chance.
  await page.evaluate(() => {
    Math.random = () => 0.5;
  });
  return errors;
}
const thing = (page: Page, i: number) => page.getByRole("button", { name: new RegExp(`^(גג|פסל) ${i + 1}`) });

/** On a phone the stick is all free: nothing lies over it or touches it, so the thumb can't press something else. */
async function thumb(page: Page) {
  if (test.info().project.name === "desktop") return;
  const under = await page.locator(".b-stick").evaluate((stick) => {
    const { x, y, width, height } = stick.getBoundingClientRect();
    const covered = [[0, 0]]
      .concat(Array.from({ length: 16 }, (_, i) => [Math.cos(i * 0.3927), Math.sin(i * 0.3927)]))
      .map(([a = 0, b = 0]) =>
        document.elementFromPoint(x + width * (0.5 + a * 0.48), y + height * (0.5 + b * 0.48)),
      )
      .filter((e) => !stick.contains(e));
    return { width, covered: covered.map((e) => e?.className) };
  });
  expect(under).toEqual({ width: 124, covered: [] });
}

test.describe("in the street", () => {
  test.setTimeout(480_000);
  test.use({ actionTimeout: 90_000 });
  const slow = { timeout: 60_000 };

  for (const look of ["city", "sketch"])
    test(`a whole practice round with a mistake, running and throwing (${look})`, async ({ page }) => {
      test.skip(
        look === "sketch" && test.info().project.name !== "galaxy-a16-sideways",
        "one size is enough",
      );
      const errors = await open(page, "do", look);
      await shot(page, `${look}-1-door`);
      await fits(page);
      await page.getByRole("button", { name: "מתאמנים" }).click();
      for (const [i, t] of tasks("practice").entries()) {
        await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", `${i}`, slow);
        if (i === 0) {
          await page
            .getByRole("button", { name: /^רמז|^$/ })
            .last()
            .click();
          await expect(page.getByText(/מסתכלים רק על הזווית הגדולה/)).toBeVisible();
          await fits(page);
          await shot(page, `${look}-2-hint`);
          await thing(page, miss(t)).click();
          await page.getByRole("button", { name: "לזרוק אנרגיה" }).click();
          await expect(page.getByText(/^לא הפעם/)).toBeVisible(slow);
          await page.waitForTimeout(1200);
          await fits(page);
          await shot(page, `${look}-3-miss`);
          await page.getByRole("button", { name: "לנסות שוב" }).click();
        }
        // No number lies under the stick or the buttons, wherever the explorer is.
        if (i > 0) for (const n of [0, 1, 2]) await thing(page, n).click({ trial: true });
        await thumb(page);
        // Passing behind a number, the explorer is seen through it. Upright they stand above it.
        if (i === 1 && test.info().project.name !== "galaxy-a16") {
          await page
            .locator(".gt-label")
            .nth(1)
            .evaluate((e) => {
              new MutationObserver(() => {
                if (!e.hasAttribute("data-glass")) return;
                document.body.dataset.passed = getComputedStyle(e).backgroundColor;
              }).observe(e, { attributeFilter: ["data-glass"] });
            });
          await thing(page, 0).click();
          await page.waitForTimeout(2500);
          await thing(page, 2).click();
          // The chosen number doesn't reach under the big buttons.
          await expect(thing(page, 2)).toHaveAttribute("aria-pressed", "true", slow);
          const [number, button] = await Promise.all([
            thing(page, 2).boundingBox(),
            page.getByRole("button", { name: "לזרוק אנרגיה" }).boundingBox(),
          ]);
          if (!number || !button) throw new Error("the number or the button isn't there");
          const beside = number.x + number.width <= button.x;
          expect(beside || number.y + number.height <= button.y).toBe(true);
          await expect(page.locator("body")).toHaveAttribute("data-passed", /./, slow);
          await expect(page.locator(".gt-label[data-glass]")).toHaveCount(0, slow);
        }
        await thing(page, answerOf(t)).click();
        await page.getByRole("button", { name: i % 2 ? "לרוץ ולגעת" : "לזרוק אנרגיה" }).click();
        await expect(page.getByText(/^נכון!/)).toBeVisible(slow);
        await thumb(page);
        if (i === 0 || i === 3) {
          await page.waitForTimeout(1200);
          await shot(page, `${look}-${i ? "5-statue" : "4-right"}`);
        }
        await page.getByRole("button", { name: i === 4 ? "לסיכום" : "למשימה הבאה" }).click();
      }
      await expect(page.getByText(/4 מהם זוהו כבר בניסיון הראשון/)).toBeVisible();
      await shot(page, `${look}-6-end`);
      expect(errors).toEqual([]);
    });

  test("only the keyboard, and less motion", async ({ page }) => {
    test.skip(test.info().project.name !== "desktop", "a keyboard belongs to a computer");
    await page.emulateMedia({ reducedMotion: "reduce" });
    const errors = await open(page, "do");
    const press = async (name: string) => {
      await page.getByRole("button", { name }).focus();
      await page.keyboard.press("Enter");
    };
    await press("למבחן");
    for (const [i, t] of tasks("test").entries()) {
      await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", `${i}`, slow);
      await expect(page.getByRole("button", { name: "לזרוק אנרגיה" })).toHaveAttribute(
        "aria-disabled",
        "false",
        slow,
      );
      if (i === 0) {
        // The arrows run, and what stands closest is chosen.
        await page.keyboard.down("ArrowLeft");
        await expect(thing(page, 0)).toHaveAttribute("aria-pressed", "true", slow);
        await page.keyboard.up("ArrowLeft");
      }
      await page.keyboard.press(`${(i === 2 ? miss(t) : answerOf(t)) + 1}`);
      await page.keyboard.press("Space");
    }
    await expect(page.getByRole("heading", { name: "4 מתוך 5 במבחן" })).toBeVisible(slow);
    expect(errors).toEqual([]);
  });

  test("changing the way in the middle keeps the progress", async ({ page }) => {
    const errors = await open(page, "watch");
    await page.getByRole("button", { name: "מתאמנים" }).click();
    const [first, second] = tasks("practice") as [Item, Item];
    await thing(page, answerOf(first)).click();
    await expect(page.getByText(/^נכון!/)).toBeVisible(slow);
    await page.getByRole("button", { name: "למשימה הבאה" }).click();
    await page.getByRole("button", { name: "איך משחקים" }).click();
    await page.getByRole("button", { name: /רק פותרים/ }).click();
    await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "1");
    await page.getByRole("button", { name: new RegExp(`^${answerOf(second) + 1}`) }).click();
    await expect(page.getByText(/^נכון!/)).toBeVisible();
    await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "2");
    expect(errors).toEqual([]);
  });
});

test("a phone with no 3D plays the same test on paper, after learning", async ({ page }) => {
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      kind: string,
      ...rest: unknown[]
    ) {
      return kind.startsWith("webgl")
        ? null
        : (real as (...a: unknown[]) => unknown).call(this, kind, ...rest);
    } as typeof real;
  });
  const errors = await open(page, "solve");
  await expect(page.getByText(/לא נפתח במכשיר הזה/)).toBeVisible();
  await page.getByRole("button", { name: "לומדים" }).click();
  for (let i = 0; i < 4; i++) {
    await page.waitForTimeout(900);
    await fits(page);
    await shot(page, `paper-learn-${i + 1}`);
    await page.getByRole("button", { name: "הבא" }).click();
  }
  await page.getByRole("button", { name: "למבחן" }).click();
  for (const [i, t] of tasks("test").entries()) {
    await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", `${i}`);
    await fits(page);
    if (i === 0) await shot(page, "paper-test");
    await page.getByRole("button", { name: new RegExp(`^${(i < 2 ? miss(t) : answerOf(t)) + 1}`) }).click();
  }
  await expect(page.getByRole("heading", { name: "3 מתוך 5 במבחן" })).toBeVisible();
  await page.waitForTimeout(900);
  await fits(page);
  await shot(page, "paper-end");
  expect(errors).toEqual([]);
});

test("the free run has the same stick, and it moves the explorer", async ({ page }) => {
  test.skip(test.info().project.name === "desktop", "a stick belongs to a phone");
  test.setTimeout(120_000);
  await page.addInitScript(() => localStorage.setItem("brainy.street.level", "0"));
  await page.goto("/#/street-check");
  await page.getByRole("button", { name: "ריצה חופשית: עיר" }).click();
  await expect(page.getByText(/תמונות בשנייה/)).toBeVisible({ timeout: 60_000 });
  await thumb(page);
  await fits(page);
  const stick = await page.locator(".b-stick").boundingBox();
  if (!stick) throw new Error("no stick");
  const [x, y] = [stick.x + stick.width / 2, stick.y + stick.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 80, y, { steps: 3 });
  await expect(page.locator(".b-stick span")).toHaveAttribute("style", /translate\(36px/);
  await page.waitForTimeout(2500);
  await shot(page, "free-run");
  await page.mouse.up();
  await expect(page.locator(".b-stick span")).toHaveAttribute("style", "");
});

test("the speed check runs through every level and gives a result to copy", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/#/street-check/2");
  await page.getByRole("button", { name: "בדיקה: עיר" }).click();
  const result = page.getByRole("textbox");
  await expect(result).toBeVisible({ timeout: 100_000 });
  await expect(result).toHaveValue(/עיר, לבד, קל .*\n.*בינוני .*\n.*עשיר/);
  await shot(page, "speed");
});
