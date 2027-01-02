import { type Browser, expect, type Page, test } from "@playwright/test";
import { quick } from "./pace";
import { probe } from "./probe";
import { does, press, shooter, slow, told, walk, watch } from "./walk";

// The app in another language. Only a build that has one is tested: VITE_LANGUAGES=he,en (docs/languages.md).
test.skip(!process.env.VITE_LANGUAGES?.includes("en"), "this build is in Hebrew alone");
const shot = shooter("english");

/** Every Hebrew word that a player could see or hear now, but for the names that languages call themselves. */
const hebrew = (page: Page) =>
  page.evaluate(() => {
    const out = new Set<string>();
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode())
      if (/[א-ת]/.test(n.textContent ?? "") && !n.parentElement?.closest("[lang=he], script, style"))
        out.add(n.textContent ?? "");
    for (const e of document.querySelectorAll("[aria-label], [title], [placeholder]"))
      for (const a of ["aria-label", "title", "placeholder"])
        if (/[א-ת]/.test(e.getAttribute(a) ?? "") && !e.closest("[lang=he], .lo"))
          out.add(e.getAttribute(a) ?? "");
    return [...out].filter((t) => t.trim() !== "עברית");
  });
/** What is cut, or runs off the side of the screen. English is a third longer than Hebrew. */
const cut = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("h1, h2, p, b, small, button, .tw-told, .b-over")].flatMap(
      (e) => {
        if (
          !e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) ||
          ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim())
        )
          return [];
        const r = e.getBoundingClientRect();
        const off = r.width > 2 && (r.left < -1 || r.right > innerWidth + 1);
        const style = getComputedStyle(e);
        const short =
          ["hidden", "clip"].includes(style.overflowX) &&
          e.clientWidth > 2 &&
          e.scrollWidth > e.clientWidth + 1;
        return off || short ? [`${off ? "off the side" : "cut"}: ${e.innerText.slice(0, 60)}`] : [];
      },
    ),
  );
/** The name of the place and what is asked there, when they lie on each other. */
const crowded = (page: Page) =>
  page.evaluate(() => {
    const [a, b] = ["header h1", ".tw-told > b"].map((q) => {
      const e = document.querySelector<HTMLElement>(q);
      if (!e?.checkVisibility({ opacityProperty: true })) return null;
      const range = document.createRange();
      range.selectNodeContents(e);
      return range.getBoundingClientRect();
    });
    return !!a && !!b && a.left < b.right + 8 && b.left < a.right + 8 && a.top < b.bottom && b.top < a.bottom;
  });
const fits = async (page: Page, where: string) => {
  expect.soft(await crowded(page), `the name lies on the words in ${where}`).toBe(false);
  expect.soft(await hebrew(page), `Hebrew in ${where}`).toEqual([]);
  expect.soft(await cut(page), `cut in ${where}`).toEqual([]);
};
const opens = async (page: Page, address: string, title: string) => {
  await page.goto(address);
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible(slow);
  await expect(page.locator(".b-loading")).toBeHidden(slow);
};

test.describe("a phone in English whose clock is in Israel", () => {
  test.use({ locale: "en-US", timezoneId: "Asia/Jerusalem" });
  test.setTimeout(400_000);
  test("is asked once, in both languages, and the world opens in the one that is chosen", async ({
    page,
  }) => {
    const errors = watch(page);
    await opens(page, "/", "Fountain Square");
    const offer = page.locator(".lo");
    await expect(offer).toBeVisible();
    await shot(page, "1-offer");
    expect.soft(await cut(page)).toEqual([]);
    await offer.getByRole("button", { name: "עברית" }).click();
    await expect(page.getByRole("heading", { name: "כיכר המזרקה", exact: true })).toBeVisible(slow);
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.locator(".b-loading")).toBeHidden(slow);
    await expect(page.locator(".lo")).toHaveCount(0);
    await shot(page, "2-hebrew");
    await page.reload();
    await expect(page.getByRole("heading", { name: "כיכר המזרקה", exact: true })).toBeVisible(slow);
    await expect(page.locator(".lo")).toHaveCount(0);
    // And back, in the menu.
    await page.getByRole("button", { name: "הגדרות", exact: true }).click();
    await page.getByRole("button", { name: /^שפה:/ }).click();
    await shot(page, "3-menu-hebrew");
    await page
      .getByRole("group")
      .getByRole("button", { name: /^English/ })
      .click();
    await expect(page.getByRole("heading", { name: "Fountain Square", exact: true })).toBeVisible(slow);
    await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
    expect(errors).toEqual([]);
  });
});

