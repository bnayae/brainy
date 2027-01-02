import { expect, type Locator, type Page, test } from "@playwright/test";
import { choose as pick } from "./menu";

// What is the same wherever areas are learned: the watch, the circles, the action, and that nothing lies on something else.
export const slow = { timeout: 90_000 };
export const shot = (page: Page, name: string) =>
  page.screenshot({ path: `shots/${test.info().project.name}-${name}.png` });
export const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });

/** Nothing runs off the screen or lies on something else, and what is pressed is big enough for a small finger. */
export async function fits(page: Page) {
  const size = page.viewportSize() as { width: number; height: number };
  // After another ground comes, the camera is still on its way for a moment, and what stands in the world with it.
  // A button may leave while they are gone over. Then they are gone over again, and nobody waits for it to come back.
  const soon = { timeout: 2000 };
  await expect(async () => {
    for (const b of await page.getByRole("button").all()) {
      const box = await b.boundingBox(soon);
      if (!box) continue;
      const name = (await b.getAttribute("aria-label", soon)) ?? (await b.innerText(soon));
      expect(Math.min(box.width, box.height), name).toBeGreaterThanOrEqual(47.9);
      expect(box.x, name).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width, name).toBeLessThanOrEqual(size.width);
    }
  }).toPass(slow);
  const over = await page.evaluate(() => {
    if (document.querySelector("[data-menu]")) return [];
    const seen = [
      ".ga-ask",
      ".ga-why > .b-panel",
      ".ga-reasons",
      ".ga-ask ~ .ga-next",
      ".b-next",
      ".b-tip[data-open] .b-tip-say",
      ".b-tip-sign",
      ".b-progress",
      ".b-help-sign",
      ".b-settings",
      ".b-stick",
      ".b-amount",
      ".b-action",
      "header > .b-button",
    ].flatMap((name) => {
      const e = document.querySelector(name);
      const b = e?.getBoundingClientRect();
      return e && b?.width && e.checkVisibility({ opacityProperty: true, visibilityProperty: true })
        ? [{ name, b }]
        : [];
    });
    return seen.flatMap((x, i) =>
      seen
        .slice(i + 1)
        .filter(
          ({ b }) =>
            x.b.left < b.right - 1 &&
            b.left < x.b.right - 1 &&
            x.b.top < b.bottom - 1 &&
            b.top < x.b.bottom - 1,
        )
        .map((y) => `${x.name} on ${y.name}`),
    );
  });
  expect(over).toEqual([]);
  // The ground is what everything is about, so nothing that is told lies over it. The camera may still be on its way.
  await expect.poll(() => page.evaluate(onGround), slow).toEqual([]);
}
/** What is written over the ground of the game. In a show the camera is somewhere else. */
function onGround() {
  const play = document.querySelector<HTMLElement>('.ga-play:not([data-told="right"])');
  const [left, top, right, bottom] = (play?.dataset.ground ?? "").split(" ").map(Number);
  if (!play || bottom === undefined || document.querySelector("[data-menu]")) return [];
  const all = play.getBoundingClientRect();
  return [".ga-tell", ".ga-why > .b-panel", ".ga-reasons"].filter((name) => {
    const e = play.querySelector(name);
    const b = e?.getBoundingClientRect();
    if (!e || !b?.width || !e.checkVisibility({ visibilityProperty: true })) return false;
    const [x, y] = [all.left, all.top];
    return (
      b.left < x + (right as number) &&
      b.right > x + (left as number) &&
      b.top < y + bottom - 2 &&
      b.bottom > y + (top as number) + 2
    );
  });
}

/** On a phone the stick is all free: nothing lies over it or touches it, so the thumb can't press something else. */
export async function thumb(page: Page) {
  if (test.info().project.name === "desktop") return;
  const under = await page.locator(".b-stick").evaluate((stick) => {
    const { x, y, width, height } = stick.getBoundingClientRect();
    const covered = [[0, 0]]
      .concat(Array.from({ length: 16 }, (_, i) => [Math.cos(i * 0.3927), Math.sin(i * 0.3927)]))
      .map(([a = 0, b = 0]) =>
        document.elementFromPoint(x + width * (0.5 + a * 0.48), y + height * (0.5 + b * 0.48)),
      )
      .filter((e) => !stick.contains(e));
    return { width, covered: covered.map((e) => e?.className) };
  });
  expect(under).toEqual({ width: 124, covered: [] });
}

/** The ways to calculate: circles on the ground, and cards on paper. */
export const ways = (page: Page) => page.locator(".ga-spot:has(bdi), .ga-reason");
export const wayOf = (page: Page, math: RegExp) =>
  ways(page)
    .filter({ has: page.locator("bdi", { hasText: math }) })
    .first();
/** Goes to this way, and chooses it there. */
export async function take(page: Page, way: Locator) {
  await way.click();
  if (await page.locator(".ga-paper").count()) return;
  await expect(way).toHaveAttribute("aria-pressed", "true", slow);
  await expect(action(page)).toHaveAttribute("aria-label", "לבחור בדרך הזאת");
  await act(page);
}

const watch = async (page: Page) =>
  Number((await page.locator(".ga-play > .ga-heard").innerText()).match(/\d+/)?.[0] ?? 0);
export const action = (page: Page) => page.locator(".b-action");
export async function act(page: Page) {
  await expect(action(page)).toHaveAttribute("aria-disabled", "false", slow);
  await action(page).click();
}
/** Sets the watch: with the thumb on the control of a phone, and with the keys of a computer. */
async function set(page: Page, n: number) {
  const phone = test.info().project.name !== "desktop";
  const box = phone ? await page.locator(".b-amount").boundingBox() : null;
  for (let i = 0; i < 60; i++) {
    const by = n - (await watch(page));
    if (!by) return;
    const big = Math.abs(by) >= 10;
    if (!box) {
      await page.keyboard.press(
        big ? (by > 0 ? "ArrowUp" : "ArrowDown") : by > 0 ? "ArrowRight" : "ArrowLeft",
      );
      continue;
    }
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + (big ? 0 : Math.sign(by) * 50), y - (big ? Math.sign(by) * 50 : 0));
    await page.mouse.up();
  }
  throw new Error(`the watch isn't at ${n}`);
}
export async function send(page: Page, n: number) {
  if (!(await page.locator("[data-aiming]").count())) {
    await button(page, /^העיגול של כמות (האור|המים)$/).click();
    await expect(button(page, /^העיגול של כמות (האור|המים)$/)).toHaveAttribute("aria-pressed", "true", slow);
    await expect(action(page)).toHaveAttribute("aria-label", "לכוון את השעון");
    await act(page);
    await expect(page.locator("[data-aiming]")).toHaveCount(1);
  }
  await set(page, n);
}
const tests = ["מלבנים", "פינה חסרה", "משולשים", "דרכים בשדה"];
/** Another stage or a test, from the settings. */
export const choose = async (page: Page, name: string) => {
  await button(page, "הגדרות").click();
  await pick(page, "לימוד", tests.includes(name) ? "מבחן" : "אימון", name);
  await expect(page.getByRole("region", { name: "הגדרות" })).toBeHidden();
};
