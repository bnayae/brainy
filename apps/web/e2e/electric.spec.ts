import { expect, type Page, test } from "@playwright/test";
import { look, probe, settled } from "./probe";
import { walk } from "./walk";

// The street waits for an owner (apps/web/src/games.ts), so nothing leads to it yet but its address.
const slow = { timeout: 120_000 };
// With no graphics chip a full picture takes most of a second, so it is a small one.
test.use({ deviceScaleFactor: 0.5 });
const says = (page: Page, title: string) => expect(page.locator(".es-ask h2")).toHaveText(title, slow);
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

const FIRST = "בונים מעגל שמדליק את הפנס הראשון";
/** budgets.json: what a picture of a game may take, and the memory of the graphics chip. */
const cheap = (c: Awaited<ReturnType<typeof look>>) => {
  expect.soft(c.calls).toBeLessThanOrEqual(110);
  expect.soft(c.triangles).toBeLessThanOrEqual(110_000);
  expect.soft(c.textures + c.shapes).toBeLessThanOrEqual(260);
};

test("one closes the first circuit by hand, and then one that was made just now, and the same lamp shines again", async ({
  page,
}) => {
  test.setTimeout(500_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const shot = (name: string) =>
    page.screenshot({ path: `shots/${test.info().project.name}-electric-${name}.png` });
  await probe(page);
  await page.goto("/#/game/electric-street");
  await expect(page.locator(".b-loading")).toBeHidden(slow);
  await settled(page);
  await says(page, FIRST);
  await shot("dark");
  cheap(await look(page));
  await walk(page, [-4.95, -2.75]);
  await expect(button(page, "לסגור את המפסק")).toBeVisible(slow);
  await button(page, "לסגור את המפסק").click();
  await says(page, "הפנס הראשון מאיר");
  await page.waitForTimeout(3000);
  await shot("first");
  cheap(await look(page));
  // Never stuck: one may open it again, and close it.
  await button(page, "לפתוח את המפסק").click();
  await says(page, FIRST);
  await button(page, "לסגור את המפסק").click();
  await says(page, "הפנס הראשון מאיר");

  // What is new is shown one by one, and then a circuit waits with its circles on the pavement.
  await button(page, "למעגל הבא").click();
  const known = button(page, "הבנתי");
  for (let i = 0; i < 9 && (await known.count()); i++) await known.click();
  const circles = page.locator(".es-heard button");
  await expect(circles.first()).toBeAttached(slow);
  await page.waitForTimeout(3000);
  await shot("asks");
  cheap(await look(page));
  for (let i = 0; i < (await circles.count()); i++) {
    const name = (await circles.nth(i).textContent())?.replace("ללכת אל: ", "") ?? "";
    await circles.nth(i).evaluate((b: HTMLElement) => b.click());
    await button(page, `לבחור: ${name}`).click(slow);
    // The right one takes the circles away, and when its lamp shines it is said.
    await page.waitForTimeout(600);
    if (!(await circles.count())) break;
  }
  await says(page, "הפנס מאיר, ועוד פרפר לילה הגיע");
  await page.waitForTimeout(6000);
  await shot("second");
  cheap(await look(page));
  await expect(button(page, "למעגל הבא")).toBeVisible();
  expect(errors).toEqual([]);
});

// Each stage, for whoever comes to it: what is made is read first, and then one circuit of it lights something of its own.
const KINDS = {
  loop: ["path", "material", "switches"],
  source: ["way", "turn"],
  same: ["other", "broken"],
  volts: ["sum", "fits", "bright"],
  ohms: ["wire", "change"],
  ways: ["out", "strong", "join"],
  law: ["third", "guard"],
  power: ["adds", "rate", "more", "energy"],
  fuse: ["bypass", "size", "place"],
};
const LIGHTS: Readonly<Record<string, string>> = {
  source: "עוד אור בחנויות",
  volts: "עוד בית עם אור בחלונות",
  ohms: "האור בבית הקפה התחזק עוד קצת",
  ways: "עוד חלק משרשרת האורות מאיר",
  law: "עוד נורה מאירה מאחורי הלוח של השעון",
  power: "עוד פנס ברחוב, והראשון מאיר בדיוק כמו קודם",
  fuse: "עוד חלק מהשלט של הגשר מאיר",
};
for (const [stage, light] of Object.entries(LIGHTS))
  test(`a circuit of the stage "${stage}" lights something of its own`, async ({ page }) => {
    test.setTimeout(500_000);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const before = Object.entries(KINDS).slice(0, Object.keys(KINDS).indexOf(stage));
    await page.addInitScript(
      (kept) => localStorage.setItem("brainy.keep.electric-street", kept),
      JSON.stringify(
        Object.fromEntries(
          before.map(([id, knows]) => [id, { solved: 8, rung: { level: 2, run: 0, knows, fast: true } }]),
        ),
      ),
    );
    await probe(page);
    await page.goto("/#/game/electric-street");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await settled(page);
    await button(page, "מתחילים").click(slow);
    const known = button(page, "הבנתי");
    for (let i = 0; i < 24 && (await known.count()); i++) await known.click();
    const circles = page.locator(".es-heard button");
    await expect(circles.first()).toBeAttached(slow);
    for (let i = 0; i < (await circles.count()); i++) {
      const name = (await circles.nth(i).textContent())?.replace("ללכת אל: ", "") ?? "";
      await circles.nth(i).evaluate((b: HTMLElement) => b.click());
      await button(page, `לבחור: ${name}`).click(slow);
      await page.waitForTimeout(600);
      if (!(await circles.count())) break;
    }
    await says(page, light);
    await page.waitForTimeout(4000);
    await page.screenshot({ path: `shots/${test.info().project.name}-electric-${stage}.png` });
    cheap(await look(page));
    expect(errors).toEqual([]);
  });
