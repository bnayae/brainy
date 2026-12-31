import { expect, type Page, test } from "@playwright/test";
import { onStage } from "./gate";
import { help } from "./menu";
import { act, action, button, fits, send, slow, thumb, shot as took } from "./yard";

// Nobody is ever stuck: from every state one can walk, and one can leave. And whoever leaves takes the music along.
const shot = (page: Page, name: string) => took(page, `free-${name}`);
const map = (page: Page) => page.getByRole("dialog", { name: "מפה" });
const phone = () => test.info().project.name !== "desktop";

async function open(page: Page, game: string) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    localStorage.setItem("brainy.street.level", "0");
    localStorage.setItem("brainy.demo.geometry-fields", "half road cross peak");
    // What is heard: the clips of the band are long, and the sounds of the game are made on the spot.
    const all = { playing: new Set<unknown>(), contexts: new Set<AudioContext>() };
    Object.assign(window, { heard: all });
    const { start, stop } = AudioBufferSourceNode.prototype;
    AudioBufferSourceNode.prototype.start = function (...a: number[]) {
      if ((this.buffer?.duration ?? 0) > 4) {
        all.playing.add(this);
        all.contexts.add(this.context as AudioContext);
        this.addEventListener("ended", () => all.playing.delete(this));
      }
      return start.apply(this, a as [number]);
    };
    AudioBufferSourceNode.prototype.stop = function (...a: number[]) {
      all.playing.delete(this);
      return stop.apply(this, a as [number]);
    };
  });
  await page.goto(`/#/game/${game}`);
  await expect(page.locator(".b-loading")).toBeHidden(slow);
  return errors;
}
const playing = (page: Page) =>
  page.evaluate(() => (window as unknown as { heard: { playing: Set<unknown> } }).heard.playing.size);
const contexts = (page: Page) =>
  page.evaluate(() =>
    [...(window as unknown as { heard: { contexts: Set<AudioContext> } }).heard.contexts].map((c) => c.state),
  );
const who = async (page: Page) =>
  ((await page.locator(".ga-play").getAttribute("data-who")) ?? "").split(" ").map(Number);
/** Walks for a moment, and the explorer is somewhere else. */
async function walk(page: Page, x: 1 | -1 = -1) {
  await thumb(page);
  const [from = 0] = await who(page);
  const moved = () =>
    expect.poll(async () => Math.abs(((await who(page))[0] ?? 0) - from), slow).toBeGreaterThan(12);
  if (!phone()) {
    // The letters walk in every state. The arrows turn the pages of a demonstration.
    const key = x > 0 ? "KeyD" : "KeyA";
    await page.keyboard.down(key);
    await moved();
    await page.keyboard.up(key);
    return;
  }
  const box = await page.locator(".b-stick").boundingBox();
  if (!box) throw new Error("no stick");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + x * 50, box.y + box.height / 2, { steps: 3 });
  await moved();
  await page.mouse.up();
}
/** How many tiles this floor has, from its description. */
async function area(page: Page) {
  const words = await page.locator(".ga-ask .ga-heard").innerText();
  const [h = 0, w = 0] = (words.replace("שורה אחת", "1").match(/\d+/g) ?? []).map(Number);
  return h * w;
}
async function hit(page: Page) {
  await send(page, await area(page));
  await act(page);
  await expect(page.getByText(/^בול!/)).toBeVisible(slow);
}

test.setTimeout(600_000);
test.use({ actionTimeout: 90_000 });

