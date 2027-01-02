import { expect, type Page, test } from "@playwright/test";
import { choose } from "./menu";
import { type Fake, phone } from "./phone";
import { comes, walk } from "./walk";
import { before, knows } from "./words";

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
  const missing = await phone(page, ["places"]);
  await expect(page.locator(".b-loading")).toBeHidden(slow);
  await page.getByRole("button", { name: "הגדרות" }).click();
  await choose(page, "מראה", "סקיצה");
  await expect(sketch(page)).toContainText("בדרך לכאן, 0%");
  await page.evaluate(() => (window as unknown as { fake: Fake }).fake.say?.("sketch", 0.42));
  await expect(sketch(page)).toContainText("בדרך לכאן, 42%");
  await shot(page, "coming");
  await expect(root(page)).toHaveAttribute("data-look", "city");

  await page.evaluate(() => (window as unknown as { fake: Fake }).fake.bad.sketch?.());
  await expect(sketch(page)).toContainText("צריך אינטרנט כדי להביא");
  await shot(page, "no-net");

  await sketch(page).click();
  await expect(sketch(page)).toContainText("בדרך לכאן");
  await page.evaluate(() => (window as unknown as { fake: Fake }).fake.good.sketch?.());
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

test("the gate to a street that isn't here yet waits closed, says why, and opens when the street comes", async ({
  page,
}) => {
  test.setTimeout(600_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const missing = await phone(page, []);
  await expect(page.locator(".b-loading")).toBeHidden(slow);
  // Every way to it says the same: the menu, the map and the gate itself.
  await page.getByRole("button", { name: "הגדרות" }).click();
  await page.getByRole("textbox", { name: "חיפוש בתפריט" }).fill("שברים");
  await page.evaluate(() => (window as unknown as { fake: Fake }).fake.say?.("places", 0.6));
  const row = page.getByRole("group", { name: "חיפוש" }).getByRole("button", { name: /^אזור השברים/ });
  await expect(row).toContainText("בדרך לכאן, 60%");
  await shot(page, "place-menu");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "מפה", exact: true }).click();
  const map = page.getByRole("dialog", { name: "מפה" });
  await map.getByRole("button", { name: "כל העולם" }).click();
  await expect(map.getByRole("button", { name: /^אזור השברים/ })).toBeDisabled();
  await expect(map.getByRole("button", { name: /^שכונת הגאומטריה/ })).toBeEnabled();
  await page.waitForTimeout(800);
  await shot(page, "place-map");
  await map.getByRole("button", { name: "מקרוב" }).click();
  await map.getByRole("button", { name: "אזור השברים" }).click();
  await expect(page.locator(".tw-wait").getByText("אזור השברים בדרך לכאן, 60%")).toBeVisible({
    timeout: 300_000,
  });
  await shot(page, "place-gate");
  await expect(page).not.toHaveURL(/fractions/);
  // Whoever waits there is not taken through by surprise when it opens.
  await page.evaluate(() => (window as unknown as { fake: Fake }).fake.good.places?.());
  await expect(page.locator(".tw-wait")).toBeHidden();
  await page.waitForTimeout(3000);
  await shot(page, "place-open");
  await expect(page).not.toHaveURL(/fractions/);
  await page.getByRole("button", { name: "מפה", exact: true }).click();
  await map.getByRole("button", { name: "אזור השברים" }).click();
  await expect(page).toHaveURL(/#\/place\/fractions$/, { timeout: 400_000 });
  await expect(page.getByRole("heading", { name: "אזור השברים", exact: true })).toBeVisible(slow);
  await expect(page.locator(".b-loading")).toBeHidden(slow);
  expect(missing).toEqual([]);
  expect(errors).toEqual([]);
});

