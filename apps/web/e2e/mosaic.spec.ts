import { expect, type Page, test } from "@playwright/test";
import { together } from "../../../games/geometry-areas/src/logic/mosaic/together";
import { byMap, help } from "./menu";
import { act, button, choose, fits, shot as picture, send, slow, take, thumb, wayOf, ways } from "./yard";

const shot = (page: Page, name: string) => picture(page, `mosaic-${name}`);
const parts = ["את הגוף", "את הזנב", "את הירך", "את הראש", "את קצה הזנב", "רגל אחת עם הכף שלה"];
const asked = (page: Page, i: number) =>
  expect(page.getByRole("heading", { name: `כמה אור צריך כדי למלא ${parts[i]}?` })).toBeVisible(slow);

async function open(page: Page, look = "city", seen = "body tail hip head tip leg") {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(
    ([skin, demos]) => {
      localStorage.setItem("brainy.skin", skin as string);
      if (demos) localStorage.setItem("brainy.demo.geometry-mosaic", demos);
      if (!localStorage.getItem("brainy.street.detail")) localStorage.setItem("brainy.street.detail", "0");
      // In a world that is drawn slowly a picture stands for several steps: pace.ts.
      Object.assign(window, { brainySteps: 4 });
    },
    [look, seen],
  );
  await page.goto("/#/game/geometry-mosaic");
  await expect(page.locator(".b-loading")).toBeHidden(slow);
  // The world itself is there, and not the drawing for phones that can't show it.
  await expect(page.locator(".ga-paper")).toHaveCount(0);
  return errors;
}
const right = (page: Page) => expect(page.getByRole("heading", { name: /^בול!/ }).first()).toBeVisible(slow);

