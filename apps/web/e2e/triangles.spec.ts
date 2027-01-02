import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { answerOf, type Item } from "../../../games/geometry-triangles/src/logic/item";
import { newRound, type Stage } from "../../../games/geometry-triangles/src/logic/round";
import { holdTip, through, toGate } from "./gate";
import { byMap, choose, help, stand } from "./menu";
import { pace } from "./pace";
import { thumb } from "./yard";

const pack = new URL("../../../games/geometry-triangles/src/packs/triangles.json", import.meta.url);
const pool = (JSON.parse(readFileSync(pack, "utf8")) as { items: Item[] }).items;
/** The same tasks that the page picks, because `Math.random` is held still there too. */
const tasks = (stage: Stage) => newRound(pool, stage, new Set(), () => 0.5).items;
const miss = (t: Item) => (answerOf(t) + 1) % 3;

const shot = (page: Page, name: string) =>
  page.screenshot({ path: `shots/${test.info().project.name}-triangles-${name}.png` });

/** Nothing runs off the screen, and everything that is pressed is big enough for a small finger. */
async function fits(page: Page) {
  const size = page.viewportSize() as { width: number; height: number };
  // A button may leave while they are gone over. Then they are gone over again, and nobody waits for it to come back.
  const soon = { timeout: 2000 };
  await expect(async () => {
    for (const button of await page.getByRole("button").all()) {
      const box = await button.boundingBox(soon);
      const name = (await button.getAttribute("aria-label", soon)) ?? (await button.innerText(soon));
      expect(Math.min(box?.width ?? 0, box?.height ?? 0), name).toBeGreaterThanOrEqual(47.9);
      // The round places on the ground follow the camera, so a few pixels of their margin may be out.
      expect(box?.x, name).toBeGreaterThanOrEqual(-4);
      expect((box?.x ?? 0) + (box?.width ?? 0), name).toBeLessThanOrEqual(size.width + 4);
    }
  }).toPass({ timeout: 90_000 });
  // What lies on the world never lies on something else that lies on it.
  const over = await page.evaluate(() => {
    const seen = [
      ".gt-ask",
      ".b-tip[data-open] .b-tip-say",
      ".b-tip-sign",
      ".b-signpost",
      ".b-progress",
      ".b-help-sign",
      ".b-settings",
      ".b-stick",
      ".b-action",
      ".b-next",
      "header > .b-button",
    ].flatMap((name) => {
      const e = document.querySelector(name);
      const b = e?.getBoundingClientRect();
      return e && b?.width && e.checkVisibility({ opacityProperty: true }) ? [{ name, b }] : [];
    });
    return document.querySelector("[data-menu]")
      ? []
      : seen.flatMap((x, i) =>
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
}

/** Opens the app as a player does: right in the game. Then starts over with tasks that are known here. */
async function open(page: Page, how: "do" | "watch" | "solve", look = "city", stage?: Stage) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(
    ([way, skin]) => {
      localStorage.setItem("brainy.triangles.how", way as string);
      localStorage.setItem("brainy.skin", skin as string);
      // CI draws without a graphics chip, so it gets the light street.
      localStorage.setItem("brainy.street.detail", "0");
      // In a world that is drawn slowly a picture stands for several steps: pace.ts.
      Object.assign(window, { brainySteps: 4 });
    },
    [how, look],
  );
  const explorer = how === "solve" ? null : page.waitForResponse(/\.glb$/, { timeout: 60_000 });
  await page.goto("/#/game/geometry-triangles");
  await explorer;
  await expect(page.locator(".b-loading")).toBeHidden({ timeout: 60_000 });
  await expect(page.getByRole("heading", { name: /^איזה גג הוא משולש/ })).toBeVisible();
  // Only now: while the street loads, its parts get names of their own by chance.
  await page.evaluate(() => {
    Math.random = () => 0.5;
  });
  if (stage) await begin(page, stage);
  return errors;
}
const settings = (page: Page) => page.getByRole("button", { name: "הגדרות" });
async function begin(page: Page, stage: Stage) {
  await settings(page).click();
  await choose(page, "לימוד", stage === "test" ? "מבחן" : "אימון");
  await expect(page.getByRole("region", { name: "הגדרות" })).toBeHidden();
}
const sides = ["השמאלי", "האמצעי", "הימני"];
/** The circle on the ground in front of a triangle. */
const thing = (page: Page, i: number) =>
  page.getByRole("button", { name: new RegExp(`^ה(גג|פסל) ${sides[i]}`) });
/** The one button on the right. It is only on while the explorer stands in a circle. */
const action = (page: Page) => page.locator(".b-action");
const slow = { timeout: 60_000 };
/** A step on in what is explained. */
const next = (page: Page, name: string) => page.locator(".b-next").getByRole("button", { name });
async function act(page: Page) {
  await expect(action(page)).toHaveAttribute("aria-disabled", "false", { timeout: 60_000 });
  await action(page).click();
}
/** Runs straight up, from a circle to what stands above it: with the thumb on a phone, and with a key on a computer. */
async function runUp(page: Page) {
  if (test.info().project.name === "desktop") {
    await page.keyboard.down("ArrowUp");
    return () => page.keyboard.up("ArrowUp");
  }
  const box = await page.locator(".b-stick").boundingBox();
  if (!box) throw new Error("no stick");
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y - 50, { steps: 3 });
  return () => page.mouse.up();
}

test.describe("in the street", () => {
  test.setTimeout(480_000);
  test.use({ actionTimeout: 90_000 });

  test("through the gate to another place and back, and the round waits", async ({ page }) => {
    const errors = await open(page, "do", "city", "practice");
    const t = tasks("practice")[0] as Item;
    await thing(page, answerOf(t)).click();
    await act(page);
    const next = page.getByRole("button", { name: "למשימה הבאה" });
    await expect(next).toBeVisible(slow);
    // Also before going on to the next task the gate is open, and "next" waits for whoever comes back.
    const enter = page.getByRole("button", { name: "להיכנס אל רחבות האור" });
    await toGate(page);
    await expect(enter).toHaveAttribute("aria-disabled", "false", slow);
    await page.getByRole("button", { name: "חזרה אל הגגות" }).click();
    await expect(next).toBeVisible(slow);
    await next.click();
    const done = page.getByRole("progressbar");
    await expect(done).toHaveAttribute("aria-valuenow", "1", slow);
    const question = await page.locator(".gt-ask h2").innerText();
    // The camera is still on its way back.
    await expect(() => fits(page)).toPass(slow);
    await toGate(page);
    await expect(enter).toHaveAttribute("aria-disabled", "false", slow);
    await fits(page);
    await thumb(page);
    await shot(page, "gate");
    // One can change one's mind, and the question is still there.
    await page.getByRole("button", { name: "חזרה אל הגגות" }).click();
    await expect(page.getByRole("heading", { name: question })).toBeVisible(slow);
    await toGate(page);
    await through(page);
    await byMap(page, "רחוב הגגות");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await expect(page.getByRole("heading", { name: question })).toBeVisible(slow);
    await expect(done).toHaveAttribute("aria-valuenow", "1");
    // Once the camera came back too.
    await expect(() => fits(page)).toPass(slow);
    expect(errors).toEqual([]);
  });

  for (const look of ["city", "sketch"])
    test(`a whole practice round with a mistake, running and throwing (${look})`, async ({ page }) => {
      test.skip(
        look === "sketch" && test.info().project.name !== "galaxy-a16-sideways",
        "one size is enough",
      );
      const errors = await open(page, "do", look);
      // No explanation lies over the street until it is asked for.
      await expect(page.locator(".b-tip")).toHaveCount(0);
      await fits(page);
      await shot(page, `${look}-1-first`);
      await begin(page, "practice");
      for (const [i, t] of tasks("practice").entries()) {
        await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", `${i}`, slow);
        if (i === 0) {
          // One door to help, and the way to tell the kinds apart is behind it too.
          await help(page, "איך מזהים?");
          // It is told in the street, on the roofs themselves, and nothing lies over it.
          await expect(page.getByRole("img", { name: "צעד 1 מתוך 4" })).toBeVisible();
          await expect(page.locator(".gt-stage .b-panel, .b-message")).toHaveCount(0);
          await fits(page);
          await next(page, "הבא").click();
          await expect(page.getByRole("heading", { name: "קטנה מהפינה" })).toBeVisible();
          await page.getByRole("button", { name: "הקודם" }).click();
          await expect(page.getByRole("img", { name: "צעד 1 מתוך 4" })).toBeVisible();
          for (let n = 0; n < 3; n++) await next(page, "הבא").click();
          await fits(page);
          await shot(page, `${look}-2-steps`);
          await page.getByRole("button", { name: "עכשיו תורי" }).click();
          await help(page, "רמז קטן");
          await expect(page.getByText(/מסתכלים רק על הזווית המסומנת/)).toBeVisible();
          // The camera goes back from the roof that was explained.
          await expect(() => fits(page)).toPass(slow);
          await shot(page, `${look}-2-hint`);
          // Outside of the circles nothing is thrown, and it is told where to go.
          await expect(action(page)).toHaveAttribute("aria-disabled", "true");
          await action(page).click({ force: true });
          await expect(page.getByText(/^קודם נכנסים לאחד העיגולים/)).toBeVisible();
          await thing(page, miss(t)).click();
          await act(page);
          await expect(page.getByText(/^לא הפעם/)).toBeVisible(slow);
          await page.waitForTimeout(1200);
          await fits(page);
          await shot(page, `${look}-3-miss`);
          await page.getByRole("button", { name: "לנסות שוב" }).click();
          // Still in the circle of the one that was checked: it is off, and a sign in the street says what was found out.
          await expect(action(page)).toHaveAttribute("aria-disabled", "true");
          await expect(thing(page, miss(t))).toHaveAccessibleName(/, (ישר|קהה) זווית$|, חד זוויות$/);
          await shot(page, `${look}-3-again`);
        }
        // No circle lies under the stick or the action, wherever the explorer is.
        if (i > 0) for (const n of [0, 1, 2]) await thing(page, n).click({ trial: true });
        await thumb(page);
        // From the sculptures the gate is out of sight, and the sign that points at it stands clear of the rest.
        if (i > 0) await expect(() => fits(page)).toPass(slow);
        await thing(page, answerOf(t)).click();
        await expect(thing(page, answerOf(t))).toHaveAttribute("aria-pressed", "true", slow);
        if (i === 3) await shot(page, `${look}-5-ask`);
        // Both ways always work: from the circle, or up to it with no button at all.
        if (i % 2) {
          const stop = await runUp(page);
          await expect(page.getByText(/^נכון!/)).toBeVisible(slow);
          await stop();
        } else {
          await act(page);
          await expect(page.getByText(/^נכון!/)).toBeVisible(slow);
        }
        await thumb(page);
        if (i === 0 || i === 3) {
          await page.waitForTimeout(1200);
          await shot(page, `${look}-${i ? "5-right" : "4-right"}`);
        }
        await page.getByRole("button", { name: i === 4 ? "לסיכום" : "למשימה הבאה" }).click();
      }
      // The end is told in the street too: where to go on is on the ground, one circle for each way.
      await expect(page.getByText("4 מהן כבר בניסיון הראשון.")).toBeVisible();
      await expect(page.locator(".b-message")).toHaveCount(0);
      const ways = page.locator(".gt-spot:not([hidden])");
      await expect(ways).toHaveCount(2);
      await fits(page);
      await shot(page, `${look}-6-end`);
      // The way to another place is open from here too, wherever in the street the round ended.
      await toGate(page);
      await through(page);
      expect(errors).toEqual([]);
    });

  test("explanations come when they are asked for, go into their sign, and stay chosen", async ({ page }) => {
    const errors = await open(page, "do");
    const say = page.locator(".b-tip-say");
    const settings = page.getByRole("button", { name: "הגדרות" });
    await settings.click();
    await expect(page.getByRole("button", { name: "הסברים: כבויים" })).toBeVisible();
    await choose(page, "הסברים", "מוצגים");
    await expect(page.getByRole("button", { name: "הסברים: מוצגים" })).toBeVisible();
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await expect(say).toHaveText(/לעיגול המתאים/);
    await expect(say).toBeVisible();
    const shown = async (name: string) => {
      await holdTip(page);
      await expect(() => fits(page)).toPass(slow);
      await expect(say).toBeVisible();
      await shot(page, name);
    };
    await shown("tip-open");
    // No circle lies under it.
    for (const n of [0, 1, 2]) await thing(page, n).click({ trial: true });
    if (test.info().project.name === "galaxy-a16") {
      const size = page.viewportSize() as { width: number; height: number };
      await page.setViewportSize({ width: size.width, height: 592 });
      await page.waitForTimeout(1000);
      await shown("tip-low");
      await page.setViewportSize(size);
    }
    await page.getByRole("button", { name: "לסגור את ההסבר" }).click();
    await expect(say).toBeHidden();
    // By itself, a few seconds after it was opened.
    await page.locator(".b-tip-sign").click();
    await expect(page.locator(".b-tip-sign")).toHaveAttribute("aria-expanded", "true");
    await expect(say).toBeHidden({ timeout: 20_000 });
    // It shrinks into its sign, and its way out with it, so one looks until that is over.
    await expect(() => fits(page)).toPass(slow);
    await shot(page, "tip-sign");
    // The next one is about the lit circle.
    await thing(page, 1).click();
    await expect(say).toHaveText(/נדלק!/, slow);
    await page.reload();
    await expect(page.locator(".b-loading")).toBeHidden({ timeout: 60_000 });
    await expect(page.locator(".b-tip-sign")).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("only the keyboard, and less motion", async ({ page }) => {
    test.skip(test.info().project.name !== "desktop", "a keyboard belongs to a computer");
    await page.emulateMedia({ reducedMotion: "reduce" });
    const errors = await open(page, "do");
    const press = async (name: string | RegExp) => {
      await page.getByRole("button", { name }).focus();
      await page.keyboard.press("Enter");
    };
    await press("הגדרות");
    await press(/^לימוד:/);
    await press(/^מבחן/);
    for (const [i, t] of tasks("test").entries()) {
      await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", `${i}`, slow);
      // The arrows run into a circle, and it lights up.
      if (i === 0) {
        // One small step in a picture, or one runs past it before the key is up.
        await pace(page, 1);
        await page.keyboard.down("ArrowLeft");
        // Looked at in every picture: on a quick computer one is through the circle before the next look of `expect`.
        await page.waitForFunction(
          (middle) =>
            [...document.querySelectorAll("button[aria-pressed=true]")].some((b) =>
              (b.getAttribute("aria-label") ?? b.textContent ?? "").includes(middle),
            ),
          sides[1] as string,
          { polling: "raf", ...slow },
        );
        await page.keyboard.up("ArrowLeft");
        await pace(page, 4);
      }
      const to = i === 2 ? miss(t) : answerOf(t);
      await expect(thing(page, to)).toHaveAttribute("aria-disabled", "false", slow);
      await page.keyboard.press(`${to + 1}`);
      await expect(thing(page, to)).toHaveAttribute("aria-pressed", "true", slow);
      await page.keyboard.press("Space");
    }
    await expect(page.getByRole("heading", { name: "4 מתוך 5 במבחן" })).toBeVisible(slow);
    expect(errors).toEqual([]);
  });

  test("only choosing, with the keyboard and with a finger: a whole round without the stick or the action", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const errors = await open(page, "watch", "city", "test");
    for (const [i, t] of tasks("test").entries()) {
      await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", `${i}`, slow);
      const it = thing(page, answerOf(t));
      await expect(it).toHaveAttribute("aria-disabled", "false", slow);
      if (test.info().project.name === "desktop") {
        await it.focus();
        await page.keyboard.press("Enter");
      } else await it.click();
    }
    await expect(page.getByRole("heading", { name: "5 מתוך 5 במבחן" })).toBeVisible(slow);
    expect(errors).toEqual([]);
  });

  test("one settings button: the sound, the way and the look change in the middle, and going back closes it", async ({
    page,
  }) => {
    // A choice from an earlier version, that isn't offered any more.
    const errors = await open(page, "do");
    await page.evaluate(() => localStorage.setItem("brainy.triangles.how", "solve"));
    await page.reload();
    await expect(page.locator(".b-loading")).toBeHidden({ timeout: 60_000 });
    await expect(action(page)).toBeVisible();
    await page.evaluate(() => {
      Math.random = () => 0.5;
    });
    await begin(page, "practice");
    const panel = page.getByRole("region", { name: "הגדרות" });

    await settings(page).click();
    await stand(page);
    await fits(page);
    await shot(page, "settings");
    await choose(page, "צליל", "שקט");
    expect(await page.evaluate(() => localStorage.getItem("brainy.sound"))).toBe("off");
    // The Back button of the phone closes one thing at a time, and the game is still there.
    await page.goBack();
    await expect(page.getByRole("group", { name: "צליל" })).toBeHidden();
    await expect(panel).toBeVisible();
    await page.goBack();
    await expect(panel).toBeHidden();
    await expect(action(page)).toBeVisible();

    await settings(page).click();
    await choose(page, "לימוד", "איך עונים", "פותרים ורואים");
    await expect(panel).toBeHidden();
    await expect(action(page)).toBeHidden();
    const [first, second] = tasks("practice") as [Item, Item];
    await thing(page, answerOf(first)).click();
    await expect(page.getByText(/^נכון!/)).toBeVisible(slow);
    await page.getByRole("button", { name: "למשימה הבאה" }).click();

    // Another look is another street, with the same task in it.
    await settings(page).click();
    await choose(page, "מראה", "סקיצה");
    await expect(page.locator("html")).toHaveAttribute("data-look", "sketch");
    await expect(panel).toBeHidden();
    await expect(page.locator(".b-loading")).toBeHidden({ timeout: 60_000 });
    await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "1");
    await thing(page, answerOf(second)).click();
    await expect(page.getByText(/^נכון!/)).toBeVisible(slow);
    await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "2");
    expect(errors).toEqual([]);
  });

  test("the header stays on the screen when the phone shows bigger letters", async ({ page }) => {
    await open(page, "do");
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "130%";
    });
    await fits(page);
    await settings(page).click();
    await stand(page);
    await fits(page);
    await shot(page, "big-letters");
  });
});

