import { readdirSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { places } from "../../../packages/world/src/town/places";

// The same build as in the app, when it comes from a site: what is sent with it, and what happens when something doesn't
// come. Playing every place is the work of the other tests. Here all of them are only opened, and only on the real site
// (.github/workflows/site.yml), because files, addresses and headers can be different there.
const live = !!process.env.E2E_BASE_URL;
const slow = { timeout: 90_000 };
const stuck = (page: Page) => page.getByRole("region", { name: "המקום לא הגיע" });
const shot = (page: Page, name: string) =>
  page.screenshot({ path: `shots/${test.info().project.name}-site-${name}.png` });

test("what is sent with the site keeps it out of searches, and keeps strangers out of it", async ({
  page,
}) => {
  const answer = await page.request.get("/");
  const sent = answer.headers();
  expect(answer.status()).toBe(200);
  expect(sent["x-robots-tag"]).toBe("noindex");
  expect(sent["x-content-type-options"]).toBe("nosniff");
  expect(sent["content-security-policy"]).toContain("default-src 'self'");
  expect(sent["permissions-policy"]).toContain("microphone=()");
  // A file whose name changes with it is kept, and the page that names them never is.
  const code = (await answer.text()).match(/assets\/[\w.-]+\.js/)?.[0];
  expect((await page.request.get(`/${code}`)).headers()["cache-control"]).toContain("immutable");
  expect(sent["cache-control"] ?? "").not.toContain("immutable");
});

test("a place whose files don't come says so, and one goes on from there", async ({ page }) => {
  test.setTimeout(300_000);
  await page.addInitScript(() => localStorage.setItem("brainy.street.detail", "0"));
  // As when a new version took the files of the one that is open.
  const game = /\/assets\/GameScreen-[\w-]+\.js/;
  await page.route(game, (route) => route.fulfill({ status: 404 }));
  await page.goto("/#/game/monster-sea");
  await expect(stuck(page)).toBeVisible(slow);
  await shot(page, "stuck");
  await page.unroute(game);
  await page.getByRole("button", { name: "לנסות שוב" }).click();
  await expect(page.getByRole("heading", { name: "ים המפלצות" })).toBeVisible(slow);
  await expect(stuck(page)).toBeHidden();
  expect(new URL(page.url()).hash).toBe("#/game/monster-sea");
});

test("every place and every game opens on the site, with nothing missing", async ({ page }) => {
  test.skip(!live, "The other tests play them all from this same build.");
  test.setTimeout(1_500_000);
  const games = new URL("../../../games/", import.meta.url);
  const signs = await Promise.all(
    readdirSync(games).map((name) =>
      import(new URL(`${name}/src/sign.ts`, games).href).then((all) =>
        (Object.values(all) as { id?: string; title?: string }[]).map((sign) => ({ ...sign, folder: name })),
      ),
    ),
  );
  const waiting = ["quick-quiz", "world-journey", "neighbours"];
  const wrong: string[] = [];
  page.on("pageerror", (e) => wrong.push(e.message));
  page.on("console", (m) => /Content Security Policy|can't be shown/.test(m.text()) && wrong.push(m.text()));
  page.on("response", (r) => r.status() >= 400 && wrong.push(`${r.status()} ${r.url()}`));
  // Between one address and the next there is an empty page, which keeps nothing.
  await page.addInitScript(
    () => location.protocol === "about:" || localStorage.setItem("brainy.street.detail", "0"),
  );
  const square = places[0].title;
  /** `title`: what it is called, or what it isn't: a game may have a heading of its own. */
  const opens = async (at: string, title: string | RegExp) => {
    await page.goto("about:blank");
    await page.goto(`/${at}`);
    await expect.soft(page.locator(".b-frame h1").first(), at).toHaveText(title, slow);
    await expect.soft(page.locator(".b-loading"), at).toBeHidden(slow);
    await expect.soft(page.locator("canvas").first(), at).toBeVisible(slow);
    await shot(page, at.replace(/\W+/g, "-"));
  };
  await opens("", square);
  for (const place of places) await opens(`#/place/${place.id}`, place.title);
  for (const sign of signs.flat()) {
    if (!sign.id || !sign.title) continue;
    // What an owner didn't approve yet isn't there: its address opens the square.
    await opens(
      `#/game/${sign.id}`,
      waiting.includes(sign.folder) ? square : new RegExp(`^(?!${square}$).+`),
    );
  }
  expect(wrong).toEqual([]);
});
