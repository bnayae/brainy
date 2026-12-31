import { expect, type Page, test } from "@playwright/test";
import { choose } from "./menu";

const slow = { timeout: 90_000 };
const shot = async (page: Page, name: string) => {
  await page.screenshot({ path: `shots/${test.info().project.name}-forge-${name}.png` });
  // For one run: the pictures in the log of the checks.
  const small = await page.screenshot({ type: "jpeg", quality: 55, scale: "css" });
  console.log(`PICTURE ${test.info().project.name}-${name} ${small.toString("base64")}`);
};
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });
const says = (page: Page, title: string | RegExp) =>
  expect(page.locator(".bf-ask h2")).toHaveText(title, slow);

/** Nothing runs off the screen or lies on something else, and what is pressed is big enough for a small finger. */
async function fits(page: Page) {
  // What is still on its way in has no place yet.
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().endTime !== Number.POSITIVE_INFINITY)
        .map((a) => a.finished.catch(() => {})),
    ),
  );
  const { width, height } = page.viewportSize() as { width: number; height: number };
  const wrong = await page.evaluate(
    ([w, h]) => {
      const out: string[] = [];
      const seen = [
        "header .b-button",
        "header .b-progress",
        ".bf-ask",
        ".bf-parts",
        ".bf-sum",
        ".bf-do > *",
        ".bf-row",
        ".bf-reason",
        ".bf-link",
        ".b-flip",
        ".b-cards-under",
        ".b-star",
        ".b-sky-tie",
        ".b-sky-words > *",
        ".b-stick",
        ".b-frame .b-action",
        ".b-tip[data-open] .b-tip-say",
        ".b-tip-sign",
      ];
      const boxes = new Map<Element, DOMRect>();
      const board = document.querySelector(
        ".bf-sheet, .b-cards[data-look='found'], .b-cards[data-look='one']",
      );
      for (const q of seen)
        for (const e of document.querySelectorAll(q)) {
          const b = e.getBoundingClientRect();
          if (b.width && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
            boxes.set(e, b);
        }
      const name = (e: Element) => e.className.toString() || e.tagName;
      const all = [...boxes];
      if (!board)
        for (const [i, [x, a]] of all.entries())
          for (const [y, b] of all.slice(i + 1))
            if (
              !x.contains(y) &&
              !y.contains(x) &&
              a.left < b.right - 1 &&
              b.left < a.right - 1 &&
              a.top < b.bottom - 1 &&
              b.top < a.bottom - 1
            )
              out.push(`${name(x)} on ${name(y)}`);
      for (const [e, b] of all)
        if (b.left < 0 || b.right > (w as number) + 0.5 || b.top < 0 || b.bottom > (h as number) + 0.5)
          out.push(`${name(e)} is cut: ${[b.left, b.top, b.right, b.bottom].map(Math.round)}`);
      for (const e of document.querySelectorAll("button")) {
        const b = e.getBoundingClientRect();
        if (b.width && Math.min(b.width, b.height) < 47.9 && e.checkVisibility())
          out.push(`${e.getAttribute("aria-label") ?? e.textContent} is small`);
      }
      for (const e of document.querySelectorAll(".bf-ask, .bf-board, .bf-reason, .bf-parts legend"))
        if (e.scrollWidth > e.clientWidth + 1) out.push(`${name(e)} is too narrow for its words`);
      return out;
    },
    [width, height],
  );
  expect(wrong).toEqual([]);
}
/** What the game says one gets is on the way: it is cast, tried with a hammer, and only then told. */
async function cast(page: Page, copper: number, tin: number) {
  for (const [name, want] of [
    ["נחושת", copper],
    ["בדיל", tin],
  ] as const) {
    const count = page.getByLabel(`${name}, מספר החלקים`);
    await expect(count).toBeVisible(slow);
    for (let i = 0; i < 80; i++) {
      const by = want - Number(await count.innerText());
      if (!by) break;
      const five = Math.abs(by) >= 5 && name === "נחושת";
      await button(page, `${by > 0 ? "עוד" : "פחות"} ${five ? "5 חלקי" : "חלק"} ${name}`).click();
    }
    await expect(count).toHaveText(String(want));
  }
  await fits(page);
}
const pour = (page: Page) => button(page, "ליצוק").click();

