import { createHash } from "node:crypto";
import { expect, type Page, test } from "@playwright/test";
import { stand } from "./menu";

const slow = { timeout: 90_000 };
const page_ = (page: Page) => page.getByRole("dialog", { name: "אודות" });
/** As it looks once it has come in: on a slow machine a picture in the middle of that shows nothing yet. */
const shot = (page: Page, name: string) =>
  page.screenshot({
    path: `shots/${test.info().project.name}-wishes-${name}.png`,
    animations: "disabled",
  });
const NOTE = "00000000-0000-4000-8000-00000000000a";
const mark = createHash("sha256").update(NOTE).digest("hex").slice(0, 16);
const board = [
  {
    id: 1,
    title: "לקפוץ עם הדמות",
    more: "שהדמות תקפוץ מעל שלוליות ומדרגות, בכל הרחובות.",
    kind: "idea",
    state: "building",
    hearts: 41,
    weeks: [2, 4, 6, 8, 9, 12],
  },
  { id: 2, title: "כוחות שמשתדרגים ככל שמתקדמים", kind: "idea", state: "next", hearts: 128 },
  { id: 3, title: "יציאה מאזור בקול", kind: "idea", state: "noted", hearts: 10 },
  ...["עוד שירים ללהקה", "מצב לילה", "לשחק יחד", "עוד מדינות"].map((title, i) => ({
    id: 4 + i,
    title,
    kind: "idea",
    state: "noted",
  })),
  {
    id: 8,
    title: "מסך רחב בטאבלט",
    kind: "idea",
    state: "built",
    drawing: "M3 6h18v12H3zM10 21h4",
    marks: [mark],
  },
];

/** Nothing here reaches the real board: it is given from here, and the hearts are caught. */
async function giveBoard(page: Page, given: unknown = board) {
  const told: unknown[] = [];
  await page.route("**/functions/v1/wishes", async (route) => {
    const post = route.request().method() === "POST";
    if (post) told.push(route.request().postDataJSON());
    await route.fulfill({
      headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type" },
      json: post ? { said: "kept" } : given,
    });
  });
  return told;
}
async function about(page: Page, address = "/#/place/fractions") {
  await page.addInitScript(() => Object.assign(window, { brainySteps: 4 }));
  await page.goto(address);
  await expect(page.locator(".b-loading")).toBeHidden(slow);
  await page.getByRole("button", { name: "הגדרות" }).click();
  await stand(page);
  await page.getByRole("region", { name: "הגדרות" }).getByRole("button", { name: "אודות" }).click();
}
/** Nothing runs off the side, lies on something else or is cut, and nothing is too small to read or to press. */
const wrong = (page: Page, where: string) =>
  page.evaluate((where) => {
    const out: string[] = [];
    for (const e of document.querySelectorAll<HTMLElement>(`${where}, ${where} *`)) {
      const b = e.getBoundingClientRect();
      if (e.closest("svg") || !b.width) continue;
      const name = `${e.tagName} ${(e.textContent || e.getAttribute("aria-label"))?.slice(0, 30)}`;
      if (b.left < -1 || b.right > innerWidth + 1) out.push(`off the side: ${name}`);
      if (e.tagName === "BUTTON" && Math.min(b.width, b.height) < 47.5) out.push(`small: ${name}`);
      if (e.textContent && Number.parseFloat(getComputedStyle(e).fontSize) < 16) out.push(`tiny: ${name}`);
      if (/BUTTON|B|SPAN/.test(e.tagName) && e.scrollWidth > e.clientWidth + 1 && e.clientWidth)
        out.push(`cut: ${name}`);
    }
    return out;
  }, where);

test.setTimeout(240_000);
test.use({ actionTimeout: 60_000 });

