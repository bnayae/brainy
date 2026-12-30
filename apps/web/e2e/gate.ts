import { expect, type Page } from "@playwright/test";

const slow = { timeout: 90_000 };
const circle = (page: Page) => page.getByRole("button", { name: /^ה(גג|פסל) השמאלי/ });

/** The camera stands: a circle is at the same place twice. */
async function still(page: Page) {
  let last = "";
  await expect
    .poll(
      async () => {
        const at = JSON.stringify(await circle(page).boundingBox());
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
  await still(page);
  const sign = page.getByRole("button", { name: "אל רחבות האור", exact: true });
  if (await sign.count()) await sign.click();
  else await page.mouse.click(75, 160);
  await expect(page.getByRole("heading", { name: "רחבות האור" })).toBeVisible(slow);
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
