import { expect, type Page, test } from "@playwright/test";
import { onStage } from "./gate";
import { help } from "./menu";
import { act, button, choose, fits, shot as picture, send, slow, take, thumb, ways } from "./yard";

const shot = (page: Page, name: string) => picture(page, `shapes-${name}`);
const phone = () => test.info().project.name !== "desktop";

async function open(page: Page, look = "city") {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript((skin) => {
    localStorage.setItem("brainy.skin", skin);
    localStorage.setItem("brainy.street.detail", "0");
    // In a world that is drawn slowly a picture stands for several steps: pace.ts.
    Object.assign(window, { brainySteps: 4 });
  }, look);
  await page.goto("/#/game/geometry-areas");
  return errors;
}
/** How much light the shape needs, from its description. */
async function area(page: Page) {
  const words = (await page.locator(".ga-ask .ga-heard").textContent()) ?? "";
  const [a = 0, b = 0, c = 0] = (words.match(/\d+/g) ?? []).map(Number);
  if (words.startsWith("טרפז")) return ((a + b) * c) / 2;
  return words.startsWith("מקבילית") ? a * b : (a * b) / 2;
}
/** Among the three ways to calculate, the one that comes to this number. */
async function tell(page: Page, n: number) {
  await expect(ways(page)).toHaveCount(3, slow);
  for (const way of await ways(page).all()) {
    const math = ((await way.locator("bdi").textContent()) ?? "").replaceAll("×", "*").replaceAll(":", "/");
    if (/^[\d\s+*/()]+$/.test(math) && Function(`return ${math}`)() === n) return take(page, way);
  }
  throw new Error(`no way comes to ${n}`);
}

test.describe("shapes on the stage", () => {
  // A big window without a graphics chip draws slowly: it has taken from 7 to 10 minutes.
  test.setTimeout(900_000);
  test.use({ actionTimeout: 90_000 });

  for (const look of ["city", "sketch"])
    test(`a twin comes or a part moves, the light fills it, and one tells how one knows (${look})`, async ({
      page,
    }) => {
      test.skip(look === "sketch" && test.info().project.name !== "galaxy-a16", "one phone is enough");
      const errors = await open(page, look);
      await onStage(page);
      for (const [stage, circle, said] of [
        ["משולש ישר זווית", "העיגול של התאום", /^ביחד עם התאום: מלבן/],
        ["מקבילית", "העיגול של החלק שזז", /^אותם אריחים, ועכשיו מלבן/],
        ["כל משולש", "העיגול של התאום", /^ביחד עם התאום: מקבילית/],
        ["טרפז", "העיגול של התאום", /^ביחד עם התאום: (מקבילית|מלבן)/],
      ] as const) {
        const name = `${look}-${stage.replaceAll(" ", "-")}`;
        await choose(page, stage);
        await page.waitForTimeout(2500);
        await fits(page);
        await thumb(page);
        await shot(page, `${name}-1`);
        await button(page, circle).click();
        await expect(button(page, circle)).toHaveAttribute("aria-pressed", "true", slow);
        await act(page);
        await expect(page.getByText(said)).toBeVisible(slow);
        await page.waitForTimeout(2500);
        await fits(page);
        await shot(page, `${name}-2`);
        const slide = button(page, "העיגול של החלק שזז");
        if (circle === "העיגול של התאום" && (await slide.count())) {
          // The parallelogram is calculated too: its end goes to the other side, at the same circle.
          await expect(slide).toHaveAttribute("aria-pressed", "true", slow);
          await act(page);
          await expect(page.getByText(/^המקבילית נהייתה מלבן/)).toBeVisible(slow);
          await page.waitForTimeout(2500);
          await fits(page);
          await shot(page, `${name}-2-rectangle`);
        }
        const n = await area(page);
        if (stage === "משולש ישר זווית") {
          // Without the half, the twin is full of light too.
          await send(page, 2 * n);
          await act(page);
          await expect(page.getByText("האור מילא גם את התאום. צריך רק חצי.")).toBeVisible(slow);
          await page.waitForTimeout(1500);
          await fits(page);
          await shot(page, `${name}-3-twice`);
          await button(page, "לנסות שוב").click();
        }
        await send(page, n);
        await act(page);
        await button(page, "ואיך יודעים?").click(slow);
        await expect(ways(page)).toHaveCount(3, slow);
        await page.waitForTimeout(2500);
        await fits(page);
        await thumb(page);
        await shot(page, `${name}-4-why`);
        await tell(page, n);
        await expect(page.locator(".ga-math")).toHaveText(new RegExp(` = ${n}$`), slow);
        await page.waitForTimeout(1200);
        await fits(page);
        await shot(page, `${name}-5`);
      }
      await help(page, "איך מחשבים?");
      await button(page, "הבא").click();
      await page.waitForTimeout(4500);
      await fits(page);
      await shot(page, `${look}-steps`);
      expect(errors).toEqual([]);
    });

  test("in a low window, as inside another app, everything still has room", async ({ page }) => {
    test.skip(!phone(), "for a phone");
    const up = test.info().project.name === "galaxy-a16";
    await page.setViewportSize(up ? { width: 360, height: 553 } : { width: 700, height: 266 });
    const errors = await open(page);
    await onStage(page);
    await choose(page, "טרפז");
    await page.waitForTimeout(2500);
    await fits(page);
    await shot(page, "low-1");
    const n = await area(page);
    await send(page, n);
    await fits(page);
    await act(page);
    await button(page, "ואיך יודעים?").click(slow);
    await expect(ways(page)).toHaveCount(3, slow);
    await page.waitForTimeout(2500);
    await fits(page);
    await thumb(page);
    await shot(page, "low-2-why");
    expect(errors).toEqual([]);
  });
});

test("a phone with no 3D plays the same shapes on paper", async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  const errors = await open(page);
  for (const stage of ["משולש ישר זווית", "מקבילית", "טרפז"]) {
    await choose(page, stage);
    await button(page, stage === "מקבילית" ? "להזיז את המשולש" : "להביא תאום").click();
    await fits(page);
    await shot(page, `paper-${stage.replaceAll(" ", "-")}`);
    const n = await area(page);
    const amount = page.locator(".ga-set output");
    for (let i = 0; i < 40; i++) {
      const by = n - Number(await amount.innerText());
      if (!by) break;
      await button(page, by >= 10 ? "עוד עשר" : "עוד אחד").click();
    }
    await button(page, "לירות את האור").click();
    await button(page, "ואיך יודעים?").click(slow);
    await tell(page, n);
    await expect(page.locator(".ga-math")).toHaveText(new RegExp(` = ${n}$`));
  }
  expect(errors).toEqual([]);
});
