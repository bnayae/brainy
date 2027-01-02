import { expect, type Page, test } from "@playwright/test";
import { byMap, help } from "./menu";
import { shooter, slow, walk } from "./walk";

// The race by ear, in a real browser: a whole round, what happens on the other way, help, and the gate in its street.
const shot = shooter("race");
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });
type Runs = HTMLCanvasElement & { where?(): { phase: string; says: number; s: number } };
const now = (page: Page) => page.evaluate(() => document.querySelector<Runs>(".er-canvas")?.where?.());
/** Until she is where it says. One side is pressed meanwhile, or none. */
async function until(page: Page, phases: readonly string[], key?: "ArrowLeft" | "ArrowRight") {
  if (key) await page.keyboard.down(key);
  await expect
    .poll(async () => phases.includes((await now(page))?.phase ?? ""), { timeout: 200_000, intervals: [100] })
    .toBe(true);
  if (key) await page.keyboard.up(key);
  return (await now(page))?.phase as string;
}
/** Turns to the side of the word that was said, or to the other one. */
async function turn(page: Page, right: boolean) {
  const at = await now(page);
  const side = (at?.says ?? 1) * (right ? 1 : -1);
  return until(page, right ? ["right"] : ["wrong"], side > 0 ? "ArrowRight" : "ArrowLeft");
}
/** Nothing runs off the screen or lies on something else, and what is pressed is big enough for a small finger. */
async function fits(page: Page) {
  const wrong = await page.evaluate(() => {
    const out: string[] = [];
    const seen =
      "header .b-button, .b-help-sign, .b-settings, .er-ask, .er-far, .b-next button, .b-stick, .b-action, .er-stop button, .er-two, .b-message";
    const all = [...document.querySelectorAll(seen)]
      .filter((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
      .map((e) => [e, e.getBoundingClientRect()] as const)
      .filter(([, b]) => b.width > 0);
    const name = (e: Element) => e.className.toString() || e.getAttribute("aria-label") || e.tagName;
    for (const [i, [x, a]] of all.entries()) {
      if (a.left < -0.5 || a.right > innerWidth + 0.5 || a.top < -0.5 || a.bottom > innerHeight + 0.5)
        out.push(`${name(x)} is cut: ${[a.left, a.top, a.right, a.bottom].map(Math.round)}`);
      for (const [y, b] of all.slice(i + 1))
        if (
          !x.contains(y) &&
          !y.contains(x) &&
          a.left < b.right - 1 &&
          b.left < a.right - 1 &&
          a.top < b.bottom - 1 &&
          b.top < a.bottom - 1
        )
          out.push(`${name(x)} on ${name(y)}`);
      if (x.matches("button") && Math.min(a.width, a.height) < 47.9)
        out.push(`${name(x)} is small: ${Math.round(a.width)} ${Math.round(a.height)}`);
    }
    return out;
  });
  expect(wrong).toEqual([]);
}
async function open(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/#/game/ear-race");
  await expect(page.locator(".b-loading")).toBeHidden(slow);
  await expect(button(page, "להתחיל")).toBeVisible(slow);
  return errors;
}

test.describe("the race by ear", () => {
  test.setTimeout(900_000);
  test.use({ actionTimeout: 90_000 });
  // CI draws without a graphics chip.
  test.beforeEach(({ page }) =>
    page.addInitScript(() => {
      localStorage.setItem("brainy.street.detail", "0");
      Object.assign(window, { brainySteps: 8 });
    }),
  );

  test("a whole round: what it is for, a turn each way, help on another pair, and the end", async ({
    page,
  }) => {
    const errors = await open(page);
    await expect(page.locator(".er-ask")).toContainText("מאמנים את האוזן");
    await fits(page);
    await shot(page, "1-what-for");
    await button(page, "להתחיל").click();
    await until(page, ["meets"]);
    await shot(page, "2-both-words");
    await until(page, ["asks"]);
    await fits(page);
    await shot(page, "3-asks");
    await turn(page, true);
    await page.waitForTimeout(700);
    await shot(page, "4-right");
    await until(page, ["asks"]);

    // Help teaches on another pair, and she waits all along.
    await help(page, "רמז קטן");
    await expect(page.locator(".er-ask p")).not.toBeEmpty();
    await help(page, "עוד רמז");
    await help(page, "לשמוע על זוג אחר");
    for (const step of ["5-other-pair", "6-other-pair", "7-the-difference"]) {
      await page.waitForTimeout(1200);
      await fits(page);
      await shot(page, step);
      await button(page, /^(הבא|עכשיו תורי)$/).click();
    }
    expect(["asks", "stands"]).toContain((await now(page))?.phase);

    // The other way: both are there beside each other, and it is told what the mouth does.
    await turn(page, false);
    await until(page, ["told"]);
    await expect(page.locator(".er-ask")).toContainText("זה ההבדל");
    await page.waitForTimeout(700);
    await fits(page);
    await shot(page, "8-the-other-way");
    await button(page, "לשמוע שוב את שתיהן").click();
    await until(page, ["told"]);
    await button(page, "הלאה").click();

    for (let n = 0; n < 24; n++) {
      if ((await until(page, ["asks", "ends"])) === "ends") break;
      await turn(page, true);
    }
    expect((await now(page))?.phase).toBe("ends");
    await expect(page.locator(".b-message")).toContainText("האוזן שלך מבדילה!", slow);
    await page.waitForTimeout(900);
    await fits(page);
    await shot(page, "9-the-end");
    await button(page, "עוד סיבוב").click();
    await until(page, ["runs", "meets", "asks"]);
    expect(errors).toEqual([]);
  });

  test("nobody is stuck: one stands as long as one likes, hears again, and the map opens", async ({
    page,
  }) => {
    const errors = await open(page);
    await button(page, "להתחיל").click();
    await until(page, ["stands"]);
    await expect(page.locator(".er-ask")).toContainText("אין לחץ", slow);
    await button(page, "לשמוע שוב").click();
    await page.waitForTimeout(1500);
    expect((await now(page))?.phase).toBe("stands");
    await button(page, "הגדרות").click();
    await expect(page.getByRole("region", { name: "הגדרות" })).toBeVisible();
    await page.keyboard.press("Escape");
    // One stops, hears each of the two as often as one likes, and goes on to the very same question.
    await button(page, "לעצור ולשמוע את שתיהן").click();
    await until(page, ["learns"]);
    const two = page.locator(".er-two");
    await expect(two).toHaveCount(2);
    await page.waitForTimeout(2500);
    await fits(page);
    await shot(page, "16-stops-to-learn");
    await two.nth(0).click();
    await two.nth(0).click();
    await two.nth(1).click();
    expect((await now(page))?.phase).toBe("learns");
    const asked = (await now(page))?.says;
    await button(page, "להמשיך לרוץ").click();
    await until(page, ["asks", "stands"]);
    expect((await now(page))?.says).toBe(asked);
    await turn(page, true);
    await byMap(page, "רחוב המילים");
    await expect(page).toHaveURL(/#\/place\/languages$/, slow);
    expect(errors).toEqual([]);
  });

  test("one comes from the street of languages on foot or by the map, and steps out of the same gate", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem("brainy.language", "en"));
    await page.goto("/#/place/languages");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await page.waitForTimeout(1500);
    await shot(page, "10-street");
    const enter = button(page, "להיכנס אל מרוץ לפי האוזן");
    const feet = test.info().project.name === "galaxy-a16";
    if (feet) await walk(page, [-5.95, 14.1], 0.4);
    else {
      await button(page, "מפה").click();
      const map = page.getByRole("dialog", { name: "מפה" });
      await expect(map).toBeVisible();
      await page.waitForTimeout(1500);
      await shot(page, "11-on-the-map");
      await map.getByRole("button", { name: /^מרוץ לפי האוזן/ }).click();
    }
    await expect(enter).toBeVisible({ timeout: 200_000 });
    await page.waitForTimeout(1500);
    await shot(page, "12-gate");
    if (feet) await enter.click();
    await expect(page).toHaveURL(/#\/game\/ear-race$/, { timeout: 300_000 });
    await expect(button(page, "להתחיל")).toBeVisible(slow);
    await byMap(page, "רחוב המילים");
    await expect(page).toHaveURL(/#\/place\/languages$/, slow);
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    const at = await page.evaluate(() => {
      type Place = HTMLCanvasElement & { where?(): { x: number; z: number } };
      return [...document.querySelectorAll<Place>("canvas")].find((c) => c.where)?.where?.();
    });
    expect(Math.hypot((at?.x ?? 99) + 8, (at?.z ?? 99) - 13.4)).toBeLessThan(5.2);
    await shot(page, "13-back");
    expect(errors).toEqual([]);
  });

  test("whoever asked for less motion gets the same without it", async ({ page }) => {
    test.skip(test.info().project.name !== "galaxy-a16", "one size is enough");
    await page.emulateMedia({ reducedMotion: "reduce" });
    const errors = await open(page);
    await button(page, "להתחיל").click();
    await until(page, ["asks"]);
    await turn(page, true);
    await page.waitForTimeout(700);
    await shot(page, "14-calm-right");
    await until(page, ["asks"]);
    await turn(page, false);
    await until(page, ["told"]);
    await shot(page, "15-calm-other-way");
    expect(errors).toEqual([]);
  });
});
