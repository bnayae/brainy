import { expect, type Page, test } from "@playwright/test";
import { stand } from "./menu";

const slow = { timeout: 90_000 };
const menu = (page: Page) => page.getByRole("region", { name: "הגדרות" });
const mine = (page: Page) => page.getByRole("dialog", { name: "האזור שלי" });
const shot = (page: Page, name: string) =>
  page.screenshot({ path: `shots/${test.info().project.name}-mine-${name}.png` });

/** In the square, with these cards on this device, and the door to one's own place open. */
async function open(page: Page, cards: string[] = []) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript((cards) => {
    localStorage.setItem("brainy.keep.cards", JSON.stringify(cards));
    Object.assign(window, { brainySteps: 4 });
  }, cards);
  await page.goto("/");
  await expect(page.locator(".b-loading")).toBeHidden(slow);
  await page.getByRole("button", { name: "הגדרות" }).click();
  await stand(page);
  await shot(page, "settings");
  await menu(page).getByRole("button", { name: "האזור שלי" }).click();
  await expect(mine(page)).toBeVisible();
  return errors;
}
/** Nothing runs off the screen, or is too small to read or to press. */
const whole = (page: Page) =>
  page.evaluate(() => {
    const out: string[] = [];
    for (const e of document.querySelectorAll<HTMLElement>(".mn *")) {
      const b = e.getBoundingClientRect();
      if (!b.width || e.closest("svg, img")) continue;
      const name = `${e.tagName} ${e.textContent?.slice(0, 30)}`;
      if (e.closest("button, h2, p, input") && (b.left < -1 || b.right > innerWidth + 1))
        out.push(`side: ${name}`);
      if (e.matches("button, input") && (b.top < -1 || b.bottom > innerHeight + 1)) out.push(`cut: ${name}`);
      if (e.matches("button") && Math.min(b.width, b.height) < 47.5) out.push(`small: ${name}`);
      const says = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim());
      if (says && Number.parseFloat(getComputedStyle(e).fontSize) < 16) out.push(`tiny: ${name}`);
    }
    return out;
  });

test.setTimeout(240_000);
test.use({ actionTimeout: 60_000 });

test("a code is checked on the device, and the way back closes one thing at a time", async ({ page }) => {
  const errors = await open(page);
  await expect(mine(page).getByText("כאן יחכו הקלפים של מה שגיליתם.")).toBeVisible();
  expect(await whole(page)).toEqual([]);
  await shot(page, "empty");
  await mine(page).getByRole("button", { name: "קוד", exact: true }).click();
  const asked: string[] = [];
  page.on("request", (r) => asked.push(r.url()));
  const field = mine(page).getByRole("textbox", { name: "הקוד" });
  await field.fill("trytrytrytry");
  await expect(field).toHaveValue("TRYT-RYTR-YTRY");
  await mine(page).getByRole("button", { name: "לפתוח" }).click();
  await expect(mine(page).getByText("הקוד הזה לא נפתח.")).toBeVisible();
  expect(asked).toEqual([]);
  expect(await whole(page)).toEqual([]);
  await shot(page, "code");
  // The Back button of the phone: from the code to the sky, and from there to the square.
  await page.goBack();
  await expect(field).toBeHidden();
  await expect(mine(page)).toBeVisible();
  await page.goBack();
  await expect(mine(page)).toBeHidden();
  await expect(menu(page)).toBeHidden();
  expect(errors).toEqual([]);
});

