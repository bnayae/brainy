import { expect, type Page, test } from "@playwright/test";
import { onStage } from "./gate";
import { choose, stand } from "./menu";

const slow = { timeout: 90_000 };
const shot = (page: Page, name: string) =>
  page.screenshot({ path: `shots/${test.info().project.name}-menu-${name}.png` });
const menu = (page: Page) => page.getByRole("region", { name: "הגדרות" });
const field = (page: Page) => page.getByRole("textbox", { name: "חיפוש בתפריט" });
const sign = (page: Page, topic: string) =>
  menu(page)
    .locator(".b-sign")
    .and(page.getByRole("button", { name: new RegExp(`^${topic}(:|$)`) }));
const topics = ["לימוד", "שיתוף", "דמות", "צליל", "מראה", "הסברים"];
const results = (page: Page) => page.getByRole("group", { name: "חיפוש" }).getByRole("button");

/** Nothing of the menu runs off the screen, is cut, lies on another part of it, or is too small for a small finger. */
async function whole(page: Page) {
  await stand(page);
  const wrong = await page.evaluate(() => {
    const out: string[] = [];
    const parts = [...document.querySelectorAll<HTMLElement>(".b-menu-top > *, .b-sign, .b-hang")];
    const name = (e: HTMLElement) => e.getAttribute("aria-label") ?? e.textContent ?? e.className;
    const list = document.querySelector(".b-hang ul")?.getBoundingClientRect();
    for (const e of document.querySelectorAll<HTMLElement>(
      ".b-menu button:not(.b-menu-out), .b-find input",
    )) {
      const b = e.getBoundingClientRect();
      if (Math.min(b.width, b.height) < 44.9) out.push(`small: ${name(e)} ${b.width}x${b.height}`);
      if (b.left < -1 || b.right > innerWidth + 1) out.push(`off the side: ${name(e)}`);
      if (!e.closest(".b-hang") && (b.top < -1 || b.bottom > innerHeight + 1)) out.push(`off: ${name(e)}`);
    }
    if (list && list.bottom > innerHeight) out.push("the list goes under the screen");
    for (const e of document.querySelectorAll<HTMLElement>(
      ".b-sign b, .b-sign small, .b-slat span, .b-hang h2, .b-hang h2 small, .b-menu-top .b-button",
    ))
      if (
        e.checkVisibility({ visibilityProperty: true }) &&
        e.scrollWidth > e.clientWidth + 1 &&
        e.clientWidth
      )
        out.push(`cut: ${name(e)}`);
    for (const [i, x] of parts.entries())
      for (const y of parts.slice(i + 1)) {
        const [a, b] = [x.getBoundingClientRect(), y.getBoundingClientRect()];
        const [w, h] = [
          Math.min(a.right, b.right) - Math.max(a.left, b.left),
          Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top),
        ];
        // The signs hang a little crooked, one close to the other.
        if (w > 1 && h > 7) out.push(`${name(x)} on ${name(y)}`);
      }
    return out;
  });
  expect(wrong).toEqual([]);
}
async function open(page: Page, look = "city", address = "/#/game/geometry-triangles") {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript((skin) => {
    if (!localStorage.getItem("brainy.skin")) localStorage.setItem("brainy.skin", skin);
    localStorage.setItem("brainy.street.detail", "0");
    // In a world that is drawn slowly a picture stands for several steps: pace.ts.
    Object.assign(window, { brainySteps: 4 });
  }, look);
  await page.goto(address);
  await expect(page.locator(".b-loading")).toBeHidden(slow);
  await page.getByRole("button", { name: "הגדרות" }).click();
  await expect(menu(page)).toBeVisible();
  return errors;
}

/** A recognizer that says what the test tells it to, as the browser's own would. */
const recognizer = (page: Page) =>
  page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    w.SpeechRecognition = class {
      onstart?: () => void;
      onresult?: (e: unknown) => void;
      onerror?: (e: { error: string }) => void;
      onend?: () => void;
      start() {
        w.say = (said: string, isFinal: boolean) => {
          this.onresult?.({ results: [Object.assign([{ transcript: said }], { isFinal })] });
          if (isFinal) this.onend?.();
        };
        w.fail = (error: string) => {
          this.onerror?.({ error });
          this.onend?.();
        };
        setTimeout(() => this.onstart?.());
      }
      abort() {}
    };
  });
const tell = (page: Page, said: string, last: boolean) =>
  page.evaluate(([s, l]) => (window as unknown as { say(s: string, l: boolean): void }).say(s, l), [
    said,
    last,
  ] as const);

