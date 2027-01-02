import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { choose, help } from "./menu";
import { pace, tells } from "./pace";
import { walk } from "./walk";

const slow = { timeout: 90_000 };
/** Where one stands at the bench: WORK in packages/world/src/forge/site.ts. */
const WORK = [0.9, 12.6] as const;
const { picture } = JSON.parse(readFileSync(new URL("../../../budgets.json", import.meta.url), "utf8")) as {
  picture: { calls: number; triangles: number };
};
const shot = async (page: Page, name: string) => {
  await page.screenshot({ path: `shots/${test.info().project.name}-forge-${name}.png` });
};
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });
const says = (page: Page, title: string | RegExp) =>
  expect(page.locator(".bf-ask h2")).toHaveText(title, slow);

/** Nothing runs off the screen or lies on something else, and what is pressed is big enough for a small finger. */
async function fits(page: Page) {
  // What is still on its way in has no place yet.
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().endTime !== Number.POSITIVE_INFINITY)
        .map((a) => a.finished.catch(() => {})),
    ),
  );
  const { width, height } = page.viewportSize() as { width: number; height: number };
  const wrong = await page.evaluate(
    ([w, h]) => {
      const out: string[] = [];
      const seen = [
        "header h1",
        "header .b-button",
        "header .b-progress",
        ".bf-ask",
        ".bf-part",
        ".bf-sum",
        ".bf-up",
        ".tw-points > div",
        ".bf-bench > .bf-glass",
        ".bf-both figure",
        ".b-way-sign",
        ".b-amount",
        ".b-next",
        ".b-help-sign",
        ".bf-row",
        ".bf-reason",
        ".bf-link",
        ".b-flip",
        ".b-cards-under",
        ".b-star",
        ".b-sky-tie",
        ".b-sky-words > *",
        ".b-stick",
        ".b-frame .b-action",
        ".b-tip[data-open] .b-tip-say",
        ".b-tip-sign",
        ".b-signpost",
      ];
      const boxes = new Map<Element, DOMRect>();
      const board = document.querySelector(
        ".bf-sheet, .b-cards[data-look='found'], .b-cards[data-look='one']",
      );
      for (const q of seen)
        for (const e of document.querySelectorAll(q)) {
          const b = e.getBoundingClientRect();
          if (b.width && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
            boxes.set(e, b);
        }
      const name = (e: Element) => e.className.toString() || e.tagName;
      const all = [...boxes];
      if (!board)
        for (const [i, [x, a]] of all.entries())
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
      for (const [e, b] of all)
        if (b.left < 0 || b.right > (w as number) + 0.5 || b.top < 0 || b.bottom > (h as number) + 0.5)
          out.push(`${name(e)} is cut: ${[b.left, b.top, b.right, b.bottom].map(Math.round)}`);
      for (const e of document.querySelectorAll("button")) {
        const b = e.getBoundingClientRect();
        if (b.width && Math.min(b.width, b.height) < 47.9 && e.checkVisibility())
          out.push(`${e.getAttribute("aria-label") ?? e.textContent} is small`);
      }
      for (const e of document.querySelectorAll(".bf-ask, .bf-board, .bf-reason, .bf-part"))
        if (e.scrollWidth > e.clientWidth + 1) out.push(`${name(e)} is too narrow for its words`);
      return out;
    },
    [width, height],
  );
  expect(wrong).toEqual([]);
  await light(page);
  await leads(page);
}
/** What is made here and what stands here already is no more than a picture of a game may take (docs/speed.md). */
async function light(page: Page) {
  const drawn = () =>
    page.evaluate(() => {
      type Place = HTMLCanvasElement & { drawn?(): { calls: number; triangles: number } };
      const canvas = [...document.querySelectorAll<Place>("canvas")].find((c) => c.drawn);
      return canvas?.drawn?.() ?? { calls: 0, triangles: 0 };
    });
  // While the camera turns both what was seen and what will be may be in it.
  await expect.poll(async () => (await drawn()).triangles, slow).toBeLessThanOrEqual(picture.triangles);
  expect((await drawn()).calls).toBeLessThanOrEqual(picture.calls);
}
/** Nobody stands there and wonders: one thing is said, and at the bench exactly one thing calls. */
async function leads(page: Page) {
  const bench = page.locator(".bf-bench");
  if (await bench.isVisible()) {
    await expect(bench.locator("[data-next]")).toHaveCount(1);
    await expect(bench.locator(".bf-do, .b-message h2").first()).toHaveText(/./);
  } else if (await page.locator(".bf-task").isVisible())
    await expect(page.locator(".bf-task p")).toHaveText(/./);
}
/** Sets how much there is of each metal: the metal is chosen, and then the circle sets it. */
async function cast(page: Page, much: number, little: number, of = ["copper", "tin"]) {
  for (const [metal, want] of [
    [of[0], much],
    [of[1], little],
  ] as const) {
    const part = page.locator(`.bf-part[data-metal="${metal}"]`);
    const count = part.locator("output");
    await expect(count).toBeVisible(slow);
    if ((await part.getAttribute("data-given")) === null) await part.click();
    for (let i = 0; i < 80; i++) {
      const by = want - Number(await count.innerText());
      if (!by) break;
      const ten = Math.abs(by) >= 8;
      await page.locator(`.b-amount [data-by="${Math.sign(by) * (ten ? 10 : 1)}"]`).click();
    }
    await expect(count).toHaveText(String(want));
  }
  await fits(page);
}
/** Into the fire. The plate waits on the anvil until the player strikes. */
async function pour(page: Page) {
  await button(page, "ליצוק").click();
  await strike(page);
}
async function strike(page: Page) {
  await says(page, "מכים, והלוח מתקשה");
  await fits(page);
  await shot(page, "anvil");
  await button(page, "להכות בפטיש").click();
}

