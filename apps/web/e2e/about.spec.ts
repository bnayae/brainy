import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { answerOf, type Item } from "../../../games/geometry-triangles/src/logic/item";
import { newRound } from "../../../games/geometry-triangles/src/logic/round";
import { choose, stand } from "./menu";

const pack = new URL("../../../games/geometry-triangles/src/packs/triangles.json", import.meta.url);
const roofs = (JSON.parse(readFileSync(pack, "utf8")) as { items: Item[] }).items;

const slow = { timeout: 90_000 };
const about = (page: Page) => page.getByRole("dialog", { name: "אודות" });
const menu = (page: Page) => page.getByRole("region", { name: "הגדרות" });
const shot = (page: Page, name: string) =>
  page.screenshot({ path: `shots/${test.info().project.name}-about-${name}.png` });

/** Nothing of the page is cut, runs off the side, or is too small to read or to press. */
async function whole(page: Page, where: string) {
  // What swings in has its real size only when it stands.
  await page
    .locator(where)
    .evaluate((e) =>
      Promise.allSettled(e.getAnimations({ subtree: true }).map((a) => a.finished)).then(() => {}),
    );
  const wrong = await page.evaluate((where) => {
    const out: string[] = [];
    for (const e of document.querySelectorAll<HTMLElement>(`${where} *`)) {
      const b = e.getBoundingClientRect();
      if (!b.width || e.closest("svg") || e.className === "ab-out" || e.className === "ab-post") continue;
      const name = `${e.tagName} ${e.textContent?.slice(0, 30)}`;
      if (b.left < -1 || b.right > innerWidth + 1) out.push(`off the side: ${name}`);
      if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline")
        out.push(`cut: ${name}`);
      if (e.tagName === "BUTTON" && Math.min(b.width, b.height) < 47.5) out.push(`small: ${name}`);
      if (e.textContent && Number.parseFloat(getComputedStyle(e).fontSize) < 16) out.push(`tiny: ${name}`);
    }
    return out;
  }, where);
  expect(wrong).toEqual([]);
}

test.setTimeout(240_000);
test.use({ actionTimeout: 60_000 });

for (const [look, address, ask] of [
  ["city", "/#/game/geometry-triangles", ".gt-ask"],
  ["sketch", "/#/game/geometry-areas", ".ga-ask"],
] as const)
  test(`from the menu to the page and its licences, and back to the same task: ${look} ${address}`, async ({
    page,
  }) => {
    const errors: string[] = [];
    const outside: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("request", (r) => {
      // Except for the board of wishes, which is asked for with nothing of the player (wishes.spec.ts).
      if (r.url().endsWith("/functions/v1/wishes")) return;
      if (!/^(https?:\/\/(127\.0\.0\.1|localhost)[:/]|data:|blob:)/.test(r.url())) outside.push(r.url());
    });
    await page.addInitScript((skin) => {
      localStorage.setItem("brainy.skin", skin);
      localStorage.setItem("brainy.street.detail", "0");
      // In a world that is drawn slowly a picture stands for several steps: pace.ts.
      Object.assign(window, { brainySteps: 4 });
    }, look);
    // The board of wishes isn't asked for here (wishes.spec.ts).
    await page.route("**/functions/v1/wishes", (route) => route.abort());
    await page.goto(address);
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    const task = await page.locator(ask).innerText();
    await page.getByRole("button", { name: "הגדרות" }).click();
    await stand(page);
    const door = menu(page).getByRole("button", { name: "אודות" });
    // The button at the foot stands clear of the signs.
    const [foot, last] = [await door.boundingBox(), await menu(page).locator(".b-sign").last().boundingBox()];
    expect(foot && last && (foot.y >= last.y + last.height || foot.x + foot.width <= last.x)).toBe(true);
    await whole(page, ".b-menu-foot");
    await shot(page, `${look}-menu`);

    await door.click();
    await expect(about(page).getByRole("heading", { name: "התחיל בבית, פתוח לכולם" })).toBeVisible();
    // In a browser there is only the number.
    await expect(about(page).getByText(/^גרסה \d+\.\d+\.\d+$/)).toBeVisible();
    await expect(about(page).getByRole("button", { name: /לעדכון/ })).toHaveCount(0);
    // The music comes first: every piece the band plays, and who made it.
    await expect(about(page).getByText("Slow Burn", { exact: true })).toBeVisible();
    await expect(about(page).getByText("Kevin MacLeod").first()).toBeVisible();
    await whole(page, ".ab");
    await shot(page, `${look}-page`);
    await about(page).getByRole("button", { name: "עולם", exact: true }).click();
    await expect(about(page).getByText("Natural Earth", { exact: true })).toBeVisible();
    await whole(page, ".ab");
    await shot(page, `${look}-world`);
    await about(page).getByRole("button", { name: "גופנים" }).click();
    await expect(about(page).getByText("Rubik", { exact: true })).toBeVisible();
    await whole(page, ".ab");
    await about(page).getByRole("button", { name: "קוד" }).click();
    await expect(about(page).getByText("three.js", { exact: true })).toBeVisible();
    await whole(page, ".ab");
    await expect(about(page).locator("a")).toHaveCount(0);

    // The licences come out of the app itself.
    await about(page).getByRole("button", { name: "הרישיונות המלאים" }).click();
    await expect(
      about(page)
        .getByText(/SIL OPEN FONT LICENSE Version 1\.1/)
        .first(),
    ).toBeVisible();
    await expect(
      about(page)
        .getByText(/Apache License/)
        .first(),
    ).toBeAttached();
    await whole(page, ".ab");
    await shot(page, `${look}-licences`);

    // One step at a time with the button of the phone, and then the task that was there.
    await page.goBack();
    await expect(about(page).getByRole("heading", { name: "תודה ליוצרים" })).toBeVisible();
    await page.goBack();
    await expect(about(page)).toHaveCount(0);
    await expect(menu(page)).toHaveCount(0);
    expect(await page.locator(ask).innerText()).toBe(task);

    // Again, and out with the button on the screen. The menu then opens at its signs.
    await page.getByRole("button", { name: "הגדרות" }).click();
    await door.click();
    await about(page).getByRole("button", { name: "חזרה" }).click();
    await expect(about(page)).toHaveCount(0);
    expect(await page.locator(ask).innerText()).toBe(task);
    await page.getByRole("button", { name: "הגדרות" }).click();
    await expect(menu(page).locator(".b-sign")).toHaveCount(
      (process.env.VITE_LANGUAGES ?? "he,en").includes(",") ? 8 : 7,
    );
    expect(errors).toEqual([]);
    expect(outside).toEqual([]);
  });

