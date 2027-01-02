import { expect, type Page, test } from "@playwright/test";
import { byMap, choose, help } from "./menu";
import { showStick } from "./walk";

const slow = { timeout: 90_000 };
const shot = async (page: Page, name: string) => {
  await page.screenshot({ path: `shots/${test.info().project.name}-rain-${name}.png` });
};
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });
const says = (page: Page, title: string) => expect(page.locator(".rc-ask h2")).toHaveText(title, slow);

/** Nothing runs off the screen or lies on something else, and what is pressed is big enough for a small finger. */
async function fits(page: Page) {
  const wrong = await page.evaluate(() => {
    const out: string[] = [];
    const seen =
      "header .b-button, .rc-ask, .rc-link, .b-next, .b-help-sign, .b-stick, .b-frame .b-action, .b-tip-sign";
    const sheet = document.querySelector(".rc-sheet");
    const all = [...document.querySelectorAll(seen)]
      .filter((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
      .map((e) => [e, e.getBoundingClientRect()] as const)
      .filter(([, b]) => b.width > 0);
    const name = (e: Element) => e.className.toString() || e.tagName;
    for (const [i, [x, a]] of all.entries()) {
      if (a.left < 0 || a.right > innerWidth + 0.5 || a.top < 0 || a.bottom > innerHeight + 0.5)
        out.push(`${name(x)} is cut: ${[a.left, a.top, a.right, a.bottom].map(Math.round)}`);
      if (sheet) continue;
      for (const [y, b] of all.slice(i + 1))
        if (
          !x.contains(y) &&
          !y.contains(x) &&
          a.left < b.right - 1 &&
          b.left < a.right - 1 &&
          a.top < b.bottom - 1 &&
          b.top < a.bottom - 1
        )
          out.push(`${name(x)} on ${name(y)}`);
    }
    for (const e of document.querySelectorAll("button")) {
      const b = e.getBoundingClientRect();
      if (b.width && Math.min(b.width, b.height) < 47.9 && e.checkVisibility())
        out.push(`${e.getAttribute("aria-label") ?? e.textContent} is small`);
    }
    for (const e of document.querySelectorAll(".rc-ask, .rc-board"))
      if (e.scrollWidth > e.clientWidth + 1) out.push(`${name(e)} is too narrow for its words`);
    return out;
  });
  expect(wrong).toEqual([]);
}

/** The three circles, from the sea to the mountain. In a tall picture they stand closer (packages/world/src/rain/place.ts). */
async function walk(page: Page, to: "sea" | "middle" | "mountain", name: string) {
  const { width, height } = page.viewportSize() as { width: number; height: number };
  const x = { sea: -1, middle: 0, mountain: 1 }[to] * (width < height ? 1.12 : 2.1);
  await steer(page, x, 0);
  await expect(button(page, name)).toBeVisible(slow);
}
/** With the stick to a spot, as one does who sees where the feet go: big strides from afar, and small ones close by. */
async function steer(page: Page, x: number, z: number) {
  // A computer gets the stick too, because keys go only straight.
  await showStick(page);
  const box = await page.locator(".b-stick").boundingBox();
  if (!box) throw new Error("there is no stick");
  const [cx, cy] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await expect(async () => {
    for (let i = 0; i < 300; i++) {
      const at = await page.evaluate(
        ([x, z]) => {
          type Place = HTMLCanvasElement & { where?(): { x: number; z: number; ahead: number } };
          const at = [...document.querySelectorAll<Place>("canvas")].find((c) => c.where)?.where?.();
          const far = at ? Math.hypot(x - at.x, z - at.z) : 0;
          Object.assign(window, { brainySteps: far > 6 ? 6 : far > 3 ? 3 : 1 });
          return at;
        },
        [x, z] as const,
      );
      if (!at) throw new Error("nobody walks here");
      if (Math.hypot(x - at.x, z - at.z) < 0.3) return;
      const a = at.ahead - Math.atan2(x - at.x, z - at.z);
      await page.mouse.move(cx + Math.sin(a) * 18, cy - Math.cos(a) * 18);
      await page.evaluate(() => new Promise(requestAnimationFrame));
    }
    throw new Error("the way there is too long");
  }).toPass(slow);
  await page.mouse.up();
  await page.evaluate(() => Object.assign(window, { brainySteps: 4 }));
}
/** Presses it once nothing else is being shown. */
async function act(page: Page, name: string) {
  const it = button(page, name);
  await expect(it).toHaveAttribute("aria-disabled", "false", slow);
  await it.click();
}

test.describe("in the bay of the rain cycle", () => {
  test.setTimeout(600_000);
  test.use({ actionTimeout: 90_000 });
  // CI draws without a graphics chip, so it is drawn light.
  test.beforeEach(({ page }) =>
    page.addInitScript(() => {
      localStorage.setItem("brainy.street.detail", "0");
      Object.assign(window, { brainySteps: 4 });
    }),
  );

  test("a wrong order shows why, the right one brings rain, and both questions", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/#/game/rain-cycle");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await says(page, "להביא גשם לשדה");
    await fits(page);
    await shot(page, "1-dry");
    // The one in the middle is straight ahead, and there is too little water in the air for it.
    await walk(page, "middle", "להרים את האוויר");
    await act(page, "להרים את האוויר");
    await expect(page.getByText(/אין באוויר מספיק אדים/)).toBeVisible(slow);
    await walk(page, "sea", "לחמם את הים");
    await act(page, "לחמם את הים");
    await page.waitForTimeout(2500);
    await fits(page);
    await shot(page, "2-heat");
    // Nobody has to wait: one walks on while it is shown.
    await walk(page, "middle", "להרים את האוויר");
    await act(page, "להרים את האוויר");
    await expect(page.getByText(/נעשו ענן/)).toBeVisible(slow);
    await walk(page, "mountain", "לשלוח רוח");
    // What there is now stays in sight on the way to the next step.
    await expect(page.getByText(/עכשיו הוא מעל הים/)).toBeVisible();
    await page.waitForTimeout(1500);
    await shot(page, "3-cloud");
    await act(page, "לשלוח רוח");
    await page.waitForTimeout(6500);
    await shot(page, "4-rain");
    await says(page, "ירד גשם לשדה");
    await page.waitForTimeout(3000);
    await fits(page);
    await shot(page, "5-green");
    await button(page, "הלאה").click();

    await says(page, "הענן מעל הים.");
    await expect(button(page, "רוח")).toHaveAttribute("aria-disabled", "false", slow);
    await page.waitForTimeout(2500);
    await fits(page);
    await shot(page, "6-question");
    await walk(page, "middle", "קור");
    await act(page, "קור");
    await says(page, "לא הפעם");
    await fits(page);
    await shot(page, "7-sea");
    await walk(page, "mountain", "רוח");
    await act(page, "רוח");
    await says(page, "הרוח הביאה את הגשם");
    await button(page, "הלאה").click();

    await says(page, "הטיפה נפלה בשדה.");
    await expect(button(page, "לצמח")).toHaveAttribute("aria-disabled", "false", slow);
    await fits(page);
    await shot(page, "8-drop");
    await act(page, "לצמח");
    await walk(page, "middle", "לאדמה");
    await act(page, "לאדמה");
    await walk(page, "sea", "לנחל");
    await act(page, "לנחל");
    await says(page, "מצאתם את כל הדרכים");
    await fits(page);
    await shot(page, "9-ways");
    // Only a sign. Whoever presses it reads a little, and may stay.
    await button(page, /^קשור לנושא אחר/).click();
    await fits(page);
    await shot(page, "10-taste");
    await button(page, "להישאר כאן").click();
    expect(errors).toEqual([]);
  });

  test("nobody is stuck: the map, the help and the way out work also while it rains", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/#/game/rain-cycle");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await button(page, "הגדרות").click();
    await choose(page, "לימוד", "מה חסר?");
    await says(page, "הענן מעל הים.");
    await walk(page, "mountain", "רוח");
    await act(page, "רוח");
    await button(page, "מפה").click();
    const map = page.getByRole("dialog", { name: "מפה" });
    await expect(map).toBeVisible();
    await shot(page, "map");
    await page.goBack();
    await expect(map).toBeHidden();
    await help(page, "איך נוצר גשם?");
    const guide = page.getByRole("region", { name: "איך נוצר גשם?" });
    await button(page, "הבא").click();
    await page.waitForTimeout(600);
    await fits(page);
    await shot(page, "guide");
    await page.goBack();
    await expect(guide).toBeHidden();
    // Whoever leaves now finds the next round the next time.
    await says(page, "הרוח הביאה את הגשם");
    await page.reload();
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await says(page, "הטיפה נפלה בשדה.");
    expect(errors).toEqual([]);
  });

  test("whoever presses the moment another question comes sees it to its end", async ({ page }) => {
    await page.goto("/#/game/rain-cycle");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    const { width, height } = page.viewportSize() as { width: number; height: number };
    await steer(page, width < height ? 1.12 : 2.1, 0);
    await button(page, "הגדרות").click();
    // As whoever presses twice: the wind is called while the field still dries.
    await choose(page, "לימוד");
    const pressed = await page.evaluate(async () => {
      const press = (name: string) => {
        const all = [...document.querySelectorAll<HTMLElement>("button")];
        const one = all.find((b) => (b.getAttribute("aria-label") ?? b.textContent)?.trim().startsWith(name));
        one?.click();
        return !!one;
      };
      let twice = press("מה חסר?") ? 0 : 99;
      do await new Promise(requestAnimationFrame);
      while (!press("רוח") && ++twice < 20);
      return twice < 20;
    });
    expect(pressed).toBe(true);
    await says(page, "הרוח הביאה את הגשם");
  });

  test("one comes from the street of the countries, on foot or by the map, and gets back to it", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/#/place/countries");
    await expect(page.getByRole("heading", { name: "רחוב הארצות", exact: true })).toBeVisible(slow);
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    if (test.info().project.name === "galaxy-a16-sideways") {
      await steer(page, -1, 0);
      await steer(page, -3.9, -2);
    } else {
      // By the map the player runs there alone.
      await button(page, "מפה").click();
      const map = page.getByRole("dialog", { name: "מפה" });
      await expect(map).toBeVisible();
      await page.waitForTimeout(1500);
      await shot(page, "11-on-the-map");
      await map.getByRole("button", { name: /^מעגל הגשם/ }).click();
    }
    const enter = button(page, "להיכנס אל מעגל הגשם");
    await expect(enter).toBeVisible({ timeout: 200_000 });
    await shot(page, "12-gate");
    // Whoever runs there by the map goes in alone, and on foot one presses.
    if (test.info().project.name === "galaxy-a16-sideways") await enter.click();
    await expect(page).toHaveURL(/#\/game\/rain-cycle$/, { timeout: 300_000 });
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await says(page, "להביא גשם לשדה");
    await expect(page.locator("canvas")).toHaveCount(1, slow);
    await page.waitForTimeout(2000);
    await fits(page);
    await shot(page, "13-came-in");
    await byMap(page, "רחוב הארצות");
    await expect(page).toHaveURL(/#\/place\/countries$/, slow);
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    // One steps out of the same gate, a few steps before it, and not where the street begins.
    const at = await page.evaluate(() => {
      type Place = HTMLCanvasElement & { where?(): { x: number; z: number } };
      return [...document.querySelectorAll<Place>("canvas")].find((c) => c.where)?.where?.();
    });
    expect(Math.hypot((at?.x ?? 99) + 4.5, (at?.z ?? 99) + 3.4)).toBeLessThan(5.2);
    await shot(page, "14-back");
    expect(errors).toEqual([]);
  });

  test("whoever asked for less motion sees the same steps without it", async ({ page }) => {
    test.skip(test.info().project.name !== "galaxy-a16", "one size is enough");
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/#/game/rain-cycle");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await walk(page, "sea", "לחמם את הים");
    await act(page, "לחמם את הים");
    await expect(page.getByText(/יש אדי מים באוויר/)).toBeVisible(slow);
    await page.waitForTimeout(1500);
    await shot(page, "15-calm-heat");
    await walk(page, "middle", "להרים את האוויר");
    await act(page, "להרים את האוויר");
    await expect(page.getByText(/נעשו ענן/)).toBeVisible(slow);
    await walk(page, "mountain", "לשלוח רוח");
    await shot(page, "16-calm-cloud");
    await act(page, "לשלוח רוח");
    await page.waitForTimeout(2500);
    await shot(page, "17-calm-rain");
    await says(page, "ירד גשם לשדה");
    await page.waitForTimeout(2000);
    await shot(page, "18-calm-green");
    expect(errors).toEqual([]);
  });
});