/**
 * The giant is whole, and of the four things this one was never made. What comes next is drawn by chance from those, so
 * only so it's known. The others stand in the forge, and then the most is drawn.
 */
async function only(page: Page, thing: string) {
  const things = ["shield", "bell", "mirror", "flower"].filter((t) => t !== thing);
  await page.addInitScript(
    (kept) => {
      if (!localStorage.getItem("brainy.keep.bronze-forge"))
        localStorage.setItem("brainy.keep.bronze-forge", kept);
    },
    JSON.stringify({ made: 8, things }),
  );
}
/** Pushes the stick, or a key, until one is up from the bench. To the right, or from a question on the floor towards us: to its right a shelf stands in the way. */
async function walkAway(page: Page, [x, y, key]: [number, number, string] = [1, 0, "KeyD"]) {
  const up = () => expect(page.locator(".bf-bench")).toBeHidden(slow);
  if (test.info().project.name === "desktop") {
    await page.keyboard.down(key);
    await up();
    return page.keyboard.up(key);
  }
  const box = await page.locator(".b-stick").boundingBox();
  if (!box) throw new Error("there is no stick");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 45 * x, box.y + box.height / 2 + 45 * y, { steps: 3 });
  await up();
  await page.mouse.up();
}
/** Up from the bench while an amount is set: there the circle has the place of the stick. */
async function rise(page: Page) {
  await button(page, "לקום מהשולחן").click();
  await expect(page.locator(".bf-bench")).toBeHidden(slow);
}
/** Back to what was begun, as a player does it: to the circle of the bench, and its button. The menu would begin anew. */
async function comesBack(page: Page) {
  const there = button(page, "לשולחן העבודה");
  await expect(async () => {
    if (!(await there.isVisible())) await walk(page, WORK, 0.5);
    await there.click({ timeout: 5000 });
  }).toPass(slow);
  // The walk took many steps in each picture. What is shown goes at its usual pace again.
  await pace(page, 3);
}
/** From the menu one is at the bench at once. */
async function toBench(page: Page) {
  await button(page, "הגדרות").click();
  await choose(page, "לימוד", "בונים את הענק");
}

/** Presses a circle of a question on the floor, waits until the player stands in it, and chooses it. */
async function reason(page: Page, i: number, text: string) {
  /** Where the circle is once the camera has come to rest. On its way there the circle may lie under the stick. */
  const at = () =>
    page.evaluate(async (i) => {
      type Place = HTMLCanvasElement & { picks?(): ({ x: number; y: number } | null)[] };
      const canvas = [...document.querySelectorAll<Place>("canvas")].find((c) => c.picks);
      const drawn = () => new Promise(requestAnimationFrame);
      const before = canvas?.picks?.()[i];
      for (let n = 0; n < 3; n++) await drawn();
      const p = canvas?.picks?.()[i];
      const box = canvas?.getBoundingClientRect();
      if (!p || !before || !box || Math.hypot(p.x - before.x, p.y - before.y) > 1) return null;
      return { x: box.x + p.x, y: box.y + p.y };
    }, i);
  await expect
    .poll(at, slow)
    .not.toBeNull()
    .catch(async (error) => {
      // It happened once, so whoever reads this sees what was there in place of the circles.
      const seen = await page.locator(".bf-task, .bf-says, .bf-ask, button:visible").allTextContents();
      console.log(`No circles for "${text}". Seen: ${seen.join(" | ").slice(0, 400)}`);
      throw error;
    });
  const choice = button(page, `לבחור: ${text}`);
  // The camera may still be on its way there, and then the circle isn't where it was pressed.
  await expect(async () => {
    const p = await at();
    if (p && !(await choice.isVisible())) await page.mouse.click(p.x, p.y);
    await expect(choice)
      .toBeVisible({ timeout: 15_000 })
      .catch(async (error) => {
        const over =
          p &&
          (await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.className, [p.x, p.y] as const));
        const seen = await page.locator(".bf-task, .bf-ask, button:visible").allTextContents();
        console.log(
          `Nobody came to "${text}" at ${JSON.stringify(p)}, under ${over}. Seen: ${seen.join(" | ").slice(0, 300)}`,
        );
        throw error;
      });
    await fits(page);
    await shot(page, `reason-${i}`);
    // One may only have passed through the circle on the way to where it was before, and then one goes there again.
    await choice.click({ timeout: 15_000 }).catch(async (error) => {
      // It happened once and nobody knows why, so whoever reads this sees what was on the screen then.
      const seen = await page.locator(".bf-task, .bf-says, button:visible").allTextContents();
      console.log(`"${text}" was there and went away. Seen: ${seen.join(" | ").slice(0, 400)}`);
      await shot(page, `reason-${i}-gone`);
      throw error;
    });
  }).toPass({ timeout: 2 * slow.timeout });
}