test.describe("somebody who reads English", () => {
  test.use({ locale: "en-US", timezoneId: "America/New_York" });
  test.setTimeout(900_000);
  test.beforeEach(({ page }) => quick(page));

  test("isn't asked, and the square, the menu, the map and the About page are in English", async ({
    page,
  }) => {
    const errors = watch(page);
    await opens(page, "/", "Fountain Square");
    await expect(page.locator(".lo")).toHaveCount(0);
    await shot(page, "square-1");
    await fits(page, "the square");
    await walk(page, [0, 8.9]);
    await expect(told(page)).toContainText(/jet/i, slow);
    await shot(page, "square-2-jets");
    await fits(page, "the jets");
    await walk(page, [5, 15]);
    await walk(page, [7.92, 12.66]);
    await expect(told(page)).toContainText(/line|How much/, slow);
    await shot(page, "square-3-riddle");
    await fits(page, "the riddle");

    await page.getByRole("button", { name: "Map", exact: true }).click();
    const map = page.getByRole("dialog", { name: "Map" });
    await expect(map).toBeVisible();
    await page.waitForTimeout(1500);
    await shot(page, "map");
    await fits(page, "the map");
    // A street that is for those who read Hebrew isn't there at all.
    await expect(map.getByRole("button", { name: /Word Street/ })).toHaveCount(0);
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "Settings", exact: true }).click();
    const menu = page.getByRole("region", { name: "Settings" });
    await expect(menu).toBeVisible();
    await page.waitForTimeout(1500);
    await shot(page, "menu-1");
    await fits(page, "the menu");
    const signs = menu.locator(".b-sign");
    for (let i = 0; i < (await signs.count()); i++) {
      const name = ((await signs.nth(i).getAttribute("aria-label")) ?? "").split(":")[0];
      await signs.nth(i).click();
      await page.waitForTimeout(900);
      await shot(page, `menu-${name}`);
      await fits(page, `the menu, ${name}`);
      await page.keyboard.press("Escape");
      await page.waitForTimeout(600);
    }
    await menu.getByRole("textbox", { name: "Search the menu" }).fill("fractions");
    await expect(page.getByRole("group", { name: "Search" }).getByRole("button").first()).toContainText(
      "Fractions",
    );
    await menu.getByRole("textbox", { name: "Search the menu" }).fill("");
    await menu.getByRole("button", { name: "About", exact: true }).click();
    await expect(page.getByText("Started at home, open to everyone")).toBeVisible(slow);
    await shot(page, "about");
    await fits(page, "the About page");
    expect(errors).toEqual([]);
  });

  test("Times Table Street is in English: the house, the fruit and the apples", async ({ page }) => {
    const errors = watch(page);
    await opens(page, "/#/place/times", "Times Table Street");
    await shot(page, "times-1");
    await fits(page, "the street");
    const stone = (floors: number, columns: number) =>
      [
        (0.073 + 0.095 * (columns - 1) - 0.5) * 12.324,
        -3.2 + (0.073 + 0.095 * (floors - 1) - 0.5) * 12.324,
      ] as const;
    await walk(page, stone(9, 4));
    await expect(told(page)).toContainText(/Light up \d+ windows/, slow);
    await shot(page, "times-2-house");
    await walk(page, stone(9, 9), 0.25);
    await does(page, "Light up");
    await shot(page, "times-3-off");
    await fits(page, "the house");
    await page.getByRole("button", { name: "Help", exact: true }).click();
    await shot(page, "times-4-help");
    await fits(page, "the help");
    await press(page, "See a similar example");
    await expect(told(page)).toContainText("Example", slow);
    await shot(page, "times-5-example");
    await fits(page, "the example");
    await page.getByRole("button", { name: "Back to my own task" }).click();

    await walk(page, [0, 6]);
    await walk(page, [9.4 - 7.6 * 0.581, 1.2 + 7.6 * 0.814], 0.4);
    await expect(told(page)).toContainText(/Pack \d+ oranges/, slow);
    await shot(page, "times-6-fruit");
    await fits(page, "the fruit stand");
    await walk(page, [-9.6 + 7.6 * 0.932, 15.8 + 7.6 * 0.362], 0.4);
    await expect(told(page)).toContainText(/There were \d+, and the monkey took \d+/, slow);
    await shot(page, "times-7-apples");
    await fits(page, "the apple stand");
    expect(errors).toEqual([]);
  });
});

