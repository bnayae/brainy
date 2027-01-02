import { type CDPSession, expect, type Page, test } from "@playwright/test";
import { pace, quick } from "./pace";
import { shooter, slow, walk, watch, where } from "./walk";

// The one button for running, in a real browser and with two thumbs at once. It is always one more way: whatever it does
// here is reached without it too, and other tests do that.
test.setTimeout(600_000);
const shot = shooter("run");
type Now = { high: number; phase: string; flips: boolean; speed: number };
type Place = HTMLCanvasElement & { moves?(): Now };
const name = (page: Page) => page.locator(".b-run > button");
const phone = () => test.info().project.name !== "desktop";

async function opens(page: Page, place: string, title: string) {
  await quick(page);
  await page.goto(`/#/${place.includes("/") ? place : `place/${place}`}`);
  await expect(page.locator(".b-frame h1")).toHaveText(title, slow);
  await expect(page.locator(".b-loading")).toBeHidden(slow);
  await expect.poll(async () => !!(await where(page)), slow).toBe(true);
  // From now on every picture tells what the player does in it.
  await page.evaluate(() => {
    const seen: Now[] = [];
    Object.assign(window, { seen });
    const look = () => {
      const now = [...document.querySelectorAll<Place>("canvas")].find((c) => c.moves)?.moves?.();
      if (now) seen.push(now);
      requestAnimationFrame(look);
    };
    look();
  });
}
/** What the player did since this was asked the last time: how high, how fast, and every phase. */
const seen = (page: Page) =>
  page.evaluate(() => {
    const all = (window as unknown as { seen: Now[] }).seen.splice(0);
    return {
      high: Math.max(0, ...all.map((n) => n.high)),
      speed: Math.max(0, ...all.map((n) => n.speed)),
      flips: all.some((n) => n.flips),
      phases: [...new Set(all.map((n) => n.phase))],
    };
  });
/** Waits until the player did something like it, and stands on their feet again. */
async function did(page: Page, what: RegExp) {
  const all = { high: 0, speed: 0, flips: false, phases: [] as string[] };
  await expect
    .poll(
      async () => {
        const now = await seen(page);
        all.high = Math.max(all.high, now.high);
        all.speed = Math.max(all.speed, now.speed);
        all.flips ||= now.flips;
        all.phases.push(...now.phases);
        return `${all.phases.join(" ")} ${all.flips ? "flips" : ""}`;
      },
      { ...slow, intervals: [250] },
    )
    .toMatch(what);
  return all;
}

/** Fingers on the glass, as many as one likes. */
class Fingers {
  readonly #down = new Map<number, { x: number; y: number }>();
  constructor(readonly cdp: CDPSession) {}
  #send(type: "touchStart" | "touchMove" | "touchEnd", fingers = [...this.#down]) {
    const touchPoints = fingers.map(([id, at]) => ({ id, ...at }));
    return this.cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
  }
  down(id: number, x: number, y: number) {
    this.#down.set(id, { x, y });
    return this.#send("touchStart");
  }
  move(id: number, x: number, y: number) {
    this.#down.set(id, { x, y });
    return this.#send("touchMove");
  }
  /** `touchEnd` lifts the fingers that it names, so it names only this one. */
  up(id: number) {
    const lifted = [...this.#down].filter(([other]) => other === id);
    this.#down.delete(id);
    return this.#send("touchEnd", lifted);
  }
  /** A quick move from where the finger is, and where it comes to. */
  async flick(id: number, dx: number, dy: number) {
    const from = this.#down.get(id) as { x: number; y: number };
    // All of it at once, as from a real finger: here a picture takes long, and waiting for each would make it slow.
    await Promise.all([1, 2, 3, 4].map((i) => this.move(id, from.x + (dx * i) / 4, from.y + (dy * i) / 4)));
  }
}
const middle = async (page: Page, of: string) => {
  const box = await page.locator(of).boundingBox();
  if (!box) throw new Error(`no ${of}`);
  return [box.x + box.width / 2, box.y + box.height / 2] as const;
};

