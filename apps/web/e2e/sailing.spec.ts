import { expect, type Page, test } from "@playwright/test";
import { choose, help } from "./menu";

const slow = { timeout: 90_000 };
const shot = (page: Page, name: string) =>
  page.screenshot({ path: `shots/${test.info().project.name}-sailing-${name}.png` });
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });
const says = (page: Page, title: string | RegExp) =>
  expect(page.locator(".ws-ask h2")).toHaveText(title, { timeout: 180_000 });
/** What the sea tells a test (packages/world/src/sea/sailing.ts). */
type Shown = HTMLCanvasElement & {
  boat(): { x: number; z: number; turn: number; speed: number };
  spot(x: number, z: number): { x: number; y: number } | null;
};
const boat = (page: Page) =>
  page.evaluate(
    () => document.querySelector<Shown>(".ws-canvas")?.boat() ?? { x: 0, z: 0, turn: 0, speed: 0 },
  );

/** Nothing runs off the screen or lies on something else, and what is pressed is big enough for a small finger. */
async function fits(page: Page) {
  const wrong = await page.evaluate(() => {
    const out: string[] = [];
    const seen =
      "header .b-button, .ws-ask, .ws-points > div, .ws-choices > button, .ws-answers > button, .b-way-sign, .ws-rope, .ws-helm, .ws-badge, .b-next, .b-frame .b-action";
    const sheet = document.querySelector(".ws-sheet");
    const all = [...document.querySelectorAll(seen)]
      .filter((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
      .map((e) => [e, e.getBoundingClientRect()] as const)
      .filter(([, b]) => b.width > 0);
    const name = (e: Element) => e.className.toString() || e.textContent || e.tagName;
    for (const [i, [x, a]] of all.entries()) {
      if (a.left < 0 || a.right > innerWidth + 0.5 || a.top < 0 || a.bottom > innerHeight + 0.5)
        out.push(`${name(x)} is cut: ${[a.left, a.top, a.right, a.bottom].map(Math.round)}`);
      if (sheet) continue;
      for (const [y, b] of all.slice(i + 1))
        if (
          a.left < b.right - 1 &&
          b.left < a.right - 1 &&
          a.top < b.bottom - 1 &&
          b.top < a.bottom - 1 &&
          !x.contains(y) &&
          !y.contains(x)
        )
          out.push(`${name(x)} on ${name(y)}`);
    }
    for (const e of document.querySelectorAll("button")) {
      const b = e.getBoundingClientRect();
      if (b.width && Math.min(b.width, b.height) < 47.9 && e.checkVisibility())
        out.push(`${e.getAttribute("aria-label") ?? e.textContent} is small`);
    }
    return out;
  });
  expect(wrong).toEqual([]);
}
const open = async (page: Page) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/#/game/wind-sailing");
  await expect(page.locator(".b-loading")).toBeHidden(slow);
  await expect
    .poll(() => page.evaluate(() => "boat" in (document.querySelector(".ws-canvas") ?? {})), slow)
    .toBe(true);
  return errors;
};
/** A finger goes around a rope: from the knob, so many degrees as the hands of a clock go. */
async function turn(page: Page, name: RegExp, by: number) {
  const rope = page.getByRole("slider", { name });
  const box = await rope.boundingBox();
  const [x, y] = [(box?.x ?? 0) + (box?.width ?? 0) / 2, (box?.y ?? 0) + (box?.height ?? 0) / 2];
  const from = -135 + (Number(await rope.getAttribute("aria-valuenow")) / 100) * 270;
  const at = (deg: number) =>
    [x + Math.sin((deg * Math.PI) / 180) * 50, y - Math.cos((deg * Math.PI) / 180) * 50] as const;
  await page.mouse.move(...at(from));
  await page.mouse.down();
  for (let i = 1; i <= 6; i++) await page.mouse.move(...at(from + (by * i) / 6));
  await page.mouse.up();
}

test.describe("sailing by the wind", () => {
  test.setTimeout(900_000);
  test.use({ actionTimeout: 90_000 });
  // CI draws without a graphics chip, so it is drawn light.
  test.beforeEach(({ page }) =>
    page.addInitScript(() => {
      localStorage.setItem("brainy.street.detail", "0");
      Object.assign(window, { brainySteps: 3 });
    }),
  );

  test("a guess is tried by the boat, and then both hands hold the ropes", async ({ page }) => {
    const errors = await open(page);
    await says(page, "הרוח מאחור");
    await page.waitForTimeout(1500);
    await fits(page);
    await shot(page, "1-guess");
    await button(page, "פתוחים").click();
    await expect(page.locator(".ws-ask h2")).toHaveText(/^הגענו \d+ מטר$/, { timeout: 120_000 });
    await fits(page);
    await shot(page, "2-came");
    await button(page, "להפליג לבד").click();
    const jib = page.getByRole("slider", { name: /^יד שמאל/ });
    await expect(jib).toBeVisible(slow);
    await turn(page, /^יד שמאל/, -125);
    await turn(page, /^יד ימין/, -125);
    await expect(jib).toHaveAttribute("aria-valuenow", /^[0-9]$/);
    await page.waitForTimeout(2500);
    await fits(page);
    // What points at a target outside of the picture never lies over the points, whichever way it points.
    const over = await page.evaluate(() => {
      const el = document.querySelector<HTMLElement>(".ws-edge");
      if (!el) return ["no mark"];
      const was = [el.hidden, el.getAttribute("data-to")] as const;
      el.hidden = false;
      const hit: string[] = [];
      for (const to of ["left", "right"]) {
        el.setAttribute("data-to", to);
        const a = el.getBoundingClientRect();
        for (const b of document.querySelectorAll(".ws-points > div > *, .ws-rope, .ws-helm")) {
          const r = b.getBoundingClientRect();
          if (a.left < r.right && r.left < a.right && a.top < r.bottom && r.top < a.bottom)
            hit.push(`${to} over ${b.textContent || b.className}`);
        }
      }
      el.hidden = was[0];
      if (was[1]) el.setAttribute("data-to", was[1]);
      else el.removeAttribute("data-to");
      return hit;
    });
    expect(over).toEqual([]);
    await shot(page, "3-hands");
    expect((await boat(page)).z).toBeLessThan(-0.5);
    await button(page, "מפרש").click();
    await expect(page.getByText(/כמו כף יד פרושה/)).toBeVisible();
    await page.waitForTimeout(2500);
    await fits(page);
    await shot(page, "4-point");
    await button(page, "ממשיכים").click();
    await button(page, "הגה אוטומטי").click();
    await says(page, /^הגענו, והרוח/);
    await fits(page);
    await shot(page, "5-there");
    await button(page, "הלאה").click();
    await says(page, "הרוח מהצד");
    expect(errors).toEqual([]);
  });

  test("what pushes is seen from above, and against the wind one plans where to turn", async ({ page }) => {
    const errors = await open(page);
    await button(page, "הגדרות").click();
    await choose(page, "לימוד", "קרוב לרוח");
    await says(page, "קרוב לרוח");
    await button(page, "חרב").click();
    await expect(page.getByText(/המים מבטלים/)).toBeVisible();
    await page.waitForTimeout(3000);
    await fits(page);
    await shot(page, "6-keel");
    await button(page, "ממשיכים").click();
    await button(page, "הגדרות").click();
    await choose(page, "לימוד", "פנייה אחת");
    await says(page, "פנייה אחת");
    await button(page, "ימינה").click();
    await expect(button(page, "לתכנן את הדרך")).toBeVisible({ timeout: 120_000 });
    await button(page, "לתכנן את הדרך").click();
    await page.waitForTimeout(3500);
    const tap = async (x: number, z: number) => {
      const at = await page.evaluate(
        ([x, z]) => document.querySelector<Shown>(".ws-canvas")?.spot(x as number, z as number),
        [x, z],
      );
      await page.mouse.click(at?.x ?? 0, at?.y ?? 0);
      await page.waitForTimeout(700);
    };
    await tap(8, -16);
    await expect(button(page, "להפליג לבד")).toHaveAttribute("aria-disabled", "true");
    await shot(page, "7-too-close");
    await tap(18, -16);
    await expect(button(page, "להפליג לבד")).not.toHaveAttribute("aria-disabled", "true");
    await fits(page);
    await shot(page, "8-plan");
    await button(page, "להפליג לבד").click();
    await button(page, "הגה אוטומטי").click();
    await page.waitForTimeout(4000);
    await fits(page);
    await shot(page, "9-zigzag");
    await says(page, /^הגענו למקום/);
    expect(errors).toEqual([]);
  });

  test("a point asks first, and the balloon leads to the street of physics and back", async ({ page }) => {
    const errors = await open(page);
    await button(page, "הגדרות").click();
    await choose(page, "לימוד", "הרוח מהצד");
    await says(page, "הרוח מהצד");
    await button(page, "דחיפה").click();
    await page.waitForTimeout(3000);
    await fits(page);
    await shot(page, "11-asks");
    await button(page, "אחורה").click();
    await expect(button(page, "ממשיכים")).toHaveCount(0);
    await button(page, "קדימה").click();
    await expect(page.getByText(/החוק השלישי של ניוטון/)).toBeVisible();
    await page.waitForTimeout(2000);
    await fits(page);
    await shot(page, "12-pushes");
    await button(page, "ממשיכים").click();
    await page.waitForTimeout(3000);
    await fits(page);
    await shot(page, "13-balloon");
    await button(page, "שמאלה").click();
    const way = page.getByRole("button", { name: /^אל רחוב הפיזיקה/ });
    await expect(way).toBeVisible(slow);
    await page.waitForTimeout(6000);
    await fits(page);
    await shot(page, "14-way");
    await way.click();
    await expect(page).toHaveURL(/place\/physics|physics-street/, slow);
    // It opens beside the cart with the balloon, where the same law waits.
    await expect(page.locator(".ps-ask h2")).toHaveText("מהסירה אל העגלה", slow);
    await page.waitForTimeout(3000);
    await shot(page, "15-cart");
    await page.goBack();
    await expect(page.getByText(/בדיוק כמו המפרש והרוח/)).toBeVisible(slow);
    expect(errors).toEqual([]);
  });

  test("what one sails alone brings a badge, and it is in the bag from then on", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("brainy.kept.wind-sailing", '{"round":"beside","own":["behind"]}');
    });
    const errors = await open(page);
    await says(page, "הרוח מהצד");
    await button(page, "חצי").click();
    await button(page, "להפליג לבד").click({ timeout: 120_000 });
    for (const name of [/^יד שמאל/, /^יד ימין/]) {
      await page.getByRole("slider", { name }).focus();
      await page.keyboard.press("ArrowUp");
    }
    await says(page, "ככה שטים הכי מהר");
    const badge = button(page, "התג שלך: שוליית הרוח");
    await expect(badge).toBeVisible();
    await page.waitForTimeout(1500);
    await fits(page);
    await shot(page, "15-badge");
    await badge.click();
    await expect(page.getByText(/להפליג לבד, עם הרוח ומצידה/)).toBeVisible(slow);
    await page.waitForTimeout(1000);
    await shot(page, "16-what-for");
    await page.goBack();
    await expect(page.getByText(/התג הבא, ארגונאוט/)).toBeVisible();
    await shot(page, "17-bag");
    await button(page, "לסגור").click();
    await says(page, "ככה שטים הכי מהר");
    expect(errors).toEqual([]);
  });

  test("with less motion one guesses, sees and sails the same", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const errors = await open(page);
    await button(page, "פתוחים").click();
    await expect(page.locator(".ws-ask h2")).toHaveText(/^הגענו \d+ מטר$/, { timeout: 120_000 });
    await button(page, "להפליג לבד").click();
    await button(page, "הגה אוטומטי").click();
    await says(page, /^הגענו, והרוח/);
    await fits(page);
    await shot(page, "18-calm");
    expect(errors).toEqual([]);
  });

  test("help, the map and the way out are there while one sails", async ({ page }) => {
    const errors = await open(page);
    await help(page, "איך שטים עם הרוח?");
    await page.waitForTimeout(600);
    await fits(page);
    await shot(page, "10-guide");
    await page.goBack();
    await button(page, "חצי").click();
    await button(page, "להפליג לבד").click({ timeout: 120_000 });
    await button(page, "מפה").click();
    await expect(page.getByRole("dialog", { name: "מפה" })).toBeVisible();
    await page.goBack();
    await expect(page.getByRole("slider", { name: /^יד שמאל/ })).toBeVisible(slow);
    expect(errors).toEqual([]);
  });
});
