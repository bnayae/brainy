import { expect, type Page, test } from "@playwright/test";
import { choose } from "./menu";

// The Android app holds only what is needed at first (apps/web/later.json). Its side is played here: a file of a part
// that didn't come yet isn't there, as on the phone.
type Fake = { good?(): void; bad?(): void; say?(share: number): void; here: string[] };

async function phone(page: Page, here: string[]) {
  const asked: string[] = [];
  await page.addInitScript((here) => {
    localStorage.setItem("brainy.street.level", "0");
    const fake: Fake = { here };
    const Later = {
      here: async ({ part }: { part: string }) => ({ here: fake.here.includes(part) }),
      bring: ({ part }: { part: string }) =>
        new Promise<void>((good, bad) => {
          // The music comes by itself, and here it is on its way all the time.
          if (part !== "sketch") return;
          fake.good = () => {
            fake.here.push(part);
            good();
          };
          fake.bad = () => bad(new Error("no net"));
        }),
      addListener: (_: string, on: (e: { part: string; share: number }) => void) => {
        fake.say = (share) => on({ part: "sketch", share });
      },
    };
    Object.assign(window, { fake, Capacitor: { Plugins: { Later } } });
  }, here);
  const parts: Record<string, string[]> = await (await page.request.get("/later.json")).json();
  await page.route("**/assets/**", async (route) => {
    const file = new URL(route.request().url()).pathname.slice(1);
    const part = Object.keys(parts).find((p) => parts[p]?.includes(file));
    if (!part) return route.continue();
    if (
      await page
        .evaluate((p) => (window as unknown as { fake: Fake }).fake.here.includes(p), part)
        .catch(() => false)
    )
      return route.continue();
    asked.push(file);
    return route.fulfill({ status: 404 });
  });
  await page.goto("/");
  return asked;
}
const slow = { timeout: 90_000 };
const shot = (page: Page, name: string) =>
  page.screenshot({ path: `shots/${test.info().project.name}-later-${name}.png` });
/** The choice of the sketch look, with what is written under it. */
const sketch = (page: Page) =>
  page.getByRole("group", { name: "מראה" }).getByRole("button", { name: /^סקיצה/ });
const root = (page: Page) => page.locator("html");

test("the drawn look is brought when it is chosen, and the game goes on until it is here", async ({
  page,
}) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const missing = await phone(page, []);
  await expect(page.locator(".b-loading")).toBeHidden(slow);
  await page.getByRole("button", { name: "הגדרות" }).click();
  await choose(page, "מראה", "סקיצה");
  await expect(sketch(page)).toContainText("בדרך לכאן, 0%");
  await page.evaluate(() => (window as unknown as { fake: Fake }).fake.say?.(0.42));
  await expect(sketch(page)).toContainText("בדרך לכאן, 42%");
  await shot(page, "coming");
  await expect(root(page)).toHaveAttribute("data-look", "city");

  await page.evaluate(() => (window as unknown as { fake: Fake }).fake.bad?.());
  await expect(sketch(page)).toContainText("צריך אינטרנט כדי להביא");
  await shot(page, "no-net");

  await sketch(page).click();
  await expect(sketch(page)).toContainText("בדרך לכאן");
  await page.evaluate(() => (window as unknown as { fake: Fake }).fake.good?.());
  await expect(root(page)).toHaveAttribute("data-look", "sketch");
  await expect(page.locator(".b-loading")).toBeHidden(slow);
  await shot(page, "here");
  // No place asked for a file that isn't on the phone.
  expect(missing).toEqual([]);
  expect(errors).toEqual([]);
});

test("a phone whose drawn look is gone opens in the other one", async ({ page }) => {
  test.setTimeout(200_000);
  await page.addInitScript(() => localStorage.setItem("brainy.skin", "sketch"));
  const missing = await phone(page, []);
  await expect(page.locator(".b-loading")).toBeHidden(slow);
  await expect(root(page)).toHaveAttribute("data-look", "city");
  expect(missing).toEqual([]);
});
