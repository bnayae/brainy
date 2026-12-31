import { expect, type Page } from "@playwright/test";

const slow = { timeout: 90_000 };
const circle = (page: Page) => page.locator(".gt-spot:not([hidden])").first();

/** New pictures were drawn. On a slow computer one alone may take a second. */
const drawn = (page: Page, pictures: number) =>
  page.evaluate(
    (n) =>
      new Promise<void>((done) => {
        const next = () => (n-- ? requestAnimationFrame(next) : done());
        next();
      }),
    pictures,
  );
/** The camera stands: something in the world is at the same place twice, and pictures were drawn between. */
export async function still(page: Page, place: () => Promise<unknown> = () => circle(page).boundingBox()) {
  let last = "";
  await expect
    .poll(
      async () => {
        await drawn(page, 3);
        const at = JSON.stringify(await place());
        const same = at === last;
        last = at;
        return same;
      },
      { ...slow, intervals: [700] },
    )
    .toBe(true);
}
/** The explorer comes to the gate of the street: by the sign at the edge, or by a press on the gate where one sees it. */
export async function toGate(page: Page) {
  const sign = page.getByRole("button", { name: "אל רחבות האור", exact: true });
  // Where few pictures are drawn in a second, two of them may be the same while the camera is still on its way. Then the
  // press misses the gate, and it is pressed again.
  await expect(async () => {
    await still(page);
    if (await sign.count()) await sign.click();
    else await page.mouse.click(75, 160);
    await expect(page.getByRole("heading", { name: "רחבות האור" })).toBeVisible({ timeout: 60_000 });
  }).toPass({ timeout: 240_000 });
}
/** Through it, onto the stage. */
export async function through(page: Page) {
  const enter = page.getByRole("button", { name: "להיכנס אל רחבות האור" });
  await expect(enter).toHaveAttribute("aria-disabled", "false", slow);
  await enter.click();
  await onStage(page);
}
export async function onStage(page: Page) {
  await expect(page.getByRole("heading", { name: "כמה אריחים של אור צריך?" })).toBeVisible(slow);
  await expect(page.locator(".b-loading")).toBeHidden(slow);
}

/** Opens the explanation and holds it there: while the keyboard is in it, it doesn't close by itself. */
export async function holdTip(page: Page) {
  await expect(async () => {
    const sign = page.locator(".b-tip-sign");
    if ((await sign.getAttribute("aria-expanded")) !== "true") await sign.click({ timeout: 2000 });
    await page.getByRole("button", { name: "לסגור את ההסבר" }).focus({ timeout: 2000 });
    await expect(page.locator(".b-tip-say")).toBeVisible({ timeout: 500 });
  }).toPass(slow);
  await page.waitForTimeout(700);
}
