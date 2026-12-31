import { expect, type Page, test } from "@playwright/test";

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
    localStorage.setItem("brainy.street.level", "0");
  }, who);
  await page.goto(path);
  await expect(page.locator(".b-loading")).toBeHidden(slow);
  return { errors, files };
}
/** Ten more: with the thumb on the stick of a phone, and with a key of a computer. */
async function more(page: Page) {
  const box = await page.locator(".b-stick").boundingBox();
  if (box) {
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y - 50);
    await page.mouse.up();
  } else await page.keyboard.press("ArrowUp");
}
/** As the menu does it: the choice is kept on the device, and the game is told. */
const change = (page: Page, who: string) =>
  page.evaluate((id) => {
    localStorage.setItem("brainy.character", id);
    dispatchEvent(new StorageEvent("storage", { key: "brainy.character", newValue: id }));
  }, who);

test.describe("whoever plays", () => {
  test.setTimeout(480_000);
  test.use({ actionTimeout: 90_000 });

  test("in the street another one comes in the middle of a question, in the same place", async ({ page }) => {
    const { errors, files } = await open(page, "/", "decoder");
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
    await act(page);
    const amount = page.locator(".ga-play > .ga-heard");
    await expect(amount).toHaveText(/\d+/);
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

  test("the choice is still there next time, and an unknown one is the first", async ({ page }) => {
    test.skip(test.info().project.name !== "desktop", "one screen is enough");
    const { errors } = await open(page, "/", "android");
    await expect(action(page)).toHaveAttribute("aria-label", "לשלוח פעימות אור");
    await change(page, "surfer");
    await page.reload();
    await expect(action(page)).toHaveAttribute("aria-label", "לגלוש על קרש של אור", slow);
    await change(page, "nobody");
    await expect(action(page)).toHaveAttribute("aria-label", "לזרוק אנרגיה");
    expect(errors).toEqual([]);
  });
});