test("one thumb steers and the other holds to run, and swipes from there", async ({ page, context }) => {
  test.skip(!phone(), "a computer has keys");
  const errors = watch(page);
  await opens(page, "square", "כיכר המזרקה");
  const button = name(page);
  await expect(button).toBeVisible();
  await expect(page.locator(".b-run")).toHaveAttribute("data-teaches", "true");
  await shot(page, "1-arrows");
  const fingers = new Fingers(await context.newCDPSession(page));
  const [sx, sy] = await middle(page, ".b-stick");
  const [bx, by] = await middle(page, ".b-run > button");
  const begin = await where(page);
  // One step in each picture, or the square is over before the fingers have done all of it.
  await pace(page, 1);

  // The thumb goes round on the stick, so one runs in a small circle to the left, where there is room. Straight on, a
  // quick computer brings one to the fountain or through a gate before the next finger is down.
  let round = true;
  let ran = 0;
  const circle = async () => {
    let last = begin;
    for (let i = 0; round; i++) {
      await fingers.move(1, sx - 45 * Math.sin(i / 5), sy - 45 * Math.cos(i / 5));
      const now = await where(page);
      ran += Math.hypot((now?.x ?? 0) - (last?.x ?? 0), (now?.z ?? 0) - (last?.z ?? 0));
      last = now;
      await page.waitForTimeout(100);
    }
  };
  const runs = (at: number) => expect.poll(async () => (await seen(page)).speed, slow).toBeGreaterThan(at);

  // The stick alone runs as it always did.
  await fingers.down(1, sx, sy);
  const circling = circle();
  circling.catch(() => {}); // when something fails meanwhile, that is what is told
  await runs(5);
  expect((await seen(page)).speed).toBeLessThan(5.6);
  // With the other thumb it is faster, and a swipe up in the middle of it jumps.
  await fingers.down(2, bx, by);
  await expect(page.locator(".b-run")).toHaveAttribute("data-held", "true");
  await runs(6.4);
  await fingers.flick(2, 4, -60);
  const jump = await did(page, /air.*lands/);
  expect(jump.high).toBeGreaterThan(0.3);
  expect(jump.flips).toBe(false);
  await shot(page, "2-runs");
  // The camera turns with a third finger meanwhile, and nobody lets go of anything.
  await fingers.down(3, sx, 300);
  await fingers.move(3, sx + 40, 300);
  await fingers.up(3);
  await expect(page.locator(".b-run")).toHaveAttribute("data-held", "true");
  await runs(6.4);
  // Let go, one runs as with the stick alone again.
  await fingers.up(2);
  await expect(page.locator(".b-run")).not.toHaveAttribute("data-held", "true");
  await expect.poll(async () => (await seen(page)).speed, slow).toBeLessThan(5.6);
  await runs(5);
  round = false;
  await circling;
  await expect(page.locator(".b-frame h1")).toHaveText("כיכר המזרקה");
  expect(ran).toBeGreaterThan(2);
  await fingers.up(1);
  await expect.poll(async () => (await seen(page)).speed, slow).toBeLessThan(0.3);

  await pace(page, 3);
  // From standing: down is a roll, to a side is a somersault, and a short touch is a jump.
  for (const [dx, dy, what] of [
    [3, 60, /rolls.*ground/],
    [-60, 3, /air.*lands.*flips/],
    [60, -3, /air.*lands.*flips/],
  ] as const) {
    await seen(page);
    await fingers.down(2, bx, by);
    await fingers.flick(2, dx, dy);
    await fingers.up(2);
    await did(page, what);
  }
  await button.tap();
  expect((await did(page, /air.*lands/)).flips).toBe(false);
  // The arrows were there the first time only.
  await expect(page.locator(".b-run")).not.toHaveAttribute("data-teaches", "true", slow);
  await page.reload();
  await expect(name(page)).toBeVisible(slow);
  await expect(page.locator(".b-run")).not.toHaveAttribute("data-teaches", "true");
  expect(errors).toEqual([]);
});

