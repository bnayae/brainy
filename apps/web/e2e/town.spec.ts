import { readFileSync } from "node:fs";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { askedFor, looksFor } from "./globe";
import { byMap } from "./menu";
import { pace, quick } from "./pace";
import { type Fake, phone } from "./phone";
import { clear, comes, looksAtAnother, showStick, where } from "./walk";
import { before, knows, shelves } from "./words";

const slow = { timeout: 90_000 };
const shot = async (page: Page, name: string) => {
  await page.screenshot({ path: `shots/${test.info().project.name}-town-${name}.png` });
};
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });
const at = async (page: Page, title: string) => {
  // On a narrow screen a task takes the place of the name, so it is looked for and not looked at.
  await expect(page.locator(".b-frame h1")).toHaveText(title, slow);
  await expect(page.locator(".b-loading")).toBeHidden(slow);
};
/** Nothing runs off the screen, and what is pressed is big enough for a small finger. */
async function fits(page: Page) {
  // What is still on its way in has no size yet.
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().endTime !== Number.POSITIVE_INFINITY)
        .map((a) => a.finished.catch(() => {})),
    ),
  );
  const size = page.viewportSize() as { width: number; height: number };
  // All of them in one look: she may still come to a stop, and then a sign that is counted goes away before its turn.
  const all = await page.getByRole("button").evaluateAll((buttons) =>
    buttons
      .filter((b) => b.checkVisibility())
      .map((b) => {
        const { x, width, height } = b.getBoundingClientRect();
        return { name: b.getAttribute("aria-label") ?? b.textContent ?? "", x, width, height };
      }),
  );
  expect(all.length).toBeGreaterThan(0);
  for (const { name, x, width, height } of all) {
    expect(Math.min(width, height), name).toBeGreaterThanOrEqual(47.9);
    expect(x, name).toBeGreaterThanOrEqual(0);
    expect(x + width, name).toBeLessThanOrEqual(size.width);
  }
}
/** Runs until the player stands at a gate: with the thumb on the stick of a phone, and with the keys of a computer. */
const runTo = (page: Page, x: 0 | 1, y: 0 | -1, gate: string) => run(page, x, y, button(page, gate));
async function run(page: Page, x: 0 | 1, y: number, enter: Locator) {
  await pace(page, 1);
  if (test.info().project.name === "desktop") {
    const keys = [...(x ? ["ArrowRight"] : []), ...(y ? [y > 0 ? "ArrowUp" : "ArrowDown"] : [])];
    for (const k of keys) await page.keyboard.down(k);
    await expect(enter).toBeVisible({ timeout: 150_000 });
    for (const k of keys) await page.keyboard.up(k);
  } else {
    const box = (await page.locator(".b-stick").boundingBox()) as {
      x: number;
      y: number;
      width: number;
      height: number;
    };
    const [cx, cy] = [box.x + box.width / 2, box.y + box.height / 2];
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx + x * 40, cy - y * 40);
    await expect(enter).toBeVisible({ timeout: 150_000 });
    await page.mouse.up();
  }
  await pace(page, 8);
}

/** So many pictures of the world: on a slow machine a walk is counted in them, and not in seconds. */
const pictures = (page: Page, many: number) =>
  page.evaluate(async (n) => {
    for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame);
  }, many);

/** The thumb on the stick: x to the right and y forward, from -1 to 1. A computer gets the stick too, because keys go only straight. */
async function thumb(page: Page) {
  await showStick(page);
  const box = await page.locator(".b-stick").boundingBox();
  const [cx, cy] = box ? [box.x + box.width / 2, box.y + box.height / 2] : [0, 0];
  return {
    async push(x: number, y: number) {
      await page.mouse.move(cx, cy);
      await page.mouse.down();
      await page.mouse.move(cx + x * 40, cy - y * 40);
    },
    /** The other way, and the thumb stays down. */
    lead: (x: number, y: number) => page.mouse.move(cx + x * 40, cy - y * 40),
    rest: () => page.mouse.up(),
  };
}

/** Without a graphics chip a large picture takes long, and the way there is the same in a smaller window. */
async function small(page: Page) {
  if (test.info().project.name !== "desktop") return async () => {};
  const was = page.viewportSize() as { width: number; height: number };
  await page.setViewportSize({ width: 960, height: 600 });
  return () => page.setViewportSize(was);
}
/**
 * Walks to a place in the street with the stick, as one does who sees where the feet go: it runs, and near the place it walks.
 * `near` is how close one has to come, in metres.
 */
async function walk(page: Page, [x, z]: readonly [number, number], near = 0.35) {
  const restore = await small(page);
  const stick = await thumb(page);
  await stick.push(0, 0);
  await expect(async () => {
    for (let i = 0; i < 400; i++) {
      const at = await page.evaluate(
        ([x, z]) => {
          type Place = HTMLCanvasElement & { where?(): { x: number; z: number; ahead: number } };
          const at = [...document.querySelectorAll<Place>("canvas")].find((c) => c.where)?.where?.();
          // Big strides from afar, and close by one small step at a time.
          const far = at ? Math.hypot(x - at.x, z - at.z) : 0;
          Object.assign(window, { brainySteps: far > 6 ? 6 : far > 3 ? 3 : 1 });
          return at;
        },
        [x, z] as const,
      );
      if (!at) throw new Error("nobody walks here");
      const [dx, dz] = [x - at.x, z - at.z];
      const far = Math.hypot(dx, dz);
      if (far < near) return;
      const a = at.ahead - Math.atan2(dx, dz);
      const much = far > 2.5 ? 1 : 0.4;
      await stick.lead(Math.sin(a) * much, Math.cos(a) * much);
      await pictures(page, 1);
    }
    throw new Error("the way there is too long");
  }).toPass({ timeout: 200_000 });
  await stick.rest();
  await pace(page, 8);
  await restore();
}
/** A finger turns the picture by so many radians. */
async function look(page: Page, by: number) {
  const { width, height } = page.viewportSize() as { width: number; height: number };
  const long = width * 0.6;
  for (let left = Math.abs(by) / 0.0052; left > 1; left -= long) {
    const way = Math.min(left, long) * Math.sign(by);
    const from = width / 2 + way / 2;
    await page.mouse.move(from, height * 0.3);
    await page.mouse.down();
    await page.mouse.move(from - way, height * 0.3, { steps: 4 });
    await page.mouse.up();
  }
  await pictures(page, 3);
}
/** Whoever has walked somewhere turns to what stands there. */
async function faces(page: Page, place: string) {
  const to = { geometry: 2.9, biology: 2.72, countries: 5.03, harbour: 2.4 }[place];
  const ahead = await page.evaluate(() => {
    type Place = HTMLCanvasElement & { where?(): { ahead: number } };
    return [...document.querySelectorAll<Place>("canvas")].find((c) => c.where)?.where?.().ahead;
  });
  if (to === undefined || ahead === undefined) throw new Error("nobody looks anywhere here");
  await look(page, Math.atan2(Math.sin(to - ahead), Math.cos(to - ahead)));
}
const upright = (page: Page) => {
  const { width, height } = page.viewportSize() as { width: number; height: number };
  return width < height;
};