test.describe("in the forge of Hephaestus", () => {
  test.setTimeout(900_000);
  test.use({ actionTimeout: 90_000 });
  // CI draws without a graphics chip, so it is drawn light.
  test.beforeEach(({ page }) => {
    tells(page);
    return page.addInitScript(() => {
      localStorage.setItem("brainy.street.detail", "0");
      Object.assign(window, { brainySteps: 4 });
    });
  });

  test("from the first bar to a plate on the giant, a mistake, a card, and a quiet way to the fractions and back", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    // Where the metals come from is asked in a test of its own (underground.spec.ts).
    await page.addInitScript(() => {
      if (!localStorage.getItem("brainy.keep.bronze-forge"))
        localStorage.setItem("brainy.keep.bronze-forge", '{"made":0,"found":3}');
    });
    await page.goto("/#/game/bronze-forge");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await fits(page);
    // The place says in one line what it is for, and the smith stands by the circle that shines.
    const task = page.locator(".bf-task");
    await expect(task).toHaveText("בונים ענק מברונזה. בואו לשולחן, יוצקים לו לוח");
    await page.waitForTimeout(4000);
    await shot(page, "1-walk");
    // Straight ahead is the bench.
    const work = button(page, "לשולחן העבודה");
    if (test.info().project.name === "desktop") {
      await page.keyboard.down("ArrowUp");
      await expect(work).toBeVisible(slow);
      await page.keyboard.up("ArrowUp");
    } else {
      const box = await page.locator(".b-stick").boundingBox();
      if (!box) throw new Error("there is no stick");
      const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x, y - 45);
      await expect(work).toBeVisible(slow);
      await page.mouse.up();
    }
    // A slow machine sees late that the finger is gone, and by then one may have run past the circle.
    await page.waitForTimeout(1200);
    if (!(await work.isVisible())) await toBench(page);
    else {
      await expect(task).toHaveText("לוחצים על הסדן ומתחילים");
      await fits(page);
      await shot(page, "1-circle");
      await work.click();
    }

    await says(page, /מבקש נחושת/);
    await page.waitForTimeout(2500);
    await fits(page);
    await shot(page, "2-know");
    // Nobody has to answer: whoever walks away finds the question again.
    await walkAway(page);
    await toBench(page);
    await says(page, /מבקש נחושת/);
    // The bars are circles on the floor before the bench. First a wrong one: it is the last of the four.
    await reason(page, 3, "מטיל חום זהוב");
    await expect(page.getByText("לא זה. מסתכלים על הצבע.")).toBeVisible();
    await reason(page, 1, "מטיל אדמדם");
    await fits(page);
    await button(page, "הלאה").click();
    await reason(page, 2, "מטיל כסוף");
    await button(page, "הלאה").click();
    await says(page, /איזה מהם זהב/);
    await page.waitForTimeout(2500);
    await shot(page, "2-scale");
    await reason(page, 0, "מטיל צהוב מבריק");
    await fits(page);
    await button(page, "הלאה").click();

    await says(page, "לוח ברונזה לכף הרגל");
    await cast(page, 9, 1);
    await page.waitForTimeout(1500);
    await shot(page, "3-mix");
    // Whoever wants to know why looks into the plate, and comes back to the same point.
    await button(page, "ליצוק").click();
    await says(page, "מכים, והלוח מתקשה");
    for (const [i, [name, title]] of [
      ["אטומים", "למה ברונזה קשה?"],
      ["מכות", "מה הפטיש עושה?"],
    ].entries()) {
      await button(page, name as string).click();
      await says(page, title as string);
      await expect(page.locator(".bf-glass")).toBeVisible();
      await page.waitForTimeout(1500);
      await fits(page);
      await shot(page, `3-inside-${i}`);
    }
    await button(page, "חזרה לסדן").click();
    await expect(page.locator(".bf-glass")).toBeHidden();
    await strike(page);
    await says(page, "הברונזה מחזיקה");
    await fits(page);
    await shot(page, "4-holds");
    await button(page, "למה זה עבד?").click();
    await fits(page);
    await shot(page, "5-why");
    await reason(page, 1, "נחושת ובדיל יחד");
    await fits(page);
    await button(page, "הלוח עף אל הענק").click();

    const card = page.getByRole("region", { name: "קלף חדש" });
    await expect(card).toBeVisible(slow);
    await page.waitForTimeout(900);
    await fits(page);
    await shot(page, "6-card");
    // On a phone that lies on its side both sides of it are there already.
    const turn = card.locator("button.b-flip");
    if (await turn.count()) await turn.click();
    await page.waitForTimeout(900);
    await expect(card.getByText("יצקתם איתו ברונזה, והסברתם ממה היא עשויה.")).toBeInViewport({ ratio: 1 });
    await shot(page, "7-card-back");
    await button(page, "הלאה").click();
    await says(page, "הלוח במקום");
    await button(page, "להזמנה הבאה").click();

    // Too much tin rings and cracks, and one tries again.
    await says(page, "לוח ברונזה לשוק");
    // One may always get up and walk, also from the middle, and it waits.
    await cast(page, 5, 5);
    await button(page, "לקום מהשולחן").click();
    await expect(page.locator(".bf-bench")).toBeHidden();
    await expect(page.locator(".b-stick")).toBeVisible({ visible: test.info().project.name !== "desktop" });
    await button(page, "לשולחן העבודה").click();
    await expect(page.locator('.bf-part[data-metal="tin"] output')).toHaveText("5");
    await pour(page);
    await says(page, "הלוח צלצל ונסדק");
    await fits(page);
    await shot(page, "8-cracked");
    await button(page, "לנסות שוב").click();
    await expect(page.locator(".b-help[data-calls]")).toBeVisible();
    // The same again won't hold either, so that isn't what is offered.
    await expect(page.locator(".bf-do")).toHaveText("הלוח היה שביר מדי. משנים את הכמות.");
    await expect(page.locator(".bf-turns[data-next]")).toHaveCount(1);
    await help(page, "רמז קטן");
    await cast(page, 9, 1);
    await shot(page, "9-hint");
    await pour(page);
    await says(page, "הברונזה מחזיקה");
    await button(page, "למה זה עבד?").click();
    await reason(page, 1, "השורות מחליקות בקלות");
    await expect(page.getByText(/^ככה זה בנחושת לבד/)).toBeVisible();
    await fits(page);
    await shot(page, "10-wrong-why");
    await reason(page, 0, "אטום גדול של בדיל עוצר את השורות");
    await button(page, "הלוח עף אל הענק").click();
    await says(page, "הלוח במקום");

    // Only a sign. Whoever presses it reads a little, may go there, and comes back to the same point.
    await fits(page);
    await shot(page, "11-sign");
    await button(page, /^קשור לנושא אחר/).click();
    await fits(page);
    await shot(page, "12-taste");
    await button(page, "ללכת לשם").click();
    await expect(page.getByRole("heading", { name: "אזור השברים", exact: true })).toBeVisible(slow);
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    // The map marks where one left, and leads back there.
    await button(page, "מפה").click();
    await page.getByRole("button", { name: "כל העולם" }).click();
    await page.getByRole("button", { name: /^הנפחייה/ }).click();
    await says(page, "הלוח במקום");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await button(page, "לקום מהשולחן").click();
    // A round that is over feels so: first what was reached, and then what comes next.
    await expect(task).toHaveText(/^הלוח במקום! /);
    await fits(page);
    await shot(page, "13-after");

    // What was made is still there the next time.
    await page.reload();
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    expect(await page.evaluate(() => localStorage.getItem("brainy.keep.bronze-forge"))).toContain('"made":2');
    expect(errors).toEqual([]);
  });

  test("whoever lets go of the stick stands still while the circles are there, and comes to each of them", async ({
    page,
  }) => {
    type Place = HTMLCanvasElement & {
      where(): { x: number; z: number };
      picks(): ({ x: number; y: number } | null)[];
    };
    const where = () =>
      page.evaluate(() => {
        const { x, z } = (document.querySelector("canvas.bf-canvas") as Place).where();
        return [x, z] as const;
      });
    const far = (a: readonly [number, number], b: readonly [number, number]) =>
      Math.hypot(a[0] - b[0], a[1] - b[1]);
    await page.goto("/#/game/bronze-forge");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await toBench(page);
    const all = page.locator(".bf-heard button");
    await expect(all.first()).toBeAttached(slow);
    // The player runs there first, and then a thumb pushes the stick and lets go.
    await page.waitForTimeout(3000);
    const before = await where();
    if (test.info().project.name === "desktop") {
      await page.keyboard.down("KeyW");
      await expect.poll(async () => far(before, await where()), slow).toBeGreaterThan(0.1);
      await page.keyboard.up("KeyW");
    } else {
      const box = await page.locator(".b-stick").boundingBox();
      if (!box) throw new Error("there is no stick");
      const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x, y - 45, { steps: 3 });
      await expect.poll(async () => far(before, await where()), slow).toBeGreaterThan(0.1);
      await page.mouse.up();
    }
    // One step more to come to a stop, and then nothing moves by itself.
    await page.waitForTimeout(2500);
    const stood = await where();
    await page.waitForTimeout(2500);
    expect(far(stood, await where())).toBeLessThan(0.05);
    await expect(all.first()).toBeAttached();
    const names = (await all.allInnerTexts()).map((t) => t.replace("ללכת אל: ", ""));
    expect(names.length).toBeGreaterThan(1);
    for (const [i, name] of names.entries())
      await expect(async () => {
        const p = await page.evaluate((i) => {
          const canvas = document.querySelector("canvas.bf-canvas") as Place;
          const box = canvas.getBoundingClientRect();
          const p = canvas.picks()[i];
          return p && { x: box.x + p.x, y: box.y + p.y };
        }, i);
        if (p) await page.mouse.click(p.x, p.y);
        await expect(button(page, `לבחור: ${name}`)).toBeVisible({ timeout: 10_000 });
      }).toPass(slow);
    await shot(page, "stands");
  });

  test("nobody is stuck at the bench: one walks away from every state, and the map is always there", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem("brainy.keep.bronze-forge", '{"made":1,"found":3}'));
    await page.goto("/#/game/bronze-forge");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    const map = async () => {
      await button(page, "מפה").click();
      const open = page.getByRole("dialog", { name: "מפה" });
      await expect(open).toBeVisible();
      await page.goBack();
      await expect(open).toBeHidden();
    };
    // Whoever looks the other way still sees where to go.
    const sign = page.locator(".b-signpost");
    const turns = async () => {
      const { width, height } = page.viewportSize() as { width: number; height: number };
      // A sign to another subject comes up after a while, and when the phone lies down it is in the middle. Whoever looks
      // around puts the finger beside it.
      const from = await page.evaluate(
        ([w, y]) =>
          [0.5, 0.2, 0.6].find((x) => document.elementFromPoint(x * w, y)?.matches("canvas")) ?? 0.5,
        [width, height * 0.45] as const,
      );
      await page.mouse.move(width * from, height * 0.45);
      await page.mouse.down();
      await page.mouse.move(width * from + 170, height * 0.45, { steps: 4 });
      await page.mouse.up();
      await page.waitForTimeout(700);
    };
    // How far one turn goes depends on the computer, and it may come round to the table again.
    const away = (then: () => Promise<unknown>) =>
      expect(async () => {
        if (!(await sign.isVisible())) await turns();
        await expect(sign).toBeVisible({ timeout: 1000 });
        await then();
      }).toPass(slow);
    await away(() => fits(page));
    await shot(page, "signpost");
    await away(() => sign.click({ timeout: 2000 }));
    await expect(button(page, "לשולחן העבודה")).toBeVisible(slow);
    // In the middle of the casting.
    await toBench(page);
    await cast(page, 9, 1);
    await button(page, "ליצוק").click();
    await map();
    await walkAway(page);
    // While the plate waits for the hammer: nobody has to strike.
    await toBench(page);
    await cast(page, 9, 1);
    await button(page, "ליצוק").click();
    await says(page, "מכים, והלוח מתקשה");
    await map();
    await walkAway(page);
    await expect(page.locator(".bf-task")).toHaveText(/^הלוח מחזיק! /);
    // When it was told, and while one thinks about why.
    await toBench(page);
    await cast(page, 9, 1);
    await pour(page);
    await says(page, "הברונזה מחזיקה");
    await map();
    await walkAway(page);
    await toBench(page);
    await cast(page, 9, 1);
    await pour(page);
    await says(page, "הברונזה מחזיקה");
    await button(page, "למה זה עבד?").click();
    await map();
    await walkAway(page, [0, 1, "KeyS"]);
    // And in the steps of the guidance.
    await help(page, "איך מחשבים?");
    const guide = page.getByRole("region", { name: "איך מחשבים?" });
    await button(page, "הבא").click();
    await page.waitForTimeout(600);
    await fits(page);
    await shot(page, "guide");
    await page.goBack();
    await expect(guide).toBeHidden();
    await expect(page.locator(".b-stick")).toBeVisible({ visible: test.info().project.name !== "desktop" });
    expect(errors).toEqual([]);
  });

  test("two plates under the same weight, a look inside, and on to where copper and tin belong", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem("brainy.keep.bronze-forge", '{"made":2,"found":3}'));
    await page.goto("/#/game/bronze-forge");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await toBench(page);
    await says(page, "מי יתכופף יותר?");
    await page.waitForTimeout(1500);
    await fits(page);
    await shot(page, "trial-1-guess");
    // Another guess than what comes is no mistake.
    await reason(page, 1, "הלוח שגם הוכה");
    await says(page, "הלוח שהוכה כמעט לא זז");
    await expect(page.locator('.bf-ask[data-told="wrong"]')).toHaveCount(0);
    await fits(page);
    await shot(page, "trial-2-seen");
    await button(page, "להציץ פנימה").click();
    await says(page, "ככה זה נראה בפנים");
    await expect(page.locator(".bf-both .bf-glass")).toHaveCount(2);
    await page.waitForTimeout(6000);
    await fits(page);
    await shot(page, "trial-3-inside");
    await button(page, "ליצוק לוח חדש").click();
    await says(page, "לוח ברונזה לירך");
    await cast(page, 18, 2);
    await rise(page);

    // Over the furnace hangs the table of sparks. Nobody goes there without pressing.
    const sign = button(page, "אל הטבלה המחזורית");
    await expect(sign.first()).toBeVisible(slow);
    await fits(page);
    await shot(page, "table-1-sparks");
    await page.locator(".b-way-sign").click();
    await expect(page.getByRole("heading", { name: "רחוב הכימיה" })).toBeAttached(slow);
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await expect(page.locator(".tw-told")).toContainText("הנחושת (Cu) והבדיל (Sn)", slow);
    await shot(page, "table-2-there");
    expect(errors).toEqual([]);
  });

  test("the shield of the hero: a guess, blows that it can't take, what it costs, and a place beside the giant", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await only(page, "shield");
    await page.goto("/#/game/bronze-forge");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await toBench(page);
    await says(page, "מגן של גיבור");
    // The numbers are made up, so they are read from what is given.
    const first = page.locator(".bf-ask p").first();
    const text = await first.innerText();
    const n = Number(text.match(/\d+/)?.[0]);
    const silver = text.includes("ביחד") ? n / 4 : text.includes("חלקי זהב, ועל") ? n / 3 : n;
    const metals = ["gold", "silver"];
    await cast(page, silver * 3, silver, metals);
    await page.waitForTimeout(1500);
    await shot(page, "shield-1-mix");
    await button(page, "ליצוק").click();
    await says(page, "מכים, והלוח נעשה מגן");
    for (const [i, name] of ["אטומים", "איפה זהב טוב"].entries()) {
      await button(page, name).click();
      await expect(page.locator(".bf-glass")).toBeVisible();
      await page.waitForTimeout(1500);
      await fits(page);
      await shot(page, `shield-2-inside-${i}`);
    }
    await button(page, "חזרה לסדן").click();
    await button(page, "להכות בפטיש").click();
    await says(page, "זהב בהיר, בדיוק הצבע");
    await fits(page);
    await shot(page, "shield-3-told");
    await button(page, "הלאה").click();
    await says(page, "חייל היה יוצא איתו לקרב?");
    await page.waitForTimeout(1500);
    await fits(page);
    await shot(page, "shield-4-guess");
    await reason(page, 0, "כן, הוא יחזיק");
    await says(page, "בודקים בפטיש");
    await page.waitForTimeout(1500);
    await fits(page);
    await shot(page, "shield-5-stands");
    await button(page, "להכות בפטיש").click();
    await says(page, "הזהב התעקם, הברונזה החזיקה");
    await expect(page.locator('.bf-ask[data-told="wrong"]')).toHaveCount(0);
    await fits(page);
    await shot(page, "shield-6-dented");
    await button(page, "הלאה").click();
    await reason(page, 2, "בערך 40 שנה");
    await says(page, "בערך 40 שנות עבודה");
    await expect(page.locator(".bf-ask")).toContainText("כמו שניחשתם");
    await fits(page);
    await shot(page, "shield-7-coins");
    await button(page, "הלאה").click();
    await says(page, "למה הזהב התעקם, והברונזה לא?");
    // The reasons stand in any order.
    const right = "אטומי הכסף בגודל של אטומי הזהב";
    const all = await page.locator(".bf-heard button").allInnerTexts();
    await reason(
      page,
      all.findIndex((t) => t.includes(right)),
      right,
    );
    await button(page, "המגן עף למקום שלו").click();
    await says(page, "המגן במקום");
    await shot(page, "shield-8-kept");
    expect(await page.evaluate(() => localStorage.getItem("brainy.keep.bronze-forge"))).toContain('"shield"');
    // What comes next is of another material.
    await button(page, "להזמנה הבאה").click();
    await expect(page.locator('.bf-part[data-metal="copper"]')).toBeVisible(slow);
    expect(errors).toEqual([]);
  });

  test("the bell: one knocks and listens, a hard blow cracks it, and its sound outlasts the bronze of the giant", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await only(page, "bell");
    await page.goto("/#/game/bronze-forge");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await toBench(page);
    await says(page, "פעמון");
    const text = await page.locator(".bf-ask p").first().innerText();
    const n = Number(text.match(/\d+/)?.[0]);
    const tin = text.includes("ביחד") ? n / 5 : text.includes("חלקי נחושת, ועל") ? n / 4 : n;
    await cast(page, tin * 4, tin);
    await button(page, "ליצוק").click();
    await says(page, "נוקשים ומקשיבים");
    for (const [i, name] of ["אטומים", "עוד כלים"].entries()) {
      await button(page, name).click();
      await expect(page.locator(".bf-glass")).toBeVisible();
      await page.waitForTimeout(1500);
      await fits(page);
      await shot(page, `bell-1-inside-${i}`);
    }
    await button(page, "חזרה לסדן").click();
    await shot(page, "bell-2-hangs");
    await button(page, "לנקוש בפעמון").click();
    await page.waitForTimeout(900);
    await shot(page, "bell-3-rings");
    await says(page, "צליל נקי שנמשך");
    await fits(page);
    await button(page, "הלאה").click();
    await says(page, "ומה אם נכה בו חזק?");
    await fits(page);
    await reason(page, 0, "הוא יצלצל חזק יותר");
    await says(page, "מכים חזק");
    await button(page, "להכות בפטיש").click();
    await says(page, "הפעמון נסדק");
    await expect(page.locator('.bf-ask[data-told="wrong"]')).toHaveCount(0);
    await fits(page);
    await shot(page, "bell-4-cracked");
    await button(page, "הלאה").click();
    await says(page, "איזה פעמון יצלצל יותר זמן?");
    await reason(page, 0, "4 נחושת על כל בדיל");
    await button(page, "להכות בפטיש").click();
    await says(page, "הפעמון עם הרבה בדיל ממשיך");
    await expect(page.locator(".bf-ask")).toContainText("כמו שניחשתם");
    await fits(page);
    await shot(page, "bell-5-two");
    await button(page, "הלאה").click();
    await says(page, "למה הפעמון מצלצל כל כך הרבה זמן?");
    const right = "הבדיל עוצר את השורות, והמתכת קשיחה";
    const all = await page.locator(".bf-heard button").allInnerTexts();
    await reason(
      page,
      all.findIndex((t) => t.includes(right)),
      right,
    );
    await button(page, "הפעמון עף למקום שלו").click();
    await says(page, "הפעמון במקום");
    await shot(page, "bell-6-kept");
    expect(errors).toEqual([]);
  });

  test("the mirror: one polishes until one sees oneself, and finds only a stain on its back", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await only(page, "mirror");
    await page.goto("/#/game/bronze-forge");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await toBench(page);
    await says(page, "מראה");
    const text = await page.locator(".bf-ask p").first().innerText();
    const n = Number(text.match(/\d+/)?.[0]);
    const tin = text.includes("ביחד") ? n / 4 : text.includes("חלקי נחושת, ועל") ? n / 3 : n;
    await cast(page, tin * 3, tin);
    await button(page, "ליצוק").click();
    await says(page, "מלטשים אותה");
    for (const [i, name] of ["אור", "כוכבים"].entries()) {
      await button(page, name).click();
      await expect(page.locator(".bf-glass")).toBeVisible();
      await page.waitForTimeout(1500);
      await fits(page);
      await shot(page, `mirror-1-inside-${i}`);
    }
    await button(page, "חזרה לסדן").click();
    await button(page, "ללטש").click();
    await page.waitForTimeout(1800);
    await shot(page, "mirror-2-polish");
    await says(page, "רואים בה אתכם!");
    await fits(page);
    await shot(page, "mirror-3-face");
    await button(page, "הלאה").click();
    await says(page, "מה רואים בצד השני?");
    await fits(page);
    await reason(page, 0, "גם שם רואים אותנו, זאת אותה מתכת");
    await button(page, "לסובב אותה").click();
    await says(page, "בצד השני רק כתם");
    await expect(page.locator('.bf-ask[data-told="wrong"]')).toHaveCount(0);
    await fits(page);
    await shot(page, "mirror-4-back");
    await button(page, "הלאה").click();
    await says(page, "באיזו מתכת הצבעים נכונים?");
    await reason(page, 0, "3 נחושת על כל בדיל");
    await button(page, "לסובב אותה").click();
    await says(page, "עם הרבה בדיל הצבעים נכונים");
    await expect(page.locator(".bf-ask")).toContainText("כמו שניחשתם");
    await fits(page);
    await shot(page, "mirror-5-half");
    await button(page, "הלאה").click();
    await says(page, "למה בצד שלא לוטש לא רואים אותנו?");
    const right = "האור חוזר משם לכל הכיוונים";
    const all = await page.locator(".bf-heard button").allInnerTexts();
    await reason(
      page,
      all.findIndex((t) => t.includes(right)),
      right,
    );
    await button(page, "המראה עפה למקום שלה").click();
    await says(page, "המראה במקום");
    await shot(page, "mirror-6-kept");
    expect(errors).toEqual([]);
  });

  test("the flower: blows open it, and the balance and the years tell it from gold", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await only(page, "flower");
    await page.goto("/#/game/bronze-forge");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await toBench(page);
    await says(page, "פרח");
    const text = await page.locator(".bf-ask p").first().innerText();
    const n = Number(text.match(/\d+/)?.[0]);
    const zinc = text.includes("ביחד") ? n / 5 : text.includes("חלקי נחושת, ועל") ? n / 4 : n;
    await cast(page, zinc * 4, zinc, ["copper", "zinc"]);
    await shot(page, "flower-1-mix");
    await button(page, "ליצוק").click();
    await says(page, "פותחים את הפרח");
    for (const [i, name] of ["אטומים", "חצוצרה"].entries()) {
      await button(page, name).click();
      await expect(page.locator(".bf-glass")).toBeVisible();
      await page.waitForTimeout(1500);
      await fits(page);
      await shot(page, `flower-2-inside-${i}`);
    }
    await button(page, "חזרה לסדן").click();
    await button(page, "להכות בפטיש").click();
    await says(page, "פרח צהוב, כמו זהב");
    await fits(page);
    await shot(page, "flower-3-open");
    await button(page, "הלאה").click();
    await says(page, "שניהם צהובים. איך יודעים מי הזהב?");
    await fits(page);
    await reason(page, 0, "הם ישקלו אותו דבר");
    await button(page, "לשחרר את המאזניים").click();
    await says(page, "הזהב ירד, הפליז עלה");
    await expect(page.locator('.bf-ask[data-told="wrong"]')).toHaveCount(0);
    await fits(page);
    await shot(page, "flower-4-weigh");
    await button(page, "הלאה").click();
    await says(page, "מה יקרה לו עם השנים?");
    await reason(page, 1, "הוא יתכהה");
    await button(page, "לתת לשנים לעבור").click();
    await says(page, "הפליז התכהה, הזהב לא");
    await expect(page.locator(".bf-ask")).toContainText("כמו שניחשתם");
    await fits(page);
    await shot(page, "flower-5-years");
    await button(page, "הלאה").click();
    await says(page, "הם באותו גודל. למה הזהב כבד יותר?");
    const right = "כל אטום שלו כבד פי 3";
    const all = await page.locator(".bf-heard button").allInnerTexts();
    await reason(
      page,
      all.findIndex((t) => t.includes(right)),
      right,
    );
    await button(page, "הפרח עף למקום שלו").click();
    await says(page, "הפרח במקום");
    await shot(page, "flower-6-kept");
    expect(errors).toEqual([]);
  });

  // Each size plays another of them, so that together they see three. The one that is left is played above.
  const hurried = {
    "galaxy-a16": { thing: "shield", metals: ["gold", "silver"], parts: 3 },
    "galaxy-a16-sideways": { thing: "mirror", metals: ["copper", "tin"], parts: 3 },
    desktop: { thing: "flower", metals: ["copper", "zinc"], parts: 4 },
  };
  test("whoever presses fast, also while something is shown, and walks away in the middle of it, is never stuck", async ({
    page,
  }) => {
    const { thing, metals, parts } = hurried[test.info().project.name as keyof typeof hurried];
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await only(page, thing);
    await page.goto("/#/game/bronze-forge");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await toBench(page);
    const text = await page.locator(".bf-ask p").first().innerText();
    const n = Number(text.match(/\d+/)?.[0]);
    const few = text.includes("ביחד") ? n / (parts + 1) : /חלקי (נחושת|זהב), ועל/.test(text) ? n / parts : n;
    await cast(page, few * parts, few, metals);
    const title = page.locator(".bf-ask h2");
    /** Where the last button was. A finger goes on there, also when nothing is under it any more. */
    let corner: { x: number; y: number } | null = null;
    const press = async () => {
      const box = await page
        .locator(".b-frame .b-action:visible, .b-next .b-go:visible")
        .first()
        .boundingBox({ timeout: 200 })
        .catch(() => null);
      if (box) corner = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      for (let i = 0; corner && i < 3; i++) await page.mouse.click(corner.x, corner.y);
    };
    let left = false;
    let circle = 0;
    // Whoever presses so fast is at the next thing before its title was read, so what was kept tells that it's ready.
    const ready = () =>
      page.evaluate(
        (thing) => (localStorage.getItem("brainy.keep.bronze-forge") ?? "").includes(`"${thing}"`),
        thing,
      );
    const began = Date.now();
    const went: string[] = [];
    await expect(async () => {
      for (let i = 0; i < 4; i++) {
        const now = await title.textContent({ timeout: 2000 }).catch(() => null);
        if (now && !went.at(-1)?.endsWith(now))
          went.push(`${Math.round((Date.now() - began) / 1000)}s ${now}`);
        if (await ready()) return;
        // Whoever came too far from the bench goes back to it.
        if (await page.locator(".bf-bench").isHidden()) {
          await comesBack(page);
          continue;
        }
        // In the middle of what is shown one walks away, and comes back to what it came to.
        if (!left && /^(אותן מכות על שניהם|מסובבים ובודקים|תולים ומשחררים)$/.test(now ?? "")) {
          if (!(await page.locator(".b-frame .b-action").isVisible())) {
            await walkAway(page);
            await comesBack(page);
            left = true;
            continue;
          }
        }
        const asks = (await page.locator(".bf-heard button").count()) > 0;
        if (asks && !(await page.locator(".b-frame .b-action").isVisible())) {
          // One after the other, until one stands in a circle that wasn't chosen yet.
          const at = await page.evaluate((i) => {
            type Place = HTMLCanvasElement & { picks?(): ({ x: number; y: number } | null)[] };
            const canvas = [...document.querySelectorAll<Place>("canvas")].find((c) => c.picks);
            const all = canvas?.picks?.() ?? [];
            const box = canvas?.getBoundingClientRect();
            const p = all[i % Math.max(1, all.length)];
            return p && box ? { x: box.x + p.x, y: box.y + p.y } : null;
          }, circle++);
          if (at) await page.mouse.click(at.x, at.y);
          await page
            .locator(".b-frame .b-action")
            .waitFor({ timeout: 6000 })
            .catch(() => {});
          continue;
        }
        await press();
      }
      expect(await ready()).toBe(true);
    })
      .toPass({ timeout: 6 * slow.timeout, intervals: [50] })
      .finally(() => console.log(`Pressed fast: ${went.join(" | ")}`));
    expect(left).toBe(true);
    await shot(page, "fast");
    // On to the next order, if the last press didn't lead there already.
    const next = button(page, "להזמנה הבאה");
    await expect(next.or(page.locator(".bf-mix")).first()).toBeVisible(slow);
    if (await next.isVisible()) await next.click();
    await expect(page.locator(".bf-mix")).toBeVisible(slow);
    expect(errors).toEqual([]);
  });

  test("a story to read, forward and back, and the test", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/#/game/bronze-forge");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    for (const [i, name] of ["הקיקלופים", "פרומתאוס"].entries()) {
      await button(page, "הגדרות").click();
      await choose(page, "לימוד", "סיפורים", name);
      const story = page.getByRole("region", { name });
      await expect(story).toBeVisible();
      await fits(page);
      await shot(page, `story-${i}-1`);
      const on = button(page, "הבא");
      while (await on.count()) {
        await on.click();
        await fits(page);
      }
      await expect(story.getByText("ומה באמת?")).toBeVisible();
      await shot(page, `story-${i}-2`);
      await button(page, "הקודם").click();
      await expect(story.getByText("ככה סיפרו היוונים")).toBeVisible();
      if (i) await page.goBack();
      else await button(page, "לסגור").click();
      await expect(story).toBeHidden();
    }
    await button(page, "הגדרות").click();
    await choose(page, "לימוד", "מבחן");
    await expect(page.locator(".bf-mix")).toBeVisible(slow);
    await page.waitForTimeout(2500);
    await fits(page);
    await shot(page, "test-1");
    for (let i = 0; i < 5; i++) {
      const [, asked] = (await page.locator(".bf-ask p").first().innerText()).match(/(\d+)/) ?? [];
      const text = await page.locator(".bf-ask p").first().innerText();
      const n = Number(asked);
      const tin = text.includes("ביחד") ? n / 10 : text.includes("חלקי נחושת") ? n / 9 : n;
      // The first one is wrong on purpose.
      await cast(
        page,
        i ? tin * 9 : text.includes("חלקי נחושת") ? n : 9,
        i ? tin : text.includes("חלקי בדיל") ? n : 9,
      );
      await pour(page);
      await expect(page.locator('.bf-ask[data-told="right"], .bf-ask[data-told="wrong"]')).toBeVisible(slow);
      await button(page, "הלאה").click();
    }
    await expect(page.getByRole("heading", { name: "4 מתוך 5 לוחות החזיקו" })).toBeVisible(slow);
    await fits(page);
    await shot(page, "test-2");
    expect(errors).toEqual([]);
  });

  test("the collection is a sky: every card is a star, and what belongs together is tied", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const hold = (cards: string[]) =>
      page.addInitScript((all) => {
        if (!sessionStorage.getItem("held")) localStorage.setItem("brainy.keep.cards", JSON.stringify(all));
        sessionStorage.setItem("held", "yes");
      }, cards);
    await hold(["greece/hephaestus", "greece/talos", "greece/cyclopes", "greece/prometheus"]);
    await page.goto("/#/game/bronze-forge");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await button(page, "הגדרות").click();
    await choose(page, "לימוד", "האוסף");
    const sky = page.getByRole("region", { name: "האוסף" });
    await expect(sky.getByText("4 קלפים, 3 קשרים")).toBeVisible(slow);
    await expect(sky.getByText("הפייסטוס בנה את טאלוס")).toBeVisible();
    await page.waitForTimeout(2200);
    await fits(page);
    await shot(page, "sky");
    for (const name of ["טאלוס", "הקיקלופים", "פרומתאוס"]) {
      await sky.getByRole("button", { name, exact: true }).click();
      const one = page.getByRole("region", { name });
      await expect(one).toBeVisible();
      await page.waitForTimeout(900);
      await fits(page);
      await shot(
        page,
        `card-${name === "טאלוס" ? "talos" : name === "פרומתאוס" ? "prometheus" : "cyclopes"}`,
      );
      const turn = one.locator("button.b-flip");
      if (await turn.count()) await turn.click();
      await page.waitForTimeout(900);
      if (name === "פרומתאוס") await shot(page, "card-back-prometheus");
      await page.goBack();
      await expect(sky).toBeVisible();
    }
    await button(page, "חזרה למשחק").click();
    await expect(sky).toBeHidden();
    expect(errors).toEqual([]);
  });

  test("from the square through its gate, and without 3D", async ({ page }) => {
    test.skip(test.info().project.name !== "galaxy-a16", "once is enough");
    await page.goto("/#/place/square");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await button(page, "מפה").click();
    await shot(page, "map-near");
    await page.getByRole("button", { name: "כל העולם" }).click();
    await page.waitForTimeout(800);
    await shot(page, "map-wide");
    await page.getByRole("button", { name: /^הנפחייה/ }).click();
    await expect(page.getByRole("heading", { name: "הנפחייה של הפייסטוס" })).toBeVisible(slow);

    await page.addInitScript(() => {
      HTMLCanvasElement.prototype.getContext = () => null;
    });
    await page.goto("/#/game/bronze-forge");
    await page.reload();
    await button(page, "יוצקים ברונזה").click();
    await says(page, /מבקש נחושת/);
    await fits(page);
    await shot(page, "flat");
  });
});
