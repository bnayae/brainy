import { expect, test } from "@playwright/test";
import { quick } from "./pace";
import { shooter, slow, walk, watch } from "./walk";

const shot = shooter("trial");
test.describe("the gate among the stations", () => {
  test.setTimeout(900_000);
  test.beforeEach(({ page }) => quick(page));
  test("each with its own view", async ({ page }) => {
    const errors = watch(page);
    await page.addInitScript(() => localStorage.setItem("brainy.language", "en"));
    await page.goto("/#/place/languages");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await shot(page, "0-in");
    for (const [name, ...way] of [
      ["2-street", [0, 14]],
      ["4-gate", [3.5, 9.5], [6.5, 8.6]],
      ["3-talk", [5.8, 13.9]],
      ["5-stall", [4.35, 6.3], [4.35, 3.7]],
    ] as [string, ...[number, number][]][]) {
      for (const to of way) await walk(page, to);
      await page.waitForTimeout(5000);
      await shot(page, name);
    }
    expect(errors).toEqual([]);
  });
});