test.describe("walking between the places", () => {
  test.setTimeout(900_000);
  test.use({ actionTimeout: 120_000 });
  // CI draws without a graphics chip, so it is drawn light.
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("brainy.street.detail", "0"));
    await quick(page);
  });

  test("from the fractions through the gate to the square, and out by the same gate", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/#/place/fractions");
    await at(page, "אזור השברים");
    await fits(page);
    await shot(page, "1-fractions");
    // The gate to the square is behind the player, to the right.
    await runTo(page, 1, -1, "להיכנס אל כיכר המזרקה");
    await fits(page);
    await shot(page, "2-gate");
    await button(page, "להיכנס אל כיכר המזרקה").click();
    await at(page, "כיכר המזרקה");
    await expect(page).toHaveURL(/#\/place\/square$/);
    await shot(page, "3-square");
    await button(page, "הגדרות").click();
    await expect(page.getByRole("region", { name: "הגדרות" })).toBeVisible();
    await fits(page);
    await shot(page, "4-settings");
    await page.goBack();
    await expect(page.getByRole("region", { name: "הגדרות" })).toBeHidden();
    await expect(page).toHaveURL(/#\/place\/square$/);
    expect(errors).toEqual([]);
  });

  test("the map opens from its button and by walking on out of a place, and brings one to a place close by", async ({
    page,
  }) => {
    await page.goto("/#/place/countries");
    await at(page, "רחוב הארצות");
    const map = page.getByRole("dialog", { name: "מפה" });
    // The street simply ends behind the player, beside the gate. What is asked on the way holds the picture, so one walks back.
    await run(page, 0, -1, map);
    await fits(page);
    await shot(page, "6-map-countries");
    await map.getByRole("button", { name: "כיכר המזרקה" }).click();
    await expect(map).toBeHidden();
    await at(page, "כיכר המזרקה");
    await expect(page).toHaveURL(/#\/place\/square$/);
    // From close: the place itself from above, and everything one gets to from it.
    await button(page, "מפה").click();
    await expect(map.getByRole("button", { name: "שכונת הגאומטריה" })).toBeVisible();
    await fits(page);
    await shot(page, "7-map-square");
    await map.getByRole("button", { name: "כל העולם" }).click();
    await fits(page);
    await shot(page, "7-map-world");
    // The place one is in opens from close again.
    await map.getByRole("button", { name: /^כיכר המזרקה/ }).click();
    await expect(map.getByRole("button", { name: "כל העולם" })).toBeVisible();
    // A press there, and the player runs.
    await map.getByRole("button", { name: "רחוב לוח הכפל" }).click();
    await expect(page.locator(".tw-said")).toHaveText("רצים אל רחוב לוח הכפל");
    await button(page, "מפה").click();
    await expect(map).toBeVisible();
    await page.goBack();
    await expect(map).toBeHidden();
    await expect(page).toHaveURL(/#\/place\/square$/);
  });

  test("the map of the world brings one to the street of chemistry, where a touch on what wakes says what it is", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/#/place/square");
    await at(page, "כיכר המזרקה");
    await button(page, "מפה").click();
    const map = page.getByRole("dialog", { name: "מפה" });
    await map.getByRole("button", { name: "כל העולם" }).click();
    await fits(page);
    await shot(page, "9-map-world");
    await map.getByRole("button", { name: "רחוב הכימיה" }).click();
    await at(page, "רחוב הכימיה");
    await expect(page).toHaveURL(/#\/place\/chemistry$/);
    await fits(page);
    // The pool wakes by itself, because one stands close to it. Where it is, in each size.
    const pool: Record<string, [number, number]> = {
      desktop: [1020, 580],
      "galaxy-a16": [312, 500],
      "galaxy-a16-sideways": [560, 262],
    };
    const [x, y] = pool[test.info().project.name] as [number, number];
    const told = page.locator(".tw-told");
    const came = await where(page);
    await expect(async () => {
      // Before the pool woke a touch there means its ground, and one goes to it. Then the pool is elsewhere in the picture,
      // so one comes to the street once more.
      const now = await where(page);
      if (came && now && Math.hypot(now.x - came.x, now.z - came.z) > 0.3) {
        await page.reload();
        await at(page, "רחוב הכימיה");
        await page.waitForTimeout(3000);
      }
      await page.mouse.click(x, y);
      await expect(told).toBeVisible({ timeout: 2000 });
    }).toPass(slow);
    await expect(told).toContainText(/H₂O|CO₂/);
    const [words, screen] = [await told.boundingBox(), page.viewportSize()];
    expect((words?.y ?? 0) + (words?.height ?? 9e9)).toBeLessThan((screen?.height ?? 0) * 0.45);
    await shot(page, "10-chemistry");
    // They go by themselves.
    await expect(told).toBeHidden({ timeout: 60_000 });
    expect(errors).toEqual([]);
  });

  test("in the street of chemistry one freezes water: the aim, the lit stone, the cold and the ice", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/#/place/chemistry");
    await at(page, "רחוב הכימיה");
    const words = page.locator(".tw-told");
    const cold = button(page, "לשלוח קור");
    // Whoever stops there has it: the camera turns, and the stone is to the right.
    await walk(page, [-0.93, 3.4], 0.6);
    await expect(cold).toBeVisible(slow);
    await expect(words).toContainText("להקפיא מים");
    await expect(words).toContainText("נעמדים על האבן שמאירה");
    await fits(page);
    await walk(page, upright(page) ? [0.93, 4.83] : [-0.93, 5.91]);
    await expect(cold).toHaveAttribute("aria-disabled", "false", slow);
    await shot(page, "16-water");
    await cold.click();
    await expect(words).toContainText("שש זרועות", slow);
    await fits(page);
    await shot(page, "17-ice");
    await button(page, "להפשיר").click();
    await expect(cold).toBeVisible(slow);
    expect(errors).toEqual([]);
  });

  test("at the pool the gas that rises has an explanation of its own, and it closes", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    // With less motion the pool stands still at the moment when the gas is above it.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/#/place/chemistry");
    await at(page, "רחוב הכימיה");
    const sign = button(page, "הסבר על פחמן דו-חמצני");
    const stick = await thumb(page);
    await stick.push(1, 0.1);
    await expect(sign).toBeVisible(slow);
    await stick.rest();
    await fits(page);
    await sign.click({ force: true });
    const words = page.getByRole("region", { name: "הסבר על פחמן דו-חמצני" });
    await expect(words).toContainText("CO2");
    await expect(words).toContainText("וחמצן מכל צד");
    await fits(page);
    await shot(page, "14-gas-words");
    await button(page, "לסגור את ההסבר").click();
    await expect(words).toBeHidden();
    expect(errors).toEqual([]);
  });

  test("the cloud over the pool leads to the rain cycle only when it is pressed, and one comes back to the pool", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/#/place/chemistry");
    await at(page, "רחוב הכימיה");
    const way = button(page, "אל מעגל הגשם");
    await walk(page, [5.6, 23.5]);
    await expect(way).toBeVisible(slow);
    await fits(page);
    await shot(page, "25-cloud");
    // The sign that explains the water never lies on the words.
    const sign = button(page, "הסבר על מים");
    await expect(sign).toBeVisible(slow);
    const [a, b] = [await way.boundingBox(), await sign.boundingBox()];
    if (!a || !b) throw new Error("something is missing");
    const apart = b.y >= a.y + a.height - 1 || b.y + b.height <= a.y + 1;
    expect(apart || b.x >= a.x + a.width - 1 || b.x + b.width <= a.x + 1).toBe(true);
    await expect(page).toHaveURL(/#\/place\/chemistry$/);
    // With a finger, or with the keys alone.
    if (test.info().project.name === "desktop") await way.press("Enter");
    else await way.click({ force: true });
    await expect(page).toHaveURL(/#\/game\/rain-cycle$/, slow);
    await at(page, "מעגל הגשם");
    await expect(page.locator(".b-stick")).toBeVisible(slow);
    await shot(page, "26-rain");
    // Its gate is behind the player, and says where it leads this time.
    await walk(page, [0, 3]);
    await walk(page, [0, 6.1]);
    await button(page, "חזרה לרחוב הכימיה").click();
    await expect(page).toHaveURL(/#\/place\/chemistry$/, slow);
    await at(page, "רחוב הכימיה");
    // Down beside the pool, and not where the street begins.
    await expect(way).toBeVisible(slow);
    const spot = await page.evaluate(() => {
      type Place = HTMLCanvasElement & { where?(): { x: number; z: number } };
      return [...document.querySelectorAll<Place>("canvas")].find((c) => c.where)?.where?.();
    });
    expect(Math.hypot((spot?.x ?? 0) - 5.6, (spot?.z ?? 0) - 23.49)).toBeLessThan(0.2);
    expect(errors).toEqual([]);
  });

  // Each grows out of its own street, and its name stands under it. Two of them lead to a gate that stands there.
  const hints = [
    { in: "square", title: "כיכר המזרקה", at: null, to: "הנפחייה", url: /#\/game\/bronze-forge$/ },
    {
      in: "geometry",
      title: "שכונת הגאומטריה",
      at: [9.5, 15.4],
      to: "הפסיפס",
      url: /#\/game\/geometry-mosaic$/,
    },
    { in: "biology", title: "הגן החי", at: [18.5, 17], to: "מעגל הגשם", url: /#\/game\/rain-cycle$/ },
    { in: "countries", title: "רחוב הארצות", at: [-3.2, -9], to: "רחוב הכימיה", url: /#\/place\/chemistry$/ },
    { in: "harbour", title: "נמל החילוק", at: [10.6, 19.6], to: "רחוב לוח הכפל", url: /#\/place\/times$/ },
  ] as const;
  for (const hint of hints)
    test(`a hint in ${hint.in} wakes when one comes near, and leads on only when it is pressed`, async ({
      page,
    }) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto(`/#/place/${hint.in}`);
      await at(page, hint.title);
      const way = button(page, `אל ${hint.to}`);
      if (hint.at) {
        await expect(way).toHaveCount(0);
        // Around the gate to the rain, which stands in between.
        if (hint.in === "countries") await walk(page, [0.5, -6], 1);
        await walk(page, hint.at);
        await faces(page, hint.in);
      }
      await expect(way).toBeVisible(slow);
      // The fox takes its time until all of its stones are there.
      await pictures(page, 30);
      await fits(page);
      await shot(page, `30-hint-${hint.in}`);
      await expect(page).toHaveURL(new RegExp(`#/place/${hint.in}$`));
      if (test.info().project.name === "desktop") await way.press("Enter");
      else await way.click({ force: true });
      await expect(page).toHaveURL(hint.url, slow);
      expect(errors).toEqual([]);
      if (hint.in === "square" || hint.in === "geometry") return;
      // And back to the same point: out of the game, or by the words at the gate behind the player.
      if (hint.in === "biology") {
        await at(page, hint.to);
        await expect(page.locator(".b-stick")).toBeVisible(slow);
        await walk(page, [0, 3]);
        await walk(page, [0, 6.1]);
        await button(page, "חזרה לגן החי").click();
      } else {
        await at(page, hint.to);
        await look(page, Math.PI);
        const back = button(page, `אל ${hint.title}`);
        await expect(back).toBeVisible(slow);
        await shot(page, `31-back-${hint.in}`);
        // Behind the player a cloud gathers meanwhile over the pool of chemistry, and the words here stay.
        await pictures(page, 60);
        await expect(back).toBeVisible();
        await back.press("Enter");
      }
      await expect(page).toHaveURL(new RegExp(`#/place/${hint.in}$`), slow);
      await at(page, hint.title);
      await expect(way).toBeVisible(slow);
      expect(errors).toEqual([]);
    });
  test("a hint is there at once for whoever asked for less motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/#/place/square");
    await at(page, "כיכר המזרקה");
    await expect(button(page, "אל הנפחייה")).toBeVisible(slow);
    await shot(page, "32-hint-still");
  });

  test("in the street of chemistry the water, the gold, the air and the candle are each explained at their own place", async ({
    page,
  }) => {
    const errors: string[] = [];
    const sounds: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("request", (r) => r.url().endsWith(".mp3") && sounds.push(r.url()));
    await page.goto("/#/place/chemistry");
    await at(page, "רחוב הכימיה");
    const visits = [
      ["מים", "בכל אחת חמצן אחד ושני מימנים", [[6, 23.4]]],
      // Round the pool, and past the gate.
      [
        "זהב",
        "מסודרים בשורות צמודות",
        [
          [9.3, 18.3],
          [8, 11.5],
          [7.8, 9.2],
        ],
      ],
      [
        "אוויר",
        "תערובת של גזים",
        [
          [3.4, 2.9],
          [1.6, -0.6],
        ],
      ],
      ["נר בוער", "השעווה נמסה", [[-2.8, -2.7]]],
    ] as const;
    for (const [name, says, way] of visits) {
      for (const spot of way) await walk(page, spot, 0.6);
      const sign = button(page, `הסבר על ${name}`);
      await expect(sign).toBeVisible(slow);
      await sign.click({ force: true });
      const words = page.getByRole("region", { name: `הסבר על ${name}` });
      await expect(words).toContainText(says);
      await fits(page);
      await shot(page, `24-words-${visits.findIndex((v) => v[0] === name)}`);
      // Only whoever listens loads the sound.
      expect(sounds).toEqual([]);
      if (name === "נר בוער") {
        await button(page, "להאזין לשיחה").click();
        await expect(words).toContainText("לאן השעווה נעלמת?", { timeout: 30_000 });
        expect(sounds).toHaveLength(1);
      }
      await button(page, "לסגור את ההסבר").click();
      await expect(words).toBeHidden();
    }
    expect(errors).toEqual([]);
  });

  test("the rust on the iron gate is explained in words and in a conversation, and one walks on meanwhile", async ({
    page,
  }) => {
    const errors: string[] = [];
    const sounds: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("request", (r) => r.url().endsWith(".mp3") && sounds.push(r.url()));
    // With less motion the rust is there at once.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/#/place/chemistry");
    await at(page, "רחוב הכימיה");
    const sign = button(page, "הסבר על חלודה");
    // Round the pool, and slowly along the wall to the gate.
    await walk(page, [6, 23], 1);
    await walk(page, [10.5, 19.2], 0.5);
    await expect(sign).toBeVisible(slow);
    await fits(page);
    await shot(page, "11-rust-sign");
    // It goes with the picture, which still moves for a moment.
    await sign.click({ force: true });
    const words = page.getByRole("region", { name: "הסבר על חלודה" });
    await expect(words).toContainText("Fe2O3");
    await expect(words).toContainText("נוצר חומר חדש");
    await fits(page);
    await shot(page, "12-rust-words");
    // Only whoever listens loads the sound.
    expect(sounds).toEqual([]);
    await button(page, "להאזין לשיחה").click();
    await expect(words).toContainText("איך הוא נהיה כתום?", { timeout: 30_000 });
    expect(sounds).toHaveLength(1);
    // The talk goes on by itself. A line is short, and a slow machine may look only at the one after it.
    await expect(words).toContainText(/מה נוגע בו כל הזמן\?|אוויר\. ואחרי הגשם|ובתוך האוויר יש חמצן/, {
      timeout: 30_000,
    });
    await shot(page, "13-rust-talk");
    const stop = button(page, "להשהות את השיחה");
    await stop.click();
    await expect(stop).toBeHidden();
    // The button of the phone closes it, and one is still in the street.
    await page.goBack();
    await expect(words).toBeHidden();
    await expect(sign).toBeVisible();
    await expect(page).toHaveURL(/#\/place\/chemistry$/);
    expect(errors).toEqual([]);
  });

  test("in the street of chemistry one builds water, passes the proteins and stops at them", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/#/place/chemistry");
    await at(page, "רחוב הכימיה");
    const words = page.locator(".tw-told");
    const send = button(page, "לשלוח את האטום");
    const join = button(page, "לחבר את החלבונים");
    // All the way down the street, past the ice and the proteins. Whoever runs by isn't stopped there.
    await walk(page, [-1.86, -20.4], 0.8);
    await expect(join.or(button(page, "לשלוח קור"))).toHaveCount(0);
    await expect(send).toBeVisible(slow);
    await expect(words).toContainText("להרכיב מים");
    await expect(words).toContainText("לחמצן יש שתי ידיים פנויות");
    await fits(page);
    await shot(page, "18-build");
    // The stone beside it is of another atom, so what is said counts, and not only the button.
    await walk(page, [upright(page) ? -3.72 : -5.58, -23.625]);
    await expect(words).toContainText("המימן יוצא לדרך", slow);
    await send.click();
    await expect(words).toContainText("נשארה יד אחת פנויה", slow);
    await expect(send).toHaveAttribute("aria-disabled", "false");
    await send.click();
    await expect(words).toContainText("H₂O", slow);
    await fits(page);
    await shot(page, "19-water-made");
    // One leaves in the middle, and nothing holds one back. A little later the proteins wait for whoever stops.
    await walk(page, [-0.8, -10.6], 0.8);
    await expect(join).toBeVisible(slow);
    await expect(words).toContainText("לחבר שני חלבונים");
    await fits(page);
    await shot(page, "20-proteins");
    expect(errors).toEqual([]);
  });

  test("in the street of chemistry one takes the elements of water from the wall, and the water falls", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const late: string[] = [];
    page.on("requestfinished", (r) => /\/fall-[^/]*\.js/.test(r.url()) && late.push(r.url()));
    // Whoever has built water from the stones looks for its elements alone.
    await page.addInitScript(() => localStorage.setItem("brainy.lab.rung", "1"));
    await page.goto("/#/place/chemistry");
    await at(page, "רחוב הכימיה");
    expect(late).toEqual([]);
    const words = page.locator(".tw-told");
    const bond = button(page, "לחבר את האטומים");
    await walk(page, [0.4, -21]);
    await expect(words).toContainText("להרכיב מים", slow);
    await expect(words).not.toContainText("חמצן");
    await fits(page);
    await looksAtAnother(page, (i) => shot(page, `wall-${i}`));
    // A step to the side is a column of the wall, and one forward is a row.
    await walk(page, [3.65, -22.7], 0.16);
    const oxygen = button(page, "לקחת חמצן");
    await expect(oxygen).toBeVisible(slow);
    await shot(page, "21-points");
    await oxygen.click();
    await expect(words).toContainText("האבן שמאירה", slow);
    // Without the hydrogens its hands are free, and nothing is lost.
    await walk(page, [-0.93, -26.31]);
    await expect(bond).toHaveAttribute("aria-disabled", "false", slow);
    await bond.click();
    await expect(words).toContainText("עוד לא מים", slow);
    await expect(words).toContainText("שתי ידיים פנויות");
    await fits(page);
    await shot(page, "22-free-hands");
    await walk(page, [-3.85, -23.2], 0.16);
    const hydrogen = button(page, "לקחת מימן");
    await expect(hydrogen).toBeVisible(slow);
    await hydrogen.click();
    await hydrogen.click();
    await walk(page, [-0.93, -26.31]);
    await expect(bond).toHaveAttribute("aria-disabled", "false", slow);
    await bond.click();
    await expect(words).toContainText("H₂O", slow);
    await expect(words).toContainText("מים!", slow);
    expect(late).toHaveLength(1);
    await shot(page, "23-water-falls");
    // One walks away while it falls, and nothing holds one back.
    await walk(page, [0.4, -13], 0.8);
    await expect(bond).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("in the street of chemistry the water that was built freezes, and then turns into vapour", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem("brainy.lab.rung", "2"));
    await page.goto("/#/place/chemistry");
    await at(page, "רחוב הכימיה");
    const words = page.locator(".tw-told");
    const cold = button(page, "לשלוח קור");
    const heat = button(page, "לשלוח חום");
    await walk(page, [-2.4, -21], 0.8);
    await expect(words).toContainText("להפוך את המים לקרח", slow);
    await fits(page);
    await walk(page, [-3.72, -26.85]);
    await expect(cold).toHaveAttribute("aria-disabled", "false", slow);
    await cold.click();
    await expect(words).toContainText("קרח!", slow);
    await fits(page);
    await shot(page, "25-ice");
    await expect(words).toContainText("להפוך את הקרח לאדים", slow);
    await walk(page, [-0.93, -26.31]);
    for (const says of ["שוב מים", "אדים!"]) {
      await expect(heat).toHaveAttribute("aria-disabled", "false", slow);
      await heat.click();
      await expect(words).toContainText(says, slow);
    }
    await fits(page);
    await shot(page, "26-vapour");
    await walk(page, [0.4, -13], 0.8);
    await expect(heat).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("in the street of chemistry one brings oxygen and water to the iron gate, and it rusts", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem("brainy.lab.rung", "6"));
    await page.goto("/#/place/chemistry");
    await at(page, "רחוב הכימיה");
    const words = page.locator(".tw-told");
    const bring = button(page, "לחבר אותם אל הברזל");
    // Round the pool, as one comes to the gate from the square.
    await walk(page, [6, 23.4], 0.8);
    await expect(words).toContainText("להחליד את הברזל", slow);
    await fits(page);
    await walk(page, [9.3, 18.26]);
    await expect(bring).toHaveAttribute("aria-disabled", "false", slow);
    await shot(page, "27-to-the-gate");
    await bring.click();
    await expect(words).toContainText("חלודה!", slow);
    await fits(page);
    await shot(page, "28-gate-rusts");
    // Then the words make room, and the same gate has its explanation.
    await expect(words).toHaveCount(0, slow);
    const sign = button(page, "הסבר על חלודה");
    await expect(sign).toBeVisible(slow);
    await sign.click({ force: true });
    await expect(page.getByRole("region", { name: "הסבר על חלודה" })).toContainText("Fe2O3");
    expect(errors).toEqual([]);
  });

  test("a press on a sign sends the power to it, and the player runs there alone. The stick takes over", async ({
    page,
  }) => {
    // A power that was chosen in a game is here before anyone can press a sign.
    await page.addInitScript(() => localStorage.setItem("brainy.power.decoder", "crane"));
    const powers: string[] = [];
    page.on("requestfinished", (r) => /\/bag-[^/]*\.js/.test(r.url()) && powers.push(r.url()));
    await small(page);
    await page.goto("/#/place/square");
    await at(page, "כיכר המזרקה");
    expect(powers).toHaveLength(1);
    // Where the sign over the gate to the words is, in each size.
    const signs: Record<string, [number, number]> = {
      desktop: [623, 266],
      "galaxy-a16": [311, 352],
      "galaxy-a16-sideways": [478, 160],
    };
    const [x, y] = signs[test.info().project.name] as [number, number];
    const says = page.locator(".tw-said");
    // The sign is pressed twice at the same place, so only a small step may come between.
    await pace(page, 1);
    await page.mouse.click(x, y);
    await expect(says).toHaveText("רצים אל רחוב המילים");
    await shot(page, "8-sign");
    if (test.info().project.name === "desktop") await page.keyboard.press("ArrowDown");
    else await page.locator(".b-stick").click({ position: { x: 90, y: 60 } });
    await expect(says).not.toHaveText("רצים אל רחוב המילים");
    await page.mouse.click(x, y);
    await expect(says).toHaveText("רצים אל רחוב המילים");
    await pace(page, 8);
    await expect(page).toHaveURL(/#\/place\/languages$/, { timeout: 480_000 });
    await at(page, "רחוב המילים");
  });

  // The phone upright goes through all of them, and the two other sizes share them.
  for (const [place, title, also] of [
    ["fractions", "אזור השברים", "galaxy-a16-sideways"],
    ["countries", "רחוב הארצות", "desktop"],
    ["times", "רחוב לוח הכפל", "galaxy-a16-sideways"],
    ["geometry", "שכונת הגאומטריה", "desktop"],
    ["harbour", "נמל החילוק", "galaxy-a16-sideways"],
    ["biology", "הגן החי", "desktop"],
    ["languages", "רחוב המילים", "galaxy-a16-sideways"],
    ["chemistry", "רחוב הכימיה", "galaxy-a16-sideways"],
    // A game, whose code comes on the way, while the picture of the cauldron stays.
    ["forge", "הנפחייה", "desktop"],
  ] as const)
    test(`the way to the ${place} opens before the player, and leads there with no loading screen`, async ({
      page,
    }) => {
      test.skip(!["galaxy-a16", also].includes(test.info().project.name), "another size does it");
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await small(page);
      // The builder has a robot, and it breaks the window for him.
      const robot = place === "fractions" && test.info().project.name === also;
      if (robot) await page.addInitScript(() => localStorage.setItem("brainy.character", "builder"));
      await page.goto("/#/place/square");
      await at(page, "כיכר המזרקה");
      await page.evaluate(() => {
        const all = window as unknown as { loadings: number };
        all.loadings = 0;
        new MutationObserver(() => {
          // Under the picture that goes along into a game nobody sees it.
          if (document.querySelector(".b-loading") && !document.querySelector("body > .tw-canvas"))
            all.loadings++;
        }).observe(document.body, { childList: true, subtree: true });
      });
      await button(page, "מפה").click();
      const map = page.getByRole("dialog", { name: "מפה" });
      await map.getByRole("button", { name: title }).click();
      // The window is broken first, so its button shows with what.
      const enter = button(page, place === "fractions" ? "לשבור את החלון" : `להיכנס אל ${title}`);
      await expect(enter).toBeVisible({ timeout: 200_000 });
      await expect(enter.locator("rect")).toHaveCount(robot ? 1 : 0);
      await page.waitForTimeout(3000);
      await shot(page, `10-way-${place}`);
      const game = place === "forge";
      await expect(page).toHaveURL(game ? /#\/game\/bronze-forge$/ : new RegExp(`#/place/${place}$`), {
        timeout: 480_000,
      });
      if (!game) await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible(slow);
      await expect(page.locator(".b-stick, canvas").first()).toBeAttached();
      await page.waitForTimeout(2000);
      await expect(page.locator(".tw-canvas")).toHaveCount(game ? 0 : 1, slow);
      await expect(page.locator("canvas")).toHaveCount(1);
      await shot(page, `11-there-${place}`);
      expect(await page.evaluate(() => (window as unknown as { loadings: number }).loadings)).toBe(0);
      expect(errors).toEqual([]);
    });

  test("a finger drags the near map from place to place, and only a touch goes there", async ({ page }) => {
    // Without the street behind it. It is at rest then anyway.
    await page.addInitScript(() => {
      HTMLCanvasElement.prototype.getContext = () => null;
    });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/#/place/square");
    await button(page, "מפה").click();
    const map = page.getByRole("dialog", { name: "מפה" });
    const name = (title: string) => map.getByRole("heading", { name: title, exact: true });
    const pin = (title: string) => map.getByRole("button", { name: new RegExp(`^${title}`) });
    const { width, height } = page.viewportSize() as { width: number; height: number };
    const [x, y] = [width / 2, height / 2 + 10];
    /** Until nothing moves any more. */
    const rests = async () => {
      let was = "";
      await expect(async () => {
        const now = await map.evaluate((m) =>
          [...m.querySelectorAll<HTMLElement>(".wm-city, .wm-pins > button")]
            .map((e) => e.style.translate)
            .join(),
        );
        const same = now === was;
        was = now;
        expect(same).toBe(true);
      }).toPass({ intervals: [150], timeout: 15_000 });
    };
    const drag = async (from: [number, number], dx: number, dy: number) => {
      await page.mouse.move(...from);
      await page.mouse.down();
      await page.mouse.move(from[0] + dx, from[1] + dy, { steps: 8 });
      await page.mouse.up();
      await rests();
    };
    await expect(name("כיכר המזרקה")).toBeVisible();
    await expect(pin("אזור השברים")).toBeVisible();
    await rests();
    await fits(page);
    // Down to the fractions: their name is on them, and the player waits at the edge and leads back.
    for (let i = 0; i < 4 && !(await name("אזור השברים").isVisible()); i++)
      await drag([x, y], 0, -height / 3);
    await expect(name("אזור השברים")).toBeVisible();
    await expect(pin("אזור השברים")).toBeVisible();
    await expect(page).toHaveURL(/#\/place\/square$/);
    await fits(page);
    await shot(page, "14-dragged");
    // A drag that begins on a name is only a drag.
    const box = (await pin("אזור השברים").boundingBox()) as { x: number; y: number };
    await drag([box.x + 40, box.y + 30], width / 4, -60);
    await expect(map).toBeVisible();
    for (let i = 0; i < 6 && !(await button(page, "לחזור למקום שלי במפה").count()); i++)
      await drag([x, y], width / 3, height / 4);
    await button(page, "לחזור למקום שלי במפה").click();
    await rests();
    await expect(name("כיכר המזרקה")).toBeVisible();
    await expect(pin("הגן החי")).toBeVisible();
    // The arrows of a keyboard go there as well, and a touch on the place itself leads to it.
    for (let i = 0; i < 8 && !(await name("אזור השברים").isVisible()); i++) {
      await page.keyboard.press("ArrowDown");
      await rests();
    }
    await page.mouse.click(x, y + height / 8);
    await expect(map).toBeHidden();
    await expect(page).toHaveURL(/#\/place\/fractions$/);
    // From there the way back to the square is always on the screen.
    await button(page, "מפה").click();
    await expect(name("אזור השברים")).toBeVisible();
    await rests();
    await drag([x, y], 0, -height / 3);
    await drag([x, y], width / 3, 0);
    await pin("כיכר המזרקה").click();
    await expect(page).toHaveURL(/#\/place\/square$/);
    expect(errors).toEqual([]);
  });

  test("the app opens right in the square, and a few words under the map offer to begin from it", async ({
    page,
  }) => {
    const offer = page.getByText("אפשר לבחור מכאן לאן ללכת");
    await page.goto("/");
    await expect(offer).toBeVisible(slow);
    await expect(button(page, "הגדרות")).toBeVisible();
    // They touch nothing that is pressed.
    const words = await offer.boundingBox();
    for (const b of await page.getByRole("button").all()) {
      const box = await b.boundingBox();
      if (!box || !words) continue;
      const apart =
        box.x >= words.x + words.width ||
        box.x + box.width <= words.x ||
        box.y >= words.y + words.height ||
        box.y + box.height <= words.y;
      expect(apart, (await b.getAttribute("aria-label")) ?? "").toBe(true);
    }
    await shot(page, "1-opens");
    await expect(offer).toBeHidden(slow);
    await shot(page, "1-opened");
    // Whoever opens the map before that has understood, and whoever opens the app again is offered again.
    await page.reload();
    await expect(offer).toBeVisible(slow);
    await button(page, "מפה").click();
    await expect(offer).toBeHidden();
    await page.getByRole("dialog", { name: "מפה" }).getByRole("button", { name: "לסגור את המפה" }).click();
    await expect(button(page, "הגדרות")).toBeVisible();
    await expect(offer).toBeHidden();
  });

  test("a device without 3D gets to the same places, and the map leads from a game to its place", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      HTMLCanvasElement.prototype.getContext = () => null;
    });
    await page.goto("/");
    // The square is seen whole, with nothing over it but the map and a few words, and they stay.
    const offer = page.getByText("אפשר לבחור מכאן לאן ללכת");
    await expect(offer).toBeVisible();
    await expect(page.locator("main").getByRole("button")).toHaveCount(0);
    await fits(page);
    await shot(page, "5-flat");
    const map = page.getByRole("dialog", { name: "מפה" });
    for (const [place, title] of [
      ["square", "כיכר המזרקה"],
      ["geometry", "שכונת הגאומטריה"],
      ["countries", "רחוב הארצות"],
    ]) {
      await page.goto(`/#/place/${place}`);
      await button(page, "מפה").click();
      await expect(map.getByRole("heading", { name: title })).toBeVisible();
      await page.waitForLoadState("networkidle");
      await fits(page);
      await shot(page, `9-near-${place}`);
      await map.getByRole("button", { name: "כל העולם" }).click();
      await fits(page);
      await shot(page, `9-wide-${place}`);
      await map.getByRole("button", { name: "לסגור את המפה" }).click();
      await expect(map).toBeHidden();
    }
    // Everywhere the map alone leads on: from the square to all that it has, and back.
    await page.goto("/#/place/square");
    await button(page, "מפה").click();
    for (const title of [
      "רחוב לוח הכפל",
      "אזור השברים",
      "שכונת הגאומטריה",
      "נמל החילוק",
      "רחוב המילים",
      "הגן החי",
      "רחוב הארצות",
      "רחוב הכימיה",
      "הנפחייה",
      "רחוב הפיזיקה",
    ])
      await expect(map.getByRole("button", { name: new RegExp(`^${title}`) })).toBeAttached();
    await map.getByRole("button", { name: "לסגור את המפה" }).click();
    for (const title of ["רחוב לוח הכפל", "כיכר המזרקה", "שכונת הגאומטריה"]) {
      await byMap(page, title);
      await expect(page.getByRole("heading", { name: title })).toBeVisible();
      await expect(offer).toBeVisible();
    }
    await byMap(page, "רחוב הגגות");
    await expect(page).toHaveURL(/#\/game\/geometry-triangles$/);
    await byMap(page, "שכונת הגאומטריה");
    await expect(page).toHaveURL(/#\/place\/geometry$/);
  });
  test("the site for players has a search and no microphone", async ({ page }) => {
    await page.goto("/#/place/square");
    await at(page, "כיכר המזרקה");
    await page.getByRole("button", { name: "הגדרות" }).click();
    await expect(page.getByRole("textbox", { name: "חיפוש בתפריט" })).toBeVisible();
    await expect(page.getByRole("button", { name: "חיפוש בקול" })).toHaveCount(0);
  });

  /** The countries of the globe and the sentence about each. It asks for another one first every time, so here it is told which. */
  const lands = [
    ...readFileSync(
      new URL("../../../packages/world/src/town/globe/lands.ts", import.meta.url),
      "utf8",
    ).matchAll(/id: "([A-Z]{2})",\s+(?:\/\/.*\s+)*find: \[[^\]]+\],\s+fact:\s+"([^"]+)"/g),
  ].map(([, id, fact]) => ({ id: id as string, fact: fact as string }));
  const firstAsked = (page: Page, id: string) =>
    page.addInitScript(
      (others) => localStorage.setItem("brainy.globe.asked", others),
      lands.flatMap((l) => (l.id === id ? [] : [l.id])).join(" "),
    );

  /** Goes to the globe, is asked for a country, and finds it. */
  const findCountry = async (page: Page, id: string, name: string) => {
    await firstAsked(page, id);
    await page.goto("/#/place/countries");
    await at(page, "רחוב הארצות");
    await walk(page, upright(page) ? [3.92, 8.5] : [3.83, 5.39], 0.6);
    const words = page.locator(".tw-told");
    await expect(words).toContainText(`איפה ${name}?`, slow);
    await looksFor(page, name);
    await button(page, "לבחור את המדינה שבסימן").click();
    return words;
  };
  const findPeru = (page: Page) => findCountry(page, "PE", "פרו");
  /** Presses a name in the landscape of a country. The landscape sways a little all the time and its names with it, so they never stand still to be waited for. */
  const pressName = async (page: Page, name: string | RegExp) => {
    const sign = page.locator(".tw-signs").getByRole("button", { name });
    await expect(sign).toBeVisible(slow);
    await sign.click({ force: true });
  };

  /** The condor over a country on its way round, for whoever looks at the pictures: its wings are open, and it leans into the turn. */
  const glides = async (page: Page, name: string) => {
    await expect(page.locator(".tw-signs").getByRole("button", { name: "הדגל והבירה" })).toBeVisible(slow);
    for (let i = 1; i <= 4; i++) {
      await page.waitForTimeout(2500);
      await shot(page, `${name}-${i}`);
    }
  };

  test("the globe turns under a finger and comes nearer, and Israel is found", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await firstAsked(page, "BR");
    await page.goto("/#/place/countries");
    await at(page, "רחוב הארצות");
    await walk(page, upright(page) ? [3.92, 8.5] : [3.83, 5.39], 0.6);
    await expect(button(page, "לבחור את המדינה שבסימן")).toBeVisible(slow);
    const words = page.locator(".tw-told");
    await expect(words).toHaveText("איפה ברזיל?");
    const ring = page.getByRole("slider", { name: "לסובב את הגלובוס" });
    await expect(ring).toBeVisible(slow);
    const touch = page.viewportSize()?.width !== 1280;
    type Spot = { x: number; y: number };
    const land = (lon: number, lat: number) =>
      page.evaluate(
        ([lon, lat]) => {
          type Place = HTMLCanvasElement & { land?(lon: number, lat: number): { x: number; y: number } };
          const at = [...document.querySelectorAll<Place>("canvas")].find((c) => c.land)?.land?.(lon, lat);
          if (!at) throw new Error("there is no globe");
          return { x: at.x, y: at.y };
        },
        [lon, lat] as const,
      );
    const far = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.y - b.y);
    /** Fingers that go along, each on its own way, and leave when they have stopped. A computer has one: its mouse. */
    const fingers = async (ways: [from: Spot, to: Spot][]) => {
      const on = (k: number) =>
        ways.map(([a, b], id) => ({ id, x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }));
      const steps = Array.from({ length: 8 }, (_, i) => (i + 1) / 8);
      if (!touch) {
        const [one] = ways as [[Spot, Spot]];
        await page.mouse.move(one[0].x, one[0].y);
        await page.mouse.down();
        for (const k of steps) await page.mouse.move(on(k)[0]?.x ?? 0, on(k)[0]?.y ?? 0);
        await page.waitForTimeout(250);
        return page.mouse.up();
      }
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: on(0) });
      for (const k of steps)
        await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: on(k) });
      await page.waitForTimeout(250);
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await cdp.detach();
    };
    const rests = async () => {
      let was = await land(35, 31.4);
      await expect
        .poll(async () => {
          await pictures(page, 4);
          const now = await land(35, 31.4);
          const off = far(was, now);
          was = now;
          return off;
        }, slow)
        .toBeLessThan(0.3);
    };
    await rests();

    // The land goes with the finger, up and down too, and nothing is chosen by that.
    const from = await land(36, 14);
    const to = { x: from.x - 30, y: from.y + (upright(page) ? 60 : 30) };
    await fingers([[from, to]]);
    expect(far(await land(36, 14), to)).toBeLessThan(6);
    await expect(words).toHaveText("איפה ברזיל?");

    // Nearer, to where the two fingers or the mouse are.
    const nearer = button(page, "להתקרב");
    await expect(button(page, "להתרחק")).toHaveAttribute("aria-disabled", "true");
    const il = await land(35, 31.4);
    if (touch) {
      const apart = (d: number): [Spot, Spot] => [
        { x: il.x - d, y: il.y + d * 0.4 },
        { x: il.x + d, y: il.y - d * 0.4 },
      ];
      const [near, wide] = [apart(18), apart(70)];
      await fingers([
        [near[0], wide[0]],
        [near[1], wide[1]],
      ]);
    } else {
      await page.mouse.move(il.x, il.y);
      for (let i = 0; i < 4; i++) await page.mouse.wheel(0, -180);
    }
    await rests();
    expect(far(await land(35, 31.4), il)).toBeLessThan(8);
    await expect(button(page, "להתרחק")).toHaveAttribute("aria-disabled", "false");
    // With one hand, as near as it goes. Israel is brought to the middle first.
    const size = page.viewportSize() as { width: number; height: number };
    const middle = { x: size.width / 2, y: upright(page) ? size.height * 0.43 : size.height / 2 };
    await fingers([[await land(35, 31.4), middle]]);
    await expect(async () => {
      if ((await nearer.getAttribute("aria-disabled")) === "true") return;
      // It may have come as near as it goes just now, and then there is nothing to press.
      await nearer.click({ timeout: 3000 });
      await pictures(page, 2);
      throw new Error("it can come nearer");
    }).toPass(slow);
    await rests();
    await fits(page);
    await shot(page, "16-globe-israel");

    // The page itself stays as it is.
    expect(await page.evaluate(() => [visualViewport?.scale, scrollX, scrollY])).toEqual([1, 0, 0]);
    // A hand on the stick doesn't turn the globe, and neither does one on its button.
    const was = await ring.getAttribute("aria-valuenow");
    if (touch) {
      const stick = (await page.locator(".b-stick").boundingBox()) as { x: number; y: number; width: number };
      const thumb = { x: stick.x + stick.width / 2, y: stick.y + stick.width / 2 };
      await fingers([[thumb, { x: thumb.x + 2, y: thumb.y }]]);
      expect(await ring.getAttribute("aria-valuenow")).toBe(was);
    }

    // A short touch on Israel chooses it, and not its neighbour.
    const here = await land(34.95, 30.7);
    if (touch) await page.touchscreen.tap(here.x, here.y);
    else await page.mouse.click(here.x, here.y);
    await expect(words).toContainText("ישראל", slow);
    await expect(words).toContainText("כדי להגיע לברזיל ממשיכים");

    if (!touch) {
      await page.keyboard.press("-");
      await expect(nearer).toHaveAttribute("aria-disabled", "false", slow);
      await rests();
      const before = await land(35, 31.4);
      await page.keyboard.press("ArrowRight");
      await rests();
      // One looks further to the east, so what was in the middle goes to the left.
      expect((await land(35, 31.4)).x).toBeLessThan(before.x - 20);
    }
    // A thumb on the stick and a finger on the globe at once: each goes on with its own, and neither takes the other.
    if (touch) {
      const where = () =>
        page.evaluate(() => {
          type Place = HTMLCanvasElement & { where?(): { x: number; z: number } };
          return [...document.querySelectorAll<Place>("canvas")].find((c) => c.where)?.where?.();
        });
      const stick = (await page.locator(".b-stick").boundingBox()) as { x: number; y: number; width: number };
      const thumb = { id: 0, x: stick.x + stick.width / 2, y: stick.y + stick.width / 2 };
      const knob = page.locator(".b-stick span");
      const held = await land(35, 31.4);
      const cdp = await page.context().newCDPSession(page);
      const send = (type: "touchStart" | "touchMove" | "touchEnd", touchPoints: (Spot & { id: number })[]) =>
        cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
      await send("touchStart", [thumb]);
      await send("touchStart", [thumb, { id: 1, ...held }]);
      const to = { x: held.x + 40, y: held.y + 20 };
      for (const k of [0.25, 0.5, 0.75, 1])
        await send("touchMove", [
          thumb,
          { id: 1, x: held.x + (to.x - held.x) * k, y: held.y + (to.y - held.y) * k },
        ]);
      await pictures(page, 2);
      expect(far(await land(35, 31.4), to)).toBeLessThan(6);
      // The finger on the globe stays, and the thumb walks away from it.
      const from = await where();
      const push = { ...thumb, y: thumb.y + 40 };
      await send("touchMove", [push, { id: 1, ...to }]);
      await expect(knob).toHaveAttribute("style", /translate\(0px, 28/);
      await expect
        .poll(async () => {
          const now = await where();
          return from && now ? Math.hypot(now.x - from.x, now.z - from.z) : 0;
        }, slow)
        .toBeGreaterThan(0.3);
      await send("touchEnd", []);
      await cdp.detach();
    }
    expect(errors).toEqual([]);
  });

  test("the globe asks for a country, and Brazil and another one come out of their places with their landscapes", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const came: string[] = [];
    page.on("response", (r) => came.push(new URL(r.url()).pathname));
    const brought = (name: string) => came.filter((p) => p.includes(name)).length;
    await firstAsked(page, "BR");
    await page.goto("/#/place/countries");
    await at(page, "רחוב הארצות");
    const choose = button(page, "לבחור את המדינה שבסימן");
    await walk(page, upright(page) ? [3.92, 8.5] : [3.83, 5.39], 0.6);
    await expect(choose).toBeVisible(slow);
    const words = page.locator(".tw-told");
    await expect(words).toHaveText("איפה ברזיל?");
    const ring = page.getByRole("slider", { name: "לסובב את הגלובוס" });
    await expect(ring).toBeVisible(slow);
    await fits(page);
    await shot(page, "12-globe");
    // What a country has of its own comes only with it, and a moment ahead for the one that is asked for.
    expect(brought("face-")).toBeLessThanOrEqual(1);
    // Something else is named, and the way to Brazil is told.
    await choose.click();
    await expect(words).toContainText("כדי להגיע לברזיל ממשיכים", slow);
    // The help shows on another country how one finds one, step by step, and then the same one is asked for again.
    await button(page, "עזרה").click();
    await button(page, "לראות דוגמה דומה").click();
    await expect(words).toContainText("דוגמה", slow);
    for (let i = 1; i < 4; i++) {
      await expect(words).not.toContainText("ברזיל");
      await page.waitForTimeout(2500);
      await fits(page);
      await clear(page);
      await shot(page, `13-globe-example-${i}`);
      await button(page, i < 3 ? "הבא" : "עכשיו תורי").click();
    }
    await expect(words).toContainText("איפה ברזיל?", slow);
    await looksFor(page, "ברזיל");
    await shot(page, "13-globe-found");
    await choose.click();
    const back = button(page, "לחזור לגלובוס");
    await expect(back).toBeVisible(slow);
    await expect(words).toContainText("גובלת בכל מדינות דרום אמריקה", slow);
    await fits(page);
    await shot(page, "14-brazil");
    expect([1, 2]).toContain(brought("face-"));
    await back.click();
    // The next one is asked for, and brings its own.
    await expect(words).toHaveText(/^איפה .+\?/, slow);
    const second = await words.innerText();
    expect(second).not.toBe("איפה ברזיל?");
    await looksFor(page, await askedFor(page));
    await choose.click();
    const facts = lands.filter((l) => l.id !== "BR").map((l) => l.fact);
    await expect
      .poll(async () => {
        const text = await words.innerText();
        return facts.some((fact) => text.includes(fact));
      }, slow)
      .toBe(true);
    await fits(page);
    await shot(page, "15-another");
    expect([2, 3]).toContain(brought("face-"));
    await back.click();
    await expect(words).toHaveText(/^איפה .+\?/, slow);
    expect(await words.innerText()).not.toBe(second);
    expect(errors).toEqual([]);
  });

  test("the globe asks for Israel, says that it is small, and it rises with its crater", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const came: string[] = [];
    page.on("response", (r) => came.push(new URL(r.url()).pathname));
    await firstAsked(page, "IL");
    await page.goto("/#/place/countries");
    await at(page, "רחוב הארצות");
    await walk(page, upright(page) ? [3.92, 8.5] : [3.83, 5.39], 0.6);
    const words = page.locator(".tw-told");
    await expect(words).toContainText("איפה ישראל?", slow);
    await expect(words).toContainText("היא קטנה, אז כדאי להתקרב.");
    await looksFor(page, "ישראל");
    await button(page, "לבחור את המדינה שבסימן").click();
    await expect(words).toContainText("במכתש רמון", slow);
    await fits(page);
    await shot(page, "17-israel");
    const painting = upright(page) ? "far-up-" : "far-";
    expect(came.filter((p) => p.includes(painting)).length).toBeGreaterThan(0);
    await button(page, "לחזור לגלובוס").click();
    await expect(words).toHaveText(/^איפה .+\?/, slow);
    await expect(words).not.toContainText("איפה ישראל?");
    expect(errors).toEqual([]);
  });

  test("after Peru was found its flag opens, then its people, what they are proud of, and its history", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const words = await findPeru(page);
    // One thing calls at a time.
    const next = page.locator(".tw-sign[data-next]");
    const open = async (name: string | RegExp, says: string, picture?: string) => {
      await pressName(page, name);
      await expect(words).toContainText(says, slow);
      if (!picture) return;
      await page.waitForTimeout(2500);
      await fits(page);
      await shot(page, picture);
    };
    await expect(next).toHaveText("הדגל והבירה", slow);
    await shot(page, "18-peru-ways");
    await glides(page, "18-peru-condor");
    await open("הדגל והבירה", "לימה היא עיר הבירה", "18-peru-flag");
    await expect(page.locator(".tw-signs")).toContainText("34 מיליון");
    await expect(page.locator(".tw-signs")).toContainText("בישראל");
    await open("במה גאים כאן?", "במה גאים כאן?");
    await open("אריגים", "אורגים כמו לפני מאות שנים", "18-peru-proud");
    await open("קצת היסטוריה", "האינקה קשרו מספרים על חוטים");
    await open(/1824/, "צבא העצמאות ניצח", "18-peru-history");
    // The way back: first to the country, where everything that was opened stays, and then to the globe.
    await button(page, "לחזור אל פרו").click();
    await expect(words).toContainText("תפוחי אדמה", slow);
    await expect(page.locator(".tw-signs").getByRole("button")).toHaveCount(4);
    await expect(next).toHaveText("כמה היא גדולה?");
    // Whoever turns the phone stays where they are.
    await open("במה גאים כאן?", "במה גאים כאן?");
    const was = page.viewportSize() ?? { width: 360, height: 780 };
    await page.setViewportSize({ width: was.height, height: was.width });
    await expect(page.locator(".tw-signs").getByRole("button", { name: "אלפקות" })).toBeVisible(slow);
    await page.setViewportSize(was);
    await button(page, "לחזור אל פרו").click();
    await button(page, "לחזור לגלובוס").click();
    await expect(words).toHaveText(/^איפה .+\?/, slow);
    await expect(page.locator(".tw-sign")).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  for (const { id, name, capital, people, thing, moment } of [
    { id: "EG", name: "מצרים", capital: "קהיר", people: "110 מיליון", thing: "תמרים", moment: /1869/ },
    { id: "IS", name: "איסלנד", capital: "רייקיאוויק", people: "400 אלף", thing: "מפל", moment: /930/ },
    { id: "GR", name: "יוון", capital: "אתונה", people: "10 מיליון", thing: "עץ זית", moment: /1821/ },
    { id: "NO", name: "נורווגיה", capital: "אוסלו", people: "6 מיליון", thing: "סירת עץ", moment: /1814/ },
    { id: "JP", name: "יפן", capital: "טוקיו", people: "מיליון", thing: "גג מקש", moment: /1868/ },
    { id: "TZ", name: "טנזניה", capital: "דודומה", people: "70 מיליון", thing: "באובב", moment: /1964/ },
    { id: "BR", name: "ברזיל", capital: "ברזיליה", people: "מיליון", thing: "עפיפונים", moment: /1822/ },
    { id: "CA", name: "קנדה", capital: "אוטווה", people: "מיליון", thing: "בונה", moment: /1867/ },
    {
      id: "MX",
      name: "מקסיקו",
      capital: "מקסיקו סיטי",
      people: "מיליון",
      thing: "גולגולת סוכר",
      moment: /1521/,
    },
    { id: "NL", name: "הולנד", capital: "אמסטרדם", people: "18 מיליון", thing: "טחנת רוח", moment: /1932/ },
    {
      id: "US",
      name: "ארצות הברית",
      capital: "וושינגטון",
      people: "מיליון",
      thing: "קונדור",
      moment: /1776/,
    },
    {
      id: "MG",
      name: "מדגסקר",
      capital: "אנטננריבו",
      people: "33 מיליון",
      thing: "סיפקה לבנה",
      moment: /1817/,
    },
  ])
    test(`after ${id} was found its history hangs on painted sheets`, async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      const came: string[] = [];
      page.on("response", (r) => came.push(new URL(r.url()).pathname));
      const words = await findCountry(page, id, name);
      if (id === "US") await glides(page, "20-US-condor");
      await pressName(page, "הדגל והבירה");
      await expect(words).toContainText(`${capital} היא עיר הבירה`, slow);
      await expect(page.locator(".tw-signs")).toContainText(people, slow);
      await page.waitForTimeout(2500);
      await fits(page);
      await shot(page, `20-${id}-flag`);
      await pressName(page, "במה גאים כאן?");
      await pressName(page, thing);
      await expect(words).not.toContainText("נוגעים בכל דבר", slow);
      await page.waitForTimeout(1500);
      await fits(page);
      await shot(page, `20-${id}-proud`);
      await pressName(page, "קצת היסטוריה");
      await pressName(page, moment);
      await page.waitForTimeout(2500);
      await fits(page);
      await shot(page, `20-${id}-history`);
      expect(came.filter((f) => /\/sheets-/.test(f))).toHaveLength(1);
      await button(page, `לחזור אל ${name}`).click();
      await button(page, "לחזור לגלובוס").click();
      await expect(words).toHaveText(/^איפה .+\?/, slow);
      expect(errors).toEqual([]);
    });

  test("the globe on a first visit without a net: a country rises with its own colours, and its landscape opens when it comes", async ({
    page,
  }) => {
    test.setTimeout(900_000);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await firstAsked(page, "PE");
    const missing = await phone(page, ["places", "music"]);
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    type Settles = "good" | "bad";
    const asked = (how: Settles) =>
      page.evaluate((how) => !!(window as unknown as { fake: Fake }).fake[how].countries, how);
    /** Google Play answers: the part is here, or it can't come now. */
    const answers = async (how: Settles) => {
      await expect.poll(() => asked(how), slow).toBe(true);
      await page.evaluate((how) => {
        const { fake } = window as unknown as { fake: Fake };
        const answer = fake[how].countries;
        fake.good = {};
        fake.bad = {};
        answer?.();
      }, how);
    };
    // Nobody who doesn't come to the globe is asked to bring it.
    await page.waitForTimeout(6000);
    expect(await asked("good")).toBe(false);

    await page.goto("/#/place/countries");
    await at(page, "רחוב הארצות");
    await answers("bad");
    const words = await findCountry(page, "PE", "פרו");
    // Choosing a country asks for it once more.
    await answers("bad");
    await expect(words).toContainText("הנוף שלה יגיע כשיהיה אינטרנט.", slow);
    await page.waitForTimeout(1500);
    await fits(page);
    await shot(page, "21-no-net");
    // The way out and the map work as always.
    await expect(button(page, "לחזור לגלובוס")).toBeVisible();
    await button(page, "מפה").click();
    await expect(page.getByRole("dialog", { name: "מפה" })).toBeVisible(slow);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: "מפה" })).toBeHidden(slow);

    await page.evaluate(() => dispatchEvent(new Event("online")));
    await expect(words).toContainText("הנוף שלה בדרך לכאן.", slow);
    await answers("good");
    await expect(page.locator(".tw-signs").getByRole("button", { name: "הדגל והבירה" })).toBeVisible(slow);
    await expect(words).not.toContainText("הנוף שלה");
    await page.waitForTimeout(1500);
    await shot(page, "21-came");
    await button(page, "לחזור לגלובוס").click();
    await expect(words).toHaveText(/^איפה .+\?/, slow);
    // Nothing was asked for that isn't on the phone.
    expect(missing).toEqual([]);
    expect(errors).toEqual([]);
  });

  test("the globe with a slow net: what is asked for comes first, and the country doesn't wait in the air", async ({
    page,
  }) => {
    test.setTimeout(900_000);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const parts: Record<string, string[]> = await (await page.request.get("/later.json")).json();
    let open = () => {};
    const net = new Promise<void>((done) => {
      open = done;
    });
    const asked: string[] = [];
    await page.route("**/assets/**", async (route) => {
      const file = new URL(route.request().url()).pathname.slice(1);
      if (parts.countries?.includes(file)) {
        asked.push(file);
        await net;
      }
      return route.continue();
    });
    await firstAsked(page, "PE");
    await page.goto("/#/place/countries");
    await at(page, "רחוב הארצות");
    await page.waitForTimeout(6000);
    expect(asked).toEqual([]);
    await walk(page, upright(page) ? [3.92, 8.5] : [3.83, 5.39], 0.6);
    await expect.poll(() => asked.length, slow).toBe(1);
    const words = await findCountry(page, "PE", "פרו");
    await expect(words).toContainText("הנוף שלה בדרך לכאן.", slow);
    await fits(page);
    await shot(page, "22-slow-net");
    open();
    await expect(page.locator(".tw-signs").getByRole("button", { name: "הדגל והבירה" })).toBeVisible(slow);
    await page.waitForTimeout(1500);
    await shot(page, "22-came");
    expect(new Set(asked).size).toBe(asked.length);
    expect(errors).toEqual([]);
  });

  test("how large Peru is: one chooses a country, guesses, and sees how often one goes into the other", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const words = await findPeru(page);
    const signs = page.locator(".tw-signs");
    await pressName(page, "כמה היא גדולה?");
    await expect(words).toContainText("כמה גדולה פרו?", slow);
    await expect(signs.getByRole("button")).toHaveCount(3, slow);
    await fits(page);
    await shot(page, "19-size-choose");
    await pressName(page, "ישראל");
    await expect(words).toContainText("כמה פעמים ישראל נכנסת בפרו?", slow);
    // The stick makes room for the amount.
    const amount = page.getByRole("group", { name: "כמה פעמים" });
    for (let i = 0; i < 4; i++) await amount.getByRole("button", { name: "עוד עשר" }).press("Enter");
    await amount.getByRole("button", { name: "פחות אחד" }).press("Enter");
    await expect(amount.locator("output")).toHaveText("40");
    await button(page, "עזרה").click();
    await button(page, "רמז קטן").click();
    await expect(words).toContainText("אחת כבר בפנים", slow);
    await page.waitForTimeout(1500);
    await fits(page);
    await shot(page, "19-size-guess");
    await button(page, "לראות כמה נכנסות").click();
    await expect(words).toContainText("כל עותק תופס בדיוק אותו שטח", slow);
    await expect(words).toContainText("ישראל נכנסת בערך 58 פעמים", slow);
    await expect(words).toContainText("ניחשת 40, ממש בכיוון.");
    await expect(signs.getByRole("button")).toHaveCount(3);
    await fits(page);
    await shot(page, "19-size-told");
    // The next one is chosen by walking into its circle, and whoever turns the phone stays at it.
    await walk(page, upright(page) ? [6.66, 9.4] : [8.24, 9.46], 0.7);
    await expect(words).toContainText("כמה פעמים", slow);
    const was = page.viewportSize() ?? { width: 360, height: 780 };
    await page.setViewportSize({ width: was.height, height: was.width });
    await expect(words).toContainText("כמה פעמים", slow);
    await page.setViewportSize(was);
    await button(page, "לראות כמה נכנסות").click();
    await expect(words).toContainText("ניחשת 1", slow);
    await button(page, "לחזור אל פרו").click();
    await expect(words).toContainText("תפוחי אדמה", slow);
    await button(page, "לחזור לגלובוס").click();
    await expect(words).toHaveText(/^איפה .+\?/, slow);
    expect(errors).toEqual([]);
  });

  test("in the street of words one chooses a language, and then plays a round at the stall", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/#/place/languages");
    await at(page, "רחוב המילים");
    const words = page.locator(".tw-told");
    const said = page.locator(".tw-said");
    await expect(words).toContainText("איזו שפה לומדים?", slow);
    await fits(page);
    // A page that is rolled up says that it isn't open yet, and nothing else happens.
    const rolled: Record<string, [number, number]> = {
      desktop: [760, 207],
      "galaxy-a16": [247, 265],
      "galaxy-a16-sideways": [443, 93],
    };
    await walk(page, [-0.2, 15.6]);
    await shot(page, "30-languages");
    await pictures(page, 12);
    await page.mouse.click(...(rolled[test.info().project.name] as [number, number]));
    await expect(words).toContainText("עברית עוד לא נפתחה", slow);
    const pick = button(page, "לבחור אנגלית");
    await walk(page, [-1.35, 14.2]);
    await expect(pick).toHaveAttribute("aria-disabled", "false", slow);
    await pick.click();
    await expect(words).toContainText("הרחוב עבר לאנגלית", slow);
    const run = button(page, "לרוץ אל הדוכן");
    await expect(run).toHaveAttribute("aria-disabled", "false", slow);
    await shot(page, "31-english");
    await run.click();
    await expect(words).toContainText("מה ביקשו ממך?", slow);
    // Which word comes first is up to chance.
    await expect(said).toContainText(/please!|Where is|Look!|Can (you|I)/, slow);
    await fits(page);
    await shot(page, "32-stall");
    // The help says which word matters, and then what it is.
    const help = button(page, "עזרה");
    await help.click();
    await page.getByRole("button", { name: "רמז קטן" }).click();
    await expect(words).toContainText("המילה החשובה היא", slow);
    await looksAtAnother(page, (i) => shot(page, `stall-${i}`));

    const choose = button(page, "לבחור");
    const on = button(page, "הלאה");
    // A word that was missed comes once more, so a round may be longer than six.
    for (let asked = 0; asked < 14; asked++) {
      for (const x of [2.5, 4.35, 6.2]) {
        await walk(page, [x, 3.7]);
        if (!(await comes(choose))) continue;
        await choose.click();
        await expect(words).toContainText(/נכון. בעברית|מקשיבים שוב/, slow);
        if (await on.isVisible()) break;
      }
      await expect(words).toContainText("נכון. בעברית", slow);
      if (!asked) await shot(page, "33-right");
      await expect(on).toHaveAttribute("aria-disabled", "false", slow);
      await on.click();
      await expect(words).not.toContainText("נכון. בעברית", slow);
      if (await words.filter({ hasText: "סיבוב שלם!" }).isVisible()) break;
    }
    await expect(words).toContainText("סיבוב שלם!", slow);
    await fits(page);
    await shot(page, "34-round");
    // In the middle circle there is more, from the next shelf, for whoever comes back to it.
    await walk(page, [4.35, 6.3]);
    await walk(page, [4.35, 3.7]);
    await expect(words).toContainText("עוד סיבוב", slow);
    await shot(page, "34-more");
    await walk(page, [4.35, 6.3]);
    // From there one goes on to the letter stones, where one letter makes another word.
    const further = button(page, "לרוץ אל אבני האותיות");
    await expect(further).toHaveAttribute("aria-disabled", "false", slow);
    await further.click();
    await expect(words).toContainText("מקשיבים, והולכים אל האות", slow);
    await expect(said).toContainText(/hat, bat|cap, map/, slow);
    await fits(page);
    await shot(page, "35-letters");
    for (const x of [-1.64, 0, 1.64]) {
      await walk(page, [x, 14.6]);
      await choose.click();
      await expect(words).toContainText(/הצליל הראשון השתנה|זאת לא המילה/, slow);
      if (await on.isVisible()) break;
    }
    await expect(words).toContainText(/hat → bat|cap → map/, slow);
    await shot(page, "36-changed");
    // One can always walk away, and whoever comes back finds the street in the language that was chosen.
    await walk(page, [1, 19.5]);
    await expect(words).toBeHidden(slow);
    await page.reload();
    await at(page, "רחוב המילים");
    await expect(words).toBeHidden(slow);
    await walk(page, [-4.7, 15.2]);
    await expect(words).toContainText("איזו שפה לומדים?", slow);
    expect(errors).toEqual([]);
  });

  test("whoever knows the shelves before gets to a further one, and finds its things", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript(knows, before("city"));
    await page.goto("/#/place/languages");
    await at(page, "רחוב המילים");
    const words = page.locator(".tw-told");
    const said = page.locator(".tw-said");
    const choose = button(page, "לבחור");
    await walk(page, [4.35, 6.3]);
    await expect(words).toContainText("מה ביקשו ממך?", slow);
    await expect(said).toContainText(/please!|Where is|Look!|Can (you|I)/, slow);
    const sentence = (await said.innerText()).replace(/\s+/g, " ");
    const named: Record<string, string> = { firetruck: "fire truck", trafficlight: "traffic light" };
    expect(
      shelves.city?.some((id) => sentence.includes(named[id] ?? id)),
      sentence,
    ).toBe(true);
    await pictures(page, 20);
    await fits(page);
    await shot(page, "34-city");
    for (const x of [2.5, 4.35, 6.2]) {
      await walk(page, [x, 3.7]);
      if (!(await comes(choose))) continue;
      await choose.click();
      await expect(words).toContainText(/נכון. בעברית|מקשיבים שוב/, slow);
      if (await words.filter({ hasText: "נכון. בעברית" }).isVisible()) break;
    }
    await expect(words).toContainText("נכון. בעברית", slow);
    await shot(page, "34-city-right");
    expect(errors).toEqual([]);
  });

  test("the press prints a newspaper: four pictures, each with its own sentence, and a wrong one is compared", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript(() => {
      localStorage.setItem("brainy.language", "en");
      // Whoever was at every station gets every way to say when.
      for (const at of ["thrice", "bell", "done"]) localStorage.setItem(`brainy.${at}.en`, '{"a":1}');
    });
    await page.goto("/#/place/languages");
    await at(page, "רחוב המילים");
    const words = page.locator(".tw-told");
    const on = button(page, "הלאה");
    // From the middle of the press: so far to its side, and so far before it.
    const before = (u: number, v: number) =>
      [-4.8 + u * Math.cos(0.42) + v * Math.sin(0.42), -6 - u * Math.sin(0.42) + v * Math.cos(0.42)] as const;
    await walk(page, [1, 8]);
    await walk(page, before(0.92, 10.4), 0.3);
    const sentences = new Set<string>();
    let missed = false;
    for (let picture = 1; picture <= 4; picture++) {
      await expect(words).toContainText(`תמונה ${picture} מתוך 4`, slow);
      await pictures(page, 8);
      await fits(page);
      if (picture === 1) await shot(page, "37-press");
      for (const u of [-1.72, 0, 1.72]) {
        await walk(page, before(u, 8.7), 0.3);
        await expect(button(page, "לבחור")).toBeVisible(slow);
        await button(page, "לבחור").click();
        await expect(words).toContainText(/^.?(She|He|They|It) /, slow);
        const wrong = (await words.innerText()).includes("ומה רואים בתמונה של העיתון?");
        if (!wrong) break;
        // What was chosen hangs beside the picture, and one tries once more.
        if (!missed) await shot(page, "38-compared");
        missed = true;
        await expect(on).toBeVisible(slow);
        await on.click();
        await expect(words).toContainText("איזה משפט מתאים לתמונה?", slow);
      }
      sentences.add(await words.locator("b").first().innerText());
      if (picture === 1) await shot(page, "38-printed");
      await expect(on).toHaveAttribute("aria-disabled", "false", slow);
      await on.click();
    }
    expect(sentences.size).toBe(4);
    await expect(words).toContainText("העיתון מוכן!", slow);
    const paper = page.locator(".tw-paper img");
    await expect(paper).toBeVisible(slow);
    await pictures(page, 12);
    await fits(page);
    await shot(page, "38-newspaper");
    // One may walk away from it at once, and it isn't in the way any more.
    await walk(page, [0.6, -3]);
    await expect(paper).toBeHidden(slow);
    expect(errors).toEqual([]);
  });

  test("a story at the library goes where one chooses, and always comes to its end", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem("brainy.language", "en"));
    await page.goto("/#/place/languages");
    await at(page, "רחוב המילים");
    const words = page.locator(".tw-told");
    const said = page.locator(".tw-said");
    const choose = button(page, "לבחור");
    const on = button(page, "הלאה");
    await walk(page, [1, 8]);
    await walk(page, [0.6, -3]);
    await expect(words).toBeHidden(slow);
    await walk(page, [0, -21.5]);
    await expect(words).toContainText("לאן הסיפור ממשיך?", slow);
    await expect(said).toContainText(/Where is my (hat|cup)\?/, slow);
    await pictures(page, 12);
    await fits(page);
    await shot(page, "39-story");
    // Wherever one goes the story goes on, and it always comes to its end.
    for (let part = 0; part < 9 && !(await on.isVisible()); part++) {
      const before = await said.innerText();
      await walk(page, [part % 2 ? 1.3 : -1.3, -23.4]);
      if (!(await comes(choose))) continue;
      await choose.click();
      await expect(said).not.toHaveText(before, slow);
      await expect(on.or(button(page, "לשמוע שוב"))).toBeVisible(slow);
      await pictures(page, 10);
    }
    await expect(words).toContainText(/Here is my hat!|I drink milk/, slow);
    await shot(page, "40-end");
    await expect(on).toHaveAttribute("aria-disabled", "false", slow);
    await on.click();
    await expect(words).toContainText("מה קרה בסיפור?", slow);
    await pictures(page, 10);
    await fits(page);
    for (const x of [-1.3, 1.3]) {
      await walk(page, [x, -23.4]);
      if (!(await comes(choose))) continue;
      await choose.click();
      await expect(words).toContainText(/הכובע היה באורן|בספל היה חלב|עוד לא/, slow);
      if (await on.isVisible()) break;
    }
    await expect(words).toContainText(/הכובע היה באורן|בספל היה חלב/, slow);
    await shot(page, "41-told");
    expect(errors).toEqual([]);
  });

  /** Goes on through what is shown before a question, until it is one's own turn. Answers all that was shown. */
  const shown = async (page: Page, turn: RegExp) => {
    const words = page.locator(".tw-told");
    const all: string[] = [];
    await expect(words).toBeVisible(slow);
    for (let i = 0; i < 40; i++) {
      // Read and pressed in one moment: on a slow machine it goes on by itself in between, and the press would skip what comes.
      // After "עכשיו תורך" it goes on alone at once.
      const text = await words.evaluate(
        (told, [turn, last]) => {
          const text = (told as HTMLElement).innerText;
          // The same words again: the page hasn't followed the press yet.
          if (text !== last && !new RegExp(`${turn}|רגע|עכשיו תורך`).test(text))
            document.querySelector<HTMLElement>('button[aria-label="הלאה"]')?.click();
          return text;
        },
        [turn.source, all.at(-1) ?? ""] as const,
      );
      if (turn.test(text)) return all.join("\n");
      all.push(text);
      await pictures(page, 2);
    }
    await expect(words).toContainText(turn, slow);
    return all.join("\n");
  };

  test("three friends show what happens now, and seven stones what happens every day", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem("brainy.language", "en"));
    await page.goto("/#/place/languages");
    await at(page, "רחוב המילים");
    const words = page.locator(".tw-told");
    const said = page.locator(".tw-said");
    const choose = button(page, "לבחור");
    const on = button(page, "הלאה");
    const circles = [-1.3, 0.6, 2.5] as const;
    /** Goes from circle to circle until the right one is found. Answers whether another one was tried before it. */
    const find = async (all: readonly (readonly [number, number])[], right: RegExp) => {
      for (const [i, spot] of all.entries()) {
        await walk(page, spot, 0.3);
        if (!(await comes(choose))) continue;
        await choose.click();
        await expect(words).toContainText(/נכון!|שוב|קודם|אומר/, slow);
        await pictures(page, 4);
        if (await on.isVisible()) {
          await expect(words).toContainText(right);
          return i > 0;
        }
      }
      throw new Error("no circle was right");
    };

    // Somebody does what the sentence says, and whoever was mistaken for them says what they do.
    await walk(page, [1, 8]);
    await walk(page, [0.9, -1]);
    await walk(page, [1.55, -7.9]);
    // First one meets each sentence with whoever does it, and then one's own figure shows alone how one plays.
    const met = await shown(page, /^ורצים אל מי שעושה את זה/);
    await expect
      .poll(
        () =>
          page.evaluate(() => {
            type Seen = HTMLCanvasElement & { where?: () => { z: number } };
            return [...document.querySelectorAll<Seen>("canvas")].find((c) => c.where)?.where?.().z ?? 0;
          }),
        slow,
      )
      .toBeLessThan(-9.4);
    const before = met + (await shown(page, /^רצים אל מי שעושה את זה/));
    expect(before).toMatch(/(היא|הוא) \S+ עכשיו/);
    expect(before).toContain("ככה משחקים");
    expect(before).toContain("נכון! ");
    await expect(said).toContainText(/(She|He) is \w+ing\./, slow);
    await pictures(page, 10);
    await fits(page);
    await shot(page, "42-now");
    await looksAtAnother(page, (i) => shot(page, `now-${i}`));
    for (let asked = 0; asked < 2; asked++) {
      await find(
        circles.map((x) => [x, -9.9] as const),
        /נכון! (היא|הוא) \S+ עכשיו/,
      );
      if (!asked) await shot(page, "43-doing");
      await expect(on).toHaveAttribute("aria-disabled", "false", slow);
      await on.click();
      await walk(page, [1.55, -7.9]);
      if (!asked) await shown(page, /^רצים אל מי שעושה את זה/);
    }
    // After two of them one of the friends stops, and then another sentence is true.
    await expect(words).toContainText(/הפסיק.* מה נכון עכשיו\?/, slow);
    await pictures(page, 10);
    await fits(page);
    await shot(page, "44-stopped");
    await find(
      [circles[0], circles[2]].map((x) => [x, -9.9] as const),
      /עומד.*not/,
    );

    // One lights the days of the sentence, and then the week goes by.
    await walk(page, [0.9, -1]);
    await walk(page, [0, 7]);
    await walk(page, [-2, 17.5]);
    await walk(page, [-4.5, 17.6]);
    const how = await shown(page, /^חסרה/);
    // The sentence has a gap, and the s for it lies in the street. Whoever plays carries it there.
    await expect(said).toContainText("___", slow);
    await pictures(page, 6);
    await fits(page);
    await shot(page, "45-s-lies");
    await walk(page, [-3.8, 15.5], 0.4);
    await expect(words).toContainText("ושמים אותה ברווח", slow);
    await pictures(page, 4);
    await shot(page, "45-s-carried");
    for (let x = -4.6; x > -8.6 && /ברווח/.test(await words.innerText()); x -= 0.5) {
      await walk(page, [x, 13.9], 0.3);
      await pictures(page, 6);
    }
    await expect(said).toContainText(/(runs|reads|eats|drinks)/, slow);
    await shown(page, /^מדליקים את הימים שבמשפט/);
    expect(how).toContain("והשבוע עובר");
    await pictures(page, 10);
    await fits(page);
    await shot(page, "45-days");
    const sentence = await said.innerText();
    const names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const every = sentence.includes("every day");
    const days = names.flatMap((d, i) => (every || sentence.includes(`${d}`) ? [i] : []));
    // A week with nothing in it is missing something.
    await choose.click();
    await expect(words).toContainText("גם היום הזה במשפט", slow);
    await shot(page, "46-missing");
    for (const day of days) {
      const z = 17.4 - day * 1.56;
      if (!every) await walk(page, [-4.7, z], 0.3);
      await walk(page, [-6.3, z], 0.25);
      await pictures(page, 6);
      if (!every) await walk(page, [-4.7, z], 0.3);
    }
    await expect(choose).toBeVisible(slow);
    await pictures(page, 6);
    await shot(page, "47-laid");
    await choose.click();
    await expect(words).toContainText("נכון!", slow);
    await shot(page, "48-week");
    expect(errors).toEqual([]);
  });

  test("one thing stands there in three times, and it happens before one's eyes", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem("brainy.language", "en"));
    await page.goto("/#/place/languages");
    await at(page, "רחוב המילים");
    const words = page.locator(".tw-told");
    const said = page.locator(".tw-said");
    const choose = button(page, "לבחור");
    const on = button(page, "הלאה");
    const times = { soon: -6.65, now: -4.9, past: -3.15 } as const;
    const wait = [-5.5, 7.1] as const;

    await walk(page, [0, 8]);
    await walk(page, wait);
    // First the three times of one thing, and then one's own figure shows alone how one plays.
    const met = await shown(page, /^(מתי זה|מסתכלים: מה חסר)/);
    for (const time of ["אתמול: ", "עכשיו: ", "עוד מעט: ", "ככה משחקים"]) expect(met).toContain(time);
    const things: string[] = [];
    for (let asked = 0; asked < 3; asked++) {
      await expect(said).toContainText(/(She|He|They|It) .*\./, slow);
      await pictures(page, 20);
      await fits(page);
      const sentence = (await said.innerText()).replace(/\s+/g, " ");
      things.push(sentence.match(/milk|flower|cake|box|letter|wall|rain/)?.[0] ?? sentence);
      await shot(page, `49-three-times-${asked}`);
      if (!asked) await looksAtAnother(page, (i) => shot(page, `three-times-${i}`));
      const time = /yesterday/.test(sentence) ? "past" : /going to/.test(sentence) ? "soon" : "now";
      // Help tells where to look and then the rule, and never the answer.
      if (asked === 1) {
        for (const [hint, tells] of [
          ["רמז קטן", "מסתכלים: מה כבר קרה, מה קורה, ומה עוד יקרה?"],
          ["עוד רמז", "עוד מעט."],
        ] as const) {
          await button(page, "עזרה").click();
          await button(page, hint).click();
          await expect(words).toContainText(tells, slow);
        }
        await fits(page);
        await shot(page, "49-help");
      }
      // A wrong one tells what it was there, and the right one happens.
      if (!asked) {
        await walk(page, [times[time === "now" ? "past" : "now"], 5.2], 0.3);
        await expect(choose).toBeVisible(slow);
        await choose.click();
        await expect(words).toContainText(/לא, (אתמול|עכשיו)/, slow);
      }
      await walk(page, [times[time], 5.2], 0.3);
      await expect(choose).toBeVisible(slow);
      await choose.click();
      await expect(words).toContainText("נכון!", slow);
      await pictures(page, 24);
      await fits(page);
      await shot(page, `50-it-happens-${asked}`);
      await expect(on).toHaveAttribute("aria-disabled", "false", slow);
      await on.click();
      await walk(page, wait);
      await shown(page, /^(מתי זה|מסתכלים: מה חסר)/);
    }
    // It is always another thing than the one before. What was missed comes back after something else.
    expect(things[1]).not.toBe(things[0]);
    expect(things[2]).not.toBe(things[1]);
    expect(errors).toEqual([]);
  });

  test("the bell rings in the midst of things, and the thing itself shows what is done", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript(() => {
      localStorage.setItem("brainy.language", "en");
      // Everything but the box was found once, so that it comes first.
      const looks = ["plant", "eat", "write", "paint", "spill"].map((f) => [`looks-${f}`, 1]);
      localStorage.setItem("brainy.done.en", JSON.stringify(Object.fromEntries(looks)));
    });
    await page.goto("/#/place/languages");
    await at(page, "רחוב המילים");
    const words = page.locator(".tw-told");
    const said = page.locator(".tw-said");
    const choose = button(page, "לבחור");
    const on = button(page, "הלאה");

    // Three times the same thing, as it was when the bell rang.
    await walk(page, [0, 8]);
    await walk(page, [0.9, -1]);
    await walk(page, [2.4, -5]);
    await walk(page, [4.4, -9.5]);
    const met = await shown(page, /^איך זה נראה כשהפעמון צלצל/);
    expect(met).toContain("הפעמון צלצל!");
    expect(met).toContain("ככה משחקים");
    await expect(said).toContainText("when the bell rang.", slow);
    await pictures(page, 20);
    await fits(page);
    await shot(page, "54-bell");
    await looksAtAnother(page, (i) => shot(page, `bell-${i}`));
    const sentence = await said.innerText();
    const right = /finished/.test(sentence) ? 6.75 : /(was|were) \w+ing/.test(sentence) ? 5 : 3.25;
    await walk(page, [right, -11.4], 0.3);
    await expect(choose).toBeVisible(slow);
    await choose.click();
    await expect(words).toContainText("נכון!", slow);
    await pictures(page, 24);
    await fits(page);
    await shot(page, "55-rang");

    // And what is done already one sees now.
    await walk(page, [1.5, -12.6]);
    await walk(page, [-4, -16.5]);
    await walk(page, [-4.8, -20.4]);
    await shown(page, /^רצים אל איך שזה נראה עכשיו/);
    await expect(said).toContainText("He has opened the box.", slow);
    await pictures(page, 20);
    await fits(page);
    await shot(page, "57-door");
    await looksAtAnother(page, (i) => shot(page, `done-${i}`));
    for (const x of [-7.2, -3.8]) {
      await walk(page, [x, -22.2], 0.3);
      if (!(await comes(choose))) continue;
      await choose.click();
      await expect(words).toContainText(/נכון!|עוד סגורה/, slow);
      await pictures(page, 4);
      if (await on.isVisible()) break;
    }
    await expect(words).toContainText("הקופסה פתוחה", slow);
    await shot(page, "58-open");
    expect(errors).toEqual([]);
  });

  test("a friend in the street of words talks with whoever plays, from the hello to the bye", async ({
    page,
  }) => {
    const errors: string[] = [];
    const asked: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("request", (r) => asked.push(r.url()));
    await page.addInitScript(() => localStorage.setItem("brainy.language", "en"));
    await page.goto("/#/place/languages");
    await at(page, "רחוב המילים");
    const words = page.locator(".tw-told");
    const said = page.locator(".tw-said");
    const choose = button(page, "לבחור");
    const on = button(page, "הלאה");
    /** From him: to the right of the picture, and into the street. */
    const spot = (side: number, out: number) => [8.35 - out, 14.3 + side] as const;
    const up = upright(page);
    const answers = up
      ? [spot(-1.32, 1.1), spot(-0.42, 2.3), spot(0.7, 1.5)]
      : [spot(-2.05, 1.15), spot(-0.75, 2.1), spot(0.95, 1.4)];
    const pieces = up
      ? [spot(-1.34, 1), spot(-0.34, 1.78), spot(0.68, 1.2)]
      : [spot(-2.05, 1), spot(-0.7, 1.55), spot(0.95, 1.1)];
    /** Goes to an answer, hears it, and only then says it to him. */
    const answer = async (i: number, mine: string, his: string) => {
      await walk(page, answers[i] as readonly [number, number], 0.25);
      await expect(said).toContainText(mine, slow);
      await fits(page);
      await choose.click();
      await expect(said).toContainText(his, slow);
    };
    await walk(page, spot(-0.5, 2.4));
    await expect(said).toContainText("Hello! How are you?", slow);
    await expect(words).toContainText("מה עונים?", slow);
    await fits(page);
    await shot(page, "42-hello");
    // The help: all of it in Hebrew, and then piece by piece.
    await button(page, "עזרה").click();
    await page.getByRole("button", { name: "רמז קטן" }).click();
    await expect(words).toContainText("שלום! מה שלומך?", slow);
    await button(page, "עזרה").click();
    await page.getByRole("button", { name: "עוד רמז" }).click();
    await expect(words).toContainText("How are you", slow);
    await answer(1, "I am happy.", "Good! I am happy too!");
    await expect(on).toHaveAttribute("aria-disabled", "false", slow);
    await on.click();

    await expect(words).toContainText("מה בא לך?", slow);
    await shot(page, "43-want");
    await answer(1, "Some milk, please!", "Sorry? Say it again, please!");
    await expect(words).toContainText("איך אומרים את זה?", slow);
    await shot(page, "44-again");
    // The words lie in another order each time, and whoever goes by each of them three times has built the sentence.
    for (let i = 0; i < 9 && (await words.innerText()).includes("איך אומרים"); i++) {
      await walk(page, pieces[i % 3] as readonly [number, number], 0.25);
      await pictures(page, 6);
    }
    await expect(said).toContainText("Here you are!", slow);
    await pictures(page, 12);
    await shot(page, "45-here");
    await expect(on).toHaveAttribute("aria-disabled", "false", slow);
    await on.click();

    await expect(words).toContainText("עכשיו שואלים", slow);
    // Whoever goes away in the middle can, and comes back to the same place.
    await walk(page, [1.5, 14.3], 1);
    await expect(words).not.toContainText("עכשיו שואלים", slow);
    await walk(page, spot(-0.5, 2.4));
    await expect(words).toContainText("עכשיו שואלים", slow);
    await answer(1, "Where is your hat?", "It is in the tree!");
    await pictures(page, 12);
    await shot(page, "46-hat");
    await expect(on).toHaveAttribute("aria-disabled", "false", slow);
    await on.click();

    await expect(words).toContainText("נפרדים", slow);
    await answer(0, "Yes! See you!", "Great! Bye!");
    await expect(on).toHaveAttribute("aria-disabled", "false", slow);
    await on.click();
    await expect(words).toContainText("שיחה שלמה באנגלית!", slow);
    await pictures(page, 16);
    await shot(page, "47-bye");
    // And the next one begins otherwise.
    await walk(page, answers[1] as readonly [number, number], 0.25);
    await expect(words).toContainText("עוד שיחה", slow);
    await choose.click();
    await expect(said).toContainText("Hello again! How are you?", slow);
    expect(errors).toEqual([]);
    // Nothing is asked of any server: everything that was said came with the street.
    const { origin } = new URL(page.url());
    expect(asked.filter((u) => u.startsWith("http") && !u.startsWith(origin))).toEqual([]);
  });
});
