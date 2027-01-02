import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { byMap, choose, help } from "./menu";
import { walk } from "./walk";

const slow = { timeout: 90_000 };
const tongues = JSON.parse(
  readFileSync(new URL("../../../games/live-mistakes/src/packs/lay.json", import.meta.url), "utf8"),
) as { items: { id: string; waits?: boolean }[] };
const shot = async (page: Page, name: string) => {
  await page.screenshot({ path: `shots/${test.info().project.name}-mirrors-${name}.png` });
};
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });
const says = (page: Page, title: string | RegExp) =>
  expect(page.locator(".lm-ask h2")).toHaveText(title, slow);
const near = (page: Page) => page.getByRole("region", { name: "לראות לאט" });
/** The two words lie one over the other, and the mouth stands where they differ. The line alone takes a moment to go. */
async function laid(page: Page) {
  await expect(page.locator(".lm-laid")).toHaveAttribute("data-on", "true", slow);
  await expect(page.locator(".lm-laid svg > path").first()).toHaveCSS("opacity", "1", slow);
}

/** Nothing runs off the screen or lies on something else, and what is pressed is big enough for a small finger. */
async function fits(page: Page) {
  const wrong = await page.evaluate(() => {
    const out: string[] = [];
    const seen =
      "header .b-button, .lm-ask, .lm-at, .lm-more, .b-next, .b-help-sign, .b-stick, .b-frame .b-action, .b-tip-sign, .b-close, .lm-track, .lm-ways fieldset, .lm-words, .lm-way";
    const all = [...document.querySelectorAll(seen)]
      .filter((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
      .map((e) => [e, e.getBoundingClientRect()] as const)
      .filter(([, b]) => b.width > 0);
    const name = (e: Element) => e.className.toString() || e.getAttribute("aria-label") || e.tagName;
    for (const [i, [x, a]] of all.entries()) {
      if (a.left < 0 || a.right > innerWidth + 0.5 || a.top < 0 || a.bottom > innerHeight + 0.5)
        out.push(`${name(x)} is cut: ${[a.left, a.top, a.right, a.bottom].map(Math.round)}`);
      for (const [y, b] of all.slice(i + 1))
        if (
          !x.contains(y) &&
          !y.contains(x) &&
          a.left < b.right - 1 &&
          b.left < a.right - 1 &&
          a.top < b.bottom - 1 &&
          b.top < a.bottom - 1
        )
          out.push(
            `${name(x)} on ${name(y)}: ${[a.left, a.top, a.right, a.bottom, b.left, b.top, b.right, b.bottom].map(Math.round)}`,
          );
    }
    for (const e of document.querySelectorAll("button")) {
      const b = e.getBoundingClientRect();
      if (b.width && Math.min(b.width, b.height) < 47.9 && e.checkVisibility())
        out.push(
          `${e.getAttribute("aria-label") ?? e.textContent} is small: ${Math.round(b.width)} ${Math.round(b.height)}`,
        );
    }
    for (const e of document.querySelectorAll(".lm-ask"))
      if (e.scrollWidth > e.clientWidth + 1) out.push(`${name(e)} is too narrow for its words`);
    return out;
  });
  expect(wrong).toEqual([]);
}
async function open(page: Page, pair = "three, tree") {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/#/game/live-mistakes");
  await expect(page.locator(".b-loading")).toBeHidden(slow);
  await button(page, "הגדרות").click();
  await choose(page, "לימוד", pair);
  return errors;
}
/** The sets of "what moves in the mouth" come by chance, so here they wait as if one had been in them before. */
const waits = (page: Page, round: string[]) =>
  page.addInitScript((round) => {
    const key = "brainy.kept.live-mistakes";
    if (!localStorage.getItem(key))
      localStorage.setItem(key, JSON.stringify({ lay: { set: round[0], lay: 0, round } }));
  }, round);
/** To the mirror of one of the two words, by a touch on its circle, and it is chosen there. */
async function pick(page: Page, which: "want" | "got") {
  const sides = await page
    .locator(".lm-over")
    .evaluateAll((all) => all.map((e) => (e as HTMLElement).dataset.which));
  const side = sides.indexOf(which);
  const here = page.locator(".lm-heard");
  const there = `העיגול של המראה ${side ? "הימנית" : "השמאלית"}`;
  // Whoever stands there from the pair before has nowhere to go.
  if ((await here.textContent()) !== there)
    await button(page, `ללכת לעיגול שלפני המראה ${side ? "הימנית" : "השמאלית"}`).click();
  await expect(here).toHaveText(there, slow);
  await button(page, "לבחור במראה הזאת").click();
}

test.describe("before the two mirrors", () => {
  test.setTimeout(600_000);
  test.use({ actionTimeout: 90_000 });
  // CI draws without a graphics chip.
  test.beforeEach(({ page }) =>
    page.addInitScript(() => {
      localStorage.setItem("brainy.street.detail", "0");
      Object.assign(window, { brainySteps: 4 });
    }),
  );

  test("the mistake comes alive, one sees why, puts it right and tells it by ear", async ({ page }) => {
    const errors = await open(page);
    await says(page, "איזה פה אומר three?");
    await page.waitForTimeout(1500);
    await fits(page);
    await shot(page, "1-ask");
    await pick(page, "got");
    await says(page, "רצינו three, קיבלנו tree!");
    await page.waitForTimeout(1500);
    await fits(page);
    await shot(page, "2-oops");
    await button(page, "מה השתנה בפה?").click();
    await says(page, "מה השתנה בפה?");
    await page.waitForTimeout(4000);
    await fits(page);
    await shot(page, "3-see");
    await pick(page, "want");
    await says(page, "three! יצא בדיוק");
    await page.waitForTimeout(1500);
    await fits(page);
    await shot(page, "4-yes");
    await button(page, "עכשיו רק לשמוע").click();
    await says(page, "three או tree?");
    await page.waitForTimeout(1500);
    await fits(page);
    await shot(page, "5-ear");
    await pick(page, "want");
    await says(page, /^(נכון, זה|הפעם זה היה) (three|tree)$/);
    await page.waitForTimeout(1500);
    await fits(page);
    await shot(page, "6-told");
    await button(page, "הלאה").click();
    // Which pair is the last one is up to chance.
    await says(page, /^(איזה פה אומר |חמש טעויות קמו לחיים)/);
    expect(errors).toEqual([]);
  });

  test("close to a mouth one goes through the word, slowly and in both words", async ({ page }) => {
    const errors = await open(page);
    await button(page, "להתקרב אל הפה").click();
    await expect(near(page)).toBeVisible();
    await page.waitForTimeout(1200);
    await fits(page);
    await shot(page, "7-near-secret");
    await button(page, "לחזור לאולם").click();
    await expect(near(page)).toBeHidden();
    await pick(page, "want");
    await says(page, "three! יצא בדיוק");
    await help(page, "לראות לאט איך אומרים");
    const line = near(page).getByRole("slider");
    const box = await line.boundingBox();
    if (!box) throw new Error("there is no line");
    // A finger on the line stops the word there.
    for (const [share, name] of [
      [0.12, "8-th"],
      [0.45, "9-r"],
      [0.72, "10-ee"],
    ] as const) {
      await page.mouse.click(box.x + box.width * share, box.y + box.height / 2);
      await page.waitForTimeout(700);
      await shot(page, name);
    }
    await expect(line).toHaveAttribute("aria-valuenow", "3");
    await near(page).getByRole("button", { name: "tree" }).click();
    await page.waitForTimeout(900);
    await expect(page.locator(".lm-ask h2")).toHaveText("tree");
    await fits(page);
    await shot(page, "11-other");
    await button(page, "רגיל").click();
    await expect(button(page, "לראות ולשמוע")).toBeVisible(slow);
    // The way back closes only this.
    await page.goBack();
    await expect(near(page)).toBeHidden();
    await says(page, "three! יצא בדיוק");
    expect(errors).toEqual([]);
  });

  test("every pair has its mouths, and what wakes up", async ({ page }) => {
    const errors = await open(page);
    for (const [want, got] of [
      ["think", "sink"],
      ["pen", "pan"],
      ["coat", "goat"],
      ["ship", "sheep"],
    ] as const) {
      await button(page, "הגדרות").click();
      await choose(page, "לימוד", `${want}, ${got}`);
      await says(page, `איזה פה אומר ${want}?`);
      await pick(page, "got");
      await says(page, `רצינו ${want}, קיבלנו ${got}!`);
      await page.waitForTimeout(1800);
      await fits(page);
      await shot(page, `12-${got}`);
      await button(page, "מה השתנה בפה?").click();
      await page.waitForTimeout(3500);
      await fits(page);
      await shot(page, `13-${got}-see`);
      await help(page, "לראות לאט איך אומרים");
      await page.waitForTimeout(1500);
      await fits(page);
      await shot(page, `14-${got}-near`);
      await button(page, "לחזור לאולם").click();
    }
    expect(errors).toEqual([]);
  });

  test("nobody is stuck: the map, the help and the way back work at any moment", async ({ page }) => {
    const errors = await open(page);
    await pick(page, "got");
    await button(page, "מפה").click();
    const map = page.getByRole("dialog", { name: "מפה" });
    await expect(map).toBeVisible();
    await shot(page, "15-map");
    await page.goBack();
    await expect(map).toBeHidden();
    await says(page, "רצינו three, קיבלנו tree!");
    // One also walks while something is told.
    const stick = await page.locator(".b-stick").boundingBox();
    if (stick) {
      const [x, y] = [stick.x + stick.width / 2, stick.y + stick.height / 2];
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x - 16, y);
      await page.waitForTimeout(900);
      await page.mouse.up();
    }
    await button(page, "מה השתנה בפה?").click();
    await help(page, "רמז קטן");
    await page.waitForTimeout(900);
    await fits(page);
    await shot(page, "16-hint");
    await pick(page, "want");
    await says(page, "three! יצא בדיוק");
    // Whoever closes the app now finds the ear of this pair the next time.
    await page.reload();
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await says(page, "three או tree?");
    expect(errors).toEqual([]);
  });

  test("one comes from the street of languages on foot or by the map, and steps out of the same gate", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem("brainy.language", "en"));
    await page.goto("/#/place/languages");
    await expect(page.getByRole("heading", { name: "רחוב המילים", exact: true })).toBeVisible(slow);
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await page.waitForTimeout(1500);
    await shot(page, "17-street");
    const enter = button(page, "להיכנס אל הטעות קמה לחיים");
    const feet = test.info().project.name === "galaxy-a16-sideways";
    if (feet) {
      // On foot, past the stall: it lets go of whoever comes to the circle of the gate.
      await walk(page, [1, 13]);
      await walk(page, [4.35, 6.3]);
      await expect(page.locator(".tw-told")).toContainText("מה ביקשו ממך?", slow);
      await walk(page, [6.5, 8.6], 0.3);
      await expect(page.locator(".tw-told")).toBeHidden(slow);
    } else {
      await button(page, "מפה").click();
      const map = page.getByRole("dialog", { name: "מפה" });
      await expect(map).toBeVisible();
      await page.waitForTimeout(1500);
      await shot(page, "18-on-the-map");
      await map.getByRole("button", { name: /^הטעות קמה לחיים/ }).click();
    }
    await expect(enter).toBeVisible({ timeout: 200_000 });
    await shot(page, "19-gate");
    if (feet) await enter.click();
    await expect(page).toHaveURL(/#\/game\/live-mistakes$/, { timeout: 300_000 });
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await says(page, /^איזה פה אומר /);
    await page.waitForTimeout(1500);
    await fits(page);
    await shot(page, "20-came-in");
    await byMap(page, "רחוב המילים");
    await expect(page).toHaveURL(/#\/place\/languages$/, slow);
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    const at = await page.evaluate(() => {
      type Place = HTMLCanvasElement & { where?(): { x: number; z: number } };
      return [...document.querySelectorAll<Place>("canvas")].find((c) => c.where)?.where?.();
    });
    expect(Math.hypot((at?.x ?? 99) - 8.5, (at?.z ?? 99) - 7.8)).toBeLessThan(5.2);
    await shot(page, "21-back");
    expect(errors).toEqual([]);
  });

  test("one lays the tongue of one word over another, and finds what moved", async ({ page }) => {
    await waits(page, ["beg-bag-bug", "pen-pan-cat", "sheep-ship", "three-tree"]);
    const errors = await open(page);
    await says(page, "איזה פה אומר three?");
    await page.waitForTimeout(1200);
    await shot(page, "30-way");
    // The words come in another order every time. Here they come as they are written, and begin with beg.
    await page.evaluate(() => {
      Math.random = () => 0;
    });
    await button(page, "מה זז בפה?").click();
    const here = page.getByRole("region", { name: "מה זז בפה?" });
    await expect(here).toBeVisible(slow);
    const word = (name: string) => here.getByRole("button", { name, exact: true });
    // Both tongues are drawn, and wholly seen.
    const bothLie = async () => {
      for (const line of await page.locator(".lm-laid svg > path").all()) {
        await expect(line).toHaveAttribute("d", /^M/, slow);
        await laid(page);
      }
    };
    await says(page, "נוגעים במילה ושומעים");
    await page.waitForTimeout(1500);
    await shot(page, "31-hear");
    await fits(page);
    await word("beg").click();
    await page.waitForTimeout(3200);
    await shot(page, "32-slowly");
    await fits(page);
    await word("bag").click();
    await says(page, "שתי מילים, שתי לשונות");
    await button(page, "להניח לשון על לשון").click();
    await says(page, "איפה ההבדל?");
    await bothLie();
    await page.waitForTimeout(1800);
    await shot(page, "33-laid");
    await fits(page);
    // First a place where it hardly moved, and then the one where it did.
    const at = async (selector: string) => {
      const box = await page.locator(selector).boundingBox();
      if (!box) throw new Error(`no ${selector}`);
      return box;
    };
    const glass = await at(".lm-laid");
    await here.getByRole("button", { name: "אמצע הלשון" }).focus();
    await page.keyboard.press("Enter");
    await expect(page.locator(".lm-ask h2")).toHaveText(/כאן היא זזה רק קצת|זה ההבדל/);
    await page.waitForTimeout(500);
    await shot(page, "34-little");
    if (await button(page, "הלאה").isHidden()) {
      const wide = await at(".lm-laid .lm-wide");
      const [x, y] = [wide.x + wide.width / 2, wide.y + wide.height / 2];
      expect(x > glass.x && x < glass.x + glass.width && y > glass.y && y < glass.y + glass.height).toBe(
        true,
      );
      await page.mouse.click(x, y);
    }
    await says(page, "זה ההבדל");
    await page.waitForTimeout(700);
    await shot(page, "35-told");
    await fits(page);
    // All three may be tried now, and then it goes on.
    await word("bug").click();
    await bothLie();
    await page.waitForTimeout(1800);
    await shot(page, "36-three");
    await button(page, "הלאה").click();
    await says(page, "נוגעים במילה ושומעים");
    // The map, the help and the way out work in the middle of it, and it waits at the same place.
    await help(page, "רמז קטן");
    await expect(page.locator(".lm-words [data-hint]")).toHaveText("bug");
    await word("bug").click();
    await button(page, "מפה").click();
    const map = page.getByRole("dialog", { name: "מפה" });
    await expect(map).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(map).toBeHidden();
    await button(page, "לחזור לאולם").click();
    await says(page, "איזה פה אומר three?");
    await page.waitForTimeout(1500);
    await shot(page, "37-hall");
    await fits(page);
    await button(page, "מה זז בפה?").click();
    await says(page, "שתי מילים, שתי לשונות");
    await button(page, "להניח לשון על לשון").click();
    await bothLie();
    await page.waitForTimeout(1800);
    await shot(page, "38-bug");
    expect(errors).toEqual([]);
  });

  // Where the difference is, and a place where one may look for it first.
  for (const [n, round] of (
    [
      [
        ["think", "this", "הגרון", "הלשון עומדת באותו מקום"],
        ["vet", "wet", "השפתיים", "כאן זה כמעט אותו דבר"],
        ["pool", "pull", "השפתיים"],
        ["win", "wing", "החלק האחורי של הלשון"],
        ["light", "right", "קצה הלשון"],
      ],
      [
        ["fan", "van", "הגרון", "הלשון עומדת באותו מקום"],
        ["sip", "zip", "הגרון"],
        ["ship", "chip", "קצה הלשון"],
        ["jet", "yet", "קצה הלשון"],
        ["at", "hat", "הגרון"],
      ],
    ] as const
  ).entries()) {
    // What is still in review isn't shown to anyone, and its rounds are played again with it.
    if (round.some(([a, b]) => tongues.items.some((s) => s.id === `${a}-${b}` && s.waits))) continue;
    test(`one finds over another five pairs what the tongue, the lips or the throat do, ${n + 1}`, async ({
      page,
    }) => {
      test.setTimeout(300_000);
      await waits(
        page,
        round.map(([a, b]) => `${a}-${b}`),
      );
      const errors = await open(page);
      await says(page, "איזה פה אומר three?");
      await button(page, "מה זז בפה?").click();
      const here = page.getByRole("region", { name: "מה זז בפה?" });
      const word = (name: string) => here.getByRole("button", { name, exact: true });
      const hums = page.locator(".lm-hum");
      for (const [a, b, where, first] of round) {
        await expect(word(a)).toBeVisible(slow);
        await word(a).click();
        await word(b).click();
        await button(page, "להניח לשון על לשון").click();
        await says(page, "איפה ההבדל?");
        await laid(page);
        await page.waitForTimeout(900);
        await shot(page, `4-${a}-${b}-1`);
        const loud = async () => (await hums.getAttribute("data-on")) !== null;
        const before = await loud();
        // The other one comes to the mouth, and then one sees what changes.
        await word(b).click();
        await laid(page);
        await page.waitForTimeout(900);
        await shot(page, `4-${a}-${b}-2`);
        expect((await loud()) !== before, `${a} ${b}`).toBe(where === "הגרון");
        await fits(page);
        if (first) {
          const other = where === "הגרון" ? "קצה הלשון" : "הגרון";
          await here.getByRole("button", { name: other }).focus();
          await page.keyboard.press("Enter");
          await says(page, first);
          await shot(page, `4-${a}-${b}-3`);
          await fits(page);
        }
        if (where === "הגרון") {
          // By a finger, on the place where it hums. The row of parts is there only for a keyboard, while it is in use.
          await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
          const box = await hums.boundingBox();
          if (!box) throw new Error("no throat");
          await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
        } else {
          await here.getByRole("button", { name: where, exact: true }).focus();
          await page.keyboard.press("Enter");
        }
        await says(page, "זה ההבדל");
        await shot(page, `4-${a}-${b}-4`);
        await fits(page);
        await button(page, "הלאה").click();
      }
      await says(page, "הנחתם לשון על לשון");
      await button(page, "עוד מילים").click();
      await says(page, "נוגעים במילה ושומעים");
      expect(errors).toEqual([]);
    });
  }

  test("whoever asked for less motion gets the same without it", async ({ page }) => {
    test.skip(test.info().project.name !== "galaxy-a16", "one size is enough");
    await page.emulateMedia({ reducedMotion: "reduce" });
    const errors = await open(page);
    await pick(page, "got");
    await says(page, "רצינו three, קיבלנו tree!");
    await page.waitForTimeout(900);
    await shot(page, "22-calm-oops");
    await button(page, "מה השתנה בפה?").click();
    await page.waitForTimeout(900);
    await shot(page, "23-calm-see");
    await pick(page, "want");
    await says(page, "three! יצא בדיוק");
    expect(errors).toEqual([]);
  });
});