test.describe("the signs", () => {
  test.setTimeout(300_000);
  test.use({ actionTimeout: 60_000 });

  for (const [look, address] of [
    ["city", "/#/game/geometry-triangles"],
    ["sketch", "/#/game/geometry-triangles"],
    ["city", "/#/game/geometry-areas"],
    ["city", "/#/game/geometry-fields"],
  ] as const)
    test(`every sign opens its own choices, and all of them are whole: ${look} ${address}`, async ({
      page,
    }) => {
      const errors = await open(page, look, address);
      const at = `${look}${address.replace("/#/game/geometry", "")}`;
      await whole(page);
      await shot(page, `${at}-signs`);
      // Going somewhere is what the map is for.
      await expect(sign(page, "מקום")).toHaveCount(0);
      for (const [i, topic] of topics.entries()) {
        await sign(page, topic).click();
        await expect(page.getByRole("group", { name: topic })).toBeVisible();
        // Only this one is open, and the others are still there.
        await expect(menu(page).getByRole("group")).toHaveCount(1);
        // The bag of the fields has nothing to choose from, so it opens at once and isn't one of these. One's own area too.
        const bag = address.endsWith("-fields") ? 1 : 0;
        // One's own area opens a page, and the languages are there in a build that has more than one.
        const more = 1 + ((process.env.VITE_LANGUAGES ?? "he,en").includes(",") ? 1 : 0);
        await expect(menu(page).locator(".b-sign")).toHaveCount(topics.length + more + bag);
        await whole(page);
        await shot(page, `${at}-${i}`);
      }
      await choose(page, "לימוד", address === "/#/game/geometry-triangles" ? "איך עונים" : "אימון");
      await expect(page.getByRole("group", { name: /^לימוד: / })).toBeVisible();
      await whole(page);
      await shot(page, `${at}-inside`);
      // One step at a time, on the screen and with the button of the phone.
      await menu(page).getByRole("button", { name: "חזרה" }).click();
      await expect(page.getByRole("group", { name: "לימוד", exact: true })).toBeVisible();
      // The menu may still be taking its own step back. `goBack` first asks where the history is and only then moves, so
      // between the two it can land where the menu already is. The button of the phone does both at once, as here.
      await page.evaluate(() => history.back());
      await expect(menu(page).getByRole("group")).toHaveCount(0);
      await expect(menu(page)).toBeVisible();
      await page.goBack();
      await expect(menu(page)).toBeHidden();
      await expect(page.getByRole("button", { name: "הגדרות" })).toBeVisible();
      expect(errors).toEqual([]);
    });

  test("the look, the sound and the explanations change in the middle of a task, and it goes on", async ({
    page,
  }) => {
    test.skip(test.info().project.name !== "galaxy-a16", "the same in every size");
    const errors = await open(page, "city", "/#/game/geometry-areas");
    // At once, as a hasty finger does on a slow phone: it closes the menu, and doesn't leave the game.
    await page.goBack();
    await expect(menu(page)).toBeHidden();
    const task = () => page.locator(".ga-ask .ga-heard").innerText();
    const before = await task();
    await page.getByRole("button", { name: "הגדרות" }).click();
    await choose(page, "צליל", "שקט");
    await choose(page, "הסברים", "מוצגים");
    await choose(page, "מראה", "סקיצה");
    // Another look builds another world, and the menu makes room for it.
    await expect(menu(page)).toBeHidden();
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    expect(await task()).toBe(before);
    await page.getByRole("button", { name: "הגדרות" }).click();
    for (const [topic, now] of [
      ["צליל", "שקט"],
      ["הסברים", "מוצגים"],
      ["מראה", "סקיצה"],
    ] as const)
      await expect(sign(page, topic)).toHaveAccessibleName(`${topic}: ${now}`);
    expect(errors).toEqual([]);
  });

  test("a phone with a low screen, and one with bigger letters", async ({ page }) => {
    test.skip(test.info().project.name !== "galaxy-a16", "a matter of an upright phone");
    await open(page);
    await page.setViewportSize({ width: 360, height: 592 });
    await sign(page, "לימוד").click();
    await whole(page);
    await shot(page, "low");
    await page.setViewportSize({ width: 360, height: 780 });
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "130%";
    });
    await whole(page);
    await shot(page, "big-letters");
    await page.goBack();
    await whole(page);
  });

  test("the search forgives mistakes, understands a sentence, and does what was chosen", async ({ page }) => {
    const errors = await open(page);
    await field(page).fill("סקיצא");
    await expect(results(page)).toHaveText([/^סקיצה/]);
    await whole(page);
    await shot(page, "search");
    await field(page).fill("פיצה");
    await expect(page.getByText(/^אפשר לנסות: /)).toBeVisible();
    await whole(page);
    await shot(page, "search-nothing");
    await page.getByRole("button", { name: "לנקות את החיפוש" }).click();
    await expect(field(page)).toHaveValue("");
    // The menu stays open, and shows what was chosen in its own sign.
    await field(page).fill("בלי צליל");
    await page.keyboard.press("Enter");
    await expect(sign(page, "צליל")).toHaveAttribute("aria-expanded", "true");
    await expect(
      page.getByRole("group", { name: "צליל" }).getByRole("button", { name: /^שקט/ }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(await page.evaluate(() => localStorage.getItem("brainy.sound"))).toBe("off");
    // The one press for the sound brings it back.
    await menu(page).getByRole("button", { name: "צליל", exact: true }).click();
    await expect(sign(page, "צליל")).toHaveAccessibleName("צליל: פועל");
    // To another place, and one step back is where one came from.
    await field(page).fill("תעביר אותי לרחבות האור");
    await results(page).first().click();
    await onStage(page);
    await expect(menu(page)).toBeHidden();
    await page.goBack();
    await expect(page.getByRole("heading", { name: /^איזה גג הוא משולש/ })).toBeVisible(slow);
    expect(errors).toEqual([]);
  });

  test("said and not typed: what was understood waits for a V, and an X listens again", async ({ page }) => {
    test.skip(!process.env.VITE_VOICE, "the site for players doesn't listen");
    await recognizer(page);
    const errors = await open(page);
    const say = (said: string, last: boolean) => tell(page, said, last);
    const mic = page.getByRole("button", { name: "חיפוש בקול" });
    const yes = page.getByRole("button", { name: "כן, לבצע" });
    await mic.click();
    await expect(page.getByText("מקשיבים, אפשר לדבר")).toBeVisible();
    await whole(page);
    await shot(page, "voice-1-listens");
    await say("אני רוצה את", false);
    await expect(yes).toHaveCount(0);
    await say("אני רוצה את הבונה", false);
    await expect(yes).toBeVisible();
    await whole(page);
    await shot(page, "voice-2-words");
    await page.waitForTimeout(400);
    await page.getByRole("button", { name: "לא, להקשיב שוב" }).click();
    await expect(page.getByText("מקשיבים, אפשר לדבר")).toBeVisible();
    // Not the last words yet: after them a slow computer could wait long enough to say yes by itself.
    await say("גולשת הגגות", false);
    await page.waitForTimeout(400);
    await shot(page, "voice-3-understood");
    await yes.click();
    await expect(sign(page, "דמות")).toHaveAccessibleName("דמות: גולשת הגגות");
    // Waiting says yes by itself, but not to what would be lost.
    await mic.click();
    await expect(page.getByText("מקשיבים, אפשר לדבר")).toBeVisible();
    await say("מבחן", true);
    await page.waitForTimeout(5000);
    await expect(yes).toBeVisible();
    await whole(page);
    await shot(page, "voice-4-loses");
    await page.goBack();
    await mic.click();
    await expect(page.getByText("מקשיבים, אפשר לדבר")).toBeVisible();
    await say("בלי צליל", true);
    await expect(sign(page, "צליל")).toHaveAccessibleName("צליל: שקט", slow);
    await mic.click();
    await expect(page.getByText("מקשיבים, אפשר לדבר")).toBeVisible();
    await page.evaluate(() => (window as unknown as { fail(e: string): void }).fail("not-allowed"));
    await expect(page.getByText(/^אין רשות למיקרופון/)).toBeVisible();
    await whole(page);
    await shot(page, "voice-5-denied");
    await page.getByRole("button", { name: "להקליד" }).click();
    await expect(field(page)).toBeFocused();
    expect(errors).toEqual([]);
  });

  test("the square listens too", async ({ page }) => {
    test.skip(!process.env.VITE_VOICE, "the site for players doesn't listen");
    await recognizer(page);
    const errors = await open(page, "city", "/");
    await page.getByRole("button", { name: "חיפוש בקול" }).click();
    await expect(page.getByText("מקשיבים, אפשר לדבר")).toBeVisible();
    await tell(page, "סקיצה", false);
    await whole(page);
    // A slow computer draws the square for too long to wait until everything stands still.
    await page.getByRole("button", { name: "כן, לבצע" }).click({ force: true });
    await expect(sign(page, "מראה")).toHaveAccessibleName("מראה: סקיצה");
    expect(errors).toEqual([]);
  });

  test("only with the keyboard", async ({ page }) => {
    test.skip(test.info().project.name !== "desktop", "a keyboard belongs to a computer");
    const errors = await open(page);
    await expect(menu(page).getByRole("button", { name: "חזרה" })).toBeFocused();
    await sign(page, "הסברים").focus();
    await page.keyboard.press("Enter");
    await page
      .getByRole("group", { name: "הסברים" })
      .getByRole("button", { name: /^מוצגים/ })
      .focus();
    await page.keyboard.press("Space");
    await expect(sign(page, "הסברים")).toHaveAccessibleName("הסברים: מוצגים");
    await page.keyboard.press("Escape");
    await expect(menu(page).getByRole("group")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(menu(page)).toBeHidden();
    await expect(page.getByRole("button", { name: "הגדרות" })).toBeFocused();
    expect(errors).toEqual([]);
  });
});
