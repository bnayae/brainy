import { expect, type Page, test } from "@playwright/test";

const slow = { timeout: 90_000 };
const shot = (page: Page, name: string) =>
  page.screenshot({ path: `shots/${test.info().project.name}-town-${name}.png` });
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });
const at = async (page: Page, title: string) => {
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible(slow);
  await expect(page.locator(".b-loading")).toBeHidden(slow);
};
/** Nothing runs off the screen, and what is pressed is big enough for a small finger. */
async function fits(page: Page) {
  const size = page.viewportSize() as { width: number; height: number };
  for (const b of await page.getByRole("button").all()) {
    const box = await b.boundingBox();
    if (!box) continue;
    const name = (await b.getAttribute("aria-label")) ?? (await b.innerText());
    expect(Math.min(box.width, box.height), name).toBeGreaterThanOrEqual(47.9);
    expect(box.x, name).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width, name).toBeLessThanOrEqual(size.width);
  }
}
/** Runs until the player stands at a gate: with the thumb on the stick of a phone, and with the keys of a computer. */
async function runTo(page: Page, x: 0 | 1, y: 0 | -1, gate: string) {
  const enter = button(page, gate);
  if (test.info().project.name === "desktop") {
    const keys = [...(x ? ["ArrowRight"] : []), ...(y ? ["ArrowDown"] : [])];
    for (const k of keys) await page.keyboard.down(k);
    await expect(enter).toBeVisible({ timeout: 60_000 });
    for (const k of keys) await page.keyboard.up(k);
  } else {
    const box = (await page.locator(".b-stick").boundingBox()) as {
      x: number;
      y: number;
      width: number;
      height: number;
    };
    const [cx, cy] = [box.x + box.width / 2, box.y + box.height / 2];
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx + x * 40, cy - y * 40);
    await expect(enter).toBeVisible({ timeout: 60_000 });
    await page.mouse.up();
  }
}

test.describe("walking between the places", () => {
  test.setTimeout(400_000);
  test.use({ actionTimeout: 60_000 });
  // CI draws without a graphics chip, so it is drawn light.
  test.beforeEach(({ page }) => page.addInitScript(() => localStorage.setItem("brainy.street.level", "0")));

  test("from the fractions through the gate to the square, and out by the same gate", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/#/place/fractions");
    await at(page, "אזור השברים");
    await fits(page);
    await shot(page, "1-fractions");
    // The gate to the square is behind the player, to the right.
    await runTo(page, 1, -1, "להיכנס אל כיכר המזרקה");
    await fits(page);
    await shot(page, "2-gate");
    await button(page, "להיכנס אל כיכר המזרקה").click();
    await at(page, "כיכר המזרקה");
    await expect(page).toHaveURL(/#\/place\/square$/);
    await shot(page, "3-square");
    await button(page, "הגדרות").click();
    await expect(page.getByRole("region", { name: "הגדרות" })).toBeVisible();
    await fits(page);
    await shot(page, "4-settings");
    await page.goBack();
    await expect(page.getByRole("region", { name: "הגדרות" })).toBeHidden();
    await expect(page).toHaveURL(/#\/place\/square$/);
    expect(errors).toEqual([]);
  });

  test("a device without 3D gets to the same places, and the way back from a game is to the square", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      HTMLCanvasElement.prototype.getContext = () => null;
    });
    await page.goto("/#/place/square");
    await expect(page.getByRole("heading", { name: "לאן הולכים?" })).toBeVisible();
    await fits(page);
    await shot(page, "5-flat");
    await button(page, "רחוב לוח הכפל").click();
    await expect(page.getByRole("heading", { name: "רחוב לוח הכפל" })).toBeVisible();
    await button(page, "כיכר המזרקה").click();
    await button(page, "גאומטריה").click();
    await expect(page).toHaveURL(/#\/game\/geometry-triangles$/);
    await page.getByRole("button", { name: "חזרה" }).click();
    await expect(page).toHaveURL(/#\/place\/square$/);
  });
});