test("a phone with no 3D plays the same test on paper, after learning", async ({ page }) => {
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      kind: string,
      ...rest: unknown[]
    ) {
      return kind.startsWith("webgl")
        ? null
        : (real as (...a: unknown[]) => unknown).call(this, kind, ...rest);
    } as typeof real;
  });
  const errors = await open(page, "solve");
  await settings(page).click();
  await page.getByRole("button", { name: /^לימוד:/ }).click();
  await expect(page.getByText(/לא נפתח במכשיר הזה/)).toBeVisible();
  await page.getByRole("button", { name: /^הדגמה/ }).click();
  for (let i = 0; i < 4; i++) {
    await page.waitForTimeout(900);
    await fits(page);
    await shot(page, `paper-learn-${i + 1}`);
    await page.getByRole("button", { name: "הבא" }).click();
  }
  await page.getByRole("button", { name: "למבחן" }).click();
  for (const [i, t] of tasks("test").entries()) {
    await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", `${i}`);
    await fits(page);
    if (i === 0) await shot(page, "paper-test");
    await page.getByRole("button", { name: new RegExp(`^${(i < 2 ? miss(t) : answerOf(t)) + 1}`) }).click();
  }
  await expect(page.getByRole("heading", { name: "3 מתוך 5 במבחן" })).toBeVisible();
  await page.waitForTimeout(900);
  await fits(page);
  await shot(page, "paper-end");
  expect(errors).toEqual([]);
});

