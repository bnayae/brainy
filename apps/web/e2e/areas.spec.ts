import { expect, type Page, test } from "@playwright/test";
import { onStage, through, toGate } from "./gate";

const slow = { timeout: 90_000 };
const shot = (page: Page, name: string) =>
  page.screenshot({ path: `shots/${test.info().project.name}-areas-${name}.png` });
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });

/** Nothing runs off the screen or lies on something else, and what is pressed is big enough for a small finger. */
async function fits(page: Page) {
  const size = page.viewportSize() as { width: number; height: number };
  for (const b of await page.getByRole("button").all()) {
    const box = await b.boundingBox();
    if (!box) continue;
    const name = (await b.getAttribute("aria-label")) ?? (await b.innerText());
    expect(Math.min(box.width, box.height), name).toBeGreaterThanOrEqual(47.9);
    expect(box.x, name).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width, name).toBeLessThanOrEqual(size.width);
  }
  const over = await page.evaluate(() => {
    if (document.querySelector("[data-menu]")) return [];
    const seen = [
      ".ga-ask",
      ".ga-next .b-button",
      ".ga-turns",
      ".ga-hint .b-button",
      ".b-tip[data-open] .b-tip-say",
      ".b-tip-sign",
      ".b-progress",
      ".b-settings",
      ".b-stick",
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
}

/** By its address, or through the street as a player does. */
async function open(page: Page, look = "city", street = false) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript((skin) => {
    localStorage.setItem("brainy.skin", skin);
    // CI draws without a graphics chip, so the show is of light only, and without the band.
    if (!localStorage.getItem("brainy.street.level")) localStorage.setItem("brainy.street.level", "0");
  }, look);
  await page.goto(street ? "/" : "/#/game/geometry-areas");
  if (street) {
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await toGate(page);
    await shot(page, `${look}-0-gate`);
    await through(page);
  }
  await onStage(page);
  return errors;
}
/** How many tiles this floor has, from its description. */
async function area(page: Page) {
  const words = await page.locator(".ga-ask .ga-heard").innerText();
  const n = (words.replace("שורה אחת", "1").match(/\d+/g) ?? []).map(Number);
  const [h = 0, w = 0, ch = 0, cw = 0] = n;
  return h * w - ch * cw;
}
const watch = async (page: Page) =>
  Number((await page.locator(".ga-play > .ga-heard").innerText()).match(/\d+/)?.[0] ?? 0);
const action = (page: Page) => page.locator(".b-action");
async function act(page: Page) {
  await expect(action(page)).toHaveAttribute("aria-disabled", "false", slow);
  await action(page).click();
}
/** Sets the watch: with the thumb on the stick of a phone, and with the keys of a computer. */
async function set(page: Page, n: number) {
  const phone = test.info().project.name !== "desktop";
  const box = phone ? await page.locator(".b-stick").boundingBox() : null;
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
async function send(page: Page, n: number) {
  if (!(await page.locator("[data-aiming]").count())) {
    await button(page, "העיגול של השעון").click();
    await expect(button(page, "העיגול של השעון")).toHaveAttribute("aria-pressed", "true", slow);
    await expect(action(page)).toHaveAttribute("aria-label", "לכוון את השעון");
    await act(page);
    await expect(page.locator("[data-aiming]")).toHaveCount(1);
  }
  await set(page, n);
}
const stage = async (page: Page, name: string) => {
  await button(page, "הגדרות").click();
  await button(page, name).click();
  await expect(page.getByRole("region", { name: "הגדרות" })).toBeHidden();
};

test.describe("on the stage", () => {
  test.setTimeout(600_000);
  test.use({ actionTimeout: 90_000 });

  test("explanations lie on nothing, before the circle, in it, and while the watch is set", async ({
    page,
  }) => {
    await page.addInitScript(() => localStorage.setItem("brainy.tips", "on"));
    const errors = await open(page);
    const say = page.locator(".b-tip-say");
    const seen = async (words: RegExp, name: string) => {
      await expect(say).toHaveText(words, slow);
      // On a slow computer it may be gone already, and then its sign brings it back.
      await expect(async () => {
        const sign = page.locator(".b-tip-sign");
        if ((await sign.getAttribute("aria-expanded")) !== "true") await sign.click();
        await page.waitForTimeout(700);
        await fits(page);
        await shot(page, `tip-${name}`);
        await expect(say).toBeVisible({ timeout: 100 });
      }).toPass(slow);
    };
    await seen(/^רצים|^עם החצים/, "1-go");
    await button(page, "העיגול של השעון").click();
    await seen(/נדלק!/, "2-act");
    await act(page);
    await seen(/^מכוונים|^חץ/, "3-set");
    expect(errors).toEqual([]);
  });

  for (const look of ["city", "sketch"])
    test(`from the street, every stage: too much, just right and a show, and back (${look})`, async ({
      page,
    }) => {
      test.skip(look === "sketch" && test.info().project.name === "desktop", "the phone is enough");
      const errors = await open(page, look, true);
      await fits(page);
      await shot(page, `${look}-1-first`);

      const first = await area(page);
      await send(page, first + 2);
      await page.waitForTimeout(700);
      await fits(page);
      await shot(page, `${look}-2-watch`);
      if (test.info().project.name === "galaxy-a16") {
        // As low as inside another app: the watch moves beside the circle, and the tiles stay big.
        const size = page.viewportSize() as { width: number; height: number };
        await page.setViewportSize({ width: size.width, height: 592 });
        await page.waitForTimeout(1500);
        await fits(page);
        await shot(page, `${look}-2-low`);
        await page.setViewportSize(size);
      }
      await act(page);
      await page.waitForTimeout(1200);
      await shot(page, `${look}-3-beam`);
      await expect(page.getByRole("heading", { name: "לא הפעם, אבל רואים למה" })).toBeVisible(slow);
      await page.waitForTimeout(500);
      await fits(page);
      await shot(page, `${look}-4-spilled`);
      await button(page, "לנסות שוב").click();
      await send(page, first);
      await act(page);
      await expect(page.getByText(`בול! ${first} אריחים מוארים`)).toBeVisible(slow);
      await page.waitForTimeout(1500);
      await fits(page);
      await shot(page, `${look}-5-show`);
      // The show can be left in the middle.
      await button(page, "לרחבה הבאה").click();
      await expect(page.getByRole("heading", { name: "כמה אריחים של אור צריך?" })).toBeVisible();

      await stage(page, "שורות שלמות");
      await button(page, "העיגול של השורות").click();
      await expect(button(page, "העיגול של השורות")).toHaveAttribute("aria-pressed", "true", slow);
      await act(page);
      await expect(page.getByText(/^שורה אחת של \d+: \d+$/)).toBeVisible(slow);
      await shot(page, `${look}-6-row`);

      await stage(page, "רק האורכים");
      await page.waitForTimeout(3000);
      await fits(page);
      await shot(page, `${look}-7-lengths`);

      await stage(page, "רחבה עם פינה חסרה");
      await button(page, "העיגול של החלוקה").click();
      await expect(button(page, "העיגול של החלוקה")).toHaveAttribute("aria-pressed", "true", slow);
      await act(page);
      await expect(page.getByText(/^מלבן של \d+ על \d+, ומלבן של/)).toBeVisible(slow);
      await page.waitForTimeout(700);
      await fits(page);
      await shot(page, `${look}-8-corner`);
      await send(page, await area(page));
      await act(page);
      await expect(page.getByText(/^בול! \d+ ועוד \d+ הם \d+$/)).toBeVisible(slow);
      await page.locator(":is(.ga-ask, .ga-next) .b-button").click();
      await page.getByRole("button", { name: "חזרה" }).click();
      await expect(page.getByRole("heading", { name: /^איזה גג הוא משולש/ })).toBeVisible(slow);
      await expect(page.locator(".b-loading")).toBeHidden(slow);
      expect(errors).toEqual([]);
    });

  test("walking up the steps counts the tiles", async ({ page }) => {
    test.skip(test.info().project.name !== "desktop", "with the keys");
    const errors = await open(page);
    await button(page, "העיגול של השעון").click();
    await expect(button(page, "העיגול של השעון")).toHaveAttribute("aria-pressed", "true", slow);
    await page.keyboard.down("ArrowUp");
    await expect(page.getByText(/^\d+ אריחים נספרו$/)).toBeVisible(slow);
    await page.keyboard.up("ArrowUp");
    await shot(page, "walked");
    expect(errors).toEqual([]);
  });

  test("a test of five: nothing is told until the end, and then the score", async ({ page }) => {
    test.skip(test.info().project.name === "galaxy-a16-sideways", "one phone is enough");
    await page.emulateMedia({ reducedMotion: "reduce" });
    const errors = await open(page);
    await stage(page, "מלבנים");
    for (let i = 0; i < 5; i++) {
      await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", `${i}`, slow);
      await expect(button(page, "רמז")).toHaveCount(0);
      const n = await area(page);
      await send(page, i === 2 ? n - 1 : n);
      await act(page);
    }
    await expect(
      page.getByText("עכשיו יורים את הכול, ורואים").or(page.getByText(/^בול!/)).first(),
    ).toBeVisible(slow);
    await button(page, "לסיכום").click();
    await expect(page.getByRole("heading", { name: "4 מתוך 5 במבחן" })).toBeVisible(slow);
    await fits(page);
    await shot(page, "end");
    expect(errors).toEqual([]);
  });

  test("the settings, and the band that comes to the show", async ({ page }) => {
    test.skip(test.info().project.name === "galaxy-a16-sideways", "one phone is enough");
    await page.addInitScript(() => localStorage.setItem("brainy.street.level", "1"));
    const band = page.waitForResponse(/builder.*\.glb$/, slow);
    const errors = await open(page);
    await button(page, "הגדרות").click();
    await fits(page);
    await shot(page, "settings");
    await page.goBack();
    await expect(page.getByRole("region", { name: "הגדרות" })).toBeHidden();
    await band;
    await page.waitForTimeout(8000);
    await send(page, await area(page));
    await act(page);
    await expect(page.getByText(/^בול!/)).toBeVisible(slow);
    for (const i of [1, 2, 3]) {
      await page.waitForTimeout(900);
      await shot(page, `band-${i}`);
    }
    expect(errors).toEqual([]);
  });
});

test("a phone with no 3D plays the same floors on paper", async ({ page }) => {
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
  const errors = await open(page);
  await fits(page);
  await shot(page, "paper");
  const n = await area(page);
  const amount = page.locator(".ga-set output");
  for (let i = 0; i < 40; i++) {
    const by = n - Number(await amount.innerText());
    if (!by) break;
    await button(page, by >= 10 ? "עוד עשר" : "עוד אחד").click();
  }
  await button(page, "לירות את האור").click();
  await expect(page.getByText(`בול! ${n} אריחים מוארים`)).toBeVisible();
  await shot(page, "paper-right");
  expect(errors).toEqual([]);
});
