import { expect, type Page, test } from "@playwright/test";
import { act, action, button, fits, shot as picture, send, slow } from "./yard";

// What is found in the fields, the bag, and the cow that likes clover.
const shot = (page: Page, name: string) => picture(page, `bag-${name}`);
const question = /^כמה מנות מים צריך/;
const bag = (page: Page) => page.getByRole("region", { name: "התיק שלי" });
/** What is kept on the device. */
const held = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("brainy.keep.bag") ?? "{}").held);

/** The fields, with something in the bag, or with one field left until the end of the round. */
async function open(page: Page, { held, last = false }: { held?: Record<string, number>; last?: boolean }) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(
    ([held, last]) => {
      // Only the first time: after that the app keeps what it kept.
      if (localStorage.getItem("brainy.skin")) return;
      localStorage.setItem("brainy.skin", "city");
      localStorage.setItem("brainy.street.detail", "0");
      // In a world that is drawn slowly a picture stands for several steps: pace.ts.
      Object.assign(window, { brainySteps: 4 });
      localStorage.setItem("brainy.demo.geometry-fields", "half road cross peak");
      if (held) localStorage.setItem("brainy.keep.bag", JSON.stringify({ held, areas: {} }));
      if (last)
        localStorage.setItem(
          "brainy.kept.geometry-fields",
          JSON.stringify({
            course: { stage: "peak", streak: 0, wrong: 0, solved: 1, eased: false },
            clear: ["half", "road", "cross", "peak"],
          }),
        );
    },
    [held, last] as const,
  );
  await page.goto("/#/game/geometry-fields");
  await expect(page.getByRole("heading", { name: question })).toBeVisible(slow);
  await expect(page.locator(".b-loading")).toBeHidden(slow);
  await expect(page.locator(".ga-paper")).toHaveCount(0);
  return errors;
}
/** Everything of the bag is on the screen, and big enough for a finger. */
async function whole(page: Page) {
  const size = page.viewportSize() as { width: number; height: number };
  await expect(async () => {
    for (const e of await page.locator(".b-bag :is(h2, p, b, small, li, button)").all()) {
      const box = await e.boundingBox();
      if (!box) continue;
      const name = (await e.innerText()) || "the way out";
      expect(box.x, name).toBeGreaterThanOrEqual(0);
      expect(box.y, name).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width, name).toBeLessThanOrEqual(size.width);
      expect(box.y + box.height, name).toBeLessThanOrEqual(size.height);
    }
    for (const b of await page.locator(".b-bag button").all()) {
      const box = (await b.boundingBox()) as { width: number; height: number };
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(47.9);
    }
  }).toPass();
}

