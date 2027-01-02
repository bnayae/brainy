import { expect, type Page, test } from "@playwright/test";
import { stand } from "./menu";

const slow = { timeout: 90_000 };
const shot = (page: Page, name: string) =>
  page.screenshot({ path: `shots/${test.info().project.name}-share-${name}.png` });
const sheet = (page: Page) => page.getByRole("dialog", { name: "שיתוף" });

/** Nothing runs off the screen, or is too small to read or to press. */
const whole = (page: Page) =>
  page.evaluate(() => {
    const out: string[] = [];
    for (const e of document.querySelectorAll<HTMLElement>(".sh *")) {
      const b = e.getBoundingClientRect();
      if (!b.width || e.closest("svg, img, canvas")) continue;
      const name = `${e.tagName} ${e.textContent?.slice(0, 30)}`;
      const says = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim());
      if (says && (b.left < -1 || b.right > innerWidth + 1 || b.top < -1 || b.bottom > innerHeight + 1))
        out.push(`off: ${name}`);
      if (e.matches("button") && Math.min(b.width, b.height) < 47.5) out.push(`small: ${name}`);
      if (says && Number.parseFloat(getComputedStyle(e).fontSize) < 16) out.push(`tiny: ${name}`);
    }
    return out;
  });
/** How many colours are in the upper half of the picture, where the world is and no words are. */
const colours = (page: Page) =>
  sheet(page)
    .locator("canvas")
    .evaluate((c: HTMLCanvasElement) => {
      const all = c.getContext("2d")?.getImageData(0, 0, c.width, c.height / 2).data ?? [];
      const seen = new Set<number>();
      for (let i = 0; i + 2 < all.length; i += 4 * 997)
        seen.add(((all[i] ?? 0) >> 4) * 256 + ((all[i + 1] ?? 0) >> 4) * 16 + ((all[i + 2] ?? 0) >> 4));
      return seen.size;
    });

test.setTimeout(240_000);
test.use({ actionTimeout: 60_000 });

test("a picture of where one is goes out only after a grown-up said yes and a press", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    Object.assign(window, { brainySteps: 4, sent: [] });
    Object.assign(navigator, {
      canShare: () => true,
      share: async (what: { files: File[]; text: string }) => {
        const size = what.files[0]?.size;
        (window as unknown as { sent: unknown[] }).sent.push({ text: what.text, size });
      },
    });
  });
  const sent = () =>
    page.evaluate(() => (window as unknown as { sent: { text: string; size: number }[] }).sent);
  await page.goto("/");
  await expect(page.locator(".b-loading")).toBeHidden(slow);
  await page.getByRole("button", { name: "הגדרות" }).click();
  await stand(page);
  await page.getByRole("button", { name: "שיתוף" }).click();
  await shot(page, "sign");
  await page.getByRole("button", { name: /^כיכר המזרקה/ }).click();
  await expect(sheet(page)).toBeVisible();
  await expect.poll(() => colours(page), slow).toBeGreaterThan(20);
  expect(await whole(page)).toEqual([]);
  await shot(page, "picture");
  const asked: string[] = [];
  page.on("request", (r) => /^(blob|data):/.test(r.url()) || asked.push(r.url()));
  await sheet(page).getByRole("button", { name: "לשלוח" }).click();
  expect(await sent()).toEqual([]);
  expect(await whole(page)).toEqual([]);
  await shot(page, "grown-up");
  // The Back button of the phone goes one step: from the question to the picture.
  await page.goBack();
  await sheet(page).getByRole("button", { name: "לשלוח" }).click();
  const words = await sheet(page).locator("label b").textContent();
  expect(words?.split(" ").length).toBeGreaterThan(2);
  const digits = await page.evaluate(
    async ({ words }) => {
      // The number is read as a grown-up reads it, by writing every number until it is the same.
      const ones = ["", "אחת", "שתיים", "שלוש", "ארבע", "חמש", "שש", "שבע", "שמונה", "תשע"];
      const teens = ones.map((o, i) => (i === 2 ? "שתים עשרה" : `${o} עשרה`));
      const tens = ["", "", "עשרים", "שלושים", "ארבעים", "חמישים", "שישים", "שבעים", "שמונים", "תשעים"];
      const hundreds = ["", "מאה", "מאתיים", ...ones.slice(3).map((o) => `${o} מאות`)];
      const many = ["שלושת", "ארבעת", "חמשת", "ששת", "שבעת", "שמונת", "תשעת"].map((o) => `${o} אלפים`);
      const thousands = ["", "אלף", "אלפיים", ...many];
      for (let n = 1111; n < 10_000; n++) {
        const [a, b, c, d] = [...`${n}`].map(Number) as [number, number, number, number];
        if (!b || !c || !d) continue;
        const end = c === 1 ? `ו${teens[d]}` : `${tens[c]} ו${ones[d]}`;
        if (`${thousands[a]} ${hundreds[b]} ${end}` === words) return `${n}`;
      }
      return "";
    },
    { words },
  );
  await sheet(page).getByRole("textbox").fill(digits);
  await sheet(page).getByRole("button", { name: "לאשר שיתוף" }).click();
  expect(await sent()).toEqual([]);
  await sheet(page).getByRole("button", { name: "לשלוח" }).click();
  await expect.poll(async () => (await sent()).length).toBe(1);
  const [one] = await sent();
  expect(one?.size).toBeGreaterThan(50_000);
  expect(one?.text).toContain("play.google.com");
  expect(asked).toEqual([]);
  expect(await whole(page)).toEqual([]);
  // And back through it all to the square.
  for (let i = 0; i < 3; i++) await page.goBack();
  await expect(page.getByRole("region", { name: "הגדרות" })).toBeHidden();
  expect(errors).toEqual([]);
});

test("the mountain and the page for a parent show what was understood", async ({ page }) => {
  await page.addInitScript(() => {
    Object.assign(window, { brainySteps: 4 });
    const day = Math.floor(Date.now() / 86_400_000);
    const names = ["fraction-part", "fraction-add-same", "fraction-equal", "fraction-common", "apples-take"];
    const kept = names.map((id, i) => [id, { n: 2, d: day - 60 + i * 14, ...(i === 2 ? { h: true } : {}) }]);
    localStorage.setItem("brainy.keep.path", JSON.stringify(Object.fromEntries(kept)));
  });
  await page.goto("/");
  await expect(page.locator(".b-loading")).toBeHidden(slow);
  await page.getByRole("button", { name: "הגדרות" }).click();
  await stand(page);
  await page.getByRole("button", { name: "שיתוף" }).click();
  await page.getByRole("button", { name: /^ההר שלי/ }).click();
  await expect.poll(() => colours(page), slow).toBeGreaterThan(20);
  await page.waitForTimeout(600);
  await shot(page, "mountain");
  await page.goBack();
  await page.getByRole("button", { name: /^סיכום/ }).click();
  await expect.poll(() => colours(page), slow).toBeGreaterThan(20);
  expect(await whole(page)).toEqual([]);
  await shot(page, "summary");
});
