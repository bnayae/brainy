import { expect, type Locator, type Page, test } from "@playwright/test";
import { byMap } from "./menu";

const slow = { timeout: 90_000 };
const shot = async (page: Page, name: string) => {
  await page.screenshot({ path: `shots/${test.info().project.name}-town-${name}.png` });
};
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });
const at = async (page: Page, title: string) => {
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible(slow);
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
  for (const b of await page.getByRole("button").all()) {
    const box = await b.boundingBox();
    if (!box) continue;
    const name = (await b.getAttribute("aria-label")) ?? (await b.innerText());
    expect(Math.min(box.width, box.height), name).toBeGreaterThanOrEqual(47.9);
    expect(box.x, name).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width, name).toBeLessThanOrEqual(size.width);
  }
}
/** Runs until the player stands at a gate: with the thumb on the stick of a phone, and with the keys of a computer. */
const runTo = (page: Page, x: 0 | 1, y: 0 | -1, gate: string) => run(page, x, y, button(page, gate));
async function run(page: Page, x: 0 | 1, y: number, enter: Locator) {
  if (test.info().project.name === "desktop") {
    const keys = [...(x ? ["ArrowRight"] : []), ...(y ? [y > 0 ? "ArrowUp" : "ArrowDown"] : [])];
    for (const k of keys) await page.keyboard.down(k);
    await expect(enter).toBeVisible({ timeout: 60_000 });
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
    await expect(enter).toBeVisible({ timeout: 60_000 });
    await page.mouse.up();
  }
}

/** So many pictures of the world: on a slow machine a walk is counted in them, and not in seconds. */
const pictures = (page: Page, many: number) =>
  page.evaluate(async (n) => {
    for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame);
  }, many);

/** The thumb on the stick: x to the right and y forward, from -1 to 1. A computer gets the stick too, because keys go only straight. */
async function thumb(page: Page) {
  await page.addStyleTag({ content: ".b-stick { display: grid !important; }" });
  const box = await page.locator(".b-stick").boundingBox();
  const [cx, cy] = box ? [box.x + box.width / 2, box.y + box.height / 2] : [0, 0];
  return {
    async push(x: number, y: number) {
      await page.mouse.move(cx, cy);
      await page.mouse.down();
      await page.mouse.move(cx + x * 40, cy - y * 40);
    },
    rest: () => page.mouse.up(),
  };
}

/** From where one comes into the street of countries to the circle at the globe: another one in a picture on its side. */
async function toGlobe(page: Page, choose: Locator) {
  // With keys one can't go a little to the side, so a computer gets the stick too.
  await page.addStyleTag({ content: ".b-stick { display: grid !important; }" });
  const { width, height } = page.viewportSize() as { width: number; height: number };
  const box = (await page.locator(".b-stick").boundingBox()) as {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  const [cx, cy] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + (width < height ? 0.195 : 0.145) * 40, cy - 40);
  await expect(choose).toBeVisible({ timeout: 90_000 });
  await page.mouse.up();
}

