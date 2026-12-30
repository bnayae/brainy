import { expect, type Page, test } from "@playwright/test";

const shot = (page: Page, name: string) =>
  page.screenshot({ path: `shots/${test.info().project.name}-${name}.png`, fullPage: true });

/** Holds on every screen: nothing runs off the side, and every button is big enough for a small finger. */
async function fits(page: Page) {
  const sideways = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(sideways, "the page scrolls sideways").toBeLessThanOrEqual(0);
  for (const button of await page.getByRole("button").all()) {
    const box = await button.boundingBox();
    expect(Math.min(box?.width ?? 0, box?.height ?? 0), await button.innerText()).toBeGreaterThanOrEqual(48);
  }
}

test("a child can play alone from start to end, with no account", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Byebored");
  await expect(page.getByRole("button", { name: /חידון זריז/ })).toBeVisible();
  await fits(page);
  await shot(page, "1-home");

  await page.getByRole("button", { name: /חידון זריז/ }).click();
  await expect(page.getByText("תוכן: Byebored").first()).toBeVisible();
  await fits(page);
  await shot(page, "2-choose");
  await page.getByRole("button", { name: "לוח הכפל", exact: true }).click();

  for (const [i, answer] of ["12", "42", "40", "18", "56"].entries()) {
    await page.getByRole("button", { name: answer, exact: true }).click();
    await expect(page.getByText(i === 3 ? /לא הפעם/ : "נכון!")).toBeVisible();
    if (i === 0 || i === 3) await shot(page, i === 0 ? "3-right" : "4-wrong");
    await fits(page);
    await page.getByRole("button", { name: i === 4 ? "לתוצאה" : "לשאלה הבאה" }).click();
  }
  await expect(page.getByRole("heading", { name: "4 מתוך 5" })).toBeVisible();
  await fits(page);
  await shot(page, "5-result");

  await page.getByRole("button", { name: "משחק אחר" }).click();
  await expect(page.getByText("השיא שלך: 80")).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Byebored");
  expect(errors).toEqual([]);
});

test("changing the skin changes the look, keeps the games, and is remembered", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-look", "city");
  await page.getByRole("button", { name: "סקיצה" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-look", "sketch");
  await expect(page.getByRole("button", { name: /רחוב הגגות/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /חידון זריז/ })).toBeVisible();
  await shot(page, "6-sketch");
  await page.reload();
  await expect(page.getByRole("button", { name: "סקיצה" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: /חידון זריז/ }).click();
  await page.getByRole("button", { name: "לוח הכפל", exact: true }).click();
  await fits(page);
  await shot(page, "7-sketch-quiz");
});

test("a visit sends nothing to other companies", async ({ page, baseURL }) => {
  const outside: string[] = [];
  page.on("request", (r) => {
    if (r.url().startsWith("http") && new URL(r.url()).host !== new URL(baseURL ?? "").host)
      outside.push(r.url());
  });
  await page.goto("/");
  await page.getByRole("button", { name: /חידון זריז/ }).click();
  await page.waitForLoadState("networkidle");
  expect(outside).toEqual([]);
});
