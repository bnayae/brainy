import { expect, type Locator, type Page, test } from "@playwright/test";
import { pace } from "./pace";

// How one walks and presses in the streets where one learns by walking, in a real browser.
export const slow = { timeout: 90_000 };
export const shooter = (of: string) => (page: Page, name: string) =>
  page.screenshot({ path: `shots/${test.info().project.name}-${of}-${name}.png` });
type Place = HTMLCanvasElement & { where?(): { x: number; z: number; ahead: number } };
export const where = (page: Page) =>
  page.evaluate(() => [...document.querySelectorAll<Place>("canvas")].find((c) => c.where)?.where?.());

/** The stick is there on a computer too, so that one test walks in every size. */
export async function showStick(page: Page) {
  // A sheet of the page's own making: the headers of the site let no style in from outside, and the tests keep to them.
  await page.evaluate(() => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(".b-stick { display: grid !important; }");
    document.adoptedStyleSheets = [sheet];
  });
}

/**
 * Walks to a place in the street with the stick. Whoever `tries` stops before what stands in the way, instead of pushing
 * against it.
 */
export async function walk(
  page: Page,
  [x, z]: readonly [number, number],
  near = 0.5,
  tries = false,
  again = 2,
): Promise<void> {
  await showStick(page);
  const box = await page.locator(".b-stick").boundingBox();
  const [cx, cy] = box ? [box.x + box.width / 2, box.y + box.height / 2] : [0, 0];
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  let [before, still] = [[0, 0] as readonly [number, number], 0];
  for (let i = 0; i < 500; i++) {
    const at = await where(page);
    if (!at) throw new Error("nobody walks here");
    still = Math.hypot(at.x - before[0], at.z - before[1]) < 0.004 ? still + 1 : 0;
    before = [at.x, at.z];
    if (tries && still > 40) break;
    const [dx, dz] = [x - at.x, z - at.z];
    const far = Math.hypot(dx, dz);
    if (far < near) break;
    await pace(page, far > 6 ? 6 : far > 3 ? 3 : 1);
    const a = at.ahead - Math.atan2(dx, dz);
    const much = far > 2.5 ? 1 : 0.4;
    await page.mouse.move(cx + Math.sin(a) * much * 40, cy - Math.cos(a) * much * 40);
    await page.evaluate(() => new Promise(requestAnimationFrame));
  }
  await page.mouse.up();
  // One picture with the stick let go, before many steps are taken in each again, or one slides out of the circle.
  await page.evaluate(() => new Promise(requestAnimationFrame));
  await page.evaluate(() => new Promise(requestAnimationFrame));
  await pace(page, 8);
  const end = tries ? undefined : await where(page);
  if (end && Math.hypot(x - end.x, z - end.z) > near + 1)
    console.log(`on the way to ${x}, ${z} one got only to ${end.x.toFixed(1)}, ${end.z.toFixed(1)}`);
  // Where a picture takes half a second one may still slide past it. Then a player would step back, and so does the test.
  const at = tries || !again ? undefined : await where(page);
  const past = at ? Math.hypot(x - at.x, z - at.z) : 0;
  if (past > near + 0.1 && past < near + 2) await walk(page, [x, z], near, false, again - 1);
}

/** The buttons that turn an example stand clear of every other button. */
export const clear = async (page: Page) =>
  expect(
    await page.evaluate(() => {
      const all = [...document.querySelectorAll<HTMLElement>("button")].filter((b) => b.checkVisibility());
      const name = (b: HTMLElement) => b.getAttribute("aria-label") ?? b.innerText;
      const turns = all.filter((b) => ["הקודם", "הבא", "עכשיו תורי"].includes(name(b)));
      const box = (b: HTMLElement) => b.getBoundingClientRect();
      return turns.flatMap((t) =>
        all.flatMap((b) => {
          const [p, q] = [box(t), box(b)];
          const wide = Math.min(p.right, q.right) - Math.max(p.left, q.left);
          const high = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
          return b !== t && wide > 2 && high > 2 ? [`${name(t)} / ${name(b)}`] : [];
        }),
      );
    }),
  ).toEqual([]);

/** What is asked here now, and the button that does it. */
export const told = (page: Page) => page.locator(".tw-told");
export const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();

export const says = async (page: Page) => (await told(page).textContent(slow)) ?? "";

/**
 * Presses the button that has this name now. An ordinary click waits for a few pictures, and where only one is drawn in a
 * second the same button may meanwhile answer the next question.
 */
export const hits = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true, disabled: false }).dispatchEvent("click", undefined, slow);