for (const look of ["city", "sketch"])
  test(`in the Android app: the number of the build, and the way to a newer version: ${look}`, async ({
    page,
  }) => {
    await page.addInitScript((skin) => {
      localStorage.setItem("brainy.skin", skin);
      const calls: string[] = [];
      Object.assign(window, {
        calls,
        Capacitor: {
          Plugins: {
            App: { getInfo: async () => ({ version: "0.6.0", build: "2801" }) },
            Updates: { newer: async () => ({ newer: true }), open: async () => void calls.push("open") },
          },
        },
      });
    }, look);
    // The board of wishes isn't asked for here (wishes.spec.ts).
    await page.route("**/functions/v1/wishes", (route) => route.abort());
    await page.goto("/#/game/geometry-triangles");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await page.getByRole("button", { name: "הגדרות" }).click();
    await stand(page);
    await menu(page).getByRole("button", { name: "אודות" }).click();
    await expect(about(page).getByText("גרסה 0.6.0 (2801)")).toBeInViewport({ ratio: 1 });
    const update = about(page).getByRole("button", { name: /לעדכון/ });
    await expect(update).toBeInViewport({ ratio: 1 });
    await whole(page, ".ab");
    await shot(page, `${look}-newer`);
    await update.click();
    expect(await page.evaluate(() => (window as unknown as { calls: string[] }).calls)).toEqual(["open"]);
  });

const played = (page: Page) => page.getByRole("region", { name: "איך שיחקו כאן" });
/** From any game or street: the menu, the page about the app, and the quiet line in it. */
async function toPlayed(page: Page) {
  await page.getByRole("button", { name: "הגדרות" }).click();
  await stand(page);
  await menu(page).getByRole("button", { name: "אודות" }).click();
  await about(page).getByRole("button", { name: "איך שיחקו כאן" }).click();
}
const day = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60_000) / 86_400_000);