test.describe("walking between the places", () => {
  test.setTimeout(600_000);
  test.use({ actionTimeout: 120_000 });
  // CI draws without a graphics chip, so it is drawn light.
  test.beforeEach(({ page }) => page.addInitScript(() => localStorage.setItem("brainy.street.level", "0")));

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
    // The street simply ends behind the player, beside the gate. Two sweeps of the finger turn round to it, a little past the gate.
    for (const _ of [1, 2]) {
      await page.mouse.move(344, 220);
      await page.mouse.down();
      await page.mouse.move(17, 220, { steps: 4 });
      await page.mouse.up();
    }
    await run(page, 0, 1, map);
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
    await expect(async () => {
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
    // The place lies straight ahead, a hair to the left. Whoever stops there has it: the camera turns, and the stone is
    // to the right.
    const stick = await thumb(page);
    await expect(async () => {
      await stick.push(-0.04, 1);
      await pictures(page, 24);
      await stick.rest();
      await expect(cold).toBeVisible({ timeout: 1500 });
    }).toPass({ timeout: 120_000 });
    await expect(words).toContainText("להקפיא מים");
    await expect(words).toContainText("נעמדים על האבן שמאירה");
    await fits(page);
    const { width, height } = page.viewportSize() as { width: number; height: number };
    const [x, y] = width < height ? [0.37, 0.16] : [0.1, 0.39];
    for (const way of [1, -1, 1, -1]) {
      await stick.push(x * way, y * way);
      await expect(cold)
        .toHaveAttribute("aria-disabled", "false", { timeout: 15_000 })
        .catch(() => {});
      await stick.rest();
      await page.waitForTimeout(1500);
      if ((await cold.getAttribute("aria-disabled")) === "false") break;
    }
    await shot(page, "16-water");
    await cold.click();
    await expect(words).toContainText("שש זרועות", slow);
    await fits(page);
    await shot(page, "17-ice");
    await button(page, "להפשיר").click();
    await expect(cold).toBeVisible(slow);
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
    if (test.info().project.name === "desktop") {
      await page.keyboard.down("ArrowRight");
      await expect(async () => {
        await page.keyboard.press("ArrowUp", { delay: 250 });
        await expect(sign).toBeVisible({ timeout: 700 });
      }).toPass(slow);
      await page.keyboard.up("ArrowRight");
    } else await run(page, 1, 0.37, sign);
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
    await expect(words).toContainText("מה נוגע בו כל הזמן?", { timeout: 30_000 });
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
    const stick = await thumb(page);
    await stick.push(-0.079, 1);
    await expect(send.or(join).or(button(page, "לשלוח קור"))).toBeVisible({ timeout: 120_000 });
    await stick.rest();
    await expect(send).toBeVisible();
    await expect(words).toContainText("להרכיב מים");
    await expect(words).toContainText("לחמצן יש שתי ידיים פנויות");
    await fits(page);
    await shot(page, "18-build");
    const { width, height } = page.viewportSize() as { width: number; height: number };
    const [x, y] = width < height ? [-0.17, 0.36] : [-0.27, 0.3];
    for (const way of [1, -1, 1, -1]) {
      await stick.push(x * way, y * way);
      await expect(send)
        .toHaveAttribute("aria-disabled", "false", { timeout: 25_000 })
        .catch(() => {});
      await stick.rest();
      await page.waitForTimeout(1500);
      if ((await send.getAttribute("aria-disabled")) === "false") break;
    }
    await expect(words).toContainText("המימן יוצא לדרך");
    await send.click();
    await expect(words).toContainText("נשארה יד אחת פנויה", slow);
    await expect(send).toHaveAttribute("aria-disabled", "false");
    await send.click();
    await expect(words).toContainText("H₂O", slow);
    await fits(page);
    await shot(page, "19-water-made");
    // One leaves in the middle, and nothing holds one back. A little later the proteins wait for whoever stops.
    await expect(async () => {
      await stick.push(0.22, -1);
      await pictures(page, 30);
      await stick.rest();
      await expect(join).toBeVisible({ timeout: 1500 });
    }).toPass({ timeout: 120_000 });
    await expect(words).toContainText("לחבר שני חלבונים");
    await fits(page);
    await shot(page, "20-proteins");
    expect(errors).toEqual([]);
  });

  test("a press on a sign sends the power to it, and the player runs there alone. The stick takes over", async ({
    page,
  }) => {
    // A power that was chosen in a game is here before anyone can press a sign.
    await page.addInitScript(() => localStorage.setItem("brainy.power.decoder", "crane"));
    const powers: string[] = [];
    page.on("requestfinished", (r) => /\/bag-[^/]*\.js/.test(r.url()) && powers.push(r.url()));
    await page.goto("/#/place/square");
    await at(page, "כיכר המזרקה");
    expect(powers).toHaveLength(1);
    // Where the sign over the gate to the words is, in each size.
    const signs: Record<string, [number, number]> = {
      desktop: [831, 354],
      "galaxy-a16": [311, 352],
      "galaxy-a16-sideways": [478, 160],
    };
    const [x, y] = signs[test.info().project.name] as [number, number];
    const says = page.locator(".tw-said");
    await page.mouse.click(x, y);
    await expect(says).toHaveText("רצים אל רחוב המילים");
    await shot(page, "8-sign");
    if (test.info().project.name === "desktop") await page.keyboard.press("ArrowDown");
    else await page.locator(".b-stick").click({ position: { x: 90, y: 60 } });
    await expect(says).not.toHaveText("רצים אל רחוב המילים");
    await page.mouse.click(x, y);
    await expect(says).toHaveText("רצים אל רחוב המילים");
    await expect(page).toHaveURL(/#\/place\/languages$/, { timeout: 300_000 });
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
      await expect(button(page, `להיכנס אל ${title}`)).toBeVisible({ timeout: 200_000 });
      await page.waitForTimeout(12_000);
      await shot(page, `10-way-${place}`);
      const game = place === "forge";
      await expect(page).toHaveURL(game ? /#\/game\/bronze-forge$/ : new RegExp(`#/place/${place}$`), {
        timeout: 300_000,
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

  test("a device without 3D gets to the same places, and the map leads from a game to its place", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      HTMLCanvasElement.prototype.getContext = () => null;
    });
    await page.goto("/#/place/square");
    await expect(page.getByRole("heading", { name: "לאן הולכים?" })).toBeVisible();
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
    await page.goto("/#/place/square");
    await button(page, "רחוב לוח הכפל").click();
    await expect(page.getByRole("heading", { name: "רחוב לוח הכפל" })).toBeVisible();
    await button(page, "כיכר המזרקה").click();
    await button(page, "שכונת הגאומטריה").click();
    await button(page, "רחוב הגגות").click();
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

  test("the globe asks for a country, and Brazil and Japan come out of their places with their landscapes", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const came: string[] = [];
    page.on("response", (r) => came.push(new URL(r.url()).pathname));
    const brought = (name: string) => came.filter((p) => p.includes(name)).length;
    await page.goto("/#/place/countries");
    await at(page, "רחוב הארצות");
    // The circle at the globe lies straight ahead, a little to the right.
    const choose = button(page, "לבחור את המדינה שבסימן");
    await toGlobe(page, choose);
    const words = page.locator(".tw-told");
    await expect(words).toHaveText("איפה ברזיל?");
    const ring = page.getByRole("slider", { name: "לסובב את הגלובוס" });
    await expect(ring).toBeVisible(slow);
    await fits(page);
    await shot(page, "12-globe");
    // What a country has of its own comes only with it.
    expect(brought("face-")).toBe(0);
    // Something else is named, and the way to Brazil is told.
    await choose.click();
    await expect(words).toContainText("כדי להגיע לברזיל ממשיכים", slow);
    // Two hints: they turn the globe until the country is in front, and bring the mark to it.
    const hinted = async () => {
      for (const name of ["רמז קטן", "עוד רמז"]) {
        await button(page, "עזרה").click();
        await button(page, name).click();
      }
      await expect
        .poll(async () => {
          const now = await ring.getAttribute("aria-valuenow");
          await page.waitForTimeout(1500);
          return now === (await ring.getAttribute("aria-valuenow"));
        }, slow)
        .toBe(true);
    };
    await hinted();
    await shot(page, "13-globe-hint");
    await choose.click();
    const back = button(page, "לחזור לגלובוס");
    await expect(back).toBeVisible(slow);
    await expect(words).toContainText("גובלת בכל מדינות דרום אמריקה", slow);
    await fits(page);
    await shot(page, "14-brazil");
    expect(brought("face-")).toBe(1);
    await back.click();
    // The next one is asked for, and brings its own.
    await expect(words).toHaveText("איפה יפן?", slow);
    await hinted();
    await choose.click();
    await expect(words).toContainText("בנויה מארבעה איים גדולים", slow);
    await fits(page);
    await shot(page, "15-japan");
    expect(brought("face-")).toBe(2);
    await back.click();
    await expect(words).toHaveText("איפה מצרים?", slow);
    expect(errors).toEqual([]);
  });
});
