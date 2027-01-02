import { expect, type Page, test } from "@playwright/test";
import { onStage } from "./gate";
import { byMap, help } from "./menu";
import { act, action, button, choose, fits, shot as picture, send, slow, take, wayOf, ways } from "./yard";

const shot = (page: Page, name: string) => picture(page, `fields-${name}`);
const question = /^כמה מנות מים צריך/;
const stages = "half road cross peak";

async function inFields(page: Page) {
  await expect(page.getByRole("heading", { name: question })).toBeVisible(slow);
  await expect(page.locator(".b-loading")).toBeHidden(slow);
}
/** The world itself is there, and not the drawing for phones that can't show it. */
const inWorld = (page: Page) => expect(page.locator(".ga-paper")).toHaveCount(0);
/** By its address, from the stage as a player does, or straight from another place, as a gate of the world leads. */
async function open(page: Page, look = "city", stage = false, before?: string, seen = stages) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(
    ([skin, demos]) => {
      localStorage.setItem("brainy.skin", skin as string);
      // The demonstrations have a test of their own.
      if (demos) localStorage.setItem("brainy.demo.geometry-fields", demos);
      if (!localStorage.getItem("brainy.street.detail")) localStorage.setItem("brainy.street.detail", "0");
      // In a world that is drawn slowly a picture stands for several steps: pace.ts.
      Object.assign(window, { brainySteps: 4 });
    },
    [look, seen],
  );
  if (before) {
    await page.goto(before);
    await expect(page.locator(".b-loading")).toBeHidden(slow);
  }
  await page.goto(stage ? "/#/game/geometry-areas" : "/#/game/geometry-fields");
  if (stage) {
    await onStage(page);
    await fits(page);
    await shot(page, `${look}-0-sign`);
    await button(page, "השלט אל השדות").click();
  }
  if (seen) await inFields(page);
  return errors;
}
/** What a screen reader hears of the field. It is there also while the question itself is put away. */
const described = async (page: Page) =>
  (await page.locator(".ga-ask .ga-heard, .ga-why .ga-heard").textContent()) ?? "";
/** How much water all of the rectangle takes, and how much this field does, from its description. */
async function needs(page: Page) {
  const words = await described(page);
  const [w = 0, h = 0, road = 0] = (words.match(/\d+/g) ?? []).map(Number);
  const area = words.includes("עצים")
    ? (w * h) / 2
    : words.includes("צומת")
      ? (w - 1) * (h - 1)
      : w * h - road;
  return { all: w * h, area };
}
const goOn = (page: Page) => page.locator(".b-next .b-button, .ga-next .b-button").first().click();
/** Tells how one knows it: after it bloomed three drawings come, and only one of them is of this field. */
async function tell(page: Page, wrong = false) {
  await expect(ways(page)).toHaveCount(3, slow);
  // They jump up one after the other.
  await page.waitForTimeout(2000);
  await fits(page);
  const words = await described(page);
  const right = words.includes("עצים") ? / : 2$/ : words.includes("שתי דרכים") ? /− 1\) × \(/ : /− 1\)/;
  if (wrong) {
    await shot(page, "ways");
    await take(page, wayOf(page, /^[^:−]* × \d+$/));
    await expect(page.getByText(/^ככה סופרים את כל השדה/)).toBeVisible();
    await page.waitForTimeout(3500);
    await fits(page);
    await shot(page, "ways-wrong");
  }
  const { w, h, long } = await sizes(page);
  // Of a single road there are two that write one less, and it is taken from the side that the road crosses.
  const one = words.includes("דרך ברוחב מטר") ? (long === h ? /^\(/ : /\)$/) : right;
  expect(w * h).toBeGreaterThan(0);
  await take(page, wayOf(page, one));
}
async function sizes(page: Page) {
  const words = await described(page);
  const [w = 0, h = 0, long = 0] = (words.match(/\d+/g) ?? []).map(Number);
  return { w, h, long };
}