/** What stands so near to the button for running that a thumb could mean the other one. */
const tooNear = (page: Page) =>
  page.evaluate(() => {
    const all = [...document.querySelectorAll<HTMLElement>("button, .b-stick")].filter((b) =>
      b.checkVisibility(),
    );
    const middle = (b: HTMLElement) => {
      const { x, y, width, height } = b.getBoundingClientRect();
      return { x: x + width / 2, y: y + height / 2, r: Math.min(width, height) / 2 };
    };
    const run = middle(document.querySelector(".b-run > button") as HTMLElement);
    return all
      .filter((b) => !b.closest(".b-run"))
      .map((b) => ({ name: b.ariaLabel || b.textContent || b.className, ...middle(b) }))
      .map((b) => ({ name: b.name, free: Math.round(Math.hypot(b.x - run.x, b.y - run.y) - b.r - run.r) }))
      .filter((b) => b.free < 6);
  });
/** Where one plays in each street, so that what belongs to it stands beside the button too. */
const plays = [
  ["square", "כיכר המזרקה", [-12, 11.5]],
  ["square", "כיכר המזרקה", [5, 15]],
  ["times", "רחוב לוח הכפל", [-0.6, -4]],
  ["harbour", "נמל החילוק", [0, 17]],
  ["fractions", "אזור השברים", [9.4, 11]],
  ["biology", "הגן החי", [0, -10]],
  ["body", "היכל השלדים", [0, 2]],
  ["geometry", "שכונת הגאומטריה", [1.7, -4.45]],
  ["chemistry", "רחוב הכימיה", [-3.4, 22.7]],
  ["countries", "רחוב הארצות", [0, 14]],
  ["game/physics-street", "רחוב הפיזיקה", null],
  ["game/bronze-forge", "הנפחייה של הפייסטוס", null],
] as const;
for (const [i, [place, title, spot]] of plays.entries())
  test(`the button keeps its distance from the edges and from every other button, ${i + 1}: ${place}`, async ({
    page,
  }) => {
    test.skip(!phone(), "a computer has keys");
    await opens(page, place, title);
    const size = page.viewportSize() as { width: number; height: number };
    const [x, y] = await middle(page, ".b-run > button");
    // A swipe from it ends on the page, and never at the edge that belongs to the phone.
    expect(size.width - x).toBeGreaterThan(100);
    expect(size.height - y).toBeGreaterThan(100);
    expect(await tooNear(page)).toEqual([]);
    if (spot) await walk(page, spot, 0.6);
    // Whatever belongs to this spot has come by then.
    await page.waitForTimeout(3000);
    await shot(page, `3-${place.split("/").at(-1)}-${i}`);
    // While an amount is set nobody walks, and the button waits too.
    if (await name(page).isVisible()) expect(await tooNear(page)).toEqual([]);
  });

