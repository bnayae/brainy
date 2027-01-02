import { expect, type Page, test } from "@playwright/test";
import { answerOf, type Task } from "../../../games/potions/src/logic";
import { answers, WHY } from "../../../games/potions/src/view/words";
import { byMap, choose, help } from "./menu";
import { shooter, slow, walk, where } from "./walk";

// Its gate stands in the street of chemistry, before the house with the great flask.
const save = shooter("potions");
// TRY: the pictures are read from the log.
const shot = async (page: Page, name: string) => {
  const p = await page.screenshot({ type: "jpeg", quality: 60, scale: "css" });
  console.log(`PICTURE ${test.info().project.name}-${name} ${p.toString("base64")}`);
  return save(page, name);
};
test.afterEach(async ({ page }) => {
  if (test.info().status !== test.info().expectedStatus)
    await shot(page, `FAILED-${test.info().title.slice(0, 12).replace(/\W+/g, "-")}`).catch(() => {});
});
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });
const title = (page: Page) => page.locator(".po-ask h2");
/** Where the three circles are (packages/world/src/potions/places.ts). */
const PLACES = [-1.35, 0, 1.35] as const;

/** Nothing runs off the screen or lies on something else, and what is pressed is big enough for a small finger. */
async function fits(page: Page) {
  const wrong = await page.evaluate(() => {
    const out: string[] = [];
    const all = [
      ...document.querySelectorAll(
        "header .b-button, .po-ask > *, .b-next, .b-stick, .b-frame .b-action, .tw-points button, .po-spot, .po-shelf",
      ),
    ]
      .filter((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
      .map((e) => [e.className, e.getBoundingClientRect()] as const)
      .filter(([, b]) => b.width > 0);
    for (const [i, [x, a]] of all.entries()) {
      if (a.left < 0 || a.right > innerWidth + 0.5 || a.top < 0 || a.bottom > innerHeight + 0.5)
        out.push(`${x} is cut`);
      for (const [y, b] of all.slice(i + 1))
        if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1)
          out.push(`${x} on ${y}`);
    }
    for (const e of document.querySelectorAll("button")) {
      const b = e.getBoundingClientRect();
      if (b.width && Math.min(b.width, b.height) < 47.9 && e.checkVisibility())
        out.push(`${e.getAttribute("aria-label") ?? e.textContent} is small`);
    }
    return out;
  });
  expect(wrong).toEqual([]);
}
/** The exercise is made on the spot, so what is right is read from what the game keeps. */
async function now(page: Page) {
  const t = await page.evaluate(() => JSON.parse(localStorage.getItem("brainy.kept.potions") ?? "{}").task);
  const all = answers(t as Task);
  const { order } = t as Task;
  // As they lie on the floor, from the left.
  return { task: t as Task, all: order.map((i) => all[i]), right: order.indexOf(answerOf(t as Task)) };
}
async function open(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/#/game/potions");
  await expect(page.locator(".b-loading")).toBeHidden(slow);
  return errors;
}
/** Walks into the circle of an answer and presses the one button. */
async function pick(page: Page, i: number, name: string) {
  await walk(page, [PLACES[i] as number, -1.7], 0.25);
  await expect(page.locator(".b-action")).toHaveAccessibleName(name, slow);
  await page.locator(".b-action").click();
}
const settles = (page: Page) => expect(page.locator(".po-ask[data-phase=runs]")).toHaveCount(0, slow);
/** How is that so? It is asked about what one doesn't know yet. */
async function how(page: Page) {
  const asked = await title(page).textContent();
  const why = Object.values(WHY).find((w) => w.ask === asked);
  if (!why) return;
  await fits(page);
  await shot(page, "4-how");
  const names = await page.locator(".po-spot").evaluateAll((all) => all.map((b) => b.ariaLabel));
  await pick(page, names.indexOf(why.answers[0]), why.answers[0]);
}

test.describe("in the room of potions", () => {
  test.setTimeout(900_000);
  test.use({ actionTimeout: 90_000 });
  // CI draws without a graphics chip, so it is drawn light.
  test.beforeEach(({ page }) =>
    page.addInitScript(() => {
      localStorage.setItem("brainy.street.detail", "0");
      localStorage.setItem("brainy.street.hold", "3");
      Object.assign(window, { brainySteps: 4 });
    }),
  );

  test("one whole potion: what it's for, a guess, what came out, why, and a bottle of one's own", async ({
    page,
  }) => {
    const errors = await open(page);
    await expect(title(page)).toHaveText("חדר השיקויים", slow);
    await expect(page.getByText("רק בחדר של המשחק")).toBeVisible();
    await page.waitForTimeout(1500);
    await fits(page);
    await shot(page, "0-opens");
    await button(page, "מתחילים").click();
    const { all, right } = await now(page);
    await expect(page.locator(".po-spot").first()).toBeVisible(slow);
    await fits(page);
    await shot(page, "1-ask");
    // A point at the side: what happens to what is too small to see.
    await page.locator(".tw-points button").first().click();
    await expect(page.locator(".po-look")).toBeVisible(slow);
    await fits(page);
    await shot(page, "2-point");
    await page.locator(".tw-points button").first().click();
    const wrong = [0, 1, 2].find((i) => i !== right) as number;
    await pick(page, wrong, all[wrong] as string);
    await page.waitForTimeout(1200);
    await shot(page, "3-runs");
    await settles(page);
    await expect(title(page)).toHaveText("יצא אחרת. רואים למה?", slow);
    await fits(page);
    await shot(page, "3-off");
    // Where all of it was seen another one comes, and otherwise one tries something else.
    const other = button(page, "עוד אחד כזה");
    if (await other.isVisible()) await other.click();
    const again = await now(page);
    await pick(page, again.right, again.all[again.right] as string);
    await settles(page);
    await how(page);
    await expect(page.locator(".b-action")).toHaveAccessibleName("למלא בקבוק", slow);
    await fits(page);
    await shot(page, "5-fill");
    await page.locator(".b-action").click();
    await expect(title(page)).toHaveText("עוד בקבוק שלך", slow);
    await fits(page);
    await shot(page, "6-shelf");
    await button(page, "לשיקוי הבא").click();
    await expect(page.locator(".po-spot").first()).toBeVisible(slow);
    expect(errors).toEqual([]);
  });

  for (const [name, id] of [
    ["הקרח החם", "ice"],
    ["שיקוי הצבע", "colour"],
  ] as const)
    test(`${id}: chosen from the settings, with help that solves another one together`, async ({ page }) => {
      const errors = await open(page);
      await button(page, "הגדרות").click();
      await choose(page, "לימוד", name);
      const { all, right, task } = await now(page);
      await expect(page.locator(".po-spot").first()).toBeVisible(slow);
      await page.waitForTimeout(1500);
      await fits(page);
      await shot(page, `${id}-1-ask`);
      await help(page, "רמז קטן");
      await help(page, "לפתור יחד אחד אחר");
      await page.waitForTimeout(600);
      await shot(page, `${id}-2-guide`);
      for (let i = 0; i < 3; i++) await button(page, "הבא").click();
      await page.waitForTimeout(600);
      await shot(page, `${id}-3-guide-end`);
      await button(page, "עכשיו תורי").click();
      expect((await now(page)).task).toEqual(task);
      await pick(page, right, all[right] as string);
      await page.waitForTimeout(1200);
      await shot(page, `${id}-4-runs`);
      await settles(page);
      await shot(page, `${id}-5-over`);
      await how(page);
      await expect(page.locator(".b-action")).toHaveAccessibleName("למלא בקבוק", slow);
      await byMap(page, "רחוב הכימיה");
      await expect(page).toHaveURL(/#\/place\/chemistry$/, slow);
      expect(errors).toEqual([]);
    });

  test("one gets there from the street of chemistry, on foot or by the map, and steps out of the same gate", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/#/place/chemistry");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    const enter = button(page, "להיכנס אל חדר השיקויים");
    const feet = test.info().project.name === "galaxy-a16-sideways";
    if (feet) {
      // On foot, round the sign of the street.
      await walk(page, [2.8, 12.6]);
      await walk(page, [0.5, 9.6]);
      await walk(page, [-6.1, 9.4], 0.4);
    } else await byMap(page, "חדר השיקויים");
    await expect(enter).toBeVisible({ timeout: 200_000 });
    await page.waitForTimeout(1500);
    await shot(page, "gate");
    if (feet) await enter.click();
    await expect(page).toHaveURL(/#\/game\/potions$/, { timeout: 300_000 });
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await expect(title(page)).toHaveText("חדר השיקויים", slow);
    await byMap(page, "רחוב הכימיה");
    await expect(page).toHaveURL(/#\/place\/chemistry$/, slow);
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    const at = await where(page);
    expect(Math.hypot((at?.x ?? 99) + 6.3, (at?.z ?? 99) - 7.1)).toBeLessThan(5.2);
    await shot(page, "gate-back");
    expect(errors).toEqual([]);
  });
});