test("the card of whoever asked for the jump turns over, and leads back to jump", async ({ page }) => {
  const errors = await open(page, [
    ...["hephaestus", "talos", "cyclopes", "prometheus"].map((g) => `greece/${g}`),
    "thanks/jump",
    "sea/strait",
  ]);
  // One sky for everything, and no star over another one or over the words.
  const stars = await mine(page).locator(".b-star").all();
  expect(stars).toHaveLength(6);
  const at = await Promise.all([...stars, mine(page).locator("h2")].map((s) => s.boundingBox()));
  const clear = (a: (typeof at)[0], b: (typeof at)[0]) =>
    !a ||
    !b ||
    a.x + a.width <= b.x ||
    b.x + b.width <= a.x ||
    a.y + a.height <= b.y ||
    b.y + b.height <= a.y;
  for (const [i, a] of at.entries()) for (const b of at.slice(i + 1)) expect(clear(a, b)).toBe(true);
  // The lines between them have grown by then.
  await page.waitForTimeout(2500);
  await shot(page, "sky");
  await mine(page).getByRole("button", { name: "הקפיצה" }).click();
  const card = mine(page).locator(".b-flip");
  await expect(card).toContainText("נולדה מבקשה שלך");
  const drawn = () =>
    card.locator("canvas").evaluate((c: HTMLCanvasElement) => {
      const all = c.getContext("2d")?.getImageData(0, 0, c.width, c.height).data ?? [];
      let sum = 0;
      for (let i = 0; i < all.length; i += 401) sum += all[i] ?? 0;
      return sum;
    });
  await page.waitForTimeout(900);
  await shot(page, "front");
  // Sideways both sides lie next to each other, and nothing has to be turned.
  if (await card.evaluate((e) => e.tagName === "BUTTON")) await card.click();
  await expect(card).toContainText("הרעיון היה שלך");
  await expect.poll(drawn, slow).toBeGreaterThan(0);
  const before = await drawn();
  await expect.poll(drawn, slow).not.toBe(before);
  await page.waitForTimeout(700);
  expect(await whole(page)).toEqual([]);
  await shot(page, "back");
  await mine(page).getByRole("button", { name: "לקפוץ עכשיו" }).click();
  await expect(mine(page)).toBeHidden();
  await expect(menu(page)).toBeHidden();
  // And there one really jumps, with the button for running, or with the space bar on a computer.
  const high = page.evaluate(
    () =>
      new Promise<number>((done) => {
        const end = performance.now() + 60_000;
        const look = () => {
          type Moves = HTMLCanvasElement & { moves?(): { high: number } };
          const now =
            [...document.querySelectorAll<Moves>("canvas")].find((c) => c.moves)?.moves?.().high ?? 0;
          if (now > 0.3 || performance.now() > end) done(now);
          else requestAnimationFrame(look);
        };
        look();
      }),
  );
  if (test.info().project.name === "desktop") await page.keyboard.press("Space");
  else await page.locator(".b-run > button").click();
  expect(await high).toBeGreaterThan(0.3);
  expect(errors).toEqual([]);
});

test("the card of the sea tells one thing more in each of its buttons", async ({ page }) => {
  const errors = await open(page, ["sea/strait"]);
  await mine(page).getByRole("button", { name: "ים המפלצות" }).click();
  const card = mine(page).locator(".b-flip");
  if (await card.evaluate((e) => e.tagName === "BUTTON")) await card.click();
  await expect(card).toContainText("מה שחוזר, אפשר לחזות");
  const blue = () =>
    card.locator("canvas").evaluate((c: HTMLCanvasElement) => {
      const x = c.getContext("2d");
      return x ? (x.getImageData(c.width / 2, c.height * 0.75, 1, 1).data[2] ?? 0) : 0;
    });
  await expect.poll(blue, slow).toBeGreaterThan(20);
  await page.waitForTimeout(700);
  expect(await whole(page)).toEqual([]);
  await shot(page, "sea");
  await mine(page).getByRole("button", { name: "מחזור", exact: true }).click();
  await expect(card).toContainText("מה זה מחזור?");
  await page.waitForTimeout(700);
  await shot(page, "sea-more");
  await mine(page).getByRole("button", { name: "מחזור", exact: true }).click();
  await expect(card).toContainText("מה שחוזר, אפשר לחזות");
  expect(errors).toEqual([]);
});

test("the mountain grows from what was understood, and a lantern tells when and how", async ({ page }) => {
  await page.addInitScript(() => {
    const day = Math.floor(Date.now() / 86_400_000);
    const names = ["fraction-part", "fraction-add-same", "fraction-equal", "fraction-common"];
    const kept = names.map((id, i) => [id, { n: 2, d: day - 60 + i * 14, ...(i === 3 ? { h: true } : {}) }]);
    localStorage.setItem("brainy.keep.path", JSON.stringify(Object.fromEntries(kept)));
  });
  const errors = await open(page);
  await mine(page)
    .getByRole("button", { name: /ההתקדמות שלי/ })
    .click();
  await expect(mine(page).getByRole("heading", { name: "ההתקדמות שלי" })).toBeVisible();
  await page.waitForTimeout(1500);
  expect(await whole(page)).toEqual([]);
  await shot(page, "way");
  await mine(page).getByRole("button", { name: "4 פנסים. לעבור עליהם" }).click();
  await expect(mine(page).getByText("בהתחלה עם רמז.")).toBeVisible();
  await page.waitForTimeout(900);
  expect(await whole(page)).toEqual([]);
  await shot(page, "lantern");
  // Back closes the lantern, then the mountain.
  await page.goBack();
  await expect(mine(page).getByText("בהתחלה עם רמז.")).toBeHidden();
  await page.goBack();
  await expect(mine(page).getByRole("heading", { name: "האזור שלי" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("whoever asked for less motion sees one picture that stands", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, ["thanks/jump"]);
  await mine(page).getByRole("button", { name: "הקפיצה" }).click();
  const card = mine(page).locator(".b-flip");
  if (await card.evaluate((e) => e.tagName === "BUTTON")) await card.click();
  const picture = () => card.locator("canvas").evaluate((c: HTMLCanvasElement) => c.toDataURL().length);
  await expect.poll(picture, slow).toBeGreaterThan(50_000);
  const first = await picture();
  await page.waitForTimeout(500);
  expect(await picture()).toBe(first);
});