test.describe("in the fields", () => {
  test.setTimeout(600_000);
  test.use({ actionTimeout: 90_000 });

  for (const look of ["city", "sketch"])
    test(`from the stage, every stage: too much, just right and it blooms, and back (${look})`, async ({
      page,
    }) => {
      test.skip(look === "sketch" && test.info().project.name === "desktop", "the phone is enough");
      const errors = await open(page, look, true);
      await page.waitForTimeout(4000);
      await inWorld(page);
      await fits(page);
      await shot(page, `${look}-1-half`);

      await button(page, "העיגול של החצי").click();
      await expect(button(page, "העיגול של החצי")).toHaveAttribute("aria-pressed", "true", slow);
      await expect(action(page)).toHaveAttribute("aria-label", "לסובב חצי על חצי");
      await act(page);
      await expect(page.getByText(/שני החצאים שווים בדיוק/)).toBeVisible(slow);
      await page.waitForTimeout(3500);
      await fits(page);
      await shot(page, `${look}-2-turned`);

      const { all, area } = await needs(page);
      await send(page, all);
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
      await page.waitForTimeout(1200);
      await shot(page, `${look}-4-water`);
      await expect(page.getByText("המים עברו גם לחצי השני.")).toBeVisible(slow);
      await page.waitForTimeout(500);
      await fits(page);
      await shot(page, `${look}-5-too-much`);
      await button(page, "לנסות שוב").click();
      await send(page, area);
      await act(page);
      await expect(page.getByText(`בול! ${area} מנות`)).toBeVisible(slow);
      await page.waitForTimeout(1500);
      await shot(page, `${look}-6-bloom`);
      await tell(page, true);
      await expect(page.getByText(new RegExp(` : 2 = ${area}$`))).toBeVisible(slow);
      await fits(page);
      await shot(page, `${look}-6-told`);
      await button(page, "לשדה הבא").click();
      await expect(page.getByRole("heading", { name: question })).toBeVisible();

      await choose(page, "דרך אחת");
      await page.waitForTimeout(1500);
      await shot(page, `${look}-7-tractor`);
      await page.waitForTimeout(4000);
      await fits(page);
      await help(page, "רמז קטן");
      await page.waitForTimeout(1500);
      await fits(page);
      await shot(page, `${look}-7-less`);
      const road = await needs(page);
      await send(page, road.all);
      await act(page);
      await expect(page.getByText("גם הדרך קיבלה מים.")).toBeVisible(slow);
      await page.waitForTimeout(500);
      await shot(page, `${look}-8-mud`);

      await choose(page, "שתי דרכים");
      await page.waitForTimeout(6000);
      await button(page, "העיגול של החלקים").click();
      await expect(button(page, "העיגול של החלקים")).toHaveAttribute("aria-pressed", "true", slow);
      await act(page);
      await expect(page.getByText(/^החלקים נצמדו למלבן אחד/)).toBeVisible(slow);
      await page.waitForTimeout(1500);
      await fits(page);
      await shot(page, `${look}-9-joined`);

      await choose(page, "משולש עם גובה בפנים");
      await page.waitForTimeout(3000);
      await fits(page);
      await shot(page, `${look}-10-peak`);
      const peak = await needs(page);
      await send(page, peak.area);
      await act(page);
      await tell(page);
      await expect(page.getByText(new RegExp(` : 2 = ${peak.area}$`))).toBeVisible(slow);
      // The same one again, and it is right at once.
      await button(page, "עוד פעם").click();
      await send(page, peak.area);
      await act(page);
      await expect(page.getByText(new RegExp(` : 2 = ${peak.area}$`))).toBeVisible(slow);
      await goOn(page);
      await byMap(page, "רחבות האור");
      await onStage(page);
      expect(errors).toEqual([]);
    });

  test("a test of five: nothing is told until the end, and then the score", async ({ page }) => {
    test.skip(test.info().project.name !== "galaxy-a16", "one phone is enough");
    await page.emulateMedia({ reducedMotion: "reduce" });
    const errors = await open(page);
    await choose(page, "דרכים בשדה");
    for (let i = 0; i < 5; i++) {
      await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", `${i}`, slow);
      const { area } = await needs(page);
      await send(page, i === 2 ? area - 1 : area);
      if (i === 0) await shot(page, "test");
      await act(page);
      if (i === 1 || i === 3) await tell(page);
    }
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
    // The practice begins with the first field of the same subject.
    await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "1", slow);
    await expect(page.getByRole("heading", { name: /במבחן$/ })).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("the first time the explorer solves one alone, and then it is the player's turn", async ({ page }) => {
    const errors = await open(page, "city", false, undefined, "");
    await expect(page.getByText(/^משקים רק את החצי המסומן/)).toBeVisible(slow);
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await inWorld(page);
    await fits(page);
    await shot(page, "demo-1");
    // Each step waits, and one goes on and back as one likes.
    await page.waitForTimeout(6000);
    await expect(page.getByText(/^משקים רק את החצי המסומן/)).toBeVisible();
    await button(page, "הבא").click();
    await expect(page.getByText(/^קודם כל השדה/)).toBeVisible(slow);
    await button(page, "הקודם").click();
    await expect(page.getByText(/^משקים רק את החצי המסומן/)).toBeVisible(slow);
    await button(page, "הבא").click();
    await expect(page.getByText(/^קודם כל השדה/)).toBeVisible(slow);
    await button(page, "הבא").click();
    await expect(page.getByText(/^עכשיו החצי השני מסתובב/)).toBeVisible(slow);
    await page.waitForTimeout(4000);
    await fits(page);
    await shot(page, "demo-2");
    await button(page, "הבא").click();
    await expect(page.getByText(/^לכן צריך רק חצי/)).toBeVisible(slow);
    await button(page, "הבא").click();
    await expect(button(page, "עכשיו תורי")).toBeVisible(slow);
    await expect(page.getByText("5 × 4 : 2 = 10")).toBeVisible();
    await fits(page);
    await shot(page, "demo-3");
    await button(page, "עכשיו תורי").click();
    await inFields(page);
    await fits(page);
    // And it is there whenever one wants it.
    await help(page, "איך מחשבים?");
    await expect(page.getByText(/^משקים רק את החצי המסומן/)).toBeVisible(slow);
    await button(page, "לדלג").click();
    await inFields(page);
    expect(errors).toEqual([]);
  });

  test("straight from another place in the world, and back to that same place", async ({ page }) => {
    const errors = await open(page, "city", false, "/#/game/geometry-triangles");
    await page.waitForTimeout(3000);
    await inWorld(page);
    await fits(page);
    await shot(page, "straight");
    await page.goBack();
    await expect(page).toHaveURL(/#\/game\/geometry-triangles$/, slow);
    await expect(page.getByRole("heading", { name: /^איזה גג הוא משולש/ })).toBeVisible(slow);
    expect(errors).toEqual([]);
  });

  test("the sign on the stage, with the keys", async ({ page }) => {
    test.skip(test.info().project.name !== "desktop", "with the keys");
    await page.addInitScript((demos) => {
      localStorage.setItem("brainy.street.detail", "0");
      localStorage.setItem("brainy.demo.geometry-fields", demos);
    }, stages);
    await page.goto("/#/game/geometry-areas");
    await onStage(page);
    // To the left, past the steps of the stage, and then up. At the sign the button on the right shows where it leads.
    // CI draws only a few pictures a second, so the way takes longer there.
    await page.keyboard.down("ArrowLeft");
    await page.waitForTimeout(12_000);
    await page.keyboard.down("ArrowUp");
    await expect(action(page)).toHaveAttribute("aria-label", "אל השדות", slow);
    await expect(action(page)).toHaveAttribute("aria-disabled", "false");
    await page.keyboard.up("ArrowUp");
    await page.keyboard.up("ArrowLeft");
    await page.keyboard.press("Space");
    await inFields(page);
  });
});

test("a phone with no 3D plays the same fields on paper", async ({ page }) => {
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
  const { area } = await needs(page);
  const amount = page.locator(".ga-set output");
  for (let i = 0; i < 40; i++) {
    const by = area - Number(await amount.innerText());
    if (!by) break;
    await button(page, by >= 10 ? "עוד עשר" : "עוד אחד").click();
  }
  await button(page, "לשלוח את המים").click();
  await expect(page.getByText(/^בול!/)).toBeVisible();
  await goOn(page);
  await tell(page, true);
  await shot(page, "paper-right");
  expect(errors).toEqual([]);
});