test("the hall of skeletons comes while one plays in the living garden, and without a net one goes on", async ({
  page,
}) => {
  test.setTimeout(900_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const missing = await phone(page, ["places"]);
  const fake = (does: "good" | "bad") =>
    page.evaluate((does) => (window as unknown as { fake: Fake }).fake[does].body?.(), does);
  const asked = () => page.evaluate(() => "body" in (window as unknown as { fake: Fake }).fake.good);
  const waits = page.locator(".tw-wait");
  await expect(page.locator(".b-loading")).toBeHidden(slow);
  // In the square nobody needs it yet. Its address leads to the garden, and there it begins to come.
  await page.waitForTimeout(4000);
  expect(await asked()).toBe(false);
  await page.goto("/#/place/body");
  await expect(page).toHaveURL(/#\/place\/biology$/, slow);
  await expect(page.getByRole("heading", { name: "הגן החי", exact: true })).toBeVisible(slow);
  await expect(page.locator(".b-loading")).toBeHidden(slow);
  await expect.poll(asked, slow).toBe(true);
  await page.evaluate(() => (window as unknown as { fake: Fake }).fake.say?.("body", 0.3));
  await walk(page, [-7.4, 17.6]);
  await walk(page, [-14.1, 13], 0.4);
  await expect(waits).toHaveText("היכל השלדים בדרך לכאן, 30%", slow);
  await shot(page, "hall-coming");
  await fake("bad");
  await expect(waits).toHaveText("היכל השלדים: צריך אינטרנט כדי להביא", slow);
  await shot(page, "hall-no-net");
  // One walks away from there as always.
  await walk(page, [-7.4, 17.6]);
  await expect(waits).toBeHidden(slow);
  // The net is back.
  await page.evaluate(() => dispatchEvent(new Event("online")));
  await walk(page, [-14.1, 13], 0.4);
  await expect(waits).toContainText("היכל השלדים בדרך לכאן", slow);
  await page.waitForTimeout(3000);
  await fake("good");
  await expect(waits).toBeHidden(slow);
  await page.waitForTimeout(3000);
  await shot(page, "hall-open");
  await expect(page).toHaveURL(/#\/place\/biology$/);
  await page.getByRole("button", { name: "להיכנס אל היכל השלדים" }).click();
  await expect(page).toHaveURL(/#\/place\/body$/, slow);
  await expect(page.locator(".b-loading")).toBeHidden(slow);
  await shot(page, "hall-in");
  expect(missing).toEqual([]);
  expect(errors).toEqual([]);
});

test("the street of the words comes while one is in the square, its gate says how far it is, and without a net why it waits", async ({
  page,
}) => {
  test.setTimeout(900_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const missing = await phone(page, ["places"]);
  const asked = () => page.evaluate(() => "languages" in (window as unknown as { fake: Fake }).fake.good);
  const fake = (does: "good" | "bad") =>
    page.evaluate((does) => (window as unknown as { fake: Fake }).fake[does].languages?.(), does);
  const waits = page.locator(".tw-wait");
  const map = page.getByRole("dialog", { name: "מפה" });
  await expect(page.locator(".b-loading")).toBeHidden(slow);
  await expect.poll(asked, slow).toBe(true);
  // So does everything else whose gate stands here, and the address of the app alone is enough for that.
  const others = () => page.evaluate(() => Object.keys((window as unknown as { fake: Fake }).fake.good));
  await expect.poll(others, slow).toEqual(expect.arrayContaining(["languages", "physics", "sea"]));
  expect(new URL(page.url()).hash).toBe("");
  // On a slow line one sees how much is here, and everything else is open.
  await page.evaluate(() => (window as unknown as { fake: Fake }).fake.say?.("languages", 0.4));
  await page.getByRole("button", { name: "מפה", exact: true }).click();
  await map.getByRole("button", { name: "כל העולם" }).click();
  await expect(map.getByRole("button", { name: /^רחוב המילים/ })).toBeDisabled();
  await expect(map.getByRole("button", { name: /^אזור השברים/ })).toBeEnabled();
  await map.getByRole("button", { name: "מקרוב" }).click();
  await map.getByRole("button", { name: "רחוב המילים" }).click();
  await expect(waits).toHaveText("רחוב המילים בדרך לכאן, 40%", { timeout: 300_000 });
  await shot(page, "words-coming");
  await fake("bad");
  await expect(waits).toHaveText("רחוב המילים: צריך אינטרנט כדי להביא", slow);
  await shot(page, "words-no-net");
  // What comes only in that street waits for the same thing, and says so.
  await page.getByRole("button", { name: "הגדרות" }).click();
  await page.getByRole("textbox", { name: "חיפוש בתפריט" }).fill("הטעות");
  await expect(
    page.getByRole("group", { name: "חיפוש" }).getByRole("button", { name: /^הטעות קמה לחיים/ }),
  ).toContainText("צריך אינטרנט כדי להביא");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  // The net is back.
  await page.evaluate(() => {
    delete (window as unknown as { fake: Fake }).fake.good.languages;
    dispatchEvent(new Event("online"));
  });
  await expect.poll(asked, slow).toBe(true);
  await expect(waits).toContainText("רחוב המילים בדרך לכאן", slow);
  await fake("good");
  await expect(waits).toBeHidden(slow);
  await page.waitForTimeout(3000);
  await expect(page).not.toHaveURL(/languages/);
  await page.getByRole("button", { name: "מפה", exact: true }).click();
  await map.getByRole("button", { name: "רחוב המילים" }).click();
  await expect(page).toHaveURL(/#\/place\/languages$/, { timeout: 400_000 });
  await expect(page.locator(".b-loading")).toBeHidden(slow);
  await shot(page, "words-here");
  expect(missing).toEqual([]);
  expect(errors).toEqual([]);
});

for (const [part, game, title] of [
  ["mouths", "live-mistakes", "הטעות קמה לחיים"],
  ["race", "ear-race", "מרוץ לפי האוזן"],
] as const)
  test(`what ${title} is made of comes to the phone only in the street of languages, and the street goes on meanwhile`, async ({
    page,
  }) => {
    test.setTimeout(600_000);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const missing = await phone(page, ["places", "languages"]);
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    const asked = () =>
      page.evaluate(
        (part) => Object.keys((window as unknown as { fake: Fake }).fake.good).includes(part),
        part,
      );
    const find = async () => {
      await page.getByRole("button", { name: "הגדרות" }).click();
      await page.getByRole("textbox", { name: "חיפוש בתפריט" }).fill(title);
      return page
        .getByRole("group", { name: "חיפוש" })
        .getByRole("button", { name: new RegExp(`^${title}`) });
    };
    // In the square nobody needs them. Whoever looks for them gets to the street where they come.
    expect(await asked()).toBe(false);
    await (await find()).click();
    await expect(page).toHaveURL(/#\/place\/languages$/, slow);
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await expect.poll(asked, slow).toBe(true);
    const row = await find();
    await page.evaluate((part) => (window as unknown as { fake: Fake }).fake.say?.(part, 0.3), part);
    await expect(row).toContainText("בדרך לכאן, 30%");
    await page.evaluate((part) => (window as unknown as { fake: Fake }).fake.bad[part]?.(), part);
    await expect(row).toContainText("צריך אינטרנט כדי להביא");
    await shot(page, `${part}-no-net`);
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    // Without a net the map and the way out are open, and with one it comes by itself.
    await expect(page.getByRole("button", { name: "מפה", exact: true })).toBeEnabled();
    await page.evaluate((part) => {
      delete (window as unknown as { fake: Fake }).fake.good[part];
      dispatchEvent(new Event("online"));
    }, part);
    // It is asked for in a quiet moment, and not at once.
    await expect.poll(asked, slow).toBe(true);
    await page.evaluate((part) => (window as unknown as { fake: Fake }).fake.good[part]?.(), part);
    await (await find()).click();
    await expect(page).toHaveURL(new RegExp(`#/game/${game}$`), slow);
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await shot(page, `${part}-here`);
    expect(missing).toEqual([]);
    expect(errors).toEqual([]);
  });

test("what is in Hebrew never brings the signs in English", async ({ page }) => {
  test.setTimeout(200_000);
  await phone(page, ["places"]);
  await expect(page.locator(".b-loading")).toBeHidden(slow);
  await page.waitForTimeout(3000);
  const asked = await page.evaluate(() =>
    Object.keys((window as unknown as { fake: Fake }).fake.good).includes("english"),
  );
  expect(asked).toBe(false);
});

test.describe("somebody who plays in English", () => {
  test.use({ locale: "en-US", timezoneId: "America/New_York" });
  test("waits for the signs of the streets too, and then goes in", async ({ page }) => {
    test.setTimeout(900_000);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const missing = await phone(page, ["places"]);
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await expect(page.getByRole("heading", { name: "Fountain Square", exact: true })).toBeVisible(slow);
    await page.getByRole("button", { name: "Map", exact: true }).click();
    const map = page.getByRole("dialog", { name: "Map" });
    await map.getByRole("button", { name: "World" }).click();
    const fractions = map.getByRole("button", { name: /^Fraction/ });
    await expect(fractions).toBeDisabled();
    await page.evaluate(() => (window as unknown as { fake: Fake }).fake.say?.("english", 0.5));
    await expect(fractions).toContainText("On the way");
    await page.waitForTimeout(800);
    await shot(page, "english-coming");
    await page.evaluate(() => (window as unknown as { fake: Fake }).fake.good.english?.());
    await expect(fractions).toBeEnabled();
    await page.goto("/#/place/fractions");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await shot(page, "english-here");
    expect(missing).toEqual([]);
    expect(errors).toEqual([]);
  });
});

test("the next shelf of words comes while one plays the shelf before it, and without it one plays on", async ({
  page,
}) => {
  test.setTimeout(900_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // Whoever knows all that is here already is about to get to the home.
  await page.addInitScript(knows, before("home"));
  const missing = await phone(page, ["places", "languages", "mouths"]);
  await page.goto("/#/place/languages");
  await expect(page.locator(".b-loading")).toBeHidden(slow);
  const words = page.locator(".tw-told");
  const choose = page.getByRole("button", { name: "לבחור", exact: true });
  const on = page.getByRole("button", { name: "הלאה", exact: true });
  const shelves = () =>
    page.evaluate(() =>
      Object.keys((window as unknown as { fake: Fake }).fake.good).filter((p) => p.startsWith("shelf_")),
    );
  expect(await shelves()).toEqual([]);
  await walk(page, [4.35, 6.3]);
  await expect(words).toContainText("מה ביקשו ממך?", slow);
  // Only that one, and not all seven.
  await expect.poll(shelves, slow).toEqual(["shelf_home"]);
  await page.evaluate(() => (window as unknown as { fake: Fake }).fake.good.shelf_home?.());
  for (let asked = 0; asked < 14; asked++) {
    for (const x of [2.5, 4.35, 6.2]) {
      await walk(page, [x, 3.7]);
      if (!(await comes(choose))) continue;
      await choose.click();
      await expect(words).toContainText(/נכון. בעברית|מקשיבים שוב/, slow);
      if (await on.isVisible()) break;
    }
    await expect(on).toHaveAttribute("aria-disabled", "false", slow);
    await on.click();
    await expect(words).not.toContainText("נכון. בעברית", slow);
    if (await words.filter({ hasText: "סיבוב שלם!" }).isVisible()) break;
  }
  await expect(words).toContainText("סיבוב שלם!", slow);
  await walk(page, [4.35, 6.3]);
  await walk(page, [4.35, 3.7]);
  await expect(words).toContainText("בבית", slow);
  await choose.click();
  await expect(words).toContainText("מה ביקשו ממך?", slow);
  await shot(page, "shelf-home");
  // And now the one after it.
  await expect.poll(shelves, slow).toEqual(["shelf_home", "shelf_clothes"]);
  expect(missing).toEqual([]);
  expect(errors).toEqual([]);
});
