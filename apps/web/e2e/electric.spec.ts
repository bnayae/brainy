import { expect, type Page, test } from "@playwright/test";
import { look, probe, settled } from "./probe";
import { walk } from "./walk";

// The street waits for an owner (apps/web/src/games.ts), so nothing leads to it yet but its address.
const slow = { timeout: 120_000 };
// Eleven seconds go by until the clock is lit. With no graphics chip a full picture takes most of a second, so it is a small one.
test.use({ deviceScaleFactor: 0.5 });
const says = (page: Page, title: string) => expect(page.locator(".es-ask h2")).toHaveText(title, slow);
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

test("one walks to the switch, closes the circuit, and the light comes back to the street", async ({
  page,
}) => {
  test.setTimeout(400_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const shot = (name: string) =>
    page.screenshot({ path: `shots/${test.info().project.name}-electric-${name}.png` });
  await probe(page);
  await page.goto("/#/game/electric-street");
  await expect(page.locator(".b-loading")).toBeHidden(slow);
  await settled(page);
  await says(page, "מחזירים את האור לרחוב");
  await shot("dark");
  const costs = [await look(page)];
  await walk(page, [-4.95, -2.5]);
  await expect(button(page, "לסגור את המפסק")).toBeVisible(slow);
  await page.waitForTimeout(2500);
  await shot("switch");
  costs.push(await look(page));
  await button(page, "לסגור את המפסק").click();
  await says(page, "החזרת את האור לרחוב");
  await page.waitForTimeout(3000);
  await shot("lit");
  costs.push(await look(page));
  // Never stuck: one walks on, and may open it again.
  await expect(button(page, "לפתוח את המפסק")).toBeVisible();
  await button(page, "לפתוח את המפסק").click();
  await says(page, "מחזירים את האור לרחוב");
  console.log(JSON.stringify(costs));
  // budgets.json: what a picture of a game may take, and the memory of the graphics chip.
  for (const c of costs) {
    expect.soft(c.calls).toBeLessThanOrEqual(110);
    expect.soft(c.triangles).toBeLessThanOrEqual(110_000);
    expect.soft(c.textures + c.shapes).toBeLessThanOrEqual(260);
  }
  expect(errors).toEqual([]);
});
