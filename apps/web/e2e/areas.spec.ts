import { expect, type Page, test } from "@playwright/test";
import { holdTip, onStage, through, toGate } from "./gate";
import { byMap, help, stand } from "./menu";
import { act, button, choose, fits, shot as picture, send, slow } from "./yard";

const shot = (page: Page, name: string) => picture(page, `areas-${name}`);

/** By its address, or through the street as a player does. */
async function open(page: Page, look = "city", street = false) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript((skin) => {
    localStorage.setItem("brainy.skin", skin);
    // CI draws without a graphics chip, so the show is of light only, and without the band.
    if (!localStorage.getItem("brainy.street.detail")) localStorage.setItem("brainy.street.detail", "0");
    // In a world that is drawn slowly a picture stands for several steps: pace.ts.
    Object.assign(window, { brainySteps: 4 });
  }, look);
  await page.goto(street ? "/#/game/geometry-triangles" : "/#/game/geometry-areas");
  if (street) {
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await toGate(page);
    await shot(page, `${look}-0-gate`);
    await through(page);
  }
  await onStage(page);
  return errors;
}
/** How many tiles this floor has, from its description. */
async function area(page: Page) {
  const words = await page.locator(".ga-ask .ga-heard").innerText();
  const n = (words.replace("שורה אחת", "1").match(/\d+/g) ?? []).map(Number);
  const [h = 0, w = 0, ch = 0, cw = 0] = n;
  return h * w - ch * cw;
}
test.describe("on the stage", () => {
  test.setTimeout(600_000);
  test.use({ actionTimeout: 90_000 });

  test("explanations lie on nothing, before the circle, in it, and while the watch is set", async ({
    page,
  }) => {
    await page.addInitScript(() => localStorage.setItem("brainy.tips", "on"));
    const errors = await open(page);
    const say = page.locator(".b-tip-say");
    const seen = async (words: RegExp, name: string) => {
      await expect(say).toHaveText(words, slow);
      await holdTip(page);
      await expect(() => fits(page)).toPass(slow);
      await expect(say).toBeVisible();
      await shot(page, `tip-${name}`);
    };
    await seen(/^רצים|^עם החצים/, "1-go");
    await button(page, "העיגול של כמות האור").click();
    await seen(/נדלק!/, "2-act");
    await act(page);
    await seen(/^מכוונים|^חץ/, "3-set");
    expect(errors).toEqual([]);
  });

  for (const look of ["city", "sketch"])
    test(`from the street, every stage: too much, just right and a show, and back (${look})`, async ({
      page,
    }) => {
      test.skip(look === "sketch" && test.info().project.name === "desktop", "the phone is enough");
      const errors = await open(page, look, true);
      await fits(page);
      await shot(page, `${look}-1-first`);

      const first = await area(page);
      await send(page, first + 2);
      await page.waitForTimeout(700);
      await fits(page);
      await shot(page, `${look}-2-watch`);
      if (test.info().project.name === "galaxy-a16") {
        // As low as inside another app: the watch moves beside the circle, and the tiles stay big.
        const size = page.viewportSize() as { width: number; height: number };
        await page.setViewportSize({ width: size.width, height: 592 });
        await page.waitForTimeout(1500);
        await fits(page);
        await shot(page, `${look}-2-low`);
        await page.setViewportSize(size);
      }
      await act(page);
      await page.waitForTimeout(1200);
      await shot(page, `${look}-3-beam`);
      await expect(page.locator('.ga-ask[data-told="missed"]')).toBeVisible(slow);
      await page.waitForTimeout(500);
      await fits(page);
      await shot(page, `${look}-4-spilled`);
      // After a mistake the door to help calls, and one can see how it is done and come back to the same floor.
      await expect(page.locator(".b-help[data-calls]")).toBeVisible();
      await help(page, "איך מחשבים?");
      await expect(page.getByRole("img", { name: "צעד 1 מתוך 4" })).toBeVisible(slow);
      await button(page, "הבא").click();
      await page.waitForTimeout(1500);
      await fits(page);
      await shot(page, `${look}-4-steps`);
      await button(page, "לדלג").click();
      await button(page, "לנסות שוב").click();
      await send(page, first);
      await act(page);
      await expect(page.getByText(`בול! ${first} אריחים מוארים`)).toBeVisible(slow);
      await page.waitForTimeout(1500);
      await fits(page);
      await shot(page, `${look}-5-show`);
      // The show can be left in the middle.
      await button(page, "לרחבה הבאה").click();
      await expect(page.getByRole("heading", { name: "כמה אריחים של אור צריך?" })).toBeVisible();

      await choose(page, "שורות שלמות");
      await button(page, "העיגול של השורות").click();
      await expect(button(page, "העיגול של השורות")).toHaveAttribute("aria-pressed", "true", slow);
      await act(page);
      await expect(page.getByText(/^שורה אחת של \d+: \d+$/)).toBeVisible(slow);
      await shot(page, `${look}-6-row`);

      await choose(page, "רק האורכים");
      await page.waitForTimeout(3000);
      await fits(page);
      await shot(page, `${look}-7-lengths`);

      // Fewer and fewer tiles to count, and then a side that is longer than ten.
      await choose(page, "שורה וטור");
      await page.waitForTimeout(1500);
      await fits(page);
      await shot(page, `${look}-7-edge`);
      await choose(page, "מספרים גדולים");
      await button(page, "העיגול של החלוקה").click();
      await expect(button(page, "העיגול של החלוקה")).toHaveAttribute("aria-pressed", "true", slow);
      await act(page);
      await expect(page.getByText(/^מלבן של 10 על \d+, ומלבן של [12] על \d+$/)).toBeVisible(slow);
      await page.waitForTimeout(700);
      await fits(page);
      await shot(page, `${look}-7-big`);

      await choose(page, "רחבה עם פינה חסרה");
      await button(page, "העיגול של החלוקה").click();
      await expect(button(page, "העיגול של החלוקה")).toHaveAttribute("aria-pressed", "true", slow);
      await act(page);
      await expect(page.getByText(/^מלבן של \d+ על \d+, ומלבן של/)).toBeVisible(slow);
      await page.waitForTimeout(700);
      await fits(page);
      await shot(page, `${look}-8-corner`);
      await send(page, await area(page));
      await act(page);
      await expect(page.getByText(/^בול! \d+ ועוד \d+ הם \d+$/)).toBeVisible(slow);
      await page.locator(".b-next .b-button").first().click();
      await byMap(page, "רחוב הגגות");
      await expect(page.getByRole("heading", { name: /^איזה גג הוא משולש/ })).toBeVisible(slow);
      await expect(page.locator(".b-loading")).toBeHidden(slow);
      expect(errors).toEqual([]);
    });

  test("walking up the steps counts the tiles", async ({ page }) => {
    test.skip(test.info().project.name !== "desktop", "with the keys");
    const errors = await open(page);
    await button(page, "העיגול של כמות האור").click();
    await expect(button(page, "העיגול של כמות האור")).toHaveAttribute("aria-pressed", "true", slow);
    await page.keyboard.down("ArrowUp");
    await expect(page.getByText(/^\d+ אריחים נספרו$/)).toBeVisible(slow);
    await page.keyboard.up("ArrowUp");
    await shot(page, "walked");
    expect(errors).toEqual([]);
  });

  test("a test of five: nothing is told until the end, and then the score", async ({ page }) => {
    test.skip(test.info().project.name === "galaxy-a16-sideways", "one phone is enough");
    await page.emulateMedia({ reducedMotion: "reduce" });
    const errors = await open(page);
    await choose(page, "מלבנים");
    for (let i = 0; i < 5; i++) {
      await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", `${i}`, slow);
      await expect(button(page, /רמז|איך מחשבים/)).toHaveCount(0);
      const n = await area(page);
      await send(page, i === 2 ? n - 1 : n);
      await act(page);
    }
    await expect(
      page.getByText("עכשיו יורים את הכול, ורואים").or(page.getByText(/^בול!/)).first(),
    ).toBeVisible(slow);
    await button(page, "לסיכום").click();
    await expect(page.getByRole("heading", { name: "4 מתוך 5 במבחן" })).toBeVisible(slow);
    await expect(page.getByRole("img", { name: "4 מתוך 5 נכונות" })).toBeVisible();
    await expect(page.locator(".b-message")).toHaveCount(0);
    // Where to go on is on the ground, once the celebration is over.
    const on = button(page, "עוד אימון");
    await expect(on.or(button(page, "להמשיך"))).toBeVisible(slow);
    if (!(await on.isVisible())) await button(page, "להמשיך").click();
    await expect(on).toBeVisible(slow);
    await fits(page);
    await shot(page, "end");
    await on.click();
    await act(page);
    await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0", slow);
    await expect(page.getByRole("heading", { name: /במבחן$/ })).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("the settings, and the band that comes to the show", async ({ page }) => {
    test.skip(test.info().project.name === "galaxy-a16-sideways", "one phone is enough");
    await page.addInitScript(() => localStorage.setItem("brainy.street.detail", "1"));
    const band = page.waitForResponse(/builder.*\.glb$/, slow);
    const music = page.waitForResponse(/\.m4a$/, slow);
    const errors = await open(page);
    await button(page, "הגדרות").click();
    await stand(page);
    await fits(page);
    await shot(page, "settings");
    await page.goBack();
    await expect(page.getByRole("region", { name: "הגדרות" })).toBeHidden();
    await band;
    expect((await music).ok()).toBe(true);
    await page.waitForTimeout(8000);
    await send(page, await area(page));
    await act(page);
    await expect(page.getByText(/^בול!/)).toBeVisible(slow);
    for (const i of [1, 2, 3]) {
      await page.waitForTimeout(900);
      await shot(page, `band-${i}`);
    }
    // What was played is kept, so that something else comes first the next time.
    expect(await page.evaluate(() => localStorage.getItem("brainy.music"))).toMatch(/-\d$/);
    expect(errors).toEqual([]);
  });
});

test("a phone with no 3D plays the same floors on paper", async ({ page }) => {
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
  const errors = await open(page);
  await fits(page);
  await shot(page, "paper");
  const n = await area(page);
  const amount = page.locator(".ga-set output");
  for (let i = 0; i < 40; i++) {
    const by = n - Number(await amount.innerText());
    if (!by) break;
    await button(page, by >= 10 ? "עוד עשר" : "עוד אחד").click();
  }
  await button(page, "לירות את האור").click();
  await expect(page.getByText(`בול! ${n} אריחים מוארים`)).toBeVisible();
  await shot(page, "paper-right");
  expect(errors).toEqual([]);
});
