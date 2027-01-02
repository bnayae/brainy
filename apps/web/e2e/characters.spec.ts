import { expect, type Page, test } from "@playwright/test";
import { choose, stand } from "./menu";

const slow = { timeout: 90_000 };
const shot = (page: Page, name: string) =>
  page.screenshot({ path: `shots/${test.info().project.name}-characters-${name}.png` });
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });
const action = (page: Page) => page.locator(".b-action");
async function act(page: Page) {
  await expect(action(page)).toHaveAttribute("aria-disabled", "false", slow);
  await action(page).click();
}

/** Opens a game as one character, and tells which files of characters were asked for. */
async function open(page: Page, path: string, who: string) {
  const errors: string[] = [];
  const files: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.text().includes("can't come") && errors.push(m.text()));
  page.on("request", (r) => {
    const name = r.url().match(/([a-z]+)-[\w-]+\.glb$/)?.[1];
    if (name) files.push(name);
  });
  await page.addInitScript((id) => {
    if (!localStorage.getItem("brainy.character")) localStorage.setItem("brainy.character", id);
    // The demonstrations of the fields have a test of their own.
    localStorage.setItem("brainy.demo.geometry-fields", "half road cross peak");
    // CI draws without a graphics chip.
    localStorage.setItem("brainy.street.detail", "0");
    // In a world that is drawn slowly a picture stands for several steps: pace.ts.
    Object.assign(window, { brainySteps: 4 });
  }, who);
  await page.goto(path);
  await expect(page.locator(".b-loading")).toBeHidden(slow);
  return { errors, files };
}
/** What is open round the action button. */
const energies = (page: Page) => page.locator(".b-others[data-open] > button:not(.b-change)");
interface Round {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** How far the middle of a button is from the edge of a circle on the ground. It is round, so its corners are free. */
function away(a: Round, g: Round) {
  if (Math.hypot((a.x - g.x) / g.w, (a.y - g.y) / g.h) <= 1) return 0;
  const edge = Array.from({ length: 360 }, (_, i) => (i * Math.PI) / 180);
  return Math.min(
    ...edge.map((t) => Math.hypot(a.x - g.x - g.w * Math.cos(t), a.y - g.y - g.h * Math.sin(t))),
  );
}
/** Opens the arc once all of them have come: whole on the screen, big enough, apart, and beside every circle to stand on. */
async function fan(page: Page, circles: string, count: number) {
  await expect(page.locator(".b-others > button")).toHaveCount(count + 1, slow);
  await button(page, "להחליף אנרגיה").click();
  await expect(energies(page)).toHaveCount(count);
  // A slow computer takes a while until they are in their place.
  const moving = () => page.locator(".b-others").evaluate((e) => e.getAnimations({ subtree: true }).length);
  await expect.poll(moving, slow).toBe(0);
  const boxes = (q: string) =>
    page.locator(q).evaluateAll((all) =>
      all
        .filter((e) => (e as HTMLElement).checkVisibility({ visibilityProperty: true }))
        .map((e) => {
          const b = e.getBoundingClientRect();
          return { x: b.x + b.width / 2, y: b.y + b.height / 2, w: b.width / 2, h: b.height / 2 };
        }),
    );
  const [arc, ground] = [await boxes(".b-others[data-open] > button:not(.b-change)"), await boxes(circles)];
  const near = await boxes(".b-help-sign, .b-map, .b-action");
  const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };
  expect(arc).toHaveLength(count);
  for (const [i, a] of arc.entries()) {
    expect(a.w * 2).toBeGreaterThan(47.9);
    expect(Math.min(a.x - a.w, a.y - a.h, width - a.x - a.w, height - a.y - a.h)).toBeGreaterThanOrEqual(4);
    for (const b of arc.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(55);
    for (const n of near) expect(Math.hypot(a.x - n.x, a.y - n.y)).toBeGreaterThan(a.w + n.w + 3);
    for (const g of ground) expect(away(a, g), JSON.stringify({ a, g })).toBeGreaterThan(a.w);
  }
}
/** Ten more: with the thumb on the control of a phone, and with a key of a computer. */
async function more(page: Page) {
  const box = test.info().project.name !== "desktop" && (await page.locator(".b-amount").boundingBox());
  if (box) {
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y - 50);
    await page.mouse.up();
  } else await page.keyboard.press("ArrowUp");
}
const names = {
  decoder: "המפענחת",
  runner: "הרצה בשלולית",
  builder: "הבונה",
  android: "האנדרואיד",
  surfer: "גולשת הגגות",
};
type Who = keyof typeof names;
/** What the action button says for each of them, in the street and at the circle of the amount. */
const STREET: Record<Who, string> = {
  decoder: "לזרוק אנרגיה",
  runner: "לבעוט אנרגיה",
  builder: "לשלוח את הרובוט",
  android: "לשלוח פעימות אור",
  surfer: "לגלוש על קרש של אור",
};
const STAGE: Record<Who, string> = {
  decoder: "לכוון את השעון",
  runner: "לצייר טבעת במים",
  builder: "למלא את הרובוט באור",
  android: "לאסוף אור בין הידיים",
  surfer: "למלא את הקרש באור",
};
/** On the sign of the characters, and back to the game. */
async function change(page: Page, who: Who, picture?: string) {
  await button(page, "הגדרות").click();
  const menu = page.getByRole("region", { name: "הגדרות" });
  await choose(page, "דמות", names[who]);
  await expect(menu.getByRole("group").getByRole("button", { name: names[who] })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(menu.getByRole("button", { name: /^דמות:/ })).toHaveAccessibleName(`דמות: ${names[who]}`);
  if (picture) {
    await stand(page);
    await shot(page, picture);
  }
  await menu.getByRole("button", { name: "חזרה" }).click();
  await menu.getByRole("button", { name: "חזרה" }).click();
  await expect(menu).toBeHidden();
}

/** The menu that closed takes its steps back in the history a moment later, and a reload just then would be cancelled by it. */
async function reload(page: Page) {
  await expect.poll(() => page.evaluate(() => !!history.state?.open)).toBe(false);
  await page.reload();
}

test.describe("whoever plays", () => {
  test.setTimeout(480_000);
  test.use({ actionTimeout: 90_000 });

  test("in the street another one comes in the middle of a question, in the same place", async ({ page }) => {
    const { errors, files } = await open(page, "/#/game/geometry-triangles", "decoder");
    const question = await page.locator(".gt-ask h2").innerText();
    const circle = page.locator(".gt-spot").nth(1);
    await circle.click();
    await expect(circle).toHaveAttribute("aria-pressed", "true", slow);
    await expect(action(page)).toHaveAttribute("aria-label", "לזרוק אנרגיה");
    // Only the one who plays is loaded.
    expect(files).toEqual(["decoder"]);

    await change(page, "builder");
    await expect(action(page)).toHaveAttribute("aria-label", "לשלוח את הרובוט");
    await expect.poll(() => files, slow).toEqual(["decoder", "builder", "bot"]);
    await page.waitForTimeout(1500);
    // The same question, and still in the circle.
    await expect(page.locator(".gt-ask h2")).toHaveText(question);
    await expect(circle).toHaveAttribute("aria-pressed", "true");
    await shot(page, "street-1-builder");
    await act(page);
    await page.waitForTimeout(900);
    await shot(page, "street-2-robot");
    await expect(page.locator(".gt-ask")).not.toHaveAttribute("data-told", "ask", slow);
    expect(errors).toEqual([]);
  });

  test("the powers of whoever plays come after the game has opened, and the one that is chosen stays", async ({
    page,
  }) => {
    const powers = "birds bow cloud crane doors lock marble plane pull rings sign stones truck wave whirl";
    const loaded: string[] = [];
    let opened = false;
    const early: string[] = [];
    page.on("request", (r) => {
      const name = r.url().match(/([a-z]+)-[\w-]+\.js$/)?.[1];
      if (!name || !powers.split(" ").includes(name)) return;
      loaded.push(name);
      if (!opened) early.push(name);
    });
    // The first picture of the game is when nobody is asked to wait any more.
    await page.exposeFunction("tellOpened", () => {
      opened = true;
    });
    await page.addInitScript(() => {
      let was = false;
      setInterval(() => {
        const waits = !!document.querySelector(".b-loading");
        if (was && !waits) (window as unknown as { tellOpened(): void }).tellOpened();
        was = waits;
      }, 5);
    });
    const { errors } = await open(page, "/#/game/geometry-triangles", "decoder");
    await expect(action(page)).toHaveAttribute("aria-label", "לזרוק אנרגיה");
    await expect.poll(() => [...loaded].sort(), slow).toEqual(["crane", "doors", "lock", "sign"]);
    expect(early).toEqual([]);
    const told = page.locator(".gt-ask");

    // A touch somewhere else closes the arc, and a touch on the action always throws.
    await fan(page, ".gt-spot", 4);
    await shot(page, "energy-1-open");
    await page.mouse.click(180, 150);
    await expect(energies(page)).toHaveCount(0);
    await expect(told).toHaveAttribute("data-told", "ask");
    await fan(page, ".gt-spot", 4);
    await button(page, "להקים מנוף").click();
    await expect(energies(page)).toHaveCount(0);
    await expect(action(page)).toHaveAttribute("aria-label", "להקים מנוף");
    for (let i = 0; i < 2; i++) {
      await expect(told).toHaveAttribute("data-told", "ask", slow);
      // One that was a miss before is out.
      await page.locator('.gt-spot[aria-disabled="false"]').first().click();
      await expect(action(page)).toHaveAttribute("aria-disabled", "false", slow);
      if (!i) await fan(page, ".gt-spot", 4);
      await action(page).click();
      await expect(energies(page)).toHaveCount(0);
      await page.waitForTimeout(1100);
      await shot(page, `energy-2-crane-${i}`);
      await expect(told).not.toHaveAttribute("data-told", "ask", slow);
      // What goes on from here stands in the place of the action, and then the same one is back. After a second miss that
      // would be solving it together, so there it begins anew.
      if (i) await page.reload();
      else await page.locator(".b-next .b-go").first().click();
      await expect(action(page)).toHaveAttribute("aria-label", "להקים מנוף", slow);
    }

    // Everyone has a choice of their own, and it is still there next time.
    await change(page, "android");
    await expect(action(page)).toHaveAttribute("aria-label", "לשלוח פעימות אור");
    await fan(page, ".gt-spot", 2);
    await shot(page, "energy-3-two");
    await reload(page);
    await expect(action(page)).toHaveAttribute("aria-label", "לשלוח פעימות אור", slow);
    await change(page, "decoder");
    await expect(action(page)).toHaveAttribute("aria-label", "להקים מנוף", slow);
    expect(errors).toEqual([]);
  });

  test("on the stage and in the fields the arc is the same, and nothing to stand on is under it", async ({
    page,
  }) => {
    const { errors } = await open(page, "/#/game/geometry-areas", "decoder");
    const circle = button(page, "העיגול של כמות האור");
    await fan(page, ".ga-spot", 4);
    await shot(page, "energy-4-stage");
    // From the keyboard too: it goes back to where it was opened.
    await page.keyboard.press("Escape");
    await expect(energies(page)).toHaveCount(0);
    await fan(page, ".ga-spot", 4);
    await button(page, "לסובב את המנעול").click();
    await circle.click();
    await expect(circle).toHaveAttribute("aria-pressed", "true", slow);
    await fan(page, ".ga-spot", 4);
    await act(page);
    await expect(page.locator("[data-aiming]")).toHaveCount(1);
    await expect(action(page)).toHaveAttribute("aria-label", "לסובב את המנעול");
    // While the amount is set, another one can still be chosen, and the amount stays.
    await more(page);
    const amount = page.locator(".ga-play > .ga-heard");
    const set = await amount.innerText();
    await fan(page, ".ga-spot", 4);
    await shot(page, "energy-5-aiming");
    await button(page, "להושיט יד דרך הדלת").click();
    await expect(action(page)).toHaveAttribute("aria-label", "להושיט יד דרך הדלת");
    await expect(amount).toHaveText(set);
    await act(page);
    await page.waitForTimeout(1200);
    await shot(page, "energy-6-pours");
    await expect(page.locator(".ga-ask")).not.toHaveAttribute("data-told", "ask", slow);
    // The same one in the next place.
    await page.goto("/#/game/geometry-fields");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await expect(page.locator(".ga-spot").first()).toBeVisible(slow);
    await fan(page, ".ga-spot", 4);
    await expect(button(page, "לסובב את המנעול")).toBeVisible();
    await expect(button(page, "להושיט יד דרך הדלת")).toHaveCount(0);
    await shot(page, "energy-7-fields");
    expect(errors).toEqual([]);
  });

  test("on the stage another one comes while the amount is set, and the amount stays", async ({ page }) => {
    const { errors, files } = await open(page, "/#/game/geometry-areas", "runner");
    await button(page, "העיגול של כמות האור").click();
    await expect(button(page, "העיגול של כמות האור")).toHaveAttribute("aria-pressed", "true", slow);
    await expect(action(page)).toHaveAttribute("aria-label", "לצייר טבעת במים");
    await act(page);
    await expect(page.locator("[data-aiming]")).toHaveCount(1);
    await more(page);
    const amount = page.locator(".ga-play > .ga-heard");
    await expect(amount).toHaveText(/\d+/);
    const set = await amount.innerText();
    await shot(page, "stage-1-runner");
    expect(files).toEqual(["runner"]);

    await change(page, "surfer");
    await expect(action(page)).toHaveAttribute("aria-label", "לשפוך אור מהקרש");
    await expect.poll(() => files, slow).toEqual(["runner", "surfer"]);
    await page.waitForTimeout(3000);
    await expect(amount).toHaveText(set);
    await expect(page.locator("[data-aiming]")).toHaveCount(1);
    await shot(page, "stage-2-surfer");
    await act(page);
    await page.waitForTimeout(1200);
    await shot(page, "stage-3-pours");
    await expect(page.locator(".ga-ask")).not.toHaveAttribute("data-told", "ask", slow);
    expect(errors).toEqual([]);
  });

  test("in the fields the energy of whoever plays starts the same water", async ({ page }) => {
    test.skip(test.info().project.name !== "galaxy-a16", "one screen is enough");
    const { errors, files } = await open(page, "/#/game/geometry-fields", "android");
    await button(page, "העיגול של כמות המים").click();
    await expect(button(page, "העיגול של כמות המים")).toHaveAttribute("aria-pressed", "true", slow);
    const amount = page.locator(".ga-play > .ga-heard");
    // On a slow computer the player may still slide over the edge of the circle, and then one presses again.
    await expect(async () => {
      if (!(await amount.innerText())) await act(page);
      await expect(amount).toHaveText(/\d+/, { timeout: 3000 });
    }).toPass(slow);
    await change(page, "builder");
    await expect.poll(() => files, slow).toEqual(["android", "builder", "bot"]);
    await page.waitForTimeout(3000);
    await more(page);
    await expect(action(page)).toHaveAttribute("aria-label", "לשלוח את המים");
    await shot(page, "fields-1-builder");
    await act(page);
    await page.waitForTimeout(1200);
    await shot(page, "fields-2-pours");
    await expect(page.locator(".ga-ask")).not.toHaveAttribute("data-told", "ask", slow);
    expect(errors).toEqual([]);
  });

  for (const [place, path, ask, actions] of [
    ["street", "/#/game/geometry-triangles", ".gt-ask h2", STREET],
    ["stage", "/#/game/geometry-areas", ".ga-ask .ga-heard", STAGE],
  ] as const)
    test(`all five come one after the other in the middle of a task, from the menu: ${place}`, async ({
      page,
    }) => {
      test.skip(test.info().project.name !== "galaxy-a16", "one screen is enough");
      const { errors, files } = await open(page, path, "decoder");
      const task = await page.locator(ask).innerText();
      if (place === "stage") {
        await button(page, "העיגול של כמות האור").click();
        await expect(button(page, "העיגול של כמות האור")).toHaveAttribute("aria-pressed", "true", slow);
      }
      for (const who of ["runner", "builder", "android", "surfer", "decoder"] as const) {
        await change(page, who, `${place}-menu-${who}`);
        await expect(action(page)).toHaveAttribute("aria-label", actions[who]);
        await expect.poll(() => files, slow).toContain(who);
        await page.waitForTimeout(1500);
        await expect(page.locator(ask)).toHaveText(task);
        await shot(page, `${place}-as-${who}`);
      }
      expect(errors).toEqual([]);
    });

  test("the choice is still there next time, and an unknown one is the first", async ({ page }) => {
    test.skip(test.info().project.name !== "desktop", "one screen is enough");
    const { errors } = await open(page, "/#/game/geometry-triangles", "android");
    await expect(action(page)).toHaveAttribute("aria-label", "לשלוח פעימות אור");
    await change(page, "surfer");
    await reload(page);
    await expect(action(page)).toHaveAttribute("aria-label", "לגלוש על קרש של אור", slow);
    await page.evaluate(() => {
      localStorage.setItem("brainy.character", "nobody");
      dispatchEvent(new StorageEvent("storage", { key: "brainy.character", newValue: "nobody" }));
    });
    await expect(action(page)).toHaveAttribute("aria-label", "לזרוק אנרגיה");
    expect(errors).toEqual([]);
  });
});