/** Presses, and waits until that has come to something: other words, or a choice that stays closed. */
export async function does(page: Page, name: string) {
  const before = await says(page);
  const button = page.getByRole("button", { name, exact: true });
  const shut = page.getByRole("button", { name, exact: true, disabled: true });
  try {
    await expect(button).toBeEnabled(slow);
  } catch (error) {
    // Where one stands tells whether it is closed because one isn't in a circle, or for another reason.
    console.log(`"${name}" stays closed at ${JSON.stringify(await where(page))}: ${await says(page)}`);
    throw error;
  }
  await hits(page, name);
  // On the way to what it does nothing can be pressed either, so closed counts only when it stays like that.
  let closed = 0;
  await expect
    .poll(
      async () => {
        if ((await says(page)) !== before) return true;
        // Counted and not asked, because asking waits for a button that may have changed its name.
        closed = (await shut.count()) ? closed + 1 : 0;
        return closed > 8;
      },
      { ...slow, intervals: [500] },
    )
    .toBe(true);
}
/**
 * Presses the button of this name whenever it is open, until something was said. Looking and pressing are one step inside
 * the page, and whatever was said is kept, because some words stay for a moment only: where pictures come slowly they may
 * come and go between two looks from outside, and the button may be another one by the time it is pressed.
 */
export async function presses(page: Page, name: string, until: RegExp) {
  await page.evaluate(() => {
    const all = document.querySelector(".tw-told");
    const heard = [all?.textContent ?? ""];
    Object.assign(window, { heard });
    new MutationObserver(() => {
      heard.push(document.querySelector(".tw-told")?.textContent ?? "");
    }).observe(document.body, { subtree: true, childList: true, characterData: true });
  });
  await expect
    .poll(
      () =>
        page.evaluate(
          ([label, words]) => {
            const { heard } = window as unknown as { heard: string[] };
            if (heard.some((h) => new RegExp(words ?? "").test(h))) return "said";
            const button = [...document.querySelectorAll("button")].find((b) => b.ariaLabel === label);
            if (button && button.ariaDisabled !== "true") button.click();
            return heard.at(-1);
          },
          [name, until.source],
        ),
      { timeout: 240_000, intervals: [500] },
    )
    .toBe("said");
}
/** Goes from circle to circle and chooses, like somebody who doesn't know, until it says so. */
export async function tries(
  page: Page,
  spots: readonly (readonly [number, number])[],
  until: RegExp,
  /** `meanwhile`: what is said as long as one waits for what comes of it. */
  { name = "לבחור בדרך הזאת", near = 0.4, meanwhile = "" } = {},
) {
  for (const spot of spots) {
    if (until.test(await says(page))) return;
    await walk(page, spot, near);
    // On a slow computer what the last one came to is told only on the way to the next.
    if (until.test(await says(page))) return;
    await does(page, name);
    if (meanwhile) await expect(told(page)).not.toContainText(meanwhile, slow);
  }
  await expect(told(page)).toContainText(until, slow);
}
/** The numbers of what is said, from left to right as they are seen: in Hebrew a sum may be turned round. */
export const reads = (page: Page) =>
  told(page).evaluate((all) => {
    const seen: [left: number, number: string][] = [];
    const walker = document.createTreeWalker(all, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode())
      for (const { 0: number, index } of (node.textContent ?? "").matchAll(/\d+/g)) {
        const range = document.createRange();
        range.setStart(node, index);
        range.setEnd(node, index + number.length);
        seen.push([range.getBoundingClientRect().left, number]);
      }
    return seen
      .sort((a, b) => a[0] - b[0])
      .map(([, number]) => number)
      .join(" ");
  });
/** What this device remembers of a street, so that a certain task comes next. */
export const remembers = (page: Page, street: string, at: number, lately: string[]) =>
  page.addInitScript(
    ([key, value]) => localStorage.setItem(key ?? "", value ?? ""),
    [`brainy.keep.${street}`, JSON.stringify({ at, run: 0, lately })],
  );

/** One walks around and plays like somebody who doesn't know, and no error comes. */
export const watch = (page: Page) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
};
/**
 * The help shows another one of the same kind step by step, and then one's own is asked again as it was
 * (docs/game-patterns.md). `shot` takes a picture of each step.
 */
export async function looksAtAnother(page: Page, shot: (name: string) => Promise<unknown>) {
  const line = told(page).locator("b").first();
  const own = await line.textContent();
  await page.getByRole("button", { name: "עזרה", exact: true }).click();
  await page.getByRole("button", { name: "לראות דוגמה דומה", exact: true }).click();
  const label = told(page).locator("small");
  await expect(label).toHaveText("דוגמה", slow);
  const ends = page.getByRole("button", { name: "עכשיו תורי", exact: true });
  for (let i = 1; i < 9; i++) {
    // What one sees is on its way for a moment.
    await page.waitForTimeout(1800);
    await clear(page);
    await shot(`another-${i}`);
    if (await ends.isVisible()) break;
    await does(page, "הבא");
  }
  await hits(page, "עכשיו תורי");
  await expect(label).toHaveCount(0, slow);
  await expect(line).toHaveText(own ?? "", slow);
}

/** Whether a button is there. Where a picture takes long it comes only a picture or two after one stands in the circle. */
export const comes = (button: Locator) =>
  button.waitFor({ timeout: 6000 }).then(
    () => true,
    () => false,
  );
