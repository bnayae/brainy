import { expect, type Page, test } from "@playwright/test";
import { choose, help } from "./menu";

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
  // A computer gets the stick too, because keys go only straight.
  await page.addStyleTag({ content: ".b-stick { display: grid !important; }" });
  const box = await page.locator(".b-stick").boundingBox();
  if (!box) throw new Error("there is no stick");
  const [cx, cy] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await expect(async () => {
    for (let i = 0; i < 300; i++) {
      const at = await page.evaluate(() => {
        type Place = HTMLCanvasElement & { where?(): { x: number; z: number; ahead: number } };
        Object.assign(window, { brainySteps: 1 });
        return [...document.querySelectorAll<Place>("canvas")].find((c) => c.where)?.where?.();
      });
      if (!at) throw new Error("nobody walks here");
      if (Math.hypot(x - at.x, at.z) < 0.3) return;
      const a = at.ahead - Math.atan2(x - at.x, -at.z);
      await page.mouse.move(cx + Math.sin(a) * 18, cy - Math.cos(a) * 18);
      await page.evaluate(() => new Promise(requestAnimationFrame));
    }
    throw new Error("the way there is too long");
  }).toPass(slow);
  await page.mouse.up();
  await page.evaluate(() => Object.assign(window, { brainySteps: 4 }));
  await expect(button(page, name)).toBeVisible(slow);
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
      localStorage.setItem("brainy.street.level", "0");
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
});