test("another way that worked brings clover at the end of the round, the cow gets it, and there is milk", async ({
  page,
}) => {
  test.setTimeout(400_000);
  const errors = await open(page, { last: true });
  const words = (await page.locator(".ga-ask .ga-heard").textContent()) ?? "";
  const [w = 0, h = 0] = (words.match(/\d+/g) ?? []).map(Number);
  await send(page, w * h > 99 ? 99 : w * h);
  await act(page);
  await expect(page.locator('[data-told="missed"]').first()).toBeVisible(slow);
  await page.locator(".b-next .b-button").first().click();
  await send(page, (w * h) / 2);
  await act(page);
  await expect(page.locator('[data-told="right"]').first()).toBeVisible(slow);
  // While one plays nothing tells how much there is.
  await expect(page.locator(".b-found, .b-bag")).toHaveCount(0);
  await page.locator(".b-next .b-button").first().click();

  // The end of the round: a few words, two circles that are alike, and what was found beside whoever found it.
  const end = page.locator(".ga-ask");
  await expect(end).toContainText("ניסית דרך אחרת, והיא עבדה.", slow);
  const found = button(page, "מצאת זר תלתן");
  await expect(found).toBeVisible();
  const [again, enough] = [button(page, "עוד סיבוב"), button(page, "מספיק להיום")];
  await expect(again).toBeVisible(slow);
  await expect(enough).toBeVisible();
  await expect(button(page, "למבחן")).toHaveCount(0);
  await page.waitForTimeout(2500);
  await shot(page, "1-found");
  await fits(page);
  const sizes = await Promise.all([again, enough].map((b) => b.boundingBox()));
  expect(Math.abs((sizes[0]?.width ?? 0) - (sizes[1]?.width ?? 99))).toBeLessThan(12);
  // It lies on no word and on neither of the circles.
  const thing = await found.boundingBox();
  for (const b of [end.getByRole("heading"), end.locator("p").first(), again, enough]) {
    const other = await b.boundingBox();
    if (!thing || !other) throw new Error("Something of the end isn't there");
    const apart =
      thing.y >= other.y + other.height ||
      thing.x >= other.x + other.width ||
      thing.x + thing.width <= other.x ||
      thing.y + thing.height <= other.y;
    expect(apart, (await b.textContent()) ?? "").toBe(true);
  }
  expect(await held(page)).toEqual({ clover: 1 });

  await found.click();
  await expect(bag(page)).toContainText("השבוע נוסף דבר אחד");
  await expect(bag(page).getByRole("listitem")).toHaveCount(1);
  await whole(page);
  await shot(page, "2-one");
  await button(page, "זר תלתן").click();
  await expect(page.getByText(/^הפרה אוהבת תלתן/)).toBeVisible();
  await whole(page);
  await shot(page, "3-clover");

  // Another round begins, and the explorer goes to the cow.
  await button(page, "לתת לפרה").click();
  await expect(page.locator("[data-visits]")).toHaveCount(1, slow);
  await expect.poll(() => held(page), slow).toEqual({ clover: 0, milk: 1 });
  await shot(page, "4-eats");
  await expect(bag(page)).toBeVisible({ timeout: 200_000 });
  await page.waitForTimeout(1300);
  // It is still one thing, so the number of the week is what one sees.
  await expect(bag(page)).toContainText("השבוע נוסף דבר אחד");
  await expect(bag(page).getByRole("listitem")).toHaveCount(1);
  await shot(page, "5-milk");
  await button(page, "כוס חלב").click();
  const inside = page.getByRole("region", { name: "מה יש בחלב?" });
  await expect(inside.getByRole("listitem")).toHaveCount(5);
  await expect(inside.getByRole("link")).toHaveAttribute("href", /^https:\/\/www\.fao\.org\//);
  await expect(button(page, "לרחוב הכימיה")).toBeVisible();
  await whole(page);
  await shot(page, "6-inside");

  // The way back of the phone closes one after the other, and the same field waits.
  await page.goBack();
  await expect(bag(page)).toBeVisible();
  await page.goBack();
  await expect(bag(page)).toBeHidden();
  await expect(page.getByRole("heading", { name: question })).toBeVisible(slow);
  await page.reload();
  await expect(page.locator(".b-loading")).toBeHidden(slow);
  expect(await held(page)).toEqual({ clover: 0, milk: 1 });
  expect(errors).toEqual([]);
});

test("the cow is pressed and fed with the action button, and one can walk away in the middle", async ({
  page,
}) => {
  test.setTimeout(300_000);
  const errors = await open(page, { held: { apple: 1 } });
  const cow = button(page, "הפרה");
  // Upright she is outside of the picture until one walks to her.
  if (!(await cow.isVisible())) await page.keyboard.down("KeyA");
  await expect(cow).toBeVisible(slow);
  await page.keyboard.up("KeyA");
  await cow.click();
  await expect(action(page)).toHaveAttribute("aria-label", "לתת לפרה", slow);
  await shot(page, "7-beside");
  await act(page);
  await expect(page.locator("[data-visits]")).toHaveCount(1, slow);
  // Before she bites, the apple is still in the hand.
  await page.keyboard.down("KeyD");
  await expect(page.locator("[data-visits]")).toHaveCount(0, slow);
  await page.waitForTimeout(1500);
  await page.keyboard.up("KeyD");
  expect(await held(page)).toEqual({ apple: 1 });
  await expect(bag(page)).toHaveCount(0);
  // The game goes on as before.
  await send(page, 1);
  await expect(page.locator("[data-aiming]")).toHaveCount(1);
  expect(errors).toEqual([]);
});

test("who asked for less motion gets the milk at once, and the bag opens from its sign and from the keyboard", async ({
  page,
}) => {
  test.setTimeout(200_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, { held: { clover: 2 } });
  await button(page, "הגדרות").click();
  await page.getByRole("region", { name: "הגדרות" }).getByRole("button", { name: "התיק" }).click();
  await expect(bag(page)).toBeVisible();
  await expect(bag(page)).not.toContainText("השבוע");
  await button(page, "2 זרי תלתן").click();
  await page.keyboard.press("Escape");
  await expect(button(page, "2 זרי תלתן")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(bag(page)).toBeHidden();
  await button(page, "הגדרות").click();
  await page.getByRole("region", { name: "הגדרות" }).getByRole("button", { name: "התיק" }).click();
  await button(page, "2 זרי תלתן").click();
  await button(page, "לתת לפרה").click();
  await expect(bag(page)).toBeVisible(slow);
  expect(await held(page)).toEqual({ clover: 1, milk: 1 });
  // From what is in the milk one gets to the street that is about it, only by choosing so.
  // Also on a short phone all of it is on the screen.
  if (test.info().project.name === "galaxy-a16") await page.setViewportSize({ width: 360, height: 592 });
  await button(page, "כוס חלב").click();
  await whole(page);
  await shot(page, "8-short");
  await button(page, "לרחוב הכימיה").click();
  await expect(page).toHaveURL(/#\/place\/chemistry$/);
});