test("the concert ends when one walks, goes on, opens the map or leaves the app", async ({ page }) => {
  const music = page.waitForResponse(/\.mp3$/, slow);
  const errors = await open(page, "geometry-areas");
  await onStage(page);
  expect((await music).ok()).toBe(true);
  // One moment to unpack it.
  await page.waitForTimeout(4000);

  await hit(page);
  await expect.poll(() => playing(page), slow).toBe(1);
  await page.waitForTimeout(1500);
  await fits(page);
  await shot(page, "1-concert");
  await walk(page);
  expect(await playing(page)).toBe(0);
  // What was told stays, the circles are gone, and the picture is back.
  await expect(page.getByText(/^בול!/)).toBeVisible();
  await expect(button(page, "העיגול של כמות האור")).toHaveCount(0);
  await page.waitForTimeout(2500);
  await fits(page);
  await shot(page, "2-walked");

  await button(page, /^(לרחבה הבאה|לשלב הבא.*)$/).click();
  await onStage(page);
  await page.waitForTimeout(6000);
  await hit(page);
  await expect.poll(() => playing(page), slow).toBe(1);
  // In the background nothing is heard, and coming back goes on from there.
  const hide = (hidden: boolean) =>
    page.evaluate((h) => {
      Object.defineProperty(document, "hidden", { configurable: true, get: () => h });
      document.dispatchEvent(new Event("visibilitychange"));
    }, hidden);
  await hide(true);
  await expect.poll(() => contexts(page)).toEqual(expect.arrayContaining(["suspended"]));
  await hide(false);
  await expect.poll(() => contexts(page)).toEqual(expect.not.arrayContaining(["suspended"]));
  await button(page, "מפה").click();
  await expect(map(page)).toBeVisible(slow);
  expect(await playing(page)).toBe(0);
  await button(page, "להמשיך").click();
  await expect(map(page)).toBeHidden();
  await expect(page.getByText(/^בול!/)).toBeVisible();
  await button(page, /^(לרחבה הבאה|לשלב הבא.*)$/).click();
  await onStage(page);
  await page.waitForTimeout(6000);
  await hit(page);
  await expect.poll(() => playing(page), slow).toBe(1);
  // While the camera is with the band the sign isn't there to be pressed. Whoever walks sees it again.
  await expect(button(page, "השלט אל השדות")).toBeHidden(slow);
  await walk(page);
  expect(await playing(page)).toBe(0);
  await button(page, "השלט אל השדות").click();
  await expect(page).toHaveURL(/geometry-fields$/, slow);
  expect(await playing(page)).toBe(0);
  expect(errors).toEqual([]);
});

test("after a miss, in the steps and with the map: one walks, leaves, and finds it waiting", async ({
  page,
}) => {
  const errors = await open(page, "geometry-areas");
  await onStage(page);
  const n = await area(page);
  await send(page, n + 1);
  await act(page);
  await expect(page.locator('.ga-ask[data-told="missed"]')).toBeVisible(slow);
  await page.waitForTimeout(600);
  await fits(page);
  await walk(page);
  // Coming into a circle is another try.
  await button(page, "לנסות שוב").click();
  await help(page, "איך מחשבים?");
  await expect(page.getByRole("img", { name: "צעד 1 מתוך 4" })).toBeVisible(slow);
  await page.waitForTimeout(1500);
  await fits(page);
  await shot(page, "3-steps");
  await walk(page, 1);
  await expect(page.getByRole("img", { name: "צעד 1 מתוך 4" })).toBeVisible();

  // The map lies over the steps, and going back closes only the map.
  await button(page, "מפה").click();
  await expect(map(page).getByText("הרחבה שלך עוד מחכה לאור")).toBeVisible(slow);
  await page.goBack();
  await expect(map(page)).toBeHidden();
  await expect(page.getByRole("img", { name: "צעד 1 מתוך 4" })).toBeVisible();
  await page.goBack();
  await onStage(page);

  await button(page, "מפה").click();
  await expect(map(page)).toBeVisible(slow);
  await page.waitForTimeout(500);
  await clear(page);
  await shot(page, "4-map");
  await map(page).getByRole("button", { name: "כל העולם" }).click();
  await clear(page);
  await shot(page, "5-map-world");
  await button(page, "להמשיך עם עזרה").click();
  await expect(page.getByRole("img", { name: "צעד 1 מתוך 4" })).toBeVisible(slow);
  await button(page, "לדלג").click();
  await onStage(page);

  // To another game, and there the first one says that it waits. Also after the app was closed.
  await button(page, "מפה").click();
  await map(page)
    .getByRole("button", { name: /^השדות/ })
    .click();
  await expect(page).toHaveURL(/geometry-fields$/, slow);
  await expect(page.locator(".b-loading")).toBeHidden(slow);
  await page.reload();
  await expect(page.locator(".b-loading")).toBeHidden(slow);
  await button(page, "מפה").click();
  await expect(map(page).getByRole("button", { name: /^רחבות האור.*מחכה לך/ })).toBeVisible(slow);
  await page.waitForTimeout(500);
  await clear(page);
  await shot(page, "6-waits");
  await map(page)
    .getByRole("button", { name: /^רחבות האור/ })
    .click();
  await onStage(page);
  // The very same floor.
  expect(await area(page)).toBe(n);
  expect(errors).toEqual([]);
});
/** On the map no pin lies under what waits below, or under another pin. */
async function clear(page: Page) {
  const over = await map(page).evaluate((m) => {
    const all = [...m.querySelectorAll(".wm-pins > button, .wm-land > button, .wm-mid, header")].map((e) => ({
      name: e.textContent ?? "",
      b: e.getBoundingClientRect(),
    }));
    return all.flatMap((x, i) =>
      all
        .slice(i + 1)
        .filter(
          ({ b }) =>
            x.b.left < b.right - 2 &&
            b.left < x.b.right - 2 &&
            x.b.top < b.bottom - 2 &&
            b.top < x.b.bottom - 2,
        )
        .map((y) => `${x.name} on ${y.name}`),
    );
  });
  expect(over).toEqual([]);
}