test("the free run has the same stick, and it moves the explorer", async ({ page }) => {
  test.skip(test.info().project.name === "desktop", "a stick belongs to a phone");
  test.setTimeout(120_000);
  await page.addInitScript(() => {
    localStorage.setItem("brainy.street.detail", "0");
    Object.assign(window, { brainySteps: 4 });
  });
  await page.goto("/#/street-check");
  await page.getByRole("button", { name: "ריצה חופשית: ריאליסטי" }).click();
  await expect(page.getByText(/תמונות בשנייה/)).toBeVisible({ timeout: 60_000 });
  await thumb(page);
  await fits(page);
  const stick = await page.locator(".b-stick").boundingBox();
  if (!stick) throw new Error("no stick");
  const [x, y] = [stick.x + stick.width / 2, stick.y + stick.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 80, y, { steps: 3 });
  await expect(page.locator(".b-stick span")).toHaveAttribute("style", /translate\(36px/);
  await page.waitForTimeout(2500);
  await shot(page, "free-run");
  await page.mouse.up();
  await expect(page.locator(".b-stick span")).toHaveAttribute("style", "");
});

test("the speed check runs through every level and gives a result to copy", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/#/street-check/2");
  await page.getByRole("button", { name: "בדיקה: ריאליסטי" }).click();
  const result = page.getByRole("textbox");
  await expect(result).toBeVisible({ timeout: 100_000 });
  await expect(result).toHaveValue(/ריאליסטי, לבד, קל .*\n.*בינוני .*\n.*עשיר/);
  await shot(page, "speed");
});