test("how one played here: what really happened is counted on this device, nothing leaves it, and one can delete it", async ({
  page,
}) => {
  const errors: string[] = [];
  const sent: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // The page about the app asks what others wish for. It is asked with nothing of the player (wishes.spec.ts).
  await page.route("**/functions/v1/wishes", (route) => route.abort());
  page.on("request", (r) => {
    if (r.method() === "GET" && r.url().endsWith("/functions/v1/wishes")) return;
    if (r.method() !== "GET" || !/^(http:\/\/(127\.0\.0\.1|localhost):|data:|blob:)/.test(r.url()))
      sent.push(`${r.method()} ${r.url()}`);
  });
  await page.addInitScript(() => {
    // On paper, as on a device without 3D: what is said there is the same, and the answers are pressed at once.
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto("/#/game/geometry-triangles");
  await expect(page.locator(".b-loading")).toBeHidden(slow);
  // The same tasks that the page picks, because chance is held still there too.
  await page.evaluate(() => {
    Math.random = () => 0.5;
  });
  await page.getByRole("button", { name: "הגדרות" }).click();
  await choose(page, "לימוד", "אימון");
  const first = newRound(roofs, "practice", new Set(), () => 0.5).items[0] as Item;
  const wrong = [0, 1, 2].filter((i) => i !== answerOf(first));
  // Two wrong ones in a row, and away: to the fields.
  for (const i of wrong) {
    await page
      .getByRole("button")
      .filter({ hasText: new RegExp(`^${i + 1}$`) })
      .click();
    if (i === wrong[0]) await page.getByRole("button", { name: "לנסות שוב" }).click();
  }
  await page.evaluate(() => {
    location.hash = "#/game/geometry-fields";
  });
  await expect(page.getByRole("heading", { name: "השדות" })).toBeAttached(slow);
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("brainy.visits")))
    .toMatch(/^\[\[\d+,"roofs",\d+,1,"practice",0,"fields"\]\]$/);
  await expect(page.locator(".b-loading")).toBeHidden(slow);
  await toPlayed(page);
  await expect(played(page).getByRole("heading", { name: "רחוב הגגות" })).toBeVisible(slow);
  await expect(played(page).getByText("אולי היה קשה")).toBeVisible();
  await whole(page, ".ab");

  await played(page).getByRole("button", { name: "למחוק", exact: true }).click();
  await expect(played(page).getByText("למחוק את כל הביקורים?")).toBeVisible();
  await whole(page, ".ab");
  await played(page).getByRole("button", { name: "כן, למחוק" }).click();
  await expect(played(page).getByText("עוד אין מה להראות", { exact: false })).toBeVisible();
  await whole(page, ".ab");
  expect(await page.evaluate(() => localStorage.getItem("brainy.visits"))).toBeNull();
  // Back to the page, and back to the game.
  await page.goBack();
  await expect(about(page).getByRole("heading", { name: "תודה ליוצרים" })).toBeVisible();
  await page.goBack();
  await expect(about(page)).toHaveCount(0);
  expect(errors).toEqual([]);
  expect(sent).toEqual([]);
});

for (const look of ["city", "sketch"])
  test(`how one played here, with a full week: ${look}`, async ({ page }) => {
    await page.addInitScript(
      ([skin, day]) => {
        localStorage.setItem("brainy.skin", skin as string);
        localStorage.setItem("brainy.triangles.how", "solve");
        const d = day as number;
        const week = [
          ...[4, 3, 2, 1, 1].map((ago) => [d - ago, "fractions", 380, 0]),
          [d - 2, "fractions", 140, 1],
          ...[1, 1, 0].map((ago) => [d - ago, "harbour", 430, 1]),
          [d, "harbour", 300, 0],
          [d - 3, "chemistry", 330, 0],
          [d - 3, "chemistry", 12, 2],
          [d, "chemistry", 360, 3],
          [d - 5, "stage", 500, 0],
          [d - 5, "stage", 40, 4],
          [d, "countries", 15, 2],
          ...Array.from({ length: 9 }, () => [d, "mirrors", 20, 0]),
        ];
        localStorage.setItem("brainy.visits", JSON.stringify(week));
      },
      [look, day],
    );
    await page.goto("/#/game/geometry-triangles");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await toPlayed(page);
    await expect(played(page).getByText("השבוע חזרו הכי הרבה אל אזור השברים.")).toBeVisible(slow);
    await expect(played(page).getByRole("heading", { level: 3 })).toHaveCount(6);
    await expect(played(page).getByText("+4")).toBeVisible();
    await whole(page, ".ab");
    await shot(page, `${look}-played`);
    await played(page).getByRole("button", { name: "למחוק" }).scrollIntoViewIfNeeded();
    await shot(page, `${look}-played-end`);
  });