test("the board: a heart, one wish from close up, and one step back at a time", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const told = await giveBoard(page);
  await about(page);
  await shot(page, "about");
  await page_(page).getByRole("button", { name: "מה רוצים עוד" }).click();
  const heart = page_(page).getByRole("button", { name: "גם אני רוצה: לקפוץ עם הדמות" });
  await expect(heart).toHaveText("41");
  await heart.click();
  await expect(heart).toHaveText("42");
  await expect.poll(() => told).toMatchObject([{ wish: 1, wants: true }]);
  // Few hearts aren't told, and what is in the game already takes none.
  await expect(page_(page).getByRole("button", { name: "גם אני רוצה: מצב לילה" })).toHaveText("");
  await expect(page_(page).getByRole("button", { name: "גם אני רוצה: מסך רחב בטאבלט" })).toHaveCount(0);
  expect(await wrong(page, ".wb")).toEqual([]);
  await shot(page, "board");

  await page_(page)
    .getByRole("button", { name: /^לקפוץ עם הדמות/ })
    .click();
  await expect(page_(page).getByRole("heading", { level: 1 })).toHaveText("לקפוץ עם הדמות");
  await expect(page_(page).getByText("42 רוצים את זה")).toBeVisible();
  await expect(page_(page).getByRole("img", { name: /לבבות בכל שבוע/ })).toBeVisible();
  expect(await wrong(page, ".wb")).toEqual([]);
  await shot(page, "one");
  await page_(page).getByRole("button", { name: "גם אני רוצה" }).click();
  await expect.poll(() => told.length).toBe(2);
  expect(told[1]).toMatchObject({ wish: 1, wants: false });

  // The Back button of the phone closes one thing at a time.
  await page.goBack();
  await expect(page_(page).getByRole("heading", { level: 1 })).toHaveText("מה רוצים עוד");
  await expect(heart).toHaveText("41");
  await page.goBack();
  await expect(page_(page).getByText("התחיל בבית, פתוח לכולם")).toBeVisible();
  expect(errors).toEqual([]);
});

test("there is no word of an empty board", async ({ page }) => {
  await giveBoard(page, []);
  const asked = page.waitForResponse("**/functions/v1/wishes");
  await about(page);
  await asked;
  await expect(page_(page).getByRole("button", { name: "כותבים לנו" })).toBeVisible();
  await expect(page_(page).getByRole("button", { name: "מה רוצים עוד" })).toHaveCount(0);
});

test("whoever wrote a wish that was built finds a stone with its drawing", async ({ page }) => {
  await giveBoard(page);
  await page.addInitScript((id) => {
    // Here the stone stays until it is taken: on a slow machine the pictures alone take longer than it waits.
    const later = window.setTimeout;
    window.setTimeout = ((f: TimerHandler, ms?: number, ...rest: unknown[]) =>
      later(f, ms === 30_000 || ms === 9000 ? 600_000 : ms, ...rest)) as typeof window.setTimeout;
    localStorage.setItem("brainy.notes.sent", JSON.stringify([{ id, kind: "idea" }]));
    if (!localStorage.getItem("brainy.stones"))
      localStorage.setItem(
        "brainy.stones",
        JSON.stringify([{ id: "first", name: "הרעיון הראשון שלי", tone: "sand", drawing: "M4 12h16" }]),
      );
  }, NOTE);
  await page.goto("/#/place/fractions");
  const stone = page.getByRole("button", { name: "לקחת את האבן" });
  await expect(stone).toBeVisible(slow);
  await expect(page.getByText("הרעיון שכתבת נבנה")).toBeVisible();
  // It lies between the stick and the action, under the button for running, and on none of them.
  await stone.evaluate((e) => Promise.all(e.getAnimations().map((a) => a.finished)));
  const at = await stone.boundingBox();
  for (const other of await page.locator(".b-stick, .b-action, .b-run > button").all()) {
    const o = (await other.isVisible()) ? await other.boundingBox() : null;
    if (!at || !o) continue;
    const beside = o.x + o.width <= at.x + 1 || o.x >= at.x + at.width - 1;
    const above = o.y + o.height <= at.y + 1 || o.y >= at.y + at.height - 1;
    expect(beside || above).toBe(true);
  }
  await shot(page, "found");
  await stone.click();
  await expect(stone).toHaveCount(0);
  await page.getByRole("button", { name: "הגדרות" }).click();
  await stand(page);
  await page.getByRole("region", { name: "הגדרות" }).getByRole("button", { name: "אודות" }).click();
  await page_(page).getByRole("button", { name: "מה רוצים עוד" }).click();
  await page_(page).getByRole("button", { name: "האבנים שלי" }).click();
  await expect(page_(page).locator(".wb-stones li")).toHaveCount(2);
  expect(await wrong(page, ".wb-stones")).toEqual([]);
  await shot(page, "stones");
});
