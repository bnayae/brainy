import { expect, type Page, test } from "@playwright/test";
import { onStage, still } from "./gate";
import { help } from "./menu";
import { act, action, button, fits, send, slow, take, thumb, shot as took, wayOf, ways } from "./yard";

// Nobody is ever stuck: from every state one can walk, and one can leave. And whoever leaves takes the music along.
const shot = (page: Page, name: string) => took(page, `free-${name}`);
const map = (page: Page) => page.getByRole("dialog", { name: "מפה" });
const phone = () => test.info().project.name !== "desktop";

async function open(page: Page, game: string) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    localStorage.setItem("brainy.street.detail", "0");
    // In a world that is drawn slowly a picture stands for several steps: pace.ts.
    Object.assign(window, { brainySteps: 4 });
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
/** One finger on the screen itself, as a hand on a phone, or the mouse of a computer. */
async function finger(page: Page) {
  if (!phone())
    return {
      tap: (x: number, y: number) => page.mouse.click(x, y),
      down: async (x: number, y: number) => {
        await page.mouse.move(x, y);
        await page.mouse.down();
      },
      slide: async (from: readonly [number, number], to: readonly [number, number]) => {
        await page.mouse.move(...from);
        await page.mouse.down();
        await page.mouse.move(...to);
      },
      move: (x: number, y: number) => page.mouse.move(x, y),
      up: () => page.mouse.up(),
    };
  const cdp = await page.context().newCDPSession(page);
  const send = (type: "touchStart" | "touchMove" | "touchEnd", ...at: number[]) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: at.length ? [{ x: at[0] as number, y: at[1] as number }] : [],
    });
  return {
    // Both are on their way at once, so a slow page doesn't make a held press of it.
    tap: (x: number, y: number) => Promise.all([send("touchStart", x, y), send("touchEnd")]),
    down: (x: number, y: number) => send("touchStart", x, y),
    // A finger that is already on its way when it touches, for the same reason.
    slide: (from: readonly [number, number], to: readonly [number, number]) =>
      Promise.all([send("touchStart", ...from), send("touchMove", ...to)]),
    move: (x: number, y: number) => send("touchMove", x, y),
    up: () => send("touchEnd"),
  };
}
/** Another try after a miss. Whoever walked into a circle meanwhile began it by that alone, and then there is no button. */
async function again(page: Page) {
  const missed = page.locator('.ga-ask[data-told="missed"]');
  await expect(async () => {
    if (await missed.count()) await button(page, "לנסות שוב").click({ timeout: 10_000 });
    await expect(missed).toHaveCount(0, { timeout: 5000 });
  }).toPass(slow);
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
  const music = page.waitForResponse(/\.m4a$/, slow);
  const errors = await open(page, "geometry-areas");
  await onStage(page);
  const clip = await music;
  expect(clip.ok()).toBe(true);
  // It isn't enough that it came: this browser can play it.
  const seconds = await page.evaluate(async (url) => {
    const sound = await (await fetch(url)).arrayBuffer();
    return (await new OfflineAudioContext(2, 1, 44_100).decodeAudioData(sound)).duration;
  }, clip.url());
  expect(seconds).toBeGreaterThan(20);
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
  await again(page);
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
    const all = [
      ...m.querySelectorAll(".wm-pins > button:not(.wm-me, [data-gone]), .wm-land > button, .wm-mid, header"),
    ].map((e) => ({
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
  await again(page);
  await send(page, (w * h) / 2);
  await act(page);
  await expect(ways(page)).toHaveCount(3, slow);
  await page.waitForTimeout(2500);
  await fits(page);
  await shot(page, "9-low-why");
  await walk(page);
  await take(page, wayOf(page, / : 2$/));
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

test("the amount: a finger that goes around turns it, and the numbers are pressed as before", async ({
  page,
}) => {
  const errors = await open(page, "geometry-areas");
  await button(page, "העיגול של כמות האור").click();
  await expect(button(page, "העיגול של כמות האור")).toHaveAttribute("aria-pressed", "true", slow);
  await act(page);
  const control = page.locator(".b-amount");
  await expect(control).toBeVisible(slow);
  await expect(page.locator(".b-stick")).toHaveCount(0);
  await page.waitForTimeout(1500);
  await fits(page);
  const box = await control.boundingBox();
  if (!box) throw new Error("no control");
  const [cx, cy, r] = [box.x + box.width / 2, box.y + box.height / 2, box.width * 0.43];
  const at = (deg: number) =>
    [cx + Math.sin((deg * Math.PI) / 180) * r, cy - Math.cos((deg * Math.PI) / 180) * r] as const;
  const amount = page.locator(".ga-play > .ga-heard");
  const set = (n: number) => expect(amount).toHaveText(new RegExp(` ${n}$`), slow);
  const hand = await finger(page);
  let now = 0;
  const around = async (to: number) => {
    while (now !== to) {
      now += Math.sign(to - now) * Math.min(6, Math.abs(to - now));
      await hand.move(...at(now));
    }
  };
  await still(page, () => who(page));
  const place = await who(page);
  now = 24;
  await hand.slide(at(0), at(now));
  await around(90);
  // Where a picture takes longer than a press is held, the ten under the finger was counted before it moved.
  await expect(amount).toHaveText(/ [123]0$/, slow);
  const more = Number((await amount.innerText()).match(/\d+/)?.[0]) - 10;
  // All the way around, over all four numbers, and none of them was pressed.
  await around(360);
  await set(40 + more);
  await shot(page, "13-amount-turned");
  await around(180);
  await set(20 + more);
  // Less than nothing there isn't, and from there it goes up again at once.
  await around(-360);
  await set(0);
  await around(-270);
  await set(10);
  await hand.up();
  await page.waitForTimeout(1500);
  await set(10);
  // Pressed, as before.
  for (const [deg, n] of [
    [0, 20],
    [90, 21],
    [180, 11],
    [270, 10],
  ] as const) {
    await hand.tap(...at(deg));
    await set(n);
  }
  // Whoever plays stood there all the time.
  const [x = 0, y = 0] = await who(page);
  expect(Math.hypot(x - (place[0] ?? 0), y - (place[1] ?? 0))).toBeLessThan(6);
  await fits(page);
  if (phone()) {
    const up = test.info().project.name === "galaxy-a16";
    await page.setViewportSize(up ? { width: 360, height: 553 } : { width: 700, height: 266 });
    await page.waitForTimeout(1500);
    await fits(page);
    await shot(page, "14-amount-low");
  }
  expect(errors).toEqual([]);
});