test("a test is looked at again in the street, one answer after another, and solving together is on the ground", async ({
  page,
}) => {
  test.setTimeout(300_000);
  const errors = await open(page, "do", "city", "test");
  for (const [i, t] of tasks("test").entries()) {
    await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", `${i}`, slow);
    await thing(page, i ? answerOf(t) : miss(t)).click();
    await act(page);
  }
  await expect(page.getByRole("heading", { name: "4 מתוך 5 במבחן" })).toBeVisible(slow);
  await expect(page.getByRole("img", { name: "4 מתוך 5 נכונות" })).toBeVisible();
  await fits(page);
  // The circles are the ways on. One stands in one of them and says yes.
  await page.getByRole("button", { name: "מה היה במבחן" }).click();
  await act(page);
  await expect(page.getByText(/^לא הפעם\. ה(גג|פסל)/)).toBeVisible();
  await fits(page);
  await next(page, "הבא").click();
  await expect(page.getByRole("img", { name: "צעד 2 מתוך 5" })).toBeVisible();
  await page.getByRole("button", { name: "לסגור", exact: true }).click();
  await page.getByRole("button", { name: "עוד אימון" }).click();
  await act(page);
  const [first] = tasks("practice");
  if (!first) throw new Error("no tasks");
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0", slow);
  expect(errors).toEqual([]);
});
