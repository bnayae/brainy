import { expect, type Page, test } from "@playwright/test";
import { byMap } from "./menu";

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

test("the app opens right in the square, and nothing else is there", async ({ page }) => {
  // Without a graphics chip the square is drawn slowly, on a big screen most of all.
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    localStorage.setItem("brainy.street.detail", "0");
    Object.assign(window, { brainySteps: 4 });
  });
  await page.goto("/");
  // The name is whole while it loads, with the tail of its y.
  const word = page.getByRole("img", { name: "Byebored" });
  await expect(word).toBeVisible();
  await shot(page, "1-loading");
  await expect(page.getByRole("heading", { name: "כיכר המזרקה" })).toBeVisible({ timeout: 60_000 });
  await expect(word).toBeHidden({ timeout: 60_000 });
  await fits(page);
  await shot(page, "1-square");
  // There is nothing before it to go back to.
  for (const name of [/חידון/, /בדיקת מהירות/, /חזרה/, /החשבון שלי/])
    await expect(page.getByRole("button", { name })).toHaveCount(0);
  // An address of something that isn't there leads to the same place.
  for (const gone of ["game/gone", "place/gone"]) {
    await page.goto(`/#/${gone}`);
    await expect(page.getByRole("heading", { name: "כיכר המזרקה" })).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test("the way out of a game is the map: to the street that it is in, and to the world", async ({ page }) => {
  test.setTimeout(180_000);
  const slow = { timeout: 60_000 };
  await page.addInitScript(() => {
    localStorage.setItem("brainy.street.detail", "0");
    Object.assign(window, { brainySteps: 4 });
  });
  const heading = (name: string) => page.getByRole("heading", { name });
  await page.goto("/#/game/geometry-triangles");
  await expect(page.locator(".b-loading")).toBeHidden(slow);
  await byMap(page, "שכונת הגאומטריה");
  await expect(heading("שכונת הגאומטריה")).toBeVisible(slow);
  await page.goto("/#/place/square");
  await expect(heading("כיכר המזרקה")).toBeVisible(slow);
  await page.goto("/#/game/geometry-triangles");
  await expect(heading("איזה גג הוא משולש")).toBeVisible(slow);
  await byMap(page, "כיכר המזרקה");
  await expect(heading("כיכר המזרקה")).toBeVisible(slow);
});

test("the look is chosen in the settings and remembered", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("brainy.street.detail", "0");
    Object.assign(window, { brainySteps: 4 });
  });
  await page.goto("/#/game/geometry-triangles");
  await expect(page.locator("html")).toHaveAttribute("data-look", "city");
  await expect(page.locator(".b-loading")).toBeHidden({ timeout: 60_000 });
  await page.getByRole("button", { name: "הגדרות" }).click();
  await page.getByRole("button", { name: /^מראה/ }).click();
  await page.getByRole("button", { name: /^סקיצה/ }).click();
  await expect(page.locator("html")).toHaveAttribute("data-look", "sketch");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-look", "sketch");
});

test("a visit sends nothing to other companies", async ({ page, baseURL }) => {
  const outside: string[] = [];
  page.on("request", (r) => {
    if (r.url().startsWith("http") && new URL(r.url()).host !== new URL(baseURL ?? "").host)
      outside.push(r.url());
  });
  await page.goto("/");
  await expect(page.locator(".b-loading")).toBeHidden({ timeout: 60_000 });
  await page.waitForLoadState("networkidle");
  expect(outside).toEqual([]);
});

test.describe("what the shell gives a game with several packs", () => {
  // The quiz isn't in the app. The build for these tests carries it, so that what other games will need keeps working.
  test.skip(!process.env.VITE_WAITING_GAMES, "a build for players doesn't have it");

  test("choosing, playing to the end, and the best score", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/#/game/quick-quiz");
    await expect(page.getByText("תוכן: Byebored").first()).toBeVisible();
    await fits(page);
    await page.getByRole("button", { name: "לוח הכפל", exact: true }).click();
    for (const [i, answer] of ["12", "42", "40", "18", "56"].entries()) {
      await page.getByRole("button", { name: answer, exact: true }).click();
      await expect(page.getByText(i === 3 ? /לא הפעם/ : "נכון!")).toBeVisible();
      await fits(page);
      await page.getByRole("button", { name: i === 4 ? "לתוצאה" : "לשאלה הבאה" }).click();
    }
    await expect(page.getByRole("heading", { name: "4 מתוך 5" })).toBeVisible();
    await fits(page);
    await page.getByRole("button", { name: "משחק אחר" }).click();
    await expect(page.getByText("השיא שלך: 80")).toBeVisible();
    expect(errors).toEqual([]);
  });
});