test.describe("on the mosaic", () => {
  test.setTimeout(600_000);
  test.use({ actionTimeout: 90_000 });

  for (const look of ["city", "sketch"])
    test(`a mistake shows the twin, the right amount gives it colour, and one tells how (${look})`, async ({
      page,
    }) => {
      test.skip(look === "sketch" && test.info().project.name === "desktop", "the phone is enough");
      const errors = await open(page, look);
      await asked(page, 0);
      await page.waitForTimeout(3000);
      await fits(page);
      await thumb(page);
      await shot(page, `${look}-1-body`);
      await choose(page, "הירך והחזה");
      await asked(page, 2);
      await page.waitForTimeout(4000);
      await fits(page);
      await help(page, "רמז קטן");
      await page.waitForTimeout(1500);
      await fits(page);
      await shot(page, `${look}-2-hint`);
      await send(page, 20);
      await page.waitForTimeout(700);
      await fits(page);
      await shot(page, `${look}-3-watch`);
      if (test.info().project.name === "galaxy-a16") {
        const size = page.viewportSize() as { width: number; height: number };
        await page.setViewportSize({ width: size.width, height: 592 });
        await page.waitForTimeout(1500);
        await fits(page);
        await shot(page, `${look}-3-low`);
        await page.setViewportSize(size);
      }
      await act(page);
      await expect(page.getByText("זה מספיק גם לתאום. צריך רק חצי.")).toBeVisible(slow);
      await page.waitForTimeout(1200);
      await fits(page);
      await shot(page, `${look}-4-twin`);
      await button(page, "לנסות שוב").click();
      await send(page, 10);
      await act(page);
      await right(page);
      await page.waitForTimeout(2500);
      await shot(page, `${look}-5-colour`);
      await expect(ways(page)).toHaveCount(3, slow);
      await page.waitForTimeout(2000);
      await fits(page);
      await shot(page, `${look}-6-ways`);
      await take(page, wayOf(page, / : 2$/));
      await expect(page.getByText(/ : 2 = 10$/)).toBeVisible(slow);
      await fits(page);
      expect(errors).toEqual([]);
    });

  test("the last part, and the fox lives: it runs, one walks meanwhile, and it is a mosaic again", async ({
    page,
  }) => {
    const errors = await open(page);
    await choose(page, "הרגליים");
    await asked(page, 5);
    await send(page, 8);
    await act(page);
    await right(page);
    for (const [i, wait] of [3000, 4000, 4000, 4000].entries()) {
      await page.waitForTimeout(wait);
      await shot(page, `fox-${i + 1}`);
    }
    await fits(page);
    // The words lie in lines, and not in a column of one word under the other.
    const said = await page.locator(".ga-ask p:not(.ga-heard, .ga-math)").last().boundingBox();
    expect(said?.width).toBeGreaterThan(said?.height ?? 0);
    // Whoever has seen enough goes on, also while it still runs.
    await button(page, "לסיכום").click();
    await expect(page.getByRole("heading", { name: "השועל שלם" })).toBeVisible(slow);
    await expect(page.locator(".b-message")).toHaveCount(0);
    // There is no test on the mosaic, so on the ground there is one way on.
    const on = button(page, "עוד אימון");
    await expect(on.or(button(page, "להמשיך"))).toBeVisible(slow);
    if (!(await on.isVisible())) await button(page, "להמשיך").click();
    await expect(on).toBeVisible(slow);
    await fits(page);
    await shot(page, "whole");
    await on.click();
    await act(page);
    await asked(page, 0);
    expect(errors).toEqual([]);
  });

  test("after two mistakes one like it is solved together, on the mosaic itself", async ({ page }) => {
    test.skip(test.info().project.name === "desktop", "the phone is enough");
    const errors = await open(page);
    await choose(page, "הירך והחזה");
    await asked(page, 2);
    await send(page, 20);
    await act(page);
    await button(page, "לנסות שוב").click();
    await send(page, 20);
    await act(page);
    await button(page, "פותרים יחד דומה").click();
    for (const [i, { title, answer }] of together("hip").steps.entries()) {
      await expect(page.getByRole("heading", { name: title })).toBeVisible(slow);
      const circle = page.locator(".ga-spot").filter({ hasText: new RegExp(`^${answer}$`) });
      await expect(circle).toBeVisible(slow);
      await page.waitForTimeout(1500);
      await fits(page);
      await shot(page, `together-${i + 1}`);
      await circle.click();
      await act(page);
    }
    await button(page, "בחזרה לפסיפס").click();
    await asked(page, 2);
    expect(errors).toEqual([]);
  });

  test("the steps, by the player's own pace, and the map leads away at any time", async ({ page }) => {
    test.skip(test.info().project.name === "desktop", "the phone is enough");
    const errors = await open(page, "city", "");
    await expect(page.getByText(/^הנה מקבילית אחרת/)).toBeVisible(slow);
    await page.waitForTimeout(1500);
    await shot(page, "steps-1");
    await button(page, "הבא").click();
    await expect(page.getByText(/^מיישרים אותה/)).toBeVisible(slow);
    await page.waitForTimeout(3000);
    await fits(page);
    await shot(page, "steps-2");
    await byMap(page, "שכונת הגאומטריה");
    await expect(page).toHaveURL(/place\/geometry$/, slow);
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await page.waitForTimeout(2500);
    await shot(page, "outside");
    expect(errors).toEqual([]);
  });

  test("it lies in the square: the player runs there by the map, and steps onto it by foot", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    // It was finished once, so in the square too it has its colours.
    await page.addInitScript(() => {
      localStorage.setItem("brainy.street.detail", "0");
      // In a world that is drawn slowly a picture stands for several steps: pace.ts.
      Object.assign(window, { brainySteps: 4 });
      localStorage.setItem("brainy.done", "mosaic");
    });
    const outside = async () => {
      await expect(page).toHaveURL(/#\/place\/geometry$/, slow);
      await expect(page.getByRole("heading", { name: "שכונת הגאומטריה", exact: true })).toBeVisible(slow);
      await expect(page.locator(".b-loading")).toBeHidden(slow);
    };
    const inside = async () => {
      await expect(page).toHaveURL(/#\/game\/geometry-mosaic$/, { timeout: 200_000 });
      await expect(page.locator(".b-loading")).toBeHidden(slow);
      await expect(page.locator(".ga-play")).toBeVisible(slow);
    };
    await page.goto("/#/place/geometry");
    await outside();
    await byMap(page, "הפסיפס");
    await expect(page.locator(".tw-said")).toHaveText("רצים אל הפסיפס");
    await inside();
    await byMap(page, "שכונת הגאומטריה");
    await outside();
    // One stepped off it, and it is right there.
    await page.waitForTimeout(1500);
    await shot(page, "square");
    if (test.info().project.name === "desktop") {
      await page.keyboard.down("ArrowUp");
      await inside();
      await page.keyboard.up("ArrowUp");
    } else {
      const box = await page.locator(".b-stick").boundingBox();
      const [x, y] = [(box?.x ?? 0) + (box?.width ?? 0) / 2, (box?.y ?? 0) + (box?.height ?? 0) / 2];
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x, y - 40);
      await inside();
      await page.mouse.up();
    }
    expect(errors).toEqual([]);
  });
});
