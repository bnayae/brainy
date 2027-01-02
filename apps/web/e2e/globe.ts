import { expect, type Page } from "@playwright/test";
import { slow } from "./walk";

// How one finds a country on the globe in the tests: as a player does, because the help only says how to look for it.
type Spot = { x: number; y: number };
type Place = HTMLCanvasElement & { land?(lon: number, lat: number): Spot };
/** Somewhere well inside each country that the globe asks for. */
const places: Readonly<Record<string, readonly [lon: number, lat: number]>> = {
  ברזיל: [-53, -10],
  יפן: [138.3, 36.3],
  מצרים: [29.5, 26.5],
  טנזניה: [35, -6.3],
  פרו: [-75, -9.5],
  איסלנד: [-18.6, 65],
  יוון: [22, 39.4],
  נורווגיה: [9, 61.5],
  ישראל: [34.95, 31],
  קנדה: [-102, 58],
  מקסיקו: [-102, 24],
  הולנד: [5.7, 52.3],
  "ארצות הברית": [-99, 39.5],
  מדגסקר: [46.7, -19.5],
};
const land = (page: Page, at: readonly [number, number]) =>
  page.evaluate(([lon, lat]) => {
    const to = [...document.querySelectorAll<Place>("canvas")].find((c) => c.land)?.land?.(lon, lat);
    if (!to) throw new Error("there is no globe");
    return { x: to.x, y: to.y };
  }, at);
const far = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.y - b.y);
/** Waits until the globe stands still. */
async function rests(page: Page, at: readonly [number, number]) {
  let was = await land(page, at);
  await expect
    .poll(async () => {
      await page.waitForTimeout(700);
      const now = await land(page, at);
      const off = far(was, now);
      was = now;
      return off;
    }, slow)
    .toBeLessThan(0.3);
}
/** Where the mark is, which the button chooses. */
async function mark(page: Page): Promise<Spot> {
  const box = await page.locator(".tw-dial-mark").boundingBox();
  if (!box) throw new Error("there is no mark");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}
/** Draws the land under the mark. */
async function draws(page: Page, at: readonly [number, number]) {
  for (let i = 0; i < 4; i++) {
    await rests(page, at);
    const [from, to] = [await land(page, at), await mark(page)];
    if (far(from, to) < 4) return;
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    for (let k = 1; k <= 8; k++)
      await page.mouse.move(from.x + ((to.x - from.x) * k) / 8, from.y + ((to.y - from.y) * k) / 8);
    // It doesn't go on by itself once it stands still under the finger.
    await page.waitForTimeout(400);
    await page.mouse.up();
  }
}
/** What its buttons are called, in Hebrew and in English. */
const SAYS = {
  he: { help: "עזרה", hint: "רמז קטן", nearer: "להתקרב" },
  en: { help: "Help", hint: "A small hint", nearer: "Zoom in" },
};
/** The first hint turns the globe to that side of the world. From there one draws the country to the mark and comes nearer. */
export async function looksFor(page: Page, name: string, language: keyof typeof SAYS = "he") {
  const says = SAYS[language];
  const at = places[name];
  if (!at) throw new Error(`where is ${name}?`);
  const button = (of: string) => page.getByRole("button", { name: of, exact: true });
  await button(says.help).click();
  await button(says.hint).click();
  await draws(page, at);
  const nearer = button(says.nearer);
  for (let i = 0; i < 3 && (await nearer.getAttribute("aria-disabled")) !== "true"; i++) await nearer.click();
  await draws(page, at);
}
/** The country that is asked for now. */
export const askedFor = async (page: Page) =>
  /איפה (.+?)\?/.exec((await page.locator(".tw-told").textContent()) ?? "")?.[1] ?? "";