test("one jumps into the puddle, and comes out in the harbour", async ({ page }) => {
  const errors = watch(page);
  await opens(page, "square", "כיכר המזרקה");
  await walk(page, [-11.6, 10.3], 0.7);
  await expect(page.getByRole("button", { name: /להיכנס אל נמל/ })).toBeVisible(slow);
  await pace(page, 3);
  if (phone()) await name(page).tap();
  else await page.keyboard.press("Space");
  await expect(page).toHaveURL(/#\/place\/harbour$/, slow);
  await expect(page.locator(".b-loading")).toBeHidden(slow);
  await shot(page, "4-harbour");
  expect(errors).toEqual([]);
});

test("one climbs the table of the elements with the stick, chooses one there, and gets down again", async ({
  page,
}) => {
  const errors = watch(page);
  await opens(page, "chemistry", "רחוב הכימיה");
  await walk(page, [-2.2, -33.1], 0.9, true);
  const press = async (key: string) => (phone() ? name(page).tap() : page.keyboard.press(key));
  if (phone()) await expect(page.getByRole("button", { name: "לטפס" })).toBeVisible(slow);
  await pace(page, 3);
  await press("Space");
  await did(page, /climbs/);
  const sign = page.locator(".tw-climb");
  const up = async (ms: number) => {
    if (phone()) {
      const [x, y] = await middle(page, ".b-stick");
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x, y - 45);
      await page.waitForTimeout(ms);
      await page.mouse.up();
    } else await page.keyboard.press("KeyW", { delay: ms });
  };
  await expect(async () => {
    await up(1500);
    await expect(sign).toBeVisible({ timeout: 2000 });
  }).toPass(slow);
  await shot(page, "5-on-the-wall");
  const element = (await sign.innerText()).split("\n").at(-1) ?? "";
  // It is only lit, and chosen with a press of one's own.
  await expect(page.locator(".tw-told")).toBeHidden();
  const choose = page.getByRole("button", { name: `לבחור את ${element}`, exact: true });
  if (phone()) await choose.tap();
  else await page.keyboard.press("Enter");
  await expect(page.locator(".tw-told")).toContainText(element, slow);
  await shot(page, "6-chosen");
  if (phone()) await expect(page.getByRole("button", { name: "לרדת מהקיר" })).toBeVisible();
  await press("KeyC");
  await did(page, /ground/);
  await expect(sign).toBeHidden();
  const at = await where(page);
  expect(at?.z ?? -99).toBeGreaterThan(-34);
  expect(errors).toEqual([]);
});

test("on the bridge of the fractions a jump comes down on the next mark, and never further than one", async ({
  page,
}) => {
  const errors = watch(page);
  await opens(page, "fractions", "אזור השברים");
  await walk(page, [7.6, 5], 0.6);
  // At the 0 one is asked, and from there the jumps count.
  await walk(page, [-6.4, 5], 0.5);
  await expect(page.locator(".tw-told")).toContainText("לעמוד על", slow);
  await walk(page, [-2.4, 5], 0.5);
  await pace(page, 2);
  /** Where on the bridge one stands, from 0 to 1. Its length is the one of town/plays/bridge.ts. */
  const along = async () => ((await where(page))?.x ?? 99) / 9.64 + 0.5;
  const jumps = async () => {
    await expect.poll(async () => (await seen(page)).phases.join(), slow).toBe("ground");
    if (phone()) await name(page).tap();
    else await page.keyboard.press("Space");
    await did(page, /air.*ground/);
    return along();
  };
  const [first, second] = [await jumps(), await jumps()];
  await shot(page, "7-bridge");
  const part = Math.abs(second - first);
  // The tasks are made up, and the first ones have a mark at each of the parts that they ask about.
  const asks = await page.locator(".tw-told .tw-part").first().innerText();
  const of = Number(asks.match(/\d+/g)?.[1]);
  expect(of, asks).toBeGreaterThan(1);
  expect(Math.abs(part - 1 / of), `from ${first} to ${second}, in parts of ${of}`).toBeLessThan(0.012);
  for (const at of [first, second]) expect(Math.abs(at * of - Math.round(at * of))).toBeLessThan(0.05);
  // It gets there, and the answer is still one's own press.
  await expect(page.locator(".tw-told")).toContainText("לעמוד על");
  expect(errors).toEqual([]);
});

test("on a computer Shift runs, the space bar jumps, C rolls and F is a somersault", async ({ page }) => {
  test.skip(phone(), "a phone has the button");
  await opens(page, "square", "כיכר המזרקה");
  await expect(name(page)).toBeHidden();
  await page.keyboard.down("ShiftLeft");
  await page.keyboard.down("KeyW");
  await expect.poll(async () => (await seen(page)).speed, slow).toBeGreaterThan(6.4);
  await page.keyboard.up("ShiftLeft");
  await page.keyboard.up("KeyW");
  for (const [key, what] of [
    ["Space", /air.*lands/],
    ["KeyC", /rolls.*ground/],
    ["KeyF", /air.*lands.*flips/],
  ] as const) {
    await expect.poll(async () => (await seen(page)).phases.join(), slow).toBe("ground");
    await page.keyboard.press(key);
    await did(page, what);
  }
});