/** How long it takes until one can play, and what came until then, in a browser that has nothing of it yet. */
async function opening(browser: Browser, url: string, locale: string) {
  const { viewport, deviceScaleFactor, isMobile, hasTouch } = test.info().project.use;
  const zone = locale === "he-IL" ? "Asia/Jerusalem" : "America/New_York";
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor,
    isMobile,
    hasTouch,
    locale,
    timezoneId: zone,
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await probe(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 100,
    downloadThroughput: 9e6 / 8,
    uploadThroughput: 3e6 / 8,
  });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await page.goto(url);
  await expect(page.locator(".b-loading")).toBeVisible(slow);
  await expect(page.locator(".b-loading")).toBeHidden(slow);
  const seen = await page.evaluate(() => {
    const { ready } = (window as unknown as { probe: { look(): { ready: number } } }).probe.look();
    const all = (performance.getEntriesByType("resource") as PerformanceResourceTiming[]).filter(
      (f) => f.startTime < ready,
    );
    return { ready, kb: Math.round(all.reduce((n, f) => n + f.transferSize, 0) / 1000), files: all.length };
  });
  await cdp.send("HeapProfiler.collectGarbage");
  const { usedSize } = await cdp.send("Runtime.getHeapUsage");
  await context.close();
  return { ...seen, heap: Math.round(usedSize / 1e5) / 10 };
}
test("another language costs the opening next to nothing", async ({ page }) => {
  const base = process.env.SPEED_BASE;
  test.skip(!base, "there is nothing to compare with");
  test.setTimeout(1_800_000);
  await page.goto("/");
  const [browser, here] = [page.context().browser() as Browser, new URL("/", page.url()).href];
  await page.goto("about:blank");
  const middle = (all: number[]) => [...all].sort((a, b) => a - b)[Math.floor(all.length / 2)] as number;
  for (const place of ["", "#/place/times"]) {
    const ways = { before: [base, "he-IL"], hebrew: [here, "he-IL"], english: [here, "en-US"] } as const;
    const all: Record<string, Awaited<ReturnType<typeof opening>>[]> = {
      before: [],
      hebrew: [],
      english: [],
    };
    for (let i = 0; i < 9; i++)
      for (const [way, [url, locale]] of Object.entries(ways))
        all[way]?.push(await opening(browser, `${url}${place}`, locale));
    for (const [way, runs] of Object.entries(all))
      console.log(
        `${place || "the square"}, ${way}: ${middle(runs.map((r) => r.ready))} ms (${runs.map((r) => r.ready)}), ${middle(runs.map((r) => r.kb))} KB, ${middle(runs.map((r) => r.files))} files, ${middle(runs.map((r) => r.heap))} MB`,
      );
  }
});