test("in a low window, as inside another app, the stick is free in every state", async ({ page }) => {
  test.skip(!phone(), "for a phone");
  const up = test.info().project.name === "galaxy-a16";
  await page.setViewportSize(up ? { width: 360, height: 553 } : { width: 700, height: 266 });
  const errors = await open(page, "geometry-fields");
  await expect(page.getByRole("heading", { name: /^כמה מנות מים צריך/ })).toBeVisible(slow);
  await page.waitForTimeout(3000);
  await fits(page);
  await shot(page, "7-low-ask");
  const words = (await page.locator(".ga-ask .ga-heard").textContent()) ?? "";
  const [w = 0, h = 0] = (words.match(/\d+/g) ?? []).map(Number);
  await send(page, w * h);
  await act(page);
  await expect(page.locator('.ga-ask[data-told="missed"]')).toBeVisible(slow);
  await page.waitForTimeout(2500);
  await fits(page);
  await shot(page, "8-low-missed");
  await walk(page);
  await button(page, "לנסות שוב").click();
  await send(page, (w * h) / 2);
  await act(page);
  await expect(page.locator(".ga-reason")).toHaveCount(3, slow);
  await page.waitForTimeout(2500);
  await fits(page);
  await shot(page, "9-low-why");
  await walk(page);
  await page.locator(".ga-reason").filter({ hasText: / : 2$/ }).first().click();
  await expect(page.locator(".b-next")).toBeVisible(slow);
  await page.waitForTimeout(1500);
  await fits(page);
  await shot(page, "10-low-told");
  await walk(page, 1);
  await help(page, "איך מחשבים?");
  await expect(page.getByRole("img", { name: /^צעד 1 מתוך/ })).toBeVisible(slow);
  await page.waitForTimeout(3000);
  await fits(page);
  await shot(page, "11-low-steps");
  await walk(page);
  await button(page, "מפה").click();
  await expect(map(page)).toBeVisible(slow);
  await page.waitForTimeout(600);
  await clear(page);
  await shot(page, "12-low-map");
  await page.keyboard.press("Escape");
  await expect(map(page)).toBeHidden();
  await expect(action(page).or(page.locator(".b-next"))).toBeVisible();
  expect(errors).toEqual([]);
});

test("in the street of roofs too: after an answer one walks to the gate, and the map is there", async ({
  page,
}) => {
  const errors = await open(page, "geometry-triangles");
  await expect(page.getByRole("heading", { name: /^איזה גג הוא משולש/ })).toBeVisible(slow);
  // One of the three is right, and the others are told kindly.
  for (const side of ["השמאלי", "האמצעי", "הימני"]) {
    const circle = page.getByRole("button", { name: new RegExp(`^הגג ${side}`) });
    if ((await circle.getAttribute("aria-disabled")) === "true") continue;
    await circle.click();
    await act(page);
    await expect(page.getByText(/^(נכון!|לא הפעם)/)).toBeVisible(slow);
    await page.waitForTimeout(1200);
    await thumb(page);
    await shot(page, `13-roofs-${side}`);
    if (await page.getByText(/^נכון!/).count()) break;
    await page.locator(".b-next .b-button").first().click();
    // After two misses one like it is solved together, and that can be left too.
    const back = button(page, "בחזרה למשימה");
    if (await back.count()) await back.click();
  }
  const gate = button(page, "אל רחבות האור");
  if (await gate.count()) await gate.click();
  await button(page, "מפה").click();
  await expect(map(page).getByText("הגגות שלך עוד מחכים לתשובה")).toBeVisible(slow);
  await page.waitForTimeout(500);
  await clear(page);
  await shot(page, "14-roofs-map");
  await map(page)
    .getByRole("button", { name: /^רחבות האור/ })
    .click();
  await onStage(page);
  expect(errors).toEqual([]);
});