test.describe("in the forge of Hephaestus", () => {
  test.skip(!process.env.VITE_WAITING_GAMES, "it waits for an owner, and is only in the build of the checks");
  test.setTimeout(900_000);
  test.use({ actionTimeout: 90_000 });
  // CI draws without a graphics chip, so it is drawn light.
  test.beforeEach(({ page }) => page.addInitScript(() => localStorage.setItem("brainy.street.level", "0")));

  test("from the first bar to a plate on the giant, a mistake, a card, and a quiet way to the fractions and back", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/#/game/bronze-forge");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await fits(page);
    await shot(page, "1-walk");
    // Straight ahead is the bench.
    const work = button(page, "לשולחן העבודה");
    if (test.info().project.name === "desktop") {
      await page.keyboard.down("ArrowUp");
      await expect(work).toBeVisible(slow);
      await page.keyboard.up("ArrowUp");
    } else {
      const box = await page.locator(".b-stick").boundingBox();
      if (!box) throw new Error("there is no stick");
      const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x, y - 45);
      await expect(work).toBeVisible(slow);
      await page.mouse.up();
    }
    await fits(page);
    await work.click();

    await says(page, /מבקש נחושת/);
    await page.waitForTimeout(2500);
    await fits(page);
    await shot(page, "2-know");
    await button(page, "מטיל חום זהוב").click();
    await expect(page.getByText("לא זה. מסתכלים על הצבע ומנסים שוב.")).toBeVisible();
    await button(page, "מטיל אדמדם").click();
    await button(page, "הלאה").click();
    await button(page, "מטיל כסוף").click();
    await button(page, "הלאה").click();
    await says(page, /איזה מהם זהב/);
    await button(page, "מטיל צהוב מבריק").click();
    await fits(page);
    await button(page, "הלאה").click();

    await says(page, "הלוח לכף הרגל");
    await cast(page, 9, 1);
    await page.waitForTimeout(1500);
    await shot(page, "3-mix");
    await pour(page);
    await says(page, "הלוח מחזיק");
    await fits(page);
    await shot(page, "4-holds");
    await button(page, "למה זה עבד?").click();
    await fits(page);
    await shot(page, "5-why");
    await button(page, "נחושת ובדיל שהתערבבו").click();
    await button(page, "הלוח עף אל הענק").click();

    const card = page.getByRole("region", { name: "קלף חדש" });
    await expect(card).toBeVisible(slow);
    await page.waitForTimeout(900);
    await fits(page);
    await shot(page, "6-card");
    // On a phone that lies on its side both sides of it are there already.
    const turn = card.locator("button.b-flip");
    if (await turn.count()) await turn.click();
    await page.waitForTimeout(900);
    await expect(card.getByText("יצקתם איתו ברונזה, והסברתם ממה היא עשויה.")).toBeInViewport({ ratio: 1 });
    await shot(page, "7-card-back");
    await button(page, "הלאה").click();
    await says(page, "הלוח במקום");
    await button(page, "להזמנה הבאה").click();

    // Too much tin rings and cracks, and one tries again.
    await says(page, "הלוח לשוק");
    await cast(page, 5, 5);
    await pour(page);
    await says(page, "הלוח צלצל ונסדק");
    await fits(page);
    await shot(page, "8-cracked");
    await button(page, "לנסות שוב").click();
    await button(page, "רמז").click();
    await cast(page, 9, 1);
    await shot(page, "9-hint");
    await pour(page);
    await says(page, "הלוח מחזיק");
    await button(page, "למה זה עבד?").click();
    await button(page, "כי הבדיל עצמו קשה מאוד").click();
    await expect(page.getByText(/^דווקא לא/)).toBeVisible();
    await fits(page);
    await shot(page, "10-wrong-why");
    await button(page, /^אטומי הבדיל גדולים יותר/).click();
    await button(page, "הלוח עף אל הענק").click();
    await says(page, "הלוח במקום");

    // Only a sign. Whoever presses it reads a little, may go there, and comes back to the same point.
    await fits(page);
    await shot(page, "11-sign");
    await button(page, /^קשור לנושא אחר/).click();
    await fits(page);
    await shot(page, "12-taste");
    await button(page, "ללכת לשם").click();
    await expect(page.getByRole("heading", { name: "אזור השברים", exact: true })).toBeVisible(slow);
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await page.getByRole("button", { name: "חזרה" }).click();
    await says(page, "הלוח במקום");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await button(page, "לטייל בנפחייה").click();
    await expect(page.locator(".bf-ask")).toBeHidden();

    // What was made is still there the next time.
    await page.reload();
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    expect(await page.evaluate(() => localStorage.getItem("brainy.keep.bronze-forge"))).toContain('"made":2');
    expect(errors).toEqual([]);
  });

  test("a story to read, forward and back, and the test", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/#/game/bronze-forge");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    for (const [i, name] of ["הקיקלופים", "פרומתאוס"].entries()) {
      await button(page, "הגדרות").click();
      await choose(page, "לימוד", "סיפורים", name);
      const story = page.getByRole("region", { name });
      await expect(story).toBeVisible();
      await fits(page);
      await shot(page, `story-${i}-1`);
      const on = button(page, "לדף הבא");
      while (await on.count()) {
        await on.click();
        await fits(page);
      }
      await expect(story.getByText("ומה באמת?")).toBeVisible();
      await shot(page, `story-${i}-2`);
      await button(page, "לדף הקודם").click();
      await expect(story.getByText("ככה סיפרו היוונים")).toBeVisible();
      if (i) await page.goBack();
      else await button(page, "לסגור").click();
      await expect(story).toBeHidden();
    }
    await button(page, "הגדרות").click();
    await choose(page, "לימוד", "מבחן");
    await expect(page.locator(".bf-mix")).toBeVisible(slow);
    await page.waitForTimeout(2500);
    await fits(page);
    await shot(page, "test-1");
    for (let i = 0; i < 5; i++) {
      const [, asked] = (await page.locator(".bf-ask p").first().innerText()).match(/(\d+)/) ?? [];
      const text = await page.locator(".bf-ask p").first().innerText();
      const n = Number(asked);
      const tin = text.includes("ביחד") ? n / 10 : text.includes("חלקי נחושת") ? n / 9 : n;
      // The first one is wrong on purpose.
      await cast(
        page,
        i ? tin * 9 : text.includes("חלקי נחושת") ? n : 9,
        i ? tin : text.includes("חלקי בדיל") ? n : 9,
      );
      await pour(page);
      await expect(page.locator('.bf-ask[data-told="right"], .bf-ask[data-told="wrong"]')).toBeVisible(slow);
      await button(page, "הלאה").click();
    }
    await expect(page.getByRole("heading", { name: "4 מתוך 5 לוחות החזיקו" })).toBeVisible(slow);
    await fits(page);
    await shot(page, "test-2");
    expect(errors).toEqual([]);
  });

  test("the collection is a sky: every card is a star, and what belongs together is tied", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const hold = (cards: string[]) =>
      page.addInitScript((all) => {
        if (!sessionStorage.getItem("held")) localStorage.setItem("brainy.keep.cards", JSON.stringify(all));
        sessionStorage.setItem("held", "yes");
      }, cards);
    await hold(["greece/hephaestus", "greece/talos", "greece/cyclopes", "greece/prometheus"]);
    await page.goto("/#/game/bronze-forge");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await button(page, "הגדרות").click();
    await choose(page, "לימוד", "האוסף");
    const sky = page.getByRole("region", { name: "האוסף" });
    await expect(sky.getByText("4 קלפים, 3 קשרים")).toBeVisible(slow);
    await expect(sky.getByText("הפייסטוס בנה את טאלוס")).toBeVisible();
    await page.waitForTimeout(2200);
    await fits(page);
    await shot(page, "sky");
    for (const name of ["טאלוס", "הקיקלופים", "פרומתאוס"]) {
      await sky.getByRole("button", { name, exact: true }).click();
      const one = page.getByRole("region", { name });
      await expect(one).toBeVisible();
      await page.waitForTimeout(900);
      await fits(page);
      await shot(
        page,
        `card-${name === "טאלוס" ? "talos" : name === "פרומתאוס" ? "prometheus" : "cyclopes"}`,
      );
      const turn = one.locator("button.b-flip");
      if (await turn.count()) await turn.click();
      await page.waitForTimeout(900);
      if (name === "פרומתאוס") await shot(page, "card-back-prometheus");
      await page.goBack();
      await expect(sky).toBeVisible();
    }
    await button(page, "חזרה למשחק").click();
    await expect(sky).toBeHidden();
    expect(errors).toEqual([]);
  });

  test("from the square through its gate, and without 3D", async ({ page }) => {
    test.skip(test.info().project.name !== "galaxy-a16", "once is enough");
    await page.goto("/#/place/square");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await button(page, "מפה").click();
    await shot(page, "map-near");
    await page.getByRole("button", { name: "כל העולם" }).click();
    await page.waitForTimeout(800);
    await shot(page, "map-wide");
    await page.getByRole("button", { name: /^הנפחייה/ }).click();
    await expect(page.getByRole("heading", { name: "הנפחייה של הפייסטוס" })).toBeVisible(slow);

    await page.addInitScript(() => {
      HTMLCanvasElement.prototype.getContext = () => null;
    });
    await page.goto("/#/game/bronze-forge");
    await page.reload();
    await button(page, "יוצקים ברונזה").click();
    await says(page, /מבקש נחושת/);
    await fits(page);
    await shot(page, "flat");
  });
});
